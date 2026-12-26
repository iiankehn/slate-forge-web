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


if __name__ == '__main__':
    unittest.main()
