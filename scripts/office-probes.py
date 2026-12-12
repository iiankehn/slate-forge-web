#!/usr/bin/env python3
"""Run committed Office exchange probes on a GitHub runner, retaining evidence."""
import argparse
import json
import os
from pathlib import Path
import re
import shutil
import subprocess
import tempfile
import zipfile

ROOT = Path(__file__).resolve().parents[1]
MANIFEST = ROOT / 'test/fixtures/office-probes/manifest.json'


def require(condition, message):
    if not condition:
        raise ValueError(message)


def select_cases(manifest, choice):
    require(isinstance(manifest, dict) and 0 < len(manifest) <= 100, 'Invalid Office manifest.')
    require(choice == 'all' or choice in manifest, 'Unknown Office probe.')
    cases = manifest if choice == 'all' else {choice: manifest[choice]}
    for key, spec in cases.items():
        require(re.fullmatch(r'[a-z0-9-]{1,80}', key), 'Invalid Office probe ID.')
        path = (ROOT / spec['input']).resolve()
        require(path.is_relative_to(ROOT) and path.suffix == '.odt', 'Unsafe Office input.')
        require(isinstance(spec['pages'], list) and 0 < len(spec['pages']) <= 20 and
                all(value in {'portrait', 'landscape'} for value in spec['pages']), 'Invalid expected pages.')
        require(isinstance(spec['pixel_identical'], bool), 'An explicit render policy is required.')
        if 'numbering' in spec:
            require(isinstance(spec['numbering'], list) and len(spec['numbering']) == len(spec['sections']) and
                    all(isinstance(value, bool) for value in spec['numbering']), 'Invalid section numbering.')
        if 'starts' in spec:
            require(isinstance(spec['starts'], list) and len(spec['starts']) == len(spec['sections']) and
                    all(value is None or type(value) is int and 1 <= value <= 9999 for value in spec['starts']), 'Invalid section starts.')
        if 'styles' in spec:
            require(isinstance(spec['styles'], list) and len(spec['styles']) == len(spec['sections']) and
                    all(value in {'decimal', 'lowerRoman', 'upperRoman', 'lowerLetter', 'upperLetter'} for value in spec['styles']), 'Invalid section styles.')
        if 'page_breaks' in spec:
            require(isinstance(spec['page_breaks'], list) and len(spec['page_breaks']) == len(spec['sections']) and
                    all(isinstance(value, bool) for value in spec['page_breaks']), 'Invalid native section breaks.')
        if 'table_spans' in spec:
            require(isinstance(spec['table_spans'], list) and 0 < len(spec['table_spans']) <= 10 and
                    all(isinstance(rows, list) and 0 < len(rows) <= 100 and
                        all(isinstance(cells, list) and 0 < len(cells) <= 100 and
                            all(isinstance(span, list) and len(span) == 2 and
                                all(type(value) is int and 1 <= value <= 100 for value in span) for span in cells)
                            for cells in rows) for rows in spec['table_spans']), 'Invalid native table spans.')
        if 'paragraph_keeps' in spec:
            require(isinstance(spec['paragraph_keeps'], dict) and 0 < len(spec['paragraph_keeps']) <= 20 and
                    all(isinstance(marker, str) and 0 < len(marker) <= 200 and isinstance(flags, list) and
                        len(flags) == 3 and all(isinstance(value, bool) for value in flags)
                        for marker, flags in spec['paragraph_keeps'].items()), 'Invalid paragraph keeps.')
        if 'break_count' in spec:
            require(type(spec['break_count']) is int and 0 <= spec['break_count'] <= 20, 'Invalid paragraph break count.')
        if 'page_markers' in spec:
            require(isinstance(spec['page_markers'], list) and len(spec['page_markers']) == len(spec['pages']) and
                    all(isinstance(markers, list) and 0 < len(markers) <= 20 and
                        all(isinstance(marker, str) and 0 < len(marker) <= 200 for marker in markers)
                        for markers in spec['page_markers']), 'Invalid physical page markers.')
        if 'notes' in spec:
            require(isinstance(spec['notes'], list) and 0 < len(spec['notes']) <= 20 and
                    all(isinstance(value, str) and 0 < len(value) <= 4000 for value in spec['notes']), 'Invalid note control.')
        if 'note_placement' in spec:
            require(spec['note_placement'] in {'page', 'end'}, 'Invalid note placement.')
        if 'picture_count' in spec:
            require(type(spec['picture_count']) is int and 1 <= spec['picture_count'] <= 1000, 'Invalid native picture count.')
        if 'table_shapes' in spec:
            require(isinstance(spec['table_shapes'], list) and 0 < len(spec['table_shapes']) <= 10 and
                    all(isinstance(rows, list) and 0 < len(rows) <= 100 and
                        all(type(cells) is int and 1 <= cells <= 10 for cells in rows)
                        for rows in spec['table_shapes']), 'Invalid native table shapes.')
        if 'page_field_values' in spec:
            expected = {'nested-roman-style': ['1', 'ii', '3'], 'nested-roman-upper-style': ['1', 'II', '3'], 'nested-letter-style': ['1', 'b', '3'], 'nested-letter-upper-style': ['1', 'B', '3'], 'nested-restart': ['1', '', '8'], 'restart': ['1', '', '8'], 'roman-style': ['1', 'xlix', '50'], 'roman-upper-style': ['1', 'XLIX', '50'], 'letter-style': ['1', 'bb', '29'], 'letter-upper-style': ['1', 'BB', '29']}.get(spec.get('source_transform'), ['1', '', '3'])
            require(spec['page_field_values'] == expected and len(spec['pages']) == 3, 'Invalid page-field control.')
        require(isinstance(spec.get('normalize', False), bool), 'Invalid normalization policy.')
        require(spec.get('source_transform') in {None, 'furniture', 'geometry', 'one-inch', 'legal', 'custom-margin-min', 'custom-margin-max', 'nested-furniture', 'nested-restart', 'nested-roman-style', 'nested-roman-upper-style', 'nested-letter-style', 'nested-letter-upper-style', 'numbering', 'restart', 'roman-style', 'roman-upper-style', 'letter-style', 'letter-upper-style'}, 'Invalid source transform.')
        require(spec.get('model_transform') in {None, 'first-page-numbering', 'first-page-running-header', 'nested-page-geometry', 'nested-continuous-columns', 'nested-continuous-table', 'nested-continuous-picture-width-center-png', 'nested-continuous-picture-width-center-jpeg', 'nested-continuous-picture-width-right-png', 'nested-continuous-picture-width-right-jpeg', 'nested-continuous-picture-width-png', 'nested-continuous-picture-width-jpeg', 'nested-continuous-picture-png', 'nested-continuous-picture-jpeg', 'nested-continuous-merged-later', 'nested-continuous-merged-three', 'nested-continuous-merged-later-three', 'nested-continuous-partial-span', 'nested-continuous-partial-span-right', 'nested-continuous-partial-span-later', 'nested-continuous-partial-span-right-later', 'nested-continuous-multiple-two', 'nested-continuous-multiple-three', 'nested-continuous-merged-combined', 'nested-continuous-merged-horizontal', 'nested-continuous-merged-vertical', 'nested-continuous-keeps', 'nested-continuous-page-breaks', 'nested-continuous-footnotes', 'nested-furniture', 'nested-page-styles', 'nested-restarts'} and
                (not spec.get('model_transform') or spec.get('normalize') and spec.get('normalized_format') == 'docx'), 'Invalid model transform.')
        require(spec.get('normalized_format', 'odt') in {'odt', 'docx'} and
                (spec.get('normalized_format', 'odt') == 'odt' or spec.get('normalize')), 'Invalid normalized format.')
    return cases


