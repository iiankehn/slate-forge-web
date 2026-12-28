from types import SimpleNamespace
import unittest
from pathlib import Path
from tempfile import TemporaryDirectory
from unittest.mock import patch
from update import installed_writer, require_update_space


class ExistingWriterTests(unittest.TestCase):
    def test_matching_stopped_container_produces_start_only_guidance(self):
        container = 'a'*64
        with patch('update.compose', return_value=SimpleNamespace(stdout=container+'\n')) as compose, \
             patch('update.output', side_effect=['/fixture/state','exited']) as inspect:
            with self.assertRaisesRegex(SystemExit, 'docker start '+container):
                installed_writer({'STATE_DIR':'/fixture/state'})
        compose.assert_called_once()
        self.assertEqual(inspect.call_count,2)

    def test_wrong_mount_and_missing_container_do_not_offer_start(self):
        with patch('update.compose', return_value=SimpleNamespace(stdout='a'*64+'\n')), \
             patch('update.output', return_value='/other/state'):
            with self.assertRaisesRegex(SystemExit,'different data directory'):
                installed_writer({'STATE_DIR':'/fixture/state'})
        with patch('update.compose', return_value=SimpleNamespace(stdout='')):
            with self.assertRaisesRegex(SystemExit,'exactly one existing'):
                installed_writer({'STATE_DIR':'/fixture/state'})


class CapacityTests(unittest.TestCase):
    def test_budget_includes_journals_and_conversion_overhead(self):
        mib=1024*1024
        with TemporaryDirectory() as directory:
            root=Path(directory)
            for name in ('forge.sqlite','forge.sqlite-wal','forge.sqlite-journal'):
                with (root/name).open('wb') as item:
                    item.truncate(4*mib)
            reading=SimpleNamespace(f_bavail=114*mib,f_blocks=1000*mib,f_frsize=1)
            with patch('update.os.statvfs',return_value=reading) as filesystem:
                require_update_space(root,root,2)
                with self.assertRaisesRegex(SystemExit,'136 MiB.*114 MiB.*still online'):
                    require_update_space(root,root,1)
            filesystem.assert_called_with(root)



class ResumeTests(unittest.TestCase):
    def test_offline_backup_override_only_for_snapshot(self):
        import update
        with patch('update.run') as run:
            for args in [('run','--rm','-T','forge','backup'),('run','--rm','-T','forge','restore'),('up','-d')]:
                update.compose({'COMPOSE_PROJECT_NAME':'fixture'},*args)
                self.assertEqual(update.HERE/'compose.backup.yaml' in run.call_args.args,args[-1]=='backup')

    def test_optional_client_origin_is_explicit_and_portable(self):
        import update
        with TemporaryDirectory() as directory:
            root=Path(directory)
            old=dict(ORIGIN='https://server.test')
            update.publish_env(root,old)
            self.assertEqual(update.active_env(root),old)
            expected=dict(old,FORGE_WEB_ORIGIN='https://web.test:8444')
            update.publish_env(root,expected)
            self.assertEqual(update.active_env(root),expected)
            for invalid in ('*','http://web.test','https://web.test/path','https://web.test:99999',old['ORIGIN']):
                update.publish_env(root,dict(old,FORGE_WEB_ORIGIN=invalid))
                with self.assertRaises(SystemExit):
                    update.active_env(root)

    def test_resume_is_bound_to_the_recorded_cutover_phase(self):
        import update
        import json
        import sqlite3
        import os
        with TemporaryDirectory() as directory:
            root=Path(directory)
            cfg=dict(id='a'*32,bind='127.0.0.1',host='localhost',mode='1',port=18443)
            for file in ['installation.json','initialized']:
                (root/file).write_text(json.dumps(cfg,sort_keys=True))
            old=dict(FORGE_WEB_ORIGIN='https://web.example',COMPOSE_PROJECT_NAME='forge-'+cfg['id'],ORIGIN='https://localhost:18443',
                     INSTALLATION=cfg['id'],PORT='18443',BIND_IP=cfg['bind'],FORGE_UID=str(os.getuid()),
                     FORGE_GID=str(os.getgid()),STATE_DIR=str(root/'old'),BACKUP_DIR=str(root/'backup'),
                     TLS_DIR=str(root/'tls'),FORGE_IMAGE='previous',FORGE_REVISION='a'*40)
            target='b'*40
            candidate=dict(old,STATE_DIR=str(root/'next'),FORGE_IMAGE='candidate',FORGE_REVISION=target)
            for env,rev in [(old,5),(candidate,6)]:
                state=Path(env['STATE_DIR'])
                state.mkdir()
                path=state/'forge.sqlite'
                with sqlite3.connect(path) as db:
                    db.executescript('PRAGMA user_version=2;CREATE TABLE settings(id,origin);CREATE TABLE docs(rev,expires);')
                    db.execute('INSERT INTO settings VALUES(?,?)',(cfg['id'],old['ORIGIN']))
                    db.execute('INSERT INTO docs VALUES(?,0)',(rev,))
                path.chmod(0o600)
            journal=root/'update-pending.json'
            for phase,expected in [('verify',old),('promote',candidate)]:
                update.publish_env(root,old if phase=='verify' else candidate)
                journal.write_text(json.dumps(dict(phase=phase,target=target,old=old,candidate=candidate,
                                                    oldId='previous',newId='candidate')))
                with patch('update.image_id',side_effect=lambda tag:tag),patch('update.compose') as compose, \
                        patch('update.probe'),patch('update.verify'),patch('update.build') as build:
                    update.cutover(root,target)
                    build.assert_not_called()
                    self.assertEqual(compose.call_args.args[0],expected)
                    self.assertEqual(update.active_env(root),expected)
                    self.assertFalse(journal.exists())
                with sqlite3.connect(root/'next/forge.sqlite') as db:
                    self.assertEqual(db.execute('SELECT rev FROM docs').fetchone(),(6,))


if __name__ == '__main__':
    unittest.main()
