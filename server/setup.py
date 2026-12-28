#!/usr/bin/env python3
"""Interactive Linux Compose installer. State belongs to the operator, outside Git."""
import argparse
import fcntl
import ipaddress
import json
import os
from pathlib import Path
import platform
import shlex
import re
import secrets
import shutil
import socket
import sqlite3
import ssl
import subprocess
import sys
import tempfile
import time

HERE = Path(__file__).resolve().parent
DEFAULT = Path.home() / '.local/share/forge-server'
DNS_LABEL = re.compile(r'[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?')
PRIVATE = [ipaddress.ip_network(n) for n in ('127.0.0.0/8', '10.0.0.0/8', '172.16.0.0/12', '192.168.0.0/16')]


def require(ok, reason):
    if not ok:
        raise SystemExit(reason)


def ask(question, default=''):
    return input(question + (f' [{default}]' if default else '') + ': ').strip() or default


def run(*cmd, **kwargs):
    return subprocess.run(cmd, check=True, **kwargs)


def ubuntu_version():
    try:
        release = platform.freedesktop_os_release()
    except (AttributeError, OSError):
        return None
    if release.get('ID') == 'ubuntu' and release.get('VERSION_ID') in ('24.04', '26.04'):
        return release['VERSION_ID']


UBUNTU = ('docker.io', 'docker-compose-v2', 'docker-buildx')
UPSTREAM = ('docker-ce', 'docker-ce-cli', 'docker-compose-plugin', 'docker-buildx-plugin', 'containerd.io')
OTHER = ('docker-compose', 'podman-docker', 'moby-engine', 'docker-desktop')


def installed_packages():
    result = subprocess.run(['dpkg-query', '-W', '-f=${Package} ${db:Status-Status}\\n',
                             *UBUNTU, *UPSTREAM, *OTHER], capture_output=True, text=True)
    # dpkg-query exits 1 when a requested package is absent.
    require(result.returncode in (0, 1), 'Cannot verify installed packages. Check dpkg before continuing.')
    return {line.split()[0] for line in result.stdout.splitlines() if line.endswith(' installed')}


def docker_offer(missing=()):
    version = ubuntu_version()
    if not version or not all(shutil.which(tool) for tool in ('sudo', 'apt-get', 'dpkg-query')):
        return
    installed = installed_packages()
    if not missing:
        if installed or any(Path(p).exists() for p in ('/var/lib/docker','/var/run/docker.sock','/snap/docker')):
            return
        packages = UBUNTU
        print(f'Ubuntu {version} offers Docker Engine, Compose and Buildx. Installing starts a system daemon.')
    else:
        # Do not guess for Snap, wrappers, mixed installations or broken installed plugins.
        if installed.intersection(OTHER):
            return
        owner = subprocess.run(['dpkg-query','-S',str(Path(shutil.which('docker')).resolve())],
                               capture_output=True, text=True)
        if owner.returncode:
            return
        cli = owner.stdout.partition(':')[0]
        if cli == 'docker.io' and cli in installed and not installed.intersection(UPSTREAM):
            family = {'compose':'docker-compose-v2', 'buildx':'docker-buildx'}
        elif cli == 'docker-ce-cli' and {'docker-ce','docker-ce-cli'} <= installed and not installed.intersection(UBUNTU):
            family = {'compose':'docker-compose-plugin', 'buildx':'docker-buildx-plugin'}
        else:
            return
        packages = tuple(family[plugin] for plugin in missing)
        if installed.intersection(packages):
            return
        print('Missing Docker plugins for',cli)
    install = ['apt-get','--no-remove','--no-upgrade','install',*packages]
    print('Commands: sudo apt-get update  and  sudo', *install)
    if ask('Install with sudo now? Type yes', 'no') != 'yes':
        return
    run('sudo','apt-get','update')
    if missing:
        plan = run('apt-get','--simulate',*install[1:],capture_output=True,text=True).stdout
        changes = {line.split()[1].split(':')[0] for line in plan.splitlines() if line.startswith('Inst ')}
        require(changes == set(packages), 'Unexpected package changes. Install the plugins with your Docker provider.')
    run('sudo',*install)
    if not missing:
        print('Docker access is required. The docker group gives root-level control. '
              'Ask your administrator to configure access, sign in again and rerun setup.')


