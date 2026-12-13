// Candidate Scan hints. Conditions and unknowns guide selection, not answer text.
// These are curated recipes, not self-modifying rules or executable AI code.
export const AC_RECIPES=Object.freeze({
 'rms-periodic': 'For a periodic waveform use RMS = sqrt((1/T)∫x²dt); for piecewise levels use the time-weighted mean of squares. For DC plus orthogonal AC harmonics, sum squared RMS components. Do not use peak/√2 unless the waveform is a centered sine.',
 'rms-sine': 'For a zero-offset sine use peak/√2; if given peak-to-peak first divide by 2. Alternatively integrate the squared sine over one period. Check whether each quantity is peak, peak-to-peak, or RMS, including any DC offset.',
 'rms-waveform-unknown': 'RMS requires waveform shape or samples. Use the mean of the square over a period, or peak/√2 only if a centered sinusoid is stated. A peak alone does not identify RMS for an unknown waveform.',
 'pf-compensation': 'Use signed reactive power with load convention: Q=P tan(acos |PF|), positive lagging and negative leading; Qc=Qbefore−Qafter if P is unchanged. Alternatively Q=±sqrt(S²−P²). For capacitor µF also need frequency, connection, and voltage across each branch; a kvar request alone does not require them.',
 'rlc-series-resonance': 'For a series RLC with ideal L and C, set Im(Z)=ωL−1/(ωC)=0, then solve for the requested variable. Equivalent f0=1/(2π√LC) if L and C are known. For bandwidth/Q use series relations and actual total series resistance.',
 'rlc-parallel-resonance': 'At parallel resonance set Im(Yinput)=0, using branch admittances. Ideal L and C give ωC−1/(ωL)=0; if the coil has series loss use 1/(r+jωL). Do not assume ideal resonance or use series Q when coil loss matters.',
 'rlc-unspecified-resonance': 'Check the connection and loss model first. Series: set Im(Z)=0. Parallel: set Im(Y)=0. The same ideal LC frequency can apply to either ideal case, but resistance, Q, and lossy resonant frequency depend on topology.',
 'three-phase-unbalanced': 'Do not multiply one phase power by 3 or use the balanced √3 shortcut. Solve each branch as a phasor with its actual voltage. For a floating wye solve the neutral point; in delta subtract branch currents as phasors. Sum Sk=Vk×Ik* over branches.',
 'three-phase-balanced-wye': 'Confirm balance and identify VLL vs phase voltage. Wye: Vphase=VLL/√3 (with correct phase reference), Iline=Iphase. Solve per phase, then sum equal phase powers or cross-check total P=√3 VLL Iline PF. Do not divide a stated phase voltage by √3.',
 'three-phase-balanced-delta': 'Confirm balance and identify VLL vs phase voltage. Delta: Vphase=VLL, |Iline|=√3|Iphase|. For phasors, subtract branch currents with the stated directions. Cross-check total P using 3Pphase or √3 VLL Iline PF.',
 'three-phase-verify-conditions': 'Determine whether the supply/load is balanced and which connection and voltage reference are given. For balanced cases use wye Vphase=VLL/√3 and Iphase=Iline, or delta Vphase=VLL and |Iline|=√3|Iphase|. If phase quantities are not needed, balanced total P may follow directly from line values and PF.',
 'complex-power': 'Use RMS S=V×I* with a consistent passive sign convention; P=Re S, Q=Im S, apparent power=|S|. If P and signed Q are given, use hypot(P,Q). Sum complex powers before taking magnitude. For distorted waveforms use true PF=P/(Vrms Irms), not displacement cosine alone.',
 'parallel-ac-network': 'Parallel branches share the same voltage. Sum Y=Σ1/Z and use Zeq=1/Y, or calculate Ibranch=V/Zbranch first and add branch currents as phasors. Never add magnitudes unless phases match. Use signed X: +ωL and −1/(ωC).',
 'series-ac-network': 'Series elements share current. Add impedances in rectangular form, Ztotal=Σ(R+jX), then I=V/Ztotal. Alternatively add voltage drops as phasors. Use +ωL and −1/(ωC), and combine series reactances before finding magnitude.',
 'network-topology-unknown': 'Identify the circuit arrangement first. Add series impedances, add parallel admittances, or use phasor nodal/mesh equations for mixed networks. Do not infer connectivity from values or answer options.'
});

