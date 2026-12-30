import json
import os
from pathlib import Path
import sqlite3
from tempfile import TemporaryDirectory
import unittest
from unittest.mock import patch
import factory_reset as reset


class ResetGate(unittest.TestCase):
    def test_only_verified_restore_allows_empty_sibling(self):
        with TemporaryDirectory() as tmp:
            root=Path(tmp)/'old'
            new=root.parent/'fresh'
            state=root/'state'
            state.mkdir(parents=True)
            identity='a'*32
            cfg={'mode':'1','id':identity,'host':'localhost','port':8443}
            for name in ('installation.json','initialized'):
                (root/name).write_text(json.dumps(cfg,sort_keys=True))
            db=state/'forge.sqlite'
            with sqlite3.connect(db) as conn:
                conn.executescript('PRAGMA user_version=2; CREATE TABLE settings(id,origin); CREATE TABLE docs(expires);')
                conn.execute('INSERT INTO settings VALUES(?,?)',(identity,'https://localhost:8443'))
            conn.close()
            db.chmod(0o600)
            original=db.read_bytes()
            env=dict(INSTALLATION=identity,ORIGIN='https://localhost:8443',COMPOSE_PROJECT_NAME='forge-'+identity,
                     STATE_DIR=str(state),TLS_DIR=str(root/'tls'),FORGE_UID=str(os.getuid()),FORGE_GID=str(os.getgid()))
            def restore(candidate,*args):
                if args[-1]=='restore':
                    (Path(candidate['STATE_DIR'])/'forge.sqlite').write_bytes(original)
                    (Path(candidate['STATE_DIR'])/'forge.sqlite').chmod(0o600)
            with patch.object(reset,'active_env',return_value=env),patch.object(reset,'stopped_image',return_value='fixture'), \
                    patch.object(reset,'ask') as ask,patch.object(reset,'compose') as compose:
                ask.return_value='no'
                with self.assertRaisesRegex(SystemExit,'cancelled'):
                    reset.prepare(root,new)
                compose.assert_not_called()
                ask.return_value='RESET '+identity
                with self.assertRaisesRegex(SystemExit,'database path'):
                    reset.prepare(root,new)
                self.assertFalse(new.exists())
                compose.side_effect=restore
                ask.side_effect=['RESET '+identity,'fresh']
                reset.prepare(root,new)
                self.assertTrue(new.is_dir())
                self.assertFalse(list(new.iterdir()))
                self.assertEqual(db.read_bytes(),original)
                with self.assertRaisesRegex(SystemExit,'new sibling'):
                    reset.prepare(root,new)