def docker_output(*args):
    try:
        return run('docker',*args,capture_output=True,text=True,timeout=30).stdout.strip()
    except (subprocess.CalledProcessError, subprocess.TimeoutExpired):
        return ''


def plugins():
    return (docker_output('compose','version','--short'), docker_output('buildx','version'))


def prerequisites():
    require(platform.system() == 'Linux' and os.getuid() != 0,
            'Run as a regular Linux user with access to the local Docker engine.')
    require(shutil.which('openssl'), 'Install OpenSSL 1.1.1 or later and rerun setup.')
    fresh = not shutil.which('docker')
    if fresh:
        docker_offer()
    require(shutil.which('docker'), 'Install Docker Engine, Compose v2 and Buildx. See https://docs.docker.com/engine/install/ .')
    versions = plugins()
    if not fresh and not all(versions):
        docker_offer(tuple(name for name,value in zip(('compose','buildx'), versions) if not value))
        versions = plugins()
    compose, buildx = versions
    require(compose.lstrip('v').startswith('2.'), 'Check docker compose version. Install Compose v2 from your Docker provider.')
    require(buildx, 'Docker Buildx unavailable. Check docker buildx version and install Buildx from your Docker provider.')
    require(docker_output('info'), 'Check docker info as your regular user. Start the daemon or ask your administrator for access.')
    require(os.getenv('DOCKER_BUILDKIT') != '0', 'BuildKit disabled. Unset DOCKER_BUILDKIT and rerun setup.')
    builder = docker_output('buildx','inspect')
    require(re.search(r'(?m)^Status:\s+running\s*$',builder) and
            re.search(r'(?m)^BuildKit(?: version)?:\s+v?\d',builder),
            'BuildKit is unavailable. Check docker buildx inspect and select a running local builder before rerunning setup.')


def address(value):
    ip = ipaddress.IPv4Address(value)
    require(any(ip in network for network in PRIVATE), 'Use a loopback or private IPv4 address.')
    return str(ip)


def hostname(value, public):
    value = value.lower()
    if re.fullmatch(r'[0-9.]+', value):
        require(not public, 'Choose a registered DNS name.')
        return address(value)
    labels = value.split('.')
    require(len(value) <= 253 and all(DNS_LABEL.fullmatch(label) for label in labels)
            and not labels[-1].isdigit(), 'Enter the hostname alone, without https://, path or port.')
    if public:
        require(len(labels) > 1 and labels[-1] not in ('localhost','local','test','internal','invalid'),
                'Use a registered hostname with operator-controlled DNS.')
    return value


def public_engine():
    version = docker_output('version','--format','{{.Server.Version}}').split('.')[0]
    require(version.isdigit() and int(version)>=28, 'Public mode needs Docker Engine 28+ with standard bridge isolation.')


def authority(cfg):
    if cfg['mode']=='3':
        require(cfg['bind']=='127.0.0.1' and hostname(cfg['host'], True)==cfg['host'],
                'Public mode requires a named origin and a loopback backend.')
        return cfg['host']
    return f"{cfg['host']}:{cfg['port']}"


