import json,os,socket,ssl,subprocess,tempfile,time,http.client
from pathlib import Path
import update,edge
HOST='forge.example.org'
ORIGIN='https://'+HOST
addr=socket.getaddrinfo
def resolve(host,*args,**kwargs):
    return addr('127.0.0.1' if host==HOST else host,*args,**kwargs)
socket.getaddrinfo=resolve
def run(*args,**kw):
    return subprocess.run(args,check=True,**kw)
def proxy(root,*args):
    run('docker','compose','-f',root/'edge/compose.yaml',*args)
def request(root,path='/',header=None,post=False,backend=False):
    ctx=ssl.create_default_context(cafile=str(root/('tls/fullchain.pem' if backend else 'ca.crt')))
    conn=http.client.HTTPSConnection(HOST,18443 if backend else 443,context=ctx,timeout=6)
    conn.request('POST' if post else 'GET',path,'{}' if post else None,{'Content-Type':'application/json','Host':HOST,'Origin':ORIGIN,**(header or {})})
    response=conn.getresponse()
    response.read()
    conn.close()
    return response.status
def start(root):
    folder=root/'edge'
    folder.mkdir(mode=0o700)
    key=folder/'key.pem'
    cert=folder/'fullchain.pem'
    ca=root/'ca.crt'
    run('openssl','req','-newkey','rsa:2048','-x509','-nodes','-days','1','-subj','/CN=Disposable Edge CA','-out',ca,'-keyout',root/'ca.key',stderr=subprocess.DEVNULL)
    run('openssl','req','-newkey','rsa:2048','-nodes','-subj','/CN='+HOST,'-out',root/'csr','-keyout',key,stderr=subprocess.DEVNULL)
    (root/'ext').write_text('subjectAltName=DNS:'+HOST+'\nextendedKeyUsage=serverAuth\n')
    run('openssl','x509','-req','-in',root/'csr','-CA',ca,'-CAkey',root/'ca.key','-CAcreateserial','-days','1','-extfile',root/'ext','-out',cert)
    key.chmod(0o600)
    old=os.getenv('SSL_CERT_FILE')
    os.environ['SSL_CERT_FILE']=str(ca)
    try:
        edge.prepare(root,'127.0.0.1')
    finally:
        if old:os.environ['SSL_CERT_FILE']=old
        else:os.environ.pop('SSL_CERT_FILE')
    proxy(root,'run','--rm','edge','-t','-c','/edge/nginx.conf')
    proxy(root,'up','-d')
    for i in range(16):
        try:
            if request(root)==200:break
        except OSError: pass
        time.sleep(.5)
    else:
        proxy(root,'logs')
        raise AssertionError('Edge unavailable')
    assert request(root,'/health')==404
    assert request(root,header={'Host':'wrong.example.org'})==421
    for header in ['Forwarded','X-Real-IP','X-Forwarded-For','X-Forwarded-Host','X-Forwarded-Proto']:
        assert request(root,header={header:'client'})==400
    assert request(root,'/api/serverDiagnostics',post=True)==401
    assert request(root,'/api/home',{'Origin':'https://wrong.example.org'},True)==403
    print('Trusted edge HTTPS and Host, Origin, forwarding, health, diagnostics boundaries passed')
def fresh(root):
    directory=root/'installation'
    run('python3','setup.py',input=f'{directory}\n3\n{HOST}\n18443\nyes\n',text=True)
    env=update.active_env(directory)
    assert env['BIND_IP']=='127.0.0.1' and env['ORIGIN']==ORIGIN
    try:
        start(directory)
        assert request(directory,header={'X-Forwarded-For':'client'},backend=True)==403
        assert request(directory,'/api/save',post=True)==401
        run('docker','run','--rm','--network','host','-v',str(directory/'ca.crt')+':/ca.crt:ro','-v',str(directory/'steward-invitation')+':/seed:ro','-v',str(Path.cwd().parent)+':/project:ro','-e','ORIGIN='+ORIGIN,
            'mcr.microsoft.com/playwright@sha256:47b510dd9230bf0b9bfc9b20102241e577ea7a99334ab4c3ca19f19770e9b8ea',
            'bash','-ec',"""
            if ! command -v certutil; then apt-get update -qq && apt-get install -qq -y libnss3-tools; fi
            for db in "$HOME/.pki/nssdb" "$HOME/.local/share/pki/nssdb"; do
              mkdir -p "$db"
              certutil -N --empty-password -d "sql:$db"
              certutil -A -d "sql:$db" -n fixture -t 'C,,' -i /ca.crt
            done
            cd /tmp
            cp /project/package*.json .
            npm ci --ignore-scripts --no-audit --no-fund
            mkdir server; cd server
            cp /project/server/package*.json .
            npm ci --ignore-scripts --no-audit --no-fund
            sed 's/forge.test/forge.example.org/g' /project/server/passkey-journey.mjs >test.mjs
            node test.mjs </seed
            """)
        # A bounded fixture-only check of the proxy's GET response. No credentials.
        for brand in ('apple','google'):
            assert request(directory,'/signin/'+brand+'?state=retired')==403
        assert 429 in [request(directory,'/api/passkeyStart') for _ in range(21)]
        assert request(directory,'/api/passkeyList',post=True)==401
        print('Fresh operator public mode and named HTTPS passkey journey passed')
    finally:
        if (directory/'edge/compose.yaml').exists():proxy(directory,'down')
        update.compose(env,'down')
if __name__=='__main__':
    with tempfile.TemporaryDirectory() as folder:fresh(Path(folder))
