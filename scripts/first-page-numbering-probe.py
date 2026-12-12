from pathlib import Path
import json
import subprocess
from zipfile import ZipFile
from lxml import etree
import fitz

out = Path('office-results').resolve()
out.mkdir()
source = out / 'report.docx'
subprocess.run(['node', 'scripts/first-page-numbering-probe.mjs', str(source)], check=True)

def convert(path, fmt, name):
    folder = out / name
    folder.mkdir()
    profile = Path('/tmp') / ('first-number-' + name)
    subprocess.run(['libreoffice', '-env:UserInstallation=' + profile.as_uri(), '--headless',
                    '--convert-to', fmt, '--outdir', str(folder), str(path)], check=True)
    return folder / (path.stem + '.' + fmt)

w = '{http://schemas.openxmlformats.org/wordprocessingml/2006/main}'
resaved = convert(source, 'docx', 'resaved')
renders = []
report = {}
for name, path in [('generated', source), ('resaved', resaved)]:
    pdf = fitz.open(convert(path, 'pdf', name + '-pdf'))
    texts = [' '.join(page.get_text().split()) for page in pdf]
    headers = [' '.join(word[4] for word in page.get_text('words') if word[1] < 52) for page in pdf]
    footers = [' '.join(word[4] for word in page.get_text('words') if word[1] > page.rect.height * .85)
               for page in pdf]
    with ZipFile(path) as doc:
        section = etree.fromstring(doc.read('word/document.xml')).find(f'{w}body/{w}sectPr')
        first = section.find(w + 'titlePg') is not None
        references = [ref.get(w + 'type') for ref in section.findall(w + 'footerReference')]
    positions = [[(word[4],*[round(value,3) for value in word[:4]]) for word in page.get_text('words')] for page in pdf]
    report[name] = dict(positions=positions,texts=texts, headers=headers, footers=footers, first=first, references=references,
                        pages=[[page.rect.width, page.rect.height] for page in pdf])
    renders.append([pix.samples for pix in (page.get_pixmap(matrix=fitz.Matrix(2, 2), alpha=False) for page in pdf)])
report['identical_144dpi'] = renders[0] == renders[1]
(out / 'report.json').write_text(json.dumps(report, indent=2) + '\n')
print(json.dumps(report), flush=True)
assert report['identical_144dpi']
for view in (report['generated'], report['resaved']):
    assert view['texts'] == ['Quarterly report Cover page', 'Quarterly report Report body 2'] and view['footers'] == ['', '2']
    assert view['headers'] == ['Quarterly report'] * 2
    assert view['first'] and {'default','first'}.issubset(view['references'])
assert report['generated']['pages'] == report['resaved']['pages']
assert report['generated']['positions'] == report['resaved']['positions']

for path in (source, resaved):
    subprocess.run(['node', 'scripts/check-office-import.mjs', str(path), 'word-first-page-running-header'],check=True)
