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
        for name in ('127.0.0.1', 'studio'):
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
        for value in ['0.0.0.0','8.8.8.8']:
            with self.assertRaises(SystemExit):
                setup.address(value)
        with self.assertRaises(SystemExit):
            setup.hostname('127.0.0.1', True)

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

    def test_existing_engine_is_untouched(self):
        with patch('setup.shutil.which',return_value='installed'), patch('setup.docker_offer') as install, \
                patch('setup.run',return_value=subprocess.CompletedProcess([],0,stdout='2.40.3')):
            setup.prerequisites()
            install.assert_not_called()


if __name__ == '__main__':
    unittest.main()
