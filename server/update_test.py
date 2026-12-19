from types import SimpleNamespace
import unittest
from unittest.mock import patch
from update import installed_writer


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


if __name__ == '__main__':
    unittest.main()
