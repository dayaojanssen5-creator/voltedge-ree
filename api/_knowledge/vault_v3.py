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

# Separate reference-only links for source-registered math; no question text or
# values are used for retrieval. Missing exact references remain explicitly partial.
MATH_REFERENCE_TITLES = {
    'derivative': 'Derivatives of Common Functions & Chain Rule',
    'integral': 'Standard Integration Formulas & Integration by Parts',
    'determinant_2x2': "Matrices: 2×2 Determinant, Inverse & Cramer's Rule",
    'larger_eigenvalue': 'Eigenvalues of a square matrix',
    'die_exactly_one': 'Permutations, Combinations & Binomial Probability',
    'two_blue': 'Conditional probability and multiplication rule',
    'two_red': 'Conditional probability and multiplication rule',
    'sample_variance': 'Normal Distribution Z-Score & Sample Variance',
    'complex_magnitude': 'Complex Number Polar & Rectangular Conversion',
    'point_line_distance': 'Distance Between Two Points & Point-to-Line',
    'point_distance': 'Distance Between Two Points & Point-to-Line',
    'perpendicular_slope': 'Straight Lines and Slope',
    'ap_sum': 'Arithmetic & Geometric Progressions (AP & GP)',
    'ap_term': 'Arithmetic & Geometric Progressions (AP & GP)',
    'gp_sum': 'Arithmetic & Geometric Progressions (AP & GP)',
    'exponential_ode': 'First-Order Linear Differential Equation',
    'cosine_rule': 'Law of Sines, Law of Cosines & Triangle Area',
    'right_leg': 'Right Triangle and Fundamental Trigonometric Identities',
    'combination': 'Permutations, Combinations & Binomial Probability',
    'permutation': 'Permutations, Combinations & Binomial Probability',
    'log_equation': 'Exponent, Radical and Logarithm Laws',
    'larger_root': 'Quadratic Formula & Discriminant',
    'positive_root': 'Quadratic Formula & Discriminant',
    'quadratic_roots': 'Quadratic Formula & Discriminant',
    'rectangle_max': 'Critical Points, Extrema and Inflection Points',
    'newton_step': 'Newton-Raphson iteration',
    'quadratic_min': 'Critical Points, Extrema and Inflection Points',
    'bisection_mid': 'Bisection root iteration',
    'linear_system_x': "Matrices: 2×2 Determinant, Inverse & Cramer's Rule",
}
# Read-only exact-topic references. Do not imply unsupported Vault coverage.
ENGINEERING_REFERENCE_TITLES = {
 'book_value_sl':'Straight-Line & Declining Balance Depreciation',
 'work_aligned':'Work, Kinetic Energy & Impulse-Momentum',
 'inelastic_opposed':'Work, Kinetic Energy & Impulse-Momentum',
 'beam_reaction_n':'Right reaction for a single point load',
 'net_force':'Newton’s second law',
 'pipe_flow_cm':'Fluid Mechanics: Continuity & Bernoulli Equation',
 'thermal_extension_micro':'Thermal expansion and constrained stress',
 'rigid_tank_pressure':'Ideal Gas Law & First Law of Thermodynamics',
 'semiannual_interest':'Compound Interest & Future/Present Worth',

 'three_phase_conductor_loss':"Ohm's law and basic DC power",
 'transformer_fractional_copper_loss':'Transformer Voltage Regulation & Efficiency',
 'reactive_from_real_pf':'Complex AC power',
 'inductor_energy_henry':'Energy Stored in Inductor & Capacitor',
 'dc_motor_input_power':"Ohm's law and basic DC power",
 'inductive_reactance_mh':'Series RLC impedance magnitude',
 'capacitive_reactance_uf':'Series RLC impedance magnitude',

 'series_parallel_current':'Series and parallel resistance',
 'three_phase_line_power':'Balanced Three-Phase Power (Line Values)',
 'pf_correction':'Power Factor Correction Capacitor kVAR',
 'transformer_efficiency':'Transformer Voltage Regulation & Efficiency',
 'rotor_frequency':'Synchronous Speed & Induction Motor Slip',
 'alternator_frequency':'Synchronous Speed & Induction Motor Slip',
 'back_emf':'DC Generator EMF & Motor Back-EMF',
 'series_rlc_current':'Series RLC impedance magnitude',
 'capacitor_energy':'Energy Stored in Inductor & Capacitor',
 'base_impedance':'Per-Unit Impedance Base Conversion',
 'bjt_emitter':'BJT Transistor Bias & Current Gain',
 'rc_charge_one_tau':'RC & RL First-Order Transient Response',
 'faraday_average':'Faraday induction and motional EMF',
 'current_divider':'Current divider (two parallel resistors)',
 'delta_line_current':'Balanced Three-Phase Power (Line Values)',
 'reflected_resistance':'Transformer EMF Equation & Turns Ratio',
 'induction_slip':'Synchronous Speed & Induction Motor Slip',
 'sync_speed':'Synchronous Speed & Induction Motor Slip',
 'generator_terminal':'DC Generator EMF & Motor Back-EMF',
 'rl_tau':'RC & RL First-Order Transient Response',
 'capacitive_reactance':'Series RLC impedance magnitude',
 'voltage_regulation':'Transformer Voltage Regulation & Efficiency',
 'per_unit_impedance':'Per-Unit Impedance Base Conversion',
 'bjt_beta':'BJT Transistor Bias & Current Gain',
 'zener_current':'Zener shunt regulator',
 'mutual_induction':'Mutual and coupled inductance',
 'two_wattmeter':'Two-Wattmeter Method (Power & Angle)',
 'shaft_power':'Induction Motor Power Flow & Torque',
 'opposed_sources':"Kirchhoff's current and voltage laws",
 'three_phase_phase_power':'Balanced Three-Phase Power (Line Values)',
 'transformer_voltage':'Transformer EMF Equation & Turns Ratio',
 'induction_rotor_speed':'Synchronous Speed & Induction Motor Slip',
 'three_phase_apparent':'Balanced Three-Phase Power (Line Values)',
 'series_rlc_impedance':'Series RLC impedance magnitude',
 'inductor_energy':'Energy Stored in Inductor & Capacitor',
 'feeder_voltage_drop':"Ohm's law and basic DC power",
 'base_current':'Per-Unit Impedance Base Conversion',
 'bjt_collector':'BJT Transistor Bias & Current Gain',
 'equal_loaded_divider':'Loaded resistive voltage divider',
 'rc_discharge_two_tau':'RC & RL First-Order Transient Response',
 'faraday_sinusoidal':'Faraday induction and motional EMF',
 'depreciation':'Straight-Line & Declining Balance Depreciation',
 'compound_interest':'Compound Interest & Future/Present Worth',
 'pipe_continuity':'Fluid Mechanics: Continuity & Bernoulli Equation',
 'carnot_efficiency':'Carnot Heat Engine & Refrigerator COP',
 'circular_stress':"Strength of Materials: Axial Stress, Strain & Hooke's Law",
 'molarity':'Chemistry: Molarity, Molality & Dilution',
 'kinetic_energy':'Work, Kinetic Energy & Impulse-Momentum',
 'isochoric_pressure':'Ideal Gas Law & First Law of Thermodynamics',
 'thin_lens_real':'Thin lens equation and signed magnification',
 'npv_one_year':'Compound Interest & Future/Present Worth',
 'mass_flow':'Fluid Mechanics: Continuity & Bernoulli Equation',
 'cycle_efficiency':'Ideal Gas Law & First Law of Thermodynamics',
 'strain':"Strength of Materials: Axial Stress, Strain & Hooke's Law",
 'hydrostatic_gauge':'Fluid Mechanics: Continuity & Bernoulli Equation',
 'hydrostatic_absolute':'Fluid Mechanics: Continuity & Bernoulli Equation',
 'perpetuity':'Perpetuity present worth',
 'break_even':'Break-Even Point (Engineering Economy)',
 'refrigerator_cop':'Carnot Heat Engine & Refrigerator COP',
 'axial_stress':"Strength of Materials: Axial Stress, Strain & Hooke's Law",
 'projectile_height':'Projectile Motion (Range & Max Height)',
 'molarity_mass':'Chemistry: Molarity, Molality & Dilution',
 'spring_energy':'Linear spring energy',
 'hydraulic_power':'Hydraulic pump shaft input power',
 'isothermal_pressure':'Polytropic, Isothermal & Adiabatic Processes',
}
# These are supporting topics rather than a one-to-one formula reference.
ENGINEERING_PARTIAL_REFERENCES = {
 'inelastic_opposed',
 'three_phase_conductor_loss','inductive_reactance_mh','capacitive_reactance_uf',
 'series_parallel_current','series_rlc_current','base_impedance','reflected_resistance',
 'voltage_regulation','per_unit_impedance','mutual_induction','shaft_power',
 'opposed_sources','feeder_voltage_drop','base_current','faraday_sinusoidal',
 'cycle_efficiency','mass_flow','hydrostatic_gauge','hydrostatic_absolute',
 'refrigerator_cop','npv_one_year','molarity_mass',
}
# Staged reference entries. Require the exact guide to be present.
STAGED_GUIDES = {'series_parallel_current': 'Series resistor with parallel pair', 'series_rlc_current': 'Series RLC current magnitude', 'line_copper_loss': 'Balanced line copper loss at unity power factor', 'base_impedance': 'Three-phase impedance base', 'meter_multiplier': 'Series multiplier for a voltmeter', 'reflected_resistance': 'Resistance referred to the primary', 'voltage_regulation': 'Transformer regulation on loaded voltage', 'per_unit_impedance': 'Impedance in per unit', 'mutual_induction': 'Mutual induction voltage magnitude', 'shaft_power': 'Mechanical power from speed and torque', 'opposed_sources': 'Opposing sources in one loop', 'motor_efficiency': 'Motor efficiency from total losses', 'feeder_voltage_drop': 'Two-wire DC loop voltage drop', 'base_current': 'Three-phase base line current', 'meter_shunt': 'Parallel ammeter shunt', 'faraday_sinusoidal': 'Sinusoidal winding RMS emf', 'friction_acceleration': 'Horizontal acceleration with sliding friction', 'conduction_faces': 'Steady heat conduction across a plane wall', 'conduction_delta': 'Steady heat conduction across a plane wall', 'rest_distance': 'Constant acceleration from rest', 'hydrostatic_absolute': 'Absolute pressure at fluid depth', 'beam_right': 'Right reaction for a single point load', 'beam_midpoint': 'Right reaction for a single point load', 'npv_one_year': 'Single-year net present value', 'simple_interest': 'Simple interest earned', 'mass_flow': 'Mass flow through a pipe', 'net_acceleration': 'Acceleration from net force', 'cycle_efficiency': 'Heat engine efficiency from heat flows', 'sensible_heat': 'Heat transfer without phase change', 'hydrostatic_gauge': 'Gauge pressure at fluid depth', 'kinetic_friction': 'Sliding friction on level ground', 'refrigerator_cop': 'Refrigeration coefficient of performance', 'molarity_mass': 'Molarity from mass and solution volume', 'light_speed': 'Light speed from refractive index', 'undiscounted_cash': 'Total equal undiscounted receipts', 'determinant': 'Determinant by cofactor expansion', 'dice_sum': 'Sum of two independent fair dice', 'population_sd': 'Population variance and standard deviation', 'population_variance': 'Population variance and standard deviation', 'complex_product': 'Rectangular complex multiplication', 'trace': 'Trace of a square matrix', 'complex_real': 'Complex arithmetic with real result'}
@lru_cache(maxsize=192)
def _lookup_source_method(model,method):
    metadata=vault_lookup(method.replace('_',' '))
    if metadata['status']!='available': return metadata
    staged=STAGED_GUIDES.get(method)
    catalog=load_vault()
    if staged and any(e['type']=='FORMULA' and e['title']==staged and e.get('formula') and catalog['guides'][e['cat']].get(staged) and (model=='math_registered')==(e['cat']=='MATH') for e in catalog['entries']):
        return dict(metadata,linkedTitles=[staged],linkedFormulaCount=1,linkedModelCount=1,linkStatus='complete')
    title=(MATH_REFERENCE_TITLES if model=='math_registered' else ENGINEERING_REFERENCE_TITLES).get(method)
    linked=[title] if title and any(e['type']=='FORMULA' and e['title']==title for e in load_vault()['entries']) else []
    return dict(metadata,linkedTitles=linked,linkedFormulaCount=len(linked),linkedModelCount=len(linked),linkStatus='complete' if linked and not (model=='engineering_registered' and method in ENGINEERING_PARTIAL_REFERENCES) else 'partial')

def lookup_for_plan(plan):
    if plan['model']=='engineering_registered':
        return dict(_lookup_source_method(plan['model'],plan['method']))

    if plan['model']=='math_registered':
        method=plan['method']
        if method=='determinant' and len(plan['givens']['rows'])==2: method='determinant_2x2'
        return dict(_lookup_source_method(plan['model'],method))

    # Use only validated registered identifiers, not original question text or values.
    ids = plan['relations'] if plan['model'] == 'symbolic' else [plan['model']]
    return dict(_lookup_registered(tuple(ids)))
