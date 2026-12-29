const veVaultData=[];
let veVaultDataReady=false,veVaultViewTicket=0;
globalThis.veAcceptVaultData=function(items){if(!veVaultDataReady&&Array.isArray(items)){veVaultData.push(...items);veVaultDataReady=true;}};

    const SUPABASE_URL = 'https://lfiujwlvkwmydpvusvxa.supabase.co';
    const SUPABASE_ANON_KEY = 'sb_publishable_jzE5PeuwXQhXcAJrBsEgoQ_rc3nLqNY';
    const veRecoveryCallbackError=(()=>{const hash=new URLSearchParams(location.hash.slice(1)),query=new URLSearchParams(location.search);return hash.get('error_code')||query.get('error_code')||'';})();
    let veRecoverySessionUser=null,veRecoverySaveBusy=false,veResetRequestBusy=false,veResetNextAllowed=0;
    function veRecoveryMessage(error,fallback){
      const code=String(error?.code||'').toLowerCase(),message=String(error?.message||'').toLowerCase();
      if(code==='otp_expired'||message.includes('expired'))return 'This link has expired or was already used. Request a new reset link.';
      if(code==='email_address_not_authorized')return 'Email delivery is not available for this account. Contact support.';
      if(code==='over_email_send_rate_limit'||message.includes('rate limit')||error?.status===429)return 'Too many requests. Try again later; email delivery may be temporarily limited.';
      if(code==='same_password')return 'Choose a password different from your current password.';
      if(code==='weak_password')return 'Choose a stronger password.';
      if(code==='session_not_found'||message.includes('session missing'))return 'Your recovery session is no longer valid. Request a new link.';
      return fallback;
    }
    let supabaseClient = null;
    try {
      if (window.supabase && typeof window.supabase.createClient === 'function') {
        supabaseClient = window.supabase.createClient(SUPABASE_URL, SUPABASE_ANON_KEY);
      }
    } catch (e) {
      console.error('Supabase init error:', e);
    }

    function openNewPasswordModal() {
      const fb = document.getElementById('new-password-feedback');
      if (fb) { fb.classList.add('hidden'); fb.textContent = ''; }
      const inp = document.getElementById('recovery-new-password');
      if (inp) inp.value = '';
      document.getElementById('new-password-modal').classList.remove('hidden');
    }

    function closeNewPasswordModal() {
      document.getElementById('new-password-modal').classList.add('hidden');
    }

    async function handleSaveNewRecoveryPassword() {
      const inp = document.getElementById('recovery-new-password');
      const fb = document.getElementById('new-password-feedback');
      const btn = document.getElementById('new-password-submit-btn');
      const newPassword = inp ? inp.value : '';
      if(veRecoverySaveBusy)return;
      fb.classList.remove('hidden');
      if (!newPassword || newPassword.length < 6) {
        fb.className = 'px-3 py-2 rounded-xl text-xs font-medium bg-rose-500/15 border border-rose-500/40 text-rose-300';
        fb.textContent = 'Password must be at least 6 characters.';
        return;
      }
      if (!supabaseClient || !supabaseClient.auth) {
        fb.className = 'px-3 py-2 rounded-xl text-xs font-medium bg-rose-500/15 border border-rose-500/40 text-rose-300';
        fb.textContent = 'Authentication service is unavailable.';
        return;
      }

      if(!veRecoverySessionUser){fb.textContent='Request a fresh recovery link first.';return;}
      btn.disabled=true;veRecoverySaveBusy=true;
      let error;
      try{
        const result=await supabaseClient.auth.getUser();
        if(result.error)throw result.error;
        if(result.data?.user?.id!==veRecoverySessionUser)throw {code:'session_not_found'};
        ({error}=await supabaseClient.auth.updateUser({password:newPassword}));
      }catch(e){error=e;}finally{btn.disabled=false;veRecoverySaveBusy=false;}
      if (error) {
        fb.className = 'px-3 py-2 rounded-xl text-xs font-medium bg-rose-500/15 border border-rose-500/40 text-rose-300';
        fb.textContent = veRecoveryMessage(error,'Could not update the password. Check your connection or request a new link.');
        return;
      }

      fb.className = 'px-3 py-2 rounded-xl text-xs font-medium bg-emerald-500/15 border border-emerald-500/40 text-emerald-300';
      veRecoverySessionUser=null;if(inp)inp.value='';
      fb.textContent = 'Password updated. You can use your new password on your next sign-in.';
      setTimeout(() => closeNewPasswordModal(), 1400);
    }

    if (supabaseClient && supabaseClient.auth) {
      supabaseClient.auth.onAuthStateChange((event,session) => {
        if (event === 'PASSWORD_RECOVERY' && session?.user?.id) {
          veRecoverySessionUser=session.user.id;openNewPasswordModal();
        }else if(event==='SIGNED_OUT'){veRecoverySessionUser=null;currentAuthUser=null;veExperimentalExit();}
        else if(event==='SIGNED_IN' && currentAuthUser?.id && session?.user?.id!==currentAuthUser.id){currentAuthUser=null;veExperimentalExit();}
      });
    }

    const STORAGE_LAST_EMAIL_KEY = 'voltedge_ree_vercel_last_email_v4';
    const SCANNED_IMAGE_HASHES_KEY = 'voltedge_ree_scanned_image_hashes_v1';
    const EXERCISE_QUIZ_STATE_KEY = 'voltedge_exercise_quiz_state_v3_random_mix';
    const MAX_SCAN_IMAGES = 1; // Beta limit; restore multi-photo support after reliability testing.
    const MAX_SCAN_QUESTIONS = 20;

    let lastSolvedDrafts = [];
    let currentBatchSavedIds = new Set();
    const exerciseSessionChoicesCache = {};
    let currentUserProfile = null;
    let currentAuthUser = null;
    let veExperimentalRoleUid=null;
    let pendingRegSignup = null;
    let otpCooldownSeconds = 0;
    let otpCooldownTimer = null;

    let activeExerciseSubject = null;
    let selectedGateSubject = null;
    let selectedQuizMode = null;
    function veQuizMode(v){return ['THEORY','SOLVING','MIXED'].includes(v)?v:'MIXED';}
    function veDeckMode(items){return veQuizMode(items?.[0]?.exerciseQuizMode);}
    function veQuizModeLabel(mode){return ({THEORY:'Theory',SOLVING:'Solving',MIXED:'Mixed'})[veQuizMode(mode)];}
    function veQuizQuota(mode,total=50){mode=veQuizMode(mode);const solving=mode==='THEORY'?0:mode==='SOLVING'?total:total-Math.round(total*.3);return {solving,theory:total-solving};}
    function veSyncQuizModes(){document.querySelectorAll('[data-quiz-mode]').forEach(b=>b.setAttribute('aria-pressed',String(b.dataset.quizMode===selectedQuizMode)));const n=document.getElementById('ve-regular-mode-note');if(n){const note=({THEORY:'50 theoretical questions',SOLVING:'50 calculation problems',MIXED:'35 solving + 15 theory'})[selectedQuizMode];n.textContent=note?note+' · Solutions after answering':'Choose Theory, Solving, or Mixed.';}}
    function vePickQuizMode(mode){if(!veConfirmQuizChange(getActiveUser()))return;selectedQuizMode=veQuizMode(mode);veSyncQuizModes();syncGatePickerUI(selectedGateSubject);}
    function veConfirmQuizChange(user){if(!globalThis.veSecureQuiz?.locked()&&!veHasUnfinishedCloudQuiz(user?.dailyItems,user?.dailyAnswers))return true;showToast('Finish your current Quiz before choosing another subject, type or set.');return false;}
    let exerciseDeckOpened = false;

    const EXERCISE_QUESTION_BANK = {ESAS:[],MATH:[],EE:[]};

    const FORMULA_ENHANCEMENTS = [
      {
        match: 'Balanced Three-Phase Power',
        shortcut: '$$P_{3\\phi} = 3 V_\\phi I_\\phi \\cos\\theta \\quad (\\text{or } S_{\\text{kVA}} = \\frac{\\sqrt{3} V_L I_L}{1000})$$',
        shortcutNote: 'Quick check: In balanced Wye, V_φ = V_L / 1.732; in balanced Delta, I_φ = I_L / 1.732.',

      },
      {
        match: 'Two-Wattmeter Method',
        shortcut: '$$\\tan\\theta = \\sqrt{3}\\left(\\frac{W_1 - W_2}{W_1 + W_2}\\right), \\quad \\text{pf} = \\frac{1}{\\sqrt{1 + 3\\left(\\frac{W_1 - W_2}{W_1 + W_2}\\right)^2}}$$',
        shortcutNote: 'Direct PF shortcut without finding angle θ first!',

      },
      {
        match: 'Power Factor Correction Capacitor',
        shortcut: '$$Q_c = P\\left(\\frac{\\sqrt{1 - \\text{pf}_1^2}}{\\text{pf}_1} - \\frac{\\sqrt{1 - \\text{pf}_2^2}}{\\text{pf}_2}\\right)$$',
        shortcutNote: 'Use for initial and target lagging PF values; use signed reactive power for leading PF.',

      },
      {
        match: 'Series RLC Resonance',
        shortcut: '$$f_r \\approx \\frac{0.15915}{\\sqrt{LC}}, \\quad Q_0 = \\frac{1}{R}\\sqrt{\\frac{L}{C}}$$',
        shortcutNote: '1/(2π) ≈ 0.15915 saves keystrokes; Q₀ formula avoids computing f_r first.',

      },
      {
        match: 'Maximum Power Transfer',
        shortcut: '$$P_{\\max} = \\frac{V_{\\text{Th}}^2}{4 R_{\\text{Th}}} \\quad (\\text{at } \\eta = 50\\%)$$',
        shortcutNote: 'Works for both DC and AC (when X_L = -X_Th cancels reactance).',

      },
      {
        match: 'Transformer EMF Equation',
        shortcut: '$$\\frac{E}{N} = 4.44 f \\Phi_{\\max} \\quad (\\text{Volts per turn is equal on HV & LV})$$',
        shortcutNote: 'Remember E₁/N₁ = E₂/N₂ (volts per turn is identical on both windings).',

      },
      {
        match: 'Per-Unit Impedance',
        shortcut: '$$Z_{\\text{pu,new}} = Z_{\\text{pu,old}} \\times \\left(\\frac{\\text{kV}_{\\text{old}}}{\\text{kV}_{\\text{new}}}\\right)^2 \\times \\left(\\frac{\\text{MVA}_{\\text{new}}}{\\text{MVA}_{\\text{old}}}\\right)$$',
        shortcutNote: 'Memory trick: Old kV on TOP (squared), New MVA on TOP (linear).',

      },
      {
        match: 'Synchronous Speed',
        shortcut: '$$N_s = \\frac{7200}{P}\\text{ (at 60 Hz)}, \\quad N_s = \\frac{6000}{P}\\text{ (at 50 Hz)}$$',
        shortcutNote: '60 Hz speeds: 2P→3600, 4P→1800, 6P→1200, 8P→900, 12P→600 rpm.',

      },
      {
        match: 'Induction Motor Slip',
        shortcut: '$$P_{\\text{ag}} : P_{\\text{rotor cu}} : P_{\\text{dev}} = 1 : s : (1 - s)$$',
        shortcutNote: 'Rotor copper loss is immediately s × P_ag without needing rotor resistance!',

      },
      {
        match: 'Delta-Wye & Wye-Delta',
        shortcut: '$$Z_Y = \\frac{Z_\\Delta}{3}, \\quad Z_\\Delta = 3 Z_Y \\quad (\\text{for balanced equal impedances})$$',
        shortcutNote: 'Delta to Wye divides by 3; Wye to Delta multiplies by 3.',

      },
      {
        match: 'PEC Voltage Drop',
        shortcut: '$$\\text{VD}_{1\\phi} \\approx \\frac{25.8 I L}{\\text{CM}}, \\quad \\text{VD}_{3\\phi} \\approx \\frac{22.34 I L}{\\text{CM}} \\quad (\\text{Copper at } 75^\\circ\\text{C})$$',
        shortcutNote: 'Pre-multiplied 2K = 25.8 and √3 K = 22.34 for standard copper wire.',

      },
      {
        match: 'Complex Number Polar',
        shortcut: '$$r=\\sqrt{x^2+y^2},\\quad \\theta=\\operatorname{atan2}(y,x)$$',
        shortcutNote: 'Compute magnitude and quadrant-aware phase; use the required angle unit.',

      },
      {
        match: 'Laplace Transform Table',
        shortcut: '$$\\mathcal{L}\\{e^{-at}\\sin\\omega t\\} = \\frac{\\omega}{(s+a)^2 + \\omega^2}, \\quad \\mathcal{L}\\{e^{-at}\\cos\\omega t\\} = \\frac{s+a}{(s+a)^2 + \\omega^2}$$',
        shortcutNote: 'Damped sinusoid shortcut: simply replace s with (s + a).',

      }
    ];

    function getFormulaEnhancement(item) {
      const title = String(item.title || '');
      const found = FORMULA_ENHANCEMENTS.find(e => title.toLowerCase().includes(e.match.toLowerCase()));
      if (found) return found;

      return {
        shortcut: item.shortcut || '',
        shortcutNote: item.shortcutNote || '',
        practiceQ: item.practiceQ || '',
        howToUse: item.howToUse || `1) List all given values and convert them to standard SI units.\n2) Rearrange ${item.formula || 'the formula'} for the target unknown.\n3) Substitute values into your calculator (${item.calc || 'verify DEG/RAD mode'}) and check units.`
      };
    }

    function toggleArrowPanel(btnId, panelId) {
      const btn = document.getElementById(btnId);
      const panel = document.getElementById(panelId);
      if (!btn || !panel) return;
      const isHidden = panel.classList.contains('hidden');
      panel.classList.toggle('hidden', !isHidden);
      btn.setAttribute('aria-expanded', String(isHidden));
      const arrowSpan = btn.querySelector('.arrow-glyph');
      if (arrowSpan) arrowSpan.textContent = isHidden ? '↓' : '→';
      if (isHidden) typesetMath(panel);
    }

    function toggleScanReveal(idx) {
      const btn = document.getElementById(`scan-reveal-btn-${idx}`);
      const panel = document.getElementById(`scan-reveal-panel-${idx}`);
      if (!btn || !panel) return;
      const isHidden = panel.classList.contains('hidden');
      panel.classList.toggle('hidden', !isHidden);
      btn.setAttribute('aria-expanded', String(isHidden));
      const arrowSpan = btn.querySelector('.arrow-glyph');
      const labelSpan = btn.querySelector('.arrow-label');
      if (arrowSpan) arrowSpan.textContent = isHidden ? '↓' : '→';
      if (labelSpan) labelSpan.textContent = isHidden ? 'Hide solution' : 'Show solution';
      if (isHidden) typesetMath(panel);
    }

    function veOpenFormulaPractice(){showToast('Open a Vault topic to access protected practice.');}

    // Original per-formula calculator approaches. Keyed by exact library title.
    const VE_FORMULA_CALCULATOR_GUIDES = new Map([["Balanced Three-Phase Power (Line Values)",{"canon":"COMP (normal calculation)","approach":"Calculate √3 × V_L × I_L first for S. Multiply by cos θ for P or sin θ for Q. θ is the load impedance angle; use balanced RMS line values and DEG for degrees."}],["Two-Wattmeter Method (Power & Angle)",{"canon":"COMP (normal calculation)","approach":"Add signed readings. With positive total real power and the stated meter convention, use inverse tan of √3 × (W1 − W2) ÷ (W1 + W2) in DEG. Otherwise use the signed numerator and denominator to identify the quadrant; do not divide by zero."}],["Power Factor Correction Capacitor kVAR",{"canon":"COMP (normal calculation)","approach":"Calculate θ1 = cos⁻¹(PF1), θ2 = cos⁻¹(PF2) in the same angle unit, then P × (tan θ1 − tan θ2). For lagging-to-unity or lagging-to-higher-lagging PF only. Convert kVAR to var; for a balanced three-phase bank divide total var by three, then use the RMS voltage across one capacitor."}],["Series RLC Resonance & Quality Factor",{"canon":"COMP (normal calculation)","approach":"Convert L and C to H and F. Enter 1 ÷ (2 × π × √(L × C)); use the resulting frequency to compute Q and bandwidth."}],["Maximum Power Transfer Theorem (AC & DC)",{"canon":"COMP for real values; CPLX for complex values","approach":"Find Rth and Xth manually or from circuit calculations. Use the complex conjugate for the AC load; calculate |Vth|² ÷ (4 × Rth) using RMS voltage. Requires positive Rth."}],["Transformer EMF Equation & Turns Ratio",{"canon":"COMP (normal calculation)","approach":"Enter 4.44 × f × N × peak flux in Wb for sinusoidal EMF. Calculate turns and current ratios separately; verify which winding is primary."}],["Transformer Voltage Regulation & Efficiency",{"canon":"COMP (normal calculation)","approach":"Compute x × S × PF, then x² × rated copper loss. Divide output by output plus losses. For regulation, use the correct lagging/leading sign and angle unit."}],["Per-Unit Impedance Base Conversion",{"canon":"COMP for real values; CPLX for complex values","approach":"Enter Zold × (kVold ÷ kVnew)² × (MVAnew ÷ MVAold). If impedance is complex, calculate the real base multiplier first, then multiply the complex impedance."}],["Symmetrical Three-Phase Fault Current",{"canon":"CPLX (complex numbers)","approach":"Calculate base current = 1000 × MVA ÷ (√3 × kV). Divide the prefault voltage phasor by the Thevenin impedance, then multiply by base current."}],["Single Line-to-Ground (SLG) Fault Current",{"canon":"CPLX (complex numbers)","approach":"Form Z1 + Z2 + Z0 + 3Zf using complex impedance, then divide 3Vf by this sum. Confirm the sequence-network assumptions."}],["Synchronous Speed & Induction Motor Slip",{"canon":"COMP (normal calculation)","approach":"Enter 120 × f ÷ P for synchronous speed; then (Ns − Nr) ÷ Ns. Multiply by 100 for percent slip and |s| × f for rotor frequency."}],["Induction Motor Power Flow & Torque",{"canon":"COMP (normal calculation)","approach":"Compute s × Pag for rotor copper loss and (1−s) × Pag for developed power. Convert synchronous speed to mechanical angular speed ωs=2πNs÷60; developed torque=Pag÷ωs with Pag in watts. Do not divide by rotor speed at standstill."}],["DC Generator EMF & Motor Back-EMF",{"canon":"COMP (normal calculation)","approach":"Determine the number of parallel paths a first. Enter P × Φ × Z × N ÷ (60 × a); use the correct generator or motor terminal-voltage sign."}],["Synchronous Generator Real & Reactive Power",{"canon":"COMP (normal calculation)","approach":"Use the stated cylindrical-rotor lossless model and phase RMS voltages. Compute Ef×Vt÷Xs×sin δ and (Ef×Vt×cos δ−Vt²)÷Xs per phase. Multiply each by three for balanced three-phase total; positive Q is exported in this convention."}],["Transmission Line ABCD Parameters",{"canon":"CPLX (complex numbers)","approach":"First derive constants for the selected line model. In complex mode calculate A×Vr+B×Ir and C×Vr+D×Ir separately. Check AD−BC≈1 for a reciprocal two-port with the stated current convention."}],["Geometric Mean Radius (GMR) & GMD",{"canon":"COMP (normal calculation)","approach":"Calculate 0.7788 × r for solid round conductor GMR. For three spacings enter (Dab × Dbc × Dca)^(1÷3). Use consistent length units."}],["Transmission Line Capacitance to Neutral",{"canon":"COMP (normal calculation)","approach":"Enter 2 × π × ε0 ÷ ln(Dm ÷ r). Use natural log, actual conductor radius and consistent distance units."}],["Surge Impedance & SIL (Surge Impedance Loading)",{"canon":"COMP (normal calculation)","approach":"Enter √(L ÷ C) with consistent per-length units. For the stated lossless-line approximation, calculate kV_LL² ÷ Zc for MW."}],["Delta-Wye & Wye-Delta Impedance Transform",{"canon":"COMP for real values; CPLX for complex values","approach":"Sum the three delta impedances, then divide the relevant product by the sum. For reverse conversion calculate the numerator and divide by the corresponding star impedance. Use complex arithmetic when needed."}],["Symmetrical Components Operator \"a\"",{"canon":"CPLX (complex numbers)","approach":"In DEG complex mode, enter a = 1∠120° and a² = 1∠240°. Select rectangular display if needed. Retain full precision for sequence calculations."}],["Illumination: Inverse Square & Cosine Law",{"canon":"COMP (normal calculation)","approach":"Enter I × h ÷ (h² + r²)^(3÷2) for a horizontal plane under the stated geometry, or I × cos θ ÷ d² for the general point-source expression."}],["Lumen Method (Indoor Lighting Design)",{"canon":"COMP (normal calculation)","approach":"Enter E × area ÷ (lumens per lamp × lamps per luminaire × CU × LLF). Round the required count upward to a whole luminaire."}],["RC & RL First-Order Transient Response",{"canon":"COMP (normal calculation)","approach":"Find τ = R×C or L÷R. Enter final + (initial − final) × e^(−t÷τ). Convert time and component prefixes before substitution."}],["Energy Stored in Inductor & Capacitor",{"canon":"COMP (normal calculation)","approach":"Use 0.5 × L × I² or 0.5 × C × V² after converting to H, F, A and V. Output is joules."}],["Magnetic Circuit Ohm's Law & Reluctance",{"canon":"COMP (normal calculation)","approach":"Enter length ÷ (μ0 × μr × area) for reluctance. Sum appropriate series reluctances, then calculate NI ÷ total reluctance under the stated linear model."}],["Economic Dispatch (Equal Incremental Cost)",{"canon":"EQN (supported equation type)","approach":"For real quadratic cost curves, derive linear incremental-cost equations and the power balance. Canon EQN supports two to four unknowns. For larger systems, active limits or losses use an appropriate manual/numerical method; verify balance and limits."}],["Load Factor, Demand Factor & Diversity Factor",{"canon":"COMP (normal calculation)","approach":"Compute average load = energy ÷ hours. Divide by peak demand for load factor; use the appropriate connected or coincident demand for the other factors."}],["Skin Effect & DC-to-AC Resistance Ratio",{"canon":"COMP (normal calculation)","approach":"Enter √(2 ÷ (2πf × μ × σ)) using compatible SI quantities. Skin-depth computation alone does not determine an arbitrary conductor AC resistance."}],["Autotransformer Rating Advantage",{"canon":"COMP (normal calculation)","approach":"Enter VH ÷ (VH − VL) for the stated rating ratio. Check the winding connection, which rating is given and nonzero denominator."}],["Line-to-Line Fault Current (Symmetrical)",{"canon":"CPLX (complex numbers)","approach":"Add the positive and negative sequence impedances and fault impedance as specified. Enter −i × √3 × Vf ÷ (Z1 + Z2 + Zf) for the stated b–c fault convention."}],["PEC Voltage Drop (Single-Phase & Three-Phase)",{"canon":"COMP (normal calculation)","approach":"Verify the applicable voltage-drop method and units first. Enter 2 × K × I × L ÷ CM or √3 × K × I × L ÷ CM; this approximation is not a general complex impedance calculation."}],["PEC Motor Branch Circuit Conductor & OCPD",{"canon":"COMP (normal calculation)","approach":"Look up the correct PEC full-load current and applicable provision first. Only then multiply by the applicable factors; do not treat the result as an automatically approved protective-device rating."}],["PEC Continuous vs. Non-Continuous Load Sizing",{"canon":"COMP (normal calculation)","approach":"After checking the applicable rule, enter 1.25 × continuous current + noncontinuous current. Compare with the relevant rating and exceptions manually."}],["Compound Interest & Future/Present Worth",{"canon":"COMP (normal calculation)","approach":"Enter P × (1 + i)^n or F ÷ (1 + i)^n. Convert percent to decimal and align rate and period. For continuous compounding use P × e^(r×t)."}],["Uniform Series (Annuity) Present & Future Worth",{"canon":"COMP (normal calculation)","approach":"Calculate u = (1+i)^n. Enter A × (u−1) ÷ i for future worth or divide again by u for present worth; at i = 0 use n × A."}],["Straight-Line & Declining Balance Depreciation",{"canon":"COMP (normal calculation)","approach":"Enter (first cost − salvage) ÷ years for straight line. For declining balance enter first cost × (1−rate)^year and apply any salvage floor manually."}],["Break-Even Point (Engineering Economy)",{"canon":"COMP (normal calculation)","approach":"Enter fixed cost ÷ (unit price − variable cost). Check positive contribution margin; round up if whole units are required."}],["Ideal Gas Law & First Law of Thermodynamics",{"canon":"COMP (normal calculation)","approach":"Use absolute pressure, kelvin and compatible gas-constant units. Rearrange PV=mRT for the unknown; compute ΔU=Q−W using the stated sign convention."}],["Polytropic, Isothermal & Adiabatic Processes",{"canon":"COMP (normal calculation)","approach":"For isothermal work use P1 × V1 × ln(V2÷V1). For n≠1 use (P2×V2−P1×V1)÷(1−n). Use absolute pressure and compatible units."}],["Carnot Heat Engine & Refrigerator COP",{"canon":"COMP (normal calculation)","approach":"Convert both temperatures to kelvin or Rankine. Enter 1−TL÷TH, TL÷(TH−TL) or TH÷(TH−TL) as required; check TH>TL."}],["Fluid Mechanics: Continuity & Bernoulli Equation",{"canon":"COMP (normal calculation)","approach":"Compute area × velocity for discharge. Evaluate each Bernoulli head term in consistent units, then isolate the unknown; include losses or equipment head if applicable."}],["Darcy-Weisbach Pipe Head Loss & Reynolds Number",{"canon":"COMP (normal calculation)","approach":"Find Re using ρ×v×D÷μ or v×D÷ν. Determine the Darcy friction factor appropriately; enter f×(L÷D)×v²÷(2g)."}],["Strength of Materials: Axial Stress, Strain & Hooke's Law",{"canon":"COMP (normal calculation)","approach":"Enter force ÷ area for stress; elongation ÷ original length for strain; or force × length ÷ (area × E). Keep compatible units."}],["Torsion in Circular Shafts & Beam Bending Stress",{"canon":"COMP (normal calculation)","approach":"Compute J or I for the actual section first. Enter T×r÷J, T×L÷(J×G), or M×c÷I. Twist is in radians before any conversion."}],["Projectile Motion (Range & Max Height)",{"canon":"COMP (normal calculation)","approach":"Set DEG for angles given in degrees. Enter v0²×sin²θ÷(2g), v0²×sin(2θ)÷g or 2v0×sinθ÷g for the stated level-ground assumptions."}],["Work, Kinetic Energy & Impulse-Momentum",{"canon":"COMP (normal calculation)","approach":"Use 0.5×m×v², m×g×h or m×(v2−v1)÷Δt, with signed velocities. Check the requested energy, impulse or force units."}],["Chemistry: Molarity, Molality & Dilution",{"canon":"COMP (normal calculation)","approach":"Find moles = mass ÷ molar mass. Divide by solution volume in L or solvent mass in kg as appropriate. Use −log10(activity) for pH."}],["BJT Transistor Bias & Current Gain",{"canon":"COMP (normal calculation)","approach":"Use the operating-region assumptions first. Calculate IC=β×IB, IE=IC+IB or β=α÷(1−α). Do not assume active-region equations in saturation."}],["Operational Amplifier Gain (Inverting & Non-Inverting)",{"canon":"COMP (normal calculation)","approach":"Enter −Rf÷Rin for inverting gain or 1+Rf÷R1 for non-inverting gain. Confirm negative feedback and linear output range manually."}],["Shannon-Hartley Channel Capacity & Decibels",{"canon":"COMP (normal calculation)","approach":"Enter B×ln(1+S÷N)÷ln(2). For dB use 10×log(P2÷P1), or 20×log(V2÷V1) under the stated equal-impedance condition."}],["Complex Number Polar & Rectangular Conversion",{"canon":"COMP with Pol/Rec; CPLX for complex arithmetic","approach":"For Cartesian pairs use Pol(x,y) or Rec(r,θ) where supported. In complex mode select rectangular/polar result format. Check DEG/RAD and quadrant."}],["De Moivre's Theorem & Euler's Formula",{"canon":"COMP (normal calculation)","approach":"Compute r^n and nθ separately; for roots compute r^(1÷n) and (θ+360k)÷n in DEG or the equivalent radian expression. Enumerate all branches manually."}],["Quadratic Formula & Discriminant",{"canon":"EQN (supported equation type)","approach":"Use EQN degree 2 with real coefficients a,b,c and a≠0. Read both roots. Check substitution. For complex coefficients or a=0 derive separately."}],["Arithmetic & Geometric Progressions (AP & GP)",{"canon":"COMP (normal calculation)","approach":"Compute the required nth term, then the finite sum. For GP use g1×(1−r^n)÷(1−r), with a separate r=1 case; infinite sum only when |r|<1."}],["Law of Sines, Law of Cosines & Triangle Area",{"canon":"COMP (normal calculation)","approach":"Set the specified angle unit. For cosine law enter √(a²+b²−2ab×cos C); for area enter 0.5×a×b×sin C. Check possible SSA ambiguity."}],["Trigonometric Double-Angle & Half-Angle Identities",{"canon":"COMP (normal calculation)","approach":"Set the correct angle unit. Evaluate both sides of the identity numerically at permitted angles; for half-angle square-root results determine the sign from the quadrant."}],["Conic Sections: Circle, Parabola, Ellipse & Hyperbola",{"canon":"COMP (normal calculation)","approach":"Identify the conic and its axes manually. Compute center, focal distance or eccentricity from the given coefficients; square roots cannot replace completing the square."}],["Distance Between Two Points & Point-to-Line",{"canon":"COMP (normal calculation)","approach":"Enter √((x2−x1)²+(y2−y1)²) or |Ax0+By0+C|÷√(A²+B²). Verify the line is nondegenerate."}],["Derivatives of Common Functions & Chain Rule",{"canon":"COMP · numerical d/dx at a specified point; symbolic work by hand","approach":"Derive the derivative symbolically by hand. For a derivative at a specified numerical point, use the numerical differentiation function in COMP; use RAD for ordinary trig derivatives."}],["L'Hôpital's Rule for Indeterminate Limits",{"canon":"Manual method; COMP only for numerical checks","approach":"Establish the indeterminate form and hypotheses manually. Numerical evaluation at nearby points can check plausibility but cannot prove a limit."}],["Standard Integration Formulas & Integration by Parts",{"canon":"COMP · numerical definite integral; symbolic work by hand","approach":"Derive indefinite integrals and constants manually. For a finite definite integral, use numerical integration in COMP; set RAD for trig functions and check singularities."}],["First-Order Linear Differential Equation",{"canon":"Manual derivation; COMP for numerical definite integral only","approach":"Find the integrating factor and solve symbolically by hand. Use numerical integration only to evaluate well-defined finite integrals, not to generate the general ODE solution."}],["Second-Order Homogeneous Linear ODE (Constant Coeff.)",{"canon":"EQN (supported equation type)","approach":"For a≠0 and real coefficients use EQN degree 2 for characteristic roots. Construct distinct-real, repeated-root or complex-conjugate solution manually, then apply initial conditions."}],["Laplace Transform Table (Board Exam Essentials)",{"canon":"Manual method; COMP only for numerical checks","approach":"Choose the transform pair and perform shifts or partial fractions manually. COMP can evaluate the resulting expression for a specified s; it cannot return a symbolic Laplace transform."}],["Vector Dot Product & Cross Product",{"canon":"VCTR (vector mode) or COMP for components","approach":"Use vector mode for real vectors of supported dimension, or compute component products manually. Check dot versus cross product and direction."}],["Matrices: 2×2 Determinant, Inverse & Cramer's Rule",{"canon":"MATX (matrix mode) or COMP for components","approach":"Use matrix mode to enter a supported square matrix and compute determinant or inverse, or use ad−bc and Cramer's rule manually. Check for singularity."}],["Permutations, Combinations & Binomial Probability",{"canon":"COMP (normal calculation)","approach":"Use nPr or nCr as appropriate for integer n,r, then multiply nCr(n,k) × p^k × (1−p)^(n−k) for binomial probability."}],["Normal Distribution Z-Score & Sample Variance",{"canon":"STAT · one-variable statistics","approach":"Choose one-variable statistics for raw observations; clear old data. Read sample deviation s and square it for sample variance, or population deviation σ when applicable. Compute Z in COMP; use the appropriate normal table for probability."}],["Luminous flux and solid angle",{"canon":"COMP (normal calculation)","approach":"Substitute consistent numerical values into the applicable formula. Existing worked input: 628 ÷ (4 × π) ≈ 49.97 cd"}],["Luminous efficacy",{"canon":"COMP (normal calculation)","approach":"Substitute consistent numerical values into the applicable formula. Existing worked input: 87.5 × 4 × π ÷ 150 = 7.33 lm/W"}],["Illuminance and unit conversion",{"canon":"COMP (normal calculation)","approach":"Substitute consistent numerical values into the applicable formula. Existing worked input: 1662 ÷ 10.7639104 ≈ 154.40 fc"}],["Vertical surface illuminance",{"canon":"COMP (normal calculation)","approach":"Substitute consistent numerical values into the applicable formula. Existing worked input: 100 × 3 ÷ (√(2²+3²))³ = 6.40 lx"}],["Lamp displacement for changed illumination",{"canon":"COMP (normal calculation)","approach":"Substitute consistent numerical values into the applicable formula. Existing worked input: 70 − 70 ÷ √2 = 20.50 cm"}],["Equal illuminance between two sources",{"canon":"COMP (normal calculation)","approach":"Substitute consistent numerical values into the applicable formula. Existing worked input: 10 × √20 ÷ (√20 + √40) = 4.142 m"}],["Floodlighting lumen estimate",{"canon":"COMP (normal calculation)","approach":"Substitute consistent numerical values into the applicable formula. Existing worked input: 75 × 42 × 16 × 1.2 ÷ (20 × 1000 × 0.4 × 0.77) = 9.818 → 10 luminaires"}],["Cavity ratio and mounting height",{"canon":"COMP (normal calculation)","approach":"Substitute consistent numerical values into the applicable formula. Existing worked input: 5 × 0.75 × (8+6) ÷ (8×6) = 1.09375"}],["Spacing and maintenance factors",{"canon":"COMP (normal calculation)","approach":"Substitute consistent numerical values into the applicable formula. Existing worked input: 0.9 × 0.95 × 0.95 × 1 = 0.81225"}],["Grouped demand and current",{"canon":"COMP (normal calculation)","approach":"Substitute consistent numerical values into the applicable formula. Existing worked input: (2×3000×0.75+2×4000×0.65) ÷ 230 = 42.17 A at unity PF"}],["Corrected conductor ampacity",{"canon":"COMP (normal calculation)","approach":"Substitute consistent numerical values into the applicable formula. Existing worked input: 30 × 0.80 × 0.82 = 19.68 A"}],["Bundled conductor equivalent GMR",{"canon":"COMP (normal calculation)","approach":"Substitute consistent numerical values into the applicable formula. Existing worked input: √(0.01 × 0.4) = 0.06325 m"}],["Line inductance and reactance",{"canon":"COMP (normal calculation)","approach":"Substitute consistent numerical values into the applicable formula. Existing worked input: 2E−7 × ln(4/0.01) × 10^6 = 1.1983 µH/m"}],["Travelling wave reflection",{"canon":"COMP (normal calculation)","approach":"Substitute consistent numerical values into the applicable formula. Existing worked input: (100−400) ÷ (100+400) = −0.6"}],["Underground cable insulation and capacitance",{"canon":"COMP (normal calculation)","approach":"Substitute consistent numerical values into the applicable formula. Existing worked input: 2 × π × 8.854E−12 × 3 ÷ ln(2) = 2.408E−10 F/m"}],["Level-support sag and tension",{"canon":"COMP (normal calculation)","approach":"Substitute consistent numerical values into the applicable formula. Existing worked input: 10 × 100² ÷ (8 × 10000) = 1.25 m"}],["Exact catenary sag and length",{"canon":"COMP (normal calculation)","approach":"Substitute consistent numerical values into the applicable formula. Existing worked input: 10000 ÷ 10 × (cosh(10×100÷20000)−1) = 1.2503 m"}],["Transmission voltage regulation and efficiency",{"canon":"COMP (normal calculation)","approach":"Substitute consistent numerical values into the applicable formula. Existing worked input: (110−100) ÷ 100 × 100 = 10%"}],["Capacity, utilization and plant use factors",{"canon":"COMP (normal calculation)","approach":"Substitute consistent numerical values into the applicable formula. Existing worked input: 1200 ÷ (100 × 24) = 0.5"}],["Hydroelectric power",{"canon":"COMP (normal calculation)","approach":"Substitute consistent numerical values into the applicable formula. Existing worked input: 1000 × 9.81 × 2 × 10 × 0.8 = 156960 W"}],["Thermal efficiency and heat rate",{"canon":"COMP (normal calculation)","approach":"Substitute consistent numerical values into the applicable formula. Existing worked input: 3600 ÷ 0.4 = 9000 kJ/kWh"}],["Two-part and three-part tariffs",{"canon":"COMP (normal calculation)","approach":"Substitute consistent numerical values into the applicable formula. Existing worked input: 100 + 50×20 + 8×300 = 3500"}],["Conductor resistance and temperature",{"canon":"COMP (normal calculation)","approach":"Substitute consistent numerical values into the applicable formula. Existing worked input: 10 × (1+0.004×30) = 11.2 Ω"}],["Series and parallel resistance",{"canon":"COMP (normal calculation)","approach":"Substitute consistent numerical values into the applicable formula. Existing worked input: 1 ÷ (1÷6+1÷3) = 2 Ω"}],["Joule heating and electrolysis",{"canon":"COMP (normal calculation)","approach":"Substitute consistent numerical values into the applicable formula. Existing worked input: 2² × 5 × 60 = 1200 J"}],["Coulomb force and electric potential",{"canon":"COMP (normal calculation)","approach":"Substitute consistent numerical values into the applicable formula. Existing worked input: 9E9 × 1E−6 × 2E−6 ÷ 0.1² = 1.8 N"}],["Capacitance geometry",{"canon":"COMP (normal calculation)","approach":"Substitute consistent numerical values into the applicable formula. Existing worked input: 8.854E−12 × 0.02 ÷ 0.001 × 10^12 = 177.08 pF"}],["Layered dielectric capacitor",{"canon":"COMP (normal calculation)","approach":"Substitute consistent numerical values into the applicable formula. Existing worked input: 8.854E−12 × 0.01 ÷ (0.001/2+0.001/4) × 10^12 = 118.05 pF"}],["Capacitor combinations and pressure",{"canon":"COMP (normal calculation)","approach":"Substitute consistent numerical values into the applicable formula. Existing worked input: 1 ÷ (1÷6+1÷3) = 2 µF for series"}],["Series RLC transient damping",{"canon":"COMP (normal calculation)","approach":"Compute α=R÷(2L), ω0=1÷√(LC), then compare. For α<ω0 compute damped frequency √(ω0²−α²) as a real magnitude and attach ±j manually; for overdamping use the real quadratic roots. Derive response and initial conditions manually."}],["Waveform RMS and average",{"canon":"COMP · numerical definite integral; symbolic work by hand","approach":"For a zero-offset sine use peak magnitude÷√2 for RMS. For a general periodic real waveform, evaluate the mean square over a complete period then take the square root; the signed average requires the separate un-squared integral. Numerical integration is for finite proper intervals."}],["Harmonic RMS and real power",{"canon":"COMP (normal calculation)","approach":"Substitute consistent numerical values into the applicable formula. Existing worked input: √(10²+30²+40²) = 50.99 V"}],["Parallel resonance quality factor",{"canon":"COMP (normal calculation)","approach":"Substitute consistent numerical values into the applicable formula. Existing worked input: 1000 × √(1E−6/0.01) = 10"}],["Complex AC power",{"canon":"COMP for real values; CPLX for complex values","approach":"For real power, enter V×I×cos θ with RMS values and correct angle unit. For complex power multiply V by the conjugate of I in complex mode: use the Canon conjugate operation (or negate the imaginary part of I). Determine the sign of Q from the phasor convention."}],["Alternator winding factors and generated EMF",{"canon":"COMP (normal calculation)","approach":"Substitute consistent numerical values into the applicable formula. Existing worked input: 4.44 × 60 × 0.02 × 100 × 0.95 × 0.96 = 485.91 V"}],["Synchronous impedance test",{"canon":"COMP (normal calculation)","approach":"Substitute consistent numerical values into the applicable formula. Existing worked input: √((120÷10)²−2²) = 11.83 Ω"}],["Wye-delta starting ratios",{"canon":"COMP (normal calculation)","approach":"Substitute consistent numerical values into the applicable formula. Existing worked input: 90 ÷ 3 = 30 A starting line current"}],["Blocked-rotor equivalent impedance",{"canon":"COMP (normal calculation)","approach":"Substitute consistent numerical values into the applicable formula. Existing worked input: 900 ÷ (3×10²) = 3 Ω"}],["DC motor speed and torque",{"canon":"COMP (normal calculation)","approach":"Substitute consistent numerical values into the applicable formula. Existing worked input: 4 × 400 × 0.02 × 10 ÷ (2×π×4) = 12.73 N·m"}],["Armature winding paths and current",{"canon":"COMP (normal calculation)","approach":"Substitute consistent numerical values into the applicable formula. Existing worked input: 40 ÷ 4 = 10 A per path"}],["Hysteresis and eddy current loss scaling",{"canon":"COMP (normal calculation)","approach":"Apply the stated loss-scaling model and fixed-flux assumptions. Compute frequency ratios and raise them to the applicable exponent; do not extrapolate beyond the stated model."}],["Magnetic force and coil torque",{"canon":"COMP (normal calculation)","approach":"Substitute consistent numerical values into the applicable formula. Existing worked input: 0.5 × 4 × 0.2 = 0.4 N at 90°"}],["Magnetic field of wire, coil and solenoid",{"canon":"COMP (normal calculation)","approach":"Use μ0=4×π×10^(−7) in SI and select the correct field expression for a wire, circular coil or solenoid. Evaluate only after checking geometry."}],["Toroid and parallel conductor force",{"canon":"COMP (normal calculation)","approach":"Substitute consistent numerical values into the applicable formula. Existing worked input: 2E−7 × 10 × 20 ÷ 0.1 = 0.0004 N/m"}],["Faraday induction and motional EMF",{"canon":"COMP (normal calculation)","approach":"Substitute consistent numerical values into the applicable formula. Existing worked input: 200 × 0.003 ÷ 0.1 = 6 V magnitude"}],["Mutual and coupled inductance",{"canon":"COMP (normal calculation)","approach":"Substitute consistent numerical values into the applicable formula. Existing worked input: 0.5 × √(4×9) = 3 mH if L values in mH"}],["Gauss law and electric field",{"canon":"COMP (normal calculation)","approach":"Substitute consistent numerical values into the applicable formula. Existing worked input: 1E−9 ÷ (2×π×8.854E−12×0.1) = 179.75 V/m"}],["Potential gradient and Poisson equation",{"canon":"COMP · numerical d/dx at a specified point; symbolic work by hand","approach":"Derive the negative spatial gradient symbolically. For a scalar function of one variable, numerical differentiation at a specified point can check the result; use manual partial derivatives for a field."}],["Maxwell field equations",{"canon":"Manual method; COMP only for numerical checks","approach":"Choose the applicable Maxwell equation and derive the divergence, curl or integral manually. A calculator can evaluate numerical components, not perform symbolic field analysis."}],["Wave propagation and skin depth",{"canon":"COMP (normal calculation)","approach":"Substitute consistent numerical values into the applicable formula. Existing worked input: For beta=20 rad/m, λ=2π÷20=0.3142 m"}],["Hermetic motor-compressor disconnect",{"canon":"COMP (normal calculation)","approach":"After checking the applicable PEC provision, select the controlling current and enter 1.15×that current for the stated classroom case. Verify switch ratings and exceptions manually."}],["Multiple motor feeder minimum ampacity",{"canon":"COMP (normal calculation)","approach":"Identify the largest motor current and sum the other applicable loads. Enter 1.25×largest + sum of others for the stated classroom method; verify nonmotor loads and exceptions."}],["Multiple motor feeder non-time-delay fuse study method",{"canon":"COMP (normal calculation)","approach":"Determine the permitted branch protective-device rating from the applicable code first. Add the other motor currents. Do not substitute a fixed multiplier unless the stated classroom assumptions justify it."}],["Generator conductor minimum ampacity",{"canon":"COMP (normal calculation)","approach":"For the stated classroom rule enter 1.15×nameplate current. Confirm the applicable conductor location and whether an exception applies before selecting a conductor."}],["Supervised transformer protection classroom case",{"canon":"COMP (normal calculation)","approach":"Compute primary and secondary currents as VA÷(√3×line voltage). Apply the specified classroom factors only after checking the exact PEC table conditions; select actual ratings manually."}],["Capacitor circuit conductor minimum ampacity",{"canon":"COMP (normal calculation)","approach":"For the stated classroom rule enter 1.35×rated capacitor current. Check the motor-terminal condition and other relevant provisions before selecting conductors."}],["Solar photovoltaic conductor sizing study rule",{"canon":"COMP (normal calculation)","approach":"Compute the maximum circuit current per the applicable provision first. Evaluate 1.25×computed current and the corrected ampacity requirement separately; select the more restrictive verified result."}],["Boiler horsepower and evaporation equivalent",{"canon":"COMP (normal calculation)","approach":"Convert mass flow to kg/s and multiply by enthalpy rise in kJ/kg for thermal kW. Divide by 9.81 for approximate boiler horsepower; do not use mechanical horsepower conversion."}],["Exponent, Radical and Logarithm Laws",{"canon":"COMP","approach":"Use parentheses for fractional powers; for log base b use log(x) ÷ log(b), with x>0, b>0 and b≠1. Derive symbolic identities manually."}],["Factoring and Inequality Rules",{"canon":"Manual derivation; COMP for numerical checks","approach":"Factor and establish domain restrictions by hand. Reverse the inequality when multiplying or dividing by a negative quantity. Numerical checks do not prove an inequality."}],["Straight Lines and Slope",{"canon":"COMP","approach":"Enter (y2−y1) ÷ (x2−x1), then b=y1−m×x1. A vertical line has undefined slope; keep its x=constant equation."}],["Right Triangle and Fundamental Trigonometric Identities",{"canon":"COMP","approach":"Set DEG for degrees or RAD for radians. Use opposite ÷ hypotenuse, adjacent ÷ hypotenuse and opposite ÷ adjacent. Check the quadrant for non-acute angles."}],["Sum and Difference Identities",{"canon":"COMP","approach":"Set the angle unit. Evaluate sin(A±B) or cos(A±B) directly for a numerical answer; use the full identity for symbolic work and check tangent denominators."}],["Differentiation Product and Quotient Rules",{"canon":"COMP · numerical d/dx","approach":"Derive the product or quotient rule by hand; enter the original function and evaluation point in numerical d/dx to check. Use RAD for trig derivatives and avoid zero denominators or discontinuities."}],["Critical Points, Extrema and Inflection Points",{"canon":"Manual derivation; COMP for numerical checks","approach":"Find candidates symbolically, including nondifferentiable points and relevant endpoints. Check derivative signs and concavity on both sides; numerical values alone do not establish an extremum."}],["Basic Antiderivatives and U-Substitution",{"canon":"Manual derivation; COMP for numerical checks","approach":"Choose u and du symbolically, integrate and include +C. For a finite definite integral check the result in COMP with numerical integration, using the original bounds."}],["Trigonometric Substitution and Partial Fractions",{"canon":"Manual derivation; COMP for numerical checks","approach":"Choose substitution or factor denominator manually. Solve for coefficients by hand or a supported linear EQN system; numerical integration checks only finite proper intervals."}],["Area Between Curves and Average Function Value",{"canon":"COMP · numerical definite integral","approach":"Find intersections and determine the upper curve first. Integrate upper minus lower over each proper subinterval; for average value divide the integral by interval length."}],["Volumes of Revolution: Disk, Washer and Shell",{"canon":"COMP · numerical definite integral","approach":"Choose axis, radius and shell height or washer radii manually. Integrate the correct area or circumference-times-height over a finite proper interval. Use consistent dimensions and avoid double counting."}],["Improper Integrals",{"canon":"Manual derivation; COMP for numerical checks","approach":"Replace each infinite endpoint or singularity with a limit, split at internal singularities and establish convergence manually. Never enter infinity or a singular endpoint as an ordinary numerical integral."}],["Ohm's law and basic DC power",{"canon":"COMP","approach":"For the same ohmic DC resistor, enter V÷R for current or V÷I for resistance when I≠0. For power choose VI, I²R or V²/R according to known quantities and R>0."}],["Voltage divider (unloaded)",{"canon":"COMP","approach":"Sum the series resistances first. Enter source voltage × selected resistance ÷ total resistance. For a loaded tap recalculate the equivalent resistance and circuit."}],["Current divider (two parallel resistors)",{"canon":"COMP","approach":"For two positive resistors, enter total current × other branch resistance ÷ sum of both resistances. Verify the two currents sum to the total."}],["Kirchhoff's current and voltage laws",{"canon":"Manual derivation; COMP for numerical checks","approach":"Assign signed directions then write KCL and KVL equations. For real linear systems use EQN within model limits; for complex systems solve manually using complex arithmetic. Check each residual."}],["Millman's theorem (parallel voltage-source branches)",{"canon":"COMP for real values; CPLX for complex quantities","approach":"Using one node-voltage polarity, sum signed source voltage divided by branch impedance; divide by the sum of reciprocal branch impedances. Include only appropriate branches and require a nonzero denominator."}],["Magnetic flux and flux density",{"canon":"COMP","approach":"Set the specified angle unit; enter B×area×cos θ for a uniform field, with θ measured from area normal. Use square metres to obtain weber."}],["DC motor starting resistance",{"canon":"COMP","approach":"For the stated standstill model, enter terminal voltage ÷ specified starting current − armature resistance. A negative result means no positive added resistance from this model; not a motor starter design instruction."}],["Transformer short-circuit test (single phase)",{"canon":"COMP","approach":"Refer measurements to one test side. Compute R=P÷I², Z=V÷I, then X=√(Z²−R²) for the stated inductive equivalent; check I>0 and Z≥R."}],["Open-delta transformer bank capacity",{"canon":"COMP","approach":"For two equal-rated units and balanced load use √3 × individual kVA. Compare with 3 × individual kVA for a three-unit closed delta; do not assume arbitrary equipment can be reconnected."}],["Circular motion and frictionless banking",{"canon":"COMP","approach":"Enter v²÷r and m×v²÷r. For the ideal frictionless bank compute atan(v²÷(rg)), with DEG when degrees are requested."}],["Linear spring energy",{"canon":"COMP","approach":"For a linear spring measured from its unstretched length, compute k×x for applied force magnitude and 0.5×k×x² for energy; use metre and N/m."}],["Young's modulus in linear elasticity",{"canon":"COMP","approach":"Divide stress change by corresponding strain change in the linear elastic region. Strain is dimensionless; convert stress and report modulus in the intended unit."}],["Maximum transverse shear stress in solid beams",{"canon":"COMP","approach":"Identify the solid section first. For a rectangular beam use 3V÷(2A); for a solid circular section use 4V÷(3A). Use shear magnitude and matching force/area units."}],["Buoyant force and floating fraction",{"canon":"COMP","approach":"Enter fluid density × g × displaced volume for buoyancy. For a freely floating uniform body in the stated model, divide body density by fluid density; check whether floating is possible."}],["Perpetuity present worth",{"canon":"COMP","approach":"Enter A÷i for end-period perpetual uniform payments with positive effective periodic interest rate. Match payment and interest periods; no finite value for positive A at zero rate."}],["Annuity due present and future worth",{"canon":"COMP","approach":"Evaluate the ordinary annuity factor for n equal payments then multiply by 1+i. At zero rate use n×A; confirm beginning-of-period timing."}],["Capital recovery and sinking fund factors",{"canon":"COMP","approach":"Compute u=(1+i)^n. Capital recovery uses P×i×u÷(u−1); sinking fund uses F×i÷(u−1). At i=0 divide the amount by n."}],["Equal-distance average speed",{"canon":"COMP","approach":"For two equal-distance legs with positive speeds, enter 2×v1×v2÷(v1+v2). With unequal distances calculate total distance ÷ total time instead."}],["Quadratic mean (root mean square)",{"canon":"COMP","approach":"Square each real observation, add and divide by n, then take the square root. Do not substitute sample standard deviation for RMS."}],["Radius of curvature of a graph",{"canon":"Manual derivation; COMP for numerical checks","approach":"Find first and second derivatives symbolically, then evaluate (1+y′²)^(3÷2)÷|y″|. If y″=0, check the zero-curvature case rather than divide by zero."}],["Newton's law of cooling",{"canon":"COMP","approach":"Enter ambient temperature +(initial−ambient)×e^(−k×t). Match inverse-time and time units; assumed ambient and k are constant."}],["Eigenvalues of a square matrix",{"canon":"EQN · real coefficient equations","approach":"Derive det(A−λI)=0 manually. For a real 2×2 matrix, enter trace and determinant in λ²−trace×λ+det=0. Use higher-degree EQN only within model limits; the calculator does not automatically diagonalize the matrix."}],["Gradient and directional derivative",{"canon":"Manual derivation; COMP for numerical checks","approach":"Derive partial derivatives manually and evaluate at the point. Normalize the specified direction, then calculate the dot product of gradient and unit vector."}],["Divergence and curl of a vector field",{"canon":"Manual derivation; COMP for numerical checks","approach":"Write the component partial derivatives symbolically, then evaluate the divergence or curl at the point. Ordinary numerical arithmetic cannot produce a symbolic differential operator."}],["Conditional probability and multiplication rule",{"canon":"COMP","approach":"Use P(A∩B)÷P(B) only when P(B)>0. For sequential events multiply the first event probability by the appropriate conditional probability, updating counts without replacement."}],["Poisson distribution",{"canon":"COMP","approach":"Enter e^(−λ)×λ^k÷k! for a nonnegative integer k and λ>0. For cumulative probability sum the needed terms; handle λ=0 as a point mass at zero."}],["Multinomial distribution",{"canon":"COMP","approach":"Compute n! divided by the product of individual count factorials, then multiply by the product of p_i^k_i. Check counts sum to n and probabilities sum to 1."}],["Thevenin and Norton source equivalence",{"canon":"COMP for real values; CPLX for complex quantities","approach":"Calculate open-circuit voltage and short-circuit current with consistent references. Use their ratio only when the short-circuit current is nonzero and the equivalent is defined; otherwise derive impedance using an appropriate test source."}],["Ideal full-wave bridge rectifier average voltage",{"canon":"COMP","approach":"For an ideal unfiltered rectified sine enter 2×peak÷π for average and peak÷√2 for RMS. Real diode drops or filtering change the output."}],["AM modulation index and sidebands",{"canon":"COMP","approach":"For ordinary AM with a valid measured envelope enter (Vmax−Vmin)÷(Vmax+Vmin); compute 2×highest modulating frequency for double-sideband bandwidth."}],["Ideal buck converter duty ratio",{"canon":"COMP","approach":"Compute on-time ÷ period, then multiply by input voltage for the ideal steady continuous-conduction output. Check duty ratio between 0 and 1."}],["Circuit breaker three-phase apparent interrupting power",{"canon":"COMP","approach":"For the stated classroom calculation enter √3×line kV×symmetrical RMS fault kA. This apparent MVA is not sufficient to select protective equipment."}],["Measurement error and percentage error",{"canon":"COMP","approach":"Enter measured−reference, then divide by nonzero reference and multiply by 100. Use absolute value only when magnitude rather than signed error is requested."}],["Current transformer ratio (ideal)",{"canon":"COMP","approach":"For an ideal ratio compute primary current × primary turns ÷ secondary turns; use the stated current reference. This is not a physical CT testing or wiring method."}],["Negative-feedback closed-loop gain",{"canon":"COMP for real values; CPLX for complex quantities","approach":"Compute G÷(1+GH) under the stated negative-feedback sign convention. For complex frequency-response values use complex mode. A nonzero denominator is required; stability must be assessed separately."}],["Second-order damping ratio and natural frequency",{"canon":"EQN · real coefficient equations","approach":"Match the normalized quadratic denominator to s²+2ζω_n s+ω_n². Compute ω_n and ζ, then use real-coefficient quadratic EQN for poles; classify damping manually."}],["Relative experimental discrepancy",{"canon":"COMP","approach":"Compute absolute observed-minus-reference difference, divide by the magnitude of nonzero reference and multiply by 100. This is not measurement uncertainty."}],["Three-phase distribution transformer rated current",{"canon":"COMP","approach":"Use total three-phase VA ÷ (√3×line volts), or kVA÷(√3×kV). This rating calculation alone does not establish ampacity or protection requirements."}],["Battery charge and stored energy estimate",{"canon":"COMP","approach":"For constant current enter A×hours to obtain Ah. Multiply by nominal voltage for a rough Wh estimate; real usable energy varies with discharge and efficiency."}],["Solar cell conversion efficiency",{"canon":"COMP","approach":"Compute electrical output V×I at the specified operating point and divide by irradiance×area. Multiply by 100 for percent, using matching power units."}],["Thin lens equation and signed magnification",{"canon":"COMP","approach":"Under the stated real-is-positive convention solve d_i=1÷(1/f−1/d_o). Then compute m=−d_i÷d_o. A zero denominator represents the focal-plane limiting case."}],["Unsigned binary positional value",{"canon":"COMP","approach":"Multiply each bit by 2 raised to its position from the right, starting at zero, then sum. This manual COMP method avoids confusing signed/base-specific display conventions."}],["Clock period and instruction execution time",{"canon":"COMP","approach":"Convert clock rate to hertz; calculate period 1÷frequency, then cycles×period. Distinguish cycles per instruction from the instruction count."}],["Boolean identities and De Morgan laws",{"canon":"Manual derivation; COMP for numerical checks","approach":"Use truth values and construct a truth table or algebraic proof by hand. Do not treat Boolean addition as ordinary arithmetic addition."}],["Ideal ADC quantization step",{"canon":"COMP","approach":"Enter full-scale span ÷ 2^n for the stated ideal n-bit quantizer convention. Check the stated endpoint and code convention; not a universal measured resolution."}],["Pollutant mass flow rate",{"canon":"COMP","approach":"Multiply mass concentration by volume flow using compatible units; for mg/L and L/s result is mg/s. Convert to the required mass/time unit."}],["Thermal expansion and constrained stress",{"canon":"COMP","approach":"For free expansion enter α×original length×temperature difference. For the stated fully restrained uniaxial linear model use −E×α×ΔT. Check assumptions and units."}],["PERT expected activity duration and variance",{"canon":"COMP","approach":"Enter (optimistic+4×most likely+pessimistic)÷6, then ((pessimistic−optimistic)÷6)². Ensure durations are ordered; variance has squared time units."}],["Critical path total float",{"canon":"Manual derivation; COMP for numerical checks","approach":"Calculate earliest and latest times by forward and backward network passes manually; compute LS−ES or LF−EF. Check precedence and any project deadline."}],["Contribution margin and operating profit",{"canon":"COMP","approach":"Compute unit price−variable unit cost, then multiply by units sold and subtract fixed cost. Use the stated linear cost assumptions."}],["Pearson correlation coefficient",{"canon":"STAT · linear regression","approach":"Clear the statistics data and enter paired observations. Select linear regression and read r. Both data sets require nonzero spread; r alone does not establish causation."}],["Simple least-squares linear regression",{"canon":"STAT · linear regression","approach":"Clear prior data, enter paired x,y observations and select linear regression. Read intercept and slope; calculate predicted value as intercept+slope×x. Check x spread and avoid unsupported extrapolation."}],["Confidence interval for population mean (unknown variance)",{"canon":"STAT · one-variable statistics; COMP","approach":"For sample data read mean and sample standard deviation, then compute s÷√n and multiply by the supplied critical t value. Obtain the correct critical value from a reliable t table; report mean ± margin."}],["One-sample t statistic",{"canon":"STAT · one-variable statistics; COMP","approach":"For raw data obtain sample mean and sample standard deviation, not population deviation. Enter (mean−hypothesized mean)÷(s÷√n) and use n−1 degrees of freedom."}],["One-way ANOVA F statistic",{"canon":"COMP","approach":"Compute between and within mean squares by dividing the respective sum of squares by its degrees of freedom. Enter MS_between÷MS_within; compare with an appropriate F table if required."}],["Bisection root iteration",{"canon":"COMP","approach":"Verify a continuous function has opposite signs at the bracket endpoints (or an endpoint root). Compute midpoint and evaluate function there; update the bracket by sign, not by nearest root guess."}],["Newton-Raphson iteration",{"canon":"COMP","approach":"Derive the derivative and compute x_next=x−f(x)÷f′(x) at each iteration. Do not divide by zero; verify residual and convergence. SOLVE may return a different root and is not a substitute for requested iterations."}],["Secant method iteration",{"canon":"COMP","approach":"Evaluate the two function values and compute x1−f(x1)×(x1−x0)÷(f(x1)−f(x0)). Check a nonzero denominator and update both points; convergence is not guaranteed."}],["Composite trapezoidal quadrature",{"canon":"COMP","approach":"Set h=(b−a)÷n; evaluate endpoint and interior ordinates, then h×[(first+last)÷2+sum of interior]. Do not confuse this approximation with the exact integral."}],["Composite Simpson one-third quadrature",{"canon":"COMP","approach":"Use an even positive n and equal spacing h. Enter h÷3 times the endpoint sum plus four times odd-index and two times even-index interior ordinates."}],["Euler method for ordinary differential equations",{"canon":"COMP","approach":"Compute each explicit Euler step y_next=y+h×f(x,y), then x_next=x+h. Repeat with the updated x,y, keep adequate precision and distinguish approximation from exact solution."}],["Linear interpolation",{"canon":"COMP","approach":"Compute y0+(x−x0)×(y1−y0)÷(x1−x0). Require distinct x endpoints and check that x lies inside the interval for interpolation."}]]);
    function veFormulaCalculatorHtml(item) {
      if(item.phase1StudyReview==='official-code-hold')return '<p class="text-amber-300 text-xs">Official PEC verification pending. Classroom arithmetic only.</p>';
      const guide = VE_FORMULA_CALCULATOR_GUIDES.get(item.title) || {
        canon:'COMP for real arithmetic; CPLX only when complex arithmetic is required',

        approach:'Choose the applicable formula and convert units first. Enter the substituted numerical expression with parentheses. If the task requires symbolic derivation or code-table selection, perform that step manually. No specialized shortcut is verified for this entry.'
      };
      return '<details class="rounded-lg border border-emerald-400/30 bg-[#0A192F] p-2 text-[11px] text-slate-200"><summary class="cursor-pointer font-bold text-emerald-300">How to approach</summary><p class="mt-1 leading-relaxed">'+escapeHtml(guide.approach)+'</p></details>';
    }

    function veCompactFormulaReference(item) {
      if(item.type==='THEORY'&&item.phase2TheoryReview){
        const isHold=item.phase2TheoryReview==='code-scope-pending';
        const source=String(item.note||'').startsWith('Source:')?item.note:'';
        const inlineSource=String(item.trap||'').match(/Source:\s*(https:\/\/[^\s]+)/);
        const urls=[...new Set((source.match(/https:\/\/[^\s;]+/g)||[]).concat(inlineSource?[inlineSource[1]]:[],item.phase2SourceUrl?[item.phase2SourceUrl]:[],Array.isArray(item.phase2SupportingSources)?item.phase2SupportingSources:[]))];
        const links=urls.map(raw=>{try{const u=new URL(raw===item.phase2SourceUrl||item.phase2SupportingSources?.includes(raw)?raw:raw.replace(/[.,)]$/,''));return u.protocol==='https:'?'<p><a class="text-sky-300 underline break-words" href="'+escapeHtml(u.href)+'" target="_blank" rel="noopener noreferrer">Open source · '+escapeHtml(u.hostname)+'</a></p>':'';}catch{return '';}}).join('');
        const scope=item.phase2SourceCheck==='statute-or-agency-reviewed'?'Statute or agency reference reviewed; exam study only.':item.phase2SourceCheck==='statute-reviewed-code-pending'?'Statutory concept reviewed; precise PEC requirements remain unconfirmed.':item.phase2SourceCheck==='existing-source-retained'?'Existing reference retained; no new independent source confirmation.':item.phase2SourceCheck==='main-concept-corroborated'?'Independent study reference corroborates the main concept and stated model qualifications where reviewed; not a code or installation approval.':item.phase2SourceCheck==='topic-source-partial'?'Independent topic reference located; some qualifications require further corroboration.':item.phase2SourceCheck==='general-source-code-pending'?'General electrical safety reference only; this is not Philippine Electrical Code verification.':'Study-level concept review; independent source confirmation pending.';
        return (isHold?'<p class="text-amber-300 text-xs">PEC-specific requirements pending official confirmation.</p>':'')+'<details class="ve-vault-reference text-slate-400"><summary class="cursor-pointer">Reference · '+(isHold?'Code check pending':'Study review')+'</summary><div class="mt-1 space-y-1"><p>'+escapeHtml(scope)+'</p>'+links+(source?'<p>'+escapeHtml(source)+'</p>':'')+'</div></details>';
      }
      const labels={"equation-crosschecked":"Equations cross-checked","partial-source-check":"Partial source check","pec-secondary-crosscheck":"PEC secondary source · official check pending","external-check-pending":"Source check pending"};
      const evidence=String(item.formulaEvidence||'').trim();
      let evidenceHtml='';
      if(evidence){
        evidenceHtml=evidence.split(/\s+;\s+/).map(part=>{
          try{const url=new URL(part);if(url.protocol==='https:'||url.protocol==='http:')return '<p><a class="text-sky-300 underline break-words" href="'+escapeHtml(url.href)+'" target="_blank" rel="noopener noreferrer">Open source · '+escapeHtml(url.hostname)+'</a></p>';}catch{}
          return '<p class="break-words">'+escapeHtml(part)+'</p>';
        }).join('');
      }
      const status=labels[item.formulaVerification]||item.formulaVerification||'Study reference';
      if(!item.formulaVerification&&!evidence&&!item.reviewReference&&!item.technicalReview&&!item.formulaEvidenceScope&&!item.formulaVerificationDate)return '<p class="ve-vault-reference ve-vault-reference-missing">Reference: '+(item.sourceStatus==='pending-official-verification'?'Official verification pending':'Source details not documented')+'</p>';
      return '<details class="ve-vault-reference text-slate-400"><summary class="cursor-pointer break-words">Reference · '+escapeHtml(status)+'</summary><div class="mt-1 space-y-1">'+(item.formulaEvidenceScope?'<p>'+escapeHtml(item.formulaEvidenceScope)+'</p>':'')+evidenceHtml+(item.reviewReference?'<p>'+escapeHtml(item.reviewReference)+'</p>':'')+(item.formulaVerificationDate?'<p>Audit: '+escapeHtml(item.formulaVerificationDate)+'</p>':'')+(item.technicalReview?'<p class="text-slate-400">'+escapeHtml(item.technicalReview)+'</p>':'')+'</div></details>';
    }
    function veFormulaConditionText(item,value){
      const raw=String(value||'');
      if(!item.reviewReference)return raw;
      const suffix='Reference: '+item.reviewReference+'.';
      const pos=raw.indexOf(suffix);
      return pos<0?raw:raw.slice(0,pos).trimEnd()+raw.slice(pos+suffix.length);
    }

    function buildFormulaExtrasHtml(item, uid, includePractice = true) {
      if(item.phase1StudyReview==='official-code-hold')return veFormulaCalculatorHtml(item);
      const enh = getFormulaEnhancement(item);
      const shortcutText = item.shortcut || enh.shortcut || '';
      const shortcutNote = item.shortcutNote || enh.shortcutNote || '';
      const practiceQ = item.practiceQ || enh.practiceQ || '';
      const howToUse = item.howToUse || enh.howToUse || '';
      const supportedCalc = item.calc && !/^(?:n\/a|none)$/i.test(item.calc) ? String(item.calc) : '';
      const applicability = veFormulaConditionText(item,item.condition || item.note || '');
      const practiceLink = false ? '<button type="button" class="text-sky-300 text-xs font-bold" data-ve-formula-title="'+escapeHtml(item.title)+'" onclick="veOpenFormulaPractice(this.dataset.veFormulaTitle)">Find related practice →</button>' : '';

      return `
        ${applicability ? '<details class="rounded-lg border border-slate-700 p-2 text-[11px] text-slate-300"><summary class="cursor-pointer text-amber-300">Applicability & limitations</summary><p class="mt-1">'+escapeHtml(applicability)+'</p></details>' : ''}
        ${item.type === 'FORMULA' ? veFormulaCalculatorHtml(item) : (supportedCalc ? '<details class="rounded-lg border border-slate-700 p-2 text-[11px] text-slate-300"><summary class="cursor-pointer text-amber-300">Calculator method</summary><p class="mt-1">'+escapeHtml(supportedCalc)+'</p><p class="mt-1">Use Canon F-789SGA or a model-neutral calculation; verify the input and applicable mode.</p></details>' : '')}
        ${practiceLink}
        ${shortcutText ? `
        <div class="bg-[#0A192F] border border-emerald-400/35 rounded-xl p-2.5 space-y-1">
          <div class="flex items-center justify-between gap-2">
            <span class="text-[10px] font-heading font-bold uppercase tracking-wider text-emerald-400">⚡ Shortcut Formula</span>
            <span class="text-[9px] font-mono-code text-emerald-300">Board Time-Saver</span>
          </div>
          <div class="math-sheet-box ve-study-formula text-xs">${veVaultStudyText(shortcutText,formatSolutionText,false)}</div>
          ${shortcutNote ? `<div class="ve-vault-study-copy text-[11px] text-emerald-200/90 leading-relaxed">${formatSolutionText(shortcutNote)}</div>` : ''}
        </div>` : ''}

        ${false ? `
        <div class="bg-[#0A192F] border border-sky-400/30 rounded-xl p-2.5 space-y-1.5">
          ${practiceQ ? `<div class="text-[10px] font-heading font-bold uppercase tracking-wider text-sky-400">Practice Question for this Formula</div><div class="ve-vault-study-copy text-xs text-slate-200 leading-relaxed">${formatSolutionText(practiceQ)}</div>` : `<div class="text-[10px] font-heading font-bold uppercase tracking-wider text-sky-400">Formula application guide</div>`}

          <button type="button" id="howto-btn-${uid}" aria-expanded="false"
            onclick="toggleArrowPanel('howto-btn-${uid}', 'howto-panel-${uid}')"
            class="inline-flex items-center gap-1.5 text-[11px] font-bold text-amber-300 hover:text-amber-200 transition cursor-pointer">
            <span class="arrow-glyph font-mono-code">→</span>
            <span>How to use this formula</span>
          </button>

          <div id="howto-panel-${uid}" class="hidden rounded-lg bg-[#112240] border border-amber-400/25 p-2.5 text-[11px] text-slate-200 leading-relaxed">
            ${formatSolutionText(howToUse)}
          </div>
        </div>` : ''}
      `;
    }

    // ==================== GLOBAL KEYBOARD SHORTCUTS ====================
    document.addEventListener('keydown', (e) => {
      const tag = document.activeElement?.tagName?.toLowerCase() || '';
      const isTyping = tag === 'input' || tag === 'textarea' || tag === 'select' || document.activeElement?.isContentEditable;

      if (((e.ctrlKey || e.metaKey) && e.key === 'Enter') || (e.altKey && e.key.toLowerCase() === 's')) {
        const scanPanel = document.getElementById('guide-scan-panel');
        const promptEl = document.getElementById('new-item-prompt');
        if (scanPanel && scanPanel.getClientRects().length && promptEl?.value.trim()) {
          e.preventDefault();
          solveCurrentText();
          return;
        }
      }

      if (e.altKey && e.key.toLowerCase() === 'i') {
        e.preventDefault();
        if(!veCanScan())return;
        openScannerDirectly();
        document.getElementById('ocr-gallery-input')?.click();
        return;
      }

      if (e.altKey && (e.key.toLowerCase() === 'e' || e.key.toLowerCase() === 'q')) {
        e.preventDefault();
        switchTab('quiz');
        return;
      }

      const exercisePanel = document.getElementById('guide-exercise-panel');
      const exerciseVisible = exercisePanel && exercisePanel.getClientRects().length > 0;
      if (!isTyping && exerciseVisible) {
        if (['1', '2', '3', '4'].includes(e.key)) {
          const choiceIdx = Number(e.key) - 1;
          const choiceGroups = Array.from(document.querySelectorAll('[id^="exercise-choices-"]'));
          const nextUnansweredGroup = choiceGroups.find(grp =>
            Array.from(grp.querySelectorAll('button')).some(btn => !btn.disabled)
          );
          if (nextUnansweredGroup) {
            const buttons = Array.from(nextUnansweredGroup.querySelectorAll('button'));
            if (buttons[choiceIdx] && !buttons[choiceIdx].disabled) {
              e.preventDefault();
              buttons[choiceIdx].click();
            }
          }
          return;
        }

        if (e.key.toLowerCase() === 'r') {
          const toggleBtns = Array.from(document.querySelectorAll('[id^="exercise-toggle-btn-"]:not([disabled])'));
          if (toggleBtns.length) {
            e.preventDefault();
            toggleBtns[0].click();
          }
        }
      }
    });

    function normalizeSubject(subj) {
      if (!subj) return null;
      const clean = String(subj).toUpperCase();
      return ['ESAS', 'MATH', 'EE'].includes(clean) ? clean : null;
    }

    function syncSubjectButtonsUI(subj) {
      const current = normalizeSubject(subj);
      document.querySelectorAll('.exercise-subj-btn').forEach(btn => {
        const isSelected = current && btn.dataset.subj === current;
        btn.disabled = veHasUnfinishedCloudQuiz(getActiveUser()?.dailyItems,getActiveUser()?.dailyAnswers);
        btn.className = isSelected
          ? 'exercise-subj-btn px-2.5 py-1 rounded-lg text-[10px] font-bold bg-amber-400 text-slate-950 transition'
          : 'exercise-subj-btn px-2.5 py-1 rounded-lg text-[10px] font-bold text-slate-300 hover:text-white transition';
      });
    }

    function syncGatePickerUI(subj) {
      selectedGateSubject = normalizeSubject(subj);
      const colors = {
        ESAS: {
          active: 'gate-subj-card text-left p-3.5 rounded-xl border border-sky-400 bg-sky-500/15 transition space-y-1',
          idle: 'gate-subj-card text-left p-3.5 rounded-xl border border-[#1E3A5F] bg-[#0A192F] hover:border-sky-400/60 transition space-y-1'
        },
        MATH: {
          active: 'gate-subj-card text-left p-3.5 rounded-xl border border-amber-400 bg-amber-400/15 transition space-y-1',
          idle: 'gate-subj-card text-left p-3.5 rounded-xl border border-[#1E3A5F] bg-[#0A192F] hover:border-amber-400/60 transition space-y-1'
        },
        EE: {
          active: 'gate-subj-card text-left p-3.5 rounded-xl border border-emerald-400 bg-emerald-500/15 transition space-y-1',
          idle: 'gate-subj-card text-left p-3.5 rounded-xl border border-[#1E3A5F] bg-[#0A192F] hover:border-emerald-400/60 transition space-y-1'
        }
      };

      ['ESAS', 'MATH', 'EE'].forEach(s => {
        const card = document.getElementById(`gate-subj-${s}`);
        if (card) {
          card.className = s === selectedGateSubject ? colors[s].active : colors[s].idle;
          card.setAttribute("aria-pressed",String(s === selectedGateSubject));
        }
      });

      const openBtn = document.getElementById('open-selected-exercise-btn');
      if (openBtn) {
        if (!selectedGateSubject || !selectedQuizMode) {
          openBtn.disabled = true;
          openBtn.className = 'w-full py-3 rounded-xl bg-[#0A192F] border border-[#1E3A5F] text-slate-500 font-heading font-extrabold text-xs uppercase tracking-wide transition cursor-not-allowed';
          openBtn.textContent = !selectedGateSubject ? 'Select a subject to start' : 'Select a question type to start';
        } else {
          openBtn.disabled = false;
          openBtn.className = 'w-full py-3 rounded-xl bg-gradient-to-r from-amber-400 to-orange-500 hover:from-amber-300 hover:to-orange-400 text-slate-950 font-heading font-extrabold text-xs uppercase tracking-wide shadow-lg transition cursor-pointer';
          const labelMap = { ESAS: 'ESAS & PEC', MATH: 'Mathematics', EE: 'EE Prof' };
          openBtn.textContent = `Start ${labelMap[selectedGateSubject]} · ${veQuizModeLabel(selectedQuizMode)} →`;
        }
      }
    }

    function previewGateSubject(subj) {
      if(!veConfirmQuizChange(getActiveUser()))return;
      syncGatePickerUI(subj);
    }

    function syncExerciseGateVisibility(user) {
      const gateEl = document.getElementById('exercise-level-gate');
      const headerEl = document.getElementById('exercise-deck-header-card');
      const listEl = document.getElementById('exercise-questions-list');
      if (!gateEl || !headerEl || !listEl) return;

      const locked=veHasUnfinishedCloudQuiz(user?.dailyItems,user?.dailyAnswers);
      const chosenSubj = normalizeSubject(locked?user.dailyItems[0]?.subject:(user?.dailySubject || activeExerciseSubject));
      if(locked&&chosenSubj){exerciseDeckOpened=true;activeExerciseSubject=chosenSubj;selectedGateSubject=chosenSubj;selectedQuizMode=veDeckMode(user.dailyItems);}
      for(const el of headerEl.querySelectorAll('button'))if(el.id==='exercise-reshuffle-btn'||el.hasAttribute('data-subj')||String(el.getAttribute('onclick')).includes('returnToLevelPicker')){el.disabled=locked;el.classList.toggle('opacity-50',locked);}
      const hasDeck =
        Boolean(chosenSubj) &&
        Array.isArray(user?.dailyItems) &&
        user.dailyItems.length > 0;

      const showGate = !exerciseDeckOpened || !chosenSubj || !hasDeck;

      if (showGate) {
        veSyncQuizModes();
        syncGatePickerUI(selectedGateSubject || chosenSubj);
        gateEl.classList.remove('hidden');
        headerEl.classList.add('hidden');
        listEl.classList.add('hidden');
      } else {
        gateEl.classList.add('hidden');
        headerEl.classList.remove('hidden');
        listEl.classList.remove('hidden');
      }
    }

    function returnToLevelPicker() {
      const user = getActiveUser();
      if(globalThis.veSecureQuiz?.use(user)){globalThis.veSecureQuiz.picker();return;}
      if(!veConfirmQuizChange(user))return;
      exerciseDeckOpened = false;
      selectedGateSubject = normalizeSubject(user?.dailySubject || activeExerciseSubject);
      selectedQuizMode = veDeckMode(user?.dailyItems);
      syncExerciseGateVisibility(user);
    }

    async function openExerciseDeckWithSelectedSubject() {
      const user = getActiveUser();
      if (!user) return;
      const chosen = normalizeSubject(selectedGateSubject);
      if (!chosen) {
        showToast('Please choose ESAS, Mathematics, or EE Prof first.');
        return;
      }

      if(!selectedQuizMode){showToast('Please choose Theory, Solving, or Mixed first.');return;} if(globalThis.veSecureQuiz?.use(user)){await globalThis.veSecureQuiz.start(chosen,selectedQuizMode);return;}
      const subjChanged = chosen !== normalizeSubject(user.dailyItems?.[0]?.subject || user.dailySubject);
      const modeChanged = selectedQuizMode !== veDeckMode(user.dailyItems);
      if ((subjChanged || modeChanged) && !veConfirmQuizChange(user)) return;
      activeExerciseSubject = chosen;
      exerciseDeckOpened = true;
      const completed=Array.isArray(user.dailyItems)&&user.dailyItems.length>0&&user.dailyItems.every(q=>typeof user.dailyAnswers?.[q.id]?.pickedCorrect==='boolean');
      const updated = await ensureExerciseQuizSet(user, subjChanged || modeChanged || completed, selectedQuizMode);
      renderExerciseQuestions(updated);
    }

    async function setExerciseSubject(subj) {
      const user = getActiveUser();
      const nextSubj = normalizeSubject(subj);
      if (!nextSubj) return;
      const prevSubj = normalizeSubject(user?.dailySubject || activeExerciseSubject);

      if (!user) return;
      if(globalThis.veSecureQuiz?.use(user)){if(globalThis.veSecureQuiz.locked()){showToast('Finish your current Quiz first.');return;}await globalThis.veSecureQuiz.start(nextSubj,selectedQuizMode);return;}
      const subjChanged = nextSubj !== prevSubj;
      if (subjChanged && !veConfirmQuizChange(user)) return;
      const mode=veDeckMode(user.dailyItems);
      activeExerciseSubject = nextSubj;
      syncSubjectButtonsUI(activeExerciseSubject);
      exerciseDeckOpened = true;
      const updated = await ensureExerciseQuizSet(user, subjChanged, mode);
      renderExerciseQuestions(updated);
    }

    function getExerciseStorageKey(user) {
      const uid = user?.id || user?.email || 'guest';
      return `${EXERCISE_QUIZ_STATE_KEY}_${uid}`;
    }

    function readLocalExerciseQuizState(user) {
      const key = getExerciseStorageKey(user);
      try {
        const raw = localStorage.getItem(key);
        const state=raw?JSON.parse(raw):null;return state&&veDeckExpired(state.dailyItems,state.dailyAnswers)?null:state;
      } catch {
        localStorage.removeItem(key);
        return null;
      }
    }

    function saveLocalExerciseQuizState(user) {
      if (!user) return;
      const subj = normalizeSubject(user.dailySubject || activeExerciseSubject);
      const key = getExerciseStorageKey(user);
      const dailyItems = Array.isArray(user.dailyItems) ? user.dailyItems : [];
      const validIds = new Set(dailyItems.length ? dailyItems.map(i => i.id) : (user.dailyQuestionIds || []));
      const reviewed = (user.dailyReviewedIds || []).filter(id => validIds.has(id));
      const payload = {
        dailyDate: user.dailyDate || getLocalDateKey(),
        subject: subj || '',
        difficulty: 'MEDIUM',
        exerciseDeckOpened,
        dailyItems,
        dailyQuestionIds: Array.from(validIds),
        dailyReviewedIds: reviewed,
        dailyAnswers: user.dailyAnswers || {},
        dailyChoicesCache: exerciseSessionChoicesCache
      };
      try {
        localStorage.setItem(key, JSON.stringify(payload));
      } catch (e) {}
    }

    function escapeHtml(s) {
      return String(s ?? '')
        .replace(/&/g, '&amp;')
        .replace(/</g, '&lt;')
        .replace(/>/g, '&gt;');
    }

    function normalizeInlineMathText(text = '') {
      let out = String(text || '')
        .replace(/\r\n/g, '\n')
        .replace(/^Unverified scan\s*\(([^)]+)\):\s*(?:-\s*)?/i, '')
        .replace(/^(EE|ESAS|MATH)\s*:\s*(?:-\s*)?/i, '');

      // 1. Convert short/inline $$...$$ or \[...\] (no newlines, <= 60 chars) into $...$
      out = out.replace(/\$\$([^$\n]{1,60}?)\$\$/g, (_, expr) => `$${expr.trim()}$`);
      out = out.replace(/\\\[([^\]\n]{1,60}?)\\\]/g, (_, expr) => `$${expr.trim()}$`);

      // 2. Normalize \(...\) to $...$
      out = out.replace(/\\\(([^)\n]+?)\\\)/g, (_, expr) => `$${expr.trim()}$`);

      // 3. Trim spaces inside $ ... $
      out = out.replace(/\$[ \t]+([^$\n]+?)[ \t]+\$/g, (_, expr) => `$${expr.trim()}$`);

      // 4. Collapse ANY newlines/spaces inside parentheses for short items like "(\n a \n)" -> "(a)"
      out = out.replace(/\(\s*[\r\n]+\s*([^()\r\n]{1,30}?)\s*[\r\n]+\s*\)/g, (_, inner) => `(${inner.trim()})`);

      // 5. Collapse newlines right after "(" or right before ")"
      out = out
        .replace(/\(\s*[\r\n]+\s*/g, '(')
        .replace(/\s*[\r\n]+\s*\)/g, ')');

      // 6. Pull orphaned closing punctuation like ")." or ")," back onto the previous line
      out = out.replace(/[\r\n]+\s*([).,;:]+)/g, '$1');

      return out;
    }

    function formatQuestionInline(text = '') {
      return escapeHtml(normalizeEngineeringMath(normalizeInlineMathText(text)))
        .replace(/\(\s*(?:<br\s*\/?>|\r?\n)+\s*/gi, '(')
        .replace(/\s*(?:<br\s*\/?>|\r?\n)+\s*\)/gi, ')')
        .replace(/\r?\n/g, ' ');
    }

    // Presentation only: preserve original OCR text and choice-verification rules.
    function veFormatScanQuestion(text=''){
      const q=String(text??'');
      // Ignore markers inside explicit math, but keep their original offsets.
      const masked=q.replace(/\$\$[\s\S]*?\$\$|\\\[[\s\S]*?\\\]|\\\([\s\S]*?\\\)|\$[^$\n]+\$/g,m=>m.replace(/[^\r\n]/g,'~'));
      const marks=[...masked.matchAll(/(?:^|\s)([A-D])([.)])\s+/g)];
      const fallback=()=>'<div class="ve-scan-question-stem">'+formatQuestionInline(q)+'</div>';
      if(marks.length!==4||marks.map(m=>m[1]).join('')!=='ABCD')return fallback();
      const stem=q.slice(0,marks[0].index).trim();
      const choices=marks.map((m,i)=>({label:m[1]+m[2],text:q.slice(m.index+m[0].length,marks[i+1]?.index??q.length).trim()}));
      if(!stem||choices.some(c=>!c.text))return fallback();
      return '<div class="ve-scan-question-stem">'+formatQuestionInline(stem)+'</div><div class="ve-scan-choices" role="list" aria-label="Original answer choices">'+choices.map(c=>'<div class="ve-scan-choice" role="listitem"><span class="ve-scan-choice-letter">'+c.label+'</span><span class="ve-scan-choice-text">'+formatQuestionInline(c.text)+'</span></div>').join('')+'</div>';
    }

function calculatorSymbols(value = '') {
  return String(value ?? '')
    .replace(/\\(?:times|cdot)\b/g, '×').replace(/\\div\b/g, '÷')
    .replace(/\bdivided\s+by\b/gi, '÷').replace(/\btimes\b/gi, '×')
    .replace(/\bplus\b/gi, '+').replace(/\bminus\b/gi, '−')
    .replace(/\bsqrt\s*\(/gi, '√(').replace(/\\sqrt\{([^{}]*)\}/g, '√($1)')
    .replace(/\\(?:pi|theta|Phi|phi|Omega|omega)\b/g, m => ({'\\pi':'π','\\theta':'θ','\\Phi':'Φ','\\phi':'φ','\\Omega':'Ω','\\omega':'ω'})[m])
    .replace(/\bpi\b/gi, 'π').replace(/\\frac\{([^{}]+)\}\{([^{}]+)\}/g, '($1) ÷ ($2)')
    .replace(/(?<=\d|\))\s*\*\s*(?=[\d(])/g, ' × ')
    .replace(/(?<=\d|\))\s*\/\s*(?=[\d(])/g, ' ÷ ')
    .replace(/\^\{?(-?\d+)\}?(?![\d.])/g, (_, n) => [...n].map(c => '⁻⁰¹²³⁴⁵⁶⁷⁸⁹'['-0123456789'.indexOf(c)]).join(''));
}

    // Render legacy engineering notation conservatively, without changing stored values.
    // Explicit TeX is preserved; calculator input bypasses this conversion.
    function normalizeEngineeringMath(text = '') {
      const protectedMath = /(\$\$[\s\S]*?\$\$|\\\[[\s\S]*?\\\]|\\\([\s\S]*?\\\)|\$[^$\n]+\$)/g;
      const symbol = String.raw`(?:[A-Za-zΑ-Ωα-ω](?:_[A-Za-z0-9]{1,5})?|\d+(?:\.\d+)?)`;
      const atom = String.raw`(?:${symbol}(?:\^[-+]?\d+|[²³])?)`;
      const product = String.raw`${atom}(?:\s*[×*+−-]\s*${atom})*`;
      const frac = new RegExp(String.raw`(?<![\w])(${symbol})\s*=\s*(?:\(\s*(${product})\s*\)|(${atom}))\s*/\s*(?:\(\s*(${product})\s*\)|(${atom}))(?![\w²³^])`, 'g');
      const tex = value => value.replace(/_([A-Za-z0-9]+)/g, '_{$1}').replace(/×|\*/g, '\\times ').replace(/−/g, '-').replace(/²/g, '^{2}').replace(/³/g, '^{3}');
      return String(text ?? '').split(protectedMath).map((part, i) => {
        if (i % 2) return part;
        // Convert standalone plain numeric power equations, preserving their values.
        const powerEquation = /^([A-Za-z][0-9]?)\s*=\s*([A-Za-z][0-9]?|\d+(?:\.\d+)?)\s*[×*]\s*\((\d+(?:\.\d+)?)\s*\/\s*(\d+(?:\.\d+)?)\)\s*\^\s*(\d+)\s*\.?$/;
        const power = part.trim().match(powerEquation);
        if (power) {
          const variable=v=>v.replace(/^([A-Za-z])(\d)$/,'$1_{$2}');
          return '\\('+variable(power[1])+'='+variable(power[2])+'\\times\\left(\\frac{'+power[3]+'}{'+power[4]+'}\\right)^{'+power[5]+'}\\)';
        }
        // A narrowly matched equation such as N_s = (120 × f) / P.
        return part.replace(frac, (whole, lhs, num1, num2, den1, den2, offset, input) => {
          // Do not partially rewrite expressions with continuing arithmetic or units.
          if (/^\s*(?:[+−*/^×÷=]|-(?=\s*\w)|[A-Za-z0-9_]|\()/u.test(input.slice(offset + whole.length))) return whole;
          return `\\(${tex(lhs)}=\\frac{${tex(num1 || num2)}}{${tex(den1 || den2)}}\\)`;
        });
      }).join('').split(protectedMath).map((part, i) => i % 2 ? part : part.replace(/\b([A-Za-z])_([A-Za-z0-9]{1,5})\b/g, (_, base, sub) => `\\(${base}_{${sub}}\\)`)).join('');
    }

    function formatCalculatorText(text = '') {
      return '<span class="no-theory-clean tex2jax_ignore ve-calculator-input">' + escapeHtml(calculatorSymbols(String(text ?? '').replace(/\$\$([^$\n]+)\$\$|\$([^$\n]+)\$/g, (match, display, inline) => {
        const body = display ?? inline;
        return display !== undefined || /[=×÷*/^()\\]|[0-9]\s*[+−-]\s*[0-9]/.test(body) ? body : match;
      }).replace(/\\\((.*?)\\\)|\\\[(.*?)\\\]/g, (_, a, b) => a ?? b))).replace(/\r?\n/g, '<br>') + '</span>';
    }

    function formatSolutionText(text = '') {
      // Preserve existing TeX, including display equations. Remove only empty prose lines.
      const source = String(text ?? '').replace(/\r\n/g, '\n').replace(/^(Given(?: parameters)?|Required|Concept|Formula|Derivation|Substitution|Calculation|Verification|Unit conversion|Final answer):[ \t]*(?=\S)/gim,'$1:\n').replace(/^Unverified scan\s*\(([^)]+)\):\s*(?:-\s*)?/i, '').replace(/^(EE|ESAS|MATH)\s*:\s*(?:-\s*)?/i, '');
      const equations = [];
      const masked = source.replace(/\$\$[\s\S]*?\$\$|\\\[[\s\S]*?\\\]|\\\([\s\S]*?\\\)|\$[^$\n]+\$/g, expr => {
        equations.push(expr.replace(/\n/g, ' '));
        return `\uE000${equations.length - 1}\uE001`;
      });
      const restore = line => line.replace(/\uE000(\d+)\uE001/g, (_, n) => equations[Number(n)] ?? '');
      const render = line => {
        const value = restore(line);
        // Do not send undelimited TeX or stray dollar signs to MathJax.
        // Preserve balanced explicit equations; display unmatched delimiters literally.
        const validMath = /(\$\$[\s\S]*?\$\$|\\\[[\s\S]*?\\\]|\\\([\s\S]*?\\\)|\$[^$\n]+\$)/g;
        return value.split(validMath).map((part, i) => {
          if (i % 2 && !/\b(?:assuming|let['’]?s|we should|probably|missing from|read typical)\b/i.test(part)) return escapeHtml(part);
          const plain = i % 2 ? part.replace(/^\$\$?|\$\$?$/g,'') : part;
          const cleaned = plain.replace(/\\text\{([^{}]*)\}/g,'$1').replace(/\\times\b/g,'×').replace(/\\approx\b/g,'≈').replace(/\\cdot\b/g,'·').replace(/\\sqrt\{([^{}]+)\}/g,'√($1)').replace(/\^\{(-?\d+)\}/g,'^$1');
          return escapeHtml(normalizeEngineeringMath(cleaned.replace(/\$/g,'＄')));
        }).join('');
      };
      const lines = masked.split(/\r?\n/).map(x => x.trim()).filter(x => x && !/^[.,:;]+$/.test(x));
      const html = [];
      for (let i = 0; i < lines.length; i++) {
        const line = lines[i];
        if (/^(?:\d+[.)]\s*)?(?:given(?: parameters)?|identify the given parameters)\s*:\s*$/i.test(line)) {
          const givens = [];
          while (i + 1 < lines.length && !/^(?:\d+[.)]\s*)?(?:required|concept|formula|derivation|substitution|calculation|verification|solution|unit conversion|final answer|calculator|shortcut)\b/i.test(lines[i+1]) && !/^\d+[.)]\s/.test(lines[i+1])) givens.push(lines[++i]);
          html.push('<div class="ve-given-heading">Given parameters</div>');
          if (givens.length) html.push('<div class="ve-given-grid">'+givens.map(x=>'<div>'+render(x)+'</div>').join('')+'</div>');
        } else if (/^(?:Required|Concept|Formula|Derivation|Substitution|Calculation|Verification|Unit conversion|Final answer):$/i.test(line)) {
          html.push('<div class="ve-solution-heading">'+escapeHtml(line.slice(0,-1))+'</div>');
        } else {
          const standalone = line.match(/^\s*(\uE000\d+\uE001)(?:\s*[.,;:])?\s*$/);
          if (standalone) html.push('<div class="ve-standalone-equation">'+render(standalone[1])+'</div>');
          else html.push('<div class="ve-solution-line">'+render(line.replace(/(\uE000\d+\uE001)([.,;:])(?=\s*$)/g, (all, token, punctuation) => {
            const expression = restore(token);
            return /^(?:\$\$|\\\[)/.test(expression) ? token : all;
          }))+'</div>');
        }
      }
      return html.join('<br>').replace(/<\/div><br>/g,'</div>');
    }

    function getScannedImageHashes() {
      try {
        const raw = localStorage.getItem(SCANNED_IMAGE_HASHES_KEY);
        const parsed = raw ? JSON.parse(raw) : [];
        return new Set(Array.isArray(parsed) ? parsed : []);
      } catch (e) {
        return new Set();
      }
    }

    function recordScannedImageHash(hash) {
      if (!hash) return;
      const hashes = getScannedImageHashes();
      hashes.add(hash);
      try {
        localStorage.setItem(SCANNED_IMAGE_HASHES_KEY, JSON.stringify(Array.from(hashes).slice(-100)));
      } catch (e) {}
    }

    async function computeFileSha256(file) {
      const buffer = await file.arrayBuffer();
      const hashBuffer = await crypto.subtle.digest('SHA-256', buffer);
      const hashArray = Array.from(new Uint8Array(hashBuffer));
      return hashArray.map(b => b.toString(16).padStart(2, '0')).join('');
    }

    function normalizeQuestionText(text = '') {
      return String(text || '')
        .toLowerCase()
        .replace(/^\s*(?:q\s*\d+|question\s*\d+|\d+)\s*[:.)-]\s*/i, '')
        .replace(/[^a-z0-9\s]/g, ' ')
        .replace(/\s+/g, ' ')
        .trim();
    }

    function questionTokens(text = '') {
      const stopWords = new Set(['the', 'a', 'an', 'of', 'in', 'on', 'at', 'to', 'for', 'is', 'are', 'was', 'were', 'find', 'what', 'which', 'how', 'with', 'from', 'by']);
      return normalizeQuestionText(text)
        .split(' ')
        .filter(tok => tok.length > 1 && !stopWords.has(tok));
    }

    function isDuplicateQuestion(candidateText, existingNormalizedSet, existingItems = []) {
      const norm = normalizeQuestionText(candidateText);
      if (!norm) return false;
      if (existingNormalizedSet.has(norm)) return true;

      const candTokens = questionTokens(candidateText);
      if (candTokens.length < 4) return false;
      const candSet = new Set(candTokens);

      return existingItems.some(item => {
        const itemNorm = normalizeQuestionText(item.question);
        if (!itemNorm) return false;
        if (itemNorm.includes(norm) || norm.includes(itemNorm)) return true;

        const itemTokens = questionTokens(item.question);
        if (!itemTokens.length) return false;
        let overlap = 0;
        itemTokens.forEach(t => { if (candSet.has(t)) overlap++; });
        const similarity = overlap / Math.max(candTokens.length, itemTokens.length);
        return similarity >= 0.85;
      });
    }

    function openResetPasswordModal() {
      showAuthError('');
      const loginEmail = document.getElementById('login-email')?.value.trim().toLowerCase() || '';
      const modalEmail = document.getElementById('reset-password-email');
      const fb = document.getElementById('reset-password-feedback');
      if (modalEmail) modalEmail.value = loginEmail;
      if (fb) { fb.classList.add('hidden'); fb.textContent = ''; }
      document.getElementById('reset-password-modal').classList.remove('hidden');
    }

    function closeResetPasswordModal() {
      document.getElementById('reset-password-modal').classList.add('hidden');
    }

    async function handleSendResetLink() {
      const emailInput = document.getElementById('reset-password-email');
      const fb = document.getElementById('reset-password-feedback');
      const btn = document.getElementById('reset-password-submit-btn');
      const email = emailInput ? emailInput.value.trim().toLowerCase() : '';

      fb.classList.remove('hidden');
      if (!email || !emailInput?.checkValidity()) {
        fb.className = 'px-3 py-2 rounded-xl text-xs font-medium bg-rose-500/15 border border-rose-500/40 text-rose-300';
        fb.textContent = 'Enter a valid registered email address.';
        if (emailInput) emailInput.focus();
        return;
      }

      if (!supabaseClient || !supabaseClient.auth) {
        fb.className = 'px-3 py-2 rounded-xl text-xs font-medium bg-rose-500/15 border border-rose-500/40 text-rose-300';
        fb.textContent = 'Authentication service is unavailable. Refresh and try again.';
        return;
      }

      if(veResetRequestBusy)return;
      if(Date.now()<veResetNextAllowed){fb.textContent='Please wait '+Math.ceil((veResetNextAllowed-Date.now())/1000)+' seconds before requesting another link.';return;}
      btn.disabled=true;veResetRequestBusy=true;
      let error;
      try{({error}=await supabaseClient.auth.resetPasswordForEmail(email,{redirectTo:window.location.origin}));}
      catch(e){error=e;}finally{btn.disabled=false;veResetRequestBusy=false;}

      if (error) {
        fb.className = 'px-3 py-2 rounded-xl text-xs font-medium bg-rose-500/15 border border-rose-500/40 text-rose-300';
        fb.textContent = veRecoveryMessage(error,'Could not request a reset link. Check your connection and try again.');
        return;
      }

      fb.className = 'px-3 py-2 rounded-xl text-xs font-medium bg-emerald-500/15 border border-emerald-500/40 text-emerald-300';
      veResetNextAllowed=Date.now()+60000;
      fb.textContent = 'If the account exists, a reset link will be sent. Check your inbox or spam, and use the newest link.';
    }

    function toggleSamplePreview(show) {
      const modal = document.getElementById('sample-preview-modal');
      if (!modal) return;
      modal.classList.toggle('hidden', !show);
      if (show) typesetMath(modal);
    }

    function openLegalModal(type) {
      const modal = document.getElementById('legal-modal');
      const title = document.getElementById('legal-modal-title');
      const body = document.getElementById('legal-modal-body');
      if (!modal || !title || !body) return;

      body.style.whiteSpace = 'pre-wrap';
      if (type === 'privacy') {
        title.textContent = 'Privacy Notice';
        body.textContent = "PRIVACY NOTICE — Philippine Data Privacy Act of 2012 (RA 10173)\n\n1. Information processed. VoltEdge REE processes account details (name, email and target examination when provided), saved worked guides, custom formulas, quiz answers, mistake history, review progress and readiness estimates. Typed questions, uploaded photos and technical usage information may also be processed when you use the service.\n\n2. Purpose. Information is used to operate accounts, solve study questions, save learning records, personalize review recommendations, maintain service reliability, prevent abuse and respond to support requests. Readiness estimates are educational indicators, not official examination results or eligibility decisions.\n\n3. Service providers. Supabase supports authentication and database storage; Vercel hosts the application and its processing endpoint. When external AI processing is needed, submitted questions, images or extracted text may be sent to AI service providers to generate study assistance. These services may process information outside the Philippines. Do not upload IDs, passwords, personal records, confidential examinations or material containing unnecessary personal information. Provider logging and retention may differ from VoltEdge's own storage.\n\n4. Retention. Account and saved learning records are generally kept while the account remains active. Information should be retained only as necessary for the stated purposes, security, dispute resolution or legal obligations. Some review history and preferences are also stored in your browser. Exact server-log, backup and external AI-provider retention periods have not yet been confirmed during beta; contact us for current information. Clearing browser storage does not delete server records.\n\n5. Security. VoltEdge uses account authentication and intends to restrict private records to their respective account owners. No online service can guarantee absolute security. Do not share your login credentials; report suspected unauthorized access promptly. Database access controls are subject to ongoing testing.\n\n6. Your rights. Subject to applicable law, you may request information about processing, access, correction, erasure or blocking, object to processing, request data portability where applicable, and seek remedies or lodge a complaint with the National Privacy Commission (privacy.gov.ph).\n\n7. Requests and contact. For privacy inquiries, account deletion or correction, email voltedgeree11@gmail.com with the subject Privacy Request. Use your registered email where possible. Identity verification may be necessary. We will assess and respond in accordance with applicable law. Do not send your password.\n\n8. Updates. This notice may be revised as the beta evolves. Material changes should be communicated through the website.";
      } else {
        title.textContent = 'Terms of Use';
        body.textContent = "TERMS OF USE — VOLTEDGE REE\n\n1. Educational purpose. VoltEdge REE is an independent study aid for Electrical Engineering students and REE licensure candidates. It is not affiliated with or endorsed by PRC or any review center. It does not guarantee examination results or replace professional engineering advice. AI-assisted tools are supplementary; students are encouraged to solve problems independently, understand concepts and verify solutions.\n\n2. AI accuracy. AI answers, formulas, calculator instructions and readiness estimates may contain errors. Verify them against authoritative references and the original problem statement.\n\n3. Acceptable use. Upload only material you are authorized to use. Do not upload confidential examination materials, unauthorized copyrighted content, sensitive personal records or other people's personal data without a lawful basis. Do not misuse accounts, attempt unauthorized access or circumvent service limits.\n\n4. Free public beta. Access is subject to usage limits, service availability and changes during testing.\n\n5. Privacy and personal data. The Privacy Notice below describes the information processed, its purposes, external AI processing, retention, security and your rights under RA 10173. Acknowledging these terms does not waive statutory privacy rights or substitute for any consent separately required by law.\n\nPRIVACY NOTICE — Philippine Data Privacy Act of 2012 (RA 10173)\n\n1. Information processed. VoltEdge REE processes account details (name, email and target examination when provided), saved worked guides, custom formulas, quiz answers, mistake history, review progress and readiness estimates. Typed questions, uploaded photos and technical usage information may also be processed when you use the service.\n\n2. Purpose. Information is used to operate accounts, solve study questions, save learning records, personalize review recommendations, maintain service reliability, prevent abuse and respond to support requests. Readiness estimates are educational indicators, not official examination results or eligibility decisions.\n\n3. Service providers. Supabase supports authentication and database storage; Vercel hosts the application and its processing endpoint. When external AI processing is needed, submitted questions, images or extracted text may be sent to AI service providers to generate study assistance. These services may process information outside the Philippines. Do not upload IDs, passwords, personal records, confidential examinations or material containing unnecessary personal information. Provider logging and retention may differ from VoltEdge's own storage.\n\n4. Retention. Account and saved learning records are generally kept while the account remains active. Information should be retained only as necessary for the stated purposes, security, dispute resolution or legal obligations. Some review history and preferences are also stored in your browser. Exact server-log, backup and external AI-provider retention periods have not yet been confirmed during beta; contact us for current information. Clearing browser storage does not delete server records.\n\n5. Security. VoltEdge uses account authentication and intends to restrict private records to their respective account owners. No online service can guarantee absolute security. Do not share your login credentials; report suspected unauthorized access promptly. Database access controls are subject to ongoing testing.\n\n6. Your rights. Subject to applicable law, you may request information about processing, access, correction, erasure or blocking, object to processing, request data portability where applicable, and seek remedies or lodge a complaint with the National Privacy Commission (privacy.gov.ph).\n\n7. Requests and contact. For privacy inquiries, account deletion or correction, email voltedgeree11@gmail.com with the subject Privacy Request. Use your registered email where possible. Identity verification may be necessary. We will assess and respond in accordance with applicable law. Do not send your password.\n\n8. Updates. This notice may be revised as the beta evolves. Material changes should be communicated through the website.";
      }
      modal.classList.remove('hidden');
    }

    function closeLegalModal() {
      const modal = document.getElementById('legal-modal');
      if (modal) modal.classList.add('hidden');
    }

    function getLocalDateKey(date = new Date()) {
      const y = date.getFullYear();
      const m = String(date.getMonth() + 1).padStart(2, '0');
      const d = String(date.getDate()).padStart(2, '0');
      return `${y}-${m}-${d}`;
    }

    function getDayDifference(prevKey, currKey) {
      if (!prevKey || !currKey) return 0;
      const [py, pm, pd] = prevKey.split('-').map(Number);
      const [cy, cm, cd] = currKey.split('-').map(Number);
      const prevUtc = Date.UTC(py, pm - 1, pd);
      const currUtc = Date.UTC(cy, cm - 1, cd);
      return Math.floor((currUtc - prevUtc) / 86400000);
    }

    function getActiveUser() {
      return currentAuthUser?.id && currentUserProfile?.id === currentAuthUser.id ? currentUserProfile : null;
    }

    function computeSubjectRating(stats) {
      const attempts = Number(stats?.attempts || 0);
      const correct = Number(stats?.correct || 0);
      if (attempts <= 0) return 0;
      return Math.round((correct / attempts) * 100);
    }

    function getTierStatusInfo(attempts, pct, prevPct = null) {
      if (attempts <= 0 || pct == null) {
        return { label: 'NO ATTEMPTS YET', badgeClass: 'text-slate-400' };
      }

      if (pct < 50) {
        return { label: 'NEEDS IMPROVEMENT', badgeClass: 'text-rose-400' };
      }
      if (pct < 70) {
        return { label: 'REVIEW MORE', badgeClass: 'text-amber-300' };
      }
      return pct < 90 ? { label: 'KEEP IT UP', badgeClass: 'text-sky-400' } : { label: 'MAINTAIN EXCELLENCE', badgeClass: 'text-emerald-400' };
    }

    function veEvaluatedAnswers(user){return Object.fromEntries(Object.entries(user?.dailyAnswers||{}).filter(([id,a])=>a?.evaluatedSet===true&&typeof a.pickedCorrect==='boolean'));}
    function veCompletedStats(user){const stats={MATH:{attempts:0,correct:0},ESAS:{attempts:0,correct:0},EE:{attempts:0,correct:0}};for(const a of Object.values(veEvaluatedAnswers(user))){if(stats[a.subject]){stats[a.subject].attempts++;if(a.pickedCorrect)stats[a.subject].correct++;}}return stats;}
    function veQuizOpenedAt(items) {
      const m = String(items?.[0]?.id || '').match(/__(\d{13})_[a-z0-9]+$/);
      return m ? Number(m[1]) : null;
    }
    function veHasUnfinishedCloudQuiz(items, answers, now = Date.now()) {
      // Locked legacy attempts must be finished, not abandoned by waiting.
      return Array.isArray(items) && items.length>0 &&
        (String(items[0]?.quizLockVersion)==='1' || veQuizOpenedAt(items)!==null) &&
        items.some(item => typeof answers?.[item?.id]?.pickedCorrect !== 'boolean');
    }
    function veDeckExpired(items, answers, now = Date.now()) {
      if (!Array.isArray(items) || !items.length || veHasUnfinishedCloudQuiz(items, answers, now)) return false;
      const opened = veQuizOpenedAt(items);
      return opened === null || now - opened >= 86400000;
    }
    function veExpireDeck(user){if(!user||!veDeckExpired(user.dailyItems,user.dailyAnswers))return false;user.dailyItems=[];user.dailyQuestionIds=[];user.dailyReviewedIds=[];exerciseDeckOpened=false;Object.keys(exerciseSessionChoicesCache).forEach(k=>delete exerciseSessionChoicesCache[k]);return true;}
    function computeAnalyticsBreakdown(user) {
      const secure=globalThis.veSecureQuiz?.breakdown(user?.id);if(secure)return secure;
      const answers = veEvaluatedAnswers(user);
      const allKnownItems = [
        ...(Array.isArray(user?.dailyItems) ? user.dailyItems : []),
        ...(Array.isArray(user?.workedItems) ? user.workedItems : []),
        ...(EXERCISE_QUESTION_BANK.ESAS || []),
        ...(EXERCISE_QUESTION_BANK.MATH || []),
        ...(EXERCISE_QUESTION_BANK.EE || [])
      ];
      const itemMap = new Map(allKnownItems.map(it => [it.id, it]));

      const bySubjMode = {
        ESAS: { FORMULA: { attempts: 0, correct: 0 }, THEORY: { attempts: 0, correct: 0 } },
        MATH: { FORMULA: { attempts: 0, correct: 0 }, THEORY: { attempts: 0, correct: 0 } },
        EE:   { FORMULA: { attempts: 0, correct: 0 }, THEORY: { attempts: 0, correct: 0 } }
      };
      const byTopic = {};

      Object.entries(answers).forEach(([id, ans]) => {
        if (!ans || typeof ans.pickedCorrect !== 'boolean') return;
        const meta = itemMap.get(id) || {};
        const subj = ['ESAS', 'MATH', 'EE'].includes(ans.subject || meta.subject)
          ? (ans.subject || meta.subject)
          : 'EE';
        const isTheory = (ans.itemType || meta.itemType) === 'THEORY' ||
          (!ans.itemType && !meta.itemType && !isApplicableField(meta.formula) && !isApplicableField(meta.calculator));
        const mode = isTheory ? 'THEORY' : 'FORMULA';
        const topic = ans.topic || meta.topic || `[${subj === 'EE' ? 'EE Prof' : subj} • General Review]`;

        bySubjMode[subj][mode].attempts += 1;
        if (ans.pickedCorrect) bySubjMode[subj][mode].correct += 1;

        if (!byTopic[topic]) {
          byTopic[topic] = {
            topic,
            subject: subj,
            FORMULA: { attempts: 0, correct: 0 },
            THEORY: { attempts: 0, correct: 0 }
          };
        }
        byTopic[topic][mode].attempts += 1;
        if (ans.pickedCorrect) byTopic[topic][mode].correct += 1;
      });

      const totalSolving = { attempts: 0, correct: 0 };
      const totalTheory = { attempts: 0, correct: 0 };
      ['ESAS', 'MATH', 'EE'].forEach(s => {
        totalSolving.attempts += bySubjMode[s].FORMULA.attempts;
        totalSolving.correct += bySubjMode[s].FORMULA.correct;
        totalTheory.attempts += bySubjMode[s].THEORY.attempts;
        totalTheory.correct += bySubjMode[s].THEORY.correct;
      });

      return { bySubjMode, byTopic, totalSolving, totalTheory };
    }


    function renderAnalyticsBreakdown(user) {
      if (!user) return;
      veHybridRenderStats();
      const { bySubjMode, byTopic, totalSolving, totalTheory } = computeAnalyticsBreakdown(user);

      const topics = Object.values(byTopic).map(t => ({topic:t.topic, subject:t.subject, attempts:t.FORMULA.attempts+t.THEORY.attempts, correct:t.FORMULA.correct+t.THEORY.correct})).filter(t=>t.attempts>=3).sort((a,b)=>a.correct/a.attempts-b.correct/b.attempts);
      const rec = document.getElementById('adaptive-recommendation');
      if (rec) rec.textContent = topics.length ? `Recommended review: ${topics[0].topic} (${Math.round(100*topics[0].correct/topics[0].attempts)}% across ${topics[0].attempts} attempts). New quizzes prioritize missed topics while keeping the random mix.` : 'Answer at least three questions in a topic to unlock personalized recommendations.';
      const solvPct = totalSolving.attempts > 0 ? Math.round((totalSolving.correct / totalSolving.attempts) * 100) : null;
      const theoPct = totalTheory.attempts > 0 ? Math.round((totalTheory.correct / totalTheory.attempts) * 100) : null;

      const solvScoreEl = document.getElementById('overall-solving-score');
      const solvPctEl = document.getElementById('overall-solving-pct');
      const solvStatusEl = document.getElementById('overall-solving-status');
      const theoScoreEl = document.getElementById('overall-theory-score');
      const theoPctEl = document.getElementById('overall-theory-pct');
      const theoStatusEl = document.getElementById('overall-theory-status');
      const domBadge = document.getElementById('strength-dominance-badge');

      const solvStatus = getTierStatusInfo(totalSolving.attempts, solvPct);
      const theoStatus = getTierStatusInfo(totalTheory.attempts, theoPct);

      if (solvScoreEl) solvScoreEl.textContent = `${totalSolving.correct} / ${totalSolving.attempts}`;
      if (solvPctEl) solvPctEl.textContent = solvPct == null ? '—' : `${solvPct}%`;
      if (solvStatusEl) {
        solvStatusEl.textContent = solvStatus.label;
        solvStatusEl.className = `text-[10px] font-mono-code font-bold ${solvStatus.badgeClass}`;
      }

      if (theoScoreEl) theoScoreEl.textContent = `${totalTheory.correct} / ${totalTheory.attempts}`;
      if (theoPctEl) theoPctEl.textContent = theoPct == null ? '—' : `${theoPct}%`;
      if (theoStatusEl) {
        theoStatusEl.textContent = theoStatus.label;
        theoStatusEl.className = `text-[10px] font-mono-code font-bold ${theoStatus.badgeClass}`;
      }

      if (domBadge) {
        if (solvPct == null && theoPct == null) {
          domBadge.textContent = 'Take a quiz to detect strength';
        } else if (solvPct != null && theoPct != null) {
          if (solvPct - theoPct >= 8) domBadge.textContent = `Stronger in Solving (${solvPct}% vs ${theoPct}%)`;
          else if (theoPct - solvPct >= 8) domBadge.textContent = `Stronger in Theoretical (${theoPct}% vs ${solvPct}%)`;
          else domBadge.textContent = `Balanced Strength (${solvPct}% Solv • ${theoPct}% Theo)`;
        } else if (solvPct != null) {
          domBadge.textContent = `Solving Accuracy: ${solvPct}%`;
        } else {
          domBadge.textContent = `Theoretical Accuracy: ${theoPct}%`;
        }
      }

      const subjectMeta = [
        { key: 'ESAS', label: 'ESAS' },
        { key: 'MATH', label: 'MATH' },
        { key: 'EE', label: 'EE PROF' }
      ];

      const renderRingList = (containerId, modeKey, ringStrokeClass) => {
        const container = document.getElementById(containerId);
        if (!container) return;
        container.innerHTML = subjectMeta.map(s => {
          const stat = bySubjMode[s.key][modeKey];
          const pct = stat.attempts > 0 ? Math.round((stat.correct / stat.attempts) * 100) : null;
          const status = getTierStatusInfo(stat.attempts, pct);
          const dash = pct == null ? 0 : Math.max(0, Math.min(100, pct));

          return `
            <div class="bg-[#0A192F] border border-[#1E3A5F] rounded-xl p-3 flex items-center justify-between gap-3">
              <div class="min-w-0 space-y-0.5">
                <div class="text-xs font-heading font-extrabold text-white">${s.label}</div>
                <div class="text-[11px] font-mono-code text-slate-300">${stat.correct} / ${stat.attempts} correct</div>
                <div class="text-[10px] font-mono-code font-bold ${status.badgeClass}">${status.label}</div>
              </div>
              <div class="relative w-16 h-16 flex items-center justify-center shrink-0">
                <svg class="w-16 h-16 transform -rotate-90" viewBox="0 0 36 36">
                  <path class="text-[#112240]" stroke-width="3.5" stroke="currentColor" fill="none"
                    d="M18 2.0845 a 15.9155 15.9155 0 0 1 0 31.831 a 15.9155 15.9155 0 0 1 0 -31.831" />
                  <path class="${ringStrokeClass}" stroke-dasharray="${dash}, 100" stroke-width="3.5" stroke-linecap="round" stroke="currentColor" fill="none"
                    d="M18 2.0845 a 15.9155 15.9155 0 0 1 0 31.831 a 15.9155 15.9155 0 0 1 0 -31.831" />
                </svg>
                <span class="absolute font-mono-code text-[11px] font-bold text-white">${pct == null ? '—' : `${pct}%`}</span>
              </div>
            </div>
          `;
        }).join('');
      };

      renderRingList('solving-subject-rings', 'FORMULA', 'text-amber-400');
      renderRingList('theory-subject-rings', 'THEORY', 'text-sky-400');

      const topicFilter = document.getElementById('analytics-topic-subject-filter')?.value || 'ALL';
      const topicListEl = document.getElementById('analytics-topic-breakdown-list');
      if (topicListEl) {
        const topics = Object.values(byTopic).filter(t => topicFilter === 'ALL' || t.subject === topicFilter);
        if (!topics.length) {
          topicListEl.innerHTML = `<div class="text-center py-5 text-xs text-slate-400 bg-[#0A192F] border border-[#1E3A5F] rounded-xl">Answer questions in the Exercise Quiz to see per-topic Theoretical vs. Solving strengths.</div>`;
        } else {
          topicListEl.innerHTML = topics.map(t => {
            const sAcc = t.FORMULA.attempts > 0 ? `${t.FORMULA.correct}/${t.FORMULA.attempts} (${Math.round((t.FORMULA.correct / t.FORMULA.attempts) * 100)}%)` : '—';
            const tAcc = t.THEORY.attempts > 0 ? `${t.THEORY.correct}/${t.THEORY.attempts} (${Math.round((t.THEORY.correct / t.THEORY.attempts) * 100)}%)` : '—';
            return `
              <div class="bg-[#0A192F] border border-[#1E3A5F] rounded-xl p-3 flex items-center justify-between gap-2 flex-wrap">
                <div class="text-xs font-semibold text-white">${escapeHtml(t.topic)}</div>
                <div class="flex items-center gap-2 text-[10px] font-mono-code">
                  <span class="px-2 py-0.5 rounded bg-amber-400/15 text-amber-300 border border-amber-400/30">Solv: ${sAcc}</span>
                  <span class="px-2 py-0.5 rounded bg-sky-400/15 text-sky-300 border border-sky-400/30">Theo: ${tAcc}</span>
                </div>
              </div>
            `;
          }).join('');
        }
      }
    }

    function syncRatingDisplay(user) {
      if(!user)return;
      const certified=globalThis.veSecureQuiz?.subjectStats(user.id);
      const displayStats=certified||veCompletedStats(user);
      const W = { MATH: 0.25, ESAS: 0.30, EE: 0.45 };
      const ids = { MATH: 'math', ESAS: 'esas', EE: 'ee' };
      let num = 0;
      let den = 0;
      let total = 0;

      Object.keys(W).forEach(k => {
        const st = displayStats[k] || { attempts: 0, correct: 0 };
        const attempts = Number(st.attempts || 0);
        const pct = attempts > 0 ? computeSubjectRating(st) : null;
        total += attempts;
        user[ids[k] + 'Pct'] = pct ?? 0;

        const labelEl = document.getElementById(ids[k] + '-pct-label');
        const barEl = document.getElementById(ids[k] + '-pct-bar');
        if (labelEl) labelEl.textContent = pct == null ? '—' : `${pct}%`;
        if (barEl) barEl.style.width = `${pct ?? 0}%`;

        if (pct != null) {
          num += W[k] * pct;
          den += W[k];
        }
      });

      const allSubjects=Object.keys(W).every(k=>Number(displayStats[k]?.attempts||0)>0);
      const avg = allSubjects&&total>=10&&den>0.999 ? num / den : null;
      const homeBadge = document.getElementById('home-avg-badge');
      const projEl = document.getElementById('projected-rating');
      const ringEl = document.getElementById('ring-progress');

      if (homeBadge) {
        homeBadge.textContent = avg == null ? 'Complete all three subjects' : `${avg.toFixed(1)}% ${certified?'Estimate':'Legacy estimate'}`;
      }
      const veRing=document.getElementById('ve-home-ring');const veValue=document.getElementById('ve-home-ring-value');if(veRing)veRing.style.setProperty('--ve-angle',`${avg==null?0:Math.max(0,Math.min(100,avg))*3.6}deg`);if(veValue)veValue.textContent=avg==null?'—':`${avg.toFixed(1)}%`;
      if (projEl) {
        projEl.textContent = avg == null ? '—' : `${avg.toFixed(1)}%`;
      }
      if (ringEl) {
        const clamped = avg == null ? 0 : Math.max(0, Math.min(100, avg));
        ringEl.setAttribute('stroke-dasharray', `${clamped}, 100`);
      }

      if(!document.getElementById('tab-analytics')?.classList.contains('hidden'))renderAnalyticsBreakdown(user);
    }

    function mapRowToProfile(row, authUser) {
      const hasRowWorkedItems = Array.isArray(row?.worked_items);
      const subjectStats = row?.subject_stats && typeof row.subject_stats === 'object'
        ? {
            MATH: { attempts: Number(row.subject_stats.MATH?.attempts || 0), correct: Number(row.subject_stats.MATH?.correct || 0) },
            ESAS: { attempts: Number(row.subject_stats.ESAS?.attempts || 0), correct: Number(row.subject_stats.ESAS?.correct || 0) },
            EE: { attempts: Number(row.subject_stats.EE?.attempts || 0), correct: Number(row.subject_stats.EE?.correct || 0) }
          }
        : {
            MATH: { attempts: 0, correct: 0 },
            ESAS: { attempts: 0, correct: 0 },
            EE: { attempts: 0, correct: 0 }
          };

      return {
        id: authUser.id,
        email: row?.email || authUser.email,
        name: row?.name || authUser.user_metadata?.name || 'Student',
        school: row?.school || authUser.user_metadata?.school || '',
        batch: row?.batch || authUser.user_metadata?.batch || 'April 2027 REE',
        streak: Number(row?.streak ?? 1),
        lastActiveDate: row?.last_active_date || '',
        lastStreakAwardDate: row?.last_streak_award_date || '',
        mathPct: computeSubjectRating(subjectStats.MATH),
        esasPct: computeSubjectRating(subjectStats.ESAS),
        eePct: computeSubjectRating(subjectStats.EE),
        subjectStats,
        workedItems: hasRowWorkedItems
          ? row.worked_items.map(w => ({ ...w, unverified: w.unverified !== false && w.calculationChecked !== true }))
          : [],
        customVaultItems: Array.isArray(row?.custom_vault_items)
          ? row.custom_vault_items
          : [],
        dailyDate: row?.daily_date || '',
        dailySubject: normalizeSubject(row?.daily_items?.[0]?.subject) || '',
        dailyDifficulty: 'RANDOM',
        dailyItems: Array.isArray(row?.daily_items) ? row.daily_items : [],
        dailyQuestionIds: Array.isArray(row?.daily_question_ids) ? row.daily_question_ids : [],
        dailyReviewedIds: Array.isArray(row?.daily_reviewed_ids) ? row.daily_reviewed_ids : [],
        dailyAnswers: (row?.daily_answers && typeof row.daily_answers === 'object')
          ? row.daily_answers
          : {}
      };
    }

    async function pullLatestCloudProfile(authUserId) {
      if (!supabaseClient || !authUserId) return null;
      const { data, error } = await supabaseClient
        .from('user_profiles')
        .select('*')
        .eq('id', authUserId)
        .maybeSingle();
      if (error) {
        console.error('Cloud fetch error:', error.message);
        return null;
      }
      return data || null;
    }

    function mergeProfilesWithCloud(cloudRow, localProfile) {
      if (!cloudRow) return localProfile;
      const cloudProfile = mapRowToProfile(cloudRow, currentAuthUser || { id: localProfile.id, email: localProfile.email });

      const cloudItems = cloudProfile.dailyItems || [];
      const cloudLocked = veHasUnfinishedCloudQuiz(cloudItems, cloudProfile.dailyAnswers);
      const localItems = (localProfile.dailyItems || []).filter(Boolean);
      const sameDeck = cloudLocked && cloudItems.length === localItems.length &&
        cloudItems.every((item, index) => item.id === localItems[index]?.id);
      const activeDailyItems = cloudLocked ? cloudItems : localItems;
      if(!cloudLocked && veDeckExpired(activeDailyItems, localProfile.dailyAnswers))activeDailyItems.length=0;
      const validIds = new Set(activeDailyItems.map(i => i.id));

      let mergedReviewedIds = Array.from(
        new Set([...(cloudProfile.dailyReviewedIds || []), ...(localProfile.dailyReviewedIds || [])])
      ).filter(id => validIds.has(id));

      const mergedAnswers = { ...(cloudProfile.dailyAnswers || {}), ...(localProfile.dailyAnswers || {}) };for(const [id,a] of Object.entries(cloudProfile.dailyAnswers||{})){if(a?.evaluatedSet===true&&mergedAnswers[id])mergedAnswers[id].evaluatedSet=true;}

      if (cloudLocked) for (const item of cloudItems) {
        const saved = cloudProfile.dailyAnswers?.[item.id];
        if (typeof saved?.pickedCorrect === 'boolean') mergedAnswers[item.id] = saved;
        else if (!sameDeck || mergedAnswers[item.id]?.originalItemId !== item.originalItemId) {
          if (saved) mergedAnswers[item.id] = saved;
          else delete mergedAnswers[item.id];
        }
      }

      if(cloudLocked&&!sameDeck){for(const item of localItems)if(!validIds.has(item.id)&&!cloudProfile.dailyAnswers?.[item.id])delete mergedAnswers[item.id];}
      mergedReviewedIds=mergedReviewedIds.filter(id=>typeof mergedAnswers[id]?.pickedCorrect==='boolean');
      if(sameDeck&&activeDailyItems.length===50&&activeDailyItems.every(q=>typeof mergedAnswers[q.id]?.pickedCorrect==='boolean'))for(const q of activeDailyItems)mergedAnswers[q.id]={...mergedAnswers[q.id],evaluatedSet:true};
      const activeQuestionIds = activeDailyItems.length
        ? activeDailyItems.map(i => i.id)
        : (localProfile.dailyQuestionIds || cloudProfile.dailyQuestionIds || []);

      const mergedStats = {
        MATH: {
          attempts: Math.max(Number(cloudProfile.subjectStats?.MATH?.attempts || 0), Number(localProfile.subjectStats?.MATH?.attempts || 0)),
          correct: Math.max(Number(cloudProfile.subjectStats?.MATH?.correct || 0), Number(localProfile.subjectStats?.MATH?.correct || 0))
        },
        ESAS: {
          attempts: Math.max(Number(cloudProfile.subjectStats?.ESAS?.attempts || 0), Number(localProfile.subjectStats?.ESAS?.attempts || 0)),
          correct: Math.max(Number(cloudProfile.subjectStats?.ESAS?.correct || 0), Number(localProfile.subjectStats?.ESAS?.correct || 0))
        },
        EE: {
          attempts: Math.max(Number(cloudProfile.subjectStats?.EE?.attempts || 0), Number(localProfile.subjectStats?.EE?.attempts || 0)),
          correct: Math.max(Number(cloudProfile.subjectStats?.EE?.correct || 0), Number(localProfile.subjectStats?.EE?.correct || 0))
        }
      };

      const workedMap = new Map();
      [...(cloudProfile.workedItems || []), ...(localProfile.workedItems || [])].forEach((w, idx) => {
        const key = w?.id || normalizeQuestionText(w?.question) || `wg_${idx}`;
        workedMap.set(key, { ...workedMap.get(key), ...w, unverified: false });
      });

      const vaultMap = new Map();
      [...(cloudProfile.customVaultItems || []), ...(localProfile.customVaultItems || [])].forEach((v, idx) => {
        const key = v?.id || normalizeFormulaKey(v?.formula) || `vf_${idx}`;
        vaultMap.set(key, { ...vaultMap.get(key), ...v });
      });

      return {
        ...cloudProfile,
        name: localProfile.name || cloudProfile.name,
        school: localProfile.school || cloudProfile.school,
        batch: localProfile.batch || cloudProfile.batch,
        ...veMergeStreak(cloudProfile,localProfile),
        lastActiveDate: [localProfile.lastActiveDate,cloudProfile.lastActiveDate].filter(Boolean).sort().pop()||'',
        subjectStats: veCompletedStats({dailyAnswers:mergedAnswers}),
        workedItems: Array.from(workedMap.values()),
        customVaultItems: Array.from(vaultMap.values()),
        dailyDate: (cloudLocked ? cloudProfile.dailyDate : localProfile.dailyDate || cloudProfile.dailyDate) || getLocalDateKey(),
        dailySubject: (cloudLocked ? normalizeSubject(cloudItems[0]?.subject) : normalizeSubject(localProfile.dailySubject) || normalizeSubject(cloudProfile.dailySubject)) || '',
        dailyDifficulty: 'RANDOM',
        dailyItems: activeDailyItems,
        dailyQuestionIds: activeQuestionIds,
        dailyReviewedIds: mergedReviewedIds,
        dailyAnswers: mergedAnswers
      };
    }

    async function persistUserProfile(profile) {
      const owner = currentAuthUser?.id;
      if (!owner || profile?.id !== owner) return;
      currentUserProfile = profile;
      saveLocalExerciseQuizState(profile);
      if (!currentAuthUser || !supabaseClient) return;

      const latestRow = await pullLatestCloudProfile(owner);
      if (currentAuthUser?.id !== owner) return;
      const merged = mergeProfilesWithCloud(latestRow, profile);
      currentUserProfile = merged;
      saveLocalExerciseQuizState(merged);

      const payload = {
        id: currentAuthUser.id,
        email: merged.email,
        name: merged.name,
        school: merged.school,
        batch: merged.batch,
        streak: merged.streak,
        last_active_date: merged.lastActiveDate || '',
        last_streak_award_date: merged.lastStreakAwardDate || '',
        math_pct: merged.mathPct,
        esas_pct: merged.esasPct,
        ee_pct: merged.eePct,
        subject_stats: merged.subjectStats || {
          MATH: { attempts: 0, correct: 0 },
          ESAS: { attempts: 0, correct: 0 },
          EE: { attempts: 0, correct: 0 }
        },
        worked_items: merged.workedItems || [],
        daily_date: merged.dailyDate || '',
        daily_difficulty: 'RANDOM',
        daily_items: Array.isArray(merged.dailyItems) ? merged.dailyItems : [],
        daily_question_ids: merged.dailyQuestionIds || [],
        daily_reviewed_ids: merged.dailyReviewedIds || [],
        daily_answers: merged.dailyAnswers || {},
        updated_at: new Date().toISOString()
      };

      if (Array.isArray(merged.customVaultItems)) {
        payload.custom_vault_items = merged.customVaultItems;
      }

      let { error } = await supabaseClient
        .from('user_profiles')
        .upsert(payload, { onConflict: 'id' });

      if (error && ['PGRST204', '42703'].includes(error.code) &&
          !veHasUnfinishedCloudQuiz(merged.dailyItems, merged.dailyAnswers) &&
          String(merged.dailyItems?.[0]?.quizLockVersion) !== '1' &&
          /(custom_vault_items|subject_stats|daily_answers|daily_items|daily_difficulty)/i.test(error.message)) {
        delete payload.custom_vault_items;
        delete payload.subject_stats;
        delete payload.daily_answers;
        delete payload.daily_items;
        delete payload.daily_difficulty;
        const retry = await supabaseClient
          .from('user_profiles')
          .upsert(payload, { onConflict: 'id' });
        error = retry.error;
      }

      if (error) {
        console.error('Cloud save error:', error.message);
        showToast(error.code === '23514'
          ? 'Quiz save was rejected. Keep this tab open so you don’t lose unsynced progress.'
          : 'Could not sync changes to cloud');
      }
    }

    async function fetchOrCreateProfile(authUser, fallbackMeta = {}) {
      if (!supabaseClient) return mapRowToProfile(null, authUser);

      const { data, error } = await supabaseClient
        .from('user_profiles')
        .select('*')
        .eq('id', authUser.id)
        .maybeSingle();

      if (error) throw error;

      if (data) {
        return mapRowToProfile(data, authUser);
      }

      const initialProfile = {
        id: authUser.id,
        email: authUser.email,
        name: fallbackMeta.name || authUser.user_metadata?.name || 'Student',
        school: fallbackMeta.school || authUser.user_metadata?.school || '',
        batch: fallbackMeta.batch || authUser.user_metadata?.batch || 'April 2027 REE',
        streak: 1,
        lastActiveDate: getLocalDateKey(),
        lastStreakAwardDate: getLocalDateKey(),
        mathPct: 0,
        esasPct: 0,
        eePct: 0,
        subjectStats: {
          MATH: { attempts: 0, correct: 0 },
          ESAS: { attempts: 0, correct: 0 },
          EE: { attempts: 0, correct: 0 }
        },
        workedItems: [],
        customVaultItems: [],
        dailyDate: '',
        dailySubject: '',
        dailyDifficulty: 'RANDOM',
        dailyItems: [],
        dailyQuestionIds: [],
        dailyReviewedIds: [],
        dailyAnswers: {}
      };

      await persistUserProfile(initialProfile);
      return initialProfile;
    }

    function veStreakDays(value){return Math.max(0,Math.floor(Number(value)||0));}
    function veStreakTier(days){days=veStreakDays(days);return days===0?0:days<=7?1:days<=14?2:days<=30?3:days<=60?4:days<=99?5:6;}
    function veMergeStreak(cloud,local){
      const c=String(cloud.lastStreakAwardDate||''),l=String(local.lastStreakAwardDate||'');
      if(c>l)return {streak:veStreakDays(cloud.streak),lastStreakAwardDate:c};
      if(l>c)return {streak:veStreakDays(local.streak),lastStreakAwardDate:l};
      return {streak:Math.max(veStreakDays(cloud.streak),veStreakDays(local.streak)),lastStreakAwardDate:l||c};
    }
    function veNextLoginStreak(user,today){
      const previous=user.lastStreakAwardDate||user.lastActiveDate||'';
      const count=veStreakDays(user.streak),gap=previous?getDayDifference(previous,today):Infinity;
      if(gap<0)return {streak:count,lastStreakAwardDate:user.lastStreakAwardDate||previous};
      if(gap===0)return {streak:Math.max(1,count),lastStreakAwardDate:today};
      return {streak:gap===1?count+1:1,lastStreakAwardDate:today};
    }
    function veRenderStreak(user){
      const days=veStreakDays(user?.streak),tier=veStreakTier(days),label=days+' consecutive login '+(days===1?'day':'days');
      const header=document.getElementById('header-streak'),home=document.getElementById('ve-home-streak');
      if(header)header.textContent=days+'d';if(home)home.textContent=days+(days===1?' day':' days');
      for(const id of ['ve-header-streak-badge','ve-home-streak-card']){const el=document.getElementById(id);if(el){el.dataset.streakTier=String(tier);el.title=label;}}
    }
    async function syncUserStreakOnLogin(user) {
      if(!user)return user;
      const today=getLocalDateKey(),next=veNextLoginStreak(user,today);
      if(user.streak!==next.streak||user.lastStreakAwardDate!==next.lastStreakAwardDate||user.lastActiveDate!==today){
        Object.assign(user,next,{lastActiveDate:today});
        await persistUserProfile(user);
        return getActiveUser()||user;
      }
      return user;
    }

    async function touchActiveDay(user) {
      if (!user) return user;
      const todayKey = getLocalDateKey();
      if (user.lastActiveDate !== todayKey) {
        user.lastActiveDate = todayKey;
        await persistUserProfile(user);
      }
      return user;
    }

    function classifyExerciseItem(item) {
      const explicit = String(item?.quizType || item?.questionType || item?.itemType || item?.mode || '').toUpperCase();
      if (['THEORY', 'THEORETICAL'].includes(explicit)) return 'THEORY';
      if (['SOLVING', 'PROBLEM', 'CALCULATION', 'FORMULA'].includes(explicit)) return 'SOLVING';
      const question = String(item?.question || item?.prompt || '').toLowerCase();
      const theoryPattern = /\b(what|which|who|when|where|why|define|identify|state|describe|explain|according to|purpose|function|principle|meaning|standard|code|law|act|pec|requirement|characteristic)\b/;
      const solvingPattern = /\b(calculate|compute|determine|find|solve|how much|how many|voltage|current|resistance|power|energy|speed|efficiency|impedance|capacitance|inductance|factor|percentage|rpm|kva|kw|kvar)\b/;
      if (solvingPattern.test(question) || item?.formula || item?.steps || item?.calculator) return 'SOLVING';
      if (theoryPattern.test(question)) return 'THEORY';
      return 'SOLVING';
    }

    function veMasteryDifficulty(item) {
      const raw=item?.masteryDifficulty ?? item?.difficulty ?? item?.level;
      if (raw===2 || /^(hard|advanced|difficult)$/i.test(String(raw))) return 2;
      if (raw===1 || /^(medium|moderate|intermediate)$/i.test(String(raw))) return 1;
      return 0;
    }

    function veMasteryTopic(item) {
      const subject=String(item?.subject||'').toUpperCase();
      const topic=String(item?.topic||'General Review').replace(/^\[|\]$/g,'').replace(/^(?:EE Prof|EE|ESAS|MATH|Mathematics)\s*[•:]\s*/i,'').trim().toLowerCase();
      return subject+'|'+(topic||'general review');
    }

    function veMasteryIdentity(item,id) {
      const prompt=String(item?.question||item?.prompt||'').normalize('NFKC').trim().toLowerCase().replace(/\s+/g,' ');
      return prompt?'q:'+prompt:'id:'+String(item?.originalItemId||id||item?.id||'').split('__')[0];
    }

    function veMasteryStates(user) {
      const states=new Map();
      const records=Object.entries(user?.dailyAnswers||{}).filter(([id,a])=>a&&typeof a.pickedCorrect==='boolean');
      for(const [id,a] of records){
        const key=veMasteryTopic(a);
        if(!states.has(key)) states.set(key,{level:0,correct:new Set(),wrong:0,attempts:0,missed:0});
        const s=states.get(key);s.attempts++;if(!a.pickedCorrect)s.missed++;
      }
      // Old records have no trustworthy answer order; use them for topic weighting,
      // never reconstruct a consecutive streak from unordered JSONB keys.
      const ordered=records.filter(([id,a])=>a.masteryVersion===1&&[0,1,2].includes(a.masteryDifficulty)&&Number.isFinite(Date.parse(a.answeredAt))).sort((a,b)=>Date.parse(a[1].answeredAt)-Date.parse(b[1].answeredAt)||a[0].localeCompare(b[0]));
      for(const [id,a] of ordered){
        const s=states.get(veMasteryTopic(a)),level=a.masteryDifficulty;
        // A saved deck can contain lower-level review questions or questions selected
        // before a promotion. Only current-level attempts affect progression.
        if(level!==s.level)continue;
        if(a.pickedCorrect){
          s.wrong=0;
          s.correct.add(veMasteryIdentity(a,id));
          if(s.correct.size>=3&&s.level<2){s.level++;s.correct.clear();}
        }else{
          s.correct.clear();s.wrong++;
          if(s.wrong>=2){s.level=Math.max(0,s.level-1);s.wrong=0;}
        }
      }
      return states;
    }

    function buildBalancedRandomQuiz(pool,total=50,user=null,mode='MIXED') {
      const unique=[],ids=new Set(),prompts=new Set();
      for(const item of pool||[]){
        if(!item?.id||!item?.question||!String(item.answer??'').trim())continue;
        const id=String(item.originalItemId||item.id).split('__')[0],prompt=veMasteryIdentity(item,id);
        if(ids.has(id)||prompts.has(prompt))continue;
        ids.add(id);prompts.add(prompt);unique.push(item);
      }
      const mastery=veMasteryStates(user);
      const {solving:targetSolving,theory:targetTheory}=veQuizQuota(mode,total);
      function select(kind,count){
        const groups=new Map();
        for(const item of unique){
          if(classifyExerciseItem(item)!==kind)continue;
          const topic=veMasteryTopic(item),state=mastery.get(topic)||{level:0,attempts:0,missed:0};
          const difficulty=veMasteryDifficulty(item);
          if(difficulty>state.level)continue;
          if(!groups.has(topic))groups.set(topic,{state,items:[],used:0});
          groups.get(topic).items.push({item,difficulty,tie:Math.random()});
        }
        const available=[...groups.values()];
        for(const group of available)group.items.sort((a,b)=>b.difficulty-a.difficulty||a.tie-b.tie);
        const picked=[];
        while(picked.length<count){
          const candidates=available.filter(g=>g.items.length);
          if(!candidates.length)break;
          // One question per topic per round where possible; weak topics win ties.
          const min=Math.min(...candidates.map(g=>g.used));
          const round=candidates.filter(g=>g.used===min);
          const ranked=round.map(g=>({g,rank:-Math.log(Math.max(Math.random(),1e-12))/(1+3*g.state.missed/(g.state.attempts+2))})).sort((a,b)=>a.rank-b.rank);
          const group=ranked[0].g;group.used++;picked.push(group.items.shift().item);
        }
        return picked;
      }
      const solving=select('SOLVING',targetSolving),theory=select('THEORY',targetTheory);
      const items=pickRandomItems([...solving,...theory],total);
      return {items,solvingCount:solving.length,theoryCount:theory.length,short:total-items.length};
    }

    function pickRandomItems(arr, count = 50) {
      const copy = [...arr];
      for (let i = copy.length - 1; i > 0; i--) {
        const j = Math.floor(Math.random() * (i + 1));
        [copy[i], copy[j]] = [copy[j], copy[i]];
      }
      return copy.slice(0, Math.min(count, copy.length));
    }

    function buildChoicesForItem(item, allPoolItems = []) {
      if (exerciseSessionChoicesCache[item.id]) {
        return exerciseSessionChoicesCache[item.id];
      }

      const correct = String(item.answer || '').trim();
      const seen = new Set([correct.toLowerCase()]);
      const distractors = [];

      if (Array.isArray(item.distractors)) {
        item.distractors.forEach(d => {
          const clean = String(d || '').trim();
          if (clean && !seen.has(clean.toLowerCase()) && distractors.length < 3) {
            seen.add(clean.toLowerCase());
            distractors.push(clean);
          }
        });
      }

      if (distractors.length < 3) {
        const numMatch = correct.match(/(-?\d+(?:\.\d+)?)/);
        if (numMatch) {
          const baseVal = parseFloat(numMatch[1]);
          const decimals = (numMatch[1].split('.')[1] || '').length;
          const factors = baseVal !== 0 ? [0.5, 1.25, 1.5, 2, 0.75] : [1, 2, 3, -1];
          for (const f of factors) {
            if (distractors.length >= 3) break;
            const altVal = baseVal !== 0 ? (baseVal * f) : f;
            const formattedNum = decimals > 0 ? altVal.toFixed(decimals) : String(Math.round(altVal * 100) / 100);
            const candidate = correct.replace(numMatch[1], formattedNum);
            if (!seen.has(candidate.toLowerCase())) {
              seen.add(candidate.toLowerCase());
              distractors.push(candidate);
            }
          }
        }
      }

      if (distractors.length < 3 && Array.isArray(allPoolItems)) {
        const shuffledPool = pickRandomItems(allPoolItems, allPoolItems.length);
        for (const other of shuffledPool) {
          if (distractors.length >= 3) break;
          const alt = String(other.answer || '').trim();
          if (alt && !seen.has(alt.toLowerCase())) {
            seen.add(alt.toLowerCase());
            distractors.push(alt);
          }
        }
      }

      const fallbackDefaults = ['None of the above', 'Cannot be determined', 'Zero (0)'];
      for (const fb of fallbackDefaults) {
        if (distractors.length >= 3) break;
        if (!seen.has(fb.toLowerCase())) {
          seen.add(fb.toLowerCase());
          distractors.push(fb);
        }
      }

      const combined = pickRandomItems([correct, ...distractors.slice(0, 3)], 4);
      const options = combined.map((text, index) => ({
        letter: ['A', 'B', 'C', 'D'][index],
        text,
        isCorrect: text === correct
      }));

      exerciseSessionChoicesCache[item.id] = options;
      return options;
    }

    async function ensureExerciseQuizSet(user, forceNewSet = false, requestedMode = null) {
      if (!user) return user;
      if (veHasUnfinishedCloudQuiz(user.dailyItems, user.dailyAnswers)) {
        activeExerciseSubject = normalizeSubject(user.dailyItems[0].subject);
        user.dailySubject = activeExerciseSubject;
        selectedGateSubject = activeExerciseSubject;
        selectedQuizMode = veDeckMode(user.dailyItems);
        exerciseDeckOpened=true;
        const draft = readLocalExerciseQuizState(user);
        if (draft?.dailyItems?.length === user.dailyItems.length &&
            user.dailyItems.every((item, i) => item.id === draft.dailyItems[i]?.id)) {
          const answers = { ...user.dailyAnswers };
          for (const item of user.dailyItems) {
            const pending = draft.dailyAnswers?.[item.id];
            if (typeof answers[item.id]?.pickedCorrect !== 'boolean' &&
                pending?.originalItemId === item.originalItemId &&
                typeof pending?.pickedCorrect === 'boolean') answers[item.id] = pending;
          }
          user.dailyAnswers = answers;
          const ids = new Set(user.dailyItems.map(item => item.id));
          user.dailyReviewedIds = [...new Set([...(user.dailyReviewedIds || []),
            ...(draft.dailyReviewedIds || [])])].filter(id => ids.has(id) &&
            typeof answers[id]?.pickedCorrect === 'boolean');
          Object.assign(exerciseSessionChoicesCache, draft.dailyChoicesCache || {});
        }
        return user;
      }
      // Legacy attempts may finish, but no new browser-graded deck may be allocated.
      if(globalThis.veSecureQuiz)return user;
      const expired=veExpireDeck(user);
      const localState = expired?null:readLocalExerciseQuizState(user);

      const subj = normalizeSubject(activeExerciseSubject) || normalizeSubject(user.dailySubject);
      if (!subj) return user;
      const mode=veQuizMode(requestedMode || user.dailyItems?.[0]?.exerciseQuizMode || localState?.dailyItems?.[0]?.exerciseQuizMode || selectedQuizMode);

      if (!forceNewSet && localState && Array.isArray(localState.dailyItems) && localState.dailyItems.length > 0) {
        const localSubj = normalizeSubject(localState.subject);
        if (localSubj === subj && veDeckMode(localState.dailyItems)===mode) {
          const localValidIds = new Set(localState.dailyItems.map(i => i.id));
          user.dailySubject = subj;
          activeExerciseSubject = subj;
          user.dailyItems = localState.dailyItems;
          user.dailyQuestionIds = Array.from(localValidIds);
          const mergedReviewed = new Set([
            ...(user.dailyReviewedIds || []),
            ...(localState.dailyReviewedIds || [])
          ]);
          user.dailyReviewedIds = Array.from(mergedReviewed).filter(id => localValidIds.has(id));
          const prior=user.dailyAnswers||{};user.dailyAnswers = { ...prior, ...(localState.dailyAnswers || {}) };for(const [id,a] of Object.entries(prior)){if(a?.evaluatedSet===true&&user.dailyAnswers[id])user.dailyAnswers[id].evaluatedSet=true;}
          if (localState.dailyChoicesCache && typeof localState.dailyChoicesCache === 'object') {
            Object.assign(exerciseSessionChoicesCache, localState.dailyChoicesCache);
          }
          syncSubjectButtonsUI(activeExerciseSubject);
          return user;
        }
      }

      activeExerciseSubject = subj;
      user.dailySubject = subj;

      const hasValidExistingItems =
        !forceNewSet &&
        normalizeSubject(user.dailyItems?.[0]?.subject) === subj &&
        veDeckMode(user.dailyItems) === mode &&
        Array.isArray(user.dailyItems) &&
        user.dailyItems.length > 0;

      if (!hasValidExistingItems) {
        const bankPool = Array.isArray(EXERCISE_QUESTION_BANK[subj]) && EXERCISE_QUESTION_BANK[subj].length > 0
          ? EXERCISE_QUESTION_BANK[subj]
          : (Array.isArray(user.workedItems) ? user.workedItems : starterWorkedItems()).filter(i => normalizeSubject(i.subject) === subj);

        const balanced = buildBalancedRandomQuiz(bankPool, 50, user, mode);
        const picked = balanced.items;
        if (picked.length !== 50) {
          const prior=normalizeSubject(user.dailyItems?.[0]?.subject);
          user.dailySubject=prior||'';
          activeExerciseSubject=prior||null;
          exerciseDeckOpened=false;
          showToast('A complete 50-item '+veQuizModeLabel(mode).toLowerCase()+' set is not yet available. Your existing progress is unchanged.');
          return user;
        }
        Object.keys(exerciseSessionChoicesCache).forEach(k => delete exerciseSessionChoicesCache[k]);
        user.dailyQuizMix = { solving: balanced.solvingCount, theory: balanced.theoryCount, short: balanced.short };
        user.dailyDate = getLocalDateKey();
        user.dailySubject = subj;
        const openedAt = Date.now();
        user.dailyItems = picked.map(i => ({...i, ...(picked.length === 50 ? { quizLockVersion: 1 } : {}), exerciseQuizMode: mode, exerciseQuizQuota: veQuizQuota(mode), masteryVersion: 1, masteryDifficulty: veMasteryDifficulty(i), originalItemId: i.originalItemId || i.id, id: `${i.originalItemId || i.id}__${openedAt}_${Math.random().toString(36).slice(2,8)}`}));
        user.dailyQuestionIds = user.dailyItems.map(i => i.id);
        user.dailyReviewedIds = [];
        await persistUserProfile(user);
        if(currentUserProfile?.id===user.id)user=currentUserProfile;
      } else {
        saveLocalExerciseQuizState(user);
      }

      syncSubjectButtonsUI(subj);
      return user;
    }

    async function reshuffleExerciseQuestions() {
      const activeUser = getActiveUser();
      if (!activeUser) return;
      if(globalThis.veSecureQuiz?.use(activeUser)){await globalThis.veSecureQuiz.newSet();return;}
      if(!veConfirmQuizChange(activeUser))return;
      const subj = normalizeSubject(activeUser.dailySubject || activeExerciseSubject) || 'EE';
      activeExerciseSubject = subj;
      activeUser.dailySubject = subj;
      const updated = await ensureExerciseQuizSet(activeUser, true, veDeckMode(activeUser.dailyItems));
      renderExerciseQuestions(updated);
      if(exerciseDeckOpened)showToast(`New ${veQuizModeLabel(veDeckMode(updated.dailyItems))} set · ${updated.dailyItems.length} items`);
    }

    async function selectExerciseChoice(itemId, idx, chosenLetter) {
      const activeUser = getActiveUser();
      if (!activeUser) return;
      if(veExpireDeck(activeUser)){await persistUserProfile(activeUser);renderExerciseQuestions(activeUser);showToast('Quiz expired. Choose a new set.');return;}

      const committedSubj = normalizeSubject(activeUser.dailySubject || activeExerciseSubject);
      if (!exerciseDeckOpened || !committedSubj) {
        showToast('Please choose ESAS, Mathematics, or EE Prof first!');
        syncExerciseGateVisibility(activeUser);
        return;
      }
      activeExerciseSubject = committedSubj;
      activeUser.dailySubject = committedSubj;

      if (
        (activeUser.dailyReviewedIds || []).includes(itemId) ||
        Boolean(activeUser.dailyAnswers?.[itemId])
      ) {
        return;
      }

      const choicesContainer = document.getElementById(`exercise-choices-${idx}`);
      const feedbackEl = document.getElementById(`exercise-feedback-${idx}`);
      if (!choicesContainer) return;

      const buttons = choicesContainer.querySelectorAll('button');
      let pickedCorrect = false;
      let chosenText = '';

      buttons.forEach(btn => {
        const letter = btn.dataset.letter;
        const isCorrect = exerciseSessionChoicesCache[itemId]?.some(o=>o.letter===letter&&o.isCorrect===true)===true;
        btn.disabled = true;

        if (letter === chosenLetter) {
          chosenText = btn.dataset.text || '';
        }

        if (isCorrect) {
          btn.className = 'w-full text-left px-3 py-2.5 rounded-xl border border-emerald-400 bg-emerald-500/20 text-emerald-200 text-xs font-semibold flex items-center justify-between gap-2';
          btn.querySelector('.choice-badge').className = 'choice-badge w-6 h-6 rounded-lg bg-emerald-400 text-slate-950 font-mono-code font-bold text-xs flex items-center justify-center shrink-0';
          btn.querySelector('.choice-status').textContent = '✓ Correct';
          if (letter === chosenLetter) pickedCorrect = true;
        } else if (letter === chosenLetter) {
          btn.className = 'w-full text-left px-3 py-2.5 rounded-xl border border-rose-500 bg-rose-500/20 text-rose-200 text-xs font-semibold flex items-center justify-between gap-2';
          btn.querySelector('.choice-badge').className = 'choice-badge w-6 h-6 rounded-lg bg-rose-500 text-white font-mono-code font-bold text-xs flex items-center justify-center shrink-0';
          btn.querySelector('.choice-status').textContent = '✕ Your pick';
        } else {
          btn.className = 'w-full text-left px-3 py-2.5 rounded-xl border border-[#1E3A5F]/60 bg-[#0A192F]/50 text-slate-400 text-xs flex items-center justify-between gap-2 opacity-70';
        }
      });

      const candidateItems = [
        ...(Array.isArray(activeUser?.dailyItems) ? activeUser.dailyItems : []),
        ...(Array.isArray(activeUser?.workedItems) ? activeUser.workedItems : [])
      ];
      const item = candidateItems.find(i => i.id === itemId);

      if (feedbackEl) {
        feedbackEl.classList.remove('hidden');
        if (pickedCorrect) {
          feedbackEl.className = 'px-3 py-2 rounded-xl bg-emerald-500/15 border border-emerald-500/30 text-emerald-300 text-xs font-bold';
          feedbackEl.textContent = `Spot on! Option ${escapeHtml(chosenLetter)} is correct.`;
        } else {
          feedbackEl.className = 'px-3 py-2 rounded-xl bg-rose-500/15 border border-rose-500/35 text-rose-200 text-xs font-bold';
          feedbackEl.textContent = 'Not quite — review the unlocked formula and step-by-step solution below.';
        }
      }

      const box = document.getElementById(`exercise-detail-${idx}`);
      const toggleBtn = document.getElementById(`exercise-toggle-btn-${idx}`);
      if (toggleBtn) {
        toggleBtn.disabled = false;
        toggleBtn.dataset.locked = 'false';
        toggleBtn.className = 'w-full py-2 rounded-xl bg-[#0A192F] hover:bg-[#162C52] border border-[#1E3A5F] text-amber-300 font-bold text-xs transition cursor-pointer';
        toggleBtn.textContent = 'Hide Answer & Breakdown ▲';
      }
      if (box && box.classList.contains('hidden')) {
        if (item && !box.firstElementChild) box.innerHTML = veLegacyStudySolution(item);
        box.classList.remove('hidden');
        typesetMath(box);
      }

      const subj = ['EE', 'ESAS', 'MATH'].includes(item?.subject) ? item.subject : committedSubj;
      const isTheory = item?.itemType === 'THEORY' || (!isApplicableField(item?.formula) && !isApplicableField(item?.calculator));

      activeUser.dailyAnswers = activeUser.dailyAnswers || {};
      activeUser.dailyAnswers[itemId] = {
        chosenText,
        pickedCorrect,
        masteryVersion: 1,
        masteryDifficulty: veMasteryDifficulty(item),
        answeredAt: new Date().toISOString(),
        originalItemId: item?.originalItemId || item?.id || itemId,
        question: String(item?.question || '').slice(0,12000),
        correctAnswer: String(item?.answer || '').slice(0,2000),
        subject: subj,
        itemType: isTheory ? 'THEORY' : 'FORMULA',
        topic: item?.topic || `[${subj === 'EE' ? 'EE Prof' : subj} • General Review]`
      };
      saveLocalExerciseQuizState(activeUser);

      if(!pickedCorrect) await veSaveVaultRecord('mistake',{...activeUser.dailyAnswers[itemId],id:crypto.randomUUID(),itemId,at:new Date().toISOString()}).catch(()=>{});
      await markExerciseQuestionReviewed(itemId);
    }

    async function toggleExerciseAnswer(itemId, idx) {
      const activeUser = getActiveUser();
      const committedSubj = normalizeSubject(activeUser?.dailySubject || activeExerciseSubject);
      if (!exerciseDeckOpened || !committedSubj) {
        showToast('Please choose ESAS, Mathematics, or EE Prof first!');
        if (activeUser) syncExerciseGateVisibility(activeUser);
        return;
      }

      const hasAnswered =
        (activeUser?.dailyReviewedIds || []).includes(itemId) ||
        Boolean(activeUser?.dailyAnswers?.[itemId]);
      if (!hasAnswered) {
        showToast('Pick an answer first (A, B, C, or D) to unlock the solution!');
        return;
      }

      const box = document.getElementById(`exercise-detail-${idx}`);
      const btn = document.getElementById(`exercise-toggle-btn-${idx}`);
      if (!box || !btn) return;

      const isHidden = box.classList.contains('hidden');
      box.classList.toggle('hidden', !isHidden);
      btn.textContent = isHidden ? 'Hide Answer & Breakdown ▲' : 'Reveal Right Answer & Breakdown ▼';

      if (isHidden) {
        typesetMath(box);
      }
    }

    async function markExerciseQuestionReviewed(itemId) {
      const activeUser = getActiveUser();
      if (!activeUser) return;
      const stored = await ensureExerciseQuizSet(activeUser, false);
      stored.subjectStats = activeUser.subjectStats || stored.subjectStats;
      stored.dailyAnswers = { ...(stored.dailyAnswers || {}), ...(activeUser.dailyAnswers || {}) };
      syncRatingDisplay(stored);

      const validIds = Array.isArray(stored.dailyItems) && stored.dailyItems.length
        ? stored.dailyItems.map(i => i.id)
        : (stored.dailyQuestionIds || []);

      const reviewed = new Set(stored.dailyReviewedIds || []);
      let newlyReviewed = false;
      if (!reviewed.has(itemId)) {
        reviewed.add(itemId);
        stored.dailyReviewedIds = Array.from(reviewed);
        stored.lastActiveDate = getLocalDateKey();
        newlyReviewed = true;

        const targetCount = validIds.length;
        if (targetCount>0 && validIds.every(id=>typeof stored.dailyAnswers?.[id]?.pickedCorrect==='boolean')) {
          if(targetCount===50){for(const id of validIds)stored.dailyAnswers[id].evaluatedSet=true;syncRatingDisplay(stored);}
          showToast(targetCount===50?'50-item set complete! Check Analytics for your results.':`${targetCount}-item practice set complete. You may choose another subject or type.`);
        }
      }

      if (newlyReviewed || stored.subjectStats) {
        await persistUserProfile(stored);
        renderExerciseQuestions(currentUserProfile || stored);
      }
    }

    function updateExerciseProgressUI(user) {
      if(!user)return;
      if(globalThis.veSecureQuiz?.use(user)){globalThis.veSecureQuiz.paintProgress();return;}
      veExpireDeck(user);
      const dailyItems = Array.isArray(user.dailyItems) ? user.dailyItems : [];
      const validIds = dailyItems.length ? dailyItems.map(i => i.id) : (user.dailyQuestionIds || []);
      const total = validIds.length || 50;
      const done = (user.dailyReviewedIds || []).filter(id => validIds.includes(id)).length;
      const pct = total > 0 ? Math.round((done / total) * 100) : 0;

      const countEl = document.getElementById('exercise-reviewed-count');
      const barEl = document.getElementById('exercise-progress-bar');
      const homeEl = document.getElementById('home-exercise-progress');

      if (countEl) countEl.textContent = `${done} / ${total} Answered`;
      if (barEl) barEl.style.width = `${pct}%`;
      if (homeEl) homeEl.textContent = `${done} / ${total}`;
      const note=document.getElementById('ve-quiz-eval-note');if(note)note.textContent=dailyItems.length&&done===total?(total===50?'Evaluation saved.':'Practice set complete. Board evaluation requires 50 items.'):(dailyItems.length?`${total}-item set · Subject and type locked until completion`:'Results after 50 answers · Finish your set before switching');
      const setHome=(id,value)=>{const el=document.getElementById(id);if(el)el.textContent=value;};
      setHome('ve-home-review-pct',`${pct}%`);setHome('ve-home-goal-count',`${Math.min(done,10)} / 10`);setHome('ve-home-goal-note','Answer 10 quiz questions today.');setHome('ve-review-subject',`${normalizeSubject(user.dailySubject || activeExerciseSubject) || 'Choose a subject'} · Exercise Quiz`);
      const reviewBar=document.getElementById('ve-home-review-bar');if(reviewBar)reviewBar.style.width=`${pct}%`;
      const goalBar=document.getElementById('ve-home-goal-bar');if(goalBar)goalBar.style.width=`${Math.min(done*10,100)}%`;
    }

    let veQuizPage=0,veQuizPageKey='',veQuizPagePending=false;
    function veQuizGoPage(delta, button) {
      const u=getActiveUser(), list=document.getElementById('exercise-questions-list');
      if(!u||veQuizPagePending||!list||(button&&!list.contains(button)))return;
      const length=u.dailyItems?.length||u.dailyQuestionIds?.length||0;
      const target=Math.max(0,Math.min(Math.ceil(length/5)-1,veQuizPage+delta));
      if(target===veQuizPage)return;
      const key=veQuizPageKey, activePage=veQuizPage;
      veQuizPagePending=true;
      if(button){button.disabled=true;button.setAttribute('aria-busy','true');}
      requestAnimationFrame(()=>{
        veQuizPagePending=false;
        const current=getActiveUser();
        if(!current||current.id!==u.id||veQuizPageKey!==key||veQuizPage!==activePage||document.getElementById('tab-quiz')?.classList.contains('hidden')||list.classList.contains('hidden')){
          if(button?.isConnected){button.disabled=false;button.removeAttribute('aria-busy');}
          return;
        }
        veQuizPage=target;
        renderExerciseQuestions(current);
        const head=document.getElementById('exercise-deck-header-card'),first=list.querySelector('[data-ve-legacy-question]');
        const anchor=head?.getClientRects().length?head:first;
        if(anchor){
          anchor.tabIndex=-1;
          anchor.focus({preventScroll:true});
          const reduce=window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
          const distance=Math.abs(anchor.getBoundingClientRect().top);
          anchor.scrollIntoView({block:'start',behavior:reduce||distance>innerHeight*1.5?'instant':'smooth'});
        }
      });
    }
    function veLegacyStudyMath(text) {
      return globalThis.veStudyMathHtml?.(text) || formatSolutionText(text);
    }

    function veLegacyStudySolution(item) {
      const rawFormula=isApplicableField(item.formula)?String(item.formula):'';
      const rawAnswer=String(item.answer??'').trim();
      const formattedAnswer=globalThis.veStudyAnswerText?.(rawAnswer)??rawAnswer;
      const key=text=>String(text??'').replace(/^Formula:\s*/i,'').replace(/\s+/g,'').replace(/\.$/,'');
      const sameAnswer=text=>key(text)===key(rawAnswer)&&Boolean(rawAnswer);
      const work=String(isApplicableField(item.solution)?item.solution:item.steps||'').trim();
      const lines=work.split(/\r?\n/);
      if (lines.length>1 && rawFormula && key(lines[0])===key(rawFormula)) lines.shift();
      // Keep uncommon or explicitly delimited math intact.
      let rendered;
      const substitution=lines.length>0 && globalThis.veStudyFinanceStep?.(lines[0]);
      if(substitution && (lines.length===1 || (lines.length===2 && /^Therefore,\s*/i.test(lines[1]) && sameAnswer(lines[1].replace(/^Therefore,\s*/i,''))))) {
        rendered=(substitution.intro?'<div class="ve-study-step"><span class="ve-study-step-caption">1. Convert the annual rate to a decimal</span>'+escapeHtml(substitution.intro)+'</div>':'')+
          '<div class="ve-study-step"><span class="ve-study-step-caption">'+(substitution.intro?'2. ':'')+'Substitute the values</span>'+substitution.expression+'</div>';
        if (!rawAnswer) rendered+='<div class="ve-study-step">'+escapeHtml(substitution.result)+'</div>';
      } else {
        const last=lines.at(-1);
        if (lines.length>1 && /^(?:Therefore,|Final answer:)\s*/i.test(last) && sameAnswer(last.replace(/^(?:Therefore,|Final answer:)\s*/i,''))) lines.pop();
        const rows=lines.map(line=>globalThis.veStudySubstitution?.(line));
        // Keep original multiline TeX intact unless every step can be independently rendered.
        if(rows.length && rows.every(Boolean)) rendered=rows.map(r=>'<div class="ve-study-step"><span class="ve-study-step-caption">'+escapeHtml(r.label)+'</span>'+r.expression+
          (sameAnswer(r.result)?'':'<span>'+escapeHtml(r.relation+' '+r.result)+'</span>')+'</div>').join('');
        else rendered=formatSolutionText(lines.join('\n'));
      }
      const section=(title,b,cls='')=>'<div class="ve-study-block"><div class="ve-study-label">'+title+'</div><div class="'+cls+'">'+b+'</div></div>';
      return '<div class="ve-study-card">'+
        (rawFormula?section('Formula',veLegacyStudyMath(rawFormula),'ve-study-formula'):'')+
        (isApplicableField(item.shortcut)?section('Shortcut formula',veLegacyStudyMath(item.shortcut),'ve-study-formula'):'')+
        (isApplicableField(item.keypoints)?section('Key point',formatSolutionText(item.keypoints),'ve-study-copy'):'')+
        (rendered?section('Solution',rendered,'ve-study-copy'):'')+
        (isApplicableField(item.calculator)?section('Calculator input',formatCalculatorText(item.calculator),'ve-study-copy'):'')+
        (rawAnswer?'<div class="ve-study-answer"><span>Correct answer</span><strong>'+escapeHtml(formattedAnswer)+'</strong></div>':'')+'</div>';
    }

    function renderExerciseQuestions(user) {
      if(globalThis.veSecureQuiz?.use(user)){globalThis.veSecureQuiz.render();return;}
      const subj = normalizeSubject(user.dailySubject || activeExerciseSubject);
      syncSubjectButtonsUI(subj);
      syncExerciseGateVisibility(user);

      let dailyItems = Array.isArray(user.dailyItems) ? user.dailyItems : [];
      if (!dailyItems.length && Array.isArray(user.workedItems)) {
        const poolMap = new Map(user.workedItems.map(item => [item.id, item]));
        dailyItems = (user.dailyQuestionIds || []).map(id => poolMap.get(id)).filter(Boolean);
      }

      const labelEl = document.getElementById('exercise-level-label');
      if (labelEl) labelEl.textContent = `${veQuizModeLabel(veDeckMode(dailyItems)).toUpperCase()} • ${subj || 'EE'} • ${dailyItems.length || 50} ITEMS`;
      updateExerciseProgressUI(user);

      const list = document.getElementById('exercise-questions-list');
      list.innerHTML = '';

      if (!dailyItems.length) {
        list.innerHTML = `
          <div class="bg-[#112240] border border-[#1E3A5F] rounded-2xl p-6 text-center space-y-2.5">
            <p class="text-xs font-bold text-white">No Exercise Quiz questions loaded yet</p>
            <p class="text-[11px] text-slate-400">Tap below to load the 50-item random PRC review set.</p>
            <button type="button" onclick="reshuffleExerciseQuestions()"
              class="px-3.5 py-2 rounded-xl bg-amber-400 hover:bg-amber-300 text-slate-950 font-bold text-xs transition">
              ⚡ Load 50-Item Random Quiz
            </button>
          </div>
        `;
        return;
      }

      if (dailyItems.length < 50) {
        const shortage = 50 - dailyItems.length;
        list.insertAdjacentHTML('beforeend', `<div class="rounded-xl border border-amber-400/35 bg-amber-400/10 px-3 py-2 text-[11px] text-amber-200">This subject currently has ${dailyItems.length} unique questions available. Add ${shortage} more questions to its question bank to complete a full 50-item set. Questions are not duplicated.</div>`);
      }

      const mix = {solving:dailyItems.filter(i=>classifyExerciseItem(i)==='SOLVING').length,theory:dailyItems.filter(i=>classifyExerciseItem(i)==='THEORY').length};
      const deckMode=veDeckMode(dailyItems);
      const quota=dailyItems[0]?.exerciseQuizQuota || (deckMode==='MIXED'?{solving:40,theory:10}:veQuizQuota(deckMode));
      if (dailyItems.some(i=>i.masteryVersion===1) && (mix.solving !== quota.solving || mix.theory !== quota.theory)) {
        list.insertAdjacentHTML('afterbegin', `<div class="rounded-xl border border-amber-400/35 bg-amber-400/10 px-3 py-2 text-[11px] text-amber-200">Current bank mix: ${mix.solving} solving + ${mix.theory} theoretical. Target: ${quota.solving} solving + ${quota.theory} theory. More eligible questions are needed; no duplicates.</div>`);
      }

      const reviewedSet = new Set(user.dailyReviewedIds || []);
      const savedAnswers = user.dailyAnswers || {};
      const distractorPool = [...dailyItems, ...(user.workedItems || [])];

      const pageKey=String(dailyItems[0]?.id||'');if(pageKey!==veQuizPageKey){veQuizPageKey=pageKey;veQuizPage=0;}
      const pages=Math.max(1,Math.ceil(dailyItems.length/5));veQuizPage=Math.min(veQuizPage,pages-1);
      const pageStart=veQuizPage*5;
      dailyItems.slice(pageStart,pageStart+5).forEach((item, offset) => {const idx=pageStart+offset;
        const badgeColor = item.subject === 'EE' ? 'text-emerald-400 bg-emerald-500/15' :
                           item.subject === 'ESAS' ? 'text-sky-400 bg-sky-500/15' :
                           'text-amber-400 bg-amber-400/15';
        const isDone = reviewedSet.has(item.id) || Boolean(savedAnswers[item.id]);
        const isConceptual = classifyExerciseItem(item)==='THEORY';
        const options = buildChoicesForItem(item, distractorPool);
        const savedPick = savedAnswers[item.id];

        const choicesHtml = options.map((opt, optIdx) => {
          if (isDone) {
            const isPickedThis = savedPick && savedPick.chosenText === opt.text;
            let btnClass = 'w-full text-left px-3 py-2.5 rounded-xl border border-[#1E3A5F]/60 bg-[#0A192F]/50 text-slate-400 text-xs flex items-center justify-between gap-2 opacity-75 cursor-not-allowed';
            let badgeClass = 'choice-badge w-6 h-6 rounded-lg bg-[#112240] border border-[#1E3A5F] text-slate-400 font-mono-code font-bold text-xs flex items-center justify-center shrink-0';
            let statusLabel = '';

            if (opt.isCorrect) {
              btnClass = 'w-full text-left px-3 py-2.5 rounded-xl border border-emerald-400/70 bg-emerald-500/15 text-emerald-200 text-xs font-semibold flex items-center justify-between gap-2 cursor-not-allowed';
              badgeClass = 'choice-badge w-6 h-6 rounded-lg bg-emerald-400 text-slate-950 font-mono-code font-bold text-xs flex items-center justify-center shrink-0';
              statusLabel = '✓ Correct';
            } else if (isPickedThis) {
              btnClass = 'w-full text-left px-3 py-2.5 rounded-xl border border-rose-500/70 bg-rose-500/15 text-rose-200 text-xs font-semibold flex items-center justify-between gap-2 cursor-not-allowed';
              badgeClass = 'choice-badge w-6 h-6 rounded-lg bg-rose-500 text-white font-mono-code font-bold text-xs flex items-center justify-center shrink-0';
              statusLabel = '✕ Your pick';
            }

            return `
              <button type="button" disabled data-letter="${escapeHtml(opt.letter)}" data-text="${escapeHtml(opt.text)}"
                class="${btnClass}">
                <span class="flex items-center gap-2.5 min-w-0">
                  <span class="${badgeClass}">${escapeHtml(opt.letter)}</span>
                  <span class="leading-snug break-words">${escapeHtml(opt.text)}</span>
                </span>
                <span class="choice-status text-[10px] font-mono-code font-bold shrink-0">${statusLabel}</span>
              </button>
            `;
          }

          return `
            <button type="button" data-letter="${escapeHtml(opt.letter)}" data-text="${escapeHtml(opt.text)}"
              onclick="selectExerciseChoice('${escapeHtml(item.id)}', ${idx}, '${escapeHtml(opt.letter)}')"
              class="w-full text-left px-3 py-2.5 rounded-xl border border-[#1E3A5F] bg-[#0A192F] hover:border-amber-400/60 hover:bg-[#162C52] text-slate-200 text-xs transition flex items-center justify-between gap-2">
              <span class="flex items-center gap-2.5 min-w-0">
                <span class="choice-badge w-6 h-6 rounded-lg bg-[#112240] border border-[#1E3A5F] text-amber-400 font-mono-code font-bold text-xs flex items-center justify-center shrink-0">${escapeHtml(opt.letter)}</span>
                <span class="leading-snug break-words">${escapeHtml(opt.text)}</span>
              </span>
              <span class="choice-status text-[10px] font-mono-code font-bold shrink-0"><kbd class="kbd-badge">${optIdx + 1}</kbd></span>
            </button>
          `;
        }).join('');

        const toggleBtnClass = isDone
          ? 'w-full py-2 rounded-xl bg-[#0A192F] hover:bg-[#162C52] border border-[#1E3A5F] text-amber-300 font-bold text-xs transition cursor-pointer'
          : 'w-full py-2 rounded-xl bg-[#0A192F]/60 border border-[#1E3A5F]/60 text-slate-500 font-bold text-xs transition cursor-not-allowed';

        const toggleBtnLabel = isDone
          ? 'Hide Answer & Breakdown ▲'
          : '🔒 Pick an answer first to view solution';

        const card = document.createElement('div');
        card.setAttribute('data-ve-legacy-question', String(idx + 1));
        card.className = 'bg-[#112240] border border-[#1E3A5F] rounded-2xl p-4 space-y-3';
        card.innerHTML = `
          <div class="flex items-center justify-between gap-2 flex-wrap">
            <div class="flex items-center gap-1.5 flex-wrap">
              <span class="text-[10px] font-mono-code font-bold px-2 py-0.5 rounded bg-amber-400 text-slate-950">Q${idx + 1}</span>
              <span class="text-[9px] font-bold uppercase px-2 py-0.5 rounded ${badgeColor}">${escapeHtml(item.subject)}</span>
              <span class="text-[9px] font-bold uppercase px-2 py-0.5 rounded bg-[#0A192F] text-slate-300 border border-[#1E3A5F]">${isConceptual ? 'Theoretical' : 'Solving'}</span>
              ${item.topic ? `<span class="text-[9px] font-mono-code text-slate-400">${escapeHtml(item.topic)}</span>` : ''}
            </div>
            <span class="text-[10px] font-mono-code font-bold ${isDone ? 'text-emerald-400' : 'text-slate-400'}">
              ${isDone ? '✓ Answered' : 'Pick A–D'}
            </span>
          </div>

          <p class="ve-saved-question text-xs text-white font-semibold leading-relaxed">${formatQuestionInline(item.question)}</p>
          ${Array.isArray(item.vaultFormulaTitles) && item.vaultFormulaTitles.length ? '<p class="text-[10px] text-sky-300">Related Vault formula: '+escapeHtml(item.vaultFormulaTitles.join(' • '))+' · '+escapeHtml(item.methodMatchKind==='formula-overlap'?'Formula overlap':'Possible topic match')+'</p>' : ''}

          <div id="exercise-choices-${idx}" class="space-y-2">
            ${choicesHtml}
          </div>

          <div id="exercise-feedback-${idx}" class="hidden"></div>

          <button type="button" id="exercise-toggle-btn-${idx}" ${isDone ? '' : 'disabled'}
            onclick="toggleExerciseAnswer('${escapeHtml(item.id)}', ${idx})"
            class="${toggleBtnClass}">
            ${toggleBtnLabel}
          </button>

          <div id="exercise-detail-${idx}" class="${isDone ? '' : 'hidden'}">
            ${isDone ? veLegacyStudySolution(item) : ''}
          </div>
          ${item.sourceStatus && isConceptual ? `<p class="text-[10px] text-slate-400">${escapeHtml(item.note || '')}</p>` : ''}
        `;
        list.appendChild(card);
      });

      const nav=document.createElement('div');nav.className='ve-quiz-pager py-3';nav.setAttribute('role','navigation');nav.setAttribute('aria-label','Quiz pages');for(const [label,delta,disabled] of [['Previous',-1,veQuizPage===0],['Next',1,veQuizPage===pages-1]]){const b=document.createElement('button');b.type='button';b.textContent=label;b.className='rounded-lg border border-slate-500 px-3 py-2 text-sm';b.disabled=disabled;b.addEventListener('click',e=>veQuizGoPage(delta,e.currentTarget));nav.append(b);if(delta===-1){const p=document.createElement('select');p.className='ve-quiz-page-select';p.setAttribute('aria-label','Jump to quiz page');for(let i=0;i<pages;i++){const o=document.createElement('option');o.value=String(i);o.textContent='Page '+(i+1)+' / '+pages;p.append(o);}p.value=String(veQuizPage);p.addEventListener('change',e=>veQuizGoPage(Number(p.value)-veQuizPage,e.currentTarget));nav.append(p);}}list.append(nav);
      typesetMath(list);
    }

    function formatFormulaForVault(rawFormula = '') {
      const trimmed = String(rawFormula || '').trim();
      if (!trimmed) return '';
      if (/^\$\$[\s\S]*\$\$$/.test(trimmed) || /^\\\[[\s\S]*\\\]$/.test(trimmed)) {
        return trimmed;
      }
      if (/^\\\(.*\\\)$/.test(trimmed)) {
        return `$$${trimmed.slice(2, -2).trim()}$$`;
      }
      return `$$${trimmed}$$`;
    }

    function extractFormulaFromDraft(draft) {
      if (isApplicableField(draft.formula)) {
        return formatFormulaForVault(draft.formula);
      }
      const stepsStr = String(draft.steps || '');
      const mathBlockMatch = stepsStr.match(/\$\$[\s\S]*?\$\$|\\\[[\s\S]*?\\\]/);
      if (mathBlockMatch && isApplicableField(mathBlockMatch[0])) {
        return formatFormulaForVault(mathBlockMatch[0]);
      }
      const eqLine = stepsStr
        .split(/\r?\n/)
        .map(line => line.trim())
        .find(line => /^[A-Za-z0-9_\\]+(?:\s*\([^)]*\))?\s*=\s*[^=\n]+$/.test(line.replace(/^\d+\.\s*/, '')));
      if (eqLine) {
        return formatFormulaForVault(eqLine.replace(/^\d+\.\s*/, ''));
      }
      return '';
    }

    function buildFormulaTitleFromDraft(draft) {
      const cleanQ = String(draft.question || '')
        .replace(/^\s*(?:q\s*\d+|question\s*\d+|\d+)\s*[:.)-]\s*/i, '')
        .replace(/\s+/g, ' ')
        .trim();
      if (!cleanQ) return `${draft.subject} Uploaded Formula`;
      const shortTitle = cleanQ.length > 68 ? `${cleanQ.slice(0, 65).trim()}...` : cleanQ;
      return `Uploaded: ${shortTitle}`;
    }

    function normalizeFormulaKey(formula = '') {
      return formatFormulaForVault(formula)
        .replace(/\$\$|\\\[|\\\]|\\\(|\\\)/g, '')
        .replace(/\\(?:text|mathrm|mathbf|mathit|left|right|quad|qquad|,|;|:|!)\b/g, '')
        .replace(/[{}\s]/g, '')
        .toLowerCase();
    }

    function extractFormulaSubKeys(formula = '') {
      const base = formatFormulaForVault(formula)
        .replace(/\$\$|\\\[|\\\]|\\\(|\\\)/g, '')
        .replace(/\\(?:text|mathrm|mathbf|mathit|left|right|quad|qquad|,|;|:|!)\b/g, '');

      const parts = base
        .split(/,|;|\n/)
        .map(part => part.replace(/[{}\s]/g, '').toLowerCase())
        .filter(part => part.includes('=') && part.length >= 4);

      const fullKey = normalizeFormulaKey(formula);
      if (fullKey) parts.push(fullKey);
      return Array.from(new Set(parts));
    }

    function isDuplicateFormula(candidateFormula, existingFormulaKeys) {
      const candidateKeys = extractFormulaSubKeys(candidateFormula);
      if (!candidateKeys.length) return true;
      return candidateKeys.some(k => existingFormulaKeys.has(k));
    }

    // Uploaded solutions are saved as worked guides, not inserted into the curated formula bank.
    function addScannedFormulasToUserList(user,newDrafts) {
      return {added:0,skippedDuplicate:Array.isArray(newDrafts)?newDrafts.filter(d=>veMethodMatch(d).titles.length>0).length:0};
    }

    // A match is a study reference, never proof of equivalence or correctness.
    function veMethodKeys(value) {
      return String(value||'').replace(/\$\$|\\\[|\\\]|\\\(|\\\)/g,'')
        .split(/\\(?:qquad|quad)\b|[;\n,]/)
        .map(x=>x.replace(/\\(?:left|right)\b/g,'').replace(/\s+/g,'').trim())
        .filter(x=>x.length>=5&&/(?:=|\\geq|\\leq|≥|≤)/.test(x));
    }
    function veMethodWords(value) {
      const stop=new Set('what which where when how much many find calculate determine compute given the a an of in to for is are was with at on by from and or has have if its it be value using use following equal total will can per answer question'.split(' '));
      return new Set(String(value||'').split(/(?:^|\n)\s*A[.)]\s+/i)[0].toLowerCase().replace(/\b\d+(?:\.\d+)?\b/g,' ').replace(/[^a-z]+/g,' ').split(/\s+/).filter(w=>w.length>=3&&!stop.has(w)));
    }
    function veMethodMatch(draft, library=veVaultData) {
      const keys=new Set(veMethodKeys(draft.formula)), q=veMethodWords(draft.question);
      const entries=library.filter(e=>e.type==='FORMULA');
      const ranked=entries.map(e=>{
        const eq=veMethodKeys(e.formula).filter(k=>keys.has(k)).length;
        const title=veMethodWords(e.title), hits=[...title].filter(k=>q.has(k)).length;
        return {title:e.title,score:eq*100+hits*3,eq,hits};
      }).filter(x=>x.eq>0||x.hits>=3).sort((a,b)=>b.score-a.score);
      if(!ranked.length)return {titles:[],kind:'unmatched'};
      const exact=ranked.filter(x=>x.eq>0).slice(0,4);
      if(exact.length)return {titles:exact.map(x=>x.title),kind:'formula-overlap'};
      if(ranked.length>1&&ranked[0].score===ranked[1].score)return {titles:[],kind:'unmatched'};
      return {titles:[ranked[0].title],kind:'possible-topic-match'};
    }
    function vePriorMethodHints(questions,user,library=veVaultData) {
      const allow=new Set(library.filter(e=>e.type==='FORMULA').map(e=>e.title));
      const out=new Set();
      const saved=(user?.workedItems||[]).filter(x=>!x.reviewRequired&&x.methodMatchKind==='formula-overlap'&&Array.isArray(x.vaultFormulaTitles)).slice(0,300);
      for(const question of questions.slice(0,20)){
        const a=veMethodWords(question);if(a.size<4)continue;
        const ranked=saved.map(x=>{const b=veMethodWords(x.question),n=[...a].filter(k=>b.has(k)).length;return {x,n,score:n/(new Set([...a,...b]).size||1)};}).filter(x=>x.n>=4&&x.score>=0.65).sort((a,b)=>b.score-a.score);
        for(const {x} of ranked.slice(0,2))for(const t of x.vaultFormulaTitles)if(allow.has(t))out.add(t);
      }
      return [...out].slice(0,6);
    }
    function veFormulaApplicationsHtml(item,user) {
      const related=(user?.workedItems||[]).filter(x=>Array.isArray(x.vaultFormulaTitles)&&x.vaultFormulaTitles.includes(item.title));
      if(!related.length)return '';
      return '<details class="rounded-lg border border-sky-400/25 p-2 text-[11px] text-slate-300"><summary class="cursor-pointer text-sky-300">Your related worked problems ('+related.length+')</summary><p class="mt-1">Personal study examples, not verified answer keys. Recalculate for new givens.</p>'+related.slice(0,5).map(x=>'<details class="mt-2 border-t border-slate-700 pt-2"><summary class="cursor-pointer">'+escapeHtml(String(x.question||'').slice(0,200))+'</summary><p class="mt-1 whitespace-pre-wrap">'+escapeHtml(String(x.steps||x.keypoints||'').slice(0,2000))+'</p></details>').join('')+'</details>';
    }

    async function autoSaveDraftsToWorkedGuides(drafts) {
      if (!Array.isArray(drafts) || !drafts.length) return 0;
      const activeUser = getActiveUser();
      if (!activeUser) return 0;

      const storedUser = await touchActiveDay(activeUser);
      if (currentAuthUser?.id !== activeUser.id || storedUser?.id !== activeUser.id) return 0;
      const existingItems = storedUser.workedItems || [];

      const existingNormalizedSet = new Set(
        existingItems.map(item => normalizeQuestionText(item.question)).filter(Boolean)
      );

      const exactQuestionKey = text => String(text || '').trim().replace(/^\s*(?:q\s*\d+|question\s*\d+|\d+)\s*[:.)-]\s*/i, '').replace(/\s+/g, ' ').trim();
      const exactSet = new Set(existingItems.map(item => exactQuestionKey(item.question)));
      const newUniqueItems = [];
      drafts.forEach(draft => {
        if (currentBatchSavedIds.has(draft.id)) return;
        const q = String(draft.question || '').trim();
        const fromBatch = /^w_\d+_[a-z0-9]+_p\d+q\d+$/.test(draft.id);
        const duplicate = fromBatch ? exactSet.has(exactQuestionKey(q)) : isDuplicateQuestion(q, existingNormalizedSet, existingItems);
        if (q && !duplicate && !draft.quickOnly && !draft.reviewRequired && !/^(cannot determine|insufficient data|unreadable|no correct option|no matching|review required)/i.test(draft.answer || "")) {
          exactSet.add(exactQuestionKey(q));
          existingNormalizedSet.add(normalizeQuestionText(q));
          currentBatchSavedIds.add(draft.id);
          const {quickOnly,previousQuickAnswer,veOpen,...storedDraft}=draft;
          const match=veMethodMatch(storedDraft);
          newUniqueItems.push({ ...storedDraft, unverified: !draft.calculationChecked, vaultFormulaTitles:match.titles, methodMatchKind:match.kind });
        }
      });

      if (newUniqueItems.length > 0) {

        storedUser.workedItems = [...newUniqueItems, ...existingItems];
        await persistUserProfile(storedUser);
        const latest = currentUserProfile || storedUser;
        renderWorkedSolutions(latest);
        renderExerciseQuestions(latest);
        filterVault();


      }

      return newUniqueItems.length;
    }

    function openEditWorkedGuide(guideId) {
      const user = getActiveUser();
      if (!user || !Array.isArray(user.workedItems)) return;

      const item = user.workedItems.find(i => i.id === guideId);
      if (!item) return;

      document.getElementById('edit-guide-id').value = item.id;
      document.getElementById('edit-guide-subject').value = ['EE', 'ESAS', 'MATH'].includes(item.subject) ? item.subject : 'EE';
      document.getElementById('edit-guide-answer').value = item.answer || '';
      document.getElementById('edit-guide-question').value = item.question || '';
      document.getElementById('edit-guide-keypoints').value = item.keypoints || '';
      document.getElementById('edit-guide-formula').value = item.formula || '';
      document.getElementById('edit-guide-calculator').value = item.calculator || '';
      document.getElementById('edit-guide-steps').value = item.steps || '';

      document.getElementById('edit-guide-modal').classList.remove('hidden');
    }

    function closeEditGuideModal() {
      const modal = document.getElementById('edit-guide-modal');
      if (modal) modal.classList.add('hidden');
      const form = document.getElementById('edit-guide-form');
      if (form) form.reset();
    }

    async function handleSaveEditedGuide(event) {
      if (event) event.preventDefault();
      const user = getActiveUser();
      if (!user || !Array.isArray(user.workedItems)) return;

      const id = document.getElementById('edit-guide-id').value;
      const subject = document.getElementById('edit-guide-subject').value;
      const answer = document.getElementById('edit-guide-answer').value.trim();
      const question = document.getElementById('edit-guide-question').value.trim();
      const keypoints = document.getElementById('edit-guide-keypoints').value.trim();
      const formula = document.getElementById('edit-guide-formula').value.trim();
      const calculator = document.getElementById('edit-guide-calculator').value.trim();
      const steps = document.getElementById('edit-guide-steps').value.trim();

      if (!question || !answer || !steps) {
        showToast('Question, Answer, and Steps are required');
        return;
      }

      let found = false;
      user.workedItems = user.workedItems.map(item => {
        if (item.id !== id) return item;
        found = true;
        return {
          ...item,
          subject: ['EE', 'ESAS', 'MATH'].includes(subject) ? subject : 'EE',
          question,
          answer,
          keypoints,
          formula: isApplicableField(formula) ? formula : '',
          calculator: isApplicableField(calculator) ? calculator : '',
          steps,
          unverified: true,
          vaultFormulaTitles: [],
          methodMatchKind: 'edited-needs-review'
        };
      });

      if (!found) {
        closeEditGuideModal();
        return;
      }

      delete exerciseSessionChoicesCache[id];

      closeEditGuideModal();
      renderWorkedSolutions(user);
      renderExerciseQuestions(user);
      await persistUserProfile(user);
      showToast('Worked Guide updated!');
    }

    function isApplicableField(val) {
      const cleaned = String(val || '').trim();
      return cleaned.length > 0 && !/^(n\/a|none|not applicable|no formula|no calculation)\.?$/i.test(cleaned);
    }

    function cleanTheoryTextNode(text = "") {
      return String(text)
        .replace(/\r?\n+\s*([).])/g, "$1")
        .replace(/\(\s*([A-Za-z0-9_]+)\s*\)/g, "($1)")
        .replace(/(\d)\s*[×x]\s*(\d)/g, "$1 × $2");
    }

    function cleanTheoryFormatting(rootElement) {
      if (!rootElement) return;
      const walker = document.createTreeWalker(rootElement, NodeFilter.SHOW_TEXT, {
        acceptNode(node) {
          const parent = node.parentElement;
          if (!parent) return NodeFilter.FILTER_REJECT;
          if (parent.closest("script, style, textarea, input, select, code, pre, mjx-container, .no-theory-clean, .tex2jax_ignore")) {
            return NodeFilter.FILTER_REJECT;
          }
          return node.nodeValue && node.nodeValue.trim()
            ? NodeFilter.FILTER_ACCEPT
            : NodeFilter.FILTER_SKIP;
        }
      });

      const nodes = [];
      let current;
      while ((current = walker.nextNode())) {
        nodes.push(current);
      }
      for (const textNode of nodes) {
        const normalized = normalizeEngineeringMath(textNode.nodeValue);
        if (normalized !== textNode.nodeValue) textNode.nodeValue = normalized;
      }
    }

    // Coalesce duplicate/overlapping render requests, and serialize MathJax work.
    function createMathRenderScheduler({schedule, ready, normalize, render, warn}) {
      const pending = new Set();
      let scheduled = false, running = false;
      function enqueue(root) {
        if (!root?.isConnected) return;
        pending.add(root);
        kick();
      }
      function kick() {
        if (scheduled || running || !pending.size) return;
        scheduled = true;
        schedule(flush);
      }
      async function flush() {
        scheduled = false;
        running = true;
        try {
          const candidates = [...pending].filter(root => root.isConnected);
          pending.clear();
          const roots = candidates.filter(root => !candidates.some(other => other !== root && other.contains(root)));
          for (const root of roots) normalize(root);
          if (!roots.length || !await ready()) return;
          const connected = roots.filter(root => root.isConnected);
          if (connected.length) await render(connected);
        } catch (err) {
          warn(err);
        } finally {
          running = false;
          kick();
        }
      }
      return enqueue;
    }

    function veMathReady() {
      const startup = window.MathJax?.startup?.promise;
      if (startup) return Promise.resolve(startup).then(() => typeof window.MathJax?.typesetPromise === 'function');
      if (typeof window.MathJax?.typesetPromise === 'function') return Promise.resolve(true);
      const script = document.getElementById('MathJax-script');
      if (!script) return Promise.resolve(false);
      return new Promise((resolve, reject) => {
        let timer;
        const finish = (loaded) => {
          clearTimeout(timer);
          script.removeEventListener('load', onLoad);
          script.removeEventListener('error', onError);
          if (!loaded) { resolve(false); return; }
          Promise.resolve(window.MathJax?.startup?.promise).then(
            () => resolve(typeof window.MathJax?.typesetPromise === 'function'), reject);
        };
        const onLoad = () => finish(true), onError = () => finish(false);
        script.addEventListener('load', onLoad, {once:true});
        script.addEventListener('error', onError, {once:true});
        timer = setTimeout(() => finish(false), 15000);
      });
    }
    const veQueueMath = createMathRenderScheduler({
      schedule: callback => setTimeout(callback, 0),
      ready: veMathReady,
      normalize: cleanTheoryFormatting,
      render: roots => window.MathJax.typesetPromise(roots),
      warn: err => console.warn('Math rendering:', err?.message || err)
    });
    function typesetMath(element) {
      veQueueMath(element || document.body);
    }

    function openScannerDirectly() {
      if(!veCanScan()){showToast('Scan is temporarily under maintenance.');return;}
      switchTab('guide');
      setGuideSubView('scan');
    }

    const prcExamMeta = {
      '2027-04-26T08:00:00+08:00': {
        label: 'PRC APRIL 26–27, 2027 REE EXAM',
        filing: 'LERIS Filing: Jan 26 – Mar 29, 2027 • Day 1 Starts 8:00 AM PHT'
      },
      '2027-09-03T08:00:00+08:00': {
        label: 'PRC SEPTEMBER 3–4, 2027 REE EXAM',
        filing: 'LERIS Filing: Jun 4 – Aug 4, 2027 • Day 1 Starts 8:00 AM PHT'
      }
    };

    function updateTargetExam() {
      const sel = document.getElementById('exam-schedule-select');
      const meta = prcExamMeta[sel.value];
      if (meta) {
        document.getElementById('batch-badge').textContent = meta.label;
        document.getElementById('filing-info').textContent = meta.filing;
      }
      refreshPrcCountdown();
    }

    function refreshPrcCountdown() {
      const home = document.getElementById('tab-home');
      const shell = document.getElementById('main-app-shell');
      if (document.hidden || !home || home.classList.contains('hidden') || shell?.classList.contains('hidden')) return;
      const sel = document.getElementById('exam-schedule-select');
      if (!sel) return;
      const targetMs = new Date(sel.value).getTime();
      const diffMs = Math.max(0, targetMs - Date.now());
      const totalSecs = Math.floor(diffMs / 1000);

      const d = Math.floor(totalSecs / 86400);
      const h = Math.floor((totalSecs % 86400) / 3600);
      const m = Math.floor((totalSecs % 3600) / 60);
      const s = totalSecs % 60;

      for (const [id, value] of [['cd-days', String(d)], ['cd-hours', String(h).padStart(2, '0')], ['cd-mins', String(m).padStart(2, '0')], ['cd-secs', String(s).padStart(2, '0')]]) {
        const node = document.getElementById(id);
        if (node && node.textContent !== value) node.textContent = value;
      }
    }
    setInterval(refreshPrcCountdown, 1000);
    document.addEventListener('visibilitychange', refreshPrcCountdown);

    function fileToBase64(file, maxWidth = 1500, quality = 0.82) {
      return new Promise((resolve, reject) => {
        const img = new Image();
        const objectUrl = URL.createObjectURL(file);

        img.onload = () => {
          URL.revokeObjectURL(objectUrl);
          let { width, height } = img;
          const scale = Math.min(1, 2200 / Math.max(width, height), maxWidth / width);
          width = Math.max(1, Math.round(width * scale));
          height = Math.max(1, Math.round(height * scale));

          const canvas = document.createElement('canvas');
          canvas.width = width;
          canvas.height = height;
          const ctx = canvas.getContext('2d');
          ctx.fillStyle = "#ffffff";
          ctx.fillRect(0, 0, width, height);
          ctx.drawImage(img, 0, 0, width, height);

          const dataUrl = canvas.toDataURL('image/jpeg', quality);
          resolve({
            base64: dataUrl.split(',')[1],
            mimeType: 'image/jpeg'
          });
        };

        img.onerror = () => {
          URL.revokeObjectURL(objectUrl);
          reject(new Error('Could not load selected image.'));
        };

        img.src = objectUrl;
      });
    }

    const CALCULATOR_MODELS = new Set(["auto","Canon F-789SGA"]);
    function normalizeCalculatorModel(value) {
      return CALCULATOR_MODELS.has(value) ? value : 'auto';
    }
    async function saveCalculatorPreference() {
      const select = document.getElementById('calculator-model');
      const status = document.getElementById('calculator-pref-status');
      if (!currentAuthUser || !supabaseClient?.auth) return;
      const userId = currentAuthUser.id;
      const previous = normalizeCalculatorModel(currentAuthUser.user_metadata?.calculator_model);
      const model = normalizeCalculatorModel(select.value);
      select.disabled = true;
      status.textContent = 'Saving preference…';
      try {
        const { data, error } = await supabaseClient.auth.updateUser({ data: { calculator_model: model } });
        if (error) throw error;
        if (currentAuthUser?.id !== userId) return;
        currentAuthUser = data.user;
        status.textContent = 'Saved to your account.';
      } catch (error) {
        if (currentAuthUser?.id !== userId) return;
        select.value = previous;
        status.textContent = 'Could not save preference. Please retry.';
      } finally { select.disabled = false; }
    }

    // Backend owns model fallback; avoid duplicate paid requests.
    async function callSolveApi(payload) {
      await globalThis.veEnsureVault();
      if(!veCanScan())throw Error('Scan is temporarily under maintenance.');
      const headers = { 'Content-Type': 'application/json' };
      let calculatorModel = 'auto';
      if (supabaseClient?.auth) {
        const { data: { session } } = await supabaseClient.auth.getSession();
        if (session?.access_token) headers.Authorization = `Bearer ${session.access_token}`;
        calculatorModel = normalizeCalculatorModel(session?.user?.user_metadata?.calculator_model);
      }
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), 65000);
      const notice = payload.operation ? null : setTimeout(() => showToast('Still processing. The server may switch to an alternate AI model.'), 18000);
      try {
        veHybridStat('apiRequests');if(payload.operation==='extract')veHybridStat('apiExtract');
        const response = await fetch('/api/solve', {
          method: 'POST', headers, body: JSON.stringify({ ...payload, ownerMethodBank: !!currentAuthUser?.id && veAccountRole==='owner', calculatorModel, ...(payload.operation==='extract'?{}:{methodHints:vePriorMethodHints(Array.isArray(payload.batchQuestions)?payload.batchQuestions.map(q=>q.question):[payload.textPrompt||''],getActiveUser())}) }), signal: controller.signal
        });
        const raw = await response.text();
        let data;
        try { data = JSON.parse(raw); } catch {
          const err = new Error(`Invalid server response (HTTP ${response.status}).`); err.status = response.ok ? 502 : response.status; throw err;
        }
        if (!response.ok) {
          const err = new Error(data.error || data.message || `HTTP ${response.status}`);
          err.status = response.status; err.attempts = data.attempts || []; err.retryAfterSeconds = data.retryAfterSeconds || 0; throw err;
        }
        if(data.model==='local-calculation' && Array.isArray(data.attempts) && !data.attempts.length)veHybridStat('apiLocal');
        return data;
      } catch (error) {
        if (error.name === 'AbortError') { const e = new Error('Request timed out.'); e.status = 504; throw e; }
        throw error;
      } finally { clearTimeout(timer); clearTimeout(notice); }
    }

    function orderSelectedFiles(fileList) {
      const arr = Array.from(fileList || []);
      if (arr.length <= 1) return arr;

      // Sort naturally by filename if they share a numbered sequence (e.g., IMG_001, IMG_002 or 1.jpg, 2.jpg);
      // otherwise preserve the exact order picked by the user (index 0 = first photo).
      const hasNumericNames = arr.every(f => /\d+/.test(f.name));
      if (hasNumericNames) {
        return arr
          .map((file, idx) => ({ file, idx }))
          .sort((a, b) => {
            const cmp = a.file.name.localeCompare(b.file.name, undefined, { numeric: true, sensitivity: 'base' });
            return cmp !== 0 ? cmp : a.idx - b.idx;
          })
          .map(entry => entry.file);
      }
      return arr;
    }

    let veMode = 'quick';
    let veDetailBusy = false;
    let veQuickContext = new Map();
    let veResults = [];
    let veAutoRetryTimer = null;
    let veRetryCount = 0;
    function veSetMode(mode) {
      if (scanBatchInProgress || textSolveInProgress || veDetailBusy || retryScanWork) { showToast('Finish or clear the current scan before switching modes.'); return; }
      veMode = mode === 'detail' ? 'detail' : 'quick';
      for (const m of ['quick','detail']) {
        const button = document.getElementById('ve-mode-'+m);
        button.setAttribute('aria-pressed', String(m === veMode));
        button.classList.toggle('border-amber-400', m === veMode && m === 'quick');
        button.classList.toggle('border-sky-400', m === veMode && m === 'detail');
        button.classList.toggle('border-[#1E3A5F]', m !== veMode);
      }
    }
    function veClearRetry() { clearInterval(veAutoRetryTimer); veAutoRetryTimer = null; }
    function veScheduleRetry() {
      veClearRetry();
      if (!retryScanWork || veRetryCount >= 2) return;
      const owner = currentAuthUser?.id;
      veAutoRetryTimer = setInterval(() => {
        if (!retryScanWork || currentAuthUser?.id !== owner) { veClearRetry(); return; }
        const left = Math.max(0, Math.ceil((scanCooldownUntil-Date.now())/1000));
        const btn = document.getElementById('scan-retry-btn');
        btn.textContent = left ? `Retry remaining automatically in ${left}s` : 'Retry remaining questions / photos';
        if (!left && !scanBatchInProgress && !textSolveInProgress && !veDetailBusy) {
          veClearRetry(); veRetryCount++; retryPendingScan();
        }
      },1000);
    }
    function veCooldown(error) { return Math.max(30, Number(error.retryAfterSeconds) || 60)*1000; }
    // Expand only choices that can be unambiguously recovered from the original transcription.

    function veScanChoices(q){
 q=String(q||'');const marks=[...q.matchAll(/(?:^|\s)([A-D])[.)]\s*/g)];
 const candidates=marks.filter(m=>m[1]==='A').map(a=>marks.slice(marks.indexOf(a))).filter(m=>m.length===4&&m.map(x=>x[1]).join('')==='ABCD');
 if(candidates.length!==1)return [];
 const m=candidates[0];return m.map((x,i)=>({letter:x[1],text:q.slice(x.index+x[0].length,m[i+1]?.index??q.length).trim()})).filter(x=>x.text);
}
function veScanNorm(v){return String(v||'').normalize('NFC').replace(/μ/g,'µ').replace(/[−–]/g,'-').replace(/\s+/g,' ').trim().replace(/\.$/,'');}
function veScanEqual(a,b){return veScanNorm(a)===veScanNorm(b);}
function veChoiceConflict(question,answer){
 const c=veScanChoices(question),raw=String(answer||'').trim();
 if(c.length!==4)return /(?:^|\s)[A-D][.)]/.test(question);
 if(new Set(c.map(x=>veScanNorm(x.text))).size!==4)return true;
 const m=raw.match(/^([A-D])(?:[.)]\s*|\s+)(.+)$/s);
 return !m||!veScanEqual(c.find(x=>x.letter===m[1])?.text,m[2].replace(/\s+\(calculated [^\n]+\)$/i,''));
}
function veAnswerIdentity(question,answer){
 const raw=String(answer||'').trim(),c=veScanChoices(question),m=raw.match(/^([A-D])(?:[.)]\s*|\s+)(.+)$/s);
 const value=m?m[2].replace(/\s+\(calculated [^\n]+\)$/i,''):raw;
 const hits=c.filter(x=>veScanEqual(x.text,value));
 if(hits.length===1&&(!m||hits[0].letter===m[1]))return {display:hits[0].letter+'. '+hits[0].text,key:'choice:'+hits[0].letter};
 return {display:raw,key:veScanNorm(raw)};
}
function veAnswersAgree(question,a,b) {
      return veAnswerIdentity(question,a).key===veAnswerIdentity(question,b).key;
    }
    async function veReadOriginalChoice(context) {
      if (!context?.originalImage) throw new Error('Original photo unavailable. Upload a cropped photo.');
      const number=getScannedQuestionNumber({question:context.question});
      if(number===null) throw new Error('Printed question number unavailable. Upload a cropped photo.');
      const image=context.originalImage;
      const data=await callSolveApi({operation:'extract',targetQuestionNumber:number,imageBase64:image.base64,mimeType:image.mimeType,preferFallback:true});
      const q=data.questions?.find(x=>getScannedQuestionNumber(x)===number&&x.scanStatus==='OK');
      if(!q) throw new Error('Unable to verify the original choices. Upload a clearer crop.');
      return q;
    }
    async function veRecheckChoice(id) {
      if(!veCanScan()){showToast('Scan is temporarily under maintenance.');return;}
      if(scanBatchInProgress||textSolveInProgress||veDetailBusy) return showToast('Finish the active request first.');
      const context=veQuickContext.get(id), entry=veResults.find(x=>x.draftId===id);
      if(!context||!entry||context.owner!==currentAuthUser?.id)return;
      veDetailBusy=true;
      try {
        const q=await veReadOriginalChoice(context);
        if(context.owner!==currentAuthUser?.id)return;
        // Ask the user to compare the new literal transcription before accepting it.
        if(!window.confirm('Compare with original photo before accepting:\n\n'+q.question+'\n\nUse this transcription?'))return;
        const data=await callSolveApi({operation:'batch',quickAnswer:true,batchQuestions:[{id:'recheck1',question:q.question,needsImage:q.needsImage!==false}],...(q.needsImage!==false?{imageBase64:context.originalImage.base64,mimeType:context.originalImage.mimeType}:{})});
        if(context.owner!==currentAuthUser?.id)return;
        const item=data.problems?.find(x=>x.batchId==='recheck1'); if(!item)throw new Error('No answer returned. Retry.');
        context.question=q.question;context.image=q.needsImage!==false?context.originalImage:null;
        const updated={...entry,...item,localSolver:false,cacheHit:false,question:q.question,quickOnly:true,previousQuickAnswer:'',veOpen:false};
        await renderAutoResultCards(veResults.map(x=>x.draftId===id?updated:x),{save:false,preserveReveal:true});
      }catch(e){showToast(e.message||'Re-read failed.');}finally{veDetailBusy=false;}
    }
    async function veOpenSolution(id) {
      if(!veCanScan()){showToast('Scan is temporarily under maintenance.');return;}
      if (scanBatchInProgress || textSolveInProgress || veDetailBusy) { showToast('Answers are still arriving. Open this solution after the active request finishes.'); return; }
      const entry = veResults.find(x => x.draftId === id);
      const context = veQuickContext.get(id);
      if (!entry || !entry.quickOnly || !context || context.owner !== currentAuthUser?.id) return;
      const reusable=(entry.localSolver===true||entry.calculationChecked===true)&&!!entry.steps&&!entry.reviewRequired;
      if(!reusable && Date.now()<scanCooldownUntil){showToast(`AI cooldown: ${Math.ceil((scanCooldownUntil-Date.now())/1000)}s remaining.`);return;}
      veDetailBusy = true;
      const button = document.getElementById('ve-detail-'+id);
      let noticeTimer;
      if (button) {button.disabled=true;button.textContent=reusable?'Opening…':'Solving…';}
      try {
        if(reusable) {
          veHybridStat('detailAvoided');
          const updated={...entry,quickOnly:false,veOpen:true};
          await renderAutoResultCards(veResults.map(x=>x.draftId===id?updated:x),{save:false,preserveReveal:true});return;
        }
        noticeTimer=setTimeout(()=>{if(button?.isConnected)button.textContent='Checking…';},8000);
        const payload = {operation:'batch', batchQuestions:[{id:'detail1', question:context.question, needsImage:!!context.image}], verifyAccuracy:true, fastDetail:veCanUseEngineering()};
        if (context.image) {payload.imageBase64=context.image.base64;payload.mimeType=context.image.mimeType;}
        const data = await callSolveApi(payload);
        if (context.owner !== currentAuthUser?.id) return;
        const item = data.problems?.find(x => x.batchId === 'detail1');
        if (!item || !item.steps || !item.answer) throw new Error('No complete solution returned. Try again.');
        const updated = {...entry,...item, draftId:id, question:context.question, quickOnly:false, veOpen:true, previousQuickAnswer:entry.answer, reviewRequired:!!item.reviewRequired || (!veAnswersAgree(context.question,entry.answer,item.answer) && !item.calculationChecked)};
        const all = veResults.map(x=>x.draftId===id?updated:x);
        await renderAutoResultCards(all,{save:false,preserveReveal:true});
      } catch(error) {
        if (scanShouldPause(error)) scanCooldownUntil=Date.now()+veCooldown(error);
        showToast(error.message || 'Solution unavailable. Retry later.');
      } finally {clearTimeout(noticeTimer);veDetailBusy=false; if(button && button.isConnected){button.disabled=false;button.textContent='Solution';}}
    }
    async function veSaveDetail(id) {
      if(!veCanScan()){showToast('Scan is temporarily under maintenance.');return;}
      if (veDetailBusy || scanBatchInProgress || textSolveInProgress) {showToast('Finish the current request first.'); return;}
      const context=veQuickContext.get(id);
      if (!context || context.owner !== currentAuthUser?.id) return;
      const draft=lastSolvedDrafts.find(x=>x.id===id && !x.quickOnly);
      if (!draft || draft.reviewRequired || !draft.steps || /^(cannot determine|insufficient data|unreadable)/i.test(draft.answer)) {showToast('Incomplete or ambiguous answer cannot be saved.');return;}
      veDetailBusy=true;
      try {const n=await autoSaveDraftsToWorkedGuides([draft]);showToast(n?'Saved to Worked Guides':'Already saved or unavailable');} catch(e){showToast(e.message||'Save failed');} finally {veDetailBusy=false;}
    }

    // One timer per account and run. Scan includes retry and cooldown waits;
    // text solve retains active processing time.
    let veSolveClock=null,veSolveClockInterval=null,veClockRoleRefresh=null;
    function veSolveClockAllowed(kind=veSolveClock?.kind){return veCanScan();}
    function veSolveClockClear(){
      clearInterval(veSolveClockInterval);veSolveClockInterval=null;veSolveClock=null;
      document.getElementById('ve-solve-clock')?.remove();
    }
    function veSolveClockPaint(){
      if(veClockRoleRefresh&&veClockRoleRefresh===currentAuthUser?.id&&veSolveClock?.owner===veClockRoleRefresh&&!veSolveClockAllowed())return;
      if(!veSolveClockAllowed()||!veSolveClock||veSolveClock.owner!==currentAuthUser?.id){veSolveClockClear();return;}
      let el=document.getElementById('ve-solve-clock');
      if(!el){
        const anchor=document.getElementById('ocr-status-text')||document.getElementById('auto-result-wrapper');
        if(!anchor)return;
        el=document.createElement('div');el.id='ve-solve-clock';
        el.className='text-xs text-sky-200 border border-sky-400/30 rounded-lg px-3 py-2 mt-2 tabular-nums';
        el.setAttribute('role','status');el.setAttribute('aria-live','off');
        // Keep the frozen timer immediately below the photo/status box, independent of result rendering.
        const target=document.getElementById('ocr-status-box');
        if(target)target.after(el);else anchor.parentElement.after(el);
      }
      const s=veSolveClock,elapsed=s.elapsed+(s.started===null?0:performance.now()-s.started),seconds=Math.floor(elapsed/1000);
      const fmt=String(Math.floor(seconds/60)).padStart(2,'0')+':'+String(seconds%60).padStart(2,'0');
      el.textContent=(s.kind==='scan'?'Scan + solve':'Text solve')+' · '+fmt+' · '+s.status+(s.count!==null?' · '+s.count+' answered':'')+(s.attempts>1?' · '+s.attempts+' attempts':'');
    }
    function veSolveClockStart(kind,resume=false){
      if(!veSolveClockAllowed(kind)){veSolveClockClear();return;}
      const owner=currentAuthUser?.id;
      if(!resume||!veSolveClock||veSolveClock.owner!==owner||veSolveClock.kind!==kind){
        veSolveClockClear();veSolveClock={owner,kind,elapsed:0,started:null,status:'Processing',count:null,attempts:0};
      }
      const s=veSolveClock;if(s.started===null)s.started=performance.now();s.status='Processing';s.attempts++;
      clearInterval(veSolveClockInterval);veSolveClockPaint();veSolveClockInterval=setInterval(veSolveClockPaint,250);
    }
    function veSolveClockFinish(status,count=null){
      if(!veSolveClock||veSolveClock.started===null)return;
      const s=veSolveClock;
      // Scan retries share one wall-clock timer, including cooldown and manual retry waits.
      if(s.kind==='scan'&&status!=='Completed'&&retryScanWork){s.status='Waiting for retry';s.count=count;veSolveClockPaint();return;}
      s.elapsed+=performance.now()-s.started;s.started=null;s.status=status;s.count=count;
      clearInterval(veSolveClockInterval);veSolveClockInterval=null;veSolveClockPaint();
    }

    let scanBatchInProgress = false;
    let retryScanWork = null;
    // A final 502 can mean both providers failed; avoid immediate request storms.
    let scanCooldownUntil = 0;
    const scanShouldPause = error => !error?.status || [401,403,429,500,502,503,504].includes(error.status);
    async function retryPendingScan() {
      if(!veCanScan()){showToast('Scan is temporarily under maintenance.');return;}
      if (scanBatchInProgress || textSolveInProgress || veDetailBusy || !retryScanWork) return;
      if (Date.now() < scanCooldownUntil) { showToast(`AI cooldown: retry in ${Math.ceil((scanCooldownUntil-Date.now())/1000)} seconds.`); return; }
      veClearRetry();
      scanBatchInProgress = true;
      veSolveClockStart('scan',true);
      document.getElementById('scan-retry-btn').classList.add('hidden');
      try { await retryScanWork(); }
      catch (error) { showToast(error.message || 'Retry failed.'); }
      finally { scanBatchInProgress = false; veSolveClockFinish('Interrupted',veResults.length); }
    }

    let veScanPhotoOverflow=null;
    let veScanPhotoFocus=null;
    function veOpenScanPhoto(){
      if(!veCanScan()){showToast('Scan is temporarily under maintenance.');return;}
      const preview=document.getElementById('ocr-preview-img');
      const dialog=document.getElementById('ve-scan-photo-dialog');
      const photo=document.getElementById('ve-scan-photo-full');
      const src=preview?.getAttribute('src');
      if(!src||preview.classList.contains('hidden')||!dialog||dialog.open||!photo)return;
      // Use the existing local preview URL; never open a new tab or upload again.
      photo.src=src;
      veScanPhotoFocus=document.activeElement;
      dialog.showModal();
      veScanPhotoOverflow=document.body.style.overflow;
      document.body.style.overflow='hidden';
      document.getElementById('ve-scan-photo-exit')?.focus({preventScroll:true});
    }
    function veFinishScanPhotoClose(){
      const dialog=document.getElementById('ve-scan-photo-dialog');
      if(dialog?.open)return;
      document.getElementById('ve-scan-photo-full')?.removeAttribute('src');
      if(veScanPhotoOverflow!==null){document.body.style.overflow=veScanPhotoOverflow;veScanPhotoOverflow=null;}
      const focus=veScanPhotoFocus;veScanPhotoFocus=null;
      if(focus?.isConnected)focus.focus({preventScroll:true});
    }
    function veCloseScanPhoto(){
      const dialog=document.getElementById('ve-scan-photo-dialog');
      if(dialog?.open)dialog.close();
      veFinishScanPhotoClose();
    }
    function veReleaseScanPreview(){
      veCloseScanPhoto();
      const preview=document.getElementById('ocr-preview-img');
      if(preview){if(preview.src.startsWith('blob:'))URL.revokeObjectURL(preview.src);preview.removeAttribute('src');}
      const thumbs=document.getElementById('ocr-multi-thumbs');
      thumbs?.querySelectorAll('img').forEach(img=>{if(img.src.startsWith('blob:'))URL.revokeObjectURL(img.src);});
      thumbs?.replaceChildren();
    }

    async function handleImageScanAndSolve(event) {
      if(!veCanScan()){event.target.value='';showToast('Scan is temporarily under maintenance.');return;}
      if (scanBatchInProgress || textSolveInProgress || veDetailBusy) {
        showToast('A scan is already processing. Please wait for it to finish.');
        return;
      }
      if (Date.now() < scanCooldownUntil) { showToast(`AI cooldown: retry in ${Math.ceil((scanCooldownUntil-Date.now())/1000)} seconds.`); event.target.value = ""; return; }
      const rawFiles = orderSelectedFiles(event.target.files);
      if (!rawFiles.length) return;

      // Reject selections above the beta upload limit.
      // This prevents accidentally sending oversized batches to Gemini.
      if (rawFiles.length > MAX_SCAN_IMAGES) {
        showToast('Beta limit: please select one photo at a time.');
        event.target.value = '';
        return;
      }

      scanBatchInProgress = true;
      veSolveClockStart('scan');
      const files = rawFiles;
      const quickScan = veMode === "quick";
      veClearRetry(); veRetryCount = 0; veQuickContext.clear(); veResults = [];

      const previewImg = document.getElementById('ocr-preview-img');
      const multiThumbs = document.getElementById('ocr-multi-thumbs');
      const placeholderNote = document.getElementById('ocr-placeholder-note');
      const statusText = document.getElementById('ocr-status-text');
      const pctText = document.getElementById('ocr-pct-text');
      const bar = document.getElementById('ocr-progress-bar');

      // Always preview Photo 1 first
      veReleaseScanPreview();
      previewImg.src = URL.createObjectURL(files[0]);
      previewImg.classList.remove('hidden');
      placeholderNote.classList.add('hidden');

      previewImg.onclick = veOpenScanPhoto;
      previewImg.onkeydown = event=>{if(event.key==='Enter'||event.key===' '){event.preventDefault();veOpenScanPhoto();}};
      if (multiThumbs) {
        if (files.length > 1) {
          multiThumbs.classList.remove('hidden');
          multiThumbs.innerHTML = files.map((f, idx) => `
            <div id="scan-thumb-${idx}" class="relative rounded-lg overflow-hidden border ${idx === 0 ? 'border-amber-400 ring-2 ring-amber-400/50' : 'border-[#1E3A5F]'} bg-[#112240] transition">
              <img src="${URL.createObjectURL(f)}" alt="Photo ${idx + 1}" class="w-14 h-14 object-cover" />
              <span class="absolute top-0 left-0 bg-slate-950/85 text-amber-300 font-mono-code font-bold text-[8px] px-1">1st</span>
              <span class="absolute bottom-0 right-0 bg-amber-400 text-slate-950 font-mono-code font-bold text-[9px] px-1">Photo ${idx + 1}/${files.length}</span>
            </div>
          `).join('');
          // Only show "1st" badge on the very first thumbnail
          multiThumbs.querySelectorAll('[id^="scan-thumb-"]').forEach((el, idx) => {
            if (idx > 0) el.querySelector('span')?.remove();
            el.style.cursor = 'pointer';
            el.onclick = () => { if (previewImg.src.startsWith('blob:')) URL.revokeObjectURL(previewImg.src); previewImg.src = URL.createObjectURL(files[idx]); }; 
          });
        } else {
          multiThumbs.classList.add('hidden');
          multiThumbs.innerHTML = '';
        }
      }

      // Keep one upload's results and missing work in memory. Retry never re-solves completed IDs.
      const retryButton = document.getElementById('scan-retry-btn');
      const errorDetail = document.getElementById('scan-error-detail');
      retryButton.classList.add('hidden'); errorDetail.classList.add('hidden'); errorDetail.textContent = '';
      retryScanWork = null;
      lastSolvedDrafts = [];
      document.getElementById('auto-result-wrapper').classList.add('hidden');
      document.getElementById('auto-results-container').innerHTML = '';
      document.getElementById('new-item-prompt').value = '';
      const ownerId = currentAuthUser?.id || null;
      const pages = files.map((file, i) => ({file, photo: i + 1, image: null, questions: [], extracted: false, partial: false, overLimit: false, limitUncertain: false, duplicate: false, error: ''}));
      const solved = new Map();
      const questionErrors = new Map();
      const hashes = new Set();
      let preferFallback = false, savedTotal = 0, pausedReason = '', rateLimited = false;
      const providerBlockedUntil = new Map();
      const providerNames = ['groq','gemini','openrouter'];
      const uploadId = `w_${Date.now()}_${Math.random().toString(36).slice(2,8)}`;
      const ensureOwner = () => { if ((currentAuthUser?.id || null) !== ownerId) throw new Error('Account changed. Start a new scan.'); };
      const recordProvider = data => {
        const successful = (data?.attempts || []).find(a => a.status === 200);
        if (successful) preferFallback = successful.provider === 'openrouter';
      };
      const call = async payload => {
        ensureOwner();
        try { const data = await callSolveApi({...payload, preferFallback, verifyAccuracy: true}); recordProvider(data); return data; }
        catch (e) { recordProvider(e); if (scanShouldPause(e)) { pausedReason = e.message || 'AI unavailable'; rateLimited = e.status === 429; scanCooldownUntil = Date.now() + veCooldown(e); } throw e; }
      };
      const allQuestions = () => pages.flatMap(page => page.questions);
      const display = async (final = false) => {
        ensureOwner();
        const ordered = sortScannedProblemsByQuestionNumber([...solved.values()].map(x=>veResults.find(y=>y.draftId===x.draftId && (!y.quickOnly || y.question!==x.question)) || x));
        // Preserve original numbering and show the transcription even if solving fails.
        const promptItems = sortScannedProblemsByQuestionNumber(allQuestions());
        document.getElementById('new-item-prompt').value = promptItems.map(q => q.question).join('\n\n');
        if (ordered.length) savedTotal += await renderAutoResultCards(ordered, {save: final && !quickScan, preserveReveal: true});
        const total = allQuestions().length;
        document.getElementById('ve-scan-diagnostics')?.remove();
        document.getElementById('ve-copy-scan-answers')?.remove();
        if(ordered.length){const b=document.createElement('button');b.id='ve-copy-scan-answers';b.type='button';b.textContent='Copy all answers';b.style.cssText='margin:8px 0;padding:8px 12px;border:1px solid currentColor;border-radius:8px';b.onclick=async()=>{if(currentAuthUser?.id!==ownerId)return;const value=promptItems.map(q=>{const x=solved.get(q.id);return (getScannedQuestionNumber(q)??'?')+'. '+(x?.answer||'Unresolved')+(x?.reviewRequired?' [Review required]':'');}).join('\n');try{await navigator.clipboard.writeText(value);b.textContent='Copied!';}catch{const t=document.createElement('textarea');t.value=value;b.after(t);t.select();b.textContent='Select and copy';}};document.getElementById('ocr-status-box')?.after(b);}
        if(currentAuthUser?.id===ownerId && veAccountRole==='owner'){
          const panel=document.createElement('details');panel.id='ve-scan-diagnostics';
          const summary=document.createElement('summary');summary.textContent='Owner · Scan diagnostics';panel.append(summary);
          const pre=document.createElement('pre');pre.style.cssText='white-space:pre-wrap;overflow-wrap:anywhere;max-height:420px;overflow:auto;font-size:12px';
          pre.textContent=allQuestions().map(q=>{const x=solved.get(q.id);return JSON.stringify({number:getScannedQuestionNumber(q),ocr:q.scanStatus,ocrEvidence:q.ocrEvidence,localTranscription:q.localTranscription,needsImage:q.needsImage,choices:veScanChoices(q.question).length,question:q.question,answer:x?.answer,source:x?.localSolver?'browser calculation':x?.calculationChecked?'server calculation':x?.scanProvider||'pending',review:x?.reviewRequired,choiceConflict:x?veChoiceConflict(q.question,x.answer):null,error:questionErrors.get(q.id)},null,2);}).join('\n\n');
          const copy=document.createElement('button');copy.type='button';copy.textContent='Copy diagnostics';copy.style.cssText='margin:8px 0;padding:8px 12px;border:1px solid currentColor;border-radius:8px;font-size:13px';copy.addEventListener('click',async()=>{if(currentAuthUser?.id!==ownerId||veAccountRole!=='owner')return;try{await navigator.clipboard.writeText(pre.textContent);copy.textContent='Copied!';}catch{const range=document.createRange();range.selectNodeContents(pre);const selection=window.getSelection();selection.removeAllRanges();selection.addRange(range);copy.textContent='Selected — copy manually';}});panel.append(copy,pre);document.getElementById('ocr-status-box')?.after(panel);
        }
        const percent = total ? Math.min(99, Math.round(solved.size / total * 100)) : 0;
        statusText.textContent = `Solved ${solved.size}/${total} recognized questions`;
        pctText.textContent = `${percent}%`; bar.style.width = pctText.textContent;
      };
      // Independent local OCR, advisory only; never infer or shift printed numbers.
      // Use local OCR to choose orientation without guessing question numbers.
      async function vePrepareScanPhoto(file){
        const url=URL.createObjectURL(file);
        let worker,timer,expired=false;
        const img=new Image();
        try{await new Promise((resolve,reject)=>{img.onload=resolve;img.onerror=reject;img.src=url;});}
        finally{URL.revokeObjectURL(url);}
        function canvasFor(angle){
          const swap=Math.abs(angle)===90;
          const scale=Math.min(1,2400/Math.max(img.naturalWidth,img.naturalHeight));
          const w=Math.max(1,Math.round(img.naturalWidth*scale)),h=Math.max(1,Math.round(img.naturalHeight*scale));
          const c=document.createElement('canvas');c.width=swap?h:w;c.height=swap?w:h;
          const ctx=c.getContext('2d');ctx.fillStyle='#fff';ctx.fillRect(0,0,c.width,c.height);
          ctx.translate(c.width/2,c.height/2);ctx.rotate(angle*Math.PI/180);
          ctx.filter='contrast(1.12)';ctx.drawImage(img,-w/2,-h/2,w,h);return c;
        }
        const original=canvasFor(0);
        let best={canvas:original,numbers:[],score:0,angle:0};
        const job=(async()=>{
          if(!window.Tesseract)await new Promise((resolve,reject)=>{
            const tag=document.createElement('script');tag.src='https://cdn.jsdelivr.net/npm/tesseract.js@6.0.1/dist/tesseract.min.js';tag.onload=resolve;tag.onerror=reject;document.head.appendChild(tag);
          });
          if(expired)return;
          worker=await window.Tesseract.createWorker('eng');
          if(expired){await worker.terminate();worker=null;return;}
          const angles=original.width>original.height?[0,90,-90]:[0,180];
          for(const angle of angles){
            if(expired)break;
            const canvas=angle===0?original:canvasFor(angle);
            let result=await worker.recognize(canvas);
            // Detect a central vertical whitespace gutter before attempting column OCR.
            if(angle===0&&canvas.width>=canvas.height*0.65&&!expired){
              const ctx=canvas.getContext('2d'),w=canvas.width,h=canvas.height;
              const pixels=ctx.getImageData(0,0,w,h).data;
              const density=x=>{let n=0,total=0;for(let y=Math.floor(h*.12);y<h*.96;y+=4){const p=(y*w+x)*4;n+=pixels[p]+pixels[p+1]+pixels[p+2]<420?1:0;total++;}return n/total;};
              let cut=0,lowest=1;for(let x=Math.floor(w*.43);x<w*.57;x+=3){const d=density(x);if(d<lowest){lowest=d;cut=x;}}
              if(cut&&lowest<.015&&density(Math.floor(w*.3))>.025&&density(Math.floor(w*.7))>.025){
                const parts=[];
                for(const [left,right] of [[0,cut],[cut,w]]){if(expired)break;const c=document.createElement('canvas');c.width=right-left;c.height=h;c.getContext('2d').drawImage(canvas,left,0,right-left,h,0,0,right-left,h);parts.push(await worker.recognize(c));}
                const nums=t=>[...String(t).matchAll(/^\s*(\d{1,4})[.)]\s+\S/gm)].map(m=>Number(m[1]));
                if(parts.length===2){const a=nums(parts[0].data.text),b=nums(parts[1].data.text);if(a.length>=3&&b.length>=3&&Math.max(...a)<Math.min(...b)){result={data:{text:parts.map(p=>p.data.text).join('\n'),confidence:Math.min(...parts.map(p=>p.data.confidence))}};}}
              }
            }
            if(expired)break;
            const lines=String(result.data.text||'').split(/\r?\n/);
            const numbers=[...new Set(lines.map(l=>l.match(/^\s*(?:Q(?:uestion)?\s*)?(\d{1,4})[.)]\s+\S/i)?.[1]).filter(Boolean).map(Number))].slice(0,20);
            const words=String(result.data.text||'').match(/\b(?:the|of|is|and|motor|transformer|which|what|power|current|voltage)\b/gi)||[];
            const score=numbers.length*5+Math.min(words.length,80)+Number(result.data.confidence||0)/5;
            if(score>best.score)best={canvas,numbers,score,angle,localText:String(result.data.text||''),confidence:Number(result.data.confidence||0)};
            if(angle===0&&numbers.length>=8&&result.data.confidence>=75)break;
          }
        })();
        try{await Promise.race([job,new Promise(resolve=>{timer=setTimeout(()=>{expired=true;resolve()},22000)})]);}catch{}
        finally{clearTimeout(timer);expired=true;if(worker){try{await worker.terminate()}catch{}}}
        // Require affirmative OCR evidence before rotating; never assume landscape means sideways.
        if(best.angle!==0&&(best.numbers.length<3||best.score<35))best={canvas:original,numbers:[],angle:0};
        return {base64:best.canvas.toDataURL('image/jpeg',0.91).split(',')[1],mimeType:'image/jpeg',localNumbers:best.numbers,localText:best.localText||'',localConfidence:best.confidence||0,rotation:best.angle};
      }
      async function extract(page) {
        if (page.extracted || page.duplicate) return;
        page.error = '';
        try {
          if (!page.image) {
            const hash = await computeFileSha256(page.file);
            if (hashes.has(hash)) { page.duplicate = true; return; }
            statusText.textContent='Checking photo orientation and clarity…';
            try{page.image=await vePrepareScanPhoto(page.file);}catch{page.image=await fileToBase64(page.file,1800,0.9);}
            hashes.add(hash);
          }
          statusText.textContent = `Reading photo ${page.photo}/${pages.length}…`;
          const {base64: imageBase64, mimeType} = page.image;
          const localNumbers=page.image.localNumbers||[];
          const data = await call({operation: 'extract', imageBase64, mimeType});
          const aiNumbers=(data.questions||[]).map(q=>getScannedQuestionNumber(q)).filter(n=>n!==null);
          // OCR must agree on a meaningful consecutive run before it is used as a warning.
          const reliableLocal=localNumbers.length>=4&&localNumbers.every((n,i)=>i===0||n===localNumbers[i-1]+1);
          if(reliableLocal&&aiNumbers.length>=4&&(localNumbers[0]!==aiNumbers[0]||aiNumbers.some((n,i)=>i<localNumbers.length&&n!==localNumbers[i])))data.numberingConflict=true;
          if (!Array.isArray(data.questions) || !data.questions.length) throw new Error('No questions recognized.');
          const detectedNumbers=data.questions.map(q=>getScannedQuestionNumber({question:q.question}));
          const numbered=detectedNumbers.filter(n=>n!==null);
          const sequenceIssue=numbered.some((n,i)=>i>0&&n!==numbered[i-1]+1);
          page.numberingWarning=!!data.numberingConflict||sequenceIssue||numbered.length!==detectedNumbers.length;
          page.detectedRange=numbered.length?'Q'+Math.min(...numbered)+'–Q'+Math.max(...numbered):'unreadable numbers';
          const byText = new Set();
          page.questions = data.questions.flatMap((q, index) => {
            const key = q.question.trim().replace(/\s+/g,' ');
            if (!key || byText.has(key)) return [];
            byText.add(key);
            return [{...q, id: `p${page.photo}q${index+1}`, photoIndex: page.photo, photoTotal: pages.length}];
          });
          // Independent browser OCR is evidence only; never silently replace printed values.
          const localBlocks=new Map();
          const localText=page.image.localText||'';
          const starts=[...localText.matchAll(/^\s*(\d{1,4})[.)]\s+(?=\S)/gm)];
          for(let i=0;i<starts.length;i++){const m=starts[i],n=Number(m[1]);const block=localText.slice(m.index,starts[i+1]?.index??localText.length);if(localBlocks.has(n))localBlocks.set(n,null);else localBlocks.set(n,block);}
          const signature=t=>(String(t).match(/\d+(?:\.\d+)?\s*(?:kVA|kW|MW|mW|kΩ|Ω|µF|μF|mA|Hz|rpm|V|A|W|%|H|s)(?![A-Za-z])/g)||[]).map(x=>x.replace(/\s/g,'').replace(/μ/g,'µ')).sort().join('|');
          for(const q of page.questions){
            const local=localBlocks.get(getScannedQuestionNumber(q));
            const lc=veScanChoices(local),ac=veScanChoices(q.question);
            q.ocrEvidence='unavailable';
            if(local&&page.image.localConfidence>=75&&lc.length===4&&ac.length===4){
              q.ocrEvidence='compared';
              const ls=signature(local.slice(0,local.indexOf('A.'))),as=signature(q.question.slice(0,q.question.indexOf('A.')));
              const mismatch=(ls&&as&&ls!==as)||lc.some((c,i)=>signature(c.text)&&signature(ac[i].text)&&signature(c.text)!==signature(ac[i].text));
              if(mismatch){q.ocrEvidence='numeric disagreement';q.scanStatus='UNREADABLE';q.localTranscription=local;}
            }
          }
          const numbers=page.questions.map(q=>getScannedQuestionNumber({question:q.question}));
          page.questions.forEach((q,i)=>{if(numbers[i]!==null&&numbers.filter(n=>n===numbers[i]).length>1)q.scanStatus='UNREADABLE';});
          const distinctCount = page.questions.length;
          const contradictoryOverflow = data.moreQuestions === true && distinctCount < MAX_SCAN_QUESTIONS;
          page.overLimit = distinctCount > MAX_SCAN_QUESTIONS || (distinctCount === MAX_SCAN_QUESTIONS && data.moreQuestions === true);
          page.limitUncertain = !page.overLimit && distinctCount >= MAX_SCAN_QUESTIONS && data.moreQuestions !== false;
          page.questions = page.questions.slice(0, MAX_SCAN_QUESTIONS);
          page.extracted = true;
          page.unreadableCount = page.questions.filter(q => q.scanStatus !== 'OK').length;
          page.partial = contradictoryOverflow || data.scanStatus !== 'OK' || page.unreadableCount > 0;
          page.coverageUnconfirmed = page.partial && page.unreadableCount === 0;
        } catch (e) { page.error = e.message || 'Photo extraction failed.'; }
      }
      let renderChain = Promise.resolve();
      function progressive() { renderChain = renderChain.then(() => display(false)); return renderChain; }
      async function solveBatch(page, batch, provider) {
        const pending = batch.filter(q => !solved.has(q.id) && q.scanStatus === 'OK');
        if (!pending.length) return;
        const payload = {operation: 'batch', assignedProvider: provider, quickAnswer: quickScan, batchQuestions: pending.map(q => ({id:q.id, question:q.question, needsImage:q.needsImage !== false}))};
        if (pending.some(q => q.needsImage !== false)) { payload.imageBase64 = page.image.base64; payload.mimeType = page.image.mimeType; }
        try {
          ensureOwner();
          const data = await callSolveApi({...payload, verifyAccuracy:true});
          ensureOwner();
          const attempt = (data.attempts || []).find(a => a.provider === provider);
          if (provider === 'groq' && typeof attempt?.remainingTokens === 'number' && attempt.remainingTokens < 3500) {
            // Conservatively reserve room for the next request; server quota remains authoritative.
            providerBlockedUntil.set(provider, Date.now()+60000);
          }
          for (const item of data.problems || []) {
            const q = pending.find(q => q.id === item.batchId);
            if (q && !solved.has(q.id)) {
              const draftId=`${uploadId}_${q.id}`;
              veQuickContext.set(draftId,{owner:ownerId, question:q.question, originalImage:page.image, image:q.needsImage !== false ? page.image : null});
              solved.set(q.id, {...item, scanProvider:data.model||provider, draftId, question:q.question, questionNumber:getScannedQuestionNumber({question:q.question}), reviewRequired:!!item.reviewRequired || veChoiceConflict(q.question,item.answer), photoIndex:page.photo, photoTotal:pages.length, quickOnly:quickScan}); questionErrors.delete(q.id);
            }
          }
          for (const q of pending) if (!solved.has(q.id)) questionErrors.set(q.id, 'Incomplete AI response');
          await progressive();
          // Leave incomplete answers for explicit retry instead of immediately multiplying requests.
        } catch (e) {
          for (const q of pending) if (!solved.has(q.id)) questionErrors.set(q.id, e.message || 'Solve failed.');
          if (e.status === 429) {
            rateLimited = true;
            providerBlockedUntil.set(provider, Date.now()+veCooldown(e));
          } else if ([401,403,503,504,502].includes(e.status)) {
            providerBlockedUntil.set(provider, Date.now()+30000);
          }
        }
      }
      async function runScan() {
        ensureOwner();
        pausedReason = ''; rateLimited = false;
        errorDetail.classList.add('hidden'); retryButton.classList.add('hidden');
        // Read pages sequentially and solve one batch at a time.
        for (const page of pages) { if (pausedReason) break; await extract(page); }
        // Bounded automatic targeted re-read: preserve original IDs and printed numbers.
        for(const page of pages){
          if(pausedReason||!page.extracted||!page.image)continue;
          const candidates=page.questions.filter(q=>q.scanStatus!=='OK'&&getScannedQuestionNumber(q)!==null);
          for(const q of candidates.slice(0,2)){
            const number=getScannedQuestionNumber(q);
            if(page.questions.filter(x=>getScannedQuestionNumber(x)===number).length!==1)continue;
            try{
              ensureOwner();
              statusText.textContent='Re-reading question '+number+' from original photo…';
              const reread=await call({operation:'extract',targetQuestionNumber:number,imageBase64:page.image.base64,mimeType:page.image.mimeType,preferFallback:true});
              ensureOwner();
              const match=reread.questions?.find(x=>x.scanStatus==='OK'&&getScannedQuestionNumber(x)===number);
              if(match&&q.localTranscription&&veScanNorm(match.question)!==veScanNorm(q.question)){q.ocrEvidence='conflicting re-read — review original';continue;}
              if(match&&q.localTranscription){q.ocrEvidence='AI re-read agrees; local OCR disagrees';continue;}
              if(match){q.question=match.question;q.needsImage=match.needsImage!==false;q.scanStatus='OK';questionErrors.delete(q.id);}
            }catch(e){questionErrors.set(q.id,e.message||'Targeted re-read failed');if(e.status===429||pausedReason)break;}
          }
          page.unreadableCount=page.questions.filter(q=>q.scanStatus!=='OK').length;
        }
        // Only complete, readable, explicitly text-only transcriptions qualify for local calculation.
        for(const page of pages){if(page.partial||page.overLimit||page.limitUncertain)continue;for(const q of page.questions){if(q.scanStatus!=='OK'||q.needsImage!==false||solved.has(q.id))continue;const local=veHybridTry(q.question,'photo');if(!local)continue;const draftId=`${uploadId}_${q.id}`;veQuickContext.set(draftId,{owner:ownerId,question:q.question,originalImage:page.image,image:null});solved.set(q.id,{...local,draftId,question:q.question,questionNumber:getScannedQuestionNumber({question:q.question}),photoIndex:page.photo,photoTotal:pages.length,quickOnly:quickScan});questionErrors.delete(q.id);}}
        await display(false);
        // Initial allocation by original page position: 10 / 5 / 5.
        // Each provider is serial internally, but the three queues run concurrently.
        const tried = new Map();
        for (let round=0; round<3; round++) {
          const queues = Object.fromEntries(providerNames.map(p=>[p,[]]));
          for (const page of pages) {
            for (let i=0; i<page.questions.length; i++) {
              const q=page.questions[i];
              if (q.scanStatus !== 'OK' || solved.has(q.id)) continue;
              const preferred = i<10 ? 'groq' : i<15 ? 'gemini' : 'openrouter';
              const available=[preferred,...providerNames.filter(p=>p!==preferred)].filter(p=>
                (providerBlockedUntil.get(p)||0)<=Date.now() && !(tried.get(q.id)||new Set()).has(p));
              if (!available.length) continue;
              const p=available[0];
              queues[p].push({page,q});
            }
          }
          if (!providerNames.some(p=>queues[p].length)) break;
          await Promise.all(providerNames.map(async p=>{
            const queue=queues[p];
            for(let i=0;i<queue.length;) {
              if ((providerBlockedUntil.get(p)||0)>Date.now()) break;
              const first=queue[i]; const vision=first.q.needsImage!==false;
              // Text quick batches up to five; diagram or detailed batches up to three.
              const cap=quickScan&&!vision?5:3;
              let end=i+1;
              while(end<queue.length && end-i<cap && queue[end].page===first.page && (queue[end].q.needsImage!==false)===vision) end++;
              const batch=queue.slice(i,end).map(x=>x.q); i=end;
              for(const q of batch) { if(!tried.has(q.id)) tried.set(q.id,new Set()); tried.get(q.id).add(p); }
              await solveBatch(first.page,batch,p);
            }
          }));
        }
        const remainingCooldowns=providerNames.map(p=>providerBlockedUntil.get(p)||0).filter(t=>t>Date.now());
        if (remainingCooldowns.length && allQuestions().some(q=>q.scanStatus==='OK'&&!solved.has(q.id))) {
          rateLimited=true;
          scanCooldownUntil=Math.min(...remainingCooldowns);
        }
        await renderChain;
        await display(true);
        const missing = allQuestions().filter(q => !solved.has(q.id));
        const failedPages = pages.filter(p => !p.extracted && !p.duplicate);
        const partialPages = pages.filter(p => p.partial);
        const messages = [
          ...(pausedReason ? [`Paused remaining requests: ${pausedReason}. Retry after ${Math.max(0,Math.ceil((scanCooldownUntil-Date.now())/1000))} seconds.`] : []),
          ...failedPages.map(p => `Photo ${p.photo}: ${p.error || 'Not yet read'}`),
          ...pages.filter(p => p.overLimit).map(p => `Photo ${p.photo}: more than ${MAX_SCAN_QUESTIONS} questions detected. Only the first ${MAX_SCAN_QUESTIONS} in page order are included. Upload the remaining questions in a separate cropped photo after saving these results.`),
          ...pages.filter(p => p.limitUncertain).map(p => `Photo ${p.photo}: reached the ${MAX_SCAN_QUESTIONS}-question limit; check the original for additional questions and upload those separately.`),
          ...pages.filter(p=>p.numberingWarning).map(p=>`Photo ${p.photo}: detected ${p.detectedRange}; some printed numbers may be inconsistent. Answers remain available; compare labels with the original photo.`),
          ...partialPages.map(p => p.unreadableCount > 0 ? `Photo ${p.photo}: ${p.unreadableCount} unreadable question(s). Retake those areas.` : `Photo ${p.photo}: ${p.questions.length} questions recognized. Compare the question count with the original photo; no unreadable question was flagged.`),
          ...pages.flatMap(page => {
            const grouped = new Map();
            for (const q of missing.filter(q => q.photoIndex === page.photo)) {
              const reason = q.scanStatus !== 'OK' ? 'Unreadable text' : questionErrors.get(q.id) || 'Not solved';
              if (!grouped.has(reason)) grouped.set(reason, []);
              grouped.get(reason).push(getScannedQuestionNumber(q) ?? q.id);
            }
            return [...grouped].map(([reason, numbers]) => `Photo ${page.photo}: ${reason} (${numbers.length}) — Q ${numbers.join(', ')}`);
          })
        ];
        errorDetail.textContent = messages.join('\n'); errorDetail.classList.toggle('hidden', !messages.length);
        const retryable = failedPages.length || missing.some(q => q.scanStatus === 'OK' || (getScannedQuestionNumber(q)!==null && pages.some(p=>p.photo===q.photoIndex&&p.image&&p.questions.filter(x=>getScannedQuestionNumber(x)===getScannedQuestionNumber(q)).length===1)));
        retryScanWork = retryable ? runScan : null;
        retryButton.classList.toggle('hidden', !retryable);
        retryButton.textContent = 'Retry remaining questions / photos';
        if (retryable && rateLimited) veScheduleRetry();
        else if (!retryable) scanCooldownUntil=0;
        if (!failedPages.length && !missing.length && allQuestions().length) {statusText.textContent=`Answers ready • ${solved.size}/${allQuestions().length} recognized answered${messages.length?" • review scan warnings":""}`;pctText.textContent="100%";bar.style.width="100%";}
        else if (messages.length) statusText.textContent = `Partial results • ${solved.size}/${allQuestions().length} recognized solved`;
        else {
          statusText.textContent = quickScan ? `Answers ready • ${solved.size} questions • tap Solution for details` : `Solved ${solved.size} questions • ${savedTotal} new saved`;
          pctText.textContent = '100%'; bar.style.width = '100%';
        }
        veSolveClockFinish(!failedPages.length&&!missing.length&&allQuestions().length?'Completed':'Partial',solved.size);
        showToast(statusText.textContent);
      }
      try { await runScan(); }
      catch (err) {
        statusText.textContent = err.message || 'Scan interrupted';
        errorDetail.textContent = statusText.textContent; errorDetail.classList.remove('hidden');
        showToast(statusText.textContent);
      } finally { scanBatchInProgress = false; veSolveClockFinish('Interrupted',veResults.length); event.target.value = ''; }
    }

    function resetScanWorkspace() {
      if (scanBatchInProgress || textSolveInProgress || veDetailBusy) { showToast('A scan is still processing.'); return; }
      veSolveClockClear();
      veClearRetry(); veQuickContext.clear(); veResults = [];
      retryScanWork = null;
      document.getElementById('scan-retry-btn')?.classList.add('hidden');
      document.getElementById('scan-error-detail')?.classList.add('hidden');
      lastSolvedDrafts = [];
      currentBatchSavedIds = new Set();
      document.getElementById('new-item-prompt').value = '';
      document.getElementById('auto-result-wrapper').classList.add('hidden');
      document.getElementById('auto-results-container').innerHTML = '';
      veReleaseScanPreview();
      document.getElementById('ocr-preview-img').classList.add('hidden');
      const multiThumbs = document.getElementById('ocr-multi-thumbs');
      if (multiThumbs) {
        multiThumbs.innerHTML = '';
        multiThumbs.classList.add('hidden');
      }
      document.getElementById('ocr-placeholder-note').classList.remove('hidden');
      document.getElementById('ocr-status-text').textContent = 'Ready to upload & solve';
      document.getElementById('ocr-pct-text').textContent = '0%';
      document.getElementById('ocr-progress-bar').style.width = '0%';
    }

    let textSolveInProgress = false;

    function vePrefixKeypoints(question,keypoints){
      const existing=String(keypoints||'');
      if(/scientific notation\s*(?:&|and)?\s*SI prefix conversion/i.test(existing))return existing;
      // Only label explicit prefixed quantities in the question stem; do not infer missing data.
      const stem=String(question||'').split(/(?:^|\s)A[.)]\s+/)[0];
      const map={p:['pico',-12],n:['nano',-9],u:['micro',-6],'µ':['micro',-6],'μ':['micro',-6],m:['milli',-3],k:['kilo',3],M:['mega',6],G:['giga',9]};
      const re=/(^|[^\w.])([+-]?(?:\d+(?:\.\d+)?|\.\d+))\s*([pnumkMGµμ])(F|H|Ω|V|A|Wb|Hz|J|W|s)(?![\w²³])/g;
      const seen=new Set(),lines=[];
      for(const match of stem.matchAll(re)){
        const [, ,raw,prefix,unit]=match,[name,exp]=map[prefix];const value=Number(raw);
        if(!Number.isFinite(value)||value===0)continue;
        const result=value*10**exp;const [c,e]=result.toExponential(9).split('e');const [vc,ve]=value.toExponential(9).split('e');
        const normalized=Number(c)+' × 10^'+Number(e);
        const line=raw+' '+prefix+unit+': '+name+' ('+prefix+') = 10^'+exp+'; '+raw+' × 10^'+exp+' = '+Number(vc)+' × 10^('+Number(ve)+' + ('+exp+')) = '+normalized+' '+unit+'.';
        if(!seen.has(line)){seen.add(line);lines.push(line);}if(lines.length>=4)break;
      }
      return lines.length?(existing?existing+'\n\n':'')+'Scientific Notation & SI Prefix Conversion (reference for the given quantities):\n'+lines.join('\n'):existing;
    }
    function veHybridSolveCore(question,library){
 const original=String(question||'').trim();
 if(!original||original.length>450||/[\r\n]/.test(original))return null;
 const q=original.replace(/^(?:question\s+)?\d+[.)]\s+/i,'').replace(/[‐‑–—]/g,'-').replace(/\s+/g,' ').trim();
 const n='(\\d{1,7}(?:\\.\\d{1,6})?)';
 const match=p=>q.match(new RegExp('^'+p+'[.?]?$','i'));
 const f=x=>Number(x.toPrecision(9)).toString();
 const make=(title,formula,values,expression,result,unit,reference,condition)=>{
  const record=library.find(x=>x.type==='FORMULA'&&x.title===title);
  if(!record||!Number.isFinite(result) )return null;
  const answer=f(result)+' '+unit;
  return {subject:record.cat,itemType:'FORMULA',question:original,formula,keypoints:vePrefixKeypoints(original,'Smart Vault: '+title+'. '+condition+'\nSuggested textbook: '+reference+' (not a page-verified citation).'),calculator:expression,steps:'Given: '+values+'\nSubstitute: '+expression+'\nFinal answer: '+answer,answer,calculationChecked:true,reviewRequired:false,localSolver:true};
 };
 const pos=(...v)=>v.every(x=>Number.isFinite(x)&&x>0);
 const circuits='Alexander & Sadiku, Fundamentals of Electric Circuits', machines='Chapman, Electric Machinery Fundamentals', physics='OpenStax, University Physics', economy='Blank & Tarquin, Engineering Economy';

 let tr=match('A '+n+'\\s*/\\s*'+n+'[- ]?volt,? '+n+' kVA transformer has the following constants: '+n+' (?:percent|%) resistance,? '+n+' (?:percent|%) reactance\\. (?:Determine|Find|Calculate) the voltage regulation of the transformer at full[ -]load '+n+' power factor (leading|lagging)');
 if(tr){const [vp,vs,kva,r,x,pf]=tr.slice(1,7).map(Number);if(!pos(vp,vs,kva,r,x,pf)||pf>1||r>100||x>100)return null;
 const sign=tr[7].toLowerCase()==='leading'?-1:1, sn=Math.sqrt(1-pf*pf), a=(r*pf+sign*x*sn)/100,b=(x*pf-sign*r*sn)/100;
 return make('Transformer Voltage Regulation & Efficiency','$$VR=100\\left(\\sqrt{(1+r\\cos\\theta\\pm x\\sin\\theta)^2+(x\\cos\\theta\\mp r\\sin\\theta)^2}-1\\right)$$','R='+r+'%; X='+x+'%; PF='+pf+' '+tr[7]+'; full load','100 × (√((1 + '+a+')² + ('+b+')²) − 1)',100*(Math.hypot(1+a,b)-1),'%',machines,'Series equivalent circuit, negligible excitation current; r and x in per unit. Upper sign lagging, lower leading. Approximate regulation = '+f(100*a)+' %. Exact phasor magnitude used for choices.');}
 tr=match('A '+n+'[- ]?Hz,? '+n+'[- ]?V\\s*/\\s*'+n+'[- ]?V,? '+n+' VA transformer is to be used on a '+n+'[- ]?Hz source\\. If the core flux density is to remain unchanged,? (?:determine|find|calculate) the maximum permissible primary voltage');
 if(tr){const [f1,v1,v2,va,f2]=tr.slice(1).map(Number);if(!pos(f1,v1,v2,va,f2))return null;return make('Transformer EMF Equation & Turns Ratio','$$V_{new}=V_{old}\\frac{f_{new}}{f_{old}}$$','Primary voltage='+v1+' V; original frequency='+f1+' Hz; new frequency='+f2+' Hz',v1+' × '+f2+' ÷ '+f1,v1*f2/f1,'V',machines,'Constant core flux, unchanged turns and sinusoidal excitation; ignores insulation and thermal limitations for this exam calculation.');}
 let m=match('A balanced three-phase load draws '+n+' A (?:from|at) a '+n+' V (?:line-to-line )?supply at (?:a )?'+n+' (?:lagging|leading) power factor\\. (?:Find|Determine|Calculate) the (?:total )?real power');
 if(m){const [i,v,pf]=m.slice(1).map(Number);if(!pos(i,v,pf)||pf>1)return null;return make('Balanced Three-Phase Power (Line Values)','$$P=\\sqrt{3}V_L I_L PF$$',`${i} A; ${v} V; PF=${pf}`,`√3 × ${v} × ${i} × ${pf}`,Math.sqrt(3)*v*i*pf,'W',circuits,'Balanced sinusoidal load; line RMS values.');}
 m=match('(?:Find|Determine|Calculate) the synchronous speed of a '+n+'-pole,? '+n+' Hz (?:synchronous (?:motor|alternator|generator)|induction motor)');
 if(m){const [p,h]=m.slice(1).map(Number);if(!Number.isInteger(p)||p<2||p>1000||p%2||!pos(h)||h>1000)return null;return make('Synchronous Speed & Induction Motor Slip','$$N_s=\\frac{120f}{P}$$',`${p} poles; ${h} Hz`,`120 × ${h} ÷ ${p}`,120*h/p,'rpm',machines,'Electrical frequency and pole count.');}
 m=match('Two resistors of '+n+' (?:Ω|ohms?) and '+n+' (?:Ω|ohms?) are connected in (series|parallel)\\. (?:Find|Determine|Calculate) the (?:total|equivalent) resistance');
 if(m){const a=+m[1],b=+m[2],series=m[3].toLowerCase()==='series';if(!pos(a,b))return null;return make('Series and parallel resistance',series?'$$R_s=R_1+R_2$$':'$$R_p=\\frac{R_1R_2}{R_1+R_2}$$',`${a} Ω; ${b} Ω`,series?`${a} + ${b}`:`(${a} × ${b}) ÷ (${a} + ${b})`,series?a+b:a*b/(a+b),'Ω',circuits,'Two ideal resistors.');}
 m=match('A series RLC circuit has L = '+n+' mH and C = '+n+' (?:µF|μF|uF)\\. (?:Find|Determine|Calculate) the resonant frequency');
 if(m){const [l,c]=m.slice(1).map(Number);if(!pos(l,c))return null;return make('Series RLC Resonance & Quality Factor','$$f_r=\\frac{1}{2\\pi\\sqrt{LC}}$$',`${l} mH; ${c} µF`,`1 ÷ (2π√(${l} × 10^-3 × ${c} × 10^-6))`,1/(2*Math.PI*Math.sqrt(l*1e-3*c*1e-6)),'Hz',circuits,'Ideal L and C; constant series resistance.');}
 m=match('An inductor of '+n+' H carries '+n+' A\\. (?:Find|Determine|Calculate) the stored energy');
 if(m){const [l,i]=m.slice(1).map(Number);if(!pos(l,i))return null;return make('Energy Stored in Inductor & Capacitor','$$W_L=\\frac12 LI^2$$',`${l} H; ${i} A`,`0.5 × ${l} × ${i}²`,.5*l*i*i,'J',circuits,'Linear inductance.');}
 m=match('A capacitor of '+n+' (?:µF|μF|uF) is charged to '+n+' V\\. (?:Find|Determine|Calculate) the stored energy');
 if(m){const [c,v]=m.slice(1).map(Number);if(!pos(c,v))return null;return make('Energy Stored in Inductor & Capacitor','$$W_C=\\frac12 CV^2$$',`${c} µF; ${v} V`,`0.5 × ${c} × 10^-6 × ${v}²`,.5*c*1e-6*v*v,'J',circuits,'Linear capacitance.');}
 m=match('A '+n+' kg object moves at '+n+' m/s\\. (?:Find|Determine|Calculate) its kinetic energy');
 if(m){const [mass,v]=m.slice(1).map(Number);if(!pos(mass,v))return null;return make('Work, Kinetic Energy & Impulse-Momentum','$$KE=\\frac12 mv^2$$',`${mass} kg; ${v} m/s`,`0.5 × ${mass} × ${v}²`,.5*mass*v*v,'J',physics,'Classical translational kinetic energy.');}
 m=match('A lamp produces '+n+' lumens using '+n+' W\\. (?:Find|Determine|Calculate) its luminous efficacy');
 if(m){const [l,w]=m.slice(1).map(Number);if(!pos(l,w))return null;return make('Luminous efficacy','$$K=\\frac{\\Phi}{P}$$',`${l} lm; ${w} W`,`${l} ÷ ${w}`,l/w,'lm/W','IES Lighting Handbook','Electrical input power.');}
 m=match('A hydroelectric plant has a net head of '+n+' m,? a flow rate of '+n+' m(?:³|\\^3)/s and an efficiency of '+n+'%\\. (?:Find|Determine|Calculate) the output power');
 if(m){const [h,q,e]=m.slice(1).map(Number);if(!pos(h,q,e)||e>100)return null;return make('Hydroelectric power','$$P=\\rho gQH\\eta$$',`${h} m; ${q} m³/s; ${e}%; water density assumed 1000 kg/m³; g=9.81 m/s²`,`1000 × 9.81 × ${q} × ${h} × ${e/100}`,1000*9.81*q*h*e/100,'W','Çengel & Cimbala, Fluid Mechanics','Fresh water density and standard engineering gravity assumed.');}
 m=match('A transformer has '+n+' turns,? a frequency of '+n+' Hz and a maximum sinusoidal flux of '+n+' mWb\\. (?:Find|Determine|Calculate) the induced RMS EMF');
 if(m){const [turns,h,flux]=m.slice(1).map(Number);if(!pos(turns,h,flux)||!Number.isInteger(turns))return null;return make('Transformer EMF Equation & Turns Ratio','$$E=4.44fN\\Phi_{max}$$',`${turns} turns; ${h} Hz; ${flux} mWb`,`4.44 × ${h} × ${turns} × ${flux} × 10^-3`,4.44*h*turns*flux*1e-3,'V',machines,'Sinusoidal flux; RMS EMF approximation.');}
 m=match('An investment of (?:₱|PHP )'+n+' earns '+n+'% annual interest compounded annually for '+n+' years\\. (?:Find|Determine|Calculate) the future worth');
 if(m){const [p,i,y]=m.slice(1).map(Number);if(!pos(p,i,y)||!Number.isInteger(y)||y>100||i>100)return null;return make('Compound Interest & Future/Present Worth','$$F=P(1+i)^n$$',`PHP ${p}; ${i}% per year; ${y} years`,`${p} × (1 + ${i/100})^${y}`,p*Math.pow(1+i/100,y),'PHP',economy,'Single initial investment, no intervening cash flows.');}
 m=match('A first-order RC circuit has equivalent resistance '+n+' k(?:Ω|ohms?) and capacitance '+n+' (?:µF|μF|uF)\\. (?:Find|Determine|Calculate) the time constant');
 if(m){const [r,c]=m.slice(1).map(Number);if(!pos(r,c))return null;return make('RC & RL First-Order Transient Response','$\\tau=RC$',r+' kΩ; '+c+' µF',r+' × 1000 × '+c+' × 10^-6',r*c*1e-3,'s',circuits,'First-order linear circuit; equivalent resistance seen by capacitor.');}
 m=match('A first-order RL circuit has equivalent resistance '+n+' (?:Ω|ohms?) and inductance '+n+' H\\. (?:Find|Determine|Calculate) the time constant');
 if(m){const [r,l]=m.slice(1).map(Number);if(!pos(r,l))return null;return make('RC & RL First-Order Transient Response','$\\tau=L/R$',r+' Ω; '+l+' H',l+' ÷ '+r,l/r,'s',circuits,'First-order linear circuit; equivalent resistance seen by inductor.');}
 m=match('A '+n+'-pole,? '+n+' Hz induction motor runs at '+n+' rpm\\. (?:Find|Determine|Calculate) (?:its|the) (?:percentage )?slip');
 if(m){const [p,h,nr]=m.slice(1).map(Number);if(!pos(p,h,nr)||!Number.isInteger(p)||p%2||nr>120*h/p)return null;const ns=120*h/p;return make('Synchronous Speed & Induction Motor Slip','$s=100(N_s-N_r)/N_s$',p+' poles; '+h+' Hz; '+nr+' rpm','100 × ('+ns+' − '+nr+') ÷ '+ns,100*(ns-nr)/ns,'%',machines,'Normal motoring; result expressed as percent slip.');}
 return null;
}

    function veHybridSolve(question,library){
 const original=String(question||'').trim();if(original.length>1200)return null;
 const marks=[...original.matchAll(/(?:^|\s)([A-D])[.)]\s+/g)].filter(m=>!(m[1]==='A'&&/\d\s*$/.test(original.slice(0,m.index))&&/^\s*(?:Find|Calculate|Determine|What|Compute)\b/i.test(original.slice(m.index+m[0].length))));
 if(!marks.length)return veHybridSolveCore(original,library)||veEngAuto(original);
 if(marks.length!==4||marks.map(x=>x[1]).join('')!=='ABCD')return null;
 const stem=original.slice(0,marks[0].index).replace(/\s+/g,' ').trim();
 const result=veHybridSolveCore(stem,library)||veEngAuto(stem);if(!result)return null;
 const units={'s':['time',1],'ms':['time',0.001],'%':['percent',1],'W': ['power',1],'kW':['power',1e3],'MW':['power',1e6],'rpm':['speed',1],'Ω':['resistance',1],'kΩ':['resistance',1e3],'J':['energy',1],'kJ':['energy',1e3],'Hz':['frequency',1],'kHz':['frequency',1e3],'lm/W':['efficacy',1],'V':['voltage',1],'kV':['voltage',1e3],'PHP':['currency',1],'A':['current',1],'mA':['current',1e-3],'µA':['current',1e-6],'μA':['current',1e-6],'C':['charge',1],'mC':['charge',1e-3],'µC':['charge',1e-6],'μC':['charge',1e-6],'H':['inductance',1],'mH':['inductance',1e-3],'N':['force',1],'kvar':['reactive',1],'rad/s':['angular',1],'°':['angle',1],'N·m':['torque',1],'m':['length',1],'H/m':['inductancePerLength',1],'V/m':['field',1]};
 const parse=t=>{const m=t.replace(/−/g,'-').match(/^([+-]?\d+(?:\.\d+)?)\s*(%|s|ms|W|kW|MW|rpm|Ω|kΩ|J|kJ|Hz|kHz|lm\/W|V|kV|PHP|A|mA|µA|μA|C|mC|µC|μC|H|mH|N|kvar|rad\/s|°|N·m|m|H\/m|V\/m)\.?$/);if(!m)return null;const u=units[m[2]];return {number:Number(m[1])*u[1],dimension:u[0],tolerance:.5*Math.pow(10,-(m[1].split('.')[1]||'').length)*u[1]};};
 const target=parse(result.answer);if(!target)return null;
 const options=marks.map((m,i)=>({letter:m[1],text:original.slice(m.index+m[0].length,marks[i+1]?.index??original.length).trim()}));
 const parsed=options.map(x=>({...x,parsed:parse(x.text)}));
 if(parsed.some(x=>!x.parsed||x.parsed.dimension!==target.dimension))return null;
 const matches=parsed.filter(x=>Math.abs(x.parsed.number-target.number)<=x.parsed.tolerance+1e-10);
 if(matches.length!==1)return null;
 const winner=matches[0];const exact=Math.abs(winner.parsed.number-target.number)<=Math.max(1e-10,Math.abs(target.number)*1e-9);
 return {...result,question:original,answer:winner.letter+'. '+winner.text+(exact?'':' (calculated '+result.answer+')'),steps:result.steps+'\nChoice check: '+winner.letter+'. '+winner.text+(exact?' matches the result.':' matches at the displayed rounding precision.')};
}

    // Hybrid beta: cache only deterministic results, scoped to the signed-in user and engine revision.
    const VE_HYBRID_VERSION = 'v2';
    function veHybridKey(q) { return String(q||'').trim(); }
    function veHybridStore(kind,owner,value) {
      if(!owner)return null;
      const key='ve-hybrid:'+VE_HYBRID_VERSION+':'+owner+':'+kind;
      try {if(value!==undefined)localStorage.setItem(key,JSON.stringify(value));return JSON.parse(localStorage.getItem(key)||'null');}catch{return null;}
    }
    function veHybridStat(field,n=1) {
      const owner=currentAuthUser?.id;if(!owner)return;
      const stats=veHybridStore('stats',owner)||{};
      stats[field]=(Number(stats[field])||0)+n;veHybridStore('stats',owner,stats);veHybridRenderStats();
    }
    function veHybridRenderStats(){
      const el=document.getElementById('ve-hybrid-stats');if(!el)return;
      const stats=veHybridStore('stats',currentAuthUser?.id)||{};
      const fields=['localTyped','localPhoto','cacheHits','apiRequests','apiExtract','apiLocal','detailAvoided'];
      for(const k of fields){const node=el.querySelector('[data-hybrid="'+k+'"]');if(node)node.textContent=String(Number(stats[k])||0);}
    }
    function veHybridTry(question,source){
      if(!veCanScan())return null;
      const owner=currentAuthUser?.id;if(!owner)return null;
      const key=veHybridKey(question),cache=veHybridStore('cache',owner)||[];
      const existing=Array.isArray(cache)?cache.find(x=>x.key===key):null;
      // Recalculate on reuse to reject corrupted, stale or edited stored answers.
      const result=veHybridSolve(question,veVaultData);if(!result)return null;
      if(existing&&existing.answer===result.answer){result.cacheHit=true;veHybridStat('cacheHits');}
      else {const next=[{key,answer:result.answer},...(Array.isArray(cache)?cache.filter(x=>x.key!==key):[])].slice(0,100);veHybridStore('cache',owner,next);}
      veHybridStat(source==='photo'?'localPhoto':'localTyped');return result;
    }

    async function solveCurrentText() {
      if(!veCanScan()){showToast('Scan is temporarily under maintenance.');return;}
      try{await globalThis.veEnsureVault();}catch{showToast('Study references unavailable. Retry when your connection recovers.');return;}
      if(!veCanScan()){showToast('Scan is temporarily under maintenance.');return;}
      if (textSolveInProgress || scanBatchInProgress || veDetailBusy) {
        showToast('A solve request is already running. Please wait.');
        return;
      }
      if (Date.now() < scanCooldownUntil) { showToast(`AI cooldown: retry in ${Math.ceil((scanCooldownUntil-Date.now())/1000)} seconds.`); return; }
      const textPrompt = document.getElementById('new-item-prompt').value.trim();
      if (!textPrompt) {
        showToast('Enter or upload a question first');
        return;
      }
      retryScanWork = null;
      document.getElementById('scan-retry-btn')?.classList.add('hidden');
      document.getElementById('scan-error-detail')?.classList.add('hidden');
      const btn = document.getElementById('solve-text-btn');
      textSolveInProgress = true;
      veSolveClockStart('text');
      if (btn) btn.disabled = true;
      showToast('Solving problem(s)...');
      try {
        veClearRetry(); veQuickContext.clear(); veResults = [];
        const quickText=veMode==='quick';
        const owner=currentAuthUser?.id;
        const local = veHybridTry(textPrompt,'typed');
        const data = local ? {problems:[local]} : await callSolveApi({ textPrompt, verifyAccuracy: true, quickAnswer:quickText });
        if (owner !== currentAuthUser?.id) return;

        const problems = Array.isArray(data.problems) && data.problems.length ? data.problems : [data];
        const withIds=problems.map((item,i)=>({...item,draftId:`w_${Date.now()}_text${i}`,quickOnly:quickText}));
        for(const item of withIds) veQuickContext.set(item.draftId,{owner,question:item.question,image:null});
        const savedCount = await renderAutoResultCards(withIds,{save:!quickText});
        veSolveClockFinish(data.scanStatus==='PARTIAL'?'Partial':'Completed',withIds.filter(x=>x.answer).length);
        if (savedCount > 0) {
          showToast(`Solved & saved ${savedCount} new ${savedCount === 1 ? 'problem' : 'problems'}`);
        } else {
          showToast(quickText?'Answers ready — tap Solution for details.':'Solution ready.');
        }
      } catch (err) {
        showToast(err.message || 'Connect /api/solve on Vercel to auto-solve');
      } finally {
        textSolveInProgress = false;
        veSolveClockFinish('Interrupted',veResults.length);
        if (btn) btn.disabled = false;
      }
    }

    // Extract the printed question number so shuffled uploads are displayed in ascending order.
    function getScannedQuestionNumber(item) {
      const explicit = [
        item?.questionNumber, item?.question_number, item?.number,
        item?.problemNumber, item?.problem_number
      ].find(value => value !== undefined && value !== null && String(value).trim() !== '');

      if (explicit !== undefined) {
        const n = Number(String(explicit).match(/\d+/)?.[0]);
        if (Number.isFinite(n)) return n;
      }

      const question = String(item?.question || item?.prompt || '').trim();
      const patterns = [
        /^\s*(?:question|problem|item|no\.?|#)\s*[-.:#]?\s*(\d+)\b/i,
        /^\s*\(?(\d{1,3})\s*[).:\-]\s+/,
        /^\s*(\d{1,3})\s+(?=[A-Z(])/,
      ];

      for (const pattern of patterns) {
        const match = question.match(pattern);
        if (match) return Number(match[1]);
      }
      return null;
    }

    function sortScannedProblemsByQuestionNumber(problems) {
      return (Array.isArray(problems) ? problems : [])
        .map((problem, originalIndex) => ({
          problem,
          originalIndex,
          questionNumber: getScannedQuestionNumber(problem)
        }))
        .sort((a, b) => {
          // Numbered questions always come first, from the lowest number upward.
          if (a.questionNumber === null && b.questionNumber === null) {
            return a.originalIndex - b.originalIndex;
          }
          if (a.questionNumber === null) return 1;
          if (b.questionNumber === null) return -1;
          return a.questionNumber - b.questionNumber || a.originalIndex - b.originalIndex;
        })
        .map(entry => entry.problem);
    }

    function veSplitSolutionSteps(raw){
      const blocks={given:[],required:[],solution:[],verification:[]};
      let section='solution';
      // Preserve original math and legacy free-form steps; only move explicit headings.
      const lines=String(raw||'').replace(/\r\n/g,'\n').split('\n');
      let displayMath=false;
      for(const line of lines){
        const heading=!displayMath&&line.match(/^\s*(?:\d+[.)]\s*)?(Given(?: parameters)?|Required|Concept|Formula|Derivation|Substitution|Calculation|Solution|Verification|Unit conversion|Final answer)\s*:\s*(.*)$/i);
        if(heading){
          const name=heading[1].toLowerCase();
          section=name.startsWith('given')?'given':name==='required'?'required':name==='verification'?'verification':'solution';
          if(section==='solution'&&!/^(?:solution|calculation|substitution)$/i.test(name))blocks[section].push(heading[1]+':');
          if(heading[2])blocks[section].push(heading[2]);
        }else blocks[section].push(line);
        const delimiters=line.match(/\$\$|\\\[|\\\]/g)||[];
        if(delimiters.length%2)displayMath=!displayMath;
      }
      return Object.fromEntries(Object.entries(blocks).map(([k,v])=>[k,v.join('\n').trim()]));
    }
    function veCompactSolutionHtml(draft){
      const applicable=isApplicableField;
      const format=formatSolutionText;
      const answer='<div class="ve-scan-answer"><span>'+ (draft.reviewRequired?'Provisional answer · Review required':'Answer') +'</span><strong>'+escapeHtml(draft.answer)+'</strong><small>'+ (draft.calculationChecked?'Calculation checked — confirm givens':'AI answer · Not independently verified')+'</small></div>';
      const section=(label,body,cls='')=>'<section class="ve-scan-section '+cls+'"><h4>'+label+'</h4>'+body+'</section>';
      const detail=(label,body,open=false)=>applicable(body)?'<details class="ve-scan-extra"'+(open?' open':'')+'><summary>'+label+'</summary><div class="math-sheet-box ve-scan-math">'+format(body)+'</div></details>':'';
      const numerical=draft.itemType!=='THEORY'&&(draft.itemType==='FORMULA'||applicable(draft.formula)||applicable(draft.calculator));
      if(!numerical){
        const explanation=applicable(draft.steps)?draft.steps:draft.keypoints;
        const more=applicable(draft.keypoints)&&String(draft.keypoints).trim()!==String(explanation||'').trim()?detail('Additional notes',draft.keypoints,draft.reviewRequired):'';
        return answer+section('Explanation','<div class="math-sheet-box ve-scan-math">'+format(explanation||'Explanation unavailable.')+'</div>'+more,'ve-scan-theory');
      }
      const parts=veSplitSolutionSteps(draft.steps);
      const given=[parts.given?'Given:\n'+parts.given:'',parts.required?'Required:\n'+parts.required:''].filter(Boolean).join('\n');
      const notes=applicable(draft.keypoints)?detail('Conditions & important notes',draft.keypoints,draft.reviewRequired):'';
      const verify=detail('Verification details',parts.verification,draft.reviewRequired);
      const calculator=applicable(draft.calculator)?'<div class="ve-scan-calculator">'+formatCalculatorText(draft.calculator)+'</div>':'';
      const shortcut=applicable(draft.shortcut)?detail('Additional shortcut',draft.shortcut):'';
      const cards=[];
      if(given)cards.push(section('1. Given &amp; Required','<div class="math-sheet-box ve-scan-math">'+format(given)+'</div>'));
      if(applicable(draft.formula))cards.push(section('2. Formula','<div class="math-sheet-box ve-scan-math ve-centered-formula">'+format(draft.formula)+'</div>'));
      cards.push(section('3. Solution','<div class="math-sheet-box ve-scan-math">'+format(parts.solution||(!given?draft.steps:''))+'</div>'+notes+verify,'ve-scan-calculation'));
      if(calculator||shortcut)cards.push(section('4. Calculator Shortcut',calculator+shortcut,'ve-scan-calculator-section'));
      return answer+'<div class="ve-scan-solution-grid">'+cards.join('')+'</div>';
    }

    async function renderAutoResultCards(problems, {save = true, preserveReveal = false} = {}) {
      const expanded = new Set(preserveReveal ? lastSolvedDrafts.filter((draft, idx) => document.getElementById(`scan-reveal-btn-${idx}`)?.getAttribute('aria-expanded') === 'true').map(draft => draft.id) : []);
      veResults = problems.slice();
      currentBatchSavedIds = new Set();
      // Uploads may arrive shuffled; always process/display recognized question numbers low to high.
      const orderedProblems = sortScannedProblemsByQuestionNumber(problems);
      // Keep an existing printed question number; only assign a new number when none is present.
      const usedQuestionNumbers = new Set(
        orderedProblems.map(item => getScannedQuestionNumber(item)).filter(n => n !== null)
      );
      let nextGeneratedQuestionNumber = 1;
      lastSolvedDrafts = orderedProblems.map((item, idx) => {
        const existingQuestionNumber = getScannedQuestionNumber(item);
        let displayQuestionNumber = existingQuestionNumber;
        if (displayQuestionNumber === null) {
          while (usedQuestionNumbers.has(nextGeneratedQuestionNumber)) nextGeneratedQuestionNumber++;
          displayQuestionNumber = nextGeneratedQuestionNumber;
          usedQuestionNumbers.add(displayQuestionNumber);
          nextGeneratedQuestionNumber++;
        }
        return ({
        id: item.draftId || `w_${Date.now()}_${idx}`,
        subject: ['EE', 'ESAS', 'MATH'].includes(item.subject) ? item.subject : 'EE',
        itemType: item.itemType,
        questionNumber: existingQuestionNumber,
        displayQuestionNumber,
        question: existingQuestionNumber !== null && getScannedQuestionNumber({question:item.question}) === null ? `${existingQuestionNumber}. ${item.question || ''}` : (item.question || document.getElementById('new-item-prompt').value.trim()),
        keypoints: item.quickOnly || item.itemType==='THEORY' ? (item.keypoints || '') : vePrefixKeypoints(item.question,item.keypoints),
        formula: item.itemType !== 'THEORY' && isApplicableField(item.formula) ? item.formula : '',
        shortcut: item.itemType !== 'THEORY' && isApplicableField(item.shortcut) ? item.shortcut : '',
        formulaQuestion: '',
        formulaHowToUse: '',
        calculator: item.itemType !== 'THEORY' && isApplicableField(item.calculator) ? item.calculator : '',
        steps: item.steps || '',
        answer: veAnswerIdentity(item.question || document.getElementById('new-item-prompt').value.trim(),item.answer).display,
        distractors: Array.isArray(item.distractors) ? item.distractors : [],
        quickOnly: item.quickOnly === true,
        localSolver:item.localSolver===true,
        cacheHit:item.cacheHit===true,
        reviewRequired: item.reviewRequired === true || veChoiceConflict(item.question || '',item.answer),
        calculationChecked: item.calculationChecked === true,
        previousQuickAnswer: item.previousQuickAnswer || "",
        veOpen: item.veOpen === true,
        unverified: false
      });
      });

      const autoSavedCount = save ? await autoSaveDraftsToWorkedGuides(lastSolvedDrafts.filter(d=>!d.quickOnly)) : 0;

      const summary = document.getElementById('batch-solve-summary');
      const container = document.getElementById('auto-results-container');

      summary.textContent = autoSavedCount > 0
        ? `${lastSolvedDrafts.length} ${lastSolvedDrafts.length === 1 ? 'Problem' : 'Problems'} Solved • ${autoSavedCount} New Saved`
        : `${lastSolvedDrafts.length} ${lastSolvedDrafts.length === 1 ? 'Answer' : 'Answers'} Available`;
      container.innerHTML = '';
      const disclaimer=document.createElement('p');disclaimer.className='text-[11px] text-slate-400';disclaimer.textContent='Study aid — AI and local calculations may contain errors. Check the original question and units; flagged items need extra review.';container.appendChild(disclaimer);

      lastSolvedDrafts.forEach((draft, idx) => {
        if (draft.quickOnly) {
          const card=document.createElement('div');
          card.className='bg-[#112240] border border-[#1E3A5F] rounded-xl px-3 py-2 space-y-1';
          const longReview=draft.reviewRequired&&draft.answer.length>150;
          card.innerHTML=`<div class="flex items-center gap-2 flex-wrap"><span class="text-xs text-slate-400">${draft.questionNumber===null ? "Unnumbered item "+draft.displayQuestionNumber : "Q"+draft.questionNumber}</span><span class="flex-1 min-w-0 break-words text-sm font-bold ${draft.reviewRequired ? "text-amber-300" : draft.calculationChecked ? "text-emerald-400" : "text-slate-200"}">${escapeHtml(longReview?'Review required':draft.answer)}</span><button type="button" id="ve-detail-${escapeHtml(draft.id)}" class="border border-slate-600 rounded-full px-3 py-1 text-xs text-slate-200 font-semibold disabled:opacity-50">Solution</button></div><details class="text-[11px] text-slate-400"><summary class="cursor-pointer">Question · ${draft.localSolver ? (draft.cacheHit?'Repeated local calculation · rechecked':'Local calculation · check givens') : 'View question'}</summary><div class="mt-2 text-slate-200 ve-scan-question">${veFormatScanQuestion(draft.question)}</div></details>`;
          card.querySelector('button').onclick=()=>veOpenSolution(draft.id);
          if(longReview){const detail=document.createElement('details');detail.className='text-xs text-amber-300';const title=document.createElement('summary');title.className='cursor-pointer';title.textContent='Why review is needed';const reason=document.createElement('p');reason.className='mt-1 break-words';reason.textContent=draft.answer;detail.append(title,reason);card.appendChild(detail);}
          if(veQuickContext.get(draft.id)?.originalImage){
            const re=document.createElement('button');re.type='button';re.className='text-xs text-amber-300 underline';re.textContent=draft.reviewRequired?'Review original choices':'Re-read choices';re.onclick=()=>veRecheckChoice(draft.id);card.appendChild(re);
          }
          if(draft.reviewRequired){const note=document.createElement('p');note.className='text-xs text-amber-300';note.textContent='Needs review — verify the original question and choices.';card.appendChild(note);}
          container.appendChild(card);return;
        }
        const badgeColor = draft.subject === 'EE' ? 'text-emerald-400 bg-emerald-500/15 border-emerald-500/30' :
                           draft.subject === 'ESAS' ? 'text-sky-400 bg-sky-500/15 border-sky-500/30' :
                           'text-amber-400 bg-amber-400/15 border-amber-400/30';

        const compactSolution=veCompactSolutionHtml(draft);

        const card = document.createElement('div');
        card.className = 'bg-[#081224] border border-[#1E3A5F] rounded-2xl p-3.5 space-y-3';
        card.innerHTML = `
          <div class="flex items-center justify-between gap-2 flex-wrap">
            <div class="flex items-center gap-1.5">
              <span class="text-xs text-slate-400">Q${draft.questionNumber ?? draft.displayQuestionNumber}</span>
              <span class="text-[10px] font-bold uppercase px-2.5 py-0.5 rounded border ${badgeColor}">${escapeHtml(draft.subject)}</span>
            </div>
            <button type="button" id="scan-reveal-btn-${idx}" aria-expanded="false"
              onclick="toggleScanReveal(${idx})"
              class="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-amber-400/15 hover:bg-amber-400/25 border border-amber-400/40 text-amber-300 font-bold text-xs transition cursor-pointer">
              <span class="arrow-glyph font-mono-code text-sm">→</span>
              <span class="arrow-label">Show solution</span>
            </button>
            <button type="button" onclick="veReportIncorrect(${idx})" class="text-xs text-rose-300 underline px-2 py-1">Report incorrect answer</button>
          </div>

          ${draft.localSolver ? '<p class="text-[11px] text-emerald-300">Smart Vault local calculation · Check givens and assumptions</p>' : ''}
          <details class="text-xs text-slate-400"><summary class="cursor-pointer">Original question</summary><div class="mt-2 text-white leading-relaxed ve-scan-question">${veFormatScanQuestion(draft.question)}</div></details>
          ${draft.previousQuickAnswer && !veAnswersAgree(draft.question,draft.previousQuickAnswer,draft.answer) ? `<p class="text-xs text-amber-300">Quick answer differed: ${escapeHtml(draft.previousQuickAnswer)}. Review the detailed answer before saving.</p>` : ''}

          <div id="scan-reveal-panel-${idx}" class="hidden space-y-3 pt-2 border-t border-[#1E3A5F]">
            ${compactSolution}
          </div>

          <button type="button" onclick="switchTab('vault'); veVaultView('GUIDES');"
            class="w-full py-2.5 rounded-xl bg-emerald-500/20 hover:bg-emerald-500/30 border border-emerald-500/40 text-emerald-300 font-heading font-extrabold text-xs uppercase transition">
            ${!save ? 'Save / View Worked Guides' : autoSavedCount > 0 ? 'Saved to Worked Guides • View All →' : 'View in Worked Guides →'}
          </button>
        `;
        container.appendChild(card);
        if (draft.veOpen) {
          const saveButton=card.querySelector('button[onclick^="switchTab"]');
          if(saveButton){saveButton.removeAttribute('onclick');saveButton.textContent=draft.reviewRequired?'Review required — cannot save':'Save detailed solution';saveButton.disabled=draft.reviewRequired;saveButton.onclick=()=>veSaveDetail(draft.id);}
        }
        if(veQuickContext.get(draft.id)?.originalImage){const re=document.createElement('button');re.type='button';re.className='text-xs text-amber-300 underline';re.textContent='Re-read original choices';re.onclick=()=>veRecheckChoice(draft.id);card.appendChild(re);}
        if (expanded.has(draft.id) || draft.veOpen || veMode==='detail') toggleScanReveal(idx);
      });

      const wrapper = document.getElementById('auto-result-wrapper');
      wrapper.classList.remove('hidden');
      typesetMath(wrapper);
      return autoSavedCount;
    }

    const starterWorkedItems = () => [
  {
    "id": "w_ee_1",
    "subject": "EE",
    "question": "A 230 V DC source supplies a 46 Ω resistor. Find the current.",
    "keypoints": "Ideal DC resistive circuit.",
    "formula": "$$I=V/R$$",
    "steps": "230 ÷ 46 = 5 A.",
    "calculator": "230 ÷ 46",
    "answer": "5 A",
    "starterExample": true,
    "calculationChecked": true
  },
  {
    "id": "w_ee_2",
    "subject": "EE",
    "question": "A balanced three-phase load draws 10 A at 400 V line-to-line and 0.8 lagging power factor. Find real power.",
    "keypoints": "Use RMS line values and balanced sinusoidal conditions.",
    "formula": "$$P=\\sqrt{3}V_L I_L\\cos\\theta$$",
    "steps": "√3 × 400 × 10 × 0.8 = 5542.56 W.",
    "calculator": "√3 × 400 × 10 × 0.8",
    "answer": "5.543 kW",
    "starterExample": true,
    "calculationChecked": true
  },
  {
    "id": "w_ee_3",
    "subject": "EE",
    "question": "A 4-pole, 60 Hz induction motor runs at 1746 rpm. Find synchronous speed and percent slip.",
    "keypoints": "Slip is measured relative to synchronous speed.",
    "formula": "$$N_s=120f/P,\\quad s=(N_s-N_r)/N_s$$",
    "steps": "Ns = 120 × 60 ÷ 4 = 1800 rpm.\nSlip = (1800 − 1746) ÷ 1800 × 100% = 3%.",
    "calculator": "120 × 60 ÷ 4; (1800 − 1746) ÷ 1800 × 100",
    "answer": "1800 rpm; 3%",
    "starterExample": true,
    "calculationChecked": true
  },
  {
    "id": "w_ee_4",
    "subject": "EE",
    "question": "An ideal transformer has 500 primary turns and 100 secondary turns. Primary RMS voltage is 230 V. Find secondary voltage.",
    "keypoints": "Ideal transformer; same sinusoidal flux links both windings.",
    "formula": "$$V_2=V_1N_2/N_1$$",
    "steps": "230 × 100 ÷ 500 = 46 V.",
    "calculator": "230 × 100 ÷ 500",
    "answer": "46 V",
    "starterExample": true,
    "calculationChecked": true
  },
  {
    "id": "w_ee_5",
    "subject": "EE",
    "question": "A linear coil carries 2 A with flux linkage of 4 Wb-turns. Find inductance.",
    "keypoints": "Flux linkage already includes the turn count.",
    "formula": "$$L=\\lambda/I$$",
    "steps": "L = 4 ÷ 2 = 2 H.",
    "calculator": "4 ÷ 2",
    "answer": "2 H",
    "starterExample": true,
    "calculationChecked": true
  },
  {
    "id": "w_esas_1",
    "subject": "ESAS",
    "question": "An equipment purchase of ₱10,000 earns 5% annual compound interest for two years in a hypothetical fund. Find future value of the initial amount.",
    "keypoints": "Single initial amount, annual compounding, no additional cash flows.",
    "formula": "$$F=P(1+i)^n$$",
    "steps": "10000 × 1.05² = 11025.",
    "calculator": "10000 × 1.05²",
    "answer": "₱11,025",
    "starterExample": true,
    "calculationChecked": true
  },
  {
    "id": "w_esas_2",
    "subject": "ESAS",
    "question": "A 10 kg object moves at 6 m/s. Find translational kinetic energy.",
    "keypoints": "Classical mechanics; speed in m/s.",
    "formula": "$$KE=\\frac12mv^2$$",
    "steps": "0.5 × 10 × 6² = 180 J.",
    "calculator": "0.5 × 10 × 6²",
    "answer": "180 J",
    "starterExample": true,
    "calculationChecked": true
  },
  {
    "id": "w_esas_3",
    "subject": "ESAS",
    "question": "A heat engine absorbs 800 kJ and rejects 500 kJ per cycle. Find thermal efficiency.",
    "keypoints": "Cyclic engine; net work equals heat input minus heat rejected.",
    "formula": "$$\\eta=(Q_H-Q_L)/Q_H$$",
    "steps": "Net work = 800 − 500 = 300 kJ.\nEfficiency = 300 ÷ 800 × 100% = 37.5%.",
    "calculator": "(800 − 500) ÷ 800 × 100",
    "answer": "37.5%",
    "starterExample": true,
    "calculationChecked": true
  },
  {
    "id": "w_esas_4",
    "subject": "ESAS",
    "question": "A 20 kN axial tensile force acts on a uniform bar with cross-section 200 mm². Find average normal stress.",
    "keypoints": "Uniform axial loading; 1 N/mm² = 1 MPa.",
    "formula": "$$\\sigma=F/A$$",
    "steps": "20000 ÷ 200 = 100 N/mm².",
    "calculator": "20000 ÷ 200",
    "answer": "100 MPa",
    "starterExample": true,
    "calculationChecked": true
  },
  {
    "id": "w_esas_5",
    "subject": "ESAS",
    "question": "A 0.5 mol quantity of solute is dissolved to make 2 L of solution. Find molarity.",
    "keypoints": "Use total solution volume, not solvent volume.",
    "formula": "$$M=n/V$$",
    "steps": "0.5 ÷ 2 = 0.25 mol/L.",
    "calculator": "0.5 ÷ 2",
    "answer": "0.25 M",
    "starterExample": true,
    "calculationChecked": true
  },
  {
    "id": "w_math_1",
    "subject": "MATH",
    "question": "Find the unilateral Laplace transform of 5e^(−3t), t ≥ 0.",
    "keypoints": "For real s > −3 the integral converges; complex region Re(s) > −3.",
    "formula": "$$\\mathcal L\\{5e^{-3t}\\}=\\frac5{s+3}$$",
    "steps": "Factor out 5 and apply the exponential transform.",
    "calculator": "Symbolic transform; no numerical calculator required.",
    "answer": "5/(s + 3)",
    "starterExample": true,
    "calculationChecked": true
  },
  {
    "id": "w_math_2",
    "subject": "MATH",
    "question": "Convert 6 + j8 into polar form, using degrees.",
    "keypoints": "First quadrant; angle measured from positive real axis.",
    "formula": "$$r=\\sqrt{x^2+y^2},\\quad\\theta=\\operatorname{atan2}(y,x)$$",
    "steps": "Magnitude = √(36 + 64) = 10.\nAngle = tan⁻¹(8/6) = 53.13°.",
    "calculator": "DEG: √(6² + 8²); tan⁻¹(8 ÷ 6)",
    "answer": "10∠53.13°",
    "starterExample": true,
    "calculationChecked": true
  },
  {
    "id": "w_math_3",
    "subject": "MATH",
    "question": "Evaluate the integral of cos(x) from 0 to π/2.",
    "keypoints": "Angles in radians.",
    "formula": "$$\\int_0^{\\pi/2}\\cos x\\,dx=[\\sin x]_0^{\\pi/2}$$",
    "steps": "sin(π/2) − sin(0) = 1.",
    "calculator": "RAD: sin(π ÷ 2) − sin(0)",
    "answer": "1",
    "starterExample": true,
    "calculationChecked": true
  },
  {
    "id": "w_math_4",
    "subject": "MATH",
    "question": "Solve the simultaneous equations 2x + y = 7 and x − y = 2.",
    "keypoints": "Add the equations to eliminate y.",
    "formula": "$$3x=9$$",
    "steps": "x = 3; y = x − 2 = 1.\nCheck: 2(3)+1 = 7; 3−1 = 2.",
    "calculator": "Simultaneous equation mode, if supported: rows (2,1,7), (1,−1,2).",
    "answer": "x = 3, y = 1",
    "starterExample": true,
    "calculationChecked": true
  },
  {
    "id": "w_math_5",
    "subject": "MATH",
    "question": "Find the eigenvalues of the matrix with rows (4,1) and (2,3).",
    "keypoints": "Solve the characteristic equation det(A − λI) = 0.",
    "formula": "$$(4-\\lambda)(3-\\lambda)-2=0$$",
    "steps": "λ² − 7λ + 10 = 0.\n(λ − 5)(λ − 2) = 0.",
    "calculator": "Quadratic mode: coefficients 1, −7, 10.",
    "answer": "λ = 5, 2",
    "starterExample": true,
    "calculationChecked": true
  }
];

    function restoreLastLoginEmail() {
      const lastEmail = localStorage.getItem(STORAGE_LAST_EMAIL_KEY) || '';
      const emailInput = document.getElementById('login-email');
      const passwordInput = document.getElementById('login-password');
      if (emailInput) emailInput.value = lastEmail;
      if (passwordInput) passwordInput.value = '';
    }

    function showAuthError(msg) {
      const box = document.getElementById('auth-error');
      if (!msg) { box.classList.add('hidden'); box.textContent = ''; }
      else { box.textContent = msg; box.classList.remove('hidden'); }
    }

    function setRegStep(isPinSent) {
      document.getElementById('reg-details-step').classList.toggle('hidden', isPinSent);
      document.getElementById('reg-otp-step').classList.toggle('hidden', !isPinSent);
    }

    function switchAuthMode(mode) {
      showAuthError('');
      setRegStep(false);
      document.getElementById('login-form').classList.toggle('hidden', mode !== 'login');
      document.getElementById('register-form').classList.toggle('hidden', mode !== 'register');
      document.getElementById('auth-tab-login').className = mode === 'login' ? 'py-1.5 rounded-lg text-xs font-bold bg-amber-400 text-slate-950 transition cursor-pointer' : 'py-1.5 rounded-lg text-xs font-bold text-slate-400 hover:text-white transition cursor-pointer';
      document.getElementById('auth-tab-register').className = mode === 'register' ? 'py-1.5 rounded-lg text-xs font-bold bg-amber-400 text-slate-950 transition cursor-pointer' : 'py-1.5 rounded-lg text-xs font-bold text-slate-400 hover:text-white transition cursor-pointer';
    }

    function startOtpCooldown(seconds = 60) {
      otpCooldownSeconds = seconds;
      if (otpCooldownTimer) clearInterval(otpCooldownTimer);
      const resendBtn = document.getElementById('reg-resend-pin-btn');
      const statusEl = document.getElementById('reg-resend-status');

      const updateUi = () => {
        if (otpCooldownSeconds > 0) {
          if (resendBtn) resendBtn.disabled = true;
          if (statusEl) statusEl.textContent = `Resend in ${otpCooldownSeconds}s`;
          otpCooldownSeconds -= 1;
        } else {
          if (resendBtn) resendBtn.disabled = false;
          if (statusEl) statusEl.textContent = "Didn't get a code?";
          clearInterval(otpCooldownTimer);
          otpCooldownTimer = null;
        }
      };

      updateUi();
      otpCooldownTimer = setInterval(updateUi, 1000);
    }

    function handleRegisterFormSubmit(event) {
      if (event) event.preventDefault();
      const otpStepVisible = !document.getElementById('reg-otp-step').classList.contains('hidden');
      if (otpStepVisible) {
        handleVerifyRegisterPin(event);
      } else {
        triggerRegisterPinSend(event);
      }
    }

    const VE_TERMS_VERSION = '2026-12-11';
    function veRegistrationAgreed() {
      const checkbox=document.getElementById('reg-terms-agree');
      if(checkbox?.checked) return true;
      showAuthError('Please read and agree to the Terms of Use and acknowledge the Privacy Notice before creating an account.');
      setRegStep(false);
      checkbox?.focus();
      return false;
    }

    function triggerRegisterPinSend(event) {
      if (event) event.preventDefault();
      showAuthError('');
      if (!veRegistrationAgreed()) return;

      const nameInput = document.getElementById('reg-name');
      const emailInput = document.getElementById('reg-email');
      const passwordInput = document.getElementById('reg-password');

      if (!nameInput.value.trim()) {
        showAuthError('Please enter your Full Name.');
        nameInput.focus();
        return;
      }
      if (!emailInput.value.trim() || !emailInput.checkValidity()) {
        showAuthError('Please enter a valid Email Address.');
        emailInput.focus();
        return;
      }
      if (passwordInput.value.length < 6) {
        showAuthError('Password must be at least 6 characters.');
        passwordInput.focus();
        return;
      }

      handleSendRegisterPin(event);
    }

    async function handlePasswordLogin(event) {
      event.preventDefault();
      showAuthError('');
      if (!supabaseClient) {
        showAuthError('Authentication service is unavailable. Refresh and try again.');
        return;
      }

      const btn = document.getElementById('login-submit-btn');
      const email = document.getElementById('login-email').value.trim().toLowerCase();
      const password = document.getElementById('login-password').value;

      if (btn) btn.disabled = true;
      let data,error;
      try { ({data,error}=await supabaseClient.auth.signInWithPassword({email,password})); }
      catch (err) {
        if(btn)btn.disabled=false;
        console.error('Sign-in request failed:',err);
        showAuthError('Could not connect to the sign-in service. Please retry.');
        return;
      }
      if (error || !data?.user) {
        if (btn) btn.disabled = false;
        showAuthError(error?.message || 'Invalid email or password.');
        return;
      }

      currentAuthUser = data.user;
      try { localStorage.setItem(STORAGE_LAST_EMAIL_KEY,email); } catch {}
      try {
        const profile = await fetchOrCreateProfile(data.user);
        await loadUserIntoPortal(profile);
      } catch (err) {
        console.error('Authenticated portal initialization failed:',err);
        showAuthError('Signed in, but the portal could not load. Refresh to retry.');
      } finally {
        if (btn) btn.disabled = false;
      }
    }

    async function handleSendRegisterPin(event) {
      if (event) event.preventDefault();
      showAuthError('');
      if (!veRegistrationAgreed()) return;
      if (otpCooldownSeconds > 0) {
        showAuthError(`Please wait ${otpCooldownSeconds}s before requesting another PIN.`);
        return;
      }
      if (!supabaseClient) {
        showAuthError('Authentication service is unavailable. Refresh and try again.');
        return;
      }

      const sendBtn = document.getElementById('reg-send-pin-btn');
      const resendBtn = document.getElementById('reg-resend-pin-btn');
      if (sendBtn) sendBtn.disabled = true;
      if (resendBtn) resendBtn.disabled = true;

      const name = document.getElementById('reg-name').value.trim();
      const email = document.getElementById('reg-email').value.trim().toLowerCase();
      const password = document.getElementById('reg-password').value;
      const batch = document.getElementById('reg-batch').value;

      const acceptedAt = new Date().toISOString();
      const { error } = await supabaseClient.auth.signInWithOtp({
        email,
        options: {
          shouldCreateUser: true,
          data: { name, batch, terms_version: VE_TERMS_VERSION, terms_accepted_at: acceptedAt, privacy_notice_version: VE_TERMS_VERSION }
        }
      });

      if (sendBtn) sendBtn.disabled = false;

      if (error) {
        if (resendBtn) resendBtn.disabled = false;
        showAuthError(error.message || 'Could not send one-time PIN.');
        return;
      }

      pendingRegSignup = { name, email, password, batch, acceptedAt };
      localStorage.setItem(STORAGE_LAST_EMAIL_KEY, email);
      document.getElementById('reg-otp-target').textContent = email;
      document.getElementById('reg-otp-code').value = '';
      setRegStep(true);
      startOtpCooldown(60);
      showToast('One-time PIN sent to your email!');
    }

    async function handleVerifyRegisterPin(event) {
      if (event) event.preventDefault();
      showAuthError('');
      if (!veRegistrationAgreed()) return;
      if (!supabaseClient) {
        showAuthError('Authentication service is unavailable. Refresh and try again.');
        return;
      }

      if (!pendingRegSignup) {
        showAuthError('Enter your registration details first.');
        setRegStep(false);
        return;
      }

      const token = document.getElementById('reg-otp-code').value.trim();
      if (!/^[0-9]{6,8}$/.test(token)) {
        showAuthError('Enter the 6-to-8 digit one-time PIN from your email.');
        document.getElementById('reg-otp-code').focus();
        return;
      }

      const btn = document.getElementById('reg-verify-pin-btn');
      if (btn) btn.disabled = true;

      const { data, error } = await supabaseClient.auth.verifyOtp({
        email: pendingRegSignup.email,
        token,
        type: 'email'
      });

      if (error || !data.user) {
        if (btn) btn.disabled = false;
        showAuthError(error?.message || 'Invalid or expired PIN.');
        return;
      }

      const { error: pwError } = await supabaseClient.auth.updateUser({
        password: pendingRegSignup.password,
        data: {
          name: pendingRegSignup.name,
          batch: pendingRegSignup.batch,
          terms_version: VE_TERMS_VERSION,
          terms_accepted_at: pendingRegSignup.acceptedAt,
          privacy_notice_version: VE_TERMS_VERSION
        }
      });

      if (pwError) {
        if (btn) btn.disabled = false;
        showAuthError(pwError.message || 'PIN verified, but could not save password.');
        return;
      }

      currentAuthUser = data.user;
      localStorage.setItem(STORAGE_LAST_EMAIL_KEY, pendingRegSignup.email);
      const regMeta = { ...pendingRegSignup };
      pendingRegSignup = null;
      setRegStep(false);

      try {
        const profile = await fetchOrCreateProfile(data.user, regMeta);
        await loadUserIntoPortal(profile);
      } catch (err) {
        showAuthError(err.message || 'Could not create profile.');
      } finally {
        if (btn) btn.disabled = false;
      }
    }

    let veAccountRole='regular';
    let veLabsFormulaGeneration=0;
    const veLabsFormulaItems=new Set();
    let veLabsLoadState='idle',veLabsLoadTask=null;
    function veCanUsePrivateFormulas(){return !!currentAuthUser?.id&&veAccountRole==='owner';}
    function veVaultAccessUI(){
      const allowed=veCanUsePrivateFormulas();
      const tile=document.getElementById('ve-labs-formula-tile'),label=document.getElementById('ve-labs-formula-access'),role=document.getElementById('ve-vault-role'),base=document.getElementById('ve-foundation-formula-count');
      if(tile){tile.disabled=!allowed;tile.hidden=!allowed;tile.classList.toggle('hidden',!allowed);}
      if(label)label.textContent=allowed?(veLabsFormulaItems.size?veLabsFormulaItems.size+' early-access formulas':({idle:'Owner early access · Open collection',loading:'Loading private formulas…',empty:'No private formulas available',error:'Could not load · Tap to retry'}[veLabsLoadState]||'Owner early access')):'Owner only';
      if(role)role.textContent=veAccountRole==='owner'?'Owner · Development':veAccountRole==='beta'?'Beta · Experimental':'Regular · Stable';
      if(base)base.textContent=veVaultDataReady?veVaultData.filter(x=>x.type==='FORMULA'&&!veLabsFormulaItems.has(x)).length+' formulas · all accounts':'Formulas · all accounts';
      const badge=document.getElementById('vault-count-badge');
      if(badge)badge.textContent=veVaultDataReady?veVaultData.filter(x=>!veLabsFormulaItems.has(x)||allowed).length+' Library Items':'Study library';
    }
    function veClearLabsFormulas(){
      veLabsFormulaGeneration++;veLabsLoadState='idle';veLabsLoadTask=null;
      for(let i=veVaultData.length-1;i>=0;i--)if(veLabsFormulaItems.has(veVaultData[i]))veVaultData.splice(i,1);
      veLabsFormulaItems.clear();
      if(activeVaultScope==='labs')veVaultView('MENU');
      veVaultAccessUI();
      if(document.getElementById('vault-list'))filterVault();
    }
    function veLoadLabsFormulas(){
      if(!veCanUsePrivateFormulas()||!supabaseClient)return Promise.resolve();
      if(veLabsLoadTask)return veLabsLoadTask;
      if(veLabsLoadState==='loaded')return Promise.resolve();
      const uid=currentAuthUser.id,generation=veLabsFormulaGeneration;
      veLabsLoadState='loading';veVaultAccessUI();
      const valid=()=>generation===veLabsFormulaGeneration&&currentAuthUser?.id===uid&&veCanUsePrivateFormulas();
      const task=(async()=>{
        try{
          const {data,error}=await supabaseClient.from('ve_labs_formulas').select('entry').order('title');
          if(error)throw error;
          if(!valid())return;
          for(const row of data||[]){
            const item=row.entry?.phase1_preview||row.entry;
            if(!item||item.type!=='FORMULA'||!item.title||veVaultData.some(x=>x.title===item.title))continue;
            veVaultData.push(item);veLabsFormulaItems.add(item);
          }
          veLabsLoadState=veLabsFormulaItems.size?'loaded':'empty';
        }catch(e){if(valid()){veLabsLoadState='error';console.warn('VoltLabs formula loading failed',e);}}
        finally{if(valid()){veLabsLoadTask=null;veVaultAccessUI();if(veVaultLibraryVisible()&&activeVaultScope==='labs')filterVault();}}
      })();
      veLabsLoadTask=task;return task;
    }
    function veCanUsePractice(){return !!currentAuthUser?.id&&['owner','beta'].includes(veAccountRole);}
    function veCanUseEngineering(){return !!currentAuthUser?.id&&['owner','beta'].includes(veAccountRole);}
    function veEngAccessUI(){const ok=veCanUseEngineering(),tile=document.getElementById('ve-eng-tile'),label=document.getElementById('ve-eng-access');if(tile)tile.disabled=!ok;if(label)label.textContent=ok?'Beta / Owner':'🔒 Beta access';if(!ok){const panel=document.getElementById('ve-vault-engineering');if(panel&&!panel.classList.contains('hidden'))veVaultView('MENU');document.getElementById('ve-eng-fields')?.replaceChildren();const answer=document.getElementById('ve-eng-answer');if(answer)answer.textContent='';const extra=document.getElementById('ve-eng-power');if(extra){extra.hidden=true;extra.replaceChildren();}}}
    function veResetRole(preserveClock=false){
      veExperimentalRoleUid=null;
      globalThis.veSecureQuiz?.reset();globalThis.veResetVaultPractice?.();veHistoryStates.clear();veVaultOrderCache.clear();veVaultRelatedTrail.length=0;vePaintVaultBack();
      veOwnerQuizReset();
      document.getElementById('ve-scan-diagnostics')?.remove();
      if(!preserveClock){veClockRoleRefresh=null;veSolveClockClear();}else document.getElementById('ve-solve-clock')?.remove();
      const hybrid=document.getElementById('ve-hybrid-stats');if(hybrid){hybrid.open=false;hybrid.querySelectorAll('[data-hybrid]').forEach(e=>e.textContent='0');}
      window.veResetBoardPilot?.();window.veResetMockMonitor?.();
      const ownerMockSwitch=document.getElementById('ve-owner-mock-switch');if(ownerMockSwitch)ownerMockSwitch.hidden=true;
      window.veResetUserDirectory?.();
      veAccountRole='regular';veClearLabsFormulas();veEngAccessUI();veScanAccessUI();
      document.getElementById('ve-beta-request-panel').hidden=true;
      document.getElementById('ve-beta-request-status').textContent='';
      document.getElementById('ve-beta-request-button').disabled=true;
      document.getElementById('ve-beta-request-list').replaceChildren();document.getElementById('ve-beta-count').hidden=true;document.getElementById('ve-beta-count').textContent='';
      const panel=document.getElementById('ve-owner-center');if(panel){panel.hidden=true;panel.open=false;}
      const label=document.getElementById('ve-account-role');if(label)label.textContent='Account: Regular · Stable';
      for(const id of ['ve-beta-email','ve-owner-status','ve-owner-stats','ve-notify-status','ve-notify-events']){const el=document.getElementById(id);if(el){if(id==='ve-beta-email')el.value='';else el.textContent='';}}
    }
    async function veLoadRole(){
      // Preserve the active or completed clock across same-account role refreshes.
      const preservedClock=veSolveClock?.owner===currentAuthUser?.id?veSolveClock:null;
      veClockRoleRefresh=preservedClock?currentAuthUser?.id:null;
      veResetRole(!!preservedClock);const uid=currentAuthUser?.id;if(!uid||!supabaseClient){veClockRoleRefresh=null;veSolveClockClear();return;}
      try{const {data,error}=await supabaseClient.from('ve_account_roles').select('role').eq('user_id',uid).maybeSingle();
      if(currentAuthUser?.id!==uid)return;if(error)throw error;
      veAccountRole=['owner','beta'].includes(data?.role)?data.role:'regular';veExperimentalRoleUid=uid;veEngAccessUI();veScanAccessUI();// Owner pilot is deliberately not mounted in the normal Quiz interface.
      veClockRoleRefresh=null;
      if(!veSolveClockAllowed())veSolveClockClear();else if(veSolveClock)veSolveClockPaint();
      document.getElementById('ve-account-role').textContent='Account: '+({owner:'Owner · Development',beta:'Beta · Experimental',regular:'Regular · Stable'}[veAccountRole]);
      document.getElementById('ve-owner-center').hidden=veAccountRole!=='owner';
      if(['owner','beta','regular'].includes(veAccountRole)){const ownerMockSwitch=document.getElementById('ve-owner-mock-switch');if(ownerMockSwitch)ownerMockSwitch.hidden=false;window.veShowBoardPilot?.();}
      if(veAccountRole==='owner'){veShowOwnerStats();veLoadNotifications();veLoadBetaRequests();}else if(veAccountRole==='regular'){veLoadBetaStatus();}
      // Private Vault data is fetched only when the Vault is opened.
      }catch{if(currentAuthUser?.id===uid){veClockRoleRefresh=null;veSolveClockClear();document.getElementById('ve-account-role').textContent='Account: role unavailable';}}
    }
    async function veLoadBetaStatus(){
      const uid=currentAuthUser?.id;if(!uid||veAccountRole!=='regular')return;
      const panel=document.getElementById('ve-beta-request-panel'),btn=document.getElementById('ve-beta-request-button'),status=document.getElementById('ve-beta-request-status');
      panel.hidden=false;btn.disabled=true;status.textContent='Checking request…';
      try{const {data,error}=await supabaseClient.from('ve_beta_requests').select('status').eq('user_id',uid).maybeSingle();if(currentAuthUser?.id!==uid||veAccountRole!=='regular')return;if(error)throw error;const state=data?.status;btn.disabled=!!state;status.textContent=state==='pending'?'Pending approval.':state==='declined'?'Request declined.':state==='approved'?'Previous request approved. Contact support if access was revoked.':'';}catch{if(currentAuthUser?.id===uid){status.textContent='Could not check request. Sign in again to retry.';}}
    }
    async function veRequestBeta(){
      const uid=currentAuthUser?.id;if(!uid||veAccountRole!=='regular')return;
      const btn=document.getElementById('ve-beta-request-button'),status=document.getElementById('ve-beta-request-status');if(btn.disabled)return;btn.disabled=true;
      try{const {data,error}=await supabaseClient.rpc('ve_request_beta');if(currentAuthUser?.id!==uid||veAccountRole!=='regular')return;if(error)throw error;status.textContent=data==='pending'?'Pending approval.':data==='approved'?'Already approved. Sign in again to refresh your account.':'Request declined.';}catch{if(currentAuthUser?.id===uid){btn.disabled=false;status.textContent='Could not send request. Please retry.';}}
    }
    async function veLoadBetaRequests(){
      const uid=currentAuthUser?.id;if(!uid||veAccountRole!=='owner')return;
      const list=document.getElementById('ve-beta-request-list');list.textContent='Loading…';
      try{const {data,error}=await supabaseClient.rpc('ve_list_beta_requests');if(currentAuthUser?.id!==uid||veAccountRole!=='owner')return;if(error)throw error;const count=document.getElementById('ve-beta-count');count.hidden=!data?.length;count.textContent=data?.length===100?'100+ pending':(data?.length||0)+' pending';list.replaceChildren();if(!data?.length){list.textContent='No pending requests.';return;}for(const item of data){const row=document.createElement('div');row.className='border-t border-[#1E3A5F] pt-2 space-y-2';const label=document.createElement('p');label.className='text-xs text-slate-300 break-all';label.textContent=item.email;row.append(label);for(const approve of [true,false]){const b=document.createElement('button');b.type='button';b.className='text-xs rounded border border-[#1E3A5F] px-2 py-1 mr-2 '+(approve?'text-emerald-300':'text-rose-300');b.textContent=approve?'Approve':'Decline';b.onclick=async()=>{if(currentAuthUser?.id!==uid||veAccountRole!=='owner')return;for(const x of row.querySelectorAll('button'))x.disabled=true;try{const {error}=await supabaseClient.rpc('ve_decide_beta_request',{p_user:item.user_id,p_approve:approve});if(error)throw error;if(currentAuthUser?.id===uid)veLoadBetaRequests();}catch{if(currentAuthUser?.id===uid){label.textContent='Update failed. Refresh requests to retry.';for(const x of row.querySelectorAll('button'))x.disabled=false;}}};row.append(b);}list.append(row);}}catch{if(currentAuthUser?.id===uid)list.textContent='Could not load requests.';}
    }
    async function veManageBeta(enable){
      if(veAccountRole!=='owner'||!currentAuthUser?.id)return;
      const uid=currentAuthUser.id;const email=document.getElementById('ve-beta-email');const status=document.getElementById('ve-owner-status');
      if(!email.value.trim()||!email.checkValidity()){status.textContent='Enter a valid registered email.';return;}
      status.textContent='Updating role…';
      try{const {data,error}=await supabaseClient.rpc('ve_manage_beta',{target_email:email.value.trim(),enable_beta:enable});if(currentAuthUser?.id!==uid||veAccountRole!=='owner')return;if(error)throw error;status.textContent='Account role updated: '+data+'. The tester should sign in again.';}catch(e){if(currentAuthUser?.id===uid)status.textContent=e.message||'Role update failed.';}
    }
    async function veLoadNotifications(){
      if(veAccountRole!=='owner')return;const uid=currentAuthUser?.id;const status=document.getElementById('ve-notify-status');const events=document.getElementById('ve-notify-events');
      const checks=[...document.querySelectorAll('[data-ve-notify]')];checks.forEach(x=>x.disabled=true);
      try{const [s,e]=await Promise.all([supabaseClient.from('ve_notification_settings').select('usage,provider,security,website,summary').eq('id',1).single(),supabaseClient.from('ve_notification_events').select('day,kind,source,occurrences,sent_at').order('updated_at',{ascending:false}).limit(20)]);if(currentAuthUser?.id!==uid||veAccountRole!=='owner')return;if(s.error||e.error)throw Error('Could not load notifications');checks.forEach(x=>{x.checked=!!s.data[x.dataset.veNotify];x.disabled=false;});const labels={usage80:'AI budget 80%',usage100:'AI budget 100%',provider:'Provider failures',security:'Security events',website:'Website errors',summary:'Daily summary'};events.textContent=(e.data||[]).filter(x=>x.kind!=='provider'||x.occurrences>=3).map(x=>x.day+' · '+labels[x.kind]+(x.source?' · '+x.source:'')+' · '+x.occurrences+(x.sent_at?' · emailed':'')).join('\n')||'No qualifying alerts recorded.';status.textContent='Preferences loaded. Email delivery requires server configuration.';}catch{if(currentAuthUser?.id===uid)status.textContent='Could not load notification settings.';}
    }
    async function veSaveNotifications(){
      if(veAccountRole!=='owner')return;const uid=currentAuthUser?.id;const checks=[...document.querySelectorAll('[data-ve-notify]')];if(checks.some(x=>x.disabled))return;const values=Object.fromEntries(checks.map(x=>[x.dataset.veNotify,x.checked]));const status=document.getElementById('ve-notify-status');try{const {error}=await supabaseClient.from('ve_notification_settings').update(values).eq('id',1).select('id').single();if(currentAuthUser?.id!==uid)return;if(error)throw error;status.textContent='Notification preferences saved.';}catch{if(currentAuthUser?.id===uid)status.textContent='Could not save preferences.';}
    }
    async function veShowOwnerStats(){
      if(veAccountRole!=='owner')return;const uid=currentAuthUser?.id;const el=document.getElementById('ve-owner-stats');
      const date=new Intl.DateTimeFormat('en-CA',{timeZone:'Asia/Manila',year:'numeric',month:'2-digit',day:'2-digit'}).formatToParts(new Date());const v=k=>date.find(p=>p.type===k).value;const day=v('year')+'-'+v('month')+'-'+v('day');
      try{const [g,u]=await Promise.all([supabaseClient.from('ve_ai_daily_global').select('attempts').eq('day',day).maybeSingle(),supabaseClient.from('ve_ai_daily_user').select('attempts,scans').eq('day',day).eq('user_id',uid).maybeSingle()]);if(currentAuthUser?.id!==uid||veAccountRole!=='owner')return;if(g.error||u.error)throw Error('Usage unavailable');const stats=veHybridStore('stats',uid)||{};el.textContent='Global provider attempts: '+(g.data?.attempts||0)+' / 300\nMy scan starts: '+(u.data?.scans||0)+' / 30\nMy provider attempts: '+(u.data?.attempts||0)+' / 360\nLocal solutions (browser): '+((Number(stats.localTyped)||0)+(Number(stats.localPhoto)||0));}catch{if(currentAuthUser?.id===uid)el.textContent='Could not load server usage. Refresh to retry.';}
    }
    // Nonessential views must not make a valid authenticated session unusable.
    function veRunPortalSection(label, render) {
      try { render(); return true; }
      catch (error) {
        console.error('VoltEdge '+label+' initialization failed:',error);
        return false;
      }
    }
    // Experimental access uses server-managed account role. Data endpoints also enforce role.
    function veExperimentalExit(){
      veExperimentalRoleUid=null;
      document.getElementById('main-app-shell')?.classList.add('hidden');
      window.location.replace('/');
    }
    function veExperimentalAllowed(expectedUid) {
      return Boolean(expectedUid && currentAuthUser?.id === expectedUid && veExperimentalRoleUid===expectedUid && ['owner','beta'].includes(veAccountRole));
    }
    async function loadUserIntoPortal(user) {
      const expectedExperimentalUid=currentAuthUser?.id;
      await veLoadRole();
      if (!veExperimentalAllowed(expectedExperimentalUid)) {
        veExperimentalExit();
        return;
      }
      if(veExpireDeck(user))await persistUserProfile(user);
      user = await syncUserStreakOnLogin(user);
      if(!veExperimentalAllowed(expectedExperimentalUid)){veExperimentalExit();return;}
      const localState = readLocalExerciseQuizState(user);
      const existingDeck =
        (Array.isArray(localState?.dailyItems) && localState.dailyItems.length > 0) ||
        (Array.isArray(user.dailyItems) && user.dailyItems.length > 0);

      if (existingDeck && veHasUnfinishedCloudQuiz(user.dailyItems,user.dailyAnswers)) {
        activeExerciseSubject = normalizeSubject(localState?.subject) || normalizeSubject(user.dailySubject) || 'EE';
        selectedGateSubject = activeExerciseSubject;
        selectedQuizMode = veDeckMode(localState?.dailyItems?.length?localState.dailyItems:user.dailyItems);
        exerciseDeckOpened = Boolean(localState?.exerciseDeckOpened);
        user = await ensureExerciseQuizSet(user, false);
      } else {
        activeExerciseSubject = null;
        selectedGateSubject = null;
        selectedQuizMode = null;
        exerciseDeckOpened = false;
      }

      if(!veExperimentalAllowed(expectedExperimentalUid)){veExperimentalExit();return;}
      currentUserProfile = user;

      const firstName = escapeHtml(user.name.split(' ')[0]);
      const initials = escapeHtml(user.name.split(' ').map(n => n[0]).join('').substring(0, 2).toUpperCase() || 'EE');

      document.getElementById('header-welcome').innerHTML = `Welcome back, <span class="text-slate-200 font-medium">Future Engr. ${firstName}</span>`;
      veRenderStreak(user);
      const homeDate=document.getElementById('ve-home-date');if(homeDate)homeDate.textContent=new Intl.DateTimeFormat('en-PH',{weekday:'short',month:'short',day:'numeric',timeZone:'Asia/Manila'}).format(new Date());

      document.getElementById('profile-initials').textContent = initials;
      document.getElementById('profile-name').textContent = user.name;
      document.getElementById('profile-email').textContent = user.email;
      document.getElementById('calculator-model').value = normalizeCalculatorModel(currentAuthUser?.user_metadata?.calculator_model);
      document.getElementById('calculator-pref-status').textContent = 'Optional: save your calculator model for supported calculator guidance. Quiz scores and saved solutions are unchanged.';

      document.getElementById('exam-schedule-select').value =
        String(user.batch || '').startsWith('September') ? '2027-09-03T08:00:00+08:00' : '2027-04-26T08:00:00+08:00';
      updateTargetExam();

      syncRatingDisplay(user);

      const unavailableSections=[];
      for(const [label,render] of [['Countdown',()=>refreshPrcCountdown()],['Quiz progress',()=>updateExerciseProgressUI(user)]]){
        if(!veRunPortalSection(label,render))unavailableSections.push(label);
      }

      const authScreen = document.getElementById('auth-screen');
      const focused = document.activeElement;
      if (focused?.matches('input, select, textarea') && authScreen.contains(focused)) focused.blur();
      authScreen.classList.add('hidden');
      if(!veExperimentalAllowed(expectedExperimentalUid)){veExperimentalExit();return;}
      const appShell = document.getElementById('main-app-shell');
      appShell.classList.remove('hidden');
      // Animate individual tab views, not the shell: a transformed ancestor breaks fixed navigation.
      appShell.classList.remove('animate-view');
      if(!veRunPortalSection('Navigation',()=>switchTab(veRouteTab(),false))){
        veRunPortalSection('Home navigation',()=>switchTab('home',false));
        unavailableSections.push('Requested page');
      }
      if(unavailableSections.length)showToast('Some sections could not load: '+unavailableSections.join(', ')+'. Refresh to retry.');
    }

    function requestLogout() {
      document.getElementById('logout-modal').classList.remove('hidden');
    }

    function closeLogoutModal() {
      document.getElementById('logout-modal').classList.add('hidden');
    }

    async function confirmLogout() {
      veReleaseScanPreview();
      document.getElementById('ocr-preview-img')?.classList.add('hidden');
      veResetRole();
      veClearRetry(); retryScanWork=null; veQuickContext.clear(); veResults=[];
      closeLogoutModal();
      if (supabaseClient) {
        await supabaseClient.auth.signOut();
      }
      currentAuthUser = null;
      currentUserProfile = null;
      lastSolvedDrafts=[]; currentBatchSavedIds.clear();
      document.getElementById('worked-solutions-list')?.replaceChildren();
      resetScanWorkspace();
      pendingRegSignup = null;
      exerciseDeckOpened = false;
      activeExerciseSubject = null;
      selectedGateSubject = null;
      selectedQuizMode = null;
      setRegStep(false);
      restoreLastLoginEmail();
      document.getElementById('main-app-shell').classList.add('hidden');
      document.getElementById('auth-screen').classList.remove('hidden');
      veExperimentalExit();
    }

    function veRouteTab(){return location.pathname==='/experimental/quiz.html'?'quiz':location.pathname==='/experimental/mock-exam.html'?'mock':location.hash==='#train'?'train':'home';}
    window.addEventListener('popstate',()=>{if(getActiveUser())switchTab(veRouteTab(),false);});
    function switchTab(tabName, updateRoute=true) {
      if(!veExperimentalAllowed(currentAuthUser?.id))return;
      if(tabName==='scan')tabName='guide';
      if(tabName==='guide'&&!veCanScan()){showToast('Scan is temporarily under maintenance.');return;}
      if(updateRoute){const path=tabName==='quiz'?'/experimental/quiz.html':tabName==='mock'?'/experimental/mock-exam.html':tabName==='train'?'/experimental/#train':'/experimental/';if(location.pathname+location.hash!==path)history.pushState(null,'',path);}
      ['home', 'guide', 'quiz', 'mock', 'vault', 'analytics', 'train'].forEach(t => {
        document.getElementById(`tab-${t}`).classList.add('hidden');
      });
      const activeSection = document.getElementById(`tab-${tabName}`);
      activeSection.classList.remove('hidden');
      if(tabName === 'home') refreshPrcCountdown();
      document.querySelectorAll('.nav-btn').forEach(btn => {
        btn.classList.toggle('active', btn.dataset.tab === (tabName==='mock'?'quiz':tabName));
      });
      const expiryUser=getActiveUser();if(expiryUser&&veExpireDeck(expiryUser)){persistUserProfile(expiryUser).catch(()=>{});updateExerciseProgressUI(expiryUser);}
      if (tabName === 'quiz') {
        const user=getActiveUser();
        if(user&&globalThis.veSecureQuiz?.use(user)){globalThis.veSecureQuiz.enter();}
        else if(user){
          if(exerciseDeckOpened && normalizeSubject(user.dailySubject || activeExerciseSubject)) {
            ensureExerciseQuizSet(user,false).then(u=>renderExerciseQuestions(u)).catch(()=>showToast('Could not restore quiz.'));
          } else renderExerciseQuestions(user);
        }
      }
      if (tabName === 'mock') {const panel=document.getElementById('ve-board-pilot');if(panel&&!panel.hidden){panel.open=true;window.veShowBoardPilot?.();}}
      if (tabName === 'vault') {veVaultView('MENU');}
      else veVaultViewTicket++;
      if(tabName==='guide')globalThis.veEnsureVault().catch(()=>{});
      if (tabName === 'home'||tabName === 'analytics'){window.veRefreshMockMonitor?.();globalThis.veSecureQuiz?.refreshStats();}
      if (tabName === 'analytics') {
        renderAnalyticsBreakdown(getActiveUser());

      }
      window.scrollTo({ top: 0, behavior: tabName==='vault'||window.matchMedia('(prefers-reduced-motion: reduce)').matches?'auto':'smooth' });
      if(tabName!=='vault'&&tabName!=='train')typesetMath(activeSection);
    }

    function showToast(msg) {
      const toast = document.getElementById('toast');
      toast.textContent = msg;
      toast.classList.remove('hidden');
      setTimeout(() => toast.classList.add('hidden'), 3200);
    }

    let activeGuideFilter = 'ALL';

    function setGuideSubView(view) {
      if(view==='solutions'){switchTab('vault');veVaultView('GUIDES');return;}
      switchTab(view==='exercise'?'quiz':'guide');
    }

    function setGuideFilter(cat) {
      activeGuideFilter = cat;
      document.querySelectorAll('.guide-filter-btn').forEach((btn, idx) => {
        const order = ['ALL', 'EE', 'ESAS', 'MATH'];
        btn.className = order[idx] === cat
          ? 'guide-filter-btn px-2.5 py-1 rounded-lg text-[10px] font-bold bg-amber-400 text-slate-950 shrink-0'
          : 'guide-filter-btn px-2.5 py-1 rounded-lg text-[10px] font-bold bg-[#112240] text-slate-300 border border-[#1E3A5F] shrink-0';
      });
      const user = getActiveUser();
      if (user) renderWorkedSolutions(user);
    }

    // Vault-only: use safe math for recognized rows; preserve the existing formatter for all other rows.
    function veVaultStudyText(value,fallback=formatSolutionText,box=true){
      const source=String(value??'');
      const render=globalThis.veStudyMathHtml;
      if(typeof render!=='function'||!globalThis.MathMLElement)return fallback(source);
      const safe=text=>{
        try{
          const finance=globalThis.veStudyFinanceStep?.(text);
          if(finance?.expression&&typeof finance.result==='string')return '<span class="ve-study-label">Substitution</span>'+(finance.intro?'<div class="ve-study-copy">'+escapeHtml(finance.intro)+'</div>':'')+finance.expression+'<div class="ve-study-answer">'+escapeHtml(finance.result)+'</div>';
          const sub=globalThis.veStudySubstitution?.(text);
          if(sub?.expression&&typeof sub.result==='string')return '<span class="ve-study-label">'+escapeHtml(sub.label)+'</span>'+sub.expression+'<div class="ve-study-answer">'+escapeHtml(sub.relation)+' '+escapeHtml(sub.result)+'</div>';
          const direct=render(text);if(direct)return direct;
          const row=text.match(/^(Formula|Derivation|Substitute|Substitution|Calculation|Verification|Final answer|Therefore)\s*([:,])\s*(.+)$/i);
          if(!row)return '';
          const suffix=row[3].match(/[.]$/)?.[0]||'';
          const original=render(row[3]);const body=original||(suffix?render(row[3].slice(0,-1)):null);
          return body?'<span class="ve-study-label">'+escapeHtml(row[1]+row[2])+'</span> '+body+(!original&&suffix?escapeHtml(suffix):''):'';
        }catch{return '';}
      };
      const mathBlock=body=>'<div'+(box?' class="ve-study-formula"':'')+'>'+body+'</div>';
      const whole=safe(source.trim());if(whole)return mathBlock(whole);
      // A newline inside explicitly delimited TeX belongs to that expression.
      const fragments=source.split(/(\$\$[\s\S]*?\$\$|\\\[[\s\S]*?\\\]|\\\([\s\S]*?\\\)|\$[^$\n]+\$)/g);
      const rows=[''];
      fragments.forEach((part,i)=>{
        if(i%2){rows[rows.length-1]+=part;return;}
        const parts=part.split(/\r?\n/);rows[rows.length-1]+=parts.shift();
        rows.push(...parts);
      });
      if(rows.length<2)return fallback(source);
      const converted=rows.map(row=>safe(row.trim()));
      if(!converted.some(Boolean))return fallback(source);
      let html='',pending=[];
      rows.forEach((row,i)=>{
        if(!converted[i]){pending.push(row);return;}
        if(pending.length){html+=fallback(pending.join('\n'));pending=[];}
        html+=mathBlock(converted[i]);
      });
      return html+(pending.length?fallback(pending.join('\n')):'');
    }
    function renderWorkedSolutions(user) {
      const ownsProfile = !!currentAuthUser?.id && user?.id === currentAuthUser.id;
      const personalItems = ownsProfile ? (user.workedItems || []).filter(i=>!/^w_(?:ee|math|esas)_\d+$/i.test(i.id||'')) : [];
      const items = ownsProfile ? [...personalItems, ...starterWorkedItems()] : [];
      document.getElementById('guide-count-label').textContent = items.length;
      const tabCount = document.getElementById('tab-count-badge'); if(tabCount) tabCount.textContent = items.length;
      document.getElementById('saved-guide-badge').textContent = `Saved Problems: ${personalItems.length} · 15 starter examples`;
      document.getElementById('home-guide-status').textContent = `${items.length} worked solutions ready with shortcuts, calculator keys & keypoints`;

      const list = document.getElementById('worked-solutions-list');
      list.innerHTML = '';

      const filtered = items.filter(i => activeGuideFilter === 'ALL' || i.subject === activeGuideFilter);
      if (filtered.length === 0) {
        list.innerHTML = `<div class="text-center py-8 text-xs text-slate-400">No worked guides in this category yet.</div>`;
        return;
      }

      filtered.forEach(item => {
        const badgeColor = item.subject === 'EE' ? 'text-emerald-400 bg-emerald-500/15' :
                           item.subject === 'ESAS' ? 'text-sky-400 bg-sky-500/15' :
                           'text-amber-400 bg-amber-400/15';

        const card = document.createElement('div');
        card.className = 'bg-[#112240] border border-[#1E3A5F] rounded-2xl p-4 space-y-2.5';
        card.innerHTML = `
          <div class="flex items-center justify-between gap-2">
            <div class="flex items-center gap-1.5">
              <span class="text-[9px] font-bold uppercase px-2 py-0.5 rounded ${badgeColor}">${escapeHtml(item.subject)}</span>
              ${item.starterExample ? '<span class="text-[10px] text-sky-300">Starter example</span>' : `<button type="button" onclick="openEditWorkedGuide('${escapeHtml(item.id)}')"
                class="px-2 py-0.5 rounded-lg bg-[#0A192F] hover:bg-[#162C52] border border-[#1E3A5F] text-slate-300 hover:text-amber-300 font-bold text-[10px] transition">
                ✎ Edit
              </button>`}
            </div>
            <div class="ve-study-answer text-[11px] font-mono-code font-bold text-amber-400">Ans: ${veVaultStudyText(item.answer,escapeHtml)}</div>
          </div>

          <p class="text-xs text-white font-semibold leading-relaxed">${formatQuestionInline(item.question)}</p>

          ${isApplicableField(item.itemType==='THEORY'?item.keypoints:vePrefixKeypoints(item.question,item.keypoints)) ? `
          <div class="bg-[#0A192F] border border-sky-400/25 rounded-xl p-2.5 space-y-1">
            <div class="text-[10px] font-bold uppercase text-sky-400">Keypoints &amp; Core Concept</div>
            <div class="ve-study-copy text-[11px] text-slate-300 leading-relaxed">${veVaultStudyText(item.itemType==='THEORY'?item.keypoints:vePrefixKeypoints(item.question,item.keypoints))}</div>
          </div>` : ''}

          ${isApplicableField(item.formula) ? `
          <div class="space-y-1.5">
            <div class="text-[10px] font-bold uppercase text-amber-400">Formula</div>
            <div class="math-sheet-box ve-study-formula text-xs">${veVaultStudyText(item.formula,formatSolutionText,false)}</div>
            ${buildFormulaExtrasHtml({
              title: item.question,
              formula: item.formula,
              shortcut: item.shortcut,
              calc: ''
            }, `wg-f-${item.id}`, false)}
          </div>` : ''}

          <div class="space-y-1">
            <div class="text-[10px] font-bold uppercase text-emerald-400">Solution Steps</div>
            <div class="math-sheet-box ve-study-block ve-study-copy text-xs">${veVaultStudyText(item.steps)}</div>
          </div>

          ${isApplicableField(item.calculator) ? `
          <div class="bg-[#0A192F] border border-purple-400/25 rounded-xl p-2.5 space-y-1">
            <div class="text-[10px] font-bold uppercase text-purple-300">Calculator Input</div>
            <div class="text-[11px] font-mono-code text-slate-300 leading-relaxed">${formatCalculatorText(item.calculator)}</div>
          </div>` : ''}
        `;
        list.appendChild(card);
      });

      typesetMath(list);
    }

    // ==================== REE VAULT: FOUNDATION FORMULAS AND THEORY ====================
    // Shared vault data is loaded before this script.

    let activeVaultCat = 'ALL';
    let activeVaultType = 'ALL';
    let activeVaultScope = 'foundation';
    let veVaultResults=[],veVaultRendered=0,veVaultSearchTimer=null;

    let veHandbookSelected='',veHandbookContext='';
    const VE_HANDBOOK_GROUPS={
      EE:[
        ['Electric Circuits 1','Circuits'],['Electric Circuits 2'],['Electric Circuits 3'],['Electrical Machines 1','Transformers','DC machines'],['Electrical Machines 2','Induction motors','Synchronous machines'],['Electrical Apparatus and Devices','Electrical apparatus and devices'],['Power Plant and Substation Engineering','Power plant engineering','Substation design'],['Power Systems and Distribution','Power systems'],['Electrical System and Illumination Design','Electrical wiring design','Illumination'],['Electronics and Industrial Electronics','Electronics','Industrial electronics','Electronic communications'],['Electric Instruments','Instrumentation','Electrical instruments'],['Feedback Control Systems','Feedback control systems','Feedback and control systems'],['Research Methods','Research methods'],['Electromagnetics','Electrostatics','Electromagnetics']],
      ESAS:[['Engineering Mechanics','Mechanics'],['Fundamentals of Deformable Bodies','Materials'],['Fluid Mechanics','Fluids'],['Basic Thermodynamics','Thermodynamics'],['Engineering Economics','Economics'],['Physics and Materials Science','Physics'],['Chemistry and Environmental Science','Chemistry','Environmental science'],['Computer Fundamentals and Programming','Computer programming','Microprocessor systems'],['Logic Circuits and Switching Theory','Logic circuits and switching theory'],['Electronic Communication and Electronics','Electronics'],['PEC, Safety and EE Laws','Engineering law','Electrical safety','PEC formulas','PEC 2017','Service and wiring','Hazardous locations','Grounding','Obligations and contracts','Professional ethics','Occupational safety','EE laws','Power industry standards','PEC 2009','PEC location classifications','PEC wireways','PEC grounding','PEC navigation','PEC and EE laws','Philippine EE laws','Grid operations alerts'],['Technopreneurship and Project Management','Project management','Technopreneurship']],
      MATH:[['Algebra and Complex Numbers','Algebra','Series','Complex numbers'],['Trigonometry','Trigonometry'],['Analytic Geometry','Analytic geometry'],['Calculus 1 — Differential','Calculus'],['Calculus 2 — Integral'],['Differential Equations','Differential equations'],['Engineering Mathematics for EE','Transforms','Linear algebra'],['Probability, Statistics and Data Analysis','Probability','Statistics','Engineering data analysis'],['Numerical Methods and Analysis','Numerical methods']]
    };
    function veHandbookTopic(item){
      const t=veVaultTopic(item).toLowerCase(),n=String(item.title||'').toLowerCase();
      if(item.cat==='EE'&&t==='circuits'){
        if(/three.phase|two.wattmeter/.test(n))return 'Electric Circuits 3';
        if(/\bac\b|rlc|resonance|power factor|waveform|harmonic|transient/.test(n)&&!/maximum power transfer/.test(n))return 'Electric Circuits 2';
      }
      if(item.cat==='MATH'&&t==='calculus'&&/integr|antiderivative|substitution|partial fractions|area between|volumes/.test(n))return 'Calculus 2 — Integral';
      return (VE_HANDBOOK_GROUPS[item.cat]||[]).find(g=>g.some(x=>x.toLowerCase()===t))?.[0]||veVaultTopic(item);
    }
    // Shared Vault sequence: foundations, prerequisites, then applications.
    const VE_HANDBOOK_LEARNING_ORDER={
  "EE": {
    "Electric Circuits 1": {
      "FORMULA": [
        "Ohm's law and basic DC power",
        "Conductor resistance and temperature",
        "Series and parallel resistance",
        "Kirchhoff's current and voltage laws",
        "Voltage divider (unloaded)",
        "Current divider (two parallel resistors)",
        "Joule heating and electrolysis",
        "Delta-Wye & Wye-Delta Impedance Transform",
        "Millman's theorem (parallel voltage-source branches)",
        "Thevenin and Norton source equivalence",
        "Maximum Power Transfer Theorem (AC & DC)",
        "Energy Stored in Inductor & Capacitor"
      ],
      "THEORY": [
        "Kirchhoff current law",
        "Kirchhoff voltage law",
        "Source models and superposition",
        "Thevenin equivalent",
        "Blondel theorem"
      ]
    },
    "Electric Circuits 2": {
      "FORMULA": [
        "RC & RL First-Order Transient Response",
        "Series RLC transient damping",
        "Waveform RMS and average",
        "Complex AC power",
        "Power Factor Correction Capacitor kVAR",
        "Series RLC Resonance & Quality Factor",
        "Parallel resonance quality factor",
        "Harmonic RMS and real power"
      ],
      "THEORY": [
        "Transient continuity",
        "Power factor",
        "AC resonance",
        "Harmonic sequences"
      ]
    },
    "Electric Circuits 3": {
      "FORMULA": [
        "Balanced Three-Phase Power (Line Values)",
        "Two-Wattmeter Method (Power & Angle)"
      ]
    },
    "Electromagnetics": {
      "FORMULA": [
        "Coulomb force and electric potential",
        "Gauss law and electric field",
        "Potential gradient and Poisson equation",
        "Capacitance geometry",
        "Layered dielectric capacitor",
        "Capacitor combinations and pressure",
        "Magnetic flux and flux density",
        "Magnetic field of wire, coil and solenoid",
        "Magnetic Circuit Ohm's Law & Reluctance",
        "Toroid and parallel conductor force",
        "Magnetic force and coil torque",
        "Faraday induction and motional EMF",
        "Mutual and coupled inductance",
        "Maxwell field equations",
        "Wave propagation and skin depth"
      ],
      "THEORY": [
        "Field and potential distinctions",
        "Magnetic material and energy",
        "Lenz law and magnetic polarity"
      ]
    },
    "Electrical Machines 1": {
      "FORMULA": [
        "Transformer EMF Equation & Turns Ratio",
        "Hysteresis and eddy current loss scaling",
        "Transformer short-circuit test (single phase)",
        "Transformer Voltage Regulation & Efficiency",
        "Autotransformer Rating Advantage",
        "Open-delta transformer bank capacity",
        "Armature winding paths and current",
        "DC Generator EMF & Motor Back-EMF",
        "DC motor speed and torque",
        "DC motor starting resistance"
      ],
      "THEORY": [
        "Operating principle",
        "Ideal transformer",
        "Conductor cross-section",
        "No-load current",
        "Core lamination",
        "Open-circuit test",
        "Short-circuit test",
        "Maximum efficiency",
        "Autotransformer",
        "Parallel operation",
        "Wye-wye harmonics",
        "Breather",
        "Buchholz relay",
        "Commutator",
        "Simplex lap winding",
        "Generator polarity",
        "Long and short shunt compound connections",
        "Armature torque",
        "Interpoles",
        "Motor and generator power balance",
        "Maximum efficiency assumptions",
        "Shunt motor field weakening",
        "Series motor reversal",
        "Series motor load"
      ]
    },
    "Electrical Machines 2": {
      "FORMULA": [
        "Synchronous Speed & Induction Motor Slip",
        "Blocked-rotor equivalent impedance",
        "Induction Motor Power Flow & Torque",
        "Wye-delta starting ratios",
        "Alternator winding factors and generated EMF",
        "Synchronous impedance test",
        "Synchronous Generator Real & Reactive Power"
      ],
      "THEORY": [
        "Squirrel-cage rotor",
        "Synchronous speed limit",
        "Starting slip",
        "Rotor frequency",
        "No-load and blocked-rotor tests",
        "Low-slip torque",
        "Maximum torque",
        "Wound rotor starting",
        "Double-cage rotor",
        "Part-winding starting",
        "Single-phase motor categories",
        "Single-phase starting",
        "Crawling and cogging",
        "Alternator rotor construction",
        "Synchronous speed",
        "Electrical angle",
        "Over-excitation",
        "Synchronous condenser",
        "Synchronization",
        "Damper winding",
        "Hunting",
        "Pull-in torque",
        "Pull-out torque",
        "Hydrogen cooling"
      ]
    },
    "Power Plant and Substation Engineering": {
      "FORMULA": [
        "Capacity, utilization and plant use factors",
        "Load Factor, Demand Factor & Diversity Factor",
        "Hydroelectric power",
        "Thermal efficiency and heat rate",
        "Boiler horsepower and evaporation equivalent",
        "Two-part and three-part tariffs",
        "Economic Dispatch (Equal Incremental Cost)"
      ],
      "THEORY": [
        "Generation and turbine types",
        "Rankine and Carnot cycles",
        "Plant dispatch and reserves",
        "Kelvin economic conductor principle",
        "Bus configurations",
        "Switchgear and instrument transformers"
      ]
    },
    "Power Systems and Distribution": {
      "FORMULA": [
        "Per-Unit Impedance Base Conversion",
        "Three-phase distribution transformer rated current",
        "Geometric Mean Radius (GMR) & GMD",
        "Bundled conductor equivalent GMR",
        "Line inductance and reactance",
        "Transmission Line Capacitance to Neutral",
        "Skin Effect & DC-to-AC Resistance Ratio",
        "Transmission Line ABCD Parameters",
        "Transmission voltage regulation and efficiency",
        "Surge Impedance & SIL (Surge Impedance Loading)",
        "Level-support sag and tension",
        "Exact catenary sag and length",
        "Underground cable insulation and capacitance",
        "Travelling wave reflection",
        "Symmetrical Three-Phase Fault Current",
        "Symmetrical Components Operator \"a\"",
        "Line-to-Line Fault Current (Symmetrical)",
        "Single Line-to-Ground (SLG) Fault Current"
      ],
      "THEORY": [
        "Transmission line model selection",
        "Skin effect",
        "Transposition",
        "Bundled conductors",
        "Ferranti effect",
        "Corona",
        "Surge termination",
        "Distribution arrangements",
        "Open delta",
        "Distance relay",
        "Differential protection"
      ]
    },
    "Electrical Apparatus and Devices": {
      "FORMULA": [
        "Circuit breaker three-phase apparent interrupting power"
      ]
    },
    "Electric Instruments": {
      "FORMULA": [
        "Measurement error and percentage error",
        "Current transformer ratio (ideal)"
      ]
    },
    "Electrical System and Illumination Design": {
      "FORMULA": [
        "Grouped demand and current",
        "Corrected conductor ampacity",
        "Luminous flux and solid angle",
        "Luminous efficacy",
        "Illuminance and unit conversion",
        "Illumination: Inverse Square & Cosine Law",
        "Vertical surface illuminance",
        "Lamp displacement for changed illumination",
        "Equal illuminance between two sources",
        "Cavity ratio and mounting height",
        "Spacing and maintenance factors",
        "Lumen Method (Indoor Lighting Design)",
        "Floodlighting lumen estimate"
      ],
      "THEORY": [
        "Load calculation conventions",
        "Grounding and bonding distinctions",
        "Fluorescent and incandescent lamps",
        "General and task lighting",
        "Lighting design methods"
      ]
    },
    "Electronics and Industrial Electronics": {
      "FORMULA": [
        "Ideal full-wave bridge rectifier average voltage",
        "Ideal buck converter duty ratio",
        "AM modulation index and sidebands"
      ]
    },
    "Feedback Control Systems": {
      "FORMULA": [
        "Negative-feedback closed-loop gain",
        "Second-order damping ratio and natural frequency"
      ]
    },
    "Research Methods": {
      "FORMULA": [
        "Relative experimental discrepancy"
      ]
    }
  },
  "ESAS": {
    "Engineering Mechanics": {
      "FORMULA": [
        "Projectile Motion (Range & Max Height)",
        "Circular motion and frictionless banking",
        "Work, Kinetic Energy & Impulse-Momentum",
        "Linear spring energy"
      ],
      "THEORY": [
        "Newton’s second law",
        "Static equilibrium",
        "Work and energy",
        "Momentum"
      ]
    },
    "Fundamentals of Deformable Bodies": {
      "FORMULA": [
        "Strength of Materials: Axial Stress, Strain & Hooke's Law",
        "Young's modulus in linear elasticity",
        "Thermal expansion and constrained stress",
        "Torsion in Circular Shafts & Beam Bending Stress",
        "Maximum transverse shear stress in solid beams"
      ],
      "THEORY": [
        "Ductility",
        "Fatigue"
      ]
    },
    "Fluid Mechanics": {
      "FORMULA": [
        "Buoyant force and floating fraction",
        "Fluid Mechanics: Continuity & Bernoulli Equation",
        "Darcy-Weisbach Pipe Head Loss & Reynolds Number"
      ],
      "THEORY": [
        "Continuity",
        "Bernoulli principle"
      ]
    },
    "Basic Thermodynamics": {
      "FORMULA": [
        "Ideal Gas Law & First Law of Thermodynamics",
        "Polytropic, Isothermal & Adiabatic Processes",
        "Carnot Heat Engine & Refrigerator COP"
      ],
      "THEORY": [
        "First law",
        "Isothermal versus adiabatic",
        "Second law",
        "Carnot efficiency"
      ]
    },
    "Engineering Economics": {
      "FORMULA": [
        "Compound Interest & Future/Present Worth",
        "Uniform Series (Annuity) Present & Future Worth",
        "Annuity due present and future worth",
        "Perpetuity present worth",
        "Capital recovery and sinking fund factors",
        "Straight-Line & Declining Balance Depreciation",
        "Break-Even Point (Engineering Economy)"
      ],
      "THEORY": [
        "Present worth",
        "Sunk cost",
        "Depreciation",
        "Break-even"
      ]
    },
    "Physics and Materials Science": {
      "FORMULA": [
        "Thin lens equation and signed magnification"
      ]
    },
    "Chemistry and Environmental Science": {
      "FORMULA": [
        "Chemistry: Molarity, Molality & Dilution",
        "Battery charge and stored energy estimate",
        "Solar cell conversion efficiency",
        "Pollutant mass flow rate"
      ],
      "THEORY": [
        "Oxidation and reduction"
      ]
    },
    "Computer Fundamentals and Programming": {
      "FORMULA": [
        "Unsigned binary positional value",
        "Clock period and instruction execution time",
        "Ideal ADC quantization step"
      ]
    },
    "Logic Circuits and Switching Theory": {
      "FORMULA": [
        "Boolean identities and De Morgan laws"
      ]
    },
    "Electronic Communication and Electronics": {
      "FORMULA": [
        "BJT Transistor Bias & Current Gain",
        "Operational Amplifier Gain (Inverting & Non-Inverting)",
        "Shannon-Hartley Channel Capacity & Decibels"
      ],
      "THEORY": [
        "Diode bias"
      ]
    },
    "PEC, Safety and EE Laws": {
      "FORMULA": [
        "PEC Continuous vs. Non-Continuous Load Sizing",
        "PEC Voltage Drop (Single-Phase & Three-Phase)",
        "PEC Motor Branch Circuit Conductor & OCPD",
        "Hermetic motor-compressor disconnect",
        "Multiple motor feeder minimum ampacity",
        "Multiple motor feeder non-time-delay fuse study method",
        "Generator conductor minimum ampacity",
        "Supervised transformer protection classroom case",
        "Capacitor circuit conductor minimum ampacity",
        "Solar photovoltaic conductor sizing study rule"
      ],
      "THEORY": [
        "RA 7920",
        "Electrical system design — statutory definition",
        "Signing and sealing",
        "RA 8981 — PRC Modernization Act of 2000",
        "PRBEE acronym",
        "Board powers — administrative",
        "Board powers — quasi-legislative",
        "Board powers — quasi-judicial",
        "Certificate of specialty — RA 7920",
        "Foreign reciprocity — RA 7920",
        "Disciplinary grounds — RA 7920 Section 29",
        "RA 7920 final provisions versus penalty clause",
        "RA 11361 — Anti-Obstruction of Power Lines Act",
        "Transmission lines — RA 11361 definition",
        "Power line corridor — BEE and DOE",
        "RA 10968 — Philippine Qualifications Framework Act",
        "RA 7832 — Anti-electricity pilferage",
        "RA 11285 — Energy Efficiency and Conservation Act",
        "PSALM Corporation",
        "SPUG — missionary electrification",
        "RA 11371 — Murang Kuryente Act",
        "Supplier of Last Resort (SoLR)",
        "Isolation",
        "Grounding versus bonding",
        "Ampacity",
        "Overcurrent protection",
        "Ground-fault protection",
        "Electrical Safety Month — Proclamation 193"
      ]
    },
    "Technopreneurship and Project Management": {
      "FORMULA": [
        "Contribution margin and operating profit",
        "PERT expected activity duration and variance",
        "Critical path total float"
      ]
    }
  },
  "MATH": {
    "Algebra and Complex Numbers": {
      "FORMULA": [
        "Exponent, Radical and Logarithm Laws",
        "Factoring and Inequality Rules",
        "Quadratic Formula & Discriminant",
        "Arithmetic & Geometric Progressions (AP & GP)",
        "Equal-distance average speed",
        "Complex Number Polar & Rectangular Conversion",
        "De Moivre's Theorem & Euler's Formula"
      ],
      "THEORY": [
        "Logarithm domain",
        "Extraneous roots",
        "Geometric series"
      ]
    },
    "Trigonometry": {
      "FORMULA": [
        "Right Triangle and Fundamental Trigonometric Identities",
        "Sum and Difference Identities",
        "Trigonometric Double-Angle & Half-Angle Identities",
        "Law of Sines, Law of Cosines & Triangle Area"
      ],
      "THEORY": [
        "Inverse trigonometric functions"
      ]
    },
    "Analytic Geometry": {
      "FORMULA": [
        "Straight Lines and Slope",
        "Distance Between Two Points & Point-to-Line",
        "Conic Sections: Circle, Parabola, Ellipse & Hyperbola"
      ]
    },
    "Calculus 1 — Differential": {
      "FORMULA": [
        "Derivatives of Common Functions & Chain Rule",
        "Differentiation Product and Quotient Rules",
        "L'Hôpital's Rule for Indeterminate Limits",
        "Critical Points, Extrema and Inflection Points",
        "Radius of curvature of a graph",
        "Gradient and directional derivative",
        "Divergence and curl of a vector field"
      ],
      "THEORY": [
        "Continuity and differentiability",
        "Rolle’s theorem",
        "L’Hôpital’s rule",
        "Stationary points"
      ]
    },
    "Calculus 2 — Integral": {
      "FORMULA": [
        "Basic Antiderivatives and U-Substitution",
        "Standard Integration Formulas & Integration by Parts",
        "Trigonometric Substitution and Partial Fractions",
        "Area Between Curves and Average Function Value",
        "Volumes of Revolution: Disk, Washer and Shell",
        "Improper Integrals"
      ],
      "THEORY": [
        "Definite integral"
      ]
    },
    "Differential Equations": {
      "FORMULA": [
        "First-Order Linear Differential Equation",
        "Newton's law of cooling",
        "Second-Order Homogeneous Linear ODE (Constant Coeff.)"
      ],
      "THEORY": [
        "Order and degree",
        "Homogeneous linear equation"
      ]
    },
    "Engineering Mathematics for EE": {
      "FORMULA": [
        "Vector Dot Product & Cross Product",
        "Matrices: 2×2 Determinant, Inverse & Cramer's Rule",
        "Eigenvalues of a square matrix",
        "Laplace Transform Table (Board Exam Essentials)"
      ],
      "THEORY": [
        "Matrix rank",
        "Eigenvalues",
        "Laplace final value theorem",
        "Fourier symmetry"
      ]
    },
    "Probability, Statistics and Data Analysis": {
      "FORMULA": [
        "Quadratic mean (root mean square)",
        "Conditional probability and multiplication rule",
        "Permutations, Combinations & Binomial Probability",
        "Multinomial distribution",
        "Poisson distribution",
        "Normal Distribution Z-Score & Sample Variance",
        "Pearson correlation coefficient",
        "Simple least-squares linear regression",
        "One-sample t statistic",
        "Confidence interval for population mean (unknown variance)",
        "One-way ANOVA F statistic"
      ],
      "THEORY": [
        "Standard deviation",
        "Conditional probability",
        "Independent events",
        "Central limit theorem"
      ]
    },
    "Numerical Methods and Analysis": {
      "FORMULA": [
        "Linear interpolation",
        "Bisection root iteration",
        "Newton-Raphson iteration",
        "Secant method iteration",
        "Composite trapezoidal quadrature",
        "Composite Simpson one-third quadrature",
        "Euler method for ordinary differential equations"
      ],
      "THEORY": [
        "Newton method"
      ]
    }
  }
};
    const VE_HANDBOOK_ITEM_ORDER=new Map();
    for(const [cat,groups] of Object.entries(VE_HANDBOOK_LEARNING_ORDER)){
      for(const [topic,kinds] of Object.entries(groups)){
        for(const [type,titles] of Object.entries(kinds)){
          titles.forEach((title,index)=>VE_HANDBOOK_ITEM_ORDER.set(JSON.stringify([cat,type,topic,title]),index));
        }
      }
    }
    function veHandbookKey(item){return [item.cat,item.type||'',veVaultTopic(item),item.title].join('|');}
    function veHandbookGroup(item){return item.cat+' · '+veHandbookTopic(item);}
    function veHandbookPrivateRank(item){
      if(!veLabsFormulaItems.has(item))return 999;
      // Standard prerequisite progression for control-system material, evaluated only on loaded owner entries.
      if(veHandbookTopic(item)==='Feedback Control Systems'){
        const text=String(item.title||'').toLowerCase();
        const stages=[/linearity|superposition/,/differential equation/,/free.*forced|natural.*forced/,/analogy/,/transfer function/,/signal flow|mason/];
        const i=stages.findIndex(re=>re.test(text));if(i>=0)return i;
      }
      return 999;
    }
    function veHandbookSort(a,b){
      const order=['EE','ESAS','MATH','MY'],rank=(arr,v)=>{const x=arr.indexOf(v);return x<0?999:x;};
      const groups=cat=>Object.keys(VE_HANDBOOK_LEARNING_ORDER[cat]||{});
      const entryRank=item=>VE_HANDBOOK_ITEM_ORDER.get(JSON.stringify([item.cat,item.type,veHandbookTopic(item),item.title]))??999;
      return rank(order,a.cat)-rank(order,b.cat)||rank(groups(a.cat),veHandbookTopic(a))-rank(groups(b.cat),veHandbookTopic(b))||veHandbookTopic(a).localeCompare(veHandbookTopic(b))||((a.type==='FORMULA'?0:1)-(b.type==='FORMULA'?0:1))||entryRank(a)-entryRank(b)||(veLabsFormulaItems.has(a)&&veLabsFormulaItems.has(b)?veHandbookPrivateRank(a)-veHandbookPrivateRank(b)||String(a.title).localeCompare(String(b.title)):0);
    }
    function veHandbookResetSelection(){
      veHandbookSelected='';veHandbookContext='';
      const nav=document.getElementById('ve-handbook-topics');
      if(nav)nav.scrollTop=0;
    }
    function veHandbookSection(label,html,kind='',open=false){return html?'<details class="ve-handbook-section '+kind+'"'+(open?' open':'')+'><summary>'+escapeHtml(label)+'</summary><div class="ve-handbook-section-body">'+html+'</div></details>':'';}
    const VE_HANDBOOK_SHORTCUTS={
      'Series and parallel resistance':{formula:'$R_p=\\frac{R_1R_2}{R_1+R_2}$',note:'Two positive parallel resistors only; for more, use the reciprocal sum or combine pairs successively.',example:'For 6 Ω and 3 Ω: (6 × 3) ÷ (6 + 3) = 2 Ω.',derive:'$\\left(\\frac1{R_1}+\\frac1{R_2}\\right)^{-1}=\\frac{R_1R_2}{R_1+R_2}$',solve:'Given Rp = 4 Ω and R1 = 6 Ω, find R2. Enter (6×X)÷(6+X)−4 as a zero expression, activate SOLVE in COMP if supported, and start at X=10. Expected positive root: 12 Ω. Check by substitution; exclude X=−6.'},
      'Equal-distance average speed':{formula:'$v_{avg}=\\frac{2v_1v_2}{v_1+v_2}$',standard:'$v_{avg}=\\frac{d_{total}}{t_{total}}$',note:'Two equal-distance legs at positive speeds, without stops. Use total distance / total elapsed time otherwise.',example:'2 × 30 × 60 ÷ (30 + 60) = 40 km/h.',derive:'$\\frac{2d}{d/v_1+d/v_2}=\\frac{2v_1v_2}{v_1+v_2}$'}
    };
    // Only reviewed equation shortcuts; not calculator key sequences or duplicate main formulas.
    const VE_TOP_SHORTCUTS={
  "EE|Ohm's law and basic DC power": {
    "formula": "$$I=\\frac{V}{R},\\quad R=\\frac{V}{I}$$",
    "note": "For the same ohmic resistor; use R > 0 and nonzero I when finding R."
  },
  "EE|Series and parallel resistance": {
    "formula": "$$R_p=\\frac{R_1R_2}{R_1+R_2}$$",
    "note": "Two positive resistors in parallel only."
  },
  "EE|Balanced Three-Phase Power (Line Values)": {
    "formula": "$$P_{3\\phi}=3V_\\phi I_\\phi\\cos\\theta$$",
    "note": "Use balanced RMS phase voltage and phase current, not line quantities."
  },
  "EE|Two-Wattmeter Method (Power & Angle)": {
    "formula": "$$\\mathrm{pf}=\\frac{1}{\\sqrt{1+3\\left(\\frac{W_1-W_2}{W_1+W_2}\\right)^2}}$$",
    "note": "Balanced three-phase sinusoidal load; signed wattmeter readings, positive total real power. Gives PF magnitude, not leading/lagging."
  },
  "EE|Waveform RMS and average": {
    "formula": "$$X_{\\mathrm{rms}}=\\frac{X_m}{\\sqrt{2}},\\quad X_{\\mathrm{rect,avg}}=\\frac{2X_m}{\\pi}$$",
    "note": "Pure zero-offset sine with nonnegative peak magnitude Xm. The signed full-cycle mean is zero; the second expression is the full-wave rectified mean, not the signed mean."
  },
  "EE|Power Factor Correction Capacitor kVAR": {
    "formula": "$$Q_c=P\\left(\\frac{\\sqrt{1-\\mathrm{pf}_1^2}}{\\mathrm{pf}_1}-\\frac{\\sqrt{1-\\mathrm{pf}_2^2}}{\\mathrm{pf}_2}\\right)$$",
    "note": "Sinusoidal initial lagging PF and target lagging or unity PF (0 < PF1 ≤ PF2 ≤ 1), with fixed positive P. P in kW gives total Qc in kVAR. Convert to var and allocate per capacitor before finding C."
  },
  "EE|Series RLC Resonance & Quality Factor": {
    "formula": "$$f_r\\approx\\frac{0.15915}{\\sqrt{LC}},\\quad Q_0=\\frac{1}{R}\\sqrt{\\frac{L}{C}}$$",
    "note": "Ideal series RLC; L in H, C in F and total series R > 0 in Ω. Frequency is in Hz; 0.15915 is a rounded constant."
  },
  "EE|Wave propagation and skin depth": {
    "formula": "$$\\delta_s\\approx\\sqrt{\\frac{2}{\\omega\\mu\\sigma}}=\\frac{1}{\\sqrt{\\pi f\\mu\\sigma}}$$",
    "note": "Good-conductor approximation only: σ ≫ ωε, positive μ and σ and sinusoidal steady state. f in Hz, μ in H/m, σ in S/m; result in m. Use the exact propagation constant otherwise."
  },
  "EE|Transformer Voltage Regulation & Efficiency": {
    "formula": "$$x_{\\mathrm{opt}}=\\sqrt{\\frac{P_c}{P_{\\mathrm{cu,FL}}}}$$",
    "note": "Constant positive core loss, positive full-load copper loss, copper loss proportional to x², fixed positive power factor. Optimum only if this load fraction lies within the permitted operating range."
  },
  "EE|Transformer EMF Equation & Turns Ratio": {
    "formula": "$$\\frac{E}{N}\\approx4.44f\\Phi_{\\max}$$",
    "note": "Sinusoidal common core flux, E is RMS induced EMF, flux in Wb; same volts per turn on both windings."
  },
  "EE|Synchronous Speed & Induction Motor Slip": {
    "formula": "$$N_s=\\frac{7200}{P}\\ (60\\,\\mathrm{Hz}),\\quad N_s=\\frac{6000}{P}\\ (50\\,\\mathrm{Hz})$$",
    "note": "P is the total number of poles; result in rpm."
  },
  "EE|Induction Motor Power Flow & Torque": {
    "formula": "$$P_{ag}:P_{cu,rotor}:P_{dev}=1:s:(1-s)$$",
    "note": "Steady motoring with slip fraction between 0 and 1; developed mechanical power is before subtracting rotational and other mechanical losses."
  },
  "EE|Delta-Wye & Wye-Delta Impedance Transform": {
    "formula": "$$Z_Y=\\frac{Z_\\Delta}{3},\\quad Z_\\Delta=3Z_Y$$",
    "note": "Three equal impedances in each balanced network; not for unequal branches."
  },
  "ESAS|Straight-Line & Declining Balance Depreciation": {
    "formula": "$$BV_k=FC-\\frac{k}{n}(FC-SV)$$",
    "note": "Straight-line method only; k is elapsed years (0 ≤ k ≤ n)."
  },
  "ESAS|Compound Interest & Future/Present Worth": {
    "formula": "$$F=P\\left(1+\\frac{r}{m}\\right)^{mt}$$",
    "note": "Single deposit, nominal annual rate r as a decimal, m compounding periods per year, t years."
  },
  "ESAS|Ideal Gas Law & First Law of Thermodynamics": {
    "formula": "$$P_2=P_1\\frac{T_2}{T_1}$$",
    "note": "Fixed amount of ideal gas in a sealed rigid tank; absolute pressures and Kelvin temperatures."
  },
  "ESAS|Fluid Mechanics: Continuity & Bernoulli Equation": {
    "formula": "$$Q=\\frac{\\pi D^2v}{4}$$",
    "note": "Full circular pipe, mean flow speed v and internal diameter D; m and m/s give m³/s."
  },
  "ESAS|Carnot Heat Engine & Refrigerator COP": {
    "formula": "$$\\mathrm{COP}_{HP}=\\mathrm{COP}_R+1$$",
    "note": "For the same refrigerator/heat-pump cycle using heat and work magnitudes."
  },
  "MATH|Equal-distance average speed": {
    "formula": "$$v_{avg}=\\frac{2v_1v_2}{v_1+v_2}$$",
    "note": "Two equal-distance legs at positive speeds, without stops."
  },
  "MATH|Laplace Transform Table (Board Exam Essentials)": {
    "formula": "$$\\mathcal{L}\\{e^{-at}\\sin\\omega t\\}=\\frac{\\omega}{(s+a)^2+\\omega^2}$$\n$$\\mathcal{L}\\{e^{-at}\\cos\\omega t\\}=\\frac{s+a}{(s+a)^2+\\omega^2}$$",
    "note": "Unilateral Laplace transform; use the frequency-shift rule s → s+a in the region of convergence."
  },
  "MATH|Normal Distribution Z-Score & Sample Variance": {
    "formula": "$$s^2=\\frac{\\sum x_i^2-(\\sum x_i)^2/n}{n-1}$$",
    "note": "Sample variance for n > 1; keep full precision. Centered calculation is more numerically stable for large similar values."
  },
  "EE|Conductor resistance and temperature": {
    "formula": "$$t_2=t_1+\\frac{R_2/R_1-1}{\\alpha_1}$$",
    "note": "Linear resistance correction; R₁ and α₁ nonzero, same uniform conductor and reference temperature."
  },
  "EE|Load Factor, Demand Factor & Diversity Factor": {
    "formula": "$$\\mathrm{LF}=\\frac{E}{P_{\\max}t}$$",
    "note": "Energy E and peak demand Pmax measured over the same interval t; use kWh, kW and hours."
  },
  "EE|Luminous efficacy": {
    "formula": "$$P=\\frac{\\Phi}{K}$$",
    "note": "Luminous flux Φ in lm and positive luminous efficacy K in lm/W; result watts."
  },
  "EE|Measurement error and percentage error": {
    "formula": "$$x_{\\rm meas}=x_{\\rm ref}\\left(1+\\frac{\\%e}{100}\\right)$$",
    "note": "Signed percentage error; reference value nonzero. Absolute error alone does not indicate high or low readings."
  },
  "EE|Negative-feedback closed-loop gain": {
    "formula": "$$T=\\frac{G}{1+G}$$",
    "note": "Unity negative feedback only, with 1+G nonzero; G may be a transfer function."
  },
  "ESAS|Linear spring energy": {
    "formula": "$$U=\\frac{F^2}{2k}=\\frac{Fx}{2}$$",
    "note": "Ideal linear spring, k>0, displacement from unstretched length, force magnitude at final displacement."
  },
  "ESAS|Thin lens equation and signed magnification": {
    "formula": "$$d_i=\\frac{fd_o}{d_o-f}$$",
    "note": "Paraxial thin lens, real-is-positive convention, nonzero f and do, do≠f."
  },
  "ESAS|Thermal expansion and constrained stress": {
    "formula": "$$\\Delta L_{\\rm mm}=\\alpha_{\\mu}\\,L_{\\rm m}\\,\\Delta T/1000$$",
    "note": "αμ is the numerical coefficient in microstrain per °C (e.g. 12 for 12×10⁻⁶/°C); L in m, ΔT in °C; free expansion only."
  },
  "ESAS|Contribution margin and operating profit": {
    "formula": "$$Q_{\\rm break-even}=\\frac{F}{p-v}$$",
    "note": "Constant price and unit variable cost, positive contribution margin; whole units round up to reach nonnegative profit."
  },
  "MATH|Arithmetic & Geometric Progressions (AP & GP)": {
    "formula": "$$S_n=\\frac{n}{2}[2a_1+(n-1)d]$$",
    "note": "Arithmetic finite sum, n positive integer and constant difference."
  },
  "MATH|First-Order Linear Differential Equation": {
    "formula": "$$y=y_0e^{k(x-x_0)}$$",
    "note": "Special case dy/dx=ky with constant k and y(x₀)=y₀; not general forcing."
  },
  "MATH|Right Triangle and Fundamental Trigonometric Identities": {
    "formula": "$$H=\\sqrt{O^2+A^2}$$",
    "note": "Right triangle; O and A are perpendicular leg lengths in the same unit."
  },
  "EE|Hydroelectric power": {
    "formula": "$$P_{\\mathrm{kW}}\\approx9.81 Q H_{\\mathrm{net}}\\eta$$",
    "note": "Water density approximately 1000 kg/m³, g=9.81 m/s², Q in m³/s and net head in m, η as a fraction. Output in kW."
  },
  "EE|Second-order damping ratio and natural frequency": {
    "formula": "$$\\omega_n=\\sqrt{a_0},\\quad \\zeta=\\frac{a_1}{2\\sqrt{a_0}}$$",
    "note": "Canonical monic second-order denominator s²+a₁s+a₀ with a₀>0; ωn in rad/s and ζ dimensionless. Normalize the denominator first."
  },
  "ESAS|Darcy-Weisbach Pipe Head Loss & Reynolds Number": {
    "formula": "$$h_f=\\frac{32\\nu Lv}{gD^2}$$",
    "note": "Fully developed laminar Newtonian flow in a circular pipe only; derive from Darcy f=64/Re. ν in m²/s, L and D in m, v in m/s, g in m/s²; head in m."
  },
"EE|RC & RL First-Order Transient Response":{"formula":"$$t_{1/2}=\\tau\\ln 2\\approx0.693\\tau$$","note":"Time for the remaining deviation from the final state to halve; linear first-order response, constant final state, positive time constant.","reference":"https://openstax.org/books/university-physics-volume-2/pages/10-5-rc-circuits"},"MATH|Newton's law of cooling":{"formula":"$$t=\\frac{\\ln[(T_0-T_s)/(T-T_s)]}{k}$$","note":"Constant ambient and k>0; target lies strictly between initial and ambient temperatures (no crossing of ambient). Temperature differences use consistent units.","reference":"https://openstax.org/books/precalculus-2e/pages/4-7-exponential-and-logarithmic-models"}
};
    function veHandbookTopShortcut(item){
      if(item.type!=='FORMULA'||veLabsFormulaItems.has(item))return null;
      return Object.hasOwn(VE_TOP_SHORTCUTS,item.cat+'|'+item.title)?VE_TOP_SHORTCUTS[item.cat+'|'+item.title]:null;
    }
    function veHandbookTopShortcutHtml(shortcut,item){
      return shortcut?'<section class="ve-top-shortcut"><h5>Shortcut formula</h5><div class="ve-top-shortcut-equation" tabindex="0" role="region" aria-label="Shortcut equation">'+veHandbookFormulaText(shortcut.formula)+'</div><p>'+escapeHtml(shortcut.note)+(shortcut.reference?' · <a class="underline" target="_blank" rel="noopener noreferrer" href="'+escapeHtml(shortcut.reference)+'">Reference</a>':'')+'</p>'+veHandbookSection('Shortcut worked example',veCalTechExample(VE_CALTECH_SHORTCUT_EXAMPLES[item.title],item.title==='Laplace Transform Table (Board Exam Essentials)'?'COMP · numerical check only':'COMP') ,'ve-handbook-shortcut')+'</section>':'';
    }
    function veHandbookShortcutDetails(item,special){
      if(special?.derive)return veHandbookSection('Shortcut example & derivation',(special.example?'<p>'+escapeHtml(special.example)+'</p>':'')+veVaultStudyText(special.derive),'ve-handbook-shortcut');
      // Keep calculator-specific advice separate and do not promote the unqualified PEC approximation.
      if(item.title==='Complex Number Polar & Rectangular Conversion')return veHandbookSection('Calculator conversion tip','<p>Use the rectangular-to-polar function if supported by your calculator; check the angle mode and exact model keys.</p>');
      if(item.title==='PEC Voltage Drop (Single-Phase & Three-Phase)')return veHandbookSection('Approximation conditions','<p>Use the main resistance-only equations with consistent conductor units and a justified K value; they are not a substitute for an impedance-based AC voltage-drop calculation.</p>');
      if(item.title==='Per-Unit Impedance Base Conversion')return veHandbookSection('Memory tip','<p>Old voltage base on top (squared); new apparent-power base on top.</p>');
      return '';
    }
    function veHandbookFormulaText(formula){
      // The existing comma + spacing is an explicit equation-list separator.
      // Split only complete top-level equalities; keep original TeX operands.
      const source=String(formula??'');
      const fallback=()=>veVaultStudyText(source,formatSolutionText,false);
      const match=source.trim().match(/^\$\$([^$]+)\$\$$|^\\\[([\s\S]+)\\\]$/);
      const body=match?.[1]??match?.[2];
      if(!body||/\\(?:begin|end)\b|\\\]\s*\\\[/.test(body))return fallback();
      const closes={')':'(',']':'[','}':'{'},stack=[],parts=[];
      let paired=0,start=0,equalAt=-1;
      for(let i=0;i<body.length;i++){
        const c=body[i];
        if(c==='\\'){
          const command=body.slice(i).match(/^\\(?:[a-z]+|.)/i)?.[0]??'\\';
          if(command==='\\left')paired++;
          if(command==='\\right'&&--paired<0)return fallback();
          i+=command.length-1;continue;
        }
        if('([{'.includes(c)){stack.push(c);continue;}
        if(c in closes){if(stack.pop()!==closes[c])return fallback();continue;}
        if(stack.length||paired)continue;
        if(c==='='&&equalAt<0)equalAt=i;
        if(c===','){
          const gap=body.slice(i).match(/^,\s*\\(?:quad|qquad)\b\s*/);
          if(!gap)continue;
          if(equalAt<0||!body.slice(start,equalAt).trim()||!body.slice(equalAt+1,i).trim())return fallback();
          parts.push(body.slice(start,i).trim());start=i+gap[0].length;
          equalAt=-1;i=start-1;
        }
      }
      if(stack.length||paired||!parts.length||parts.length>=6||equalAt<0||
         !body.slice(start,equalAt).trim()||!body.slice(equalAt+1).trim())return fallback();
      parts.push(body.slice(start).trim());
      return veVaultStudyText(parts.map(part=>'\\['+part+'\\]').join('\n'),formatSolutionText,false);
    }
    function veHandbookShortcutLayout(formula,note,special){
      const example=special?.example?'<p class="ve-shortcut-example">'+escapeHtml(special.example)+'</p>':'';
      const noteHtml=note?'<div class="ve-shortcut-note"><div class="ve-handbook-note ve-shortcut-label">Note</div><div class="ve-vault-study-copy text-amber-300">'+formatSolutionText(note)+'</div></div>':'';
      const derivation=special?.derive?'<div class="ve-shortcut-derivation"><div class="ve-handbook-note ve-shortcut-label">Derivation</div><div>'+veVaultStudyText(special.derive)+'</div></div>':'';
      const context=noteHtml+derivation;
      return '<div class="ve-shortcut-layout'+(context?' ve-shortcut-with-copy':'')+'">'
        +'<div class="ve-shortcut-primary"><div class="ve-shortcut-formula" tabindex="0" role="region" aria-label="Shortcut equation">'+veVaultStudyText(formula)+'</div>'+example+'</div>'
        +(context?'<div class="ve-shortcut-copy">'+context+'</div>':'')+'</div>';
    }
    function veHandbookSolution(item,how){
      if(Array.isArray(item.workedSteps)&&item.workedSteps.length){
        return '<div class="ve-handbook-computation">'+item.workedSteps.map(s=>'<div class="ve-computation-step'+(s.label==='Final answer'?' ve-computation-answer':'')+'"><div class="ve-computation-label">'+escapeHtml(s.label)+'</div><div class="ve-computation-value">'+veVaultStudyText(s.value)+'</div></div>').join('')+'</div>';
      }
      if(!how)return '';
      const parts=String(how).split(/(\$\$[\s\S]*?\$\$|\\\[[\s\S]*?\\\]|\\\([\s\S]*?\\\)|\$[^$\n]+\$)/g);
      const lines=parts.map((p,i)=>i%2?p:p.replace(/;\s+/g,';\n')).join('');
      return '<div class="ve-handbook-computation ve-computation-existing">'+veVaultStudyText(lines)+'</div>';
    }

    const VE_CALTECH_SHORTCUT_EXAMPLES = {"Ohm's law and basic DC power":{"problem":"A 12 V source is across a 4 Ω resistor. Find current.","input":"12 ÷ 4","answer":"3 A","check":"4 × 3 = 12 V.","practice":"18 V across 6 Ω?","practiceAnswer":"3 A."},"Series and parallel resistance":{"problem":"Find the equivalent of 6 Ω and 3 Ω in parallel.","input":"(6 × 3) ÷ (6 + 3)","answer":"2 Ω","check":"Reciprocal sum: 1 ÷ (1/6 + 1/3) = 2 Ω.","practice":"4 Ω and 12 Ω in parallel?","practiceAnswer":"3 Ω."},"Balanced Three-Phase Power (Line Values)":{"problem":"Balanced phase values: 230 V, 10 A, PF 0.8. Find real power.","input":"3 × 230 × 10 × 0.8","answer":"5520 W","check":"Per-phase power is 1840 W; multiply by 3.","practice":"Phase values 120 V, 5 A, PF 0.9?","practiceAnswer":"1620 W."},"Two-Wattmeter Method (Power & Angle)":{"problem":"Signed readings 3 kW and 1 kW. Find PF magnitude.","input":"1 ÷ √(1 + 3 × ((3 − 1) ÷ (3 + 1))²)","answer":"0.7559","check":"tan θ = √3/2; cos θ ≈ 0.7559.","practice":"Readings 4 kW and 4 kW?","practiceAnswer":"1.0; unity PF."},"Waveform RMS and average":{"problem":"A pure sinusoid has 100 V peak. Find RMS and full-wave rectified mean.","input":"100 ÷ √(2); 2 × 100 ÷ π","answer":"70.7107 V RMS; 63.6620 V rectified mean","check":"RMS is below peak; signed mean is 0 V.","practice":"Peak 50 V?","practiceAnswer":"35.3553 V RMS; 31.8310 V rectified mean."},"Power Factor Correction Capacitor kVAR":{"problem":"Correct 10 kW from lagging PF 0.8 to unity.","input":"10 × (√(1 − 0.8²) ÷ 0.8 − 0)","answer":"7.5 kVAR","check":"Original Q = 10 × tan(arccos 0.8) = 7.5 kVAR.","practice":"20 kW, PF 0.8 to unity?","practiceAnswer":"15 kVAR."},"Series RLC Resonance & Quality Factor":{"problem":"L = 0.1 H and C = 100 µF. Find resonance.","input":"0.15915 ÷ √(0.1 × 100 × 10^(−6))","answer":"≈ 50.33 Hz","check":"Exact 1/(2π√LC) ≈ 50.3292 Hz.","practice":"50 mH and 200 µF?","practiceAnswer":"50.33 Hz; LC is unchanged."},"Wave propagation and skin depth":{"problem":"Good conductor: f = 1000 Hz, μ = 4π×10⁻⁷ H/m, σ = 5.8×10⁷ S/m.","input":"1 ÷ √(π × 1000 × 4 × π × 10^(−7) × 5.8 × 10^7)","answer":"≈ 0.002090 m","check":"Increasing frequency fourfold halves skin depth.","practice":"Same conductor at 4000 Hz?","practiceAnswer":"≈ 0.001045 m."},"Transformer Voltage Regulation & Efficiency":{"problem":"Core loss 100 W; full-load copper loss 400 W. Find optimum load fraction.","input":"√(100 ÷ 400)","answer":"0.5 (50%)","check":"0.5² × 400 = 100 W.","practice":"Core 144 W and full-load copper 400 W?","practiceAnswer":"0.6 (60%)."},"Transformer EMF Equation & Turns Ratio":{"problem":"60 Hz and peak flux 0.01 Wb. Find volts per turn.","input":"4.44 × 60 × 0.01","answer":"≈ 2.664 V/turn","check":"Using 200 turns gives 532.8 V with rounded coefficient.","practice":"50 Hz and 0.02 Wb?","practiceAnswer":"≈ 4.44 V/turn."},"Synchronous Speed & Induction Motor Slip":{"problem":"A 60 Hz, 6-pole motor. Find synchronous speed.","input":"7200 ÷ 6","answer":"1200 rpm","check":"120 × 60 ÷ 6 = 1200 rpm.","practice":"50 Hz, 4 poles?","practiceAnswer":"1500 rpm."},"Induction Motor Power Flow & Torque":{"problem":"Air-gap power 20 kW, slip 0.04. Find rotor copper loss and developed power.","input":"20 × 0.04; 20 × (1 − 0.04)","answer":"0.8 kW; 19.2 kW","check":"0.8 + 19.2 = 20 kW.","practice":"Air-gap 30 kW, slip 0.05?","practiceAnswer":"1.5 kW; 28.5 kW."},"Delta-Wye & Wye-Delta Impedance Transform":{"problem":"Balanced delta with 12 Ω in each branch. Find wye branch.","input":"12 ÷ 3","answer":"4 Ω","check":"3 × 4 = 12 Ω.","practice":"Balanced wye branches 5 Ω: delta branch?","practiceAnswer":"15 Ω."},"Straight-Line & Declining Balance Depreciation":{"problem":"Cost ₱100000, salvage ₱10000, life 10 years. Book value after 3 years?","input":"100000 − 3 ÷ 10 × (100000 − 10000)","answer":"₱73000","check":"Yearly depreciation ₱9000; subtract three years.","practice":"Book value after 5 years?","practiceAnswer":"₱55000."},"Compound Interest & Future/Present Worth":{"problem":"₱1000 at nominal 12% annually, monthly compounding, 1 year.","input":"1000 × (1 + 0.12 ÷ 12)^12","answer":"₱1126.83","check":"Monthly rate is 1%, 12 periods.","practice":"Same terms with ₱2000?","practiceAnswer":"₱2253.65."},"Ideal Gas Law & First Law of Thermodynamics":{"problem":"Rigid sealed tank: 100 kPa at 300 K, heated to 450 K.","input":"100 × 450 ÷ 300","answer":"150 kPa absolute","check":"P/T stays constant.","practice":"Same tank at 600 K?","practiceAnswer":"200 kPa absolute."},"Fluid Mechanics: Continuity & Bernoulli Equation":{"problem":"Full pipe D = 0.1 m; mean speed 2 m/s. Find flow.","input":"π × 0.1² × 2 ÷ 4","answer":"0.015708 m³/s","check":"Area × speed; doubling diameter quadruples Q at fixed speed.","practice":"D = 0.2 m, v = 2 m/s?","practiceAnswer":"0.062832 m³/s."},"Carnot Heat Engine & Refrigerator COP":{"problem":"A refrigerator COP is 3. Find corresponding heat-pump COP.","input":"3 + 1","answer":"4","check":"Heat delivered = cooling extracted + work.","practice":"Refrigerator COP 4.5?","practiceAnswer":"5.5."},"Equal-distance average speed":{"problem":"Equal distances at 30 and 60 km/h. Find average.","input":"2 × 30 × 60 ÷ (30 + 60)","answer":"40 km/h","check":"For 60 km each: 120 km ÷ 3 h = 40 km/h.","practice":"Equal distances at 40 and 60 km/h?","practiceAnswer":"48 km/h."},"Laplace Transform Table (Board Exam Essentials)":{"problem":"Find the transform of e^(−2t) sin(3t). Check at s = 1.","input":"3 ÷ ((1 + 2)² + 3²)","answer":"3/((s+2)²+9); at s=1: 1/6","check":"Shift s to s+2 in the sine transform; calculator is only a numerical check.","practice":"Transform e^(−2t) cos(3t)?","practiceAnswer":"(s+2)/((s+2)²+9)."},"Normal Distribution Z-Score & Sample Variance":{"problem":"Find sample variance for 2, 4, 6.","input":"(2² + 4² + 6² − (2 + 4 + 6)² ÷ 3) ÷ (3 − 1)","answer":"4","check":"Centered squared deviations: (4+0+4)/2 = 4.","practice":"Sample 1, 3, 5?","practiceAnswer":"4."},"Conductor resistance and temperature":{"problem":"R₁=10 Ω at 20°C, R₂=11.2 Ω, α₁=0.004/°C. Find temperature.","input":"20 + (11.2 ÷ 10 − 1) ÷ 0.004","answer":"50°C","check":"Temperature rise 30°C; 10×(1+0.004×30)=11.2 Ω.","practice":"R₂=10.8 Ω with same reference?","practiceAnswer":"40°C."},"Load Factor, Demand Factor & Diversity Factor":{"problem":"Energy 360 kWh, peak demand 30 kW over 24 h.","input":"360 ÷ (30 × 24)","answer":"0.5 (50%)","check":"Average demand 15 kW; 15/30 = 0.5.","practice":"480 kWh, same peak and time?","practiceAnswer":"2/3 ≈ 66.67%."},"Luminous efficacy":{"problem":"A lamp gives 800 lm at 100 lm/W. Find power.","input":"800 ÷ 100","answer":"8 W","check":"8×100=800 lm.","practice":"1200 lm at 120 lm/W?","practiceAnswer":"10 W."},"Measurement error and percentage error":{"problem":"Reference 100 V; signed error −2%. Find reading.","input":"100 × (1 − 2 ÷ 100)","answer":"98 V","check":"(98−100)/100×100 = −2%.","practice":"Reference 200 V and error +3%?","practiceAnswer":"206 V."},"Negative-feedback closed-loop gain":{"problem":"Unity negative feedback, real gain G = 9.","input":"9 ÷ (1 + 9)","answer":"0.9","check":"0.9×10=9.","practice":"G=19?","practiceAnswer":"0.95."},"Linear spring energy":{"problem":"Ideal spring k=200 N/m, final force 20 N. Find energy.","input":"20² ÷ (2 × 200)","answer":"1 J","check":"x=20/200=0.1 m; 1/2 kx²=1 J.","practice":"Final force 40 N, same spring?","practiceAnswer":"4 J."},"Thin lens equation and signed magnification":{"problem":"Converging lens f=10 cm; real object at 30 cm. Find image distance.","input":"10 × 30 ÷ (30 − 10)","answer":"15 cm","check":"1/30 + 1/15 = 1/10.","practice":"Object at 20 cm?","practiceAnswer":"20 cm."},"Thermal expansion and constrained stress":{"problem":"Free expansion, α=12×10⁻⁶/°C, L=2 m, ΔT=50°C.","input":"12 × 2 × 50 ÷ 1000","answer":"1.2 mm","check":"12×10⁻⁶×2×50=0.0012 m.","practice":"Same bar heated by 100°C?","practiceAnswer":"2.4 mm."},"Contribution margin and operating profit":{"problem":"Fixed cost ₱1000, unit price ₱50, unit variable cost ₱30.","input":"1000 ÷ (50 − 30)","answer":"50 units","check":"50×(50−30)−1000=0.","practice":"Fixed cost ₱1050, same margin?","practiceAnswer":"53 whole units (round up from 52.5)."},"Arithmetic & Geometric Progressions (AP & GP)":{"problem":"Arithmetic sequence a₁=3, d=2, n=10. Find sum.","input":"10 ÷ 2 × (2 × 3 + (10 − 1) × 2)","answer":"120","check":"First=3, last=21, average=12.","practice":"First 5 terms of same sequence?","practiceAnswer":"35."},"First-Order Linear Differential Equation":{"problem":"dy/dx=0.5y, y(0)=2. Find y(2).","input":"2 × e^(0.5 × (2 − 0))","answer":"≈ 5.43656","check":"Derivative of 2e^(0.5x) is 0.5y.","practice":"Find y(4).","practiceAnswer":"≈ 14.7781."},"Right Triangle and Fundamental Trigonometric Identities":{"problem":"Perpendicular legs 3 m and 4 m. Find hypotenuse.","input":"√(3² + 4²)","answer":"5 m","check":"5²=3²+4².","practice":"Legs 5 and 12 m?","practiceAnswer":"13 m."},"Hydroelectric power":{"problem":"Water flow 2 m³/s, net head 10 m, efficiency 0.8.","input":"9.81 × 2 × 10 × 0.8","answer":"156.96 kW","check":"1000×9.81×2×10×0.8 W ÷ 1000.","practice":"Same flow and efficiency, head 20 m?","practiceAnswer":"313.92 kW."},"Second-order damping ratio and natural frequency":{"problem":"Monic denominator s²+4s+25. Find ωn and ζ.","input":"√(25); 4 ÷ (2 × √(25))","answer":"5 rad/s; 0.4","check":"2ζωn=4 and ωn²=25.","practice":"s²+6s+9?","practiceAnswer":"3 rad/s; ζ=1."},"Darcy-Weisbach Pipe Head Loss & Reynolds Number":{"problem":"Laminar circular full pipe: ν=10⁻⁶ m²/s, L=10 m, v=0.1 m/s, D=0.01 m.","input":"32 × 10^(−6) × 10 × 0.1 ÷ (9.81 × 0.01²)","answer":"≈ 0.03262 m","check":"Re=1000; Darcy f=64/1000=0.064. Substitute in Darcy-Weisbach.","practice":"Same pipe and fluid at v=0.05 m/s?","practiceAnswer":"≈ 0.01631 m."},"RC & RL First-Order Transient Response":{"problem":"A first-order circuit has τ=4 s. Find time to halve the distance from its final value.","input":"4 × ln(2)","answer":"2.77259 s","check":"e^(−2.77259/4)≈0.5.","practice":"τ=10 s?","practiceAnswer":"6.93147 s."},"Newton's law of cooling":{"problem":"T₀=80°C, ambient=20°C, k=0.1/min. Find time to reach 50°C.","input":"ln((80 − 20) ÷ (50 − 20)) ÷ 0.1","answer":"6.93147 min","check":"20 + 60 e^(−0.1×6.93147)≈50°C.","practice":"Time to reach 35°C?","practiceAnswer":"13.86294 min."}};
    const VE_CALTECH_EXTRA_EXAMPLES = {"Voltage divider (unloaded)":{"problem":"12 V across series 2 Ω and 4 Ω. Find output across 4 Ω.","input":"12 × 4 ÷ (2 + 4)","answer":"8 V","check":"Series current 2 A; 2×4=8 V.","practice":"18 V with same resistors?","practiceAnswer":"12 V."},"Current divider (two parallel resistors)":{"problem":"6 A into 2 Ω and 4 Ω parallel branches. Find current through 2 Ω.","input":"6 × 4 ÷ (2 + 4)","answer":"4 A","check":"Other branch 2 A; both drops 8 V.","practice":"9 A with same resistors?","practiceAnswer":"6 A."},"Kirchhoff's current and voltage laws":{"problem":"At a node, 5 A enters and 2 A leaves through one branch. Find remaining outgoing current.","input":"5 − 2","answer":"3 A","check":"2+3=5 A (KCL).","practice":"7 A enters, 4 A leaves?","practiceAnswer":"3 A."},"Millman's theorem (parallel voltage-source branches)":{"problem":"Two same-polarity ideal source branches: 12 V with 6 Ω, 6 V with 3 Ω. Find unloaded node voltage.","input":"(12 ÷ 6 + 6 ÷ 3) ÷ (1 ÷ 6 + 1 ÷ 3)","answer":"8 V","check":"(12−8)/6 + (6−8)/3=0 A.","practice":"Both sources 12 V, same resistors?","practiceAnswer":"12 V."},"Thevenin and Norton source equivalence":{"problem":"A linear source has Vth=12 V and Rth=3 Ω. Find Norton current.","input":"12 ÷ 3","answer":"4 A","check":"In×Rth=12 V; Rn=Rth.","practice":"Vth=20 V and Rth=5 Ω?","practiceAnswer":"4 A, Rn=5 Ω."}};
    const VE_CALTECH_SOLVE_EXAMPLES = {"Series RLC Resonance & Quality Factor":["Find resonant frequency when L = 0.1 H and C = 100 µF.","At resonance X_L = X_C; (2πf)²LC − 1 = 0.","1 ÷ (2 × π × √(0.1 × 100 × 10^(−6))) ≈ 50.33 Hz. L − R should be close to zero.","Convert µF to F, square the whole (2πX), and reject the negative root.","L = 50 mH and C = 200 µF. Find f.","50.33 Hz; LC is unchanged."],"Transformer EMF Equation & Turns Ratio":["Ideal transformer: Np=800 turns, Vp=240 V and Vs=60 V. Find Ns.","Vs/Vp = Ns/Np; 240X/800 − 60 = 0.","800 × 60 ÷ 240 = 200 turns; check ratio.","Do not reverse the turns ratio; actual turns must be integral.","Np=600, Vp=120 V, Vs=24 V. Find Ns.","120 turns."],"Conductor resistance and temperature":["R₁=10 Ω, α₁=0.004/°C, R₂=11.2 Ω. Find temperature rise X.","R₂ = R₁(1+α₁X); 10(1+0.004X)−11.2=0.","(11.2 ÷ 10 − 1) ÷ 0.004 = 30°C rise.","Temperature rise is not absolute temperature; use the referenced coefficient.","R₂=10.8 Ω with the same reference resistance and coefficient?","20°C rise."],"Series and parallel resistance":["Given parallel equivalent 4 Ω and one branch 6 Ω, find the other branch.","Rp = 6X/(6+X); 6X/(6+X)−4=0.","4 × 6 ÷ (6−4) = 12 Ω; 6||12=4 Ω.","Reject nonpositive resistance and X=−6, where denominator is zero.","Rp=3 Ω, fixed branch 4 Ω. Find other branch.","12 Ω."]};
    function veCalTechBlock(label,value,kind=''){
      return value?'<div class="ve-caltech-block '+kind+(label==='Expected answer'?' ve-caltech-answer':'')+'"><div class="ve-computation-label">'+escapeHtml(label)+'</div><p>'+escapeHtml(value)+'</p></div>':'';
    }
    function veCalTechPractice(question,answer){
      return question&&answer?'<details class="ve-caltech-practice ve-vault-extra"><summary>Try it</summary>'+veCalTechBlock('Practice problem',question)+'<details class="ve-solve-keys"><summary>Reveal practice answer</summary><p class="text-emerald-300">'+escapeHtml(answer)+'</p></details></details>':'';
    }
    function veCalTechExample(example,mode='COMP'){
      if(!example)return '';
      return '<div class="ve-handbook-calc ve-caltech-example">'+veCalTechBlock('Problem',example.problem)
        +'<div class="ve-computation-label">Calculator input · '+escapeHtml(mode)+'</div><div class="ve-handbook-input">'+formatCalculatorText(example.input)+'</div>'
        +veCalTechBlock('Expected answer',example.answer,'text-emerald-300')+veHandbookSection('Check your answer','<p>'+escapeHtml(example.check)+'</p>','ve-caltech-check')
        +veCalTechPractice(example.practice,example.practiceAnswer)+'</div>';
    }
    const VE_CALTECH_ADVANCED = {"Kirchhoff's current and voltage laws":{"mode":"EQN","benefit":"Solve the coefficient system directly instead of repeated elimination.","problem":"Two already-derived resistive mesh equations: 4I₁−I₂=7, −I₁+3I₂=1. Find currents.","input":"Rows: 4, −1, 7; −1, 3, 1","answer":"I₁=2 A, I₂=1 A","check":"4(2)−1=7; −2+3=1.","practice":"4x−y=10; −x+3y=3?","practiceAnswer":"x=3, y=2.","steps":["MODE → 5 (EQN).","Choose 2 unknown EQN.","Enter the displayed coefficients in order; confirm each with =.","Read the roots or unknowns using = or the displayed result navigation."]},"Economic Dispatch (Equal Incremental Cost)":{"mode":"EQN","benefit":"Solve the coefficient system directly instead of repeated elimination.","problem":"Two generators, no losses or binding limits: incremental costs 2P₁+10 and 4P₂+2; demand 100 MW.","input":"Rows: 2, −4, −8; 1, 1, 100","answer":"P₁≈65.333 MW; P₂≈34.667 MW","check":"Both incremental costs ≈140.667; sum 100 MW.","practice":"Same costs, demand 70 MW?","practiceAnswer":"P₁≈45.333 MW; P₂≈24.667 MW.","steps":["MODE → 5 (EQN).","Choose 2 unknown EQN.","Enter the displayed coefficients in order; confirm each with =.","Read the roots or unknowns using = or the displayed result navigation."]},"Quadratic Formula & Discriminant":{"mode":"EQN","benefit":"Solve the coefficient system directly instead of repeated elimination.","problem":"Find both roots of 2x²−7x+3=0.","input":"Coefficients: 2, −7, 3","answer":"x=3 and x=0.5","check":"(2x−1)(x−3)=0.","practice":"x²−5x+6=0?","practiceAnswer":"2 and 3.","steps":["MODE → 5 (EQN).","Choose Quad EQN on the polynomial menu.","Enter the displayed coefficients in order; confirm each with =.","Read the roots or unknowns using = or the displayed result navigation."]},"Second-Order Homogeneous Linear ODE (Constant Coeff.)":{"mode":"EQN","benefit":"Solve the coefficient system directly instead of repeated elimination.","problem":"Find characteristic roots for y″+5y′+6y=0.","input":"Coefficients: 1, 5, 6","answer":"r=−2, −3; y=C₁e^(−2t)+C₂e^(−3t)","check":"r²+5r+6=0 for both roots; solve constants separately.","practice":"y″+7y′+12y=0?","practiceAnswer":"r=−3, −4.","steps":["MODE → 5 (EQN).","Choose Quad EQN on the polynomial menu.","Enter the displayed coefficients in order; confirm each with =.","Read the roots or unknowns using = or the displayed result navigation."]},"Eigenvalues of a square matrix":{"mode":"EQN","benefit":"Solve the coefficient system directly instead of repeated elimination.","problem":"For A=[[4,1],[2,3]], find eigenvalues. First derive det(λI−A)=λ²−7λ+10.","input":"Coefficients: 1, −7, 10","answer":"λ=5 and 2","check":"Sum=trace=7; product=det=10.","practice":"A=[[3,1],[0,2]]?","practiceAnswer":"λ=3 and 2.","steps":["MODE → 5 (EQN).","Choose Quad EQN on the polynomial menu.","Enter the displayed coefficients in order; confirm each with =.","Read the roots or unknowns using = or the displayed result navigation."]},"Second-order damping ratio and natural frequency":{"mode":"EQN","benefit":"Solve the coefficient system directly instead of repeated elimination.","problem":"Find characteristic poles of s²+6s+8=0.","input":"Coefficients: 1, 6, 8","answer":"s=−2, −4 (overdamped)","check":"Both negative and distinct; ωn=√8, ζ=6/(2√8)>1.","practice":"s²+8s+15=0?","practiceAnswer":"−3, −5.","steps":["MODE → 5 (EQN).","Choose Quad EQN on the polynomial menu.","Enter the displayed coefficients in order; confirm each with =.","Read the roots or unknowns using = or the displayed result navigation."]},"Symmetrical Three-Phase Fault Current":{"mode":"CPLX","benefit":"Evaluate the complex expression directly, avoiding separate real and imaginary arithmetic.","problem":"V=1 pu, Z=0.1+j0.2 pu. Find symmetrical three-phase fault current.","input":"1 ÷ (0.1 + 0.2i)","answer":"2 − 4i pu","check":"(2−4i)(0.1+0.2i)=1.","practice":"V=1, Z=0.2+j0.2?","practiceAnswer":"2.5−2.5i pu.","steps":["MODE → 2 (CPLX).","Enter rectangular complex values using the calculator’s i symbol (engineering j = calculator i).","Preserve parentheses, use a+bi output, and press =. If a polar angle is needed, select DEG for degree values."]},"Single Line-to-Ground (SLG) Fault Current":{"mode":"CPLX","benefit":"Evaluate the complex expression directly, avoiding separate real and imaginary arithmetic.","problem":"Vf=1 pu, Z₁=j0.2,Z₂=j0.2,Z₀=j0.6,Zf=0.","input":"3 ÷ (0.2i + 0.2i + 0.6i)","answer":"−3i pu","check":"Sum impedance j1; multiply result by j1 to get 3.","practice":"Z₁=j0.25, Z₂=j0.25, Z₀=j0.25?","practiceAnswer":"−4i pu.","steps":["MODE → 2 (CPLX).","Enter rectangular complex values using the calculator’s i symbol (engineering j = calculator i).","Preserve parentheses, use a+bi output, and press =. If a polar angle is needed, select DEG for degree values."]},"Line-to-Line Fault Current (Symmetrical)":{"mode":"CPLX","benefit":"Evaluate the complex expression directly, avoiding separate real and imaginary arithmetic.","problem":"Bolted line-line fault, voltage 1 pu, Z₁=j0.2, Z₂=j0.3. Find positive-sequence current.","input":"1 ÷ (0.2i + 0.3i)","answer":"I₁=−2i pu; line-fault magnitude √3×2≈3.464 pu","check":"I₂=−I₁; I₀=0.","practice":"Z₁=j0.1, Z₂=j0.15?","practiceAnswer":"I₁=−4i pu; line magnitude≈6.928 pu.","steps":["MODE → 2 (CPLX).","Enter rectangular complex values using the calculator’s i symbol (engineering j = calculator i).","Preserve parentheses, use a+bi output, and press =. If a polar angle is needed, select DEG for degree values."]},"Transmission Line ABCD Parameters":{"mode":"CPLX","benefit":"Evaluate the complex expression directly, avoiding separate real and imaginary arithmetic.","problem":"Short line: A=1, B=2+j3 Ω, Vr=100 V and Ir=4−j2 A. Find Vs.","input":"100 + (2 + 3i) × (4 − 2i)","answer":"114 + 8i V","check":"B×Ir=14+8i; add Vr.","practice":"Vr=100 V, Ir=2 A, same B?","practiceAnswer":"104+6i V.","steps":["MODE → 2 (CPLX).","Enter rectangular complex values using the calculator’s i symbol (engineering j = calculator i).","Preserve parentheses, use a+bi output, and press =. If a polar angle is needed, select DEG for degree values."]},"Per-Unit Impedance Base Conversion":{"mode":"CPLX","benefit":"Evaluate the complex expression directly, avoiding separate real and imaginary arithmetic.","problem":"Zold=0.1+j0.2 pu at 100 MVA, voltage base unchanged. Convert to 200 MVA base.","input":"(0.1 + 0.2i) × (200 ÷ 100)","answer":"0.2 + 0.4i pu","check":"Both real and imaginary parts scale by 2.","practice":"Same old base, new 50 MVA?","practiceAnswer":"0.05+0.1i pu.","steps":["MODE → 2 (CPLX).","Enter rectangular complex values using the calculator’s i symbol (engineering j = calculator i).","Preserve parentheses, use a+bi output, and press =. If a polar angle is needed, select DEG for degree values."]},"Delta-Wye & Wye-Delta Impedance Transform":{"mode":"CPLX","benefit":"Evaluate the complex expression directly, avoiding separate real and imaginary arithmetic.","problem":"Balanced delta impedances 6+j9 Ω. Find each wye branch.","input":"(6 + 9i) ÷ 3","answer":"2 + 3i Ω","check":"Multiply each branch by 3 to recover delta.","practice":"Balanced delta 9+j12 Ω?","practiceAnswer":"3+4i Ω.","steps":["MODE → 2 (CPLX).","Enter rectangular complex values using the calculator’s i symbol (engineering j = calculator i).","Preserve parentheses, use a+bi output, and press =. If a polar angle is needed, select DEG for degree values."]},"Complex AC power":{"mode":"CPLX","benefit":"Evaluate the complex expression directly, avoiding separate real and imaginary arithmetic.","problem":"RMS V=120+j0 V, I=3−j4 A. Find S=V I*; conjugate current before entering.","input":"120 × (3 + 4i)","answer":"360 + 480i VA","check":"|S|=600 VA; lagging PF=0.6.","practice":"V=100 V, I=2−j1 A?","practiceAnswer":"200+100i VA.","steps":["MODE → 2 (CPLX).","For S=VI*, enter V and current conjugate explicitly; use the i key for engineering j.","Preserve parentheses, use a+bi output, and press =. If a polar angle is needed, select DEG for degree values."]},"Symmetrical Components Operator \"a\"":{"mode":"CPLX","benefit":"Evaluate the complex expression directly, avoiding separate real and imaginary arithmetic.","problem":"Given a=−0.5+j√3/2, find a².","input":"(−0.5 + i × √(3) ÷ 2)^2","answer":"−0.5 − 0.8660254i","check":"1+a+a²≈0; a³≈1.","practice":"Evaluate a³.","practiceAnswer":"≈1+0i.","steps":["MODE → 2 (CPLX).","Enter rectangular complex values using the calculator’s i symbol (engineering j = calculator i).","Preserve parentheses, use a+bi output, and press =. If a polar angle is needed, select DEG for degree values."]},"Millman's theorem (parallel voltage-source branches)":{"mode":"CPLX","benefit":"Evaluate the complex expression directly, avoiding separate real and imaginary arithmetic.","problem":"Same-polarity RMS sources V₁=12 V, Z₁=2+j2 Ω; V₂=6 V, Z₂=2 Ω. Find unloaded node voltage.","input":"(12 ÷ (2 + 2i) + 6 ÷ 2) ÷ (1 ÷ (2 + 2i) + 1 ÷ 2)","answer":"8.4 − 1.2i V","check":"Sum of (Vsource−Vnode)/Z equals zero.","practice":"Both V sources 12 V, same impedances?","practiceAnswer":"12+0i V.","steps":["MODE → 2 (CPLX).","Enter rectangular complex values using the calculator’s i symbol (engineering j = calculator i).","Preserve parentheses, use a+bi output, and press =. If a polar angle is needed, select DEG for degree values."]},"Negative-feedback closed-loop gain":{"mode":"CPLX","benefit":"Evaluate the complex expression directly, avoiding separate real and imaginary arithmetic.","problem":"At a frequency G=2+j1 and unity negative feedback. Evaluate G/(1+G).","input":"(2 + i) ÷ (3 + i)","answer":"0.7 + 0.1i","check":"Multiply by (3+i) to recover 2+i.","practice":"G=1+j1?","practiceAnswer":"0.6+0.2i.","steps":["MODE → 2 (CPLX).","Enter rectangular complex values using the calculator’s i symbol (engineering j = calculator i).","Preserve parentheses, use a+bi output, and press =. If a polar angle is needed, select DEG for degree values."]},"Complex Number Polar & Rectangular Conversion":{"mode":"CPLX","benefit":"Use calculator polar conversion to preserve quadrant.","problem":"Convert −3+4j to magnitude and phase in degrees.","input":"−3 + 4i → r∠θ","answer":"5∠126.8699°","check":"Magnitude √25=5; quadrant II, angle >90°.","practice":"Convert −4−3j.","practiceAnswer":"5∠−143.1301° (equivalent 216.8699°).","steps":["MODE → 2 (CPLX); select DEG.","Enter −3+4i.","Press Apps → 1 (r∠θ) to convert the rectangular expression.","Press = and read magnitude and argument."]},"Matrices: 2×2 Determinant, Inverse & Cramer's Rule":{"mode":"MATX","benefit":"Avoid repeated cofactors using the matrix tools.","problem":"A=[[4,1],[2,3]]. Find determinant and inverse.","input":"MatA: 4, 1; 2, 3. Evaluate Det(MatA), then Inv(MatA).","answer":"det=10; A⁻¹=[[0.3,−0.1],[−0.2,0.4]]","check":"A×A⁻¹ gives identity.","practice":"A=[[2,1],[1,2]]?","practiceAnswer":"det=3; inverse [[2/3,−1/3],[−1/3,2/3]].","steps":["MODE → 7 (MATX).","Create MatA with 2 rows and 2 columns; enter in row order.","Use Apps to select Det and MatA; close parenthesis and press =.","Use Inv with MatA to find inverse; singular matrices have no inverse."]},"Vector Dot Product & Cross Product":{"mode":"VCTR","benefit":"Use vector memory to avoid component arithmetic.","problem":"A=(2,1,3), B=(1,4,−2). Find dot product.","input":"VctA · VctB","answer":"0","check":"2+4−6=0; vectors are perpendicular.","practice":"A=(1,2,3), B=(2,0,1)?","practiceAnswer":"5.","steps":["MODE → 8 (VCTR).","Create VctA and VctB as 3D vectors, entering components in order.","Apps: select VctA, Dot, VctB.","Press =."]},"Normal Distribution Z-Score & Sample Variance":{"mode":"STAT","benefit":"Use the built-in statistics functions instead of repeatedly computing sums by hand.","problem":"Data 2, 4, 6. Find sample variance (not population variance).","input":"SD values: 2, 4, 6; retrieve sample standard deviation, then square.","answer":"s=2; s²=4","check":"Centered sum of squares=8; divide by n−1=2.","practice":"Data 1, 3, 5?","practiceAnswer":"s²=4.","steps":["MODE → 3 (STAT); Apps → 1 (Type).","Choose 1 (SD) for single-variable data.","Clear old data (Apps → 3 → 2 in the data editor). Enter the new data, checking observation count and frequencies (all 1 here).","Open the S-VAR menu: Apps → 5 → 2 gives mean; Apps → 5 → 4 gives sample standard deviation. Select the relevant result."]},"Pearson correlation coefficient":{"mode":"STAT","benefit":"Use the built-in statistics functions instead of repeatedly computing sums by hand.","problem":"Paired points (1,2), (2,4), (3,6). Find r.","input":"Lin table: (1,2), (2,4), (3,6); retrieve r.","answer":"r=1","check":"All points lie on y=2x.","practice":"Points (1,6),(2,4),(3,2)?","practiceAnswer":"r=−1.","steps":["MODE → 3 (STAT); Apps → 1 (Type).","Choose 2 (Lin) for paired values.","Clear old data (Apps → 3 → 2 in the data editor). Enter the new data, checking observation count and frequencies (all 1 here).","Open Apps → 8 (Reg) and retrieve the required coefficient."]},"Simple least-squares linear regression":{"mode":"STAT","benefit":"Use the built-in statistics functions instead of repeatedly computing sums by hand.","problem":"Fit y=a+bx to (1,3),(2,5),(3,7).","input":"Lin table: (1,3), (2,5), (3,7); retrieve A and B.","answer":"a=1, b=2; y=1+2x","check":"Predictions exactly match three points.","practice":"(1,4),(2,7),(3,10)?","practiceAnswer":"y=1+3x.","steps":["MODE → 3 (STAT); Apps → 1 (Type).","Choose 2 (Lin) for paired values.","Clear old data (Apps → 3 → 2 in the data editor). Enter the new data, checking observation count and frequencies (all 1 here).","Open Apps → 8 (Reg) and retrieve the required coefficient."]},"Confidence interval for population mean (unknown variance)":{"mode":"STAT","benefit":"Use the built-in statistics functions instead of repeatedly computing sums by hand.","problem":"Sample 8,10,12; given t*=4.303 for 95% CI, df=2.","input":"SD: 8,10,12; retrieve mean and sample s; 4.303 × 2 ÷ √3.","answer":"10 ± 4.9687 → approximately [5.031,14.969]","check":"n=3, s=2, SE=2/√3; supplied t critical value.","practice":"Data 18,20,22, same t*?","practiceAnswer":"[15.031,24.969].","steps":["MODE → 3 (STAT); Apps → 1 (Type).","Choose 1 (SD) for single-variable data.","Clear old data (Apps → 3 → 2 in the data editor). Enter the new data, checking observation count and frequencies (all 1 here).","Open the S-VAR menu: Apps → 5 → 2 gives mean; Apps → 5 → 4 gives sample standard deviation. Select the relevant result."]},"One-sample t statistic":{"mode":"STAT","benefit":"Use the built-in statistics functions instead of repeatedly computing sums by hand.","problem":"Sample 8,10,12; test hypothetical mean 9.","input":"SD: 8,10,12; retrieve mean and s; (10−9) ÷ (2 ÷ √3).","answer":"t≈0.8660, df=2","check":"Mean=10, s=2; use sample SD, not population SD.","practice":"Hypothesized mean 8?","practiceAnswer":"t≈1.7321, df=2.","steps":["MODE → 3 (STAT); Apps → 1 (Type).","Choose 1 (SD) for single-variable data.","Clear old data (Apps → 3 → 2 in the data editor). Enter the new data, checking observation count and frequencies (all 1 here).","Open the S-VAR menu: Apps → 5 → 2 gives mean; Apps → 5 → 4 gives sample standard deviation. Select the relevant result."]},"Derivatives of Common Functions & Chain Rule":{"mode":"COMP · d/dx","benefit":"Evaluate the number at a specified point or bounds without symbolic expansion.","problem":"Find dy/dx of (2x+1)^3 at x=2.","input":"d/dx((2X+1)^3, 2)","answer":"150","check":"6(2×2+1)²=150.","practice":"At x=1?","practiceAnswer":"54.","steps":["MODE → 1 (COMP).","Open the d/dx template using the key marked d/dx.","Enter the function of X and the evaluation point.","Press =; compare with a hand calculation. This is numerical, not a symbolic result."]},"Differentiation Product and Quotient Rules":{"mode":"COMP · d/dx","benefit":"Evaluate the number at a specified point or bounds without symbolic expansion.","problem":"Evaluate derivative of x²(x+1) at x=2.","input":"d/dx(X²×(X+1), 2)","answer":"16","check":"3x²+2x=16.","practice":"At x=3?","practiceAnswer":"33.","steps":["MODE → 1 (COMP).","Open the d/dx template using the key marked d/dx.","Enter the function of X and the evaluation point.","Press =; compare with a hand calculation. This is numerical, not a symbolic result."]},"Standard Integration Formulas & Integration by Parts":{"mode":"COMP · definite integral","benefit":"Evaluate the number at a specified point or bounds without symbolic expansion.","problem":"Compute definite integral of x² from 0 to 3.","input":"∫(X², 0, 3)","answer":"9","check":"[x³/3]₀³=9.","practice":"Integral of x² from 0 to 2?","practiceAnswer":"8/3.","steps":["MODE → 1 (COMP).","Open the integral template using the key marked ∫.","Enter the function of X and the lower and upper limits.","Press =; compare with a hand calculation. This is numerical, not a symbolic result."]},"Area Between Curves and Average Function Value":{"mode":"COMP · definite integral","benefit":"Evaluate the number at a specified point or bounds without symbolic expansion.","problem":"Area between y=x and y=x² on [0,1].","input":"∫(X−X², 0, 1)","answer":"1/6 ≈0.166667 square units","check":"x≥x² on the interval; 1/2−1/3=1/6.","practice":"Area between y=2x and y=x², [0,2]?","practiceAnswer":"4/3.","steps":["MODE → 1 (COMP).","Open the integral template using the key marked ∫.","Enter the function of X and the lower and upper limits.","Press =; compare with a hand calculation. This is numerical, not a symbolic result."]},"Volumes of Revolution: Disk, Washer and Shell":{"mode":"COMP · definite integral","benefit":"Evaluate the number at a specified point or bounds without symbolic expansion.","problem":"Rotate y=x, 0≤x≤2, about x-axis. Find disk-method volume.","input":"π × ∫(X², 0, 2)","answer":"8π/3 ≈8.37758 cubic units","check":"π[x³/3]₀²=8π/3.","practice":"Same curve on [0,3]?","practiceAnswer":"9π.","steps":["MODE → 1 (COMP).","Open the integral template using the key marked ∫.","Enter the function of X and the lower and upper limits.","Press =; compare with a hand calculation. This is numerical, not a symbolic result."]},"Waveform RMS and average":{"mode":"COMP · definite integral","benefit":"Evaluate the number at a specified point or bounds without symbolic expansion.","problem":"v(t)=4t on 0≤t≤1, repeated every second. Find RMS.","input":"√(∫(16X², 0, 1) ÷ 1)","answer":"4/√3 ≈2.3094 V","check":"Integral of v² gives 16/3; take square root.","practice":"v(t)=6t on the same interval?","practiceAnswer":"6/√3≈3.4641 V.","steps":["MODE → 1 (COMP).","Open the integral template using the key marked ∫.","Enter the function of X and the lower and upper limits.","Press =; compare with a hand calculation. This is numerical, not a symbolic result."]},"Unsigned binary positional value":{"mode":"BASE","benefit":"Convert directly without expanding powers of two.","problem":"Convert binary 101101 to decimal and hex.","input":"BIN: 101101 → DEC → HEX","answer":"45 decimal; 2D hex","check":"32+8+4+1=45.","practice":"Binary 110010?","practiceAnswer":"50 decimal; 32 hex.","steps":["MODE → 4 (BASE).","Select BIN; enter 101101, then =.","Select DEC to convert the result to decimal; select HEX for hexadecimal.","Use integer values within the supported range."]},"Boolean identities and De Morgan laws":{"mode":"BASE","benefit":"Check bitwise logic quickly for a given input.","problem":"Evaluate binary 1010 AND 1100.","input":"BIN: 1010 AND 1100","answer":"1000","check":"Each output bit is 1 only if both input bits are 1.","practice":"1010 OR 0101?","practiceAnswer":"1111.","steps":["MODE → 4 (BASE), select BIN.","Enter 1010, open Apps and choose AND, then enter 1100.","Press =. For OR use the OR menu item.","Bitwise integer output is not a symbolic Boolean identity proof; NOT uses the calculator word width."]},"Permutations, Combinations & Binomial Probability":{"mode":"COMP · nCr / nPr","benefit":"Avoid large factorials and simplify combination evaluation.","problem":"A fair coin is tossed 8 times. Find probability of exactly 3 heads.","input":"8 nCr 3 × 0.5^8","answer":"0.21875","check":"8 choose 3 = 56; 56/256.","practice":"Exactly 2 heads in 6 fair tosses?","practiceAnswer":"15/64 = 0.234375.","steps":["MODE → 1 (COMP).","Enter 8, SHIFT then nCr, then 3.","Multiply by 0.5^8, then =.","Use nPr only when order matters."]},"Compound Interest & Future/Present Worth":{"mode":"COMP · CALC","benefit":"Reuse one stored expression for repeated periods instead of retyping.","problem":"Principal ₱1000, annual interest 5%; compare future value at 2 and 4 years.","input":"1000 × (1 + 0.05)^X","answer":"₱1102.50; ₱1215.50625 (₱1215.51)","check":"Each extra year multiplies by 1.05.","practice":"Same terms, 3 years?","practiceAnswer":"₱1157.625 (₱1157.63).","steps":["MODE → 1 (COMP).","Enter expression with X using ALPHA.","Press CALC; enter X=2 and confirm with =.","Press CALC again and enter X=4; read the new answer."]},"RC & RL First-Order Transient Response":{"mode":"COMP · CALC","benefit":"Reuse a time-response expression for several time points.","problem":"A 12 V capacitor discharges with τ=2 s. Find V at 2 s and 4 s.","input":"12 × e^(−X ÷ 2)","answer":"4.41455 V; 1.62402 V","check":"At τ: 12/e; at 2τ: 12/e².","practice":"At 6 s?","practiceAnswer":"≈0.59744 V.","steps":["MODE → 1 (COMP).","Enter the exponential expression with X.","Press CALC, enter X=2 and =.","Repeat CALC with X=4; preserve the same time units."]}};
    function veCalTechTechnique(item){
      if(item.type!=='FORMULA'||item.phase1StudyReview==='official-code-hold'||veLabsFormulaItems.has(item))return '';
      const m=VE_CALTECH_ADVANCED[item.title];
      if(!m)return '';
      return '<div class="ve-handbook-calc">'+veCalTechBlock('Problem',m.problem)+veCalTechBlock('Why use it',m.benefit)+'<p class="ve-caltech-mode"><strong>Canon F-789SGA · '+escapeHtml(m.mode)+'</strong></p>'
        +'<div class="ve-computation-label">Calculator input</div><div class="ve-handbook-input">'+formatCalculatorText(m.input)+'</div>'
        +'<ol class="ve-caltech-steps list-decimal pl-5">'+m.steps.map(s=>'<li>'+escapeHtml(s)+'</li>').join('')+'</ol>'
        +veCalTechBlock('Expected answer',m.answer,'text-emerald-300')+veHandbookSection('Check your answer','<p>'+escapeHtml(m.check)+'</p>','ve-caltech-check')+veCalTechPractice(m.practice,m.practiceAnswer)+'<p class="ve-handbook-note">Manufacturer manual checked; physical keypress confirmation pending. <a class="underline" target="_blank" rel="noopener noreferrer" href="https://ij.manual.canon/cal/webmanual/WebPortal/pdf/F-789SGA%20%28ASA%29_E-IE-522.pdf">Canon manual</a></p></div>';
    }

    function veHandbookSolveCompact(guide,title){
      const example=VE_CALTECH_SOLVE_EXAMPLES[title];
      if(!example)return '';
      const [problem,idea,check,trap,practice,answer]=example;
      return '<div class="ve-solve-compact">'+veCalTechBlock('Problem',problem)+veCalTechBlock('Idea',idea)
        +'<div class="ve-computation-label">COMP · enter zero expression (X is unknown)</div><div class="ve-handbook-input">'+formatCalculatorText(guide.expression)+'</div>'
        +'<div class="ve-solve-model"><strong>Canon F-789SGA · SOLVE</strong></div><ol class="ve-caltech-steps list-decimal pl-5"><li>Enter in COMP using ALPHA + the key marked X.</li><li>Press SHIFT + the key marked SOLVE; select X if prompted.</li><li>Enter '+escapeHtml(guide.guess)+' (starting guess), press =. If Continue [=] appears, press = again.</li></ol>'
        +veCalTechBlock('Expected answer',guide.result,'text-emerald-300')+veHandbookSection('Check & avoid mistakes','<p>'+escapeHtml(check)+'</p>'+veCalTechBlock('Avoid these mistakes',trap)+'<p>'+escapeHtml(guide.condition)+'</p>','ve-caltech-check')
        +veCalTechPractice(practice,answer)+'<p class="ve-handbook-note">Check L − R ≈ 0 and choose a physically valid root. Manual-based; physical keypresses not tested. <a class="underline" target="_blank" rel="noopener noreferrer" href="'+escapeHtml(guide.canonReference)+'">Canon manual</a></p></div>';
    }

    function veProjectileCalculatorTechnique(){
      const formulas=[
        ['Maximum height',String.raw`\(\dfrac{v_0^{2}\sin^{2}\theta}{2g}\)`],
        ['Horizontal range',String.raw`\(\dfrac{v_0^{2}\sin(2\theta)}{g}\)`],
        ['Time of flight',String.raw`\(\dfrac{2v_0\sin\theta}{g}\)`]
      ];
      const methods=formulas.map(([label,formula])=>'<div><dt>'+escapeHtml(label)+'</dt><dd>'+escapeHtml(formula)+'</dd></div>').join('');
      return '<div class="ve-handbook-calc ve-projectile-calc">'
        +'<p>Use <strong>COMP</strong> and select <strong>DEG</strong> when the angle is given in degrees.</p>'
        +'<dl class="ve-projectile-methods">'+methods+'</dl>'
        +'<p>These forms assume equal launch and landing heights, constant gravity, and negligible air resistance. At a fixed launch speed under those conditions, 45° gives the longest range.</p>'
        +'<div class="ve-computation-label">Example input · horizontal range</div>'
        +'<div class="ve-handbook-input">'+formatCalculatorText('20² × sin(2 × 30) ÷ 9.81')+'</div>'
        +'<p class="text-emerald-300">Expected answer: 35.31 m.</p>'+veCalTechBlock('Check','Calculate horizontal speed × time of flight; both give about 35.31 m.')+veCalTechBlock('Avoid these mistakes','Use DEG, not RAD, for degree input. Do not use the equal-height formula for unequal heights.')+veCalTechPractice('Same level, 20 m/s at 45°. Find range.','≈ 40.77 m.')
        +'<p class="ve-handbook-note">Canon F-789SGA: exact keys require model verification.</p>'
        +'</div>';
    }

    // Original, static study diagrams and formula-selection cues. No network or AI calls.
    function veCalculatorManualLinks(){
      return '<p class="ve-handbook-note">Mode guidance based on the manufacturer manuals. Physical calculator keypresses are not yet tested. <a class="underline" target="_blank" rel="noopener noreferrer" href="https://ij.manual.canon/cal/webmanual/WebPortal/pdf/F-789SGA%20%28ASA%29_E-IE-522.pdf">Canon manual</a></p>';
    }
    function veHandbookExtras(item){
      if(item.phase1StudyReview==='official-code-hold'){
        return '<div class="ve-vault-study-copy text-amber-300"><strong>Official PEC verification pending</strong><div>'+formatSolutionText(veFormulaConditionText(item,item.note||''))+'</div></div>'
          +veHandbookSection('Variables and units',(item.formulaUses||[]).map(v=>'<p>'+escapeHtml(v)+'</p>').join(''))
          +veHandbookSection('Classroom arithmetic only','<p>'+escapeHtml(item.calc||'')+'</p>')
          +veHandbookSection('Common Mistakes','<p>'+escapeHtml(item.trap||'')+'</p>');
      }
      const special=VE_HANDBOOK_SHORTCUTS[item.title],topShortcut=veHandbookTopShortcut(item);
      const conditions=(item.cat==='EE'&&special?.condition)||veFormulaConditionText(item,item.condition||item.note||'');
      const sharedFormula=item.type==='FORMULA'&&['EE','ESAS','MATH'].includes(item.cat)&&!veLabsFormulaItems.has(item);
      const solveHtml=sharedFormula&&item.solveGuide?veHandbookSolveCompact(item.solveGuide,item.title):'';
      const techHtml=veCalTechTechnique(item);
      const practice=globalThis.veVaultPracticeHtml?.(item)||'';
      const standardExample=!practice&&sharedFormula&&!topShortcut&&!techHtml&&!solveHtml?(VE_CALTECH_EXTRA_EXAMPLES[item.title]?veCalTechExample(VE_CALTECH_EXTRA_EXAMPLES[item.title],'COMP · ordinary calculation'):isApplicableField(item.calc)?'<div class="ve-vault-study-copy">'+formatSolutionText(item.calc)+'</div>':''):'';
      const existingShortcut=!topShortcut&&(!['EE','ESAS','MATH'].includes(item.cat)||veLabsFormulaItems.has(item))&&item.shortcut;
      const basics=veHandbookVisual(item,'essentials');
      const support=veHandbookVisual(item,'support');
      return veHandbookTopShortcutHtml(topShortcut,item)
        +veHandbookSection('When to use & variables',(conditions?'<div class="ve-vault-study-copy text-slate-300 ve-formula-condition">'+formatSolutionText(conditions)+'</div>':'')+basics,'ve-handbook-essentials')
        +(existingShortcut?veHandbookSection('Additional method',veHandbookShortcutLayout(item.shortcut,item.shortcutNote,null),'ve-handbook-shortcut'):'')
        +veHandbookSection('Calculator Technique · Canon',techHtml+solveHtml,'ve-handbook-technique')
        +veHandbookSection('Calculation example',standardExample,'ve-handbook-example')
        +practice
        +veHandbookSection('Common Mistakes',item.trap?'<p>'+escapeHtml(item.trap)+'</p>':'')
        +veHandbookSection(/<svg\b/.test(support)||globalThis.veVaultIllustrations?.getModel?.(item.title)?'Study tips & diagrams':'Study tips',support,'ve-handbook-visual ve-handbook-support');
    }

    function veVaultLibraryVisible(){
      return !document.getElementById('tab-vault')?.classList.contains('hidden') &&
        !document.getElementById('ve-vault-library')?.classList.contains('hidden') &&
        !document.getElementById('main-app-shell')?.classList.contains('hidden');
    }
    function veClearVaultResults(){
      clearTimeout(veVaultSearchTimer);veVaultSearchTimer=null;
      veVaultResults=[];veVaultRendered=0;
      const list=document.getElementById('vault-list');
      document.getElementById('ve-handbook-topics')?.replaceChildren();
      const pager=document.getElementById('ve-handbook-pager');if(pager)pager.hidden=true;
      if(list?.hasChildNodes()){
        try{window.MathJax?.typesetClear?.([list]);}catch{}
        list.replaceChildren();
      }
    }
    function veScheduleVaultSearch(){
      clearTimeout(veVaultSearchTimer);
      veVaultSearchTimer=setTimeout(filterVault,150);
    }


    const VE_UNIT_GROUPS=[["Energy / work","J",[["J",1],["kJ",1000],["MJ",1000000],["Wh",3600],["kWh",3600000],["cal (thermochemical)",4.184],["kcal (thermochemical)",4184],["Btu (IT)",1055.05585262],["Btu (thermochemical)",1054.35026444],["hp·h (mechanical)",2684519.537696173]],"1 kWh = 3600 kJ. Example: 2.5 kWh = 9000 kJ. Energy is not power."],["Power","W",[["W",1],["kW",1000],["MW",1000000],["hp (mechanical)",745.6998715822702],["hp (metric)",735.49875],["boiler hp (thermal)",9809.5],["Btu/h (IT)",0.2930710701722222],["TR (refrigeration)",3516.8528420666667]],"1 mechanical hp ≈ 746 W; 1 boiler hp ≈ 9.81 kW thermal; 1 TR ≈ 3.517 kW cooling, not electrical input."],["Pressure","Pa",[["Pa",1],["kPa",1000],["MPa",1000000],["bar",100000],["atm",101325],["psi",6894.757293168],["kgf/cm²",98066.5],["mmHg (conventional)",133.322387415]],"1 atm = 101.325 kPa. Keep gauge and absolute pressure distinct."],["Temperature","K",[["K",1,0],["°C",1,273.15],["°F",0.5555555555555556,255.3722222222222],["°R",0.5555555555555556,0]],"Absolute temperature: K = °C + 273.15; °F = 1.8°C + 32. Use K or °R in absolute-temperature ratios."],["Temperature difference","K difference",[["K difference",1],["°C difference",1],["°F difference",0.5555555555555556],["°R difference",0.5555555555555556]],"A 10°C temperature rise equals 18°F rise. Do not add 32 to a difference."],["Magnetic flux","Wb",[["Wb",1],["mWb",0.001],["µWb",0.000001],["Mx",1e-8]],"1 Wb = 100 million maxwells."],["Magnetic flux density","T",[["T",1],["mT",0.001],["µT",0.000001],["G (gauss)",0.0001]],"20,000 G = 2 T."],["Torque","N·m",[["N·m",1],["kN·m",1000],["lbf·ft",1.3558179483314],["lbf·in",0.1129848290276167],["kgf·m",9.80665]],"Torque is not energy, even though N·m and J have equivalent dimensions."],["Capacitance","F",[["F",1],["mF",0.001],["µF",0.000001],["nF",1e-9],["pF",1e-12]],"0.1 µF = 100 nF = 100,000 pF."],["Inductance","H",[["H",1],["mH",0.001],["µH",0.000001],["nH",1e-9]],"5 mH = 0.005 H."],["Illuminance","lx",[["lx",1],["klx",1000],["fc (foot-candle)",10.763910416709722]],"1 fc ≈ 10.764 lx. Do not confuse lumens, candela and lux."],["Angular speed","rad/s",[["rad/s",1],["rpm",0.10471975511965977],["rev/s",6.283185307179586]],"1800 rpm = 60π rad/s ≈ 188.496 rad/s."],["Length","m",[["m",1],["km",1000],["cm",0.01],["mm",0.001],["µm",0.000001],["in",0.0254],["ft",0.3048],["yd",0.9144],["mi",1609.344],["mil (0.001 in)",0.0000254]],"1 in = 25.4 mm; 1 ft = 0.3048 m."],["Area / conductor cross-section","m²",[["m²",1],["cm²",0.0001],["mm²",0.000001],["in²",0.00064516],["ft²",0.09290304],["circular mil (cmil)",5.067074790974978e-10],["kcmil",5.067074790974978e-7],["ha",10000]],"1 kcmil ≈ 0.5067075 mm². Use PEC conductor tables for actual ampacity, not area alone."],["Mass","kg",[["kg",1],["g",0.001],["mg",0.000001],["t (metric tonne)",1000],["lb (avoirdupois)",0.45359237],["oz (avoirdupois)",0.028349523125]],"1 lb = 0.45359237 kg; mass differs from weight (force)."],["Volume","m³",[["m³",1],["L",0.001],["mL",0.000001],["cm³",0.000001],["ft³",0.028316846592000004],["US gal",0.003785411784],["Imperial gal",0.00454609]],"1 L = 1000 mL. US and Imperial gallons differ."],["Force","N",[["N",1],["kN",1000],["lbf",4.4482216152605],["kgf",9.80665],["dyn",0.00001]],"1 kgf = 9.80665 N (standard gravity)."],["Voltage","V",[["V",1],["mV",0.001],["µV",0.000001],["kV",1000],["MV",1000000]],"1 kV = 1000 V. RMS and peak conversion requires waveform knowledge."],["Current","A",[["A",1],["mA",0.001],["µA",0.000001],["kA",1000]],"180 mA = 0.18 A."],["Resistance","Ω",[["Ω",1],["mΩ",0.001],["kΩ",1000],["MΩ",1000000]],"13.2 kΩ = 13,200 Ω."],["Frequency","Hz",[["Hz",1],["kHz",1000],["MHz",1000000],["GHz",1000000000]],"Philippine AC utility frequency is nominally 60 Hz; use the frequency given in each problem."],["Apparent power","VA",[["VA",1],["kVA",1000],["MVA",1000000]],"kVA is not kW; for real power multiply by power factor under the applicable conditions."],["Reactive power","var",[["var",1],["kvar",1000],["Mvar",1000000]],"1000 var = 1 kvar. Keep reactive and real power distinct."],["Time","s",[["s",1],["ms",0.001],["µs",0.000001],["min",60],["h",3600],["day (24 h)",86400]],"1 h = 3600 s. Use consistent time units in energy and heat-rate equations."],["Angle","rad",[["rad",1],["°",0.017453292519943295],["rev",6.283185307179586]],"180° = π rad; select calculator DEG or RAD to match the problem."]];
    function veUnitValue(value,from,to){return ((value*from[1]+(from[2]||0))-(to[2]||0))/to[1];}
    function veUnitFormat(v){return Number.isFinite(v)?Number(v.toPrecision(10)).toString():'Out of range';}
    function veUnitTab(tab){
      const tabs=document.getElementById('ve-unit-tabs'),notation=document.getElementById('ve-vault-notation'),prefix=document.getElementById('ve-prefix-reference'),convert=document.getElementById('ve-vault-convert');
      if(!tabs||!notation||!prefix||!convert)return;
      tabs.querySelectorAll('[data-unit-tab]').forEach(b=>b.setAttribute('aria-pressed',String(b.dataset.unitTab===tab)));
      notation.classList.toggle('hidden',tab==='conversion');convert.classList.toggle('hidden',tab!=='conversion');
      Array.from(notation.children).forEach(el=>el.classList.toggle('ve-unit-inactive',tab==='prefix'?el!==prefix:el===prefix));
      if(tab==='prefix')prefix.open=true;
      if(tab==='conversion'){veInitConverter();vePaintUnitCategories();}
      if(tab==='notation')veSciRender();
    }
    function veUnitCategoryFor(name){
      if(/voltage|current|resistance|capacitance|inductance|magnetic|illuminance|apparent|reactive/i.test(name))return 'Electrical';
      if(/length|area|volume/i.test(name))return 'Length';
      if(/mass|force/i.test(name))return 'Mass';
      if(/temperature/i.test(name))return 'Temperature';
      if(/pressure/i.test(name))return 'Pressure';
      if(/energy|torque/i.test(name))return 'Energy';
      if(/power/i.test(name))return 'Power';
      if(/time/i.test(name))return 'Time';
      return 'Frequency';
    }
    function vePaintUnitCategories(){
      const root=document.getElementById('ve-unit-categories'),cat=document.getElementById('ve-conv-cat');if(!root||!cat)return;
      const names=['Electrical','Length','Mass','Temperature','Pressure','Energy','Power','Time','Frequency'];
      const icons=['ϟ','↔','▰','°','◴','◇','W','◷','∿'];
      const active=veUnitCategoryFor(VE_UNIT_GROUPS[Number(cat.value)]?.[0]||'');
      if(!root.childElementCount)names.forEach((name,i)=>{const b=document.createElement('button');b.type='button';b.dataset.category=name;const icon=document.createElement('span');icon.textContent=icons[i];icon.setAttribute('aria-hidden','true');const label=document.createElement('strong');label.textContent=name;b.append(icon,label);b.onclick=()=>{const idx=VE_UNIT_GROUPS.findIndex(g=>veUnitCategoryFor(g[0])===name);if(idx>=0){cat.value=String(idx);veInitConverter(false);}};root.append(b);});
      root.querySelectorAll('button').forEach(b=>b.setAttribute('aria-pressed',String(b.dataset.category===active)));
      Array.from(cat.options).forEach(o=>{o.hidden=veUnitCategoryFor(VE_UNIT_GROUPS[Number(o.value)]?.[0]||'')!==active;});
    }
    function veInitConverter(first=true){
      const cat=document.getElementById('ve-conv-cat'),from=document.getElementById('ve-conv-from'),to=document.getElementById('ve-conv-to');
      if(!cat.options.length){VE_UNIT_GROUPS.forEach((g,i)=>cat.add(new Option(g[0],i)));cat.value='0';}
      if(first&&from.options.length){veConvertUnits();vePaintUnitCategories();return;}
      const g=VE_UNIT_GROUPS[Number(cat.value)];from.replaceChildren();to.replaceChildren();
      g[2].forEach((u,i)=>{from.add(new Option(u[0],i));to.add(new Option(u[0],i));});
      from.value=cat.value==='0'?'1':'0';to.value=cat.value==='0'?'0':'1';
      veConvertUnits();vePaintUnitCategories();
    }
    function veConvertUnits(){
      const get=id=>document.getElementById(id),g=VE_UNIT_GROUPS[Number(get('ve-conv-cat').value)];
      if(!g)return;
      const from=g[2][Number(get('ve-conv-from').value)],to=g[2][Number(get('ve-conv-to').value)];
      if(!from||!to)return;
      const raw=get('ve-conv-value').value,v=Number(raw),base=v*from[1]+(from[2]||0);
      const valid=raw.trim()!==''&&Number.isFinite(v)&&!(g[0]==='Temperature'&&base< -1e-9);
      get('ve-conv-result').textContent=valid?veUnitFormat(veUnitValue(v,from,to))+' '+to[0]:'Enter a valid value (absolute temperature cannot be below 0 K).';
      get('ve-conv-method').textContent=valid?((g[0]==='Temperature')?'Convert to kelvin: '+veUnitFormat(v)+' × '+veUnitFormat(from[1])+' + ('+veUnitFormat(from[2]||0)+'); then subtract target offset and divide by target factor.':'Multiply by '+veUnitFormat(from[1]/to[1])+'.'):'';
      get('ve-conv-note').textContent=g[3];
      const ref=get('ve-conv-reference');ref.replaceChildren();
      for(const u of g[2]){const p=document.createElement('p');p.textContent='1 '+u[0]+' = '+veUnitFormat(u[1]+(u[2]||0))+' '+g[1];ref.appendChild(p);}
      get('ve-conv-practice').textContent='Practice: Convert 2.5 '+from[0]+' to '+to[0]+'. Answer: '+veUnitFormat(veUnitValue(2.5,from,to))+' '+to[0]+'.';
    }
    function veSwapUnits(){const a=document.getElementById('ve-conv-from'),b=document.getElementById('ve-conv-to'),v=a.value;a.value=b.value;b.value=v;veConvertUnits();}

    function veSciCalc(a,m,b,n,op){
      if(![a,m,b,n].every(Number.isFinite)||!Number.isInteger(m)||!Number.isInteger(n)||Math.abs(m)>99||Math.abs(n)>99)return null;
      let c,e,work;
      if(op==='mul'){c=a*b;e=m+n;work='Multiply coefficients: '+a+' × '+b+' = '+c+'\nAdd exponents: '+m+' + ('+n+') = '+e;}
      else if(op==='div'){if(b===0)return null;c=a/b;e=m-n;work='Divide coefficients: '+a+' ÷ '+b+' = '+c+'\nSubtract exponents: '+m+' − ('+n+') = '+e;}
      else if(op==='add'||op==='sub'){e=Math.max(m,n);const x=a*10**(m-e),y=b*10**(n-e);c=op==='add'?x+y:x-y;work='Align exponents to '+e+': '+x+' and '+y+'\n'+(op==='add'?'Add':'Subtract')+' coefficients: '+x+(op==='add'?' + ':' − ')+y+' = '+c;}
      else return null;
      const value=c*10**e;if(!Number.isFinite(value)||(c!==0&&value===0))return null;
      const [mant,ex]=value.toExponential(9).split('e'),p=Number(ex),eng=3*Math.floor(p/3),coeff=value===0?0:Number(mant);
      const dec=String(Number(value.toPrecision(10)));const match=dec.match(/^(-?)(\d+)(?:\.(\d+))?e([+-]?\d+)$/i);
      let decimal=dec;if(match){const digits=match[2]+(match[3]||''),point=match[2].length+Number(match[4]);decimal=match[1]+(point<=0?'0.'+'0'.repeat(-point)+digits:point>=digits.length?digits+'0'.repeat(point-digits.length):digits.slice(0,point)+'.'+digits.slice(point));}
      return {work:work+'\nNormalize to one nonzero digit before the decimal (unless zero).',scientific:coeff+' × 10^'+p,decimal,engineering:Number((value/10**eng).toPrecision(10))+' × 10^'+eng};
    }
    function veSciRender(){
      const get=id=>document.getElementById(id),ids=['ve-sci-a','ve-sci-m','ve-sci-b','ve-sci-n'],raw=ids.map(id=>get(id).value);
      const r=raw.every(x=>x.trim()!=='')?veSciCalc(...raw.map(Number),get('ve-sci-op').value):null;
      get('ve-sci-work').textContent=r?r.work:'Enter finite coefficients and whole exponents from −99 to 99; division by zero is not allowed.';
      get('ve-sci-result').textContent=r?r.scientific:'—';
      get('ve-sci-decimal').textContent=r?'Decimal: '+r.decimal:'';
      get('ve-sci-eng').textContent=r?'Engineering notation: '+r.engineering:'';
    }

    // Structured deterministic calculations. Inputs are explicitly labeled; no guessed topology or missing values.
    const VE_ENG_GROUPS=['DC Circuits & Network Theorems','Electrostatics & Capacitance','RC & RL Transients','AC Waveforms & Harmonics','Complex Numbers & Phasors','RLC & Resonance','Three-Phase Circuits','Magnetism & Electromagnetism','DC Motors & Generators','Transformers','Induction Motors','Synchronous Machines','Generator Load Sharing & Frequency Regulation','Transmission Lines & Per-Unit Systems'];
    const VE_ENG_METHODS=[];
    function veEngAdd(g,id,title,fields,formula,condition,fn,unit,expected){VE_ENG_METHODS.push({g,id,title,fields,formula,condition,fn,unit,expected});}
    const veEngPos=(...x)=>x.every(v=>v>0),veEngPF=x=>x>0&&x<=1,veEngPoles=p=>p>=2&&Number.isInteger(p)&&p%2===0,veEngRad=x=>x*Math.PI/180;
    veEngAdd(0,'ohm','Ohm law current',[['V','V',230],['R','Ω',46]],'I = V / R','Ideal resistive circuit; R > 0.',(v,r)=>r>0?v/r:NaN,'A',5);
    veEngAdd(0,'parallel','Two resistors in parallel',[['R1','Ω',6],['R2','Ω',3]],'Req = R1 R2 / (R1 + R2)','Two positive resistors in parallel.',(a,b)=>veEngPos(a,b)?a*b/(a+b):NaN,'Ω',2);
    veEngAdd(0,'norton','Norton current',[['Vth','V',8],['Rth','Ω',4]],'IN = Vth / Rth','Linear resistive two-terminal equivalent.',(v,r)=>r>0?v/r:NaN,'A',2);
    veEngAdd(0,'millman','Millman two-branch voltage',[['E1','V',12],['R1','Ω',3],['E2','V',6],['R2','Ω',6]],'V = (E1/R1 + E2/R2)/(1/R1 + 1/R2)','Two parallel voltage-source branches; signed EMFs, no extra load.',(e,r,f,t)=>veEngPos(r,t)?(e/r+f/t)/(1/r+1/t):NaN,'V',10);
    veEngAdd(0,'maxpower','Maximum DC load power',[['Vth','V',8],['Rth','Ω',4]],'Pmax = Vth² / (4 Rth)','Resistive Thevenin network; RL = Rth.',(v,r)=>r>0?v*v/(4*r):NaN,'W',4);
    veEngAdd(1,'charge','Capacitor charge',[['C','µF',8],['V','V',220]],'Q = (C × 10^-6) V','Linear capacitance; microfarads converted to farads.',(c,v)=>c>0?c*1e-6*v:NaN,'C',.00176);
    veEngAdd(1,'coulomb','Magnitude of Coulomb force',[['q1','µC',2],['q2','µC',3],['r','m',.2]],'F = k |q1 q2| × 10^-12 / r²','Point charges in vacuum, k = 8.9875517923 × 10^9 N·m²/C².',(a,b,r)=>r>0?8.9875517923e9*Math.abs(a*b)*1e-12/r**2:NaN,'N',1.348132768845);
    veEngAdd(1,'efield','Electric field magnitude',[['q','µC',2],['r','m',.3]],'E = k |q| × 10^-6 / r²','Point charge in vacuum.',(q,r)=>r>0?8.9875517923e9*Math.abs(q)*1e-6/r**2:NaN,'V/m',199723.3731622222);
    veEngAdd(1,'capenergy','Capacitor energy',[['C','µF',10],['V','V',100]],'W = ½ (C × 10^-6) V²','Linear capacitor.',(c,v)=>c>0?.5*c*1e-6*v*v:NaN,'J',.05);
    veEngAdd(2,'rctau','RC time constant',[['R','Ω',40],['C','µF',300]],'τ = R C × 10^-6','R is equivalent resistance seen by capacitor.',(r,c)=>veEngPos(r,c)?r*c*1e-6:NaN,'s',.012);
    veEngAdd(2,'rltau','RL time constant',[['R','Ω',20],['L','H',.08]],'τ = L / R','R is equivalent resistance seen by inductor.',(r,l)=>veEngPos(r,l)?l/r:NaN,'s',.004);
    veEngAdd(2,'rcvoltage','RC voltage at time t',[['V0','V',0],['Vfinal','V',100],['tau','s',1],['t','s',1]],'v(t) = Vfinal + (V0 − Vfinal)e^(-t/τ)','First-order linear circuit, constant final value.',(a,b,t,x)=>t>0&&x>=0?b+(a-b)*Math.exp(-x/t):NaN,'V',63.21205588285577);
    veEngAdd(2,'rlcurrent','RL current at time t',[['I0','A',10],['Ifinal','A',0],['tau','s',.004],['t','s',.004]],'i(t) = Ifinal + (I0 − Ifinal)e^(-t/τ)','First-order linear circuit, constant final value.',(a,b,t,x)=>t>0&&x>=0?b+(a-b)*Math.exp(-x/t):NaN,'A',3.6787944117144233);
    veEngAdd(2,'decaytime','Time to remaining fraction',[['tau','s',.004],['fraction','ratio',.368]],'t = −τ ln(fraction)','Pure exponential decay, fraction of initial deviation in (0,1].',(t,x)=>t>0&&x>0&&x<=1?-t*Math.log(x):NaN,'s',.003998689405165);
    veEngAdd(3,'period','Period from frequency',[['f','Hz',200]],'T = 1 / f','Positive frequency.',f=>f>0?1/f:NaN,'s',.005);
    veEngAdd(3,'omega','Angular frequency',[['f','Hz',50]],'ω = 2πf','Frequency in Hz; result radians per second.',f=>f>0?2*Math.PI*f:NaN,'rad/s',100*Math.PI);
    veEngAdd(3,'sinerms','Sine RMS',[['peak','A',200]],'Irms = Im / √2','Pure sinusoid (also full-wave rectified sine).',p=>p>=0?p/Math.SQRT2:NaN,'A',141.4213562373095);
    veEngAdd(3,'halfrms','Half-wave rectified sine RMS',[['peak','A',200]],'Irms = Im / 2','Ideal half-wave rectified sine; full-cycle RMS.',p=>p>=0?p/2:NaN,'A',100);
    veEngAdd(3,'rectavg','Full-wave rectified sine average',[['peak','A',30]],'Iavg = 2 Im / π','Rectified average; unrectified signed full-cycle average is zero.',p=>p>=0?2*p/Math.PI:NaN,'A',19.09859317102744);
    veEngAdd(3,'harmonics','Combined DC and harmonic RMS',[['Idc','A',5],['I1','A',10],['I3','A',3],['I5','A',1.5]],'Irms = √(Idc² + I1² + I3² + I5²)','AC components are RMS and distinct integer harmonics.',(a,b,c,d)=>Math.hypot(a,b,c,d),'A',11.672617529928752);
    veEngAdd(4,'zmag','Impedance magnitude',[['R','Ω',3],['X','Ω',4]],'|Z| = √(R² + X²)','Series impedance Z = R + jX.',(r,x)=>r>=0?Math.hypot(r,x):NaN,'Ω',5);
    veEngAdd(4,'zangle','Impedance phase angle',[['R','Ω',3],['X','Ω',4]],'θ = atan2(X,R) × 180/π','Signed reactance; nonzero impedance.',(r,x)=>r>=0&&(r!==0||x!==0)?Math.atan2(x,r)*180/Math.PI:NaN,'°',53.13010235415598);
    veEngAdd(4,'xl','Inductive reactance',[['f','Hz',60],['L','H',.2]],'XL = 2πfL','Ideal inductor.',(f,l)=>veEngPos(f,l)?2*Math.PI*f*l:NaN,'Ω',75.39822368615503);
    veEngAdd(4,'xc','Capacitive reactance magnitude',[['f','Hz',50],['C','µF',100]],'XC = 1/(2πf C × 10^-6)','Ideal capacitor; impedance is −jXC.',(f,c)=>veEngPos(f,c)?1/(2*Math.PI*f*c*1e-6):NaN,'Ω',31.830988618379067);
    veEngAdd(4,'realpower','Real power from apparent power',[['S','kVA',40],['PF','ratio',.8]],'P = S × PF','Nonnegative consuming-load apparent power and true PF.',(s,p)=>s>=0&&p>=0&&p<=1?s*p:NaN,'kW',32);
    veEngAdd(4,'pfcorrection','Power factor correction kvar',[['P','kW',150],['PF1','ratio',.707],['PF2','ratio',.95]],'Qc = P[tan(acos PF1) − tan(acos PF2)]','Sinusoidal lagging load corrected toward unity at constant real power.',(p,a,b)=>p>=0&&veEngPF(a)&&veEngPF(b)&&b>=a?p*(Math.tan(Math.acos(a))-Math.tan(Math.acos(b))):NaN,'kvar',100.74269106553677);
    veEngAdd(5,'resonance','Ideal LC resonant frequency',[['L','H',.2],['C','µF',50]],'f0 = 1/(2π√(LC × 10^-6))','Ideal LC or series RLC resonance.',(l,c)=>veEngPos(l,c)?1/(2*Math.PI*Math.sqrt(l*c*1e-6)):NaN,'Hz',50.329212104487034);
    veEngAdd(5,'quality','Series RLC quality factor',[['R','Ω',5],['L','mH',10],['C','µF',100]],'Q = √(L/C)/R (SI units)','Series RLC at resonance.',(r,l,c)=>veEngPos(r,l,c)?Math.sqrt(l*1e-3/(c*1e-6))/r:NaN,'ratio',2);
    veEngAdd(5,'bandwidth','Series RLC angular bandwidth',[['R','Ω',4],['L','mH',20]],'Δω = R/(L × 10^-3)','Series RLC half-power bandwidth in rad/s, not Hz.',(r,l)=>veEngPos(r,l)?r/(l*1e-3):NaN,'rad/s',200);
    veEngAdd(5,'critical','Series RLC critical resistance',[['L','H',2],['C','µF',5]],'Rc = 2√(L/(C × 10^-6))','Series RLC natural response; total series resistance.',(l,c)=>veEngPos(l,c)?2*Math.sqrt(l/(c*1e-6)):NaN,'Ω',1264.9110640673516);
    veEngAdd(5,'dynamic','Practical parallel resonant resistance',[['L','mH',100],['Rcoil','Ω',1],['C','µF',100]],'Rd = L/(Rcoil C) (SI units)','Series RL branch in parallel with ideal C; resonance must exist.',(l,r,c)=>veEngPos(l,r,c)&&l*1e-3/(c*1e-6)>r*r?l*1e-3/(r*c*1e-6):NaN,'Ω',1000);
    veEngAdd(6,'wyevoltage','Balanced wye phase voltage',[['VL','V',400]],'Vphase = VL / √3','Balanced wye RMS voltage magnitude.',v=>v>=0?v/Math.sqrt(3):NaN,'V',230.94010767585033);
    veEngAdd(6,'deltacurrent','Balanced delta line current',[['Iphase','A',10]],'IL = √3 Iphase','Balanced delta RMS current magnitude.',i=>i>=0?Math.sqrt(3)*i:NaN,'A',17.32050807568877);
    veEngAdd(6,'threepower','Balanced three-phase real power',[['VL','V',440],['IL','A',40],['PF','ratio',.866]],'P = √3 VL IL PF','Balanced sinusoidal system; RMS line quantities.',(v,i,p)=>v>=0&&i>=0&&p>=0&&p<=1?Math.sqrt(3)*v*i*p:NaN,'W',26399.225588645);
    veEngAdd(6,'linecurrent','Three-phase current from MVA',[['S','MVA',200],['VL','kV',170]],'IL = S × 10^6/(√3 VL × 10^3)','Balanced three-phase RMS line current.',(s,v)=>s>=0&&v>0?s*1000/(Math.sqrt(3)*v):NaN,'A',679.2356108113245);
    veEngAdd(7,'motional','Motional EMF magnitude',[['B','G',20000],['length','m',1],['speed','m/s',40],['angle','°',90]],'e = (B × 10^-4) l v |sin θ|','Straight conductor oriented along v × B; θ between v and B.',(b,l,v,a)=>b>=0&&l>0&&v>=0&&a>=0&&a<=180?b*1e-4*l*v*Math.abs(Math.sin(veEngRad(a))):NaN,'V',80);
    veEngAdd(7,'coiltorque','Coil torque magnitude',[['B','T',.2],['I','A',60],['turns','count',25],['area','m²',.018],['angle','°',90]],'T = B I N A |sin θ|','Uniform field; θ between coil normal and field.',(b,i,n,a,t)=>b>=0&&i>=0&&n>0&&Number.isInteger(n)&&a>0&&t>=0&&t<=180?b*i*n*a*Math.abs(Math.sin(veEngRad(t))):NaN,'N·m',5.4);
    veEngAdd(7,'mutual','Mutual inductance from aiding and opposing',[['La','mH',80],['Lo','mH',35]],'M = (La − Lo)/4','Same two coupled coils, with aiding and opposing series connections.',(a,o)=>a>0&&o>=0&&a>=o?(a-o)/4:NaN,'mH',11.25);
    veEngAdd(8,'dcemf','DC machine generated EMF',[['poles','count',4],['flux','Wb',.025],['speed','rpm',1200],['conductors','count',480],['paths','count',4]],'E = P Φ N Z/(60 a)','Flux per pole; conductors, not turns; a is parallel paths.',(p,f,n,z,a)=>veEngPoles(p)&&f>=0&&n>=0&&z>0&&a>0&&Number.isInteger(z)&&Number.isInteger(a)&&z%a===0?p*f*n*z/(60*a):NaN,'V',240);
    veEngAdd(8,'lap','Lap winding parallel paths',[['poles','count',4],['multiplicity','count',1]],'a = P m','Multiplex lap winding.',(p,m)=>veEngPoles(p)&&m>0&&Number.isInteger(m)?p*m:NaN,'count',4);
    veEngAdd(8,'wave','Wave winding parallel paths',[['multiplicity','count',1]],'a = 2m','Multiplex wave winding.',m=>m>0&&Number.isInteger(m)?2*m:NaN,'count',2);
    veEngAdd(8,'starter','DC motor starting armature current',[['V','V',115],['brushdrop','V',2],['Ra','Ω',.2]],'Ia = (V − Vbrush)/Ra','At standstill back EMF is zero; no additional starting resistance.',(v,b,r)=>v>=b&&b>=0&&r>0?(v-b)/r:NaN,'A',565);
    veEngAdd(9,'turnratio','Ideal transformer secondary voltage',[['V1','V',230],['N1','count',500],['N2','count',100]],'V2 = V1 N2/N1','Ideal transformer, RMS quantities.',(v,a,b)=>v>=0&&veEngPos(a,b)&&Number.isInteger(a)&&Number.isInteger(b)?v*b/a:NaN,'V',46);
    veEngAdd(9,'treff','Transformer full-load efficiency',[['rating','kVA',25],['PF','ratio',.8],['coreloss','W',200],['copperloss','W',350]],'η = 100 Pout/(Pout + Pcore + Pcu)','Full-load copper loss; consuming load.',(s,p,c,l)=>s>0&&veEngPF(p)&&c>=0&&l>=0?100*s*1000*p/(s*1000*p+c+l):NaN,'%',97.32360097323601);
    veEngAdd(10,'slip','Induction motor slip',[['poles','count',4],['f','Hz',60],['speed','rpm',1746]],'s% = 100(Ns − N)/Ns; Ns = 120f/P','Normal motoring; slip between 0 and 100%.',(p,f,n)=>veEngPoles(p)&&f>0&&n>=0&&n<=120*f/p?100*(1-n/(120*f/p)):NaN,'%',3);
    veEngAdd(10,'rotorfreq','Induction motor rotor frequency',[['f','Hz',60],['slip','%',3]],'fr = f s/100','Normal motoring; slip input in percent.',(f,s)=>f>0&&s>=0&&s<=100?f*s/100:NaN,'Hz',1.8);
    veEngAdd(11,'syncspeed','Synchronous speed',[['poles','count',4],['f','Hz',60]],'Ns = 120 f/P','Even number of poles.',(p,f)=>veEngPoles(p)&&f>0?120*f/p:NaN,'rpm',1800);
    veEngAdd(11,'pitch','Alternator pitch factor',[['span','slots',15],['slotsPerPole','slots',18]],'kp = sin(90° × span/slotsPerPole)','Fundamental, positive coil span up to full pitch.',(a,b)=>a>0&&b>=a?Math.sin(Math.PI/2*a/b):NaN,'ratio',.9659258262890682);
    veEngAdd(11,'alternatore','Alternator phase EMF',[['f','Hz',60],['flux','Wb',.005],['turns','count',2000],['kp','ratio',1],['kd','ratio',1]],'Ephase = 4.44 f Φ N kp kd','Sinusoidal flux; series turns per phase, explicit winding factors.',(f,p,n,k,d)=>veEngPos(f,p,n)&&veEngPF(k)&&veEngPF(d)&&Number.isInteger(n)?4.44*f*p*n*k*d:NaN,'V',2664);
    veEngAdd(12,'droop','Generator frequency with load',[['fNL','Hz',61],['load','MW',1.8],['slope','MW/Hz',1]],'f = fNL − load/slope','Linear governor characteristic; isolated generator.',(f,p,m)=>f>0&&p>=0&&m>0&&f-p/m>0?f-p/m:NaN,'Hz',59.2);
    veEngAdd(12,'sharing','Second generator lagging power factor',[['Ptotal','kW',2500],['PFtotal','ratio',.8],['P1','kW',1200],['PF1','ratio',.95]],'PF2 = P2/√(P2² + Q2²); Q = P tan(acos PF)','Both specified loads lagging; returns PF only when remaining Q is nonnegative.',(p,a,x,b)=>p>x&&x>=0&&veEngPF(a)&&veEngPF(b)&&p*Math.tan(Math.acos(a))>=x*Math.tan(Math.acos(b))?(p-x)/Math.hypot(p-x,p*Math.tan(Math.acos(a))-x*Math.tan(Math.acos(b))):NaN,'ratio',.659795255153378);
    veEngAdd(13,'zbase','Three-phase base impedance',[['Vbase','kV',13],['Sbase','MVA',8]],'Zbase = Vbase²/Sbase','Line-to-line kV and total three-phase MVA.',(v,p)=>veEngPos(v,p)?v*v/p:NaN,'Ω',21.125);
    veEngAdd(13,'gmd','Three-phase geometric mean distance',[['Dab','m',9],['Dbc','m',9],['Dca','m',18]],'GMD = (Dab Dbc Dca)^(1/3)','Positive conductor center distances.',(a,b,c)=>veEngPos(a,b,c)&&a+b>=c&&a+c>=b&&b+c>=a?Math.cbrt(a*b*c):NaN,'m',11.339289449053858);
    veEngAdd(13,'lineind','Line inductance per phase',[['GMD','m',2.5],['GMR','m',.0035046]],'L = 2 × 10^-7 ln(GMD/GMR) H/m','Transposed balanced line; inductive GMR, not physical radius.',(d,r)=>d>r&&r>0?2e-7*Math.log(d/r):NaN,'H/m',1.3140000000000001e-6);
    veEngAdd(13,'reflection','Reflection coefficient (real impedances)',[['ZL','Ω',72],['Z0','Ω',50]],'Γ = (ZL − Z0)/(ZL + Z0)','Real nonnegative load and positive characteristic impedance.',(l,z)=>l>=0&&z>0?(l-z)/(l+z):NaN,'ratio',.18032786885245902);
    function veEngFormat(v){return Number(v.toPrecision(10)).toString();}
    function veEngCalculate(id,values){
      const m=VE_ENG_METHODS.find(x=>x.id===id);
      if(!m||values.length!==m.fields.length||!values.every(Number.isFinite))return null;
      const v=m.fn(...values);if(!Number.isFinite(v))return null;
      return {m,v,answer:veEngFormat(v)+(m.unit==='ratio'||m.unit==='count'?'':' '+m.unit),given:m.fields.map((f,i)=>f[0]+' = '+values[i]+' '+f[1]).join('; ')};
    }
    function veEngQuestion(m,values){return m.title+': '+m.fields.map((f,i)=>f[0]+' = '+values[i]+' '+f[1]).join('; ')+'.';}
    function veEngAuto(question){
      const q=String(question||'').trim().replace(/^(?:Q(?:uestion)?\s*)?\d+[.)]\s*/i,'').replace(/\s+/g,' ');
      let result=null;
      const esc=x=>x.replace(/[.*+?^$(){}|[\]\\]/g,'\\$&'),num='([+-]?(?:\\d+(?:\\.\\d*)?|\\.\\d+)(?:[eE][+-]?\\d+)?)';
      for(const m of VE_ENG_METHODS){
        const pattern='^'+esc(m.title)+': '+m.fields.map(f=>esc(f[0])+'\\s*=\\s*'+num+'\\s+'+esc(f[1])).join(';\\s*')+'\\.?$';
        const hit=q.match(new RegExp(pattern));if(hit){result=veEngCalculate(m.id,hit.slice(1).map(Number));break;}
      }
      if(!result){
        const patterns=[
          ['ohm',new RegExp('^A '+num+' V DC source supplies a '+num+' (?:Ω|ohm) resistor\\. (?:Find|Calculate|Determine) the current\\.?$','i')],
          ['charge',new RegExp('^A capacitor of '+num+' (?:µF|μF|uF) is charged to '+num+' V\\. (?:Find|Calculate|Determine) (?:the )?charge\\.?$','i')],
          ['rctau',new RegExp('^A series RC circuit contains a '+num+' (?:Ω|ohm) resistor and a '+num+' (?:µF|μF|uF) capacitor\\. (?:Find|Calculate|Determine) (?:its|the) time constant\\.?$','i')],
          ['realpower',new RegExp('^A load has an apparent power of '+num+' kVA and (?:a )?power factor of '+num+'\\. (?:Find|Calculate|Determine) (?:the )?real power\\.?$','i')],
          ['sinerms',new RegExp('^A sinusoidal current has a peak value of '+num+' A\\. (?:Find|Calculate|Determine) (?:the |its )?RMS current\\.?$','i')],
          ['lap',new RegExp('^A '+num+'-pole DC machine has a lap winding of multiplicity '+num+'\\. (?:Find|Calculate|Determine) (?:the )?number of parallel paths\\.?$','i')]
        ];
        for(const [id,pattern] of patterns){const hit=q.match(pattern);if(hit){result=veEngCalculate(id,hit.slice(1).map(Number));break;}}
      }
      if(!result)return null;
      const {m,answer,given}=result;
      return {subject:'EE',itemType:'FORMULA',question,formula:m.formula,keypoints:vePrefixKeypoints(question,'Given: '+given+'\nRequired: '+m.title+'\nCondition: '+m.condition),steps:'Given: '+given+'\nUse: '+m.formula+'\nEvaluate with the given values.\nFinal answer: '+answer,calculator:m.formula+'\nInputs: '+given,answer,calculationChecked:true,reviewRequired:false,localSolver:true};
    }
    function veEngInit(){
      if(!veCanUseEngineering())return;
      const g=document.getElementById('ve-eng-group');
      if(!g.options.length)VE_ENG_GROUPS.forEach((name,i)=>g.add(new Option(name,i)));
      veEngMethods();
    }
    function veEngMethods(){
      if(!veCanUseEngineering())return;
      const g=Number(document.getElementById('ve-eng-group').value),m=document.getElementById('ve-eng-method');
      m.replaceChildren();VE_ENG_METHODS.filter(x=>x.g===g).forEach(x=>m.add(new Option(x.title,x.id)));veEngFields();
    }
    function veEngFields(){
      if(!veCanUseEngineering())return;
      const m=VE_ENG_METHODS.find(x=>x.id===document.getElementById('ve-eng-method').value),fields=document.getElementById('ve-eng-fields');
      fields.replaceChildren();if(!m)return;
      m.fields.forEach((f,i)=>{const wrap=document.createElement('div'),lab=document.createElement('label'),input=document.createElement('input');lab.textContent=f[0]+' ('+f[1]+')';lab.htmlFor='ve-eng-input-'+i;lab.className='block text-xs text-slate-300 mb-1';input.id=lab.htmlFor;input.type='number';input.step='any';input.value=f[2];input.className='w-full rounded-lg p-2 text-sm bg-[#0A192F] border border-[#1E3A5F] text-white';input.addEventListener('input',veEngRender);wrap.append(lab,input);fields.append(wrap);});veEngRender();
    }
    function veEngReset(){if(veCanUseEngineering())veEngFields();}
    function veEngRead(){
      if(!veCanUseEngineering())return null;
      const m=VE_ENG_METHODS.find(x=>x.id===document.getElementById('ve-eng-method').value);
      if(!m)return null;
      const vals=m.fields.map((_,i)=>document.getElementById('ve-eng-input-'+i)?.value??'');
      return {m,vals,res:vals.every(x=>x.trim()!=='')?veEngCalculate(m.id,vals.map(Number)):null};
    }
    function veEngSubstitute(m,v){
      const f=x=>veEngFormat(x);
      const n=v.map(f);
      switch(m.id){
        case 'threepower':return 'P = √3 × '+n[0]+' × '+n[1]+' × '+n[2]+' W';
        case 'ohm':return 'I = '+n[0]+' / '+n[1]+' A';
        case 'resonance':return 'f₀ = 1 / [2π√('+n[0]+' × '+n[1]+' × 10⁻⁶)] Hz';
        case 'syncspeed':return 'Nₛ = 120 × '+n[1]+' / '+n[0]+' rpm';
        case 'treff':return 'Pout = '+n[0]+' × 1000 × '+n[1]+' W\nη = 100 × Pout / (Pout + '+n[2]+' + '+n[3]+')';
        case 'zbase':return 'Zbase = '+n[0]+'² / '+n[1]+' Ω';
        default:return m.fields.map((field,i)=>field[0]+' = '+n[i]+' '+field[1]).join('; ');
      }
    }
    async function veEngCopy(){
      const read=veEngRead();if(!read?.res)return;
      const value=read.m.title+'\n'+read.res.given+'\n'+read.m.formula+'\n'+read.res.answer;
      try{await navigator.clipboard.writeText(value);showToast('Result copied.');}
      catch{showToast('Clipboard unavailable. Select the result to copy.');}
    }
    function veEngPowerTriangle(v){
      const root=document.getElementById('ve-eng-power');root.replaceChildren();root.hidden=true;
      const [volts,amps,pf]=v,s=Math.sqrt(3)*volts*amps/1000,p=s*pf,q=s*Math.sqrt(Math.max(0,1-pf*pf));
      if(![s,p,q].every(Number.isFinite))return;
      root.hidden=false;
      const fmt=x=>veEngFormat(x);
      for(const [name,value] of [['Real power',fmt(p)+' kW'],['Apparent power',fmt(s)+' kVA'],['Reactive power magnitude',fmt(q)+' kvar'],['Phase angle',fmt(Math.acos(pf)*180/Math.PI)+'°']]){
        const row=document.createElement('div');row.className='ve-eng-power-row';const label=document.createElement('span'),out=document.createElement('strong');label.textContent=name;out.textContent=value;row.append(label,out);root.append(row);
      }
      if(s<=0)return;
      const ns='http://www.w3.org/2000/svg',svg=document.createElementNS(ns,'svg');svg.setAttribute('viewBox','0 0 300 152');svg.setAttribute('role','img');svg.setAttribute('aria-label','Power triangle showing magnitudes of real, reactive and apparent power');
      const x=30+105*pf,y=122-105*Math.sqrt(Math.max(0,1-pf*pf));
      const add=(tag,attrs,txt)=>{const e=document.createElementNS(ns,tag);for(const [k,val] of Object.entries(attrs))e.setAttribute(k,String(val));if(txt)e.textContent=txt;svg.append(e);};
      add('path',{d:'M30 122 H'+x+' V'+y+' Z',fill:'#38bdf8','fill-opacity':'.12',stroke:'#38bdf8','stroke-width':2});
      add('text',{x:(30+x)/2,y:140,fill:'#34d399','font-size':12,'text-anchor':'middle'},'P');
      add('text',{x:x+10,y:(122+y)/2,fill:'#ffbd19','font-size':12},'|Q|');
      add('text',{x:(30+x)/2-10,y:(122+y)/2-8,fill:'#38bdf8','font-size':12},'S');
      add('text',{x:190,y:30,fill:'#94a3b8','font-size':11},'Power triangle');
      add('text',{x:190,y:48,fill:'#94a3b8','font-size':10},'Magnitude only');
      root.append(svg);
    }
    function veEngRender(){
      const read=veEngRead();if(!read)return;
      const {m,vals,res}=read;
      document.getElementById('ve-eng-condition').textContent=m.condition;
      document.getElementById('ve-eng-formula').textContent=m.formula;
      document.getElementById('ve-eng-answer').textContent=res?res.answer:'Invalid or incomplete input';
      document.getElementById('ve-eng-given').textContent=res?veEngSubstitute(m,vals.map(Number)):'Check the input values and units.';
      document.getElementById('ve-eng-example').textContent=res?veEngQuestion(m,vals.map(Number)):'';
      document.getElementById('ve-eng-copy').disabled=!res;
      const extra=document.getElementById('ve-eng-power');extra.hidden=true;extra.replaceChildren();
      if(res&&m.id==='threepower')veEngPowerTriangle(vals.map(Number));
    }


    // Cross-links share the public library only; never expose private VoltLabs entries.
    function veVaultRelatedHtml(item){
      if(activeVaultScope==='labs'||item.cat==='MY')return '';
      const type=item.type||(isApplicableField(item.formula)?'FORMULA':'THEORY'),target=type==='FORMULA'?'THEORY':'FORMULA';
      const words=s=>new Set(String(s||'').toLowerCase().match(/[a-z0-9]+/g)?.filter(w=>w.length>3&&!['with','from','that','formula','basic','methods','method','theory','engineering','using'].includes(w))||[]);
      const own=words(item.title),topic=veVaultTopic(item);
      const related=veVaultData.filter(x=>x.cat===item.cat&&!veLabsFormulaItems.has(x)&&(x.type||(isApplicableField(x.formula)?'FORMULA':'THEORY'))===target&&veVaultTopic(x)===topic)
        .map(x=>({item:x,score:[...words(x.title)].filter(w=>own.has(w)).length}))
        .sort((a,b)=>b.score-a.score||String(a.item.title).localeCompare(String(b.item.title))).slice(0,4);
      if(!related.length)return '';
      const label=target==='FORMULA'?'Related formulas':'Related concepts';
      return veHandbookSection(label,'<p class="ve-handbook-note">From the same subject and topic.</p>'+related.map(x=>'<button type="button" class="ve-vault-related-link" data-ve-related-key="'+escapeHtml(veHandbookKey(x.item))+'" onclick="veOpenVaultRelated(this.dataset.veRelatedKey)">'+escapeHtml(x.item.title)+' →</button>').join(''));
    }
    const veVaultRelatedTrail=[];
    function vePaintVaultBack(){
      const b=document.getElementById('ve-vault-related-back');if(!b)return;
      const previous=veVaultRelatedTrail.at(-1);
      b.hidden=!previous;b.textContent=previous?'← Back to '+previous.title:'Back to previous entry';
    }
    function veRestoreVaultEntry(snapshot){
      veVaultView(snapshot.view,false,true);
      setVaultCategory(snapshot.cat,false);
      document.getElementById('vault-search').value='';
      document.getElementById('vault-topic').value='';
      filterVault();
      document.getElementById('vault-topic').value=snapshot.topic||'';
      document.getElementById('vault-search').value=snapshot.search||'';
      filterVault();
      const i=veVaultResults.findIndex(x=>veHandbookKey(x)===snapshot.key);
      if(i<0)return false;
      veHandbookShow(i,true);
      if(Array.isArray(snapshot.expanded)){document.querySelectorAll('#vault-list details').forEach((d,i)=>{if(i<snapshot.expanded.length)d.open=snapshot.expanded[i];});}
      if(Number.isFinite(snapshot.scroll))requestAnimationFrame(()=>{const nav=document.getElementById('ve-handbook-topics');if(nav)nav.scrollTop=snapshot.navScroll||0;window.scrollTo({top:snapshot.scroll,behavior:'auto'});});
      vePaintVaultBack();
      return true;
    }
    function veCaptureVaultTrainOrigin(item){
      const uid=getActiveUser()?.id,current=veVaultResults[veVaultRendered];
      if(!uid||uid!==currentAuthUser?.id||!veCanUsePractice()||!veVaultLibraryVisible()||!current||veHandbookKey(current)!==veHandbookKey(item))return null;
      return {uid,view:'FORMULA',cat:activeVaultCat,topic:document.getElementById('vault-topic').value,search:document.getElementById('vault-search').value,key:veHandbookKey(item),title:item.title,scroll:window.scrollY,navScroll:document.getElementById('ve-handbook-topics')?.scrollTop||0,expanded:Array.from(document.querySelectorAll('#vault-list details')).map(d=>d.open),trail:veVaultRelatedTrail.slice()};
    }
    function veReturnToVaultTrainOrigin(origin){
      const uid=getActiveUser()?.id;
      if(!origin||!uid||origin.uid!==uid||uid!==currentAuthUser?.id||!veCanUsePractice())return false;
      const item=veVaultData.find(x=>x.type==='FORMULA'&&!veLabsFormulaItems.has(x)&&x.phase1StudyReview!=='official-code-hold'&&veHandbookKey(x)===origin.key);
      if(!item){showToast('This Vault topic is no longer available.');return false;}
      switchTab('vault');
      veVaultRelatedTrail.splice(0,veVaultRelatedTrail.length,...(origin.trail||[]));
      if(veRestoreVaultEntry(origin))return true;
      return veRestoreVaultEntry({view:'FORMULA',cat:item.cat,topic:veHandbookGroup(item),search:'',key:origin.key});
    }
    function veBackVaultRelated(){
      const previous=veVaultRelatedTrail.pop();
      if(!previous)return;
      veRestoreVaultEntry(previous);
    }
    function veOpenVaultRelated(key){
      const item=veVaultData.find(x=>!veLabsFormulaItems.has(x)&&x.cat!=='MY'&&veHandbookKey(x)===key);
      const current=veVaultResults[veVaultRendered];
      if(!item||!current||veHandbookKey(current)===key)return;
      const snapshot={view:activeVaultScope==='knowledge'?'KNOWLEDGE':'FORMULA',cat:activeVaultCat,topic:document.getElementById('vault-topic').value,search:document.getElementById('vault-search').value,key:veHandbookKey(current),title:current.title,scroll:window.scrollY,navScroll:document.getElementById('ve-handbook-topics')?.scrollTop||0,expanded:Array.from(document.querySelectorAll('#vault-list details')).map(d=>d.open)};
      veVaultRelatedTrail.push(snapshot);if(veVaultRelatedTrail.length>30)veVaultRelatedTrail.shift();
      const type=item.type||(isApplicableField(item.formula)?'FORMULA':'THEORY');
      veRestoreVaultEntry({view:type==='THEORY'?'KNOWLEDGE':'FORMULA',cat:item.cat,topic:veHandbookGroup(item),search:'',key});
    }
    function veOpenVaultTile(button,view){
      if(button.disabled)return;
      button.disabled=true;button.setAttribute('aria-busy','true');
      const subject=document.getElementById('ve-vault-subject-choice').value;
      const uid=currentAuthUser?.id,ticket=veVaultViewTicket;
      requestAnimationFrame(()=>requestAnimationFrame(async()=>{
        try{await globalThis.veEnsureVault();if(uid===currentAuthUser?.id&&ticket===veVaultViewTicket&&!document.getElementById('tab-vault').classList.contains('hidden'))veVaultView(view,false,false,subject);}
        catch{showToast('Study guides could not load. Tap to retry.');}
        finally{button.disabled=false;button.removeAttribute('aria-busy');}
      }));
    }
    function veVaultView(view, returnFocus = false, preserveTrail = false, subject = 'ALL') {
      if(!preserveTrail){veVaultRelatedTrail.length=0;vePaintVaultBack();}
      const ticket=++veVaultViewTicket;
      globalThis.veResetVaultPractice?.();
      if(['FORMULA','THEORY','KNOWLEDGE','LABS'].includes(view)&&!globalThis.veVaultReady){
        const uid=currentAuthUser?.id;
        globalThis.veEnsureVault().then(()=>{if(ticket===veVaultViewTicket&&uid===currentAuthUser?.id&&!document.getElementById('tab-vault').classList.contains('hidden'))veVaultView(view,returnFocus,preserveTrail,subject);}).catch(()=>{if(ticket===veVaultViewTicket)showToast('Study guides could not load. Tap the tile to retry.');});return;
      }
      if(view==='LABS'&&veCanUsePrivateFormulas()&&!veLabsFormulaItems.size){veLoadLabsFormulas().catch(()=>{});}

      const labels = {LABS:'VoltLabs Formulas',FORMULA:'Foundation Formulas', THEORY:'Engineering Knowledge Bank', KNOWLEDGE:'Engineering Knowledge Bank', GUIDES:'Worked & Saved Problems', SAVED:'Worked & Saved Problems', MISTAKES:'Mistake Notebook', CONVERT:'Unit Conversions', NOTATION:'Scientific Notation & Unit Conversions', ENGINEERING:'Engineering Calculator'};
      if(view==='LABS'&&!veCanUsePrivateFormulas()){showToast('This formula collection is private.');return;}
      if(view==='ENGINEERING'&&!veCanUseEngineering()){showToast('Engineering Calculator is available to beta and owner accounts.');return;}
      if (!Object.prototype.hasOwnProperty.call(labels, view)) view = 'MENU';
      const menu = document.getElementById('ve-vault-menu');
      const back = document.getElementById('ve-vault-back');
      const heading = document.getElementById('ve-vault-section-title');
      const library = document.getElementById('ve-vault-library');
      const guides = document.getElementById('guide-solutions-panel');
      const mistakes = document.getElementById('ve-vault-mistakes');
      const isMenu = view === 'MENU';document.getElementById('ve-vault-hub-heading')?.classList.toggle('hidden',!isMenu);document.getElementById('ve-vault-exam-topics')?.classList.toggle('hidden',!isMenu);
      const isGuide = view === 'GUIDES' || view === 'SAVED';
      const isLibrary = ['FORMULA','THEORY','KNOWLEDGE','LABS'].includes(view);
      activeVaultScope=view==='LABS'?'labs':(view==='THEORY'||view==='KNOWLEDGE')?'knowledge':'foundation';
      veHandbookResetSelection();
      const browse=document.getElementById('ve-handbook-browse');if(browse)browse.open=window.matchMedia('(min-width:1024px)').matches;
      const typeFilters=document.getElementById('ve-vault-type-filters');if(typeFilters)typeFilters.classList.toggle('hidden',isLibrary);
      menu.classList.toggle('hidden', !isMenu);
      back.classList.toggle('hidden', isMenu);
      library.classList.toggle('hidden', !isLibrary);
      guides.classList.toggle('hidden', !isGuide);
      mistakes.classList.toggle('hidden', view !== 'MISTAKES');
      document.getElementById('ve-vault-convert').classList.toggle('hidden',!['CONVERT','NOTATION'].includes(view));
      document.getElementById('ve-vault-notation').classList.toggle('hidden',view!=='NOTATION');
      document.getElementById('ve-vault-engineering').classList.toggle('hidden',view!=='ENGINEERING');
      document.getElementById('ve-unit-tabs')?.classList.toggle('hidden',!['CONVERT','NOTATION'].includes(view));
      if(['CONVERT','NOTATION'].includes(view))veUnitTab('conversion');
      heading.textContent = labels[view] || '';
      heading.classList.toggle('ve-foundation-title',view==='FORMULA');
      if(!isLibrary)veClearVaultResults();
      if (isMenu) {
        veVaultAccessUI();
        if (returnFocus) {
          menu.querySelector('button')?.focus({preventScroll:true});
          window.scrollTo({top:0,behavior:'auto'});
        }
        return;
      }
      if (isGuide) {
        const u=getActiveUser();
        if(u) renderWorkedSolutions(u);
      } else if (view === 'ENGINEERING') {
        veEngInit();
      } else if (view === 'NOTATION') {
        veSciRender();
        veInitConverter();
      } else if (view === 'CONVERT') {
        veInitConverter();
      } else if (view === 'MISTAKES') {
        veRenderMistakes();
        veSyncVaultHistory('mistake').then(()=>{
          if(!mistakes.classList.contains('hidden')) veRenderMistakes();
        }).catch(()=>{});
      } else {
        document.getElementById('vault-search').value = '';
        document.getElementById('vault-topic').value = '';
        setVaultCategory(['ALL','EE','ESAS','MATH'].includes(subject)?subject:'ALL',false);
        setVaultType(activeVaultScope==='knowledge'?'THEORY':'FORMULA',false);
        filterVault();
      }
      heading.focus({preventScroll:true});
      window.scrollTo({top:0,behavior:'auto'});
      if(!isLibrary)typesetMath(document.getElementById('tab-vault'));
    }
    function veReadHistory(user, kind) {
      if(!user?.id)return [];
      try { const data=JSON.parse(localStorage.getItem('ve-history-v1:'+user.id+':'+kind)||'[]');return Array.isArray(data)?data:[]; } catch {return [];}
    }
    function veStoreHistory(user,kind,records) {
      try {localStorage.setItem('ve-history-v1:'+user.id+':'+kind,JSON.stringify(records));return true;}catch{return false;}
    }
    const veHistoryStates=new Map();
    function veHistoryState(uid,kind){
      const key=uid+'|'+kind;
      if(!veHistoryStates.has(key))veHistoryStates.set(key,{seen:new Set(),cursor:null,lastSync:0,lastFull:0,task:null});
      return veHistoryStates.get(key);
    }
    function veHistoryIdentity(uid){return currentAuthUser?.id===uid&&getActiveUser()?.id===uid;}
    async function veSaveVaultRecord(kind,record) {
      const user=getActiveUser();if(!user?.id||!record?.id)return false;
      const records=veReadHistory(user,kind);
      if(!records.some(r=>r.id===record.id))records.unshift(record);
      const localOK=veStoreHistory(user,kind,records);
      if(!supabaseClient||!veHistoryIdentity(user.id))return localOK?'local':false;
      try{
        const {error}=await supabaseClient.from('ve_vault_history').upsert({user_id:user.id,record_id:record.id,kind,payload:record},{onConflict:'user_id,kind,record_id',ignoreDuplicates:true});
        if(!error){veHistoryState(user.id,kind).seen.add(record.id);return 'cloud';}
      }catch{}
      return localOK?'local':false;
    }
    async function veSyncVaultHistory(kind) {
      const user=getActiveUser();if(!user?.id||!supabaseClient||!veHistoryIdentity(user.id))return;
      const uid=user.id,s=veHistoryState(uid,kind);
      if(s.task)return s.task;
      const local=veReadHistory(user,kind),pending=local.filter(r=>r?.id&&!s.seen.has(r.id));
      if(!pending.length&&Date.now()-s.lastSync<30000)return;
      const full=!s.cursor||Date.now()-s.lastFull>=300000;
      const lower=full?null:new Date(Date.parse(s.cursor)-120000).toISOString();
      s.task=(async()=>{
        for(let i=0;i<pending.length;i+=100){
          if(!veHistoryIdentity(uid))return;
          const batch=pending.slice(i,i+100);
          const {error}=await supabaseClient.from('ve_vault_history').upsert(batch.map(r=>({user_id:uid,record_id:r.id,kind,payload:r})),{onConflict:'user_id,kind,record_id',ignoreDuplicates:true});
          if(error)return;
          for(const row of batch)s.seen.add(row.id);
        }
        const merged=new Map(local.filter(r=>r?.id).map(r=>[r.id,r]));let cursor=s.cursor;
        for(let i=0;;i+=500){
          if(!veHistoryIdentity(uid))return;
          let query=supabaseClient.from('ve_vault_history').select('payload,created_at').eq('user_id',uid).eq('kind',kind);
          if(lower)query=query.gte('created_at',lower);
          const {data,error}=await query.order('created_at').order('record_id').range(i,i+499);
          if(error)return;
          for(const row of data||[]){
            if(row.payload?.id){merged.set(row.payload.id,row.payload);s.seen.add(row.payload.id);}
            if(row.created_at&&(!cursor||Date.parse(row.created_at)>Date.parse(cursor)))cursor=row.created_at;
          }
          if(!data||data.length<500)break;
        }
        if(!veHistoryIdentity(uid))return;
        for(const row of veReadHistory(user,kind))if(row?.id)merged.set(row.id,row);
        if(veStoreHistory(user,kind,[...merged.values()].sort((a,b)=>String(b.at||'').localeCompare(String(a.at||''))))){
          s.cursor=cursor;s.lastSync=Date.now();if(full)s.lastFull=s.lastSync;
        }
      })().finally(()=>{s.task=null;});
      return s.task;
    }
    async function veReportIncorrect(idx) {
      const d=lastSolvedDrafts[idx];if(!d)return;
      const reason=prompt('What appears incorrect? Do not include personal or confidential information.');
      if(!reason?.trim())return;
      const result=await veSaveVaultRecord('report',{id:crypto.randomUUID(),at:new Date().toISOString(),question:String(d.question||'').slice(0,12000),answer:String(d.answer||'').slice(0,2000),reason:reason.trim().slice(0,2000)});
      showToast(result==='cloud'?'Report submitted for review':result==='local'?'Report saved on this device only; cloud reporting unavailable':'Report could not be saved');
    }
    function veRenderMistakes(){
      const panel=document.getElementById('ve-vault-mistakes');
      const u=getActiveUser(); panel.replaceChildren();
      if(!u)return;
      const bank=[...(u.dailyItems||[]),...(u.workedItems||[]),...Object.values(EXERCISE_QUESTION_BANK).flat()];
      const byId=new Map(bank.map(x=>[x.id,x]));
      const current=Object.entries(u.dailyAnswers||{}).filter(([,a])=>a?.pickedCorrect===false);
      const archived=veReadHistory(u,'mistake');
      const known=new Set(archived.map(a=>a.itemId+'|'+a.chosenText+'|'+a.question));
      const misses=[...archived.map(a=>[a.itemId,a]),...current.filter(([id,a])=>!known.has(id+'|'+a.chosenText+'|'+a.question))];
      const title=document.createElement('h3');title.className='text-sm font-bold text-rose-300';title.textContent='Mistake Notebook · '+misses.length+' incorrect attempts';panel.append(title);
      const topics=new Map();
      for(const [id,a] of misses){const topic=a.topic||'General review';topics.set(topic,(topics.get(topic)||0)+1);}
      const recommendation=document.createElement('p');recommendation.className='text-xs text-slate-300';
      recommendation.textContent=misses.length?'Review first: '+[...topics].sort((a,b)=>b[1]-a[1]).slice(0,3).map(([t,n])=>t+' ('+n+' mistakes)').join(' · '):'No incorrect quiz answers recorded yet.';panel.append(recommendation);
      for(const [id,a] of misses.slice(0,100)){
        const item=byId.get(id)||byId.get(a.originalItemId)||byId.get(id.split('__')[0]);
        const card=document.createElement('details');card.className='bg-[#112240] border border-[#1E3A5F] rounded-xl p-3 space-y-2';
        const summary=document.createElement('summary');summary.className='text-xs text-white font-bold cursor-pointer';summary.textContent=(a.subject||'Review')+' · '+(a.topic||item?.topic||'General review');card.append(summary);
        const question=document.createElement('p');question.className='text-xs text-slate-200';question.textContent=a.question||item?.question||'Original question unavailable in older history.';card.append(question);
        const chosen=document.createElement('p');chosen.className='text-xs text-rose-300';chosen.textContent='Your answer: '+(a.chosenText||'Unavailable');card.append(chosen);
        const correct=document.createElement('p');correct.className='text-sm text-emerald-300';correct.textContent='Recorded correct answer: '+(a.correctAnswer||item?.answer||'Unavailable');card.append(correct);
        if(a.solution){const steps=document.createElement('div');steps.className='ve-study-block ve-study-copy text-sm text-slate-200 whitespace-pre-wrap break-words';steps.innerHTML=veVaultStudyText(a.solution,t=>escapeHtml(t));card.append(steps);}
        const review=document.createElement('button');review.type='button';review.className='text-xs text-amber-300 underline';review.textContent='Browse subject formulas';review.onclick=()=>{veVaultView('FORMULA');setVaultCategory(['EE','ESAS','MATH'].includes(a.subject)?a.subject:'ALL');};card.append(review);panel.append(card);
      }
      if(misses.length>100){const p=document.createElement('p');p.className='text-xs text-slate-400';p.textContent='Showing latest 100 incorrect attempts; earlier history retained.';panel.append(p);}
    }

    function setVaultCategory(cat,render=true) {
      if(render||activeVaultCat!==cat){
        veHandbookResetSelection();
        const topic=document.getElementById('vault-topic');
        if(topic)topic.value='';
      }
      activeVaultCat = cat;
      document.querySelectorAll('.vault-cat-btn').forEach((btn, idx) => {
        const order = ['ALL', 'EE', 'ESAS', 'MATH'];
        btn.className = order[idx] === cat
          ? 'vault-cat-btn active px-2.5 py-1 rounded-lg text-[10px] font-bold bg-amber-400 text-slate-950 shrink-0'
          : 'vault-cat-btn px-2.5 py-1 rounded-lg text-[10px] font-bold bg-[#112240] text-slate-300 border border-[#1E3A5F] shrink-0';
      });
      if(render)filterVault();
    }

    function setVaultType(type,render=true) {
      activeVaultType = activeVaultScope==='knowledge'?'THEORY':'FORMULA';
      type=activeVaultType;
      document.querySelectorAll('.vault-type-btn').forEach((btn, idx) => {
        const order = ['ALL', 'FORMULA', 'THEORY'];
        btn.className = order[idx] === type
          ? 'vault-type-btn px-2.5 py-1 rounded-lg text-[10px] font-bold bg-sky-400 text-slate-950 shrink-0'
          : 'vault-type-btn px-2.5 py-1 rounded-lg text-[10px] font-bold bg-[#112240] text-slate-300 border border-[#1E3A5F] shrink-0';
      });
      if(render)filterVault();
    }

    function veVaultTopic(item) {
      if(item.topic)return item.topic;
      const t=String(item.title||'').toLowerCase();
      if(/pec|voltage drop/.test(t))return 'Electrical wiring design';
      if(/transformer/.test(t))return 'Transformers';
      if(/induction motor|synchronous speed/.test(t))return 'Induction motors';
      if(/dc generator|back.emf/.test(t))return 'DC machines';
      if(/synchronous generator/.test(t))return 'Synchronous machines';
      if(/illumination|lumen method/.test(t))return 'Illumination';
      if(/magnetic circuit/.test(t))return 'Electromagnetics';
      if(/load factor|economic dispatch/.test(t))return 'Power plant engineering';
      if(/transmission|fault current|per.unit|gmr|surge impedance|skin effect|symmetrical components/.test(t))return 'Power systems';
      if(item.cat==='EE')return 'Circuits';
      if(/interest|annuity|depreciation|break.even/.test(t))return 'Economics';
      if(/gas law|thermodynamic|polytropic|carnot/.test(t))return 'Thermodynamics';
      if(/fluid|pipe head/.test(t))return 'Fluids';
      if(/stress|torsion|bending/.test(t))return 'Materials';
      if(/projectile|kinetic energy/.test(t))return 'Mechanics';
      if(/chemistry/.test(t))return 'Chemistry';
      if(/bjt|amplifier|shannon/.test(t))return 'Electronics';
      if(/probability|permutations/.test(t))return 'Probability';
      if(/variance|distribution/.test(t))return 'Statistics';
      if(/matrix|matrices|vector/.test(t))return 'Linear algebra';
      if(/laplace/.test(t))return 'Transforms';
      if(/differential|ode/.test(t))return 'Differential equations';
      if(/derivative|limit|integration/.test(t))return 'Calculus';
      if(/trigonometric|law of sines/.test(t))return 'Trigonometry';
      if(/progression/.test(t))return 'Series';
      return item.cat==='MATH'?'Algebra':'General';
    }
    function veVaultSearchScore(item, query) {
      const normalize=x=>String(x||'').toLowerCase().normalize('NFKD').replace(/[\u0300-\u036f]/g,'').replace(/[^a-z0-9]+/g,' ').trim();
      const aliases=[[/\bpf\b/g,'power factor'],[/\bgmd\b/g,'geometric mean distance gmd'],[/\bgmr\b/g,'geometric mean radius gmr'],[/\bcu\b/g,'coefficient utilization cu'],[/\bvr\b/g,'voltage regulation vr'],[/\bstar\b/g,'wye'],[/\bfoot candles?\b/g,'foot candle fc'],[/\bback emf\b/g,'back emf counter emf']];
      const expand=x=>aliases.reduce((v,[re,to])=>v.replace(re,to),normalize(x));
      const q=expand(query);if(!q)return 1;
      const title=expand(item.title),topic=expand(veVaultTopic(item));
      const hay=[title,topic,expand([item.answer,item.note,item.trap,item.formula,item.shortcut,item.practiceQ,item.calc,item.howToUse].join(' '))].join(' ');
      const terms=q.split(' ').filter(x=>!['the','of','a','an','and','for','in','to'].includes(x));
      if(!terms.length)return 1;
      if(!terms.every(x=>hay.includes(x)))return 0;
      return 1+(title.includes(q)?20:0)+(topic.includes(q)?8:0)+terms.reduce((n,x)=>n+(title.includes(x)?4:0)+(topic.includes(x)?2:0),0);
    }
    const veVaultOrderCache=new Map();
    function filterVault() {
      veVaultAccessUI();
      veClearVaultResults();
      if(!veVaultLibraryVisible())return;
      const q = document.getElementById('vault-search').value.trim().toLowerCase();
      const list = document.getElementById('vault-list');

      const cacheKey=[activeVaultScope,activeVaultCat,activeVaultType,veVaultData.length,veLabsFormulaGeneration].join('|');
      let ordered=veVaultOrderCache.get(cacheKey);if(!ordered){
      const base = veVaultData.filter(item => {
        const itemType = item.type || (isApplicableField(item.formula) ? 'FORMULA' : 'THEORY');
        const inLabs=veLabsFormulaItems.has(item);
        if(activeVaultScope==='labs'?!veCanUsePrivateFormulas()||!inLabs:inLabs)return false;
        if(itemType!==(activeVaultScope==='knowledge'?'THEORY':'FORMULA'))return false;
        return (activeVaultCat === 'ALL' || item.cat === activeVaultCat) && (activeVaultType === 'ALL' || itemType === activeVaultType);
      });
      ordered=base.slice().sort(veHandbookSort);if(veVaultOrderCache.size>=24)veVaultOrderCache.clear();veVaultOrderCache.set(cacheKey,ordered);}
      const topicSelect=document.getElementById('vault-topic');
      let selected=topicSelect?.value||'';
      const topics=[...new Set(ordered.map(veHandbookGroup))];
      if(!topics.includes(selected))selected='';
      if(topicSelect){
        topicSelect.replaceChildren(new Option('All Topics',''),...topics.map(t=>new Option(t,t)));
        topicSelect.value=selected;
      }
      const scoped=ordered.filter(item=>!selected||veHandbookGroup(item)===selected);
      // Search narrows the curriculum; it must not reorder its Next/Previous sequence.
      veVaultResults=q?scoped.filter(item=>veVaultSearchScore(item,q)>0):scoped;
      const countBadge=document.getElementById('vault-count-badge');
      if(countBadge)countBadge.textContent=veVaultResults.length+' matching items';

      if(!veVaultResults.length){
        const msg=activeVaultScope==='labs'&&veLabsLoadState==='loading'?'Loading private formulas…':activeVaultScope==='labs'&&veLabsLoadState==='error'?'Private formulas could not load. Return to Vault and reopen VoltLabs to retry.':'No matching formulas or theoretical concepts found.';
        list.innerHTML='<div id="ve-handbook-empty" class="text-center py-8 text-xs text-slate-400">'+escapeHtml(msg)+'</div>';
        return;
      }
      const context=JSON.stringify([currentAuthUser?.id||'guest',activeVaultScope,activeVaultType,activeVaultCat,selected]);
      if(context!==veHandbookContext){veHandbookResetSelection();veHandbookContext=context;}
      const chosen=veVaultResults.findIndex(x=>veHandbookKey(x)===veHandbookSelected);veHandbookShow(chosen>=0?chosen:0);
    }
    window.matchMedia('(min-width:1024px)').addEventListener('change',e=>{const nav=document.getElementById('ve-handbook-browse');if(nav)nav.open=e.matches;});
    function veHandbookMove(delta){veHandbookShow(veVaultRendered+delta,true);}
    function veHandbookShow(position,focus=false){
      if(!veVaultLibraryVisible()||(activeVaultScope==='labs'&&!veCanUsePrivateFormulas()))return;
      const list=document.getElementById('vault-list');
      if(!veVaultResults.length)return;
      const start=Math.max(0,Math.min(position,veVaultResults.length-1)),end=start+1;
      const selected=veVaultResults[start];veHandbookSelected=veHandbookKey(selected);
      try{window.MathJax?.typesetClear?.([list]);}catch{}list.replaceChildren();
      const batch=document.createElement('div');
      batch.className='space-y-3';
      const user=getActiveUser();
      veVaultResults.slice(start,end).forEach((item,offset)=>{
        const idx=start+offset;
        const itemType = item.type || (isApplicableField(item.formula) ? 'FORMULA' : 'THEORY');
        const isMy = item.cat === 'MY';
        const displaySubj = isMy ? (item.subjectTag || 'MY') : item.cat;
        const badgeColor = isMy ? 'text-purple-300 bg-purple-500/15 border border-purple-400/30' :
                           item.cat === 'EE' ? 'text-emerald-400 bg-emerald-500/15' :
                           item.cat === 'ESAS' ? 'text-sky-400 bg-sky-500/15' :
                           'text-amber-400 bg-amber-400/15';

        const typeBadgeClass = itemType === 'THEORY'
          ? 'text-sky-300 bg-sky-500/15 border border-sky-400/30'
          : 'text-amber-300 bg-amber-400/15 border border-amber-400/30';

        const card = document.createElement('div');
        card.className = 'bg-[#112240] border border-[#1E3A5F] rounded-2xl p-4 space-y-2.5';
        card.innerHTML = `
          <div class="flex items-center justify-between gap-2 flex-wrap">
            <div class="flex items-center gap-1.5">
              <span class="text-[9px] font-bold uppercase px-2 py-0.5 rounded ${badgeColor}">${isMy ? `My • ${escapeHtml(displaySubj)}` : escapeHtml(displaySubj)}</span>
              <span class="text-[9px] font-bold uppercase px-2 py-0.5 rounded ${typeBadgeClass}">${itemType === 'THEORY' ? 'Theory' : 'Formula'}</span>
            </div>
            <span class="text-[10px] text-slate-400 font-mono-code">${escapeHtml(veHandbookTopic(item))}</span>
          </div>
          <h4 class="text-xs font-bold text-white">${escapeHtml(item.title)}</h4>
          ${item.sourceStatus ? `<p class="text-[10px] ${item.sourceStatus === 'pending-official-verification' ? 'text-amber-300' : 'text-emerald-300'}">${item.sourceStatus === 'pending-official-verification' ? 'Study note — official verification pending' : 'Statute / PRC source checked'}</p>` : ''}
          ${item.sourceStatus && itemType === 'FORMULA' && item.answer ? `<p class="text-[11px] text-slate-200">${escapeHtml(item.answer)}</p><p class="text-[11px] text-amber-300">${escapeHtml(item.trap || '')}</p>` : ''}

          ${itemType === 'FORMULA' && isApplicableField(item.formula) ? `
            <div class="math-sheet-box ve-study-formula ve-vault-equation-card" tabindex="0" role="region" aria-label="Study formula">${veHandbookFormulaText(VE_HANDBOOK_SHORTCUTS[item.title]?.standard||item.formula)}</div>
            ${veHandbookExtras(item)}
          ` : ''}

          ${itemType !== 'FORMULA' && isApplicableField(item.calc) ? `
            <div class="bg-[#0A192F] border border-[#1E3A5F] rounded-lg px-2.5 py-1.5 text-[11px] font-mono-code text-amber-300">
              <span class="text-slate-400">Calc:</span> ${formatCalculatorText(item.calc)}
            </div>
          ` : ''}

          ${itemType === 'THEORY' && item.answer ? `<p class="ve-theory-answer text-slate-200 leading-relaxed">${escapeHtml(item.answer)}</p>${item.trap?`<div class="ve-theory-trap text-slate-300 leading-relaxed"><span class="text-amber-300 font-semibold">Exam trap / condition:</span> ${escapeHtml(item.trap)}</div>`:''}` : ((itemType !== 'FORMULA' || !isApplicableField(item.formula) || (item.condition && veFormulaConditionText(item,item.condition).trim() !== veFormulaConditionText(item,item.note).trim())) && veFormulaConditionText(item,item.note).trim() ? `<div class="ve-vault-study-copy text-[11px] text-slate-300 leading-relaxed">${formatSolutionText(veFormulaConditionText(item,item.note))}</div>` : '')}
          ${itemType==='FORMULA'?veFormulaApplicationsHtml(item,user):''}
          ${veVaultRelatedHtml(item)}
          ${veCompactFormulaReference(item)}
        `;
        const mainEq=card.querySelector('.ve-vault-equation-card'),shortEq=card.querySelector('.ve-top-shortcut');
        if(mainEq&&shortEq){const group=document.createElement('div');group.className='ve-formula-pair';mainEq.before(group);group.append(mainEq,shortEq);}
        globalThis.veDecorateStudyEntry?.(item,card,focus);
        batch.appendChild(card);
      });
      list.appendChild(batch);
      veVaultRendered=start;
      const pager=document.getElementById('ve-handbook-pager');pager.hidden=false;
      document.getElementById('ve-handbook-position').textContent=(start+1)+' / '+veVaultResults.length;
      document.getElementById('ve-handbook-prev').disabled=start===0;document.getElementById('ve-handbook-next').disabled=end>=veVaultResults.length;
      const nav=document.getElementById('ve-handbook-topics'),groups=new Map();nav.replaceChildren();
      for(const [i,item] of veVaultResults.entries()){const g=veHandbookGroup(item);if(!groups.has(g))groups.set(g,[]);groups.get(g).push([i,item]);}
      const current=veHandbookGroup(selected);document.getElementById('ve-handbook-current').textContent=current;
      for(const [group,items] of groups){const details=document.createElement('details'),summary=document.createElement('summary');details.className='ve-handbook-group';details.open=group===current;summary.textContent=group+' ('+items.length+')';details.append(summary);
        const entries=document.createElement('div');entries.className='ve-handbook-entries';details.append(entries);
        const populate=()=>{if(entries.childNodes.length)return;for(const [i,item] of items){const btn=document.createElement('button');btn.type='button';btn.textContent=item.title;btn.className='ve-handbook-entry';if(i===start)btn.setAttribute('aria-current','true');btn.onclick=()=>{document.getElementById('ve-handbook-browse').open=window.matchMedia('(min-width:1024px)').matches;veHandbookShow(i,true);};entries.append(btn);
          if(activeVaultScope==='foundation'&&item.cat==='EE'&&item.title==='Complex AC power'){
            const shared=veVaultData.find(x=>x.cat==='EE'&&!veLabsFormulaItems.has(x)&&x.title==='Maximum Power Transfer Theorem (AC & DC)');
            if(shared){const link=document.createElement('button');link.type='button';link.className='ve-handbook-entry ve-handbook-crosslink';link.textContent='Maximum power transfer (AC) ↗';link.title='Open shared AC/DC formula reference';link.onclick=()=>veOpenVaultRelated(veHandbookKey(shared));entries.append(link);}
          }
        }};
        details.addEventListener('toggle',()=>{if(details.open)populate();});if(details.open)populate();nav.append(details);
      }
      typesetMath(batch);
      if(focus){const heading=list.querySelector('h4');if(heading){heading.tabIndex=-1;heading.focus({preventScroll:true});heading.scrollIntoView({block:'nearest',behavior:'auto'});}}

    }

    let veRestoreAbandoned = false;
    function veShowLoginAfterRestore() {
      veRestoreAbandoned=true;
      document.getElementById('ve-session-loading').hidden=true;
      document.getElementById('main-app-shell').classList.add('hidden');
      document.getElementById('auth-screen').classList.remove('hidden');
    }
    function veSessionRestoreFailed() {
      if(veRestoreAbandoned)return;
      document.getElementById('ve-session-message').textContent='Could not restore your session. Check your connection and retry.';
      document.querySelector('.ve-session-spinner').hidden=true;
      document.getElementById('ve-session-actions').hidden=false;
    }
    (async () => {
      let startupTimer;
      try {
        restoreLastLoginEmail();
        if (!supabaseClient || !supabaseClient.auth) {veSessionRestoreFailed();return;}
        startupTimer=setTimeout(()=>{if(!veRestoreAbandoned&&!document.getElementById('ve-session-loading').hidden)veSessionRestoreFailed();},15000);
        const { data, error } = await supabaseClient.auth.getSession();
        if(veRestoreAbandoned)return;
        if(error)throw error;
        const session=data?.session;
        if (!session?.user) {
          veExperimentalExit();
          return;
        }
        currentAuthUser = session.user;
        const profile = await fetchOrCreateProfile(session.user);
        if(veRestoreAbandoned)return;
        await loadUserIntoPortal(profile);
        document.getElementById('ve-session-loading').hidden=true;
      } catch (err) {
        console.error('Session restore error:', err);
        veSessionRestoreFailed();
      } finally {clearTimeout(startupTimer);}
    })();
  
/* Isolated Owner-only pilot. Stable Quiz remains untouched. */
let veOwnerQuizGeneration=0,veOwnerQuizBusy=false;
function veOwnerQuizReset(){veOwnerQuizGeneration++;veOwnerQuizBusy=false;document.getElementById('ve-secure-quiz-pilot')?.remove();}
function veOwnerQuizMount(){
 if(veAccountRole!=='owner'||!currentAuthUser?.id)return;
 const target=document.getElementById('tab-quiz');if(!target||document.getElementById('ve-secure-quiz-pilot'))return;
 const panel=document.createElement('section');panel.id='ve-secure-quiz-pilot';panel.className='rounded-xl border border-sky-500/40 p-4 space-y-3 text-slate-200';
 const heading=document.createElement('h3');heading.className='font-bold text-sky-300';heading.textContent='Secure Quiz • Owner pilot (10 items)';
 const controls=document.createElement('div');controls.className='flex flex-wrap gap-2';
 const status=document.createElement('p');status.className='text-sm';status.setAttribute('aria-live','polite');
 const items=document.createElement('div');items.className='space-y-4';
 const style=document.createElement('style');style.textContent=`
 #ve-secure-quiz-pilot .ve-oq-card{color-scheme:light;background:#fff;color:#162033;border:1px solid #d9e0e7;border-radius:12px;padding:clamp(12px,2vw,20px);display:grid;gap:12px;line-height:1.6}
 #ve-secure-quiz-pilot .ve-oq-choice{display:flex;align-items:center;gap:8px;width:100%;text-align:left;background:#f4f6f8;color:#162033;border:1px solid #d5dce3;border-radius:8px;padding:10px 12px;white-space:normal;overflow-wrap:anywhere}
 #ve-secure-quiz-pilot .ve-oq-choice:not(:disabled):hover{border-color:#0284c7;background:#eff6ff}
 #ve-secure-quiz-pilot .ve-oq-choice:disabled{opacity:1;cursor:default}
 #ve-secure-quiz-pilot .ve-oq-choice[data-result="correct"]{background:#ecfdf5;border-color:#16a34a;color:#166534}
 #ve-secure-quiz-pilot .ve-oq-choice[data-result="wrong"]{background:#fef2f2;border-color:#dc2626;color:#991b1b}
 #ve-secure-quiz-pilot .ve-oq-feedback[data-result="correct"]{color:#166534}
 #ve-secure-quiz-pilot .ve-oq-feedback[data-result="wrong"]{color:#991b1b}
 #ve-secure-quiz-pilot .ve-oq-solution{border-top:1px solid #e2e8f0;padding-top:10px;min-width:0;overflow-wrap:anywhere}
 #ve-secure-quiz-pilot .ve-oq-solution summary{cursor:pointer;color:#334155;font-weight:600;text-align:center;padding:6px}
 #ve-secure-quiz-pilot .ve-oq-work{color:#1e293b;line-height:1.8;padding:8px 0;overflow-x:auto}
 #ve-secure-quiz-pilot .ve-oq-work .ve-given-heading{font-weight:700;color:#162033}
 #ve-secure-quiz-pilot .ve-oq-final{border-top:1px solid #e2e8f0;padding-top:8px;color:#166534;font-weight:700}
 #ve-secure-quiz-pilot .ve-oq-label{font-size:11px;color:#64748b;letter-spacing:.02em}
 `;
 panel.append(style);
 const expanded=new Set();
 function button(label,fn){const b=document.createElement('button');b.type='button';b.className='rounded-lg border border-slate-500 px-3 py-2 text-sm';b.textContent=label;b.addEventListener('click',fn);return b;}
 async function run(body){
  if(veOwnerQuizBusy||veAccountRole!=='owner')return;
  const generation=veOwnerQuizGeneration,uid=currentAuthUser?.id;
  veOwnerQuizBusy=true;panel.querySelectorAll('button').forEach(b=>b.disabled=true);status.textContent='Loading…';
  try{
   const {data:{session}}=await supabaseClient.auth.getSession();
   if(!session?.access_token||session.user.id!==uid)throw Error('Sign in again.');
   const response=await fetch('/api/owner-quiz',{method:'POST',headers:{Authorization:'Bearer '+session.access_token,'Content-Type':'application/json'},body:JSON.stringify(body)});
   const result=await response.json();
   if(generation!==veOwnerQuizGeneration||currentAuthUser?.id!==uid||veAccountRole!=='owner')return;
   if(!response.ok)throw Error(result.error||'Quiz request failed');
   if(body.action==='start'&&!items.childElementCount)expanded.clear();
   if(body.action==='answer')expanded.add(body.position);
   items.replaceChildren();
   status.textContent=result.attempt?(result.completed?'Completed — ':'In progress — ')+result.subject:'No active attempt. Choose a subject.';
   for(const q of result.items||[]){
    const card=document.createElement('article');card.className='ve-oq-card';
    const meta=document.createElement('p');meta.className='ve-oq-label';meta.textContent=result.subject+' · Question '+q.position;card.append(meta);
    const prompt=document.createElement('p');prompt.className='font-semibold text-sm';prompt.innerHTML=formatQuestionInline(q.prompt);card.append(prompt);
    const choices=document.createElement('div');choices.className='grid grid-cols-1 gap-2';
    const answered=Number.isInteger(q.selected)&&Number.isInteger(q.correctIndex);
    q.choices.forEach((choice,i)=>{
      const b=button('',()=>run({action:'answer',position:q.position,choice:i}));b.className='ve-oq-choice text-sm';b.dataset.locked=String(q.selected!==null||result.completed);
      const letter=document.createElement('strong');letter.textContent=String.fromCharCode(65+i)+'.';
      const label=document.createElement('span');label.className='flex-1 min-w-0';label.innerHTML=formatQuestionInline(choice);b.append(letter,label);
      if(answered&&(i===q.correctIndex||i===q.selected)){
        const correct=i===q.correctIndex;b.dataset.result=correct?'correct':'wrong';
        const mark=document.createElement('span');mark.textContent=correct?'✓':'✕';mark.setAttribute('aria-label',correct?'Correct answer':'Your incorrect answer');b.append(mark);
      }
      choices.append(b);
    });
    card.append(choices);
    if(answered){
      const feedback=document.createElement('p');feedback.className='ve-oq-feedback text-sm font-semibold';
      const correct=q.selected===q.correctIndex;feedback.dataset.result=correct?'correct':'wrong';
      feedback.textContent=correct?'Correct — '+String.fromCharCode(65+q.correctIndex):'Incorrect — Correct answer: '+String.fromCharCode(65+q.correctIndex);card.append(feedback);
      const details=document.createElement('details');details.className='ve-oq-solution';details.open=expanded.has(q.position);
      const summary=document.createElement('summary');summary.textContent=details.open?'Hide Solution':'View Solution';details.append(summary);
      const work=document.createElement('div');
      const rows=String(q.explanation??'').trim().split(/\r?\n/);
      const first=rows[0]?.replace(/^Formula:\s*/i,'')||'';
      const formula=rows.length>1&&globalThis.veStudyMathHtml?.(first)?rows.shift().replace(/^Formula:\s*/i,''):'';
      work.innerHTML=veLegacyStudySolution({formula,solution:rows.join('\n'),answer:String.fromCharCode(65+q.correctIndex)+'. '+q.choices[q.correctIndex]});
      details.append(work);
      details.addEventListener('toggle',()=>{summary.textContent=details.open?'Hide Solution':'View Solution';if(details.open){expanded.add(q.position);typesetMath(work);}else expanded.delete(q.position);});
      card.append(details);
    }
    items.append(card);
   }
   controls.querySelectorAll('[data-subject]').forEach(b=>b.dataset.locked=String(!!result.attempt&&!result.completed));
   typesetMath(items);
  }catch(e){if(generation===veOwnerQuizGeneration)status.textContent=e.message||'Request failed. Resume to refresh.';}
  finally{if(generation===veOwnerQuizGeneration){veOwnerQuizBusy=false;panel.querySelectorAll('button').forEach(b=>b.disabled=b.dataset.locked==='true');}}
 }
 for(const subject of ['EE','ESAS','Math']){const b=button(subject,()=>run({action:'start',subject}));b.dataset.subject=subject;controls.append(b);}
 controls.append(button('Resume',()=>run({action:'resume'})));panel.append(heading,controls,status,items);target.prepend(panel);run({action:'resume'});
}
