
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
        }else if(event==='SIGNED_OUT'){veRecoverySessionUser=null;veClearV3ScanPermission();}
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
    let pendingRegSignup = null;
    let otpCooldownSeconds = 0;
    let otpCooldownTimer = null;

    let activeExerciseSubject = null;
    let selectedGateSubject = null;
    let selectedQuizMode = 'MIXED';
    function veQuizMode(v){return ['THEORY','SOLVING','MIXED'].includes(v)?v:'MIXED';}
    function veDeckMode(items){return veQuizMode(items?.[0]?.exerciseQuizMode);}
    function veQuizModeLabel(mode){return ({THEORY:'Theory',SOLVING:'Solving',MIXED:'Mixed'})[veQuizMode(mode)];}
    function veQuizQuota(mode,total=50){mode=veQuizMode(mode);const solving=mode==='THEORY'?0:mode==='SOLVING'?total:total-Math.round(total*.3);return {solving,theory:total-solving};}
    function veSyncQuizModes(){document.querySelectorAll('[data-quiz-mode]').forEach(b=>b.setAttribute('aria-pressed',String(b.dataset.quizMode===selectedQuizMode)));const n=document.getElementById('ve-regular-mode-note');if(n)n.textContent=({THEORY:'50 theoretical questions',SOLVING:'50 calculation problems',MIXED:'35 solving + 15 theory'})[selectedQuizMode]+' · Solutions after answering';}
    function vePickQuizMode(mode){selectedQuizMode=veQuizMode(mode);veSyncQuizModes();syncGatePickerUI(selectedGateSubject);}
    function veConfirmQuizChange(user){const count=user?.dailyItems?.length||0;return !count||((user.dailyReviewedIds||[]).length>=count)||confirm('Replace unfinished practice set? Your answer history is retained.');}
    let exerciseDeckOpened = false;

    const EXERCISE_QUESTION_BANK = {
      ESAS: [],
      MATH: [],
      EE: []
    };

    const FORMULA_ENHANCEMENTS = [
      {
        match: 'Balanced Three-Phase Power',
        shortcut: '$$P_{3\\phi} = 3 V_\\phi I_\\phi \\cos\\theta \\quad (\\text{or } S_{\\text{kVA}} = \\frac{\\sqrt{3} V_L I_L}{1000})$$',
        shortcutNote: 'Quick check: In balanced Wye, V_φ = V_L / 1.732; in balanced Delta, I_φ = I_L / 1.732.',
        practiceQ: 'A balanced 3-phase 400 V load draws 25 A line current at 0.85 lagging PF. Find real power P_3φ.',
        howToUse: '1) Confirm V_L is line-to-line voltage (400 V) and I_L is line current (25 A).\n2) Set calculator to DEG mode.\n3) Compute √3 × 400 × 25 × 0.85 = 14.72 kW.'
      },
      {
        match: 'Two-Wattmeter Method',
        shortcut: '$$\\tan\\theta = \\sqrt{3}\\left(\\frac{W_1 - W_2}{W_1 + W_2}\\right), \\quad \\text{pf} = \\frac{1}{\\sqrt{1 + 3\\left(\\frac{W_1 - W_2}{W_1 + W_2}\\right)^2}}$$',
        shortcutNote: 'Direct PF shortcut without finding angle θ first!',
        practiceQ: 'Two wattmeters read W₁ = 20 kW and W₂ = 10 kW on a balanced 3-phase load. Find total power and power factor.',
        howToUse: '1) Add readings: P_T = 20 + 10 = 30 kW.\n2) Ratio r = (20 - 10)/(20 + 10) = 1/3.\n3) PF = 1 / √(1 + 3(1/3)²) = 1 / √(4/3) = 0.866.'
      },
      {
        match: 'Power Factor Correction Capacitor',
        shortcut: '$$Q_c = P\\left(\\frac{\\sqrt{1 - \\text{pf}_1^2}}{\\text{pf}_1} - \\frac{\\sqrt{1 - \\text{pf}_2^2}}{\\text{pf}_2}\\right)$$',
        shortcutNote: 'Use for initial and target lagging PF values; use signed reactive power for leading PF.',
        practiceQ: 'A 100 kW inductive load at 0.707 lagging PF is corrected to 0.95 lagging PF. Find required capacitor kVAR.',
        howToUse: '1) Convert PF to angles: θ₁ = arccos(0.707) = 45°, θ₂ = arccos(0.95) = 18.19°.\n2) Multiply P × (tan 45° - tan 18.19°) = 100 × (1 - 0.3287) = 67.13 kVAR.'
      },
      {
        match: 'Series RLC Resonance',
        shortcut: '$$f_r \\approx \\frac{0.15915}{\\sqrt{LC}}, \\quad Q_0 = \\frac{1}{R}\\sqrt{\\frac{L}{C}}$$',
        shortcutNote: '1/(2π) ≈ 0.15915 saves keystrokes; Q₀ formula avoids computing f_r first.',
        practiceQ: 'A series RLC circuit has R = 10 Ω, L = 25 mH, and C = 10 μF. Find resonant frequency f_r and Q₀.',
        howToUse: '1) Convert L = 0.025 H and C = 10×10⁻⁶ F.\n2) f_r = 1 / (2π√(0.025 × 10⁻⁵)) = 318.3 Hz.\n3) Q₀ = (1/10)√(0.025 / 10⁻⁵) = 5.0.'
      },
      {
        match: 'Maximum Power Transfer',
        shortcut: '$$P_{\\max} = \\frac{V_{\\text{Th}}^2}{4 R_{\\text{Th}}} \\quad (\\text{at } \\eta = 50\\%)$$',
        shortcutNote: 'Works for both DC and AC (when X_L = -X_Th cancels reactance).',
        practiceQ: 'A Thevenin source has V_Th = 24 V and Z_Th = 6 + j8 Ω. Find maximum average power delivered to a conjugate-matched load (24 V RMS).',
        howToUse: '1) Set load Z_L = Z_Th* = 6 - j8 Ω so reactances cancel.\n2) Use only R_Th = 6 Ω in denominator: P_max = 24² / (4 × 6) = 24 W.'
      },
      {
        match: 'Transformer EMF Equation',
        shortcut: '$$\\frac{E}{N} = 4.44 f \\Phi_{\\max} \\quad (\\text{Volts per turn is equal on HV & LV})$$',
        shortcutNote: 'Remember E₁/N₁ = E₂/N₂ (volts per turn is identical on both windings).',
        practiceQ: 'A 60 Hz transformer has 400 primary turns and max core flux Φ_max = 2.5 mWb. Find induced primary EMF E₁.',
        howToUse: '1) Convert flux to Webers: Φ_max = 2.5 × 10⁻³ Wb.\n2) Multiply: E₁ = 4.44 × 60 × 400 × 0.0025 = 266.4 V.'
      },
      {
        match: 'Per-Unit Impedance',
        shortcut: '$$Z_{\\text{pu,new}} = Z_{\\text{pu,old}} \\times \\left(\\frac{\\text{kV}_{\\text{old}}}{\\text{kV}_{\\text{new}}}\\right)^2 \\times \\left(\\frac{\\text{MVA}_{\\text{new}}}{\\text{MVA}_{\\text{old}}}\\right)$$',
        shortcutNote: 'Memory trick: Old kV on TOP (squared), New MVA on TOP (linear).',
        practiceQ: 'A generator has X = 0.20 pu on 50 MVA, 13.8 kV base. Find X_pu on a 100 MVA, 13.8 kV base.',
        howToUse: '1) Since kV_old = kV_new = 13.8 kV, the kV ratio is 1² = 1.\n2) Multiply by MVA ratio: 0.20 × (100 / 50) = 0.40 pu.'
      },
      {
        match: 'Synchronous Speed',
        shortcut: '$$N_s = \\frac{7200}{P}\\text{ (at 60 Hz)}, \\quad N_s = \\frac{6000}{P}\\text{ (at 50 Hz)}$$',
        shortcutNote: '60 Hz speeds: 2P→3600, 4P→1800, 6P→1200, 8P→900, 12P→600 rpm.',
        practiceQ: 'Find the synchronous speed of a 6-pole, 60 Hz synchronous alternator.',
        howToUse: '1) Identify f = 60 Hz and P = 6 poles.\n2) Divide 7200 ÷ 6 = 1200 rpm.'
      },
      {
        match: 'Induction Motor Slip',
        shortcut: '$$P_{\\text{ag}} : P_{\\text{rotor cu}} : P_{\\text{dev}} = 1 : s : (1 - s)$$',
        shortcutNote: 'Rotor copper loss is immediately s × P_ag without needing rotor resistance!',
        practiceQ: 'A 4-pole, 60 Hz induction motor runs at 1,728 rpm with 20 kW air-gap power. Find rotor copper loss.',
        howToUse: '1) Synchronous speed N_s = 7200/4 = 1800 rpm.\n2) Slip s = (1800 - 1728)/1800 = 0.04.\n3) Rotor copper loss = s × P_ag = 0.04 × 20 kW = 0.8 kW.'
      },
      {
        match: 'Delta-Wye & Wye-Delta',
        shortcut: '$$Z_Y = \\frac{Z_\\Delta}{3}, \\quad Z_\\Delta = 3 Z_Y \\quad (\\text{for balanced equal impedances})$$',
        shortcutNote: 'Delta to Wye divides by 3; Wye to Delta multiplies by 3.',
        practiceQ: 'Three identical 15 Ω resistors are connected in Delta. What is the equivalent Wye resistance per branch?',
        howToUse: '1) Since all three Delta branches are equal (15 Ω), divide by 3.\n2) R_Y = 15 ÷ 3 = 5 Ω.'
      },
      {
        match: 'PEC Voltage Drop',
        shortcut: '$$\\text{VD}_{1\\phi} \\approx \\frac{25.8 I L}{\\text{CM}}, \\quad \\text{VD}_{3\\phi} \\approx \\frac{22.34 I L}{\\text{CM}} \\quad (\\text{Copper at } 75^\\circ\\text{C})$$',
        shortcutNote: 'Pre-multiplied 2K = 25.8 and √3 K = 22.34 for standard copper wire.',
        practiceQ: 'Find single-phase voltage drop for 40 A flowing 100 ft one-way in a 26,240 CM (#6 AWG) copper wire.',
        howToUse: '1) Plug into single-phase formula: VD = (2 × 12.9 × 40 × 100) / 26,240.\n2) VD = 103,200 / 26,240 = 3.93 V.'
      },
      {
        match: 'Complex Number Polar',
        shortcut: '$$\\text{Casio: SHIFT } + \\text{ Pol}(x, y) \\implies r, \\theta$$',
        shortcutNote: 'Instant rectangular-to-polar conversion without manual arctan quadrant checks.',
        practiceQ: 'Convert Z = 3 - j4 Ω into polar form r∠θ.',
        howToUse: '1) Use the Pol(3, -4) function in the calculator mode that supports it; set degrees first.\n2) Read r = 5 Ω and θ = -53.13° → 5∠-53.13° Ω.'
      },
      {
        match: 'Laplace Transform Table',
        shortcut: '$$\\mathcal{L}\\{e^{-at}\\sin\\omega t\\} = \\frac{\\omega}{(s+a)^2 + \\omega^2}, \\quad \\mathcal{L}\\{e^{-at}\\cos\\omega t\\} = \\frac{s+a}{(s+a)^2 + \\omega^2}$$',
        shortcutNote: 'Damped sinusoid shortcut: simply replace s with (s + a).',
        practiceQ: 'Find the Laplace transform of f(t) = 4 e^(-2t) cos(3t).',
        howToUse: '1) Start with L{cos(3t)} = s / (s² + 9).\n2) Apply frequency shift s → s + 2 and multiply by 4: 4(s + 2) / [(s + 2)² + 9].'
      }
    ];

    function getFormulaEnhancement(item) {
      const title = String(item.title || '');
      if (/geometric mean radius.*gmd/i.test(title)) return {
        practiceQ: 'A transposed three-phase line has solid round conductors of radius 10 mm and phase spacings of 3 m, 4 m and 5 m. Determine the conductor GMR and phase GMD.',
        howToUse: 'Given:\nRadius = 10 mm = 0.01 m\nPhase spacings = 3 m, 4 m and 5 m\nCalculation:\n$$D_s=0.7788(0.01)=0.007788\\,\\text{m}$$\n$$D_m=\\sqrt[3]{3(4)(5)}=3.915\\,\\text{m}$$\nUse GMR for inductance; use physical radius for capacitance of a solid conductor.'
      };
      if (/transmission line capacitance to neutral/i.test(title)) return {
        practiceQ: 'A transposed three-phase overhead line in air has GMD = 4 m and solid conductor radius = 10 mm. Neglect earth effects. Calculate capacitance to neutral per phase per kilometer.',
        howToUse: 'Given:\n$D_m=4\\,\\text{m}$\n$r=0.01\\,\\text{m}$\nFormula:\n$$C_n=\\frac{0.0556}{\\ln(D_m/r)}\\,\\mu\\text{F/km}$$\nSubstitution:\n$$C_n=\\frac{0.0556}{\\ln(400)}$$\nFinal answer:\n$$C_n\\approx0.00928\\,\\mu\\text{F/km}$$\nUse natural logarithm and physical conductor radius, not GMR.'
      };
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

    function veOpenFormulaPractice(title){
      const entry=vaultData.find(e=>e.type==='FORMULA'&&e.title===title);if(!entry)return;
      const terms=veMethodWords(entry.title+' '+(entry.topic||''));
      const bank=(EXERCISE_QUESTION_BANK[entry.cat]||[]).filter(x=>typeof x.question==='string');
      const ranked=bank.map(x=>({x,score:[...veMethodWords(x.question)].filter(w=>terms.has(w)).length})).filter(x=>x.score>=2).sort((a,b)=>b.score-a.score);
      switchTab('scan');
      const prompt=document.getElementById('new-item-prompt');
      if(prompt){prompt.value=entry.practiceQ||ranked[0]?.x.question||'';if(prompt.value)prompt.scrollIntoView({block:'center',behavior:'smooth'});else showToast('No matching practice problem yet.');}
    }

    // Original per-formula calculator approaches. Keyed by exact library title.
    const VE_FORMULA_CALCULATOR_GUIDES = new Map([["Balanced Three-Phase Power (Line Values)",{"canon":"COMP (normal calculation)","casio":"COMP (general calculation)","approach":"Calculate √3 × V_L × I_L first for S. Multiply by cos θ for P or sin θ for Q. Use RMS line values and the specified phase angle; set DEG for degrees."}],["Two-Wattmeter Method (Power & Angle)",{"canon":"COMP (normal calculation)","casio":"COMP (general calculation)","approach":"Add the signed wattmeter readings. Compute √3 × (W1 − W2) ÷ (W1 + W2), then use inverse tan in DEG for an angle in degrees. Confirm the wattmeter convention and quadrant."}],["Power Factor Correction Capacitor kVAR",{"canon":"COMP (normal calculation)","casio":"COMP (general calculation)","approach":"Calculate θ1 = cos⁻¹(PF1), θ2 = cos⁻¹(PF2) in the same angle unit, then P × (tan θ1 − tan θ2). Convert var and select the correct capacitor branch voltage before calculating C."}],["Series RLC Resonance & Quality Factor",{"canon":"COMP (normal calculation)","casio":"COMP (general calculation)","approach":"Convert L and C to H and F. Enter 1 ÷ (2 × π × √(L × C)); use the resulting frequency to compute Q and bandwidth."}],["Maximum Power Transfer Theorem (AC & DC)",{"canon":"COMP for real values; CPLX for complex values","casio":"COMP for real values; CMPLX for complex values","approach":"Find Rth and Xth manually or from circuit calculations. Use the complex conjugate for the AC load; calculate |Vth|² ÷ (4 × Rth) using RMS voltage. Requires positive Rth."}],["Transformer EMF Equation & Turns Ratio",{"canon":"COMP (normal calculation)","casio":"COMP (general calculation)","approach":"Enter 4.44 × f × N × peak flux in Wb for sinusoidal EMF. Calculate turns and current ratios separately; verify which winding is primary."}],["Transformer Voltage Regulation & Efficiency",{"canon":"COMP (normal calculation)","casio":"COMP (general calculation)","approach":"Compute x × S × PF, then x² × rated copper loss. Divide output by output plus losses. For regulation, use the correct lagging/leading sign and angle unit."}],["Per-Unit Impedance Base Conversion",{"canon":"COMP for real values; CPLX for complex values","casio":"COMP for real values; CMPLX for complex values","approach":"Enter Zold × (kVold ÷ kVnew)² × (MVAnew ÷ MVAold). If impedance is complex, calculate the real base multiplier first, then multiply the complex impedance."}],["Symmetrical Three-Phase Fault Current",{"canon":"CPLX (complex numbers)","casio":"CMPLX (complex numbers)","approach":"Calculate base current = 1000 × MVA ÷ (√3 × kV). Divide the prefault voltage phasor by the Thevenin impedance, then multiply by base current."}],["Single Line-to-Ground (SLG) Fault Current",{"canon":"CPLX (complex numbers)","casio":"CMPLX (complex numbers)","approach":"Form Z1 + Z2 + Z0 + 3Zf using complex impedance, then divide 3Vf by this sum. Confirm the sequence-network assumptions."}],["Synchronous Speed & Induction Motor Slip",{"canon":"COMP (normal calculation)","casio":"COMP (general calculation)","approach":"Enter 120 × f ÷ P for synchronous speed; then (Ns − Nr) ÷ Ns. Multiply by 100 for percent slip and |s| × f for rotor frequency."}],["Induction Motor Power Flow & Torque",{"canon":"COMP (normal calculation)","casio":"COMP (general calculation)","approach":"Compute s × Pag for rotor copper loss and (1 − s) × Pag for developed power. Use 2πNs ÷ 60 to obtain synchronous angular speed for developed torque."}],["DC Generator EMF & Motor Back-EMF",{"canon":"COMP (normal calculation)","casio":"COMP (general calculation)","approach":"Determine the number of parallel paths A first. Enter P × Φ × Z × N ÷ (60 × A); use the correct generator or motor terminal-voltage sign."}],["Synchronous Generator Real & Reactive Power",{"canon":"COMP (normal calculation)","casio":"COMP (general calculation)","approach":"Use the specified angle unit. Compute Ef × Vt ÷ Xs × sin δ and (Ef × Vt × cos δ − Vt²) ÷ Xs. Check phase versus total three-phase quantities."}],["Transmission Line ABCD Parameters",{"canon":"CPLX (complex numbers)","casio":"CMPLX (complex numbers)","approach":"Compute the line constants for the stated line model first. Enter complex A×Vr + B×Ir and C×Vr + D×Ir separately. Verify AD − BC ≈ 1 for a reciprocal line."}],["Geometric Mean Radius (GMR) & GMD",{"canon":"COMP (normal calculation)","casio":"COMP (general calculation)","approach":"Calculate 0.7788 × r for solid round conductor GMR. For three spacings enter (Dab × Dbc × Dca)^(1÷3). Use consistent length units."}],["Transmission Line Capacitance to Neutral",{"canon":"COMP (normal calculation)","casio":"COMP (general calculation)","approach":"Enter 2 × π × ε0 ÷ ln(Dm ÷ r). Use natural log, actual conductor radius and consistent distance units."}],["Surge Impedance & SIL (Surge Impedance Loading)",{"canon":"COMP (normal calculation)","casio":"COMP (general calculation)","approach":"Enter √(L ÷ C) with consistent per-length units. For the stated lossless-line approximation, calculate kV_LL² ÷ Zc for MW."}],["Delta-Wye & Wye-Delta Impedance Transform",{"canon":"COMP for real values; CPLX for complex values","casio":"COMP for real values; CMPLX for complex values","approach":"Sum the three delta impedances, then divide the relevant product by the sum. For reverse conversion calculate the numerator and divide by the corresponding star impedance. Use complex arithmetic when needed."}],["Symmetrical Components Operator \"a\"",{"canon":"CPLX (complex numbers)","casio":"CMPLX (complex numbers)","approach":"In DEG, form a = cos(120) + i×sin(120) and a² at 240°. Use the full values for sequence calculations rather than rounded decimals."}],["Illumination: Inverse Square & Cosine Law",{"canon":"COMP (normal calculation)","casio":"COMP (general calculation)","approach":"Enter I × h ÷ (h² + r²)^(3÷2) for a horizontal plane under the stated geometry, or I × cos θ ÷ d² for the general point-source expression."}],["Lumen Method (Indoor Lighting Design)",{"canon":"COMP (normal calculation)","casio":"COMP (general calculation)","approach":"Enter E × area ÷ (lumens per lamp × lamps per luminaire × CU × LLF). Round the required count upward to a whole luminaire."}],["RC & RL First-Order Transient Response",{"canon":"COMP (normal calculation)","casio":"COMP (general calculation)","approach":"Find τ = R×C or L÷R. Enter final + (initial − final) × e^(−t÷τ). Convert time and component prefixes before substitution."}],["Energy Stored in Inductor & Capacitor",{"canon":"COMP (normal calculation)","casio":"COMP (general calculation)","approach":"Use 0.5 × L × I² or 0.5 × C × V² after converting to H, F, A and V. Output is joules."}],["Magnetic Circuit Ohm's Law & Reluctance",{"canon":"COMP (normal calculation)","casio":"COMP (general calculation)","approach":"Enter length ÷ (μ0 × μr × area) for reluctance. Sum appropriate series reluctances, then calculate NI ÷ total reluctance under the stated linear model."}],["Economic Dispatch (Equal Incremental Cost)",{"canon":"EQN (supported equation type)","casio":"EQN (supported equation type)","approach":"For quadratic cost curves, derive the linear incremental-cost equations and the power-balance equation first. Use simultaneous EQN only for a supported real linear system; otherwise solve manually or numerically and verify limits."}],["Load Factor, Demand Factor & Diversity Factor",{"canon":"COMP (normal calculation)","casio":"COMP (general calculation)","approach":"Compute average load = energy ÷ hours. Divide by peak demand for load factor; use the appropriate connected or coincident demand for the other factors."}],["Skin Effect & DC-to-AC Resistance Ratio",{"canon":"COMP (normal calculation)","casio":"COMP (general calculation)","approach":"Enter √(2 ÷ (2πf × μ × σ)) using compatible SI quantities. Skin-depth computation alone does not determine an arbitrary conductor AC resistance."}],["Autotransformer Rating Advantage",{"canon":"COMP (normal calculation)","casio":"COMP (general calculation)","approach":"Enter VH ÷ (VH − VL) for the stated rating ratio. Check the winding connection, which rating is given and nonzero denominator."}],["Line-to-Line Fault Current (Symmetrical)",{"canon":"CPLX (complex numbers)","casio":"CMPLX (complex numbers)","approach":"Add the positive and negative sequence impedances and fault impedance as specified. Enter −i × √3 × Vf ÷ (Z1 + Z2 + Zf) for the stated b–c fault convention."}],["PEC Voltage Drop (Single-Phase & Three-Phase)",{"canon":"COMP (normal calculation)","casio":"COMP (general calculation)","approach":"Verify the applicable voltage-drop method and units first. Enter 2 × K × I × L ÷ CM or √3 × K × I × L ÷ CM; this approximation is not a general complex impedance calculation."}],["PEC Motor Branch Circuit Conductor & OCPD",{"canon":"COMP (normal calculation)","casio":"COMP (general calculation)","approach":"Look up the correct PEC full-load current and applicable provision first. Only then multiply by the applicable factors; do not treat the result as an automatically approved protective-device rating."}],["PEC Continuous vs. Non-Continuous Load Sizing",{"canon":"COMP (normal calculation)","casio":"COMP (general calculation)","approach":"After checking the applicable rule, enter 1.25 × continuous current + noncontinuous current. Compare with the relevant rating and exceptions manually."}],["Compound Interest & Future/Present Worth",{"canon":"COMP (normal calculation)","casio":"COMP (general calculation)","approach":"Enter P × (1 + i)^n or F ÷ (1 + i)^n. Convert percent to decimal and align rate and period. For continuous compounding use P × e^(r×t)."}],["Uniform Series (Annuity) Present & Future Worth",{"canon":"COMP (normal calculation)","casio":"COMP (general calculation)","approach":"Calculate u = (1+i)^n. Enter A × (u−1) ÷ i for future worth or divide again by u for present worth; at i = 0 use n × A."}],["Straight-Line & Declining Balance Depreciation",{"canon":"COMP (normal calculation)","casio":"COMP (general calculation)","approach":"Enter (first cost − salvage) ÷ years for straight line. For declining balance enter first cost × (1−rate)^year and apply any salvage floor manually."}],["Break-Even Point (Engineering Economy)",{"canon":"COMP (normal calculation)","casio":"COMP (general calculation)","approach":"Enter fixed cost ÷ (unit price − variable cost). Check positive contribution margin; round up if whole units are required."}],["Ideal Gas Law & First Law of Thermodynamics",{"canon":"COMP (normal calculation)","casio":"COMP (general calculation)","approach":"Use absolute pressure, kelvin and compatible gas-constant units. Rearrange PV=mRT for the unknown; compute ΔU=Q−W using the stated sign convention."}],["Polytropic, Isothermal & Adiabatic Processes",{"canon":"COMP (normal calculation)","casio":"COMP (general calculation)","approach":"For isothermal work use P1 × V1 × ln(V2÷V1). For n≠1 use (P2×V2−P1×V1)÷(1−n). Use absolute pressure and compatible units."}],["Carnot Heat Engine & Refrigerator COP",{"canon":"COMP (normal calculation)","casio":"COMP (general calculation)","approach":"Convert both temperatures to kelvin or Rankine. Enter 1−TL÷TH, TL÷(TH−TL) or TH÷(TH−TL) as required; check TH>TL."}],["Fluid Mechanics: Continuity & Bernoulli Equation",{"canon":"COMP (normal calculation)","casio":"COMP (general calculation)","approach":"Compute area × velocity for discharge. Evaluate each Bernoulli head term in consistent units, then isolate the unknown; include losses or equipment head if applicable."}],["Darcy-Weisbach Pipe Head Loss & Reynolds Number",{"canon":"COMP (normal calculation)","casio":"COMP (general calculation)","approach":"Find Re using ρ×v×D÷μ or v×D÷ν. Determine the Darcy friction factor appropriately; enter f×(L÷D)×v²÷(2g)."}],["Strength of Materials: Axial Stress, Strain & Hooke's Law",{"canon":"COMP (normal calculation)","casio":"COMP (general calculation)","approach":"Enter force ÷ area for stress; elongation ÷ original length for strain; or force × length ÷ (area × E). Keep compatible units."}],["Torsion in Circular Shafts & Beam Bending Stress",{"canon":"COMP (normal calculation)","casio":"COMP (general calculation)","approach":"Compute J or I for the actual section first. Enter T×r÷J, T×L÷(J×G), or M×c÷I. Twist is in radians before any conversion."}],["Projectile Motion (Range & Max Height)",{"canon":"COMP (normal calculation)","casio":"COMP (general calculation)","approach":"Set DEG for angles given in degrees. Enter v0²×sin²θ÷(2g), v0²×sin(2θ)÷g or 2v0×sinθ÷g for the stated level-ground assumptions."}],["Work, Kinetic Energy & Impulse-Momentum",{"canon":"COMP (normal calculation)","casio":"COMP (general calculation)","approach":"Use 0.5×m×v², m×g×h or m×(v2−v1)÷Δt, with signed velocities. Check the requested energy, impulse or force units."}],["Chemistry: Molarity, Molality & Dilution",{"canon":"COMP (normal calculation)","casio":"COMP (general calculation)","approach":"Find moles = mass ÷ molar mass. Divide by solution volume in L or solvent mass in kg as appropriate. Use −log10(activity) for pH."}],["BJT Transistor Bias & Current Gain",{"canon":"COMP (normal calculation)","casio":"COMP (general calculation)","approach":"Use the operating-region assumptions first. Calculate IC=β×IB, IE=IC+IB or β=α÷(1−α). Do not assume active-region equations in saturation."}],["Operational Amplifier Gain (Inverting & Non-Inverting)",{"canon":"COMP (normal calculation)","casio":"COMP (general calculation)","approach":"Enter −Rf÷Rin for inverting gain or 1+Rf÷R1 for non-inverting gain. Confirm negative feedback and linear output range manually."}],["Shannon-Hartley Channel Capacity & Decibels",{"canon":"COMP (normal calculation)","casio":"COMP (general calculation)","approach":"Enter B×ln(1+S÷N)÷ln(2). For dB use 10×log(P2÷P1), or 20×log(V2÷V1) under the stated equal-impedance condition."}],["Complex Number Polar & Rectangular Conversion",{"canon":"COMP with Pol/Rec; CPLX for complex arithmetic","casio":"COMP with Pol/Rec; CMPLX for complex arithmetic","approach":"Use Pol(x,y) or Rec(r,θ) where supported, or compute √(x²+y²) and the correct quadrant angle manually. Choose DEG/RAD before conversion."}],["De Moivre's Theorem & Euler's Formula",{"canon":"COMP (normal calculation)","casio":"COMP (general calculation)","approach":"Compute r^n and nθ separately; for roots compute r^(1÷n) and (θ+360k)÷n in DEG or the equivalent radian expression. Enumerate all branches manually."}],["Quadratic Formula & Discriminant",{"canon":"EQN (supported equation type)","casio":"EQN (supported equation type)","approach":"Use EQN polynomial degree 2; enter a,b,c including zero coefficients. Read both roots and substitute them back. Manual fallback: quadratic formula."}],["Arithmetic & Geometric Progressions (AP & GP)",{"canon":"COMP (normal calculation)","casio":"COMP (general calculation)","approach":"Compute the required nth term, then the finite sum. For GP use g1×(1−r^n)÷(1−r), with a separate r=1 case; infinite sum only when |r|<1."}],["Law of Sines, Law of Cosines & Triangle Area",{"canon":"COMP (normal calculation)","casio":"COMP (general calculation)","approach":"Set the specified angle unit. For cosine law enter √(a²+b²−2ab×cos C); for area enter 0.5×a×b×sin C. Check possible SSA ambiguity."}],["Trigonometric Double-Angle & Half-Angle Identities",{"canon":"COMP (normal calculation)","casio":"COMP (general calculation)","approach":"Set the correct angle unit. Evaluate both sides of the identity numerically at permitted angles; for half-angle square-root results determine the sign from the quadrant."}],["Conic Sections: Circle, Parabola, Ellipse & Hyperbola",{"canon":"COMP (normal calculation)","casio":"COMP (general calculation)","approach":"Identify the conic and its axes manually. Compute center, focal distance or eccentricity from the given coefficients; square roots cannot replace completing the square."}],["Distance Between Two Points & Point-to-Line",{"canon":"COMP (normal calculation)","casio":"COMP (general calculation)","approach":"Enter √((x2−x1)²+(y2−y1)²) or |Ax0+By0+C|÷√(A²+B²). Verify the line is nondegenerate."}],["Derivatives of Common Functions & Chain Rule",{"canon":"COMP · numerical d/dx at a specified point; symbolic work by hand","casio":"COMP · numerical d/dx at a specified point; symbolic work by hand","approach":"Derive the derivative symbolically by hand. For a derivative at a specified numerical point, use the numerical differentiation function in COMP; use RAD for ordinary trig derivatives."}],["L'Hôpital's Rule for Indeterminate Limits",{"canon":"Manual method; COMP only for numerical checks","casio":"Manual method; COMP only for numerical checks","approach":"Establish the indeterminate form and hypotheses manually. Numerical evaluation at nearby points can check plausibility but cannot prove a limit."}],["Standard Integration Formulas & Integration by Parts",{"canon":"COMP · numerical definite integral; symbolic work by hand","casio":"COMP · numerical definite integral; symbolic work by hand","approach":"Derive indefinite integrals and constants manually. For a finite definite integral, use numerical integration in COMP; set RAD for trig functions and check singularities."}],["First-Order Linear Differential Equation",{"canon":"Manual derivation; COMP for numerical definite integral only","casio":"Manual derivation; COMP for numerical definite integral only","approach":"Find the integrating factor and solve symbolically by hand. Use numerical integration only to evaluate well-defined finite integrals, not to generate the general ODE solution."}],["Second-Order Homogeneous Linear ODE (Constant Coeff.)",{"canon":"EQN (supported equation type)","casio":"EQN (supported equation type)","approach":"Use EQN polynomial degree 2 for the characteristic roots a,b,c. Then construct the real, repeated-root or complex-root solution manually and apply initial conditions."}],["Laplace Transform Table (Board Exam Essentials)",{"canon":"Manual method; COMP only for numerical checks","casio":"Manual method; COMP only for numerical checks","approach":"Choose the transform pair and perform shifts or partial fractions manually. COMP can evaluate the resulting expression for a specified s; it cannot return a symbolic Laplace transform."}],["Vector Dot Product & Cross Product",{"canon":"VCTR (vector mode) or COMP for components","casio":"VCT (vector mode) or COMP for components","approach":"Use vector mode for real vectors of supported dimension, or compute component products manually. Check dot versus cross product and direction."}],["Matrices: 2×2 Determinant, Inverse & Cramer's Rule",{"canon":"MATX (matrix mode) or COMP for components","casio":"MAT (matrix mode) or COMP for components","approach":"Use matrix mode to enter a supported square matrix and compute determinant or inverse, or use ad−bc and Cramer's rule manually. Check for singularity."}],["Permutations, Combinations & Binomial Probability",{"canon":"COMP (normal calculation)","casio":"COMP (general calculation)","approach":"Use nPr or nCr as appropriate for integer n,r, then multiply nCr(n,k) × p^k × (1−p)^(n−k) for binomial probability."}],["Normal Distribution Z-Score & Sample Variance",{"canon":"STAT · one-variable statistics","casio":"SD · standard-deviation mode","approach":"For data, select one-variable statistics and enter the observations. Read sample standard deviation s (square it for variance) or population σ as required. Compute Z in COMP; use the correct normal table for probability if needed."}],["Luminous flux and solid angle",{"canon":"COMP (normal calculation)","casio":"COMP (general calculation)","approach":"Substitute consistent numerical values into the applicable formula. Existing worked input: 628 ÷ (4 × π) ≈ 49.97 cd"}],["Luminous efficacy",{"canon":"COMP (normal calculation)","casio":"COMP (general calculation)","approach":"Substitute consistent numerical values into the applicable formula. Existing worked input: 87.5 × 4 × π ÷ 150 = 7.33 lm/W"}],["Illuminance and unit conversion",{"canon":"COMP (normal calculation)","casio":"COMP (general calculation)","approach":"Substitute consistent numerical values into the applicable formula. Existing worked input: 1662 ÷ 10.7639 = 154.41 fc"}],["Vertical surface illuminance",{"canon":"COMP (normal calculation)","casio":"COMP (general calculation)","approach":"Substitute consistent numerical values into the applicable formula. Existing worked input: 100 × 3 ÷ (√(2²+3²))³ = 6.40 lx"}],["Lamp displacement for changed illumination",{"canon":"COMP (normal calculation)","casio":"COMP (general calculation)","approach":"Substitute consistent numerical values into the applicable formula. Existing worked input: 70 − 70 ÷ √2 = 20.50 cm"}],["Equal illuminance between two sources",{"canon":"COMP (normal calculation)","casio":"COMP (general calculation)","approach":"Substitute consistent numerical values into the applicable formula. Existing worked input: 10 × √20 ÷ (√20 + √40) = 4.142 m"}],["Floodlighting lumen estimate",{"canon":"COMP (normal calculation)","casio":"COMP (general calculation)","approach":"Substitute consistent numerical values into the applicable formula. Existing worked input: 75 × 42 × 16 × 1.2 ÷ (20 × 1000 × 0.4 × 0.77) = 9.818 → 10 luminaires"}],["Cavity ratio and mounting height",{"canon":"COMP (normal calculation)","casio":"COMP (general calculation)","approach":"Substitute consistent numerical values into the applicable formula. Existing worked input: 5 × 0.75 × (8+6) ÷ (8×6) = 1.09375"}],["Spacing and maintenance factors",{"canon":"COMP (normal calculation)","casio":"COMP (general calculation)","approach":"Substitute consistent numerical values into the applicable formula. Existing worked input: 0.9 × 0.95 × 0.95 × 1 = 0.81225"}],["Grouped demand and current",{"canon":"COMP (normal calculation)","casio":"COMP (general calculation)","approach":"Substitute consistent numerical values into the applicable formula. Existing worked input: (2×3000×0.75+2×4000×0.65) ÷ 230 = 42.17 A at unity PF"}],["Corrected conductor ampacity",{"canon":"COMP (normal calculation)","casio":"COMP (general calculation)","approach":"Substitute consistent numerical values into the applicable formula. Existing worked input: 30 × 0.80 × 0.82 = 19.68 A"}],["Bundled conductor equivalent GMR",{"canon":"COMP (normal calculation)","casio":"COMP (general calculation)","approach":"Substitute consistent numerical values into the applicable formula. Existing worked input: √(0.01 × 0.4) = 0.06325 m"}],["Line inductance and reactance",{"canon":"COMP (normal calculation)","casio":"COMP (general calculation)","approach":"Substitute consistent numerical values into the applicable formula. Existing worked input: 2E−7 × ln(4/0.01) = 1.1983 µH/m"}],["Travelling wave reflection",{"canon":"COMP (normal calculation)","casio":"COMP (general calculation)","approach":"Substitute consistent numerical values into the applicable formula. Existing worked input: (100−400) ÷ (100+400) = −0.6"}],["Underground cable insulation and capacitance",{"canon":"COMP (normal calculation)","casio":"COMP (general calculation)","approach":"Substitute consistent numerical values into the applicable formula. Existing worked input: 2 × π × 8.854E−12 × 3 ÷ ln(2) = 2.408E−10 F/m"}],["Level-support sag and tension",{"canon":"COMP (normal calculation)","casio":"COMP (general calculation)","approach":"Substitute consistent numerical values into the applicable formula. Existing worked input: 10 × 100² ÷ (8 × 10000) = 1.25 m"}],["Exact catenary sag and length",{"canon":"COMP (normal calculation)","casio":"COMP (general calculation)","approach":"Substitute consistent numerical values into the applicable formula. Existing worked input: 10000 ÷ 10 × (cosh(10×100÷20000)−1) = 1.2503 m"}],["Transmission voltage regulation and efficiency",{"canon":"COMP (normal calculation)","casio":"COMP (general calculation)","approach":"Substitute consistent numerical values into the applicable formula. Existing worked input: (110−100) ÷ 100 × 100 = 10%"}],["Capacity, utilization and plant use factors",{"canon":"COMP (normal calculation)","casio":"COMP (general calculation)","approach":"Substitute consistent numerical values into the applicable formula. Existing worked input: 1200 ÷ (100 × 24) = 0.5"}],["Hydroelectric power",{"canon":"COMP (normal calculation)","casio":"COMP (general calculation)","approach":"Substitute consistent numerical values into the applicable formula. Existing worked input: 1000 × 9.81 × 2 × 10 × 0.8 = 156960 W"}],["Thermal efficiency and heat rate",{"canon":"COMP (normal calculation)","casio":"COMP (general calculation)","approach":"Substitute consistent numerical values into the applicable formula. Existing worked input: 3600 ÷ 0.4 = 9000 kJ/kWh"}],["Two-part and three-part tariffs",{"canon":"COMP (normal calculation)","casio":"COMP (general calculation)","approach":"Substitute consistent numerical values into the applicable formula. Existing worked input: 100 + 50×20 + 8×300 = 3500"}],["Conductor resistance and temperature",{"canon":"COMP (normal calculation)","casio":"COMP (general calculation)","approach":"Substitute consistent numerical values into the applicable formula. Existing worked input: 10 × (1+0.004×30) = 11.2 Ω"}],["Series and parallel resistance",{"canon":"COMP (normal calculation)","casio":"COMP (general calculation)","approach":"Substitute consistent numerical values into the applicable formula. Existing worked input: 1 ÷ (1÷6+1÷3) = 2 Ω"}],["Joule heating and electrolysis",{"canon":"COMP (normal calculation)","casio":"COMP (general calculation)","approach":"Substitute consistent numerical values into the applicable formula. Existing worked input: 2² × 5 × 60 = 1200 J"}],["Coulomb force and electric potential",{"canon":"COMP (normal calculation)","casio":"COMP (general calculation)","approach":"Substitute consistent numerical values into the applicable formula. Existing worked input: 9E9 × 1E−6 × 2E−6 ÷ 0.1² = 1.8 N"}],["Capacitance geometry",{"canon":"COMP (normal calculation)","casio":"COMP (general calculation)","approach":"Substitute consistent numerical values into the applicable formula. Existing worked input: 8.854E−12 × 0.02 ÷ 0.001 = 177.08 pF"}],["Layered dielectric capacitor",{"canon":"COMP (normal calculation)","casio":"COMP (general calculation)","approach":"Substitute consistent numerical values into the applicable formula. Existing worked input: 8.854E−12 × 0.01 ÷ (0.001/2+0.001/4) = 118.05 pF"}],["Capacitor combinations and pressure",{"canon":"COMP (normal calculation)","casio":"COMP (general calculation)","approach":"Substitute consistent numerical values into the applicable formula. Existing worked input: 1 ÷ (1÷6+1÷3) = 2 µF for series"}],["Series RLC transient damping",{"canon":"COMP (normal calculation)","casio":"COMP (general calculation)","approach":"Compute α=R÷(2L) and ω0=1÷√(LC) first. Compare them to classify damping; calculate the appropriate real or complex roots and derive the response manually."}],["Waveform RMS and average",{"canon":"COMP · numerical definite integral; symbolic work by hand","casio":"COMP · numerical definite integral; symbolic work by hand","approach":"For a sinusoidal peak value, enter peak÷√2 for RMS. For non-sinusoidal periodic waveforms derive the mean-square integral or use numerical integration in COMP over one period; take its square root."}],["Harmonic RMS and real power",{"canon":"COMP (normal calculation)","casio":"COMP (general calculation)","approach":"Substitute consistent numerical values into the applicable formula. Existing worked input: √(10²+30²+40²) = 50.99 V"}],["Parallel resonance quality factor",{"canon":"COMP (normal calculation)","casio":"COMP (general calculation)","approach":"Substitute consistent numerical values into the applicable formula. Existing worked input: 1000 × √(1E−6/0.01) = 10"}],["Complex AC power",{"canon":"COMP for real values; CPLX for complex values","casio":"COMP for real values; CMPLX for complex values","approach":"For real power, enter V×I×cos θ with RMS values and correct angle unit. For complex power enter V×conj(I) using complex mode; determine the sign of Q from the phasor convention."}],["Alternator winding factors and generated EMF",{"canon":"COMP (normal calculation)","casio":"COMP (general calculation)","approach":"Substitute consistent numerical values into the applicable formula. Existing worked input: 4.44 × 60 × 0.02 × 100 × 0.95 × 0.96 = 485.91 V"}],["Synchronous impedance test",{"canon":"COMP (normal calculation)","casio":"COMP (general calculation)","approach":"Substitute consistent numerical values into the applicable formula. Existing worked input: √((120÷10)²−2²) = 11.83 Ω"}],["Wye-delta starting ratios",{"canon":"COMP (normal calculation)","casio":"COMP (general calculation)","approach":"Substitute consistent numerical values into the applicable formula. Existing worked input: 90 ÷ 3 = 30 A starting line current"}],["Blocked-rotor equivalent impedance",{"canon":"COMP (normal calculation)","casio":"COMP (general calculation)","approach":"Substitute consistent numerical values into the applicable formula. Existing worked input: 900 ÷ (3×10²) = 3 Ω"}],["DC motor speed and torque",{"canon":"COMP (normal calculation)","casio":"COMP (general calculation)","approach":"Substitute consistent numerical values into the applicable formula. Existing worked input: 4 × 400 × 0.02 × 10 ÷ (2×π×4) = 12.73 N·m"}],["Armature winding paths and current",{"canon":"COMP (normal calculation)","casio":"COMP (general calculation)","approach":"Substitute consistent numerical values into the applicable formula. Existing worked input: 40 ÷ 4 = 10 A per path"}],["Hysteresis and eddy current loss scaling",{"canon":"COMP (normal calculation)","casio":"COMP (general calculation)","approach":"Apply the stated loss-scaling model and fixed-flux assumptions. Compute frequency ratios and raise them to the applicable exponent; do not extrapolate beyond the stated model."}],["Magnetic force and coil torque",{"canon":"COMP (normal calculation)","casio":"COMP (general calculation)","approach":"Substitute consistent numerical values into the applicable formula. Existing worked input: 0.5 × 4 × 0.2 = 0.4 N at 90°"}],["Magnetic field of wire, coil and solenoid",{"canon":"COMP (normal calculation)","casio":"COMP (general calculation)","approach":"Use μ0=4×π×10^(−7) in SI and select the correct field expression for a wire, circular coil or solenoid. Evaluate only after checking geometry."}],["Toroid and parallel conductor force",{"canon":"COMP (normal calculation)","casio":"COMP (general calculation)","approach":"Substitute consistent numerical values into the applicable formula. Existing worked input: 2E−7 × 10 × 20 ÷ 0.1 = 0.0004 N/m"}],["Faraday induction and motional EMF",{"canon":"COMP (normal calculation)","casio":"COMP (general calculation)","approach":"Substitute consistent numerical values into the applicable formula. Existing worked input: 200 × 0.003 ÷ 0.1 = 6 V magnitude"}],["Mutual and coupled inductance",{"canon":"COMP (normal calculation)","casio":"COMP (general calculation)","approach":"Substitute consistent numerical values into the applicable formula. Existing worked input: 0.5 × √(4×9) = 3 mH if L values in mH"}],["Gauss law and electric field",{"canon":"COMP (normal calculation)","casio":"COMP (general calculation)","approach":"Substitute consistent numerical values into the applicable formula. Existing worked input: 1E−9 ÷ (2×π×8.854E−12×0.1) = 179.75 V/m"}],["Potential gradient and Poisson equation",{"canon":"COMP · numerical d/dx at a specified point; symbolic work by hand","casio":"COMP · numerical d/dx at a specified point; symbolic work by hand","approach":"Derive the negative spatial gradient symbolically. For a scalar function of one variable, numerical differentiation at a specified point can check the result; use manual partial derivatives for a field."}],["Maxwell field equations",{"canon":"Manual method; COMP only for numerical checks","casio":"Manual method; COMP only for numerical checks","approach":"Choose the applicable Maxwell equation and derive the divergence, curl or integral manually. A calculator can evaluate numerical components, not perform symbolic field analysis."}],["Wave propagation and skin depth",{"canon":"COMP (normal calculation)","casio":"COMP (general calculation)","approach":"Substitute consistent numerical values into the applicable formula. Existing worked input: For beta=20 rad/m, λ=2π÷20=0.3142 m"}],["Hermetic motor-compressor disconnect",{"canon":"COMP (normal calculation)","casio":"COMP (general calculation)","approach":"After checking the applicable PEC provision, select the controlling current and enter 1.15×that current for the stated classroom case. Verify switch ratings and exceptions manually."}],["Multiple motor feeder minimum ampacity",{"canon":"COMP (normal calculation)","casio":"COMP (general calculation)","approach":"Identify the largest motor current and sum the other applicable loads. Enter 1.25×largest + sum of others for the stated classroom method; verify nonmotor loads and exceptions."}],["Multiple motor feeder non-time-delay fuse study method",{"canon":"COMP (normal calculation)","casio":"COMP (general calculation)","approach":"Determine the permitted branch protective-device rating from the applicable code first. Add the other motor currents. Do not substitute a fixed multiplier unless the stated classroom assumptions justify it."}],["Generator conductor minimum ampacity",{"canon":"COMP (normal calculation)","casio":"COMP (general calculation)","approach":"For the stated classroom rule enter 1.15×nameplate current. Confirm the applicable conductor location and whether an exception applies before selecting a conductor."}],["Supervised transformer protection classroom case",{"canon":"COMP (normal calculation)","casio":"COMP (general calculation)","approach":"Compute primary and secondary currents as VA÷(√3×line voltage). Apply the specified classroom factors only after checking the exact PEC table conditions; select actual ratings manually."}],["Capacitor circuit conductor minimum ampacity",{"canon":"COMP (normal calculation)","casio":"COMP (general calculation)","approach":"For the stated classroom rule enter 1.35×rated capacitor current. Check the motor-terminal condition and other relevant provisions before selecting conductors."}],["Solar photovoltaic conductor sizing study rule",{"canon":"COMP (normal calculation)","casio":"COMP (general calculation)","approach":"Compute the maximum circuit current per the applicable provision first. Evaluate 1.25×computed current and the corrected ampacity requirement separately; select the more restrictive verified result."}],["Boiler horsepower and evaporation equivalent",{"canon":"COMP (normal calculation)","casio":"COMP (general calculation)","approach":"Convert mass flow to kg/s and multiply by enthalpy rise in kJ/kg for thermal kW. Divide by 9.81 for approximate boiler horsepower; do not use mechanical horsepower conversion."}]]);
    function veFormulaCalculatorHtml(item) {
      const guide = VE_FORMULA_CALCULATOR_GUIDES.get(item.title) || {
        canon:'COMP for real arithmetic; CPLX only when complex arithmetic is required',
        casio:'COMP for real arithmetic; CMPLX only when complex arithmetic is required',
        approach:'Choose the applicable formula and convert units first. Enter the substituted numerical expression with parentheses. If the task requires symbolic derivation or code-table selection, perform that step manually. No specialized shortcut is verified for this entry.'
      };
      return '<details class="rounded-lg border border-emerald-400/30 bg-[#0A192F] p-2 text-[11px] text-slate-200"><summary class="cursor-pointer font-bold text-emerald-300">How to approach</summary><p class="mt-1 leading-relaxed">'+escapeHtml(guide.approach)+'</p></details>';
    }

    function veCompactFormulaReference(item) {
      const labels={"equation-crosschecked":"Equations cross-checked","partial-source-check":"Partial source check","pec-secondary-crosscheck":"PEC secondary source · official check pending","external-check-pending":"Source check pending"};
      const evidence=String(item.formulaEvidence||'').trim();
      let evidenceHtml='';
      if(evidence){
        try{const url=new URL(evidence);if(url.protocol==='https:'||url.protocol==='http:')evidenceHtml='<a class="text-sky-300 underline break-words" href="'+escapeHtml(url.href)+'" target="_blank" rel="noopener noreferrer">Open source · '+escapeHtml(url.hostname)+'</a>';}catch{}
        if(!evidenceHtml)evidenceHtml='<p class="break-words">'+escapeHtml(evidence)+'</p>';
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
      const enh = getFormulaEnhancement(item);
      const shortcutText = item.shortcut || enh.shortcut || '';
      const shortcutNote = item.shortcutNote || enh.shortcutNote || '';
      const practiceQ = item.practiceQ || enh.practiceQ || '';
      const howToUse = item.howToUse || enh.howToUse || '';
      const supportedCalc = item.calc && !/^(?:n\/a|none)$/i.test(item.calc) ? String(item.calc) : '';
      const applicability = veFormulaConditionText(item,item.condition || item.note || '');
      const practiceLink = includePractice && item.type==='FORMULA' ? '<button type="button" class="text-sky-300 text-xs font-bold" data-ve-formula-title="'+escapeHtml(item.title)+'" onclick="veOpenFormulaPractice(this.dataset.veFormulaTitle)">Find related practice →</button>' : '';

      return `
        ${applicability ? '<details class="rounded-lg border border-slate-700 p-2 text-[11px] text-slate-300"><summary class="cursor-pointer text-amber-300">Applicability & limitations</summary><p class="mt-1">'+escapeHtml(applicability)+'</p></details>' : ''}
        ${item.type === 'FORMULA' ? veFormulaCalculatorHtml(item) : (supportedCalc ? '<details class="rounded-lg border border-slate-700 p-2 text-[11px] text-slate-300"><summary class="cursor-pointer text-amber-300">Calculator method</summary><p class="mt-1">'+escapeHtml(supportedCalc)+'</p><p class="mt-1">Use Canon F-789SGA or Casio fx-570MS; verify the mode and input before relying on the result.</p></details>' : '')}
        ${practiceLink}
        ${shortcutText ? `
        <div class="bg-[#0A192F] border border-emerald-400/35 rounded-xl p-2.5 space-y-1">
          <div class="flex items-center justify-between gap-2">
            <span class="text-[10px] font-heading font-bold uppercase tracking-wider text-emerald-400">⚡ Shortcut Formula</span>
            <span class="text-[9px] font-mono-code text-emerald-300">Board Time-Saver</span>
          </div>
          <div class="math-sheet-box ve-centered-formula text-xs">${formatSolutionText(shortcutText)}</div>
          ${shortcutNote ? `<div class="ve-vault-study-copy text-[11px] text-emerald-200/90 leading-relaxed">${formatSolutionText(shortcutNote)}</div>` : ''}
        </div>` : ''}

        ${includePractice && (practiceQ || howToUse) ? `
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
        btn.disabled = false;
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
        }
      });

      const openBtn = document.getElementById('open-selected-exercise-btn');
      if (openBtn) {
        if (!selectedGateSubject) {
          openBtn.disabled = true;
          openBtn.className = 'w-full py-3 rounded-xl bg-[#0A192F] border border-[#1E3A5F] text-slate-500 font-heading font-extrabold text-xs uppercase tracking-wide transition cursor-not-allowed';
          openBtn.textContent = 'Select a subject to start';
        } else {
          openBtn.disabled = false;
          openBtn.className = 'w-full py-3 rounded-xl bg-gradient-to-r from-amber-400 to-orange-500 hover:from-amber-300 hover:to-orange-400 text-slate-950 font-heading font-extrabold text-xs uppercase tracking-wide shadow-lg transition cursor-pointer';
          const labelMap = { ESAS: 'ESAS & PEC', MATH: 'Mathematics', EE: 'EE Prof' };
          openBtn.textContent = `Start ${labelMap[selectedGateSubject]} · ${veQuizModeLabel(selectedQuizMode)} →`;
        }
      }
    }

    function previewGateSubject(subj) {
      syncGatePickerUI(subj);
    }

    function syncExerciseGateVisibility(user) {
      const gateEl = document.getElementById('exercise-level-gate');
      const headerEl = document.getElementById('exercise-deck-header-card');
      const listEl = document.getElementById('exercise-questions-list');
      if (!gateEl || !headerEl || !listEl) return;

      const chosenSubj = normalizeSubject(user?.dailySubject || activeExerciseSubject);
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

      const subjChanged = chosen !== normalizeSubject(user.dailyItems?.[0]?.subject || user.dailySubject);
      const modeChanged = selectedQuizMode !== veDeckMode(user.dailyItems);
      if ((subjChanged || modeChanged) && !veConfirmQuizChange(user)) return;
      activeExerciseSubject = chosen;
      exerciseDeckOpened = true;
      const updated = await ensureExerciseQuizSet(user, subjChanged || modeChanged, selectedQuizMode);
      renderExerciseQuestions(updated);
    }

    async function setExerciseSubject(subj) {
      const user = getActiveUser();
      const nextSubj = normalizeSubject(subj);
      if (!nextSubj) return;
      const prevSubj = normalizeSubject(user?.dailySubject || activeExerciseSubject);

      if (!user) return;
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
        const state=raw?JSON.parse(raw):null;return state&&veDeckExpired(state.dailyItems)?null:state;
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
        body.textContent = "PRIVACY NOTICE — Philippine Data Privacy Act of 2012 (RA 10173)\n\n1. Information processed. VoltEdge REE processes account details (name, email and target examination when provided), saved worked guides, custom formulas, quiz answers, mistake history, review progress and readiness estimates. Typed questions, uploaded photos and technical usage information may also be processed when you use the service.\n\n2. Purpose. Information is used to operate accounts, solve study questions, save learning records, personalize review recommendations, maintain service reliability, prevent abuse and respond to support requests. Scan permission. Before submitting a photo or typed question, you will be asked to authorize processing for the requested study assistance, including related OCR, calculations and retries. You may cancel without submitting. This permission does not authorize VoltEdge to use your submission for shared model training or shared Vault content. Saving a question and solution to your private Worked Guides is a separate action. Third-party provider data use and retention terms must be reviewed separately; do not submit confidential or unnecessary personal data. Readiness estimates are educational indicators, not official examination results or eligibility decisions.\n\n3. Service providers. Supabase supports authentication and database storage; Vercel hosts the application and its processing endpoint. When external AI processing is needed, submitted questions, images or extracted text may be sent to AI service providers to generate study assistance. These services may process information outside the Philippines. Do not upload IDs, passwords, personal records, confidential examinations or material containing unnecessary personal information. Provider logging and retention may differ from VoltEdge's own storage.\n\n4. Retention. Account and saved learning records are generally kept while the account remains active. Information should be retained only as necessary for the stated purposes, security, dispute resolution or legal obligations. Some review history and preferences are also stored in your browser. Exact server-log, backup and external AI-provider retention periods have not yet been confirmed during beta; contact us for current information. Clearing browser storage does not delete server records.\n\n5. Security. VoltEdge uses account authentication and intends to restrict private records to their respective account owners. No online service can guarantee absolute security. Do not share your login credentials; report suspected unauthorized access promptly. Database access controls are subject to ongoing testing.\n\n6. Your rights. Subject to applicable law, you may request information about processing, access, correction, erasure or blocking, object to processing, request data portability where applicable, and seek remedies or lodge a complaint with the National Privacy Commission (privacy.gov.ph).\n\n7. Requests and contact. For privacy inquiries, account deletion or correction, email voltedgeree11@gmail.com with the subject Privacy Request. Use your registered email where possible. Identity verification may be necessary. We will assess and respond in accordance with applicable law. Do not send your password.\n\n8. Updates. This notice may be revised as the beta evolves. Material changes should be communicated through the website.";
      } else {
        title.textContent = 'Terms of Use';
        body.textContent = "TERMS OF USE — VOLTEDGE REE\n\n1. Educational purpose. VoltEdge REE is an independent study aid for Electrical Engineering students and REE licensure candidates. It is not affiliated with or endorsed by PRC or any review center. It does not guarantee examination results or replace professional engineering advice. AI-assisted tools are supplementary; students are encouraged to solve problems independently, understand concepts and verify solutions.\n\n2. AI accuracy. AI answers, formulas, calculator instructions and readiness estimates may contain errors. Verify them against authoritative references and the original problem statement.\n\n3. Acceptable use. Upload only material you are authorized to use. Do not upload confidential examination materials, unauthorized copyrighted content, sensitive personal records or other people's personal data without a lawful basis. Do not misuse accounts, attempt unauthorized access or circumvent service limits.\n\n4. Free public beta. Access is subject to usage limits, service availability and changes during testing.\n\n5. Privacy and personal data. The Privacy Notice below describes the information processed, its purposes, external AI processing, retention, security and your rights under RA 10173. Acknowledging these terms does not waive statutory privacy rights or substitute for any consent separately required by law. The Scan permission is purpose-specific. It grants no ownership of submitted materials or license for unrelated reuse. Only upload material you have the rights and permissions to use.\n\nPRIVACY NOTICE — Philippine Data Privacy Act of 2012 (RA 10173)\n\n1. Information processed. VoltEdge REE processes account details (name, email and target examination when provided), saved worked guides, custom formulas, quiz answers, mistake history, review progress and readiness estimates. Typed questions, uploaded photos and technical usage information may also be processed when you use the service.\n\n2. Purpose. Information is used to operate accounts, solve study questions, save learning records, personalize review recommendations, maintain service reliability, prevent abuse and respond to support requests. Scan permission. Before submitting a photo or typed question, you will be asked to authorize processing for the requested study assistance, including related OCR, calculations and retries. You may cancel without submitting. This permission does not authorize VoltEdge to use your submission for shared model training or shared Vault content. Saving a question and solution to your private Worked Guides is a separate action. Third-party provider data use and retention terms must be reviewed separately; do not submit confidential or unnecessary personal data. Readiness estimates are educational indicators, not official examination results or eligibility decisions.\n\n3. Service providers. Supabase supports authentication and database storage; Vercel hosts the application and its processing endpoint. When external AI processing is needed, submitted questions, images or extracted text may be sent to AI service providers to generate study assistance. These services may process information outside the Philippines. Do not upload IDs, passwords, personal records, confidential examinations or material containing unnecessary personal information. Provider logging and retention may differ from VoltEdge's own storage.\n\n4. Retention. Account and saved learning records are generally kept while the account remains active. Information should be retained only as necessary for the stated purposes, security, dispute resolution or legal obligations. Some review history and preferences are also stored in your browser. Exact server-log, backup and external AI-provider retention periods have not yet been confirmed during beta; contact us for current information. Clearing browser storage does not delete server records.\n\n5. Security. VoltEdge uses account authentication and intends to restrict private records to their respective account owners. No online service can guarantee absolute security. Do not share your login credentials; report suspected unauthorized access promptly. Database access controls are subject to ongoing testing.\n\n6. Your rights. Subject to applicable law, you may request information about processing, access, correction, erasure or blocking, object to processing, request data portability where applicable, and seek remedies or lodge a complaint with the National Privacy Commission (privacy.gov.ph).\n\n7. Requests and contact. For privacy inquiries, account deletion or correction, email voltedgeree11@gmail.com with the subject Privacy Request. Use your registered email where possible. Identity verification may be necessary. We will assess and respond in accordance with applicable law. Do not send your password.\n\n8. Updates. This notice may be revised as the beta evolves. Material changes should be communicated through the website.";
      }
      if(type==='privacy'&&veV3PreviewRequested()&&currentAuthUser?.id){
        body.textContent=body.textContent.replace('Before submitting a photo or typed question, you will be asked to authorize processing for the requested study assistance, including related OCR, calculations and retries. You may cancel without submitting.','Before your first Scan V3 submission, you will be asked to authorize processing for future submissions on your account, including related OCR, calculations and retries. You may cancel without submitting, withdraw below or review a revised notice when needed. Other scan versions request permission per action.');
        const withdraw=document.createElement('button');withdraw.type='button';withdraw.textContent='Withdraw Scan V3 permission';withdraw.className='mt-4 px-3 py-2 rounded-lg border border-slate-500 text-sm';withdraw.addEventListener('click',veWithdrawV3ScanPermission);body.append(document.createElement('br'),withdraw);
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
      if (prevPct != null && pct - prevPct >= 5) {
        return { label: 'IMPROVING ↑', badgeClass: 'text-emerald-300' };
      }
      if (pct < 50) {
        return { label: 'NEEDS FOCUS (<50%)', badgeClass: 'text-rose-400' };
      }
      if (pct < 70) {
        return { label: 'ON TRACK (MID)', badgeClass: 'text-amber-300' };
      }
      return { label: 'BOARD PACE (70%+)', badgeClass: 'text-emerald-400' };
    }

    function veEvaluatedAnswers(user){return Object.fromEntries(Object.entries(user?.dailyAnswers||{}).filter(([id,a])=>a?.evaluatedSet===true&&typeof a.pickedCorrect==='boolean'));}
    function veCompletedStats(user){const stats={MATH:{attempts:0,correct:0},ESAS:{attempts:0,correct:0},EE:{attempts:0,correct:0}};for(const a of Object.values(veEvaluatedAnswers(user))){if(stats[a.subject]){stats[a.subject].attempts++;if(a.pickedCorrect)stats[a.subject].correct++;}}return stats;}
    function veDeckExpired(items){if(!Array.isArray(items)||!items.length)return false;const m=String(items[0].id||'').match(/__(\d{13})_[a-z0-9]+$/);return !m||Date.now()-Number(m[1])>=86400000;}
    function veExpireDeck(user){if(!user||!veDeckExpired(user.dailyItems))return false;user.dailyItems=[];user.dailyQuestionIds=[];user.dailyReviewedIds=[];exerciseDeckOpened=false;Object.keys(exerciseSessionChoicesCache).forEach(k=>delete exerciseSessionChoicesCache[k]);return true;}
    function computeAnalyticsBreakdown(user) {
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


    let veCoachSession=null;
    function veCoachLatest(user){
      const latest=new Map();
      for(const r of veReadHistory(user,'coach')){
        if(!r?.itemId||typeof r.correct!=='boolean')continue;
        const key=String(r.itemId),old=latest.get(key);
        if(!old||String(r.at||'')>String(old.at||''))latest.set(key,r);
      }
      return latest;
    }
    function veCoachTopics(user) {
      const key=(subject,topic)=>subject+'|'+veCoachTopicName({topic}).toLowerCase();
      const topics=new Map();
      for(const t of Object.values(computeAnalyticsBreakdown(user).byTopic)){
        const n=t.FORMULA.attempts+t.THEORY.attempts,k=t.FORMULA.correct+t.THEORY.correct;
        if(!n)continue;
        topics.set(key(t.subject,t.topic),{topic:t.topic,subject:t.subject,n,k,theory:t.THEORY.attempts>=t.FORMULA.attempts,pN:0,pK:0});
      }
      const bank=new Map(Object.entries(EXERCISE_QUESTION_BANK).flatMap(([subject,items])=>items.map(q=>[String(q.id),{...q,subject:q.subject||subject}])));
      for(const [id,r] of veCoachLatest(user)){
        if(r.hints>0)continue;
        const q=bank.get(id),subject=r.subject||q?.subject,topic=r.topic||q?.topic;
        if(!topic||!['EE','ESAS','MATH'].includes(subject))continue;
        const idKey=key(subject,topic);
        if(!topics.has(idKey))topics.set(idKey,{topic,subject,n:0,k:0,theory:(r.itemType||q?.itemType)==='THEORY',pN:0,pK:0});
        const t=topics.get(idKey);t.pN++;if(r.correct)t.pK++;
      }
      const score=t=>t.n?(t.pN>=3?0.7*t.k/t.n+0.3*t.pK/t.pN:t.k/t.n):t.pN?t.pK/t.pN:1;
      return [...topics.values()].sort((a,b)=>Number(b.n>=10)-Number(a.n>=10)||score(a)-score(b)||b.n-a.n||b.pN-a.pN);
    }
    function veCoachTopicName(t){return String(t?.topic||'').replace(/^\[[^•]+•\s*/,'').replace(/\]$/,'').trim();}
    function veCoachRender(user) {
      const root=document.getElementById('ve-coach-topics'),plan=document.getElementById('ve-coach-plan');if(!root||!plan)return;
      const topics=veCoachTopics(user).slice(0,3);root.replaceChildren();
      plan.textContent=topics[0]?.n>=10?'Today: review your priority topic, then practice up to 10 questions.':topics.length?'Preliminary results: practice the suggested topic. At least 10 recorded quiz attempts are required before identifying a measured weakness.':'Start baseline practice. Answer at least 10 recorded quiz questions per topic to measure weak areas.';
      for(const t of topics){
        const row=document.createElement('div');row.className='rounded-lg border border-[#1E3A5F] p-2 space-y-1';
        const p=document.createElement('p');p.className='text-xs text-slate-200 font-semibold';p.textContent=t.topic+(t.n?' · Quiz '+Math.round(t.k/t.n*100)+'% ('+t.n+' attempts)':' · Practice only');row.append(p);
        const track=document.createElement('div');track.className='h-1.5 rounded-full bg-slate-700 overflow-hidden';const fill=document.createElement('div');fill.className='h-full rounded-full bg-amber-400';fill.style.width=Math.round((t.n?t.k/t.n:t.pN?t.pK/t.pN:0)*100)+'%';track.append(fill);row.append(track);
        const note=document.createElement('p');note.className='text-[10px] text-slate-400';note.textContent=t.n<10?'Preliminary · '+t.n+' of 10 evaluated quiz attempts':'Measured topic · '+t.n+' evaluated quiz attempts';row.append(note);if(t.pN){const practice=document.createElement('p');practice.className='text-[10px] text-cyan-300';practice.textContent='Coach practice: '+t.pK+'/'+t.pN+' correct · latest unassisted answer per question';row.append(practice);}root.append(row);
      }
      if(veCoachSession?.owner!==user.id){veCoachSession=null;document.getElementById('ve-coach-practice').classList.add('hidden');}
    }
    function veCoachFormula(){
      const u=getActiveUser();if(!u)return;const t=veCoachTopics(u)[0];const topic=veCoachTopicName(t);
      const candidates=[topic,...topic.split(/\s*&\s*|\s*\/\s*/)].filter(Boolean);
      const modes=t?.theory?['THEORY','FORMULA']:['FORMULA','THEORY'];let match=null;
      for(const mode of modes){for(const query of candidates){const matches=vaultData.filter(x=>x.cat===t?.subject&&(x.type||(isApplicableField(x.formula)?'FORMULA':'THEORY'))===mode&&veVaultSearchScore(x,query)>0);const item=matches.find(x=>!veLabsFormulaItems.has(x))||matches.find(x=>veCanUsePrivateFormulas());if(item){match={mode:veLabsFormulaItems.has(item)?'LABS':mode,query};break;}}if(match)break;}
      switchTab('vault');veVaultView(match?.mode||modes[0]);setVaultCategory(t?.subject||'ALL');
      document.getElementById('vault-topic').value='';document.getElementById('vault-search').value=match?.query||'';filterVault();
      if(t&&!match)showToast('No exact topic guide found. Showing the subject library instead.');
    }
    function veCoachStart(){
      const u=getActiveUser();if(!u)return;
      const t=veCoachTopics(u)[0],misses=new Set([...Object.values(u.dailyAnswers||{}).filter(a=>a?.pickedCorrect===false),...veReadHistory(u,'mistake')].map(a=>a.originalItemId).filter(Boolean));
      for(const [id,r] of veCoachLatest(u)){if(r.correct&&!(r.hints>0))misses.delete(id);else if(!r.correct)misses.add(id);}
      const pool=Object.entries(EXERCISE_QUESTION_BANK).flatMap(([subject,bank])=>bank.map(x=>({...x,subject:x.subject||subject}))).filter(x=>x.id&&x.question&&x.answer&&Array.isArray(x.distractors)&&new Set([x.answer,...x.distractors].map(z=>String(z).trim().toLowerCase()).filter(Boolean)).size>=4);
      const unique=[...new Map(pool.map(x=>[x.id,x])).values()];
      const targeted=t?unique.filter(x=>x.subject===t.subject&&veCoachTopicName(x).toLowerCase()===veCoachTopicName(t).toLowerCase()):unique;
      if(t&&!targeted.length){showToast('No built-in questions match this topic yet.');return;}
      const items=pickRandomItems(targeted,targeted.length).sort((a,b)=>Number(misses.has(b.id))-Number(misses.has(a.id))).slice(0,10);
      if(t&&items.length<10)showToast('Only '+items.length+' matching questions are currently available.');
      veCoachSession={owner:u.id,items,index:0,correct:0,answered:false,hints:0};veCoachQuestion();document.getElementById('ve-coach-practice').scrollIntoView({block:'nearest',behavior:'smooth'});
    }
    function veCoachQuestion(){
      const u=getActiveUser(),s=veCoachSession,root=document.getElementById('ve-coach-practice');if(!u||!s||s.owner!==u.id)return;
      root.classList.remove('hidden');root.replaceChildren();
      const add=(tag,txt,cls)=>{const el=document.createElement(tag);el.textContent=txt;el.className=cls;root.append(el);return el;};
      if(s.index>=s.items.length){add('p',s.items.length?'Session complete: '+s.correct+' / '+s.items.length:'No eligible built-in questions found.','text-sm font-bold text-emerald-300');return;}
      const q=s.items[s.index];add('p','Question '+(s.index+1)+' / '+s.items.length+' · '+(q.topic||q.subject),'text-xs text-amber-300');add('p',q.question,'text-sm text-white');
      const feedback=add('p','','text-xs text-slate-300');const choices=document.createElement('div');choices.className='grid gap-2';root.append(choices);
      const vals=[...new Map([q.answer,...q.distractors].map(x=>[String(x).trim().toLowerCase(),String(x).trim()])).values()].filter(Boolean).slice(0,4);
      for(const val of pickRandomItems(vals,vals.length)){const btn=document.createElement('button');btn.className='text-left border border-[#1E3A5F] rounded-lg p-2 text-xs text-slate-200';btn.textContent=val;choices.append(btn);btn.onclick=()=>{if(s.answered||getActiveUser()?.id!==s.owner)return;s.answered=true;const ok=val.trim().toLowerCase()===String(q.answer).trim().toLowerCase();if(ok)s.correct++;feedback.textContent=(ok?'Correct.':'Not quite.')+' Recorded answer: '+q.answer;for(const b of choices.children)b.disabled=true;hint.disabled=true;const explanation=add('div','','math-sheet-box text-xs');explanation.innerHTML=formatSolutionText(q.solution||q.steps||q.formula||q.answer);typesetMath(root);const next=add('button','Next question','text-xs font-bold text-amber-300 p-2');next.onclick=()=>{s.index++;s.answered=false;s.hints=0;veCoachQuestion();};veSaveVaultRecord('coach',{id:crypto.randomUUID(),at:new Date().toISOString(),itemId:q.id,topic:q.topic,subject:q.subject,itemType:q.itemType,correct:ok,hints:s.hints,question:q.question,chosenText:val,correctAnswer:q.answer}).then(()=>{if(getActiveUser()?.id===s.owner)veCoachRender(getActiveUser());}).catch(()=>{});};}
      const hint=add('button','Show concept hint','text-xs text-sky-300 underline p-2');hint.onclick=()=>{if(s.answered)return;s.hints++;feedback.textContent=s.hints===1?'Identify the principle for '+(q.topic||q.subject)+'. Write down known values and required quantity.': 'Check applicable formulas, units and assumptions before selecting your answer.';if(s.hints>=2)hint.disabled=true;};typesetMath(root);
    }

    function renderAnalyticsBreakdown(user) {
      if (!user) return;
      veHybridRenderStats();
      veCoachRender(user);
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
      user.subjectStats=veCompletedStats(user);
      const W = { MATH: 0.25, ESAS: 0.30, EE: 0.45 };
      const ids = { MATH: 'math', ESAS: 'esas', EE: 'ee' };
      let num = 0;
      let den = 0;
      let total = 0;

      Object.keys(W).forEach(k => {
        const st = user.subjectStats?.[k] || { attempts: 0, correct: 0 };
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

      const avg = total >= 10 && den ? num / den : null;
      const homeBadge = document.getElementById('home-avg-badge');
      const projEl = document.getElementById('projected-rating');
      const ringEl = document.getElementById('ring-progress');

      if (homeBadge) {
        homeBadge.textContent = avg == null ? 'Complete a 50-item quiz' : `${avg.toFixed(1)}% Estimate`;
      }
      const veRing=document.getElementById('ve-home-ring');const veValue=document.getElementById('ve-home-ring-value');if(veRing)veRing.style.setProperty('--ve-angle',`${avg==null?0:Math.max(0,Math.min(100,avg))*3.6}deg`);if(veValue)veValue.textContent=avg==null?'—':`${avg.toFixed(1)}%`;
      if (projEl) {
        projEl.textContent = avg == null ? '—' : `${avg.toFixed(1)}%`;
      }
      if (ringEl) {
        const clamped = avg == null ? 0 : Math.max(0, Math.min(100, avg));
        ringEl.setAttribute('stroke-dasharray', `${clamped}, 100`);
      }

      renderAnalyticsBreakdown(user);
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

      const activeDailyItems = (localProfile.dailyItems || []).filter(Boolean);
      if(veDeckExpired(activeDailyItems))activeDailyItems.length=0;
      const validIds = new Set(activeDailyItems.map(i => i.id));

      const mergedReviewedIds = Array.from(
        new Set([...(cloudProfile.dailyReviewedIds || []), ...(localProfile.dailyReviewedIds || [])])
      ).filter(id => validIds.has(id));

      const mergedAnswers = { ...(cloudProfile.dailyAnswers || {}), ...(localProfile.dailyAnswers || {}) };for(const [id,a] of Object.entries(cloudProfile.dailyAnswers||{})){if(a?.evaluatedSet===true&&mergedAnswers[id])mergedAnswers[id].evaluatedSet=true;}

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
        dailyDate: localProfile.dailyDate || cloudProfile.dailyDate || getLocalDateKey(),
        dailySubject: normalizeSubject(localProfile.dailySubject) || normalizeSubject(cloudProfile.dailySubject) || '',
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

      if (error && /(custom_vault_items|subject_stats|daily_answers|daily_items|daily_difficulty)/i.test(error.message)) {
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
        showToast('Could not sync changes to cloud');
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
        if (!picked.length) {
          const prior=normalizeSubject(user.dailyItems?.[0]?.subject);
          user.dailySubject=prior||'';
          activeExerciseSubject=prior||null;
          exerciseDeckOpened=false;
          showToast('No eligible '+veQuizModeLabel(mode).toLowerCase()+' questions for this subject yet.');
          return user;
        }
        Object.keys(exerciseSessionChoicesCache).forEach(k => delete exerciseSessionChoicesCache[k]);
        user.dailyQuizMix = { solving: balanced.solvingCount, theory: balanced.theoryCount, short: balanced.short };
        user.dailyDate = getLocalDateKey();
        user.dailySubject = subj;
        user.dailyItems = picked.map(i => ({...i, exerciseQuizMode: mode, exerciseQuizQuota: veQuizQuota(mode), masteryVersion: 1, masteryDifficulty: veMasteryDifficulty(i), originalItemId: i.originalItemId || i.id, id: `${i.originalItemId || i.id}__${Date.now()}_${Math.random().toString(36).slice(2,8)}`}));
        user.dailyQuestionIds = user.dailyItems.map(i => i.id);
        user.dailyReviewedIds = [];
        await persistUserProfile(user);
      } else {
        saveLocalExerciseQuizState(user);
      }

      syncSubjectButtonsUI(subj);
      return user;
    }

    async function reshuffleExerciseQuestions() {
      const activeUser = getActiveUser();
      if (!activeUser) return;
      if((activeUser.dailyReviewedIds||[]).length && (activeUser.dailyReviewedIds||[]).length < (activeUser.dailyItems||[]).length && !confirm('Discard unfinished quiz progress? Mistakes remain saved.'))return;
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
        const isCorrect = btn.dataset.correct === 'true';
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
        if (targetCount === 50 && validIds.every(id=>typeof stored.dailyAnswers?.[id]?.pickedCorrect==='boolean')) {
          for(const id of validIds)stored.dailyAnswers[id].evaluatedSet=true;
          syncRatingDisplay(stored);
          showToast('50-Item Set Complete! Check Analytics for your Theoretical vs. Solving breakdown.');
        }
      }

      if (newlyReviewed || stored.subjectStats) {
        await persistUserProfile(stored);
        renderExerciseQuestions(currentUserProfile || stored);
      }
    }

    function updateExerciseProgressUI(user) {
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
      const note=document.getElementById('ve-quiz-eval-note');if(note)note.textContent=done===50?'Evaluation saved.':'Results after 50 answers · 24-hour limit';
      const setHome=(id,value)=>{const el=document.getElementById(id);if(el)el.textContent=value;};
      setHome('ve-home-review-pct',`${pct}%`);setHome('ve-home-goal-count',`${Math.min(done,10)} / 10`);setHome('ve-review-subject',`${normalizeSubject(user.dailySubject || activeExerciseSubject) || 'Choose a subject'} · Exercise Quiz`);
      const reviewBar=document.getElementById('ve-home-review-bar');if(reviewBar)reviewBar.style.width=`${pct}%`;
      const goalBar=document.getElementById('ve-home-goal-bar');if(goalBar)goalBar.style.width=`${Math.min(done*10,100)}%`;
    }

    function renderExerciseQuestions(user) {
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

      dailyItems.forEach((item, idx) => {
        const badgeColor = item.subject === 'EE' ? 'text-emerald-400 bg-emerald-500/15' :
                           item.subject === 'ESAS' ? 'text-sky-400 bg-sky-500/15' :
                           'text-amber-400 bg-amber-400/15';
        const isDone = reviewedSet.has(item.id) || Boolean(savedAnswers[item.id]);
        const isConceptual = item.itemType === 'THEORY' || (!isApplicableField(item.formula) && !isApplicableField(item.calculator));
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
              <button type="button" disabled data-letter="${escapeHtml(opt.letter)}" data-correct="${opt.isCorrect}" data-text="${escapeHtml(opt.text)}"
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
            <button type="button" data-letter="${escapeHtml(opt.letter)}" data-correct="${opt.isCorrect}" data-text="${escapeHtml(opt.text)}"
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

          <p class="text-xs text-white font-semibold leading-relaxed">${formatQuestionInline(item.question)}</p>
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

          <div id="exercise-detail-${idx}" class="${isDone ? '' : 'hidden'} space-y-2.5 pt-2 border-t border-[#1E3A5F]">
            <div class="bg-emerald-500/10 border border-emerald-500/30 rounded-xl px-3 py-2 text-xs font-mono-code font-bold text-emerald-300">
              Right Answer: ${escapeHtml(item.answer)}
            </div>

            ${isApplicableField(item.formula) ? `
            <div class="space-y-1">
              <div class="text-[10px] font-bold uppercase text-amber-400">Formula</div>
              <div class="math-sheet-box ve-centered-formula text-xs">${formatSolutionText(item.formula)}</div>
            </div>` : ''}

            ${isApplicableField(item.shortcut) ? `
            <div class="space-y-1">
              <div class="text-[10px] font-bold uppercase text-emerald-400">⚡ Shortcut Formula</div>
              <div class="math-sheet-box ve-centered-formula text-xs">${formatSolutionText(item.shortcut)}</div>
            </div>` : ''}

            ${isApplicableField(item.keypoints) ? `
            <div class="bg-[#0A192F] border border-sky-400/25 rounded-xl p-2.5 space-y-1">
              <div class="text-[10px] font-bold uppercase text-sky-400">Keypoint</div>
              <div class="text-[11px] text-slate-300 leading-relaxed">${formatSolutionText(item.keypoints)}</div>
            </div>` : ''}

            <div class="space-y-1">
              <div class="text-[10px] font-bold uppercase text-emerald-400">Solution</div>
              <div class="math-sheet-box ve-fit-solution text-xs">
                ${formatSolutionText(
                  isApplicableField(item.solution)
                    ? item.solution
                    : [item.steps, item.answer ? `Answer: ${item.answer}` : ''].filter(Boolean).join('\n')
                )}
              </div>
            </div>

            ${isApplicableField(item.calculator) ? `
            <div class="bg-[#0A192F] border border-purple-400/25 rounded-xl p-2.5 space-y-1">
              <div class="text-[10px] font-bold uppercase text-purple-300">Calculator Input</div>
              <div class="text-[11px] font-mono-code text-slate-300 leading-relaxed">${formatCalculatorText(item.calculator)}</div>
            </div>` : ''}
          </div>
          ${item.sourceStatus && itemType === 'THEORY' ? `<p class="text-[10px] text-slate-400">${escapeHtml(item.note || '')}</p>` : ''}
        `;
        list.appendChild(card);
      });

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
    function veMethodMatch(draft, library=vaultData) {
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
    function vePriorMethodHints(questions,user,library=vaultData) {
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
        textNode.nodeValue = normalizeEngineeringMath(textNode.nodeValue);
      }
    }

    let mathRenderQueue = Promise.resolve();
    function typesetMath(element) {
      const root = element || document.body;
      cleanTheoryFormatting(root);
      const render = () => {
        if (!root.isConnected || typeof window.MathJax?.typesetPromise !== 'function') return;
        mathRenderQueue = mathRenderQueue.catch(() => {}).then(() => root.isConnected ? window.MathJax.typesetPromise([root]) : undefined).catch(err => console.warn('Math rendering:', err?.message || err));
      };
      if (typeof window.MathJax?.typesetPromise === 'function') render();
      else {
        const script = document.getElementById('MathJax-script');
        const ready = () => Promise.resolve(window.MathJax?.startup?.promise).then(render).catch(() => {});
        if (window.MathJax?.startup?.promise) ready();
        else script?.addEventListener('load', ready, { once: true });
      }
    }

    function openScannerDirectly() {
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
      const sel = document.getElementById('exam-schedule-select');
      if (!sel) return;
      const targetMs = new Date(sel.value).getTime();
      const diffMs = Math.max(0, targetMs - Date.now());
      const totalSecs = Math.floor(diffMs / 1000);

      const d = Math.floor(totalSecs / 86400);
      const h = Math.floor((totalSecs % 86400) / 3600);
      const m = Math.floor((totalSecs % 3600) / 60);
      const s = totalSecs % 60;

      document.getElementById('cd-days').textContent = String(d);
      document.getElementById('cd-hours').textContent = String(h).padStart(2, '0');
      document.getElementById('cd-mins').textContent = String(m).padStart(2, '0');
      document.getElementById('cd-secs').textContent = String(s).padStart(2, '0');
    }
    setInterval(refreshPrcCountdown, 1000);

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

    const CALCULATOR_MODELS = new Set(["auto","Canon F-789SGA","Casio fx-570MS"]);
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
        status.textContent = 'Saved to your account. Used for new AI solutions.';
      } catch (error) {
        if (currentAuthUser?.id !== userId) return;
        select.value = previous;
        status.textContent = 'Could not save preference. Please retry.';
      } finally { select.disabled = false; }
    }

    // V3 uses an explicit, revocable account preference. Other scan modes still ask per action.
    const VE_SCAN_CONSENT_VERSION='2026-12-14-scan-v1';
    const VE_V3_ACCOUNT_CONSENT_VERSION='2026-12-14-v3-account-v1';
    const VE_V3_ACCOUNT_CONSENT_KEY='ve_v3_scan_consent';
    const veV3InitialOptIn=window.__veV3InitialOptIn===true||new URLSearchParams(window.location.search).get('scan')==='v3';
    function veV3PreviewRequested(){
      return veV3InitialOptIn||new URLSearchParams(window.location.search).get('scan')==='v3';
    }
    // Remove obsolete session cache; durable consent is never cleared just by signing out.
    function veClearV3ScanPermission(){
      try{window.sessionStorage.removeItem('ve_v3_scan_permission_v1');}catch{}
    }
    function veV3AccountConsentValid(user){
      const c=user?.user_metadata?.[VE_V3_ACCOUNT_CONSENT_KEY],t=Date.parse(c?.acceptedAt||'');
      return !!user?.id&&c?.accountId===user.id&&c?.version===VE_V3_ACCOUNT_CONSENT_VERSION&&c?.purpose==='solve-only'&&c?.accepted===true&&Number.isFinite(t)&&t<=Date.now()+60000;
    }
    let veV3PermissionBusy=false;
    async function veAskScanPermission(scope){
      const owner=currentAuthUser?.id;
      if(!owner){showToast('Sign in before using Scan.');return null;}
      const grant=()=>({version:VE_SCAN_CONSENT_VERSION,purpose:'solve-only',accepted:true,accountId:owner,scope,acceptedAt:new Date().toISOString()});
      const legacyNotice='Permission to process this study question\n\nI confirm I may use the selected material. I allow VoltEdge to process this question for my requested answer, OCR, calculations and related retries. Photos or extracted text may be sent to configured AI providers, including outside the Philippines. Provider retention and data-use terms may differ; retention periods are not fully verified.\n\nI will remove personal data, confidential exams and material I am not authorized to use. This permission does not authorize VoltEdge to train a shared model or add my upload to its shared Vault. Saving a worked guide requires a separate action.\n\nChoose OK to continue or Cancel to stop. Read Privacy Notice for details.';
      if(!veV3PreviewRequested())return window.confirm(legacyNotice)&&currentAuthUser?.id===owner?grant():null;
      if(veV3PermissionBusy)return null;
      veV3PermissionBusy=true;
      try{
        const latest=await supabaseClient.auth.getUser();
        if(latest.error||latest.data?.user?.id!==owner||currentAuthUser?.id!==owner)throw Error('Could not verify your account permission.');
        currentAuthUser=latest.data.user;
        if(veV3AccountConsentValid(currentAuthUser))return grant();
        if(!window.confirm('Permission to use Scan V3 on this account\n\nI confirm I may use every study material I choose to submit. I allow VoltEdge to process future Scan V3 submissions for requested answers, OCR, calculations and related retries. Photos or extracted text may be sent to Gemini, Groq or OpenRouter when configured, including outside the Philippines. Provider retention and data-use terms may differ; retention periods are not fully verified.\n\nI will remove personal data, confidential exams and unauthorized material. This permission does not authorize shared model training or shared Vault content. Saving a worked guide requires a separate action.\n\nThis choice is saved to your account until withdrawn or the notice changes. Withdraw at any time in Privacy Notice. Choose OK to allow Scan V3 or Cancel to stop.'))return null;
        if(currentAuthUser?.id!==owner)return null;
        const consent={version:VE_V3_ACCOUNT_CONSENT_VERSION,purpose:'solve-only',accepted:true,accountId:owner,acceptedAt:new Date().toISOString()};
        const saved=await supabaseClient.auth.updateUser({data:{[VE_V3_ACCOUNT_CONSENT_KEY]:consent}});
        if(saved.error||saved.data?.user?.id!==owner||currentAuthUser?.id!==owner||!veV3AccountConsentValid(saved.data.user))throw Error('Could not save Scan V3 permission.');
        currentAuthUser=saved.data.user;
        return grant();
      }catch(e){showToast(e.message||'Could not verify Scan V3 permission.');return null;}
      finally{veV3PermissionBusy=false;}
    }
    async function veWithdrawV3ScanPermission(){
      const owner=currentAuthUser?.id;
      if(!owner||!veV3PreviewRequested()||veV3PermissionBusy)return;
      if(!window.confirm('Withdraw Scan V3 permission? New scans will require your consent again.'))return;
      veV3PermissionBusy=true;
      try{
        const latest=await supabaseClient.auth.getUser();
        if(latest.error||latest.data?.user?.id!==owner||currentAuthUser?.id!==owner)throw Error('Account changed.');
        const saved=await supabaseClient.auth.updateUser({data:{[VE_V3_ACCOUNT_CONSENT_KEY]:null}});
        if(saved.error||saved.data?.user?.id!==owner||currentAuthUser?.id!==owner||veV3AccountConsentValid(saved.data.user))throw Error('Could not withdraw permission.');
        currentAuthUser=saved.data.user;
        veClearV3ScanPermission();
        showToast('Scan V3 permission withdrawn.');
      }catch(e){showToast(e.message||'Could not withdraw permission.');}
      finally{veV3PermissionBusy=false;}
    }
    function veScanPermissionValid(c,accountId,now=Date.now()){
      const t=Date.parse(c?.acceptedAt||'');
      return !!accountId&&c?.version===VE_SCAN_CONSENT_VERSION&&c?.purpose==='solve-only'&&c?.accepted===true&&c?.accountId===accountId&&['photo','text','follow-up'].includes(c?.scope)&&Number.isFinite(t)&&t<=now+60000&&t>=now-6*60*60*1000;
    }

    // Backend owns model fallback; avoid duplicate paid requests.
    async function callSolveApi(payload) {
      if(!veScanPermissionValid(payload.scanConsent,currentAuthUser?.id))throw new Error('Scan permission is missing or expired. Start a new request.');
      const v3Preview=veV3PreviewRequested()&&['extract','batch'].includes(payload.operation);
      if(v3Preview&&veAccountRole!=='owner')throw new Error('Scan V3 preview is restricted to Owner accounts.');
      const headers = { 'Content-Type': 'application/json' };
      let calculatorModel = 'auto';
      if (supabaseClient?.auth) {
        const { data: { session } } = await supabaseClient.auth.getSession();
        if(!session?.access_token||session.user?.id!==payload.scanConsent.accountId||currentAuthUser?.id!==payload.scanConsent.accountId)throw new Error('Account changed. Start a new request.');
        headers.Authorization = `Bearer ${session.access_token}`;
        calculatorModel = normalizeCalculatorModel(session?.user?.user_metadata?.calculator_model);
      }
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), 65000);
      const notice = payload.operation ? null : setTimeout(() => showToast('Still processing. The server may switch to an alternate AI model.'), 18000);
      try {
        veHybridStat('apiRequests');if(payload.operation==='extract')veHybridStat('apiExtract');
        const requestPayload={...payload};
        if(v3Preview)delete requestPayload.assignedProvider;
        const response = await fetch('/api/solve', {
          method: 'POST', headers, body: JSON.stringify({ ...requestPayload, ...(v3Preview?{scanVersion:'v3'}:{}), ownerMethodBank: !!currentAuthUser?.id && veAccountRole==='owner', calculatorModel, ...(payload.operation==='extract'?{}:{methodHints:vePriorMethodHints(Array.isArray(payload.batchQuestions)?payload.batchQuestions.map(q=>q.question):[payload.textPrompt||''],getActiveUser())}) }), signal: controller.signal
        });
        const raw = await response.text();
        let data;
        try { data = JSON.parse(raw); } catch {
          const err = new Error(`Invalid server response (HTTP ${response.status}).`); err.status = response.ok ? 502 : response.status; throw err;
        }
        if (!response.ok) {
          const err = new Error(data.error || data.message || `HTTP ${response.status}`);
          err.status = response.status; err.attempts = data.attempts || []; err.retryAfterSeconds = data.retryAfterSeconds || 0; if(data.performanceV3)err.performanceV3=data.performanceV3; throw err;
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
 q=String(q||'');const lineMarks=[...q.matchAll(/(?:^|\n)[ \t]*([A-D])[.)][ \t]+/g)];const marks=lineMarks.length===4&&lineMarks.map(x=>x[1]).join('')==='ABCD'?lineMarks:[...q.matchAll(/(?:^|\s)([A-D])[.)]\s*/g)];
 const candidates=marks.filter(m=>m[1]==='A').map(a=>marks.slice(marks.indexOf(a))).filter(m=>m.length===4&&m.map(x=>x[1]).join('')==='ABCD');
 if(candidates.length!==1)return [];
 const m=candidates[0];return m.map((x,i)=>({letter:x[1],text:q.slice(x.index+x[0].length,m[i+1]?.index??q.length).trim()})).filter(x=>x.text);
}
function veV3ComputedValue(check){if(check?.model==='math_registered'&&check.method==='quadratic_roots')return check.value===undefined&&check.complexValue===undefined&&Array.isArray(check.rootValues)&&check.rootValues.length===2&&check.rootValues.every(Number.isFinite)&&check.rootValues[0]<check.rootValues[1];return check?.model==='math_registered'&&check?.method==='complex_product'?check.value===undefined&&!!check.complexValue&&Object.keys(check.complexValue).length===2&&Number.isFinite(check.complexValue.real)&&Number.isFinite(check.complexValue.imag):Number.isFinite(check?.value)&&check?.complexValue===undefined;}
function veScanNorm(v){return String(v||'').normalize('NFC').replace(/μ/g,'µ').replace(/[−–]/g,'-').replace(/\s+/g,' ').trim().replace(/\.$/,'');}
function veScanEqual(a,b){return veScanNorm(a)===veScanNorm(b);}
// Answer formatting is not proof of engineering accuracy. Keep contradictory
// calculation evidence visible; accept only a unique letter/text match.
function veV3ChoiceMatch(choices,answer,norm){
 if(!Array.isArray(choices)||choices.length!==4||choices.some(c=>!c||!c.text||!/^[A-D]$/.test(c.letter))||new Set(choices.map(c=>c.letter)).size!==4||new Set(choices.map(c=>norm(c.text))).size!==4)return null;
 const m=String(answer??'').trim().match(/^([A-D])(?:[.)]\s*|\s+)(.+)$/s);
 if(!m)return null;
 let value=m[2].trim(),calculated=null;
 const tail=value.match(/\s+\(calculated\s+([^\n]+)\)$/i);
 if(tail){calculated=tail[1].trim();value=value.slice(0,tail.index).trim();}
 const variants=[norm(value)];
 if(value.startsWith('(')&&value.endsWith(')')){
  let depth=0,ok=true;
  for(let i=0;i<value.length;i++){if(value[i]==='(')depth++;if(value[i]===')')depth--;if(depth<0||(depth===0&&i<value.length-1)){ok=false;break;}}
  if(ok&&depth===0)variants.push(norm(value.slice(1,-1)));
 }
 const hits=choices.filter(c=>variants.includes(norm(c.text)));
 if(hits.length!==1||hits[0].letter!==m[1])return null;
 if(calculated!==null){
  const parse=t=>{
   const n=norm(t).match(/^([+-]?(?:\d{1,3}(?:,\d{3})+(?:\.\d+)?|\d+(?:\.\d+)?|\.\d+))(?:[eE]([+-]?\d+))?\s*([A-Za-zµΩ%°][A-Za-zµΩ%°0-9·*/^+-]*|)$/u);
   if(!n)return null;
   const exponent=Number(n[2]||0),v=Number(n[1].replace(/,/g,'')+'e'+exponent),tol=.5*10**(exponent-(n[1].split('.')[1]||'').length);
   if(!Number.isFinite(v)||!Number.isFinite(tol)||tol<=0||(v===0&&Number(n[1].replace(/,/g,''))!==0))return null;
   const unit=n[3].replace(/^([kMGTmunpµ]?)(?:ohms?)$/,'$1Ω').replace(/^u(?=[A-Za-zΩ])/,'µ');
   return {v,tol,unit};
  };
  const got=parse(calculated),printed=parse(hits[0].text);
  if(!got||!printed||got.unit!==printed.unit)return null;
  const matches=choices.filter(c=>{const p=parse(c.text);return p&&p.unit===got.unit&&Math.abs(p.v-got.v)<=p.tol+Number.EPSILON*4*Math.max(Math.abs(p.v),Math.abs(got.v));});
  if(matches.length!==1||matches[0].letter!==m[1])return null;
 }
 return hits[0];
}
function veChoiceConflict(question,answer){
 const c=veScanChoices(question);
 if(c.length!==4)return /(?:^|\s)[A-D][.)]/.test(question);
 return !veV3ChoiceMatch(c,answer,veScanNorm);
}
function veAnswerIdentity(question,answer){
 const raw=String(answer||'').trim(),c=veScanChoices(question);
 const match=veV3ChoiceMatch(c,raw,veScanNorm);
 if(match)return {display:match.letter+'. '+match.text,key:'choice:'+match.letter};
 // Never turn a conflicting letter/value into a different choice.
 return {display:raw,key:veScanNorm(raw)};
}
function veAnswersAgree(question,a,b) {
      return veAnswerIdentity(question,a).key===veAnswerIdentity(question,b).key;
    }
    async function veReadOriginalChoice(context,scanConsent) {
      if (!context?.originalImage) throw new Error('Original photo unavailable. Upload a cropped photo.');
      const number=getScannedQuestionNumber({question:context.question});
      if(number===null) throw new Error('Printed question number unavailable. Upload a cropped photo.');
      const image=context.originalImage;
      const data=await callSolveApi({operation:'extract',scanConsent,targetQuestionNumber:number,imageBase64:image.base64,mimeType:image.mimeType,preferFallback:true});
      const q=data.questions?.find(x=>getScannedQuestionNumber(x)===number&&x.scanStatus==='OK');
      if(!q) throw new Error('Unable to verify the original choices. Upload a clearer crop.');
      return q;
    }
    async function veRecheckChoice(id) {
      if(scanBatchInProgress||textSolveInProgress||veDetailBusy) return showToast('Finish the active request first.');
      const context=veQuickContext.get(id), entry=veResults.find(x=>x.draftId===id);
      if(!context||!entry||context.owner!==currentAuthUser?.id)return;
      const scanConsent=await veAskScanPermission('follow-up');if(!scanConsent)return;
      veDetailBusy=true;
      try {
        const q=await veReadOriginalChoice(context,scanConsent);
        if(context.owner!==currentAuthUser?.id)return;
        // Ask the user to compare the new literal transcription before accepting it.
        if(!window.confirm('Compare with original photo before accepting:\n\n'+q.question+'\n\nUse this transcription?'))return;
        const data=await callSolveApi({operation:'batch',scanConsent,quickAnswer:true,batchQuestions:[{id:'recheck1',question:q.question,needsImage:q.needsImage!==false}],...(q.needsImage!==false?{imageBase64:context.originalImage.base64,mimeType:context.originalImage.mimeType}:{})});
        if(context.owner!==currentAuthUser?.id)return;
        const item=data.problems?.find(x=>x.batchId==='recheck1'); if(!item)throw new Error('No answer returned. Retry.');
        if(veV3PreviewRequested()&&data.scanVersion!=='v3')throw new Error('V3 response missing version marker. Legacy results rejected.');
        context.question=q.question;context.image=q.needsImage!==false?context.originalImage:null;
        const updated={...item,draftId:entry.draftId,photoIndex:entry.photoIndex,photoTotal:entry.photoTotal,
          actualScanVersion:data.scanVersion||'legacy',localSolver:false,cacheHit:false,question:q.question,
          questionNumber:getScannedQuestionNumber({question:q.question}),quickOnly:true,previousQuickAnswer:'',veOpen:false};
        await renderAutoResultCards(veResults.map(x=>x.draftId===id?updated:x),{save:false,preserveReveal:true});
      }catch(e){showToast(e.message||'Re-read failed.');}finally{veDetailBusy=false;}
    }
    function veV3OcrOrientationReady(text,numbers,confidence){
      if(!Number.isFinite(confidence)||confidence<82||!Array.isArray(numbers)||numbers.length<3||numbers.some((n,i)=>i>0&&n!==numbers[i-1]+1))return false;
      const blocks=veV3LocalBlocks(text,numbers);
      return blocks.size===numbers.length&&numbers.every(n=>typeof blocks.get(n)==='string'&&veScanChoices(blocks.get(n)).length===4);
    }
    function veV3CanReuseDetail(entry,context){
      if(!entry||!(entry.actualScanVersion==='v3'||entry.scanVersion==='v3')||entry.interpretationRepairStatus==='disagreement'||typeof entry.steps!=='string'||!entry.steps.trim()||!context||context.question!==entry.question||veChoiceConflict(entry.question,entry.answer)||! /^[A-D]\.\s+\S/.test(entry.answer||''))return false;
      if(entry.preparedAiSolution===true&&entry.reviewRequired===true&&['choice-consistent','legacy-agreement'].includes(entry.verificationStatus))return true;
      if(entry.preparedRuleSolution===true&&!context.image&&['conjugate-identity','ideal-valve-conditional'].includes(entry.verificationStatus))return true;
      return !!(!context.image&&(entry.pythonDirect===true||entry.pythonDetailsReusable===true)&&entry.pythonInputEvidence?.status==='source-matched'&&entry.pythonCheck?.status==='unique-match'&&veV3ComputedValue(entry.pythonCheck)&&entry.answer.trim()[0]===entry.pythonCheck.letter);
    }
    async function veOpenSolution(id) {
      if (scanBatchInProgress || textSolveInProgress || veDetailBusy) { showToast('Answers are still arriving. Open this solution after the active request finishes.'); return; }
      const entry = veResults.find(x => x.draftId === id);
      const context = veQuickContext.get(id);
      if (!entry || !entry.quickOnly || !context || context.owner !== currentAuthUser?.id) return;
      const reusable=veV3PreviewRequested()?veV3CanReuseDetail(entry,context):(entry.localSolver===true||entry.calculationChecked===true)&&!!entry.steps&&!entry.reviewRequired;
      if(veV3PreviewRequested()&&!reusable){showToast('Prepared solution unavailable. Review the original question or rescan.');return;}
      if(!reusable && Date.now()<scanCooldownUntil){showToast(`AI cooldown: ${Math.ceil((scanCooldownUntil-Date.now())/1000)}s remaining.`);return;}
      const scanConsent=reusable?null:await veAskScanPermission('follow-up');if(!reusable&&!scanConsent)return;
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
        const payload = {operation:'batch', scanConsent, batchQuestions:[{id:'detail1', question:context.question, needsImage:!!context.image}], verifyAccuracy:true, fastDetail:veCanUseEngineering()};
        if (context.image) {payload.imageBase64=context.image.base64;payload.mimeType=context.image.mimeType;}
        const data = await callSolveApi(payload);
        if (context.owner !== currentAuthUser?.id) return;
        if(veV3PreviewRequested()&&data.scanVersion!=='v3')throw new Error('V3 response missing version marker. Legacy results rejected.');
        const item = data.problems?.find(x => x.batchId === 'detail1');
        if (!item || !item.steps || !item.answer) throw new Error('No complete solution returned. Try again.');
        const updated = {...(veV3PreviewRequested()?{actualScanVersion:'v3',photoIndex:entry.photoIndex,photoTotal:entry.photoTotal,questionNumber:entry.questionNumber,ocrEvidence:entry.ocrEvidence}:entry),...item, draftId:id, question:context.question, quickOnly:false, veOpen:true, previousQuickAnswer:entry.answer, reviewRequired:!!item.reviewRequired || (veV3PreviewRequested()&&!!entry.reviewRequired) || (!veAnswersAgree(context.question,entry.answer,item.answer) && !item.calculationChecked)};
        const all = veResults.map(x=>x.draftId===id?updated:x);
        await renderAutoResultCards(all,{save:false,preserveReveal:true});
      } catch(error) {
        if (scanShouldPause(error)) scanCooldownUntil=Date.now()+veCooldown(error);
        showToast(error.message || 'Solution unavailable. Retry later.');
      } finally {clearTimeout(noticeTimer);veDetailBusy=false; if(button && button.isConnected){button.disabled=false;button.textContent='Solution';}}
    }
    async function veSaveDetail(id) {
      if (veDetailBusy || scanBatchInProgress || textSolveInProgress) {showToast('Finish the current request first.'); return;}
      const context=veQuickContext.get(id);
      if (!context || context.owner !== currentAuthUser?.id) return;
      const draft=lastSolvedDrafts.find(x=>x.id===id && !x.quickOnly);
      if (!draft || draft.reviewRequired || !draft.steps || /^(cannot determine|insufficient data|unreadable)/i.test(draft.answer)) {showToast('Incomplete or ambiguous answer cannot be saved.');return;}
      if(!window.confirm('Save this question and its solution to your account Worked Guides? This does not grant permission for shared Vault or model training use.'))return;
      veDetailBusy=true;
      try {const n=await autoSaveDraftsToWorkedGuides([draft]);showToast(n?'Saved to Worked Guides':'Already saved or unavailable');} catch(e){showToast(e.message||'Save failed');} finally {veDetailBusy=false;}
    }

    // One timer per account and run. Scan includes retry and cooldown waits;
    // text solve retains active processing time.
    let veSolveClock=null,veSolveClockInterval=null,veClockRoleRefresh=null;
    function veSolveClockAllowed(kind=veSolveClock?.kind){return kind==='scan'?!!currentAuthUser?.id:typeof veCanUseEngineering==='function'&&veCanUseEngineering();}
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
      if(!veCanUseEngineering()){showToast('Scan is temporarily under maintenance.');return;}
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

    // V3 owner-only, per-upload counters. Server timings are nested in client HTTP timings.
    function veV3CreatePerformanceMonitor(now=()=>performance.now()){
      const stages={},counts={},server={responses:0,missingResponses:0,requestMs:0,providerCalls:0,providerHeaderWaitMs:0,planSelectionMs:0,pythonRoundTripMs:0,answerVerificationMs:0,quotaReservations:0};
      let first=null,last=null,runStart=null,active=0;
      const valid=v=>typeof v==='number'&&Number.isFinite(v)&&v>=0;
      const round=v=>Math.round(v*10)/10;
      const add=(name,ms)=>{if(valid(ms))stages[name]=(stages[name]||0)+ms;};
      const count=(name)=>{counts[name]=(counts[name]||0)+1;};
      const begin=name=>{const start=now();let finished=false;return ()=>{if(!finished){finished=true;add(name,Math.max(0,now()-start));}};};
      const startRun=()=>{if(runStart!==null)return;runStart=now();if(first===null)first=runStart;count('runs');};
      const finishRun=()=>{if(runStart===null)return;last=now();active+=Math.max(0,last-runStart);runStart=null;};
      async function request(stage,fn){
        const stop=begin(stage);count('browserRequests');let result;
        try{result=await fn();return result;}
        catch(err){result=err;count('failedBrowserRequests');throw err;}
        finally{
          stop();
          const t=result?.performanceV3;
          const fields=['requestMs','providerCalls','providerHeaderWaitMs','planSelectionMs','pythonRoundTripMs','answerVerificationMs','quotaReservations'];
          if(t?.schemaVersion===1&&fields.every(k=>valid(t[k]))){server.responses++;for(const k of fields)server[k]+=t[k];}
          else server.missingResponses++;
        }
      }
      function snapshot(){
        const end=runStart!==null?now():last,wall=first===null||end===null?0:Math.max(0,end-first);
        const activeNow=active+(runStart===null?0:Math.max(0,end-runStart));
        const measured=Object.values(stages).reduce((a,v)=>a+v,0);
        return {schemaVersion:1,wallMs:round(wall),activeMs:round(activeNow),retryWaitMs:round(Math.max(0,wall-activeNow)),
          browserStagesMs:Object.fromEntries(Object.entries(stages).map(([k,v])=>[k,round(v)])),otherActiveMs:round(Math.max(0,activeNow-measured)),
          counts:{...counts},serverWithinRequests:Object.fromEntries(Object.entries(server).map(([k,v])=>[k,round(v)])),
          note:'Server times are included within browser request times; do not sum them. Provider header wait is not model-only inference time. Counts are dispatches/reservations, not billed credits. Missing server timing is reported separately.'};
      }
      return {startRun,finishRun,begin,count,request,snapshot};
    }
    function veV3PerformanceText(p){
      const s=p.browserStagesMs,c=p.counts,t=p.serverWithinRequests;
      const ms=v=>Number.isFinite(v)?v.toFixed(1)+' ms':'Not measured';
      return ['Total elapsed: '+(p.wallMs/1000).toFixed(2)+' s','Active processing: '+(p.activeMs/1000).toFixed(2)+' s','Between retries: '+(p.retryWaitMs/1000).toFixed(2)+' s',
        'Image preprocessing / hash: '+ms(s.imagePreparation),'Local OCR (setup, rotations, cleanup): '+ms(s.localOcr),'AI extraction request: '+ms(s.extractionRequest),
        'OCR comparison: '+ms(s.ocrVerification),'Targeted reread request: '+ms(s.rereadRequest),'Solve request: '+ms(s.solveRequest),'Result rendering: '+ms(s.rendering),'Other active time: '+ms(p.otherActiveMs),
        'Browser API requests: '+(c.browserRequests||0)+' (failed '+(c.failedBrowserRequests||0)+')','Local OCR passes: '+(c.localOcrPasses||0),'Targeted rereads: '+(c.targetedRereads||0),
        'Server breakdown (included in request times; '+t.responses+' measured, '+t.missingResponses+' missing):',
        'Provider calls dispatched: '+(t.responses?t.providerCalls:'Unknown'),'Quota reservations accepted: '+(t.responses?t.quotaReservations:'Unknown'),'Provider response-header wait: '+ms(t.responses?t.providerHeaderWaitMs:null),
        'Formula selection / source validation: '+ms(t.responses?t.planSelectionMs:null),'Python request round trip: '+ms(t.responses?t.pythonRoundTripMs:null),'Answer verification: '+ms(t.responses?t.answerVerificationMs:null),
        'Server total: '+ms(t.responses?t.requestMs:null)].join('\n');
    }

    async function handleImageScanAndSolve(event) {
      if(event.target.id==='ve-v3-camera'&&(!veV3PreviewRequested()||veAccountRole!=='owner'||!currentAuthUser?.id)){event.target.value='';return;}
      if(veV3PreviewRequested()&&veAccountRole!=='owner'){event.target.value='';showToast('Scan V3 preview is restricted to Owner accounts.');return;}
      if(!veCanUseEngineering()){event.target.value='';showToast('Scan is temporarily under maintenance.');return;}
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

      const scanConsent=await veAskScanPermission('photo');
      if(!scanConsent){event.target.value='';showToast('Upload cancelled.');return;}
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
      const perfMonitor=veV3PreviewRequested()&&veAccountRole==='owner'?veV3CreatePerformanceMonitor():null;
      let performanceNode=null;
      const paintPerformance=()=>{if(performanceNode&&perfMonitor&&currentAuthUser?.id===ownerId&&veAccountRole==='owner')performanceNode.textContent=veV3PerformanceText(perfMonitor.snapshot());};
      const measureRequest=(stage,fn)=>perfMonitor?perfMonitor.request(stage,fn):fn();
      const pages = files.map((file, i) => ({file, photo: i + 1, image: null, questions: [], extracted: false, partial: false, overLimit: false, limitUncertain: false, duplicate: false, error: ''}));
      const solved = new Map();
      const questionErrors = new Map();
      const hashes = new Set();
      let preferFallback = false, savedTotal = 0, pausedReason = '', rateLimited = false;
      const providerBlockedUntil = new Map();
      const providerNames = veV3PreviewRequested()?['openrouter']:['groq','gemini','openrouter'];
      const uploadId = `w_${Date.now()}_${Math.random().toString(36).slice(2,8)}`;
      const ensureOwner = () => { if ((currentAuthUser?.id || null) !== ownerId) throw new Error('Account changed. Start a new scan.'); };
      const recordProvider = data => {
        const successful = (data?.attempts || []).find(a => a.status === 200);
        if (successful) preferFallback = successful.provider === 'openrouter';
      };
      const call = async payload => {
        ensureOwner();
        try { const data = await measureRequest(payload.targetQuestionNumber!=null?'rereadRequest':'extractionRequest',()=>callSolveApi({...payload, scanConsent, preferFallback:veV3PreviewRequested()?(payload.preferFallback===true):preferFallback, verifyAccuracy: true})); recordProvider(data); return data; }
        catch (e) { recordProvider(e); if (scanShouldPause(e)) { pausedReason = e.message || 'AI unavailable'; rateLimited = e.status === 429; scanCooldownUntil = Date.now() + veCooldown(e); } throw e; }
      };
      const allQuestions = () => pages.flatMap(page => page.questions);
      const display = async (final = false) => {const stop=perfMonitor?.begin('rendering');try{await displayInner(final);}finally{stop?.();paintPerformance();}};
      const displayInner = async (final = false) => {
        ensureOwner();
        const ordered = sortScannedProblemsByQuestionNumber([...solved.values()].map(x=>veResults.find(y=>y.draftId===x.draftId && (!y.quickOnly || y.question!==x.question)) || x));
        // Preserve original numbering and show the transcription even if solving fails.
        const promptItems = sortScannedProblemsByQuestionNumber(allQuestions());
        document.getElementById('new-item-prompt').value = promptItems.map(q => q.question).join('\n\n');
        if (ordered.length) savedTotal += await renderAutoResultCards(ordered, {save: false, preserveReveal: true});
        const total = allQuestions().length;
        document.getElementById('ve-scan-diagnostics')?.remove();
        document.getElementById('ve-copy-scan-answers')?.remove();
        if(ordered.length){const b=document.createElement('button');b.id='ve-copy-scan-answers';b.type='button';b.textContent='Copy all answers';b.style.cssText='margin:8px 0;padding:8px 12px;border:1px solid currentColor;border-radius:8px';b.onclick=async()=>{if(currentAuthUser?.id!==ownerId)return;const value=promptItems.map(q=>{const x=solved.get(q.id);return (getScannedQuestionNumber(q)??'?')+'. '+(x?.answer||'Unresolved')+(x?.reviewRequired?' [Review required]':'');}).join('\n');try{await navigator.clipboard.writeText(value);b.textContent='Copied!';}catch{const t=document.createElement('textarea');t.value=value;b.after(t);t.select();b.textContent='Select and copy';}};document.getElementById('ocr-status-box')?.after(b);}
        if(currentAuthUser?.id===ownerId && veAccountRole==='owner'){
          const panel=document.createElement('details');panel.id='ve-scan-diagnostics';
          const summary=document.createElement('summary');summary.textContent='Owner · Scan diagnostics · '+(veV3PreviewRequested()?'V3 requested':'Legacy mode');panel.append(summary);
          const pre=document.createElement('pre');pre.style.cssText='white-space:pre-wrap;overflow-wrap:anywhere;max-height:420px;overflow:auto;font-size:12px';
          pre.textContent=allQuestions().map(q=>{const x=solved.get(q.id);return JSON.stringify({number:getScannedQuestionNumber(q),ocr:q.scanStatus,ocrEvidence:q.ocrEvidence,localTranscription:q.localTranscription,needsImage:q.needsImage,choices:veScanChoices(q.question).length,question:q.question,answer:x?.answer,source:x?.localSolver?'browser calculation':x?.calculationChecked?'server calculation':x?.scanProvider||'pending',review:x?.reviewRequired,choiceConflict:x?veChoiceConflict(q.question,x.answer):null,requestedVersion:veV3PreviewRequested()?'v3':'legacy',actualVersion:x?.actualScanVersion||null,verificationStatus:x?.verificationStatus||null,pythonCheck:x?.pythonCheck||null,pythonInputEvidence:x?.pythonInputEvidence||null,pythonBatch:x?.pythonBatchInfo||null,pythonPlanDiagnostic:x?.pythonPlanDiagnostic||null,solveAttempts:x?.solveAttempts||null,error:questionErrors.get(q.id)},null,2);}).join('\n\n');
          if(veV3PreviewRequested()){
            const checks=allQuestions().map(q=>{const x=solved.get(q.id);return {number:getScannedQuestionNumber(q),...veV3DiagnosticChecks(q.question,x,'photo',x?.actualScanVersion,q.ocrEvidence),ocrRecoveryReaders:q.ocrRecoveryReaders||null};});
            pre.textContent=[JSON.stringify({diagnosticSummary:veV3DiagnosticSummary(checks),questionChecks:checks,photoReaders:pages.map(p=>({photo:p.photo,status:p.error?'failed':p.extracted?'read':'pending',model:p.readerModel||null,localOcrLanguages:p.image?.ocrLanguages||null,attempts:p.readerAttempts||[]}))},null,2),pre.textContent].filter(Boolean).join('\n\n');
          }
          if(perfMonitor){const heading=document.createElement('p');heading.textContent='Scan performance monitor';heading.className='font-semibold text-sm mt-2';performanceNode=document.createElement('pre');performanceNode.style.cssText='white-space:pre-wrap;overflow-wrap:anywhere;font-size:12px';panel.append(heading,performanceNode);paintPerformance();}
          const copy=document.createElement('button');copy.type='button';copy.textContent='Copy diagnostics';copy.style.cssText='margin:8px 0;padding:8px 12px;border:1px solid currentColor;border-radius:8px;font-size:13px';copy.addEventListener('click',async()=>{if(currentAuthUser?.id!==ownerId||veAccountRole!=='owner')return;const base=pre.dataset.baseDiagnostics??pre.textContent;pre.dataset.baseDiagnostics=base;const value=perfMonitor?JSON.stringify({performance:perfMonitor.snapshot()},null,2)+'\n\n'+base:base;try{await navigator.clipboard.writeText(value);copy.textContent='Copied!';}catch{pre.textContent=value;const range=document.createRange();range.selectNodeContents(pre);const selection=window.getSelection();selection.removeAllRanges();selection.addRange(range);copy.textContent='Selected — copy manually';}});panel.append(copy,pre);document.getElementById('ocr-status-box')?.after(panel);
        }
        const percent = total ? Math.min(99, Math.round(solved.size / total * 100)) : 0;
        statusText.textContent = `Solved ${solved.size}/${total} recognized questions`;
        pctText.textContent = `${percent}%`; bar.style.width = pctText.textContent;
      };
      // Independent local OCR, advisory only; never infer or shift printed numbers.
      // Use local OCR to choose orientation without guessing question numbers.
      async function vePrepareScanPhoto(file){
        const prepStop=perfMonitor?.begin('imagePreparation');
        const url=URL.createObjectURL(file);
        let worker,timer,expired=false,ocrLanguages='eng';
        const img=new Image();
        try{await new Promise((resolve,reject)=>{img.onload=resolve;img.onerror=reject;img.src=url;});}
        finally{URL.revokeObjectURL(url);prepStop?.();}
        function canvasFor(angle){
          const swap=Math.abs(angle)===90;
          const scale=Math.min(1,2400/Math.max(img.naturalWidth,img.naturalHeight));
          const w=Math.max(1,Math.round(img.naturalWidth*scale)),h=Math.max(1,Math.round(img.naturalHeight*scale));
          const c=document.createElement('canvas');c.width=swap?h:w;c.height=swap?w:h;
          const ctx=c.getContext('2d');ctx.fillStyle='#fff';ctx.fillRect(0,0,c.width,c.height);
          ctx.translate(c.width/2,c.height/2);ctx.rotate(angle*Math.PI/180);
          if(!veV3PreviewRequested())ctx.filter='contrast(1.12)';ctx.drawImage(img,-w/2,-h/2,w,h);return c;
        }
        const canvasStop=perfMonitor?.begin('imagePreparation');
        let original;try{original=canvasFor(0);}finally{canvasStop?.();}
        const ocrStop=perfMonitor?.begin('localOcr');
        let best={canvas:original,numbers:[],score:0,angle:0};
        const job=(async()=>{
          if(!window.Tesseract)await new Promise((resolve,reject)=>{
            const tag=document.createElement('script');tag.src='https://cdn.jsdelivr.net/npm/tesseract.js@6.0.1/dist/tesseract.min.js';tag.onload=resolve;tag.onerror=reject;document.head.appendChild(tag);
          });
          if(expired)return;
          if(veV3PreviewRequested()){
            try{worker=await window.Tesseract.createWorker(['eng','ell']);ocrLanguages='eng+ell';}
            catch(e){if(expired)return;worker=await window.Tesseract.createWorker('eng');}
          }else worker=await window.Tesseract.createWorker('eng');
          if(expired){await worker.terminate();worker=null;return;}
          const angles=original.width>original.height?[0,90,-90]:[0,180];
          for(const angle of angles){
            if(expired)break;
            const canvas=angle===0?original:canvasFor(angle);
            perfMonitor?.count('localOcrPasses');
            let result=await worker.recognize(canvas);
            // Keep a usable initial read before slower column/crop refinements.
            // The global deadline must not discard a completed recognition.
            if(veV3PreviewRequested()&&!expired)best=veV3RememberOcr(best,result,canvas,angle);
            if(angle===0&&veV3PreviewRequested()&&!expired&&original.width>=original.height*.8){
              try{
                const spread=await veV3ReadSpread(original,worker,()=>expired,perfMonitor);
                if(veV3PreferSpread(result,spread))result=spread;
              }catch{perfMonitor?.count('preprocessFallbacks');}
            }
            // Detect a central vertical whitespace gutter before attempting column OCR.
            if(!result.data.spreadNumbers&&angle===0&&canvas.width>=canvas.height*0.65&&!expired){
              const ctx=canvas.getContext('2d'),w=canvas.width,h=canvas.height;
              const pixels=ctx.getImageData(0,0,w,h).data;
              const density=x=>{let n=0,total=0;for(let y=Math.floor(h*.12);y<h*.96;y+=4){const p=(y*w+x)*4;n+=pixels[p]+pixels[p+1]+pixels[p+2]<420?1:0;total++;}return n/total;};
              let cut=0,lowest=1;for(let x=Math.floor(w*.43);x<w*.57;x+=3){const d=density(x);if(d<lowest){lowest=d;cut=x;}}
              if(cut&&lowest<.015&&density(Math.floor(w*.3))>.025&&density(Math.floor(w*.7))>.025){
                const parts=[];
                for(const [left,right] of [[0,cut],[cut,w]]){if(expired)break;const c=document.createElement('canvas');c.width=right-left;c.height=h;c.getContext('2d').drawImage(canvas,left,0,right-left,h,0,0,right-left,h);perfMonitor?.count('localOcrPasses');parts.push(await worker.recognize(c));}
                const nums=t=>[...String(t).matchAll(/^\s*(\d{1,4})[.)]\s+\S/gm)].map(m=>Number(m[1]));
                if(parts.length===2){const a=nums(parts[0].data.text),b=nums(parts[1].data.text);if(a.length>=3&&b.length>=3&&Math.max(...a)<Math.min(...b)){result={data:{text:parts.map(p=>p.data.text).join('\n'),confidence:Math.min(...parts.map(p=>p.data.confidence))}};}}
              }
            }
            if(expired)break;
            best=veV3RememberOcr(best,result,canvas,angle,Boolean(result.data.spreadNumbers));
            const numbers=veV3OcrNumbers(result.data);
            if(result.data.spreadNumbers)break;
            if(angle===0&&(veV3PreviewRequested()?veV3OcrOrientationReady(String(result.data.text||''),numbers,Number(result.data.confidence||0)):numbers.length>=8&&result.data.confidence>=75))break;
          }
        })();
        try{await Promise.race([job,new Promise(resolve=>{timer=setTimeout(()=>{expired=true;resolve()},22000)})]);}catch{}
        finally{clearTimeout(timer);expired=true;if(worker){try{await worker.terminate()}catch{}}ocrStop?.();}
        // Require affirmative OCR evidence before rotating; never assume landscape means sideways.
        if(best.angle!==0&&(best.numbers.length<3||best.score<35))best={canvas:original,numbers:[],angle:0};
        const encodeStop=perfMonitor?.begin('imagePreparation');try{return {base64:best.canvas.toDataURL('image/jpeg',0.91).split(',')[1],mimeType:'image/jpeg',digitEvidence:best.digitEvidence||[],marginEvidence:best.marginEvidence||[],localNumbers:best.numbers,localText:best.localText||'',localConfidence:best.confidence||0,rotation:best.angle,...(veV3PreviewRequested()?{ocrLanguages}:{})};}finally{encodeStop?.();}
      }
      async function extract(page) {
        if (page.extracted || page.duplicate) return;
        page.error = '';
        try {
          if (!page.image) {
            const hashStop=perfMonitor?.begin('imagePreparation');let hash;try{hash=await computeFileSha256(page.file);}finally{hashStop?.();}
            if (hashes.has(hash)) { page.duplicate = true; return; }
            statusText.textContent='Checking photo orientation and clarity…';
            try{page.image=await vePrepareScanPhoto(page.file);}catch{perfMonitor?.count('preprocessFallbacks');const stop=perfMonitor?.begin('imagePreparation');try{page.image=await fileToBase64(page.file,1800,0.9);}finally{stop?.();}}
            hashes.add(hash);
          }
          statusText.textContent = `Reading photo ${page.photo}/${pages.length}…`;
          const {base64: imageBase64, mimeType} = page.image;
          const localNumbers=page.image.localNumbers||[];
          const data = await call({operation: 'extract', imageBase64, mimeType});
          page.readerModel=data.model;
          if(veV3PreviewRequested())page.readerProvider=data.readerProvider||null;
          page.readerAttempts=(data.attempts||[]).map(({provider,status,reason})=>({provider,status,reason}));
          const aiNumbers=(data.questions||[]).map(q=>getScannedQuestionNumber(q)).filter(n=>n!==null);
          // OCR must agree on a meaningful consecutive run before it is used as a warning.
          const reliableLocal=localNumbers.length>=4&&localNumbers.every((n,i)=>i===0||n===localNumbers[i-1]+1);
          if(reliableLocal&&aiNumbers.length>=4&&(localNumbers[0]!==aiNumbers[0]||aiNumbers.some((n,i)=>i<localNumbers.length&&n!==localNumbers[i])))data.numberingConflict=true;
          if (!Array.isArray(data.questions) || !data.questions.length) throw new Error('No questions recognized.');
          const detectedNumbers=data.questions.map(q=>getScannedQuestionNumber({question:q.question}));
          const numbered=detectedNumbers.filter(n=>n!==null);
          const sequenceIssue=numbered.some((n,i)=>i>0&&n!==numbered[i-1]+1);
          page.numberingWarning=!!page.image.marginEvidence?.length||!!data.numberingConflict||sequenceIssue||numbered.length!==detectedNumbers.length;
          page.detectedRange=numbered.length?'Q'+Math.min(...numbered)+'–Q'+Math.max(...numbered):'unreadable numbers';
          const byText = new Set();
          page.questions = data.questions.flatMap((q, index) => {
            const key = q.question.trim().replace(/\s+/g,' ');
            if (!key || byText.has(key)) return [];
            byText.add(key);
            return [{...q, id: `p${page.photo}q${index+1}`, photoIndex: page.photo, photoTotal: pages.length}];
          });
          // Independent browser OCR is evidence only; never silently replace printed values.
          if(veV3PreviewRequested()){
            const stop=perfMonitor?.begin('ocrVerification');try{
            const localBlocks=veV3LocalBlocks(page.image.localText||'',page.questions.map(q=>getScannedQuestionNumber(q)).filter(n=>n!==null));
            for(const q of page.questions){
              if(q.ocrEvidence==='reader disagreement')continue;
              const margin=page.image.marginEvidence?.find(m=>m.candidate===getScannedQuestionNumber(q));
              if(margin){
                q.originalTranscription=q.question;
                q.scanStatus='UNREADABLE';
                q.ocrEvidence='uncertain printed number';
                q.marginEvidence=margin;
                continue;
              }
              // Treat the remote reader's own incomplete text as a hard hold.
              const marked=veV3MarkSymbols(q);
              if(marked.symbolIssues?.length||marked.ocrEvidence==='uncertain symbols — review original'){
                Object.assign(q,marked,{originalTranscription:q.question});
                continue;
              }
              if(q.scanStatus!=='OK')continue;
              const local=localBlocks.get(getScannedQuestionNumber(q));
              const suspect=page.image.digitEvidence?.filter(item=>item.id===getScannedQuestionNumber(q));
              const comparedLocal=veV3LocalLabelAliases(local);
              const cameraIssues=local?[...veV3SymbolRisks(local),...veV3CameraIssues(comparedLocal,q.question)]:[];
              const comparison=page.image.localConfidence>=75?veV3CompareLocalOcr(comparedLocal,q.question):'unavailable';
              Object.assign(q,veV3LocalReview(q,{local,suspect,cameraIssues,comparison}));

            }
            }finally{stop?.();}
          }else{
          const localBlocks=new Map();
          const localText=page.image.localText||'';
          const starts=[...localText.matchAll(/^\s*(\d{1,4})[.)]\s+(?=\S)/gm)];
          for(let i=0;i<starts.length;i++){const m=starts[i],n=Number(m[1]);const block=localText.slice(m.index,starts[i+1]?.index??localText.length);if(localBlocks.has(n))localBlocks.set(n,null);else localBlocks.set(n,block);}
          const signature=t=>(String(t).match(/\d+(?:\.\d+)?\s*(?:kVA|kW|MW|mW|kΩ|Ω|µF|μF|mA|Hz|rpm|V|A|W|%|H|s)(?![A-Za-z])/g)||[]).map(x=>x.replace(/\s/g,'').replace(/μ/g,'µ')).sort().join('|');
          for(const q of page.questions){
            const local=localBlocks.get(getScannedQuestionNumber(q));
            const lc=veScanChoices(local),ac=veScanChoices(q.question);
            if(q.ocrEvidence==='reader disagreement')continue;
            q.ocrEvidence='unavailable';
            if(local&&page.image.localConfidence>=75&&lc.length===4&&ac.length===4){
              q.ocrEvidence='compared';
              const ls=signature(local.slice(0,local.indexOf('A.'))),as=signature(q.question.slice(0,q.question.indexOf('A.')));
              const mismatch=(ls&&as&&ls!==as)||lc.some((c,i)=>signature(c.text)&&signature(ac[i].text)&&signature(c.text)!==signature(ac[i].text));
              if(mismatch){q.ocrEvidence='numeric disagreement';q.scanStatus='UNREADABLE';q.localTranscription=local;}
            }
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
        } catch (e) {
          page.error = e.message || 'Photo extraction failed.';
          if(Array.isArray(e.attempts))page.readerAttempts=e.attempts.map(({provider,status,reason})=>({provider,status,reason}));
        }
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
          const data = await measureRequest('solveRequest',()=>callSolveApi({...payload, scanConsent, verifyAccuracy:true}));
          ensureOwner();
          if(veV3PreviewRequested()&&data.scanVersion!=='v3')throw new Error('V3 response missing version marker. Legacy results rejected.');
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
              solved.set(q.id, {...item, actualScanVersion:data.scanVersion||'legacy',ocrEvidence:q.ocrEvidence||null,pythonBatchInfo:{status:data.pythonStatus||null,computed:data.pythonComputed??null,planned:data.pythonPlanned??null,rejected:data.pythonEvidenceRejected??null,durationMs:data.pythonDurationMs??null}, pythonPlanDiagnostic:veV3PreviewRequested()?data.pythonPlanDiagnostics?.find(d=>d.id===q.id)||null:null,solveAttempts:veV3PreviewRequested()?(item.pythonDirect===true?[]:data.attempts||[]):null,scanProvider:veV3PreviewRequested()&&item.pythonDirect===true?'python-v3-direct':data.model||provider, draftId, question:q.question, questionNumber:getScannedQuestionNumber({question:q.question}), reviewRequired:!!item.reviewRequired || veChoiceConflict(q.question,item.answer) || (veV3PreviewRequested()&&(q.ocrReviewRequired===true||/incomplete local OCR|local OCR disagrees/.test(q.ocrEvidence||''))), photoIndex:page.photo, photoTotal:pages.length, quickOnly:quickScan}); questionErrors.delete(q.id);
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
      async function runScan(){perfMonitor?.startRun();try{await runScanWork();}finally{perfMonitor?.finishRun();paintPerformance();}}
      async function runScanWork() {
        ensureOwner();
        pausedReason = ''; rateLimited = false;
        errorDetail.classList.add('hidden'); retryButton.classList.add('hidden');
        // Read pages sequentially and solve one batch at a time.
        for (const page of pages) { if (pausedReason) break; await extract(page); }
        // Bounded automatic targeted re-read: preserve original IDs and printed numbers.
        for(const page of pages){
          if(pausedReason||!page.extracted||!page.image)continue;
          const candidates=page.questions.filter(q=>q.scanStatus!=='OK'&&!q.digitEvidence&&(!veV3PreviewRequested()||!q.automaticRereadAttempted)&&q.ocrEvidence!=='reader disagreement'&&getScannedQuestionNumber(q)!==null);
          for(const q of candidates.slice(0,veV3PreviewRequested()?3:2)){
            const number=getScannedQuestionNumber(q);
            if(page.questions.filter(x=>getScannedQuestionNumber(x)===number).length!==1)continue;
            try{
              ensureOwner();
              statusText.textContent='Re-reading question '+number+' from original photo…';
              perfMonitor?.count('targetedRereads');
              if(veV3PreviewRequested())q.automaticRereadAttempted=true;
              const reread=await call({operation:'extract',targetQuestionNumber:number,imageBase64:page.image.base64,mimeType:page.image.mimeType,preferFallback:true,...(veV3PreviewRequested()&&page.readerProvider?{ocrAvoidProvider:page.readerProvider}:{})});
              ensureOwner();
              const match=reread.questions?.find(x=>x.scanStatus==='OK'&&getScannedQuestionNumber(x)===number);
              if(veV3PreviewRequested()&&veV3RecoverBoundedIntegral(q,match,page.readerProvider,reread.readerProvider)){
                q.rereadTranscription=match.question;
                q.ocrEvidence='two distinct AI readers agree; local OCR disagrees — review required';
                q.ocrRecoveryReaders=[page.readerProvider,reread.readerProvider];q.ocrReviewRequired=true;
                q.needsImage=false;q.scanStatus='OK';questionErrors.delete(q.id);continue;
              }
              if(veV3PreviewRequested()&&match&&(q.originalTranscription||veV3SymbolRisks(match.question).length)){
                q.rereadTranscription=match.question;
                q.ocrEvidence='uncertain symbols — review original';
                continue;
              }
              if(match&&q.localTranscription&&(veV3PreviewRequested()?veV3ReaderText(match.question)!==veV3ReaderText(q.question):veScanNorm(match.question)!==veScanNorm(q.question))){q.ocrEvidence='conflicting re-read — review original';continue;}
              if(match&&q.localTranscription){
                if(veV3PreviewRequested()&&veV3CanRecoverOcr(q,match,page.readerProvider,reread.readerProvider)){q.ocrEvidence='two distinct AI readers agree; local OCR disagrees — review required';q.ocrRecoveryReaders=[page.readerProvider,reread.readerProvider];q.scanStatus='OK';questionErrors.delete(q.id);continue;}
                q.ocrEvidence=veV3PreviewRequested()?'independent OCR recovery unconfirmed — review original':'AI re-read agrees; local OCR disagrees';continue;}
              if(match){q.question=match.question;q.needsImage=match.needsImage!==false;q.scanStatus='OK';questionErrors.delete(q.id);}
            }catch(e){if(veV3PreviewRequested()&&q.localTranscription)q.ocrEvidence='independent OCR recovery unavailable — local disagreement';questionErrors.set(q.id,e.message||'Targeted re-read failed');if(e.status===429||pausedReason)break;}
          }
          page.unreadableCount=page.questions.filter(q=>q.scanStatus!=='OK').length;
        }
        // Only complete, readable, explicitly text-only transcriptions qualify for local calculation.
        if(!veV3PreviewRequested())for(const page of pages){if(page.partial||page.overLimit||page.limitUncertain)continue;for(const q of page.questions){if(q.scanStatus!=='OK'||q.needsImage!==false||solved.has(q.id))continue;const local=veHybridTry(q.question,'photo');if(!local)continue;const draftId=`${uploadId}_${q.id}`;veQuickContext.set(draftId,{owner:ownerId,question:q.question,originalImage:page.image,image:null});solved.set(q.id,{...local,draftId,question:q.question,questionNumber:getScannedQuestionNumber({question:q.question}),photoIndex:page.photo,photoTotal:pages.length,quickOnly:quickScan});questionErrors.delete(q.id);}}
        await display(false);
        // Initial allocation by original page position: 10 / 5 / 5.
        // Each provider is serial internally, but the three queues run concurrently.
        const tried = new Map();
        for (let round=0; round<(veV3PreviewRequested()?1:3); round++) {
          const queues = Object.fromEntries(providerNames.map(p=>[p,[]]));
          for (const page of pages) {
            for (let i=0; i<page.questions.length; i++) {
              const q=page.questions[i];
              if (q.scanStatus !== 'OK' || solved.has(q.id)) continue;
              const preferred = veV3PreviewRequested()?'openrouter':i<10 ? 'groq' : i<15 ? 'gemini' : 'openrouter';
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
              // V3 text quick batches up to ten (server limit); vision remains three.
              const cap=quickScan&&!vision?(veV3PreviewRequested()?10:5):3;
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
              const reason = q.scanStatus !== 'OK' ? (q.ocrEvidence==='reader disagreement'?'Readers disagree on a number or unit. Compare with the original photo.':q.digitEvidence?'Check the digits and decimal points against the photo.':q.marginEvidence?'Check the printed question number against the original photo.':'Unreadable text') : questionErrors.get(q.id) || 'Not solved';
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
      const owner=currentAuthUser?.id;if(!owner)return null;
      const key=veHybridKey(question),cache=veHybridStore('cache',owner)||[];
      const existing=Array.isArray(cache)?cache.find(x=>x.key===key):null;
      // Recalculate on reuse to reject corrupted, stale or edited stored answers.
      const result=veHybridSolve(question,vaultData);if(!result)return null;
      if(existing&&existing.answer===result.answer){result.cacheHit=true;veHybridStat('cacheHits');}
      else {const next=[{key,answer:result.answer},...(Array.isArray(cache)?cache.filter(x=>x.key!==key):[])].slice(0,100);veHybridStore('cache',owner,next);}
      veHybridStat(source==='photo'?'localPhoto':'localTyped');return result;
    }


    // Owner V3 diagnostics: report evidence, not presumed correctness.
    function veV3ReviewReasons(question,item,ocrEvidence){
      const codes=[];
      const add=c=>{if(!codes.includes(c))codes.push(c);};
      const evidence=String(ocrEvidence||'').toLowerCase(),status=item?.verificationStatus||'';
      if(evidence.startsWith('two distinct ai readers agree'))add('ocr-recovered');
      else if(/disagree|conflict|unconfirmed/.test(evidence))add('ocr-disagreement');
      else if(evidence.startsWith('limited comparison'))add('ocr-incomplete');
      else if(evidence==='unavailable')add('ocr-unavailable');
      if(!item||!String(item.answer||'').trim()){add('unsolved');return codes;}
      if(veChoiceConflict(question,item.answer)||status==='choice-unconfirmed')add('choice-conflict');
      if(['python-disagreement','python-primary-disagreement','legacy-disagreement'].includes(status)||item.interpretationRepairStatus==='disagreement')add('calculation-or-reader-disagreement');
      if(status==='python-input-unconfirmed'||item.pythonInputEvidence?.status==='source-unconfirmed')add('source-input-unconfirmed');
      if(status==='interpretation-incomplete')add('interpretation-incomplete');
      if(item.answerFormatRecovered===true||status==='choice-format-recovered')add('answer-format-recovered');
      if(['python-no-matching-choice','python-ambiguous-choices','python-unparseable-choices'].includes(status))add('no-unique-choice');
      if(['python-missing-information','python-unsupported-or-invalid'].includes(status))add('python-unresolved');
      if(['python-direct-source-conditional','python-agreement-conditional','python-primary-conditional'].includes(status)&&item.pythonInputEvidence?.status==='source-matched'&&item.pythonCheck?.status==='unique-match')add('python-conditional');
      else if(item.reviewRequired===true&&!codes.includes('calculation-or-reader-disagreement'))add('not-independently-verified');
      return codes;
    }
    function veV3ReviewLabel(code){
      return ({'ocr-recovered':'Two AI readers agree; compare the original image.',
        'ocr-disagreement':'OCR readers disagree; verify the original symbols and values.',
        'ocr-incomplete':'Local OCR evidence incomplete; confirm source text.',
        'ocr-unavailable':'Independent local OCR evidence unavailable.',
        'choice-conflict':'Answer letter or value conflicts with the printed choices.',
        'calculation-or-reader-disagreement':'Calculation or interpretation disagrees with another result.',
        'source-input-unconfirmed':'Python input could not be grounded in the question.',
        'interpretation-incomplete':'Requested quantity or source givens are incomplete.',
        'answer-format-recovered':'Printed answer text recovered from the letter only.',
        'no-unique-choice':'Calculation does not identify one unique printed choice.',
        'python-unresolved':'Python could not complete the registered calculation.',
        'python-conditional':'Python calculated a matching answer; confirm source and assumptions.',
        'not-independently-verified':'Answer not independently verified.',
        'unsolved':'Question not solved.'})[code]||'Review the original question.';
    }
    function veV3DiagnosticChecks(question,item,input='photo',actualVersion=null,ocrEvidence=null){
      const answer=typeof item?.answer==='string'&&item.answer.trim()!=='';
      const choices=veScanChoices(question||'');
      const hasChoices=choices.length===4;
      const conflict=answer&&(hasChoices||/(?:^|\s)[A-D][.)]/.test(question||''))?veChoiceConflict(question,item.answer):null;
      const v=actualVersion||null;
      const evidence=String(ocrEvidence||'').toLowerCase();
      const independentOcr=input==='text'?'not-applicable-text':
        evidence.startsWith('two distinct ai readers agree')?'two-ai-readers-agree-local-disagreement':
        evidence.startsWith('limited comparison')?'limited-incomplete-local-ocr':
        /disagree|conflict/.test(evidence)?'disagreement':
        evidence==='full-text comparison'?'full-text-comparison':
        evidence==='compared'?'limited-numeric-comparison':
        evidence==='recovered — crop and independent ocr agree'?'independent-recovery-agreement':'unavailable';
      const check=item?.pythonCheck,status=item?.verificationStatus||null;
      const computed=veV3ComputedValue(check);
      const sourceMatched=item?.pythonInputEvidence?.status==='source-matched';
      let python='not-performed';
      if(check){
        if(!computed)python='unresolved';
        else if(status==='python-disagreement'||status==='python-primary-disagreement')python='disagreement';
        else if(!sourceMatched||v!=='v3')python='input-or-routing-unconfirmed';
        else if(conflict===true||['choice-unconfirmed','interpretation-incomplete','python-input-unconfirmed'].includes(status))python='answer-or-input-unconfirmed';
        else if(status==='python-direct-source-conditional'&&item.pythonDirect===true&&(!hasChoices||check.status==='unique-match'))python='direct-calculation-source-conditional';
        else if(['python-agreement-conditional','python-primary-conditional'].includes(status)&&check.status==='unique-match')python='agreement-source-conditional';
        else python='computed-not-verified';
      }
      return {choiceConflicts:conflict===null?'not-checked':conflict?'detected':'none-detected',
        reviewFlags:item?.reviewRequired===true?'required':item?.reviewRequired===false&&answer?'none':'unconfirmed',
        independentOcrVerification:independentOcr,
        actualV3Routing:v==='v3'?'confirmed':v?'unexpected-version':'unconfirmed',
        pythonCalculationVerification:python,reviewReasons:veV3ReviewReasons(question,item,input==='photo'?ocrEvidence:null)};
    }
    function veV3DiagnosticSummary(rows){
      const fields=['choiceConflicts','reviewFlags','independentOcrVerification','actualV3Routing','pythonCalculationVerification'];
      return {total:rows.length,...Object.fromEntries(fields.map(k=>[k,rows.reduce((out,row)=>{const label=row[k];out[label]=(out[label]||0)+1;return out;},{})]))};
    }


    // V3 only. Incomplete local evidence is not a contradiction. Never rewrite the AI transcription.
    function veV3OcrNumbers(data){
      const lines=String(data.text||'').split(/\r?\n/);
      return data.spreadNumbers?.slice(0,20)||[...new Set(lines.map(l=>l.match(/^\s*(?:Q(?:uestion)?\s*)?(\d{1,4})[.)]\s+\S/i)?.[1]).filter(Boolean).map(Number))].slice(0,20);
    }
    function veV3PreferSpread(raw,spread){
      const numbers=spread?.data?.spreadNumbers;
      if(!numbers||numbers.length<6||numbers.length>20)return false;
      const previous=veV3PageAnchors(raw.data.text);
      return numbers.length>previous.length||numbers.length===previous.length&&previous.every(n=>numbers.includes(n));
    }
    function veV3RememberOcr(best,result,canvas,angle,preferSpread=false){
      const data=result.data,numbers=veV3OcrNumbers(data);
      const words=String(data.text||'').match(/\b(?:the|of|is|and|motor|transformer|which|what|power|current|voltage)\b/gi)||[];
      const score=numbers.length*5+Math.min(words.length,80)+Number(data.confidence||0)/5;
      if(!preferSpread&&(score<best.score||score===best.score&&(!data.spreadNumbers||best.digitEvidence)))return best;
      return {canvas,numbers,score,angle,digitEvidence:data.digitEvidence,marginEvidence:data.marginEvidence,localText:String(data.text||''),confidence:Number(data.confidence||0)};
    }
    function veV3PageMaps(gray,w,h){
      if(w<700||h<500||w<h*.8||w*h>5760000)return [];
      const stride=w+1,sum=new Uint32Array(stride*(h+1)),ink=new Uint8Array(w*h);
      for(let y=0;y<h;y++){
        let row=0;
        for(let x=0;x<w;x++){
          row+=gray[y*w+x];sum[(y+1)*stride+x+1]=sum[y*stride+x+1]+row;
        }
      }
      const paper=new Uint8Array(w*h);
      const density=new Float64Array(w),r=Math.max(9,Math.round(w/90));
      for(let y=0;y<h;y++){
        const t=Math.max(0,y-r),b=Math.min(h,y+r+1);
        for(let x=0;x<w;x++){
          const l=Math.max(0,x-r),a=Math.min(w,x+r+1);
          const bg=(sum[b*stride+a]-sum[t*stride+a]-sum[b*stride+l]+sum[t*stride+l])/((a-l)*(b-t));
          const k=y*w+x;
          paper[k]=bg>155;ink[k]=bg<95?0:Math.max(0,Math.min(255,Math.round(510*(.91-gray[k]/bg))));
          if(y>h*.1&&y<h*.79&&ink[k]>84)density[x]++;
        }
      }
      // Suppress borders adjoining dark desk areas only on the OCR copy.
      for(let y=0;y<h;y++){
        for(const dir of [1,-1]){
          const start=y*w+(dir>0?0:w-1);let offset=0;
          while(offset<w*.18&&!paper[start+dir*offset])offset++;
          if(offset>1)for(let j=0;j<offset+2*r;j++)ink[start+dir*j]=0;
        }
      }
      const mean=(l,a)=>{let n=0;for(let i=Math.floor(l*w);i<Math.floor(a*w);i++)n+=density[i];return n/((a-l)*w)};
      let cut=0,min=Infinity;
      for(let p=.385;p<=.615;p+=.003){
        const d=mean(p-.02,p+.02);if(d+Math.abs(p-.5)*1.5<min){min=d+Math.abs(p-.5)*1.5;cut=p}
      }
      const side=Math.min(mean(.13,.34),mean(.66,.85));
      if(side<h*.008||min>side*.38)return [];
      return [[0,Math.round(w*cut)],[Math.round(w*cut),w]].map(([l,a])=>{
        const width=a-l,mid=(a+l)/2,step=Math.max(80,Math.round(h/8)),maps=[];
        for(let cy=0;cy<h+step;cy+=step){
          const points=[];
          for(let y=Math.max(0,cy-step);y<Math.min(h,cy+step);y++){
            for(let x=l+8;x<a-8;x+=2){
              if(ink[y*w+x]<100)continue;
              const u=(x-mid)/width;
              points.push(u,u*u,y-cy);
            }
          }
          const hist=new Float32Array(step*2+8);
          function score(s,c){
            hist.fill(0);let total=0;
            for(let i=0;i<points.length;i+=3){
              const j=Math.round(points[i+2]-width*(s*points[i]+c*points[i+1]));
              if(Math.abs(j)>step)continue;
              hist[step+j]++;total++;
            }
            let power=0;
            for(let i=2;i<hist.length-2;i++){
              const delta=hist[i-1]+2*hist[i]+hist[i+1];power+=delta*delta;
            }
            return power/Math.max(total,1);
          }
          let best=0,slope=0,curve=0;
          if(points.length>600){
            for(let s=-.18;s<=.18;s+=.015)for(let c=-.36;c<=.36;c+=.03){
              const v=score(s,c);if(v>best){best=v;slope=s;curve=c}
            }
          }
          maps.push([slope,curve]);
        }
        return {l,a,maps,step,ink};
      });
    }
    function veV3FlattenPage({l,a,maps,step,ink},w,h){
      const width=a-l,scale=Math.min(2.5,2400/h),W=Math.round(width*scale),H=Math.round(h*scale);
      const pixels=new Uint8ClampedArray(W*H);
      for(let y=0;y<H;y++){
        const line=y/scale,idx=Math.floor(line/step),t=line/step-idx;
        const [s,c]=maps[idx],[ns,nc]=maps[idx+1]||maps[idx];
        const slope=s+(ns-s)*t,curve=c+(nc-c)*t;
        for(let x=0;x<W;x++){
          const u=x/W-.5,v=line+width*u*(slope+curve*u),z=x/scale;
          if(v<0||v>=h-1||z>=width-1){pixels[y*W+x]=255;continue}
          const i=Math.floor(z),j=Math.floor(v),b=j*w+l+i,f=z-i,g=v-j;
          pixels[y*W+x]=255-((1-g)*((1-f)*ink[b]+f*ink[b+1])+g*((1-f)*ink[b+w]+f*ink[b+w+1]));
        }
      }
      return {pixels,W,H};
    }
    function veV3PageAnchors(text){
      const ids=[...String(text).matchAll(/^[ \t]*(?:Q(?:uestion)?\s*)?(\d{1,4})(?:[.)]\s*(?=[a-zA-Z])|[ \t]+(?=[A-Z][a-z]|A [A-Za-z]))/gm)].map(m=>Number(m[1]));
      // Prefer the longest ordered series, never interpolate absent IDs.
      const runs=[];
      for(const n of ids.slice(0,100)){
        const prev=runs.filter(r=>n>r.at(-1)&&n-r.at(-1)<=3).sort((a,b)=>b.length-a.length)[0]||[];
        runs.push([...prev,n]);
      }
      return runs.sort((a,b)=>b.length-a.length)[0]||[];
    }
    // Only locate margin evidence. Never replace the transcript or insert a missing ID.
    function veV3MarginTargets(tsv,anchors){
      const words=String(tsv||'').split(/\r?\n/).map(row=>row.split('\t'))
        .filter(r=>r[0]==='5'&&r[5]==='1'&&/^\d/.test(r[11]))
        .map(r=>({x:+r[6],y:+r[7],h:+r[9],raw:r[11],id:parseInt(r[11],10)}));
      const targets=[];
      for(let i=1;i<anchors.length&&targets.length<3;i++){
        const before=anchors[i-1],after=anchors[i];
        if(after-before!==2)continue;
        const left=words.filter(w=>w.id===before),right=words.filter(w=>w.id===after);
        if(left.length!==1||right.length!==1)continue;
        const a=left[0],b=right[0],scale=(a.h+b.h)/2;
        const candidates=words.filter(w=>w.y>a.y+scale&&w.y<b.y-scale&&w.h>=scale*.65&&w.h<scale*1.6&&Math.abs(w.x-(a.x+b.x)/2)<scale*.6);
        if(candidates.length===1)targets.push({...candidates[0],before,after});
      }
      return targets;
    }
    function veV3MarginCrop(pixels,W,H,{x,y,h},ratio){
      const left=x-3,top=y-4,width=3+Math.round(h*ratio),height=h+8;
      if(left<0||top<0||left+width>W||top+height>H||h<5||h>180)return null;
      const out=new Uint8ClampedArray((width+2)*(height+2)).fill(255);
      for(let row=0;row<height;row++){
        const p=(top+row)*W+left;
        out.set(pixels.subarray(p,p+width),1+(row+1)*(width+2));
      }
      return {pixels:out,W:width+2,H:height+2};
    }
    async function veV3MarginEvidence(data,numbers,pixels,W,H,read,stop){
      const out=[];
      for(const target of veV3MarginTargets(data.tsv,numbers)){
        const seen=[];
        for(const ratio of [1.25,1.45]){
          if(stop())break;
          const crop=veV3MarginCrop(pixels,W,H,target,ratio);
          if(!crop)continue;
          const value=String(await read(crop)).trim();
          if(/^[1-9]\d{0,3}$/.test(value))seen.push(Number(value));
        }
        if(!seen.length)continue;
        const {before,after}=target;
        out.push({before,after,observed:seen,candidate:seen.find(n=>n>before&&n<after)??null,reviewRequired:true});
      }
      return out;
    }
    // Keep OCR disagreements as evidence only. No inference from the expected result.
    async function veV3DigitEvidence(data,numbers,pixels,W,H,read,stop){
      const words=String(data.tsv||'').split(/\r?\n/).map(s=>s.split('\t')).filter(r=>r[0]==='5');
      const suspects=[];
      let id=null;
      for(const r of words){
        const word=r[11]||'';
        if(r[5]==='1'&&/^\d{1,4}(?:[.)]|$)/.test(word)){
          const n=parseInt(word,10);
          id=numbers.includes(n)?n:null;
          continue;
        }
        const conf=Number(r[10]);
        if(id===null||!Number.isFinite(conf)||conf<0||!/^\D?\d{3,6}$/.test(word))continue;
        const value=word;
        if(conf>=(word.replace(/^\D/,'').length>=4?85:60))continue;
        const [x,y,w,h]=r.slice(6,10).map(Number);
        if(![x,y,w,h].every(Number.isInteger)||w<5||w>360||h<5||h>100||x<1||y<2||x+w>=W||y+h+2>H)continue;
        suspects.push({id,value,conf,x,y,w,h});
      }
      const evidence=[];
      for(const {id,value,conf,x,y,w,h} of suspects.sort((a,b)=>a.conf-b.conf).slice(0,4)){
        const item={id,value,confidence:Math.round(conf),reviewRequired:true};
        evidence.push(item);
        if(stop())continue;
        // An oversized quoted word can include the adjacent answer label.
        const isolated=/^[“”"'‘’]/.test(value)&&w>h*(value.length-1)*1.3;
        const span=isolated?Math.round(h*(value.length-1)*2/3):w;
        const width=span+14,height=h+16;
        const buf=new Uint8ClampedArray(width*height).fill(255);
        for(let j=0;j<h+4;j++){
          const k=(y-2+j)*W+x+w-span-1;
          buf.set(pixels.subarray(k,k+span+2),(j+6)*width+6);
        }
        if(isolated){
          for(let k=0;k<buf.length;k++)if(k<width*10||buf[k]>=145)buf[k]=255;
        }else if(/^\d+$/.test(value)){
          // Boost faint, narrow marks near the baseline in otherwise blank gaps.
          for(let i=7;i<width-7;i++){
            let top=255,bottom=255;
            for(let j=0;j<h;j++){
              const v=buf[(j+8)*width+i];
              if(j<h*.68)top=Math.min(top,v);
              else bottom=Math.min(bottom,v);
            }
            if(top>=245&&bottom>=150&&bottom<235){
              for(let j=Math.ceil(h*.68);j<h;j++){
                const k=(j+8)*width+i;
                if(buf[k]<235)buf[k]=0;
              }
            }
          }
        }
        try{
          const second=String(await read({pixels:buf,W:width,H:height})).trim();
          if(/^-?\d+(?:\.\d+)?$/.test(second))item.reread=second;
        }catch{/* Low confidence still requires review. */}
      }
      return evidence;
    }
    async function veV3ReadSpread(canvas,worker,stop,monitor){
      const w=canvas.width,h=canvas.height;
      if(w<700||h<500||w<h*.8)return null;
      const pixels=canvas.getContext('2d').getImageData(0,0,w,h).data;
      const gray=new Uint8Array(w*h);
      for(let i=0;i<gray.length;i++)gray[i]=Math.round(.299*pixels[4*i]+.587*pixels[4*i+1]+.114*pixels[4*i+2]);
      const maps=veV3PageMaps(gray,w,h),parts=[];
      for(const map of maps){
        if(stop())return null;
        const {W,H,pixels}=veV3FlattenPage(map,w,h);
        const c=document.createElement('canvas');c.width=W;c.height=H;
        const ctx=c.getContext('2d'),image=ctx.createImageData(W,H);
        for(let i=0;i<pixels.length;i++){
          image.data[i*4]=image.data[i*4+1]=image.data[i*4+2]=pixels[i];
          image.data[i*4+3]=255;
        }
        ctx.putImageData(image,0,0);
        monitor?.count('localOcrPasses');
        const {data}=await worker.recognize(c,{},{text:true,tsv:true});
        c.width=c.height=1;
        const numbers=veV3PageAnchors(data.text);
        if(numbers.length<3)return null;
        let evidence=[],digitEvidence=[];
        try{
          const readCrop=async (crop,digitsOnly=true)=>{
            c.width=crop.W;c.height=crop.H;
            const raster=ctx.createImageData(c.width,c.height);
            for(let j=0;j<crop.pixels.length;j++){
              raster.data.fill(crop.pixels[j],4*j,4*j+3);raster.data[4*j+3]=255;
            }
            ctx.putImageData(raster,0,0);
            monitor?.count('localOcrPasses');
            return (await worker.recognize(c,{tessedit_pageseg_mode:'8',tessedit_char_whitelist:digitsOnly?'0123456789':'0123456789.-'})).data.text;
          };
          evidence=await veV3MarginEvidence(data,numbers,pixels,W,H,readCrop,stop);
          digitEvidence=await veV3DigitEvidence(data,numbers,pixels,W,H,crop=>readCrop(crop,false),stop);
        }catch{monitor?.count('preprocessFallbacks');}
        parts.push({numbers,text:data.text,confidence:data.confidence,evidence,digitEvidence});
      }
      if(parts.length!==2||parts[0].numbers.at(-1)>=parts[1].numbers[0])return null;
      return {data:{text:parts.map(p=>p.text).join('\n'),confidence:Math.min(...parts.map(p=>p.confidence)),digitEvidence:parts.flatMap(p=>p.digitEvidence),marginEvidence:parts.flatMap(p=>p.evidence),spreadNumbers:parts.flatMap(p=>p.numbers)}};
    }
    function veV3LocalBlocks(text,knownNumbers){
      const blocks=new Map(),known=new Set(knownNumbers),s=String(text||'');
      // Never infer an ID from position. Weaker boundaries require an adjacent
      // consecutive printed ID and are used only to locate local OCR evidence.
      const marks=[...s.matchAll(/^[ \t]*(?:[_~][ \t]*)?(?:(?:[vVtT][.]?|Q(?:uestion)?)[ \t]*)?(\d{1,4})([.)][ \t]*(?=[^\s\d])|[.)][ \t]+(?=\d)|[ \t]+(?=(?:[A-Z][a-z]|[A-Z]\s+[a-zA-Z]|[|I]f\b)))/gm)]
        .map(m=>({id:Number(m[1]),index:m.index,weak:!/[.)]/.test(m[2])}));
      const candidates=marks.filter(({id,index,weak})=>known.has(id)&&(!weak||! /^(?:V|A(?! [A-Z]{2,}\b)|Hz|Volts?|Amps?|Watts?|Ohms?|Turns?|Degrees?)\b/i.test(s.slice(index).replace(/^\s*\d+\s+/,''))));
      const accepted=candidates.filter(({id,weak},i)=>!weak||candidates[i-1]?.id===id-1||candidates[i+1]?.id===id+1);
      for(let i=0;i<accepted.length;i++){
        const {id,index}=accepted[i];
        blocks.set(id,blocks.has(id)?null:s.slice(index,accepted[i+1]?.index??s.length));
      }
      return blocks;
    }
    // Only compare Greek lookalikes in explicit answer-label positions, never
    // substitute letters in a formula, a unit, or the primary transcription.
    function veV3LocalLabelAliases(value){
      if(!value)return value;
      return String(value).replace(/(^|[ \t\n])([ΑΒϹ])[.)](?=\s|[+−-]?\d)/g,(m,lead,ch)=>lead+({Α:'A',Β:'B',Ϲ:'C'})[ch]+m.at(-1));
    }
    // A complete, single-reader question may receive a *conditional* candidate.
    // Preserve every local discrepancy and original text. No conflict is certified.
    function veV3LocalReview(q,{local,suspect,cameraIssues=[],comparison='unavailable'}={}){
      if(q.scanStatus!=='OK'||q.marginEvidence||q.ocrEvidence==='reader disagreement'||veV3SymbolRisks(q.question).length)return q;
      const labels=veScanChoices(q.question);
      const eligible=q.needsImage===false&&getScannedQuestionNumber(q)!==null&&labels.length===4&&new Set(labels.map(c=>veScanNorm(c.text))).size===4;
      const disagreement=Boolean(suspect?.length||cameraIssues.length||comparison==='numeric disagreement');
      if(!disagreement)return {...q,ocrEvidence:comparison,ocrReviewRequired:!['compared','full-text comparison'].includes(comparison),...(local&&comparison!=='compared'?{localTranscription:local}:{})};
      return {...q,originalTranscription:q.question,localTranscription:local, digitEvidence:suspect?.length?suspect:undefined,
        symbolIssues:cameraIssues,scanStatus:eligible?'OK':'UNREADABLE',
        ocrEvidence:eligible?'local OCR disagrees — provisional calculation; review original':'numeric disagreement',ocrReviewRequired:true};
    }
    function veV3CameraIssues(local,remote){
      if(!local)return [];
      const issues=[];
      // Choice rows spanning two columns may be flattened A,C,B,D.
      const labels=[...local.matchAll(/(?:^|\s)([A-D])[.)](?=\s|[\d+−-])/gm)].map(m=>m[1]).join('');
      if(labels.includes('ACBD')||(/(?:^|\n)\s*A[.)]\s+.+\s+C[.)]\s+/m.test(local)&&!labels.endsWith('ABCD')))issues.push('choice-order');
      // Independent decimal check even if confidence is low or choices are damaged.
      const readings=t=>[...t.matchAll(/(?<![\d.,])([0-9]+(?:\.[0-9]+)?)\s*(mA|µA|μA|kV|kW|kΩ|mV|V|A|Ω|W|Hz|dB|%)(?![\p{L}\d])/gu)];
      const a=readings(local),b=readings(remote);
      const key=x=>x[2]+':'+x[1],digits=x=>key(x).replace('.','');
      const left=new Set(a.map(key)),right=new Set(b.map(key));
      const unmatched=new Set(a.filter(x=>!right.has(key(x))).map(digits));
      if(b.some(x=>!left.has(key(x))&&unmatched.has(digits(x))))issues.push('decimal-disagreement');
      // Compare individual choice labels, including bare values. A swap must
      // not disappear merely because the two pages contain the same numbers.
      const options=text=>[...text.matchAll(/(?:^|\n|[ \t]+)([A-D])[.)][ \t]*([+−-]?(?:\d+(?:\.\d+)?|\.\d+))[ \t]*([a-zA-ZµμΩ%]*?)(?=[ \t]+[A-D][.)]|[ \t]*(?:\n|$))/g)]
        .map(m=>[m[1],m[2].replace('−','-'),m[3].replace('μ','µ')]);
      const la=options(local),ra=options(remote);
      if(la.some(([label,n,u])=>ra.some(([k,v,t])=>k===label&&(Number(n)!==Number(v)||u!==t))))issues.push('choice-value-conflict');
      if(/\d/.test(local)&&/\d/.test(remote)){
        const values=t=>[...t.matchAll(/(?<![\d.,])([+−-]?\d+(?:\.\d+)?)\s*(Amps?|Volts?|Watts?|dBm|dB|mA|µA|μA|kV|kW|kΩ|mV|V|A|Ω|W|Hz|%)(?![\p{L}\d])/gu)]
          .map(m=>[m[2].replace('μ','µ').replace(/^Amps?$/,'A').replace(/^Volts?$/,'V').replace(/^Watts?$/,'W'),Number(m[1].replace('−','-'))]);
        const x=values(local),y=values(remote);
        if(!issues.includes('decimal-disagreement')){
          const units=new Set(x.map(([u])=>u));
          for(const u of units){
            const left=x.filter(([t])=>t===u).map(([,v])=>v).sort((a,b)=>a-b);
            const right=y.filter(([t])=>t===u).map(([,v])=>v).sort((a,b)=>a-b);
            if(right.length&&(left.length!==right.length||left.some((v,i)=>v!==right[i]))){
              issues.push('quantity-conflict');break;
            }
          }
        }
      }
      return issues;
    }

function veV3SymbolCanonical(value){
 const {scripts}=veV3Registry();
 return String(value??'').normalize('NFC').replace(/μ/g,'µ').replace(/−/g,'-')
  .replace(/([A-Za-z])[’'](?=\s*\()/g,'$1′').replace(/([A-Za-z])(?:['’′]{2})(?=\s*\()/g,'$1″')
  .replace(/<=/g,'≤').replace(/>=/g,'≥').replace(/!=/g,'≠')
  .replace(/([_^])\{([+-]?(?:\d+|[a-zA-Z]))\}/g,'$1$2')
  .replace(/[⁰¹²³⁴⁵⁶⁷⁸⁹⁺⁻ⁿⁱ]+|[₀₁₂₃₄₅₆₇₈₉₊₋ₐₑₕᵢⱼₖₗₘₙₒₚᵣₛₜᵤᵥₓ]+/g,x=>scripts[x[0]][0]+[...x].map(c=>scripts[c][1]).join(''))
  .replace(/\bX(?:_?[lLcC]|ₗ)(?=\s*=)/g,m=>'X_'+(/c/i.test(m)?'C':'L'))
  .replace(/([+-])[ \t]+(?=\d|\.\d)/g,'$1')
  .replace(/(?<![\p{L}\p{N}.,])(\d+(?:\.\d+)?)\s*%\s*(?=(?:(?:leading|lagging)\s+)?(?:power factor|PF)\b)/giu,(m,n)=>String(Number(n)/100)+' ');
}
function veV3OcrEvidencePart(value){
 const source=veV3SymbolCanonical(value).replace(/^\s*(?:[vVtT][.]?\s+)?\d{1,4}[.)]\s+/,'');
 // Case-sensitive SI units and explicit compound-unit notation.
 const atom=/(?:°[CF]|[°′″%]|(?:da|[QRYZEPTGMkhdcmunpµfazyrq])?(?:ohms?|Wb|Hz|VA|var|Wh|Ah|Pa|Bq|Gy|Sv|kat|mol|rad|sr|lm|lx|eV|cd|bit|V|A|W|F|H|Ω|S|T|J|N|C|K|L|l|m|s|g)|volts?|amperes?|amps?|watts?|hertz|farads?|henries|henry|joules?|newtons?|dBm|dBW|dB|pu|rpm|rps|min|hr|h|day|turns?|bar|atm|psi|hp|BTU|btu|cal|ft|in|yd|lb)(?:\^[+-]?\d+|[23])?/u.source;
 const unit=atom+'(?:[ \\t]*[·⋅*/×][ \\t]*'+atom+')*';
 const mantissa=/[+-]?(?:(?:\d{1,3}(?:,\d{3})+|\d+)(?:\.\d+)?|\.\d+)/u.source;
 const numeric=new RegExp('(?<![\\p{L}\\p{N}_.^])('+mantissa+')(?:(?:[eE]([+-]?\\d+))|(?:[ \\t]*[×xX*][ \\t]*10[ \\t]*\\^[ \\t]*([+-]?\\d+)))?(?:[ \\t]*('+unit+')(?![\\p{L}\\p{N}_^]))?','gu');
 const tokens=[...source.matchAll(numeric)].map(m=>{
   const exponent=m[2]??m[3],number=Number(m[1].replace(/,/g,'')+(exponent===undefined?'':'e'+exponent));
   const u=(m[4]||'').replace(/\s+/g,'').replace(/(?:^|(?<=[·⋅*/×]))u(?=[A-Za-zΩ])/g,'µ').replace(/[⋅×*]/g,'·')
     .replace(/(?:^|(?<=[·*/]))([A-Za-zµΩ]+)([23])(?=$|[·*/])/g,'$1^$2').replace(/\bturns?\b/g,'turns').replace(/(^|[·*/])(volts?|amperes?|amps?|watts?|hertz|farads?|henries|henry|joules?|newtons?)(?=$|[·*/^])/g,(_,lead,word)=>lead+({volt:'V',volts:'V',ampere:'A',amperes:'A',amp:'A',amps:'A',watt:'W',watts:'W',hertz:'Hz',farad:'F',farads:'F',henry:'H',henries:'H',joule:'J',joules:'J',newton:'N',newtons:'N'})[word]).replace(/(^|[·*/])([QRYZEPTGMkhdcmunpµfazyrq]?)(?:ohms?)(?=$|[·*/^])/g,'$1$2Ω');
   return {value:Number.isFinite(number)&&!(number===0&&Number(m[1].replace(/,/g,''))!==0)?number:null,unit:u};
 });
 // Do not let a malformed or partial exponent masquerade as a valid literal.
 if(/(?:\d|\.)[eE][+-](?!\d)|(?:\d|\.)[eE](?![\p{L}\p{N}+-])/u.test(source))tokens.push({value:null,unit:''});
 const rest=source.replace(numeric,' ');
 const symbols=[...rest.matchAll(/[\p{Script=Greek}µ]|(?:\^|_)[+-]?(?:\d+|[A-Za-z])|[∠∡∫∮∑∏√∛∜∂∇∞≤≥≠≈≡±∓×÷·⋅∥⊥∈∉∪∩⊂⊆⊃⊇∧∨¬⇒⇔→←↔⟨⟩∝∴∵∆°′″=<>/]/gu)].map(m=>m[0]);
 // Preserve source quantity labels and binary operators as comparison evidence.
 const labels=[...source.matchAll(/(?<![\p{L}\p{N}_])([A-Za-z](?:_[A-Za-z0-9]+|[A-Za-z0-9]{0,4})?)\s*(?==)/gu)].map(m=>'label:'+m[1]);
 const operators=[...source.matchAll(/(?<=\d)[+-](?=\d)/g)].map(m=>'operator:'+m[0]);
 const structural=[...rest.matchAll(/\b(?:sin|cos|tan|cot|sec|csc|sinh|cosh|tanh|arcsin|arccos|arctan|log|ln|lim|det|exp|max|min)\b|[∬∭≃≅∅∣\u0305\u0307\u20d7]|(?<![\p{L}\p{N}])([a-zA-Z])(?=\s*(?:[′″]?\(|[+*/^=]|-\s*\w\b))|(?<=[a-zA-Z)])\s*[+*-](?=\s*(?:[a-zA-Z]\b|\())/gu)].map(m=>'math:'+m[0].trim());
 const expressions=[...rest.matchAll(/(?<![\p{L}\p{N}])(?:[A-Za-z][′″]?\([a-zA-Z]\)|[a-zA-Z](?:\s*[+*/=-]\s*[A-Za-z])+(?![\p{L}\p{N}])|[a-zA-Z](?=\s*\^)|[a-zA-Z]\s*[+*-]\s*\d+\b)/gu)].map(m=>'expr:'+m[0].replace(/\s/g,''));
 symbols.push(...labels,...operators,...structural,...expressions);
 const qualifiers=[...source.toLowerCase().matchAll(/\b(?:star|wye|delta|y[- ]connected|balanced|unbalanced|line[- ]to[- ]line|line[- ]to[- ]neutral|peak[- ]to[- ]peak|normally\s+(?:open|closed)|(?:in|out of)\s+phase|(?:line|phase)\s+(?:voltage|current)|not|except|leading|lagging|primary|secondary|series|parallel|increase|decrease|minimum|maximum|gauge|absolute|atmospheric|pressurized|semimajor|semiminor|semitransverse|semiconjugate|nonlinear|linear|irreversible|reversible|instantaneous|ideal|nonideal|non-ideal|joint|conditional|ac|dc|rms|peak)\b/g)].map(m=>m[0].replace(/\s+/g,' '));
 return {tokens,symbols,qualifiers};
}
function veV3OcrTokens(value){return veV3OcrEvidencePart(value).tokens;}
// Locate a complete A-D suffix, not a unit such as "5 A." in the stem.
function veV3OcrSections(value){
 const s=veV3SymbolCanonical(value),marks=[...s.matchAll(/(?:^|\s)([A-D])[.)]\s*/g)];
 const tail=marks.slice(-4);
 if(tail.length===4&&tail.map(x=>x[1]).join('')==='ABCD'){
  const parts=[s.slice(0,tail[0].index),...tail.map((m,i)=>s.slice(m.index+m[0].length,tail[i+1]?.index??s.length))];
  if(parts.every(x=>x.trim()))return parts;
 }
 return [s];
}
function veV3OcrSignature(value){
 const parts=veV3OcrSections(value);
 return JSON.stringify(parts.length===5?parts.map(veV3OcrEvidencePart):veV3OcrEvidencePart(parts[0]));
}

// Source of truth. Generate the embedded browser copy and Python aliases with tools/sync-symbols.mjs.
function veV3Registry(){
 if(veV3Registry.cache)return veV3Registry.cache;
 const tex={};
 const pair=(chars,names)=>{const keys=[...chars],values=names.split(' ');if(keys.length!==values.length)throw Error(chars);keys.forEach((k,i)=>tex[k]='\\'+values[i])};
 pair('αβγδεζηθικλμνξπρστυφχψω','alpha beta gamma delta varepsilon zeta eta theta iota kappa lambda mu nu xi pi rho sigma tau upsilon varphi chi psi omega');
 pair('ΓΔΘΛΞΠΣΥΦΨΩ','Gamma Delta Theta Lambda Xi Pi Sigma Upsilon Phi Psi Omega');
 pair('×÷·⋅±∓≤≥≠≈≡∝∞∑∏∫∬∭∮∂∇∠∥⊥∈∉∪∩⊂⊆⊃⊇∧∨¬⇒⇔→←↔∴∵','times div cdot cdot pm mp leq geq neq approx equiv propto infty sum prod int iint iiint oint partial nabla angle parallel perp in notin cup cap subset subseteq supset supseteq land lor neg Rightarrow Leftrightarrow to leftarrow leftrightarrow therefore because');
 Object.assign(tex,{'µ':'\\mu','−':'-','°':'{}^{\\circ}','′':'\\prime','″':'\\prime\\prime','√':'\\sqrt{}','∛':'\\sqrt[3]{}','∜':'\\sqrt[4]{}','%':'\\%','≃':'\\simeq','≅':'\\cong','∅':'\\emptyset','∧':'\\wedge','∣':'\\mid','ϕ':'\\phi'});
 for(const op of 'sin cos tan cot sec csc sinh cosh tanh log ln lim det max min exp arcsin arccos arctan'.split(' '))tex[op]='\\'+op;
 const scripts={};
 for(const [chars,plain,mark] of [['⁰¹²³⁴⁵⁶⁷⁸⁹⁺⁻ⁿⁱ','0123456789+-ni','^'],['₀₁₂₃₄₅₆₇₈₉₊₋ₐₑₕᵢⱼₖₗₘₙₒₚᵣₛₜᵤᵥₓ','0123456789+-aehijklmnoprstuvx','_']])
  [...chars].forEach((c,i)=>{scripts[c]=mark+plain[i];tex[c]=mark+'{'+plain[i]+'}'});
 const unitAliases={'Ω':'Ω','kΩ':'kΩ','MΩ':'MΩ'};
 for(const unit of ['F','H','A','V','W','Ω','s','m','C'])unitAliases['u'+unit]='µ'+unit;
 return veV3Registry.cache=Object.freeze({tex:Object.freeze(tex),scripts:Object.freeze(scripts),unitAliases:Object.freeze(unitAliases)});
}
function veV3SymbolRisks(value){
 const s=String(value??'');
 const checks=[
 ['uncertain-unit',/\bm\?\/s\b|\d\s*(?:iF|[kM]?Q|kw|m\?\/s|kg\/m[’'?]|m\/s\?)(?!\p{L})/u],
 ['uncertain-power',/(?:\b[jx]\?\s*=|\be[~*]\s*\(|\^\s*(?:[+−-]\s*)?$)/m],
 ['decimal-separator',/\b\d+,\d{1,2}\b(?=\s*(?:kvar|[kMµmun]?[VAWFHΩ]|Hz|%)(?![a-zA-Z]))/],
 ['uncertain-operator',/\)\s*\(\s*\d[^()\n]{0,20}\bj\b/],
 ['check-derivative',/\bdifferentiable\b/i.test(s)?/\bf\(\w\)\s*=\s*0\b/:null],
 ['choice-label',/^[ \t]*(?:[A-D][a-d]\.|\d[A-D]\.|[A-D]\d+\s*$|[a-d]\.\s+tl\b)/m]
 ];
 return checks.filter(([,re])=>re?.test(s)).map(([name])=>name);
}

function veV3MarkSymbols(q){
 if(q.scanStatus!=='OK')return q;
 const symbolIssues=veV3SymbolRisks(q.question);
 return symbolIssues.length?{...q,scanStatus:'UNREADABLE',symbolIssues,ocrEvidence:'uncertain symbols — review original'}:q;
}
    function veV3CompareTokenLists(local,remote){
      if(local.length!==remote.length)return 'conflict';
      let incomplete=!local.length;
      for(let i=0;i<local.length;i++){
        if(local[i].value===null||remote[i].value===null||local[i].value!==remote[i].value)return 'conflict';
        if(local[i].unit&&remote[i].unit&&local[i].unit!==remote[i].unit)return 'conflict';
        if(local[i].unit!==remote[i].unit)incomplete=true;
      }
      return incomplete?'incomplete':'agree';
    }
    function veV3CompareOcrPart(local,remote){
      const a=veV3OcrEvidencePart(local),b=veV3OcrEvidencePart(remote),n=veV3CompareTokenLists(a.tokens,b.tokens);
      if(n==='conflict')return 'conflict';
      const qa=a.qualifiers.join('|'),qb=b.qualifiers.join('|');
      if(qa!==qb&&qa&&qb)return 'conflict';
      if(qa!==qb)return 'incomplete';
      const same=JSON.stringify(a.symbols)===JSON.stringify(b.symbols);
      if(!same&&a.symbols.length&&b.symbols.length)return 'conflict';
      if(!same)return 'incomplete';
      return n==='agree'||a.symbols.length&&a.tokens.length===0&&b.tokens.length===0?'agree':'incomplete';
    }
    function veV3CompareLocalOcr(local,remote){
      if(!local)return 'unavailable';
      const stem=t=>veV3OcrSections(t)[0];
      const stemCheck=veV3CompareOcrPart(stem(local),stem(remote));
      if(stemCheck==='conflict')return 'numeric disagreement';
      const lc=veScanChoices(local),rc=veScanChoices(remote);
      let incomplete=stemCheck!=='agree'||lc.length!==4||rc.length!==4;
      if(lc.length===4&&rc.length===4){
        for(let i=0;i<4;i++){
          const c=veV3CompareOcrPart(lc[i].text,rc[i].text);
          if(c==='conflict')return 'numeric disagreement';
          if(c!=='agree'&&!veScanEqual(lc[i].text,rc[i].text))incomplete=true;
        }
      }
      if(incomplete&&lc.length===4&&rc.length===4&&!veV3SymbolRisks(local).length&&
        veV3ReaderText(stem(local))===veV3ReaderText(stem(remote))&&lc.every((c,i)=>c.letter===rc[i].letter&&veV3ReaderText(c.text)===veV3ReaderText(rc[i].text)))return 'full-text comparison';
      return incomplete?'limited comparison — incomplete local OCR':'compared';
    }
    // Comparison only: safe typography aliases, never change source characters such as p/µ or Q/Ω.
    function veV3ReaderText(text){
      return veV3SymbolCanonical(text).replace(/[’‘]/g,"'").replace(/[“”]/g,'"').replace(/\s+/g,' ').trim();
    }
    // A fully specified inline integral is not a picture-dependent diagram.
    // Recover only if a distinct reader explicitly confirms all printed text,
    // bounds, choices and text-only sufficiency. Never infer missing notation.
    function veV3RecoverBoundedIntegral(q,match,firstReader,secondReader){
      if(!q||!match||q.marginEvidence||q.digitEvidence||q.numberConflict||match.numberConflict||q.ocrEvidence==='reader disagreement'||
        !['gemini','groq','openrouter'].includes(firstReader)||!['gemini','groq','openrouter'].includes(secondReader)||firstReader===secondReader||
        match.scanStatus!=='OK'||match.needsImage!==false||getScannedQuestionNumber(q)===null||getScannedQuestionNumber(q)!==getScannedQuestionNumber(match)||
        veV3SymbolRisks(q.question).length||veV3SymbolRisks(match.question).length||veV3ReaderText(q.question)!==veV3ReaderText(match.question))return false;
      const a=veScanChoices(q.question),b=veScanChoices(match.question);
      if(a.length!==4||b.length!==4||new Set(a.map(c=>veScanNorm(c.text))).size!==4)return false;
      const stem=q.question.split(/\n\s*A[.)]/)[0];
      return /^\s*\d+[.)]\s*Evaluate\s+∫[₀₁₂₃₄₅₆₇₈₉]+[⁰¹²³⁴⁵⁶⁷⁸⁹]+\s*[0-9x+−–*/^().⁰¹²³⁴⁵⁶⁷⁸⁹ -]+\s+dx[.?]?\s*$/.test(stem);
    }
    function veV3CanRecoverOcr(q,match,firstReader,secondReader){
      return q?.ocrEvidence==='numeric disagreement'&&!!q.localTranscription&&
        !!match&&match.scanStatus==='OK'&&getScannedQuestionNumber(q)!==null&&getScannedQuestionNumber(q)===getScannedQuestionNumber(match)&&
        ['gemini','groq','openrouter'].includes(firstReader)&&['gemini','groq','openrouter'].includes(secondReader)&&firstReader!==secondReader&&
        q.needsImage===false&&match.needsImage===false&&veScanChoices(q.question).length===4&&veScanChoices(match.question).length===4&&
        veV3ReaderText(q.question)===veV3ReaderText(match.question);
    }

    function veShowV3TextDiagnostics(data,question) {
      const host=document.getElementById('auto-result-wrapper');
      if(!host)return;
      const panel=document.createElement('details');
      panel.id='ve-v3-text-diagnostics';
      const title=document.createElement('summary');
      title.textContent='Owner · V3 Text Solver diagnostics';
      const checks=(data.problems||[]).map(item=>({number:getScannedQuestionNumber({question}),answer:item.answer,...veV3DiagnosticChecks(question,item,'text',data.scanVersion,null),verificationStatus:item.verificationStatus??null,pythonCheck:item.pythonCheck??null,pythonInputEvidence:item.pythonInputEvidence??null}));
      const fields={input:'text',ocrTested:false,scanVersion:data.scanVersion,diagnosticSummary:veV3DiagnosticSummary(checks),questions:checks,
        pythonStatus:data.pythonStatus??null,pythonComputed:data.pythonComputed??null,
        pythonPlanned:data.pythonPlanned??null,pythonProposed:data.pythonProposed??null,
        pythonEvidenceRejected:data.pythonEvidenceRejected??null,
        performanceV3:data.performanceV3??null,
        providerAttempts:(data.attempts||[]).map(({provider,status,reason,durationMs})=>({provider,status,reason,durationMs})),
        verificationStatus:data.problems?.[0]?.verificationStatus??null,
        pythonInputEvidence:data.problems?.[0]?.pythonInputEvidence??null,scanStatus:data.scanStatus??null};
      const json=JSON.stringify(fields,null,2);
      const pre=document.createElement('pre');
      pre.textContent=json;
      const copy=document.createElement('button');
      copy.type='button';
      copy.textContent='Copy diagnostics';
      copy.onclick=async()=>{
        try {await navigator.clipboard.writeText(json);showToast('Diagnostics copied.');}
        catch {showToast('Copy the diagnostic text shown below.');}
      };
      panel.open=true;
      panel.append(title,copy,pre);
      host.append(panel);
    }

    async function solveCurrentText() {
      const textV3=veV3PreviewRequested();
      if(textV3&&(!currentAuthUser?.id||veAccountRole!=='owner')){
        showToast('Scan V3 Text Solver is restricted to Owner accounts.');return;
      }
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
      if(textV3&&textPrompt.length>12000){showToast('Paste one question, up to 12,000 characters.');return;}
      const scanConsent=await veAskScanPermission('text');if(!scanConsent)return;
      document.getElementById('ve-v3-text-diagnostics')?.remove();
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
        const quickText=!textV3&&veMode==='quick';
        const owner=currentAuthUser?.id;
        const local = textV3 ? null : veHybridTry(textPrompt,'typed');
        const data = textV3
          ? await callSolveApi({operation:'batch',batchQuestions:[{id:'typed1',question:textPrompt,needsImage:false}],
              scanConsent,verifyAccuracy:true,quickAnswer:false})
          : local ? {problems:[local]} : await callSolveApi({textPrompt,scanConsent,verifyAccuracy:true,quickAnswer:quickText});
        if (owner !== currentAuthUser?.id) return;
        if(textV3&&data.scanVersion!=='v3')throw new Error('V3 response missing version marker. Legacy results rejected.');
        if(textV3&&(!Array.isArray(data.problems)||data.problems.length!==1)){
          throw new Error('V3 did not return exactly one text result.');
        }

        const problems = Array.isArray(data.problems) && data.problems.length ? data.problems : [data];
        const withIds=problems.map((item,i)=>({...item,...(textV3?{question:textPrompt,actualScanVersion:'v3'}:{}),
          draftId:`w_${Date.now()}_text${i}`,quickOnly:quickText}));
        for(const item of withIds) veQuickContext.set(item.draftId,{owner,question:item.question,image:null});
        const savedCount = await renderAutoResultCards(withIds,{save:false});
        if(textV3&&owner===currentAuthUser?.id)veShowV3TextDiagnostics(data,textPrompt);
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
      const answer='<div class="ve-scan-answer"><span>'+ (draft.reviewRequired?'Provisional answer · Review required':'Answer') +'</span><strong>'+escapeHtml(draft.answer)+'</strong><small>'+ (draft.pythonDirect?'Python calculation · Confirm the source values and assumptions':draft.calculationChecked?'Calculation checked — confirm givens':'AI answer · Not independently verified')+'</small></div>';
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
        pythonDirect: item.pythonDirect === true,
        reviewReasons:veV3PreviewRequested()?veV3ReviewReasons(item.question||'',item,item.ocrEvidence):[],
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
          const detailButton=card.querySelector('button');
          if(veV3PreviewRequested()&&!veV3CanReuseDetail(veResults.find(x=>x.draftId===draft.id),veQuickContext.get(draft.id))){detailButton.textContent='Solution unavailable';detailButton.disabled=true;}
          detailButton.onclick=()=>veOpenSolution(draft.id);
          if(longReview){const detail=document.createElement('details');detail.className='text-xs text-amber-300';const title=document.createElement('summary');title.className='cursor-pointer';title.textContent='Why review is needed';const reason=document.createElement('p');reason.className='mt-1 break-words';reason.textContent=draft.answer;detail.append(title,reason);card.appendChild(detail);}
          if(veQuickContext.get(draft.id)?.originalImage){
            const re=document.createElement('button');re.type='button';re.className='text-xs text-amber-300 underline';re.textContent=veV3PreviewRequested()?'Re-read original photo':draft.reviewRequired?'Review original choices':'Re-read choices';re.onclick=()=>veRecheckChoice(draft.id);card.appendChild(re);
          }
          if(draft.reviewRequired){const note=document.createElement('p');note.className='text-xs text-amber-300';note.textContent=draft.reviewReasons.length?draft.reviewReasons.map(veV3ReviewLabel).join(' '):'Needs review — verify the original question and choices.';card.appendChild(note);}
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
        if (!draft.quickOnly && !save) {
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
      const { data, error } = await supabaseClient.auth.signInWithPassword({
        email,
        password
      });

      if (error || !data.user) {
        if (btn) btn.disabled = false;
        showAuthError(error?.message || 'Invalid email or password.');
        return;
      }

      veClearV3ScanPermission();
      currentAuthUser = data.user;
      localStorage.setItem(STORAGE_LAST_EMAIL_KEY, email);

      try {
        const profile = await fetchOrCreateProfile(data.user);
        await loadUserIntoPortal(profile);
      } catch (err) {
        showAuthError(err.message || 'Could not load profile.');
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

      veClearV3ScanPermission();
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
    function veCanUsePrivateFormulas(){return !!currentAuthUser?.id&&veAccountRole==='owner';}
    function veVaultAccessUI(){
      const allowed=veCanUsePrivateFormulas();
      const tile=document.getElementById('ve-labs-formula-tile'),label=document.getElementById('ve-labs-formula-access'),role=document.getElementById('ve-vault-role'),base=document.getElementById('ve-foundation-formula-count');
      if(tile){tile.disabled=!allowed;tile.hidden=!allowed;tile.classList.toggle('hidden',!allowed);}
      if(label)label.textContent=allowed?(veLabsFormulaItems.size?veLabsFormulaItems.size+' early-access formulas':'Early access · loading / unavailable'):'Owner only';
      if(role)role.textContent=veAccountRole==='owner'?'Owner · Development':veAccountRole==='beta'?'Beta · Experimental':'Regular · Stable';
      if(base)base.textContent=vaultData.filter(x=>x.type==='FORMULA'&&!veLabsFormulaItems.has(x)).length+' formulas · all accounts';
      const badge=document.getElementById('vault-count-badge');
      if(badge)badge.textContent=vaultData.filter(x=>!veLabsFormulaItems.has(x)||allowed).length+' Library Items';
    }
    function veClearLabsFormulas(){
      veLabsFormulaGeneration++;
      for(let i=vaultData.length-1;i>=0;i--)if(veLabsFormulaItems.has(vaultData[i]))vaultData.splice(i,1);
      veLabsFormulaItems.clear();
      if(activeVaultScope==='labs')veVaultView('MENU');
      veVaultAccessUI();
      if(document.getElementById('vault-list'))filterVault();
    }
    async function veLoadLabsFormulas(){
      veVaultAccessUI();
      if(!veCanUsePrivateFormulas()||!supabaseClient)return;
      const uid=currentAuthUser.id, generation=veLabsFormulaGeneration;
      try{
        const {data,error}=await supabaseClient.from('ve_labs_formulas').select('entry').order('title');
        if(error)throw error;
        if(generation!==veLabsFormulaGeneration||currentAuthUser?.id!==uid||!veCanUsePrivateFormulas())return;
        for(const row of data||[]){
          const item=row.entry;
          if(!item||item.type!=='FORMULA'||!item.title||vaultData.some(x=>x.title===item.title))continue;
          vaultData.push(item);veLabsFormulaItems.add(item);
        }
        veVaultAccessUI();
        if(document.getElementById('vault-list'))filterVault();
      }catch(e){if(generation===veLabsFormulaGeneration&&currentAuthUser?.id===uid){const el=document.getElementById('ve-labs-formula-access');if(el)el.textContent='Early-access formulas unavailable';}console.warn('VoltLabs formula loading failed',e);}
    }
    function veCanUseEngineering(){return !!currentAuthUser?.id&&['owner','beta'].includes(veAccountRole);}
    function veV3CameraAccess(){
      const btn=document.getElementById('ve-v3-capture');
      if(btn)btn.hidden=!(currentAuthUser?.id&&veAccountRole==='owner'&&veV3PreviewRequested());
    }
    function veEngAccessUI(){veV3CameraAccess();const ok=veCanUseEngineering(),tile=document.getElementById('ve-eng-tile'),label=document.getElementById('ve-eng-access');if(tile)tile.disabled=!ok;if(label)label.textContent=ok?'Beta / Owner':'🔒 Beta access';if(!ok){const panel=document.getElementById('ve-vault-engineering');if(panel&&!panel.classList.contains('hidden'))veVaultView('MENU');document.getElementById('ve-eng-fields')?.replaceChildren();const answer=document.getElementById('ve-eng-answer');if(answer)answer.textContent='';const extra=document.getElementById('ve-eng-power');if(extra){extra.hidden=true;extra.replaceChildren();}}}
    function veResetRole(preserveClock=false){
      document.getElementById('ve-scan-diagnostics')?.remove();
      if(!preserveClock){veClockRoleRefresh=null;veSolveClockClear();}else document.getElementById('ve-solve-clock')?.remove();
      const hybrid=document.getElementById('ve-hybrid-stats');if(hybrid){hybrid.open=false;hybrid.querySelectorAll('[data-hybrid]').forEach(e=>e.textContent='0');}
      window.veResetBoardPilot?.();window.veResetMockMonitor?.();
      const ownerMockSwitch=document.getElementById('ve-owner-mock-switch');if(ownerMockSwitch)ownerMockSwitch.hidden=true;
      window.veResetUserDirectory?.();
      veAccountRole='regular';veClearLabsFormulas();veEngAccessUI();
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
      veAccountRole=['owner','beta'].includes(data?.role)?data.role:'regular';veEngAccessUI();
      veClockRoleRefresh=null;
      if(!veSolveClockAllowed())veSolveClockClear();else if(veSolveClock)veSolveClockPaint();
      document.getElementById('ve-account-role').textContent='Account: '+({owner:'Owner · Development',beta:'Beta · Experimental',regular:'Regular · Stable'}[veAccountRole]);
      document.getElementById('ve-owner-center').hidden=veAccountRole!=='owner';
      if(veAccountRole==='owner'){const ownerMockSwitch=document.getElementById('ve-owner-mock-switch');if(ownerMockSwitch)ownerMockSwitch.hidden=false;document.getElementById('ve-board-pilot').hidden=false;document.getElementById('ve-mock-access').hidden=true;window.veShowBoardPilot?.();}
      if(veAccountRole==='owner'){veShowOwnerStats();veLoadNotifications();veLoadBetaRequests();}else if(veAccountRole==='regular'){veLoadBetaStatus();}
      await veLoadLabsFormulas();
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
    async function loadUserIntoPortal(user) {
      await veLoadRole();
      if(veExpireDeck(user))await persistUserProfile(user);
      user = await syncUserStreakOnLogin(user);
      const localState = readLocalExerciseQuizState(user);
      const existingDeck =
        (Array.isArray(localState?.dailyItems) && localState.dailyItems.length > 0) ||
        (Array.isArray(user.dailyItems) && user.dailyItems.length > 0);

      if (existingDeck) {
        activeExerciseSubject = normalizeSubject(localState?.subject) || normalizeSubject(user.dailySubject) || 'EE';
        selectedGateSubject = activeExerciseSubject;
        selectedQuizMode = veDeckMode(localState?.dailyItems?.length?localState.dailyItems:user.dailyItems);
        exerciseDeckOpened = Boolean(localState?.exerciseDeckOpened);
        user = await ensureExerciseQuizSet(user, false);
      } else {
        activeExerciseSubject = null;
        selectedGateSubject = null;
        selectedQuizMode = 'MIXED';
        exerciseDeckOpened = false;
      }

      currentUserProfile = user;

      const firstName = escapeHtml(user.name.split(' ')[0]);
      const initials = escapeHtml(user.name.split(' ').map(n => n[0]).join('').substring(0, 2).toUpperCase() || 'EE');

      document.getElementById('header-welcome').innerHTML = `Welcome back, <span class="text-slate-200 font-medium">Future Engr. ${firstName}</span>`;
      veRenderStreak(user);
      const homeDate=document.getElementById('ve-home-date');if(homeDate)homeDate.textContent=new Intl.DateTimeFormat('en-PH',{weekday:'long',month:'long',day:'numeric',timeZone:'Asia/Manila'}).format(new Date());

      document.getElementById('profile-initials').textContent = initials;
      document.getElementById('profile-name').textContent = user.name;
      document.getElementById('profile-email').textContent = user.email;
      document.getElementById('calculator-model').value = normalizeCalculatorModel(currentAuthUser?.user_metadata?.calculator_model);
      document.getElementById('calculator-pref-status').textContent = 'Optional: tailors calculator instructions for new AI solutions. Quiz scores and saved solutions are unchanged.';

      document.getElementById('exam-schedule-select').value =
        String(user.batch || '').startsWith('September') ? '2027-09-03T08:00:00+08:00' : '2027-04-26T08:00:00+08:00';
      updateTargetExam();

      syncRatingDisplay(user);

      renderWorkedSolutions(user);
      renderExerciseQuestions(user);
      filterVault();
      refreshPrcCountdown();

      document.getElementById('auth-screen').classList.add('hidden');
      const appShell = document.getElementById('main-app-shell');
      appShell.classList.remove('hidden');
      // Animate individual tab views, not the shell: a transformed ancestor breaks fixed navigation.
      appShell.classList.remove('animate-view');
      switchTab(veRouteTab(),false);
    }

    function requestLogout() {
      document.getElementById('logout-modal').classList.remove('hidden');
    }

    function closeLogoutModal() {
      document.getElementById('logout-modal').classList.add('hidden');
    }

    async function confirmLogout() {
      veClearV3ScanPermission();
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
      selectedQuizMode = 'MIXED';
      setRegStep(false);
      restoreLastLoginEmail();
      document.getElementById('main-app-shell').classList.add('hidden');
      document.getElementById('auth-screen').classList.remove('hidden');
    }

    function veRouteTab(){return location.pathname==='/quiz.html'?'quiz':location.pathname==='/mock-exam.html'?'mock':'home';}
    window.addEventListener('popstate',()=>{if(getActiveUser())switchTab(veRouteTab(),false);});
    function switchTab(tabName, updateRoute=true) {
      if(tabName==='guide'&&!veCanUseEngineering()){showToast('Scan is temporarily under maintenance. Available to Owner and Beta testers only.');return;}
      if(updateRoute){const path=tabName==='quiz'?'/quiz.html':tabName==='mock'?'/mock-exam.html':'/';const destination=path+(veV3PreviewRequested()?'?scan=v3':'');if(location.pathname+location.search!==destination)history.pushState(null,'',destination);}
      ['home', 'guide', 'quiz', 'mock', 'vault', 'analytics'].forEach(t => {
        document.getElementById(`tab-${t}`).classList.add('hidden');
      });
      const activeSection = document.getElementById(`tab-${tabName}`);
      activeSection.classList.remove('hidden');
      document.querySelectorAll('.nav-btn').forEach(btn => {
        btn.classList.toggle('active', btn.dataset.tab === (tabName==='mock'?'quiz':tabName));
      });
      const expiryUser=getActiveUser();if(expiryUser&&veExpireDeck(expiryUser)){persistUserProfile(expiryUser).catch(()=>{});updateExerciseProgressUI(expiryUser);}
      if (tabName === 'quiz') {
        const user=getActiveUser();
        if(user){
          if(exerciseDeckOpened && normalizeSubject(user.dailySubject || activeExerciseSubject)) {
            ensureExerciseQuizSet(user,false).then(u=>renderExerciseQuestions(u)).catch(()=>showToast('Could not restore quiz.'));
          } else renderExerciseQuestions(user);
        }
      }
      if (tabName === 'mock') {const panel=document.getElementById('ve-board-pilot');if(panel&&!panel.hidden){panel.open=true;window.veShowBoardPilot?.();}}
      if (tabName === 'vault') {
        veVaultView('MENU');
      }
      if (tabName === 'home'||tabName === 'analytics') window.veRefreshMockMonitor?.();
      if (tabName === 'analytics') {
        renderAnalyticsBreakdown(getActiveUser());
        const coachUser=getActiveUser();if(coachUser?.id)veSyncVaultHistory('coach').then(()=>{if(getActiveUser()?.id===coachUser.id&&!document.getElementById('tab-analytics').classList.contains('hidden'))veCoachRender(getActiveUser());}).catch(()=>{});
      }
      window.scrollTo({ top: 0, behavior: tabName==='vault'?'auto':'smooth' });
      if(tabName!=='vault')typesetMath(activeSection);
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
            <span class="text-[11px] font-mono-code font-bold text-amber-400">Ans: ${escapeHtml(item.answer)}</span>
          </div>

          <p class="text-xs text-white font-semibold leading-relaxed">${formatQuestionInline(item.question)}</p>

          ${isApplicableField(item.itemType==='THEORY'?item.keypoints:vePrefixKeypoints(item.question,item.keypoints)) ? `
          <div class="bg-[#0A192F] border border-sky-400/25 rounded-xl p-2.5 space-y-1">
            <div class="text-[10px] font-bold uppercase text-sky-400">Keypoints &amp; Core Concept</div>
            <div class="text-[11px] text-slate-300 leading-relaxed">${formatSolutionText(item.itemType==='THEORY'?item.keypoints:vePrefixKeypoints(item.question,item.keypoints))}</div>
          </div>` : ''}

          ${isApplicableField(item.formula) ? `
          <div class="space-y-1.5">
            <div class="text-[10px] font-bold uppercase text-amber-400">Formula</div>
            <div class="math-sheet-box ve-centered-formula text-xs">${formatSolutionText(item.formula)}</div>
            ${buildFormulaExtrasHtml({
              title: item.question,
              formula: item.formula,
              shortcut: item.shortcut,
              calc: ''
            }, `wg-f-${item.id}`, false)}
          </div>` : ''}

          <div class="space-y-1">
            <div class="text-[10px] font-bold uppercase text-emerald-400">Solution Steps</div>
            <div class="math-sheet-box ve-fit-solution text-xs">${formatSolutionText(item.steps)}</div>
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
        ['Electric Circuits 1','Circuits'],['Electric Circuits 2'],['Electric Circuits 3'],['Electrical Machines 1','Transformers','DC machines'],['Electrical Machines 2','Induction motors','Synchronous machines'],['Electrical Apparatus and Devices','Electrical apparatus and devices'],['Power Plant and Substation Engineering','Power plant engineering','Substation design'],['Power Systems and Distribution','Power systems'],['Electrical System and Illumination Design','Electrical wiring design','Illumination'],['Electronics and Industrial Electronics','Electronics','Industrial electronics','Electronic communications'],['Electric Instruments','Instrumentation'],['Feedback Control Systems','Feedback control systems'],['Research Methods','Research methods'],['Electromagnetics','Electrostatics','Electromagnetics']],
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
      return (VE_HANDBOOK_GROUPS[item.cat]||[]).find(g=>g.slice(1).some(x=>x.toLowerCase()===t))?.[0]||veVaultTopic(item);
    }
    const VE_HANDBOOK_STARTERS=["ohm's law and basic dc power","conductor resistance and temperature","series and parallel resistance","voltage divider (unloaded)","current divider (two parallel resistors)","kirchhoff's current and voltage laws","delta-wye & wye-delta impedance transform","millman's theorem (parallel voltage-source branches)","thevenin and norton source equivalence","maximum power transfer theorem (ac & dc)","waveform rms and average","complex ac power","series rlc resonance & quality factor","balanced three-phase power (line values)","two-wattmeter method (power & angle)","exponent, radical and logarithm laws","factoring and inequality rules","quadratic formula & discriminant","right triangle and fundamental trigonometric identities","derivatives of common functions & chain rule","differentiation product and quotient rules","basic antiderivatives and u-substitution","standard integration formulas & integration by parts"];
    function veHandbookKey(item){return [item.cat,item.type||'',veVaultTopic(item),item.title].join('|');}
    function veHandbookGroup(item){return item.cat+' · '+veHandbookTopic(item);}
    function veHandbookSort(a,b){
      const order=['EE','ESAS','MATH','MY'],rank=(arr,v)=>{const x=arr.indexOf(v);return x<0?999:x;};
      return rank(order,a.cat)-rank(order,b.cat)||rank((VE_HANDBOOK_GROUPS[a.cat]||[]).map(g=>g[0]),veHandbookTopic(a))-rank((VE_HANDBOOK_GROUPS[b.cat]||[]).map(g=>g[0]),veHandbookTopic(b))||veHandbookTopic(a).localeCompare(veHandbookTopic(b))||rank(VE_HANDBOOK_STARTERS,String(a.title).toLowerCase())-rank(VE_HANDBOOK_STARTERS,String(b.title).toLowerCase())||((a.type==='FORMULA'?0:1)-(b.type==='FORMULA'?0:1));
    }
    function veHandbookStorageKey(){return 've-handbook-v1:'+(currentAuthUser?.id||'guest')+':'+activeVaultScope+':'+activeVaultType;}
    function veHandbookLast(){try{return localStorage.getItem(veHandbookStorageKey())||'';}catch{return '';}}
    function veHandbookRemember(item){try{localStorage.setItem(veHandbookStorageKey(),veHandbookKey(item));}catch{}}
    function veHandbookSection(label,html,kind='',open=false){return html?'<details class="ve-handbook-section '+kind+'"'+(open?' open':'')+'><summary>'+escapeHtml(label)+'</summary><div class="ve-handbook-section-body">'+html+'</div></details>':'';}
    const VE_HANDBOOK_SHORTCUTS={
      'Series and parallel resistance':{formula:'$R_p=\\frac{R_1R_2}{R_1+R_2}$',note:'Two positive parallel resistors only; for more, use the reciprocal sum or combine pairs successively.',example:'For 6 Ω and 3 Ω: (6 × 3) ÷ (6 + 3) = 2 Ω.',derive:'$\\left(\\frac1{R_1}+\\frac1{R_2}\\right)^{-1}=\\frac{R_1R_2}{R_1+R_2}$',solve:'Given Rp = 4 Ω and R1 = 6 Ω, find R2. Enter (6×X)÷(6+X)−4 as a zero expression, activate SOLVE in COMP if supported, and start at X=10. Expected positive root: 12 Ω. Check by substitution; exclude X=−6.'},
      'Equal-distance average speed':{formula:'$v_{avg}=\\frac{2v_1v_2}{v_1+v_2}$',standard:'$v_{avg}=\\frac{d_{total}}{t_{total}}$',note:'Two equal-distance legs at positive speeds, without stops. Use total distance / total elapsed time otherwise.',example:'2 × 30 × 60 ÷ (30 + 60) = 40 km/h.',derive:'$\\frac{2d}{d/v_1+d/v_2}=\\frac{2v_1v_2}{v_1+v_2}$'}
    };
    function veHandbookSolution(item,how){
      if(Array.isArray(item.workedSteps)&&item.workedSteps.length){
        return '<div class="ve-handbook-computation">'+item.workedSteps.map(s=>'<div class="ve-computation-step'+(s.label==='Final answer'?' ve-computation-answer':'')+'"><div class="ve-computation-label">'+escapeHtml(s.label)+'</div><div class="ve-computation-value">'+formatSolutionText(s.value)+'</div></div>').join('')+'</div>';
      }
      if(!how)return '';
      const parts=String(how).split(/(\$\$[\s\S]*?\$\$|\\\[[\s\S]*?\\\]|\\\([\s\S]*?\\\)|\$[^$\n]+\$)/g);
      const lines=parts.map((p,i)=>i%2?p:p.replace(/;\s+/g,';\n')).join('');
      return '<div class="ve-handbook-computation ve-computation-existing">'+formatSolutionText(lines)+'</div>';
    }

    // Original, static study diagrams and formula-selection cues. No network or AI calls.
    function veHandbookExtras(item){
      const enh=getFormulaEnhancement(item),special=VE_HANDBOOK_SHORTCUTS[item.title],shortcut=special?.formula||item.shortcut||enh.shortcut||'',note=special?.note||item.shortcutNote||enh.shortcutNote||'',practice=item.practiceQ||enh.practiceQ||'',how=item.howToUse||enh.howToUse||'';
      const conditions=veFormulaConditionText(item,item.condition||item.note||'');
      const sharedFormula=item.type==='FORMULA'&&['EE','ESAS','MATH'].includes(item.cat)&&!veLabsFormulaItems.has(item);
      const sg=item.solveGuide;
      const solveHtml=sg?'<p class="ve-handbook-note">'+escapeHtml(sg.condition)+'</p><div class="ve-computation-label">COMP · enter zero expression</div><div class="ve-handbook-input">'+formatCalculatorText(sg.expression)+'</div><div class="ve-solve-meta"><span>Initial X: <strong>'+escapeHtml(item.title==='Conductor resistance and temperature'?0:sg.guess)+'</strong> (starting guess only)</span><span class="text-emerald-300">Result: <strong>'+escapeHtml(sg.result)+'</strong></span></div><p class="ve-guess-hint">Hint: This initial value is a calculator starting estimate, not given data. Choose a valid value in the expected domain; avoid undefined expressions and check the result.</p><div class="ve-handbook-models"><p><strong>Canon F-789SGA:</strong> SOLVE → select X if prompted → initial X.</p><p><strong>Casio fx-570MS:</strong> SHIFT + CALC (SOLVE) → initial X → follow prompt.</p></div><p class="ve-handbook-note">Check the root by substitution. Other roots or nonconvergence are possible. Manual-based; not physically tested.</p><p class="ve-handbook-note"><a class="underline" target="_blank" rel="noopener noreferrer" href="'+escapeHtml(sg.canonReference)+'">Canon manual</a> · <a class="underline" target="_blank" rel="noopener noreferrer" href="'+escapeHtml(sg.casioReference)+'">Casio manual</a></p>':'';
      const guide=VE_FORMULA_CALCULATOR_GUIDES.get(item.title);
      const calc=isApplicableField(item.calc)?String(item.calc):'';
      const cleanApproach=String(guide?.approach||'').replace(/^Substitute consistent numerical values into the applicable formula\.\s*/i,'').replace(/^Existing worked input:\s*/i,'');
      const norm=s=>String(s||'').replace(/[\s.;]/g,'').toLowerCase();
      const approach=cleanApproach&&norm(cleanApproach)!==norm(calc)&&norm(cleanApproach)!==norm(special?.example)?cleanApproach:'';
      const canon=String(guide?.canon||'COMP').replace(/\s*\(normal calculation\)/i,'');
      const casio=String(guide?.casio||'COMP').replace(/\s*\(general calculation\)/i,'');
      const calcText=guide||calc||special?.example?('<div class="ve-handbook-calc">'+(calc?'<div class="ve-computation-label">Calculator input</div><div class="ve-handbook-input">'+formatCalculatorText(calc)+'</div>':'')+(approach?'<p>'+escapeHtml(approach)+'</p>':'')+(!calc&&special?.example?'<p>'+escapeHtml(special.example)+'</p>':'')+'<div class="ve-handbook-models"><p><strong>Canon F-789SGA:</strong> '+escapeHtml(canon)+'</p><p><strong>Casio fx-570MS:</strong> '+escapeHtml(casio)+'</p></div><p class="ve-handbook-note">Exact keys require model verification.</p></div>'):'';
      return (conditions?'<div class="ve-vault-study-copy text-slate-300"><strong class="text-amber-300">'+(sharedFormula?'Where to use':'When to use')+'</strong><div>'+formatSolutionText(conditions)+'</div></div>':'')
      +veHandbookSection(sharedFormula?'Guide: Where and how to use':'How to choose and use each formula',veHandbookVisual(item),'ve-handbook-visual',sharedFormula)
      +veHandbookSection('Worked Example · How to use', (practice?'<div class="ve-vault-study-copy"><strong class="text-amber-300">Sample question</strong><div>'+formatSolutionText(practice)+'</div></div>':'')+(how||item.workedSteps?'<div class="ve-vault-study-copy"><strong class="text-emerald-300">Computation</strong>'+veHandbookSolution(item,how)+'</div>':'')+(item.exampleStatus==='original-study-example-review-pending'?'<p class="ve-handbook-note">Original practice example · technical review pending.</p>':''),'ve-handbook-worked')
      +veHandbookSection('Shortcut Formula',shortcut?'<div class="math-sheet-box ve-centered-formula">'+formatSolutionText(shortcut)+'</div>'+(special?.example?'<p>'+escapeHtml(special.example)+'</p>':'')+(note?'<div class="ve-vault-study-copy text-amber-300">Note: '+formatSolutionText(note)+'</div>':'')+(special?.derive?'<div class="ve-handbook-note">Derivation</div><div>'+formatSolutionText(special.derive)+'</div>':''):'','ve-handbook-shortcut')
      +veHandbookSection('Calculator Technique',calcText)
      +veHandbookSection('SOLVE Calculator Shortcut',solveHtml||(special?.solve?'<p>'+escapeHtml(special.solve)+'</p><p class="ve-guess-hint">Hint: The initial X is a starting estimate, not given data.</p><p class="ve-handbook-note">SOLVE workflow example; exact keys and mode on each model are not yet tested.</p>':''))
      +veHandbookSection('Common Mistakes',item.trap?'<p>'+escapeHtml(item.trap)+'</p>':'')
      +'<button type="button" class="ve-handbook-practice text-sky-300 text-xs font-bold" data-ve-formula-title="'+escapeHtml(item.title)+'" onclick="veOpenFormulaPractice(this.dataset.veFormulaTitle)">Find related practice →</button>';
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
    function veInitConverter(first=true){
      const cat=document.getElementById('ve-conv-cat'),from=document.getElementById('ve-conv-from'),to=document.getElementById('ve-conv-to');
      if(!cat.options.length){VE_UNIT_GROUPS.forEach((g,i)=>cat.add(new Option(g[0],i)));cat.value='0';}
      if(first&&from.options.length){veConvertUnits();return;}
      const g=VE_UNIT_GROUPS[Number(cat.value)];from.replaceChildren();to.replaceChildren();
      g[2].forEach((u,i)=>{from.add(new Option(u[0],i));to.add(new Option(u[0],i));});
      from.value=cat.value==='0'?'1':'0';to.value=cat.value==='0'?'0':'1';
      veConvertUnits();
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
      const related=vaultData.filter(x=>x.cat===item.cat&&!veLabsFormulaItems.has(x)&&(x.type||(isApplicableField(x.formula)?'FORMULA':'THEORY'))===target&&veVaultTopic(x)===topic)
        .map(x=>({item:x,score:[...words(x.title)].filter(w=>own.has(w)).length}))
        .sort((a,b)=>b.score-a.score||String(a.item.title).localeCompare(String(b.item.title))).slice(0,4);
      if(!related.length)return '';
      const label=target==='FORMULA'?'Related formulas':'Related concepts';
      return veHandbookSection(label,'<p class="ve-handbook-note">From the same subject and topic.</p>'+related.map(x=>'<button type="button" class="ve-vault-related-link" data-ve-related-key="'+escapeHtml(veHandbookKey(x.item))+'" onclick="veOpenVaultRelated(this.dataset.veRelatedKey)">'+escapeHtml(x.item.title)+' →</button>').join(''));
    }
    function veOpenVaultRelated(key){
      const item=vaultData.find(x=>!veLabsFormulaItems.has(x)&&x.cat!=='MY'&&veHandbookKey(x)===key);
      if(!item)return;
      const type=item.type||(isApplicableField(item.formula)?'FORMULA':'THEORY');
      veVaultView(type==='THEORY'?'KNOWLEDGE':'FORMULA');
      setVaultCategory(item.cat,false);
      document.getElementById('vault-topic').value='';
      filterVault();
      const index=veVaultResults.findIndex(x=>veHandbookKey(x)===key);
      if(index>=0)veHandbookShow(index,true);
    }
    function veVaultView(view, returnFocus = false) {
      const labels = {LABS:'VoltLabs Formulas',FORMULA:'Foundation Formulas', THEORY:'Engineering Knowledge Bank', KNOWLEDGE:'Engineering Knowledge Bank', GUIDES:'Smart Guides', SAVED:'Saved Problems', MISTAKES:'Mistake Notebook', CONVERT:'Unit Conversions', NOTATION:'Scientific Notation & SI Prefixes', ENGINEERING:'Engineering Calculator'};
      if(view==='LABS'&&!veCanUsePrivateFormulas()){showToast('This formula collection is private.');return;}
      if(view==='ENGINEERING'&&!veCanUseEngineering()){showToast('Engineering Calculator is available to beta and owner accounts.');return;}
      if (!Object.prototype.hasOwnProperty.call(labels, view)) view = 'MENU';
      const menu = document.getElementById('ve-vault-menu');
      const back = document.getElementById('ve-vault-back');
      const heading = document.getElementById('ve-vault-section-title');
      const library = document.getElementById('ve-vault-library');
      const guides = document.getElementById('guide-solutions-panel');
      const mistakes = document.getElementById('ve-vault-mistakes');
      const isMenu = view === 'MENU';
      const isGuide = view === 'GUIDES' || view === 'SAVED';
      const isLibrary = ['FORMULA','THEORY','KNOWLEDGE','LABS'].includes(view);
      activeVaultScope=view==='LABS'?'labs':(view==='THEORY'||view==='KNOWLEDGE')?'knowledge':'foundation';
      veHandbookSelected='';veHandbookContext='';
      const browse=document.getElementById('ve-handbook-browse');if(browse)browse.open=window.matchMedia('(min-width:1024px)').matches;
      const typeFilters=document.getElementById('ve-vault-type-filters');if(typeFilters)typeFilters.classList.toggle('hidden',isLibrary);
      menu.classList.toggle('hidden', !isMenu);
      back.classList.toggle('hidden', isMenu);
      library.classList.toggle('hidden', !isLibrary);
      guides.classList.toggle('hidden', !isGuide);
      mistakes.classList.toggle('hidden', view !== 'MISTAKES');
      document.getElementById('ve-vault-convert').classList.toggle('hidden',view!=='CONVERT');
      document.getElementById('ve-vault-notation').classList.toggle('hidden',view!=='NOTATION');
      document.getElementById('ve-vault-engineering').classList.toggle('hidden',view!=='ENGINEERING');
      heading.textContent = labels[view] || '';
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
        setVaultCategory('ALL',false);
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
    async function veSaveVaultRecord(kind,record) {
      const user=getActiveUser();if(!user?.id)return false;
      const records=veReadHistory(user,kind);
      if(!records.some(r=>r.id===record.id))records.unshift(record);
      const localOK=veStoreHistory(user,kind,records);
      if(!supabaseClient||!currentAuthUser)return localOK?'local':false;
      const {error}=await supabaseClient.from('ve_vault_history').upsert({user_id:user.id,record_id:record.id,kind,payload:record},{onConflict:'user_id,kind,record_id',ignoreDuplicates:true});
      return error?(localOK?'local':false):'cloud';
    }
    async function veSyncVaultHistory(kind) {
      const user=getActiveUser();if(!user?.id||!supabaseClient||!currentAuthUser)return;
      const local=veReadHistory(user,kind);
      for(let i=0;i<local.length;i+=100){
        const {error}=await supabaseClient.from('ve_vault_history').upsert(local.slice(i,i+100).map(r=>({user_id:user.id,record_id:r.id,kind,payload:r})),{onConflict:'user_id,kind,record_id',ignoreDuplicates:true});
        if(error)return;
      }
      const merged=new Map(local.map(r=>[r.id,r]));
      for(let i=0;;i+=500){
        const {data,error}=await supabaseClient.from('ve_vault_history').select('payload').eq('user_id',user.id).eq('kind',kind).order('record_id').range(i,i+499);
        if(error)return;
        for(const row of data||[])if(row.payload?.id)merged.set(row.payload.id,row.payload);
        if(!data||data.length<500)break;
      }
      if(getActiveUser()?.id!==user.id)return;
      for(const r of veReadHistory(user,kind))if(r?.id)merged.set(r.id,r);
      veStoreHistory(user,kind,[...merged.values()].sort((a,b)=>String(b.at||'').localeCompare(String(a.at||''))));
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
        const correct=document.createElement('p');correct.className='text-xs text-emerald-300';correct.textContent='Recorded correct answer: '+(a.correctAnswer||item?.answer||'Unavailable');card.append(correct);
        const review=document.createElement('button');review.type='button';review.className='text-xs text-amber-300 underline';review.textContent='Browse subject formulas';review.onclick=()=>{veVaultView('FORMULA');setVaultCategory(['EE','ESAS','MATH'].includes(a.subject)?a.subject:'ALL');};card.append(review);panel.append(card);
      }
      if(misses.length>100){const p=document.createElement('p');p.className='text-xs text-slate-400';p.textContent='Showing latest 100 incorrect attempts; earlier history retained.';panel.append(p);}
    }

    function setVaultCategory(cat,render=true) {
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
    function filterVault() {
      veVaultAccessUI();
      veClearVaultResults();
      if(!veVaultLibraryVisible())return;
      const q = document.getElementById('vault-search').value.trim().toLowerCase();
      const list = document.getElementById('vault-list');

      const base = vaultData.filter(item => {
        const itemType = item.type || (isApplicableField(item.formula) ? 'FORMULA' : 'THEORY');
        const inLabs=veLabsFormulaItems.has(item);
        if(activeVaultScope==='labs'?!veCanUsePrivateFormulas()||!inLabs:inLabs)return false;
        if(itemType!==(activeVaultScope==='knowledge'?'THEORY':'FORMULA'))return false;
        return (activeVaultCat === 'ALL' || item.cat === activeVaultCat) && (activeVaultType === 'ALL' || itemType === activeVaultType);
      });
      const topicSelect=document.getElementById('vault-topic');
      let selected=topicSelect?.value||'';
      const ordered=base.slice().sort(veHandbookSort);
      const topics=[...new Set(ordered.map(veHandbookGroup))];
      if(!topics.includes(selected))selected='';
      if(topicSelect){
        topicSelect.replaceChildren(new Option('All Topics',''),...topics.map(t=>new Option(t,t)));
        topicSelect.value=selected;
      }
      const scoped=ordered.filter(item=>!selected||veHandbookGroup(item)===selected);
      veVaultResults=q?scoped.map(item=>({item,score:veVaultSearchScore(item,q)})).filter(x=>x.score>0)
        .sort((a,b)=>b.score-a.score||veHandbookSort(a.item,b.item)).map(x=>x.item):scoped;
      const countBadge=document.getElementById('vault-count-badge');
      if(countBadge)countBadge.textContent=veVaultResults.length+' matching items';

      if(!veVaultResults.length){
        list.innerHTML='<div class="text-center py-8 text-xs text-slate-400">No matching formulas or theoretical concepts found.</div>';
        return;
      }
      const context=veHandbookStorageKey();if(context!==veHandbookContext){veHandbookContext=context;veHandbookSelected=veHandbookLast();}
      const chosen=veVaultResults.findIndex(x=>veHandbookKey(x)===veHandbookSelected);veHandbookShow(chosen>=0?chosen:0);
    }
    window.matchMedia('(min-width:1024px)').addEventListener('change',e=>{const nav=document.getElementById('ve-handbook-browse');if(nav)nav.open=e.matches;});
    function veHandbookMove(delta){veHandbookShow(veVaultRendered+delta,true);}
    function veHandbookShow(position,focus=false){
      if(!veVaultLibraryVisible()||(activeVaultScope==='labs'&&!veCanUsePrivateFormulas()))return;
      const list=document.getElementById('vault-list');
      if(!veVaultResults.length)return;
      const start=Math.max(0,Math.min(position,veVaultResults.length-1)),end=start+1;
      const selected=veVaultResults[start];veHandbookSelected=veHandbookKey(selected);veHandbookRemember(selected);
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
            <div class="math-sheet-box ve-centered-formula text-xs">${formatSolutionText(VE_HANDBOOK_SHORTCUTS[item.title]?.standard||item.formula)}</div>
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
        const populate=()=>{if(entries.childNodes.length)return;for(const [i,item] of items){const btn=document.createElement('button');btn.type='button';btn.textContent=item.title;btn.className='ve-handbook-entry';if(i===start)btn.setAttribute('aria-current','true');btn.onclick=()=>{document.getElementById('ve-handbook-browse').open=window.matchMedia('(min-width:1024px)').matches;veHandbookShow(i,true);};entries.append(btn);}};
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
          veClearV3ScanPermission();
          veShowLoginAfterRestore();
          if(veRecoveryCallbackError==='otp_expired'){openResetPasswordModal();const fb=document.getElementById('reset-password-feedback');fb.classList.remove('hidden');fb.textContent=veRecoveryMessage({code:'otp_expired'},'Request a fresh link.');}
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
  