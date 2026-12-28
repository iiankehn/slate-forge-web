"""Operator-initiated Compose cutover. The installation lock belongs to setup.py."""
import fcntl
import http.client
import json
import os
from pathlib import Path
import re
import shlex
import socket
import sqlite3
import ssl
import subprocess
import tempfile
import time

from setup import HERE, ask, atomic, require, run, probe, authority, public_engine

REQUIRED_KEYS = ('COMPOSE_PROJECT_NAME','ORIGIN','INSTALLATION','PORT','BIND_IP','FORGE_UID','FORGE_GID',
        'STATE_DIR','TLS_DIR','BACKUP_DIR')
KEYS = REQUIRED_KEYS + ('FORGE_IMAGE','FORGE_REVISION','FORGE_WEB_ORIGIN')
COMMIT = re.compile(r'[a-f0-9]{40}')


def active_env(root):
    path = root/'compose.env'
    require(path.is_file() and not path.is_symlink(), 'Restore the installation compose.env before updating.')
    env = {}
    for line in path.read_text().splitlines():
        key, sep, value = line.partition('=')
        require(sep and key in KEYS and key not in env, 'Unexpected installation configuration.')
        value = value[1:-1] if value.startswith("'") and value.endswith("'") else value
        require(value and not any(c in value for c in ("'",'\n','\r','\\')), 'Invalid installation configuration.')
        env[key] = value
    if 'FORGE_WEB_ORIGIN' in env:
        client = env['FORGE_WEB_ORIGIN']
        match = re.fullmatch(r'https://[a-z0-9.-]+(?::([1-9][0-9]{0,4}))?',client)
        require(match and (not match[1] or (int(match[1]) <= 65535 and match[1] != '443'))
                and client != env.get('ORIGIN'), 'Invalid Web client origin.')
    return env


def publish_env(root, env):
    atomic(root/'compose.env', ''.join(f"{key}='{env[key]}'\n" for key in KEYS if key in env).encode())


def compose(env, *args, **opts):
    # Inherited Compose overrides must not redirect the project or its mounts.
    base = {k:v for k,v in os.environ.items() if not k.startswith(('COMPOSE_','FORGE_'))}
    offline = ('-f',HERE/'compose.backup.yaml') if args[:1]==('run',) and args[-2:]==('forge','backup') else ()
    return run('docker','compose','--env-file','/dev/null','-p',env['COMPOSE_PROJECT_NAME'],
               '-f',HERE/'compose.yaml',*offline,*args,env={**base,**env},**opts)


def output(*args):
    return run(*args,capture_output=True,text=True).stdout.strip()


def image_id(tag):
    return output('docker','image','inspect','--format','{{.Id}}',tag)


def check_state(env):
    directory = Path(env['STATE_DIR'])
    path = directory/'forge.sqlite'
    require(path.is_file() and path.resolve()==path and path.stat().st_mode & 0o077==0,
            'Missing or unexpected database path.')
    with sqlite3.connect(path.as_uri()+'?mode=ro',uri=True) as db:
        require(db.execute('SELECT id,origin FROM settings').fetchall()==[(env['INSTALLATION'],env['ORIGIN'])]
                and db.execute('PRAGMA quick_check').fetchall()==[('ok',)], 'Storage does not match installation.')
        version, = db.execute('PRAGMA user_version').fetchone()
        require(version in (1,2),'Unsupported storage version.')
        expires, = db.execute('SELECT max(expires) FROM docs').fetchone()
        return version, expires or 0


def build(target, tag):
    if subprocess.run(['git','-C',HERE.parent,'cat-file','-e',target+'^{commit}'],
                      stdout=subprocess.DEVNULL,stderr=subprocess.DEVNULL).returncode:
        run('git','-C',HERE.parent,'fetch','https://github.com/iiankehn/slate-forge-web.git',target)
    sha = output('git','-C',HERE.parent,'rev-parse','--verify',target+'^{commit}')
    require(sha==target,'Provide the exact locally available approved Git commit.')
    with tempfile.TemporaryDirectory(prefix='forge-build-') as work:
        archive = Path(work)/'source.tar'
        source = Path(work)/'source'
        source.mkdir()
        with archive.open('wb') as stream:
            run('git','-C',HERE.parent,'archive',target,stdout=stream)
        run('tar','-xf',archive,'-C',source)
        args = ['docker','buildx','build','--load','-f',str(source/'server/Dockerfile'),'-t',tag,
                '--label','org.opencontainers.image.revision='+target]
        if Path('/etc/ssl/certs/ca-certificates.crt').is_file():
            args += ['--secret','id=ca,src=/etc/ssl/certs/ca-certificates.crt']
        run(*args,source)


