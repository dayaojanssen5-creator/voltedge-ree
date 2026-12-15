'use strict';
(function(){const b=globalThis.veBuildQuizBank("EE");const data=[
  [
    "Electromagnetism",
    "What determines the direction of an induced current in a closed conducting loop?",
    "It opposes the change in magnetic flux that produces it.",
    [
      "It always points in the direction of the original field.",
      "It always reinforces increasing flux.",
      "It is independent of magnetic flux."
    ],
    "Lenz's law follows conservation of energy: the induced field opposes the flux change."
  ],
  [
    "Electromagnetism",
    "For a magnetic core of fixed length and area, what usually happens to reluctance when a small air gap is introduced?",
    "Reluctance increases.",
    [
      "Reluctance becomes zero.",
      "Reluctance decreases because air has higher permeability.",
      "Reluctance is unchanged at every flux density."
    ],
    "Air has much lower permeability than a ferromagnetic core, increasing total magnetic reluctance."
  ],
  [
    "Electromagnetism",
    "Why does a ferromagnetic core near saturation require a larger increase in magnetizing current for a given increase in flux?",
    "Its incremental permeability becomes smaller.",
    [
      "Its electrical resistivity becomes infinite.",
      "Its cross-sectional area increases rapidly.",
      "Its magnetic flux becomes independent of the current."
    ],
    "Saturation reduces the slope dB/dH of the magnetization curve."
  ],
  [
    "Electromagnetism",
    "Which quantity equals magnetic flux per unit area when the flux is uniform and perpendicular to the surface?",
    "Magnetic flux density",
    [
      "Magnetomotive force",
      "Magnetic field intensity",
      "Magnetic reluctance"
    ],
    "B=Φ/A under the stated uniform perpendicular-field condition."
  ],
  [
    "Electromagnetism",
    "A straight current-carrying conductor lies parallel to a uniform magnetic field. What is the magnetic force on the straight active length?",
    "Zero",
    [
      "Maximum for the same current and length",
      "Equal to BIl regardless of angle",
      "Directed along the conductor with magnitude BIl"
    ],
    "The force magnitude is BIl sinθ; θ=0 gives zero."
  ],
  [
    "Electric Circuits 1",
    "When finding Thevenin resistance using source suppression, how is an independent ideal voltage source set to zero?",
    "Replace it with a short circuit.",
    [
      "Replace it with an open circuit.",
      "Replace it with a resistor equal to its voltage.",
      "Leave its nonzero voltage unchanged."
    ],
    "An ideal voltage source constrained to zero volts has zero voltage drop, equivalent to a short."
  ],
  [
    "Electric Circuits 1",
    "How is an independent ideal current source set to zero during source suppression?",
    "Replace it with an open circuit.",
    [
      "Replace it with a short circuit.",
      "Replace it with an ideal voltage source.",
      "Leave its nonzero current unchanged."
    ],
    "A zero-current ideal current source permits zero current, equivalent to an open."
  ],
  [
    "Electric Circuits 1",
    "A linear circuit contains dependent sources. What must be done with those sources when finding its driving-point resistance?",
    "Keep them active and use a suitable test source.",
    [
      "Turn them all off like independent sources.",
      "Replace every dependent source with an open.",
      "Assume its resistance is always zero."
    ],
    "Dependent-source controls are part of the network; a test voltage or current can determine R=V/I."
  ],
  [
    "Electric Circuits 1",
    "Why should power in a resistor not be found by directly adding powers obtained from separate source-superposition cases?",
    "Power is generally nonlinear in voltage or current.",
    [
      "Resistors cannot dissipate power from multiple sources.",
      "Superposition only works for nonlinear networks.",
      "The power of an ideal resistor is independent of voltage."
    ],
    "Superposition applies to linear responses; P=I²R includes cross terms when currents combine."
  ],
  [
    "Electric Circuits 1",
    "An ideal short circuit is placed across one element in a DC network. Which condition is imposed at the shorted terminals?",
    "Their potential difference is zero.",
    [
      "The current is necessarily zero.",
      "Their resistance becomes infinite.",
      "The source voltage must become zero."
    ],
    "An ideal short has zero voltage across it; current depends on the rest of the network."
  ],
  [
    "Electric Circuits 1",
    "What is the defining property of an ideal independent current source?",
    "Its current is prescribed regardless of terminal voltage.",
    [
      "Its voltage is prescribed regardless of current.",
      "Its resistance must equal the external load.",
      "Its terminal voltage is always zero."
    ],
    "The ideal current-source model enforces a specified branch current."
  ],
  [
    "Electric Circuits 2",
    "At resonance in an ideal series RLC network with a finite series resistance, what is the net reactance?",
    "Zero",
    [
      "Equal to the sum of the two reactances",
      "Equal to the resistance",
      "Infinite"
    ],
    "Inductive and capacitive reactance magnitudes are equal and cancel."
  ],
  [
    "Electric Circuits 2",
    "Which statement about average power in an ideal capacitor under sinusoidal steady state is correct?",
    "It is zero over a full cycle.",
    [
      "It equals apparent power.",
      "It equals peak voltage times peak current.",
      "It is always negative over a full cycle."
    ],
    "Energy is alternately stored and returned; the average real power is zero."
  ],
  [
    "Electric Circuits 2",
    "For a sinusoidal current, what is RMS value used to represent in a purely resistive load?",
    "The DC current producing the same average heating.",
    [
      "The maximum instantaneous current.",
      "The average current over a full cycle.",
      "The rate of change of current at the zero crossing."
    ],
    "Equal RMS and DC currents produce the same I²R heating."
  ],
  [
    "Electric Circuits 2",
    "An inductive AC load has positive reactive power under the usual passive sign convention. Which compensation element supplies negative reactive power?",
    "A shunt capacitor",
    [
      "An ideal series resistor",
      "An additional shunt inductor",
      "An ideal current meter"
    ],
    "A capacitive branch supplies reactive power of the opposite sign, reducing net lagging vars."
  ],
  [
    "Electric Circuits 2",
    "If real power and RMS supply voltage stay constant, how does improving the magnitude of a lagging power factor toward unity affect supply current?",
    "It decreases.",
    [
      "It increases.",
      "It is always unchanged.",
      "It becomes purely reactive."
    ],
    "For a single-phase load I=P/(V PF), and the analogous three-phase relationship has √3."
  ],
  [
    "Electric Circuits 2",
    "A balanced three-phase delta load has identical phase impedances. How does line-voltage magnitude compare with phase-voltage magnitude?",
    "They are equal.",
    [
      "Line voltage is √3 times phase voltage.",
      "Phase voltage is √3 times line voltage.",
      "Line voltage is three times phase voltage."
    ],
    "Each delta branch is connected directly between two line conductors."
  ],
  [
    "Electronics and Communications",
    "What is an ideal reverse-biased diode assumed to do below breakdown?",
    "Block current.",
    [
      "Conduct as an ideal short.",
      "Supply a fixed forward current.",
      "Amplify an input voltage."
    ],
    "The simple ideal diode model has an open circuit in reverse bias."
  ],
  [
    "Electronics and Communications",
    "For a linear ideal op amp with effective negative feedback and no saturation, how do the two input voltages compare?",
    "They are approximately equal.",
    [
      "The inverting input is always at zero volts.",
      "They are equal and opposite at every operating point.",
      "Their difference equals the supply voltage."
    ],
    "The high open-loop gain and negative feedback drive differential input voltage toward zero."
  ],
  [
    "Electronics and Communications",
    "In a BJT used as a small-signal amplifier in forward-active operation, which junction is forward biased and which is reverse biased?",
    "Base-emitter forward; base-collector reverse.",
    [
      "Both reverse biased.",
      "Base-emitter reverse; base-collector forward.",
      "Both forward biased."
    ],
    "Forward-active operation uses carrier injection at the emitter and collection across the reverse-biased collector junction."
  ],
  [
    "Electronics and Communications",
    "What causes aliasing when sampling a band-limited analog signal?",
    "Sampling too slowly to distinguish the signal's spectral components.",
    [
      "Increasing the sample rate above twice its highest frequency.",
      "Using a suitable anti-alias filter before sampling.",
      "Recording the same samples at greater precision."
    ],
    "When sampling violates the required band-limited rate, different frequencies can produce indistinguishable samples."
  ],
  [
    "Electrical Apparatus and Industrial Electronics",
    "What is the primary distinction between a contactor and an overload relay in a motor starter?",
    "A contactor switches the circuit; an overload relay detects sustained overload.",
    [
      "A contactor measures insulation resistance; an overload relay switches all fault currents.",
      "Both are solely manual disconnects.",
      "The overload relay is the motor's speed sensor."
    ],
    "Contactors perform switching; overload protection responds to excessive motor current over time."
  ],
  [
    "Electrical Apparatus and Industrial Electronics",
    "Why should a conventional current transformer's energized secondary not be opened while primary current flows?",
    "A dangerously high secondary voltage may develop.",
    [
      "Primary current is guaranteed to become zero.",
      "The transformer turns into a voltage regulator.",
      "The secondary frequency doubles."
    ],
    "An open CT secondary loses its counteracting ampere-turns, potentially causing high flux and voltage."
  ],
  [
    "Electrical Apparatus and Industrial Electronics",
    "What is the normal function of a circuit breaker compared with an ordinary isolating disconnect?",
    "A breaker can interrupt specified load and fault currents within its ratings.",
    [
      "A breaker only measures current.",
      "An isolator is always rated to interrupt any fault current.",
      "A breaker never opens automatically."
    ],
    "Use devices according to their rated interrupting capability; ordinary isolation alone does not imply fault interruption."
  ],
  [
    "Electrical Apparatus and Industrial Electronics",
    "Which terminal voltage primarily controls conduction of an enhancement-mode power MOSFET?",
    "Gate-to-source voltage",
    [
      "Drain-to-source current alone",
      "Drain-to-gate resistance alone",
      "Body-to-drain current alone"
    ],
    "The insulated gate electric field controls formation of the conducting channel."
  ],
  [
    "Electrical Machines 1",
    "Why is a transformer's apparent-power rating commonly stated in kVA rather than kW?",
    "Its voltage and current limits do not specify the load power factor.",
    [
      "It can supply real power only at unity power factor.",
      "Its core loss is exactly zero.",
      "Its winding current depends only on load resistance."
    ],
    "Winding heating depends on current, and magnetic excitation depends on voltage and frequency; real output additionally depends on PF."
  ],
  [
    "Electrical Machines 1",
    "At the same supply voltage and frequency, which transformer loss is approximately independent of load current in the usual equivalent model?",
    "Core loss",
    [
      "Full-load copper loss",
      "Variable winding I²R loss",
      "Load-related stray loss"
    ],
    "Core loss is approximated as fixed at fixed flux and frequency."
  ],
  [
    "Electrical Machines 1",
    "What produces a DC motor's back EMF?",
    "Armature conductors moving through the magnetic field.",
    [
      "Voltage drop only across the armature resistance.",
      "An external load resistor supplying reactive power.",
      "Commutation stopping all magnetic flux."
    ],
    "Generator action induces a voltage opposing the applied motor voltage."
  ],
  [
    "Electrical Machines 1",
    "Why can a conventional series-wound DC motor accelerate to a dangerous speed at very light load?",
    "Low current weakens its series field, requiring higher speed for back EMF.",
    [
      "Low load necessarily increases the field to saturation.",
      "Its supply frequency sets a fixed synchronous speed.",
      "Its armature resistance becomes infinite."
    ],
    "In the usual series-motor relationship, flux falls with load current before saturation."
  ],
  [
    "Electrical Machines 1",
    "What is the usual purpose of an open-circuit test on a transformer?",
    "Estimate excitation parameters and core loss at the test voltage.",
    [
      "Determine rated-load copper loss directly.",
      "Measure the mechanical friction of the rotor.",
      "Measure the secondary short-circuit fault current at full rated voltage."
    ],
    "The small no-load current limits winding losses; the measured power mainly represents core loss."
  ],
  [
    "Electrical Machines 2",
    "Why does an induction motor in normal motoring operation need nonzero slip?",
    "Relative speed is required to induce rotor EMF and torque.",
    [
      "It needs a DC voltage applied to every rotor bar.",
      "The stator field is stationary.",
      "Rotor frequency must always equal twice the stator frequency."
    ],
    "At synchronous speed, the ideal rotor sees no changing field and produces no induction torque."
  ],
  [
    "Electrical Machines 2",
    "What determines synchronous speed of a conventional AC rotating field?",
    "Supply frequency and pole count",
    [
      "Mechanical load torque alone",
      "Armature resistance and current",
      "Rotor power factor alone"
    ],
    "n_s=120f/P in rpm."
  ],
  [
    "Electrical Machines 2",
    "When a synchronous generator is connected to a strong grid at fixed mechanical input, which quantity does changing field excitation mainly influence?",
    "Reactive power exchange",
    [
      "Grid frequency independently of the grid",
      "Number of stator poles",
      "Shaft mechanical power independently of prime mover input"
    ],
    "Excitation changes internal EMF, influencing vars; mechanical input primarily governs real power in normal operation."
  ],
  [
    "Electrical Machines 2",
    "An induction machine's rotor copper loss is related to air-gap power by which dimensionless quantity?",
    "Slip",
    [
      "Power factor",
      "Turns ratio",
      "Voltage regulation"
    ],
    "Rotor copper loss is sP_ag under the conventional induction-machine power-flow model."
  ],
  [
    "Electrical Machines 2",
    "In a synchronous generator connected to a large fixed-frequency grid, what must match before safely closing the generator breaker?",
    "Voltage magnitude, frequency, phase sequence and phase angle.",
    [
      "Only rated current.",
      "Only prime-mover torque.",
      "Only the generator's open-circuit power factor."
    ],
    "Synchronizing requires the AC voltages to agree in their essential magnitude, frequency and phase characteristics."
  ],
  [
    "Instrumentation, Control and Research",
    "What does high precision of repeated measurements mean?",
    "The readings cluster closely together.",
    [
      "The readings must be close to the true value.",
      "The instrument has no systematic error.",
      "The instrument always reads zero at no input."
    ],
    "Precision describes repeatability; accuracy concerns closeness to the reference value."
  ],
  [
    "Instrumentation, Control and Research",
    "What is the purpose of instrument calibration against a traceable reference?",
    "Establish its indication error and applicable measurement relationship.",
    [
      "Guarantee that no future drift is possible.",
      "Make every instrument reading equal to full scale.",
      "Remove all random variation from the environment."
    ],
    "Calibration compares instrument indications with known reference values; subsequent performance still needs control."
  ],
  [
    "Instrumentation, Control and Research",
    "For a stable feedback system, what is steady-state error?",
    "The limiting difference between reference and output as time becomes large.",
    [
      "The maximum overshoot at any time.",
      "The initial slope of the output only.",
      "The difference between the two controller gains."
    ],
    "Steady-state error describes the remaining tracking error after transients decay."
  ],
  [
    "Instrumentation, Control and Research",
    "Why should a controlled engineering experiment change one investigated input while holding relevant other inputs fixed where feasible?",
    "To help isolate its influence on the measured output.",
    [
      "To guarantee a perfectly linear result.",
      "To eliminate the need for repeated trials.",
      "To force all measurement uncertainties to zero."
    ],
    "Controlling confounding variables helps support an interpretable causal comparison."
  ],
  [
    "Electrical Systems and Illumination",
    "Which unit represents illuminance on a surface?",
    "Lux",
    [
      "Candela",
      "Lumen",
      "Watt per volt"
    ],
    "Illuminance is luminous flux per unit receiving area, lm/m² = lx."
  ],
  [
    "Electrical Systems and Illumination",
    "Why is load diversity relevant to sizing a distribution system?",
    "Individual maximum demands may occur at different times.",
    [
      "All customers reach peak demand at exactly the same instant.",
      "Every appliance has unity power factor.",
      "The rated voltage changes whenever a load is switched off."
    ],
    "Noncoincident peaks can reduce the aggregate maximum demand compared with their sum."
  ],
  [
    "Electrical Systems and Illumination",
    "What is a core purpose of bonding conductive equipment enclosures to the protective system?",
    "Provide a low-impedance fault path and reduce dangerous touch potential.",
    [
      "Increase normal load current through enclosures.",
      "Replace all overcurrent protective devices.",
      "Make the neutral carry no current in every circuit."
    ],
    "Effective bonding supports fault clearing and reduces potential differences; actual installations must meet applicable requirements."
  ],
  [
    "Electrical Systems and Illumination",
    "For a conductor of fixed material and length carrying the same current, what generally reduces resistive voltage drop?",
    "Increasing conductor cross-sectional area.",
    [
      "Reducing conductor cross-sectional area.",
      "Increasing conductor resistivity.",
      "Increasing the path length."
    ],
    "R=ρL/A, so larger A reduces the resistive component of drop."
  ],
  [
    "Power Plants, Distribution and Substations",
    "What does a plant load factor compare over a stated time interval?",
    "Average load to maximum load.",
    [
      "Maximum load to installed voltage.",
      "Reactive energy to real power.",
      "Installed capacity to minimum load."
    ],
    "Load factor is P_average/P_peak for the same interval."
  ],
  [
    "Power Plants, Distribution and Substations",
    "What does the capacity factor of a generating unit compare?",
    "Actual energy to energy possible at continuous rated output.",
    [
      "Peak demand to average demand.",
      "Heat input to generator terminal voltage.",
      "Operating current to short-circuit current."
    ],
    "Capacity factor=energy generated/(rated capacity×period)."
  ],
  [
    "Power Plants, Distribution and Substations",
    "For identical fuel energy units, which plant has greater thermal efficiency?",
    "The plant with lower heat rate.",
    [
      "The plant with higher heat rate.",
      "The plant with a larger boiler regardless of output.",
      "The plant with greater installed voltage regardless of fuel use."
    ],
    "Heat rate measures thermal input per electrical energy produced; lower heat rate means higher efficiency."
  ],
  [
    "Power System Analysis",
    "Why are per-unit quantities useful in networks with transformers?",
    "Consistent base choices simplify impedance comparison across voltage levels.",
    [
      "They remove the need for a selected power base.",
      "They are always numerically equal to ohms.",
      "They eliminate physical power losses."
    ],
    "With consistent voltage bases following transformer ratios, per-unit impedances are convenient to refer across levels."
  ],
  [
    "Power System Analysis",
    "What does protective-relay selectivity aim to achieve during a fault?",
    "Isolate the faulted section while retaining unaffected service where possible.",
    [
      "Trip every breaker for every fault.",
      "Prevent any circuit breaker from opening.",
      "Increase the fault current until every relay operates."
    ],
    "Protection coordination limits unnecessary interruption and clears the affected zone."
  ],
  [
    "Power System Analysis",
    "In a conventional balanced three-phase short-circuit analysis, which sequence network alone is needed for a symmetrical bolted three-phase fault?",
    "Positive sequence",
    [
      "Zero sequence only",
      "Negative sequence only",
      "Negative and zero sequence in series"
    ],
    "A balanced fault preserves symmetry; only positive-sequence quantities are required."
  ],
  [
    "Power System Analysis",
    "What is the physical meaning of surge impedance loading for an ideal lossless transmission line?",
    "The loading at which the line's distributed capacitive and inductive reactive powers balance.",
    [
      "The maximum conductor temperature rating.",
      "The minimum short-circuit current.",
      "The load at which resistance becomes zero."
    ],
    "Natural loading is V_LL²/Z_c for a lossless line."
  ],
  [
    "Power System Analysis",
    "Which controllable quantity is commonly adjusted locally to support AC bus voltage when reactive power demand increases?",
    "Reactive power injection",
    [
      "Grid nominal frequency independently at every bus",
      "Number of conductors already installed",
      "The definition of the MVA base"
    ],
    "Reactive power support influences voltage magnitude; detailed effect depends on the network."
  ],
  [
    "Power System Analysis",
    "Why are circuit breaker interrupting ratings checked against calculated prospective fault current?",
    "A breaker must be capable of safely interrupting the available fault current.",
    [
      "A breaker's rating determines the actual source impedance.",
      "All breakers with the same normal current rating interrupt the same fault current.",
      "Prospective fault current is always less than normal load current."
    ],
    "Fault interrupting capability is separate from continuous current rating and must suit the system."
  ]
];for(const [i,[topic,question,answer,distractors,solution]] of data.entries())b.theory(topic,String(i+1),0,question,answer,distractors,solution);globalThis.vePilotQuizBanks["EE"].push(...b.rows);})();
