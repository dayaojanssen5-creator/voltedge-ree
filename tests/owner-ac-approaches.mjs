import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {AC_RECIPES,selectAcApproach} from '../api/_knowledge/ac-approaches.mjs';
import {retrieveOwnerMethods} from '../api/_knowledge/method-bank.js';

const cases=[
 ['A 72 kW motor bank changes from power factor 0.8 lagging to 0.96 leading. What capacitor-bank rating is required?', 'pf-compensation'],
 ['Install compensation for a 45 kW inductive feeder: starting PF 0.75 and desired PF 0.95 lagging. Find the required kvar.', 'pf-compensation'],
 ['A 110 V RMS sinusoidal source supplies an ideal full-wave bridge. Find average DC output voltage.',null],
 ['A centered sinusoid has a peak of 32 V. Find the effective voltage.', 'rms-sine'],
 ['An alternating voltage stays at +20 V for one quarter of its period and is zero otherwise, forming a pulse waveform. Find its heating equivalent.', 'rms-periodic'],
 ['The source produces a waveform with 30 V peak, but its shape is not specified. Find its RMS voltage.', 'rms-waveform-unknown'],
 ['A sinusoidal waveform with a DC offset has an AC peak of 10 V. Find RMS voltage.', 'rms-periodic'],
 ['A series RLC operates where its reactances cancel. Find the required frequency.', 'rlc-series-resonance'],
 ['In a parallel network an inductor with winding resistance is across a capacitor. Determine the frequency where input susceptance is zero.', 'rlc-parallel-resonance'],
 ['An RLC circuit has a 20 mH inductor and a capacitor. Find the resonant frequency.', 'rlc-unspecified-resonance'],
 ['A balanced three-phase wye load uses 400 V line-to-line. Find real power delivered to the resistive load.', 'three-phase-balanced-wye'],
 ['A balanced delta-connected load has a 415 V line-to-line supply. Find the line current.', 'three-phase-balanced-delta'],
 ['A balanced three-phase load draws 20 A and 0.85 lagging power factor. Find its apparent power when line voltage is 400 V.', 'three-phase-verify-conditions'],
 ['A three-phase load has unequal phase impedances and a floating neutral. Find each phase current.', 'three-phase-unbalanced'],
 ['A three-phase transformer has 8% impedance. Find the bolted fault current.', null],
 ['A feeder absorbs 5 kW and 3 kvar inductive. A branch supplies 2 kvar capacitive. Find the apparent power at the source.', 'complex-power'],
 ['Find true power factor from RMS current and voltage and the real power on this distorted feeder.', 'complex-power'],
 ['Two impedances are across the same two nodes. Calculate the equivalent impedance.', 'parallel-ac-network'],
 ['An alternating source drives a coil and capacitor end to end. Find the current.', 'series-ac-network'],
 ['Two phasor impedances are specified but how they are connected is not shown. Determine the equivalent impedance.', 'network-topology-unknown'],
 ['Find the determinant of a symmetric matrix.', null],
 ['A capacitor is initially charged to +10 V then connected through a resistor to a DC source. Find the voltage at 0.4 s.', null],
 ['A generator supplies an impedance at 0.88 leading power factor. Find its voltage regulation.', null],
 ['A 50 Hz source feeds a parallel capacitor and a coil. What is the frequency where there is zero phase at the input?', 'rlc-parallel-resonance']
];
for (const [q,want] of cases) assert.equal(selectAcApproach(q)?.id??null,want,q);
assert.equal(new Set(cases.map(([,r])=>r).filter(Boolean)).size,Object.keys(AC_RECIPES).length);
assert.match(AC_RECIPES['pf-compensation'],/negative leading/);
assert.match(AC_RECIPES['parallel-ac-network'],/Σ1\/Z/);
assert.match(AC_RECIPES['three-phase-unbalanced'],/Do not multiply/);
const batch=[
 cases[0][0],
 'Two impedances in series carry 10 A. Find the equivalent impedance.\nA. Use a delta connection\nB. 30 Ω\nC. 15 Ω\nD. 5 Ω',
 cases[8][0],
 cases[13][0],
 cases[20][0],
];
const result=retrieveOwnerMethods(batch);
for(const x of ['Input 1 | AC approach [pf-compensation]','Input 2 | AC approach [series-ac-network]','Input 3 | AC approach [rlc-parallel-resonance]','Input 4 | AC approach [three-phase-unbalanced]','Input 5 | Laplace and eigenvalues'])
 assert.ok(result.includes(x),result);
assert.ok(!result.includes('Input 1 | Power factor correction:'),'no duplicate broad recipe for this item');
assert.ok(!result.includes('Input 4 | Balanced three-phase networks:'),'no balanced method for an unbalanced item');
assert.ok(!result.includes('delta connection'),'options do not select the recipe');
assert.ok(retrieveOwnerMethods(Array.from({length:20},()=>batch[0])).length<=4200);
assert.match(retrieveOwnerMethods(['A water pump raises water 40 m. Find shaft input power.']),/Fluid and hydro/);
assert.match(readFileSync(new URL('../api/solve.js',import.meta.url),'utf8'),/retrieveOwnerMethods\(batching\?batch\.map\(q=>q\.question\)/);
const followup=[
 ['The waveform is rectangular, high at 8 A during 25% of a cycle and zero otherwise. What is the root-mean-square current?', 'rms-periodic'],
 ['For a sine of 120 V peak-to-peak centered at zero, what is its RMS voltage?', 'rms-sine'],
 ['Load branches share the same voltage from an AC circuit. What is their equivalent impedance?', 'parallel-ac-network'],
 ['The same current flows through the two impedances. What is the equivalent impedance?', 'series-ac-network'],
 ['A balanced star-connected load receives a three-wire supply. Compute the line current.', 'three-phase-balanced-wye'],
 ['A three-phase wye has a floating neutral and different phase impedances. Compute the line current in phase B.', 'three-phase-unbalanced'],
 ['A series RLC has zero net reactance at one frequency. Determine the frequency.', 'rlc-series-resonance'],
 ['Find the real power lost as heat in a DC wire of 3 Ω carrying 2 A.', null],
];
for(const [q,want] of followup)assert.equal(selectAcApproach(q)?.id??null,want,q);
assert.match(retrieveOwnerMethods(['Two impedances in series carry 10 A. Find the equivalent impedance. A. Delta branch B. 30 Ω C. 15 Ω D. 5 Ω']), /AC approach \[series-ac-network\]/);
assert.doesNotMatch(retrieveOwnerMethods(['Which device protects a circuit? A. A series AC impedance B. Breaker C. A parallel RLC D. Delta']), /AC approach/);
console.log(`${cases.length+followup.length} routing scenarios passed across ${Object.keys(AC_RECIPES).length} candidate approaches; batch integration, choice isolation, non-AC fallback, and size guards passed.`);
