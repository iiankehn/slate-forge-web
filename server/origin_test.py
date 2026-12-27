import sqlite3
import tempfile
import unittest
from pathlib import Path
from origin import destination, convert

class OriginTests(unittest.TestCase):
    def test_only_supported_pairs(self):
        private=dict(host='127.0.0.1',mode='1',bind='127.0.0.1',port=18443,id='same')
        local=destination(private,None,None,'forge.home.arpa')
        self.assertEqual(local,dict(private,host='forge.home.arpa'))
        self.assertEqual(destination(local,None,private['bind']),private)
        with self.assertRaises(SystemExit):
            destination(private,None,None,'192.168.1.1')
        public=destination(private,'forge.example.org',None)
        self.assertEqual(public['bind'],'127.0.0.1')
        self.assertEqual(destination(public,None,'127.0.0.1'),private)
        for args in [(private,None,'127.0.0.1'),(private,'127.0.0.1',None),
                     (public,'another.example.org',None),(public,None,'0.0.0.0')]:
            with self.assertRaises(SystemExit):
                destination(*args)

    def test_reject_mismatch_and_keep_records(self):
        with tempfile.TemporaryDirectory() as name:
            source=Path(name)/'source'
            target=Path(name)/'candidate'
            db=sqlite3.connect(source)
            db.executescript("""
              CREATE TABLE settings(id,origin,allowExport);
              INSERT INTO settings VALUES('instance','old',0);
              CREATE TABLE accounts(name,steward,password,secret);
              INSERT INTO accounts VALUES('a',1,'synthetic','synthetic');
              CREATE TABLE docs(id,owner,rev,body,receipt,lease,holder,expires);
              INSERT INTO docs VALUES('x','a',5,'manuscript','receipt','key','holder',0);
              CREATE TABLE account_access(name,state);
              CREATE TABLE notices(id,text);
              CREATE TABLE admin_activity(id,kind);
              CREATE TABLE identities(provider,subject);
              INSERT INTO identities VALUES('apple','sample');
              CREATE TABLE passkeys(id,label);
              INSERT INTO passkeys VALUES(1,'sample');
            """)
            db.close()
            before=source.read_bytes()
            target.write_bytes(before)
            with self.assertRaises(SystemExit):
                convert(source,target,'wrong','old','new')
            convert(source,target,'instance','old','new')
            self.assertEqual(before,source.read_bytes())
            db=sqlite3.connect(target)
            self.assertEqual(db.execute('SELECT * FROM docs').fetchone(),('x','a',5,'manuscript','receipt',None,None,None))
            self.assertEqual(db.execute('SELECT * FROM settings').fetchone(),('instance','new',0))
            self.assertEqual(db.execute('SELECT * FROM identities').fetchall(),[('apple','sample')])
            self.assertFalse(db.execute('SELECT * FROM passkeys').fetchall())
            db.close()
            with self.assertRaises(SystemExit):
                convert(source,target,'instance','old','new')

    def test_passwordless_writer_blocks_cutover_even_with_enrolled_steward(self):
        from origin import require_fallback
        db=sqlite3.connect(':memory:')
        self.addCleanup(db.close)
        db.executescript('''
            CREATE TABLE accounts(name,password,secret);
            INSERT INTO accounts VALUES('steward','hash','totp'),('writer',NULL,'totp'),('invited',NULL,NULL);
        ''')
        with self.assertRaisesRegex(SystemExit,'fallback password'):
            require_fallback(db)
        db.execute("UPDATE accounts SET password='hash' WHERE name='writer'")
        require_fallback(db)
