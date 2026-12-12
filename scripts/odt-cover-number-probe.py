from pathlib import Path
import json
import subprocess
from zipfile import ZipFile
from lxml import etree
import fitz

out = Path('office-results').resolve()
out.mkdir()
source = out / 'report.odt'
subprocess.run(['node', 'scripts/odt-cover-number-probe.mjs', 'build', str(source)], check=True)

def convert(path, kind, name):
    folder = out / name
    folder.mkdir()
    profile = Path('/tmp') / ('odt-cover-number-' + name)
    subprocess.run(['libreoffice', '-env:UserInstallation=' + profile.as_uri(), '--headless',
                    '--convert-to', kind, '--outdir', str(folder), str(path)], check=True)
    return folder / (path.stem + '.' + kind)

style = '{urn:oasis:names:tc:opendocument:xmlns:style:1.0}'
text = '{urn:oasis:names:tc:opendocument:xmlns:text:1.0}'
resaved = convert(source, 'odt', 'resaved')
renders = []
report = {}
for name,path in [('generated',source),('resaved',resaved)]:
    with ZipFile(path) as archive:
        styles = etree.fromstring(archive.read('styles.xml'))
        masters = [dict(name=master.get(style+'name'), following=master.get(style+'next-style-name'),
                        fields=len(master.findall('.//'+text+'page-number')))
                   for master in styles.findall('.//'+style+'master-page')]
    doc = fitz.open(convert(path, 'pdf', name+'-pdf'))
    renders.append([(pix.width,pix.height,pix.samples) for pix in
                    (page.get_pixmap(matrix=fitz.Matrix(2,2),alpha=False) for page in doc)])
    reopened = json.loads(subprocess.check_output(['node','scripts/odt-cover-number-probe.mjs','read',str(path)],text=True))
    report[name] = dict(masters=masters,native=reopened,
                        size=[[page.rect.width,page.rect.height] for page in doc],
                        text=[' '.join(page.get_text().split()) for page in doc],
                        footers=[' '.join(word[4] for word in page.get_text('words') if word[1] > page.rect.height*.85) for page in doc])
report['identical_144dpi'] = renders[0] == renders[1]
(out/'report.json').write_text(json.dumps(report,indent=2)+'\n')
print(json.dumps(report),flush=True)
assert report['identical_144dpi']
for view in (report['generated'],report['resaved']):
    assert view['text']==['Cover page','Report body 2'] and view['footers']==['','2']
    assert len(view['size'])==2 and all(594 < w < 596 and 840 < h < 843 for w,h in view['size'])
    assert any(m['fields']==0 and any(n['name']==m['following'] and n['fields']==1 for n in view['masters']) for m in view['masters'])
    assert view['native']['layout']['pageNumbers'] and view['native']['layout']['hideFirstPageNumber'], 'Native import did not recover first-page numbering'
    assert not view['native']['warnings'] and view['native']['body']=='Cover pageReport body'
