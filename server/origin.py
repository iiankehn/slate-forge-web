"""Offline origin change for one pinned, enrolled Compose installation."""
import argparse
import fcntl
import ipaddress
import json
import os
from pathlib import Path
import sqlite3
import tempfile
import time
from contextlib import closing
from itertools import zip_longest

from setup import address, ask, atomic, authority, certificate, hostname, public_engine, require, validate
from update import (COMMIT, active_env, check_state, compose, image_id, installed_writer,
                    output, promote, remove_writer, require_update_space, rollback, verify)

RUN = ('run','--rm','-T','--no-deps','forge')
TABLES = ('accounts','docs','settings','notices','account_access','admin_activity','identities','passkeys')


def destination(cfg, host, ip, private_host=None):
    require(sum(map(bool,(host,ip,private_host)))==1,'Choose one new address.')
    if private_host:
        require(cfg['mode']=='1' and cfg['host']==cfg['bind']==address(cfg['bind']),
                'Expected a private IP installation.')
        name=hostname(private_host,False)
        require('.' in name and not name.replace('.','').isdigit() and not name.endswith('.localhost'),
                'Use a stable private DNS hostname.')
        return dict(cfg,host=name)
    if host:
        require(cfg['mode']=='1' and cfg['host']==cfg['bind']==address(cfg['host']),
                'Expected a private IPv4 installation.')
        return dict(cfg,mode='3',host=hostname(host,True),bind='127.0.0.1')
    if cfg['mode']=='1':
        require(cfg['host']!=cfg['bind'] and address(ip)==cfg['bind'],'Return to the original private interface.')
        return dict(cfg,host=ip)
    require(cfg['mode']=='3' and cfg['bind']=='127.0.0.1','Expected a public-mode installation.')
    private=address(ip)
    require(not ipaddress.ip_address(private).is_multicast,'Choose a private IPv4 address.')
    return dict(cfg,mode='1',host=private,bind=private)


def compare(db, prior, changed):
    for table in TABLES:
        if table=='identities':
            # Old previews may have inert records. Preserve them without
            # requiring or creating this table on newer installations.
            query="SELECT 1 FROM sqlite_schema WHERE type='table' AND name='identities'"
            present=prior.execute(query).fetchone()
            require(present==db.execute(query).fetchone(),'Legacy storage mismatch.')
            if not present:
                continue
        columns='*'
        if changed:
            if table=='passkeys':
                require(not db.execute('SELECT 1 FROM '+table).fetchone(),'Stale origin credentials.')
                continue
            if table=='docs':
                columns='id,owner,rev,body,receipt'
            if table=='settings':
                columns='id,allowExport'
        query=f'SELECT {columns} FROM {table} ORDER BY 1,2'
        for a,b in zip_longest(db.execute(query),prior.execute(query)):
            require(a==b,'Record mismatch in '+table)


def require_fallback(db):
    require(not db.execute('SELECT 1 FROM accounts WHERE secret IS NOT NULL AND password IS NULL').fetchone(),
            'Every enrolled account needs a fallback password before changing address. Use Server account and verify password plus authenticator sign-in first.')


def convert(source, target, installation, old, new):
    require(source.is_file() and target.is_file() and not source.samefile(target),
            'Missing or aliased candidate.')
    with closing(sqlite3.connect(source.as_uri()+'?mode=ro',uri=True)) as prior, \
         closing(sqlite3.connect(target.as_uri()+'?mode=rw',uri=True)) as db:
        db.execute('PRAGMA synchronous=FULL')
        db.execute('BEGIN IMMEDIATE')
        compare(db,prior,False)
        require(db.execute('SELECT id,origin FROM settings').fetchall()==[(installation,old)],
                'Wrong source identity.')
        require_fallback(db)
        require(db.execute('SELECT 1 FROM accounts WHERE steward=1 AND password IS NOT NULL AND secret IS NOT NULL').fetchone(),
                'Enroll the steward with local MFA first.')
        db.execute('UPDATE settings SET origin=?',(new,))
        db.execute('UPDATE docs SET lease=NULL,holder=NULL,expires=NULL')
        db.execute('DELETE FROM passkeys')
        compare(db,prior,True)
        require(db.execute('PRAGMA integrity_check').fetchall()==[('ok',)] and
                not db.execute('PRAGMA foreign_key_check').fetchone(),'Invalid candidate.')
        db.commit()


