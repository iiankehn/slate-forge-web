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
BASE = '968e250c26995adadb208c30878ecbe364ceba09'
TARGET = os.environ['TARGET']
PRIVATE = ORIGIN = "https://127.0.0.1:18443"
RUN = ('run', '--rm', '-T', '--no-deps', 'forge')


class Account:
    def __init__(self, root, name):
        self.name = name
        self.password = secrets.token_hex(24)
        self.secret = None
        self.last_step = -1
        self.reconnect(root)

    def reconnect(self, root):
        ctx = ssl.create_default_context(cafile=str(root / ('tls/fullchain.pem' if ORIGIN==PRIVATE else 'ca.crt')))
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
               'SELECT * FROM admin_activity ORDER BY id']
    with sqlite3.connect(path.as_uri() + '?mode=ro', uri=True) as db:
        return [db.execute(query).fetchall() for query in queries]


def exercise(root):
    global ORIGIN
    installation = secrets.token_hex(16)
    project = 'forge-' + installation
    image = project + '-forge:rev-' + BASE
    cfg = dict(id=installation, mode='1', host='127.0.0.1', bind='127.0.0.1', port=18443)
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
        original = rows(root / 'state/forge.sqlite')
        assert all(original)

        import origin
        cmd=['python3','origin.py','--installation-dir',str(root)]
        forward=cmd+['--to-host',check_edge.HOST]
        public=check_edge.ORIGIN
        def cli(args, *answers, success=True):
            result=subprocess.run(args,input='\n'.join(answers)+'\n',text=True)
            assert (result.returncode==0)==success
        def interrupt(args,old,new,phase):
            script="""
import os,runpy,sys,update
verify=update.verify
def stop(cfg,root,target,maintenance):
    verify(cfg,root,target,maintenance)
    if (os.environ['PHASE']=='verify' and maintenance) or (os.environ['PHASE']=='promote' and not maintenance and cfg['mode']=='1'):
        os._exit(86)
update.verify=stop
sys.argv[0]='origin.py'
runpy.run_path('origin.py',run_name='__main__')
"""
            status=subprocess.run(['python3','-c',script,*args[2:]],input=old+'\n'+new+'\n',text=True,env={**os.environ,'PHASE':phase})
            assert status.returncode==86
            assert json.loads((root/'origin-pending.json').read_text())['phase']==phase
        writer.api('open',id=studio,name=writer.name)
        cli(forward,PRIVATE,public,success=False)
        assert update.active_env(root)==env and not (root/'origin-pending.json').exists()
        print('Open lease refused and original origin recovered')
        interrupt(forward,PRIVATE,public,'verify')
        cli(cmd+['--resume'])
        update.verify(cfg,root,BASE,False)
        assert rows(root/'state/forge.sqlite')==original
        print('Verification interruption resumed to original HTTPS')
        cli(forward,PRIVATE,public)
        current=update.active_env(root)
        assert current['ORIGIN']==public and current['INSTALLATION']==installation
        moved=rows(Path(current['STATE_DIR'])/'forge.sqlite')
        assert moved[1:]==original[1:] and moved[0][0][2]==original[0][0][2]
        assert rows(root/'state/forge.sqlite')==original
        check_edge.start(root)
        ORIGIN=public
        for user in (admin,writer,suspended):user.reconnect(root)
        admin.sign_in()
        writer.sign_in()
        suspended.login(403)
        assert writer.api('home')['shared']
        assert admin.api('serverDiagnostics')['activity']==history
        assert admin.api('noticeList')['notices'][0]['message']=='Portable rehearsal notice'
        assert admin.api('checkBackup')['outcome']=='match'
        writer.read_saved('private-writer','Private manuscript of writer')
        writer.read_saved(studio,'Saved Studio manuscript')
        writer.save(studio,'Public revision survives reverse migration',studio=True)
        latest=rows(Path(current['STATE_DIR'])/'forge.sqlite')
        print('Named HTTPS MFA, grants, suspension, private and Studio content, notices and backup matched')
        check_edge.proxy(root,'down')
        interrupt(cmd+['--to-ip','127.0.0.1'],public,PRIVATE,'promote')
        ORIGIN=PRIVATE
        restored=update.active_env(root)
        assert restored['ORIGIN']==PRIVATE and restored['INSTALLATION']==installation
        assert rows(Path(restored['STATE_DIR'])/'forge.sqlite')[1:]==latest[1:]
        assert rows(root/'state/forge.sqlite')==original
        writer.reconnect(root)
        writer.sign_in()
        writer.save(studio,'Acknowledged after promotion interruption',studio=True)
        cli(cmd+['--resume'])
        assert not (root/'origin-pending.json').exists()
        writer.api('home',401)
        writer.sign_in()
        reopened=writer.api('open',id=studio,name=writer.name)
        assert reopened['base']==3 and 'Acknowledged after promotion interruption' in reopened['body']
        print('Promotion interruption retained revision 3 acknowledged before resume')
    finally:
        if (root/'edge/compose.yaml').exists():check_edge.proxy(root,'down')
        update.compose(update.active_env(root),'down','-t','2')


if __name__=='__main__':
    os.umask(0o077)
    with tempfile.TemporaryDirectory() as folder:exercise(Path(folder))