def choices():
    print('1  Private HTTPS with a local hostname for passkeys (recommended, no public domain required)')
    print('2  Let’s Encrypt with manual DNS verification')
    print('3  Public HTTPS via an operator-managed reverse proxy (named HTTPS on port 443)')
    mode = ask('Deployment choice', '1')
    require(mode in ('1', '2', '3'), 'Choose 1, 2 or 3.')
    if mode == '3':
        public_engine()
        print('You manage DNS, a trusted certificate, firewall and proxy. Setup starts only loopback HTTPS. '
              'No proxy, public listener or DNS change will be started automatically.')
        bind = '127.0.0.1'
        host = hostname(ask('Permanent public hostname'), True)
    else:
        print('Loopback is for this computer or a private tunnel. For LAN access choose a stable '
              'private IPv4 address assigned to this machine. Docker port publishing can bypass host firewall rules.')
        bind = address(ask('Listen on IPv4 address', '127.0.0.1'))
    if mode == '2':
        print('You need Certbot, outbound HTTPS, a registered domain and permission to create public DNS TXT records. '
              'The certificate name becomes public. You will repeat the DNS challenge when renewing.')
        host = hostname(ask('Registered hostname for Let’s Encrypt'), True)
    elif mode == '1':
        print('Use a stable name in private DNS, such as forge.home.arpa. Set it to the chosen address on your network. '
              'Setup creates its certificate. Each device must trust it before sign-in. No DNS records are created.')
        loopback = ipaddress.ip_address(bind).is_loopback
        host = hostname(ask('Private hostname for passkeys, or the listening IP for password + authenticator',
                            'localhost' if loopback else ''), False)
        require(host != 'localhost' or loopback, 'Use a private DNS name for LAN clients.')
        if re.fullmatch(r'[0-9.]+',host) or '.' not in host and host!='localhost':
            print('Passkeys are unavailable at this address. Sign-in requires a password and authenticator.')
    if re.fullmatch(r'[0-9.]+',host):
        require(host == bind, 'The IP must match the selected interface.')
    port = int(ask('Loopback HTTPS backend port' if mode=='3' else 'HTTPS port (1024–65535)', '8443'))
    require(1024 <= port <= 65535, 'Invalid port.')
    url = host if mode=='3' else f'{host}:{port}'
    print(f'Clients will use https://{url}. Backend {bind}:{port}. Changing the URL later requires a planned migration.')
    if mode!='3' and host != bind:
        print(f'Make sure {host} resolves to the chosen interface for each client.')
    try:
        with socket.socket() as listener:
            listener.bind((bind,port))
    except OSError:
        raise SystemExit('The address or port is unavailable. Rerun setup and choose a local interface and unused port.')
    require(ask('Create this installation? Type yes') == 'yes', 'Cancelled.')
    return dict(host=host, bind=bind, port=port, mode=mode, id=secrets.token_hex(16))


def atomic(path, data):
    with tempfile.NamedTemporaryFile(dir=path.parent, delete=False) as out:
        out.write(data)
        out.flush()
        os.fsync(out.fileno())
    os.replace(out.name, path)
    parent = os.open(path.parent, os.O_RDONLY | os.O_DIRECTORY)
    try:
        os.fsync(parent)
    finally:
        os.close(parent)


def validate(pair, host, local):
    cert, key = pair/'fullchain.pem', pair/'key.pem'
    require(not cert.is_symlink() and not key.is_symlink() and key.stat().st_mode & 0o077 == 0,
            'Certificate files must be local and the key private.')
    ssl.SSLContext(ssl.PROTOCOL_TLS_SERVER).load_cert_chain(cert, key, password='')
    flag = '-verify_ip' if re.fullmatch(r'[0-9.]+', host) else '-verify_hostname'
    trust = ['-CAfile', cert] if local else ['-untrusted', cert]
    run('openssl', 'verify', '-purpose', 'sslserver', flag, host, *trust, cert, stdout=subprocess.DEVNULL)


