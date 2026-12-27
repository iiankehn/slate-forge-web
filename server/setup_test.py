"""No network, daemon changes, ACME orders or persistent credentials."""
import contextlib
import io
from pathlib import Path
import subprocess
import tempfile
import unittest
from unittest.mock import patch

import setup


class InstallerTest(unittest.TestCase):
    def setUp(self):
        temp = tempfile.TemporaryDirectory()
        self.addCleanup(temp.cleanup)
        self.root = Path(temp.name)
        output = contextlib.redirect_stdout(io.StringIO())
        output.__enter__()
        self.addCleanup(output.__exit__, None, None, None)

    def test_san_and_resumption(self):
        for name in ('127.0.0.1', 'forge.home.arpa'):
            directory = self.root / name
            directory.mkdir()
            cfg = dict(host=name, mode='1')
            setup.certificate(directory, cfg, False)
            cert = directory/'tls/fullchain.pem'
            before = cert.read_bytes()
            self.assertIn(name, subprocess.check_output(['openssl','x509','-in',cert,'-noout','-ext','subjectAltName'],text=True))
            setup.certificate(directory, cfg, False)
            self.assertEqual(before, cert.read_bytes())
            self.assertNotIn(b'PRIVATE KEY', before)

    def test_private_default_and_public_bind_refusal(self):
        with patch('builtins.input', side_effect=['','','','','yes']):
            cfg = setup.choices()
        self.assertEqual(cfg['bind'], '127.0.0.1')
        self.assertEqual(cfg['host'],'localhost')
        for host in ['forge.home.arpa','192.168.1.24']:
            with patch('setup.socket.socket'), patch('builtins.input',side_effect=['1','192.168.1.24',host,'','yes']):
                self.assertEqual(setup.choices()['host'],host)
        for value in ['0.0.0.0','8.8.8.8']:
            with self.assertRaises(SystemExit):
                setup.address(value)
        with self.assertRaises(SystemExit):
            setup.hostname('127.0.0.1', True)

    def test_explicit_proxy_mode_uses_private_backend_and_distinct_authority(self):
        with patch('setup.docker_output',return_value='28.1.0'), patch('builtins.input',side_effect=['3','forge.example.org','','yes']):
            cfg=setup.choices()
        self.assertEqual((cfg['mode'],cfg['bind'],cfg['port']),('3','127.0.0.1',8443))
        self.assertEqual(setup.authority(cfg),'forge.example.org')
        with self.assertRaises(SystemExit):
            setup.authority(dict(cfg,bind='192.168.1.1'))
        with self.assertRaises(SystemExit):
            setup.authority(dict(cfg,host='127.0.0.1'))
        with patch('setup.docker_output',return_value='27.5.1'), self.assertRaises(SystemExit):
            setup.public_engine()
        with patch('setup.docker_output',return_value='29.0.0'), patch('builtins.input',side_effect=['3','forge.example.org','','no']), self.assertRaises(SystemExit):
            setup.choices()
        setup.certificate(self.root,cfg,False)
        setup.validate(self.root/'tls',cfg['host'],True)
        self.assertEqual(setup.authority(dict(cfg,mode='1')),'forge.example.org:8443')

    def test_dns_challenge_fails_closed(self):
        with patch('builtins.input', side_effect=['2','','studio.example.org','','yes']):
            cfg = setup.choices()
        with patch('builtins.input',return_value='yes'), patch('setup.shutil.which',return_value='certbot'), \
                patch('setup.run', side_effect=subprocess.CalledProcessError(1,'certbot')) as run:
            with self.assertRaises(subprocess.CalledProcessError):
                setup.certificate(self.root, cfg, False)
            command = run.call_args.args
            self.assertEqual(command[:3], ('certbot','certonly','--manual'))
            self.assertEqual(command[command.index('--preferred-challenges')+1], 'dns')
            self.assertEqual(command[command.index('-d')+1], cfg['host'])
            self.assertNotIn('--standalone', command)
            self.assertFalse((self.root/'tls').exists())

    def test_missing_store_does_not_reinitialize(self):
        with patch('builtins.input',side_effect=['','','','','yes']):
            cfg = setup.choices()
        (self.root/'installation.json').write_text(setup.json.dumps(cfg))
        (self.root/'initialized').write_text(setup.json.dumps(cfg,sort_keys=True))
        (self.root/'installation.json').chmod(0o600)
        with patch('setup.run') as run:
            with self.assertRaisesRegex(SystemExit, 'Missing or changed storage'):
                setup.setup(self.root, False)
            run.assert_not_called()
        self.assertFalse((self.root/'state').exists())

    def test_ubuntu_declining_packages_never_elevates(self):
        with patch('setup.platform.freedesktop_os_release',return_value={'ID':'ubuntu','VERSION_ID':'24.04'}), \
                patch('setup.shutil.which',return_value='installed'), patch('setup.run') as run, \
                patch('setup.Path.exists',return_value=False), patch('builtins.input',return_value='no'), \
                patch('setup.subprocess.run',return_value=subprocess.CompletedProcess([],0,stdout='')):
            setup.docker_offer()
            run.assert_not_called()

    def test_ubuntu_bootstrap_requires_explicit_consent(self):
        for version in ('24.04','26.04'):
            with self.subTest(version=version), \
                    patch('setup.platform.freedesktop_os_release',return_value={'ID':'ubuntu','VERSION_ID':version}), \
                    patch('setup.shutil.which',return_value='/usr/bin/tool'), patch('setup.run') as run, \
                    patch('setup.Path.exists',return_value=False), patch('builtins.input',side_effect=['no','yes']), \
                    patch('setup.installed_packages',return_value=set()):
                setup.docker_offer()
                run.assert_not_called()
                setup.docker_offer()
                self.assertEqual([cmd.args for cmd in run.call_args_list], [
                    ('sudo','apt-get','update'),
                    ('sudo','apt-get','--no-remove','--no-upgrade','install','docker.io','docker-compose-v2','docker-buildx')
                ])

    def test_missing_plugin_matches_cli_and_never_replaces_engine(self):
        for packages,cli,plugin in [
            ({'docker.io','docker-compose-v2'},'docker.io','docker-buildx'),
            ({'docker-ce','docker-ce-cli'},'docker-ce-cli','docker-buildx-plugin'),
            ({'docker.io','docker-ce-cli'},'docker.io',None),
            ({'docker.io'},'unmanaged',None),
            ({'docker.io','docker-buildx'},'docker.io',None)
        ]:
            with self.subTest(packages=packages), patch('setup.ubuntu_version',return_value='26.04'), \
                    patch('setup.shutil.which',return_value='/usr/bin/docker'), \
                    patch('setup.installed_packages',return_value=packages), \
                    patch('setup.subprocess.run',return_value=subprocess.CompletedProcess([],0,stdout=cli+': /usr/bin/docker')), \
                    patch('builtins.input',return_value='yes') as consent, \
                    patch('setup.run',return_value=subprocess.CompletedProcess([],0,stdout=f'Inst {plugin} (1.0)')) as run:
                setup.docker_offer(('buildx',))
                if plugin:
                    consent.assert_called_once()
                    self.assertEqual(run.call_args.args, ('sudo','apt-get','--no-remove','--no-upgrade','install',plugin))
                else:
                    consent.assert_not_called()
                    run.assert_not_called()

    def test_buildx_repair_refuses_unexpected_packages(self):
        with patch('setup.ubuntu_version',return_value='26.04'), \
                patch('setup.shutil.which',return_value='/usr/bin/docker'), \
                patch('setup.installed_packages',return_value={'docker.io'}), \
                patch('setup.subprocess.run',return_value=subprocess.CompletedProcess([],0,stdout='docker.io: /usr/bin/docker')), \
                patch('builtins.input',return_value='yes'), \
                patch('setup.run',return_value=subprocess.CompletedProcess([],0,stdout='Inst docker-buildx (1)\nInst docker.io (2)')) as run:
            with self.assertRaisesRegex(SystemExit,'Unexpected package changes'):
                setup.docker_offer(('buildx',))
            self.assertEqual([cmd.args for cmd in run.call_args_list if cmd.args[0]=='sudo'],
                             [('sudo','apt-get','update')])

    def test_missing_buildx_stops_before_directory_or_certificate(self):
        with patch('setup.shutil.which',return_value='installed'),patch('setup.docker_offer') as offer, \
                patch('setup.plugins',return_value=('2.40.3','')), patch('setup.ask') as ask, \
                patch('setup.Path.mkdir') as mkdir, patch('setup.sys.argv',['setup.py']), patch('setup.os.umask'):
            with self.assertRaisesRegex(SystemExit,'Buildx unavailable'):
                setup.main()
            offer.assert_called_once_with(('buildx',))
            mkdir.assert_not_called()
            ask.assert_not_called()

    def test_existing_engine_is_untouched(self):
        for state in ('running','stopped'):
            def output(*args):
                return {'compose':'2.40.3','info':'Server','buildx':'Buildx' if args==('buildx','version')
                        else f'Status: {state}\nBuildKit version: v0.34.0'}[args[0]]
            with patch('setup.shutil.which',return_value='installed'), patch('setup.docker_offer') as install, \
                    patch('setup.docker_output',side_effect=output), patch.dict('os.environ',DOCKER_BUILDKIT='1'):
                if state=='running':
                    setup.prerequisites()
                else:
                    with self.assertRaisesRegex(SystemExit,'BuildKit is unavailable'):
                        setup.prerequisites()
                install.assert_not_called()



