"""Disposable two-runner recovery. Synthetic accounts and loopback networking only."""
import hashlib, http.client, json, os, secrets, shutil, socket, sqlite3, ssl, sys, tempfile, time
from pathlib import Path
from datetime import datetime, timedelta, timezone

import check_edge as edge
from check_populated_upgrade import Account, RUN, TARGET
from setup import certificate
import update

HOST, ORIGIN = edge.HOST, edge.ORIGIN
boot = hashlib.sha256(Path('/proc/sys/kernel/random/boot_id').read_bytes()).hexdigest()

def documents(path):
    with sqlite3.connect(path.as_uri()+'?mode=ro',uri=True) as db:
        return {key:[rev,receipt,hashlib.sha256(body.encode()).hexdigest()] for key,rev,receipt,body in
                db.execute('SELECT id,rev,receipt,body FROM docs')}

def write(account, key, shared, rev):
    row=account.api('open',name=account.name,id=key)
    assert row['base']==rev-1
    doc={'type':'doc','content':[{'type':'paragraph','content':[{'type':'text','text':f'Checkpoint {rev}'}]}]}
    if shared:
        tree=json.loads(row['body'])
        tree['state']['docs'][0].update(content=doc,tags=['Draft','Studio'])
    else:
        tree=doc
    body=json.dumps(tree)
    receipt=secrets.token_hex(16)
    ack=account.api('save',id=key,lease=row['lease'],base=rev-1,version=row['receipt'],receipt=receipt,body=body)
    assert ack['base']==rev
    account.api('close',id=key,lease=row['lease'])
    return [rev,receipt,hashlib.sha256(body.encode()).hexdigest()]

def read(account,key,expected):
    row=account.api('open',name=account.name,id=key)
    assert [row['base'],row['receipt'],hashlib.sha256(row['body'].encode()).hexdigest()]==expected
    account.api('close',id=key,lease=row['lease'])

def handoff(root, directory, restore):
    if restore:
        data=json.loads((directory/'fixture.json').read_text())
        assert data['boot']!=boot and data['revision']==TARGET
        cfg=data['config']
        print('Independent kernel boot confirmed. Using fresh configuration paths and TLS material.')
    else:
        cfg=dict(id=secrets.token_hex(16),mode='3',host=HOST,bind='127.0.0.1',port=18443)
    certificate(root,cfg,False)
    for folder in ('state','backup'):(root/folder).mkdir()
    for name in ('installation.json','initialized'):(root/name).write_text(json.dumps(cfg,sort_keys=True))
    installation=cfg['id']
    project='forge-'+installation
    image=project+'-forge:rev-'+TARGET
    env=dict(COMPOSE_PROJECT_NAME=project,FORGE_IMAGE=image,FORGE_REVISION=TARGET,
             FORGE_UID=str(os.getuid()),FORGE_GID=str(os.getgid()),ORIGIN=ORIGIN,
             INSTALLATION=installation,PORT='18443',BIND_IP='127.0.0.1',
             TLS_DIR=str(root/'tls'),STATE_DIR=str(root/'state'),BACKUP_DIR=str(root/'backup'))
    update.publish_env(root,env)
    update.build(TARGET,image)
    assert update.output('docker','image','inspect','--format','{{index .Config.Labels "org.opencontainers.image.revision"}}',image)==TARGET
    state=root/'state/forge.sqlite'
    try:
        if restore:
            for f in ['forge.sqlite','forge.sqlite.sha256']:shutil.copyfile(directory/f,root/'backup'/f)
            update.compose(env,*RUN,'restore')
            assert documents(state)==data['documents']
        else:
            invite=update.compose(env,*RUN,'init',capture_output=True,text=True).stdout.split()[-1]
        update.compose(env,'up','-d','--no-build','forge')
        update.verify(cfg,root,TARGET,False)
        edge.start(root)
        admin,writer=[Account(root,n) for n in ('steward','writer')]
        private='private-writer'
        if not restore:
            admin.enroll(invite)
            writer.enroll(admin.api('invite',name='writer')['invite'])
            studio=writer.api('studioCreate',title='Studio rehearsal')['id']
            for rev in range(1,4):
                latest=write(writer,private,False,rev)
                shared=write(writer,studio,True,rev)
            minute=datetime.now(timezone.utc).replace(second=0,microsecond=0)
            stamp=lambda dt:dt.isoformat(timespec='milliseconds').replace('+00:00','Z')
            admin.api('noticeSave',kind='announcement',message='Portable notice',starts=stamp(minute-timedelta(minutes=1)),ends=stamp(minute+timedelta(hours=2)))
            admin.api('policy',allow=False)
            edge.proxy(root,'down')
            update.compose(env,'stop','forge')
            update.compose(env,*RUN,'backup')
            records=documents(root/'backup/forge.sqlite')
            assert records==documents(state) and records[private]==latest and records[studio]==shared
            data=dict(config=cfg,revision=TARGET,boot=boot,studio=studio,documents=records,
                      users={a.name:[a.password,a.secret,a.last_step] for a in [admin,writer]})
            for f in ['forge.sqlite','forge.sqlite.sha256']:shutil.copyfile(root/'backup'/f,directory/f)
            (directory/'fixture.json').write_text(json.dumps(data))
            print('Source stopped. Verified private and Studio revision 3 bytes and receipts in portable backup.')
            return
        for a in [admin,writer]:
            a.password,a.secret,a.last_step=data['users'][a.name]
            a.sign_in()
        assert admin.api('noticeList')['notices'][0]['message']=='Portable notice'
        assert admin.api('checkBackup')['outcome']=='match'
        writer.api('serverDiagnostics',403)
        admin.api('open',403,name='steward',id=private)
        assert writer.api('home')['shared']
        for key in [private,data['studio']]:
            read(writer,key,data['documents'][key])
        row=writer.api('open',name='writer',id=private)
        writer.api('authorizeExport',403,id=private,lease=row['lease'],base=row['base'],version=row['receipt'])
        writer.api('close',id=private,lease=row['lease'])
        print('Fresh MFA sign-in, notice, grants, export policy, private isolation, revision 3 bytes and receipts verified')
        simulate(root,writer,data['studio'])
    finally:
        if (root/'edge/compose.yaml').exists():edge.proxy(root,'down')
        update.compose(env,'down')

