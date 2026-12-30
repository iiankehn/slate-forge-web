"""Host-only reset by replacement. Never erase an existing installation."""
import fcntl
import json
import os
from pathlib import Path
import re
import sqlite3
import subprocess
import sys
import tempfile
import time

from setup import HERE, ask, authority, require
from update import active_env, check_state, compose, output, require_update_space


def stopped_image(env):
    containers = compose(env, 'ps', '--all', '--quiet', 'forge', capture_output=True, text=True).stdout.splitlines()
    require(len(containers)==1 and re.fullmatch('[a-f0-9]{12,64}', containers[0]),
            'Expected one existing stopped Forge container.')
    info = '{{.State.Status}} {{.Image}} {{range .Mounts}}{{if eq .Destination "/data"}}{{.Source}}{{end}}{{end}}'
    status, image, source = output('docker','inspect','--format',info,containers[0]).split(' ',2)
    require(status=='exited' and source==env['STATE_DIR'] and re.fullmatch('sha256:[a-f0-9]{64}',image),
            'Stop the selected instance and check its data mount first.')
    return image


def prepare(root, destination):
    require(not destination.exists() and not destination.is_symlink() and
            destination.parent==root.parent and destination.resolve()==destination and
            not destination.is_relative_to(HERE.parent), 'Choose a new sibling directory outside Git.')
    for name in ('update-pending.json','origin-pending.json'):
        require(not (root/name).exists() and not (root/name).is_symlink(),'Finish pending maintenance first.')
    env = active_env(root)
    cfg = json.loads((root/'installation.json').read_text())
    identity = cfg['id']
    data = Path(env['STATE_DIR'])
    require(re.fullmatch('[0-9a-f]{32}', identity) and
            (root/'initialized').read_text()==json.dumps(cfg,sort_keys=True) and
            env['INSTALLATION']==identity and env['ORIGIN']=='https://'+authority(cfg) and
            env['COMPOSE_PROJECT_NAME']=='forge-'+identity and data.is_relative_to(root)
            and data==data.resolve() and env['TLS_DIR']==str(root/'tls') and
            env['FORGE_UID']==str(os.getuid()) and env['FORGE_GID']==str(os.getgid()),
            'Installation identity or mount mismatch.')
    version, expires = check_state(env)
    require(version==2 and expires<=time.time()*1000,'Wait for all leases to expire on a current installation.')
    image = stopped_image(env)
    print('Reset by replacement:', root, env['ORIGIN'], identity, 'data', data, 'new installation', destination)
    print('All accounts, documents, Studio, settings and grants start empty. Old data and backups remain private.')
    print('Unsynced browser drafts will not transfer. Changes on the replacement cannot be merged automatically.')
    require(ask('After syncing all clients and stopping access, type RESET '+identity)=='RESET '+identity,
            'Reset cancelled.')
    require_update_space(root,data,version)
    require(stopped_image(env)==image,'Selected container changed.')
    archive=Path(tempfile.mkdtemp(prefix='before-reset-',dir=root))
    backup=archive/'backup'
    restore=archive/'restore'
    backup.mkdir(mode=0o700)
    restore.mkdir(mode=0o700)
    pinned={**env,'FORGE_IMAGE':image,'BACKUP_DIR':str(backup)}
    offline=('run','--rm','-T','--no-deps','--pull','never','forge')
    compose(pinned,*offline,'backup')
    checked={**pinned,'STATE_DIR':str(restore)}
    compose(checked,*offline,'restore')
    require(check_state(checked)[0]==2 and stopped_image(env)==image,'Restore verification failed.')
    print('Verified offline restore in',archive)
    print('Keep this entire installation including TLS and configuration. Copy it to independent protected storage.')
    require(ask('After securing that copy, type the new directory name')==destination.name,'Reset cancelled.')
    require(stopped_image(env)==image,'Selected container changed.')
    destination.mkdir(mode=0o700)
    print('Ready for a fresh installation at',destination)
    print('Keep the original stopped. Use normal setup in the new directory with a new trusted origin.')


def main():
    require(os.getuid()!=0 and len(sys.argv)==3,'As the owner, supply the old and new installation directories.')
    os.umask(0o077)
    root=Path(sys.argv[1]).expanduser().absolute()
    require(root==root.resolve() and root.is_dir() and root.stat().st_uid==os.getuid()
            and root.stat().st_mode & 0o077==0 and not (root/'lock').is_symlink(),'Check owner-only installation path.')
    with (root/'lock').open('a') as lock:
        fcntl.flock(lock,fcntl.LOCK_EX|fcntl.LOCK_NB)
        prepare(root,Path(sys.argv[2]).expanduser().absolute())


if __name__=='__main__':
    try:
        main()
    except (KeyError,ValueError,EOFError,OSError,KeyboardInterrupt,sqlite3.Error,subprocess.CalledProcessError):
        sys.exit('Verification interrupted. Keep the original stopped and preserve its files. Do not activate a replacement.')
