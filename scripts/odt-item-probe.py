"""Check current native redlines and both Writer decisions in a flat bulleted list or ordinary table cell."""
from pathlib import Path
import json,subprocess,sys,time,tempfile,shutil
import fitz,uno
from lxml import etree
from zipfile import ZipFile
from com.sun.star.beans import PropertyValue

def prop(name,value):
    p=PropertyValue()
    p.Name=name
    p.Value=value
    return p

def url(path):
    return path.resolve().as_uri()

def exercise(desktop,dispatch,source,out):
    results={}
    cell = len(sys.argv)>3 and sys.argv[3]=="cell"
    out.mkdir(parents=True)
    original=out/'source.odt'
    shutil.copyfile(source,original)
    schema=etree.RelaxNG(etree.parse('test/fixtures/office-probes/OpenDocument-v1.3-schema.rng'))
    with ZipFile(source) as package:
        for part in ['content.xml','styles.xml']:
            schema.assertValid(etree.fromstring(package.read(part)))
    saved=out/'resaved.odt'
    for path in [original,saved]:
        records={}
        results[path.stem]=records
        for action in ['pending','AcceptAllTrackedChanges','RejectAllTrackedChanges']:
            with ZipFile(path) as bundle:
                root=etree.fromstring(bundle.read('content.xml'))
                before=[etree.QName(n).localname for n in root.findall('.//{*}changed-region/*')]
            doc=desktop.loadComponentFromURL(url(path),'_blank',0,(prop('Hidden',True),prop('MacroExecutionMode',0)))
            try:
                changes=doc.getRedlines()
                assert changes.Count==2
                if action=='pending' and path==original:
                    doc.storeToURL(url(saved),(prop('FilterName','writer8'),))
                if action!='pending':
                    dispatch.executeDispatch(doc.CurrentController.Frame,'.uno:'+action,'',0,())
                if cell:
                    assert doc.TextTables.Count == 1
                    table=doc.TextTables.getByIndex(0)
                    assert table.Rows.Count == table.Columns.Count == 2
                    assert table.CellNames == ('A1','B1','A2','B2')
                    items=[table.getCellByName(name).String for name in table.CellNames]
                else:
                    paragraphs=doc.Text.createEnumeration()
                    items=[]
                    middle=None
                    while paragraphs.hasMoreElements():
                        p=paragraphs.nextElement()
                        if len(items)==1:
                            middle=p
                        items.append([p.String,p.NumberingLevel,p.NumberingStyleName])
                records[action]=dict(before=before,after=changes.Count,items=items)
                print(path,action,records[action],flush=True)
                doc.storeToURL(url(out/(path.stem+'-'+action+'.pdf')),(prop('FilterName','writer_pdf_Export'),))
                if action!='pending':
                    doc.storeToURL(url(out/(path.stem+'-'+action+'.odt')),(prop('FilterName','writer8'),))
                    doc.RecordChanges=False
                    if cell:
                        for name in table.CellNames:
                            table.getCellByName(name).String='Edited '+name
                        records[action]['editable']=all(table.getCellByName(name).String=='Edited '+name for name in table.CellNames)
                    else:
                        middle.String='Edited item'
                        records[action]['editable']=middle.String=='Edited item'
            finally:
                changes=paragraphs=middle=p=table=None
                doc.close(True)
            current=path if action=='pending' else out/(path.stem+'-'+action+'.odt')
            subprocess.run(['node','scripts/odt-item-control.mjs',current,action,*(['cell'] if cell else [])],check=True)
    comparisons={}
    for action in results['source']:
        left,right=[fitz.open(out/(key+'-'+action+'.pdf')) for key in results]
        a,b=[doc[0].get_pixmap(matrix=fitz.Matrix(2,2),alpha=False) for doc in [left,right]]
        comparisons[action]=dict(text=[doc[0].get_text() for doc in [left,right]],identical=len(left)==len(right)==1 and a.width==b.width and a.height==b.height and a.samples==b.samples)
    print(comparisons)
    (out/'report.json').write_text(json.dumps(dict(results=results,renders=comparisons),indent=2))
    for record in results.values():
        for action,check in record.items():
            assert sorted(check['before'])==['deletion','insertion']
            if action=='pending':continue
            expected=['Collect notes','Approve draft' if action.startswith('Accept') else 'Review draft','Send report']
            assert check['after']==0 and check['editable']
            if cell:
                assert check['items']==expected[:2]+['Check dates',expected[2]]
            else:
                assert [p[0] for p in check['items']]==expected
                assert all(level==0 and style for _,level,style in check['items'])
    for action,comparison in comparisons.items():
        middle={'pending':'Review draftApprove draft','AcceptAllTrackedChanges':'Approve draft','RejectAllTrackedChanges':'Review draft'}[action]
        expected=['Collect notes',middle,'Check dates','Send report'] if cell else ['•Collect notes','•'+middle,'•Send report']
        assert comparison['text'][0].splitlines()==expected
    assert all(c['identical'] and c['text'][0]==c['text'][1] for c in comparisons.values())

with tempfile.TemporaryDirectory() as tmp:
    pipe='pipe,name=slateitem'
    process=subprocess.Popen(['libreoffice','-env:UserInstallation='+url(Path(tmp)),'--headless','--norestore','--nodefault','--accept='+pipe+';urp;StarOffice.ComponentContext'])
    try:
        local=uno.getComponentContext()
        resolver=local.ServiceManager.createInstanceWithContext('com.sun.star.bridge.UnoUrlResolver',local)
        for _ in range(100):
            try:
                context=resolver.resolve('uno:'+pipe+';urp;StarOffice.ComponentContext')
                break
            except Exception:
                time.sleep(.1)
        service=lambda name:context.ServiceManager.createInstanceWithContext('com.sun.star.'+name,context)
        exercise(service('frame.Desktop'),service('frame.DispatchHelper'),Path(sys.argv[1]),Path(sys.argv[2]))
    finally:
        process.terminate()
        process.wait(timeout=15)
