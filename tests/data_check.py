"""Structural checks on the bundled files. No network or third party software."""
import json
import re
from pathlib import Path
from xml.etree import ElementTree as ET

ROOT = Path(__file__).resolve().parents[1]
ASSETS = ROOT / 'assets'


def load(table, width):
    js = (ASSETS / (table + '.js')).read_text(encoding='utf-8')
    raw = js.split('=', 1)[1].strip().rstrip(';')
    rows = json.loads(raw)
    assert len(rows) == len({x[0] for x in rows}), table + ' duplicate keys'
    assert all(len(x) == width for x in rows), table + ' incorrect width'
    return rows


def main():
    words = load('lex', 9)
    signs = load('atlas', 6)
    sentences = load('corpus', 8)
    known = {r[0] for r in words}
    assert all(isinstance(k, str) and re.fullmatch('[a-zA-Z0-9-]+', k) for k in known)
    assert all(r[5] in ('DE', 'EN') and r[7] in (18, 19) for r in words)
    assert all(r[2] in ('w', 'p', 'c', 'r', 'n', 'i') for r in signs)
    assert len({x[1] for x in signs}) == len(signs)
    assert all(isinstance(r[4], list) for r in sentences)
    # Changing the order of these rows requires replacing the matching audio.
    assert [r[0] for r in sentences[:10]] == [
        7293, 8090, 8284, 1029, 9226, 71, 10649, 293, 610, 10398
    ]
    assert all(r[5] and set(r[4]) <= known for r in sentences[:10])
    for number in [*range(8), *range(10, 23)]:
        assert (ASSETS / 'clips' / f'{number}.mp3').stat().st_size > 3000
    manifest = ET.parse(ROOT / 'AndroidManifest.xml')
    assert [n.attrib['{http://schemas.android.com/apk/res/android}name']
            for n in manifest.findall('uses-permission')] == ['android.permission.INTERNET']
    print('Independent lexical records', len(words))
    print('Arabic glosses', sum(bool(r[6]) for r in words))
    print('Entries with a spelling', sum(bool(r[2]) for r in words))
    print('Egyptian characters', len(signs))
    print('Examples', len(sentences))
    print('Arabic translations', sum(bool(r[5]) for r in sentences))
    print('Examples with a missing lemma ID', sum(bool(set(r[4]) - known) for r in sentences))
    print('Basic checks passed')


if __name__ == '__main__':
    main()