def sync(directory):
    fd=os.open(directory,os.O_DIRECTORY|os.O_RDONLY)
    try:
        os.fsync(fd)
    finally:
        os.close(fd)


def finish(root, journal, record):
    stage=Path(record['stage'])
    saved=stage/'previous'
    cfg=record['cfg']
    candidate=record['candidate']
    require(record['phase']=='promote' and stage.parent==root and stage.resolve()==stage
            and image_id(candidate['FORGE_IMAGE'])==record['newId'] and check_state(candidate)[0]==2,
            'Retain all files and investigate the pending promotion.')
    # Only switch configuration. Never repeat the database conversion on resume.
    if (stage/'tls').exists():
        validate(stage/'tls',cfg['host'],True)
        if not (saved/'tls').exists():
            (root/'tls').rename(saved/'tls')
            sync(saved)
            sync(root)
        (stage/'tls').rename(root/'tls')
        sync(root)
        sync(stage)
    validate(root/'tls',cfg['host'],True)
    for name in ('edge','forge-public.crt'):
        if (root/name).exists() and not (saved/name).exists():
            (root/name).rename(saved/name)
            sync(saved)
            sync(root)
    if cfg['mode']=='1':
        atomic(root/'forge-public.crt',(root/'tls/fullchain.pem').read_bytes())
    for name in ('installation.json','initialized'):
        atomic(root/name,json.dumps(cfg,sort_keys=True).encode())
    promote(root,journal,cfg,record)
    sync(root)
    print('Backend verified. Previous configuration and backups retained in',stage)
    print('Prepare the separate trusted proxy before admitting clients.' if cfg['mode']=='3'
          else 'Verify and trust the new forge-public.crt on each client before connecting.')


