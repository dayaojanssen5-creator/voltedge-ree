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
    text = re.sub(r'^(?:/\*[\s\S]*?\*/\s*)+', '', text.strip())
    if not text.startswith(prefix):
        raise ValueError('missing knowledge wrapper')
    payload = text[len(prefix):].strip()
    suffix = 'globalThis.veAcceptVaultData?.(vaultData);'
    if prefix == 'const vaultData = ' and payload.endswith(suffix):
        payload = payload[:-len(suffix)].strip()
    if not payload.endswith(';'):
        raise ValueError('invalid knowledge wrapper')
    result = json.loads(payload[:-1])
    if not isinstance(result, kind):
        raise ValueError('invalid knowledge structure')
    return result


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
    # Only the common static Vault is authorized. Future access-marked entries fail closed.
    access_keys = re.compile(r'role|private|access|owner|beta|tier|visibility|permission', re.I)
    entries = [e for e in entries if not any(access_keys.search(k) for k in e)]
    guides = {cat: {e['title']: guides[cat][e['title']] for e in entries if e['cat'] == cat and e['title'] in guides[cat]} for cat in CATS}
    return {'entries': entries, 'guides': guides, 'hashes': hashes}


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
    ranked.sort(key=lambda row: -row[0])
    return [row[1] for row in ranked[:max(0, min(limit, 10))]]


def vault_lookup(question, root=ROOT):
    """Only reference metadata leaves Python. Vault text stays server-side."""
    try:
        catalog = load_vault(root)
        refs = retrieve_vault(question, root)
        return {'status': 'available', 'formulaCount': sum(e['type'] == 'FORMULA' for e in catalog['entries']), 'theoryCount': sum(e['type'] == 'THEORY' for e in catalog['entries']), 'guideCount': sum(map(len, catalog['guides'].values())), 'matchedCount': len(refs), 'referenceOnly': True, 'vaultHash': catalog['hashes']['vault']}
    except (OSError, UnicodeError, ValueError, TypeError, KeyError):
        return {'status': 'unavailable', 'referenceOnly': True}




# Canonical cross-runtime link map. Only static registry IDs can select references.
try:
    MODEL_VAULT_TITLES = json.loads((Path(__file__).with_name('v3-vault-links.json')).read_text(encoding='utf-8'))
    if not isinstance(MODEL_VAULT_TITLES, dict) or not all(isinstance(k,str) and isinstance(v,str) for k,v in MODEL_VAULT_TITLES.items()):
        raise ValueError('invalid link registry')
except (OSError, ValueError, UnicodeError):
    MODEL_VAULT_TITLES = {}

@lru_cache(maxsize=128)
def _lookup_registered(ids):
    # This cache contains only static model identifiers, never account data or uploaded text.
    metadata = vault_lookup(' '.join(ids).replace('_', ' '))
    if metadata['status'] != 'available':
        return metadata
    catalog = load_vault()
    titles = {e['title'] for e in catalog['entries'] if e['type'] == 'FORMULA'}
    linked = sorted({MODEL_VAULT_TITLES[i] for i in ids if i in MODEL_VAULT_TITLES and MODEL_VAULT_TITLES[i] in titles})
    unlinked = [i for i in ids if MODEL_VAULT_TITLES.get(i) not in titles]
    return dict(metadata, linkedFormulaCount=len(linked), linkedModelCount=len(ids)-len(unlinked), linkedTitles=linked, linkStatus='complete' if not unlinked else 'partial')

def lookup_for_plan(plan):
    # Use only validated registered identifiers, not original question text or values.
    ids = plan['relations'] if plan['model'] == 'symbolic' else [plan['model']]
    return dict(_lookup_registered(tuple(ids)))
