"""Single-section diagnostic. Keep release gates and the production refusal intact."""
from copy import deepcopy
from pathlib import Path
import json
import subprocess
from zipfile import ZipFile, ZIP_DEFLATED
import fitz
from lxml import etree as xml

out = Path('office-results').resolve()
out.mkdir()
w = '{http://schemas.openxmlformats.org/wordprocessingml/2006/main}'
with ZipFile('test/fixtures/docx-section-flow/initial-input.docx') as seed:
    parts = {name: seed.read(name) for name in seed.namelist()}
doc = xml.fromstring(parts['word/document.xml'])
body = doc.find(w + 'body')
section = deepcopy(body.find('.//' + w + 'sectPr'))
for item in list(section):
    if item.tag not in (w+'pgSz', w+'pgMar', w+'cols'):
        section.remove(item)
section.find(w+'cols').set(w+'equalWidth','1')
body.clear()
# 717.2 points of usable height. 39 complete lines at 18 points, then seven.
labels = [f'Item{i:02d}' for i in range(1,47)]
for text in labels:
    p = xml.SubElement(body, w+'p')
    props = xml.SubElement(p, w+'pPr')
    xml.SubElement(props, w+'spacing', {w+'before':'0', w+'after':'0', w+'line':'360', w+'lineRule':'exact'})
    xml.SubElement(xml.SubElement(p,w+'r'),w+'t').text=text
body.append(section)
settings = xml.fromstring(parts['word/settings.xml'])
settings.find(w+'compat/'+w+'noColumnBalance').set(w+'val','1')
parts['word/document.xml'] = xml.tostring(doc)
parts['word/settings.xml'] = xml.tostring(settings)
source = out/'handout.docx'
with ZipFile(source, 'w', compression=ZIP_DEFLATED) as package:
    for name,data in parts.items():
        package.writestr(name,data)

def convert(path, fmt, directory):
    folder=out/directory
    folder.mkdir()
    profile=Path('/tmp')/('handout-'+directory)
    subprocess.run(['libreoffice','-env:UserInstallation='+profile.as_uri(),'--headless','--convert-to',fmt,'--outdir',str(folder),str(path)],check=True)
    return folder/(path.stem+'.'+fmt)

resaved=convert(source,'docx','resaved')
report={'writer':subprocess.check_output(['libreoffice','--version'],text=True).strip()}
renders=[]
for key,path in [('generated',source),('resaved',resaved)]:
    with ZipFile(path) as package:
        settings=xml.fromstring(package.read('word/settings.xml'))
        flow=settings.find(w+'compat/'+w+'noColumnBalance')
        section=xml.fromstring(package.read('word/document.xml')).find(w+'body/'+w+'sectPr')
        columns=section.find(w+'cols')
    native=json.loads(subprocess.check_output(['node','scripts/read-handout.mjs',str(path)],text=True))
    pdf=fitz.open(convert(path,'pdf',key+'-pdf'))
    words=[word for page in pdf for word in page.get_text('words')]
    midpoint=pdf[0].rect.width/2
    positions=[[word[4],round(word[0],3),round(word[1],3)] for word in words]
    left=[word[4] for word in words if word[0]<midpoint]
    right=[word[4] for word in words if word[0]>=midpoint]
    report[key]=dict(noColumnBalance=None if flow is None else flow.get(w+'val','true'),
                     columns=columns.get(w+'num'),pages=len(pdf),native=native,
                     split=[len(left),len(right)],order=left+right==labels,
                     placement=left==labels[:39] and right==labels[39:],
                     text=[word[4] for word in words]==labels)
    (out/(key+'-positions.json')).write_text(json.dumps(positions,indent=2))
    renders.append([(pix.width,pix.height,pix.samples) for pix in
                    (page.get_pixmap(matrix=fitz.Matrix(2,2),alpha=False) for page in pdf)])
report['identical_144dpi']=renders[0]==renders[1]
print(json.dumps(report,indent=2),flush=True)
(out/'report.json').write_text(json.dumps(report,indent=2)+'\n')
for key in ('generated','resaved'):
    result=report[key]
    assert result['noColumnBalance'] in ('1','true','on'),key+' lost explicit sequential flow'
    assert result['columns']=='2' and result['native']['flow']=='sequential'
    assert result['native']['columns']==2 and result['native']['text']==labels and not result['native']['warnings']
    assert result['pages']==1 and result['placement'] and result['order'] and result['text']
assert report['identical_144dpi']