def command(args, *, env=None):
    result = subprocess.run(args, env=env, capture_output=True, text=True, timeout=90)
    require(result.returncode == 0, 'Probe command failed: ' + '\n'.join(result.stderr.splitlines()[-12:]))
    return result.stdout


def run_case(key, spec, output):
    import fitz
    from lxml import etree
    source = ROOT / spec['input']
    require(source.stat().st_size <= 5_000_000, 'Oversized Office input.')
    schema = etree.RelaxNG(etree.parse(str(MANIFEST.parent / 'OpenDocument-v1.3-schema.rng'),
                                     etree.XMLParser(resolve_entities=False, no_network=True)))
    def validate_input(path):
        with zipfile.ZipFile(path) as bundle:
            entries = bundle.infolist()
            require(len(entries) <= 1000 and sum(entry.file_size for entry in entries) <= 50_000_000,
                    'Office input exceeds archive bounds.')
            require(entries[0].filename == 'mimetype' and entries[0].compress_type == 0, 'Invalid ODT mimetype placement.')
            for part in ['content.xml', 'styles.xml']:
                data = bundle.read(part)
                require(len(data) <= 20_000_000 and b'<!DOCTYPE' not in data and b'<!ENTITY' not in data, 'Unsafe input XML.')
                node = etree.fromstring(data, etree.XMLParser(resolve_entities=False, no_network=True))
                require(schema.validate(node), 'ODF 1.3 input validation failed: ' + str(schema.error_log))
    validate_input(source)
    validated_parts = 2
    case_output = output / key
    case_output.mkdir()
    with tempfile.TemporaryDirectory(prefix='slate-office-') as temporary:
        work = Path(temporary)
        inputs = work / 'input'
        inputs.mkdir()
        input_copy = inputs / (key + '.odt')
        shutil.copyfile(source, input_copy)
        if spec.get('source_transform'):
            style_control = spec['source_transform'].endswith('-style')
            margin_control = spec['source_transform'].startswith('custom-margin-')
            generator = ROOT / ('scripts/prepare-page-style-probe.mjs' if style_control else 'scripts/prepare-custom-margin-probe.mjs' if margin_control else 'scripts/prepare-' + spec['source_transform'] + '-probe.mjs')
            command(['node', str(generator), str(input_copy), str(input_copy), *([spec['source_transform']] if style_control or margin_control else [])])
            validate_input(input_copy)
            validated_parts += 2
            shutil.copyfile(input_copy, case_output / 'reference-input.odt')
        app_input = input_copy
        exchange_format = spec.get('normalized_format', 'odt')
        conversions = []
        if spec.get('normalize'):
            app_input = case_output / (key + '.' + exchange_format)
            command(['node', str(ROOT / 'scripts/prepare-office-probe.mjs'), str(input_copy), str(app_input), *([spec['model_transform']] if spec.get('model_transform') else [])])
            if exchange_format == 'odt':
                validate_input(app_input)
                validated_parts += 2
                conversions.append(('pdf', case_output / 'normalized-pdf', app_input))
        conversions += [(exchange_format, case_output / 'resaved', app_input),
                        ('pdf', case_output / 'source-pdf', app_input if exchange_format == 'docx' else input_copy),
                        ('pdf', case_output / 'resaved-pdf', case_output / 'resaved' / (key + '.' + exchange_format))]
        for index, (fmt, destination, input_path) in enumerate(conversions):
            destination.mkdir()
            profile = work / ('profile-' + str(index))
            profile.mkdir()
            env = {'PATH': os.environ.get('PATH', '/usr/bin:/bin'), 'HOME': str(profile),
                   'TMPDIR': str(work), 'LANG': 'C.UTF-8', 'TZ': 'UTC'}
            command(['libreoffice', '-env:UserInstallation=' + profile.as_uri(), '--headless',
                     '--convert-to', fmt, '--outdir', str(destination), str(input_path)], env=env)
            require((destination / (key + '.' + fmt)).is_file(), 'Office conversion produced no output.')
        documents = [fitz.open(case_output / folder / (key + '.pdf')) for folder in ['source-pdf', 'resaved-pdf', *(['normalized-pdf'] if spec.get('normalize') and exchange_format == 'odt' else [])]]
        (case_output / 'page-texts.json').write_text(json.dumps({str(index): [{'text': page.get_text(), 'sorted_text': page.get_text(sort=True), 'words': page.get_text('words')} for page in document] for index, document in enumerate(documents)}, indent=2) + '\n')
        if 'table_cell_text' in spec:
            w = '{http://schemas.openxmlformats.org/wordprocessingml/2006/main}'
            for path in (app_input, case_output / 'resaved' / app_input.name):
                with zipfile.ZipFile(path) as archive:
                    root = etree.fromstring(archive.read('word/document.xml'), etree.XMLParser(resolve_entities=False, no_network=True))
                tables = [[row.findall(w + 'tc') for row in table.findall(w + 'tr')]
                          for table in root.findall(f'.//{w}body/{w}tbl')]
                def span(cell):
                    props = cell.find(w + 'tcPr')
                    width = props.find(w + 'gridSpan') if props is not None else None
                    require(props is None or props.find(w + 'vMerge') is None, 'Unexpected vertical merge.')
                    return [1, int(width.get(w + 'val')) if width is not None else 1]
                spans = [[[span(cell) for cell in row] for row in table] for table in tables]
                texts = [[[''.join(cell.itertext(w + 't')) for cell in row] for row in table] for table in tables]
                require(spans == spec['table_spans'] and texts == spec['table_cell_text'],
                        f'Native span or cell text differs in {path.parent.name}/{path.name}: {spans} {texts}')
                print(f'Native spans and cell text match in {path.parent.name}/{path.name}.')
        if 'inline_picture_width_percent' in spec:
            wp = '{http://schemas.openxmlformats.org/drawingml/2006/wordprocessingDrawing}'
            def inline_extent(path):
                with zipfile.ZipFile(path) as archive:
                    root = etree.fromstring(archive.read('word/document.xml'), etree.XMLParser(resolve_entities=False, no_network=True))
                inline = root.findall('.//' + wp + 'inline')
                require(len(inline) == 1 and not root.findall('.//' + wp + 'anchor'), 'Expected one inline picture.')
                w = '{http://schemas.openxmlformats.org/wordprocessingml/2006/main}'
                paragraph = next(inline[0].iterancestors(w + 'p'))
                justification = paragraph.find(f'{w}pPr/{w}jc')
                print(f'Inline picture paragraph alignment: {None if justification is None else justification.get(w + "val")}.')
                return tuple(int(inline[0].find(wp + 'extent').get(axis)) for axis in ('cx', 'cy'))
            # Fixture uses A4 portrait, 22 mm margins, two columns and a 360-twip gutter.
            expected_width = ((210 - 44) * 36000 - 360 * 635) / 2 * spec['inline_picture_width_percent'] / 100
            expected = (round(expected_width), round(expected_width * 2 / 3))
            generated = inline_extent(app_input)
            resaved = inline_extent(case_output / 'resaved' / app_input.name)
            print(f'Inline extents in EMU: expected {expected}, generated {generated}, resaved {resaved}.')
            # Keep the physical target independent of the exporter. Only one
            # integer twip per axis can satisfy the original half-twip bound.
            require(generated == tuple(round(value / 635) * 635 for value in expected), 'Inline extent is off the twip grid.')
            require(all(abs(a-b) <= 317 for a,b in zip(expected,generated)), 'Generated extent exceeds half a twip from authored size.')
            require(resaved == generated, 'Writer changed the normalized native extent.')
            require(all(abs(a-b) <= 317 for a,b in zip(expected,resaved)), 'Writer extent exceeds half a twip from authored size.')
            require(all(abs(a-b) <= 317 for a,b in zip(generated,resaved)), 'Resaved inline picture extent differs beyond nearest-twip rounding.')
        for document in documents:
            require(['landscape' if page.rect.width > page.rect.height else 'portrait' for page in document] == spec['pages'],
                    'Office page count/orientations changed.')
            if 'inline_picture_alignment' in spec:
                images = document[0].get_image_info()
                require(len(images) == 1, 'Expected one picture in the rendered page.')
                x0, _, x1, _ = images[0]['bbox']
                margin = 22 * 72 / 25.4
                gap = 360 / 20
                column = ((210 - 44) * 72 / 25.4 - gap) / 2
                expected_image_width = expected_width / 12700
                factor = {'center': .5, 'right': 1}[spec['inline_picture_alignment']]
                positions = [margin + i * (column + gap) + factor * (column - expected_image_width)
                             for i in range(2)]
                print(f"Rendered {spec['inline_picture_alignment']} image bbox {images[0]['bbox']}; expected x positions {positions}.")
                require(min(abs(x0 - position) for position in positions) <= .5 and
                        abs((x1 - x0) - expected_image_width) <= .5,
                        'Rendered picture placement or width differs.')
            if 'page_markers' in spec:
                for page, markers in zip(document, spec['page_markers']):
                    require(all(marker in ' '.join(page.get_text().split()) for marker in markers), 'Office explicit-break page content differs; see page-texts.json.')
            if spec.get('running_header') and exchange_format == 'docx':
                headers = [' '.join(word[4] for word in page.get_text('words') if word[1] < 52) for page in document]
                require(headers == [spec['running_header']] * len(spec['pages']), f'Running headers differ: {headers}.')
                print(f'Running headers: {headers}.')
            if spec.get('hide_first_page_number'):
                if exchange_format == 'odt':
                    require(all(abs(page.rect.width - 595.30) < .1 and abs(page.rect.height - 841.89) < .1 for page in document),
                            'ODT cover report differs from A4 portrait geometry.')
                    header = spec.get('running_header', '')
                    expected = [' '.join(filter(None, [header, body])) for body in ['Cover page', 'Report body 2']]
                    require([' '.join(page.get_text(sort=True).split()) for page in document] == expected,
                            'Unexpected ODT cover report header or body text.')
                    if header:
                        count = len(header.split())
                        for page in document:
                            words = page.get_text('words', sort=True)
                            require(max(word[3] for word in words[:count]) < words[count][1],
                                    'ODT running header must render above the body.')
                        print(f'ODT running header rendered on both pages: {header}.')
                footer = [' '.join(word[4] for word in page.get_text('words') if word[1] > page.rect.height * .85)
                          for page in document]
                require(footer == ['', '2'], f'Expected blank first footer and page 2, found {footer}.')
                print(f'First-page numbering footers: {footer}.')
            if 'page_field_values' in spec:
                fields = [' '.join(word[4] for word in page.get_text('words')
                                   if word[1] > page.rect.height * .75 and (re.fullmatch(r'[0-9]+', word[4]) or spec.get('source_transform', '').endswith('-style') and word[4] == spec['page_field_values'][page.number]))
                          for page in document]
                require(fields == spec['page_field_values'], 'Office hidden/continued page fields changed.')
        pages = []
        for page_index, a in enumerate(documents[0]):
            checks = []
            for companion in documents[1:]:
                b = companion[page_index]
                require(abs(a.rect.width - b.rect.width) < .1 and abs(a.rect.height - b.rect.height) < .1,
                        'Office paper dimensions changed.')
                require(' '.join(a.get_text().split()) == ' '.join(b.get_text().split()), key + ': page ' + str(page_index + 1) + ' text/page placement changed; see page-texts.json.')
                left, right = [page.get_pixmap(matrix=fitz.Matrix(2, 2), alpha=False) for page in [a, b]]
                identical = left.width == right.width and left.height == right.height and left.samples == right.samples
                if spec['pixel_identical']:
                    require(identical, 'Office 144-DPI render changed; retained PDFs need review.')
                checks.append(identical)
            pages.append({'width_points': a.rect.width, 'height_points': a.rect.height, 'pixel_identical': all(checks)})
        if spec.get('hide_first_page_number'):
            command(['node', str(ROOT / 'scripts/check-office-import.mjs'), str(app_input), key])
        native = json.loads(command(['node', str(ROOT / 'scripts/check-office-import.mjs'),
                                     str(case_output / 'resaved' / (key + '.' + exchange_format)), key]))
        return {'input': spec['input'], 'model_transform': spec.get('model_transform'), 'exchange_format': exchange_format, 'render_reference': 'generated-docx' if exchange_format == 'docx' else 'transformed-odt' if spec.get('source_transform') else 'original-odt', 'odf13_parts_verified': validated_parts, 'native_import': native, 'pages': pages}


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--case', default='all')
    parser.add_argument('--output', required=True)
    args = parser.parse_args()
    cases = select_cases(json.loads(MANIFEST.read_text()), args.case)
    output = Path(args.output).resolve()
    output.mkdir(parents=True, exist_ok=False)
    report = {'source': os.environ.get('GITHUB_SHA'), 'libreoffice': command(['libreoffice', '--version']).strip(), 'cases': {}}
    try:
        for key, spec in cases.items():
            report['cases'][key] = run_case(key, spec, output)
    finally:
        (output / 'office-report.json').write_text(json.dumps(report, indent=2) + '\n')
    text = '## Office exchange probes passed\n\n' + report['libreoffice'] + '\n\n' + str(len(cases)) + ' actual editor round trips passed native import, ODF schema, text/page geometry and declared render checks. PDFs and JSON are attached.\n'
    print(text)
    if os.environ.get('GITHUB_STEP_SUMMARY'):
        with open(os.environ['GITHUB_STEP_SUMMARY'], 'a') as file:
            file.write(text)


if __name__ == '__main__':
    main()
