#!/usr/bin/env python3
"""Plan GitHub-owned checks and enforce the stable verification gate."""
import argparse
import json
import os
from pathlib import PurePosixPath
import re
import runpy
import subprocess


def documentation_only(paths):
    def documentation(name):
        path = PurePosixPath(name)
        if path.is_absolute() or '..' in path.parts or name.startswith('docs/fixtures/'):
            return False
        return (name.startswith('docs/') and path.suffix.lower() == '.md') or (name.startswith('docs/ui/') and path.suffix.lower() in {'.png', '.jpg', '.jpeg', '.webp', '.svg'}) or name in {'AGENTS.md', 'README.md', 'CHANGELOG.md', 'CONTRIBUTING.md', 'SECURITY.md', 'CODE_OF_CONDUCT.md'}
    return bool(paths) and all(documentation(name) for name in paths)


# Only existing declarations on these exact, single-line chrome rules qualify.
# Compare both blobs without normalizing whitespace or trusting a diff hunk.
UI_SELECTORS = {
    '.ribbon-workspace', '.ribbon-tabs', '.ribbon-tabs .app-menu-trigger',
    '.ribbon-controls', '.ribbon-controls #menuToggle', '#ribbonMode',
    '.forge-ribbon .ribbon-workspace', '.forge-ribbon .ribbon-tabs',
    '.settings-nav', '.settings-nav button', '.settings-preview',
    '#firstVisit .setup-top', '#firstVisit .setup-top button',
    '.home-section', '.home-section-heading', '.home-section-heading h2',
    '.home-start,.home-recent-grid,.home-template-grid,.home-saved-grid',
    '.backstage-library #search', '.backstage-library #documents',
    '.backstage-library #documents .doc',
}
LENGTHS = {'gap': (2, 24), 'padding': (0, 24), 'margin': (0, 32),
           'margin-right': (0, 24), 'margin-bottom': (0, 32),
           'border-radius': (0, 24), 'font-size': (12, 22)}


def safe_declaration(before, after):
    if before == after:
        return True
    key, _, value = before.partition(':')
    other, _, replacement = after.partition(':')
    if key != other or key not in LENGTHS:
        return False
    low, high = LENGTHS[key]
    def valid(token):
        return (token == '0' and low == 0) or (
            re.fullmatch(r'[1-9][0-9]?px', token) and low <= int(token[:-2]) <= high)
    return (len(value.split(' ')) == len(replacement.split(' ')) and
            all(valid(token) for token in (value + ' ' + replacement).split(' ')))


def presentation_only(before, after):
    if before == after:
        return False
    old, new = before.split('\n'), after.split('\n')
    if len(old) != len(new):
        return False
    for a, b in zip(old, new):
        if a == b:
            continue
        left, right = [re.fullmatch(r'( *[^{}]+)\{([^{}]+)\}', line) for line in (a, b)]
        if not left or not right or left[1] != right[1] or left[1].lstrip(' ') not in UI_SELECTORS:
            return False
        props, replacements = left[2].split(';'), right[2].split(';')
        if len(props) != len(replacements) or not all(map(safe_declaration, props, replacements)):
            return False
    return True


def server_only(paths):
    policy = {'.github/workflows/ci.yml', 'scripts/ci_plan.py', 'test/ci_tools_test.py'}
    return any(p.startswith('server/') for p in paths) and all(
        p.startswith('server/') or p in policy for p in paths)


def full_web_evidence(base):
    # Reuse the release validator for all eleven jobs, including Office.
    evidence = runpy.run_path(os.path.join(os.path.dirname(__file__), 'promote-pages.py'))
    api = evidence['api']
    actions = 'repos/' + os.environ['GITHUB_REPOSITORY'] + '/actions/'
    runs = api(actions + 'workflows/ci.yml/runs?event=push&branch=main&status=success&head_sha=' + base)
    for run in runs['workflow_runs']:
        if (run['head_sha'] == base and run['event'] == 'push' and run['head_branch'] == 'main'
                and run['status'] == 'completed' and run['conclusion'] == 'success'):
            jobs = api(actions + 'runs/' + str(run['id']) + '/jobs?per_page=100')
            if evidence['verified_lane'](jobs) == 'full':
                return str(run['id'])
    raise ValueError('Missing full Web verification for this base. Server verification blocked.')