def verify(cfg, root, revision, maintenance):
    probe(cfg,root)
    ctx = ssl.create_default_context(cafile=str(root/'tls/fullchain.pem') if cfg['mode'] in ('1','3') else None)
    for path, expected in [('/health',None),('/','Slate Forge Server'),('/editor/','src="start.js"'),('/editor/app.js',None)]:
        with socket.create_connection((cfg['bind'],cfg['port']),timeout=5) as raw:
            with ctx.wrap_socket(raw,server_hostname=cfg['host']) as conn:
                conn.sendall(f"GET {path} HTTP/1.1\r\nHost: {authority(cfg)}\r\nConnection: close\r\n\r\n".encode())
                response = http.client.HTTPResponse(conn)
                response.begin()
                require(response.status==200,'Candidate HTTPS check failed for '+path)
                body = response.read(262144 if path=='/editor/' else 4096)
                if path=='/health':
                    require(json.loads(body)=={'storage':2,'revision':revision,'maintenance':maintenance},
                            'Candidate version, storage or maintenance mode did not match.')
                elif expected:
                    require(expected.encode() in body,'Unexpected app response for '+path)
                else:
                    require(bool(body),'Missing editor bundle.')

    if maintenance:
        with socket.create_connection((cfg['bind'],cfg['port']),timeout=5) as raw:
            with ctx.wrap_socket(raw,server_hostname=cfg['host']) as conn:
                host=authority(cfg)
                conn.sendall(f"POST /api/home HTTP/1.1\r\nHost: {host}\r\nOrigin: https://{host}\r\nContent-Type: application/json\r\nContent-Length: 2\r\nConnection: close\r\n\r\n{{}}".encode())
                response = http.client.HTTPResponse(conn)
                response.begin()
                require(response.status==503 and json.loads(response.read(4096)).get('error')=='Update verification is in progress.',
                        'Candidate must block application requests while verifying.')


def update(root, target):
    require(os.getuid()!=0,'Run as the regular installation owner.')
    require(output('docker','compose','version','--short').lstrip('v').startswith('2.'),'Use Docker Compose v2.')
    output('docker','info','--format','{{.ServerVersion}}')
    require(COMMIT.fullmatch(target),'Pass a full 40-character Git commit.')
    root = root.expanduser().resolve()
    require(root.is_dir() and root.stat().st_uid==os.getuid() and root.stat().st_mode & 0o077==0,
            'Use the existing owner-only installation directory.')
    require(not (root/'lock').is_symlink(),'Unexpected installation lock.')
    with (root/'lock').open('a') as lock:
        fcntl.flock(lock,fcntl.LOCK_EX|fcntl.LOCK_NB)
        cutover(root,target)


def installed_writer(env):
    services = compose(env,'ps','--all','--quiet','forge',capture_output=True,text=True).stdout.splitlines()
    require(len(services)==1 and re.fullmatch(r'[0-9a-f]{12,64}',services[0]),
            'Expected exactly one existing Forge service container. Check the installation with docker compose ps -a.')
    container = services[0]
    mounted = output('docker','inspect','--format','{{range .Mounts}}{{if eq .Destination "/data"}}{{.Source}}{{end}}{{end}}',container)
    require(mounted==env['STATE_DIR'],'The Forge container uses a different data directory.')
    state = output('docker','inspect','--format','{{.State.Status}}',container)
    if state in ('created','exited'):
        raise SystemExit('The existing Forge container is stopped. Start it with '+shlex.join(['docker','start',container])+', then rerun the update.')
    require(state=='running','Wait for the existing Forge container to be running before updating.')
    return container