class ResumeStorageTests(unittest.TestCase):
    def setUp(self):
        output=contextlib.redirect_stdout(io.StringIO())
        output.__enter__()
        self.addCleanup(output.__exit__,None,None,None)

    def test_missing_or_truncated_config_cannot_reactivate_original_storage(self):
        with tempfile.TemporaryDirectory() as directory:
            root=Path(directory)
            cfg=dict(id='a'*32,bind='127.0.0.1',host='localhost',mode='1',port=18443)
            for name in ('state','backup','tls','update-fixture'):
                (root/name).mkdir()
            for name in ('initialized','installation.json'):
                setup.atomic(root/name,setup.json.dumps(cfg,sort_keys=True).encode())
            path=root/'state/forge.sqlite'
            with setup.sqlite3.connect(path) as db:
                db.executescript('PRAGMA user_version=2;CREATE TABLE settings(id,origin);')
                db.execute('INSERT INTO settings VALUES(?,?)',(cfg['id'],'https://localhost:18443'))
            path.chmod(0o600)
            before=path.read_bytes()
            for contents in (None,b"STATE_DIR='/missing'\n"):
                if contents:
                    setup.atomic(root/'compose.env',contents)
                with patch('setup.certificate') as certificate,patch('setup.run') as run:
                    with self.assertRaisesRegex(SystemExit,'configuration'):
                        setup.setup(root,False)
                    certificate.assert_not_called()
                    run.assert_not_called()
                self.assertEqual(path.read_bytes(),before)

            # After a successful update, both the original and the active
            # database can match the installation ID. Only use the active path.
            import update
            state=root/'update-fixture'
            (state/'forge.sqlite').write_bytes(before)
            (state/'forge.sqlite').chmod(0o600)
            env=dict(COMPOSE_PROJECT_NAME='forge-'+cfg['id'],ORIGIN='https://localhost:18443',
                     INSTALLATION=cfg['id'],PORT='18443',BIND_IP=cfg['bind'],FORGE_UID=str(setup.os.getuid()),
                     FORGE_GID=str(setup.os.getgid()),STATE_DIR=str(state),BACKUP_DIR=str(root/'backup'),
                     TLS_DIR=str(root/'tls'),FORGE_IMAGE='fixture:approved',FORGE_REVISION='b'*40)
            update.publish_env(root,env)
            with patch('setup.run') as run,patch('setup.certificate'),patch('setup.probe'):
                run.return_value.stdout=b'image'
                (root/'tls/fullchain.pem').write_bytes(b'fixture')
                setup.setup(root,False)
                compose=next(call for call in run.call_args_list if call.args[:2]==('docker','compose'))
                self.assertEqual(compose.kwargs['env']['STATE_DIR'],str(state))
            self.assertEqual(update.active_env(root),env)
            self.assertEqual(path.read_bytes(),before)


if __name__ == '__main__':
    unittest.main()
