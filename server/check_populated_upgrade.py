"""Exercise two pinned Server images and the operator updater on disposable data."""
import base64
from datetime import datetime, timedelta, timezone
import hashlib
import hmac
from http.cookiejar import CookieJar
import json
import os
from pathlib import Path
import secrets
import shutil
import sqlite3
import ssl
import subprocess
import sys
import tempfile
import time
from unittest.mock import patch
from urllib.error import HTTPError
from urllib.request import build_opener, HTTPCookieProcessor, HTTPSHandler, Request

from setup import certificate
import update

import check_edge
BASE = '373f584b01bd208de122ffccbdfeac27d9510050'
TARGET = os.environ['TARGET']
ORIGIN = check_edge.ORIGIN
RUN = ('run', '--rm', '-T', '--no-deps', 'forge')


class Account:
    def __init__(self, root, name):
        self.name = name
        self.password = secrets.token_hex(24)
        self.secret = None
        self.last_step = -1
        ctx = ssl.create_default_context(cafile=str(root / 'ca.crt'))
        self.opener = build_opener(HTTPSHandler(context=ctx), HTTPCookieProcessor(CookieJar()))

    def api(self, action, expected=200, **data):
        request = Request(ORIGIN + '/api/' + action, data=json.dumps(data).encode(),
                          headers={'Origin': ORIGIN, 'Content-Type': 'application/json'})
        try:
            with self.opener.open(request, timeout=15) as response:
                result = json.load(response)
                status = response.status
        except HTTPError as error:
            status = error.code
            result = {}
        assert status == expected, f'{self.name} {action} returned {status}, expected {expected}'
        return result

    def code(self, previous=False):
        step = int(time.time()) // 30 - int(previous)
        if step <= self.last_step:
            time.sleep(max(0, (self.last_step + 1) * 30 - time.time()) + 0.1)
            step = int(time.time()) // 30
        self.last_step = step
        digest = hmac.digest(base64.b32decode(self.secret), step.to_bytes(8, 'big'), 'sha1')
        offset = digest[-1] & 15
        return f"{(int.from_bytes(digest[offset:offset+4], 'big') & 0x7fffffff) % 1000000:06d}"

    def enroll(self, invite):
        credentials = dict(name=self.name, password=self.password)
        setup = self.api('setup', invite=invite, **credentials)
        self.secret = setup['secret']
        self.recovery = setup['codes'][1]
        self.api('confirm', code=self.code(previous=True), savedCode=setup['codes'][0])
        self.login()

    def login(self, expected=200):
        self.api('login', expected, name=self.name, password=self.password, code=self.code())

    def sign_in(self):
        pending = self.api('beginLogin', name=self.name, password=self.password)
        self.api('home', 401)
        self.api('verifyLogin', challenge=pending['challenge'], method='primary', code=self.code())

    def save(self, doc_id, text, studio=False):
        opened = self.api('open', name=self.name, id=doc_id)
        tree = {'type': 'doc', 'content': [{'type': 'paragraph', 'content': [{'type': 'text', 'text': text}]}]}
        body = json.loads(opened['body'])
        if studio:
            body['state']['docs'][0]['content'] = tree
        else:
            body = tree
        self.api('save', id=doc_id, lease=opened['lease'], base=opened['base'],
                 version=opened['receipt'], receipt=secrets.token_hex(16), body=json.dumps(body))
        self.api('close', id=doc_id, lease=opened['lease'])

    def read_saved(self, doc_id, text):
        opened = self.api('open', name=self.name, id=doc_id)
        assert opened['base'] == 1 and text in opened['body']
        self.api('close', id=doc_id, lease=opened['lease'])


def rows(path):
    queries = ['SELECT * FROM settings', 'SELECT * FROM accounts ORDER BY name',
               'SELECT id,owner,rev,body,receipt FROM docs ORDER BY id',
               'SELECT * FROM notices ORDER BY id', 'SELECT * FROM account_access ORDER BY name',
               'SELECT * FROM admin_activity ORDER BY id',
               'SELECT * FROM identities ORDER BY provider,subject','SELECT * FROM passkeys ORDER BY id']
    with sqlite3.connect(path.as_uri() + '?mode=ro', uri=True) as db:
        return [db.execute(query).fetchall() for query in queries]