def certificate(root, cfg, renew):
    host = cfg['host']
    local = cfg['mode'] in ('1','3')
    pair = root/'tls'
    require(not renew or pair.is_dir(), 'Restore the existing TLS directory before rotating.')
    if pair.exists() and not renew:
        validate(pair, host, local)
        return
    previous = None
    with tempfile.TemporaryDirectory(dir=root) as directory:
        stage = Path(directory)
        cert, key = stage/'fullchain.pem', stage/'key.pem'
        if local:
            kind = 'IP' if re.fullmatch(r'[0-9.]+', host) else 'DNS'
            run('openssl','req','-x509','-newkey','rsa:3072','-nodes','-sha256','-days','365',
                '-subj','/CN=Forge Server','-addext',f'subjectAltName={kind}:{host}',
                '-addext','basicConstraints=critical,CA:FALSE','-addext','extendedKeyUsage=serverAuth',
                '-keyout',key,'-out',cert,stderr=subprocess.PIPE)
        else:
            require(shutil.which('certbot'), 'Install Certbot using https://certbot.eff.org/ and rerun setup.')
            print('Certbot will ask you to publish a TXT record. No ports or DNS records will be changed by setup.')
            require(ask('Contact Let’s Encrypt now? Type yes') == 'yes', 'No certificate requested.')
            run('certbot','certonly','--manual','--preferred-challenges','dns','--cert-name',host,
                '--server','https://acme-v02.api.letsencrypt.org/directory','-d',host,
                '--config-dir',root/'acme','--work-dir',root/'work','--logs-dir',root/'logs')
            live = root/'acme/live'/host
            shutil.copyfile(live/'fullchain.pem',cert)
            shutil.copyfile(live/'privkey.pem',key)
        validate(stage, host, local)
        if pair.exists():
            previous=root/('tls-previous-'+secrets.token_hex(5))
            pair.rename(previous)
            print('Previous certificate retained privately at',previous)
        try:
            stage.rename(pair)
        except OSError:
            if not pair.exists() and previous:
                previous.rename(pair)
            raise


def probe(cfg, root):
    ctx = ssl.create_default_context(cafile=str(root/'tls/fullchain.pem') if cfg['mode'] in ('1','3') else None)
    for attempt in range(15):
        try:
            with socket.create_connection((cfg['bind'],cfg['port']),timeout=3) as raw:
                with ctx.wrap_socket(raw,server_hostname=cfg['host']) as conn:
                    conn.sendall(f"GET / HTTP/1.1\r\nHost: {authority(cfg)}\r\nConnection: close\r\n\r\n".encode())
                    require(conn.makefile('rb').readline().startswith(b'HTTP/1.1 200 '),'Unexpected HTTPS response.')
                    return
        except ssl.SSLCertVerificationError:
            raise
        except OSError:
            if attempt==14:
                raise
            time.sleep(1)