def require_update_space(destination, source, version):
    """Budget for parallel on-disk copies and leave a writable reserve."""
    database = source/'forge.sqlite'
    size = database.stat().st_size
    for suffix in ('-wal','-journal'):
        try:
            size += database.with_name(database.name+suffix).stat().st_size
        except FileNotFoundError:
            pass
    filesystem = os.statvfs(destination)
    blocks = filesystem.f_frsize
    require(blocks>0 and filesystem.f_blocks>0,'Cannot measure available space for the update.')
    available = filesystem.f_bavail * blocks
    total = filesystem.f_blocks * blocks
    mib = 1024*1024
    # Backup, candidate, and temporary SQLite work. Conversion can hold
    # old and new pages in the candidate while its rollback journal exists.
    copies = 6 if version==1 else 4
    reserve = max(64*mib,total//20+1)
    needed = copies*size + reserve
    require(available>=needed,
            f'Insufficient space for the update in {destination}. Need at least {(needed+mib-1)//mib:,} MiB, '
            f'with {available//mib:,} MiB available. Free space there and rerun. Server is still online.')


def cutover(root, target):
    require(not (root/'origin-pending.json').exists(), 'Resume the pending origin change first.')
    cfg = json.loads((root/'installation.json').read_text())
    require((root/'initialized').read_text()==json.dumps(cfg,sort_keys=True),'Installation marker mismatch.')
    if cfg['mode']=='3':
        public_engine()
    journal = root/'update-pending.json'
    require(not journal.is_symlink(),'Unexpected update journal.')
    previous = active_env(root)
    require(previous['INSTALLATION']==cfg['id'] and previous['ORIGIN']=='https://'+authority(cfg) and
            previous['COMPOSE_PROJECT_NAME']=='forge-'+cfg['id'] and previous['TLS_DIR']==str(root/'tls') and
            previous['BIND_IP']==cfg['bind'] and previous['PORT']==str(cfg['port']) and
            previous['FORGE_UID']==str(os.getuid()) and previous['FORGE_GID']==str(os.getgid()) and
            Path(previous['STATE_DIR']).is_relative_to(root), 'Installation configuration mismatch.')
    if journal.exists():
        record = json.loads(journal.read_text())
        require(record['target']==target,'Resume the pending update using its original commit.')
        if record['phase']=='verify':
            rollback(root,journal,cfg,record)
            print('Previous version recovered. Run the update again when ready.')
            return
        promote(root,journal,cfg,record)
        return

    version,_ = check_state(previous)
    running = installed_writer(previous)
    if previous.get('FORGE_REVISION')==target:
        verify(cfg,root,target,False)
        print('That revision is already running.')
        return
    old_id = output('docker','inspect','--format','{{.Image}}',running)
    project = previous['COMPOSE_PROJECT_NAME']
    old_tag = project+'-forge:rollback-'+old_id.removeprefix('sha256:')[:16]
    new_tag = project+'-forge:rev-'+target
    build(target,new_tag)
    new_id = image_id(new_tag)
    source = Path(previous['STATE_DIR'])
    require_update_space(root,source,version)
    run('docker','image','tag',old_id,old_tag)
    require(ask('Save and close all Forge sessions now. Stop Server and update? Type yes')=='yes','Update cancelled.')
    require_update_space(root,source,version)
    update_dir = Path(tempfile.mkdtemp(prefix='update-',dir=root))
    for name in ('state','backup'):
        (update_dir/name).mkdir()
    fs_backup = str(update_dir/'backup')
    candidate = {**previous,'STATE_DIR':str(update_dir/'state'),'BACKUP_DIR':fs_backup,
                 'FORGE_IMAGE':new_tag,'FORGE_REVISION':target}
    old = {**previous,'FORGE_IMAGE':old_tag}
    record = {'phase':'verify','target':target,'old':old,'candidate':candidate,'oldId':old_id,'newId':new_id}
    atomic(journal,json.dumps(record).encode())
    try:
        remove_writer(old)
        stopped_version,expires = check_state(previous)
        require(stopped_version==version,'Storage version changed during preparation.')
        if expires>time.time()*1000:
            remaining = expires/1000-time.time()
            require(remaining<=91,'Unexpected lease expiry. Check system time.')
            print('Waiting for any remaining old document leases to expire.')
            time.sleep(max(0,remaining)+0.1)
        compose({**old,'BACKUP_DIR':fs_backup},'run','--rm','-T','--no-deps','forge','backup')
        if version==1:
            compose(candidate,'run','--rm','-T','--no-deps','-v',previous['STATE_DIR']+':/legacy:ro','forge','upgrade')
        else:
            compose(candidate,'run','--rm','-T','--no-deps','forge','restore')
        require(check_state(candidate)[0]==2,'Candidate did not open in the expected format.')
        compose({**candidate,'FORGE_VERIFY_ONLY':'1'},'up','-d','--no-build','--force-recreate','forge')
        verify(cfg,root,target,True)
        room = os.statvfs(candidate['STATE_DIR'])
        require(100*room.f_bavail>5*room.f_blocks,'Candidate data storage is at or below the save pause threshold.')
    except (Exception, SystemExit, KeyboardInterrupt):
        rollback(root,journal,cfg,record)
        raise
    # From this durable point on, a restart must finish promotion. Rolling
    # back automatically could discard writes accepted by the new service.
    record['phase']='promote'
    atomic(journal,json.dumps(record).encode())
    promote(root,journal,cfg,record)


def remove_writer(env):
    # Compose VFS and rollback need space for one container at a time. Docker
    # retains the pinned images and bind-mounted data when the container goes.
    compose(env,'stop','forge')
    compose(env,'rm','-f','forge')


def rollback(root, journal, cfg, record):
    old = record['old']
    require(image_id(old['FORGE_IMAGE'])==record['oldId'],'Saved rollback image has changed.')
    check_state(old)
    remove_writer(old)
    compose(old,'up','-d','--no-build','forge')
    probe(cfg,root)
    publish_env(root,old)
    journal.unlink()
    print('Previous image and database are running.')


def promote(root, journal, cfg, record):
    candidate = record['candidate']
    require(image_id(candidate['FORGE_IMAGE'])==record['newId'],'Validated candidate image has changed.')
    require(check_state(candidate)[0]==2,'Validated candidate data is missing or mismatched.')
    publish_env(root,candidate)
    remove_writer(candidate)
    compose(candidate,'up','-d','--no-build','forge')
    verify(cfg,root,record['target'],False)
    journal.unlink()
    print('Update verified at',candidate['ORIGIN'])
    print('Previous data and verified backup retained. Do not roll back after new writes without reconciling them.')