def exercise(root):
    installation = secrets.token_hex(16)
    project = 'forge-' + installation
    image = project + '-forge:rev-' + BASE
    cfg = dict(id=installation, mode='3', host=check_edge.HOST, bind='127.0.0.1', port=18443)
    certificate(root, cfg, False)
    for folder in ['state', 'backup', 'restored', 'verified', 'corrupt']:
        (root / folder).mkdir()
    for file in ['installation.json', 'initialized']:
        (root / file).write_text(json.dumps(cfg, sort_keys=True))
    env = dict(COMPOSE_PROJECT_NAME=project, FORGE_IMAGE=image, FORGE_REVISION=BASE,
               FORGE_UID=str(os.getuid()), FORGE_GID=str(os.getgid()), ORIGIN=ORIGIN,
               INSTALLATION=installation, PORT='18443', BIND_IP=cfg['bind'],
               TLS_DIR=str(root / 'tls'), STATE_DIR=str(root / 'state'), BACKUP_DIR=str(root / 'backup'))
    update.publish_env(root, env)
    update.build(BASE, image)
    try:
        invitation = update.compose(env, *RUN, 'init', capture_output=True, text=True).stdout.split()[-1]
        update.compose(env, 'up', '-d', '--no-build', 'forge')
        update.verify(cfg, root, BASE, False)
        check_edge.start(root)
        admin, writer, suspended = (Account(root, name) for name in ['steward', 'writer', 'paused-writer'])
        admin.enroll(invitation)
        for account in [writer, suspended]:
            account.enroll(admin.api('invite', name=account.name)['invite'])
            account.save('private-' + account.name, 'Private manuscript of ' + account.name)
        studio = writer.api('studioCreate', title='Studio rehearsal')['id']
        writer.save(studio, 'Saved Studio manuscript', studio=True)
        admin.api('setWriterSuspended', name=suspended.name, suspended=True)
        minute = datetime.now(timezone.utc).replace(second=0, microsecond=0)
        start = (minute - timedelta(minutes=1)).isoformat(timespec='milliseconds').replace('+00:00', 'Z')
        end = (minute + timedelta(hours=1)).isoformat(timespec='milliseconds').replace('+00:00', 'Z')
        admin.api('noticeSave', kind='announcement', message='Portable rehearsal notice', starts=start, ends=end)
        history = admin.api('serverDiagnostics')['activity']
        update.compose(env,'stop','forge')
        with sqlite3.connect(root/'state/forge.sqlite') as db:
            for provider in ['apple','google']:
                db.execute('INSERT INTO identities VALUES(?,?,?,?)',(provider,'legacy','fixture',writer.name))
            db.execute('INSERT INTO passkeys VALUES(?,?,?,?,?,?,?,?)',('sample','sample',admin.name,'fixture','Fixture',b'fixture',3,1))
        update.compose(env,'start','forge')
        update.verify(cfg,root,BASE,False)
        original = rows(root / 'state/forge.sqlite')
        assert all(original)

        real_verify = update.verify

        def reject_candidate(cfg, root, revision, maintenance):
            real_verify(cfg, root, revision, maintenance)
            assert maintenance
            assert check_edge.request(root,"/api/home",post=True)==503
            raise RuntimeError('Injected rejection after successful candidate health checks')

        with patch.object(update, 'verify', reject_candidate), patch('builtins.input', return_value='yes'):
            try:
                update.update(root, TARGET)
            except RuntimeError as error:
                assert str(error).startswith('Injected rejection')
            else:
                raise AssertionError('Expected test rollback')
        rollback = update.active_env(root)
        assert rollback['FORGE_REVISION'] == BASE and rollback['STATE_DIR'] == env['STATE_DIR']
        assert update.image_id(rollback['FORGE_IMAGE']) == update.image_id(image)
        assert rows(root / 'state/forge.sqlite') == original and not (root / 'update-pending.json').exists()
        update.verify(cfg, root, BASE, False)
        print('Rejected candidate rolled back to original image, data and HTTPS')

        subprocess.run([sys.executable, str(update.HERE / 'setup.py'), '--update', TARGET,
                        '--installation-dir', str(root)], input='yes\n', text=True, check=True)
        promoted = update.active_env(root)
        assert promoted['FORGE_REVISION'] == TARGET
        mount = '{{range .Mounts}}{{if eq .Destination "/backup"}}{{.RW}}{{end}}{{end}}'
        assert update.output('docker', 'inspect', '--format', mount, update.installed_writer(promoted)) == 'false'
        print('Promoted service has a read-only backup mount')
        assert rows(Path(promoted['STATE_DIR']) / 'forge.sqlite') == original
        assert rows(Path(promoted['BACKUP_DIR']) / 'forge.sqlite') == original
        assert rows(root / 'state/forge.sqlite') == original

        for action in ['providerOptions','providerStart','providerFinish','providerRemove','providerList']:
            writer.api(action,401)
        admin.login()
        writer.login()
        suspended.login(403)
        writer.read_saved('private-writer', 'Private manuscript of writer')
        writer.read_saved(studio, 'Saved Studio manuscript')
        assert writer.api('home')['shared']
        assert admin.api('noticeList')['notices'][0]['message'] == 'Portable rehearsal notice'
        assert admin.api('serverDiagnostics')['activity'] == history
        roster = {row['name']: row for row in admin.api('people')['people']}
        assert roster[suspended.name]['suspended'] and roster[suspended.name]['studio']
        assert admin.api('checkBackup')['outcome'] == 'match'
        print('Populated update preserved MFA, both libraries, access, notices and activity')
        writer.password = secrets.token_hex(24)
        writer.api('resetPassword', name=writer.name, password=writer.password,
                   code=writer.code(), savedCode=writer.recovery)
        writer.sign_in()
        writer.read_saved('private-writer', 'Private manuscript of writer')
        assert writer.api('home')['shared']
        assert admin.api('serverDiagnostics')['activity'][0]['kind'] == 'passwordReset'
        print('Prior recovery material worked and the new sign-in retained private data and Studio access')

        update.compose(promoted, 'stop', 'forge')
        backup = {**promoted, 'BACKUP_DIR': str(root / 'verified')}
        update.compose(backup, *RUN, 'backup')
        valid_db = root / 'verified/forge.sqlite'
        bad_db = root / 'corrupt/forge.sqlite'
        shutil.copy2(valid_db, bad_db)
        with bad_db.open('ab') as changed:
            changed.write(b'synthetic corruption')
        shutil.copy2(root / 'verified/forge.sqlite.sha256', root / 'corrupt/forge.sqlite.sha256')
        restored = {**backup, 'STATE_DIR': str(root / 'restored')}
        try:
            update.compose({**restored, 'BACKUP_DIR': str(root / 'corrupt')},
                           *RUN, 'restore', capture_output=True, text=True)
        except subprocess.CalledProcessError as error:
            assert 'Checksum mismatch' in error.stderr
        else:
            raise AssertionError('Unexpectedly restored corrupted backup')
        assert not list((root / 'restored').iterdir())
        update.compose(restored, *RUN, 'restore')
        after = rows(Path(promoted['STATE_DIR']) / 'forge.sqlite')
        assert rows(valid_db) == rows(root / 'restored/forge.sqlite') == after
        update.compose(restored, 'up', '-d', '--no-build', '--force-recreate', 'forge')
        update.verify(cfg, root, TARGET, False)
        writer.sign_in()
        writer.read_saved(studio, 'Saved Studio manuscript')
        print('Offline restore rejected corruption and served the restored Studio revision over HTTPS')
    finally:
        if (root/'edge/compose.yaml').exists():check_edge.proxy(root,'down')
        update.compose(update.active_env(root), 'down', '-t', '2')


if __name__ == '__main__':
    with tempfile.TemporaryDirectory() as directory:
        exercise(Path(directory))