def setup(root, renew):
    require(not (root/'origin-pending.json').exists(), 'Resume the pending origin change first.')
    require(not (root/'update-pending.json').exists(), 'Resume the interrupted update before running setup or renewal.')
    settings = root/'installation.json'
    database = root/'state/forge.sqlite'
    selected = {}
    env_file = root/'compose.env'
    if env_file.exists() or env_file.is_symlink():
        from update import active_env, REQUIRED_KEYS
        selected = active_env(root)
        require(set(REQUIRED_KEYS) <= selected.keys() and
                ('FORGE_IMAGE' in selected or 'FORGE_REVISION' not in selected), 'Incomplete installation configuration. Restore compose.env.')
        database = Path(selected['STATE_DIR'])/'forge.sqlite'
        require(database.resolve()==database and database.is_relative_to(root)
                and Path(selected['BACKUP_DIR']).is_relative_to(root)
                and Path(selected['BACKUP_DIR']).resolve()==Path(selected['BACKUP_DIR'])
                and selected['TLS_DIR']==str(root/'tls'), 'Unexpected installation configuration paths.')
    marker = root/'initialized'
    invitation = root/'steward-invitation'
    if settings.exists():
        require(settings.stat().st_mode & 0o077 == 0, 'Configuration permissions must be owner-only.')
        cfg = json.loads(settings.read_text())
        require(cfg['mode'] in ('1','2','3') and re.fullmatch('[a-f0-9]{32}',cfg['id'])
                and hostname(cfg['host'],cfg['mode']=='2') == cfg['host']
                and address(cfg['bind']) == cfg['bind'] and 1024<=cfg['port']<=65535, 'Configuration mismatch.')
    else:
        require(not renew and not any(p.name!='lock' for p in root.iterdir()),
                'Missing configuration in existing directory. Restore the original installation.')
        cfg = choices()
        atomic(settings, json.dumps(cfg).encode())
    if cfg['mode']=='3':
        public_engine()
    origin = 'https://'+authority(cfg)
    project = 'forge-'+cfg['id']
    print('Installation',root,'•',origin)
    base = {k:v for k,v in os.environ.items() if not k.startswith(('COMPOSE_','FORGE_'))}
    env = {**base, 'ORIGIN':origin,'INSTALLATION':cfg['id'],'PORT':str(cfg['port']),
           'FORGE_UID':str(os.getuid()),'FORGE_GID':str(os.getgid()),'BIND_IP':cfg['bind'],
           'STATE_DIR':str(database.parent),'TLS_DIR':str(root/'tls'),'BACKUP_DIR':selected.get('BACKUP_DIR',str(root/'backup')),
           'COMPOSE_PROJECT_NAME':project,**{k:selected[k] for k in ('FORGE_IMAGE','FORGE_REVISION','FORGE_WEB_ORIGIN') if k in selected}}
    if selected:
        require((marker.is_file() or (database==root/'state/forge.sqlite' and invitation.is_file()))
                and database.is_file() and Path(selected['BACKUP_DIR']).is_dir()
                and all(selected[k]==env[k] for k in ('COMPOSE_PROJECT_NAME','ORIGIN','INSTALLATION',
                    'PORT','BIND_IP','FORGE_UID','FORGE_GID')), 'Missing or changed storage or installation configuration.')
    args = ['docker','compose','--env-file','/dev/null','-p',project,'-f',str(HERE/'compose.yaml')]
    def compose(*cmd, **opts):
        return run(*args,*cmd,env=env,**opts)
    for name in ('tls','backup','state','installation.json','initialized','steward-invitation','state/forge.sqlite',str(database)):
        require(not (root/name).is_symlink(), 'Unexpected symbolic link in installation.')
    if marker.exists():
        require(selected, 'Missing or changed storage configuration. Restore the active compose.env before resuming.')
        require(marker.read_text()==json.dumps(cfg,sort_keys=True) and database.is_file() and
                (root/'tls').is_dir() and (root/'backup').is_dir(), 'Missing or changed storage, URL or settings. Restore the original files.')
    else:
        require(not any(root.glob('update-*')) and not any(root.glob('origin-*')),
                'Missing installation marker. Recover the active configuration before resuming.')
        require(not renew,'Finish initial setup before renewal.')
        for folder in ('state','backup'):
            (root/folder).mkdir(exist_ok=True)
    if database.exists():
        require(database.stat().st_mode & 0o077 == 0, 'Database permissions must be owner-only.')
        with sqlite3.connect(database.as_uri()+'?mode=ro',uri=True) as db:
            require(db.execute('SELECT id,origin FROM settings').fetchall()==[(cfg['id'],origin)]
                    and db.execute('PRAGMA user_version').fetchone()==(2,)
                    and db.execute('PRAGMA integrity_check').fetchall()==[('ok',)], 'Storage does not match installation.')
        require((root/'tls').is_dir(),'Missing TLS directory. Restore it before continuing.')
    else:
        require(not marker.exists() and not invitation.exists() and not any(database.parent.iterdir()),
                'Storage is incomplete. Refusing to initialize.')

    if 'FORGE_IMAGE' in selected:
        require(run('docker','image','ls','-q',selected['FORGE_IMAGE'],capture_output=True).stdout.strip(),
                'Restore the pinned installation image before resuming.')
    if renew:
        require(ask('Rotate TLS and restart the service? Type yes')=='yes','Cancelled.')
    certificate(root,cfg,renew)
    if 'FORGE_IMAGE' not in selected and not run(
            'docker','image','ls','-q',project+'-forge',capture_output=True).stdout.strip():
        build=['docker','buildx','build','--load','-f',str(HERE/'Dockerfile'),'-t',project+'-forge']
        if Path('/etc/ssl/certs/ca-certificates.crt').is_file():
            build+=['--secret','id=ca,src=/etc/ssl/certs/ca-certificates.crt']
        run(*build,HERE.parent)
    if not database.exists():
        try:
            with invitation.open('xb') as private:
                compose('run','--rm','-T','--no-deps','forge','init',stdout=private)
                os.fsync(private.fileno())
        except BaseException:
            if invitation.is_file() and not invitation.stat().st_size and not any(database.parent.iterdir()):
                invitation.unlink()
            raise
        require(database.is_file() and invitation.stat().st_size>0,'Initialization incomplete.')
    if not marker.exists():
        require(invitation.is_file() and invitation.stat().st_size>0, 'Setup was interrupted before invitation delivery. Preserve storage and investigate.')
    keys = ('ORIGIN','INSTALLATION','PORT','FORGE_UID','FORGE_GID','BIND_IP','STATE_DIR','TLS_DIR','BACKUP_DIR')
    data = [f"COMPOSE_PROJECT_NAME={project}"]+[f"{key}='{env[key]}'" for key in (*keys,'FORGE_IMAGE','FORGE_REVISION','FORGE_WEB_ORIGIN') if key in env]
    atomic(root/'compose.env', ('\n'.join(data)+'\n').encode())
    if not marker.exists():
        atomic(marker,json.dumps(cfg,sort_keys=True).encode())
    compose('up','-d','--no-build',*(['--force-recreate'] if renew else []))
    probe(cfg,root)
    if cfg['mode']=='1':
        public=root/'forge-public.crt'
        atomic(public,(root/'tls/fullchain.pem').read_bytes())
        print('Copy ONLY this public certificate to each client over a trusted channel:',public)
        run('openssl','x509','-in',public,'-noout','-fingerprint','-sha256','-enddate')
        print('Compare the SHA-256 fingerprint on the client. Trust this exact server certificate in the client trust store. '
              'See server/README.md for steps. Never bypass browser warnings or copy the key.')
    else:
        run('openssl','x509','-in',root/'tls/fullchain.pem','-noout','-enddate')
    print('Before expiry rerun setup with --renew. Local certificate changes require trusting the new certificate.')
    if cfg['mode']=='3':
        print('Verified only the loopback HTTPS backend. Public access requires separate proxy setup and verification.')
        print('See server/PUBLIC_HTTPS.md. Do not trust the backend certificate on client devices.')
    else:
        print('Verified HTTPS at',origin)
    print('Manage this installation from server/ with docker compose --env-file',shlex.quote(str(root/'compose.env')), 'ps')
    if invitation.exists():
        print('Read the one-time steward invitation privately (24 hours): cat --', shlex.quote(str(invitation)))
        print('Choose Set up account, use account steward, enroll MFA and save the backup codes. Remove the invitation file after enrollment.')


