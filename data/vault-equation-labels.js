/* Compact quantity labels for all Foundation topics, with selected equivalent rearrangements; see original formula conditions. */
globalThis.VE_VAULT_EQUATION_LABELS = {
  "Balanced Three-Phase Power (Line Values)": [
    {
      "label": "Real power",
      "formula": "$$P_{3\\phi} = \\sqrt{3}\\, V_L I_L \\cos\\theta$$"
    },
    {
      "label": "Reactive power",
      "formula": "$$Q_{3\\phi} = \\sqrt{3}\\, V_L I_L \\sin\\theta$$"
    },
    {
      "label": "Apparent power",
      "formula": "$$S_{3\\phi} = \\sqrt{3}\\, V_L I_L$$"
    }
  ],
  "Two-Wattmeter Method (Power & Angle)": [
    {
      "label": "Total power",
      "formula": "$$P_T = W_1 + W_2$$"
    },
    {
      "label": "Power-factor angle",
      "formula": "$$\\tan\\theta = \\sqrt{3}\\left(\\frac{W_1 - W_2}{W_1 + W_2}\\right)$$"
    }
  ],
  "Power Factor Correction Capacitor kVAR": [
    {
      "label": "Required capacitor kvar",
      "formula": "$$Q_c = P(\\tan\\theta_1 - \\tan\\theta_2)$$"
    },
    {
      "label": "Capacitance",
      "formula": "$$C = \\frac{Q_c}{2\\pi f V^2}$$"
    }
  ],
  "Series RLC Resonance & Quality Factor": [
    {
      "label": "Resonant frequency",
      "formula": "$$f_r = \\frac{1}{2\\pi\\sqrt{LC}}$$"
    },
    {
      "label": "Quality factor",
      "formula": "$$Q_0 = \\frac{\\omega_r L}{R} = \\frac{1}{\\omega_r C R}$$"
    },
    {
      "label": "Bandwidth",
      "formula": "$$\\text{BW} = \\frac{f_r}{Q_0}$$"
    }
  ],
  "Maximum Power Transfer Theorem (AC & DC)": [
    {
      "label": "Conjugate load match",
      "formula": "$$Z_L=Z_{\\rm Th}^*$$"
    },
    {
      "label": "Maximum power",
      "formula": "$$P_{\\max}=\\frac{|V_{\\rm Th,rms}|^2}{4R_{\\rm Th}}$$"
    }
  ],
  "Transformer EMF Equation & Turns Ratio": [
    {
      "label": "Induced EMF",
      "formula": "$$E = 4.44\\, f\\, N\\, \\Phi_{\\max}$$"
    },
    {
      "label": "Turns and voltage ratio",
      "formula": "$$a = \\frac{N_1}{N_2} = \\frac{E_1}{E_2} = \\frac{I_2}{I_1}$$"
    },
    {
      "label": "Secondary EMF",
      "formula": "$$E_2=E_1\\frac{N_2}{N_1}\\quad(N_1>0)$$"
    }
  ],
  "Transformer Voltage Regulation & Efficiency": [
    {
      "label": "Voltage regulation",
      "formula": "$$\\%\\text{VR} = \\frac{I_2(R_{e2}\\cos\\theta \\pm X_{e2}\\sin\\theta)}{V_{2,\\text{FL}}} \\times 100\\%$$"
    },
    {
      "label": "Efficiency",
      "formula": "$$\\eta = \\frac{x S\\cos\\theta}{x S\\cos\\theta + P_c + x^2 P_{\\text{cu,FL}}}$$"
    }
  ],
  "Per-Unit Impedance Base Conversion": [
    {
      "label": "New base impedance",
      "formula": "$$Z_{\\text{pu,new}} = Z_{\\text{pu,old}} \\left(\\frac{\\text{kV}_{B,\\text{old}}}{\\text{kV}_{B,\\text{new}}}\\right)^2 \\left(\\frac{\\text{MVA}_{B,\\text{new}}}{\\text{MVA}_{B,\\text{old}}}\\right)$$"
    }
  ],
  "Symmetrical Three-Phase Fault Current": [
    {
      "label": "Fault current in per-unit",
      "formula": "$$I_{f,\\text{pu}}=\\frac{V_{f,\\text{pu}}}{Z_{\\text{Th,pu}}}$$"
    },
    {
      "label": "Fault current in amperes",
      "formula": "$$I_{f,\\text{A}}=I_{f,\\text{pu}}\\frac{1000\\,\\text{MVA}_B}{\\sqrt3\\,\\text{kV}_B}$$"
    }
  ],
  "Single Line-to-Ground (SLG) Fault Current": [
    {
      "label": "Ground fault current",
      "formula": "$$I_a = 3 I_{a1} = \\frac{3 V_f}{Z_1 + Z_2 + Z_0 + 3 Z_f}$$"
    }
  ],
  "Synchronous Speed & Induction Motor Slip": [
    {
      "label": "Synchronous speed",
      "formula": "$$N_s=\\frac{120f}{P}$$"
    },
    {
      "label": "Slip",
      "formula": "$$s=\\frac{N_s-N_r}{N_s}$$"
    },
    {
      "label": "Rotor frequency",
      "formula": "$$f_r=|s|f$$"
    },
    {
      "label": "Rotor speed",
      "formula": "$$N_r=N_s(1-s)$$"
    }
  ],
  "Induction Motor Power Flow & Torque": [
    {
      "label": "Rotor copper loss",
      "formula": "$$P_{\\text{cu,rotor}} = s P_{\\text{ag}}$$"
    },
    {
      "label": "Developed power",
      "formula": "$$P_{\\text{dev}} = (1 - s) P_{\\text{ag}}$$"
    },
    {
      "label": "Developed torque",
      "formula": "$$T_{\\text{dev}} = \\frac{P_{\\text{ag}}}{\\omega_s}$$"
    }
  ],
  "DC Generator EMF & Motor Back-EMF": [
    {
      "label": "Generated EMF",
      "formula": "$$E_g = \\frac{P \\Phi Z N}{60 A}$$"
    },
    {
      "label": "Generator terminal voltage",
      "formula": "$$V_t = E_g - I_a R_a\\text{ (Gen)}$$"
    },
    {
      "label": "Motor terminal voltage",
      "formula": "$$V_t = E_b + I_a R_a\\text{ (Motor)}$$"
    }
  ],
  "Synchronous Generator Real & Reactive Power": [
    {
      "label": "Real power per phase",
      "formula": "$$P = \\frac{|E_f||V_t|}{X_s}\\sin\\delta$$"
    },
    {
      "label": "Reactive power per phase",
      "formula": "$$Q = \\frac{|E_f||V_t|\\cos\\delta - |V_t|^2}{X_s}$$"
    }
  ],
  "Transmission Line ABCD Parameters": [
    {
      "label": "Sending-end voltage",
      "formula": "$$V_S = A V_R + B I_R$$"
    },
    {
      "label": "Sending-end current",
      "formula": "$$I_S = C V_R + D I_R$$"
    },
    {
      "label": "Reciprocity condition",
      "formula": "$$A D - B C = 1$$"
    }
  ],
  "Geometric Mean Radius (GMR) & GMD": [
    {
      "label": "Solid conductor GMR",
      "formula": "$$D_s = 0.7788\\, r\\text{ (solid round)}$$"
    },
    {
      "label": "Phase GMD",
      "formula": "$$D_m = \\sqrt[3]{D_{ab} D_{bc} D_{ca}}$$"
    }
  ],
  "Transmission Line Capacitance to Neutral": [
    {
      "label": "Capacitance in F/m",
      "formula": "$$C_n=\\frac{2\\pi\\varepsilon_0}{\\ln(D_m/r)}\\;\\mathrm{F/m}$$"
    },
    {
      "label": "Capacitance in µF/km",
      "formula": "$$C_n=\\frac{0.0556}{\\ln(D_m/r)}\\;\\mu\\mathrm{F/km}$$"
    }
  ],
  "Surge Impedance & SIL (Surge Impedance Loading)": [
    {
      "label": "Surge impedance",
      "formula": "$$Z_c = \\sqrt{\\frac{L}{C}}$$"
    },
    {
      "label": "Surge impedance loading",
      "formula": "$$\\text{SIL} = \\frac{V_{L,\\text{kV}}^2}{Z_c}\\text{ (MW)}$$"
    }
  ],
  "Delta-Wye & Wye-Delta Impedance Transform": [
    {
      "label": "Delta to wye",
      "formula": "$$Z_1 = \\frac{Z_b Z_c}{Z_a + Z_b + Z_c}$$"
    },
    {
      "label": "Wye to delta",
      "formula": "$$Z_a = \\frac{Z_1 Z_2 + Z_2 Z_3 + Z_3 Z_1}{Z_1}$$"
    }
  ],
  "Symmetrical Components Operator \"a\"": [
    {
      "label": "Operator a",
      "formula": "$$a = 1\\angle 120^\\circ \\approx -0.5 + j0.866$$"
    },
    {
      "label": "Operator squared",
      "formula": "$$a^2 = 1\\angle 240^\\circ$$"
    },
    {
      "label": "Operator sum",
      "formula": "$$1 + a + a^2 = 0$$"
    }
  ],
  "Illumination: Inverse Square & Cosine Law": [
    {
      "label": "Surface illuminance",
      "formula": "$$E = \\frac{I}{d^2}\\cos\\theta = \\frac{I h}{(h^2 + r^2)^{3/2}}$$"
    }
  ],
  "Lumen Method (Indoor Lighting Design)": [
    {
      "label": "Number of luminaires",
      "formula": "$$N = \\frac{E \\times A}{\\Phi_{\\text{lamp}} \\times n \\times \\text{CU} \\times \\text{LLF}}$$"
    }
  ],
  "RC & RL First-Order Transient Response": [
    {
      "label": "Transient response",
      "formula": "$$x(t) = x(\\infty) + [x(0^+) - x(\\infty)] e^{-t/\\tau}$$"
    },
    {
      "label": "RC time constant",
      "formula": "$$\\tau_{RC} = RC$$"
    },
    {
      "label": "RL time constant",
      "formula": "$$\\tau_{RL} = \\frac{L}{R}$$"
    }
  ],
  "Energy Stored in Inductor & Capacitor": [
    {
      "label": "Inductor energy",
      "formula": "$$W_L = \\frac{1}{2} L I^2$$"
    },
    {
      "label": "Capacitor energy",
      "formula": "$$W_C = \\frac{1}{2} C V^2$$"
    },
    {
      "label": "Capacitance · nonzero voltage",
      "formula": "$$C=\\frac{2W_C}{V^2}$$"
    },
    {
      "label": "Inductance · nonzero current",
      "formula": "$$L=\\frac{2W_L}{I^2}$$"
    }
  ],
  "Magnetic Circuit Ohm's Law & Reluctance": [
    {
      "label": "Magnetomotive force",
      "formula": "$$\\mathcal{F} = N I = \\Phi \\mathcal{R}$$"
    },
    {
      "label": "Reluctance",
      "formula": "$$\\mathcal{R} = \\frac{l}{\\mu_0 \\mu_r A}$$"
    }
  ],
  "Economic Dispatch (Equal Incremental Cost)": [
    {
      "label": "Equal incremental cost",
      "formula": "$$\\frac{dC_1}{dP_1} = \\frac{dC_2}{dP_2} = \\lambda$$"
    },
    {
      "label": "Power balance",
      "formula": "$$P_1 + P_2 = P_D$$"
    }
  ],
  "Load Factor, Demand Factor & Diversity Factor": [
    {
      "label": "Load factor",
      "formula": "$$\\text{LF} = \\frac{\\text{Average Load}}{\\text{Peak Demand}}$$"
    },
    {
      "label": "Demand factor",
      "formula": "$$\\text{DF} = \\frac{\\text{Max Demand}}{\\text{Connected Load}}$$"
    },
    {
      "label": "Diversity factor",
      "formula": "$$\\text{DivF} = \\frac{\\sum \\text{Indiv. Max Demands}}{\\text{Coincident Max Demand}}$$"
    }
  ],
  "Skin Effect & DC-to-AC Resistance Ratio": [
    {
      "label": "Skin depth",
      "formula": "$$\\delta=\\sqrt{\\frac{2}{\\omega\\mu\\sigma}}$$"
    }
  ],
  "Autotransformer Rating Advantage": [
    {
      "label": "Autotransformer rating ratio",
      "formula": "$$\\frac{S_{\\text{auto}}}{S_{2\\text{-wdg}}} = \\frac{V_H}{V_H - V_L} = \\frac{1}{1 - (V_L / V_H)}$$"
    }
  ],
  "Line-to-Line Fault Current (Symmetrical)": [
    {
      "label": "Line-to-line fault current",
      "formula": "$$I_{bf} = -I_{cf} = \\frac{-j\\sqrt{3}\\, V_f}{Z_1 + Z_2 + Z_f}$$"
    }
  ],
  "PEC Voltage Drop (Single-Phase & Three-Phase)": [
    {
      "label": "Single-phase voltage drop",
      "formula": "$$\\text{VD}_{1\\phi} = \\frac{2 K I L}{\\text{CM}}$$"
    },
    {
      "label": "Three-phase voltage drop",
      "formula": "$$\\text{VD}_{3\\phi} = \\frac{\\sqrt{3} K I L}{\\text{CM}}$$"
    }
  ],
  "PEC Motor Branch Circuit Conductor & OCPD": [
    {
      "label": "Conductor sizing study rule",
      "formula": "$$I_{\\text{cond}} \\ge 1.25\\, I_{\\text{FLC}}$$"
    },
    {
      "label": "Breaker sizing study rule",
      "formula": "$$I_{\\text{breaker (inv-time)}} \\le 2.50\\, I_{\\text{FLC}}$$"
    }
  ],
  "PEC Continuous vs. Non-Continuous Load Sizing": [
    {
      "label": "Continuous and noncontinuous load sizing",
      "formula": "$$I_{\\text{OCPD/cond}} \\ge 1.25\\, I_{\\text{continuous}} + 1.00\\, I_{\\text{non-continuous}}$$"
    }
  ],
  "Compound Interest & Future/Present Worth": [
    {
      "label": "Future worth",
      "formula": "$$F=P(1+i)^n$$"
    },
    {
      "label": "Present worth",
      "formula": "$$P=F(1+i)^{-n}$$"
    },
    {
      "label": "Effective annual rate",
      "formula": "$$i_{\\mathrm{eff}}=(1+r/m)^m-1$$"
    },
    {
      "label": "Continuous future worth",
      "formula": "$$F=Pe^{rt}$$"
    },
    {
      "label": "Continuous effective annual rate",
      "formula": "$$i_{\\mathrm{eff,continuous}}=e^r-1$$"
    }
  ],
  "Uniform Series (Annuity) Present & Future Worth": [
    {
      "label": "Present worth",
      "formula": "$$P = A\\left[\\frac{(1 + i)^n - 1}{i(1 + i)^n}\\right]$$"
    },
    {
      "label": "Future worth",
      "formula": "$$F = A\\left[\\frac{(1 + i)^n - 1}{i}\\right]$$"
    }
  ],
  "Straight-Line & Declining Balance Depreciation": [
    {
      "label": "Straight-line depreciation",
      "formula": "$$d_{\\text{SL}} = \\frac{FC - SV}{n}$$"
    },
    {
      "label": "Book value",
      "formula": "$$BV_k = FC(1 - r)^k$$"
    },
    {
      "label": "Double-declining rate",
      "formula": "$$r_{\\text{DDB}} = \\frac{2}{n}$$"
    }
  ],
  "Break-Even Point (Engineering Economy)": [
    {
      "label": "Break-even quantity",
      "formula": "$$Q_{\\text{BE}} = \\frac{\\text{Fixed Cost}}{\\text{Selling Price/unit} - \\text{Variable Cost/unit}}$$"
    }
  ],
  "Ideal Gas Law & First Law of Thermodynamics": [
    {
      "label": "Ideal gas relation",
      "formula": "$$P V = m R T = n \\bar{R} T$$"
    },
    {
      "label": "First law",
      "formula": "$$Q - W = \\Delta U$$"
    }
  ],
  "Polytropic, Isothermal & Adiabatic Processes": [
    {
      "label": "Polytropic relation",
      "formula": "$$P_1 V_1^n = P_2 V_2^n$$"
    },
    {
      "label": "Isothermal work",
      "formula": "$$W_{\\text{isothermal}} = P_1 V_1 \\ln\\left(\\frac{V_2}{V_1}\\right)$$"
    },
    {
      "label": "Polytropic work",
      "formula": "$$W_{\\text{poly}} = \\frac{P_2 V_2 - P_1 V_1}{1 - n}$$"
    }
  ],
  "Carnot Heat Engine & Refrigerator COP": [
    {
      "label": "Carnot efficiency",
      "formula": "$$\\eta_{\\text{Carnot}} = 1 - \\frac{T_L}{T_H}$$"
    },
    {
      "label": "Refrigerator COP",
      "formula": "$$\\text{COP}_R = \\frac{T_L}{T_H - T_L}$$"
    },
    {
      "label": "Heat-pump COP",
      "formula": "$$\\text{COP}_{HP} = \\frac{T_H}{T_H - T_L}$$"
    }
  ],
  "Fluid Mechanics: Continuity & Bernoulli Equation": [
    {
      "label": "Continuity",
      "formula": "$$Q = A_1 v_1 = A_2 v_2$$"
    },
    {
      "label": "Bernoulli with loss",
      "formula": "$$\\frac{P_1}{\\gamma} + \\frac{v_1^2}{2g} + z_1 = \\frac{P_2}{\\gamma} + \\frac{v_2^2}{2g} + z_2 + h_L$$"
    }
  ],
  "Darcy-Weisbach Pipe Head Loss & Reynolds Number": [
    {
      "label": "Friction head loss",
      "formula": "$$h_f = f \\frac{L}{D} \\frac{v^2}{2g}$$"
    },
    {
      "label": "Reynolds number",
      "formula": "$$Re = \\frac{\\rho v D}{\\mu} = \\frac{v D}{\\nu}$$"
    }
  ],
  "Strength of Materials: Axial Stress, Strain & Hooke's Law": [
    {
      "label": "Axial stress",
      "formula": "$$\\sigma = \\frac{P}{A}$$"
    },
    {
      "label": "Axial strain",
      "formula": "$$\\varepsilon = \\frac{\\delta}{L}$$"
    },
    {
      "label": "Axial deformation",
      "formula": "$$\\delta = \\frac{P L}{A E}$$"
    }
  ],
  "Torsion in Circular Shafts & Beam Bending Stress": [
    {
      "label": "Torsional stress",
      "formula": "$$\\tau_{\\max} = \\frac{T r}{J}$$"
    },
    {
      "label": "Angle of twist",
      "formula": "$$\\theta = \\frac{T L}{J G}$$"
    },
    {
      "label": "Bending stress",
      "formula": "$$\\sigma_b = \\frac{M c}{I}$$"
    }
  ],
  "Projectile Motion (Range & Max Height)": [
    {
      "label": "Maximum height",
      "formula": "$$H_{\\max} = \\frac{v_0^2 \\sin^2\\theta}{2g}$$"
    },
    {
      "label": "Horizontal range",
      "formula": "$$R = \\frac{v_0^2 \\sin(2\\theta)}{g}$$"
    },
    {
      "label": "Flight time",
      "formula": "$$t_{\\text{flight}} = \\frac{2 v_0 \\sin\\theta}{g}$$"
    }
  ],
  "Work, Kinetic Energy & Impulse-Momentum": [
    {
      "label": "Kinetic energy",
      "formula": "$$KE = \\frac{1}{2} m v^2$$"
    },
    {
      "label": "Potential energy",
      "formula": "$$PE = m g h$$"
    },
    {
      "label": "Impulse-momentum",
      "formula": "$$F\\,\\Delta t = m(v_2 - v_1)$$"
    }
  ],
  "Chemistry: Molarity, Molality & Dilution": [
    {
      "label": "Molarity",
      "formula": "$$M=\\frac{n_{\\rm solute}}{V_{\\rm solution,L}}$$"
    },
    {
      "label": "Molality",
      "formula": "$$m=\\frac{n_{\\rm solute}}{m_{\\rm solvent,kg}}$$"
    },
    {
      "label": "Dilution",
      "formula": "$$M_1V_1=M_2V_2$$"
    },
    {
      "label": "pH",
      "formula": "$$\\mathrm{pH}=-\\log_{10}a_{\\rm H^+}$$"
    }
  ],
  "BJT Transistor Bias & Current Gain": [
    {
      "label": "Emitter current",
      "formula": "$$I_E = I_B + I_C$$"
    },
    {
      "label": "Collector current",
      "formula": "$$I_C = \\beta I_B = \\alpha I_E$$"
    },
    {
      "label": "Gain conversion",
      "formula": "$$\\beta = \\frac{\\alpha}{1 - \\alpha}$$"
    },
    {
      "label": "Emitter current · given base current",
      "formula": "$$I_E=(\\beta+1)I_B$$"
    },
    {
      "label": "Base current · nonzero gain",
      "formula": "$$I_B=\\frac{I_C}{\\beta}$$"
    }
  ],
  "Operational Amplifier Gain (Inverting & Non-Inverting)": [
    {
      "label": "Inverting gain",
      "formula": "$$A_{v,\\text{inv}} = -\\frac{R_f}{R_{\\text{in}}}$$"
    },
    {
      "label": "Non-inverting gain",
      "formula": "$$A_{v,\\text{non-inv}} = 1 + \\frac{R_f}{R_1}$$"
    }
  ],
  "Shannon-Hartley Channel Capacity & Decibels": [
    {
      "label": "Channel capacity",
      "formula": "$$C = B \\log_2\\left(1 + \\frac{S}{N}\\right)$$"
    },
    {
      "label": "Power decibels",
      "formula": "$$\\text{dB}_P = 10\\log_{10}\\left(\\frac{P_2}{P_1}\\right)$$"
    },
    {
      "label": "Voltage decibels",
      "formula": "$$\\text{dB}_V = 20\\log_{10}\\left(\\frac{V_2}{V_1}\\right)$$"
    }
  ],
  "Complex Number Polar & Rectangular Conversion": [
    {
      "label": "Complex forms",
      "formula": "$$z=x+jy=r\\angle\\theta$$"
    },
    {
      "label": "Magnitude",
      "formula": "$$r=\\sqrt{x^2+y^2}$$"
    },
    {
      "label": "Phase angle",
      "formula": "$$\\theta=\\operatorname{atan2}(y,x)$$"
    }
  ],
  "De Moivre's Theorem & Euler's Formula": [
    {
      "label": "De Moivre power",
      "formula": "$$(r\\angle\\theta)^n = r^n\\angle(n\\theta)$$"
    },
    {
      "label": "Euler identity",
      "formula": "$$e^{j\\theta} = \\cos\\theta + j\\sin\\theta$$"
    }
  ],
  "Quadratic Formula & Discriminant": [
    {
      "label": "Quadratic roots",
      "formula": "$$x = \\frac{-b \\pm \\sqrt{b^2 - 4ac}}{2a}$$"
    },
    {
      "label": "Sum of roots",
      "formula": "$$x_1 + x_2 = -\\frac{b}{a}$$"
    },
    {
      "label": "Product of roots",
      "formula": "$$x_1 x_2 = \\frac{c}{a}$$"
    }
  ],
  "Arithmetic & Geometric Progressions (AP & GP)": [
    {
      "label": "Arithmetic term",
      "formula": "$$a_n=a_1+(n-1)d$$"
    },
    {
      "label": "Arithmetic sum",
      "formula": "$$S_n=\\frac n2(a_1+a_n)$$"
    },
    {
      "label": "Geometric term",
      "formula": "$$g_n=g_1r^{n-1}$$"
    },
    {
      "label": "Infinite geometric sum",
      "formula": "$$S_\\infty=\\frac{g_1}{1-r}$$"
    },
    {
      "label": "Finite sum · r ≠ 1",
      "formula": "$$S_n=g_1\\frac{1-r^n}{1-r}\\quad(r\\ne1)$$"
    },
    {
      "label": "Finite sum · r = 1",
      "formula": "$$S_n=ng_1\\quad(r=1)$$"
    }
  ],
  "Law of Sines, Law of Cosines & Triangle Area": [
    {
      "label": "Law of sines",
      "formula": "$$\\frac{a}{\\sin A} = \\frac{b}{\\sin B} = \\frac{c}{\\sin C}$$"
    },
    {
      "label": "Law of cosines",
      "formula": "$$c^2 = a^2 + b^2 - 2ab\\cos C$$"
    },
    {
      "label": "Triangle area",
      "formula": "$$K = \\frac{1}{2}ab\\sin C$$"
    }
  ],
  "Trigonometric Double-Angle & Half-Angle Identities": [
    {
      "label": "Sine double angle",
      "formula": "$$\\sin(2\\theta) = 2\\sin\\theta\\cos\\theta$$"
    },
    {
      "label": "Cosine double angle",
      "formula": "$$\\cos(2\\theta) = \\cos^2\\theta - \\sin^2\\theta = 1 - 2\\sin^2\\theta$$"
    },
    {
      "label": "Sine half-angle square",
      "formula": "$$\\sin^2(\\theta/2)=\\frac{1-\\cos\\theta}{2}$$"
    },
    {
      "label": "Cosine half-angle square",
      "formula": "$$\\cos^2(\\theta/2)=\\frac{1+\\cos\\theta}{2}$$"
    }
  ],
  "Conic Sections: Circle, Parabola, Ellipse & Hyperbola": [
    {
      "label": "Circle",
      "formula": "$$(x-h)^2+(y-k)^2=R^2$$"
    },
    {
      "label": "Parabola",
      "formula": "$$(y-k)^2=4p(x-h)$$"
    },
    {
      "label": "Ellipse",
      "formula": "$$\\frac{(x-h)^2}{a^2}+\\frac{(y-k)^2}{b^2}=1$$"
    },
    {
      "label": "Ellipse focal distance",
      "formula": "$$c^2=a^2-b^2$$"
    },
    {
      "label": "Hyperbola",
      "formula": "$$\\frac{(x-h)^2}{a^2}-\\frac{(y-k)^2}{b^2}=1$$"
    },
    {
      "label": "Hyperbola focal distance",
      "formula": "$$c^2=a^2+b^2$$"
    }
  ],
  "Distance Between Two Points & Point-to-Line": [
    {
      "label": "Point-to-point distance",
      "formula": "$$d = \\sqrt{(x_2 - x_1)^2 + (y_2 - y_1)^2}$$"
    },
    {
      "label": "Point-to-line distance",
      "formula": "$$d_{\\text{line}} = \\frac{|A x_0 + B y_0 + C|}{\\sqrt{A^2 + B^2}}$$"
    }
  ],
  "Derivatives of Common Functions & Chain Rule": [
    {
      "label": "Power chain rule",
      "formula": "$$\\frac{d}{dx}(u^n) = n u^{n-1} u'$$"
    },
    {
      "label": "Logarithmic chain rule",
      "formula": "$$\\frac{d}{dx}(\\ln u) = \\frac{u'}{u}$$"
    },
    {
      "label": "Exponential chain rule",
      "formula": "$$\\frac{d}{dx}(e^u) = e^u u'$$"
    }
  ],
  "L'Hôpital's Rule for Indeterminate Limits": [
    {
      "label": "Indeterminate limit",
      "formula": "$$\\lim_{x\\to a} \\frac{f(x)}{g(x)} = \\lim_{x\\to a} \\frac{f'(x)}{g'(x)} \\quad \\left(\\text{for } \\frac{0}{0}\\text{ or }\\frac{\\infty}{\\infty}\\right)$$"
    }
  ],
  "Standard Integration Formulas & Integration by Parts": [
    {
      "label": "Integration by parts",
      "formula": "$$\\int u\\,dv = u v - \\int v\\,du$$"
    },
    {
      "label": "Inverse tangent integral",
      "formula": "$$\\int \\frac{dx}{a^2 + x^2} = \\frac{1}{a}\\arctan\\left(\\frac{x}{a}\\right) + C$$"
    }
  ],
  "First-Order Linear Differential Equation": [
    {
      "label": "Linear ODE",
      "formula": "$$\\frac{dy}{dx}+P(x)y=Q(x)$$"
    },
    {
      "label": "Integrating factor",
      "formula": "$$\\mu(x)=e^{\\int P(x)\\,dx}$$"
    },
    {
      "label": "Integrated solution",
      "formula": "$$y\\mu(x)=\\int Q(x)\\mu(x)\\,dx+C$$"
    }
  ],
  "Second-Order Homogeneous Linear ODE (Constant Coeff.)": [
    {
      "label": "Characteristic equation",
      "formula": "$$a y'' + b y' + c y = 0 \\implies a r^2 + b r + c = 0$$"
    }
  ],
  "Laplace Transform Table (Board Exam Essentials)": [
    {
      "label": "Constant transform",
      "formula": "$$\\mathcal{L}\\{1\\} = \\frac{1}{s}$$"
    },
    {
      "label": "Power transform",
      "formula": "$$\\mathcal{L}\\{t^n\\} = \\frac{n!}{s^{n+1}}$$"
    },
    {
      "label": "Exponential transform",
      "formula": "$$\\mathcal{L}\\{e^{-at}\\} = \\frac{1}{s+a}$$"
    },
    {
      "label": "Sine transform",
      "formula": "$$\\mathcal{L}\\{\\sin\\omega t\\} = \\frac{\\omega}{s^2+\\omega^2}$$"
    }
  ],
  "Vector Dot Product & Cross Product": [
    {
      "label": "Dot product",
      "formula": "$$\\mathbf{A}\\cdot\\mathbf{B} = |A||B|\\cos\\theta = A_x B_x + A_y B_y + A_z B_z$$"
    },
    {
      "label": "Cross product magnitude",
      "formula": "$$|\\mathbf{A}\\times\\mathbf{B}| = |A||B|\\sin\\theta$$"
    }
  ],
  "Matrices: 2×2 Determinant, Inverse & Cramer's Rule": [
    {
      "label": "Determinant",
      "formula": "$$\\det\\begin{pmatrix} a & b \\\\ c & d \\end{pmatrix} = ad - bc$$"
    },
    {
      "label": "Inverse matrix",
      "formula": "$$A^{-1} = \\frac{1}{ad - bc}\\begin{pmatrix} d & -b \\\\ -c & a \\end{pmatrix}$$"
    },
    {
      "label": "Cramer's rule",
      "formula": "$$x_i=\\frac{\\det A_i}{\\det A}\\quad(\\det A\\ne0)$$"
    }
  ],
  "Permutations, Combinations & Binomial Probability": [
    {
      "label": "Permutations",
      "formula": "$$n P r = \\frac{n!}{(n-r)!}$$"
    },
    {
      "label": "Combinations",
      "formula": "$$n C r = \\frac{n!}{r!(n-r)!}$$"
    },
    {
      "label": "Binomial probability",
      "formula": "$$P(X = k) = \\binom{n}{k} p^k (1-p)^{n-k}$$"
    }
  ],
  "Normal Distribution Z-Score & Sample Variance": [
    {
      "label": "Standard score",
      "formula": "$$Z = \\frac{X - \\mu}{\\sigma}$$"
    },
    {
      "label": "Sample variance",
      "formula": "$$s^2 = \\frac{\\sum (x_i - \\bar{x})^2}{n - 1}$$"
    }
  ],
  "Luminous flux and solid angle": [
    {
      "label": "Luminous flux",
      "formula": "$$\\Phi=I\\Omega$$"
    },
    {
      "label": "Mean spherical intensity",
      "formula": "$$MSCP=\\frac{\\Phi_{4\\pi}}{4\\pi}$$"
    },
    {
      "label": "Mean hemispherical intensity",
      "formula": "$$MHSCP=\\frac{\\Phi_{2\\pi}}{2\\pi}$$"
    }
  ],
  "Luminous efficacy": [
    {
      "label": "Luminous efficacy",
      "formula": "$K=\\frac{\\Phi}{P}$"
    }
  ],
  "Illuminance and unit conversion": [
    {
      "label": "Illuminance",
      "formula": "$$E=\\frac{\\Phi_{\\rm received}}{A}$$"
    },
    {
      "label": "Foot-candle conversion",
      "formula": "$$1\\,\\mathrm{fc}=10.7639\\,\\mathrm{lx}$$"
    }
  ],
  "Vertical surface illuminance": [
    {
      "label": "Vertical illuminance",
      "formula": "$$E_v=\\frac{Is}{d^3}$$"
    },
    {
      "label": "Source distance",
      "formula": "$$d=\\sqrt{h^2+s^2}$$"
    }
  ],
  "Lamp displacement for changed illumination": [
    {
      "label": "New distance",
      "formula": "$$d_2=\\frac{d_1}{\\sqrt{k}}$$"
    },
    {
      "label": "Displacement",
      "formula": "$$\\Delta d=d_1-d_2$$"
    }
  ],
  "Equal illuminance between two sources": [
    {
      "label": "Equal illuminance position",
      "formula": "$$x=\\frac{D\\sqrt{I_1}}{\\sqrt{I_1}+\\sqrt{I_2}}$$"
    }
  ],
  "Floodlighting lumen estimate": [
    {
      "label": "Floodlight estimate",
      "formula": "$$N=\\frac{EA W_f}{KPn_l\\,CU\\,MF}$$"
    }
  ],
  "Cavity ratio and mounting height": [
    {
      "label": "Room cavity height",
      "formula": "$$h_{rc}=H-h_{cc}-h_{fc}$$"
    },
    {
      "label": "Cavity ratio",
      "formula": "$$CR=\\frac{5h_c(L+W)}{LW}$$"
    }
  ],
  "Spacing and maintenance factors": [
    {
      "label": "Spacing-height ratio",
      "formula": "$$SHR=\\frac{S}{H_m}$$"
    },
    {
      "label": "Maintenance factor",
      "formula": "$$MF=LLD\\cdot LDD\\cdot RSDD\\cdot LBO$$"
    }
  ],
  "Grouped demand and current": [
    {
      "label": "Maximum demand",
      "formula": "$$MD=\\sum n_iP_iDF_i$$"
    },
    {
      "label": "Current",
      "formula": "$$I=\\frac{MD}{V\\,PF}$$"
    }
  ],
  "Corrected conductor ampacity": [
    {
      "label": "Corrected ampacity",
      "formula": "$$I_z=I_{\\rm base}DF\\,CF$$"
    },
    {
      "label": "Required base ampacity",
      "formula": "$$I_{\\rm base}=\\frac{I_{\\rm required}}{DF\\,CF}$$"
    }
  ],
  "Bundled conductor equivalent GMR": [
    {
      "label": "Two-conductor bundle",
      "formula": "$$D_{s2}=\\sqrt{D_s d}$$"
    },
    {
      "label": "Three-conductor bundle",
      "formula": "$$D_{s3}=\\sqrt[3]{D_s d^2}$$"
    },
    {
      "label": "Four-conductor bundle",
      "formula": "$$D_{s4}=\\sqrt[4]{\\sqrt2 D_s d^3}$$"
    }
  ],
  "Line inductance and reactance": [
    {
      "label": "Inductance per metre",
      "formula": "$$L=2\\times10^{-7}\\ln(D_m/D_s)$$"
    },
    {
      "label": "Line reactance",
      "formula": "$$X=2\\pi f L\\ell$$"
    }
  ],
  "Travelling wave reflection": [
    {
      "label": "Reflection coefficient",
      "formula": "$$\\Gamma=\\frac{Z_L-Z_c}{Z_L+Z_c}$$"
    },
    {
      "label": "Reflected voltage",
      "formula": "$$V_r=\\Gamma V_i$$"
    },
    {
      "label": "Reflected current",
      "formula": "$$I_r=-\\Gamma I_i$$"
    }
  ],
  "Underground cable insulation and capacitance": [
    {
      "label": "Insulation resistance",
      "formula": "$$R=\\frac{\\rho}{2\\pi\\ell}\\ln\\frac{b}{a}$$"
    },
    {
      "label": "Capacitance per length",
      "formula": "$$C'=\\frac{2\\pi\\epsilon}{\\ln(b/a)}$$"
    },
    {
      "label": "Neutral capacitance",
      "formula": "$$C_n=C_s+3C_c$$"
    }
  ],
  "Level-support sag and tension": [
    {
      "label": "Sag",
      "formula": "$$y=\\frac{w\\ell^2}{8H}$$"
    },
    {
      "label": "Support tension",
      "formula": "$$T=\\sqrt{H^2+(w\\ell/2)^2}$$"
    }
  ],
  "Exact catenary sag and length": [
    {
      "label": "Catenary sag",
      "formula": "$$y=\\frac{H}{w}\\left[\\cosh\\frac{w\\ell}{2H}-1\\right]$$"
    },
    {
      "label": "Conductor length",
      "formula": "$$L_c=\\frac{2H}{w}\\sinh\\frac{w\\ell}{2H}$$"
    }
  ],
  "Transmission voltage regulation and efficiency": [
    {
      "label": "Voltage regulation",
      "formula": "$$\\%VR=\\frac{|V_{NL}|-|V_{FL}|}{|V_{FL}|}100$$"
    },
    {
      "label": "Efficiency",
      "formula": "$$\\eta=\\frac{P_R}{P_S}$$"
    }
  ],
  "Capacity, utilization and plant use factors": [
    {
      "label": "Capacity factor",
      "formula": "$$CF=\\frac{E}{KT}$$"
    },
    {
      "label": "Utilization factor",
      "formula": "$$UF=\\frac{MD}{K}$$"
    },
    {
      "label": "Plant use factor",
      "formula": "$$PUF=\\frac{E}{Kt}$$"
    },
    {
      "label": "Operating factor",
      "formula": "$$OF=\\frac{t}{T}$$"
    }
  ],
  "Hydroelectric power": [
    {
      "label": "Hydroelectric output",
      "formula": "$$P=\\rho gQH_{\\rm net}\\eta$$"
    },
    {
      "label": "Required flow · H and efficiency > 0",
      "formula": "$$Q=\\frac{P}{\\rho gH_{\\rm net}\\eta}$$"
    }
  ],
  "Thermal efficiency and heat rate": [
    {
      "label": "Thermal efficiency",
      "formula": "$$\\eta=\\frac{W_{\\rm net}}{Q_{\\rm in}}$$"
    },
    {
      "label": "Heat rate",
      "formula": "$$HR=\\frac{3600}{\\eta}\\;\\mathrm{kJ/kWh}$$"
    }
  ],
  "Two-part and three-part tariffs": [
    {
      "label": "Total tariff cost",
      "formula": "$$C=C_0+c_d MD+c_e E$$"
    }
  ],
  "Conductor resistance and temperature": [
    {
      "label": "Conductor resistance",
      "formula": "$$R=\\rho\\ell/A$$"
    },
    {
      "label": "Resistance at temperature",
      "formula": "$$R_2=R_1[1+\\alpha_1(t_2-t_1)]$$"
    },
    {
      "label": "Cross-sectional area · R > 0",
      "formula": "$$A=\\frac{\\rho\\ell}{R}$$"
    }
  ],
  "Series and parallel resistance": [
    {
      "label": "Series resistance",
      "formula": "$$R_s=\\sum R_i$$"
    },
    {
      "label": "Parallel resistance",
      "formula": "$$R_p=\\left(\\sum 1/R_i\\right)^{-1}$$"
    }
  ],
  "Joule heating and electrolysis": [
    {
      "label": "Joule heat",
      "formula": "$W_R=I^2Rt=V_RIt$"
    },
    {
      "label": "Electrolysis mass",
      "formula": "$m=\\frac{MIt}{nF}$"
    }
  ],
  "Coulomb force and electric potential": [
    {
      "label": "Electrostatic force",
      "formula": "$$F=\\frac{|q_1q_2|}{4\\pi\\epsilon r^2}$$"
    },
    {
      "label": "Electric potential",
      "formula": "$$V=\\frac{q}{4\\pi\\epsilon r}$$"
    }
  ],
  "Capacitance geometry": [
    {
      "label": "Parallel plates",
      "formula": "$$C_{\\rm plate}=\\frac{\\epsilon A}{d}$$"
    },
    {
      "label": "Isolated sphere",
      "formula": "$$C_{\\rm sphere}=4\\pi\\epsilon r$$"
    },
    {
      "label": "Coaxial capacitance",
      "formula": "$$C_{\\rm coax}=\\frac{2\\pi\\epsilon\\ell}{\\ln(b/a)}$$"
    },
    {
      "label": "Plate separation · C > 0",
      "formula": "$$d=\\frac{\\epsilon A}{C_{\\rm plate}}$$"
    }
  ],
  "Layered dielectric capacitor": [
    {
      "label": "Layered dielectric capacitance",
      "formula": "$$C=\\frac{\\epsilon_0 A}{\\sum_i d_i/\\epsilon_{ri}}$$"
    }
  ],
  "Capacitor combinations and pressure": [
    {
      "label": "Parallel capacitance",
      "formula": "$$C_p=\\sum C_i$$"
    },
    {
      "label": "Series capacitance",
      "formula": "$$C_s=(\\sum 1/C_i)^{-1}$$"
    },
    {
      "label": "Electrostatic pressure",
      "formula": "$$p=\\frac{\\epsilon E^2}{2}$$"
    }
  ],
  "Series RLC transient damping": [
    {
      "label": "Damping coefficient",
      "formula": "$$\\alpha=\\frac{R}{2L}$$"
    },
    {
      "label": "Natural angular frequency",
      "formula": "$$\\omega_0=\\frac1{\\sqrt{LC}}$$"
    },
    {
      "label": "Characteristic roots",
      "formula": "$$s_{1,2}=-\\alpha\\pm\\sqrt{\\alpha^2-\\omega_0^2}$$"
    }
  ],
  "Waveform RMS and average": [
    {
      "label": "RMS value",
      "formula": "$$X_{\\rm rms}=\\sqrt{\\frac1T\\int_0^T x^2dt}$$"
    },
    {
      "label": "Average value",
      "formula": "$$X_{\\rm avg}=\\frac1T\\int_0^T xdt$$"
    }
  ],
  "Harmonic RMS and real power": [
    {
      "label": "Harmonic RMS voltage",
      "formula": "$$V_{\\rm rms}=\\sqrt{V_0^2+\\sum V_n^2}$$"
    },
    {
      "label": "Real power",
      "formula": "$$P=V_0I_0+\\sum V_nI_n\\cos\\phi_n$$"
    }
  ],
  "Parallel resonance quality factor": [
    {
      "label": "Resonant angular frequency",
      "formula": "$$\\omega_0=\\frac1{\\sqrt{LC}}$$"
    },
    {
      "label": "Parallel quality factor",
      "formula": "$$Q=R\\sqrt{\\frac CL}$$"
    }
  ],
  "Complex AC power": [
    {
      "label": "Complex power",
      "formula": "$$S=VI^*=P+jQ$$"
    },
    {
      "label": "Power factor",
      "formula": "$$PF=P/|S|$$"
    }
  ],
  "Alternator winding factors and generated EMF": [
    {
      "label": "Generated EMF",
      "formula": "$$E_\\phi=4.44f\\Phi T K_pK_d$$"
    },
    {
      "label": "Pitch factor",
      "formula": "$$K_p=\\cos(\\alpha/2)$$"
    },
    {
      "label": "Distribution factor",
      "formula": "$$K_d=\\frac{\\sin(q\\beta/2)}{q\\sin(\\beta/2)}$$"
    }
  ],
  "Synchronous impedance test": [
    {
      "label": "Synchronous impedance",
      "formula": "$$Z_s=\\frac{E_{OC,\\phi}}{I_{SC,\\phi}}$$"
    },
    {
      "label": "Synchronous reactance",
      "formula": "$$X_s=\\sqrt{Z_s^2-R_a^2}$$"
    }
  ],
  "Wye-delta starting ratios": [
    {
      "label": "Starting line current ratio",
      "formula": "$$\\frac{I_{L,Y}}{I_{L,\\Delta}}=\\frac13$$"
    },
    {
      "label": "Starting torque ratio",
      "formula": "$$\\frac{T_Y}{T_\\Delta}\\approx\\frac13$$"
    }
  ],
  "Blocked-rotor equivalent impedance": [
    {
      "label": "Equivalent resistance",
      "formula": "$$R_e=\\frac{P_{BR}}{3I_\\phi^2}$$"
    },
    {
      "label": "Equivalent impedance",
      "formula": "$$Z_e=\\frac{V_\\phi}{I_\\phi}$$"
    },
    {
      "label": "Equivalent reactance",
      "formula": "$$X_e=\\sqrt{Z_e^2-R_e^2}$$"
    }
  ],
  "DC motor speed and torque": [
    {
      "label": "Developed torque",
      "formula": "$$T=\\frac{PZ\\Phi I_a}{2\\pi a}$$"
    },
    {
      "label": "Speed ratio",
      "formula": "$$\\frac{N_2}{N_1}=\\frac{E_2\\Phi_1}{E_1\\Phi_2}$$"
    }
  ],
  "Armature winding paths and current": [
    {
      "label": "Lap winding paths",
      "formula": "$$a_{\\rm lap}=mP$$"
    },
    {
      "label": "Wave winding paths",
      "formula": "$$a_{\\rm wave}=2m$$"
    },
    {
      "label": "Conductor current",
      "formula": "$$I_c=I_a/a$$"
    }
  ],
  "Hysteresis and eddy current loss scaling": [
    {
      "label": "Hysteresis scaling",
      "formula": "$$P_h\\propto fB_m^n$$"
    },
    {
      "label": "Eddy-current scaling",
      "formula": "$$P_e\\propto f^2B_m^2t^2$$"
    }
  ],
  "Magnetic force and coil torque": [
    {
      "label": "Charge force",
      "formula": "$$F=|q|vB\\sin\\theta$$"
    },
    {
      "label": "Conductor force",
      "formula": "$$F_c=BIl\\sin\\theta$$"
    },
    {
      "label": "Coil torque",
      "formula": "$$T=NBIA\\sin\\theta$$"
    }
  ],
  "Magnetic field of wire, coil and solenoid": [
    {
      "label": "Straight wire field",
      "formula": "$$B_{\\rm wire}=\\frac{\\mu I}{2\\pi r}$$"
    },
    {
      "label": "Circular coil field",
      "formula": "$$B_{\\rm coil}=\\frac{\\mu NI}{2r}$$"
    },
    {
      "label": "Solenoid field",
      "formula": "$$B_{\\rm sol}=\\frac{\\mu NI}{\\ell}$$"
    }
  ],
  "Toroid and parallel conductor force": [
    {
      "label": "Toroid field",
      "formula": "$$B=\\frac{\\mu NI}{2\\pi r}$$"
    },
    {
      "label": "Force per length",
      "formula": "$$\\frac Fl=\\frac{\\mu I_1I_2}{2\\pi d}$$"
    }
  ],
  "Faraday induction and motional EMF": [
    {
      "label": "Induced EMF",
      "formula": "$$e=-N\\frac{d\\Phi}{dt}$$"
    },
    {
      "label": "Motional EMF",
      "formula": "$$|e|=Blv$$"
    }
  ],
  "Mutual and coupled inductance": [
    {
      "label": "Mutual inductance",
      "formula": "$$M=k\\sqrt{L_1L_2}$$"
    },
    {
      "label": "Series inductance",
      "formula": "$$L_s=L_1+L_2\\pm2M$$"
    },
    {
      "label": "Parallel inductance",
      "formula": "$$L_p=\\frac{L_1L_2-M^2}{L_1+L_2\\mp2M}$$"
    }
  ],
  "Gauss law and electric field": [
    {
      "label": "Electric flux law",
      "formula": "$$\\oint \\mathbf D\\cdot d\\mathbf S=Q_{\\rm free}$$"
    },
    {
      "label": "Line-charge field",
      "formula": "$$E_{\\rm line}=\\frac{\\lambda}{2\\pi\\epsilon r}$$"
    },
    {
      "label": "Sheet-charge field",
      "formula": "$$E_{\\rm sheet}=\\frac{\\sigma_s}{2\\epsilon}$$"
    }
  ],
  "Potential gradient and Poisson equation": [
    {
      "label": "Electric field gradient",
      "formula": "$$\\mathbf E=-\\nabla V$$"
    },
    {
      "label": "Poisson equation",
      "formula": "$$\\nabla^2 V=-\\rho_v/\\epsilon$$"
    }
  ],
  "Maxwell field equations": [
    {
      "label": "Electric Gauss law",
      "formula": "$$\\nabla\\cdot\\mathbf D=\\rho_f$$"
    },
    {
      "label": "Magnetic Gauss law",
      "formula": "$$\\nabla\\cdot\\mathbf B=0$$"
    },
    {
      "label": "Faraday law",
      "formula": "$$\\nabla\\times\\mathbf E=-\\partial_t\\mathbf B$$"
    },
    {
      "label": "Ampère-Maxwell law",
      "formula": "$$\\nabla\\times\\mathbf H=\\mathbf J_f+\\partial_t\\mathbf D$$"
    }
  ],
  "Wave propagation and skin depth": [
    {
      "label": "Propagation constant",
      "formula": "$$\\gamma=\\sqrt{j\\omega\\mu(\\sigma+j\\omega\\epsilon)}$$"
    },
    {
      "label": "Wavelength",
      "formula": "$$\\lambda=2\\pi/\\beta$$"
    },
    {
      "label": "Penetration depth",
      "formula": "$$\\delta_s=1/\\alpha$$"
    }
  ],
  "Hermetic motor-compressor disconnect": [
    {
      "label": "Disconnect sizing study rule",
      "formula": "$$I_D\\geq1.15\\max(I_{\\mathrm{rated-load}},I_{\\mathrm{branch-selection}})$$"
    }
  ],
  "Multiple motor feeder minimum ampacity": [
    {
      "label": "Feeder ampacity study rule",
      "formula": "$$I_f\\geq1.25I_{max}+\\sum I_{other}$$"
    }
  ],
  "Multiple motor feeder non-time-delay fuse study method": [
    {
      "label": "Feeder protection study rule",
      "formula": "$$I_{\\mathrm{feeder,OCPD}}\\leq I_{\\mathrm{largest,branch\\,SCPD}}+\\sum I_{\\mathrm{other,FLC}}$$"
    },
    {
      "label": "Classroom fuse estimate",
      "formula": "$$I_{\\mathrm{classroom}}=3I_{\\max}+\\sum I_{\\mathrm{other}}$$"
    }
  ],
  "Generator conductor minimum ampacity": [
    {
      "label": "Generator conductor study rule",
      "formula": "$$I_{cond}\\geq1.15I_{nameplate}$$"
    }
  ],
  "Supervised transformer protection classroom case": [
    {
      "label": "Primary rated current",
      "formula": "$$I_P=\\frac{S}{\\sqrt3 V_P}$$"
    },
    {
      "label": "Secondary rated current",
      "formula": "$$I_S=\\frac{S}{\\sqrt3 V_S}$$"
    },
    {
      "label": "Classroom primary fuse",
      "formula": "$$I_{fuse,max}=3I_P$$"
    },
    {
      "label": "Classroom secondary breaker",
      "formula": "$$I_{CB,max}=2.5I_S$$"
    }
  ],
  "Capacitor circuit conductor minimum ampacity": [
    {
      "label": "Capacitor conductor study rule",
      "formula": "$$I_{cond}\\geq1.35I_{rated}$$"
    }
  ],
  "Solar photovoltaic conductor sizing study rule": [
    {
      "label": "PV conductor study rule",
      "formula": "$$I_{cond}\\geq1.25I_{computed}$$"
    }
  ],
  "Boiler horsepower and evaporation equivalent": [
    {
      "label": "Boiler horsepower conversion",
      "formula": "$$1\\,\\mathrm{bhp}\\approx9.81\\,\\mathrm{kW_{thermal}}$$"
    },
    {
      "label": "Thermal power",
      "formula": "$$P_{\\rm thermal}=\\dot m(h_{\\rm out}-h_{\\rm in})$$"
    }
  ],
  "Exponent, Radical and Logarithm Laws": [
    {
      "label": "Power product",
      "formula": "$$a^ma^n=a^{m+n}$$"
    },
    {
      "label": "Power quotient",
      "formula": "$$\\frac{a^m}{a^n}=a^{m-n}$$"
    },
    {
      "label": "Power of a power",
      "formula": "$$(a^m)^n=a^{mn}$$"
    },
    {
      "label": "Negative exponent",
      "formula": "$$a^{-n}=\\frac1{a^n}$$"
    },
    {
      "label": "Fractional exponent",
      "formula": "$$a^{m/n}=\\sqrt[n]{a^m}$$"
    },
    {
      "label": "Log product",
      "formula": "$$\\log_b(xy)=\\log_b x+\\log_b y$$"
    },
    {
      "label": "Log quotient",
      "formula": "$$\\log_b(x/y)=\\log_b x-\\log_b y$$"
    },
    {
      "label": "Log power",
      "formula": "$$\\log_b(x^r)=r\\log_b x$$"
    },
    {
      "label": "Change of base",
      "formula": "$$\\log_b x=\\frac{\\ln x}{\\ln b}$$"
    }
  ],
  "Factoring and Inequality Rules": [
    {
      "label": "Difference of squares",
      "formula": "$$x^2-a^2=(x+a)(x-a)$$"
    },
    {
      "label": "Sum or difference of cubes",
      "formula": "$$x^3\\pm a^3=(x\\pm a)(x^2\\mp ax+a^2)$$"
    },
    {
      "label": "Perfect square",
      "formula": "$$x^2\\pm2ax+a^2=(x\\pm a)^2$$"
    },
    {
      "label": "Inequality reversal",
      "formula": "$$a<b,\\ c<0\\ \\Rightarrow\\ ac>bc$$"
    }
  ],
  "Straight Lines and Slope": [
    {
      "label": "Slope",
      "formula": "$$m=\\frac{y_2-y_1}{x_2-x_1}$$"
    },
    {
      "label": "Slope-intercept form",
      "formula": "$$y=mx+b$$"
    },
    {
      "label": "Point-slope form",
      "formula": "$$y-y_1=m(x-x_1)$$"
    }
  ],
  "Right Triangle and Fundamental Trigonometric Identities": [
    {
      "label": "Sine",
      "formula": "$$\\sin\\theta=\\frac{O}{H}$$"
    },
    {
      "label": "Cosine",
      "formula": "$$\\cos\\theta=\\frac{A}{H}$$"
    },
    {
      "label": "Tangent",
      "formula": "$$\\tan\\theta=\\frac{O}{A}$$"
    },
    {
      "label": "Cosecant",
      "formula": "$$\\csc\\theta=\\frac1{\\sin\\theta}$$"
    },
    {
      "label": "Secant",
      "formula": "$$\\sec\\theta=\\frac1{\\cos\\theta}$$"
    },
    {
      "label": "Cotangent",
      "formula": "$$\\cot\\theta=\\frac1{\\tan\\theta}$$"
    },
    {
      "label": "Pythagorean identity",
      "formula": "$$\\sin^2\\theta+\\cos^2\\theta=1$$"
    },
    {
      "label": "Secant identity",
      "formula": "$$1+\\tan^2\\theta=\\sec^2\\theta$$"
    },
    {
      "label": "Cosecant identity",
      "formula": "$$1+\\cot^2\\theta=\\csc^2\\theta$$"
    },
    {
      "label": "Odd sine",
      "formula": "$$\\sin(-\\theta)=-\\sin\\theta$$"
    },
    {
      "label": "Even cosine",
      "formula": "$$\\cos(-\\theta)=\\cos\\theta$$"
    },
    {
      "label": "Odd tangent",
      "formula": "$$\\tan(-\\theta)=-\\tan\\theta$$"
    },
    {
      "label": "Degree-radian conversion",
      "formula": "$$\\theta_{\\rm rad}=\\frac{\\pi\\theta_{\\rm deg}}{180}$$"
    }
  ],
  "Sum and Difference Identities": [
    {
      "label": "Sine sum/difference",
      "formula": "$$\\sin(A\\pm B)=\\sin A\\cos B\\pm\\cos A\\sin B$$"
    },
    {
      "label": "Cosine sum/difference",
      "formula": "$$\\cos(A\\pm B)=\\cos A\\cos B\\mp\\sin A\\sin B$$"
    },
    {
      "label": "Tangent sum/difference",
      "formula": "$$\\tan(A\\pm B)=\\frac{\\tan A\\pm\\tan B}{1\\mp\\tan A\\tan B}$$"
    },
    {
      "label": "Double-angle tangent",
      "formula": "$$\\tan(2A)=\\frac{2\\tan A}{1-\\tan^2 A}$$"
    }
  ],
  "Differentiation Product and Quotient Rules": [
    {
      "label": "Product rule",
      "formula": "$$(uv)'=u'v+uv'$$"
    },
    {
      "label": "Quotient rule",
      "formula": "$$(u/v)'=\\frac{u'v-uv'}{v^2}$$"
    },
    {
      "label": "Sine derivative",
      "formula": "$$(\\sin x)'=\\cos x$$"
    },
    {
      "label": "Cosine derivative",
      "formula": "$$(\\cos x)'=-\\sin x$$"
    },
    {
      "label": "Tangent derivative",
      "formula": "$$(\\tan x)'=\\sec^2 x$$"
    },
    {
      "label": "Cotangent derivative",
      "formula": "$$(\\cot x)'=-\\csc^2 x$$"
    },
    {
      "label": "Secant derivative",
      "formula": "$$(\\sec x)'=\\sec x\\tan x$$"
    },
    {
      "label": "Cosecant derivative",
      "formula": "$$(\\csc x)'=-\\csc x\\cot x$$"
    },
    {
      "label": "Inverse sine derivative",
      "formula": "$$(\\arcsin x)'=\\frac1{\\sqrt{1-x^2}}$$"
    },
    {
      "label": "Inverse tangent derivative",
      "formula": "$$(\\arctan x)'=\\frac1{1+x^2}$$"
    },
    {
      "label": "Exponential derivative",
      "formula": "$$(a^x)'=a^x\\ln a$$"
    }
  ],
  "Critical Points, Extrema and Inflection Points": [
    {
      "label": "Critical point condition",
      "formula": "$$f'(c)=0\\quad\\text{or } f'(c)\\text{ does not exist}$$"
    },
    {
      "label": "Local minimum test",
      "formula": "$$f'(c)=0,\\ f''(c)>0\\Rightarrow\\text{local minimum}$$"
    },
    {
      "label": "Local maximum test",
      "formula": "$$f'(c)=0,\\ f''(c)<0\\Rightarrow\\text{local maximum}$$"
    }
  ],
  "Basic Antiderivatives and U-Substitution": [
    {
      "label": "Power antiderivative",
      "formula": "$$\\int x^n dx=\\frac{x^{n+1}}{n+1}+C,\\quad n\\ne-1$$"
    },
    {
      "label": "Logarithmic antiderivative",
      "formula": "$$\\int\\frac{dx}{x}=\\ln|x|+C$$"
    },
    {
      "label": "Exponential antiderivative",
      "formula": "$$\\int e^x dx=e^x+C$$"
    },
    {
      "label": "Sine antiderivative",
      "formula": "$$\\int\\sin x\\,dx=-\\cos x+C$$"
    },
    {
      "label": "Cosine antiderivative",
      "formula": "$$\\int\\cos x\\,dx=\\sin x+C$$"
    },
    {
      "label": "Secant-square integral",
      "formula": "$$\\int\\sec^2 x\\,dx=\\tan x+C$$"
    },
    {
      "label": "Cosecant-square integral",
      "formula": "$$\\int\\csc^2 x\\,dx=-\\cot x+C$$"
    },
    {
      "label": "Inverse sine integral",
      "formula": "$$\\int\\frac{dx}{\\sqrt{a^2-x^2}}=\\arcsin(x/a)+C$$"
    },
    {
      "label": "Substitution rule",
      "formula": "$$\\int f(g(x))g'(x)\\,dx=\\int f(u)\\,du,\\quad u=g(x)$$"
    }
  ],
  "Trigonometric Substitution and Partial Fractions": [
    {
      "label": "Sine substitution",
      "formula": "$$\\sqrt{a^2-x^2}:\\ x=a\\sin\\theta$$"
    },
    {
      "label": "Secant substitution",
      "formula": "$$\\sqrt{x^2-a^2}:\\ x=a\\sec\\theta$$"
    },
    {
      "label": "Tangent substitution",
      "formula": "$$\\sqrt{a^2+x^2}:\\ x=a\\tan\\theta$$"
    },
    {
      "label": "Partial fraction decomposition",
      "formula": "$$\\frac{P(x)}{(x-r)(x-s)}=\\frac{A}{x-r}+\\frac{B}{x-s}$$"
    }
  ],
  "Area Between Curves and Average Function Value": [
    {
      "label": "Area using x",
      "formula": "$$A=\\int_a^b[f(x)-g(x)]\\,dx$$"
    },
    {
      "label": "Area using y",
      "formula": "$$A=\\int_c^d[x_{\\rm right}(y)-x_{\\rm left}(y)]\\,dy$$"
    },
    {
      "label": "Average function value",
      "formula": "$$f_{\\rm avg}=\\frac1{b-a}\\int_a^b f(x)\\,dx$$"
    }
  ],
  "Volumes of Revolution: Disk, Washer and Shell": [
    {
      "label": "Disk method",
      "formula": "$$V=\\pi\\int_a^b R(x)^2\\,dx$$"
    },
    {
      "label": "Washer method",
      "formula": "$$V=\\pi\\int_a^b[R(x)^2-r(x)^2]\\,dx$$"
    },
    {
      "label": "Shell method",
      "formula": "$$V=2\\pi\\int_a^b \\rho(x)h(x)\\,dx$$"
    }
  ],
  "Improper Integrals": [
    {
      "label": "Infinite upper limit",
      "formula": "$$\\int_a^\\infty f(x)\\,dx=\\lim_{b\\to\\infty}\\int_a^b f(x)\\,dx$$"
    },
    {
      "label": "Two-sided improper integral",
      "formula": "$$\\int_{-\\infty}^{\\infty}f(x)\\,dx=\\int_{-\\infty}^{c}f(x)\\,dx+\\int_c^\\infty f(x)\\,dx$$"
    }
  ],
  "Ohm's law and basic DC power": [
    {
      "label": "Voltage",
      "formula": "$V=IR$"
    },
    {
      "label": "Current",
      "formula": "$I=\\frac{V}{R}$"
    },
    {
      "label": "Resistance",
      "formula": "$R=\\frac{V}{I}$"
    },
    {
      "label": "Power · given V, I",
      "formula": "$P=VI$"
    },
    {
      "label": "Power · given I, R",
      "formula": "$P=I^2R$"
    },
    {
      "label": "Power · given V, R",
      "formula": "$P=\\frac{V^2}{R}$"
    }
  ],
  "Voltage divider (unloaded)": [
    {
      "label": "Divider output voltage",
      "formula": "$$V_k=V_s\\frac{R_k}{\\sum_i R_i}$$"
    }
  ],
  "Current divider (two parallel resistors)": [
    {
      "label": "First branch current",
      "formula": "$$I_1=I_T\\frac{R_2}{R_1+R_2}$$"
    },
    {
      "label": "Second branch current",
      "formula": "$$I_2=I_T\\frac{R_1}{R_1+R_2}$$"
    }
  ],
  "Kirchhoff's current and voltage laws": [
    {
      "label": "Current law",
      "formula": "$$\\sum I_{\\rm in}=\\sum I_{\\rm out}$$"
    },
    {
      "label": "Voltage law",
      "formula": "$$\\sum_{\\rm loop}\\Delta V=0$$"
    }
  ],
  "Millman's theorem (parallel voltage-source branches)": [
    {
      "label": "Common node voltage",
      "formula": "$$V=\\frac{\\sum_i E_i/R_i}{\\sum_i 1/R_i}$$"
    }
  ],
  "Magnetic flux and flux density": [
    {
      "label": "General flux",
      "formula": "$$\\Phi=\\int_A\\mathbf B\\cdot d\\mathbf A$$"
    },
    {
      "label": "Uniform field flux",
      "formula": "$$\\Phi=BA\\cos\\theta$$"
    }
  ],
  "DC motor starting resistance": [
    {
      "label": "Starting current",
      "formula": "$$I_{a,0}=\\frac{V_t}{R_a+R_s}$$"
    },
    {
      "label": "Starting resistance",
      "formula": "$$R_s=\\frac{V_t}{I_{a,0}}-R_a$$"
    }
  ],
  "Transformer short-circuit test (single phase)": [
    {
      "label": "Equivalent resistance",
      "formula": "$$R_e=\\frac{P_{sc}}{I_{sc}^2}$$"
    },
    {
      "label": "Equivalent impedance",
      "formula": "$$Z_e=\\frac{V_{sc}}{I_{sc}}$$"
    },
    {
      "label": "Equivalent reactance",
      "formula": "$$X_e=\\sqrt{Z_e^2-R_e^2}$$"
    }
  ],
  "Open-delta transformer bank capacity": [
    {
      "label": "Open-delta capacity",
      "formula": "$$S_{VV}=\\sqrt3 S_{\\rm unit}$$"
    },
    {
      "label": "Capacity ratio",
      "formula": "$$S_{VV}/S_{\\Delta\\Delta}=1/\\sqrt3$$"
    }
  ],
  "Circular motion and frictionless banking": [
    {
      "label": "Centripetal acceleration",
      "formula": "$$a_c=\\frac{v^2}{r}=\\omega^2r$$"
    },
    {
      "label": "Centripetal force",
      "formula": "$$F_c=ma_c$$"
    },
    {
      "label": "Banking angle",
      "formula": "$$\\tan\\theta=\\frac{v^2}{rg}$$"
    }
  ],
  "Linear spring energy": [
    {
      "label": "Spring force magnitude",
      "formula": "$$F=kx$$"
    },
    {
      "label": "Spring energy",
      "formula": "$$U=\\frac12kx^2$$"
    }
  ],
  "Young's modulus in linear elasticity": [
    {
      "label": "Young's modulus",
      "formula": "$$E=\\frac{\\Delta\\sigma}{\\Delta\\varepsilon}$$"
    },
    {
      "label": "Linear stress",
      "formula": "$$\\sigma=E\\varepsilon$$"
    }
  ],
  "Maximum transverse shear stress in solid beams": [
    {
      "label": "Rectangular beam shear",
      "formula": "$$\\tau_{\\max,\\rm rectangular}=\\frac{3V}{2A}$$"
    },
    {
      "label": "Circular beam shear",
      "formula": "$$\\tau_{\\max,\\rm circular}=\\frac{4V}{3A}$$"
    }
  ],
  "Buoyant force and floating fraction": [
    {
      "label": "Buoyant force",
      "formula": "$$F_b=\\rho_f gV_{\\rm displaced}$$"
    },
    {
      "label": "Submerged fraction",
      "formula": "$$\\frac{V_{\\rm sub}}{V_{\\rm body}}=\\frac{\\rho_b}{\\rho_f}$$"
    }
  ],
  "Perpetuity present worth": [
    {
      "label": "Present worth of perpetuity",
      "formula": "$$P=\\frac{A}{i}$$"
    }
  ],
  "Annuity due present and future worth": [
    {
      "label": "Annuity due present worth",
      "formula": "$$P_{\\rm due}=A(1+i)\\frac{1-(1+i)^{-n}}{i}$$"
    },
    {
      "label": "Annuity due future worth",
      "formula": "$$F_{\\rm due}=A(1+i)\\frac{(1+i)^n-1}{i}$$"
    }
  ],
  "Capital recovery and sinking fund factors": [
    {
      "label": "Capital recovery",
      "formula": "$$A_{\\rm CR}=P\\frac{i(1+i)^n}{(1+i)^n-1}$$"
    },
    {
      "label": "Sinking fund",
      "formula": "$$A_{\\rm SF}=F\\frac{i}{(1+i)^n-1}$$"
    }
  ],
  "Equal-distance average speed": [
    {
      "label": "General average speed",
      "formula": "$v_{avg}=\\frac{d_{total}}{t_{total}}$"
    },
    {
      "label": "Two equal-distance legs",
      "formula": "$$v_{\\rm avg}=\\frac{2v_1v_2}{v_1+v_2}$$"
    }
  ],
  "Quadratic mean (root mean square)": [
    {
      "label": "Root mean square",
      "formula": "$$x_{\\rm rms}=\\sqrt{\\frac{1}{n}\\sum_{i=1}^n x_i^2}$$"
    }
  ],
  "Radius of curvature of a graph": [
    {
      "label": "Radius of curvature",
      "formula": "$$R=\\frac{(1+(y')^2)^{3/2}}{|y''|}$$"
    }
  ],
  "Newton's law of cooling": [
    {
      "label": "Cooling differential equation",
      "formula": "$$\\frac{dT}{dt}=-k(T-T_s)$$"
    },
    {
      "label": "Temperature over time",
      "formula": "$$T=T_s+(T_0-T_s)e^{-kt}$$"
    }
  ],
  "Eigenvalues of a square matrix": [
    {
      "label": "Characteristic equation",
      "formula": "$$\\det(A-\\lambda I)=0$$"
    }
  ],
  "Gradient and directional derivative": [
    {
      "label": "Gradient",
      "formula": "$$\\nabla f=(f_x,f_y,f_z)$$"
    },
    {
      "label": "Directional derivative",
      "formula": "$$D_{\\mathbf u}f=\\nabla f\\cdot\\mathbf u$$"
    }
  ],
  "Divergence and curl of a vector field": [
    {
      "label": "Divergence",
      "formula": "$$\\nabla\\cdot\\mathbf F=P_x+Q_y+R_z$$"
    },
    {
      "label": "Curl",
      "formula": "$$\\nabla\\times\\mathbf F=(R_y-Q_z,\\ P_z-R_x,\\ Q_x-P_y)$$"
    }
  ],
  "Conditional probability and multiplication rule": [
    {
      "label": "Conditional probability",
      "formula": "$$P(A\\mid B)=\\frac{P(A\\cap B)}{P(B)}$$"
    },
    {
      "label": "Intersection probability",
      "formula": "$$P(A\\cap B)=P(A)P(B\\mid A)$$"
    }
  ],
  "Poisson distribution": [
    {
      "label": "Poisson probability",
      "formula": "$$P(X=k)=e^{-\\lambda}\\frac{\\lambda^k}{k!}$$"
    },
    {
      "label": "Expected event count",
      "formula": "$$\\lambda=rt$$"
    },
    {
      "label": "Mean and variance",
      "formula": "$$E[X]=\\operatorname{Var}(X)=\\lambda$$"
    }
  ],
  "Multinomial distribution": [
    {
      "label": "Multinomial probability",
      "formula": "$$P=\\frac{n!}{\\prod_i r_i!}\\prod_i p_i^{r_i}$$"
    },
    {
      "label": "Count constraint",
      "formula": "$$\\sum_i r_i=n$$"
    },
    {
      "label": "Probability constraint",
      "formula": "$$\\sum_i p_i=1$$"
    }
  ],
  "Thevenin and Norton source equivalence": [
    {
      "label": "Thevenin voltage",
      "formula": "$$V_{\\rm Th}=V_{\\rm oc}$$"
    },
    {
      "label": "Norton current",
      "formula": "$$I_N=I_{\\rm sc}$$"
    },
    {
      "label": "Source conversion",
      "formula": "$$V_{\\rm Th}=I_N R_{\\rm Th}$$"
    }
  ],
  "Ideal full-wave bridge rectifier average voltage": [
    {
      "label": "Average rectified voltage",
      "formula": "$$V_{\\rm dc}=\\frac{2V_m}{\\pi}$$"
    },
    {
      "label": "RMS voltage",
      "formula": "$$V_{\\rm rms}=\\frac{V_m}{\\sqrt2}$$"
    }
  ],
  "AM modulation index and sidebands": [
    {
      "label": "Modulation index",
      "formula": "$$m=\\frac{V_{\\max}-V_{\\min}}{V_{\\max}+V_{\\min}}$$"
    },
    {
      "label": "Bandwidth",
      "formula": "$$BW=2f_m$$"
    }
  ],
  "Ideal buck converter duty ratio": [
    {
      "label": "Duty ratio",
      "formula": "$$D=\\frac{t_{\\rm on}}{T_s}$$"
    },
    {
      "label": "Output voltage",
      "formula": "$$V_o=DV_{\\rm in}$$"
    },
    {
      "label": "Duty ratio · ideal CCM, input > 0",
      "formula": "$$D=\\frac{V_o}{V_{\\rm in}}$$"
    }
  ],
  "Circuit breaker three-phase apparent interrupting power": [
    {
      "label": "Apparent interrupting power",
      "formula": "$$S_{\\rm sc}=\\sqrt3 V_{LL}I_{\\rm sc}$$"
    }
  ],
  "Measurement error and percentage error": [
    {
      "label": "Signed error",
      "formula": "$$e=x_{\\rm meas}-x_{\\rm ref}$$"
    },
    {
      "label": "Percentage error",
      "formula": "$$\\%e=100\\frac{e}{x_{\\rm ref}}$$"
    }
  ],
  "Current transformer ratio (ideal)": [
    {
      "label": "Ideal current ratio",
      "formula": "$$\\frac{I_p}{I_s}=\\frac{N_s}{N_p}$$"
    }
  ],
  "Negative-feedback closed-loop gain": [
    {
      "label": "Closed-loop transfer function",
      "formula": "$$T(s)=\\frac{G(s)}{1+G(s)H(s)}$$"
    }
  ],
  "Second-order damping ratio and natural frequency": [
    {
      "label": "Second-order transfer function",
      "formula": "$$G(s)=\\frac{K\\omega_n^2}{s^2+2\\zeta\\omega_n s+\\omega_n^2}$$"
    }
  ],
  "Relative experimental discrepancy": [
    {
      "label": "Relative discrepancy",
      "formula": "$$\\%\\mathrm{discrepancy}=100\\frac{|x_{\\rm obs}-x_{\\rm ref}|}{|x_{\\rm ref}|}$$"
    }
  ],
  "Three-phase distribution transformer rated current": [
    {
      "label": "Rated line current",
      "formula": "$$I_L=\\frac{S_{3\\phi}}{\\sqrt3 V_{LL}}$$"
    },
    {
      "label": "Three-phase rating",
      "formula": "$$S_{3\\phi}=\\sqrt3 V_{LL}I_L$$"
    }
  ],
  "Battery charge and stored energy estimate": [
    {
      "label": "Ampere-hour charge",
      "formula": "$$Q_{\\rm Ah}=It$$"
    },
    {
      "label": "Stored energy estimate",
      "formula": "$$E_{\\rm Wh}\\approx V_{\\rm nom}Q_{\\rm Ah}$$"
    }
  ],
  "Solar cell conversion efficiency": [
    {
      "label": "Solar conversion efficiency",
      "formula": "$$\\eta=\\frac{P_{\\rm out}}{GA}$$"
    },
    {
      "label": "Output power",
      "formula": "$$P_{\\rm out}=VI$$"
    },
    {
      "label": "Output power · given efficiency",
      "formula": "$$P_{\\rm out}=\\eta GA$$"
    }
  ],
  "Thin lens equation and signed magnification": [
    {
      "label": "Thin lens relation",
      "formula": "$$\\frac1f=\\frac1{d_o}+\\frac1{d_i}$$"
    },
    {
      "label": "Magnification",
      "formula": "$$m=-\\frac{d_i}{d_o}$$"
    }
  ],
  "Unsigned binary positional value": [
    {
      "label": "Binary value",
      "formula": "$$N=\\sum_{k=0}^{n-1}b_k2^k$$"
    },
    {
      "label": "Maximum unsigned value",
      "formula": "$$N_{\\max}=2^n-1$$"
    }
  ],
  "Clock period and instruction execution time": [
    {
      "label": "Clock period",
      "formula": "$$T_c=1/f_c$$"
    },
    {
      "label": "Execution time",
      "formula": "$$t=\\frac{N_{\\rm cycles}}{f_c}$$"
    }
  ],
  "Boolean identities and De Morgan laws": [
    {
      "label": "De Morgan AND",
      "formula": "$$\\overline{AB}=\\bar A+\\bar B$$"
    },
    {
      "label": "De Morgan OR",
      "formula": "$$\\overline{A+B}=\\bar A\\bar B$$"
    },
    {
      "label": "Absorption law",
      "formula": "$$A+AB=A$$"
    }
  ],
  "Ideal ADC quantization step": [
    {
      "label": "Quantization step",
      "formula": "$$q=\\frac{V_{\\rm span}}{2^n}$$"
    },
    {
      "label": "Code count",
      "formula": "$$N_{\\rm codes}=2^n$$"
    }
  ],
  "Pollutant mass flow rate": [
    {
      "label": "Pollutant mass rate",
      "formula": "$$\\dot m=CQ$$"
    }
  ],
  "Thermal expansion and constrained stress": [
    {
      "label": "Thermal expansion",
      "formula": "$$\\Delta L=\\alpha L_0\\Delta T$$"
    },
    {
      "label": "Fully constrained stress",
      "formula": "$$\\sigma=-E\\alpha\\Delta T$$"
    }
  ],
  "PERT expected activity duration and variance": [
    {
      "label": "Expected duration",
      "formula": "$$t_e=\\frac{a+4m+b}{6}$$"
    },
    {
      "label": "Duration variance",
      "formula": "$$\\sigma_t^2=\\left(\\frac{b-a}{6}\\right)^2$$"
    }
  ],
  "Critical path total float": [
    {
      "label": "Total float",
      "formula": "$$TF=LS-ES=LF-EF$$"
    },
    {
      "label": "Earliest finish",
      "formula": "$$EF=ES+d$$"
    }
  ],
  "Contribution margin and operating profit": [
    {
      "label": "Unit contribution margin",
      "formula": "$$CM_u=p-v$$"
    },
    {
      "label": "Operating profit",
      "formula": "$$\\Pi=Q(p-v)-F$$"
    }
  ],
  "Pearson correlation coefficient": [
    {
      "label": "Correlation coefficient",
      "formula": "$$r=\\frac{\\sum_i(x_i-\\bar x)(y_i-\\bar y)}{\\sqrt{\\sum_i(x_i-\\bar x)^2\\sum_i(y_i-\\bar y)^2}}$$"
    }
  ],
  "Simple least-squares linear regression": [
    {
      "label": "Regression slope",
      "formula": "$$b=\\frac{\\sum(x_i-\\bar x)(y_i-\\bar y)}{\\sum(x_i-\\bar x)^2}$$"
    },
    {
      "label": "Regression intercept",
      "formula": "$$a=\\bar y-b\\bar x$$"
    },
    {
      "label": "Predicted value",
      "formula": "$$\\hat y=a+bx$$"
    }
  ],
  "Confidence interval for population mean (unknown variance)": [
    {
      "label": "Confidence interval",
      "formula": "$$\\bar x\\pm t_{1-\\alpha/2,n-1}\\frac{s}{\\sqrt n}$$"
    }
  ],
  "One-sample t statistic": [
    {
      "label": "t statistic",
      "formula": "$$t=\\frac{\\bar x-\\mu_0}{s/\\sqrt n}$$"
    },
    {
      "label": "Degrees of freedom",
      "formula": "$$df=n-1$$"
    }
  ],
  "One-way ANOVA F statistic": [
    {
      "label": "F statistic",
      "formula": "$$F=\\frac{MS_B}{MS_W}$$"
    },
    {
      "label": "Between-group mean square",
      "formula": "$$MS_B=\\frac{SS_B}{k-1}$$"
    },
    {
      "label": "Within-group mean square",
      "formula": "$$MS_W=\\frac{SS_W}{N-k}$$"
    }
  ],
  "Bisection root iteration": [
    {
      "label": "Midpoint",
      "formula": "$$c=\\frac{a+b}{2}$$"
    },
    {
      "label": "Error bound",
      "formula": "$$|c-r|\\le\\frac{b-a}{2}$$"
    }
  ],
  "Newton-Raphson iteration": [
    {
      "label": "Newton iteration",
      "formula": "$$x_{k+1}=x_k-\\frac{f(x_k)}{f'(x_k)}$$"
    }
  ],
  "Secant method iteration": [
    {
      "label": "Secant iteration",
      "formula": "$$x_{k+1}=x_k-f(x_k)\\frac{x_k-x_{k-1}}{f(x_k)-f(x_{k-1})}$$"
    }
  ],
  "Composite trapezoidal quadrature": [
    {
      "label": "Step size",
      "formula": "$$h=\\frac{b-a}{n}$$"
    },
    {
      "label": "Trapezoidal estimate",
      "formula": "$$I\\approx h\\left[\\frac{f_0+f_n}{2}+\\sum_{j=1}^{n-1}f_j\\right]$$"
    }
  ],
  "Composite Simpson one-third quadrature": [
    {
      "label": "Simpson estimate",
      "formula": "$$I\\approx\\frac h3\\left[f_0+f_n+4\\sum_{\\rm odd}f_j+2\\sum_{\\substack{\\rm even\\\\0<j<n}}f_j\\right]$$"
    },
    {
      "label": "Step size",
      "formula": "$$h=(b-a)/n$$"
    }
  ],
  "Euler method for ordinary differential equations": [
    {
      "label": "Next dependent value",
      "formula": "$$y_{k+1}=y_k+h f(x_k,y_k)$$"
    },
    {
      "label": "Next independent value",
      "formula": "$$x_{k+1}=x_k+h$$"
    }
  ],
  "Linear interpolation": [
    {
      "label": "Interpolated value",
      "formula": "$$y(x)\\approx y_0+(y_1-y_0)\\frac{x-x_0}{x_1-x_0}$$"
    }
  ]
};
