import contextlib
import subprocess
import tempfile
import copy
import importlib.util
from pathlib import Path
import unittest

ROOT = Path(__file__).parents[1]
spec = importlib.util.spec_from_file_location('ci_plan', ROOT / 'scripts/ci_plan.py')
plan = importlib.util.module_from_spec(spec)
spec.loader.exec_module(plan)


class CIPlanTests(unittest.TestCase):
    def test_only_documentation_is_eligible_for_skipping_runtime(self):
        self.assertTrue(plan.documentation_only(['AGENTS.md', 'docs/ROADMAP.md', 'docs/ui/example.png']))
        for paths in [[], ['docs/fixtures/input.odt'], ['src/editor.mjs'], ['new-source.py'], ['docs/helper.mjs'], ['unknown.md'],
                      ['.github/workflows/ci.yml'], ['docs/ROADMAP.md', 'test/check.test.mjs']]:
            with self.subTest(paths=paths):
                self.assertFalse(plan.documentation_only(paths))

    def test_git_routes_by_complete_diff(self):
        with tempfile.TemporaryDirectory() as root, contextlib.chdir(root):
            def git(*args):
                return subprocess.check_output(['git', *args]).decode().strip()
            def commit():
                git('add', '-A')
                git('-c', 'user.name=Planner', '-c', 'user.email=ci@example.org', 'commit', '-qm', 'fixture')
                return git('rev-parse', 'HEAD')
            git('init', '-q')
            Path('dist').mkdir()
            css = Path('dist/app.css')
            css.write_text('.ribbon-controls{display:flex;gap:6px}\n')
            base = commit()
            self.assertEqual(plan.classify(base, 'push'), 'full')
            css.write_text('.ribbon-controls{display:flex;gap:8px}\n')
            ui = commit()
            for event in ['push', 'pull_request']:
                self.assertEqual(plan.classify(base, event), 'ui')
            for event in ['workflow_dispatch', 'other']:
                self.assertEqual(plan.classify(base, event), 'full')
            self.assertEqual(plan.classify(None, 'push'), 'full')
            Path('README.md').write_text('notes')
            docs = commit()
            self.assertEqual(plan.classify(ui, 'push'), 'docs')
            self.assertEqual(plan.classify(base, 'push'), 'full')
            Path('README.md').rename('CHANGELOG.md')
            renamed = commit()
            self.assertEqual(plan.classify(docs, 'push'), 'full')
            Path('CHANGELOG.md').unlink()
            deleted = commit()
            self.assertEqual(plan.classify(renamed, 'push'), 'full')
            Path('unknown').write_text('other')
            commit()
            self.assertEqual(plan.classify(deleted, 'push'), 'full')
            unknown = git('rev-parse', 'HEAD')
            Path('README.md').symlink_to('unknown')
            commit()
            self.assertEqual(plan.classify(unknown, 'push'), 'full')

    def test_only_existing_bounded_ui_lengths_may_change(self):
        original = '.ribbon-controls{grid-row:1;grid-column:3;display:flex;align-items:center;justify-content:flex-end;gap:6px;margin-left:8px}'
        rule = '.ribbon-controls{grid-row:1;grid-column:3;display:flex;align-items:center;justify-content:flex-end;gap:'
        for old, new in [('6px', '8px'), ('8px', '6px')]:
            self.assertTrue(plan.presentation_only(original.replace(rule+'6px', rule+old),
                                                   original.replace(rule+'6px', rule+new)))
        for selector in ['body', '.page', '.ribbon-controls,.page', '@media print', '.pdf', ':root']:
            self.assertFalse(plan.presentation_only(selector+'{gap:6px}', selector+'{gap:7px}'))
        before = '.ribbon-controls{gap:6px}'
        for value in ['-1px', '25px', 'var(--paper)', '1em', '5px!important', '8px;color:red', '8px}\n.page{gap:8px']:
            self.assertFalse(plan.presentation_only(before, before.replace('6px', value)))
        for change in ['.ribbon-tabs{gap:6px}', before+'\n', '.ribbon-controls{display:none}', '']:
            self.assertFalse(plan.presentation_only(before, change))

    def test_only_use_main_parent_of_the_tested_pr_merge(self):
        self.assertEqual(plan.tested_base(['main', 'head'], 'head'), 'main')
        for parents in [['main'], ['head', 'main'], ['main', 'other'], ['main', 'head', 'third']]:
            with self.assertRaises(ValueError):
                plan.tested_base(parents, 'head')

    def test_server_scope(self):
        self.assertTrue(plan.server_only(['server/service.mjs', 'scripts/ci_plan.py']))
        self.assertFalse(plan.server_only(['scripts/ci_plan.py']))
        for other in ['server.js', 'dist/index.html', 'scripts/promote-pages.py', 'e2e/release.spec.mjs']:
            self.assertFalse(plan.server_only(['server/api.mjs', other]))
        with self.assertRaisesRegex(ValueError, 'baseline'):
            plan.gate({'plan': {'result': 'success', 'outputs': {'lane': 'server'}}})

    def test_gate_requires_each_exact_lane_outcome(self):
        for lane in ['docs', 'ui', 'full', 'server']:
            needs = {'plan': {'result': 'success', 'outputs': {'lane': lane, 'web_run': '123'}}}
            for name in ['build', 'node', 'tooling', 'browser', 'office']:
                skip = lane == 'docs' or (lane in {'ui', 'server'} and name == 'office')
                needs[name] = {'result': 'skipped' if skip else 'success'}
            self.assertEqual(plan.gate(needs), lane)
            for name in needs:
                for result in [None, 'failure', 'cancelled', 'skipped', 'success']:
                    if result == needs[name]['result']:
                        continue
                    broken = copy.deepcopy(needs)
                    if result is None:
                        del broken[name]
                    else:
                        broken[name]['result'] = result
                    with self.subTest(lane=lane, stage=name, result=result), self.assertRaises(ValueError):
                        plan.gate(broken)
        for invalid in ['', None, 'manual', 'unknown']:
            needs['plan']['outputs']['lane'] = invalid
            with self.assertRaises(ValueError):
                plan.gate(needs)

    def test_workflow_keeps_five_profiles_one_build_and_a_stable_required_gate(self):
        workflow = (ROOT / '.github/workflows/ci.yml').read_text()
        for profile in ['desktop-chromium', 'desktop-firefox', 'desktop-webkit', 'phone-chromium', 'phone-webkit']:
            self.assertIn(profile, workflow)
        self.assertEqual(workflow.count('run: npm run build'), 1)
        self.assertIn('needs: [plan, build, node, tooling, browser, office]', workflow)
        self.assertIn('cancel-in-progress:', workflow)
        self.assertIn('fail-fast: false', workflow)
        self.assertIn('browser-results-${{ matrix.project }}', workflow)
        self.assertIn('failOnFlakyTests:!!process.env.CI', (ROOT / 'playwright.config.mjs').read_text())


if __name__ == '__main__':
    unittest.main()