def main():
    parser=argparse.ArgumentParser()
    parser.add_argument('--update',metavar='COMMIT',help='install an explicitly approved commit with backup and verification')
    parser.add_argument('--installation-dir',type=Path,help='existing installation directory for --update')
    parser.add_argument('--renew',action='store_true',help='rotate certificate for the existing origin')
    args=parser.parse_args()
    os.umask(0o077)
    if hasattr(sys.stdout, 'reconfigure'):
        sys.stdout.reconfigure(line_buffering=True)
    if args.update:
        require(args.installation_dir and not args.renew,'Use --update COMMIT with --installation-dir PATH.')
        from update import update
        update(args.installation_dir,args.update)
        return
    require(not args.installation_dir,'--installation-dir is used with --update.')
    prerequisites()
    root=Path(ask('Private installation directory outside the checkout',str(DEFAULT))).expanduser().resolve()
    require(not any(c in str(root) for c in ("'",'\n','\r','\\')), 'Choose a simpler directory name.')
    require(HERE.parent not in [root,*root.parents] and root!=Path.home(),'Use a dedicated directory outside Git.')
    root.mkdir(parents=True,exist_ok=True)
    require(root.stat().st_uid==os.getuid() and root.stat().st_mode & 0o077==0,
            'Use an owner-only directory (mode 700).')
    require(not (root/'lock').is_symlink(), 'Unexpected lock symbolic link.')
    with (root/'lock').open('a') as lock:
        fcntl.flock(lock,fcntl.LOCK_EX|fcntl.LOCK_NB)
        setup(root,args.renew)


if __name__=='__main__':
    try:
        main()
    except (EOFError,KeyboardInterrupt):
        sys.exit('Setup interrupted. Rerun with the same directory.')
    except (OSError,ValueError,KeyError,sqlite3.Error,subprocess.CalledProcessError) as error:
        sys.exit(f'Setup stopped: {error}. Correct the problem and rerun with the same directory.')
