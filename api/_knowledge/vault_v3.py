"""Read-only V3 study knowledge. Never evaluate source text or execute formulas."""
import json
import re
import hashlib
from functools import lru_cache
from pathlib import Path

ROOT = Path(__file__).resolve().parents[2]
CATS = ('EE', 'ESAS', 'MATH')
STOP = set('a an the of in to on at by with for from and or is are was were be given find calculate determine compute what how much many value using use per total'.split())


def _read(root, relative):
    data = (root / relative).read_bytes()
    if len(data) > 4_000_000:
        raise ValueError('oversize knowledge source')
    return data.decode('utf-8'), hashlib.sha256(data).hexdigest()


def _json_wrapper(text, prefix, kind):
    start = text.find(prefix)
    if start < 0:
        raise ValueError('missing knowledge wrapper')
    payload = text[start + len(prefix):].strip()
    if not payload.endswith(';'):
        raise ValueError('invalid knowledge wrapper')
    result = json.loads(payload[:-1])
    if not isinstance(result, kind):
        raise ValueError('invalid knowledge structure')
    return result


def _method_rows(text):
    # Read literal strings only. The JS matching expressions are never run in Python.
    sections = {}
    for key in ('METHODS', 'TRAPS', 'specialMethods'):
        end = '}' if key == 'specialMethods' else ']'
        match = re.search(r'^const ' + key + r'\s*=\s*[\[{]\s*\n(.*?)^' + re.escape(end) + r';', text, re.M | re.S)
        if not match:
            raise ValueError('missing method bank section')
        sections[key] = match.group(1)
    rows = []
    for line in sections['METHODS'].splitlines():
        match = re.fullmatch(r"\s*\{topic:'([^'\\]*)',match:/.*?/i,methods:'([^'\\]*)'\},?\s*", line)
        if not match:
            raise ValueError('unsupported method literal')
        title, guidance = match.groups()
        rows.append({'title': title, 'guidance': guidance, 'type': 'METHOD'})
    for i, line in enumerate(sections['TRAPS'].splitlines(), 1):
        match = re.fullmatch(r"\s*\[/.*?/i,'([^'\\]*)'\],?\s*", line)
        if not match:
            raise ValueError('unsupported trap literal')
        rows.append({'title': 'Trap check ' + str(i), 'guidance': match.group(1), 'type': 'TRAP'})
    for line in sections['specialMethods'].splitlines():
        match = re.fullmatch(r"\s*'([^'\\]*)':\{title:'([^'\\]*)',formula:'([^'\\]*)',usage:'([^'\\]*)',trap:'([^'\\]*)',verification:'([^'\\]*)'\},?\s*", line)
        if not match or match[1] != match[2]:
            raise ValueError('unsupported special method literal')
        rows.append({'title': match[1], 'guidance': ' '.join(match.groups()[2:5]), 'type': 'METHOD', 'verification': match[6]})
    return rows


@lru_cache(maxsize=2)
def load_vault(root=ROOT):
    """Access every entry in the deployed Vault and all three subject guides."""
    root = Path(root)
    hashes = {}
    vault, hashes['vault'] = _read(root, 'data/vault.js')
    entries = _json_wrapper(vault, 'const vaultData = ', list)
    if not entries or any(not isinstance(e, dict) or e.get('type') not in ('FORMULA', 'THEORY') or e.get('cat') not in CATS or not isinstance(e.get('title'), str) for e in entries):
        raise ValueError('invalid Vault entries')
    guides = {}
    for cat in CATS:
        raw, hashes[cat] = _read(root, 'data/formula-guides/' + cat.lower() + '.js')
        guides[cat] = _json_wrapper(raw, '(globalThis.VE_FORMULA_STUDY ||= {})["' + cat + '"] = ', dict)
        if any(not isinstance(k, str) or not isinstance(v, str) for k, v in guides[cat].items()):
            raise ValueError('invalid study guides')
    raw_methods, hashes['methods'] = _read(root, 'api/_knowledge/method-bank.js')
    methods = _method_rows(raw_methods)
    return {'entries': entries, 'guides': guides, 'methods': methods, 'method_source': raw_methods, 'hashes': hashes}


def _words(text):
    return set(re.findall(r'[^\W\d_]+', text.lower(), re.U)) - STOP


def retrieve_vault(question, root=ROOT, limit=5):
    """Rank study references, excluding examples/answer keys. No executable claims."""
    catalog = load_vault(root)
    query = _words(question[:12000])
    ranked = []
    for e in catalog['entries']:
        title = e['title']
        topic = str(e.get('topic', ''))
        guidance = ' '.join(str(e.get(k, '')) for k in ('note', 'condition', 'trap'))
        if e['type'] == 'THEORY':
            guidance += ' ' + str(e.get('answer', ''))
        guide = catalog['guides'][e['cat']].get(title, '')
        score = 5 * len(query & _words(title)) + 3 * len(query & _words(topic)) + min(5, len(query & _words(guidance + ' ' + guide)))
        if score:
            ranked.append((score, {'title': title, 'topic': topic, 'subject': e['cat'], 'type': e['type'], 'formula': e.get('formula', ''), 'guidance': guidance, 'guide': guide, 'verification': e.get('formulaVerification', 'unverified'), 'reference_only': True}))
    for method in catalog['methods']:
        score = 5 * len(query & _words(method['title'])) + min(5, len(query & _words(method['guidance'])))
        if score:
            ranked.append((score, dict(method, reference_only=True)))
    ranked.sort(key=lambda row: -row[0])
    return [row[1] for row in ranked[:max(0, min(limit, 10))]]


def vault_lookup(question, root=ROOT):
    """Only safe metadata leaves Python. Method text remains server-side."""
    try:
        catalog = load_vault(root)
        refs = retrieve_vault(question, root)
        return {'status': 'available', 'formulaCount': sum(e['type'] == 'FORMULA' for e in catalog['entries']), 'theoryCount': sum(e['type'] == 'THEORY' for e in catalog['entries']), 'guideCount': sum(map(len, catalog['guides'].values())), 'methodCount': sum(e['type'] == 'METHOD' for e in catalog['methods']), 'trapCount': sum(e['type'] == 'TRAP' for e in catalog['methods']), 'matchedCount': len(refs), 'referenceOnly': True, 'vaultHash': catalog['hashes']['vault']}
    except (OSError, UnicodeError, ValueError, TypeError, KeyError):
        return {'status': 'unavailable', 'referenceOnly': True}