def classify(base, event):
    if event not in {'push', 'pull_request'} or not base:
        return 'full'
    if subprocess.run(['git', 'merge-base', '--is-ancestor', base, 'HEAD']).returncode:
        return 'full'
    # Turn renames into D+A. A deletion, type/mode change or non-regular file
    # forces full even if its destination looks like documentation.
    raw = subprocess.check_output(['git', 'diff', '--raw', '--no-renames', '-z', base, 'HEAD', '--'])
    fields = raw.split(b'\0')[:-1]
    paths = []
    for header, name in zip(fields[::2], fields[1::2], strict=True):
        old, new, _, _, status = header.split()
        if new != b'100644' or (old, status) not in {(b':000000', b'A'), (b':100644', b'M')}:
            return 'full'
        paths.append(os.fsdecode(name))
    if event == 'pull_request' and os.getenv('SERVER_PR') == 'true' and server_only(paths):
        return 'server'
    if documentation_only(paths):
        return 'docs'
    if paths == ['dist/app.css'] and status == b'M':
        blobs = [subprocess.check_output(['git', 'show', ref + ':dist/app.css']).decode('utf8', 'surrogateescape')
                 for ref in (base, 'HEAD')]
        if presentation_only(*blobs):
            return 'ui'
    return 'full'


def gate(needs):
    plan = needs.get('plan', {})
    lane = plan.get('outputs', {}).get('lane')
    if lane == 'server' and not re.fullmatch('[1-9][0-9]*', plan['outputs'].get('web_run', '')):
        raise ValueError('Missing verified Web baseline.')
    if plan.get('result') != 'success' or lane not in {'full', 'ui', 'docs', 'server'}:
        raise ValueError('Check planning did not complete; verification is blocked.')
    for name in ['build', 'node', 'tooling', 'browser', 'office']:
        skip = lane == 'docs' or (lane in {'ui', 'server'} and name == 'office')
        if needs.get(name, {}).get('result') != ('skipped' if skip else 'success'):
            raise ValueError(name + ' did not complete as required; verification is blocked.')
    return lane


def summary(text):
    path = os.environ.get('GITHUB_STEP_SUMMARY')
    if path:
        with open(path, 'a') as file:
            file.write(text + '\n')
    print(text)


def tested_base(parents, head):
    # The event base may predate the main commit used for refs/pull/*/merge.
    if len(parents) != 2 or parents[1] != head:
        raise ValueError('Expected a checkout of the current PR merge.')
    return parents[0]


def plan(base, event):
    if event == 'pull_request' and os.getenv('SERVER_PR') == 'true':
        parents = subprocess.check_output(['git', 'show', '-s', '--format=%P', 'HEAD'], text=True).split()
        base = tested_base(parents, os.getenv('PR_HEAD'))
    valid = bool(re.fullmatch(r'[a-f0-9]{40}', base or '') and set(base) != {'0'})
    reliable = valid and subprocess.run(['git', 'cat-file', '-e', base + '^{commit}'], capture_output=True).returncode == 0
    lane = classify(base if reliable else None, event)
    if not reliable:
        base = 'HEAD^'
        if subprocess.run(['git', 'cat-file', '-e', base], capture_output=True).returncode:
            base = None
    if base:
        whitespace = ['git', 'diff', '--check', base, 'HEAD', '--', '.', ':!dist/*.js', ':!dist/chunks/*', ':!test/fixtures/office-probes/OpenDocument-v1.3-schema.rng']
    else:
        whitespace = ['git', 'show', '--check', '--format=', 'HEAD', '--', '.', ':!dist/*.js', ':!dist/chunks/*', ':!test/fixtures/office-probes/OpenDocument-v1.3-schema.rng']
    subprocess.run(whitespace, check=True)
    with open(os.environ['GITHUB_OUTPUT'], 'a') as file:
        if lane == 'server':
            run = full_web_evidence(base)
            summary(f'Unchanged Web verified on main {base} in full run {run}.')
            file.write('web_run=' + run + '\n')
        file.write('lane=' + lane + '\n')
    summary('Verification lane: **' + lane + '**. Source whitespace passed.')


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('command', choices=['plan', 'gate'])
    parser.add_argument('--base', default='')
    parser.add_argument('--event', default='')
    args = parser.parse_args()
    if args.command == 'plan':
        plan(args.base, args.event)
    else:
        lane = gate(json.loads(os.environ['NEEDS_JSON']))
        summary('## Verification passed: ' + lane + '\n\nAll required jobs and intentional skips matched the plan.')


if __name__ == '__main__':
    main()
