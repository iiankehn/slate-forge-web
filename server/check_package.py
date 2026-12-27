"""Exercise the updater's pinned Docker build on a disposable Linux runner."""
import json
import os
from pathlib import Path
import secrets
import subprocess
import sys
import tempfile

from setup import certificate
from update import build, compose, verify


def check_package(root, revision):
    installation = secrets.token_hex(16)
    project = 'forge-' + installation
    image = project + '-forge:rev-' + revision
    cfg = dict(mode='1', host='127.0.0.1', bind='127.0.0.1', port=18443)
    certificate(root, cfg, False)
    for directory in ['state', 'backup', 'restored']:
        (root / directory).mkdir()
    env = dict(COMPOSE_PROJECT_NAME=project, FORGE_IMAGE=image, FORGE_REVISION=revision,
               FORGE_UID=str(os.getuid()), FORGE_GID=str(os.getgid()),
               ORIGIN='https://127.0.0.1:18443', INSTALLATION=installation,
               PORT=str(cfg['port']), BIND_IP=cfg['bind'], TLS_DIR=str(root / 'tls'),
               STATE_DIR=str(root / 'state'), BACKUP_DIR=str(root / 'backup'))
    build(revision, image)
    # Check the final image independently of the development checkout.
    pins = json.loads(Path(__file__).with_name('package.json').read_text())['dependencies']
    subprocess.run(['docker', 'run', '--rm', '--network', 'none', '--read-only',
                    '--cap-drop', 'ALL', '--entrypoint', 'node', image, '-e', r'''
        const fs = require('node:fs'), assert = require('node:assert/strict');
        assert.notEqual(process.getuid(), 0);
        assert.equal(process.version, 'v24.24.0');
        const notices = fs.readFileSync('public/editor/THIRD-PARTY-NOTICES.txt', 'utf8');
        for (const pin of process.argv.slice(1)) assert(notices.includes('\n'+pin+'\n'));
        for (const path of ['node_modules','/tmp/project','public/sw.js','public/editor/sw.js'])
          assert(!fs.existsSync(path), path);
        console.log('Checked packaged Node runtime, editor pins and isolated build output.');
    ''', *(name+' '+pins[name] for name in ('dompurify','node-forge'))], check=True)
    restored = {**env, 'STATE_DIR': str(root / 'restored')}
    try:
        run = ('run', '--rm', '-T', '--no-deps', 'forge')
        compose(env, *run, 'init', stdout=subprocess.DEVNULL)
        compose(env, *run, 'backup')
        compose(restored, *run, 'restore')
        compose(restored, 'up', '-d', '--no-build', 'forge')
        verify(cfg, root, revision, False)
        print('Loaded image, offline restore and trusted HTTPS editor verified for', revision)
    finally:
        compose(restored, 'down', '-t', '2')


if __name__ == '__main__':
    with tempfile.TemporaryDirectory() as directory:
        check_package(Path(directory), sys.argv[1])