export function selectAcApproach(stem){
 const q=String(stem??'').normalize('NFC').toLowerCase().replace(/[‐‑–—]/g,'-');
 const requests=[...q.matchAll(/\b(?:find|determine|calculate|compute|what is|what are|how much|how large|which frequency)\b/g)];
 const ask=requests.length?q.slice(requests.at(-1).index):q;
 const pick=id=>({id,hint:AC_RECIPES[id]});
 const series=/\b(?:series|same current|one loop|end to end)\b/.test(q);
 const parallel=/\b(?:parallel|same voltage|across the same (?:two )?(?:nodes|terminals)|two common nodes|side by side)\b/.test(q);
 const three=/\b(?:three[ -]phase|3[ -]phase|three[- ]wire|wye|delta[ -]connected|star[ -]connected)\b/.test(q);
 const wave=/\b(?:waveform|wave|sine|sinusoid\w*|pulse|square wave|triangular|duty cycle|peak(?:[ -]to[ -]peak)?)\b/.test(q);
 if(/\b(?:rms|root[ -]mean[ -]square|effective (?:voltage|current)|heating equivalent)\b/.test(ask)&& (wave||/\b(?:rms|root[ -]mean[ -]square)\b/.test(ask)) &&
    !/\b(?:fault|reactive power|apparent power|real power|power factor|shaft|average output|average dc|rectifier output)\b/.test(ask)){
  if(/\b(?:non[ -]?sinusoidal|rectified|piecewise|pulse|square|triangular|harmonics?|dc offset)\b/.test(q))return pick('rms-periodic');
  return pick(/\b(?:sine|sinusoid\w*)\b/.test(q)?'rms-sine':'rms-waveform-unknown');
 }
 if(/\b(?:power factor|pf|lagging|leading)\b/.test(q)&&
    /\b(?:capacitor[ -]bank|capacitor\w*|compensation|compensat\w*|correct(?:ion|ed|ing)|changes?|raises?|improve[sd]?)\b/.test(q)&&
    (/\b(?:kvar|capacitor\w*|compensat\w*|correct(?:ion|ed|ing)|bank|capacitance)\b/.test(ask)||
     /\b(?:lagging|leading)\b.*\b(?:lagging|leading)\b/.test(q)))return pick('pf-compensation');
 if(/\b(?:resonan\w*|reactances? cancel|net reactance (?:is |becomes )?zero|zero net reactance|zero (?:input )?susceptance|susceptance (?:is |becomes )?zero|zero phase(?: angle)? at (?:the )?input)\b/.test(q)&&
    /\b(?:rlc|lc|inductor\w*|coil|capacit\w*|reactance\w*|susceptance)\b/.test(q)){
  return pick(series&&!parallel?'rlc-series-resonance':parallel&&!series?'rlc-parallel-resonance':'rlc-unspecified-resonance');
 }
 if(three&&/\b(?:load|branch|phase voltage|phase current|line voltage|line current|power|impedance)\b/.test(ask)&&
    !/\b(?:fault|transformer test|short[ -]circuit current|rotor|machine speed|voltage regulation)\b/.test(ask)){
  if(/\b(?:unbalanced|unequal|floating neutral|different phase impedances)\b/.test(q))return pick('three-phase-unbalanced');
  if(/\bbalanced\b/.test(q)){
    const y=/\b(?:wye|star)\b/.test(q), d=/\bdelta\b/.test(q);
    if(y!==d)return pick(y?'three-phase-balanced-wye':'three-phase-balanced-delta');
  }
  return pick('three-phase-verify-conditions');
 }
 if(/\b(?:complex power|apparent power|reactive power|real power|true power factor)\b/.test(ask)&&
    /\b(?:rms|phasor|reactive|kvar|lagging|leading|power factor|pf|distorted|harmonic\w*)\b/.test(q)&&
    !/\b(?:shaft|hydraulic|mechanical output|fault)\b/.test(ask))return pick('complex-power');
 if(/\b(?:ac circuit|alternating supply|alternating source|impedance\w*|reactance\w*|phasor\w*|admittance\w*|rlc)\b/.test(q)&&
    /\b(?:current|voltage|impedance|reactance|phasor|admittance|equivalent)\b/.test(ask)&&
    !/\b(?:fault|transformer|rotor|generator|alternator|motor)\b/.test(q)){
  return pick(series&&!parallel?'series-ac-network':parallel&&!series?'parallel-ac-network':'network-topology-unknown');
 }
 return null;
}