def migrate(root, host=None, ip=None, resume=False, private_host=None):
    journal=root/'origin-pending.json'
    require(not journal.is_symlink() and not (root/'update-pending.json').exists(),
            'Resolve any pending software update first.')
    if resume:
        require(journal.is_file(),'No origin change to resume.')
        record=json.loads(journal.read_text())
        if record['phase']=='verify':
            rollback(root,journal,record['previous'],record)
            return
        return finish(root,journal,record)
    require(not journal.exists(),'Use --resume for the existing change.')
    cfg=json.loads((root/'installation.json').read_text())
    old=active_env(root)
    new=destination(cfg,host,ip,private_host)
    origin='https://'+authority(new)
    require((root/'initialized').read_text()==json.dumps(cfg,sort_keys=True)
            and old['INSTALLATION']==cfg['id'] and old['COMPOSE_PROJECT_NAME']=='forge-'+cfg['id']
            and old['ORIGIN']=='https://'+authority(cfg) and old['BIND_IP']==cfg['bind']
            and old['PORT']==str(cfg['port']) and 1024<=cfg['port']<=65535
            and old['TLS_DIR']==str(root/'tls') and Path(old['STATE_DIR']).is_relative_to(root)
            and old['FORGE_UID']==str(os.getuid()) and old['FORGE_GID']==str(os.getgid())
            and COMMIT.fullmatch(old.get('FORGE_REVISION','')) and check_state(old)[0]==2,
            'Require an intact, pinned installation. Run the verified updater first.')
    for name in ('tls','edge','forge-public.crt','compose.env','installation.json','initialized'):
        require(not (root/name).is_symlink(),'Unexpected installation symlink.')
    with closing(sqlite3.connect((Path(old['STATE_DIR'])/'forge.sqlite').as_uri()+'?mode=ro',uri=True)) as db:
        tables={row[0] for row in db.execute("SELECT name FROM sqlite_schema WHERE type='table'")}
        require_fallback(db)
        require(set(TABLES)-{"identities"}<=tables and db.execute(
            'SELECT 1 FROM accounts WHERE steward=1 AND password IS NOT NULL AND secret IS NOT NULL').fetchone(),
            'Update the existing installation and enroll the steward first.')
    public_engine()
    require(not output('docker','ps','-aq','--filter','label=com.docker.compose.project=forge-edge-'+cfg['id']),
            'Take down the edge project first.')
    validate(root/'tls',cfg['host'],True)
    revision=old['FORGE_REVISION']
    digest=image_id(old['FORGE_IMAGE'])
    require(output('docker','inspect','--format','{{.Image}}',installed_writer(old))==digest,
            'Running image mismatch.')
    verify(cfg,root,revision,False)
    source=Path(old['STATE_DIR'])
    require_update_space(root,source,2)
    print('Change',old['ORIGIN'],'to',origin,'using the same installation identity.')
    print('Save and close every client. Offline drafts and settings stay in their original browsers.')
    print('Stop if any client is unconfirmed. Verify password, TOTP and recovery access.')
    print('Passkeys will be removed. Sessions end. Stop all proxies.')
    require(ask('Confirm all clients synced and local MFA works. Type the exact OLD URL')==old['ORIGIN'],
            'No change made.')
    stage=Path(tempfile.mkdtemp(prefix='origin-',dir=root))
    for name in ('previous','backup','state','original-backup'):
        (stage/name).mkdir(mode=0o700)
    for name in ('installation.json','initialized','compose.env'):
        atomic(stage/'previous'/name,(root/name).read_bytes())
    certificate(stage,new,False)
    for file in ('key.pem','fullchain.pem'):
        with (stage/'tls'/file).open('rb') as stream:
            os.fsync(stream.fileno())
    sync(stage/'tls')
    candidate=dict(old,ORIGIN=origin,BIND_IP=new['bind'],STATE_DIR=str(stage/'state'),BACKUP_DIR=str(stage/'backup'))
    test=dict(candidate,TLS_DIR=str(stage/'tls'))
    original=dict(old,BACKUP_DIR=str(stage/'original-backup'))
    record=dict(phase='verify',stage=str(stage),previous=cfg,cfg=new,old=old,candidate=candidate,
                target=revision,newId=digest,oldId=digest)
    require_update_space(root,source,2)
    sync(stage)
    atomic(journal,json.dumps(record).encode())
    try:
        remove_writer(old)
        _,expiry=check_state(old)
        require(expiry<=time.time()*1000,'An edit lease is still active. Close documents and wait.')
        compose(original,*RUN,'backup')
        compose(dict(original,STATE_DIR=test['STATE_DIR']),*RUN,'restore')
        convert(source/'forge.sqlite',stage/'state/forge.sqlite',cfg['id'],old['ORIGIN'],origin)
        compose(test,*RUN,'backup')
        compose(dict(test,FORGE_VERIFY_ONLY='1'),'up','-d','--no-build','--force-recreate','forge')
        verify(new,stage,revision,True)
        require(ask('Read-only checks passed. To accept writes and end rollback type the exact NEW URL')==origin,
                'Cancelled before promotion.')
        room=os.statvfs(stage/'state')
        require(room.f_bavail*100>room.f_blocks*5,'Insufficient space to promote.')
        remove_writer(test)
    except (Exception,SystemExit,KeyboardInterrupt):
        rollback(root,journal,cfg,record)
        raise
    record['phase']='promote'
    atomic(journal,json.dumps(record).encode())
    finish(root,journal,record)


if __name__=='__main__':
    parser=argparse.ArgumentParser()
    parser.add_argument('--installation-dir',type=Path,required=True)
    choice=parser.add_mutually_exclusive_group(required=True)
    choice.add_argument('--to-private-host')
    choice.add_argument('--to-host')
    choice.add_argument('--to-ip')
    choice.add_argument('--resume',action='store_true')
    args=parser.parse_args()
    root=args.installation_dir.expanduser().resolve()
    os.umask(0o077)
    require(os.getuid()!=0 and root.stat().st_uid==os.getuid() and root.stat().st_mode&0o077==0
            and not (root/'lock').is_symlink(),'Use the existing private directory as its regular owner.')
    with (root/'lock').open('a') as lock:
        fcntl.flock(lock,fcntl.LOCK_EX|fcntl.LOCK_NB)
        migrate(root,args.to_host,args.to_ip,args.resume,args.to_private_host)
