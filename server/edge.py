"""Prepare an optional operator-owned proxy. Never start a listener here."""
import argparse
import ipaddress
import json
import os
from pathlib import Path
import re
import secrets
from setup import authority, hostname, require, validate, atomic, HERE, public_engine
from update import active_env, check_state


def prepare(root, listen):
    require(not (root/'origin-pending.json').exists(), 'Resume the pending origin change first.')
    cfg = json.loads((root/'installation.json').read_text())
    require((root/'initialized').read_text()==json.dumps(cfg,sort_keys=True)
            and not (root/'update-pending.json').exists(), 'Resolve installation or update state first.')
    env = active_env(root)
    host = hostname(cfg['host'], True)
    public = authority(cfg)
    require(cfg['mode'] in ('1','2','3') and cfg['bind']==env['BIND_IP']=='127.0.0.1'
            and host==cfg['host'] and env['ORIGIN']=='https://'+public
            and env['PORT']==str(cfg['port']) and 1024<=cfg['port']<=65535
            and env['INSTALLATION']==cfg['id'] and env['TLS_DIR']==str(root/'tls'),
            'Require a matching named installation on loopback. Never change an existing origin.')
    ip = ipaddress.IPv4Address(listen)
    require(not (ip.is_unspecified or ip.is_multicast or ip.is_reserved), 'Choose one local interface.')
    port = 443 if cfg['mode']=='3' else cfg['port']
    require((str(ip),port)!=('127.0.0.1',cfg['port']), 'Choose a separate proxy interface.')
    public_engine()
    require(check_state(env)[0]==2, 'Update the installation first.')
    edge = root/'edge'
    require(not edge.is_symlink() and edge.is_dir() and edge.stat().st_mode & 0o077==0,
            'Prepare a private edge directory with the operator certificate and key.')
    validate(edge,host,False)
    validate(root/'tls',host,cfg['mode']!='2')
    trust = (root/'tls/fullchain.pem').read_bytes()
    if cfg['mode']=='2':
        trust = Path('/etc/ssl/certs/ca-certificates.crt').read_bytes()
    # Separate quota attestation from TLS keys and account credentials.
    proof=root/'tls/edge.key'
    if not proof.exists() and not proof.is_symlink():
        atomic(proof,secrets.token_hex(32).encode())
    require(not proof.is_symlink() and proof.is_file() and proof.stat().st_mode & 0o077==0,
            'Protect the edge quota key.')
    secret=proof.read_text()
    require(re.fullmatch('[a-f0-9]{64}',secret),'Invalid edge quota key.')
    config = (HERE/'nginx.conf.in').read_text()
    for key,value in dict(PROOF=secret,LISTEN=f'{ip}:{port}',HOST=host,AUTHORITY=public,PORT=str(cfg['port'])).items():
        config=config.replace('@'+key+'@',value)
    require(re.fullmatch('[a-f0-9]{32}',cfg['id']), 'Unexpected installation ID.')
    atomic(edge/'backend.crt',trust)
    atomic(edge/'nginx.conf',config.encode())
    atomic(edge/'compose.yaml',('name: forge-edge-'+cfg['id']+'\n'+(HERE/'edge.yaml').read_text()).encode())
    print('Prepared',edge,'for',env['ORIGIN'],'on',str(ip),'port',port)
    print('No listener started. Review the isolated proxy and certificate before starting it.')


if __name__=='__main__':
    parser=argparse.ArgumentParser()
    parser.add_argument('--installation-dir',required=True,type=Path)
    parser.add_argument('--listen',required=True)
    args=parser.parse_args()
    os.umask(0o077)
    prepare(args.installation_dir.resolve(),args.listen)