def simulate(root,writer,studio):
    # Reserved loopback addresses emulate separate socket peers on one runner.
    assert edge.request(root,header={'X-Forge-Edge':'invalid'})==400
    assert edge.request(root,header={'X-Forge-Edge':'invalid'},backend=True)==403
    ctx=ssl.create_default_context(cafile=str(root/'ca.crt'))
    def start(source):
        conn=http.client.HTTPSConnection(HOST,443,context=ctx,timeout=6,source_address=(source,0))
        conn.request('POST','/api/passkeyStart','{}',{'Origin':ORIGIN,'Content-Type':'application/json'})
        res=conn.getresponse()
        assert res.status==200 and json.load(res)['options']['rpId']==HOST
        conn.close()
    for source in ('127.0.0.5','127.0.0.6'):
        for _ in range(31):start(source)
    start('127.0.0.7')
    print('Distinct proxy clients retained passkey admission past the former shared threshold. Untrusted identity refused.')
    import select,socketserver,threading
    class Relay(socketserver.BaseRequestHandler):
        def handle(self):
            with socket.create_connection(('127.0.0.1',443),timeout=10) as remote:
                while True:
                    ready,_,_=select.select([self.request,remote],[],[],10)
                    if not ready:return
                    for src in ready:
                        payload=src.recv(65536)
                        if not payload:return
                        (remote if src is self.request else self.request).sendall(payload)
    # Keep the same SNI/Host, only change routing. No public listeners.
    def route(ip):
        socket.getaddrinfo=lambda host,*args,**kw:edge.addr(ip if host==HOST else host,*args,**kw)
    with socketserver.ThreadingTCPServer(('127.0.0.3',19443),Relay) as relay:
        threading.Thread(target=relay.serve_forever,daemon=True).start()
        socket.getaddrinfo=lambda host,port,*args,**kw:edge.addr('127.0.0.3',19443,*args,**kw) if host==HOST else edge.addr(host,port,*args,**kw)
        try:
            assert edge.request(root)==200 and edge.request(root,'/api/home',post=True)==401
            saved=write(writer,studio,True,4)
            read(writer,studio,saved)
            print('Private TCP relay preserved end-to-end trusted TLS, direct auth and Studio revision 4')
        finally:
            relay.shutdown()
            socket.getaddrinfo=edge.resolve
    # Emulate a connector-facing HTTPS ingress. Forward an allowlist only.
    ingress=root/'ingress'
    ingress.mkdir()
    for f in ['key.pem','fullchain.pem']:shutil.copyfile(root/'edge'/f,ingress/f)
    shutil.copyfile(root/'ca.crt',ingress/'ca.crt')
    (ingress/'nginx.conf').write_text('''
events {}
http {
 access_log off;
 server {
  listen 127.0.0.2:443 ssl;
  server_name forge.example.org;
  ssl_certificate /fixture/fullchain.pem;
  ssl_certificate_key /fixture/key.pem;
  if ($http_host != "forge.example.org") { return 421; }
  location / {
   proxy_pass_request_headers off;
   proxy_set_header Host forge.example.org;
   proxy_set_header Origin $http_origin;
   proxy_set_header Content-Type $content_type;
   proxy_set_header Cookie $http_cookie;
   proxy_ssl_verify on;
   proxy_ssl_trusted_certificate /fixture/ca.crt;
   proxy_ssl_name forge.example.org;
   proxy_ssl_server_name on;
   proxy_pass https://127.0.0.1:443;
  }
 }
}
''')
    image=next(line.split()[1] for line in Path('edge.yaml').read_text().splitlines() if line.strip().startswith('image:'))
    cid=update.output('docker','run','--rm','-d','--network','host','-v',str(ingress)+':/fixture:ro','--entrypoint','nginx',image,'-c','/fixture/nginx.conf','-g','daemon off;')
    try:
        route('127.0.0.2')
        for _ in range(20):
            try:
                if edge.request(root)==200:break
            except OSError:pass
            time.sleep(.25)
        else:raise AssertionError('Ingress unavailable')
        assert edge.request(root,header={'X-Forwarded-For':'192.0.2.1','X-Forge-Edge':'untrusted'})==200
        assert edge.request(root,'/api/home',post=True)==401
        assert edge.request(root,'/api/home',{'Origin':'https://wrong.example.org'},True)==403
        assert edge.request(root,'/health')==404
        saved=write(writer,studio,True,5)
        read(writer,studio,saved)
        print('Verified HTTPS sanitizing ingress, original origin checks, Studio revision 5')
    finally:
        socket.getaddrinfo=edge.resolve
        update.run('docker','stop',cid)
    read(writer,studio,saved)
    print('Revision 5 survived removal of the simulated ingress')

if __name__=='__main__':
    os.umask(0o077)
    with tempfile.TemporaryDirectory() as d:
        handoff(Path(d),Path(sys.argv[2]),sys.argv[1]=='restore')
