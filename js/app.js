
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
        }else if(event==='SIGNED_OUT'){veRecoverySessionUser=null;}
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
    function vePickQuizMode(mode){if(!veConfirmQuizChange(getActiveUser()))return;selectedQuizMode=veQuizMode(mode);veSyncQuizModes();syncGatePickerUI(selectedGateSubject);}
    function veQuizLocked(user){const items=user?.dailyItems||[];return items.length>0&&!veDeckExpired(items)&&items.some(q=>typeof user?.dailyAnswers?.[q.id]?.pickedCorrect!=='boolean');}
    function veConfirmQuizChange(user){if(!veQuizLocked(user))return true;showToast('Finish the active quiz before choosing another subject, mode or set.');return false;}
    let exerciseDeckOpened = false;

    const EXERCISE_QUESTION_BANK = {
  "ESAS": [
    {
      "id": "ve-study-esas-0001",
      "subject": "ESAS",
      "topic": "Engineering Mechanics",
      "difficulty": "easy",
      "itemType": "FORMULA",
      "quizType": "SOLVING",
      "question": "A 12 kg body accelerates at 2.5 m/s² on a horizontal surface. Find the net horizontal force.",
      "answer": "30 N",
      "distractors": [
        "4.8 N",
        "14.5 N",
        "120 N"
      ],
      "solution": "F=ma=12×2.5=30 N."
    },
    {
      "id": "ve-study-esas-0002",
      "subject": "ESAS",
      "topic": "Engineering Mechanics",
      "difficulty": "medium",
      "itemType": "FORMULA",
      "quizType": "SOLVING",
      "question": "A 4 kg object initially at rest falls through 5 m without air resistance. Use g=9.81 m/s². Find kinetic energy immediately before impact.",
      "answer": "196.2 J",
      "distractors": [
        "98.1 J",
        "39.24 J",
        "784.8 J"
      ],
      "solution": "Energy conservation: KE=mgh=4×9.81×5=196.2 J."
    },
    {
      "id": "ve-study-esas-0003",
      "subject": "ESAS",
      "topic": "Fluid Mechanics",
      "difficulty": "medium",
      "itemType": "FORMULA",
      "quizType": "SOLVING",
      "question": "Water flows steadily through a full pipe at 2 m/s. The diameter is reduced from 100 mm to 50 mm. Find the speed in the smaller pipe, assuming incompressible flow.",
      "answer": "8 m/s",
      "distractors": [
        "4 m/s",
        "1 m/s",
        "0.5 m/s"
      ],
      "solution": "A1v1=A2v2; A1/A2=(100/50)²=4, so v2=8 m/s. Common mistake: using diameter ratio instead of area ratio."
    },
    {
      "id": "ve-study-esas-0004",
      "subject": "ESAS",
      "topic": "Basic Thermodynamics",
      "difficulty": "easy",
      "itemType": "FORMULA",
      "quizType": "SOLVING",
      "question": "A closed system absorbs 600 kJ of heat and performs 230 kJ of work on its surroundings. Neglect kinetic and potential energy changes. Find the internal energy change.",
      "answer": "+370 kJ",
      "distractors": [
        "+830 kJ",
        "−370 kJ",
        "−830 kJ"
      ],
      "solution": "With work by the system positive, ΔU=Q−W=600−230=370 kJ."
    },
    {
      "id": "ve-study-esas-0005",
      "subject": "ESAS",
      "topic": "Engineering Economics",
      "difficulty": "medium",
      "itemType": "FORMULA",
      "quizType": "SOLVING",
      "question": "A deposit earns 12% nominal annual interest compounded monthly. Find the effective annual rate to two decimal places.",
      "answer": "12.68%",
      "distractors": [
        "12.00%",
        "1.00%",
        "13.44%"
      ],
      "solution": "i=(1+0.12/12)^12−1=0.126825. Common mistake: using nominal annual rate directly."
    },
    {
      "id": "ve-study-esas-0006",
      "subject": "ESAS",
      "topic": "Engineering Economics",
      "difficulty": "easy",
      "itemType": "FORMULA",
      "quizType": "SOLVING",
      "question": "An equipment purchase costs ₱80,000 with a ₱10,000 salvage value after 7 years. Determine straight-line annual depreciation.",
      "answer": "₱10,000",
      "distractors": [
        "₱11,428.57",
        "₱12,857.14",
        "₱70,000"
      ],
      "solution": "Annual depreciation=(80,000−10,000)/7=₱10,000."
    },
    {
      "id": "ve-study-esas-0007",
      "subject": "ESAS",
      "topic": "Fundamentals of Deformable Bodies",
      "difficulty": "easy",
      "itemType": "FORMULA",
      "quizType": "SOLVING",
      "question": "A uniform steel rod of cross-sectional area 200 mm² carries 30 kN axial tension. Find the average normal tensile stress.",
      "answer": "150 MPa",
      "distractors": [
        "15 MPa",
        "6 MPa",
        "600 MPa"
      ],
      "solution": "σ=30,000 N/200 mm²=150 N/mm²=150 MPa."
    },
    {
      "id": "ve-study-esas-0008",
      "subject": "ESAS",
      "topic": "Fluid Mechanics",
      "difficulty": "easy",
      "itemType": "THEORY",
      "quizType": "THEORY",
      "question": "For a body floating at rest in a liquid, neglect surface tension. What equals its weight?",
      "answer": "Buoyant force",
      "distractors": [
        "Mass of displaced liquid",
        "Pressure at the bottom surface",
        "Volume of the body"
      ],
      "solution": "Net vertical force is zero, so upward buoyancy equals weight."
    },
    {
      "id": "ve-study-esas-0009",
      "subject": "ESAS",
      "topic": "Basic Thermodynamics",
      "difficulty": "easy",
      "itemType": "THEORY",
      "quizType": "THEORY",
      "question": "Which property of a closed system is a state function?",
      "answer": "Internal energy",
      "distractors": [
        "Heat transfer",
        "Boundary work",
        "Shaft work"
      ],
      "solution": "Internal energy depends on state; heat and work depend on the path."
    },
    {
      "id": "ve-study-esas-0010",
      "subject": "ESAS",
      "topic": "Engineering Mechanics",
      "difficulty": "easy",
      "itemType": "THEORY",
      "quizType": "THEORY",
      "question": "Which condition is sufficient for the center of mass of a rigid body to have zero translational acceleration?",
      "answer": "Zero resultant external force",
      "distractors": [
        "Zero resultant moment only",
        "Constant nonzero net force",
        "Zero velocity at one instant"
      ],
      "solution": "Newton's second law for the center of mass: ΣF=ma."
    },
    {
      "id": "ve-retired-quiz-10871",
      "subject": "ESAS",
      "topic": "Engineering Economics",
      "difficulty": "easy",
      "itemType": "FORMULA",
      "quizType": "SOLVING",
      "question": "An investment of ₱23000 earns 7.6% effective annual interest for 4 years. Find future value. (Choose the closest value.)",
      "answer": "30830.24 PHP",
      "distractors": [
        "29992 PHP",
        "17158.48 PHP",
        "28652.64 PHP"
      ],
      "solution": "F = P(1+i)ⁿ = 23000(1 + 7.6/100)^4 PHP. Closest answer: 30830.24 PHP."
    },
    {
      "id": "ve-retired-quiz-10872",
      "subject": "ESAS",
      "topic": "Engineering Economics",
      "difficulty": "easy",
      "itemType": "FORMULA",
      "quizType": "SOLVING",
      "question": "Equipment costs ₱115000, salvage ₱11500, life 10 years. Find annual straight-line depreciation. (Choose the closest value.)",
      "answer": "10350 PHP/year",
      "distractors": [
        "11500 PHP/year",
        "12650 PHP/year",
        "12109.5 PHP/year"
      ],
      "solution": "Annual straight-line depreciation = (cost − salvage)/life = (115000 − 11500)/10 PHP/year. Closest answer: 10350 PHP/year."
    },
    {
      "id": "ve-retired-quiz-10873",
      "subject": "ESAS",
      "topic": "Engineering Economics",
      "difficulty": "medium",
      "itemType": "FORMULA",
      "quizType": "SOLVING",
      "question": "Deposit ₱2300 at each year-end for 6 years at 7.3% annual interest. Find future worth immediately after last deposit. (Choose the closest value.)",
      "answer": "16577.45 PHP",
      "distractors": [
        "10862.24 PHP",
        "13800 PHP",
        "3510.154 PHP"
      ],
      "solution": "Ordinary annuity future value F = A[(1+i)ⁿ−1]/i, i = 7.3/100; F = 2300[(1+i)^6−1]/i PHP. Closest answer: 16577.45 PHP."
    },
    {
      "id": "ve-retired-quiz-10886",
      "subject": "ESAS",
      "topic": "Engineering Economics",
      "difficulty": "easy",
      "itemType": "FORMULA",
      "quizType": "SOLVING",
      "question": "An investment of ₱24000 earns 7.8% effective annual interest for 5 years. Find future value. (Choose the closest value.)",
      "answer": "34938.56 PHP",
      "distractors": [
        "32410.54 PHP",
        "33360 PHP",
        "16486.08 PHP"
      ],
      "solution": "F = P(1+i)ⁿ = 24000(1 + 7.8/100)^5 PHP. Closest answer: 34938.56 PHP."
    },
    {
      "id": "ve-retired-quiz-10887",
      "subject": "ESAS",
      "topic": "Engineering Economics",
      "difficulty": "easy",
      "itemType": "FORMULA",
      "quizType": "SOLVING",
      "question": "Equipment costs ₱120000, salvage ₱12000, life 11 years. Find annual straight-line depreciation. (Choose the closest value.)",
      "answer": "9818.182 PHP/year",
      "distractors": [
        "10909.09 PHP/year",
        "12000 PHP/year",
        "10800 PHP/year"
      ],
      "solution": "Annual straight-line depreciation = (cost − salvage)/life = (120000 − 12000)/11 PHP/year. Closest answer: 9818.182 PHP/year."
    },
    {
      "id": "ve-retired-quiz-10888",
      "subject": "ESAS",
      "topic": "Engineering Economics",
      "difficulty": "medium",
      "itemType": "FORMULA",
      "quizType": "SOLVING",
      "question": "Deposit ₱2400 at each year-end for 7 years at 7.4% annual interest. Find future worth immediately after last deposit. (Choose the closest value.)",
      "answer": "21025.17 PHP",
      "distractors": [
        "16800 PHP",
        "12755.86 PHP",
        "3955.863 PHP"
      ],
      "solution": "Ordinary annuity future value F = A[(1+i)ⁿ−1]/i, i = 7.4/100; F = 2400[(1+i)^7−1]/i PHP. Closest answer: 21025.17 PHP."
    },
    {
      "id": "ve-retired-quiz-10889",
      "subject": "ESAS",
      "topic": "Basic Thermodynamics",
      "difficulty": "medium",
      "itemType": "FORMULA",
      "quizType": "SOLVING",
      "question": "A mass 16 kg of ideal air at 370 K occupies 2.4 m³. With R=287 J/(kg·K), find absolute pressure. (Choose the closest value.)",
      "answer": "707.9333 kPa",
      "distractors": [
        "4077.696 kPa",
        "707933.3 kPa",
        "44.24583 kPa"
      ],
      "solution": "Ideal gas law P = mRT/V = 16 × 287 × 370/2.4 Pa; divide by 1000 to obtain kPa. Closest answer: 707.9333 kPa."
    },
    {
      "id": "ve-retired-quiz-10890",
      "subject": "ESAS",
      "topic": "Basic Thermodynamics",
      "difficulty": "easy",
      "itemType": "FORMULA",
      "quizType": "SOLVING",
      "question": "A reversible heat engine operates between 640 K and 294 K. Determine maximum thermal efficiency. (Choose the closest value.)",
      "answer": "54.0625 %",
      "distractors": [
        "217.6871 %",
        "45.9375 %",
        "117.6871 %"
      ],
      "solution": "Carnot efficiency = 100(1 − Tc/Th) = 100(1 − 294/640) percent; both temperatures are absolute. Closest answer: 54.0625 %."
    },
    {
      "id": "ve-retired-quiz-10891",
      "subject": "ESAS",
      "topic": "Basic Thermodynamics",
      "difficulty": "easy",
      "itemType": "FORMULA",
      "quizType": "SOLVING",
      "question": "A closed system receives 120 kJ heat and does 24 kJ work. Neglect kinetic/potential changes. Find internal energy increase. (Choose the closest value.)",
      "answer": "96 kJ",
      "distractors": [
        "144 kJ",
        "-96 kJ",
        "120 kJ"
      ],
      "solution": "First law for the closed system: ΔU = Q − W = 120 − 24 kJ (work done by the system is positive). Closest answer: 96 kJ."
    },
    {
      "id": "ve-retired-quiz-20155",
      "subject": "ESAS",
      "topic": "Engineering Economics",
      "difficulty": "easy",
      "itemType": "THEORY",
      "quizType": "THEORY",
      "question": "What is the annual straight-line depreciation amount?",
      "answer": "Depreciable cost divided by useful life",
      "distractors": [
        "Salvage value divided by purchase price",
        "Original cost multiplied by interest rate",
        "Annual revenue minus variable cost"
      ],
      "solution": "Depreciable cost is purchase basis less salvage value."
    },
    {
      "id": "ve-retired-quiz-20211",
      "subject": "ESAS",
      "topic": "Engineering Mechanics",
      "difficulty": "easy",
      "itemType": "THEORY",
      "quizType": "THEORY",
      "question": "What is the SI unit of power?",
      "answer": "Watt",
      "distractors": [
        "Newton",
        "Joule",
        "Pascal"
      ],
      "solution": "Power is energy transferred per unit time."
    },
    {
      "id": "ve-retired-quiz-20212",
      "subject": "ESAS",
      "topic": "Engineering Mechanics",
      "difficulty": "easy",
      "itemType": "THEORY",
      "quizType": "THEORY",
      "question": "What is the SI unit of pressure?",
      "answer": "Pascal",
      "distractors": [
        "Coulomb",
        "Watt",
        "Joule"
      ],
      "solution": "One pascal equals one newton per square meter."
    },
    {
      "id": "ve-retired-solving-10714",
      "subject": "ESAS",
      "topic": "Fundamentals of Deformable Bodies",
      "difficulty": "easy",
      "methodFamily": "stress",
      "quizType": "SOLVING",
      "itemType": "FORMULA",
      "question": "An axial tensile force 11000 N acts on cross-sectional area 220 mm². Find normal stress. (Choose the closest value.)",
      "answer": "50 MPa",
      "distractors": [
        "0.02 MPa",
        "0.05 MPa",
        "50000 MPa"
      ],
      "solution": "Average normal stress σ = F/A = 11000/220 N/mm²; 1 N/mm² = 1 MPa. Closest answer: 50 MPa."
    },
    {
      "id": "ve-retired-solving-10729",
      "subject": "ESAS",
      "topic": "Fundamentals of Deformable Bodies",
      "difficulty": "easy",
      "methodFamily": "stress",
      "quizType": "SOLVING",
      "itemType": "FORMULA",
      "question": "An axial tensile force 11500 N acts on cross-sectional area 230 mm². Find normal stress. (Choose the closest value.)",
      "answer": "50 MPa",
      "distractors": [
        "50000 MPa",
        "0.05 MPa",
        "0.02 MPa"
      ],
      "solution": "Average normal stress σ = F/A = 11500/230 N/mm²; 1 N/mm² = 1 MPa. Closest answer: 50 MPa."
    },
    {
      "id": "ve-retired-solving-10744",
      "subject": "ESAS",
      "topic": "Fundamentals of Deformable Bodies",
      "difficulty": "easy",
      "methodFamily": "stress",
      "quizType": "SOLVING",
      "itemType": "FORMULA",
      "question": "An axial tensile force 12000 N acts on cross-sectional area 240 mm². Find normal stress. (Choose the closest value.)",
      "answer": "50 MPa",
      "distractors": [
        "0.05 MPa",
        "50000 MPa",
        "0.02 MPa"
      ],
      "solution": "Average normal stress σ = F/A = 12000/240 N/mm²; 1 N/mm² = 1 MPa. Closest answer: 50 MPa."
    },
    {
      "id": "ve-retired-solving-10759",
      "subject": "ESAS",
      "topic": "Fundamentals of Deformable Bodies",
      "difficulty": "easy",
      "methodFamily": "stress",
      "quizType": "SOLVING",
      "itemType": "FORMULA",
      "question": "An axial tensile force 12500 N acts on cross-sectional area 250 mm². Find normal stress. (Choose the closest value.)",
      "answer": "50 MPa",
      "distractors": [
        "0.05 MPa",
        "50000 MPa",
        "0.02 MPa"
      ],
      "solution": "Average normal stress σ = F/A = 12500/250 N/mm²; 1 N/mm² = 1 MPa. Closest answer: 50 MPa."
    },
    {
      "id": "ve-retired-solving-10774",
      "subject": "ESAS",
      "topic": "Fundamentals of Deformable Bodies",
      "difficulty": "easy",
      "methodFamily": "stress",
      "quizType": "SOLVING",
      "itemType": "FORMULA",
      "question": "An axial tensile force 13000 N acts on cross-sectional area 260 mm². Find normal stress. (Choose the closest value.)",
      "answer": "50 MPa",
      "distractors": [
        "0.02 MPa",
        "0.05 MPa",
        "50000 MPa"
      ],
      "solution": "Average normal stress σ = F/A = 13000/260 N/mm²; 1 N/mm² = 1 MPa. Closest answer: 50 MPa."
    },
    {
      "id": "ve-retired-solving-10789",
      "subject": "ESAS",
      "topic": "Fundamentals of Deformable Bodies",
      "difficulty": "easy",
      "methodFamily": "stress",
      "quizType": "SOLVING",
      "itemType": "FORMULA",
      "question": "An axial tensile force 13500 N acts on cross-sectional area 270 mm². Find normal stress. (Choose the closest value.)",
      "answer": "50 MPa",
      "distractors": [
        "50000 MPa",
        "0.05 MPa",
        "0.02 MPa"
      ],
      "solution": "Average normal stress σ = F/A = 13500/270 N/mm²; 1 N/mm² = 1 MPa. Closest answer: 50 MPa."
    },
    {
      "id": "ve-retired-solving-10804",
      "subject": "ESAS",
      "topic": "Fundamentals of Deformable Bodies",
      "difficulty": "easy",
      "methodFamily": "stress",
      "quizType": "SOLVING",
      "itemType": "FORMULA",
      "question": "An axial tensile force 14000 N acts on cross-sectional area 280 mm². Find normal stress. (Choose the closest value.)",
      "answer": "50 MPa",
      "distractors": [
        "0.05 MPa",
        "50000 MPa",
        "0.02 MPa"
      ],
      "solution": "Average normal stress σ = F/A = 14000/280 N/mm²; 1 N/mm² = 1 MPa. Closest answer: 50 MPa."
    },
    {
      "id": "ve-retired-solving-10819",
      "subject": "ESAS",
      "topic": "Fundamentals of Deformable Bodies",
      "difficulty": "easy",
      "methodFamily": "stress",
      "quizType": "SOLVING",
      "itemType": "FORMULA",
      "question": "An axial tensile force 14500 N acts on cross-sectional area 290 mm². Find normal stress. (Choose the closest value.)",
      "answer": "50 MPa",
      "distractors": [
        "0.05 MPa",
        "50000 MPa",
        "0.02 MPa"
      ],
      "solution": "Average normal stress σ = F/A = 14500/290 N/mm²; 1 N/mm² = 1 MPa. Closest answer: 50 MPa."
    },
    {
      "id": "ve-retired-solving-10834",
      "subject": "ESAS",
      "topic": "Fundamentals of Deformable Bodies",
      "difficulty": "easy",
      "methodFamily": "stress",
      "quizType": "SOLVING",
      "itemType": "FORMULA",
      "question": "An axial tensile force 15000 N acts on cross-sectional area 300 mm². Find normal stress. (Choose the closest value.)",
      "answer": "50 MPa",
      "distractors": [
        "0.02 MPa",
        "0.05 MPa",
        "50000 MPa"
      ],
      "solution": "Average normal stress σ = F/A = 15000/300 N/mm²; 1 N/mm² = 1 MPa. Closest answer: 50 MPa."
    },
    {
      "id": "ve-retired-solving-10849",
      "subject": "ESAS",
      "topic": "Fundamentals of Deformable Bodies",
      "difficulty": "easy",
      "methodFamily": "stress",
      "quizType": "SOLVING",
      "itemType": "FORMULA",
      "question": "An axial tensile force 15500 N acts on cross-sectional area 310 mm². Find normal stress. (Choose the closest value.)",
      "answer": "50 MPa",
      "distractors": [
        "50000 MPa",
        "0.05 MPa",
        "0.02 MPa"
      ],
      "solution": "Average normal stress σ = F/A = 15500/310 N/mm²; 1 N/mm² = 1 MPa. Closest answer: 50 MPa."
    },
    {
      "id": "ve-retired-solving-10864",
      "subject": "ESAS",
      "topic": "Fundamentals of Deformable Bodies",
      "difficulty": "easy",
      "methodFamily": "stress",
      "quizType": "SOLVING",
      "itemType": "FORMULA",
      "question": "An axial tensile force 16000 N acts on cross-sectional area 320 mm². Find normal stress. (Choose the closest value.)",
      "answer": "50 MPa",
      "distractors": [
        "0.05 MPa",
        "50000 MPa",
        "0.02 MPa"
      ],
      "solution": "Average normal stress σ = F/A = 16000/320 N/mm²; 1 N/mm² = 1 MPa. Closest answer: 50 MPa."
    },
    {
      "id": "ve-retired-solving-10879",
      "subject": "ESAS",
      "topic": "Fundamentals of Deformable Bodies",
      "difficulty": "easy",
      "methodFamily": "stress",
      "quizType": "SOLVING",
      "itemType": "FORMULA",
      "question": "An axial tensile force 16500 N acts on cross-sectional area 330 mm². Find normal stress. (Choose the closest value.)",
      "answer": "50 MPa",
      "distractors": [
        "0.05 MPa",
        "50000 MPa",
        "0.02 MPa"
      ],
      "solution": "Average normal stress σ = F/A = 16500/330 N/mm²; 1 N/mm² = 1 MPa. Closest answer: 50 MPa."
    },
    {
      "id": "ve-retired-solving-10894",
      "subject": "ESAS",
      "topic": "Fundamentals of Deformable Bodies",
      "difficulty": "easy",
      "methodFamily": "stress",
      "quizType": "SOLVING",
      "itemType": "FORMULA",
      "question": "An axial tensile force 17000 N acts on cross-sectional area 340 mm². Find normal stress. (Choose the closest value.)",
      "answer": "50 MPa",
      "distractors": [
        "0.02 MPa",
        "0.05 MPa",
        "50000 MPa"
      ],
      "solution": "Average normal stress σ = F/A = 17000/340 N/mm²; 1 N/mm² = 1 MPa. Closest answer: 50 MPa."
    },
    {
      "id": "ve-retired-solving-10896",
      "subject": "ESAS",
      "topic": "Engineering Mechanics",
      "difficulty": "easy",
      "methodFamily": "kinetic-energy",
      "quizType": "SOLVING",
      "itemType": "FORMULA",
      "question": "A 24 kg cart moves at 5.8 m/s. Find kinetic energy. (Choose the closest value.)",
      "answer": "403.68 J",
      "distractors": [
        "807.36 J",
        "139.2 J",
        "69.6 J"
      ],
      "solution": "Kinetic energy KE = mv²/2 = 24 × 5.8²/2 J. Closest answer: 403.68 J."
    },
    {
      "id": "ve-retired-solving-10897",
      "subject": "ESAS",
      "topic": "Chemistry",
      "difficulty": "easy",
      "methodFamily": "molarity",
      "quizType": "SOLVING",
      "itemType": "FORMULA",
      "question": "A solution contains 3.4 mol solute in final volume 1.2 L. Find molarity. (Choose the closest value.)",
      "answer": "2.833333 mol/L",
      "distractors": [
        "0.3529412 mol/L",
        "4.08 mol/L",
        "0.002833333 mol/L"
      ],
      "solution": "Molarity = solute moles/final solution volume = 3.4/1.2 mol/L. Closest answer: 2.833333 mol/L."
    },
    {
      "id": "ve-retired-solving-10901",
      "subject": "ESAS",
      "topic": "Engineering Economics",
      "difficulty": "easy",
      "methodFamily": "compound-interest",
      "quizType": "SOLVING",
      "itemType": "FORMULA",
      "question": "An investment of ₱25000 earns 8% effective annual interest for 6 years. Find future value. (Choose the closest value.)",
      "answer": "39671.86 PHP",
      "distractors": [
        "15754.24 PHP",
        "37000 PHP",
        "36733.2 PHP"
      ],
      "solution": "F = P(1+i)ⁿ = 25000(1 + 8/100)^6 PHP. Closest answer: 39671.86 PHP."
    },
    {
      "id": "ve-retired-solving-10902",
      "subject": "ESAS",
      "topic": "Engineering Economics",
      "difficulty": "easy",
      "methodFamily": "depreciation",
      "quizType": "SOLVING",
      "itemType": "FORMULA",
      "question": "Equipment costs ₱125000, salvage ₱12500, life 12 years. Find annual straight-line depreciation. (Choose the closest value.)",
      "answer": "9375 PHP/year",
      "distractors": [
        "10227.27 PHP/year",
        "10416.67 PHP/year",
        "11458.33 PHP/year"
      ],
      "solution": "Annual straight-line depreciation = (cost − salvage)/life = (125000 − 12500)/12 PHP/year. Closest answer: 9375 PHP/year."
    },
    {
      "id": "ve-retired-solving-10903",
      "subject": "ESAS",
      "topic": "Engineering Economics",
      "difficulty": "medium",
      "methodFamily": "annuity",
      "quizType": "SOLVING",
      "itemType": "FORMULA",
      "question": "Deposit ₱2500 at each year-end for 8 years at 7.5% annual interest. Find future worth immediately after last deposit. (Choose the closest value.)",
      "answer": "26115.93 PHP",
      "distractors": [
        "20000 PHP",
        "14643.26 PHP",
        "4458.695 PHP"
      ],
      "solution": "Ordinary annuity future value F = A[(1+i)ⁿ−1]/i, i = 7.5/100; F = 2500[(1+i)^8−1]/i PHP. Closest answer: 26115.93 PHP."
    },
    {
      "id": "ve-retired-solving-10904",
      "subject": "ESAS",
      "topic": "Basic Thermodynamics",
      "difficulty": "easy",
      "methodFamily": "ideal-gas",
      "quizType": "SOLVING",
      "itemType": "FORMULA",
      "question": "A mass 17 kg of ideal air at 375 K occupies 2.5 m³. With R=287 J/(kg·K), find absolute pressure. (Choose the closest value.)",
      "answer": "731.85 kPa",
      "distractors": [
        "731850 kPa",
        "4574.063 kPa",
        "43.05 kPa"
      ],
      "solution": "Ideal gas law P = mRT/V = 17 × 287 × 375/2.5 Pa; divide by 1000 to obtain kPa. Closest answer: 731.85 kPa."
    },
    {
      "id": "ve-retired-solving-10905",
      "subject": "ESAS",
      "topic": "Basic Thermodynamics",
      "difficulty": "easy",
      "methodFamily": "carnot",
      "quizType": "SOLVING",
      "itemType": "FORMULA",
      "question": "A reversible heat engine operates between 650 K and 295 K. Determine maximum thermal efficiency. (Choose the closest value.)",
      "answer": "54.61538 %",
      "distractors": [
        "120.339 %",
        "45.38462 %",
        "220.339 %"
      ],
      "solution": "Carnot efficiency = 100(1 − Tc/Th) = 100(1 − 295/650) percent; both temperatures are absolute. Closest answer: 54.61538 %."
    },
    {
      "id": "ve-retired-solving-10906",
      "subject": "ESAS",
      "topic": "Basic Thermodynamics",
      "difficulty": "easy",
      "methodFamily": "first-law",
      "quizType": "SOLVING",
      "itemType": "FORMULA",
      "question": "A closed system receives 125 kJ heat and does 25 kJ work. Neglect kinetic/potential changes. Find internal energy increase. (Choose the closest value.)",
      "answer": "100 kJ",
      "distractors": [
        "125 kJ",
        "150 kJ",
        "-100 kJ"
      ],
      "solution": "First law for the closed system: ΔU = Q − W = 125 − 25 kJ (work done by the system is positive). Closest answer: 100 kJ."
    },
    {
      "id": "ve-retired-solving-10907",
      "subject": "ESAS",
      "topic": "Fluid Mechanics",
      "difficulty": "easy",
      "methodFamily": "flow",
      "quizType": "SOLVING",
      "itemType": "FORMULA",
      "question": "Water flows through a circular pipe of diameter 0.25 m at mean speed 3.5 m/s. Find volumetric flow rate. (Choose the closest value.)",
      "answer": "0.1718058 m³/s",
      "distractors": [
        "0.6872234 m³/s",
        "0.01402497 m³/s",
        "0.2010128 m³/s"
      ],
      "solution": "Q = Av = πD²v/4 = π × 0.25² × 3.5/4 m³/s. Closest answer: 0.1718058 m³/s."
    },
    {
      "id": "ve-retired-solving-10908",
      "subject": "ESAS",
      "topic": "Engineering Mechanics",
      "difficulty": "easy",
      "methodFamily": "fall-speed",
      "quizType": "SOLVING",
      "itemType": "FORMULA",
      "question": "An object of mass 20 kg falls from rest through 6 m without air resistance. With g=9.81 m/s² find speed. (Choose the closest value.)",
      "answer": "10.84988 m/s",
      "distractors": [
        "7.672027 m/s",
        "117.72 m/s",
        "2.426108 m/s"
      ],
      "solution": "Starting from rest with no air resistance, v² = 2gh; v = √(2 × 9.81 × 6) m/s. Mass cancels. Closest answer: 10.84988 m/s."
    },
    {
      "id": "ve-retired-solving-10909",
      "subject": "ESAS",
      "topic": "Fundamentals of Deformable Bodies",
      "difficulty": "easy",
      "methodFamily": "stress",
      "quizType": "SOLVING",
      "itemType": "FORMULA",
      "question": "An axial tensile force 17500 N acts on cross-sectional area 350 mm². Find normal stress. (Choose the closest value.)",
      "answer": "50 MPa",
      "distractors": [
        "50000 MPa",
        "0.05 MPa",
        "0.02 MPa"
      ],
      "solution": "Average normal stress σ = F/A = 17500/350 N/mm²; 1 N/mm² = 1 MPa. Closest answer: 50 MPa."
    },
    {
      "id": "ve-retired-solving-10910",
      "subject": "ESAS",
      "topic": "Fundamentals of Deformable Bodies",
      "difficulty": "medium",
      "methodFamily": "axial-elongation",
      "quizType": "SOLVING",
      "itemType": "FORMULA",
      "question": "A steel bar length 1300 mm, area 350 mm², E=200,000 MPa carries axial tension 17500 N. Find elastic elongation. (Choose the closest value.)",
      "answer": "0.325 mm",
      "distractors": [
        "3.25 mm",
        "0.00025 mm",
        "65000 mm"
      ],
      "solution": "Elastic elongation δ = FL/(AE) = 17500 × 1300/(350 × 200000) mm, using E in N/mm². Closest answer: 0.325 mm."
    },
    {
      "id": "ve-retired-solving-10911",
      "subject": "ESAS",
      "topic": "Engineering Mechanics",
      "difficulty": "easy",
      "methodFamily": "kinetic-energy",
      "quizType": "SOLVING",
      "itemType": "FORMULA",
      "question": "A 25 kg cart moves at 6 m/s. Find kinetic energy. (Choose the closest value.)",
      "answer": "450 J",
      "distractors": [
        "900 J",
        "150 J",
        "75 J"
      ],
      "solution": "Kinetic energy KE = mv²/2 = 25 × 6²/2 J. Closest answer: 450 J."
    },
    {
      "id": "ve-retired-solving-10912",
      "subject": "ESAS",
      "topic": "Chemistry",
      "difficulty": "easy",
      "methodFamily": "molarity",
      "quizType": "SOLVING",
      "itemType": "FORMULA",
      "question": "A solution contains 3.5 mol solute in final volume 1.25 L. Find molarity. (Choose the closest value.)",
      "answer": "2.8 mol/L",
      "distractors": [
        "4.375 mol/L",
        "0.3571429 mol/L",
        "0.0028 mol/L"
      ],
      "solution": "Molarity = solute moles/final solution volume = 3.5/1.25 mol/L. Closest answer: 2.8 mol/L."
    },
    {
      "id": "ve-retired-solving-10913",
      "subject": "ESAS",
      "topic": "Electronics",
      "difficulty": "easy",
      "methodFamily": "op-amp",
      "quizType": "SOLVING",
      "itemType": "FORMULA",
      "question": "A noninverting ideal op amp uses Rg=2 kΩ and Rf=20 kΩ. Input 3.5 V; assume sufficient supply rails. Find output voltage. (Choose the closest value.)",
      "answer": "38.5 V",
      "distractors": [
        "-35 V",
        "35 V",
        "3.85 V"
      ],
      "solution": "Noninverting voltage gain = 1 + Rf/Rg. Vo = 3.5(1 + 20/2) V, assuming linear operation. Closest answer: 38.5 V."
    },
    {
      "id": "ve-retired-solving-10914",
      "subject": "ESAS",
      "topic": "Electronics",
      "difficulty": "medium",
      "methodFamily": "shannon",
      "quizType": "SOLVING",
      "itemType": "FORMULA",
      "question": "A channel has bandwidth 2500 Hz and linear SNR 20. Find Shannon capacity. (Choose the closest value.)",
      "answer": "10980.79 bit/s",
      "distractors": [
        "50000 bit/s",
        "10804.82 bit/s",
        "7611.306 bit/s"
      ],
      "solution": "Shannon capacity C = B log₂(1+SNR) = 2500 log₂(1 + 20) bit/s; SNR is linear. Closest answer: 10980.79 bit/s."
    },
    {
      "id": "ve-retired-solving-10915",
      "subject": "ESAS",
      "topic": "Engineering Mechanics",
      "difficulty": "easy",
      "methodFamily": "energy",
      "quizType": "SOLVING",
      "itemType": "FORMULA",
      "question": "A 250 W appliance operates continuously for 11 hours. Find electrical energy consumed. (Choose the closest value.)",
      "answer": "2.75 kWh",
      "distractors": [
        "2750 kWh",
        "0.02272727 kWh",
        "0.7638889 kWh"
      ],
      "solution": "E = P × t = 250 × 11 Wh; divide by 1000 to obtain kWh. Closest answer: 2.75 kWh."
    },
    {
      "id": "ve-retired-solving-10916",
      "subject": "ESAS",
      "topic": "Engineering Economics",
      "difficulty": "easy",
      "methodFamily": "compound-interest",
      "quizType": "SOLVING",
      "itemType": "FORMULA",
      "question": "An investment of ₱26000 earns 8.2% effective annual interest for 7 years. Find future value. (Choose the closest value.)",
      "answer": "45140.27 PHP",
      "distractors": [
        "40924 PHP",
        "14975.54 PHP",
        "41719.29 PHP"
      ],
      "solution": "F = P(1+i)ⁿ = 26000(1 + 8.2/100)^7 PHP. Closest answer: 45140.27 PHP."
    },
    {
      "id": "ve-retired-solving-10917",
      "subject": "ESAS",
      "topic": "Engineering Economics",
      "difficulty": "easy",
      "methodFamily": "depreciation",
      "quizType": "SOLVING",
      "itemType": "FORMULA",
      "question": "Equipment costs ₱130000, salvage ₱13000, life 5 years. Find annual straight-line depreciation. (Choose the closest value.)",
      "answer": "23400 PHP/year",
      "distractors": [
        "28600 PHP/year",
        "26000 PHP/year",
        "29250 PHP/year"
      ],
      "solution": "Annual straight-line depreciation = (cost − salvage)/life = (130000 − 13000)/5 PHP/year. Closest answer: 23400 PHP/year."
    },
    {
      "id": "ve-retired-solving-10918",
      "subject": "ESAS",
      "topic": "Engineering Economics",
      "difficulty": "medium",
      "methodFamily": "annuity",
      "quizType": "SOLVING",
      "itemType": "FORMULA",
      "question": "Deposit ₱2600 at each year-end for 9 years at 7.6% annual interest. Find future worth immediately after last deposit. (Choose the closest value.)",
      "answer": "31930.39 PHP",
      "distractors": [
        "5026.71 PHP",
        "23400 PHP",
        "16515.58 PHP"
      ],
      "solution": "Ordinary annuity future value F = A[(1+i)ⁿ−1]/i, i = 7.6/100; F = 2600[(1+i)^9−1]/i PHP. Closest answer: 31930.39 PHP."
    },
    {
      "id": "ve-retired-solving-10919",
      "subject": "ESAS",
      "topic": "Basic Thermodynamics",
      "difficulty": "easy",
      "methodFamily": "ideal-gas",
      "quizType": "SOLVING",
      "itemType": "FORMULA",
      "question": "A mass 18 kg of ideal air at 380 K occupies 2.6 m³. With R=287 J/(kg·K), find absolute pressure. (Choose the closest value.)",
      "answer": "755.0308 kPa",
      "distractors": [
        "755030.8 kPa",
        "5104.008 kPa",
        "41.94615 kPa"
      ],
      "solution": "Ideal gas law P = mRT/V = 18 × 287 × 380/2.6 Pa; divide by 1000 to obtain kPa. Closest answer: 755.0308 kPa."
    },
    {
      "id": "ve-retired-solving-10920",
      "subject": "ESAS",
      "topic": "Basic Thermodynamics",
      "difficulty": "easy",
      "methodFamily": "carnot",
      "quizType": "SOLVING",
      "itemType": "FORMULA",
      "question": "A reversible heat engine operates between 660 K and 296 K. Determine maximum thermal efficiency. (Choose the closest value.)",
      "answer": "55.15152 %",
      "distractors": [
        "44.84848 %",
        "122.973 %",
        "222.973 %"
      ],
      "solution": "Carnot efficiency = 100(1 − Tc/Th) = 100(1 − 296/660) percent; both temperatures are absolute. Closest answer: 55.15152 %."
    },
    {
      "id": "ve-retired-solving-10921",
      "subject": "ESAS",
      "topic": "Basic Thermodynamics",
      "difficulty": "easy",
      "methodFamily": "first-law",
      "quizType": "SOLVING",
      "itemType": "FORMULA",
      "question": "A closed system receives 130 kJ heat and does 26 kJ work. Neglect kinetic/potential changes. Find internal energy increase. (Choose the closest value.)",
      "answer": "104 kJ",
      "distractors": [
        "-104 kJ",
        "156 kJ",
        "130 kJ"
      ],
      "solution": "First law for the closed system: ΔU = Q − W = 130 − 26 kJ (work done by the system is positive). Closest answer: 104 kJ."
    },
    {
      "id": "ve-retired-solving-10922",
      "subject": "ESAS",
      "topic": "Fluid Mechanics",
      "difficulty": "easy",
      "methodFamily": "flow",
      "quizType": "SOLVING",
      "itemType": "FORMULA",
      "question": "Water flows through a circular pipe of diameter 0.26 m at mean speed 3.6 m/s. Find volumetric flow rate. (Choose the closest value.)",
      "answer": "0.1911345 m³/s",
      "distractors": [
        "0.01474803 m³/s",
        "0.764538 m³/s",
        "0.7351327 m³/s"
      ],
      "solution": "Q = Av = πD²v/4 = π × 0.26² × 3.6/4 m³/s. Closest answer: 0.1911345 m³/s."
    },
    {
      "id": "ve-retired-solving-10923",
      "subject": "ESAS",
      "topic": "Engineering Mechanics",
      "difficulty": "easy",
      "methodFamily": "fall-speed",
      "quizType": "SOLVING",
      "itemType": "FORMULA",
      "question": "An object of mass 21 kg falls from rest through 6.2 m without air resistance. With g=9.81 m/s² find speed. (Choose the closest value.)",
      "answer": "11.02923 m/s",
      "distractors": [
        "7.798846 m/s",
        "121.644 m/s",
        "2.406776 m/s"
      ],
      "solution": "Starting from rest with no air resistance, v² = 2gh; v = √(2 × 9.81 × 6.2) m/s. Mass cancels. Closest answer: 11.02923 m/s."
    },
    {
      "id": "ve-retired-solving-10924",
      "subject": "ESAS",
      "topic": "Fundamentals of Deformable Bodies",
      "difficulty": "easy",
      "methodFamily": "stress",
      "quizType": "SOLVING",
      "itemType": "FORMULA",
      "question": "An axial tensile force 18000 N acts on cross-sectional area 360 mm². Find normal stress. (Choose the closest value.)",
      "answer": "50 MPa",
      "distractors": [
        "0.05 MPa",
        "50000 MPa",
        "0.02 MPa"
      ],
      "solution": "Average normal stress σ = F/A = 18000/360 N/mm²; 1 N/mm² = 1 MPa. Closest answer: 50 MPa."
    },
    {
      "id": "ve-retired-solving-10925",
      "subject": "ESAS",
      "topic": "Fundamentals of Deformable Bodies",
      "difficulty": "medium",
      "methodFamily": "axial-elongation",
      "quizType": "SOLVING",
      "itemType": "FORMULA",
      "question": "A steel bar length 1320 mm, area 360 mm², E=200,000 MPa carries axial tension 18000 N. Find elastic elongation. (Choose the closest value.)",
      "answer": "0.33 mm",
      "distractors": [
        "66000 mm",
        "0.00025 mm",
        "3.3 mm"
      ],
      "solution": "Elastic elongation δ = FL/(AE) = 18000 × 1320/(360 × 200000) mm, using E in N/mm². Closest answer: 0.33 mm."
    },
    {
      "id": "ve-retired-solving-10926",
      "subject": "ESAS",
      "topic": "Engineering Mechanics",
      "difficulty": "easy",
      "methodFamily": "kinetic-energy",
      "quizType": "SOLVING",
      "itemType": "FORMULA",
      "question": "A 26 kg cart moves at 6.2 m/s. Find kinetic energy. (Choose the closest value.)",
      "answer": "499.72 J",
      "distractors": [
        "80.6 J",
        "999.44 J",
        "161.2 J"
      ],
      "solution": "Kinetic energy KE = mv²/2 = 26 × 6.2²/2 J. Closest answer: 499.72 J."
    },
    {
      "id": "ve-retired-solving-10927",
      "subject": "ESAS",
      "topic": "Chemistry",
      "difficulty": "easy",
      "methodFamily": "molarity",
      "quizType": "SOLVING",
      "itemType": "FORMULA",
      "question": "A solution contains 3.6 mol solute in final volume 1.3 L. Find molarity. (Choose the closest value.)",
      "answer": "2.769231 mol/L",
      "distractors": [
        "4.68 mol/L",
        "0.3611111 mol/L",
        "0.002769231 mol/L"
      ],
      "solution": "Molarity = solute moles/final solution volume = 3.6/1.3 mol/L. Closest answer: 2.769231 mol/L."
    },
    {
      "id": "ve-retired-solving-10928",
      "subject": "ESAS",
      "topic": "Electronics",
      "difficulty": "easy",
      "methodFamily": "op-amp",
      "quizType": "SOLVING",
      "itemType": "FORMULA",
      "question": "A noninverting ideal op amp uses Rg=2 kΩ and Rf=21 kΩ. Input 3.6 V; assume sufficient supply rails. Find output voltage. (Choose the closest value.)",
      "answer": "41.4 V",
      "distractors": [
        "37.8 V",
        "-37.8 V",
        "3.942857 V"
      ],
      "solution": "Noninverting voltage gain = 1 + Rf/Rg. Vo = 3.6(1 + 21/2) V, assuming linear operation. Closest answer: 41.4 V."
    },
    {
      "id": "ve-retired-solving-10929",
      "subject": "ESAS",
      "topic": "Electronics",
      "difficulty": "medium",
      "methodFamily": "shannon",
      "quizType": "SOLVING",
      "itemType": "FORMULA",
      "question": "A channel has bandwidth 2600 Hz and linear SNR 21. Find Shannon capacity. (Choose the closest value.)",
      "answer": "11594.52 bit/s",
      "distractors": [
        "8036.71 bit/s",
        "11420.03 bit/s",
        "54600 bit/s"
      ],
      "solution": "Shannon capacity C = B log₂(1+SNR) = 2600 log₂(1 + 21) bit/s; SNR is linear. Closest answer: 11594.52 bit/s."
    },
    {
      "id": "ve-retired-solving-10930",
      "subject": "ESAS",
      "topic": "Engineering Mechanics",
      "difficulty": "easy",
      "methodFamily": "energy",
      "quizType": "SOLVING",
      "itemType": "FORMULA",
      "question": "A 260 W appliance operates continuously for 4 hours. Find electrical energy consumed. (Choose the closest value.)",
      "answer": "1.04 kWh",
      "distractors": [
        "0.2888889 kWh",
        "1040 kWh",
        "0.065 kWh"
      ],
      "solution": "E = P × t = 260 × 4 Wh; divide by 1000 to obtain kWh. Closest answer: 1.04 kWh."
    },
    {
      "id": "ve-retired-solving-10931",
      "subject": "ESAS",
      "topic": "Engineering Economics",
      "difficulty": "easy",
      "methodFamily": "compound-interest",
      "quizType": "SOLVING",
      "itemType": "FORMULA",
      "question": "An investment of ₱27000 earns 8.4% effective annual interest for 8 years. Find future value. (Choose the closest value.)",
      "answer": "51475.2 PHP",
      "distractors": [
        "45144 PHP",
        "14162.16 PHP",
        "47486.34 PHP"
      ],
      "solution": "F = P(1+i)ⁿ = 27000(1 + 8.4/100)^8 PHP. Closest answer: 51475.2 PHP."
    },
    {
      "id": "ve-retired-solving-10932",
      "subject": "ESAS",
      "topic": "Engineering Economics",
      "difficulty": "easy",
      "methodFamily": "depreciation",
      "quizType": "SOLVING",
      "itemType": "FORMULA",
      "question": "Equipment costs ₱135000, salvage ₱13500, life 6 years. Find annual straight-line depreciation. (Choose the closest value.)",
      "answer": "20250 PHP/year",
      "distractors": [
        "22500 PHP/year",
        "24750 PHP/year",
        "24300 PHP/year"
      ],
      "solution": "Annual straight-line depreciation = (cost − salvage)/life = (135000 − 13500)/6 PHP/year. Closest answer: 20250 PHP/year."
    },
    {
      "id": "ve-retired-solving-10933",
      "subject": "ESAS",
      "topic": "Engineering Economics",
      "difficulty": "medium",
      "methodFamily": "annuity",
      "quizType": "SOLVING",
      "itemType": "FORMULA",
      "question": "Deposit ₱2700 at each year-end for 10 years at 7.7% annual interest. Find future worth immediately after last deposit. (Choose the closest value.)",
      "answer": "38560.87 PHP",
      "distractors": [
        "18364.95 PHP",
        "27000 PHP",
        "5669.187 PHP"
      ],
      "solution": "Ordinary annuity future value F = A[(1+i)ⁿ−1]/i, i = 7.7/100; F = 2700[(1+i)^10−1]/i PHP. Closest answer: 38560.87 PHP."
    },
    {
      "id": "ve-retired-solving-10934",
      "subject": "ESAS",
      "topic": "Basic Thermodynamics",
      "difficulty": "easy",
      "methodFamily": "ideal-gas",
      "quizType": "SOLVING",
      "itemType": "FORMULA",
      "question": "A mass 19 kg of ideal air at 385 K occupies 2.7 m³. With R=287 J/(kg·K), find absolute pressure. (Choose the closest value.)",
      "answer": "777.5574 kPa",
      "distractors": [
        "40.92407 kPa",
        "777557.4 kPa",
        "5668.394 kPa"
      ],
      "solution": "Ideal gas law P = mRT/V = 19 × 287 × 385/2.7 Pa; divide by 1000 to obtain kPa. Closest answer: 777.5574 kPa."
    },
    {
      "id": "ve-retired-solving-10935",
      "subject": "ESAS",
      "topic": "Basic Thermodynamics",
      "difficulty": "easy",
      "methodFamily": "carnot",
      "quizType": "SOLVING",
      "itemType": "FORMULA",
      "question": "A reversible heat engine operates between 670 K and 297 K. Determine maximum thermal efficiency. (Choose the closest value.)",
      "answer": "55.67164 %",
      "distractors": [
        "44.32836 %",
        "125.5892 %",
        "225.5892 %"
      ],
      "solution": "Carnot efficiency = 100(1 − Tc/Th) = 100(1 − 297/670) percent; both temperatures are absolute. Closest answer: 55.67164 %."
    },
    {
      "id": "ve-retired-solving-10936",
      "subject": "ESAS",
      "topic": "Basic Thermodynamics",
      "difficulty": "easy",
      "methodFamily": "first-law",
      "quizType": "SOLVING",
      "itemType": "FORMULA",
      "question": "A closed system receives 135 kJ heat and does 27 kJ work. Neglect kinetic/potential changes. Find internal energy increase. (Choose the closest value.)",
      "answer": "108 kJ",
      "distractors": [
        "162 kJ",
        "-108 kJ",
        "135 kJ"
      ],
      "solution": "First law for the closed system: ΔU = Q − W = 135 − 27 kJ (work done by the system is positive). Closest answer: 108 kJ."
    },
    {
      "id": "ve-retired-solving-10937",
      "subject": "ESAS",
      "topic": "Fluid Mechanics",
      "difficulty": "easy",
      "methodFamily": "flow",
      "quizType": "SOLVING",
      "itemType": "FORMULA",
      "question": "Water flows through a circular pipe of diameter 0.27 m at mean speed 3.7 m/s. Find volumetric flow rate. (Choose the closest value.)",
      "answer": "0.2118454 m³/s",
      "distractors": [
        "0.7846128 m³/s",
        "0.8473818 m³/s",
        "0.01547447 m³/s"
      ],
      "solution": "Q = Av = πD²v/4 = π × 0.27² × 3.7/4 m³/s. Closest answer: 0.2118454 m³/s."
    },
    {
      "id": "ve-retired-solving-10938",
      "subject": "ESAS",
      "topic": "Engineering Mechanics",
      "difficulty": "easy",
      "methodFamily": "fall-speed",
      "quizType": "SOLVING",
      "itemType": "FORMULA",
      "question": "An object of mass 22 kg falls from rest through 6.4 m without air resistance. With g=9.81 m/s² find speed. (Choose the closest value.)",
      "answer": "11.20571 m/s",
      "distractors": [
        "2.389066 m/s",
        "7.923636 m/s",
        "125.568 m/s"
      ],
      "solution": "Starting from rest with no air resistance, v² = 2gh; v = √(2 × 9.81 × 6.4) m/s. Mass cancels. Closest answer: 11.20571 m/s."
    },
    {
      "id": "ve-retired-solving-10939",
      "subject": "ESAS",
      "topic": "Fundamentals of Deformable Bodies",
      "difficulty": "easy",
      "methodFamily": "stress",
      "quizType": "SOLVING",
      "itemType": "FORMULA",
      "question": "An axial tensile force 18500 N acts on cross-sectional area 370 mm². Find normal stress. (Choose the closest value.)",
      "answer": "50 MPa",
      "distractors": [
        "0.05 MPa",
        "50000 MPa",
        "0.02 MPa"
      ],
      "solution": "Average normal stress σ = F/A = 18500/370 N/mm²; 1 N/mm² = 1 MPa. Closest answer: 50 MPa."
    },
    {
      "id": "ve-retired-solving-10940",
      "subject": "ESAS",
      "topic": "Fundamentals of Deformable Bodies",
      "difficulty": "medium",
      "methodFamily": "axial-elongation",
      "quizType": "SOLVING",
      "itemType": "FORMULA",
      "question": "A steel bar length 1340 mm, area 370 mm², E=200,000 MPa carries axial tension 18500 N. Find elastic elongation. (Choose the closest value.)",
      "answer": "0.335 mm",
      "distractors": [
        "0.00025 mm",
        "67000 mm",
        "3.35 mm"
      ],
      "solution": "Elastic elongation δ = FL/(AE) = 18500 × 1340/(370 × 200000) mm, using E in N/mm². Closest answer: 0.335 mm."
    },
    {
      "id": "ve-retired-solving-10941",
      "subject": "ESAS",
      "topic": "Engineering Mechanics",
      "difficulty": "easy",
      "methodFamily": "kinetic-energy",
      "quizType": "SOLVING",
      "itemType": "FORMULA",
      "question": "A 27 kg cart moves at 6.4 m/s. Find kinetic energy. (Choose the closest value.)",
      "answer": "552.96 J",
      "distractors": [
        "172.8 J",
        "1105.92 J",
        "86.4 J"
      ],
      "solution": "Kinetic energy KE = mv²/2 = 27 × 6.4²/2 J. Closest answer: 552.96 J."
    },
    {
      "id": "ve-retired-solving-10942",
      "subject": "ESAS",
      "topic": "Chemistry",
      "difficulty": "easy",
      "methodFamily": "molarity",
      "quizType": "SOLVING",
      "itemType": "FORMULA",
      "question": "A solution contains 3.7 mol solute in final volume 1.35 L. Find molarity. (Choose the closest value.)",
      "answer": "2.740741 mol/L",
      "distractors": [
        "0.002740741 mol/L",
        "4.995 mol/L",
        "0.3648649 mol/L"
      ],
      "solution": "Molarity = solute moles/final solution volume = 3.7/1.35 mol/L. Closest answer: 2.740741 mol/L."
    },
    {
      "id": "ve-retired-solving-10943",
      "subject": "ESAS",
      "topic": "Electronics",
      "difficulty": "easy",
      "methodFamily": "op-amp",
      "quizType": "SOLVING",
      "itemType": "FORMULA",
      "question": "A noninverting ideal op amp uses Rg=2 kΩ and Rf=22 kΩ. Input 3.7 V; assume sufficient supply rails. Find output voltage. (Choose the closest value.)",
      "answer": "44.4 V",
      "distractors": [
        "40.7 V",
        "-40.7 V",
        "4.036364 V"
      ],
      "solution": "Noninverting voltage gain = 1 + Rf/Rg. Vo = 3.7(1 + 22/2) V, assuming linear operation. Closest answer: 44.4 V."
    },
    {
      "id": "ve-retired-solving-10944",
      "subject": "ESAS",
      "topic": "Electronics",
      "difficulty": "medium",
      "methodFamily": "shannon",
      "quizType": "SOLVING",
      "itemType": "FORMULA",
      "question": "A channel has bandwidth 2700 Hz and linear SNR 22. Find Shannon capacity. (Choose the closest value.)",
      "answer": "12213.62 bit/s",
      "distractors": [
        "12040.47 bit/s",
        "8465.834 bit/s",
        "59400 bit/s"
      ],
      "solution": "Shannon capacity C = B log₂(1+SNR) = 2700 log₂(1 + 22) bit/s; SNR is linear. Closest answer: 12213.62 bit/s."
    },
    {
      "id": "ve-retired-solving-10945",
      "subject": "ESAS",
      "topic": "Engineering Mechanics",
      "difficulty": "easy",
      "methodFamily": "energy",
      "quizType": "SOLVING",
      "itemType": "FORMULA",
      "question": "A 270 W appliance operates continuously for 5 hours. Find electrical energy consumed. (Choose the closest value.)",
      "answer": "1.35 kWh",
      "distractors": [
        "0.054 kWh",
        "1350 kWh",
        "0.375 kWh"
      ],
      "solution": "E = P × t = 270 × 5 Wh; divide by 1000 to obtain kWh. Closest answer: 1.35 kWh."
    },
    {
      "id": "ve-retired-solving-10946",
      "subject": "ESAS",
      "topic": "Engineering Economics",
      "difficulty": "easy",
      "methodFamily": "compound-interest",
      "quizType": "SOLVING",
      "itemType": "FORMULA",
      "question": "An investment of ₱28000 earns 8.6% effective annual interest for 3 years. Find future value. (Choose the closest value.)",
      "answer": "35863.07 PHP",
      "distractors": [
        "33023.09 PHP",
        "35224 PHP",
        "21860.93 PHP"
      ],
      "solution": "F = P(1+i)ⁿ = 28000(1 + 8.6/100)^3 PHP. Closest answer: 35863.07 PHP."
    },
    {
      "id": "ve-retired-solving-10947",
      "subject": "ESAS",
      "topic": "Engineering Economics",
      "difficulty": "easy",
      "methodFamily": "depreciation",
      "quizType": "SOLVING",
      "itemType": "FORMULA",
      "question": "Equipment costs ₱140000, salvage ₱14000, life 7 years. Find annual straight-line depreciation. (Choose the closest value.)",
      "answer": "18000 PHP/year",
      "distractors": [
        "20000 PHP/year",
        "22000 PHP/year",
        "21000 PHP/year"
      ],
      "solution": "Annual straight-line depreciation = (cost − salvage)/life = (140000 − 14000)/7 PHP/year. Closest answer: 18000 PHP/year."
    },
    {
      "id": "ve-retired-solving-10948",
      "subject": "ESAS",
      "topic": "Engineering Economics",
      "difficulty": "medium",
      "methodFamily": "annuity",
      "quizType": "SOLVING",
      "itemType": "FORMULA",
      "question": "Deposit ₱2800 at each year-end for 5 years at 7.8% annual interest. Find future worth immediately after last deposit. (Choose the closest value.)",
      "answer": "16361.1 PHP",
      "distractors": [
        "14000 PHP",
        "11238.77 PHP",
        "4076.166 PHP"
      ],
      "solution": "Ordinary annuity future value F = A[(1+i)ⁿ−1]/i, i = 7.8/100; F = 2800[(1+i)^5−1]/i PHP. Closest answer: 16361.1 PHP."
    },
    {
      "id": "ve-retired-solving-10949",
      "subject": "ESAS",
      "topic": "Basic Thermodynamics",
      "difficulty": "easy",
      "methodFamily": "ideal-gas",
      "quizType": "SOLVING",
      "itemType": "FORMULA",
      "question": "A mass 20 kg of ideal air at 390 K occupies 2.8 m³. With R=287 J/(kg·K), find absolute pressure. (Choose the closest value.)",
      "answer": "799.5 kPa",
      "distractors": [
        "6268.08 kPa",
        "799500 kPa",
        "39.975 kPa"
      ],
      "solution": "Ideal gas law P = mRT/V = 20 × 287 × 390/2.8 Pa; divide by 1000 to obtain kPa. Closest answer: 799.5 kPa."
    },
    {
      "id": "ve-retired-solving-10950",
      "subject": "ESAS",
      "topic": "Basic Thermodynamics",
      "difficulty": "easy",
      "methodFamily": "carnot",
      "quizType": "SOLVING",
      "itemType": "FORMULA",
      "question": "A reversible heat engine operates between 680 K and 298 K. Determine maximum thermal efficiency. (Choose the closest value.)",
      "answer": "56.17647 %",
      "distractors": [
        "228.1879 %",
        "43.82353 %",
        "128.1879 %"
      ],
      "solution": "Carnot efficiency = 100(1 − Tc/Th) = 100(1 − 298/680) percent; both temperatures are absolute. Closest answer: 56.17647 %."
    },
    {
      "id": "ve-retired-solving-10951",
      "subject": "ESAS",
      "topic": "Basic Thermodynamics",
      "difficulty": "easy",
      "methodFamily": "first-law",
      "quizType": "SOLVING",
      "itemType": "FORMULA",
      "question": "A closed system receives 140 kJ heat and does 28 kJ work. Neglect kinetic/potential changes. Find internal energy increase. (Choose the closest value.)",
      "answer": "112 kJ",
      "distractors": [
        "168 kJ",
        "-112 kJ",
        "140 kJ"
      ],
      "solution": "First law for the closed system: ΔU = Q − W = 140 − 28 kJ (work done by the system is positive). Closest answer: 112 kJ."
    },
    {
      "id": "ve-retired-solving-10952",
      "subject": "ESAS",
      "topic": "Fluid Mechanics",
      "difficulty": "easy",
      "methodFamily": "flow",
      "quizType": "SOLVING",
      "itemType": "FORMULA",
      "question": "Water flows through a circular pipe of diameter 0.28 m at mean speed 3.8 m/s. Find volumetric flow rate. (Choose the closest value.)",
      "answer": "0.2339858 m³/s",
      "distractors": [
        "0.9359433 m³/s",
        "0.8356636 m³/s",
        "0.016204 m³/s"
      ],
      "solution": "Q = Av = πD²v/4 = π × 0.28² × 3.8/4 m³/s. Closest answer: 0.2339858 m³/s."
    },
    {
      "id": "ve-retired-solving-10953",
      "subject": "ESAS",
      "topic": "Engineering Mechanics",
      "difficulty": "easy",
      "methodFamily": "fall-speed",
      "quizType": "SOLVING",
      "itemType": "FORMULA",
      "question": "An object of mass 23 kg falls from rest through 6.6 m without air resistance. With g=9.81 m/s² find speed. (Choose the closest value.)",
      "answer": "11.37946 m/s",
      "distractors": [
        "129.492 m/s",
        "8.04649 m/s",
        "2.37278 m/s"
      ],
      "solution": "Starting from rest with no air resistance, v² = 2gh; v = √(2 × 9.81 × 6.6) m/s. Mass cancels. Closest answer: 11.37946 m/s."
    },
    {
      "id": "ve-retired-solving-10954",
      "subject": "ESAS",
      "topic": "Fundamentals of Deformable Bodies",
      "difficulty": "easy",
      "methodFamily": "stress",
      "quizType": "SOLVING",
      "itemType": "FORMULA",
      "question": "An axial tensile force 19000 N acts on cross-sectional area 380 mm². Find normal stress. (Choose the closest value.)",
      "answer": "50 MPa",
      "distractors": [
        "0.02 MPa",
        "0.05 MPa",
        "50000 MPa"
      ],
      "solution": "Average normal stress σ = F/A = 19000/380 N/mm²; 1 N/mm² = 1 MPa. Closest answer: 50 MPa."
    },
    {
      "id": "ve-retired-solving-10955",
      "subject": "ESAS",
      "topic": "Fundamentals of Deformable Bodies",
      "difficulty": "medium",
      "methodFamily": "axial-elongation",
      "quizType": "SOLVING",
      "itemType": "FORMULA",
      "question": "A steel bar length 1360 mm, area 380 mm², E=200,000 MPa carries axial tension 19000 N. Find elastic elongation. (Choose the closest value.)",
      "answer": "0.34 mm",
      "distractors": [
        "0.00025 mm",
        "68000 mm",
        "3.4 mm"
      ],
      "solution": "Elastic elongation δ = FL/(AE) = 19000 × 1360/(380 × 200000) mm, using E in N/mm². Closest answer: 0.34 mm."
    },
    {
      "id": "ve-retired-solving-10956",
      "subject": "ESAS",
      "topic": "Engineering Mechanics",
      "difficulty": "easy",
      "methodFamily": "kinetic-energy",
      "quizType": "SOLVING",
      "itemType": "FORMULA",
      "question": "A 28 kg cart moves at 6.6 m/s. Find kinetic energy. (Choose the closest value.)",
      "answer": "609.84 J",
      "distractors": [
        "1219.68 J",
        "184.8 J",
        "92.4 J"
      ],
      "solution": "Kinetic energy KE = mv²/2 = 28 × 6.6²/2 J. Closest answer: 609.84 J."
    },
    {
      "id": "ve-retired-solving-10957",
      "subject": "ESAS",
      "topic": "Chemistry",
      "difficulty": "easy",
      "methodFamily": "molarity",
      "quizType": "SOLVING",
      "itemType": "FORMULA",
      "question": "A solution contains 3.8 mol solute in final volume 1.4 L. Find molarity. (Choose the closest value.)",
      "answer": "2.714286 mol/L",
      "distractors": [
        "0.3684211 mol/L",
        "5.32 mol/L",
        "0.002714286 mol/L"
      ],
      "solution": "Molarity = solute moles/final solution volume = 3.8/1.4 mol/L. Closest answer: 2.714286 mol/L."
    },
    {
      "id": "ve-retired-solving-10958",
      "subject": "ESAS",
      "topic": "Electronics",
      "difficulty": "easy",
      "methodFamily": "op-amp",
      "quizType": "SOLVING",
      "itemType": "FORMULA",
      "question": "A noninverting ideal op amp uses Rg=2 kΩ and Rf=23 kΩ. Input 3.8 V; assume sufficient supply rails. Find output voltage. (Choose the closest value.)",
      "answer": "47.5 V",
      "distractors": [
        "4.130435 V",
        "43.7 V",
        "-43.7 V"
      ],
      "solution": "Noninverting voltage gain = 1 + Rf/Rg. Vo = 3.8(1 + 23/2) V, assuming linear operation. Closest answer: 47.5 V."
    },
    {
      "id": "ve-retired-solving-10959",
      "subject": "ESAS",
      "topic": "Electronics",
      "difficulty": "medium",
      "methodFamily": "shannon",
      "quizType": "SOLVING",
      "itemType": "FORMULA",
      "question": "A channel has bandwidth 2800 Hz and linear SNR 23. Find Shannon capacity. (Choose the closest value.)",
      "answer": "12837.9 bit/s",
      "distractors": [
        "12665.97 bit/s",
        "8898.551 bit/s",
        "64400 bit/s"
      ],
      "solution": "Shannon capacity C = B log₂(1+SNR) = 2800 log₂(1 + 23) bit/s; SNR is linear. Closest answer: 12837.9 bit/s."
    },
    {
      "id": "ve-retired-solving-10960",
      "subject": "ESAS",
      "topic": "Engineering Mechanics",
      "difficulty": "easy",
      "methodFamily": "energy",
      "quizType": "SOLVING",
      "itemType": "FORMULA",
      "question": "A 280 W appliance operates continuously for 6 hours. Find electrical energy consumed. (Choose the closest value.)",
      "answer": "1.68 kWh",
      "distractors": [
        "1680 kWh",
        "0.04666667 kWh",
        "0.4666667 kWh"
      ],
      "solution": "E = P × t = 280 × 6 Wh; divide by 1000 to obtain kWh. Closest answer: 1.68 kWh."
    },
    {
      "id": "ve-retired-solving-10961",
      "subject": "ESAS",
      "topic": "Engineering Economics",
      "difficulty": "easy",
      "methodFamily": "compound-interest",
      "quizType": "SOLVING",
      "itemType": "FORMULA",
      "question": "An investment of ₱29000 earns 8.8% effective annual interest for 4 years. Find future value. (Choose the closest value.)",
      "answer": "40636.25 PHP",
      "distractors": [
        "20695.81 PHP",
        "39208 PHP",
        "37349.49 PHP"
      ],
      "solution": "F = P(1+i)ⁿ = 29000(1 + 8.8/100)^4 PHP. Closest answer: 40636.25 PHP."
    },
    {
      "id": "ve-retired-solving-10962",
      "subject": "ESAS",
      "topic": "Engineering Economics",
      "difficulty": "easy",
      "methodFamily": "depreciation",
      "quizType": "SOLVING",
      "itemType": "FORMULA",
      "question": "Equipment costs ₱145000, salvage ₱14500, life 8 years. Find annual straight-line depreciation. (Choose the closest value.)",
      "answer": "16312.5 PHP/year",
      "distractors": [
        "18642.86 PHP/year",
        "18125 PHP/year",
        "19937.5 PHP/year"
      ],
      "solution": "Annual straight-line depreciation = (cost − salvage)/life = (145000 − 14500)/8 PHP/year. Closest answer: 16312.5 PHP/year."
    },
    {
      "id": "ve-retired-solving-10963",
      "subject": "ESAS",
      "topic": "Engineering Economics",
      "difficulty": "medium",
      "methodFamily": "annuity",
      "quizType": "SOLVING",
      "itemType": "FORMULA",
      "question": "Deposit ₱2900 at each year-end for 6 years at 7.9% annual interest. Find future worth immediately after last deposit. (Choose the closest value.)",
      "answer": "21220.61 PHP",
      "distractors": [
        "17400 PHP",
        "13447.12 PHP",
        "4576.428 PHP"
      ],
      "solution": "Ordinary annuity future value F = A[(1+i)ⁿ−1]/i, i = 7.9/100; F = 2900[(1+i)^6−1]/i PHP. Closest answer: 21220.61 PHP."
    },
    {
      "id": "ve-retired-solving-10964",
      "subject": "ESAS",
      "topic": "Basic Thermodynamics",
      "difficulty": "easy",
      "methodFamily": "ideal-gas",
      "quizType": "SOLVING",
      "itemType": "FORMULA",
      "question": "A mass 21 kg of ideal air at 395 K occupies 2.9 m³. With R=287 J/(kg·K), find absolute pressure. (Choose the closest value.)",
      "answer": "820.919 kPa",
      "distractors": [
        "820919 kPa",
        "6903.929 kPa",
        "39.09138 kPa"
      ],
      "solution": "Ideal gas law P = mRT/V = 21 × 287 × 395/2.9 Pa; divide by 1000 to obtain kPa. Closest answer: 820.919 kPa."
    },
    {
      "id": "ve-retired-solving-10965",
      "subject": "ESAS",
      "topic": "Basic Thermodynamics",
      "difficulty": "easy",
      "methodFamily": "carnot",
      "quizType": "SOLVING",
      "itemType": "FORMULA",
      "question": "A reversible heat engine operates between 690 K and 299 K. Determine maximum thermal efficiency. (Choose the closest value.)",
      "answer": "56.66667 %",
      "distractors": [
        "130.7692 %",
        "43.33333 %",
        "230.7692 %"
      ],
      "solution": "Carnot efficiency = 100(1 − Tc/Th) = 100(1 − 299/690) percent; both temperatures are absolute. Closest answer: 56.66667 %."
    },
    {
      "id": "ve-retired-solving-10966",
      "subject": "ESAS",
      "topic": "Basic Thermodynamics",
      "difficulty": "easy",
      "methodFamily": "first-law",
      "quizType": "SOLVING",
      "itemType": "FORMULA",
      "question": "A closed system receives 145 kJ heat and does 29 kJ work. Neglect kinetic/potential changes. Find internal energy increase. (Choose the closest value.)",
      "answer": "116 kJ",
      "distractors": [
        "145 kJ",
        "174 kJ",
        "-116 kJ"
      ],
      "solution": "First law for the closed system: ΔU = Q − W = 145 − 29 kJ (work done by the system is positive). Closest answer: 116 kJ."
    },
    {
      "id": "ve-retired-solving-10967",
      "subject": "ESAS",
      "topic": "Fluid Mechanics",
      "difficulty": "easy",
      "methodFamily": "flow",
      "quizType": "SOLVING",
      "itemType": "FORMULA",
      "question": "Water flows through a circular pipe of diameter 0.29 m at mean speed 3.9 m/s. Find volumetric flow rate. (Choose the closest value.)",
      "answer": "0.2576027 m³/s",
      "distractors": [
        "1.030411 m³/s",
        "0.8882853 m³/s",
        "0.01693641 m³/s"
      ],
      "solution": "Q = Av = πD²v/4 = π × 0.29² × 3.9/4 m³/s. Closest answer: 0.2576027 m³/s."
    },
    {
      "id": "ve-retired-solving-10968",
      "subject": "ESAS",
      "topic": "Engineering Mechanics",
      "difficulty": "easy",
      "methodFamily": "fall-speed",
      "quizType": "SOLVING",
      "itemType": "FORMULA",
      "question": "An object of mass 24 kg falls from rest through 6.8 m without air resistance. With g=9.81 m/s² find speed. (Choose the closest value.)",
      "answer": "11.55058 m/s",
      "distractors": [
        "8.167497 m/s",
        "133.416 m/s",
        "2.357753 m/s"
      ],
      "solution": "Starting from rest with no air resistance, v² = 2gh; v = √(2 × 9.81 × 6.8) m/s. Mass cancels. Closest answer: 11.55058 m/s."
    },
    {
      "id": "ve-retired-solving-10969",
      "subject": "ESAS",
      "topic": "Fundamentals of Deformable Bodies",
      "difficulty": "easy",
      "methodFamily": "stress",
      "quizType": "SOLVING",
      "itemType": "FORMULA",
      "question": "An axial tensile force 19500 N acts on cross-sectional area 390 mm². Find normal stress. (Choose the closest value.)",
      "answer": "50 MPa",
      "distractors": [
        "50000 MPa",
        "0.05 MPa",
        "0.02 MPa"
      ],
      "solution": "Average normal stress σ = F/A = 19500/390 N/mm²; 1 N/mm² = 1 MPa. Closest answer: 50 MPa."
    },
    {
      "id": "ve-retired-solving-10970",
      "subject": "ESAS",
      "topic": "Fundamentals of Deformable Bodies",
      "difficulty": "medium",
      "methodFamily": "axial-elongation",
      "quizType": "SOLVING",
      "itemType": "FORMULA",
      "question": "A steel bar length 1380 mm, area 390 mm², E=200,000 MPa carries axial tension 19500 N. Find elastic elongation. (Choose the closest value.)",
      "answer": "0.345 mm",
      "distractors": [
        "3.45 mm",
        "0.00025 mm",
        "69000 mm"
      ],
      "solution": "Elastic elongation δ = FL/(AE) = 19500 × 1380/(390 × 200000) mm, using E in N/mm². Closest answer: 0.345 mm."
    },
    {
      "id": "ve-retired-solving-10971",
      "subject": "ESAS",
      "topic": "Engineering Mechanics",
      "difficulty": "easy",
      "methodFamily": "kinetic-energy",
      "quizType": "SOLVING",
      "itemType": "FORMULA",
      "question": "A 29 kg cart moves at 6.8 m/s. Find kinetic energy. (Choose the closest value.)",
      "answer": "670.48 J",
      "distractors": [
        "1340.96 J",
        "197.2 J",
        "98.6 J"
      ],
      "solution": "Kinetic energy KE = mv²/2 = 29 × 6.8²/2 J. Closest answer: 670.48 J."
    },
    {
      "id": "ve-retired-solving-10972",
      "subject": "ESAS",
      "topic": "Chemistry",
      "difficulty": "easy",
      "methodFamily": "molarity",
      "quizType": "SOLVING",
      "itemType": "FORMULA",
      "question": "A solution contains 3.9 mol solute in final volume 1.45 L. Find molarity. (Choose the closest value.)",
      "answer": "2.689655 mol/L",
      "distractors": [
        "5.655 mol/L",
        "0.3717949 mol/L",
        "0.002689655 mol/L"
      ],
      "solution": "Molarity = solute moles/final solution volume = 3.9/1.45 mol/L. Closest answer: 2.689655 mol/L."
    },
    {
      "id": "ve-retired-solving-10973",
      "subject": "ESAS",
      "topic": "Electronics",
      "difficulty": "easy",
      "methodFamily": "op-amp",
      "quizType": "SOLVING",
      "itemType": "FORMULA",
      "question": "A noninverting ideal op amp uses Rg=2 kΩ and Rf=24 kΩ. Input 3.9 V; assume sufficient supply rails. Find output voltage. (Choose the closest value.)",
      "answer": "50.7 V",
      "distractors": [
        "-46.8 V",
        "46.8 V",
        "4.225 V"
      ],
      "solution": "Noninverting voltage gain = 1 + Rf/Rg. Vo = 3.9(1 + 24/2) V, assuming linear operation. Closest answer: 50.7 V."
    },
    {
      "id": "ve-retired-solving-10974",
      "subject": "ESAS",
      "topic": "Electronics",
      "difficulty": "medium",
      "methodFamily": "shannon",
      "quizType": "SOLVING",
      "itemType": "FORMULA",
      "question": "A channel has bandwidth 2900 Hz and linear SNR 24. Find Shannon capacity. (Choose the closest value.)",
      "answer": "13467.18 bit/s",
      "distractors": [
        "69600 bit/s",
        "13296.39 bit/s",
        "9334.74 bit/s"
      ],
      "solution": "Shannon capacity C = B log₂(1+SNR) = 2900 log₂(1 + 24) bit/s; SNR is linear. Closest answer: 13467.18 bit/s."
    },
    {
      "id": "ve-retired-solving-10975",
      "subject": "ESAS",
      "topic": "Engineering Mechanics",
      "difficulty": "easy",
      "methodFamily": "energy",
      "quizType": "SOLVING",
      "itemType": "FORMULA",
      "question": "A 290 W appliance operates continuously for 7 hours. Find electrical energy consumed. (Choose the closest value.)",
      "answer": "2.03 kWh",
      "distractors": [
        "2030 kWh",
        "0.04142857 kWh",
        "0.5638889 kWh"
      ],
      "solution": "E = P × t = 290 × 7 Wh; divide by 1000 to obtain kWh. Closest answer: 2.03 kWh."
    },
    {
      "id": "ve-retired-solving-10976",
      "subject": "ESAS",
      "topic": "Engineering Economics",
      "difficulty": "easy",
      "methodFamily": "compound-interest",
      "quizType": "SOLVING",
      "itemType": "FORMULA",
      "question": "An investment of ₱30000 earns 9% effective annual interest for 5 years. Find future value. (Choose the closest value.)",
      "answer": "46158.72 PHP",
      "distractors": [
        "43500 PHP",
        "19497.94 PHP",
        "42347.45 PHP"
      ],
      "solution": "F = P(1+i)ⁿ = 30000(1 + 9/100)^5 PHP. Closest answer: 46158.72 PHP."
    },
    {
      "id": "ve-retired-solving-10977",
      "subject": "ESAS",
      "topic": "Engineering Economics",
      "difficulty": "easy",
      "methodFamily": "depreciation",
      "quizType": "SOLVING",
      "itemType": "FORMULA",
      "question": "Equipment costs ₱150000, salvage ₱15000, life 9 years. Find annual straight-line depreciation. (Choose the closest value.)",
      "answer": "15000 PHP/year",
      "distractors": [
        "18333.33 PHP/year",
        "16666.67 PHP/year",
        "16875 PHP/year"
      ],
      "solution": "Annual straight-line depreciation = (cost − salvage)/life = (150000 − 15000)/9 PHP/year. Closest answer: 15000 PHP/year."
    },
    {
      "id": "ve-retired-solving-10978",
      "subject": "ESAS",
      "topic": "Engineering Economics",
      "difficulty": "medium",
      "methodFamily": "annuity",
      "quizType": "SOLVING",
      "itemType": "FORMULA",
      "question": "Deposit ₱3000 at each year-end for 7 years at 8% annual interest. Find future worth immediately after last deposit. (Choose the closest value.)",
      "answer": "26768.41 PHP",
      "distractors": [
        "5141.473 PHP",
        "21000 PHP",
        "15619.11 PHP"
      ],
      "solution": "Ordinary annuity future value F = A[(1+i)ⁿ−1]/i, i = 8/100; F = 3000[(1+i)^7−1]/i PHP. Closest answer: 26768.41 PHP."
    },
    {
      "id": "ve-retired-solving-10979",
      "subject": "ESAS",
      "topic": "Basic Thermodynamics",
      "difficulty": "easy",
      "methodFamily": "ideal-gas",
      "quizType": "SOLVING",
      "itemType": "FORMULA",
      "question": "A mass 22 kg of ideal air at 400 K occupies 3 m³. With R=287 J/(kg·K), find absolute pressure. (Choose the closest value.)",
      "answer": "841.8667 kPa",
      "distractors": [
        "841866.7 kPa",
        "7576.8 kPa",
        "38.26667 kPa"
      ],
      "solution": "Ideal gas law P = mRT/V = 22 × 287 × 400/3 Pa; divide by 1000 to obtain kPa. Closest answer: 841.8667 kPa."
    },
    {
      "id": "ve-retired-solving-10980",
      "subject": "ESAS",
      "topic": "Basic Thermodynamics",
      "difficulty": "easy",
      "methodFamily": "carnot",
      "quizType": "SOLVING",
      "itemType": "FORMULA",
      "question": "A reversible heat engine operates between 700 K and 300 K. Determine maximum thermal efficiency. (Choose the closest value.)",
      "answer": "57.14286 %",
      "distractors": [
        "42.85714 %",
        "133.3333 %",
        "233.3333 %"
      ],
      "solution": "Carnot efficiency = 100(1 − Tc/Th) = 100(1 − 300/700) percent; both temperatures are absolute. Closest answer: 57.14286 %."
    },
    {
      "id": "ve-retired-solving-10981",
      "subject": "ESAS",
      "topic": "Basic Thermodynamics",
      "difficulty": "easy",
      "methodFamily": "first-law",
      "quizType": "SOLVING",
      "itemType": "FORMULA",
      "question": "A closed system receives 150 kJ heat and does 30 kJ work. Neglect kinetic/potential changes. Find internal energy increase. (Choose the closest value.)",
      "answer": "120 kJ",
      "distractors": [
        "-120 kJ",
        "180 kJ",
        "150 kJ"
      ],
      "solution": "First law for the closed system: ΔU = Q − W = 150 − 30 kJ (work done by the system is positive). Closest answer: 120 kJ."
    },
    {
      "id": "ve-retired-solving-10982",
      "subject": "ESAS",
      "topic": "Fluid Mechanics",
      "difficulty": "easy",
      "methodFamily": "flow",
      "quizType": "SOLVING",
      "itemType": "FORMULA",
      "question": "Water flows through a circular pipe of diameter 0.3 m at mean speed 4 m/s. Find volumetric flow rate. (Choose the closest value.)",
      "answer": "0.2827433 m³/s",
      "distractors": [
        "0.01767146 m³/s",
        "1.130973 m³/s",
        "0.9424778 m³/s"
      ],
      "solution": "Q = Av = πD²v/4 = π × 0.3² × 4/4 m³/s. Closest answer: 0.2827433 m³/s."
    },
    {
      "id": "ve-retired-solving-10983",
      "subject": "ESAS",
      "topic": "Engineering Mechanics",
      "difficulty": "easy",
      "methodFamily": "fall-speed",
      "quizType": "SOLVING",
      "itemType": "FORMULA",
      "question": "An object of mass 25 kg falls from rest through 7 m without air resistance. With g=9.81 m/s² find speed. (Choose the closest value.)",
      "answer": "11.71921 m/s",
      "distractors": [
        "8.286736 m/s",
        "137.34 m/s",
        "2.343843 m/s"
      ],
      "solution": "Starting from rest with no air resistance, v² = 2gh; v = √(2 × 9.81 × 7) m/s. Mass cancels. Closest answer: 11.71921 m/s."
    },
    {
      "id": "ve-retired-solving-10984",
      "subject": "ESAS",
      "topic": "Fundamentals of Deformable Bodies",
      "difficulty": "easy",
      "methodFamily": "stress",
      "quizType": "SOLVING",
      "itemType": "FORMULA",
      "question": "An axial tensile force 20000 N acts on cross-sectional area 400 mm². Find normal stress. (Choose the closest value.)",
      "answer": "50 MPa",
      "distractors": [
        "0.05 MPa",
        "50000 MPa",
        "0.02 MPa"
      ],
      "solution": "Average normal stress σ = F/A = 20000/400 N/mm²; 1 N/mm² = 1 MPa. Closest answer: 50 MPa."
    },
    {
      "id": "ve-retired-solving-10985",
      "subject": "ESAS",
      "topic": "Fundamentals of Deformable Bodies",
      "difficulty": "medium",
      "methodFamily": "axial-elongation",
      "quizType": "SOLVING",
      "itemType": "FORMULA",
      "question": "A steel bar length 1400 mm, area 400 mm², E=200,000 MPa carries axial tension 20000 N. Find elastic elongation. (Choose the closest value.)",
      "answer": "0.35 mm",
      "distractors": [
        "70000 mm",
        "0.00025 mm",
        "3.5 mm"
      ],
      "solution": "Elastic elongation δ = FL/(AE) = 20000 × 1400/(400 × 200000) mm, using E in N/mm². Closest answer: 0.35 mm."
    },
    {
      "subject": "ESAS",
      "topic": "Engineering Mechanics",
      "quizType": "THEORY",
      "itemType": "THEORY",
      "difficulty": "easy",
      "methodFamily": "theory-ESAS-mass",
      "learningStage": 1,
      "id": "ve-foundation-theory-esas-1",
      "question": "Which term describes a measure of translational inertia?",
      "answer": "mass",
      "distractors": [
        "velocity",
        "momentum",
        "work"
      ],
      "solution": "mass: a measure of translational inertia."
    },
    {
      "subject": "ESAS",
      "topic": "Engineering Mechanics",
      "quizType": "THEORY",
      "itemType": "THEORY",
      "difficulty": "easy",
      "methodFamily": "theory-ESAS-mass",
      "learningStage": 2,
      "id": "ve-foundation-theory-esas-2",
      "question": "Which description best defines mass?",
      "answer": "a measure of translational inertia",
      "distractors": [
        "vector rate of change of position",
        "mass multiplied by velocity in classical mechanics",
        "line integral of force along displacement"
      ],
      "solution": "mass: a measure of translational inertia."
    },
    {
      "subject": "ESAS",
      "topic": "Engineering Mechanics",
      "quizType": "THEORY",
      "itemType": "THEORY",
      "difficulty": "easy",
      "methodFamily": "theory-ESAS-velocity",
      "learningStage": 1,
      "id": "ve-foundation-theory-esas-3",
      "question": "Which term describes vector rate of change of position?",
      "answer": "velocity",
      "distractors": [
        "acceleration",
        "impulse",
        "power"
      ],
      "solution": "velocity: vector rate of change of position."
    },
    {
      "subject": "ESAS",
      "topic": "Engineering Mechanics",
      "quizType": "THEORY",
      "itemType": "THEORY",
      "difficulty": "easy",
      "methodFamily": "theory-ESAS-velocity",
      "learningStage": 2,
      "id": "ve-foundation-theory-esas-4",
      "question": "Which description best defines velocity?",
      "answer": "vector rate of change of position",
      "distractors": [
        "vector rate of change of velocity",
        "time integral of force",
        "rate of doing work or transferring energy"
      ],
      "solution": "velocity: vector rate of change of position."
    },
    {
      "subject": "ESAS",
      "topic": "Engineering Mechanics",
      "quizType": "THEORY",
      "itemType": "THEORY",
      "difficulty": "easy",
      "methodFamily": "theory-ESAS-acceleration",
      "learningStage": 1,
      "id": "ve-foundation-theory-esas-5",
      "question": "Which term describes vector rate of change of velocity?",
      "answer": "acceleration",
      "distractors": [
        "momentum",
        "kinetic energy",
        "torque"
      ],
      "solution": "acceleration: vector rate of change of velocity."
    },
    {
      "subject": "ESAS",
      "topic": "Engineering Mechanics",
      "quizType": "THEORY",
      "itemType": "THEORY",
      "difficulty": "easy",
      "methodFamily": "theory-ESAS-acceleration",
      "learningStage": 2,
      "id": "ve-foundation-theory-esas-6",
      "question": "Which description best defines acceleration?",
      "answer": "vector rate of change of velocity",
      "distractors": [
        "mass multiplied by velocity in classical mechanics",
        "energy associated with motion",
        "moment of a force about a point or axis"
      ],
      "solution": "acceleration: vector rate of change of velocity."
    },
    {
      "subject": "ESAS",
      "topic": "Engineering Mechanics",
      "quizType": "THEORY",
      "itemType": "THEORY",
      "difficulty": "easy",
      "methodFamily": "theory-ESAS-momentum",
      "learningStage": 1,
      "id": "ve-foundation-theory-esas-7",
      "question": "Which term describes mass multiplied by velocity in classical mechanics?",
      "answer": "momentum",
      "distractors": [
        "impulse",
        "work",
        "friction"
      ],
      "solution": "momentum: mass multiplied by velocity in classical mechanics."
    },
    {
      "subject": "ESAS",
      "topic": "Engineering Mechanics",
      "quizType": "THEORY",
      "itemType": "THEORY",
      "difficulty": "easy",
      "methodFamily": "theory-ESAS-momentum",
      "learningStage": 2,
      "id": "ve-foundation-theory-esas-8",
      "question": "Which description best defines momentum?",
      "answer": "mass multiplied by velocity in classical mechanics",
      "distractors": [
        "time integral of force",
        "line integral of force along displacement",
        "contact force opposing relative tangential sliding or its tendency"
      ],
      "solution": "momentum: mass multiplied by velocity in classical mechanics."
    },
    {
      "subject": "ESAS",
      "topic": "Engineering Mechanics",
      "quizType": "THEORY",
      "itemType": "THEORY",
      "difficulty": "easy",
      "methodFamily": "theory-ESAS-impulse",
      "learningStage": 1,
      "id": "ve-foundation-theory-esas-9",
      "question": "Which term describes time integral of force?",
      "answer": "impulse",
      "distractors": [
        "kinetic energy",
        "power",
        "mass"
      ],
      "solution": "impulse: time integral of force."
    },
    {
      "subject": "ESAS",
      "topic": "Engineering Mechanics",
      "quizType": "THEORY",
      "itemType": "THEORY",
      "difficulty": "easy",
      "methodFamily": "theory-ESAS-impulse",
      "learningStage": 2,
      "id": "ve-foundation-theory-esas-10",
      "question": "Which description best defines impulse?",
      "answer": "time integral of force",
      "distractors": [
        "energy associated with motion",
        "rate of doing work or transferring energy",
        "a measure of translational inertia"
      ],
      "solution": "impulse: time integral of force."
    },
    {
      "subject": "ESAS",
      "topic": "Engineering Mechanics",
      "quizType": "THEORY",
      "itemType": "THEORY",
      "difficulty": "easy",
      "methodFamily": "theory-ESAS-kinetic-energy",
      "learningStage": 1,
      "id": "ve-foundation-theory-esas-11",
      "question": "Which term describes energy associated with motion?",
      "answer": "kinetic energy",
      "distractors": [
        "work",
        "torque",
        "velocity"
      ],
      "solution": "kinetic energy: energy associated with motion."
    },
    {
      "subject": "ESAS",
      "topic": "Engineering Mechanics",
      "quizType": "THEORY",
      "itemType": "THEORY",
      "difficulty": "easy",
      "methodFamily": "theory-ESAS-kinetic-energy",
      "learningStage": 2,
      "id": "ve-foundation-theory-esas-12",
      "question": "Which description best defines kinetic energy?",
      "answer": "energy associated with motion",
      "distractors": [
        "line integral of force along displacement",
        "moment of a force about a point or axis",
        "vector rate of change of position"
      ],
      "solution": "kinetic energy: energy associated with motion."
    },
    {
      "subject": "ESAS",
      "topic": "Engineering Mechanics",
      "quizType": "THEORY",
      "itemType": "THEORY",
      "difficulty": "easy",
      "methodFamily": "theory-ESAS-work",
      "learningStage": 1,
      "id": "ve-foundation-theory-esas-13",
      "question": "Which term describes line integral of force along displacement?",
      "answer": "work",
      "distractors": [
        "power",
        "friction",
        "acceleration"
      ],
      "solution": "work: line integral of force along displacement."
    },
    {
      "subject": "ESAS",
      "topic": "Engineering Mechanics",
      "quizType": "THEORY",
      "itemType": "THEORY",
      "difficulty": "easy",
      "methodFamily": "theory-ESAS-work",
      "learningStage": 2,
      "id": "ve-foundation-theory-esas-14",
      "question": "Which description best defines work?",
      "answer": "line integral of force along displacement",
      "distractors": [
        "rate of doing work or transferring energy",
        "contact force opposing relative tangential sliding or its tendency",
        "vector rate of change of velocity"
      ],
      "solution": "work: line integral of force along displacement."
    },
    {
      "subject": "ESAS",
      "topic": "Engineering Mechanics",
      "quizType": "THEORY",
      "itemType": "THEORY",
      "difficulty": "easy",
      "methodFamily": "theory-ESAS-power",
      "learningStage": 1,
      "id": "ve-foundation-theory-esas-15",
      "question": "Which term describes rate of doing work or transferring energy?",
      "answer": "power",
      "distractors": [
        "torque",
        "mass",
        "momentum"
      ],
      "solution": "power: rate of doing work or transferring energy."
    },
    {
      "subject": "ESAS",
      "topic": "Engineering Mechanics",
      "quizType": "THEORY",
      "itemType": "THEORY",
      "difficulty": "easy",
      "methodFamily": "theory-ESAS-power",
      "learningStage": 2,
      "id": "ve-foundation-theory-esas-16",
      "question": "Which description best defines power?",
      "answer": "rate of doing work or transferring energy",
      "distractors": [
        "moment of a force about a point or axis",
        "a measure of translational inertia",
        "mass multiplied by velocity in classical mechanics"
      ],
      "solution": "power: rate of doing work or transferring energy."
    },
    {
      "subject": "ESAS",
      "topic": "Engineering Mechanics",
      "quizType": "THEORY",
      "itemType": "THEORY",
      "difficulty": "easy",
      "methodFamily": "theory-ESAS-torque",
      "learningStage": 1,
      "id": "ve-foundation-theory-esas-17",
      "question": "Which term describes moment of a force about a point or axis?",
      "answer": "torque",
      "distractors": [
        "friction",
        "velocity",
        "impulse"
      ],
      "solution": "torque: moment of a force about a point or axis."
    },
    {
      "subject": "ESAS",
      "topic": "Engineering Mechanics",
      "quizType": "THEORY",
      "itemType": "THEORY",
      "difficulty": "easy",
      "methodFamily": "theory-ESAS-torque",
      "learningStage": 2,
      "id": "ve-foundation-theory-esas-18",
      "question": "Which description best defines torque?",
      "answer": "moment of a force about a point or axis",
      "distractors": [
        "contact force opposing relative tangential sliding or its tendency",
        "vector rate of change of position",
        "time integral of force"
      ],
      "solution": "torque: moment of a force about a point or axis."
    },
    {
      "subject": "ESAS",
      "topic": "Engineering Mechanics",
      "quizType": "THEORY",
      "itemType": "THEORY",
      "difficulty": "easy",
      "methodFamily": "theory-ESAS-friction",
      "learningStage": 1,
      "id": "ve-foundation-theory-esas-19",
      "question": "Which term describes contact force opposing relative tangential sliding or its tendency?",
      "answer": "friction",
      "distractors": [
        "mass",
        "acceleration",
        "kinetic energy"
      ],
      "solution": "friction: contact force opposing relative tangential sliding or its tendency."
    },
    {
      "subject": "ESAS",
      "topic": "Engineering Mechanics",
      "quizType": "THEORY",
      "itemType": "THEORY",
      "difficulty": "easy",
      "methodFamily": "theory-ESAS-friction",
      "learningStage": 2,
      "id": "ve-foundation-theory-esas-20",
      "question": "Which description best defines friction?",
      "answer": "contact force opposing relative tangential sliding or its tendency",
      "distractors": [
        "a measure of translational inertia",
        "vector rate of change of velocity",
        "energy associated with motion"
      ],
      "solution": "friction: contact force opposing relative tangential sliding or its tendency."
    },
    {
      "subject": "ESAS",
      "topic": "Basic Thermodynamics",
      "quizType": "THEORY",
      "itemType": "THEORY",
      "difficulty": "easy",
      "methodFamily": "theory-ESAS-temperature",
      "learningStage": 1,
      "id": "ve-foundation-theory-esas-21",
      "question": "Which term describes thermodynamic property determining the direction of spontaneous heat flow between bodies?",
      "answer": "temperature",
      "distractors": [
        "internal energy",
        "enthalpy",
        "isothermal process"
      ],
      "solution": "temperature: thermodynamic property determining the direction of spontaneous heat flow between bodies."
    },
    {
      "subject": "ESAS",
      "topic": "Basic Thermodynamics",
      "quizType": "THEORY",
      "itemType": "THEORY",
      "difficulty": "easy",
      "methodFamily": "theory-ESAS-temperature",
      "learningStage": 2,
      "id": "ve-foundation-theory-esas-22",
      "question": "Which description best defines temperature?",
      "answer": "thermodynamic property determining the direction of spontaneous heat flow between bodies",
      "distractors": [
        "microscopic energy stored within a thermodynamic system",
        "internal energy plus the pressure-volume product",
        "a process at constant temperature"
      ],
      "solution": "temperature: thermodynamic property determining the direction of spontaneous heat flow between bodies."
    },
    {
      "subject": "ESAS",
      "topic": "Basic Thermodynamics",
      "quizType": "THEORY",
      "itemType": "THEORY",
      "difficulty": "easy",
      "methodFamily": "theory-ESAS-internal-energy",
      "learningStage": 1,
      "id": "ve-foundation-theory-esas-23",
      "question": "Which term describes microscopic energy stored within a thermodynamic system?",
      "answer": "internal energy",
      "distractors": [
        "heat",
        "entropy",
        "isobaric process"
      ],
      "solution": "internal energy: microscopic energy stored within a thermodynamic system."
    },
    {
      "subject": "ESAS",
      "topic": "Basic Thermodynamics",
      "quizType": "THEORY",
      "itemType": "THEORY",
      "difficulty": "easy",
      "methodFamily": "theory-ESAS-internal-energy",
      "learningStage": 2,
      "id": "ve-foundation-theory-esas-24",
      "question": "Which description best defines internal energy?",
      "answer": "microscopic energy stored within a thermodynamic system",
      "distractors": [
        "energy transfer caused by a temperature difference",
        "a thermodynamic state property whose generation is nonnegative",
        "a process at constant pressure"
      ],
      "solution": "internal energy: microscopic energy stored within a thermodynamic system."
    },
    {
      "subject": "ESAS",
      "topic": "Basic Thermodynamics",
      "quizType": "THEORY",
      "itemType": "THEORY",
      "difficulty": "easy",
      "methodFamily": "theory-ESAS-heat",
      "learningStage": 1,
      "id": "ve-foundation-theory-esas-25",
      "question": "Which term describes energy transfer caused by a temperature difference?",
      "answer": "heat",
      "distractors": [
        "enthalpy",
        "adiabatic process",
        "isochoric process"
      ],
      "solution": "heat: energy transfer caused by a temperature difference."
    },
    {
      "subject": "ESAS",
      "topic": "Basic Thermodynamics",
      "quizType": "THEORY",
      "itemType": "THEORY",
      "difficulty": "easy",
      "methodFamily": "theory-ESAS-heat",
      "learningStage": 2,
      "id": "ve-foundation-theory-esas-26",
      "question": "Which description best defines heat?",
      "answer": "energy transfer caused by a temperature difference",
      "distractors": [
        "internal energy plus the pressure-volume product",
        "a process with no heat transfer across its boundary",
        "a process at constant volume"
      ],
      "solution": "heat: energy transfer caused by a temperature difference."
    },
    {
      "subject": "ESAS",
      "topic": "Basic Thermodynamics",
      "quizType": "THEORY",
      "itemType": "THEORY",
      "difficulty": "easy",
      "methodFamily": "theory-ESAS-enthalpy",
      "learningStage": 1,
      "id": "ve-foundation-theory-esas-27",
      "question": "Which term describes internal energy plus the pressure-volume product?",
      "answer": "enthalpy",
      "distractors": [
        "entropy",
        "isothermal process",
        "thermal equilibrium"
      ],
      "solution": "enthalpy: internal energy plus the pressure-volume product."
    },
    {
      "subject": "ESAS",
      "topic": "Basic Thermodynamics",
      "quizType": "THEORY",
      "itemType": "THEORY",
      "difficulty": "easy",
      "methodFamily": "theory-ESAS-enthalpy",
      "learningStage": 2,
      "id": "ve-foundation-theory-esas-28",
      "question": "Which description best defines enthalpy?",
      "answer": "internal energy plus the pressure-volume product",
      "distractors": [
        "a thermodynamic state property whose generation is nonnegative",
        "a process at constant temperature",
        "a condition with no net heat exchange due to temperature difference between bodies in thermal contact"
      ],
      "solution": "enthalpy: internal energy plus the pressure-volume product."
    },
    {
      "subject": "ESAS",
      "topic": "Basic Thermodynamics",
      "quizType": "THEORY",
      "itemType": "THEORY",
      "difficulty": "easy",
      "methodFamily": "theory-ESAS-entropy",
      "learningStage": 1,
      "id": "ve-foundation-theory-esas-29",
      "question": "Which term describes a thermodynamic state property whose generation is nonnegative?",
      "answer": "entropy",
      "distractors": [
        "adiabatic process",
        "isobaric process",
        "temperature"
      ],
      "solution": "entropy: a thermodynamic state property whose generation is nonnegative."
    },
    {
      "subject": "ESAS",
      "topic": "Basic Thermodynamics",
      "quizType": "THEORY",
      "itemType": "THEORY",
      "difficulty": "easy",
      "methodFamily": "theory-ESAS-entropy",
      "learningStage": 2,
      "id": "ve-foundation-theory-esas-30",
      "question": "Which description best defines entropy?",
      "answer": "a thermodynamic state property whose generation is nonnegative",
      "distractors": [
        "a process with no heat transfer across its boundary",
        "a process at constant pressure",
        "thermodynamic property determining the direction of spontaneous heat flow between bodies"
      ],
      "solution": "entropy: a thermodynamic state property whose generation is nonnegative."
    },
    {
      "subject": "ESAS",
      "topic": "Basic Thermodynamics",
      "quizType": "THEORY",
      "itemType": "THEORY",
      "difficulty": "easy",
      "methodFamily": "theory-ESAS-adiabatic-process",
      "learningStage": 1,
      "id": "ve-foundation-theory-esas-31",
      "question": "Which term describes a process with no heat transfer across its boundary?",
      "answer": "adiabatic process",
      "distractors": [
        "isothermal process",
        "isochoric process",
        "internal energy"
      ],
      "solution": "adiabatic process: a process with no heat transfer across its boundary."
    },
    {
      "subject": "ESAS",
      "topic": "Basic Thermodynamics",
      "quizType": "THEORY",
      "itemType": "THEORY",
      "difficulty": "easy",
      "methodFamily": "theory-ESAS-adiabatic-process",
      "learningStage": 2,
      "id": "ve-foundation-theory-esas-32",
      "question": "Which description best defines adiabatic process?",
      "answer": "a process with no heat transfer across its boundary",
      "distractors": [
        "a process at constant temperature",
        "a process at constant volume",
        "microscopic energy stored within a thermodynamic system"
      ],
      "solution": "adiabatic process: a process with no heat transfer across its boundary."
    },
    {
      "subject": "ESAS",
      "topic": "Basic Thermodynamics",
      "quizType": "THEORY",
      "itemType": "THEORY",
      "difficulty": "easy",
      "methodFamily": "theory-ESAS-isothermal-process",
      "learningStage": 1,
      "id": "ve-foundation-theory-esas-33",
      "question": "Which term describes a process at constant temperature?",
      "answer": "isothermal process",
      "distractors": [
        "isobaric process",
        "thermal equilibrium",
        "heat"
      ],
      "solution": "isothermal process: a process at constant temperature."
    },
    {
      "subject": "ESAS",
      "topic": "Basic Thermodynamics",
      "quizType": "THEORY",
      "itemType": "THEORY",
      "difficulty": "easy",
      "methodFamily": "theory-ESAS-isothermal-process",
      "learningStage": 2,
      "id": "ve-foundation-theory-esas-34",
      "question": "Which description best defines isothermal process?",
      "answer": "a process at constant temperature",
      "distractors": [
        "a process at constant pressure",
        "a condition with no net heat exchange due to temperature difference between bodies in thermal contact",
        "energy transfer caused by a temperature difference"
      ],
      "solution": "isothermal process: a process at constant temperature."
    },
    {
      "subject": "ESAS",
      "topic": "Basic Thermodynamics",
      "quizType": "THEORY",
      "itemType": "THEORY",
      "difficulty": "easy",
      "methodFamily": "theory-ESAS-isobaric-process",
      "learningStage": 1,
      "id": "ve-foundation-theory-esas-35",
      "question": "Which term describes a process at constant pressure?",
      "answer": "isobaric process",
      "distractors": [
        "isochoric process",
        "temperature",
        "enthalpy"
      ],
      "solution": "isobaric process: a process at constant pressure."
    },
    {
      "subject": "ESAS",
      "topic": "Basic Thermodynamics",
      "quizType": "THEORY",
      "itemType": "THEORY",
      "difficulty": "easy",
      "methodFamily": "theory-ESAS-isobaric-process",
      "learningStage": 2,
      "id": "ve-foundation-theory-esas-36",
      "question": "Which description best defines isobaric process?",
      "answer": "a process at constant pressure",
      "distractors": [
        "a process at constant volume",
        "thermodynamic property determining the direction of spontaneous heat flow between bodies",
        "internal energy plus the pressure-volume product"
      ],
      "solution": "isobaric process: a process at constant pressure."
    },
    {
      "subject": "ESAS",
      "topic": "Basic Thermodynamics",
      "quizType": "THEORY",
      "itemType": "THEORY",
      "difficulty": "easy",
      "methodFamily": "theory-ESAS-isochoric-process",
      "learningStage": 1,
      "id": "ve-foundation-theory-esas-37",
      "question": "Which term describes a process at constant volume?",
      "answer": "isochoric process",
      "distractors": [
        "thermal equilibrium",
        "internal energy",
        "entropy"
      ],
      "solution": "isochoric process: a process at constant volume."
    },
    {
      "subject": "ESAS",
      "topic": "Basic Thermodynamics",
      "quizType": "THEORY",
      "itemType": "THEORY",
      "difficulty": "easy",
      "methodFamily": "theory-ESAS-isochoric-process",
      "learningStage": 2,
      "id": "ve-foundation-theory-esas-38",
      "question": "Which description best defines isochoric process?",
      "answer": "a process at constant volume",
      "distractors": [
        "a condition with no net heat exchange due to temperature difference between bodies in thermal contact",
        "microscopic energy stored within a thermodynamic system",
        "a thermodynamic state property whose generation is nonnegative"
      ],
      "solution": "isochoric process: a process at constant volume."
    },
    {
      "subject": "ESAS",
      "topic": "Basic Thermodynamics",
      "quizType": "THEORY",
      "itemType": "THEORY",
      "difficulty": "easy",
      "methodFamily": "theory-ESAS-thermal-equilibrium",
      "learningStage": 1,
      "id": "ve-foundation-theory-esas-39",
      "question": "Which term describes a condition with no net heat exchange due to temperature difference between bodies in thermal contact?",
      "answer": "thermal equilibrium",
      "distractors": [
        "temperature",
        "heat",
        "adiabatic process"
      ],
      "solution": "thermal equilibrium: a condition with no net heat exchange due to temperature difference between bodies in thermal contact."
    },
    {
      "subject": "ESAS",
      "topic": "Basic Thermodynamics",
      "quizType": "THEORY",
      "itemType": "THEORY",
      "difficulty": "easy",
      "methodFamily": "theory-ESAS-thermal-equilibrium",
      "learningStage": 2,
      "id": "ve-foundation-theory-esas-40",
      "question": "Which description best defines thermal equilibrium?",
      "answer": "a condition with no net heat exchange due to temperature difference between bodies in thermal contact",
      "distractors": [
        "thermodynamic property determining the direction of spontaneous heat flow between bodies",
        "energy transfer caused by a temperature difference",
        "a process with no heat transfer across its boundary"
      ],
      "solution": "thermal equilibrium: a condition with no net heat exchange due to temperature difference between bodies in thermal contact."
    },
    {
      "subject": "ESAS",
      "topic": "Fluid Mechanics",
      "quizType": "THEORY",
      "itemType": "THEORY",
      "difficulty": "easy",
      "methodFamily": "theory-ESAS-density",
      "learningStage": 1,
      "id": "ve-foundation-theory-esas-41",
      "question": "Which term describes mass per unit volume?",
      "answer": "density",
      "distractors": [
        "specific weight",
        "dynamic viscosity",
        "absolute pressure"
      ],
      "solution": "density: mass per unit volume."
    },
    {
      "subject": "ESAS",
      "topic": "Fluid Mechanics",
      "quizType": "THEORY",
      "itemType": "THEORY",
      "difficulty": "easy",
      "methodFamily": "theory-ESAS-density",
      "learningStage": 2,
      "id": "ve-foundation-theory-esas-42",
      "question": "Which description best defines density?",
      "answer": "mass per unit volume",
      "distractors": [
        "weight per unit volume",
        "the proportionality between shear stress and velocity gradient in a Newtonian fluid",
        "pressure referenced to a perfect vacuum"
      ],
      "solution": "density: mass per unit volume."
    },
    {
      "subject": "ESAS",
      "topic": "Fluid Mechanics",
      "quizType": "THEORY",
      "itemType": "THEORY",
      "difficulty": "easy",
      "methodFamily": "theory-ESAS-specific-weight",
      "learningStage": 1,
      "id": "ve-foundation-theory-esas-43",
      "question": "Which term describes weight per unit volume?",
      "answer": "specific weight",
      "distractors": [
        "specific volume",
        "kinematic viscosity",
        "volumetric flow rate"
      ],
      "solution": "specific weight: weight per unit volume."
    },
    {
      "subject": "ESAS",
      "topic": "Fluid Mechanics",
      "quizType": "THEORY",
      "itemType": "THEORY",
      "difficulty": "easy",
      "methodFamily": "theory-ESAS-specific-weight",
      "learningStage": 2,
      "id": "ve-foundation-theory-esas-44",
      "question": "Which description best defines specific weight?",
      "answer": "weight per unit volume",
      "distractors": [
        "volume per unit mass",
        "dynamic viscosity divided by mass density",
        "volume passing through a section per unit time"
      ],
      "solution": "specific weight: weight per unit volume."
    },
    {
      "subject": "ESAS",
      "topic": "Fluid Mechanics",
      "quizType": "THEORY",
      "itemType": "THEORY",
      "difficulty": "easy",
      "methodFamily": "theory-ESAS-specific-volume",
      "learningStage": 1,
      "id": "ve-foundation-theory-esas-45",
      "question": "Which term describes volume per unit mass?",
      "answer": "specific volume",
      "distractors": [
        "dynamic viscosity",
        "gauge pressure",
        "mass flow rate"
      ],
      "solution": "specific volume: volume per unit mass."
    },
    {
      "subject": "ESAS",
      "topic": "Fluid Mechanics",
      "quizType": "THEORY",
      "itemType": "THEORY",
      "difficulty": "easy",
      "methodFamily": "theory-ESAS-specific-volume",
      "learningStage": 2,
      "id": "ve-foundation-theory-esas-46",
      "question": "Which description best defines specific volume?",
      "answer": "volume per unit mass",
      "distractors": [
        "the proportionality between shear stress and velocity gradient in a Newtonian fluid",
        "pressure relative to local atmospheric pressure",
        "mass passing through a section per unit time"
      ],
      "solution": "specific volume: volume per unit mass."
    },
    {
      "subject": "ESAS",
      "topic": "Fluid Mechanics",
      "quizType": "THEORY",
      "itemType": "THEORY",
      "difficulty": "easy",
      "methodFamily": "theory-ESAS-dynamic-viscosity",
      "learningStage": 1,
      "id": "ve-foundation-theory-esas-47",
      "question": "Which term describes the proportionality between shear stress and velocity gradient in a Newtonian fluid?",
      "answer": "dynamic viscosity",
      "distractors": [
        "kinematic viscosity",
        "absolute pressure",
        "hydrostatic pressure"
      ],
      "solution": "dynamic viscosity: the proportionality between shear stress and velocity gradient in a Newtonian fluid."
    },
    {
      "subject": "ESAS",
      "topic": "Fluid Mechanics",
      "quizType": "THEORY",
      "itemType": "THEORY",
      "difficulty": "easy",
      "methodFamily": "theory-ESAS-dynamic-viscosity",
      "learningStage": 2,
      "id": "ve-foundation-theory-esas-48",
      "question": "Which description best defines dynamic viscosity?",
      "answer": "the proportionality between shear stress and velocity gradient in a Newtonian fluid",
      "distractors": [
        "dynamic viscosity divided by mass density",
        "pressure referenced to a perfect vacuum",
        "pressure in a fluid at rest"
      ],
      "solution": "dynamic viscosity: the proportionality between shear stress and velocity gradient in a Newtonian fluid."
    },
    {
      "subject": "ESAS",
      "topic": "Fluid Mechanics",
      "quizType": "THEORY",
      "itemType": "THEORY",
      "difficulty": "easy",
      "methodFamily": "theory-ESAS-kinematic-viscosity",
      "learningStage": 1,
      "id": "ve-foundation-theory-esas-49",
      "question": "Which term describes dynamic viscosity divided by mass density?",
      "answer": "kinematic viscosity",
      "distractors": [
        "gauge pressure",
        "volumetric flow rate",
        "density"
      ],
      "solution": "kinematic viscosity: dynamic viscosity divided by mass density."
    },
    {
      "subject": "ESAS",
      "topic": "Fluid Mechanics",
      "quizType": "THEORY",
      "itemType": "THEORY",
      "difficulty": "easy",
      "methodFamily": "theory-ESAS-kinematic-viscosity",
      "learningStage": 2,
      "id": "ve-foundation-theory-esas-50",
      "question": "Which description best defines kinematic viscosity?",
      "answer": "dynamic viscosity divided by mass density",
      "distractors": [
        "pressure relative to local atmospheric pressure",
        "volume passing through a section per unit time",
        "mass per unit volume"
      ],
      "solution": "kinematic viscosity: dynamic viscosity divided by mass density."
    },
    {
      "subject": "ESAS",
      "topic": "Fluid Mechanics",
      "quizType": "THEORY",
      "itemType": "THEORY",
      "difficulty": "easy",
      "methodFamily": "theory-ESAS-gauge-pressure",
      "learningStage": 1,
      "id": "ve-foundation-theory-esas-51",
      "question": "Which term describes pressure relative to local atmospheric pressure?",
      "answer": "gauge pressure",
      "distractors": [
        "absolute pressure",
        "mass flow rate",
        "specific weight"
      ],
      "solution": "gauge pressure: pressure relative to local atmospheric pressure."
    },
    {
      "subject": "ESAS",
      "topic": "Fluid Mechanics",
      "quizType": "THEORY",
      "itemType": "THEORY",
      "difficulty": "easy",
      "methodFamily": "theory-ESAS-gauge-pressure",
      "learningStage": 2,
      "id": "ve-foundation-theory-esas-52",
      "question": "Which description best defines gauge pressure?",
      "answer": "pressure relative to local atmospheric pressure",
      "distractors": [
        "pressure referenced to a perfect vacuum",
        "mass passing through a section per unit time",
        "weight per unit volume"
      ],
      "solution": "gauge pressure: pressure relative to local atmospheric pressure."
    },
    {
      "subject": "ESAS",
      "topic": "Fluid Mechanics",
      "quizType": "THEORY",
      "itemType": "THEORY",
      "difficulty": "easy",
      "methodFamily": "theory-ESAS-absolute-pressure",
      "learningStage": 1,
      "id": "ve-foundation-theory-esas-53",
      "question": "Which term describes pressure referenced to a perfect vacuum?",
      "answer": "absolute pressure",
      "distractors": [
        "volumetric flow rate",
        "hydrostatic pressure",
        "specific volume"
      ],
      "solution": "absolute pressure: pressure referenced to a perfect vacuum."
    },
    {
      "subject": "ESAS",
      "topic": "Fluid Mechanics",
      "quizType": "THEORY",
      "itemType": "THEORY",
      "difficulty": "easy",
      "methodFamily": "theory-ESAS-absolute-pressure",
      "learningStage": 2,
      "id": "ve-foundation-theory-esas-54",
      "question": "Which description best defines absolute pressure?",
      "answer": "pressure referenced to a perfect vacuum",
      "distractors": [
        "volume passing through a section per unit time",
        "pressure in a fluid at rest",
        "volume per unit mass"
      ],
      "solution": "absolute pressure: pressure referenced to a perfect vacuum."
    },
    {
      "subject": "ESAS",
      "topic": "Fluid Mechanics",
      "quizType": "THEORY",
      "itemType": "THEORY",
      "difficulty": "easy",
      "methodFamily": "theory-ESAS-volumetric-flow-rate",
      "learningStage": 1,
      "id": "ve-foundation-theory-esas-55",
      "question": "Which term describes volume passing through a section per unit time?",
      "answer": "volumetric flow rate",
      "distractors": [
        "mass flow rate",
        "density",
        "dynamic viscosity"
      ],
      "solution": "volumetric flow rate: volume passing through a section per unit time."
    },
    {
      "subject": "ESAS",
      "topic": "Fluid Mechanics",
      "quizType": "THEORY",
      "itemType": "THEORY",
      "difficulty": "easy",
      "methodFamily": "theory-ESAS-volumetric-flow-rate",
      "learningStage": 2,
      "id": "ve-foundation-theory-esas-56",
      "question": "Which description best defines volumetric flow rate?",
      "answer": "volume passing through a section per unit time",
      "distractors": [
        "mass passing through a section per unit time",
        "mass per unit volume",
        "the proportionality between shear stress and velocity gradient in a Newtonian fluid"
      ],
      "solution": "volumetric flow rate: volume passing through a section per unit time."
    },
    {
      "subject": "ESAS",
      "topic": "Fluid Mechanics",
      "quizType": "THEORY",
      "itemType": "THEORY",
      "difficulty": "easy",
      "methodFamily": "theory-ESAS-mass-flow-rate",
      "learningStage": 1,
      "id": "ve-foundation-theory-esas-57",
      "question": "Which term describes mass passing through a section per unit time?",
      "answer": "mass flow rate",
      "distractors": [
        "hydrostatic pressure",
        "specific weight",
        "kinematic viscosity"
      ],
      "solution": "mass flow rate: mass passing through a section per unit time."
    },
    {
      "subject": "ESAS",
      "topic": "Fluid Mechanics",
      "quizType": "THEORY",
      "itemType": "THEORY",
      "difficulty": "easy",
      "methodFamily": "theory-ESAS-mass-flow-rate",
      "learningStage": 2,
      "id": "ve-foundation-theory-esas-58",
      "question": "Which description best defines mass flow rate?",
      "answer": "mass passing through a section per unit time",
      "distractors": [
        "pressure in a fluid at rest",
        "weight per unit volume",
        "dynamic viscosity divided by mass density"
      ],
      "solution": "mass flow rate: mass passing through a section per unit time."
    },
    {
      "subject": "ESAS",
      "topic": "Fluid Mechanics",
      "quizType": "THEORY",
      "itemType": "THEORY",
      "difficulty": "easy",
      "methodFamily": "theory-ESAS-hydrostatic-pressure",
      "learningStage": 1,
      "id": "ve-foundation-theory-esas-59",
      "question": "Which term describes pressure in a fluid at rest?",
      "answer": "hydrostatic pressure",
      "distractors": [
        "density",
        "specific volume",
        "gauge pressure"
      ],
      "solution": "hydrostatic pressure: pressure in a fluid at rest."
    },
    {
      "subject": "ESAS",
      "topic": "Fluid Mechanics",
      "quizType": "THEORY",
      "itemType": "THEORY",
      "difficulty": "easy",
      "methodFamily": "theory-ESAS-hydrostatic-pressure",
      "learningStage": 2,
      "id": "ve-foundation-theory-esas-60",
      "question": "Which description best defines hydrostatic pressure?",
      "answer": "pressure in a fluid at rest",
      "distractors": [
        "mass per unit volume",
        "volume per unit mass",
        "pressure relative to local atmospheric pressure"
      ],
      "solution": "hydrostatic pressure: pressure in a fluid at rest."
    },
    {
      "subject": "ESAS",
      "topic": "Fundamentals of Deformable Bodies",
      "quizType": "THEORY",
      "itemType": "THEORY",
      "difficulty": "easy",
      "methodFamily": "theory-ESAS-normal-stress",
      "learningStage": 1,
      "id": "ve-foundation-theory-esas-61",
      "question": "Which term describes normal force per cross-sectional area for uniform loading?",
      "answer": "normal stress",
      "distractors": [
        "engineering normal strain",
        "Young's modulus",
        "ductility"
      ],
      "solution": "normal stress: normal force per cross-sectional area for uniform loading."
    },
    {
      "subject": "ESAS",
      "topic": "Fundamentals of Deformable Bodies",
      "quizType": "THEORY",
      "itemType": "THEORY",
      "difficulty": "easy",
      "methodFamily": "theory-ESAS-normal-stress",
      "learningStage": 2,
      "id": "ve-foundation-theory-esas-62",
      "question": "Which description best defines normal stress?",
      "answer": "normal force per cross-sectional area for uniform loading",
      "distractors": [
        "change in length divided by original length",
        "ratio of uniaxial stress to strain within the linear elastic range",
        "ability to undergo tensile plastic deformation before fracture"
      ],
      "solution": "normal stress: normal force per cross-sectional area for uniform loading."
    },
    {
      "subject": "ESAS",
      "topic": "Fundamentals of Deformable Bodies",
      "quizType": "THEORY",
      "itemType": "THEORY",
      "difficulty": "easy",
      "methodFamily": "theory-ESAS-engineering-normal-strain",
      "learningStage": 1,
      "id": "ve-foundation-theory-esas-63",
      "question": "Which term describes change in length divided by original length?",
      "answer": "engineering normal strain",
      "distractors": [
        "shear stress",
        "shear modulus",
        "hardness"
      ],
      "solution": "engineering normal strain: change in length divided by original length."
    },
    {
      "subject": "ESAS",
      "topic": "Fundamentals of Deformable Bodies",
      "quizType": "THEORY",
      "itemType": "THEORY",
      "difficulty": "easy",
      "methodFamily": "theory-ESAS-engineering-normal-strain",
      "learningStage": 2,
      "id": "ve-foundation-theory-esas-64",
      "question": "Which description best defines engineering normal strain?",
      "answer": "change in length divided by original length",
      "distractors": [
        "tangential force per area under uniform shear",
        "ratio of shear stress to engineering shear strain within the linear elastic range",
        "resistance to localized indentation or scratching"
      ],
      "solution": "engineering normal strain: change in length divided by original length."
    },
    {
      "subject": "ESAS",
      "topic": "Fundamentals of Deformable Bodies",
      "quizType": "THEORY",
      "itemType": "THEORY",
      "difficulty": "easy",
      "methodFamily": "theory-ESAS-shear-stress",
      "learningStage": 1,
      "id": "ve-foundation-theory-esas-65",
      "question": "Which term describes tangential force per area under uniform shear?",
      "answer": "shear stress",
      "distractors": [
        "Young's modulus",
        "Poisson's ratio",
        "toughness"
      ],
      "solution": "shear stress: tangential force per area under uniform shear."
    },
    {
      "subject": "ESAS",
      "topic": "Fundamentals of Deformable Bodies",
      "quizType": "THEORY",
      "itemType": "THEORY",
      "difficulty": "easy",
      "methodFamily": "theory-ESAS-shear-stress",
      "learningStage": 2,
      "id": "ve-foundation-theory-esas-66",
      "question": "Which description best defines shear stress?",
      "answer": "tangential force per area under uniform shear",
      "distractors": [
        "ratio of uniaxial stress to strain within the linear elastic range",
        "negative lateral strain divided by axial strain in uniaxial loading",
        "energy absorbed per unit volume before fracture in a stress-strain test"
      ],
      "solution": "shear stress: tangential force per area under uniform shear."
    },
    {
      "subject": "ESAS",
      "topic": "Fundamentals of Deformable Bodies",
      "quizType": "THEORY",
      "itemType": "THEORY",
      "difficulty": "easy",
      "methodFamily": "theory-ESAS-young-s-modulus",
      "learningStage": 1,
      "id": "ve-foundation-theory-esas-67",
      "question": "Which term describes ratio of uniaxial stress to strain within the linear elastic range?",
      "answer": "Young's modulus",
      "distractors": [
        "shear modulus",
        "ductility",
        "creep"
      ],
      "solution": "Young's modulus: ratio of uniaxial stress to strain within the linear elastic range."
    },
    {
      "subject": "ESAS",
      "topic": "Fundamentals of Deformable Bodies",
      "quizType": "THEORY",
      "itemType": "THEORY",
      "difficulty": "easy",
      "methodFamily": "theory-ESAS-young-s-modulus",
      "learningStage": 2,
      "id": "ve-foundation-theory-esas-68",
      "question": "Which description best defines Young's modulus?",
      "answer": "ratio of uniaxial stress to strain within the linear elastic range",
      "distractors": [
        "ratio of shear stress to engineering shear strain within the linear elastic range",
        "ability to undergo tensile plastic deformation before fracture",
        "time-dependent deformation under sustained stress"
      ],
      "solution": "Young's modulus: ratio of uniaxial stress to strain within the linear elastic range."
    },
    {
      "subject": "ESAS",
      "topic": "Fundamentals of Deformable Bodies",
      "quizType": "THEORY",
      "itemType": "THEORY",
      "difficulty": "easy",
      "methodFamily": "theory-ESAS-shear-modulus",
      "learningStage": 1,
      "id": "ve-foundation-theory-esas-69",
      "question": "Which term describes ratio of shear stress to engineering shear strain within the linear elastic range?",
      "answer": "shear modulus",
      "distractors": [
        "Poisson's ratio",
        "hardness",
        "normal stress"
      ],
      "solution": "shear modulus: ratio of shear stress to engineering shear strain within the linear elastic range."
    },
    {
      "subject": "ESAS",
      "topic": "Fundamentals of Deformable Bodies",
      "quizType": "THEORY",
      "itemType": "THEORY",
      "difficulty": "easy",
      "methodFamily": "theory-ESAS-shear-modulus",
      "learningStage": 2,
      "id": "ve-foundation-theory-esas-70",
      "question": "Which description best defines shear modulus?",
      "answer": "ratio of shear stress to engineering shear strain within the linear elastic range",
      "distractors": [
        "negative lateral strain divided by axial strain in uniaxial loading",
        "resistance to localized indentation or scratching",
        "normal force per cross-sectional area for uniform loading"
      ],
      "solution": "shear modulus: ratio of shear stress to engineering shear strain within the linear elastic range."
    },
    {
      "subject": "ESAS",
      "topic": "Fundamentals of Deformable Bodies",
      "quizType": "THEORY",
      "itemType": "THEORY",
      "difficulty": "easy",
      "methodFamily": "theory-ESAS-poisson-s-ratio",
      "learningStage": 1,
      "id": "ve-foundation-theory-esas-71",
      "question": "Which term describes negative lateral strain divided by axial strain in uniaxial loading?",
      "answer": "Poisson's ratio",
      "distractors": [
        "ductility",
        "toughness",
        "engineering normal strain"
      ],
      "solution": "Poisson's ratio: negative lateral strain divided by axial strain in uniaxial loading."
    },
    {
      "subject": "ESAS",
      "topic": "Fundamentals of Deformable Bodies",
      "quizType": "THEORY",
      "itemType": "THEORY",
      "difficulty": "easy",
      "methodFamily": "theory-ESAS-poisson-s-ratio",
      "learningStage": 2,
      "id": "ve-foundation-theory-esas-72",
      "question": "Which description best defines Poisson's ratio?",
      "answer": "negative lateral strain divided by axial strain in uniaxial loading",
      "distractors": [
        "ability to undergo tensile plastic deformation before fracture",
        "energy absorbed per unit volume before fracture in a stress-strain test",
        "change in length divided by original length"
      ],
      "solution": "Poisson's ratio: negative lateral strain divided by axial strain in uniaxial loading."
    },
    {
      "subject": "ESAS",
      "topic": "Fundamentals of Deformable Bodies",
      "quizType": "THEORY",
      "itemType": "THEORY",
      "difficulty": "easy",
      "methodFamily": "theory-ESAS-ductility",
      "learningStage": 1,
      "id": "ve-foundation-theory-esas-73",
      "question": "Which term describes ability to undergo tensile plastic deformation before fracture?",
      "answer": "ductility",
      "distractors": [
        "hardness",
        "creep",
        "shear stress"
      ],
      "solution": "ductility: ability to undergo tensile plastic deformation before fracture."
    },
    {
      "subject": "ESAS",
      "topic": "Fundamentals of Deformable Bodies",
      "quizType": "THEORY",
      "itemType": "THEORY",
      "difficulty": "easy",
      "methodFamily": "theory-ESAS-ductility",
      "learningStage": 2,
      "id": "ve-foundation-theory-esas-74",
      "question": "Which description best defines ductility?",
      "answer": "ability to undergo tensile plastic deformation before fracture",
      "distractors": [
        "resistance to localized indentation or scratching",
        "time-dependent deformation under sustained stress",
        "tangential force per area under uniform shear"
      ],
      "solution": "ductility: ability to undergo tensile plastic deformation before fracture."
    },
    {
      "subject": "ESAS",
      "topic": "Fundamentals of Deformable Bodies",
      "quizType": "THEORY",
      "itemType": "THEORY",
      "difficulty": "easy",
      "methodFamily": "theory-ESAS-hardness",
      "learningStage": 1,
      "id": "ve-foundation-theory-esas-75",
      "question": "Which term describes resistance to localized indentation or scratching?",
      "answer": "hardness",
      "distractors": [
        "toughness",
        "normal stress",
        "Young's modulus"
      ],
      "solution": "hardness: resistance to localized indentation or scratching."
    },
    {
      "subject": "ESAS",
      "topic": "Fundamentals of Deformable Bodies",
      "quizType": "THEORY",
      "itemType": "THEORY",
      "difficulty": "easy",
      "methodFamily": "theory-ESAS-hardness",
      "learningStage": 2,
      "id": "ve-foundation-theory-esas-76",
      "question": "Which description best defines hardness?",
      "answer": "resistance to localized indentation or scratching",
      "distractors": [
        "energy absorbed per unit volume before fracture in a stress-strain test",
        "normal force per cross-sectional area for uniform loading",
        "ratio of uniaxial stress to strain within the linear elastic range"
      ],
      "solution": "hardness: resistance to localized indentation or scratching."
    },
    {
      "subject": "ESAS",
      "topic": "Fundamentals of Deformable Bodies",
      "quizType": "THEORY",
      "itemType": "THEORY",
      "difficulty": "easy",
      "methodFamily": "theory-ESAS-toughness",
      "learningStage": 1,
      "id": "ve-foundation-theory-esas-77",
      "question": "Which term describes energy absorbed per unit volume before fracture in a stress-strain test?",
      "answer": "toughness",
      "distractors": [
        "creep",
        "engineering normal strain",
        "shear modulus"
      ],
      "solution": "toughness: energy absorbed per unit volume before fracture in a stress-strain test."
    },
    {
      "subject": "ESAS",
      "topic": "Fundamentals of Deformable Bodies",
      "quizType": "THEORY",
      "itemType": "THEORY",
      "difficulty": "easy",
      "methodFamily": "theory-ESAS-toughness",
      "learningStage": 2,
      "id": "ve-foundation-theory-esas-78",
      "question": "Which description best defines toughness?",
      "answer": "energy absorbed per unit volume before fracture in a stress-strain test",
      "distractors": [
        "time-dependent deformation under sustained stress",
        "change in length divided by original length",
        "ratio of shear stress to engineering shear strain within the linear elastic range"
      ],
      "solution": "toughness: energy absorbed per unit volume before fracture in a stress-strain test."
    },
    {
      "subject": "ESAS",
      "topic": "Fundamentals of Deformable Bodies",
      "quizType": "THEORY",
      "itemType": "THEORY",
      "difficulty": "easy",
      "methodFamily": "theory-ESAS-creep",
      "learningStage": 1,
      "id": "ve-foundation-theory-esas-79",
      "question": "Which term describes time-dependent deformation under sustained stress?",
      "answer": "creep",
      "distractors": [
        "normal stress",
        "shear stress",
        "Poisson's ratio"
      ],
      "solution": "creep: time-dependent deformation under sustained stress."
    },
    {
      "subject": "ESAS",
      "topic": "Fundamentals of Deformable Bodies",
      "quizType": "THEORY",
      "itemType": "THEORY",
      "difficulty": "easy",
      "methodFamily": "theory-ESAS-creep",
      "learningStage": 2,
      "id": "ve-foundation-theory-esas-80",
      "question": "Which description best defines creep?",
      "answer": "time-dependent deformation under sustained stress",
      "distractors": [
        "normal force per cross-sectional area for uniform loading",
        "tangential force per area under uniform shear",
        "negative lateral strain divided by axial strain in uniaxial loading"
      ],
      "solution": "creep: time-dependent deformation under sustained stress."
    },
    {
      "subject": "ESAS",
      "topic": "Engineering Economics",
      "quizType": "THEORY",
      "itemType": "THEORY",
      "difficulty": "easy",
      "methodFamily": "theory-ESAS-first-cost",
      "learningStage": 1,
      "id": "ve-foundation-theory-esas-81",
      "question": "Which term describes initial acquisition and installation expenditure?",
      "answer": "first cost",
      "distractors": [
        "salvage value",
        "future worth",
        "compound interest"
      ],
      "solution": "first cost: initial acquisition and installation expenditure."
    },
    {
      "subject": "ESAS",
      "topic": "Engineering Economics",
      "quizType": "THEORY",
      "itemType": "THEORY",
      "difficulty": "easy",
      "methodFamily": "theory-ESAS-first-cost",
      "learningStage": 2,
      "id": "ve-foundation-theory-esas-82",
      "question": "Which description best defines first cost?",
      "answer": "initial acquisition and installation expenditure",
      "distractors": [
        "estimated remaining asset value at the end of its study life",
        "equivalent value of dated cash flows at a specified future date",
        "interest calculated on principal plus accumulated interest"
      ],
      "solution": "first cost: initial acquisition and installation expenditure."
    },
    {
      "subject": "ESAS",
      "topic": "Engineering Economics",
      "quizType": "THEORY",
      "itemType": "THEORY",
      "difficulty": "easy",
      "methodFamily": "theory-ESAS-salvage-value",
      "learningStage": 1,
      "id": "ve-foundation-theory-esas-83",
      "question": "Which term describes estimated remaining asset value at the end of its study life?",
      "answer": "salvage value",
      "distractors": [
        "present worth",
        "interest rate",
        "ordinary annuity"
      ],
      "solution": "salvage value: estimated remaining asset value at the end of its study life."
    },
    {
      "subject": "ESAS",
      "topic": "Engineering Economics",
      "quizType": "THEORY",
      "itemType": "THEORY",
      "difficulty": "easy",
      "methodFamily": "theory-ESAS-salvage-value",
      "learningStage": 2,
      "id": "ve-foundation-theory-esas-84",
      "question": "Which description best defines salvage value?",
      "answer": "estimated remaining asset value at the end of its study life",
      "distractors": [
        "equivalent value of dated cash flows at the present reference date",
        "interest per unit principal per specified period",
        "a series of equal end-of-period payments"
      ],
      "solution": "salvage value: estimated remaining asset value at the end of its study life."
    },
    {
      "subject": "ESAS",
      "topic": "Engineering Economics",
      "quizType": "THEORY",
      "itemType": "THEORY",
      "difficulty": "easy",
      "methodFamily": "theory-ESAS-present-worth",
      "learningStage": 1,
      "id": "ve-foundation-theory-esas-85",
      "question": "Which term describes equivalent value of dated cash flows at the present reference date?",
      "answer": "present worth",
      "distractors": [
        "future worth",
        "simple interest",
        "fixed cost"
      ],
      "solution": "present worth: equivalent value of dated cash flows at the present reference date."
    },
    {
      "subject": "ESAS",
      "topic": "Engineering Economics",
      "quizType": "THEORY",
      "itemType": "THEORY",
      "difficulty": "easy",
      "methodFamily": "theory-ESAS-present-worth",
      "learningStage": 2,
      "id": "ve-foundation-theory-esas-86",
      "question": "Which description best defines present worth?",
      "answer": "equivalent value of dated cash flows at the present reference date",
      "distractors": [
        "equivalent value of dated cash flows at a specified future date",
        "interest calculated only on original principal",
        "cost that remains constant as output changes within the relevant range"
      ],
      "solution": "present worth: equivalent value of dated cash flows at the present reference date."
    },
    {
      "subject": "ESAS",
      "topic": "Engineering Economics",
      "quizType": "THEORY",
      "itemType": "THEORY",
      "difficulty": "easy",
      "methodFamily": "theory-ESAS-future-worth",
      "learningStage": 1,
      "id": "ve-foundation-theory-esas-87",
      "question": "Which term describes equivalent value of dated cash flows at a specified future date?",
      "answer": "future worth",
      "distractors": [
        "interest rate",
        "compound interest",
        "variable cost"
      ],
      "solution": "future worth: equivalent value of dated cash flows at a specified future date."
    },
    {
      "subject": "ESAS",
      "topic": "Engineering Economics",
      "quizType": "THEORY",
      "itemType": "THEORY",
      "difficulty": "easy",
      "methodFamily": "theory-ESAS-future-worth",
      "learningStage": 2,
      "id": "ve-foundation-theory-esas-88",
      "question": "Which description best defines future worth?",
      "answer": "equivalent value of dated cash flows at a specified future date",
      "distractors": [
        "interest per unit principal per specified period",
        "interest calculated on principal plus accumulated interest",
        "cost that changes with the level of production"
      ],
      "solution": "future worth: equivalent value of dated cash flows at a specified future date."
    },
    {
      "subject": "ESAS",
      "topic": "Engineering Economics",
      "quizType": "THEORY",
      "itemType": "THEORY",
      "difficulty": "easy",
      "methodFamily": "theory-ESAS-interest-rate",
      "learningStage": 1,
      "id": "ve-foundation-theory-esas-89",
      "question": "Which term describes interest per unit principal per specified period?",
      "answer": "interest rate",
      "distractors": [
        "simple interest",
        "ordinary annuity",
        "first cost"
      ],
      "solution": "interest rate: interest per unit principal per specified period."
    },
    {
      "subject": "ESAS",
      "topic": "Engineering Economics",
      "quizType": "THEORY",
      "itemType": "THEORY",
      "difficulty": "easy",
      "methodFamily": "theory-ESAS-interest-rate",
      "learningStage": 2,
      "id": "ve-foundation-theory-esas-90",
      "question": "Which description best defines interest rate?",
      "answer": "interest per unit principal per specified period",
      "distractors": [
        "interest calculated only on original principal",
        "a series of equal end-of-period payments",
        "initial acquisition and installation expenditure"
      ],
      "solution": "interest rate: interest per unit principal per specified period."
    },
    {
      "subject": "ESAS",
      "topic": "Engineering Economics",
      "quizType": "THEORY",
      "itemType": "THEORY",
      "difficulty": "easy",
      "methodFamily": "theory-ESAS-simple-interest",
      "learningStage": 1,
      "id": "ve-foundation-theory-esas-91",
      "question": "Which term describes interest calculated only on original principal?",
      "answer": "simple interest",
      "distractors": [
        "compound interest",
        "fixed cost",
        "salvage value"
      ],
      "solution": "simple interest: interest calculated only on original principal."
    },
    {
      "subject": "ESAS",
      "topic": "Engineering Economics",
      "quizType": "THEORY",
      "itemType": "THEORY",
      "difficulty": "easy",
      "methodFamily": "theory-ESAS-simple-interest",
      "learningStage": 2,
      "id": "ve-foundation-theory-esas-92",
      "question": "Which description best defines simple interest?",
      "answer": "interest calculated only on original principal",
      "distractors": [
        "interest calculated on principal plus accumulated interest",
        "cost that remains constant as output changes within the relevant range",
        "estimated remaining asset value at the end of its study life"
      ],
      "solution": "simple interest: interest calculated only on original principal."
    },
    {
      "subject": "ESAS",
      "topic": "Engineering Economics",
      "quizType": "THEORY",
      "itemType": "THEORY",
      "difficulty": "easy",
      "methodFamily": "theory-ESAS-compound-interest",
      "learningStage": 1,
      "id": "ve-foundation-theory-esas-93",
      "question": "Which term describes interest calculated on principal plus accumulated interest?",
      "answer": "compound interest",
      "distractors": [
        "ordinary annuity",
        "variable cost",
        "present worth"
      ],
      "solution": "compound interest: interest calculated on principal plus accumulated interest."
    },
    {
      "subject": "ESAS",
      "topic": "Engineering Economics",
      "quizType": "THEORY",
      "itemType": "THEORY",
      "difficulty": "easy",
      "methodFamily": "theory-ESAS-compound-interest",
      "learningStage": 2,
      "id": "ve-foundation-theory-esas-94",
      "question": "Which description best defines compound interest?",
      "answer": "interest calculated on principal plus accumulated interest",
      "distractors": [
        "a series of equal end-of-period payments",
        "cost that changes with the level of production",
        "equivalent value of dated cash flows at the present reference date"
      ],
      "solution": "compound interest: interest calculated on principal plus accumulated interest."
    },
    {
      "subject": "ESAS",
      "topic": "Engineering Economics",
      "quizType": "THEORY",
      "itemType": "THEORY",
      "difficulty": "easy",
      "methodFamily": "theory-ESAS-ordinary-annuity",
      "learningStage": 1,
      "id": "ve-foundation-theory-esas-95",
      "question": "Which term describes a series of equal end-of-period payments?",
      "answer": "ordinary annuity",
      "distractors": [
        "fixed cost",
        "first cost",
        "future worth"
      ],
      "solution": "ordinary annuity: a series of equal end-of-period payments."
    },
    {
      "subject": "ESAS",
      "topic": "Engineering Economics",
      "quizType": "THEORY",
      "itemType": "THEORY",
      "difficulty": "easy",
      "methodFamily": "theory-ESAS-ordinary-annuity",
      "learningStage": 2,
      "id": "ve-foundation-theory-esas-96",
      "question": "Which description best defines ordinary annuity?",
      "answer": "a series of equal end-of-period payments",
      "distractors": [
        "cost that remains constant as output changes within the relevant range",
        "initial acquisition and installation expenditure",
        "equivalent value of dated cash flows at a specified future date"
      ],
      "solution": "ordinary annuity: a series of equal end-of-period payments."
    },
    {
      "subject": "ESAS",
      "topic": "Engineering Economics",
      "quizType": "THEORY",
      "itemType": "THEORY",
      "difficulty": "easy",
      "methodFamily": "theory-ESAS-fixed-cost",
      "learningStage": 1,
      "id": "ve-foundation-theory-esas-97",
      "question": "Which term describes cost that remains constant as output changes within the relevant range?",
      "answer": "fixed cost",
      "distractors": [
        "variable cost",
        "salvage value",
        "interest rate"
      ],
      "solution": "fixed cost: cost that remains constant as output changes within the relevant range."
    },
    {
      "subject": "ESAS",
      "topic": "Engineering Economics",
      "quizType": "THEORY",
      "itemType": "THEORY",
      "difficulty": "easy",
      "methodFamily": "theory-ESAS-fixed-cost",
      "learningStage": 2,
      "id": "ve-foundation-theory-esas-98",
      "question": "Which description best defines fixed cost?",
      "answer": "cost that remains constant as output changes within the relevant range",
      "distractors": [
        "cost that changes with the level of production",
        "estimated remaining asset value at the end of its study life",
        "interest per unit principal per specified period"
      ],
      "solution": "fixed cost: cost that remains constant as output changes within the relevant range."
    },
    {
      "subject": "ESAS",
      "topic": "Engineering Economics",
      "quizType": "THEORY",
      "itemType": "THEORY",
      "difficulty": "easy",
      "methodFamily": "theory-ESAS-variable-cost",
      "learningStage": 1,
      "id": "ve-foundation-theory-esas-99",
      "question": "Which term describes cost that changes with the level of production?",
      "answer": "variable cost",
      "distractors": [
        "first cost",
        "present worth",
        "simple interest"
      ],
      "solution": "variable cost: cost that changes with the level of production."
    },
    {
      "subject": "ESAS",
      "topic": "Engineering Economics",
      "quizType": "THEORY",
      "itemType": "THEORY",
      "difficulty": "easy",
      "methodFamily": "theory-ESAS-variable-cost",
      "learningStage": 2,
      "id": "ve-foundation-theory-esas-100",
      "question": "Which description best defines variable cost?",
      "answer": "cost that changes with the level of production",
      "distractors": [
        "initial acquisition and installation expenditure",
        "equivalent value of dated cash flows at the present reference date",
        "interest calculated only on original principal"
      ],
      "solution": "variable cost: cost that changes with the level of production."
    },
    {
      "subject": "ESAS",
      "topic": "Computer programming",
      "quizType": "THEORY",
      "itemType": "THEORY",
      "difficulty": "easy",
      "methodFamily": "theory-ESAS-variable",
      "learningStage": 1,
      "id": "ve-foundation-theory-esas-101",
      "question": "Which term describes a named storage location or binding for a value?",
      "answer": "variable",
      "distractors": [
        "constant",
        "loop",
        "Boolean value"
      ],
      "solution": "variable: a named storage location or binding for a value."
    },
    {
      "subject": "ESAS",
      "topic": "Computer programming",
      "quizType": "THEORY",
      "itemType": "THEORY",
      "difficulty": "easy",
      "methodFamily": "theory-ESAS-variable",
      "learningStage": 2,
      "id": "ve-foundation-theory-esas-102",
      "question": "Which description best defines variable?",
      "answer": "a named storage location or binding for a value",
      "distractors": [
        "a named or literal value not intended to change during execution",
        "a control structure for repeated execution",
        "a logical value representing true or false"
      ],
      "solution": "variable: a named storage location or binding for a value."
    },
    {
      "subject": "ESAS",
      "topic": "Computer programming",
      "quizType": "THEORY",
      "itemType": "THEORY",
      "difficulty": "easy",
      "methodFamily": "theory-ESAS-constant",
      "learningStage": 1,
      "id": "ve-foundation-theory-esas-103",
      "question": "Which term describes a named or literal value not intended to change during execution?",
      "answer": "constant",
      "distractors": [
        "algorithm",
        "conditional",
        "array"
      ],
      "solution": "constant: a named or literal value not intended to change during execution."
    },
    {
      "subject": "ESAS",
      "topic": "Computer programming",
      "quizType": "THEORY",
      "itemType": "THEORY",
      "difficulty": "easy",
      "methodFamily": "theory-ESAS-constant",
      "learningStage": 2,
      "id": "ve-foundation-theory-esas-104",
      "question": "Which description best defines constant?",
      "answer": "a named or literal value not intended to change during execution",
      "distractors": [
        "a finite effective sequence of steps for solving a specified class of problems",
        "a control structure selecting execution based on a condition",
        "an indexed collection of elements"
      ],
      "solution": "constant: a named or literal value not intended to change during execution."
    },
    {
      "subject": "ESAS",
      "topic": "Computer programming",
      "quizType": "THEORY",
      "itemType": "THEORY",
      "difficulty": "easy",
      "methodFamily": "theory-ESAS-algorithm",
      "learningStage": 1,
      "id": "ve-foundation-theory-esas-105",
      "question": "Which term describes a finite effective sequence of steps for solving a specified class of problems?",
      "answer": "algorithm",
      "distractors": [
        "loop",
        "function",
        "syntax error"
      ],
      "solution": "algorithm: a finite effective sequence of steps for solving a specified class of problems."
    },
    {
      "subject": "ESAS",
      "topic": "Computer programming",
      "quizType": "THEORY",
      "itemType": "THEORY",
      "difficulty": "easy",
      "methodFamily": "theory-ESAS-algorithm",
      "learningStage": 2,
      "id": "ve-foundation-theory-esas-106",
      "question": "Which description best defines algorithm?",
      "answer": "a finite effective sequence of steps for solving a specified class of problems",
      "distractors": [
        "a control structure for repeated execution",
        "a callable reusable block of program behavior",
        "a violation of a programming language's grammatical rules"
      ],
      "solution": "algorithm: a finite effective sequence of steps for solving a specified class of problems."
    },
    {
      "subject": "ESAS",
      "topic": "Computer programming",
      "quizType": "THEORY",
      "itemType": "THEORY",
      "difficulty": "easy",
      "methodFamily": "theory-ESAS-loop",
      "learningStage": 1,
      "id": "ve-foundation-theory-esas-107",
      "question": "Which term describes a control structure for repeated execution?",
      "answer": "loop",
      "distractors": [
        "conditional",
        "Boolean value",
        "runtime error"
      ],
      "solution": "loop: a control structure for repeated execution."
    },
    {
      "subject": "ESAS",
      "topic": "Computer programming",
      "quizType": "THEORY",
      "itemType": "THEORY",
      "difficulty": "easy",
      "methodFamily": "theory-ESAS-loop",
      "learningStage": 2,
      "id": "ve-foundation-theory-esas-108",
      "question": "Which description best defines loop?",
      "answer": "a control structure for repeated execution",
      "distractors": [
        "a control structure selecting execution based on a condition",
        "a logical value representing true or false",
        "an error occurring during program execution"
      ],
      "solution": "loop: a control structure for repeated execution."
    },
    {
      "subject": "ESAS",
      "topic": "Computer programming",
      "quizType": "THEORY",
      "itemType": "THEORY",
      "difficulty": "easy",
      "methodFamily": "theory-ESAS-conditional",
      "learningStage": 1,
      "id": "ve-foundation-theory-esas-109",
      "question": "Which term describes a control structure selecting execution based on a condition?",
      "answer": "conditional",
      "distractors": [
        "function",
        "array",
        "variable"
      ],
      "solution": "conditional: a control structure selecting execution based on a condition."
    },
    {
      "subject": "ESAS",
      "topic": "Computer programming",
      "quizType": "THEORY",
      "itemType": "THEORY",
      "difficulty": "easy",
      "methodFamily": "theory-ESAS-conditional",
      "learningStage": 2,
      "id": "ve-foundation-theory-esas-110",
      "question": "Which description best defines conditional?",
      "answer": "a control structure selecting execution based on a condition",
      "distractors": [
        "a callable reusable block of program behavior",
        "an indexed collection of elements",
        "a named storage location or binding for a value"
      ],
      "solution": "conditional: a control structure selecting execution based on a condition."
    },
    {
      "subject": "ESAS",
      "topic": "Computer programming",
      "quizType": "THEORY",
      "itemType": "THEORY",
      "difficulty": "easy",
      "methodFamily": "theory-ESAS-function",
      "learningStage": 1,
      "id": "ve-foundation-theory-esas-111",
      "question": "Which term describes a callable reusable block of program behavior?",
      "answer": "function",
      "distractors": [
        "Boolean value",
        "syntax error",
        "constant"
      ],
      "solution": "function: a callable reusable block of program behavior."
    },
    {
      "subject": "ESAS",
      "topic": "Computer programming",
      "quizType": "THEORY",
      "itemType": "THEORY",
      "difficulty": "easy",
      "methodFamily": "theory-ESAS-function",
      "learningStage": 2,
      "id": "ve-foundation-theory-esas-112",
      "question": "Which description best defines function?",
      "answer": "a callable reusable block of program behavior",
      "distractors": [
        "a logical value representing true or false",
        "a violation of a programming language's grammatical rules",
        "a named or literal value not intended to change during execution"
      ],
      "solution": "function: a callable reusable block of program behavior."
    },
    {
      "subject": "ESAS",
      "topic": "Computer programming",
      "quizType": "THEORY",
      "itemType": "THEORY",
      "difficulty": "easy",
      "methodFamily": "theory-ESAS-boolean-value",
      "learningStage": 1,
      "id": "ve-foundation-theory-esas-113",
      "question": "Which term describes a logical value representing true or false?",
      "answer": "Boolean value",
      "distractors": [
        "array",
        "runtime error",
        "algorithm"
      ],
      "solution": "Boolean value: a logical value representing true or false."
    },
    {
      "subject": "ESAS",
      "topic": "Computer programming",
      "quizType": "THEORY",
      "itemType": "THEORY",
      "difficulty": "easy",
      "methodFamily": "theory-ESAS-boolean-value",
      "learningStage": 2,
      "id": "ve-foundation-theory-esas-114",
      "question": "Which description best defines Boolean value?",
      "answer": "a logical value representing true or false",
      "distractors": [
        "an indexed collection of elements",
        "an error occurring during program execution",
        "a finite effective sequence of steps for solving a specified class of problems"
      ],
      "solution": "Boolean value: a logical value representing true or false."
    },
    {
      "subject": "ESAS",
      "topic": "Computer programming",
      "quizType": "THEORY",
      "itemType": "THEORY",
      "difficulty": "easy",
      "methodFamily": "theory-ESAS-array",
      "learningStage": 1,
      "id": "ve-foundation-theory-esas-115",
      "question": "Which term describes an indexed collection of elements?",
      "answer": "array",
      "distractors": [
        "syntax error",
        "variable",
        "loop"
      ],
      "solution": "array: an indexed collection of elements."
    },
    {
      "subject": "ESAS",
      "topic": "Computer programming",
      "quizType": "THEORY",
      "itemType": "THEORY",
      "difficulty": "easy",
      "methodFamily": "theory-ESAS-array",
      "learningStage": 2,
      "id": "ve-foundation-theory-esas-116",
      "question": "Which description best defines array?",
      "answer": "an indexed collection of elements",
      "distractors": [
        "a violation of a programming language's grammatical rules",
        "a named storage location or binding for a value",
        "a control structure for repeated execution"
      ],
      "solution": "array: an indexed collection of elements."
    },
    {
      "subject": "ESAS",
      "topic": "Computer programming",
      "quizType": "THEORY",
      "itemType": "THEORY",
      "difficulty": "easy",
      "methodFamily": "theory-ESAS-syntax-error",
      "learningStage": 1,
      "id": "ve-foundation-theory-esas-117",
      "question": "Which term describes a violation of a programming language's grammatical rules?",
      "answer": "syntax error",
      "distractors": [
        "runtime error",
        "constant",
        "conditional"
      ],
      "solution": "syntax error: a violation of a programming language's grammatical rules."
    },
    {
      "subject": "ESAS",
      "topic": "Computer programming",
      "quizType": "THEORY",
      "itemType": "THEORY",
      "difficulty": "easy",
      "methodFamily": "theory-ESAS-syntax-error",
      "learningStage": 2,
      "id": "ve-foundation-theory-esas-118",
      "question": "Which description best defines syntax error?",
      "answer": "a violation of a programming language's grammatical rules",
      "distractors": [
        "an error occurring during program execution",
        "a named or literal value not intended to change during execution",
        "a control structure selecting execution based on a condition"
      ],
      "solution": "syntax error: a violation of a programming language's grammatical rules."
    },
    {
      "subject": "ESAS",
      "topic": "Computer programming",
      "quizType": "THEORY",
      "itemType": "THEORY",
      "difficulty": "easy",
      "methodFamily": "theory-ESAS-runtime-error",
      "learningStage": 1,
      "id": "ve-foundation-theory-esas-119",
      "question": "Which term describes an error occurring during program execution?",
      "answer": "runtime error",
      "distractors": [
        "variable",
        "algorithm",
        "function"
      ],
      "solution": "runtime error: an error occurring during program execution."
    },
    {
      "subject": "ESAS",
      "topic": "Computer programming",
      "quizType": "THEORY",
      "itemType": "THEORY",
      "difficulty": "easy",
      "methodFamily": "theory-ESAS-runtime-error",
      "learningStage": 2,
      "id": "ve-foundation-theory-esas-120",
      "question": "Which description best defines runtime error?",
      "answer": "an error occurring during program execution",
      "distractors": [
        "a named storage location or binding for a value",
        "a finite effective sequence of steps for solving a specified class of problems",
        "a callable reusable block of program behavior"
      ],
      "solution": "runtime error: an error occurring during program execution."
    }
  ],
  "MATH": [
    {
      "id": "ve-study-math-0001",
      "subject": "MATH",
      "topic": "Algebra and Complex Numbers",
      "difficulty": "easy",
      "itemType": "FORMULA",
      "quizType": "SOLVING",
      "question": "Find the larger real root of 2x²−7x+3=0.",
      "answer": "3",
      "distractors": [
        "0.5",
        "1.5",
        "7"
      ],
      "solution": "Factor as (2x−1)(x−3)=0; roots 0.5 and 3."
    },
    {
      "id": "ve-study-math-0002",
      "subject": "MATH",
      "topic": "Algebra and Complex Numbers",
      "difficulty": "medium",
      "itemType": "FORMULA",
      "quizType": "SOLVING",
      "question": "A vehicle travels 60 km at 40 km/h and another 60 km at 60 km/h. Find the average speed.",
      "answer": "48 km/h",
      "distractors": [
        "50 km/h",
        "40 km/h",
        "52 km/h"
      ],
      "solution": "Total time=1.5+1=2.5 h. Average=120/2.5=48 km/h. Common mistake: arithmetic mean of speeds."
    },
    {
      "id": "ve-study-math-0003",
      "subject": "MATH",
      "topic": "Trigonometry",
      "difficulty": "medium",
      "itemType": "FORMULA",
      "quizType": "SOLVING",
      "question": "Two sides of a triangle measure 5 and 8 units, with an included angle of 60°. Find the third side.",
      "answer": "7 units",
      "distractors": [
        "√89 units",
        "13 units",
        "3 units"
      ],
      "solution": "Cosine law: c²=25+64−2×5×8×cos60°=49."
    },
    {
      "id": "ve-study-math-0004",
      "subject": "MATH",
      "topic": "Calculus 1 — Differential",
      "difficulty": "medium",
      "itemType": "FORMULA",
      "quizType": "SOLVING",
      "question": "Find the derivative of f(x)=x²eˣ at x=1.",
      "answer": "3e",
      "distractors": [
        "e",
        "2e",
        "4e"
      ],
      "solution": "Product rule gives f′=eˣ(2x+x²); at 1, f′=3e."
    },
    {
      "id": "ve-study-math-0005",
      "subject": "MATH",
      "topic": "Calculus 2 — Integral",
      "difficulty": "medium",
      "itemType": "FORMULA",
      "quizType": "SOLVING",
      "question": "Evaluate the definite integral of f(x)=x over the interval −2 to 2.",
      "answer": "0",
      "distractors": [
        "4",
        "−4",
        "8"
      ],
      "solution": "The function is odd over symmetric limits; positive and negative contributions cancel. Common mistake: confusing signed integral with geometric area."
    },
    {
      "id": "ve-study-math-0006",
      "subject": "MATH",
      "topic": "Engineering Mathematics for EE",
      "difficulty": "easy",
      "itemType": "FORMULA",
      "quizType": "SOLVING",
      "question": "Determine the determinant of the matrix with first row (4, 3) and second row (2, 5).",
      "answer": "14",
      "distractors": [
        "26",
        "20",
        "6"
      ],
      "solution": "det=4×5−3×2=14."
    },
    {
      "id": "ve-study-math-0007",
      "subject": "MATH",
      "topic": "Probability, Statistics and Data Analysis",
      "difficulty": "medium",
      "itemType": "FORMULA",
      "quizType": "SOLVING",
      "question": "Three independent devices each have probability 0.1 of failure during a test. Find the probability exactly one fails.",
      "answer": "0.243",
      "distractors": [
        "0.081",
        "0.027",
        "0.271"
      ],
      "solution": "Binomial probability=3×0.1×0.9²=0.243."
    },
    {
      "id": "ve-study-math-0008",
      "subject": "MATH",
      "topic": "Calculus 1 — Differential",
      "difficulty": "easy",
      "itemType": "THEORY",
      "quizType": "THEORY",
      "question": "What does the derivative of a differentiable real function at a point represent geometrically?",
      "answer": "Slope of its tangent line",
      "distractors": [
        "Area under the entire curve",
        "Always the y-intercept",
        "Always the curve's maximum"
      ],
      "solution": "The derivative is the instantaneous slope, when finite."
    },
    {
      "id": "ve-study-math-0009",
      "subject": "MATH",
      "topic": "Numerical Methods and Analysis",
      "difficulty": "easy",
      "itemType": "THEORY",
      "quizType": "THEORY",
      "question": "For a continuous function on [a,b], which condition guarantees at least one root strictly between the endpoints?",
      "answer": "f(a)f(b)<0",
      "distractors": [
        "f(a)f(b)>0",
        "f(a)=f(b)>0",
        "The interval length equals one"
      ],
      "solution": "Opposite endpoint signs and continuity imply a zero in the interval."
    },
    {
      "id": "ve-study-math-0010",
      "subject": "MATH",
      "topic": "Probability, Statistics and Data Analysis",
      "difficulty": "easy",
      "itemType": "THEORY",
      "quizType": "THEORY",
      "question": "For two events with nonzero probabilities, what equation characterizes independence?",
      "answer": "P(A∩B)=P(A)P(B)",
      "distractors": [
        "P(A∩B)=0",
        "P(A∪B)=P(A)+P(B)",
        "P(A)=P(B)"
      ],
      "solution": "Independence means the joint probability equals the product of the marginal probabilities."
    },
    {
      "id": "ve-retired-quiz-10622",
      "subject": "MATH",
      "topic": "Algebra and Complex Numbers",
      "difficulty": "easy",
      "itemType": "FORMULA",
      "quizType": "SOLVING",
      "question": "Calculate the determinant of matrix [19, 18; 2, 20]. (Choose the closest value.)",
      "answer": "344",
      "distractors": [
        "-344",
        "416",
        "380"
      ],
      "solution": "det = ad − bc = 19 × 20 − 18 × 2. Closest answer: 344."
    },
    {
      "id": "ve-retired-quiz-10628",
      "subject": "MATH",
      "topic": "Algebra and Complex Numbers",
      "difficulty": "medium",
      "itemType": "FORMULA",
      "quizType": "SOLVING",
      "question": "Find the real part of (18+j19)/(2+j3). (Choose the closest value.)",
      "answer": "7.153846",
      "distractors": [
        "-1.230769",
        "-1.615385",
        "9"
      ],
      "solution": "Multiply numerator and denominator by the conjugate of the denominator. Real part = (ac + bd)/(c²+d²) = (18 × 2 + 19 × 3)/(2² + 3²). Closest answer: 7.153846."
    },
    {
      "id": "ve-retired-quiz-10629",
      "subject": "MATH",
      "topic": "Trigonometry",
      "difficulty": "medium",
      "itemType": "FORMULA",
      "quizType": "SOLVING",
      "question": "Find the magnitude of the cross product of (18, 19, 0) and (0, 1, 2). (Choose the closest value.)",
      "answer": "55.35341",
      "distractors": [
        "56",
        "18",
        "58.5235"
      ],
      "solution": "A×B = (Ay Bz − Az By, Az Bx − Ax Bz, Ax By − Ay Bx). Here |A×B| = √[(19 × 2 − 0 × 1)² + (0 × 0 − 18 × 2)² + (18 × 1 − 19 × 0)²]. Closest answer: 55.35341."
    },
    {
      "id": "ve-retired-quiz-10630",
      "subject": "MATH",
      "topic": "Trigonometry",
      "difficulty": "medium",
      "itemType": "FORMULA",
      "quizType": "SOLVING",
      "question": "Two triangle sides are 31 and 36; included angle 51°. Find opposite side. (Choose the closest value.)",
      "answer": "29.19515",
      "distractors": [
        "60.51151",
        "47.50789",
        "67"
      ],
      "solution": "Law of cosines: c = √(a²+b²−2ab cos θ) = √(31² + 36² − 2 × 31 × 36 × cos(51°)). Closest answer: 29.19515."
    },
    {
      "id": "ve-retired-quiz-10633",
      "subject": "MATH",
      "topic": "Algebra and Complex Numbers",
      "difficulty": "medium",
      "itemType": "FORMULA",
      "quizType": "SOLVING",
      "question": "A geometric progression begins at 19, ratio 1.42, 5 terms. Find sum. (Choose the closest value.)",
      "answer": "215.9456",
      "distractors": [
        "77.25151",
        "95",
        "90.69714"
      ],
      "solution": "Geometric sum Sn = a(rⁿ−1)/(r−1) = 19(1.42^5−1)/(1.42−1). Closest answer: 215.9456."
    },
    {
      "id": "ve-retired-quiz-10635",
      "subject": "MATH",
      "topic": "Trigonometry",
      "difficulty": "easy",
      "itemType": "FORMULA",
      "quizType": "SOLVING",
      "question": "Find volume of a right circular cone with radius 18 and height 21. (Choose the closest value.)",
      "answer": "7125.132 cubic units",
      "distractors": [
        "10687.7 cubic units",
        "21375.4 cubic units",
        "395.8407 cubic units"
      ],
      "solution": "Cone volume = πr²h/3 = π × 18² × 21/3 cubic units. Closest answer: 7125.132 cubic units."
    },
    {
      "id": "ve-retired-quiz-10643",
      "subject": "MATH",
      "topic": "Algebra and Complex Numbers",
      "difficulty": "medium",
      "itemType": "FORMULA",
      "quizType": "SOLVING",
      "question": "Find the real part of (19+j20)/(3+j4). (Choose the closest value.)",
      "answer": "5.48",
      "distractors": [
        "6.333333",
        "-0.64",
        "-0.92"
      ],
      "solution": "Multiply numerator and denominator by the conjugate of the denominator. Real part = (ac + bd)/(c²+d²) = (19 × 3 + 20 × 4)/(3² + 4²). Closest answer: 5.48."
    },
    {
      "id": "ve-retired-quiz-10644",
      "subject": "MATH",
      "topic": "Trigonometry",
      "difficulty": "medium",
      "itemType": "FORMULA",
      "quizType": "SOLVING",
      "question": "Find the magnitude of the cross product of (19, 20, 0) and (0, 2, 3). (Choose the closest value.)",
      "answer": "91.06591",
      "distractors": [
        "98",
        "38",
        "99.46356"
      ],
      "solution": "A×B = (Ay Bz − Az By, Az Bx − Ax Bz, Ax By − Ay Bx). Here |A×B| = √[(20 × 3 − 0 × 2)² + (0 × 0 − 19 × 3)² + (19 × 2 − 20 × 0)²]. Closest answer: 91.06591."
    },
    {
      "id": "ve-retired-quiz-10645",
      "subject": "MATH",
      "topic": "Trigonometry",
      "difficulty": "medium",
      "itemType": "FORMULA",
      "quizType": "SOLVING",
      "question": "Two triangle sides are 32 and 37; included angle 52°. Find opposite side. (Choose the closest value.)",
      "answer": "30.57963",
      "distractors": [
        "48.9183",
        "62.05551",
        "69"
      ],
      "solution": "Law of cosines: c = √(a²+b²−2ab cos θ) = √(32² + 37² − 2 × 32 × 37 × cos(52°)). Closest answer: 30.57963."
    },
    {
      "id": "ve-retired-quiz-20102",
      "subject": "MATH",
      "topic": "Algebra and Complex Numbers",
      "difficulty": "easy",
      "itemType": "THEORY",
      "quizType": "THEORY",
      "question": "What is the sum of roots of ax²+bx+c=0 with a nonzero?",
      "answer": "−b/a",
      "distractors": [
        "c/a",
        "b/a",
        "−c/a"
      ],
      "solution": "Vieta's formulas give the negative coefficient ratio."
    },
    {
      "id": "ve-retired-quiz-20103",
      "subject": "MATH",
      "topic": "Algebra and Complex Numbers",
      "difficulty": "easy",
      "itemType": "THEORY",
      "quizType": "THEORY",
      "question": "When does a real quadratic have two distinct real roots?",
      "answer": "Its discriminant is positive",
      "distractors": [
        "Its leading coefficient is negative",
        "Its discriminant is zero",
        "Its discriminant is negative"
      ],
      "solution": "The quadratic formula has two distinct real square-root branches."
    },
    {
      "id": "ve-retired-quiz-20150",
      "subject": "MATH",
      "topic": "Probability, Statistics and Data Analysis",
      "difficulty": "medium",
      "itemType": "THEORY",
      "quizType": "THEORY",
      "question": "What does a correlation coefficient of zero imply in general?",
      "answer": "No linear correlation, but nonlinear dependence may exist",
      "distractors": [
        "The variables must be identical",
        "The variables are always independent",
        "The variables are perfectly negatively correlated"
      ],
      "solution": "Zero covariance does not rule out nonlinear dependence."
    },
    {
      "id": "ve-retired-solving-10636",
      "subject": "MATH",
      "topic": "Algebra and Complex Numbers",
      "difficulty": "medium",
      "methodFamily": "linear-system",
      "quizType": "SOLVING",
      "itemType": "FORMULA",
      "question": "Solve 3x+2y=101 and x−y=-3. Find x. (Choose the closest value.)",
      "answer": "19",
      "distractors": [
        "22",
        "33.66667",
        "41"
      ],
      "solution": "Let c be the signed right side of x − y = c. Then y = x − c; 3x + 2(x − c) = 101. Therefore x = (101 + 2 × c)/(3 + 2), with c = -3. Closest answer: 19."
    },
    {
      "id": "ve-retired-solving-10637",
      "subject": "MATH",
      "topic": "Engineering Mathematics for EE",
      "difficulty": "easy",
      "methodFamily": "determinant",
      "quizType": "SOLVING",
      "itemType": "FORMULA",
      "question": "Calculate the determinant of matrix [20, 19; 3, 21]. (Choose the closest value.)",
      "answer": "363",
      "distractors": [
        "477",
        "-363",
        "420"
      ],
      "solution": "det = ad − bc = 20 × 21 − 19 × 3. Closest answer: 363."
    },
    {
      "id": "ve-retired-solving-10638",
      "subject": "MATH",
      "topic": "Engineering Mathematics for EE",
      "difficulty": "medium",
      "methodFamily": "eigenvalue",
      "quizType": "SOLVING",
      "itemType": "FORMULA",
      "question": "Find the larger eigenvalue of the symmetric matrix [21, 2; 2, 25]. (Choose the closest value.)",
      "answer": "25.82843",
      "distractors": [
        "46",
        "20.17157",
        "25"
      ],
      "solution": "For a symmetric matrix [a,b;b,d], λmax = (a+d)/2 + √(((a−d)/2)²+b²) = (21 + 25)/2 + √(((21 − 25)/2)² + 2²). Closest answer: 25.82843."
    },
    {
      "id": "ve-retired-solving-10639",
      "subject": "MATH",
      "topic": "Calculus 1 — Differential",
      "difficulty": "medium",
      "methodFamily": "derivative",
      "quizType": "SOLVING",
      "itemType": "FORMULA",
      "question": "For f(x)=19x³−20x²+5x evaluate f′(3). (Choose the closest value.)",
      "answer": "398",
      "distractors": [
        "302",
        "116",
        "638"
      ],
      "solution": "Differentiate: f′(x) = 3 × 19 × x² − 2 × 20 × x + 5. At x = 3, f′ = 3 × 19 × 3² − 2 × 20 × 3 + 5. Closest answer: 398."
    },
    {
      "id": "ve-retired-solving-10640",
      "subject": "MATH",
      "topic": "Calculus 2 — Integral",
      "difficulty": "medium",
      "methodFamily": "definite-integral",
      "quizType": "SOLVING",
      "itemType": "FORMULA",
      "question": "Evaluate the integral of 19x²+20x from x=0 to x=4. (Choose the closest value.)",
      "answer": "565.3333",
      "distractors": [
        "232",
        "1536",
        "245.3333"
      ],
      "solution": "Antiderivative = 19 x³/3 + 20 x²/2; evaluate from 0 to 4: 19(4³ − 0³)/3 + 20(4² − 0²)/2. Closest answer: 565.3333."
    },
    {
      "id": "ve-retired-solving-10646",
      "subject": "MATH",
      "topic": "Probability, Statistics and Data Analysis",
      "difficulty": "medium",
      "methodFamily": "binomial",
      "quizType": "SOLVING",
      "itemType": "FORMULA",
      "question": "Each of 5 independent components fails with probability 0.27. Find probability exactly two fail. (Choose the closest value.)",
      "answer": "0.2835934",
      "distractors": [
        "0.2073072",
        "0.0729",
        "0.3833763"
      ],
      "solution": "Binomial probability: P(X=2) = n(n−1)p²(1−p)^(n−2)/2 = 5(5−1) × 0.27² × (1−0.27)^(5−2)/2. Closest answer: 0.2835934."
    },
    {
      "id": "ve-retired-solving-10647",
      "subject": "MATH",
      "topic": "Probability, Statistics and Data Analysis",
      "difficulty": "medium",
      "methodFamily": "sample-variance",
      "quizType": "SOLVING",
      "itemType": "FORMULA",
      "question": "Sample observations are 22, 27, 32, 37. Find sample variance. (Choose the closest value.)",
      "answer": "41.66667",
      "distractors": [
        "6.454972",
        "31.25",
        "25"
      ],
      "solution": "Sample mean m = (22 + 27 + 32 + 37)/4. Sample variance s² = [(22−m)² + (27−m)² + (32−m)² + (37−m)²]/(4−1). Use n−1, not n. Closest answer: 41.66667."
    },
    {
      "id": "ve-retired-solving-10648",
      "subject": "MATH",
      "topic": "Algebra and Complex Numbers",
      "difficulty": "easy",
      "methodFamily": "geometric-sum",
      "quizType": "SOLVING",
      "itemType": "FORMULA",
      "question": "A geometric progression begins at 20, ratio 1.44, 6 terms. Find sum. (Choose the closest value.)",
      "answer": "359.8227",
      "distractors": [
        "123.8347",
        "120",
        "158.322"
      ],
      "solution": "Geometric sum Sn = a(rⁿ−1)/(r−1) = 20(1.44^6−1)/(1.44−1). Closest answer: 359.8227."
    },
    {
      "id": "ve-retired-solving-10649",
      "subject": "MATH",
      "topic": "Analytic Geometry",
      "difficulty": "easy",
      "methodFamily": "point-line-distance",
      "quizType": "SOLVING",
      "itemType": "FORMULA",
      "question": "Find perpendicular distance from (19, 20) to line 3x+4y−21=0. (Choose the closest value.)",
      "answer": "23.2",
      "distractors": [
        "31.6",
        "16.57143",
        "3.6"
      ],
      "solution": "For Ax+By+C=0, d = |Ax₀+By₀+C|/√(A²+B²) = |3 × 19 + 4 × 20 − 21|/√(3² + 4²). Closest answer: 23.2."
    },
    {
      "id": "ve-retired-solving-10650",
      "subject": "MATH",
      "topic": "Trigonometry",
      "difficulty": "easy",
      "methodFamily": "cone-volume",
      "quizType": "SOLVING",
      "itemType": "FORMULA",
      "question": "Find volume of a right circular cone with radius 19 and height 22. (Choose the closest value.)",
      "answer": "8316.843 cubic units",
      "distractors": [
        "437.7286 cubic units",
        "24950.53 cubic units",
        "12475.26 cubic units"
      ],
      "solution": "Cone volume = πr²h/3 = π × 19² × 22/3 cubic units. Closest answer: 8316.843 cubic units."
    },
    {
      "id": "ve-retired-solving-10651",
      "subject": "MATH",
      "topic": "Algebra and Complex Numbers",
      "difficulty": "medium",
      "methodFamily": "linear-system",
      "quizType": "SOLVING",
      "itemType": "FORMULA",
      "question": "Solve 3x+2y=106 and x−y=-3. Find x. (Choose the closest value.)",
      "answer": "20",
      "distractors": [
        "43",
        "23",
        "35.33333"
      ],
      "solution": "Let c be the signed right side of x − y = c. Then y = x − c; 3x + 2(x − c) = 106. Therefore x = (106 + 2 × c)/(3 + 2), with c = -3. Closest answer: 20."
    },
    {
      "id": "ve-retired-solving-10652",
      "subject": "MATH",
      "topic": "Engineering Mathematics for EE",
      "difficulty": "easy",
      "methodFamily": "determinant",
      "quizType": "SOLVING",
      "itemType": "FORMULA",
      "question": "Calculate the determinant of matrix [21, 20; 4, 22]. (Choose the closest value.)",
      "answer": "382",
      "distractors": [
        "542",
        "-382",
        "462"
      ],
      "solution": "det = ad − bc = 21 × 22 − 20 × 4. Closest answer: 382."
    },
    {
      "id": "ve-retired-solving-10653",
      "subject": "MATH",
      "topic": "Engineering Mathematics for EE",
      "difficulty": "medium",
      "methodFamily": "eigenvalue",
      "quizType": "SOLVING",
      "itemType": "FORMULA",
      "question": "Find the larger eigenvalue of the symmetric matrix [22, 3; 3, 28]. (Choose the closest value.)",
      "answer": "29.24264",
      "distractors": [
        "20.75736",
        "50",
        "28"
      ],
      "solution": "For a symmetric matrix [a,b;b,d], λmax = (a+d)/2 + √(((a−d)/2)²+b²) = (22 + 28)/2 + √(((22 − 28)/2)² + 3²). Closest answer: 29.24264."
    },
    {
      "id": "ve-retired-solving-10654",
      "subject": "MATH",
      "topic": "Calculus 1 — Differential",
      "difficulty": "medium",
      "methodFamily": "derivative",
      "quizType": "SOLVING",
      "itemType": "FORMULA",
      "question": "For f(x)=20x³−21x²+5x evaluate f′(4). (Choose the closest value.)",
      "answer": "797",
      "distractors": [
        "1133",
        "241",
        "438"
      ],
      "solution": "Differentiate: f′(x) = 3 × 20 × x² − 2 × 21 × x + 5. At x = 4, f′ = 3 × 20 × 4² − 2 × 21 × 4 + 5. Closest answer: 797."
    },
    {
      "id": "ve-retired-solving-10655",
      "subject": "MATH",
      "topic": "Calculus 2 — Integral",
      "difficulty": "medium",
      "methodFamily": "definite-integral",
      "quizType": "SOLVING",
      "itemType": "FORMULA",
      "question": "Evaluate the integral of 20x²+21x from x=0 to x=2. (Choose the closest value.)",
      "answer": "95.33333",
      "distractors": [
        "11.33333",
        "82",
        "244"
      ],
      "solution": "Antiderivative = 20 x³/3 + 21 x²/2; evaluate from 0 to 2: 20(2³ − 0³)/3 + 21(2² − 0²)/2. Closest answer: 95.33333."
    },
    {
      "id": "ve-retired-solving-10656",
      "subject": "MATH",
      "topic": "Differential Equations",
      "difficulty": "medium",
      "methodFamily": "ode-exponential",
      "quizType": "SOLVING",
      "itemType": "FORMULA",
      "question": "Given dy/dt=−0.46y and y(0)=38, find y(2). (Choose the closest value.)",
      "answer": "15.14372",
      "distractors": [
        "95.35303",
        "19.79167",
        "23.98878"
      ],
      "solution": "Separate variables: y(t) = y(0) exp(−at). With y(0) = 38 and a = 0.46, y(2) = 38 exp(−0.46 × 2). Closest answer: 15.14372."
    },
    {
      "id": "ve-retired-solving-10657",
      "subject": "MATH",
      "topic": "Differential Equations",
      "difficulty": "easy",
      "methodFamily": "laplace",
      "quizType": "SOLVING",
      "itemType": "FORMULA",
      "question": "For f(t)=20e^(−21t), evaluate its Laplace transform at s=4. (Choose the closest value.)",
      "answer": "0.8",
      "distractors": [
        "-1.176471",
        "0.2380952",
        "0.032"
      ],
      "solution": "L{a exp(−bt)} = a/(s+b), valid for s > −b; at the given s, 20/(4 + 21). Closest answer: 0.8."
    },
    {
      "id": "ve-retired-solving-10658",
      "subject": "MATH",
      "topic": "Algebra and Complex Numbers",
      "difficulty": "medium",
      "methodFamily": "complex-division",
      "quizType": "SOLVING",
      "itemType": "FORMULA",
      "question": "Find the real part of (20+j21)/(4+j2). (Choose the closest value.)",
      "answer": "6.1",
      "distractors": [
        "1.9",
        "2.2",
        "5"
      ],
      "solution": "Multiply numerator and denominator by the conjugate of the denominator. Real part = (ac + bd)/(c²+d²) = (20 × 4 + 21 × 2)/(4² + 2²). Closest answer: 6.1."
    },
    {
      "id": "ve-retired-solving-10659",
      "subject": "MATH",
      "topic": "Trigonometry",
      "difficulty": "medium",
      "methodFamily": "cross-product",
      "quizType": "SOLVING",
      "itemType": "FORMULA",
      "question": "Find the magnitude of the cross product of (20, 21, 0) and (0, 3, 4). (Choose the closest value.)",
      "answer": "130.5986",
      "distractors": [
        "145",
        "144",
        "60"
      ],
      "solution": "A×B = (Ay Bz − Az By, Az Bx − Ax Bz, Ax By − Ay Bx). Here |A×B| = √[(21 × 4 − 0 × 3)² + (0 × 0 − 20 × 4)² + (20 × 3 − 21 × 0)²]. Closest answer: 130.5986."
    },
    {
      "id": "ve-retired-solving-10660",
      "subject": "MATH",
      "topic": "Trigonometry",
      "difficulty": "medium",
      "methodFamily": "cosine-law",
      "quizType": "SOLVING",
      "itemType": "FORMULA",
      "question": "Two triangle sides are 33 and 38; included angle 53°. Find opposite side. (Choose the closest value.)",
      "answer": "31.9945",
      "distractors": [
        "50.32892",
        "63.57949",
        "71"
      ],
      "solution": "Law of cosines: c = √(a²+b²−2ab cos θ) = √(33² + 38² − 2 × 33 × 38 × cos(53°)). Closest answer: 31.9945."
    },
    {
      "id": "ve-retired-solving-10661",
      "subject": "MATH",
      "topic": "Probability, Statistics and Data Analysis",
      "difficulty": "medium",
      "methodFamily": "binomial",
      "quizType": "SOLVING",
      "itemType": "FORMULA",
      "question": "Each of 6 independent components fails with probability 0.28. Find probability exactly two fail. (Choose the closest value.)",
      "answer": "0.3160365",
      "distractors": [
        "0.0784",
        "0.1393141",
        "0.3250662"
      ],
      "solution": "Binomial probability: P(X=2) = n(n−1)p²(1−p)^(n−2)/2 = 6(6−1) × 0.28² × (1−0.28)^(6−2)/2. Closest answer: 0.3160365."
    },
    {
      "id": "ve-retired-solving-10662",
      "subject": "MATH",
      "topic": "Probability, Statistics and Data Analysis",
      "difficulty": "medium",
      "methodFamily": "sample-variance",
      "quizType": "SOLVING",
      "itemType": "FORMULA",
      "question": "Sample observations are 22, 28, 34, 40. Find sample variance. (Choose the closest value.)",
      "answer": "60",
      "distractors": [
        "36",
        "45",
        "7.745967"
      ],
      "solution": "Sample mean m = (22 + 28 + 34 + 40)/4. Sample variance s² = [(22−m)² + (28−m)² + (34−m)² + (40−m)²]/(4−1). Use n−1, not n. Closest answer: 60."
    },
    {
      "id": "ve-retired-solving-10663",
      "subject": "MATH",
      "topic": "Algebra and Complex Numbers",
      "difficulty": "easy",
      "methodFamily": "geometric-sum",
      "quizType": "SOLVING",
      "itemType": "FORMULA",
      "question": "A geometric progression begins at 21, ratio 1.46, 7 terms. Find sum. (Choose the closest value.)",
      "answer": "599.9002",
      "distractors": [
        "275.9541",
        "203.3932",
        "147"
      ],
      "solution": "Geometric sum Sn = a(rⁿ−1)/(r−1) = 21(1.46^7−1)/(1.46−1). Closest answer: 599.9002."
    },
    {
      "id": "ve-retired-solving-10664",
      "subject": "MATH",
      "topic": "Analytic Geometry",
      "difficulty": "easy",
      "methodFamily": "point-line-distance",
      "quizType": "SOLVING",
      "itemType": "FORMULA",
      "question": "Find perpendicular distance from (20, 21) to line 3x+4y−22=0. (Choose the closest value.)",
      "answer": "24.4",
      "distractors": [
        "33.2",
        "17.42857",
        "3.8"
      ],
      "solution": "For Ax+By+C=0, d = |Ax₀+By₀+C|/√(A²+B²) = |3 × 20 + 4 × 21 − 22|/√(3² + 4²). Closest answer: 24.4."
    },
    {
      "id": "ve-retired-solving-10665",
      "subject": "MATH",
      "topic": "Trigonometry",
      "difficulty": "easy",
      "methodFamily": "cone-volume",
      "quizType": "SOLVING",
      "itemType": "FORMULA",
      "question": "Find volume of a right circular cone with radius 20 and height 23. (Choose the closest value.)",
      "answer": "9634.217 cubic units",
      "distractors": [
        "28902.65 cubic units",
        "481.7109 cubic units",
        "14451.33 cubic units"
      ],
      "solution": "Cone volume = πr²h/3 = π × 20² × 23/3 cubic units. Closest answer: 9634.217 cubic units."
    },
    {
      "id": "ve-retired-solving-10666",
      "subject": "MATH",
      "topic": "Algebra and Complex Numbers",
      "difficulty": "medium",
      "methodFamily": "linear-system",
      "quizType": "SOLVING",
      "itemType": "FORMULA",
      "question": "Solve 3x+2y=111 and x−y=-3. Find x. (Choose the closest value.)",
      "answer": "21",
      "distractors": [
        "37",
        "24",
        "45"
      ],
      "solution": "Let c be the signed right side of x − y = c. Then y = x − c; 3x + 2(x − c) = 111. Therefore x = (111 + 2 × c)/(3 + 2), with c = -3. Closest answer: 21."
    },
    {
      "id": "ve-retired-solving-10667",
      "subject": "MATH",
      "topic": "Engineering Mathematics for EE",
      "difficulty": "easy",
      "methodFamily": "determinant",
      "quizType": "SOLVING",
      "itemType": "FORMULA",
      "question": "Calculate the determinant of matrix [22, 21; 5, 23]. (Choose the closest value.)",
      "answer": "401",
      "distractors": [
        "506",
        "611",
        "-401"
      ],
      "solution": "det = ad − bc = 22 × 23 − 21 × 5. Closest answer: 401."
    },
    {
      "id": "ve-retired-solving-10668",
      "subject": "MATH",
      "topic": "Engineering Mathematics for EE",
      "difficulty": "medium",
      "methodFamily": "eigenvalue",
      "quizType": "SOLVING",
      "itemType": "FORMULA",
      "question": "Find the larger eigenvalue of the symmetric matrix [23, 4; 4, 31]. (Choose the closest value.)",
      "answer": "32.65685",
      "distractors": [
        "21.34315",
        "54",
        "31"
      ],
      "solution": "For a symmetric matrix [a,b;b,d], λmax = (a+d)/2 + √(((a−d)/2)²+b²) = (23 + 31)/2 + √(((23 − 31)/2)² + 4²). Closest answer: 32.65685."
    },
    {
      "id": "ve-retired-solving-10669",
      "subject": "MATH",
      "topic": "Calculus 1 — Differential",
      "difficulty": "medium",
      "methodFamily": "derivative",
      "quizType": "SOLVING",
      "itemType": "FORMULA",
      "question": "For f(x)=21x³−22x²+5x evaluate f′(5). (Choose the closest value.)",
      "answer": "1360",
      "distractors": [
        "420",
        "1800",
        "586"
      ],
      "solution": "Differentiate: f′(x) = 3 × 21 × x² − 2 × 22 × x + 5. At x = 5, f′ = 3 × 21 × 5² − 2 × 22 × 5 + 5. Closest answer: 1360."
    },
    {
      "id": "ve-retired-solving-10670",
      "subject": "MATH",
      "topic": "Calculus 2 — Integral",
      "difficulty": "medium",
      "methodFamily": "definite-integral",
      "quizType": "SOLVING",
      "itemType": "FORMULA",
      "question": "Evaluate the integral of 21x²+22x from x=0 to x=3. (Choose the closest value.)",
      "answer": "288",
      "distractors": [
        "765",
        "160.5",
        "90"
      ],
      "solution": "Antiderivative = 21 x³/3 + 22 x²/2; evaluate from 0 to 3: 21(3³ − 0³)/3 + 22(3² − 0²)/2. Closest answer: 288."
    },
    {
      "id": "ve-retired-solving-10671",
      "subject": "MATH",
      "topic": "Differential Equations",
      "difficulty": "medium",
      "methodFamily": "ode-exponential",
      "quizType": "SOLVING",
      "itemType": "FORMULA",
      "question": "Given dy/dt=−0.48y and y(0)=39, find y(3). (Choose the closest value.)",
      "answer": "9.240183",
      "distractors": [
        "24.13255",
        "164.6071",
        "15.98361"
      ],
      "solution": "Separate variables: y(t) = y(0) exp(−at). With y(0) = 39 and a = 0.48, y(3) = 39 exp(−0.48 × 3). Closest answer: 9.240183."
    },
    {
      "id": "ve-retired-solving-10672",
      "subject": "MATH",
      "topic": "Differential Equations",
      "difficulty": "easy",
      "methodFamily": "laplace",
      "quizType": "SOLVING",
      "itemType": "FORMULA",
      "question": "For f(t)=21e^(−22t), evaluate its Laplace transform at s=5. (Choose the closest value.)",
      "answer": "0.7777778",
      "distractors": [
        "-1.235294",
        "0.1909091",
        "0.02880658"
      ],
      "solution": "L{a exp(−bt)} = a/(s+b), valid for s > −b; at the given s, 21/(5 + 22). Closest answer: 0.7777778."
    },
    {
      "id": "ve-retired-solving-10673",
      "subject": "MATH",
      "topic": "Algebra and Complex Numbers",
      "difficulty": "medium",
      "methodFamily": "complex-division",
      "quizType": "SOLVING",
      "itemType": "FORMULA",
      "question": "Find the real part of (21+j22)/(5+j3). (Choose the closest value.)",
      "answer": "5.029412",
      "distractors": [
        "1.382353",
        "1.147059",
        "4.2"
      ],
      "solution": "Multiply numerator and denominator by the conjugate of the denominator. Real part = (ac + bd)/(c²+d²) = (21 × 5 + 22 × 3)/(5² + 3²). Closest answer: 5.029412."
    },
    {
      "id": "ve-retired-solving-10674",
      "subject": "MATH",
      "topic": "Trigonometry",
      "difficulty": "medium",
      "methodFamily": "cross-product",
      "quizType": "SOLVING",
      "itemType": "FORMULA",
      "question": "Find the magnitude of the cross product of (21, 22, 0) and (0, 4, 5). (Choose the closest value.)",
      "answer": "173.7268",
      "distractors": [
        "84",
        "194",
        "194.7434"
      ],
      "solution": "A×B = (Ay Bz − Az By, Az Bx − Ax Bz, Ax By − Ay Bx). Here |A×B| = √[(22 × 5 − 0 × 4)² + (0 × 0 − 21 × 5)² + (21 × 4 − 22 × 0)²]. Closest answer: 173.7268."
    },
    {
      "id": "ve-retired-solving-10675",
      "subject": "MATH",
      "topic": "Trigonometry",
      "difficulty": "medium",
      "methodFamily": "cosine-law",
      "quizType": "SOLVING",
      "itemType": "FORMULA",
      "question": "Two triangle sides are 34 and 39; included angle 54°. Find opposite side. (Choose the closest value.)",
      "answer": "33.4394",
      "distractors": [
        "73",
        "51.73973",
        "65.08307"
      ],
      "solution": "Law of cosines: c = √(a²+b²−2ab cos θ) = √(34² + 39² − 2 × 34 × 39 × cos(54°)). Closest answer: 33.4394."
    },
    {
      "id": "ve-retired-solving-10676",
      "subject": "MATH",
      "topic": "Probability, Statistics and Data Analysis",
      "difficulty": "medium",
      "methodFamily": "binomial",
      "quizType": "SOLVING",
      "itemType": "FORMULA",
      "question": "Each of 7 independent components fails with probability 0.29. Find probability exactly two fail. (Choose the closest value.)",
      "answer": "0.3186449",
      "distractors": [
        "0.0841",
        "0.0909512",
        "0.2600436"
      ],
      "solution": "Binomial probability: P(X=2) = n(n−1)p²(1−p)^(n−2)/2 = 7(7−1) × 0.29² × (1−0.29)^(7−2)/2. Closest answer: 0.3186449."
    },
    {
      "id": "ve-retired-solving-10677",
      "subject": "MATH",
      "topic": "Probability, Statistics and Data Analysis",
      "difficulty": "medium",
      "methodFamily": "sample-variance",
      "quizType": "SOLVING",
      "itemType": "FORMULA",
      "question": "Sample observations are 22, 29, 36, 43. Find sample variance. (Choose the closest value.)",
      "answer": "81.66667",
      "distractors": [
        "61.25",
        "49",
        "9.036961"
      ],
      "solution": "Sample mean m = (22 + 29 + 36 + 43)/4. Sample variance s² = [(22−m)² + (29−m)² + (36−m)² + (43−m)²]/(4−1). Use n−1, not n. Closest answer: 81.66667."
    },
    {
      "id": "ve-retired-solving-10678",
      "subject": "MATH",
      "topic": "Algebra and Complex Numbers",
      "difficulty": "easy",
      "methodFamily": "geometric-sum",
      "quizType": "SOLVING",
      "itemType": "FORMULA",
      "question": "A geometric progression begins at 22, ratio 1.48, 8 terms. Find sum. (Choose the closest value.)",
      "answer": "1009.222",
      "distractors": [
        "176",
        "342.1801",
        "484.4265"
      ],
      "solution": "Geometric sum Sn = a(rⁿ−1)/(r−1) = 22(1.48^8−1)/(1.48−1). Closest answer: 1009.222."
    },
    {
      "id": "ve-retired-solving-10679",
      "subject": "MATH",
      "topic": "Analytic Geometry",
      "difficulty": "easy",
      "methodFamily": "point-line-distance",
      "quizType": "SOLVING",
      "itemType": "FORMULA",
      "question": "Find perpendicular distance from (21, 22) to line 3x+4y−23=0. (Choose the closest value.)",
      "answer": "25.6",
      "distractors": [
        "4",
        "34.8",
        "18.28571"
      ],
      "solution": "For Ax+By+C=0, d = |Ax₀+By₀+C|/√(A²+B²) = |3 × 21 + 4 × 22 − 23|/√(3² + 4²). Closest answer: 25.6."
    },
    {
      "id": "ve-retired-solving-10680",
      "subject": "MATH",
      "topic": "Trigonometry",
      "difficulty": "easy",
      "methodFamily": "cone-volume",
      "quizType": "SOLVING",
      "itemType": "FORMULA",
      "question": "Find volume of a right circular cone with radius 21 and height 24. (Choose the closest value.)",
      "answer": "11083.54 cubic units",
      "distractors": [
        "33250.62 cubic units",
        "527.7876 cubic units",
        "16625.31 cubic units"
      ],
      "solution": "Cone volume = πr²h/3 = π × 21² × 24/3 cubic units. Closest answer: 11083.54 cubic units."
    },
    {
      "id": "ve-retired-solving-10681",
      "subject": "MATH",
      "topic": "Algebra and Complex Numbers",
      "difficulty": "medium",
      "methodFamily": "linear-system",
      "quizType": "SOLVING",
      "itemType": "FORMULA",
      "question": "Solve 3x+2y=116 and x−y=-3. Find x. (Choose the closest value.)",
      "answer": "22",
      "distractors": [
        "25",
        "38.66667",
        "47"
      ],
      "solution": "Let c be the signed right side of x − y = c. Then y = x − c; 3x + 2(x − c) = 116. Therefore x = (116 + 2 × c)/(3 + 2), with c = -3. Closest answer: 22."
    },
    {
      "id": "ve-retired-solving-10682",
      "subject": "MATH",
      "topic": "Engineering Mathematics for EE",
      "difficulty": "easy",
      "methodFamily": "determinant",
      "quizType": "SOLVING",
      "itemType": "FORMULA",
      "question": "Calculate the determinant of matrix [23, 22; 1, 24]. (Choose the closest value.)",
      "answer": "530",
      "distractors": [
        "-530",
        "574",
        "552"
      ],
      "solution": "det = ad − bc = 23 × 24 − 22 × 1. Closest answer: 530."
    },
    {
      "id": "ve-retired-solving-10683",
      "subject": "MATH",
      "topic": "Engineering Mathematics for EE",
      "difficulty": "medium",
      "methodFamily": "eigenvalue",
      "quizType": "SOLVING",
      "itemType": "FORMULA",
      "question": "Find the larger eigenvalue of the symmetric matrix [24, 1; 1, 26]. (Choose the closest value.)",
      "answer": "26.41421",
      "distractors": [
        "26",
        "23.58579",
        "50"
      ],
      "solution": "For a symmetric matrix [a,b;b,d], λmax = (a+d)/2 + √(((a−d)/2)²+b²) = (24 + 26)/2 + √(((24 − 26)/2)² + 1²). Closest answer: 26.41421."
    },
    {
      "id": "ve-retired-solving-10684",
      "subject": "MATH",
      "topic": "Calculus 1 — Differential",
      "difficulty": "medium",
      "methodFamily": "derivative",
      "quizType": "SOLVING",
      "itemType": "FORMULA",
      "question": "For f(x)=22x³−23x²+5x evaluate f′(2). (Choose the closest value.)",
      "answer": "177",
      "distractors": [
        "47",
        "361",
        "218"
      ],
      "solution": "Differentiate: f′(x) = 3 × 22 × x² − 2 × 23 × x + 5. At x = 2, f′ = 3 × 22 × 2² − 2 × 23 × 2 + 5. Closest answer: 177."
    },
    {
      "id": "ve-retired-solving-10685",
      "subject": "MATH",
      "topic": "Calculus 2 — Integral",
      "difficulty": "medium",
      "methodFamily": "definite-integral",
      "quizType": "SOLVING",
      "itemType": "FORMULA",
      "question": "Evaluate the integral of 22x²+23x from x=0 to x=4. (Choose the closest value.)",
      "answer": "653.3333",
      "distractors": [
        "268",
        "1776",
        "285.3333"
      ],
      "solution": "Antiderivative = 22 x³/3 + 23 x²/2; evaluate from 0 to 4: 22(4³ − 0³)/3 + 23(4² − 0²)/2. Closest answer: 653.3333."
    },
    {
      "id": "ve-retired-solving-10686",
      "subject": "MATH",
      "topic": "Differential Equations",
      "difficulty": "medium",
      "methodFamily": "ode-exponential",
      "quizType": "SOLVING",
      "itemType": "FORMULA",
      "question": "Given dy/dt=−0.5y and y(0)=40, find y(4). (Choose the closest value.)",
      "answer": "5.413411",
      "distractors": [
        "13.33333",
        "295.5622",
        "24.26123"
      ],
      "solution": "Separate variables: y(t) = y(0) exp(−at). With y(0) = 40 and a = 0.5, y(4) = 40 exp(−0.5 × 4). Closest answer: 5.413411."
    },
    {
      "id": "ve-retired-solving-10687",
      "subject": "MATH",
      "topic": "Differential Equations",
      "difficulty": "easy",
      "methodFamily": "laplace",
      "quizType": "SOLVING",
      "itemType": "FORMULA",
      "question": "For f(t)=22e^(−23t), evaluate its Laplace transform at s=1. (Choose the closest value.)",
      "answer": "0.9166667",
      "distractors": [
        "0.03819444",
        "-1",
        "0.9565217"
      ],
      "solution": "L{a exp(−bt)} = a/(s+b), valid for s > −b; at the given s, 22/(1 + 23). Closest answer: 0.9166667."
    },
    {
      "id": "ve-retired-solving-10688",
      "subject": "MATH",
      "topic": "Algebra and Complex Numbers",
      "difficulty": "medium",
      "methodFamily": "complex-division",
      "quizType": "SOLVING",
      "itemType": "FORMULA",
      "question": "Find the real part of (22+j23)/(1+j4). (Choose the closest value.)",
      "answer": "6.705882",
      "distractors": [
        "-3.823529",
        "-4.117647",
        "22"
      ],
      "solution": "Multiply numerator and denominator by the conjugate of the denominator. Real part = (ac + bd)/(c²+d²) = (22 × 1 + 23 × 4)/(1² + 4²). Closest answer: 6.705882."
    },
    {
      "id": "ve-retired-solving-10689",
      "subject": "MATH",
      "topic": "Trigonometry",
      "difficulty": "medium",
      "methodFamily": "cross-product",
      "quizType": "SOLVING",
      "itemType": "FORMULA",
      "question": "Find the magnitude of the cross product of (22, 23, 0) and (0, 1, 2). (Choose the closest value.)",
      "answer": "67.34983",
      "distractors": [
        "68",
        "22",
        "71.16881"
      ],
      "solution": "A×B = (Ay Bz − Az By, Az Bx − Ax Bz, Ax By − Ay Bx). Here |A×B| = √[(23 × 2 − 0 × 1)² + (0 × 0 − 22 × 2)² + (22 × 1 − 23 × 0)²]. Closest answer: 67.34983."
    },
    {
      "id": "ve-retired-solving-10690",
      "subject": "MATH",
      "topic": "Trigonometry",
      "difficulty": "medium",
      "methodFamily": "cosine-law",
      "quizType": "SOLVING",
      "itemType": "FORMULA",
      "question": "Two triangle sides are 35 and 40; included angle 55°. Find opposite side. (Choose the closest value.)",
      "answer": "34.91398",
      "distractors": [
        "66.56586",
        "53.15073",
        "75"
      ],
      "solution": "Law of cosines: c = √(a²+b²−2ab cos θ) = √(35² + 40² − 2 × 35 × 40 × cos(55°)). Closest answer: 34.91398."
    },
    {
      "subject": "MATH",
      "topic": "Algebra and Complex Numbers",
      "quizType": "THEORY",
      "itemType": "THEORY",
      "difficulty": "easy",
      "methodFamily": "theory-MATH-coefficient",
      "learningStage": 1,
      "id": "ve-foundation-theory-math-1",
      "question": "Which term describes a numerical or symbolic multiplier of a term?",
      "answer": "coefficient",
      "distractors": [
        "constant term",
        "root",
        "complex conjugate"
      ],
      "solution": "coefficient: a numerical or symbolic multiplier of a term."
    },
    {
      "subject": "MATH",
      "topic": "Algebra and Complex Numbers",
      "quizType": "THEORY",
      "itemType": "THEORY",
      "difficulty": "easy",
      "methodFamily": "theory-MATH-coefficient",
      "learningStage": 2,
      "id": "ve-foundation-theory-math-2",
      "question": "Which description best defines coefficient?",
      "answer": "a numerical or symbolic multiplier of a term",
      "distractors": [
        "a polynomial term independent of the variable",
        "an input for which a function equals zero",
        "the complex number obtained by reversing the imaginary part's sign"
      ],
      "solution": "coefficient: a numerical or symbolic multiplier of a term."
    },
    {
      "subject": "MATH",
      "topic": "Algebra and Complex Numbers",
      "quizType": "THEORY",
      "itemType": "THEORY",
      "difficulty": "easy",
      "methodFamily": "theory-MATH-constant-term",
      "learningStage": 1,
      "id": "ve-foundation-theory-math-3",
      "question": "Which term describes a polynomial term independent of the variable?",
      "answer": "constant term",
      "distractors": [
        "degree",
        "factor",
        "modulus"
      ],
      "solution": "constant term: a polynomial term independent of the variable."
    },
    {
      "subject": "MATH",
      "topic": "Algebra and Complex Numbers",
      "quizType": "THEORY",
      "itemType": "THEORY",
      "difficulty": "easy",
      "methodFamily": "theory-MATH-constant-term",
      "learningStage": 2,
      "id": "ve-foundation-theory-math-4",
      "question": "Which description best defines constant term?",
      "answer": "a polynomial term independent of the variable",
      "distractors": [
        "the highest exponent with nonzero coefficient in a nonzero polynomial",
        "an expression multiplied with another to form a product",
        "the distance of a complex number from the origin"
      ],
      "solution": "constant term: a polynomial term independent of the variable."
    },
    {
      "subject": "MATH",
      "topic": "Algebra and Complex Numbers",
      "quizType": "THEORY",
      "itemType": "THEORY",
      "difficulty": "easy",
      "methodFamily": "theory-MATH-degree",
      "learningStage": 1,
      "id": "ve-foundation-theory-math-5",
      "question": "Which term describes the highest exponent with nonzero coefficient in a nonzero polynomial?",
      "answer": "degree",
      "distractors": [
        "root",
        "reciprocal",
        "argument"
      ],
      "solution": "degree: the highest exponent with nonzero coefficient in a nonzero polynomial."
    },
    {
      "subject": "MATH",
      "topic": "Algebra and Complex Numbers",
      "quizType": "THEORY",
      "itemType": "THEORY",
      "difficulty": "easy",
      "methodFamily": "theory-MATH-degree",
      "learningStage": 2,
      "id": "ve-foundation-theory-math-6",
      "question": "Which description best defines degree?",
      "answer": "the highest exponent with nonzero coefficient in a nonzero polynomial",
      "distractors": [
        "an input for which a function equals zero",
        "the multiplicative inverse of a nonzero number",
        "an angular coordinate of a nonzero complex number"
      ],
      "solution": "degree: the highest exponent with nonzero coefficient in a nonzero polynomial."
    },
    {
      "subject": "MATH",
      "topic": "Algebra and Complex Numbers",
      "quizType": "THEORY",
      "itemType": "THEORY",
      "difficulty": "easy",
      "methodFamily": "theory-MATH-root",
      "learningStage": 1,
      "id": "ve-foundation-theory-math-7",
      "question": "Which term describes an input for which a function equals zero?",
      "answer": "root",
      "distractors": [
        "factor",
        "complex conjugate",
        "real part"
      ],
      "solution": "root: an input for which a function equals zero."
    },
    {
      "subject": "MATH",
      "topic": "Algebra and Complex Numbers",
      "quizType": "THEORY",
      "itemType": "THEORY",
      "difficulty": "easy",
      "methodFamily": "theory-MATH-root",
      "learningStage": 2,
      "id": "ve-foundation-theory-math-8",
      "question": "Which description best defines root?",
      "answer": "an input for which a function equals zero",
      "distractors": [
        "an expression multiplied with another to form a product",
        "the complex number obtained by reversing the imaginary part's sign",
        "the coefficient on the real axis in a rectangular complex number"
      ],
      "solution": "root: an input for which a function equals zero."
    },
    {
      "subject": "MATH",
      "topic": "Algebra and Complex Numbers",
      "quizType": "THEORY",
      "itemType": "THEORY",
      "difficulty": "easy",
      "methodFamily": "theory-MATH-factor",
      "learningStage": 1,
      "id": "ve-foundation-theory-math-9",
      "question": "Which term describes an expression multiplied with another to form a product?",
      "answer": "factor",
      "distractors": [
        "reciprocal",
        "modulus",
        "coefficient"
      ],
      "solution": "factor: an expression multiplied with another to form a product."
    },
    {
      "subject": "MATH",
      "topic": "Algebra and Complex Numbers",
      "quizType": "THEORY",
      "itemType": "THEORY",
      "difficulty": "easy",
      "methodFamily": "theory-MATH-factor",
      "learningStage": 2,
      "id": "ve-foundation-theory-math-10",
      "question": "Which description best defines factor?",
      "answer": "an expression multiplied with another to form a product",
      "distractors": [
        "the multiplicative inverse of a nonzero number",
        "the distance of a complex number from the origin",
        "a numerical or symbolic multiplier of a term"
      ],
      "solution": "factor: an expression multiplied with another to form a product."
    },
    {
      "subject": "MATH",
      "topic": "Algebra and Complex Numbers",
      "quizType": "THEORY",
      "itemType": "THEORY",
      "difficulty": "easy",
      "methodFamily": "theory-MATH-reciprocal",
      "learningStage": 1,
      "id": "ve-foundation-theory-math-11",
      "question": "Which term describes the multiplicative inverse of a nonzero number?",
      "answer": "reciprocal",
      "distractors": [
        "complex conjugate",
        "argument",
        "constant term"
      ],
      "solution": "reciprocal: the multiplicative inverse of a nonzero number."
    },
    {
      "subject": "MATH",
      "topic": "Algebra and Complex Numbers",
      "quizType": "THEORY",
      "itemType": "THEORY",
      "difficulty": "easy",
      "methodFamily": "theory-MATH-reciprocal",
      "learningStage": 2,
      "id": "ve-foundation-theory-math-12",
      "question": "Which description best defines reciprocal?",
      "answer": "the multiplicative inverse of a nonzero number",
      "distractors": [
        "the complex number obtained by reversing the imaginary part's sign",
        "an angular coordinate of a nonzero complex number",
        "a polynomial term independent of the variable"
      ],
      "solution": "reciprocal: the multiplicative inverse of a nonzero number."
    },
    {
      "subject": "MATH",
      "topic": "Algebra and Complex Numbers",
      "quizType": "THEORY",
      "itemType": "THEORY",
      "difficulty": "easy",
      "methodFamily": "theory-MATH-complex-conjugate",
      "learningStage": 1,
      "id": "ve-foundation-theory-math-13",
      "question": "Which term describes the complex number obtained by reversing the imaginary part's sign?",
      "answer": "complex conjugate",
      "distractors": [
        "modulus",
        "real part",
        "degree"
      ],
      "solution": "complex conjugate: the complex number obtained by reversing the imaginary part's sign."
    },
    {
      "subject": "MATH",
      "topic": "Algebra and Complex Numbers",
      "quizType": "THEORY",
      "itemType": "THEORY",
      "difficulty": "easy",
      "methodFamily": "theory-MATH-complex-conjugate",
      "learningStage": 2,
      "id": "ve-foundation-theory-math-14",
      "question": "Which description best defines complex conjugate?",
      "answer": "the complex number obtained by reversing the imaginary part's sign",
      "distractors": [
        "the distance of a complex number from the origin",
        "the coefficient on the real axis in a rectangular complex number",
        "the highest exponent with nonzero coefficient in a nonzero polynomial"
      ],
      "solution": "complex conjugate: the complex number obtained by reversing the imaginary part's sign."
    },
    {
      "subject": "MATH",
      "topic": "Algebra and Complex Numbers",
      "quizType": "THEORY",
      "itemType": "THEORY",
      "difficulty": "easy",
      "methodFamily": "theory-MATH-modulus",
      "learningStage": 1,
      "id": "ve-foundation-theory-math-15",
      "question": "Which term describes the distance of a complex number from the origin?",
      "answer": "modulus",
      "distractors": [
        "argument",
        "coefficient",
        "root"
      ],
      "solution": "modulus: the distance of a complex number from the origin."
    },
    {
      "subject": "MATH",
      "topic": "Algebra and Complex Numbers",
      "quizType": "THEORY",
      "itemType": "THEORY",
      "difficulty": "easy",
      "methodFamily": "theory-MATH-modulus",
      "learningStage": 2,
      "id": "ve-foundation-theory-math-16",
      "question": "Which description best defines modulus?",
      "answer": "the distance of a complex number from the origin",
      "distractors": [
        "an angular coordinate of a nonzero complex number",
        "a numerical or symbolic multiplier of a term",
        "an input for which a function equals zero"
      ],
      "solution": "modulus: the distance of a complex number from the origin."
    },
    {
      "subject": "MATH",
      "topic": "Algebra and Complex Numbers",
      "quizType": "THEORY",
      "itemType": "THEORY",
      "difficulty": "easy",
      "methodFamily": "theory-MATH-argument",
      "learningStage": 1,
      "id": "ve-foundation-theory-math-17",
      "question": "Which term describes an angular coordinate of a nonzero complex number?",
      "answer": "argument",
      "distractors": [
        "real part",
        "constant term",
        "factor"
      ],
      "solution": "argument: an angular coordinate of a nonzero complex number."
    },
    {
      "subject": "MATH",
      "topic": "Algebra and Complex Numbers",
      "quizType": "THEORY",
      "itemType": "THEORY",
      "difficulty": "easy",
      "methodFamily": "theory-MATH-argument",
      "learningStage": 2,
      "id": "ve-foundation-theory-math-18",
      "question": "Which description best defines argument?",
      "answer": "an angular coordinate of a nonzero complex number",
      "distractors": [
        "the coefficient on the real axis in a rectangular complex number",
        "a polynomial term independent of the variable",
        "an expression multiplied with another to form a product"
      ],
      "solution": "argument: an angular coordinate of a nonzero complex number."
    },
    {
      "subject": "MATH",
      "topic": "Algebra and Complex Numbers",
      "quizType": "THEORY",
      "itemType": "THEORY",
      "difficulty": "easy",
      "methodFamily": "theory-MATH-real-part",
      "learningStage": 1,
      "id": "ve-foundation-theory-math-19",
      "question": "Which term describes the coefficient on the real axis in a rectangular complex number?",
      "answer": "real part",
      "distractors": [
        "coefficient",
        "degree",
        "reciprocal"
      ],
      "solution": "real part: the coefficient on the real axis in a rectangular complex number."
    },
    {
      "subject": "MATH",
      "topic": "Algebra and Complex Numbers",
      "quizType": "THEORY",
      "itemType": "THEORY",
      "difficulty": "easy",
      "methodFamily": "theory-MATH-real-part",
      "learningStage": 2,
      "id": "ve-foundation-theory-math-20",
      "question": "Which description best defines real part?",
      "answer": "the coefficient on the real axis in a rectangular complex number",
      "distractors": [
        "a numerical or symbolic multiplier of a term",
        "the highest exponent with nonzero coefficient in a nonzero polynomial",
        "the multiplicative inverse of a nonzero number"
      ],
      "solution": "real part: the coefficient on the real axis in a rectangular complex number."
    },
    {
      "subject": "MATH",
      "topic": "Trigonometry",
      "quizType": "THEORY",
      "itemType": "THEORY",
      "difficulty": "easy",
      "methodFamily": "theory-MATH-sine",
      "learningStage": 1,
      "id": "ve-foundation-theory-math-21",
      "question": "Which term describes opposite leg divided by hypotenuse for an acute angle?",
      "answer": "sine",
      "distractors": [
        "cosine",
        "cotangent",
        "radian"
      ],
      "solution": "sine: opposite leg divided by hypotenuse for an acute angle."
    },
    {
      "subject": "MATH",
      "topic": "Trigonometry",
      "quizType": "THEORY",
      "itemType": "THEORY",
      "difficulty": "easy",
      "methodFamily": "theory-MATH-sine",
      "learningStage": 2,
      "id": "ve-foundation-theory-math-22",
      "question": "Which description best defines sine?",
      "answer": "opposite leg divided by hypotenuse for an acute angle",
      "distractors": [
        "adjacent leg divided by hypotenuse for an acute angle",
        "adjacent leg divided by opposite leg for an acute angle",
        "angle subtended by an arc equal in length to the radius"
      ],
      "solution": "sine: opposite leg divided by hypotenuse for an acute angle."
    },
    {
      "subject": "MATH",
      "topic": "Trigonometry",
      "quizType": "THEORY",
      "itemType": "THEORY",
      "difficulty": "easy",
      "methodFamily": "theory-MATH-cosine",
      "learningStage": 1,
      "id": "ve-foundation-theory-math-23",
      "question": "Which term describes adjacent leg divided by hypotenuse for an acute angle?",
      "answer": "cosine",
      "distractors": [
        "tangent",
        "secant",
        "period"
      ],
      "solution": "cosine: adjacent leg divided by hypotenuse for an acute angle."
    },
    {
      "subject": "MATH",
      "topic": "Trigonometry",
      "quizType": "THEORY",
      "itemType": "THEORY",
      "difficulty": "easy",
      "methodFamily": "theory-MATH-cosine",
      "learningStage": 2,
      "id": "ve-foundation-theory-math-24",
      "question": "Which description best defines cosine?",
      "answer": "adjacent leg divided by hypotenuse for an acute angle",
      "distractors": [
        "opposite leg divided by adjacent leg for an acute angle",
        "hypotenuse divided by adjacent leg for an acute angle",
        "smallest positive shift reproducing a nonconstant periodic function when such a minimum exists"
      ],
      "solution": "cosine: adjacent leg divided by hypotenuse for an acute angle."
    },
    {
      "subject": "MATH",
      "topic": "Trigonometry",
      "quizType": "THEORY",
      "itemType": "THEORY",
      "difficulty": "easy",
      "methodFamily": "theory-MATH-tangent",
      "learningStage": 1,
      "id": "ve-foundation-theory-math-25",
      "question": "Which term describes opposite leg divided by adjacent leg for an acute angle?",
      "answer": "tangent",
      "distractors": [
        "cotangent",
        "cosecant",
        "amplitude"
      ],
      "solution": "tangent: opposite leg divided by adjacent leg for an acute angle."
    },
    {
      "subject": "MATH",
      "topic": "Trigonometry",
      "quizType": "THEORY",
      "itemType": "THEORY",
      "difficulty": "easy",
      "methodFamily": "theory-MATH-tangent",
      "learningStage": 2,
      "id": "ve-foundation-theory-math-26",
      "question": "Which description best defines tangent?",
      "answer": "opposite leg divided by adjacent leg for an acute angle",
      "distractors": [
        "adjacent leg divided by opposite leg for an acute angle",
        "hypotenuse divided by opposite leg for an acute angle",
        "maximum displacement from the midline of a sinusoid"
      ],
      "solution": "tangent: opposite leg divided by adjacent leg for an acute angle."
    },
    {
      "subject": "MATH",
      "topic": "Trigonometry",
      "quizType": "THEORY",
      "itemType": "THEORY",
      "difficulty": "easy",
      "methodFamily": "theory-MATH-cotangent",
      "learningStage": 1,
      "id": "ve-foundation-theory-math-27",
      "question": "Which term describes adjacent leg divided by opposite leg for an acute angle?",
      "answer": "cotangent",
      "distractors": [
        "secant",
        "radian",
        "phase shift"
      ],
      "solution": "cotangent: adjacent leg divided by opposite leg for an acute angle."
    },
    {
      "subject": "MATH",
      "topic": "Trigonometry",
      "quizType": "THEORY",
      "itemType": "THEORY",
      "difficulty": "easy",
      "methodFamily": "theory-MATH-cotangent",
      "learningStage": 2,
      "id": "ve-foundation-theory-math-28",
      "question": "Which description best defines cotangent?",
      "answer": "adjacent leg divided by opposite leg for an acute angle",
      "distractors": [
        "hypotenuse divided by adjacent leg for an acute angle",
        "angle subtended by an arc equal in length to the radius",
        "horizontal displacement of a sinusoid relative to its reference form"
      ],
      "solution": "cotangent: adjacent leg divided by opposite leg for an acute angle."
    },
    {
      "subject": "MATH",
      "topic": "Trigonometry",
      "quizType": "THEORY",
      "itemType": "THEORY",
      "difficulty": "easy",
      "methodFamily": "theory-MATH-secant",
      "learningStage": 1,
      "id": "ve-foundation-theory-math-29",
      "question": "Which term describes hypotenuse divided by adjacent leg for an acute angle?",
      "answer": "secant",
      "distractors": [
        "cosecant",
        "period",
        "sine"
      ],
      "solution": "secant: hypotenuse divided by adjacent leg for an acute angle."
    },
    {
      "subject": "MATH",
      "topic": "Trigonometry",
      "quizType": "THEORY",
      "itemType": "THEORY",
      "difficulty": "easy",
      "methodFamily": "theory-MATH-secant",
      "learningStage": 2,
      "id": "ve-foundation-theory-math-30",
      "question": "Which description best defines secant?",
      "answer": "hypotenuse divided by adjacent leg for an acute angle",
      "distractors": [
        "hypotenuse divided by opposite leg for an acute angle",
        "smallest positive shift reproducing a nonconstant periodic function when such a minimum exists",
        "opposite leg divided by hypotenuse for an acute angle"
      ],
      "solution": "secant: hypotenuse divided by adjacent leg for an acute angle."
    },
    {
      "subject": "MATH",
      "topic": "Trigonometry",
      "quizType": "THEORY",
      "itemType": "THEORY",
      "difficulty": "easy",
      "methodFamily": "theory-MATH-cosecant",
      "learningStage": 1,
      "id": "ve-foundation-theory-math-31",
      "question": "Which term describes hypotenuse divided by opposite leg for an acute angle?",
      "answer": "cosecant",
      "distractors": [
        "radian",
        "amplitude",
        "cosine"
      ],
      "solution": "cosecant: hypotenuse divided by opposite leg for an acute angle."
    },
    {
      "subject": "MATH",
      "topic": "Trigonometry",
      "quizType": "THEORY",
      "itemType": "THEORY",
      "difficulty": "easy",
      "methodFamily": "theory-MATH-cosecant",
      "learningStage": 2,
      "id": "ve-foundation-theory-math-32",
      "question": "Which description best defines cosecant?",
      "answer": "hypotenuse divided by opposite leg for an acute angle",
      "distractors": [
        "angle subtended by an arc equal in length to the radius",
        "maximum displacement from the midline of a sinusoid",
        "adjacent leg divided by hypotenuse for an acute angle"
      ],
      "solution": "cosecant: hypotenuse divided by opposite leg for an acute angle."
    },
    {
      "subject": "MATH",
      "topic": "Trigonometry",
      "quizType": "THEORY",
      "itemType": "THEORY",
      "difficulty": "easy",
      "methodFamily": "theory-MATH-radian",
      "learningStage": 1,
      "id": "ve-foundation-theory-math-33",
      "question": "Which term describes angle subtended by an arc equal in length to the radius?",
      "answer": "radian",
      "distractors": [
        "period",
        "phase shift",
        "tangent"
      ],
      "solution": "radian: angle subtended by an arc equal in length to the radius."
    },
    {
      "subject": "MATH",
      "topic": "Trigonometry",
      "quizType": "THEORY",
      "itemType": "THEORY",
      "difficulty": "easy",
      "methodFamily": "theory-MATH-radian",
      "learningStage": 2,
      "id": "ve-foundation-theory-math-34",
      "question": "Which description best defines radian?",
      "answer": "angle subtended by an arc equal in length to the radius",
      "distractors": [
        "smallest positive shift reproducing a nonconstant periodic function when such a minimum exists",
        "horizontal displacement of a sinusoid relative to its reference form",
        "opposite leg divided by adjacent leg for an acute angle"
      ],
      "solution": "radian: angle subtended by an arc equal in length to the radius."
    },
    {
      "subject": "MATH",
      "topic": "Trigonometry",
      "quizType": "THEORY",
      "itemType": "THEORY",
      "difficulty": "easy",
      "methodFamily": "theory-MATH-period",
      "learningStage": 1,
      "id": "ve-foundation-theory-math-35",
      "question": "Which term describes smallest positive shift reproducing a nonconstant periodic function when such a minimum exists?",
      "answer": "period",
      "distractors": [
        "amplitude",
        "sine",
        "cotangent"
      ],
      "solution": "period: smallest positive shift reproducing a nonconstant periodic function when such a minimum exists."
    },
    {
      "subject": "MATH",
      "topic": "Trigonometry",
      "quizType": "THEORY",
      "itemType": "THEORY",
      "difficulty": "easy",
      "methodFamily": "theory-MATH-period",
      "learningStage": 2,
      "id": "ve-foundation-theory-math-36",
      "question": "Which description best defines period?",
      "answer": "smallest positive shift reproducing a nonconstant periodic function when such a minimum exists",
      "distractors": [
        "maximum displacement from the midline of a sinusoid",
        "opposite leg divided by hypotenuse for an acute angle",
        "adjacent leg divided by opposite leg for an acute angle"
      ],
      "solution": "period: smallest positive shift reproducing a nonconstant periodic function when such a minimum exists."
    },
    {
      "subject": "MATH",
      "topic": "Trigonometry",
      "quizType": "THEORY",
      "itemType": "THEORY",
      "difficulty": "easy",
      "methodFamily": "theory-MATH-amplitude",
      "learningStage": 1,
      "id": "ve-foundation-theory-math-37",
      "question": "Which term describes maximum displacement from the midline of a sinusoid?",
      "answer": "amplitude",
      "distractors": [
        "phase shift",
        "cosine",
        "secant"
      ],
      "solution": "amplitude: maximum displacement from the midline of a sinusoid."
    },
    {
      "subject": "MATH",
      "topic": "Trigonometry",
      "quizType": "THEORY",
      "itemType": "THEORY",
      "difficulty": "easy",
      "methodFamily": "theory-MATH-amplitude",
      "learningStage": 2,
      "id": "ve-foundation-theory-math-38",
      "question": "Which description best defines amplitude?",
      "answer": "maximum displacement from the midline of a sinusoid",
      "distractors": [
        "horizontal displacement of a sinusoid relative to its reference form",
        "adjacent leg divided by hypotenuse for an acute angle",
        "hypotenuse divided by adjacent leg for an acute angle"
      ],
      "solution": "amplitude: maximum displacement from the midline of a sinusoid."
    },
    {
      "subject": "MATH",
      "topic": "Trigonometry",
      "quizType": "THEORY",
      "itemType": "THEORY",
      "difficulty": "easy",
      "methodFamily": "theory-MATH-phase-shift",
      "learningStage": 1,
      "id": "ve-foundation-theory-math-39",
      "question": "Which term describes horizontal displacement of a sinusoid relative to its reference form?",
      "answer": "phase shift",
      "distractors": [
        "sine",
        "tangent",
        "cosecant"
      ],
      "solution": "phase shift: horizontal displacement of a sinusoid relative to its reference form."
    },
    {
      "subject": "MATH",
      "topic": "Trigonometry",
      "quizType": "THEORY",
      "itemType": "THEORY",
      "difficulty": "easy",
      "methodFamily": "theory-MATH-phase-shift",
      "learningStage": 2,
      "id": "ve-foundation-theory-math-40",
      "question": "Which description best defines phase shift?",
      "answer": "horizontal displacement of a sinusoid relative to its reference form",
      "distractors": [
        "opposite leg divided by hypotenuse for an acute angle",
        "opposite leg divided by adjacent leg for an acute angle",
        "hypotenuse divided by opposite leg for an acute angle"
      ],
      "solution": "phase shift: horizontal displacement of a sinusoid relative to its reference form."
    },
    {
      "subject": "MATH",
      "topic": "Analytic Geometry",
      "quizType": "THEORY",
      "itemType": "THEORY",
      "difficulty": "easy",
      "methodFamily": "theory-MATH-origin",
      "learningStage": 1,
      "id": "ve-foundation-theory-math-41",
      "question": "Which term describes the Cartesian point with both coordinates zero?",
      "answer": "origin",
      "distractors": [
        "abscissa",
        "slope",
        "diameter"
      ],
      "solution": "origin: the Cartesian point with both coordinates zero."
    },
    {
      "subject": "MATH",
      "topic": "Analytic Geometry",
      "quizType": "THEORY",
      "itemType": "THEORY",
      "difficulty": "easy",
      "methodFamily": "theory-MATH-origin",
      "learningStage": 2,
      "id": "ve-foundation-theory-math-42",
      "question": "Which description best defines origin?",
      "answer": "the Cartesian point with both coordinates zero",
      "distractors": [
        "the horizontal Cartesian coordinate",
        "vertical change divided by nonzero horizontal change along a straight line",
        "a chord through a circle's center"
      ],
      "solution": "origin: the Cartesian point with both coordinates zero."
    },
    {
      "subject": "MATH",
      "topic": "Analytic Geometry",
      "quizType": "THEORY",
      "itemType": "THEORY",
      "difficulty": "easy",
      "methodFamily": "theory-MATH-abscissa",
      "learningStage": 1,
      "id": "ve-foundation-theory-math-43",
      "question": "Which term describes the horizontal Cartesian coordinate?",
      "answer": "abscissa",
      "distractors": [
        "ordinate",
        "midpoint",
        "chord"
      ],
      "solution": "abscissa: the horizontal Cartesian coordinate."
    },
    {
      "subject": "MATH",
      "topic": "Analytic Geometry",
      "quizType": "THEORY",
      "itemType": "THEORY",
      "difficulty": "easy",
      "methodFamily": "theory-MATH-abscissa",
      "learningStage": 2,
      "id": "ve-foundation-theory-math-44",
      "question": "Which description best defines abscissa?",
      "answer": "the horizontal Cartesian coordinate",
      "distractors": [
        "the vertical Cartesian coordinate",
        "the point halfway between two given endpoints",
        "a segment joining two points of a circle"
      ],
      "solution": "abscissa: the horizontal Cartesian coordinate."
    },
    {
      "subject": "MATH",
      "topic": "Analytic Geometry",
      "quizType": "THEORY",
      "itemType": "THEORY",
      "difficulty": "easy",
      "methodFamily": "theory-MATH-ordinate",
      "learningStage": 1,
      "id": "ve-foundation-theory-math-45",
      "question": "Which term describes the vertical Cartesian coordinate?",
      "answer": "ordinate",
      "distractors": [
        "slope",
        "radius",
        "tangent line"
      ],
      "solution": "ordinate: the vertical Cartesian coordinate."
    },
    {
      "subject": "MATH",
      "topic": "Analytic Geometry",
      "quizType": "THEORY",
      "itemType": "THEORY",
      "difficulty": "easy",
      "methodFamily": "theory-MATH-ordinate",
      "learningStage": 2,
      "id": "ve-foundation-theory-math-46",
      "question": "Which description best defines ordinate?",
      "answer": "the vertical Cartesian coordinate",
      "distractors": [
        "vertical change divided by nonzero horizontal change along a straight line",
        "distance from a circle's center to its circumference",
        "a line touching a smooth curve in its local direction"
      ],
      "solution": "ordinate: the vertical Cartesian coordinate."
    },
    {
      "subject": "MATH",
      "topic": "Analytic Geometry",
      "quizType": "THEORY",
      "itemType": "THEORY",
      "difficulty": "easy",
      "methodFamily": "theory-MATH-slope",
      "learningStage": 1,
      "id": "ve-foundation-theory-math-47",
      "question": "Which term describes vertical change divided by nonzero horizontal change along a straight line?",
      "answer": "slope",
      "distractors": [
        "midpoint",
        "diameter",
        "secant line"
      ],
      "solution": "slope: vertical change divided by nonzero horizontal change along a straight line."
    },
    {
      "subject": "MATH",
      "topic": "Analytic Geometry",
      "quizType": "THEORY",
      "itemType": "THEORY",
      "difficulty": "easy",
      "methodFamily": "theory-MATH-slope",
      "learningStage": 2,
      "id": "ve-foundation-theory-math-48",
      "question": "Which description best defines slope?",
      "answer": "vertical change divided by nonzero horizontal change along a straight line",
      "distractors": [
        "the point halfway between two given endpoints",
        "a chord through a circle's center",
        "a line intersecting a circle at two distinct points"
      ],
      "solution": "slope: vertical change divided by nonzero horizontal change along a straight line."
    },
    {
      "subject": "MATH",
      "topic": "Analytic Geometry",
      "quizType": "THEORY",
      "itemType": "THEORY",
      "difficulty": "easy",
      "methodFamily": "theory-MATH-midpoint",
      "learningStage": 1,
      "id": "ve-foundation-theory-math-49",
      "question": "Which term describes the point halfway between two given endpoints?",
      "answer": "midpoint",
      "distractors": [
        "radius",
        "chord",
        "origin"
      ],
      "solution": "midpoint: the point halfway between two given endpoints."
    },
    {
      "subject": "MATH",
      "topic": "Analytic Geometry",
      "quizType": "THEORY",
      "itemType": "THEORY",
      "difficulty": "easy",
      "methodFamily": "theory-MATH-midpoint",
      "learningStage": 2,
      "id": "ve-foundation-theory-math-50",
      "question": "Which description best defines midpoint?",
      "answer": "the point halfway between two given endpoints",
      "distractors": [
        "distance from a circle's center to its circumference",
        "a segment joining two points of a circle",
        "the Cartesian point with both coordinates zero"
      ],
      "solution": "midpoint: the point halfway between two given endpoints."
    },
    {
      "subject": "MATH",
      "topic": "Analytic Geometry",
      "quizType": "THEORY",
      "itemType": "THEORY",
      "difficulty": "easy",
      "methodFamily": "theory-MATH-radius",
      "learningStage": 1,
      "id": "ve-foundation-theory-math-51",
      "question": "Which term describes distance from a circle's center to its circumference?",
      "answer": "radius",
      "distractors": [
        "diameter",
        "tangent line",
        "abscissa"
      ],
      "solution": "radius: distance from a circle's center to its circumference."
    },
    {
      "subject": "MATH",
      "topic": "Analytic Geometry",
      "quizType": "THEORY",
      "itemType": "THEORY",
      "difficulty": "easy",
      "methodFamily": "theory-MATH-radius",
      "learningStage": 2,
      "id": "ve-foundation-theory-math-52",
      "question": "Which description best defines radius?",
      "answer": "distance from a circle's center to its circumference",
      "distractors": [
        "a chord through a circle's center",
        "a line touching a smooth curve in its local direction",
        "the horizontal Cartesian coordinate"
      ],
      "solution": "radius: distance from a circle's center to its circumference."
    },
    {
      "subject": "MATH",
      "topic": "Analytic Geometry",
      "quizType": "THEORY",
      "itemType": "THEORY",
      "difficulty": "easy",
      "methodFamily": "theory-MATH-diameter",
      "learningStage": 1,
      "id": "ve-foundation-theory-math-53",
      "question": "Which term describes a chord through a circle's center?",
      "answer": "diameter",
      "distractors": [
        "chord",
        "secant line",
        "ordinate"
      ],
      "solution": "diameter: a chord through a circle's center."
    },
    {
      "subject": "MATH",
      "topic": "Analytic Geometry",
      "quizType": "THEORY",
      "itemType": "THEORY",
      "difficulty": "easy",
      "methodFamily": "theory-MATH-diameter",
      "learningStage": 2,
      "id": "ve-foundation-theory-math-54",
      "question": "Which description best defines diameter?",
      "answer": "a chord through a circle's center",
      "distractors": [
        "a segment joining two points of a circle",
        "a line intersecting a circle at two distinct points",
        "the vertical Cartesian coordinate"
      ],
      "solution": "diameter: a chord through a circle's center."
    },
    {
      "subject": "MATH",
      "topic": "Analytic Geometry",
      "quizType": "THEORY",
      "itemType": "THEORY",
      "difficulty": "easy",
      "methodFamily": "theory-MATH-chord",
      "learningStage": 1,
      "id": "ve-foundation-theory-math-55",
      "question": "Which term describes a segment joining two points of a circle?",
      "answer": "chord",
      "distractors": [
        "tangent line",
        "origin",
        "slope"
      ],
      "solution": "chord: a segment joining two points of a circle."
    },
    {
      "subject": "MATH",
      "topic": "Analytic Geometry",
      "quizType": "THEORY",
      "itemType": "THEORY",
      "difficulty": "easy",
      "methodFamily": "theory-MATH-chord",
      "learningStage": 2,
      "id": "ve-foundation-theory-math-56",
      "question": "Which description best defines chord?",
      "answer": "a segment joining two points of a circle",
      "distractors": [
        "a line touching a smooth curve in its local direction",
        "the Cartesian point with both coordinates zero",
        "vertical change divided by nonzero horizontal change along a straight line"
      ],
      "solution": "chord: a segment joining two points of a circle."
    },
    {
      "subject": "MATH",
      "topic": "Analytic Geometry",
      "quizType": "THEORY",
      "itemType": "THEORY",
      "difficulty": "easy",
      "methodFamily": "theory-MATH-tangent-line",
      "learningStage": 1,
      "id": "ve-foundation-theory-math-57",
      "question": "Which term describes a line touching a smooth curve in its local direction?",
      "answer": "tangent line",
      "distractors": [
        "secant line",
        "abscissa",
        "midpoint"
      ],
      "solution": "tangent line: a line touching a smooth curve in its local direction."
    },
    {
      "subject": "MATH",
      "topic": "Analytic Geometry",
      "quizType": "THEORY",
      "itemType": "THEORY",
      "difficulty": "easy",
      "methodFamily": "theory-MATH-tangent-line",
      "learningStage": 2,
      "id": "ve-foundation-theory-math-58",
      "question": "Which description best defines tangent line?",
      "answer": "a line touching a smooth curve in its local direction",
      "distractors": [
        "a line intersecting a circle at two distinct points",
        "the horizontal Cartesian coordinate",
        "the point halfway between two given endpoints"
      ],
      "solution": "tangent line: a line touching a smooth curve in its local direction."
    },
    {
      "subject": "MATH",
      "topic": "Analytic Geometry",
      "quizType": "THEORY",
      "itemType": "THEORY",
      "difficulty": "easy",
      "methodFamily": "theory-MATH-secant-line",
      "learningStage": 1,
      "id": "ve-foundation-theory-math-59",
      "question": "Which term describes a line intersecting a circle at two distinct points?",
      "answer": "secant line",
      "distractors": [
        "origin",
        "ordinate",
        "radius"
      ],
      "solution": "secant line: a line intersecting a circle at two distinct points."
    },
    {
      "subject": "MATH",
      "topic": "Analytic Geometry",
      "quizType": "THEORY",
      "itemType": "THEORY",
      "difficulty": "easy",
      "methodFamily": "theory-MATH-secant-line",
      "learningStage": 2,
      "id": "ve-foundation-theory-math-60",
      "question": "Which description best defines secant line?",
      "answer": "a line intersecting a circle at two distinct points",
      "distractors": [
        "the Cartesian point with both coordinates zero",
        "the vertical Cartesian coordinate",
        "distance from a circle's center to its circumference"
      ],
      "solution": "secant line: a line intersecting a circle at two distinct points."
    },
    {
      "subject": "MATH",
      "topic": "Calculus 1 — Differential",
      "quizType": "THEORY",
      "itemType": "THEORY",
      "difficulty": "easy",
      "methodFamily": "theory-MATH-derivative",
      "learningStage": 1,
      "id": "ve-foundation-theory-math-61",
      "question": "Which term describes instantaneous rate of change of a differentiable function?",
      "answer": "derivative",
      "distractors": [
        "limit",
        "stationary point",
        "concave upward"
      ],
      "solution": "derivative: instantaneous rate of change of a differentiable function."
    },
    {
      "subject": "MATH",
      "topic": "Calculus 1 — Differential",
      "quizType": "THEORY",
      "itemType": "THEORY",
      "difficulty": "easy",
      "methodFamily": "theory-MATH-derivative",
      "learningStage": 2,
      "id": "ve-foundation-theory-math-62",
      "question": "Which description best defines derivative?",
      "answer": "instantaneous rate of change of a differentiable function",
      "distractors": [
        "the value approached by a function near a specified input when the approach exists",
        "a point with zero first derivative",
        "a differentiable curve shape with nondecreasing slope"
      ],
      "solution": "derivative: instantaneous rate of change of a differentiable function."
    },
    {
      "subject": "MATH",
      "topic": "Calculus 1 — Differential",
      "quizType": "THEORY",
      "itemType": "THEORY",
      "difficulty": "easy",
      "methodFamily": "theory-MATH-limit",
      "learningStage": 1,
      "id": "ve-foundation-theory-math-63",
      "question": "Which term describes the value approached by a function near a specified input when the approach exists?",
      "answer": "limit",
      "distractors": [
        "continuity",
        "local maximum",
        "inflection point"
      ],
      "solution": "limit: the value approached by a function near a specified input when the approach exists."
    },
    {
      "subject": "MATH",
      "topic": "Calculus 1 — Differential",
      "quizType": "THEORY",
      "itemType": "THEORY",
      "difficulty": "easy",
      "methodFamily": "theory-MATH-limit",
      "learningStage": 2,
      "id": "ve-foundation-theory-math-64",
      "question": "Which description best defines limit?",
      "answer": "the value approached by a function near a specified input when the approach exists",
      "distractors": [
        "the property that the function value agrees with its limit at the point",
        "a function value no smaller than nearby values",
        "a point where a curve changes concavity"
      ],
      "solution": "limit: the value approached by a function near a specified input when the approach exists."
    },
    {
      "subject": "MATH",
      "topic": "Calculus 1 — Differential",
      "quizType": "THEORY",
      "itemType": "THEORY",
      "difficulty": "easy",
      "methodFamily": "theory-MATH-continuity",
      "learningStage": 1,
      "id": "ve-foundation-theory-math-65",
      "question": "Which term describes the property that the function value agrees with its limit at the point?",
      "answer": "continuity",
      "distractors": [
        "stationary point",
        "local minimum",
        "differential"
      ],
      "solution": "continuity: the property that the function value agrees with its limit at the point."
    },
    {
      "subject": "MATH",
      "topic": "Calculus 1 — Differential",
      "quizType": "THEORY",
      "itemType": "THEORY",
      "difficulty": "easy",
      "methodFamily": "theory-MATH-continuity",
      "learningStage": 2,
      "id": "ve-foundation-theory-math-66",
      "question": "Which description best defines continuity?",
      "answer": "the property that the function value agrees with its limit at the point",
      "distractors": [
        "a point with zero first derivative",
        "a function value no larger than nearby values",
        "the linearized change in output associated with an input increment"
      ],
      "solution": "continuity: the property that the function value agrees with its limit at the point."
    },
    {
      "subject": "MATH",
      "topic": "Calculus 1 — Differential",
      "quizType": "THEORY",
      "itemType": "THEORY",
      "difficulty": "easy",
      "methodFamily": "theory-MATH-stationary-point",
      "learningStage": 1,
      "id": "ve-foundation-theory-math-67",
      "question": "Which term describes a point with zero first derivative?",
      "answer": "stationary point",
      "distractors": [
        "local maximum",
        "concave upward",
        "chain rule"
      ],
      "solution": "stationary point: a point with zero first derivative."
    },
    {
      "subject": "MATH",
      "topic": "Calculus 1 — Differential",
      "quizType": "THEORY",
      "itemType": "THEORY",
      "difficulty": "easy",
      "methodFamily": "theory-MATH-stationary-point",
      "learningStage": 2,
      "id": "ve-foundation-theory-math-68",
      "question": "Which description best defines stationary point?",
      "answer": "a point with zero first derivative",
      "distractors": [
        "a function value no smaller than nearby values",
        "a differentiable curve shape with nondecreasing slope",
        "the differentiation rule for a composition of functions"
      ],
      "solution": "stationary point: a point with zero first derivative."
    },
    {
      "subject": "MATH",
      "topic": "Calculus 1 — Differential",
      "quizType": "THEORY",
      "itemType": "THEORY",
      "difficulty": "easy",
      "methodFamily": "theory-MATH-local-maximum",
      "learningStage": 1,
      "id": "ve-foundation-theory-math-69",
      "question": "Which term describes a function value no smaller than nearby values?",
      "answer": "local maximum",
      "distractors": [
        "local minimum",
        "inflection point",
        "derivative"
      ],
      "solution": "local maximum: a function value no smaller than nearby values."
    },
    {
      "subject": "MATH",
      "topic": "Calculus 1 — Differential",
      "quizType": "THEORY",
      "itemType": "THEORY",
      "difficulty": "easy",
      "methodFamily": "theory-MATH-local-maximum",
      "learningStage": 2,
      "id": "ve-foundation-theory-math-70",
      "question": "Which description best defines local maximum?",
      "answer": "a function value no smaller than nearby values",
      "distractors": [
        "a function value no larger than nearby values",
        "a point where a curve changes concavity",
        "instantaneous rate of change of a differentiable function"
      ],
      "solution": "local maximum: a function value no smaller than nearby values."
    },
    {
      "subject": "MATH",
      "topic": "Calculus 1 — Differential",
      "quizType": "THEORY",
      "itemType": "THEORY",
      "difficulty": "easy",
      "methodFamily": "theory-MATH-local-minimum",
      "learningStage": 1,
      "id": "ve-foundation-theory-math-71",
      "question": "Which term describes a function value no larger than nearby values?",
      "answer": "local minimum",
      "distractors": [
        "concave upward",
        "differential",
        "limit"
      ],
      "solution": "local minimum: a function value no larger than nearby values."
    },
    {
      "subject": "MATH",
      "topic": "Calculus 1 — Differential",
      "quizType": "THEORY",
      "itemType": "THEORY",
      "difficulty": "easy",
      "methodFamily": "theory-MATH-local-minimum",
      "learningStage": 2,
      "id": "ve-foundation-theory-math-72",
      "question": "Which description best defines local minimum?",
      "answer": "a function value no larger than nearby values",
      "distractors": [
        "a differentiable curve shape with nondecreasing slope",
        "the linearized change in output associated with an input increment",
        "the value approached by a function near a specified input when the approach exists"
      ],
      "solution": "local minimum: a function value no larger than nearby values."
    },
    {
      "subject": "MATH",
      "topic": "Calculus 1 — Differential",
      "quizType": "THEORY",
      "itemType": "THEORY",
      "difficulty": "easy",
      "methodFamily": "theory-MATH-concave-upward",
      "learningStage": 1,
      "id": "ve-foundation-theory-math-73",
      "question": "Which term describes a differentiable curve shape with nondecreasing slope?",
      "answer": "concave upward",
      "distractors": [
        "inflection point",
        "chain rule",
        "continuity"
      ],
      "solution": "concave upward: a differentiable curve shape with nondecreasing slope."
    },
    {
      "subject": "MATH",
      "topic": "Calculus 1 — Differential",
      "quizType": "THEORY",
      "itemType": "THEORY",
      "difficulty": "easy",
      "methodFamily": "theory-MATH-concave-upward",
      "learningStage": 2,
      "id": "ve-foundation-theory-math-74",
      "question": "Which description best defines concave upward?",
      "answer": "a differentiable curve shape with nondecreasing slope",
      "distractors": [
        "a point where a curve changes concavity",
        "the differentiation rule for a composition of functions",
        "the property that the function value agrees with its limit at the point"
      ],
      "solution": "concave upward: a differentiable curve shape with nondecreasing slope."
    },
    {
      "subject": "MATH",
      "topic": "Calculus 1 — Differential",
      "quizType": "THEORY",
      "itemType": "THEORY",
      "difficulty": "easy",
      "methodFamily": "theory-MATH-inflection-point",
      "learningStage": 1,
      "id": "ve-foundation-theory-math-75",
      "question": "Which term describes a point where a curve changes concavity?",
      "answer": "inflection point",
      "distractors": [
        "differential",
        "derivative",
        "stationary point"
      ],
      "solution": "inflection point: a point where a curve changes concavity."
    },
    {
      "subject": "MATH",
      "topic": "Calculus 1 — Differential",
      "quizType": "THEORY",
      "itemType": "THEORY",
      "difficulty": "easy",
      "methodFamily": "theory-MATH-inflection-point",
      "learningStage": 2,
      "id": "ve-foundation-theory-math-76",
      "question": "Which description best defines inflection point?",
      "answer": "a point where a curve changes concavity",
      "distractors": [
        "the linearized change in output associated with an input increment",
        "instantaneous rate of change of a differentiable function",
        "a point with zero first derivative"
      ],
      "solution": "inflection point: a point where a curve changes concavity."
    },
    {
      "subject": "MATH",
      "topic": "Calculus 1 — Differential",
      "quizType": "THEORY",
      "itemType": "THEORY",
      "difficulty": "easy",
      "methodFamily": "theory-MATH-differential",
      "learningStage": 1,
      "id": "ve-foundation-theory-math-77",
      "question": "Which term describes the linearized change in output associated with an input increment?",
      "answer": "differential",
      "distractors": [
        "chain rule",
        "limit",
        "local maximum"
      ],
      "solution": "differential: the linearized change in output associated with an input increment."
    },
    {
      "subject": "MATH",
      "topic": "Calculus 1 — Differential",
      "quizType": "THEORY",
      "itemType": "THEORY",
      "difficulty": "easy",
      "methodFamily": "theory-MATH-differential",
      "learningStage": 2,
      "id": "ve-foundation-theory-math-78",
      "question": "Which description best defines differential?",
      "answer": "the linearized change in output associated with an input increment",
      "distractors": [
        "the differentiation rule for a composition of functions",
        "the value approached by a function near a specified input when the approach exists",
        "a function value no smaller than nearby values"
      ],
      "solution": "differential: the linearized change in output associated with an input increment."
    },
    {
      "subject": "MATH",
      "topic": "Calculus 1 — Differential",
      "quizType": "THEORY",
      "itemType": "THEORY",
      "difficulty": "easy",
      "methodFamily": "theory-MATH-chain-rule",
      "learningStage": 1,
      "id": "ve-foundation-theory-math-79",
      "question": "Which term describes the differentiation rule for a composition of functions?",
      "answer": "chain rule",
      "distractors": [
        "derivative",
        "continuity",
        "local minimum"
      ],
      "solution": "chain rule: the differentiation rule for a composition of functions."
    },
    {
      "subject": "MATH",
      "topic": "Calculus 1 — Differential",
      "quizType": "THEORY",
      "itemType": "THEORY",
      "difficulty": "easy",
      "methodFamily": "theory-MATH-chain-rule",
      "learningStage": 2,
      "id": "ve-foundation-theory-math-80",
      "question": "Which description best defines chain rule?",
      "answer": "the differentiation rule for a composition of functions",
      "distractors": [
        "instantaneous rate of change of a differentiable function",
        "the property that the function value agrees with its limit at the point",
        "a function value no larger than nearby values"
      ],
      "solution": "chain rule: the differentiation rule for a composition of functions."
    },
    {
      "subject": "MATH",
      "topic": "Probability, Statistics and Data Analysis",
      "quizType": "THEORY",
      "itemType": "THEORY",
      "difficulty": "easy",
      "methodFamily": "theory-MATH-sample-space",
      "learningStage": 1,
      "id": "ve-foundation-theory-math-81",
      "question": "Which term describes the set of all possible outcomes?",
      "answer": "sample space",
      "distractors": [
        "event",
        "median",
        "arithmetic mean"
      ],
      "solution": "sample space: the set of all possible outcomes."
    },
    {
      "subject": "MATH",
      "topic": "Probability, Statistics and Data Analysis",
      "quizType": "THEORY",
      "itemType": "THEORY",
      "difficulty": "easy",
      "methodFamily": "theory-MATH-sample-space",
      "learningStage": 2,
      "id": "ve-foundation-theory-math-82",
      "question": "Which description best defines sample space?",
      "answer": "the set of all possible outcomes",
      "distractors": [
        "a subset of the sample space",
        "a central ordered observation or average of the middle pair for finite real data",
        "sum of observations divided by their count"
      ],
      "solution": "sample space: the set of all possible outcomes."
    },
    {
      "subject": "MATH",
      "topic": "Probability, Statistics and Data Analysis",
      "quizType": "THEORY",
      "itemType": "THEORY",
      "difficulty": "easy",
      "methodFamily": "theory-MATH-event",
      "learningStage": 1,
      "id": "ve-foundation-theory-math-83",
      "question": "Which term describes a subset of the sample space?",
      "answer": "event",
      "distractors": [
        "complement",
        "mode",
        "variance"
      ],
      "solution": "event: a subset of the sample space."
    },
    {
      "subject": "MATH",
      "topic": "Probability, Statistics and Data Analysis",
      "quizType": "THEORY",
      "itemType": "THEORY",
      "difficulty": "easy",
      "methodFamily": "theory-MATH-event",
      "learningStage": 2,
      "id": "ve-foundation-theory-math-84",
      "question": "Which description best defines event?",
      "answer": "a subset of the sample space",
      "distractors": [
        "the outcomes outside a specified event but within the sample space",
        "a value attaining the highest frequency in a dataset",
        "expected squared deviation of a random variable from its mean"
      ],
      "solution": "event: a subset of the sample space."
    },
    {
      "subject": "MATH",
      "topic": "Probability, Statistics and Data Analysis",
      "quizType": "THEORY",
      "itemType": "THEORY",
      "difficulty": "easy",
      "methodFamily": "theory-MATH-complement",
      "learningStage": 1,
      "id": "ve-foundation-theory-math-85",
      "question": "Which term describes the outcomes outside a specified event but within the sample space?",
      "answer": "complement",
      "distractors": [
        "median",
        "range",
        "standard deviation"
      ],
      "solution": "complement: the outcomes outside a specified event but within the sample space."
    },
    {
      "subject": "MATH",
      "topic": "Probability, Statistics and Data Analysis",
      "quizType": "THEORY",
      "itemType": "THEORY",
      "difficulty": "easy",
      "methodFamily": "theory-MATH-complement",
      "learningStage": 2,
      "id": "ve-foundation-theory-math-86",
      "question": "Which description best defines complement?",
      "answer": "the outcomes outside a specified event but within the sample space",
      "distractors": [
        "a central ordered observation or average of the middle pair for finite real data",
        "maximum observation minus minimum observation",
        "the nonnegative square root of variance"
      ],
      "solution": "complement: the outcomes outside a specified event but within the sample space."
    },
    {
      "subject": "MATH",
      "topic": "Probability, Statistics and Data Analysis",
      "quizType": "THEORY",
      "itemType": "THEORY",
      "difficulty": "easy",
      "methodFamily": "theory-MATH-median",
      "learningStage": 1,
      "id": "ve-foundation-theory-math-87",
      "question": "Which term describes a central ordered observation or average of the middle pair for finite real data?",
      "answer": "median",
      "distractors": [
        "mode",
        "arithmetic mean",
        "conditional probability"
      ],
      "solution": "median: a central ordered observation or average of the middle pair for finite real data."
    },
    {
      "subject": "MATH",
      "topic": "Probability, Statistics and Data Analysis",
      "quizType": "THEORY",
      "itemType": "THEORY",
      "difficulty": "easy",
      "methodFamily": "theory-MATH-median",
      "learningStage": 2,
      "id": "ve-foundation-theory-math-88",
      "question": "Which description best defines median?",
      "answer": "a central ordered observation or average of the middle pair for finite real data",
      "distractors": [
        "a value attaining the highest frequency in a dataset",
        "sum of observations divided by their count",
        "the probability of an event given that another event of positive probability occurs"
      ],
      "solution": "median: a central ordered observation or average of the middle pair for finite real data."
    },
    {
      "subject": "MATH",
      "topic": "Probability, Statistics and Data Analysis",
      "quizType": "THEORY",
      "itemType": "THEORY",
      "difficulty": "easy",
      "methodFamily": "theory-MATH-mode",
      "learningStage": 1,
      "id": "ve-foundation-theory-math-89",
      "question": "Which term describes a value attaining the highest frequency in a dataset?",
      "answer": "mode",
      "distractors": [
        "range",
        "variance",
        "sample space"
      ],
      "solution": "mode: a value attaining the highest frequency in a dataset."
    },
    {
      "subject": "MATH",
      "topic": "Probability, Statistics and Data Analysis",
      "quizType": "THEORY",
      "itemType": "THEORY",
      "difficulty": "easy",
      "methodFamily": "theory-MATH-mode",
      "learningStage": 2,
      "id": "ve-foundation-theory-math-90",
      "question": "Which description best defines mode?",
      "answer": "a value attaining the highest frequency in a dataset",
      "distractors": [
        "maximum observation minus minimum observation",
        "expected squared deviation of a random variable from its mean",
        "the set of all possible outcomes"
      ],
      "solution": "mode: a value attaining the highest frequency in a dataset."
    },
    {
      "subject": "MATH",
      "topic": "Probability, Statistics and Data Analysis",
      "quizType": "THEORY",
      "itemType": "THEORY",
      "difficulty": "easy",
      "methodFamily": "theory-MATH-range",
      "learningStage": 1,
      "id": "ve-foundation-theory-math-91",
      "question": "Which term describes maximum observation minus minimum observation?",
      "answer": "range",
      "distractors": [
        "arithmetic mean",
        "standard deviation",
        "event"
      ],
      "solution": "range: maximum observation minus minimum observation."
    },
    {
      "subject": "MATH",
      "topic": "Probability, Statistics and Data Analysis",
      "quizType": "THEORY",
      "itemType": "THEORY",
      "difficulty": "easy",
      "methodFamily": "theory-MATH-range",
      "learningStage": 2,
      "id": "ve-foundation-theory-math-92",
      "question": "Which description best defines range?",
      "answer": "maximum observation minus minimum observation",
      "distractors": [
        "sum of observations divided by their count",
        "the nonnegative square root of variance",
        "a subset of the sample space"
      ],
      "solution": "range: maximum observation minus minimum observation."
    },
    {
      "subject": "MATH",
      "topic": "Probability, Statistics and Data Analysis",
      "quizType": "THEORY",
      "itemType": "THEORY",
      "difficulty": "easy",
      "methodFamily": "theory-MATH-arithmetic-mean",
      "learningStage": 1,
      "id": "ve-foundation-theory-math-93",
      "question": "Which term describes sum of observations divided by their count?",
      "answer": "arithmetic mean",
      "distractors": [
        "variance",
        "conditional probability",
        "complement"
      ],
      "solution": "arithmetic mean: sum of observations divided by their count."
    },
    {
      "subject": "MATH",
      "topic": "Probability, Statistics and Data Analysis",
      "quizType": "THEORY",
      "itemType": "THEORY",
      "difficulty": "easy",
      "methodFamily": "theory-MATH-arithmetic-mean",
      "learningStage": 2,
      "id": "ve-foundation-theory-math-94",
      "question": "Which description best defines arithmetic mean?",
      "answer": "sum of observations divided by their count",
      "distractors": [
        "expected squared deviation of a random variable from its mean",
        "the probability of an event given that another event of positive probability occurs",
        "the outcomes outside a specified event but within the sample space"
      ],
      "solution": "arithmetic mean: sum of observations divided by their count."
    },
    {
      "subject": "MATH",
      "topic": "Probability, Statistics and Data Analysis",
      "quizType": "THEORY",
      "itemType": "THEORY",
      "difficulty": "easy",
      "methodFamily": "theory-MATH-variance",
      "learningStage": 1,
      "id": "ve-foundation-theory-math-95",
      "question": "Which term describes expected squared deviation of a random variable from its mean?",
      "answer": "variance",
      "distractors": [
        "standard deviation",
        "sample space",
        "median"
      ],
      "solution": "variance: expected squared deviation of a random variable from its mean."
    },
    {
      "subject": "MATH",
      "topic": "Probability, Statistics and Data Analysis",
      "quizType": "THEORY",
      "itemType": "THEORY",
      "difficulty": "easy",
      "methodFamily": "theory-MATH-variance",
      "learningStage": 2,
      "id": "ve-foundation-theory-math-96",
      "question": "Which description best defines variance?",
      "answer": "expected squared deviation of a random variable from its mean",
      "distractors": [
        "the nonnegative square root of variance",
        "the set of all possible outcomes",
        "a central ordered observation or average of the middle pair for finite real data"
      ],
      "solution": "variance: expected squared deviation of a random variable from its mean."
    },
    {
      "subject": "MATH",
      "topic": "Probability, Statistics and Data Analysis",
      "quizType": "THEORY",
      "itemType": "THEORY",
      "difficulty": "easy",
      "methodFamily": "theory-MATH-standard-deviation",
      "learningStage": 1,
      "id": "ve-foundation-theory-math-97",
      "question": "Which term describes the nonnegative square root of variance?",
      "answer": "standard deviation",
      "distractors": [
        "conditional probability",
        "event",
        "mode"
      ],
      "solution": "standard deviation: the nonnegative square root of variance."
    },
    {
      "subject": "MATH",
      "topic": "Probability, Statistics and Data Analysis",
      "quizType": "THEORY",
      "itemType": "THEORY",
      "difficulty": "easy",
      "methodFamily": "theory-MATH-standard-deviation",
      "learningStage": 2,
      "id": "ve-foundation-theory-math-98",
      "question": "Which description best defines standard deviation?",
      "answer": "the nonnegative square root of variance",
      "distractors": [
        "the probability of an event given that another event of positive probability occurs",
        "a subset of the sample space",
        "a value attaining the highest frequency in a dataset"
      ],
      "solution": "standard deviation: the nonnegative square root of variance."
    },
    {
      "subject": "MATH",
      "topic": "Probability, Statistics and Data Analysis",
      "quizType": "THEORY",
      "itemType": "THEORY",
      "difficulty": "easy",
      "methodFamily": "theory-MATH-conditional-probability",
      "learningStage": 1,
      "id": "ve-foundation-theory-math-99",
      "question": "Which term describes the probability of an event given that another event of positive probability occurs?",
      "answer": "conditional probability",
      "distractors": [
        "sample space",
        "complement",
        "range"
      ],
      "solution": "conditional probability: the probability of an event given that another event of positive probability occurs."
    },
    {
      "subject": "MATH",
      "topic": "Probability, Statistics and Data Analysis",
      "quizType": "THEORY",
      "itemType": "THEORY",
      "difficulty": "easy",
      "methodFamily": "theory-MATH-conditional-probability",
      "learningStage": 2,
      "id": "ve-foundation-theory-math-100",
      "question": "Which description best defines conditional probability?",
      "answer": "the probability of an event given that another event of positive probability occurs",
      "distractors": [
        "the set of all possible outcomes",
        "the outcomes outside a specified event but within the sample space",
        "maximum observation minus minimum observation"
      ],
      "solution": "conditional probability: the probability of an event given that another event of positive probability occurs."
    },
    {
      "subject": "MATH",
      "topic": "Engineering Mathematics for EE",
      "quizType": "THEORY",
      "itemType": "THEORY",
      "difficulty": "easy",
      "methodFamily": "theory-MATH-matrix-transpose",
      "learningStage": 1,
      "id": "ve-foundation-theory-math-101",
      "question": "Which term describes a matrix formed by exchanging row and column indices?",
      "answer": "matrix transpose",
      "distractors": [
        "identity matrix",
        "diagonal matrix",
        "eigenvector"
      ],
      "solution": "matrix transpose: a matrix formed by exchanging row and column indices."
    },
    {
      "subject": "MATH",
      "topic": "Engineering Mathematics for EE",
      "quizType": "THEORY",
      "itemType": "THEORY",
      "difficulty": "easy",
      "methodFamily": "theory-MATH-matrix-transpose",
      "learningStage": 2,
      "id": "ve-foundation-theory-math-102",
      "question": "Which description best defines matrix transpose?",
      "answer": "a matrix formed by exchanging row and column indices",
      "distractors": [
        "a square matrix with diagonal ones and off-diagonal zeros",
        "a square matrix with every off-diagonal entry zero",
        "a nonzero vector mapped to a scalar multiple of itself by a linear transformation"
      ],
      "solution": "matrix transpose: a matrix formed by exchanging row and column indices."
    },
    {
      "subject": "MATH",
      "topic": "Engineering Mathematics for EE",
      "quizType": "THEORY",
      "itemType": "THEORY",
      "difficulty": "easy",
      "methodFamily": "theory-MATH-identity-matrix",
      "learningStage": 1,
      "id": "ve-foundation-theory-math-103",
      "question": "Which term describes a square matrix with diagonal ones and off-diagonal zeros?",
      "answer": "identity matrix",
      "distractors": [
        "zero matrix",
        "trace",
        "eigenvalue"
      ],
      "solution": "identity matrix: a square matrix with diagonal ones and off-diagonal zeros."
    },
    {
      "subject": "MATH",
      "topic": "Engineering Mathematics for EE",
      "quizType": "THEORY",
      "itemType": "THEORY",
      "difficulty": "easy",
      "methodFamily": "theory-MATH-identity-matrix",
      "learningStage": 2,
      "id": "ve-foundation-theory-math-104",
      "question": "Which description best defines identity matrix?",
      "answer": "a square matrix with diagonal ones and off-diagonal zeros",
      "distractors": [
        "a matrix all of whose entries are zero",
        "sum of diagonal entries of a square matrix",
        "the scalar multiplier associated with an eigenvector"
      ],
      "solution": "identity matrix: a square matrix with diagonal ones and off-diagonal zeros."
    },
    {
      "subject": "MATH",
      "topic": "Engineering Mathematics for EE",
      "quizType": "THEORY",
      "itemType": "THEORY",
      "difficulty": "easy",
      "methodFamily": "theory-MATH-zero-matrix",
      "learningStage": 1,
      "id": "ve-foundation-theory-math-105",
      "question": "Which term describes a matrix all of whose entries are zero?",
      "answer": "zero matrix",
      "distractors": [
        "diagonal matrix",
        "determinant",
        "rank"
      ],
      "solution": "zero matrix: a matrix all of whose entries are zero."
    },
    {
      "subject": "MATH",
      "topic": "Engineering Mathematics for EE",
      "quizType": "THEORY",
      "itemType": "THEORY",
      "difficulty": "easy",
      "methodFamily": "theory-MATH-zero-matrix",
      "learningStage": 2,
      "id": "ve-foundation-theory-math-106",
      "question": "Which description best defines zero matrix?",
      "answer": "a matrix all of whose entries are zero",
      "distractors": [
        "a square matrix with every off-diagonal entry zero",
        "a scalar associated with a square matrix that vanishes exactly when it is singular",
        "dimension of the column space of a matrix"
      ],
      "solution": "zero matrix: a matrix all of whose entries are zero."
    },
    {
      "subject": "MATH",
      "topic": "Engineering Mathematics for EE",
      "quizType": "THEORY",
      "itemType": "THEORY",
      "difficulty": "easy",
      "methodFamily": "theory-MATH-diagonal-matrix",
      "learningStage": 1,
      "id": "ve-foundation-theory-math-107",
      "question": "Which term describes a square matrix with every off-diagonal entry zero?",
      "answer": "diagonal matrix",
      "distractors": [
        "trace",
        "eigenvector",
        "dot product"
      ],
      "solution": "diagonal matrix: a square matrix with every off-diagonal entry zero."
    },
    {
      "subject": "MATH",
      "topic": "Engineering Mathematics for EE",
      "quizType": "THEORY",
      "itemType": "THEORY",
      "difficulty": "easy",
      "methodFamily": "theory-MATH-diagonal-matrix",
      "learningStage": 2,
      "id": "ve-foundation-theory-math-108",
      "question": "Which description best defines diagonal matrix?",
      "answer": "a square matrix with every off-diagonal entry zero",
      "distractors": [
        "sum of diagonal entries of a square matrix",
        "a nonzero vector mapped to a scalar multiple of itself by a linear transformation",
        "sum of pairwise component products of two real Euclidean vectors"
      ],
      "solution": "diagonal matrix: a square matrix with every off-diagonal entry zero."
    },
    {
      "subject": "MATH",
      "topic": "Engineering Mathematics for EE",
      "quizType": "THEORY",
      "itemType": "THEORY",
      "difficulty": "easy",
      "methodFamily": "theory-MATH-trace",
      "learningStage": 1,
      "id": "ve-foundation-theory-math-109",
      "question": "Which term describes sum of diagonal entries of a square matrix?",
      "answer": "trace",
      "distractors": [
        "determinant",
        "eigenvalue",
        "matrix transpose"
      ],
      "solution": "trace: sum of diagonal entries of a square matrix."
    },
    {
      "subject": "MATH",
      "topic": "Engineering Mathematics for EE",
      "quizType": "THEORY",
      "itemType": "THEORY",
      "difficulty": "easy",
      "methodFamily": "theory-MATH-trace",
      "learningStage": 2,
      "id": "ve-foundation-theory-math-110",
      "question": "Which description best defines trace?",
      "answer": "sum of diagonal entries of a square matrix",
      "distractors": [
        "a scalar associated with a square matrix that vanishes exactly when it is singular",
        "the scalar multiplier associated with an eigenvector",
        "a matrix formed by exchanging row and column indices"
      ],
      "solution": "trace: sum of diagonal entries of a square matrix."
    },
    {
      "subject": "MATH",
      "topic": "Engineering Mathematics for EE",
      "quizType": "THEORY",
      "itemType": "THEORY",
      "difficulty": "easy",
      "methodFamily": "theory-MATH-determinant",
      "learningStage": 1,
      "id": "ve-foundation-theory-math-111",
      "question": "Which term describes a scalar associated with a square matrix that vanishes exactly when it is singular?",
      "answer": "determinant",
      "distractors": [
        "eigenvector",
        "rank",
        "identity matrix"
      ],
      "solution": "determinant: a scalar associated with a square matrix that vanishes exactly when it is singular."
    },
    {
      "subject": "MATH",
      "topic": "Engineering Mathematics for EE",
      "quizType": "THEORY",
      "itemType": "THEORY",
      "difficulty": "easy",
      "methodFamily": "theory-MATH-determinant",
      "learningStage": 2,
      "id": "ve-foundation-theory-math-112",
      "question": "Which description best defines determinant?",
      "answer": "a scalar associated with a square matrix that vanishes exactly when it is singular",
      "distractors": [
        "a nonzero vector mapped to a scalar multiple of itself by a linear transformation",
        "dimension of the column space of a matrix",
        "a square matrix with diagonal ones and off-diagonal zeros"
      ],
      "solution": "determinant: a scalar associated with a square matrix that vanishes exactly when it is singular."
    },
    {
      "subject": "MATH",
      "topic": "Engineering Mathematics for EE",
      "quizType": "THEORY",
      "itemType": "THEORY",
      "difficulty": "easy",
      "methodFamily": "theory-MATH-eigenvector",
      "learningStage": 1,
      "id": "ve-foundation-theory-math-113",
      "question": "Which term describes a nonzero vector mapped to a scalar multiple of itself by a linear transformation?",
      "answer": "eigenvector",
      "distractors": [
        "eigenvalue",
        "dot product",
        "zero matrix"
      ],
      "solution": "eigenvector: a nonzero vector mapped to a scalar multiple of itself by a linear transformation."
    },
    {
      "subject": "MATH",
      "topic": "Engineering Mathematics for EE",
      "quizType": "THEORY",
      "itemType": "THEORY",
      "difficulty": "easy",
      "methodFamily": "theory-MATH-eigenvector",
      "learningStage": 2,
      "id": "ve-foundation-theory-math-114",
      "question": "Which description best defines eigenvector?",
      "answer": "a nonzero vector mapped to a scalar multiple of itself by a linear transformation",
      "distractors": [
        "the scalar multiplier associated with an eigenvector",
        "sum of pairwise component products of two real Euclidean vectors",
        "a matrix all of whose entries are zero"
      ],
      "solution": "eigenvector: a nonzero vector mapped to a scalar multiple of itself by a linear transformation."
    },
    {
      "subject": "MATH",
      "topic": "Engineering Mathematics for EE",
      "quizType": "THEORY",
      "itemType": "THEORY",
      "difficulty": "easy",
      "methodFamily": "theory-MATH-eigenvalue",
      "learningStage": 1,
      "id": "ve-foundation-theory-math-115",
      "question": "Which term describes the scalar multiplier associated with an eigenvector?",
      "answer": "eigenvalue",
      "distractors": [
        "rank",
        "matrix transpose",
        "diagonal matrix"
      ],
      "solution": "eigenvalue: the scalar multiplier associated with an eigenvector."
    },
    {
      "subject": "MATH",
      "topic": "Engineering Mathematics for EE",
      "quizType": "THEORY",
      "itemType": "THEORY",
      "difficulty": "easy",
      "methodFamily": "theory-MATH-eigenvalue",
      "learningStage": 2,
      "id": "ve-foundation-theory-math-116",
      "question": "Which description best defines eigenvalue?",
      "answer": "the scalar multiplier associated with an eigenvector",
      "distractors": [
        "dimension of the column space of a matrix",
        "a matrix formed by exchanging row and column indices",
        "a square matrix with every off-diagonal entry zero"
      ],
      "solution": "eigenvalue: the scalar multiplier associated with an eigenvector."
    },
    {
      "subject": "MATH",
      "topic": "Engineering Mathematics for EE",
      "quizType": "THEORY",
      "itemType": "THEORY",
      "difficulty": "easy",
      "methodFamily": "theory-MATH-rank",
      "learningStage": 1,
      "id": "ve-foundation-theory-math-117",
      "question": "Which term describes dimension of the column space of a matrix?",
      "answer": "rank",
      "distractors": [
        "dot product",
        "identity matrix",
        "trace"
      ],
      "solution": "rank: dimension of the column space of a matrix."
    },
    {
      "subject": "MATH",
      "topic": "Engineering Mathematics for EE",
      "quizType": "THEORY",
      "itemType": "THEORY",
      "difficulty": "easy",
      "methodFamily": "theory-MATH-rank",
      "learningStage": 2,
      "id": "ve-foundation-theory-math-118",
      "question": "Which description best defines rank?",
      "answer": "dimension of the column space of a matrix",
      "distractors": [
        "sum of pairwise component products of two real Euclidean vectors",
        "a square matrix with diagonal ones and off-diagonal zeros",
        "sum of diagonal entries of a square matrix"
      ],
      "solution": "rank: dimension of the column space of a matrix."
    },
    {
      "subject": "MATH",
      "topic": "Engineering Mathematics for EE",
      "quizType": "THEORY",
      "itemType": "THEORY",
      "difficulty": "easy",
      "methodFamily": "theory-MATH-dot-product",
      "learningStage": 1,
      "id": "ve-foundation-theory-math-119",
      "question": "Which term describes sum of pairwise component products of two real Euclidean vectors?",
      "answer": "dot product",
      "distractors": [
        "matrix transpose",
        "zero matrix",
        "determinant"
      ],
      "solution": "dot product: sum of pairwise component products of two real Euclidean vectors."
    },
    {
      "subject": "MATH",
      "topic": "Engineering Mathematics for EE",
      "quizType": "THEORY",
      "itemType": "THEORY",
      "difficulty": "easy",
      "methodFamily": "theory-MATH-dot-product",
      "learningStage": 2,
      "id": "ve-foundation-theory-math-120",
      "question": "Which description best defines dot product?",
      "answer": "sum of pairwise component products of two real Euclidean vectors",
      "distractors": [
        "a matrix formed by exchanging row and column indices",
        "a matrix all of whose entries are zero",
        "a scalar associated with a square matrix that vanishes exactly when it is singular"
      ],
      "solution": "dot product: sum of pairwise component products of two real Euclidean vectors."
    }
  ],
  "EE": [
    {
      "id": "ve-study-ee-0001",
      "subject": "EE",
      "topic": "Electric Circuits 1",
      "difficulty": "easy",
      "itemType": "FORMULA",
      "quizType": "SOLVING",
      "question": "A 48 V ideal source supplies a 12 Ω resistor. Determine the resistor's power dissipation.",
      "answer": "192 W",
      "distractors": [
        "4 W",
        "48 W",
        "576 W"
      ],
      "solution": "I=48/12=4 A. P=VI=192 W."
    },
    {
      "id": "ve-study-ee-0002",
      "subject": "EE",
      "topic": "Electric Circuits 1",
      "difficulty": "medium",
      "itemType": "FORMULA",
      "quizType": "SOLVING",
      "question": "A 9 Ω and an 18 Ω resistor are connected in parallel, then in series with 4 Ω. Find the equivalent resistance.",
      "answer": "10 Ω",
      "distractors": [
        "13 Ω",
        "22 Ω",
        "31 Ω"
      ],
      "solution": "Rp=9×18/(9+18)=6 Ω. Add 4 Ω. Common mistake: adding the parallel resistances directly."
    },
    {
      "id": "ve-study-ee-0003",
      "subject": "EE",
      "topic": "Electric Circuits 1",
      "difficulty": "easy",
      "itemType": "FORMULA",
      "quizType": "SOLVING",
      "question": "An unloaded voltage divider has 3 kΩ and 7 kΩ resistors in series across 20 V. What is the voltage across the 7 kΩ resistor?",
      "answer": "14 V",
      "distractors": [
        "6 V",
        "8.57 V",
        "20 V"
      ],
      "solution": "V=20×7/(3+7)=14 V."
    },
    {
      "id": "ve-study-ee-0004",
      "subject": "EE",
      "topic": "Electric Circuits 1",
      "difficulty": "easy",
      "itemType": "FORMULA",
      "quizType": "SOLVING",
      "question": "At a node, 8 A and 5 A enter, while 4 A and an unknown current leave. Find the unknown outgoing current.",
      "answer": "9 A",
      "distractors": [
        "1 A",
        "13 A",
        "17 A"
      ],
      "solution": "KCL: 8+5=4+I; I=9 A."
    },
    {
      "id": "ve-study-ee-0005",
      "subject": "EE",
      "topic": "Electric Circuits 2",
      "difficulty": "medium",
      "itemType": "FORMULA",
      "quizType": "SOLVING",
      "question": "A sinusoidal voltage of peak value 170 V is applied to a 50 Ω pure resistor. Find average real power.",
      "answer": "289 W",
      "distractors": [
        "578 W",
        "144.5 W",
        "3.4 W"
      ],
      "solution": "Vrms=170/√2 V; P=170²/(2×50)=289 W. Common mistake: treating peak voltage as RMS."
    },
    {
      "id": "ve-study-ee-0006",
      "subject": "EE",
      "topic": "Electric Circuits 2",
      "difficulty": "medium",
      "itemType": "FORMULA",
      "quizType": "SOLVING",
      "question": "A series RL circuit has R=12 Ω, XL=16 Ω, and 100 V rms supply. Determine real power.",
      "answer": "300 W",
      "distractors": [
        "500 W",
        "400 W",
        "833.3 W"
      ],
      "solution": "|Z|=√(12²+16²)=20 Ω; I=5 A; P=I²R=300 W."
    },
    {
      "id": "ve-study-ee-0007",
      "subject": "EE",
      "topic": "Electrical Machines 1",
      "difficulty": "medium",
      "itemType": "FORMULA",
      "quizType": "SOLVING",
      "question": "An ideal single-phase transformer has 800 primary and 200 secondary turns. The primary is supplied at 240 V rms. Find secondary current for an 8 Ω resistive load.",
      "answer": "7.5 A",
      "distractors": [
        "1.875 A",
        "30 A",
        "3.75 A"
      ],
      "solution": "Vs=240×200/800=60 V; Is=60/8=7.5 A."
    },
    {
      "id": "ve-study-ee-0008",
      "subject": "EE",
      "topic": "Electric Circuits 1",
      "difficulty": "easy",
      "itemType": "THEORY",
      "quizType": "THEORY",
      "question": "Which quantity is identical in each element of a single unbranched series circuit?",
      "answer": "Current",
      "distractors": [
        "Voltage drop",
        "Power dissipation",
        "Resistance"
      ],
      "solution": "The same charge flow passes through all series elements."
    },
    {
      "id": "ve-study-ee-0009",
      "subject": "EE",
      "topic": "Electric Circuits 2",
      "difficulty": "easy",
      "itemType": "THEORY",
      "quizType": "THEORY",
      "question": "For a pure ideal inductor under sinusoidal steady state, how does current relate to voltage?",
      "answer": "Current lags voltage by 90°",
      "distractors": [
        "Current leads voltage by 90°",
        "Current and voltage are in phase",
        "Current lags voltage by 180°"
      ],
      "solution": "From v=L di/dt, voltage leads current by 90°."
    },
    {
      "id": "ve-study-ee-0010",
      "subject": "EE",
      "topic": "Electrical Machines 1",
      "difficulty": "easy",
      "itemType": "THEORY",
      "quizType": "THEORY",
      "question": "Why does a transformer not sustain secondary EMF when its core magnetic flux is constant?",
      "answer": "The time derivative of flux is zero",
      "distractors": [
        "The turns ratio becomes zero",
        "The secondary resistance becomes infinite",
        "The core permeability becomes zero"
      ],
      "solution": "Induced EMF depends on the rate of change of magnetic flux."
    },
    {
      "id": "ve-retired-quiz-10271",
      "subject": "EE",
      "topic": "Electric Circuits 2",
      "difficulty": "medium",
      "itemType": "FORMULA",
      "quizType": "SOLVING",
      "question": "A series RL load has R=24 Ω, X_L=27 Ω and supply 215 V RMS. Find real power. (Choose the closest value.)",
      "answer": "850.1149 W",
      "distractors": [
        "956.3793 W",
        "1926.042 W",
        "1279.592 W"
      ],
      "solution": "P = V²R/(R² + XL²) = 215² × 24/(24² + 27²) W. Closest answer: 850.1149 W."
    },
    {
      "id": "ve-retired-quiz-10272",
      "subject": "EE",
      "topic": "Electric Circuits 2",
      "difficulty": "medium",
      "itemType": "FORMULA",
      "quizType": "SOLVING",
      "question": "A balanced three-phase 475 V line-to-line load draws 48 A at 0.89 lagging PF. Find real input power. (Choose the closest value.)",
      "answer": "35.14677 kW",
      "distractors": [
        "39.49076 kW",
        "20.292 kW",
        "60.876 kW"
      ],
      "solution": "P = √3 VL IL PF/1000 = √3 × 475 × 48 × 0.89/1000 kW. Closest answer: 35.14677 kW."
    },
    {
      "id": "ve-retired-quiz-10282",
      "subject": "EE",
      "topic": "Electric Circuits 2",
      "difficulty": "medium",
      "itemType": "FORMULA",
      "quizType": "SOLVING",
      "question": "A series RLC circuit has 58 mH, 29 μF and 7.8 Ω. Find the quality factor at resonance. (Choose the closest value.)",
      "answer": "5.733508",
      "distractors": [
        "348.8266",
        "0.1744133",
        "0.1813094"
      ],
      "solution": "Q = √(L/C)/R = √(58 × 10⁻³/(29 × 10⁻⁶))/7.8. Closest answer: 5.733508."
    },
    {
      "id": "ve-retired-quiz-10285",
      "subject": "EE",
      "topic": "Electric Circuits 2",
      "difficulty": "medium",
      "itemType": "FORMULA",
      "quizType": "SOLVING",
      "question": "An initially uncharged 290 μF capacitor charges through 5.8 kΩ from 58 V DC. Find capacitor voltage after 4 time constants. (Choose the closest value.)",
      "answer": "56.93769 V",
      "distractors": [
        "1.062307 V",
        "12.82955 V",
        "58 V"
      ],
      "solution": "At t = 4 RC, Vc = V(1 − exp(−t/RC)) = 58[1 − exp(−4)] V. Closest answer: 56.93769 V."
    },
    {
      "id": "ve-retired-quiz-10286",
      "subject": "EE",
      "topic": "Electric Circuits 2",
      "difficulty": "medium",
      "itemType": "FORMULA",
      "quizType": "SOLVING",
      "question": "A series RL load has R=25 Ω, X_L=28 Ω and supply 220 V RMS. Find real power. (Choose the closest value.)",
      "answer": "858.7651 W",
      "distractors": [
        "1936 W",
        "961.8169 W",
        "1289.407 W"
      ],
      "solution": "P = V²R/(R² + XL²) = 220² × 25/(25² + 28²) W. Closest answer: 858.7651 W."
    },
    {
      "id": "ve-retired-quiz-10287",
      "subject": "EE",
      "topic": "Electric Circuits 2",
      "difficulty": "medium",
      "itemType": "FORMULA",
      "quizType": "SOLVING",
      "question": "A balanced three-phase 480 V line-to-line load draws 50 A at 0.9 lagging PF. Find real input power. (Choose the closest value.)",
      "answer": "37.4123 kW",
      "distractors": [
        "64.8 kW",
        "21.6 kW",
        "41.56922 kW"
      ],
      "solution": "P = √3 VL IL PF/1000 = √3 × 480 × 50 × 0.9/1000 kW. Closest answer: 37.4123 kW."
    },
    {
      "id": "ve-retired-quiz-10288",
      "subject": "EE",
      "topic": "Electric Circuits 2",
      "difficulty": "medium",
      "itemType": "FORMULA",
      "quizType": "SOLVING",
      "question": "A 150 kW inductive load at 0.8 PF is corrected to 0.95 lagging. Find the capacitor rating. (Choose the closest value.)",
      "answer": "63.19738 kvar",
      "distractors": [
        "49.30262 kvar",
        "112.5 kvar",
        "22.5 kvar"
      ],
      "solution": "Qc = P[tan(arccos PF1) − tan(arccos PF2)] = 150[tan(arccos 0.8) − tan(arccos 0.95)] kvar. Closest answer: 63.19738 kvar."
    },
    {
      "id": "ve-retired-quiz-10297",
      "subject": "EE",
      "topic": "Electric Circuits 2",
      "difficulty": "medium",
      "itemType": "FORMULA",
      "quizType": "SOLVING",
      "question": "A series RLC circuit has 60 mH, 30 μF and 8 Ω. Find the quality factor at resonance. (Choose the closest value.)",
      "answer": "5.59017",
      "distractors": [
        "357.7709",
        "0.1788854",
        "0.1767767"
      ],
      "solution": "Q = √(L/C)/R = √(60 × 10⁻³/(30 × 10⁻⁶))/8. Closest answer: 5.59017."
    },
    {
      "id": "ve-retired-quiz-10300",
      "subject": "EE",
      "topic": "Electric Circuits 2",
      "difficulty": "medium",
      "itemType": "FORMULA",
      "quizType": "SOLVING",
      "question": "An initially uncharged 300 μF capacitor charges through 6 kΩ from 60 V DC. Find capacitor voltage after 1 time constant. (Choose the closest value.)",
      "answer": "37.92723 V",
      "distractors": [
        "44.37486 V",
        "22.07277 V",
        "60 V"
      ],
      "solution": "At t = 1 RC, Vc = V(1 − exp(−t/RC)) = 60[1 − exp(−1)] V. Closest answer: 37.92723 V."
    },
    {
      "id": "ve-retired-quiz-20020",
      "subject": "EE",
      "topic": "Electric Circuits 2",
      "difficulty": "easy",
      "itemType": "THEORY",
      "quizType": "THEORY",
      "question": "For a balanced wye load, how does line current compare with phase current?",
      "answer": "They are equal",
      "distractors": [
        "They are always opposite",
        "Line current is √3 times phase current",
        "Line current is one-third phase current"
      ],
      "solution": "Each line is in series with one phase."
    },
    {
      "id": "ve-retired-quiz-20098",
      "subject": "EE",
      "topic": "Electronics",
      "difficulty": "medium",
      "itemType": "THEORY",
      "quizType": "THEORY",
      "question": "What characterizes a stable continuous-time finite-dimensional LTI system's poles for asymptotic stability?",
      "answer": "All poles strictly in the left half-plane",
      "distractors": [
        "All poles strictly in the right half-plane",
        "All poles at the origin",
        "Any poles on the imaginary axis"
      ],
      "solution": "Left-half-plane natural modes decay exponentially."
    },
    {
      "id": "ve-retired-quiz-20099",
      "subject": "EE",
      "topic": "Electronics",
      "difficulty": "easy",
      "itemType": "THEORY",
      "quizType": "THEORY",
      "question": "What is the main function of a rectifier?",
      "answer": "Convert AC to unidirectional electrical output",
      "distractors": [
        "Store magnetic energy only",
        "Convert DC to AC",
        "Measure rotor slip"
      ],
      "solution": "Rectification allows current of one output polarity."
    },
    {
      "id": "ve-retired-solving-10291",
      "subject": "EE",
      "topic": "Electrical Machines 1",
      "difficulty": "easy",
      "methodFamily": "dc-back-emf",
      "quizType": "SOLVING",
      "itemType": "FORMULA",
      "question": "A DC motor operates at 320 V with armature current 40 A and resistance 0.4 Ω. Neglect brush drop. Determine back EMF. (Choose the closest value.)",
      "answer": "304 V",
      "distractors": [
        "16 V",
        "336 V",
        "8 V"
      ],
      "solution": "Eb = V − IaRa = 320 − 40 × 0.4 V. Closest answer: 304 V."
    },
    {
      "id": "ve-retired-solving-10292",
      "subject": "EE",
      "topic": "Electrical Machines 2",
      "difficulty": "medium",
      "methodFamily": "synchronous-power",
      "quizType": "SOLVING",
      "itemType": "FORMULA",
      "question": "A cylindrical-rotor synchronous generator has per-phase E=3200 V, V=2500 V, Xs=12 Ω and load angle 35°. Neglect resistance. Determine total three-phase real output. (Choose the closest value.)",
      "answer": "1147.153 kW",
      "distractors": [
        "2000 kW",
        "382.3843 kW",
        "1638.304 kW"
      ],
      "solution": "P = 3EV sin δ/Xs = 3 × 3200 × 2500 × sin(35°)/(12 × 1000) kW. Closest answer: 1147.153 kW."
    },
    {
      "id": "ve-retired-solving-10293",
      "subject": "EE",
      "topic": "Electrical Machines 1",
      "difficulty": "easy",
      "methodFamily": "per-unit",
      "quizType": "SOLVING",
      "itemType": "FORMULA",
      "question": "A transformer has 0.12 pu reactance on a 40 MVA base. Convert to 90 MVA at the same voltage base. (Choose the closest value.)",
      "answer": "0.27 pu",
      "distractors": [
        "0.05333333 pu",
        "0.12 pu",
        "2.25 pu"
      ],
      "solution": "At unchanged voltage base, Znew = Zold × Snew/Sold = 0.12 × 90/40 pu. Closest answer: 0.27 pu."
    },
    {
      "id": "ve-retired-solving-10294",
      "subject": "EE",
      "topic": "Power System Analysis",
      "difficulty": "medium",
      "methodFamily": "fault-current",
      "quizType": "SOLVING",
      "itemType": "FORMULA",
      "question": "A 13.8 kV bus has base 125 MVA and Thevenin reactance 0.2 pu. Prefault voltage is 1 pu. Determine three-phase bolted fault current. (Choose the closest value.)",
      "answer": "26.14811 kA",
      "distractors": [
        "45.28986 kA",
        "1.045924 kA",
        "5.229622 kA"
      ],
      "solution": "Ibase = Sbase/(√3 VLL) in kA using MVA and kV; If = Ibase × 1/Xpu = 125 × 1/(√3 × 13.8 × 0.2) kA. Closest answer: 26.14811 kA."
    },
    {
      "id": "ve-retired-solving-10295",
      "subject": "EE",
      "topic": "Power System Analysis",
      "difficulty": "medium",
      "methodFamily": "sil",
      "quizType": "SOLVING",
      "itemType": "FORMULA",
      "question": "A lossless three-phase line has 1.2 mH/km inductance, 10 nF/km capacitance and 215 kV line voltage. Determine SIL. (Choose the closest value.)",
      "answer": "133.4401 MW",
      "distractors": [
        "16.01281 MW",
        "400.3202 MW",
        "4219.746 MW"
      ],
      "solution": "Zc = √(L/C) = √(1.2 × 10⁻³/(10 × 10⁻⁹)) Ω; SIL = VLL²/Zc = 215²/Zc MW (line voltage in kV). Closest answer: 133.4401 MW."
    },
    {
      "id": "ve-retired-solving-10301",
      "subject": "EE",
      "topic": "Electric Circuits 2",
      "difficulty": "medium",
      "methodFamily": "rl-power",
      "quizType": "SOLVING",
      "itemType": "FORMULA",
      "question": "A series RL load has R=26 Ω, X_L=29 Ω and supply 225 V RMS. Find real power. (Choose the closest value.)",
      "answer": "867.6664 W",
      "distractors": [
        "1947.115 W",
        "967.7818 W",
        "1299.787 W"
      ],
      "solution": "P = V²R/(R² + XL²) = 225² × 26/(26² + 29²) W. Closest answer: 867.6664 W."
    },
    {
      "id": "ve-retired-solving-10302",
      "subject": "EE",
      "topic": "Electric Circuits 2",
      "difficulty": "easy",
      "methodFamily": "three-phase-power",
      "quizType": "SOLVING",
      "itemType": "FORMULA",
      "question": "A balanced three-phase 485 V line-to-line load draws 52 A at 0.91 lagging PF. Find real input power. (Choose the closest value.)",
      "answer": "39.75091 kW",
      "distractors": [
        "22.9502 kW",
        "68.8506 kW",
        "43.68232 kW"
      ],
      "solution": "P = √3 VL IL PF/1000 = √3 × 485 × 52 × 0.91/1000 kW. Closest answer: 39.75091 kW."
    },
    {
      "id": "ve-retired-solving-10303",
      "subject": "EE",
      "topic": "Electric Circuits 2",
      "difficulty": "medium",
      "methodFamily": "pf-correction",
      "quizType": "SOLVING",
      "itemType": "FORMULA",
      "question": "A 155 kW inductive load at 0.81 PF is corrected to 0.95 lagging. Find the capacitor rating. (Choose the closest value.)",
      "answer": "61.27203 kvar",
      "distractors": [
        "21.7 kvar",
        "112.2181 kvar",
        "50.94604 kvar"
      ],
      "solution": "Qc = P[tan(arccos PF1) − tan(arccos PF2)] = 155[tan(arccos 0.81) − tan(arccos 0.95)] kvar. Closest answer: 61.27203 kvar."
    },
    {
      "id": "ve-retired-solving-10304",
      "subject": "EE",
      "topic": "Electrical Machines 1",
      "difficulty": "medium",
      "methodFamily": "transformer-efficiency",
      "quizType": "SOLVING",
      "itemType": "FORMULA",
      "question": "A 130 kVA transformer has 360 W core loss and 770 W full-load copper loss. At 70% load and 0.8 PF find efficiency. (Choose the closest value.)",
      "answer": "98.99738 %",
      "distractors": [
        "99.4844 %",
        "98.47153 %",
        "98.78017 %"
      ],
      "solution": "Pout = (70/100) × 130 × 1000 × 0.8 W; Pcu = (70/100)² × 770 W; η = 100Pout/(Pout + 360 + Pcu) percent. Closest answer: 98.99738 %."
    },
    {
      "id": "ve-retired-solving-10305",
      "subject": "EE",
      "topic": "Electrical Machines 2",
      "difficulty": "medium",
      "methodFamily": "induction-power",
      "quizType": "SOLVING",
      "itemType": "FORMULA",
      "question": "An induction motor has 41 kW air-gap power, 4.1% slip and 820 W rotational loss. Find shaft output. (Choose the closest value.)",
      "answer": "38.499 kW",
      "distractors": [
        "40.18 kW",
        "0.861 kW",
        "39.319 kW"
      ],
      "solution": "Pshaft = (1 − slip)Pag − Prot = (1 − 4.1/100) × 41 − 820/1000 kW. Closest answer: 38.499 kW."
    },
    {
      "id": "ve-retired-solving-10306",
      "subject": "EE",
      "topic": "Electrical Machines 1",
      "difficulty": "easy",
      "methodFamily": "dc-back-emf",
      "quizType": "SOLVING",
      "itemType": "FORMULA",
      "question": "A DC motor operates at 325 V with armature current 41 A and resistance 0.41 Ω. Neglect brush drop. Determine back EMF. (Choose the closest value.)",
      "answer": "308.19 V",
      "distractors": [
        "341.81 V",
        "16.81 V",
        "7.926829 V"
      ],
      "solution": "Eb = V − IaRa = 325 − 41 × 0.41 V. Closest answer: 308.19 V."
    },
    {
      "id": "ve-retired-solving-10307",
      "subject": "EE",
      "topic": "Electrical Machines 2",
      "difficulty": "medium",
      "methodFamily": "synchronous-power",
      "quizType": "SOLVING",
      "itemType": "FORMULA",
      "question": "A cylindrical-rotor synchronous generator has per-phase E=3250 V, V=2525 V, Xs=12.2 Ω and load angle 36°. Neglect resistance. Determine total three-phase real output. (Choose the closest value.)",
      "answer": "1186.11 kW",
      "distractors": [
        "1632.54 kW",
        "395.3699 kW",
        "2017.93 kW"
      ],
      "solution": "P = 3EV sin δ/Xs = 3 × 3250 × 2525 × sin(36°)/(12.2 × 1000) kW. Closest answer: 1186.11 kW."
    },
    {
      "id": "ve-retired-solving-10308",
      "subject": "EE",
      "topic": "Electrical Machines 1",
      "difficulty": "easy",
      "methodFamily": "per-unit",
      "quizType": "SOLVING",
      "itemType": "FORMULA",
      "question": "A transformer has 0.122 pu reactance on a 41 MVA base. Convert to 92 MVA at the same voltage base. (Choose the closest value.)",
      "answer": "0.2737561 pu",
      "distractors": [
        "2.243902 pu",
        "0.05436957 pu",
        "0.122 pu"
      ],
      "solution": "At unchanged voltage base, Znew = Zold × Snew/Sold = 0.122 × 92/41 pu. Closest answer: 0.2737561 pu."
    },
    {
      "id": "ve-retired-solving-10309",
      "subject": "EE",
      "topic": "Power System Analysis",
      "difficulty": "medium",
      "methodFamily": "fault-current",
      "quizType": "SOLVING",
      "itemType": "FORMULA",
      "question": "A 13.8 kV bus has base 130 MVA and Thevenin reactance 0.205 pu. Prefault voltage is 1 pu. Determine three-phase bolted fault current. (Choose the closest value.)",
      "answer": "26.53077 kA",
      "distractors": [
        "45.95263 kA",
        "1.114955 kA",
        "5.438807 kA"
      ],
      "solution": "Ibase = Sbase/(√3 VLL) in kA using MVA and kV; If = Ibase × 1/Xpu = 130 × 1/(√3 × 13.8 × 0.205) kA. Closest answer: 26.53077 kA."
    },
    {
      "id": "ve-retired-solving-10310",
      "subject": "EE",
      "topic": "Power System Analysis",
      "difficulty": "medium",
      "methodFamily": "sil",
      "quizType": "SOLVING",
      "itemType": "FORMULA",
      "question": "A lossless three-phase line has 1.22 mH/km inductance, 10.1 nF/km capacitance and 220 kV line voltage. Determine SIL. (Choose the closest value.)",
      "answer": "139.2599 MW",
      "distractors": [
        "417.7798 MW",
        "16.82149 MW",
        "4403.785 MW"
      ],
      "solution": "Zc = √(L/C) = √(1.22 × 10⁻³/(10.1 × 10⁻⁹)) Ω; SIL = VLL²/Zc = 220²/Zc MW (line voltage in kV). Closest answer: 139.2599 MW."
    },
    {
      "id": "ve-retired-solving-10311",
      "subject": "EE",
      "topic": "Electric Circuits 1",
      "difficulty": "easy",
      "methodFamily": "maximum-power",
      "quizType": "SOLVING",
      "itemType": "FORMULA",
      "question": "A linear DC network has Thevenin voltage 66 V and resistance 25 Ω. Determine maximum power to a resistive load. (Choose the closest value.)",
      "answer": "43.56 W",
      "distractors": [
        "87.12 W",
        "174.24 W",
        "21.78 W"
      ],
      "solution": "Maximum power occurs at RL = Rth; Pmax = Vth²/(4Rth) = 66²/(4 × 25) W. Closest answer: 43.56 W."
    },
    {
      "id": "ve-retired-solving-10312",
      "subject": "EE",
      "topic": "Electric Circuits 2",
      "difficulty": "medium",
      "methodFamily": "resonance-q",
      "quizType": "SOLVING",
      "itemType": "FORMULA",
      "question": "A series RLC circuit has 62 mH, 31 μF and 8.2 Ω. Find the quality factor at resonance. (Choose the closest value.)",
      "answer": "5.453824",
      "distractors": [
        "0.1724651",
        "366.7151",
        "0.1833576"
      ],
      "solution": "Q = √(L/C)/R = √(62 × 10⁻³/(31 × 10⁻⁶))/8.2. Closest answer: 5.453824."
    },
    {
      "id": "ve-retired-solving-10313",
      "subject": "EE",
      "topic": "Power System Protection",
      "difficulty": "easy",
      "methodFamily": "ct-ratio",
      "quizType": "SOLVING",
      "itemType": "FORMULA",
      "question": "A 620:5 A current transformer feeds a relay set to 2.05 A secondary pickup. Determine primary pickup. (Choose the closest value.)",
      "answer": "254.2 A",
      "distractors": [
        "0.01653226 A",
        "620 A",
        "1271 A"
      ],
      "solution": "Iprimary = Isecondary × CT ratio = 2.05 × 620/5 A. Closest answer: 254.2 A."
    },
    {
      "id": "ve-retired-solving-10314",
      "subject": "EE",
      "topic": "Industrial Electronics",
      "difficulty": "medium",
      "methodFamily": "buck-power",
      "quizType": "SOLVING",
      "itemType": "FORMULA",
      "question": "An ideal continuous-conduction buck converter has 205 V input, duty ratio 0.62 and 26 Ω load. Find load power. (Choose the closest value.)",
      "answer": "621.3235 W",
      "distractors": [
        "1002.135 W",
        "1616.346 W",
        "233.4004 W"
      ],
      "solution": "Vo = DVin = 0.62 × 205 V; P = Vo²/R = (0.62 × 205)²/26 W. Closest answer: 621.3235 W."
    },
    {
      "id": "ve-retired-solving-10315",
      "subject": "EE",
      "topic": "Electric Circuits 2",
      "difficulty": "medium",
      "methodFamily": "rc-charge",
      "quizType": "SOLVING",
      "itemType": "FORMULA",
      "question": "An initially uncharged 310 μF capacitor charges through 6.2 kΩ from 62 V DC. Find capacitor voltage after 2 time constants. (Choose the closest value.)",
      "answer": "53.60921 V",
      "distractors": [
        "24.3951 V",
        "8.390788 V",
        "62 V"
      ],
      "solution": "At t = 2 RC, Vc = V(1 − exp(−t/RC)) = 62[1 − exp(−2)] V. Closest answer: 53.60921 V."
    },
    {
      "id": "ve-retired-solving-10316",
      "subject": "EE",
      "topic": "Electric Circuits 2",
      "difficulty": "medium",
      "methodFamily": "rl-power",
      "quizType": "SOLVING",
      "itemType": "FORMULA",
      "question": "A series RL load has R=27 Ω, X_L=30 Ω and supply 230 V RMS. Find real power. (Choose the closest value.)",
      "answer": "876.7956 W",
      "distractors": [
        "1310.675 W",
        "1959.259 W",
        "974.2173 W"
      ],
      "solution": "P = V²R/(R² + XL²) = 230² × 27/(27² + 30²) W. Closest answer: 876.7956 W."
    },
    {
      "id": "ve-retired-solving-10317",
      "subject": "EE",
      "topic": "Electric Circuits 2",
      "difficulty": "easy",
      "methodFamily": "three-phase-power",
      "quizType": "SOLVING",
      "itemType": "FORMULA",
      "question": "A balanced three-phase 490 V line-to-line load draws 54 A at 0.92 lagging PF. Find real input power. (Choose the closest value.)",
      "answer": "42.16366 kW",
      "distractors": [
        "24.3432 kW",
        "73.0296 kW",
        "45.83006 kW"
      ],
      "solution": "P = √3 VL IL PF/1000 = √3 × 490 × 54 × 0.92/1000 kW. Closest answer: 42.16366 kW."
    },
    {
      "id": "ve-retired-solving-10318",
      "subject": "EE",
      "topic": "Electric Circuits 2",
      "difficulty": "medium",
      "methodFamily": "pf-correction",
      "quizType": "SOLVING",
      "itemType": "FORMULA",
      "question": "A 160 kW inductive load at 0.82 PF is corrected to 0.95 lagging. Find the capacitor rating. (Choose the closest value.)",
      "answer": "59.09123 kvar",
      "distractors": [
        "111.6807 kvar",
        "20.8 kvar",
        "52.58946 kvar"
      ],
      "solution": "Qc = P[tan(arccos PF1) − tan(arccos PF2)] = 160[tan(arccos 0.82) − tan(arccos 0.95)] kvar. Closest answer: 59.09123 kvar."
    },
    {
      "id": "ve-retired-solving-10319",
      "subject": "EE",
      "topic": "Electrical Machines 1",
      "difficulty": "medium",
      "methodFamily": "transformer-efficiency",
      "quizType": "SOLVING",
      "itemType": "FORMULA",
      "question": "A 135 kVA transformer has 370 W core loss and 790 W full-load copper loss. At 70% load and 0.8 PF find efficiency. (Choose the closest value.)",
      "answer": "99.00847 %",
      "distractors": [
        "98.79383 %",
        "98.4888 %",
        "99.49057 %"
      ],
      "solution": "Pout = (70/100) × 135 × 1000 × 0.8 W; Pcu = (70/100)² × 790 W; η = 100Pout/(Pout + 370 + Pcu) percent. Closest answer: 99.00847 %."
    },
    {
      "id": "ve-retired-solving-10320",
      "subject": "EE",
      "topic": "Electrical Machines 2",
      "difficulty": "medium",
      "methodFamily": "induction-power",
      "quizType": "SOLVING",
      "itemType": "FORMULA",
      "question": "An induction motor has 42 kW air-gap power, 4.2% slip and 840 W rotational loss. Find shaft output. (Choose the closest value.)",
      "answer": "39.396 kW",
      "distractors": [
        "40.236 kW",
        "41.16 kW",
        "0.924 kW"
      ],
      "solution": "Pshaft = (1 − slip)Pag − Prot = (1 − 4.2/100) × 42 − 840/1000 kW. Closest answer: 39.396 kW."
    },
    {
      "id": "ve-retired-solving-10321",
      "subject": "EE",
      "topic": "Electrical Machines 1",
      "difficulty": "easy",
      "methodFamily": "dc-back-emf",
      "quizType": "SOLVING",
      "itemType": "FORMULA",
      "question": "A DC motor operates at 330 V with armature current 42 A and resistance 0.42 Ω. Neglect brush drop. Determine back EMF. (Choose the closest value.)",
      "answer": "312.36 V",
      "distractors": [
        "347.64 V",
        "17.64 V",
        "7.857143 V"
      ],
      "solution": "Eb = V − IaRa = 330 − 42 × 0.42 V. Closest answer: 312.36 V."
    },
    {
      "id": "ve-retired-solving-10322",
      "subject": "EE",
      "topic": "Electrical Machines 2",
      "difficulty": "medium",
      "methodFamily": "synchronous-power",
      "quizType": "SOLVING",
      "itemType": "FORMULA",
      "question": "A cylindrical-rotor synchronous generator has per-phase E=3300 V, V=2550 V, Xs=12.4 Ω and load angle 37°. Neglect resistance. Determine total three-phase real output. (Choose the closest value.)",
      "answer": "1225.227 kW",
      "distractors": [
        "408.4091 kW",
        "1625.932 kW",
        "2035.887 kW"
      ],
      "solution": "P = 3EV sin δ/Xs = 3 × 3300 × 2550 × sin(37°)/(12.4 × 1000) kW. Closest answer: 1225.227 kW."
    },
    {
      "id": "ve-retired-solving-10323",
      "subject": "EE",
      "topic": "Electrical Machines 1",
      "difficulty": "easy",
      "methodFamily": "per-unit",
      "quizType": "SOLVING",
      "itemType": "FORMULA",
      "question": "A transformer has 0.124 pu reactance on a 42 MVA base. Convert to 94 MVA at the same voltage base. (Choose the closest value.)",
      "answer": "0.2775238 pu",
      "distractors": [
        "0.124 pu",
        "0.05540426 pu",
        "2.238095 pu"
      ],
      "solution": "At unchanged voltage base, Znew = Zold × Snew/Sold = 0.124 × 94/42 pu. Closest answer: 0.2775238 pu."
    },
    {
      "id": "ve-retired-solving-10324",
      "subject": "EE",
      "topic": "Power System Analysis",
      "difficulty": "medium",
      "methodFamily": "fault-current",
      "quizType": "SOLVING",
      "itemType": "FORMULA",
      "question": "A 13.8 kV bus has base 135 MVA and Thevenin reactance 0.21 pu. Prefault voltage is 1 pu. Determine three-phase bolted fault current. (Choose the closest value.)",
      "answer": "26.8952 kA",
      "distractors": [
        "5.647992 kA",
        "46.58385 kA",
        "1.186078 kA"
      ],
      "solution": "Ibase = Sbase/(√3 VLL) in kA using MVA and kV; If = Ibase × 1/Xpu = 135 × 1/(√3 × 13.8 × 0.21) kA. Closest answer: 26.8952 kA."
    },
    {
      "id": "ve-retired-solving-10325",
      "subject": "EE",
      "topic": "Power System Analysis",
      "difficulty": "medium",
      "methodFamily": "sil",
      "quizType": "SOLVING",
      "itemType": "FORMULA",
      "question": "A lossless three-phase line has 1.24 mH/km inductance, 10.2 nF/km capacitance and 225 kV line voltage. Determine SIL. (Choose the closest value.)",
      "answer": "145.1959 MW",
      "distractors": [
        "435.5876 MW",
        "17.65126 MW",
        "4591.497 MW"
      ],
      "solution": "Zc = √(L/C) = √(1.24 × 10⁻³/(10.2 × 10⁻⁹)) Ω; SIL = VLL²/Zc = 225²/Zc MW (line voltage in kV). Closest answer: 145.1959 MW."
    },
    {
      "id": "ve-retired-solving-10326",
      "subject": "EE",
      "topic": "Electric Circuits 1",
      "difficulty": "easy",
      "methodFamily": "maximum-power",
      "quizType": "SOLVING",
      "itemType": "FORMULA",
      "question": "A linear DC network has Thevenin voltage 68 V and resistance 26 Ω. Determine maximum power to a resistive load. (Choose the closest value.)",
      "answer": "44.46154 W",
      "distractors": [
        "177.8462 W",
        "88.92308 W",
        "22.23077 W"
      ],
      "solution": "Maximum power occurs at RL = Rth; Pmax = Vth²/(4Rth) = 68²/(4 × 26) W. Closest answer: 44.46154 W."
    },
    {
      "id": "ve-retired-solving-10327",
      "subject": "EE",
      "topic": "Electric Circuits 2",
      "difficulty": "medium",
      "methodFamily": "resonance-q",
      "quizType": "SOLVING",
      "itemType": "FORMULA",
      "question": "A series RLC circuit has 64 mH, 32 μF and 8.4 Ω. Find the quality factor at resonance. (Choose the closest value.)",
      "answer": "5.323971",
      "distractors": [
        "0.1878297",
        "375.6594",
        "0.1683588"
      ],
      "solution": "Q = √(L/C)/R = √(64 × 10⁻³/(32 × 10⁻⁶))/8.4. Closest answer: 5.323971."
    },
    {
      "id": "ve-retired-solving-10328",
      "subject": "EE",
      "topic": "Power System Protection",
      "difficulty": "easy",
      "methodFamily": "ct-ratio",
      "quizType": "SOLVING",
      "itemType": "FORMULA",
      "question": "A 640:5 A current transformer feeds a relay set to 2.1 A secondary pickup. Determine primary pickup. (Choose the closest value.)",
      "answer": "268.8 A",
      "distractors": [
        "1344 A",
        "0.01640625 A",
        "640 A"
      ],
      "solution": "Iprimary = Isecondary × CT ratio = 2.1 × 640/5 A. Closest answer: 268.8 A."
    },
    {
      "id": "ve-retired-solving-10329",
      "subject": "EE",
      "topic": "Industrial Electronics",
      "difficulty": "medium",
      "methodFamily": "buck-power",
      "quizType": "SOLVING",
      "itemType": "FORMULA",
      "question": "An ideal continuous-conduction buck converter has 210 V input, duty ratio 0.64 and 27 Ω load. Find load power. (Choose the closest value.)",
      "answer": "669.0133 W",
      "distractors": [
        "1045.333 W",
        "1633.333 W",
        "211.68 W"
      ],
      "solution": "Vo = DVin = 0.64 × 210 V; P = Vo²/R = (0.64 × 210)²/27 W. Closest answer: 669.0133 W."
    },
    {
      "id": "ve-retired-solving-10330",
      "subject": "EE",
      "topic": "Electric Circuits 2",
      "difficulty": "medium",
      "methodFamily": "rc-charge",
      "quizType": "SOLVING",
      "itemType": "FORMULA",
      "question": "An initially uncharged 320 μF capacitor charges through 6.4 kΩ from 64 V DC. Find capacitor voltage after 3 time constants. (Choose the closest value.)",
      "answer": "60.81363 V",
      "distractors": [
        "3.186372 V",
        "18.142 V",
        "64 V"
      ],
      "solution": "At t = 3 RC, Vc = V(1 − exp(−t/RC)) = 64[1 − exp(−3)] V. Closest answer: 60.81363 V."
    },
    {
      "id": "ve-retired-solving-10331",
      "subject": "EE",
      "topic": "Electric Circuits 2",
      "difficulty": "medium",
      "methodFamily": "rl-power",
      "quizType": "SOLVING",
      "itemType": "FORMULA",
      "question": "A series RL load has R=28 Ω, X_L=31 Ω and supply 235 V RMS. Find real power. (Choose the closest value.)",
      "answer": "886.1318 W",
      "distractors": [
        "981.0745 W",
        "1972.321 W",
        "1322.02 W"
      ],
      "solution": "P = V²R/(R² + XL²) = 235² × 28/(28² + 31²) W. Closest answer: 886.1318 W."
    },
    {
      "id": "ve-retired-solving-10332",
      "subject": "EE",
      "topic": "Electric Circuits 2",
      "difficulty": "easy",
      "methodFamily": "three-phase-power",
      "quizType": "SOLVING",
      "itemType": "FORMULA",
      "question": "A balanced three-phase 495 V line-to-line load draws 56 A at 0.93 lagging PF. Find real input power. (Choose the closest value.)",
      "answer": "44.65158 kW",
      "distractors": [
        "48.01245 kW",
        "25.7796 kW",
        "77.3388 kW"
      ],
      "solution": "P = √3 VL IL PF/1000 = √3 × 495 × 56 × 0.93/1000 kW. Closest answer: 44.65158 kW."
    },
    {
      "id": "ve-retired-solving-10333",
      "subject": "EE",
      "topic": "Electric Circuits 2",
      "difficulty": "medium",
      "methodFamily": "pf-correction",
      "quizType": "SOLVING",
      "itemType": "FORMULA",
      "question": "A 165 kW inductive load at 0.83 PF is corrected to 0.95 lagging. Find the capacitor rating. (Choose the closest value.)",
      "answer": "56.6478 kvar",
      "distractors": [
        "110.8807 kvar",
        "19.8 kvar",
        "54.23288 kvar"
      ],
      "solution": "Qc = P[tan(arccos PF1) − tan(arccos PF2)] = 165[tan(arccos 0.83) − tan(arccos 0.95)] kvar. Closest answer: 56.6478 kvar."
    },
    {
      "id": "ve-retired-solving-10334",
      "subject": "EE",
      "topic": "Electrical Machines 1",
      "difficulty": "medium",
      "methodFamily": "transformer-efficiency",
      "quizType": "SOLVING",
      "itemType": "FORMULA",
      "question": "A 140 kVA transformer has 380 W core loss and 810 W full-load copper loss. At 70% load and 0.8 PF find efficiency. (Choose the closest value.)",
      "answer": "99.01878 %",
      "distractors": [
        "98.50484 %",
        "98.80651 %",
        "99.4963 %"
      ],
      "solution": "Pout = (70/100) × 140 × 1000 × 0.8 W; Pcu = (70/100)² × 810 W; η = 100Pout/(Pout + 380 + Pcu) percent. Closest answer: 99.01878 %."
    },
    {
      "id": "ve-retired-solving-10335",
      "subject": "EE",
      "topic": "Electrical Machines 2",
      "difficulty": "medium",
      "methodFamily": "induction-power",
      "quizType": "SOLVING",
      "itemType": "FORMULA",
      "question": "An induction motor has 43 kW air-gap power, 4.3% slip and 860 W rotational loss. Find shaft output. (Choose the closest value.)",
      "answer": "40.291 kW",
      "distractors": [
        "0.989 kW",
        "42.14 kW",
        "41.151 kW"
      ],
      "solution": "Pshaft = (1 − slip)Pag − Prot = (1 − 4.3/100) × 43 − 860/1000 kW. Closest answer: 40.291 kW."
    },
    {
      "id": "ve-retired-solving-10336",
      "subject": "EE",
      "topic": "Electrical Machines 1",
      "difficulty": "easy",
      "methodFamily": "dc-back-emf",
      "quizType": "SOLVING",
      "itemType": "FORMULA",
      "question": "A DC motor operates at 335 V with armature current 43 A and resistance 0.43 Ω. Neglect brush drop. Determine back EMF. (Choose the closest value.)",
      "answer": "316.51 V",
      "distractors": [
        "7.790698 V",
        "353.49 V",
        "18.49 V"
      ],
      "solution": "Eb = V − IaRa = 335 − 43 × 0.43 V. Closest answer: 316.51 V."
    },
    {
      "id": "ve-retired-solving-10337",
      "subject": "EE",
      "topic": "Electrical Machines 2",
      "difficulty": "medium",
      "methodFamily": "synchronous-power",
      "quizType": "SOLVING",
      "itemType": "FORMULA",
      "question": "A cylindrical-rotor synchronous generator has per-phase E=3350 V, V=2575 V, Xs=12.6 Ω and load angle 38°. Neglect resistance. Determine total three-phase real output. (Choose the closest value.)",
      "answer": "1264.488 kW",
      "distractors": [
        "421.496 kW",
        "1618.471 kW",
        "2053.869 kW"
      ],
      "solution": "P = 3EV sin δ/Xs = 3 × 3350 × 2575 × sin(38°)/(12.6 × 1000) kW. Closest answer: 1264.488 kW."
    },
    {
      "id": "ve-retired-solving-10338",
      "subject": "EE",
      "topic": "Electrical Machines 1",
      "difficulty": "easy",
      "methodFamily": "per-unit",
      "quizType": "SOLVING",
      "itemType": "FORMULA",
      "question": "A transformer has 0.126 pu reactance on a 43 MVA base. Convert to 96 MVA at the same voltage base. (Choose the closest value.)",
      "answer": "0.2813023 pu",
      "distractors": [
        "0.0564375 pu",
        "0.126 pu",
        "2.232558 pu"
      ],
      "solution": "At unchanged voltage base, Znew = Zold × Snew/Sold = 0.126 × 96/43 pu. Closest answer: 0.2813023 pu."
    },
    {
      "id": "ve-retired-solving-10339",
      "subject": "EE",
      "topic": "Power System Analysis",
      "difficulty": "medium",
      "methodFamily": "fault-current",
      "quizType": "SOLVING",
      "itemType": "FORMULA",
      "question": "A 13.8 kV bus has base 140 MVA and Thevenin reactance 0.215 pu. Prefault voltage is 1 pu. Determine three-phase bolted fault current. (Choose the closest value.)",
      "answer": "27.24268 kA",
      "distractors": [
        "1.259293 kA",
        "47.18571 kA",
        "5.857177 kA"
      ],
      "solution": "Ibase = Sbase/(√3 VLL) in kA using MVA and kV; If = Ibase × 1/Xpu = 140 × 1/(√3 × 13.8 × 0.215) kA. Closest answer: 27.24268 kA."
    },
    {
      "id": "ve-retired-solving-10340",
      "subject": "EE",
      "topic": "Power System Analysis",
      "difficulty": "medium",
      "methodFamily": "sil",
      "quizType": "SOLVING",
      "itemType": "FORMULA",
      "question": "A lossless three-phase line has 1.26 mH/km inductance, 10.3 nF/km capacitance and 230 kV line voltage. Determine SIL. (Choose the closest value.)",
      "answer": "151.2478 MW",
      "distractors": [
        "4782.875 MW",
        "453.7433 MW",
        "18.50216 MW"
      ],
      "solution": "Zc = √(L/C) = √(1.26 × 10⁻³/(10.3 × 10⁻⁹)) Ω; SIL = VLL²/Zc = 230²/Zc MW (line voltage in kV). Closest answer: 151.2478 MW."
    },
    {
      "id": "ve-retired-solving-10341",
      "subject": "EE",
      "topic": "Electric Circuits 1",
      "difficulty": "easy",
      "methodFamily": "maximum-power",
      "quizType": "SOLVING",
      "itemType": "FORMULA",
      "question": "A linear DC network has Thevenin voltage 70 V and resistance 27 Ω. Determine maximum power to a resistive load. (Choose the closest value.)",
      "answer": "45.37037 W",
      "distractors": [
        "181.4815 W",
        "90.74074 W",
        "22.68519 W"
      ],
      "solution": "Maximum power occurs at RL = Rth; Pmax = Vth²/(4Rth) = 70²/(4 × 27) W. Closest answer: 45.37037 W."
    },
    {
      "id": "ve-retired-solving-10342",
      "subject": "EE",
      "topic": "Electric Circuits 2",
      "difficulty": "medium",
      "methodFamily": "resonance-q",
      "quizType": "SOLVING",
      "itemType": "FORMULA",
      "question": "A series RLC circuit has 66 mH, 33 μF and 8.6 Ω. Find the quality factor at resonance. (Choose the closest value.)",
      "answer": "5.200158",
      "distractors": [
        "384.6037",
        "0.1923018",
        "0.1644434"
      ],
      "solution": "Q = √(L/C)/R = √(66 × 10⁻³/(33 × 10⁻⁶))/8.6. Closest answer: 5.200158."
    },
    {
      "id": "ve-retired-solving-10343",
      "subject": "EE",
      "topic": "Power System Protection",
      "difficulty": "easy",
      "methodFamily": "ct-ratio",
      "quizType": "SOLVING",
      "itemType": "FORMULA",
      "question": "A 660:5 A current transformer feeds a relay set to 2.15 A secondary pickup. Determine primary pickup. (Choose the closest value.)",
      "answer": "283.8 A",
      "distractors": [
        "660 A",
        "0.01628788 A",
        "1419 A"
      ],
      "solution": "Iprimary = Isecondary × CT ratio = 2.15 × 660/5 A. Closest answer: 283.8 A."
    },
    {
      "id": "ve-retired-solving-10344",
      "subject": "EE",
      "topic": "Industrial Electronics",
      "difficulty": "medium",
      "methodFamily": "buck-power",
      "quizType": "SOLVING",
      "itemType": "FORMULA",
      "question": "An ideal continuous-conduction buck converter has 215 V input, duty ratio 0.66 and 28 Ω load. Find load power. (Choose the closest value.)",
      "answer": "719.1289 W",
      "distractors": [
        "190.8432 W",
        "1089.589 W",
        "1650.893 W"
      ],
      "solution": "Vo = DVin = 0.66 × 215 V; P = Vo²/R = (0.66 × 215)²/28 W. Closest answer: 719.1289 W."
    },
    {
      "id": "ve-retired-solving-10345",
      "subject": "EE",
      "topic": "Electric Circuits 2",
      "difficulty": "medium",
      "methodFamily": "rc-charge",
      "quizType": "SOLVING",
      "itemType": "FORMULA",
      "question": "An initially uncharged 330 μF capacitor charges through 6.6 kΩ from 66 V DC. Find capacitor voltage after 4 time constants. (Choose the closest value.)",
      "answer": "64.79117 V",
      "distractors": [
        "1.208832 V",
        "14.59915 V",
        "66 V"
      ],
      "solution": "At t = 4 RC, Vc = V(1 − exp(−t/RC)) = 66[1 − exp(−4)] V. Closest answer: 64.79117 V."
    },
    {
      "id": "ve-retired-solving-10346",
      "subject": "EE",
      "topic": "Electric Circuits 2",
      "difficulty": "medium",
      "methodFamily": "rl-power",
      "quizType": "SOLVING",
      "itemType": "FORMULA",
      "question": "A series RL load has R=29 Ω, X_L=32 Ω and supply 240 V RMS. Find real power. (Choose the closest value.)",
      "answer": "895.6568 W",
      "distractors": [
        "1986.207 W",
        "988.311 W",
        "1333.777 W"
      ],
      "solution": "P = V²R/(R² + XL²) = 240² × 29/(29² + 32²) W. Closest answer: 895.6568 W."
    },
    {
      "id": "ve-retired-solving-10347",
      "subject": "EE",
      "topic": "Electric Circuits 2",
      "difficulty": "easy",
      "methodFamily": "three-phase-power",
      "quizType": "SOLVING",
      "itemType": "FORMULA",
      "question": "A balanced three-phase 500 V line-to-line load draws 58 A at 0.94 lagging PF. Find real input power. (Choose the closest value.)",
      "answer": "47.21571 kW",
      "distractors": [
        "81.78 kW",
        "27.26 kW",
        "50.22947 kW"
      ],
      "solution": "P = √3 VL IL PF/1000 = √3 × 500 × 58 × 0.94/1000 kW. Closest answer: 47.21571 kW."
    },
    {
      "id": "ve-retired-solving-10348",
      "subject": "EE",
      "topic": "Electric Circuits 2",
      "difficulty": "medium",
      "methodFamily": "pf-correction",
      "quizType": "SOLVING",
      "itemType": "FORMULA",
      "question": "A 170 kW inductive load at 0.84 PF is corrected to 0.95 lagging. Find the capacitor rating. (Choose the closest value.)",
      "answer": "53.93285 kvar",
      "distractors": [
        "55.8763 kvar",
        "109.8092 kvar",
        "18.7 kvar"
      ],
      "solution": "Qc = P[tan(arccos PF1) − tan(arccos PF2)] = 170[tan(arccos 0.84) − tan(arccos 0.95)] kvar. Closest answer: 53.93285 kvar."
    },
    {
      "id": "ve-retired-solving-10349",
      "subject": "EE",
      "topic": "Electrical Machines 1",
      "difficulty": "medium",
      "methodFamily": "transformer-efficiency",
      "quizType": "SOLVING",
      "itemType": "FORMULA",
      "question": "A 145 kVA transformer has 390 W core loss and 830 W full-load copper loss. At 70% load and 0.8 PF find efficiency. (Choose the closest value.)",
      "answer": "99.02838 %",
      "distractors": [
        "98.51978 %",
        "98.81832 %",
        "99.50163 %"
      ],
      "solution": "Pout = (70/100) × 145 × 1000 × 0.8 W; Pcu = (70/100)² × 830 W; η = 100Pout/(Pout + 390 + Pcu) percent. Closest answer: 99.02838 %."
    },
    {
      "id": "ve-retired-solving-10350",
      "subject": "EE",
      "topic": "Electrical Machines 2",
      "difficulty": "medium",
      "methodFamily": "induction-power",
      "quizType": "SOLVING",
      "itemType": "FORMULA",
      "question": "An induction motor has 44 kW air-gap power, 4.4% slip and 880 W rotational loss. Find shaft output. (Choose the closest value.)",
      "answer": "41.184 kW",
      "distractors": [
        "43.12 kW",
        "1.056 kW",
        "42.064 kW"
      ],
      "solution": "Pshaft = (1 − slip)Pag − Prot = (1 − 4.4/100) × 44 − 880/1000 kW. Closest answer: 41.184 kW."
    },
    {
      "id": "ve-retired-solving-10351",
      "subject": "EE",
      "topic": "Electrical Machines 1",
      "difficulty": "easy",
      "methodFamily": "dc-back-emf",
      "quizType": "SOLVING",
      "itemType": "FORMULA",
      "question": "A DC motor operates at 340 V with armature current 44 A and resistance 0.44 Ω. Neglect brush drop. Determine back EMF. (Choose the closest value.)",
      "answer": "320.64 V",
      "distractors": [
        "19.36 V",
        "359.36 V",
        "7.727273 V"
      ],
      "solution": "Eb = V − IaRa = 340 − 44 × 0.44 V. Closest answer: 320.64 V."
    },
    {
      "id": "ve-retired-solving-10352",
      "subject": "EE",
      "topic": "Electrical Machines 2",
      "difficulty": "medium",
      "methodFamily": "synchronous-power",
      "quizType": "SOLVING",
      "itemType": "FORMULA",
      "question": "A cylindrical-rotor synchronous generator has per-phase E=3400 V, V=2600 V, Xs=12.8 Ω and load angle 39°. Neglect resistance. Determine total three-phase real output. (Choose the closest value.)",
      "answer": "1303.873 kW",
      "distractors": [
        "2071.875 kW",
        "434.6244 kW",
        "1610.149 kW"
      ],
      "solution": "P = 3EV sin δ/Xs = 3 × 3400 × 2600 × sin(39°)/(12.8 × 1000) kW. Closest answer: 1303.873 kW."
    },
    {
      "id": "ve-retired-solving-10353",
      "subject": "EE",
      "topic": "Electrical Machines 1",
      "difficulty": "easy",
      "methodFamily": "per-unit",
      "quizType": "SOLVING",
      "itemType": "FORMULA",
      "question": "A transformer has 0.128 pu reactance on a 44 MVA base. Convert to 98 MVA at the same voltage base. (Choose the closest value.)",
      "answer": "0.2850909 pu",
      "distractors": [
        "0.05746939 pu",
        "0.128 pu",
        "2.227273 pu"
      ],
      "solution": "At unchanged voltage base, Znew = Zold × Snew/Sold = 0.128 × 98/44 pu. Closest answer: 0.2850909 pu."
    },
    {
      "id": "ve-retired-solving-10354",
      "subject": "EE",
      "topic": "Power System Analysis",
      "difficulty": "medium",
      "methodFamily": "fault-current",
      "quizType": "SOLVING",
      "itemType": "FORMULA",
      "question": "A 13.8 kV bus has base 145 MVA and Thevenin reactance 0.22 pu. Prefault voltage is 1 pu. Determine three-phase bolted fault current. (Choose the closest value.)",
      "answer": "27.57437 kA",
      "distractors": [
        "47.76021 kA",
        "1.3346 kA",
        "6.066362 kA"
      ],
      "solution": "Ibase = Sbase/(√3 VLL) in kA using MVA and kV; If = Ibase × 1/Xpu = 145 × 1/(√3 × 13.8 × 0.22) kA. Closest answer: 27.57437 kA."
    },
    {
      "id": "ve-retired-solving-10355",
      "subject": "EE",
      "topic": "Power System Analysis",
      "difficulty": "medium",
      "methodFamily": "sil",
      "quizType": "SOLVING",
      "itemType": "FORMULA",
      "question": "A lossless three-phase line has 1.28 mH/km inductance, 10.4 nF/km capacitance and 235 kV line voltage. Determine SIL. (Choose the closest value.)",
      "answer": "157.4155 MW",
      "distractors": [
        "19.37421 MW",
        "472.2464 MW",
        "4977.914 MW"
      ],
      "solution": "Zc = √(L/C) = √(1.28 × 10⁻³/(10.4 × 10⁻⁹)) Ω; SIL = VLL²/Zc = 235²/Zc MW (line voltage in kV). Closest answer: 157.4155 MW."
    },
    {
      "id": "ve-retired-solving-10356",
      "subject": "EE",
      "topic": "Electric Circuits 1",
      "difficulty": "easy",
      "methodFamily": "maximum-power",
      "quizType": "SOLVING",
      "itemType": "FORMULA",
      "question": "A linear DC network has Thevenin voltage 72 V and resistance 28 Ω. Determine maximum power to a resistive load. (Choose the closest value.)",
      "answer": "46.28571 W",
      "distractors": [
        "23.14286 W",
        "185.1429 W",
        "92.57143 W"
      ],
      "solution": "Maximum power occurs at RL = Rth; Pmax = Vth²/(4Rth) = 72²/(4 × 28) W. Closest answer: 46.28571 W."
    },
    {
      "id": "ve-retired-solving-10357",
      "subject": "EE",
      "topic": "Electric Circuits 2",
      "difficulty": "medium",
      "methodFamily": "resonance-q",
      "quizType": "SOLVING",
      "itemType": "FORMULA",
      "question": "A series RLC circuit has 68 mH, 34 μF and 8.8 Ω. Find the quality factor at resonance. (Choose the closest value.)",
      "answer": "5.081973",
      "distractors": [
        "393.548",
        "0.196774",
        "0.1607061"
      ],
      "solution": "Q = √(L/C)/R = √(68 × 10⁻³/(34 × 10⁻⁶))/8.8. Closest answer: 5.081973."
    },
    {
      "id": "ve-retired-solving-10358",
      "subject": "EE",
      "topic": "Power System Protection",
      "difficulty": "easy",
      "methodFamily": "ct-ratio",
      "quizType": "SOLVING",
      "itemType": "FORMULA",
      "question": "A 680:5 A current transformer feeds a relay set to 2.2 A secondary pickup. Determine primary pickup. (Choose the closest value.)",
      "answer": "299.2 A",
      "distractors": [
        "0.01617647 A",
        "680 A",
        "1496 A"
      ],
      "solution": "Iprimary = Isecondary × CT ratio = 2.2 × 680/5 A. Closest answer: 299.2 A."
    },
    {
      "id": "ve-retired-solving-10359",
      "subject": "EE",
      "topic": "Industrial Electronics",
      "difficulty": "medium",
      "methodFamily": "buck-power",
      "quizType": "SOLVING",
      "itemType": "FORMULA",
      "question": "An ideal continuous-conduction buck converter has 220 V input, duty ratio 0.68 and 29 Ω load. Find load power. (Choose the closest value.)",
      "answer": "771.7297 W",
      "distractors": [
        "1668.966 W",
        "1134.897 W",
        "170.9021 W"
      ],
      "solution": "Vo = DVin = 0.68 × 220 V; P = Vo²/R = (0.68 × 220)²/29 W. Closest answer: 771.7297 W."
    },
    {
      "id": "ve-retired-solving-10360",
      "subject": "EE",
      "topic": "Electric Circuits 2",
      "difficulty": "medium",
      "methodFamily": "rc-charge",
      "quizType": "SOLVING",
      "itemType": "FORMULA",
      "question": "An initially uncharged 340 μF capacitor charges through 6.8 kΩ from 68 V DC. Find capacitor voltage after 1 time constants. (Choose the closest value.)",
      "answer": "42.9842 V",
      "distractors": [
        "50.29151 V",
        "25.0158 V",
        "68 V"
      ],
      "solution": "At t = 1 RC, Vc = V(1 − exp(−t/RC)) = 68[1 − exp(−1)] V. Closest answer: 42.9842 V."
    },
    {
      "id": "ve-retired-solving-10361",
      "subject": "EE",
      "topic": "Electric Circuits 2",
      "difficulty": "medium",
      "methodFamily": "rl-power",
      "quizType": "SOLVING",
      "itemType": "FORMULA",
      "question": "A series RL load has R=30 Ω, X_L=33 Ω and supply 245 V RMS. Find real power. (Choose the closest value.)",
      "answer": "905.3544 W",
      "distractors": [
        "2000.833 W",
        "995.8899 W",
        "1345.906 W"
      ],
      "solution": "P = V²R/(R² + XL²) = 245² × 30/(30² + 33²) W. Closest answer: 905.3544 W."
    },
    {
      "id": "ve-retired-solving-10362",
      "subject": "EE",
      "topic": "Electric Circuits 2",
      "difficulty": "easy",
      "methodFamily": "three-phase-power",
      "quizType": "SOLVING",
      "itemType": "FORMULA",
      "question": "A balanced three-phase 505 V line-to-line load draws 60 A at 0.7 lagging PF. Find real input power. (Choose the closest value.)",
      "answer": "36.7368 kW",
      "distractors": [
        "21.21 kW",
        "63.63 kW",
        "52.48114 kW"
      ],
      "solution": "P = √3 VL IL PF/1000 = √3 × 505 × 60 × 0.7/1000 kW. Closest answer: 36.7368 kW."
    },
    {
      "id": "ve-retired-solving-10363",
      "subject": "EE",
      "topic": "Electric Circuits 2",
      "difficulty": "medium",
      "methodFamily": "pf-correction",
      "quizType": "SOLVING",
      "itemType": "FORMULA",
      "question": "A 175 kW inductive load at 0.85 PF is corrected to 0.95 lagging. Find the capacitor rating. (Choose the closest value.)",
      "answer": "50.93554 kvar",
      "distractors": [
        "17.5 kvar",
        "108.4553 kvar",
        "57.51972 kvar"
      ],
      "solution": "Qc = P[tan(arccos PF1) − tan(arccos PF2)] = 175[tan(arccos 0.85) − tan(arccos 0.95)] kvar. Closest answer: 50.93554 kvar."
    },
    {
      "id": "ve-retired-solving-10364",
      "subject": "EE",
      "topic": "Electrical Machines 1",
      "difficulty": "medium",
      "methodFamily": "transformer-efficiency",
      "quizType": "SOLVING",
      "itemType": "FORMULA",
      "question": "A 150 kVA transformer has 400 W core loss and 850 W full-load copper loss. At 70% load and 0.8 PF find efficiency. (Choose the closest value.)",
      "answer": "99.03733 %",
      "distractors": [
        "99.50661 %",
        "98.53372 %",
        "98.82934 %"
      ],
      "solution": "Pout = (70/100) × 150 × 1000 × 0.8 W; Pcu = (70/100)² × 850 W; η = 100Pout/(Pout + 400 + Pcu) percent. Closest answer: 99.03733 %."
    },
    {
      "id": "ve-retired-solving-10365",
      "subject": "EE",
      "topic": "Electrical Machines 2",
      "difficulty": "medium",
      "methodFamily": "induction-power",
      "quizType": "SOLVING",
      "itemType": "FORMULA",
      "question": "An induction motor has 45 kW air-gap power, 4.5% slip and 900 W rotational loss. Find shaft output. (Choose the closest value.)",
      "answer": "42.075 kW",
      "distractors": [
        "44.1 kW",
        "1.125 kW",
        "42.975 kW"
      ],
      "solution": "Pshaft = (1 − slip)Pag − Prot = (1 − 4.5/100) × 45 − 900/1000 kW. Closest answer: 42.075 kW."
    },
    {
      "id": "ve-retired-solving-10366",
      "subject": "EE",
      "topic": "Electrical Machines 1",
      "difficulty": "easy",
      "methodFamily": "dc-back-emf",
      "quizType": "SOLVING",
      "itemType": "FORMULA",
      "question": "A DC motor operates at 345 V with armature current 45 A and resistance 0.45 Ω. Neglect brush drop. Determine back EMF. (Choose the closest value.)",
      "answer": "324.75 V",
      "distractors": [
        "365.25 V",
        "20.25 V",
        "7.666667 V"
      ],
      "solution": "Eb = V − IaRa = 345 − 45 × 0.45 V. Closest answer: 324.75 V."
    },
    {
      "id": "ve-retired-solving-10367",
      "subject": "EE",
      "topic": "Electrical Machines 2",
      "difficulty": "medium",
      "methodFamily": "synchronous-power",
      "quizType": "SOLVING",
      "itemType": "FORMULA",
      "question": "A cylindrical-rotor synchronous generator has per-phase E=3450 V, V=2625 V, Xs=13 Ω and load angle 15°. Neglect resistance. Determine total three-phase real output. (Choose the closest value.)",
      "answer": "540.9069 kW",
      "distractors": [
        "2018.692 kW",
        "180.3023 kW",
        "2089.904 kW"
      ],
      "solution": "P = 3EV sin δ/Xs = 3 × 3450 × 2625 × sin(15°)/(13 × 1000) kW. Closest answer: 540.9069 kW."
    },
    {
      "id": "ve-retired-solving-10368",
      "subject": "EE",
      "topic": "Electrical Machines 1",
      "difficulty": "easy",
      "methodFamily": "per-unit",
      "quizType": "SOLVING",
      "itemType": "FORMULA",
      "question": "A transformer has 0.13 pu reactance on a 45 MVA base. Convert to 100 MVA at the same voltage base. (Choose the closest value.)",
      "answer": "0.2888889 pu",
      "distractors": [
        "2.222222 pu",
        "0.0585 pu",
        "0.13 pu"
      ],
      "solution": "At unchanged voltage base, Znew = Zold × Snew/Sold = 0.13 × 100/45 pu. Closest answer: 0.2888889 pu."
    },
    {
      "id": "ve-retired-solving-10369",
      "subject": "EE",
      "topic": "Power System Analysis",
      "difficulty": "medium",
      "methodFamily": "fault-current",
      "quizType": "SOLVING",
      "itemType": "FORMULA",
      "question": "A 13.8 kV bus has base 150 MVA and Thevenin reactance 0.225 pu. Prefault voltage is 1 pu. Determine three-phase bolted fault current. (Choose the closest value.)",
      "answer": "27.89132 kA",
      "distractors": [
        "48.30918 kA",
        "1.411998 kA",
        "6.275546 kA"
      ],
      "solution": "Ibase = Sbase/(√3 VLL) in kA using MVA and kV; If = Ibase × 1/Xpu = 150 × 1/(√3 × 13.8 × 0.225) kA. Closest answer: 27.89132 kA."
    },
    {
      "id": "ve-retired-solving-10370",
      "subject": "EE",
      "topic": "Power System Analysis",
      "difficulty": "medium",
      "methodFamily": "sil",
      "quizType": "SOLVING",
      "itemType": "FORMULA",
      "question": "A lossless three-phase line has 1.3 mH/km inductance, 10.5 nF/km capacitance and 240 kV line voltage. Determine SIL. (Choose the closest value.)",
      "answer": "163.6988 MW",
      "distractors": [
        "491.0964 MW",
        "20.26747 MW",
        "5176.61 MW"
      ],
      "solution": "Zc = √(L/C) = √(1.3 × 10⁻³/(10.5 × 10⁻⁹)) Ω; SIL = VLL²/Zc = 240²/Zc MW (line voltage in kV). Closest answer: 163.6988 MW."
    },
    {
      "id": "ve-retired-solving-10371",
      "subject": "EE",
      "topic": "Electric Circuits 1",
      "difficulty": "easy",
      "methodFamily": "maximum-power",
      "quizType": "SOLVING",
      "itemType": "FORMULA",
      "question": "A linear DC network has Thevenin voltage 74 V and resistance 29 Ω. Determine maximum power to a resistive load. (Choose the closest value.)",
      "answer": "47.2069 W",
      "distractors": [
        "94.41379 W",
        "188.8276 W",
        "23.60345 W"
      ],
      "solution": "Maximum power occurs at RL = Rth; Pmax = Vth²/(4Rth) = 74²/(4 × 29) W. Closest answer: 47.2069 W."
    },
    {
      "id": "ve-retired-solving-10372",
      "subject": "EE",
      "topic": "Electric Circuits 2",
      "difficulty": "medium",
      "methodFamily": "resonance-q",
      "quizType": "SOLVING",
      "itemType": "FORMULA",
      "question": "A series RLC circuit has 70 mH, 35 μF and 9 Ω. Find the quality factor at resonance. (Choose the closest value.)",
      "answer": "4.96904",
      "distractors": [
        "0.1571348",
        "402.4922",
        "0.2012461"
      ],
      "solution": "Q = √(L/C)/R = √(70 × 10⁻³/(35 × 10⁻⁶))/9. Closest answer: 4.96904."
    },
    {
      "id": "ve-retired-solving-10373",
      "subject": "EE",
      "topic": "Power System Protection",
      "difficulty": "easy",
      "methodFamily": "ct-ratio",
      "quizType": "SOLVING",
      "itemType": "FORMULA",
      "question": "A 700:5 A current transformer feeds a relay set to 2.25 A secondary pickup. Determine primary pickup. (Choose the closest value.)",
      "answer": "315 A",
      "distractors": [
        "0.01607143 A",
        "700 A",
        "1575 A"
      ],
      "solution": "Iprimary = Isecondary × CT ratio = 2.25 × 700/5 A. Closest answer: 315 A."
    },
    {
      "id": "ve-retired-solving-10374",
      "subject": "EE",
      "topic": "Industrial Electronics",
      "difficulty": "medium",
      "methodFamily": "buck-power",
      "quizType": "SOLVING",
      "itemType": "FORMULA",
      "question": "An ideal continuous-conduction buck converter has 225 V input, duty ratio 0.2 and 30 Ω load. Find load power. (Choose the closest value.)",
      "answer": "67.5 W",
      "distractors": [
        "337.5 W",
        "1687.5 W",
        "1080 W"
      ],
      "solution": "Vo = DVin = 0.2 × 225 V; P = Vo²/R = (0.2 × 225)²/30 W. Closest answer: 67.5 W."
    },
    {
      "id": "ve-retired-solving-10375",
      "subject": "EE",
      "topic": "Electric Circuits 2",
      "difficulty": "medium",
      "methodFamily": "rc-charge",
      "quizType": "SOLVING",
      "itemType": "FORMULA",
      "question": "An initially uncharged 350 μF capacitor charges through 7 kΩ from 70 V DC. Find capacitor voltage after 2 time constants. (Choose the closest value.)",
      "answer": "60.52653 V",
      "distractors": [
        "27.54285 V",
        "9.47347 V",
        "70 V"
      ],
      "solution": "At t = 2 RC, Vc = V(1 − exp(−t/RC)) = 70[1 − exp(−2)] V. Closest answer: 60.52653 V."
    },
    {
      "id": "ve-retired-solving-10376",
      "subject": "EE",
      "topic": "Electric Circuits 2",
      "difficulty": "medium",
      "methodFamily": "rl-power",
      "quizType": "SOLVING",
      "itemType": "FORMULA",
      "question": "A series RL load has R=31 Ω, X_L=34 Ω and supply 250 V RMS. Find real power. (Choose the closest value.)",
      "answer": "915.2102 W",
      "distractors": [
        "1358.375 W",
        "2016.129 W",
        "1003.779 W"
      ],
      "solution": "P = V²R/(R² + XL²) = 250² × 31/(31² + 34²) W. Closest answer: 915.2102 W."
    },
    {
      "id": "ve-retired-solving-10377",
      "subject": "EE",
      "topic": "Electric Circuits 2",
      "difficulty": "easy",
      "methodFamily": "three-phase-power",
      "quizType": "SOLVING",
      "itemType": "FORMULA",
      "question": "A balanced three-phase 510 V line-to-line load draws 62 A at 0.71 lagging PF. Find real input power. (Choose the closest value.)",
      "answer": "38.88489 kW",
      "distractors": [
        "22.4502 kW",
        "67.3506 kW",
        "54.76745 kW"
      ],
      "solution": "P = √3 VL IL PF/1000 = √3 × 510 × 62 × 0.71/1000 kW. Closest answer: 38.88489 kW."
    },
    {
      "id": "ve-retired-solving-10378",
      "subject": "EE",
      "topic": "Electric Circuits 2",
      "difficulty": "medium",
      "methodFamily": "pf-correction",
      "quizType": "SOLVING",
      "itemType": "FORMULA",
      "question": "A 180 kW inductive load at 0.86 PF is corrected to 0.95 lagging. Find the capacitor rating. (Choose the closest value.)",
      "answer": "47.64259 kvar",
      "distractors": [
        "106.8057 kvar",
        "16.2 kvar",
        "59.16314 kvar"
      ],
      "solution": "Qc = P[tan(arccos PF1) − tan(arccos PF2)] = 180[tan(arccos 0.86) − tan(arccos 0.95)] kvar. Closest answer: 47.64259 kvar."
    },
    {
      "id": "ve-retired-solving-10379",
      "subject": "EE",
      "topic": "Electrical Machines 1",
      "difficulty": "medium",
      "methodFamily": "transformer-efficiency",
      "quizType": "SOLVING",
      "itemType": "FORMULA",
      "question": "A 155 kVA transformer has 410 W core loss and 870 W full-load copper loss. At 70% load and 0.8 PF find efficiency. (Choose the closest value.)",
      "answer": "99.04572 %",
      "distractors": [
        "98.83966 %",
        "98.54678 %",
        "99.51127 %"
      ],
      "solution": "Pout = (70/100) × 155 × 1000 × 0.8 W; Pcu = (70/100)² × 870 W; η = 100Pout/(Pout + 410 + Pcu) percent. Closest answer: 99.04572 %."
    },
    {
      "id": "ve-retired-solving-10380",
      "subject": "EE",
      "topic": "Electrical Machines 2",
      "difficulty": "medium",
      "methodFamily": "induction-power",
      "quizType": "SOLVING",
      "itemType": "FORMULA",
      "question": "An induction motor has 46 kW air-gap power, 4.6% slip and 920 W rotational loss. Find shaft output. (Choose the closest value.)",
      "answer": "42.964 kW",
      "distractors": [
        "43.884 kW",
        "45.08 kW",
        "1.196 kW"
      ],
      "solution": "Pshaft = (1 − slip)Pag − Prot = (1 − 4.6/100) × 46 − 920/1000 kW. Closest answer: 42.964 kW."
    },
    {
      "id": "ve-retired-solving-10381",
      "subject": "EE",
      "topic": "Electrical Machines 1",
      "difficulty": "easy",
      "methodFamily": "dc-back-emf",
      "quizType": "SOLVING",
      "itemType": "FORMULA",
      "question": "A DC motor operates at 350 V with armature current 46 A and resistance 0.46 Ω. Neglect brush drop. Determine back EMF. (Choose the closest value.)",
      "answer": "328.84 V",
      "distractors": [
        "371.16 V",
        "21.16 V",
        "7.608696 V"
      ],
      "solution": "Eb = V − IaRa = 350 − 46 × 0.46 V. Closest answer: 328.84 V."
    },
    {
      "id": "ve-retired-solving-10382",
      "subject": "EE",
      "topic": "Electrical Machines 2",
      "difficulty": "medium",
      "methodFamily": "synchronous-power",
      "quizType": "SOLVING",
      "itemType": "FORMULA",
      "question": "A cylindrical-rotor synchronous generator has per-phase E=3500 V, V=2650 V, Xs=13.2 Ω and load angle 16°. Neglect resistance. Determine total three-phase real output. (Choose the closest value.)",
      "answer": "581.031 kW",
      "distractors": [
        "193.677 kW",
        "2026.296 kW",
        "2107.955 kW"
      ],
      "solution": "P = 3EV sin δ/Xs = 3 × 3500 × 2650 × sin(16°)/(13.2 × 1000) kW. Closest answer: 581.031 kW."
    },
    {
      "id": "ve-retired-solving-10383",
      "subject": "EE",
      "topic": "Electrical Machines 1",
      "difficulty": "easy",
      "methodFamily": "per-unit",
      "quizType": "SOLVING",
      "itemType": "FORMULA",
      "question": "A transformer has 0.132 pu reactance on a 46 MVA base. Convert to 102 MVA at the same voltage base. (Choose the closest value.)",
      "answer": "0.2926957 pu",
      "distractors": [
        "0.132 pu",
        "0.05952941 pu",
        "2.217391 pu"
      ],
      "solution": "At unchanged voltage base, Znew = Zold × Snew/Sold = 0.132 × 102/46 pu. Closest answer: 0.2926957 pu."
    },
    {
      "id": "ve-retired-solving-10384",
      "subject": "EE",
      "topic": "Power System Analysis",
      "difficulty": "medium",
      "methodFamily": "fault-current",
      "quizType": "SOLVING",
      "itemType": "FORMULA",
      "question": "A 13.8 kV bus has base 155 MVA and Thevenin reactance 0.23 pu. Prefault voltage is 1 pu. Determine three-phase bolted fault current. (Choose the closest value.)",
      "answer": "28.19448 kA",
      "distractors": [
        "6.484731 kA",
        "48.83428 kA",
        "1.491488 kA"
      ],
      "solution": "Ibase = Sbase/(√3 VLL) in kA using MVA and kV; If = Ibase × 1/Xpu = 155 × 1/(√3 × 13.8 × 0.23) kA. Closest answer: 28.19448 kA."
    },
    {
      "id": "ve-retired-solving-10385",
      "subject": "EE",
      "topic": "Power System Analysis",
      "difficulty": "medium",
      "methodFamily": "sil",
      "quizType": "SOLVING",
      "itemType": "FORMULA",
      "question": "A lossless three-phase line has 1.32 mH/km inductance, 10.6 nF/km capacitance and 245 kV line voltage. Determine SIL. (Choose the closest value.)",
      "answer": "170.0976 MW",
      "distractors": [
        "510.2927 MW",
        "21.18196 MW",
        "5378.958 MW"
      ],
      "solution": "Zc = √(L/C) = √(1.32 × 10⁻³/(10.6 × 10⁻⁹)) Ω; SIL = VLL²/Zc = 245²/Zc MW (line voltage in kV). Closest answer: 170.0976 MW."
    },
    {
      "id": "ve-retired-solving-10386",
      "subject": "EE",
      "topic": "Electric Circuits 1",
      "difficulty": "easy",
      "methodFamily": "maximum-power",
      "quizType": "SOLVING",
      "itemType": "FORMULA",
      "question": "A linear DC network has Thevenin voltage 76 V and resistance 30 Ω. Determine maximum power to a resistive load. (Choose the closest value.)",
      "answer": "48.13333 W",
      "distractors": [
        "192.5333 W",
        "96.26667 W",
        "24.06667 W"
      ],
      "solution": "Maximum power occurs at RL = Rth; Pmax = Vth²/(4Rth) = 76²/(4 × 30) W. Closest answer: 48.13333 W."
    },
    {
      "id": "ve-retired-solving-10387",
      "subject": "EE",
      "topic": "Electric Circuits 2",
      "difficulty": "medium",
      "methodFamily": "resonance-q",
      "quizType": "SOLVING",
      "itemType": "FORMULA",
      "question": "A series RLC circuit has 72 mH, 36 μF and 9.2 Ω. Find the quality factor at resonance. (Choose the closest value.)",
      "answer": "4.861017",
      "distractors": [
        "0.2057183",
        "411.4365",
        "0.1537189"
      ],
      "solution": "Q = √(L/C)/R = √(72 × 10⁻³/(36 × 10⁻⁶))/9.2. Closest answer: 4.861017."
    },
    {
      "id": "ve-retired-solving-10388",
      "subject": "EE",
      "topic": "Power System Protection",
      "difficulty": "easy",
      "methodFamily": "ct-ratio",
      "quizType": "SOLVING",
      "itemType": "FORMULA",
      "question": "A 720:5 A current transformer feeds a relay set to 2.3 A secondary pickup. Determine primary pickup. (Choose the closest value.)",
      "answer": "331.2 A",
      "distractors": [
        "1656 A",
        "0.01597222 A",
        "720 A"
      ],
      "solution": "Iprimary = Isecondary × CT ratio = 2.3 × 720/5 A. Closest answer: 331.2 A."
    },
    {
      "id": "ve-retired-solving-10389",
      "subject": "EE",
      "topic": "Industrial Electronics",
      "difficulty": "medium",
      "methodFamily": "buck-power",
      "quizType": "SOLVING",
      "itemType": "FORMULA",
      "question": "An ideal continuous-conduction buck converter has 230 V input, duty ratio 0.22 and 31 Ω load. Find load power. (Choose the closest value.)",
      "answer": "82.59226 W",
      "distractors": [
        "375.4194 W",
        "1706.452 W",
        "1038.205 W"
      ],
      "solution": "Vo = DVin = 0.22 × 230 V; P = Vo²/R = (0.22 × 230)²/31 W. Closest answer: 82.59226 W."
    },
    {
      "id": "ve-retired-solving-10390",
      "subject": "EE",
      "topic": "Electric Circuits 2",
      "difficulty": "medium",
      "methodFamily": "rc-charge",
      "quizType": "SOLVING",
      "itemType": "FORMULA",
      "question": "An initially uncharged 360 μF capacitor charges through 7.2 kΩ from 72 V DC. Find capacitor voltage after 3 time constants. (Choose the closest value.)",
      "answer": "68.41533 V",
      "distractors": [
        "3.584669 V",
        "20.40975 V",
        "72 V"
      ],
      "solution": "At t = 3 RC, Vc = V(1 − exp(−t/RC)) = 72[1 − exp(−3)] V. Closest answer: 68.41533 V."
    },
    {
      "id": "ve-retired-solving-10391",
      "subject": "EE",
      "topic": "Electric Circuits 2",
      "difficulty": "medium",
      "methodFamily": "rl-power",
      "quizType": "SOLVING",
      "itemType": "FORMULA",
      "question": "A series RL load has R=32 Ω, X_L=35 Ω and supply 255 V RMS. Find real power. (Choose the closest value.)",
      "answer": "925.2112 W",
      "distractors": [
        "1011.95 W",
        "2032.031 W",
        "1371.152 W"
      ],
      "solution": "P = V²R/(R² + XL²) = 255² × 32/(32² + 35²) W. Closest answer: 925.2112 W."
    },
    {
      "id": "ve-retired-solving-10392",
      "subject": "EE",
      "topic": "Electric Circuits 2",
      "difficulty": "easy",
      "methodFamily": "three-phase-power",
      "quizType": "SOLVING",
      "itemType": "FORMULA",
      "question": "A balanced three-phase 515 V line-to-line load draws 64 A at 0.72 lagging PF. Find real input power. (Choose the closest value.)",
      "answer": "41.10364 kW",
      "distractors": [
        "57.08839 kW",
        "23.7312 kW",
        "71.1936 kW"
      ],
      "solution": "P = √3 VL IL PF/1000 = √3 × 515 × 64 × 0.72/1000 kW. Closest answer: 41.10364 kW."
    },
    {
      "id": "ve-retired-solving-10393",
      "subject": "EE",
      "topic": "Electric Circuits 2",
      "difficulty": "medium",
      "methodFamily": "pf-correction",
      "quizType": "SOLVING",
      "itemType": "FORMULA",
      "question": "A 185 kW inductive load at 0.87 PF is corrected to 0.95 lagging. Find the capacitor rating. (Choose the closest value.)",
      "answer": "44.03777 kvar",
      "distractors": [
        "104.8443 kvar",
        "14.8 kvar",
        "60.80656 kvar"
      ],
      "solution": "Qc = P[tan(arccos PF1) − tan(arccos PF2)] = 185[tan(arccos 0.87) − tan(arccos 0.95)] kvar. Closest answer: 44.03777 kvar."
    },
    {
      "id": "ve-retired-solving-10394",
      "subject": "EE",
      "topic": "Electrical Machines 1",
      "difficulty": "medium",
      "methodFamily": "transformer-efficiency",
      "quizType": "SOLVING",
      "itemType": "FORMULA",
      "question": "A 160 kVA transformer has 420 W core loss and 890 W full-load copper loss. At 70% load and 0.8 PF find efficiency. (Choose the closest value.)",
      "answer": "99.05357 %",
      "distractors": [
        "98.55901 %",
        "98.84933 %",
        "99.51564 %"
      ],
      "solution": "Pout = (70/100) × 160 × 1000 × 0.8 W; Pcu = (70/100)² × 890 W; η = 100Pout/(Pout + 420 + Pcu) percent. Closest answer: 99.05357 %."
    },
    {
      "id": "ve-retired-solving-10395",
      "subject": "EE",
      "topic": "Electrical Machines 2",
      "difficulty": "medium",
      "methodFamily": "induction-power",
      "quizType": "SOLVING",
      "itemType": "FORMULA",
      "question": "An induction motor has 47 kW air-gap power, 4.7% slip and 940 W rotational loss. Find shaft output. (Choose the closest value.)",
      "answer": "43.851 kW",
      "distractors": [
        "1.269 kW",
        "46.06 kW",
        "44.791 kW"
      ],
      "solution": "Pshaft = (1 − slip)Pag − Prot = (1 − 4.7/100) × 47 − 940/1000 kW. Closest answer: 43.851 kW."
    },
    {
      "subject": "EE",
      "topic": "Electric Circuits 1",
      "quizType": "THEORY",
      "itemType": "THEORY",
      "difficulty": "easy",
      "methodFamily": "theory-EE-conductance",
      "learningStage": 1,
      "id": "ve-foundation-theory-ee-1",
      "question": "Which term describes reciprocal of positive electrical resistance?",
      "answer": "conductance",
      "distractors": [
        "open circuit",
        "node",
        "current divider"
      ],
      "solution": "conductance: reciprocal of positive electrical resistance."
    },
    {
      "subject": "EE",
      "topic": "Electric Circuits 1",
      "quizType": "THEORY",
      "itemType": "THEORY",
      "difficulty": "easy",
      "methodFamily": "theory-EE-conductance",
      "learningStage": 2,
      "id": "ve-foundation-theory-ee-2",
      "question": "Which description best defines conductance?",
      "answer": "reciprocal of positive electrical resistance",
      "distractors": [
        "a break with ideally zero branch current at finite voltage",
        "a set of points joined by ideal conductors",
        "a parallel network that splits an incoming current"
      ],
      "solution": "conductance: reciprocal of positive electrical resistance."
    },
    {
      "subject": "EE",
      "topic": "Electric Circuits 1",
      "quizType": "THEORY",
      "itemType": "THEORY",
      "difficulty": "easy",
      "methodFamily": "theory-EE-open-circuit",
      "learningStage": 1,
      "id": "ve-foundation-theory-ee-3",
      "question": "Which term describes a break with ideally zero branch current at finite voltage?",
      "answer": "open circuit",
      "distractors": [
        "short circuit",
        "branch",
        "passive sign convention"
      ],
      "solution": "open circuit: a break with ideally zero branch current at finite voltage."
    },
    {
      "subject": "EE",
      "topic": "Electric Circuits 1",
      "quizType": "THEORY",
      "itemType": "THEORY",
      "difficulty": "easy",
      "methodFamily": "theory-EE-open-circuit",
      "learningStage": 2,
      "id": "ve-foundation-theory-ee-4",
      "question": "Which description best defines open circuit?",
      "answer": "a break with ideally zero branch current at finite voltage",
      "distractors": [
        "an ideal connection with zero voltage drop",
        "a circuit path between two nodes",
        "a reference convention with current entering the positive voltage terminal"
      ],
      "solution": "open circuit: a break with ideally zero branch current at finite voltage."
    },
    {
      "subject": "EE",
      "topic": "Electric Circuits 1",
      "quizType": "THEORY",
      "itemType": "THEORY",
      "difficulty": "easy",
      "methodFamily": "theory-EE-short-circuit",
      "learningStage": 1,
      "id": "ve-foundation-theory-ee-5",
      "question": "Which term describes an ideal connection with zero voltage drop?",
      "answer": "short circuit",
      "distractors": [
        "node",
        "voltage divider",
        "ampere-hour"
      ],
      "solution": "short circuit: an ideal connection with zero voltage drop."
    },
    {
      "subject": "EE",
      "topic": "Electric Circuits 1",
      "quizType": "THEORY",
      "itemType": "THEORY",
      "difficulty": "easy",
      "methodFamily": "theory-EE-short-circuit",
      "learningStage": 2,
      "id": "ve-foundation-theory-ee-6",
      "question": "Which description best defines short circuit?",
      "answer": "an ideal connection with zero voltage drop",
      "distractors": [
        "a set of points joined by ideal conductors",
        "a series network that provides a fraction of its input voltage",
        "a unit of electric charge equal to 3600 coulombs"
      ],
      "solution": "short circuit: an ideal connection with zero voltage drop."
    },
    {
      "subject": "EE",
      "topic": "Electric Circuits 1",
      "quizType": "THEORY",
      "itemType": "THEORY",
      "difficulty": "easy",
      "methodFamily": "theory-EE-node",
      "learningStage": 1,
      "id": "ve-foundation-theory-ee-7",
      "question": "Which term describes a set of points joined by ideal conductors?",
      "answer": "node",
      "distractors": [
        "branch",
        "current divider",
        "conductivity"
      ],
      "solution": "node: a set of points joined by ideal conductors."
    },
    {
      "subject": "EE",
      "topic": "Electric Circuits 1",
      "quizType": "THEORY",
      "itemType": "THEORY",
      "difficulty": "easy",
      "methodFamily": "theory-EE-node",
      "learningStage": 2,
      "id": "ve-foundation-theory-ee-8",
      "question": "Which description best defines node?",
      "answer": "a set of points joined by ideal conductors",
      "distractors": [
        "a circuit path between two nodes",
        "a parallel network that splits an incoming current",
        "a material property equal to the reciprocal of resistivity"
      ],
      "solution": "node: a set of points joined by ideal conductors."
    },
    {
      "subject": "EE",
      "topic": "Electric Circuits 1",
      "quizType": "THEORY",
      "itemType": "THEORY",
      "difficulty": "easy",
      "methodFamily": "theory-EE-branch",
      "learningStage": 1,
      "id": "ve-foundation-theory-ee-9",
      "question": "Which term describes a circuit path between two nodes?",
      "answer": "branch",
      "distractors": [
        "voltage divider",
        "passive sign convention",
        "conductance"
      ],
      "solution": "branch: a circuit path between two nodes."
    },
    {
      "subject": "EE",
      "topic": "Electric Circuits 1",
      "quizType": "THEORY",
      "itemType": "THEORY",
      "difficulty": "easy",
      "methodFamily": "theory-EE-branch",
      "learningStage": 2,
      "id": "ve-foundation-theory-ee-10",
      "question": "Which description best defines branch?",
      "answer": "a circuit path between two nodes",
      "distractors": [
        "a series network that provides a fraction of its input voltage",
        "a reference convention with current entering the positive voltage terminal",
        "reciprocal of positive electrical resistance"
      ],
      "solution": "branch: a circuit path between two nodes."
    },
    {
      "subject": "EE",
      "topic": "Electric Circuits 1",
      "quizType": "THEORY",
      "itemType": "THEORY",
      "difficulty": "easy",
      "methodFamily": "theory-EE-voltage-divider",
      "learningStage": 1,
      "id": "ve-foundation-theory-ee-11",
      "question": "Which term describes a series network that provides a fraction of its input voltage?",
      "answer": "voltage divider",
      "distractors": [
        "current divider",
        "ampere-hour",
        "open circuit"
      ],
      "solution": "voltage divider: a series network that provides a fraction of its input voltage."
    },
    {
      "subject": "EE",
      "topic": "Electric Circuits 1",
      "quizType": "THEORY",
      "itemType": "THEORY",
      "difficulty": "easy",
      "methodFamily": "theory-EE-voltage-divider",
      "learningStage": 2,
      "id": "ve-foundation-theory-ee-12",
      "question": "Which description best defines voltage divider?",
      "answer": "a series network that provides a fraction of its input voltage",
      "distractors": [
        "a parallel network that splits an incoming current",
        "a unit of electric charge equal to 3600 coulombs",
        "a break with ideally zero branch current at finite voltage"
      ],
      "solution": "voltage divider: a series network that provides a fraction of its input voltage."
    },
    {
      "subject": "EE",
      "topic": "Electric Circuits 1",
      "quizType": "THEORY",
      "itemType": "THEORY",
      "difficulty": "easy",
      "methodFamily": "theory-EE-current-divider",
      "learningStage": 1,
      "id": "ve-foundation-theory-ee-13",
      "question": "Which term describes a parallel network that splits an incoming current?",
      "answer": "current divider",
      "distractors": [
        "passive sign convention",
        "conductivity",
        "short circuit"
      ],
      "solution": "current divider: a parallel network that splits an incoming current."
    },
    {
      "subject": "EE",
      "topic": "Electric Circuits 1",
      "quizType": "THEORY",
      "itemType": "THEORY",
      "difficulty": "easy",
      "methodFamily": "theory-EE-current-divider",
      "learningStage": 2,
      "id": "ve-foundation-theory-ee-14",
      "question": "Which description best defines current divider?",
      "answer": "a parallel network that splits an incoming current",
      "distractors": [
        "a reference convention with current entering the positive voltage terminal",
        "a material property equal to the reciprocal of resistivity",
        "an ideal connection with zero voltage drop"
      ],
      "solution": "current divider: a parallel network that splits an incoming current."
    },
    {
      "subject": "EE",
      "topic": "Electric Circuits 1",
      "quizType": "THEORY",
      "itemType": "THEORY",
      "difficulty": "easy",
      "methodFamily": "theory-EE-passive-sign-convention",
      "learningStage": 1,
      "id": "ve-foundation-theory-ee-15",
      "question": "Which term describes a reference convention with current entering the positive voltage terminal?",
      "answer": "passive sign convention",
      "distractors": [
        "ampere-hour",
        "conductance",
        "node"
      ],
      "solution": "passive sign convention: a reference convention with current entering the positive voltage terminal."
    },
    {
      "subject": "EE",
      "topic": "Electric Circuits 1",
      "quizType": "THEORY",
      "itemType": "THEORY",
      "difficulty": "easy",
      "methodFamily": "theory-EE-passive-sign-convention",
      "learningStage": 2,
      "id": "ve-foundation-theory-ee-16",
      "question": "Which description best defines passive sign convention?",
      "answer": "a reference convention with current entering the positive voltage terminal",
      "distractors": [
        "a unit of electric charge equal to 3600 coulombs",
        "reciprocal of positive electrical resistance",
        "a set of points joined by ideal conductors"
      ],
      "solution": "passive sign convention: a reference convention with current entering the positive voltage terminal."
    },
    {
      "subject": "EE",
      "topic": "Electric Circuits 1",
      "quizType": "THEORY",
      "itemType": "THEORY",
      "difficulty": "easy",
      "methodFamily": "theory-EE-ampere-hour",
      "learningStage": 1,
      "id": "ve-foundation-theory-ee-17",
      "question": "Which term describes a unit of electric charge equal to 3600 coulombs?",
      "answer": "ampere-hour",
      "distractors": [
        "conductivity",
        "open circuit",
        "branch"
      ],
      "solution": "ampere-hour: a unit of electric charge equal to 3600 coulombs."
    },
    {
      "subject": "EE",
      "topic": "Electric Circuits 1",
      "quizType": "THEORY",
      "itemType": "THEORY",
      "difficulty": "easy",
      "methodFamily": "theory-EE-ampere-hour",
      "learningStage": 2,
      "id": "ve-foundation-theory-ee-18",
      "question": "Which description best defines ampere-hour?",
      "answer": "a unit of electric charge equal to 3600 coulombs",
      "distractors": [
        "a material property equal to the reciprocal of resistivity",
        "a break with ideally zero branch current at finite voltage",
        "a circuit path between two nodes"
      ],
      "solution": "ampere-hour: a unit of electric charge equal to 3600 coulombs."
    },
    {
      "subject": "EE",
      "topic": "Electric Circuits 1",
      "quizType": "THEORY",
      "itemType": "THEORY",
      "difficulty": "easy",
      "methodFamily": "theory-EE-conductivity",
      "learningStage": 1,
      "id": "ve-foundation-theory-ee-19",
      "question": "Which term describes a material property equal to the reciprocal of resistivity?",
      "answer": "conductivity",
      "distractors": [
        "conductance",
        "short circuit",
        "voltage divider"
      ],
      "solution": "conductivity: a material property equal to the reciprocal of resistivity."
    },
    {
      "subject": "EE",
      "topic": "Electric Circuits 1",
      "quizType": "THEORY",
      "itemType": "THEORY",
      "difficulty": "easy",
      "methodFamily": "theory-EE-conductivity",
      "learningStage": 2,
      "id": "ve-foundation-theory-ee-20",
      "question": "Which description best defines conductivity?",
      "answer": "a material property equal to the reciprocal of resistivity",
      "distractors": [
        "reciprocal of positive electrical resistance",
        "an ideal connection with zero voltage drop",
        "a series network that provides a fraction of its input voltage"
      ],
      "solution": "conductivity: a material property equal to the reciprocal of resistivity."
    },
    {
      "subject": "EE",
      "topic": "Electric Circuits 2",
      "quizType": "THEORY",
      "itemType": "THEORY",
      "difficulty": "easy",
      "methodFamily": "theory-EE-admittance",
      "learningStage": 1,
      "id": "ve-foundation-theory-ee-21",
      "question": "Which term describes the complex reciprocal of impedance?",
      "answer": "admittance",
      "distractors": [
        "susceptance",
        "impedance",
        "apparent power"
      ],
      "solution": "admittance: the complex reciprocal of impedance."
    },
    {
      "subject": "EE",
      "topic": "Electric Circuits 2",
      "quizType": "THEORY",
      "itemType": "THEORY",
      "difficulty": "easy",
      "methodFamily": "theory-EE-admittance",
      "learningStage": 2,
      "id": "ve-foundation-theory-ee-22",
      "question": "Which description best defines admittance?",
      "answer": "the complex reciprocal of impedance",
      "distractors": [
        "the imaginary component of admittance",
        "the complex ratio of sinusoidal voltage to current phasors",
        "the product of RMS voltage and RMS current magnitudes in a single-phase circuit"
      ],
      "solution": "admittance: the complex reciprocal of impedance."
    },
    {
      "subject": "EE",
      "topic": "Electric Circuits 2",
      "quizType": "THEORY",
      "itemType": "THEORY",
      "difficulty": "easy",
      "methodFamily": "theory-EE-susceptance",
      "learningStage": 1,
      "id": "ve-foundation-theory-ee-23",
      "question": "Which term describes the imaginary component of admittance?",
      "answer": "susceptance",
      "distractors": [
        "reactance",
        "inductive reactance",
        "real power"
      ],
      "solution": "susceptance: the imaginary component of admittance."
    },
    {
      "subject": "EE",
      "topic": "Electric Circuits 2",
      "quizType": "THEORY",
      "itemType": "THEORY",
      "difficulty": "easy",
      "methodFamily": "theory-EE-susceptance",
      "learningStage": 2,
      "id": "ve-foundation-theory-ee-24",
      "question": "Which description best defines susceptance?",
      "answer": "the imaginary component of admittance",
      "distractors": [
        "the imaginary component of impedance",
        "the positive reactance magnitude 2πfL of an ideal inductor",
        "the average rate of net energy transfer"
      ],
      "solution": "susceptance: the imaginary component of admittance."
    },
    {
      "subject": "EE",
      "topic": "Electric Circuits 2",
      "quizType": "THEORY",
      "itemType": "THEORY",
      "difficulty": "easy",
      "methodFamily": "theory-EE-reactance",
      "learningStage": 1,
      "id": "ve-foundation-theory-ee-25",
      "question": "Which term describes the imaginary component of impedance?",
      "answer": "reactance",
      "distractors": [
        "impedance",
        "capacitive reactance",
        "complex power"
      ],
      "solution": "reactance: the imaginary component of impedance."
    },
    {
      "subject": "EE",
      "topic": "Electric Circuits 2",
      "quizType": "THEORY",
      "itemType": "THEORY",
      "difficulty": "easy",
      "methodFamily": "theory-EE-reactance",
      "learningStage": 2,
      "id": "ve-foundation-theory-ee-26",
      "question": "Which description best defines reactance?",
      "answer": "the imaginary component of impedance",
      "distractors": [
        "the complex ratio of sinusoidal voltage to current phasors",
        "the negative reactance −1/(2πfC) of an ideal capacitor",
        "the product of an RMS voltage phasor and conjugate current phasor"
      ],
      "solution": "reactance: the imaginary component of impedance."
    },
    {
      "subject": "EE",
      "topic": "Electric Circuits 2",
      "quizType": "THEORY",
      "itemType": "THEORY",
      "difficulty": "easy",
      "methodFamily": "theory-EE-impedance",
      "learningStage": 1,
      "id": "ve-foundation-theory-ee-27",
      "question": "Which term describes the complex ratio of sinusoidal voltage to current phasors?",
      "answer": "impedance",
      "distractors": [
        "inductive reactance",
        "apparent power",
        "phase sequence"
      ],
      "solution": "impedance: the complex ratio of sinusoidal voltage to current phasors."
    },
    {
      "subject": "EE",
      "topic": "Electric Circuits 2",
      "quizType": "THEORY",
      "itemType": "THEORY",
      "difficulty": "easy",
      "methodFamily": "theory-EE-impedance",
      "learningStage": 2,
      "id": "ve-foundation-theory-ee-28",
      "question": "Which description best defines impedance?",
      "answer": "the complex ratio of sinusoidal voltage to current phasors",
      "distractors": [
        "the positive reactance magnitude 2πfL of an ideal inductor",
        "the product of RMS voltage and RMS current magnitudes in a single-phase circuit",
        "the order in which three phase voltages reach corresponding points in their cycles"
      ],
      "solution": "impedance: the complex ratio of sinusoidal voltage to current phasors."
    },
    {
      "subject": "EE",
      "topic": "Electric Circuits 2",
      "quizType": "THEORY",
      "itemType": "THEORY",
      "difficulty": "easy",
      "methodFamily": "theory-EE-inductive-reactance",
      "learningStage": 1,
      "id": "ve-foundation-theory-ee-29",
      "question": "Which term describes the positive reactance magnitude 2πfL of an ideal inductor?",
      "answer": "inductive reactance",
      "distractors": [
        "capacitive reactance",
        "real power",
        "admittance"
      ],
      "solution": "inductive reactance: the positive reactance magnitude 2πfL of an ideal inductor."
    },
    {
      "subject": "EE",
      "topic": "Electric Circuits 2",
      "quizType": "THEORY",
      "itemType": "THEORY",
      "difficulty": "easy",
      "methodFamily": "theory-EE-inductive-reactance",
      "learningStage": 2,
      "id": "ve-foundation-theory-ee-30",
      "question": "Which description best defines inductive reactance?",
      "answer": "the positive reactance magnitude 2πfL of an ideal inductor",
      "distractors": [
        "the negative reactance −1/(2πfC) of an ideal capacitor",
        "the average rate of net energy transfer",
        "the complex reciprocal of impedance"
      ],
      "solution": "inductive reactance: the positive reactance magnitude 2πfL of an ideal inductor."
    },
    {
      "subject": "EE",
      "topic": "Electric Circuits 2",
      "quizType": "THEORY",
      "itemType": "THEORY",
      "difficulty": "easy",
      "methodFamily": "theory-EE-capacitive-reactance",
      "learningStage": 1,
      "id": "ve-foundation-theory-ee-31",
      "question": "Which term describes the negative reactance −1/(2πfC) of an ideal capacitor?",
      "answer": "capacitive reactance",
      "distractors": [
        "apparent power",
        "complex power",
        "susceptance"
      ],
      "solution": "capacitive reactance: the negative reactance −1/(2πfC) of an ideal capacitor."
    },
    {
      "subject": "EE",
      "topic": "Electric Circuits 2",
      "quizType": "THEORY",
      "itemType": "THEORY",
      "difficulty": "easy",
      "methodFamily": "theory-EE-capacitive-reactance",
      "learningStage": 2,
      "id": "ve-foundation-theory-ee-32",
      "question": "Which description best defines capacitive reactance?",
      "answer": "the negative reactance −1/(2πfC) of an ideal capacitor",
      "distractors": [
        "the product of RMS voltage and RMS current magnitudes in a single-phase circuit",
        "the product of an RMS voltage phasor and conjugate current phasor",
        "the imaginary component of admittance"
      ],
      "solution": "capacitive reactance: the negative reactance −1/(2πfC) of an ideal capacitor."
    },
    {
      "subject": "EE",
      "topic": "Electric Circuits 2",
      "quizType": "THEORY",
      "itemType": "THEORY",
      "difficulty": "easy",
      "methodFamily": "theory-EE-apparent-power",
      "learningStage": 1,
      "id": "ve-foundation-theory-ee-33",
      "question": "Which term describes the product of RMS voltage and RMS current magnitudes in a single-phase circuit?",
      "answer": "apparent power",
      "distractors": [
        "real power",
        "phase sequence",
        "reactance"
      ],
      "solution": "apparent power: the product of RMS voltage and RMS current magnitudes in a single-phase circuit."
    },
    {
      "subject": "EE",
      "topic": "Electric Circuits 2",
      "quizType": "THEORY",
      "itemType": "THEORY",
      "difficulty": "easy",
      "methodFamily": "theory-EE-apparent-power",
      "learningStage": 2,
      "id": "ve-foundation-theory-ee-34",
      "question": "Which description best defines apparent power?",
      "answer": "the product of RMS voltage and RMS current magnitudes in a single-phase circuit",
      "distractors": [
        "the average rate of net energy transfer",
        "the order in which three phase voltages reach corresponding points in their cycles",
        "the imaginary component of impedance"
      ],
      "solution": "apparent power: the product of RMS voltage and RMS current magnitudes in a single-phase circuit."
    },
    {
      "subject": "EE",
      "topic": "Electric Circuits 2",
      "quizType": "THEORY",
      "itemType": "THEORY",
      "difficulty": "easy",
      "methodFamily": "theory-EE-real-power",
      "learningStage": 1,
      "id": "ve-foundation-theory-ee-35",
      "question": "Which term describes the average rate of net energy transfer?",
      "answer": "real power",
      "distractors": [
        "complex power",
        "admittance",
        "impedance"
      ],
      "solution": "real power: the average rate of net energy transfer."
    },
    {
      "subject": "EE",
      "topic": "Electric Circuits 2",
      "quizType": "THEORY",
      "itemType": "THEORY",
      "difficulty": "easy",
      "methodFamily": "theory-EE-real-power",
      "learningStage": 2,
      "id": "ve-foundation-theory-ee-36",
      "question": "Which description best defines real power?",
      "answer": "the average rate of net energy transfer",
      "distractors": [
        "the product of an RMS voltage phasor and conjugate current phasor",
        "the complex reciprocal of impedance",
        "the complex ratio of sinusoidal voltage to current phasors"
      ],
      "solution": "real power: the average rate of net energy transfer."
    },
    {
      "subject": "EE",
      "topic": "Electric Circuits 2",
      "quizType": "THEORY",
      "itemType": "THEORY",
      "difficulty": "easy",
      "methodFamily": "theory-EE-complex-power",
      "learningStage": 1,
      "id": "ve-foundation-theory-ee-37",
      "question": "Which term describes the product of an RMS voltage phasor and conjugate current phasor?",
      "answer": "complex power",
      "distractors": [
        "phase sequence",
        "susceptance",
        "inductive reactance"
      ],
      "solution": "complex power: the product of an RMS voltage phasor and conjugate current phasor."
    },
    {
      "subject": "EE",
      "topic": "Electric Circuits 2",
      "quizType": "THEORY",
      "itemType": "THEORY",
      "difficulty": "easy",
      "methodFamily": "theory-EE-complex-power",
      "learningStage": 2,
      "id": "ve-foundation-theory-ee-38",
      "question": "Which description best defines complex power?",
      "answer": "the product of an RMS voltage phasor and conjugate current phasor",
      "distractors": [
        "the order in which three phase voltages reach corresponding points in their cycles",
        "the imaginary component of admittance",
        "the positive reactance magnitude 2πfL of an ideal inductor"
      ],
      "solution": "complex power: the product of an RMS voltage phasor and conjugate current phasor."
    },
    {
      "subject": "EE",
      "topic": "Electric Circuits 2",
      "quizType": "THEORY",
      "itemType": "THEORY",
      "difficulty": "easy",
      "methodFamily": "theory-EE-phase-sequence",
      "learningStage": 1,
      "id": "ve-foundation-theory-ee-39",
      "question": "Which term describes the order in which three phase voltages reach corresponding points in their cycles?",
      "answer": "phase sequence",
      "distractors": [
        "admittance",
        "reactance",
        "capacitive reactance"
      ],
      "solution": "phase sequence: the order in which three phase voltages reach corresponding points in their cycles."
    },
    {
      "subject": "EE",
      "topic": "Electric Circuits 2",
      "quizType": "THEORY",
      "itemType": "THEORY",
      "difficulty": "easy",
      "methodFamily": "theory-EE-phase-sequence",
      "learningStage": 2,
      "id": "ve-foundation-theory-ee-40",
      "question": "Which description best defines phase sequence?",
      "answer": "the order in which three phase voltages reach corresponding points in their cycles",
      "distractors": [
        "the complex reciprocal of impedance",
        "the imaginary component of impedance",
        "the negative reactance −1/(2πfC) of an ideal capacitor"
      ],
      "solution": "phase sequence: the order in which three phase voltages reach corresponding points in their cycles."
    },
    {
      "subject": "EE",
      "topic": "Electrical Machines 1",
      "quizType": "THEORY",
      "itemType": "THEORY",
      "difficulty": "easy",
      "methodFamily": "theory-EE-primary-winding",
      "learningStage": 1,
      "id": "ve-foundation-theory-ee-41",
      "question": "Which term describes the transformer winding receiving the input supply?",
      "answer": "primary winding",
      "distractors": [
        "secondary winding",
        "copper loss",
        "brush"
      ],
      "solution": "primary winding: the transformer winding receiving the input supply."
    },
    {
      "subject": "EE",
      "topic": "Electrical Machines 1",
      "quizType": "THEORY",
      "itemType": "THEORY",
      "difficulty": "easy",
      "methodFamily": "theory-EE-primary-winding",
      "learningStage": 2,
      "id": "ve-foundation-theory-ee-42",
      "question": "Which description best defines primary winding?",
      "answer": "the transformer winding receiving the input supply",
      "distractors": [
        "the transformer winding supplying the output load",
        "resistive heating in a machine's windings",
        "a sliding electrical contact on a rotating electrical machine"
      ],
      "solution": "primary winding: the transformer winding receiving the input supply."
    },
    {
      "subject": "EE",
      "topic": "Electrical Machines 1",
      "quizType": "THEORY",
      "itemType": "THEORY",
      "difficulty": "easy",
      "methodFamily": "theory-EE-secondary-winding",
      "learningStage": 1,
      "id": "ve-foundation-theory-ee-43",
      "question": "Which term describes the transformer winding supplying the output load?",
      "answer": "secondary winding",
      "distractors": [
        "turns ratio",
        "core loss",
        "commutation"
      ],
      "solution": "secondary winding: the transformer winding supplying the output load."
    },
    {
      "subject": "EE",
      "topic": "Electrical Machines 1",
      "quizType": "THEORY",
      "itemType": "THEORY",
      "difficulty": "easy",
      "methodFamily": "theory-EE-secondary-winding",
      "learningStage": 2,
      "id": "ve-foundation-theory-ee-44",
      "question": "Which description best defines secondary winding?",
      "answer": "the transformer winding supplying the output load",
      "distractors": [
        "the ratio of winding turn counts",
        "magnetic hysteresis and eddy-current losses in the iron core",
        "the switching of current between armature coils as a DC machine rotates"
      ],
      "solution": "secondary winding: the transformer winding supplying the output load."
    },
    {
      "subject": "EE",
      "topic": "Electrical Machines 1",
      "quizType": "THEORY",
      "itemType": "THEORY",
      "difficulty": "easy",
      "methodFamily": "theory-EE-turns-ratio",
      "learningStage": 1,
      "id": "ve-foundation-theory-ee-45",
      "question": "Which term describes the ratio of winding turn counts?",
      "answer": "turns ratio",
      "distractors": [
        "copper loss",
        "prime mover",
        "armature winding"
      ],
      "solution": "turns ratio: the ratio of winding turn counts."
    },
    {
      "subject": "EE",
      "topic": "Electrical Machines 1",
      "quizType": "THEORY",
      "itemType": "THEORY",
      "difficulty": "easy",
      "methodFamily": "theory-EE-turns-ratio",
      "learningStage": 2,
      "id": "ve-foundation-theory-ee-46",
      "question": "Which description best defines turns ratio?",
      "answer": "the ratio of winding turn counts",
      "distractors": [
        "resistive heating in a machine's windings",
        "the mechanical drive supplying a generator shaft",
        "the winding in which the working EMF is induced"
      ],
      "solution": "turns ratio: the ratio of winding turn counts."
    },
    {
      "subject": "EE",
      "topic": "Electrical Machines 1",
      "quizType": "THEORY",
      "itemType": "THEORY",
      "difficulty": "easy",
      "methodFamily": "theory-EE-copper-loss",
      "learningStage": 1,
      "id": "ve-foundation-theory-ee-47",
      "question": "Which term describes resistive heating in a machine's windings?",
      "answer": "copper loss",
      "distractors": [
        "core loss",
        "brush",
        "excitation winding"
      ],
      "solution": "copper loss: resistive heating in a machine's windings."
    },
    {
      "subject": "EE",
      "topic": "Electrical Machines 1",
      "quizType": "THEORY",
      "itemType": "THEORY",
      "difficulty": "easy",
      "methodFamily": "theory-EE-copper-loss",
      "learningStage": 2,
      "id": "ve-foundation-theory-ee-48",
      "question": "Which description best defines copper loss?",
      "answer": "resistive heating in a machine's windings",
      "distractors": [
        "magnetic hysteresis and eddy-current losses in the iron core",
        "a sliding electrical contact on a rotating electrical machine",
        "a winding that establishes the machine's main magnetic field"
      ],
      "solution": "copper loss: resistive heating in a machine's windings."
    },
    {
      "subject": "EE",
      "topic": "Electrical Machines 1",
      "quizType": "THEORY",
      "itemType": "THEORY",
      "difficulty": "easy",
      "methodFamily": "theory-EE-core-loss",
      "learningStage": 1,
      "id": "ve-foundation-theory-ee-49",
      "question": "Which term describes magnetic hysteresis and eddy-current losses in the iron core?",
      "answer": "core loss",
      "distractors": [
        "prime mover",
        "commutation",
        "primary winding"
      ],
      "solution": "core loss: magnetic hysteresis and eddy-current losses in the iron core."
    },
    {
      "subject": "EE",
      "topic": "Electrical Machines 1",
      "quizType": "THEORY",
      "itemType": "THEORY",
      "difficulty": "easy",
      "methodFamily": "theory-EE-core-loss",
      "learningStage": 2,
      "id": "ve-foundation-theory-ee-50",
      "question": "Which description best defines core loss?",
      "answer": "magnetic hysteresis and eddy-current losses in the iron core",
      "distractors": [
        "the mechanical drive supplying a generator shaft",
        "the switching of current between armature coils as a DC machine rotates",
        "the transformer winding receiving the input supply"
      ],
      "solution": "core loss: magnetic hysteresis and eddy-current losses in the iron core."
    },
    {
      "subject": "EE",
      "topic": "Electrical Machines 1",
      "quizType": "THEORY",
      "itemType": "THEORY",
      "difficulty": "easy",
      "methodFamily": "theory-EE-prime-mover",
      "learningStage": 1,
      "id": "ve-foundation-theory-ee-51",
      "question": "Which term describes the mechanical drive supplying a generator shaft?",
      "answer": "prime mover",
      "distractors": [
        "brush",
        "armature winding",
        "secondary winding"
      ],
      "solution": "prime mover: the mechanical drive supplying a generator shaft."
    },
    {
      "subject": "EE",
      "topic": "Electrical Machines 1",
      "quizType": "THEORY",
      "itemType": "THEORY",
      "difficulty": "easy",
      "methodFamily": "theory-EE-prime-mover",
      "learningStage": 2,
      "id": "ve-foundation-theory-ee-52",
      "question": "Which description best defines prime mover?",
      "answer": "the mechanical drive supplying a generator shaft",
      "distractors": [
        "a sliding electrical contact on a rotating electrical machine",
        "the winding in which the working EMF is induced",
        "the transformer winding supplying the output load"
      ],
      "solution": "prime mover: the mechanical drive supplying a generator shaft."
    },
    {
      "subject": "EE",
      "topic": "Electrical Machines 1",
      "quizType": "THEORY",
      "itemType": "THEORY",
      "difficulty": "easy",
      "methodFamily": "theory-EE-brush",
      "learningStage": 1,
      "id": "ve-foundation-theory-ee-53",
      "question": "Which term describes a sliding electrical contact on a rotating electrical machine?",
      "answer": "brush",
      "distractors": [
        "commutation",
        "excitation winding",
        "turns ratio"
      ],
      "solution": "brush: a sliding electrical contact on a rotating electrical machine."
    },
    {
      "subject": "EE",
      "topic": "Electrical Machines 1",
      "quizType": "THEORY",
      "itemType": "THEORY",
      "difficulty": "easy",
      "methodFamily": "theory-EE-brush",
      "learningStage": 2,
      "id": "ve-foundation-theory-ee-54",
      "question": "Which description best defines brush?",
      "answer": "a sliding electrical contact on a rotating electrical machine",
      "distractors": [
        "the switching of current between armature coils as a DC machine rotates",
        "a winding that establishes the machine's main magnetic field",
        "the ratio of winding turn counts"
      ],
      "solution": "brush: a sliding electrical contact on a rotating electrical machine."
    },
    {
      "subject": "EE",
      "topic": "Electrical Machines 1",
      "quizType": "THEORY",
      "itemType": "THEORY",
      "difficulty": "easy",
      "methodFamily": "theory-EE-commutation",
      "learningStage": 1,
      "id": "ve-foundation-theory-ee-55",
      "question": "Which term describes the switching of current between armature coils as a DC machine rotates?",
      "answer": "commutation",
      "distractors": [
        "armature winding",
        "primary winding",
        "copper loss"
      ],
      "solution": "commutation: the switching of current between armature coils as a DC machine rotates."
    },
    {
      "subject": "EE",
      "topic": "Electrical Machines 1",
      "quizType": "THEORY",
      "itemType": "THEORY",
      "difficulty": "easy",
      "methodFamily": "theory-EE-commutation",
      "learningStage": 2,
      "id": "ve-foundation-theory-ee-56",
      "question": "Which description best defines commutation?",
      "answer": "the switching of current between armature coils as a DC machine rotates",
      "distractors": [
        "the winding in which the working EMF is induced",
        "the transformer winding receiving the input supply",
        "resistive heating in a machine's windings"
      ],
      "solution": "commutation: the switching of current between armature coils as a DC machine rotates."
    },
    {
      "subject": "EE",
      "topic": "Electrical Machines 1",
      "quizType": "THEORY",
      "itemType": "THEORY",
      "difficulty": "easy",
      "methodFamily": "theory-EE-armature-winding",
      "learningStage": 1,
      "id": "ve-foundation-theory-ee-57",
      "question": "Which term describes the winding in which the working EMF is induced?",
      "answer": "armature winding",
      "distractors": [
        "excitation winding",
        "secondary winding",
        "core loss"
      ],
      "solution": "armature winding: the winding in which the working EMF is induced."
    },
    {
      "subject": "EE",
      "topic": "Electrical Machines 1",
      "quizType": "THEORY",
      "itemType": "THEORY",
      "difficulty": "easy",
      "methodFamily": "theory-EE-armature-winding",
      "learningStage": 2,
      "id": "ve-foundation-theory-ee-58",
      "question": "Which description best defines armature winding?",
      "answer": "the winding in which the working EMF is induced",
      "distractors": [
        "a winding that establishes the machine's main magnetic field",
        "the transformer winding supplying the output load",
        "magnetic hysteresis and eddy-current losses in the iron core"
      ],
      "solution": "armature winding: the winding in which the working EMF is induced."
    },
    {
      "subject": "EE",
      "topic": "Electrical Machines 1",
      "quizType": "THEORY",
      "itemType": "THEORY",
      "difficulty": "easy",
      "methodFamily": "theory-EE-excitation-winding",
      "learningStage": 1,
      "id": "ve-foundation-theory-ee-59",
      "question": "Which term describes a winding that establishes the machine's main magnetic field?",
      "answer": "excitation winding",
      "distractors": [
        "primary winding",
        "turns ratio",
        "prime mover"
      ],
      "solution": "excitation winding: a winding that establishes the machine's main magnetic field."
    },
    {
      "subject": "EE",
      "topic": "Electrical Machines 1",
      "quizType": "THEORY",
      "itemType": "THEORY",
      "difficulty": "easy",
      "methodFamily": "theory-EE-excitation-winding",
      "learningStage": 2,
      "id": "ve-foundation-theory-ee-60",
      "question": "Which description best defines excitation winding?",
      "answer": "a winding that establishes the machine's main magnetic field",
      "distractors": [
        "the transformer winding receiving the input supply",
        "the ratio of winding turn counts",
        "the mechanical drive supplying a generator shaft"
      ],
      "solution": "excitation winding: a winding that establishes the machine's main magnetic field."
    },
    {
      "subject": "EE",
      "topic": "Electrical Machines 2",
      "quizType": "THEORY",
      "itemType": "THEORY",
      "difficulty": "easy",
      "methodFamily": "theory-EE-slip",
      "learningStage": 1,
      "id": "ve-foundation-theory-ee-61",
      "question": "Which term describes the fractional difference between synchronous and rotor speed relative to synchronous speed?",
      "answer": "slip",
      "distractors": [
        "synchronous speed",
        "rotor",
        "end ring"
      ],
      "solution": "slip: the fractional difference between synchronous and rotor speed relative to synchronous speed."
    },
    {
      "subject": "EE",
      "topic": "Electrical Machines 2",
      "quizType": "THEORY",
      "itemType": "THEORY",
      "difficulty": "easy",
      "methodFamily": "theory-EE-slip",
      "learningStage": 2,
      "id": "ve-foundation-theory-ee-62",
      "question": "Which description best defines slip?",
      "answer": "the fractional difference between synchronous and rotor speed relative to synchronous speed",
      "distractors": [
        "the rotational speed of a fundamental rotating magnetic field",
        "the rotating part of a machine",
        "the conductor joining the ends of squirrel-cage rotor bars"
      ],
      "solution": "slip: the fractional difference between synchronous and rotor speed relative to synchronous speed."
    },
    {
      "subject": "EE",
      "topic": "Electrical Machines 2",
      "quizType": "THEORY",
      "itemType": "THEORY",
      "difficulty": "easy",
      "methodFamily": "theory-EE-synchronous-speed",
      "learningStage": 1,
      "id": "ve-foundation-theory-ee-63",
      "question": "Which term describes the rotational speed of a fundamental rotating magnetic field?",
      "answer": "synchronous speed",
      "distractors": [
        "stator",
        "air gap",
        "shaft torque"
      ],
      "solution": "synchronous speed: the rotational speed of a fundamental rotating magnetic field."
    },
    {
      "subject": "EE",
      "topic": "Electrical Machines 2",
      "quizType": "THEORY",
      "itemType": "THEORY",
      "difficulty": "easy",
      "methodFamily": "theory-EE-synchronous-speed",
      "learningStage": 2,
      "id": "ve-foundation-theory-ee-64",
      "question": "Which description best defines synchronous speed?",
      "answer": "the rotational speed of a fundamental rotating magnetic field",
      "distractors": [
        "the stationary part of a rotating electrical machine",
        "the clearance between rotor and stator magnetic structures",
        "the turning moment delivered at a machine shaft"
      ],
      "solution": "synchronous speed: the rotational speed of a fundamental rotating magnetic field."
    },
    {
      "subject": "EE",
      "topic": "Electrical Machines 2",
      "quizType": "THEORY",
      "itemType": "THEORY",
      "difficulty": "easy",
      "methodFamily": "theory-EE-stator",
      "learningStage": 1,
      "id": "ve-foundation-theory-ee-65",
      "question": "Which term describes the stationary part of a rotating electrical machine?",
      "answer": "stator",
      "distractors": [
        "rotor",
        "bearing",
        "mechanical output power"
      ],
      "solution": "stator: the stationary part of a rotating electrical machine."
    },
    {
      "subject": "EE",
      "topic": "Electrical Machines 2",
      "quizType": "THEORY",
      "itemType": "THEORY",
      "difficulty": "easy",
      "methodFamily": "theory-EE-stator",
      "learningStage": 2,
      "id": "ve-foundation-theory-ee-66",
      "question": "Which description best defines stator?",
      "answer": "the stationary part of a rotating electrical machine",
      "distractors": [
        "the rotating part of a machine",
        "the mechanical component supporting a rotating shaft",
        "shaft torque multiplied by angular shaft speed"
      ],
      "solution": "stator: the stationary part of a rotating electrical machine."
    },
    {
      "subject": "EE",
      "topic": "Electrical Machines 2",
      "quizType": "THEORY",
      "itemType": "THEORY",
      "difficulty": "easy",
      "methodFamily": "theory-EE-rotor",
      "learningStage": 1,
      "id": "ve-foundation-theory-ee-67",
      "question": "Which term describes the rotating part of a machine?",
      "answer": "rotor",
      "distractors": [
        "air gap",
        "end ring",
        "starting torque"
      ],
      "solution": "rotor: the rotating part of a machine."
    },
    {
      "subject": "EE",
      "topic": "Electrical Machines 2",
      "quizType": "THEORY",
      "itemType": "THEORY",
      "difficulty": "easy",
      "methodFamily": "theory-EE-rotor",
      "learningStage": 2,
      "id": "ve-foundation-theory-ee-68",
      "question": "Which description best defines rotor?",
      "answer": "the rotating part of a machine",
      "distractors": [
        "the clearance between rotor and stator magnetic structures",
        "the conductor joining the ends of squirrel-cage rotor bars",
        "the torque developed at standstill during motor starting"
      ],
      "solution": "rotor: the rotating part of a machine."
    },
    {
      "subject": "EE",
      "topic": "Electrical Machines 2",
      "quizType": "THEORY",
      "itemType": "THEORY",
      "difficulty": "easy",
      "methodFamily": "theory-EE-air-gap",
      "learningStage": 1,
      "id": "ve-foundation-theory-ee-69",
      "question": "Which term describes the clearance between rotor and stator magnetic structures?",
      "answer": "air gap",
      "distractors": [
        "bearing",
        "shaft torque",
        "slip"
      ],
      "solution": "air gap: the clearance between rotor and stator magnetic structures."
    },
    {
      "subject": "EE",
      "topic": "Electrical Machines 2",
      "quizType": "THEORY",
      "itemType": "THEORY",
      "difficulty": "easy",
      "methodFamily": "theory-EE-air-gap",
      "learningStage": 2,
      "id": "ve-foundation-theory-ee-70",
      "question": "Which description best defines air gap?",
      "answer": "the clearance between rotor and stator magnetic structures",
      "distractors": [
        "the mechanical component supporting a rotating shaft",
        "the turning moment delivered at a machine shaft",
        "the fractional difference between synchronous and rotor speed relative to synchronous speed"
      ],
      "solution": "air gap: the clearance between rotor and stator magnetic structures."
    },
    {
      "subject": "EE",
      "topic": "Electrical Machines 2",
      "quizType": "THEORY",
      "itemType": "THEORY",
      "difficulty": "easy",
      "methodFamily": "theory-EE-bearing",
      "learningStage": 1,
      "id": "ve-foundation-theory-ee-71",
      "question": "Which term describes the mechanical component supporting a rotating shaft?",
      "answer": "bearing",
      "distractors": [
        "end ring",
        "mechanical output power",
        "synchronous speed"
      ],
      "solution": "bearing: the mechanical component supporting a rotating shaft."
    },
    {
      "subject": "EE",
      "topic": "Electrical Machines 2",
      "quizType": "THEORY",
      "itemType": "THEORY",
      "difficulty": "easy",
      "methodFamily": "theory-EE-bearing",
      "learningStage": 2,
      "id": "ve-foundation-theory-ee-72",
      "question": "Which description best defines bearing?",
      "answer": "the mechanical component supporting a rotating shaft",
      "distractors": [
        "the conductor joining the ends of squirrel-cage rotor bars",
        "shaft torque multiplied by angular shaft speed",
        "the rotational speed of a fundamental rotating magnetic field"
      ],
      "solution": "bearing: the mechanical component supporting a rotating shaft."
    },
    {
      "subject": "EE",
      "topic": "Electrical Machines 2",
      "quizType": "THEORY",
      "itemType": "THEORY",
      "difficulty": "easy",
      "methodFamily": "theory-EE-end-ring",
      "learningStage": 1,
      "id": "ve-foundation-theory-ee-73",
      "question": "Which term describes the conductor joining the ends of squirrel-cage rotor bars?",
      "answer": "end ring",
      "distractors": [
        "shaft torque",
        "starting torque",
        "stator"
      ],
      "solution": "end ring: the conductor joining the ends of squirrel-cage rotor bars."
    },
    {
      "subject": "EE",
      "topic": "Electrical Machines 2",
      "quizType": "THEORY",
      "itemType": "THEORY",
      "difficulty": "easy",
      "methodFamily": "theory-EE-end-ring",
      "learningStage": 2,
      "id": "ve-foundation-theory-ee-74",
      "question": "Which description best defines end ring?",
      "answer": "the conductor joining the ends of squirrel-cage rotor bars",
      "distractors": [
        "the turning moment delivered at a machine shaft",
        "the torque developed at standstill during motor starting",
        "the stationary part of a rotating electrical machine"
      ],
      "solution": "end ring: the conductor joining the ends of squirrel-cage rotor bars."
    },
    {
      "subject": "EE",
      "topic": "Electrical Machines 2",
      "quizType": "THEORY",
      "itemType": "THEORY",
      "difficulty": "easy",
      "methodFamily": "theory-EE-shaft-torque",
      "learningStage": 1,
      "id": "ve-foundation-theory-ee-75",
      "question": "Which term describes the turning moment delivered at a machine shaft?",
      "answer": "shaft torque",
      "distractors": [
        "mechanical output power",
        "slip",
        "rotor"
      ],
      "solution": "shaft torque: the turning moment delivered at a machine shaft."
    },
    {
      "subject": "EE",
      "topic": "Electrical Machines 2",
      "quizType": "THEORY",
      "itemType": "THEORY",
      "difficulty": "easy",
      "methodFamily": "theory-EE-shaft-torque",
      "learningStage": 2,
      "id": "ve-foundation-theory-ee-76",
      "question": "Which description best defines shaft torque?",
      "answer": "the turning moment delivered at a machine shaft",
      "distractors": [
        "shaft torque multiplied by angular shaft speed",
        "the fractional difference between synchronous and rotor speed relative to synchronous speed",
        "the rotating part of a machine"
      ],
      "solution": "shaft torque: the turning moment delivered at a machine shaft."
    },
    {
      "subject": "EE",
      "topic": "Electrical Machines 2",
      "quizType": "THEORY",
      "itemType": "THEORY",
      "difficulty": "easy",
      "methodFamily": "theory-EE-mechanical-output-power",
      "learningStage": 1,
      "id": "ve-foundation-theory-ee-77",
      "question": "Which term describes shaft torque multiplied by angular shaft speed?",
      "answer": "mechanical output power",
      "distractors": [
        "starting torque",
        "synchronous speed",
        "air gap"
      ],
      "solution": "mechanical output power: shaft torque multiplied by angular shaft speed."
    },
    {
      "subject": "EE",
      "topic": "Electrical Machines 2",
      "quizType": "THEORY",
      "itemType": "THEORY",
      "difficulty": "easy",
      "methodFamily": "theory-EE-mechanical-output-power",
      "learningStage": 2,
      "id": "ve-foundation-theory-ee-78",
      "question": "Which description best defines mechanical output power?",
      "answer": "shaft torque multiplied by angular shaft speed",
      "distractors": [
        "the torque developed at standstill during motor starting",
        "the rotational speed of a fundamental rotating magnetic field",
        "the clearance between rotor and stator magnetic structures"
      ],
      "solution": "mechanical output power: shaft torque multiplied by angular shaft speed."
    },
    {
      "subject": "EE",
      "topic": "Electrical Machines 2",
      "quizType": "THEORY",
      "itemType": "THEORY",
      "difficulty": "easy",
      "methodFamily": "theory-EE-starting-torque",
      "learningStage": 1,
      "id": "ve-foundation-theory-ee-79",
      "question": "Which term describes the torque developed at standstill during motor starting?",
      "answer": "starting torque",
      "distractors": [
        "slip",
        "stator",
        "bearing"
      ],
      "solution": "starting torque: the torque developed at standstill during motor starting."
    },
    {
      "subject": "EE",
      "topic": "Electrical Machines 2",
      "quizType": "THEORY",
      "itemType": "THEORY",
      "difficulty": "easy",
      "methodFamily": "theory-EE-starting-torque",
      "learningStage": 2,
      "id": "ve-foundation-theory-ee-80",
      "question": "Which description best defines starting torque?",
      "answer": "the torque developed at standstill during motor starting",
      "distractors": [
        "the fractional difference between synchronous and rotor speed relative to synchronous speed",
        "the stationary part of a rotating electrical machine",
        "the mechanical component supporting a rotating shaft"
      ],
      "solution": "starting torque: the torque developed at standstill during motor starting."
    },
    {
      "subject": "EE",
      "topic": "Power System Analysis",
      "quizType": "THEORY",
      "itemType": "THEORY",
      "difficulty": "easy",
      "methodFamily": "theory-EE-busbar",
      "learningStage": 1,
      "id": "ve-foundation-theory-ee-81",
      "question": "Which term describes a common conductor for connecting multiple electrical circuits?",
      "answer": "busbar",
      "distractors": [
        "feeder",
        "load factor",
        "diversity factor"
      ],
      "solution": "busbar: a common conductor for connecting multiple electrical circuits."
    },
    {
      "subject": "EE",
      "topic": "Power System Analysis",
      "quizType": "THEORY",
      "itemType": "THEORY",
      "difficulty": "easy",
      "methodFamily": "theory-EE-busbar",
      "learningStage": 2,
      "id": "ve-foundation-theory-ee-82",
      "question": "Which description best defines busbar?",
      "answer": "a common conductor for connecting multiple electrical circuits",
      "distractors": [
        "a circuit carrying power from a supply point toward distribution loads",
        "average demand divided by maximum demand for the same interval",
        "sum of individual maximum demands divided by coincident group maximum demand"
      ],
      "solution": "busbar: a common conductor for connecting multiple electrical circuits."
    },
    {
      "subject": "EE",
      "topic": "Power System Analysis",
      "quizType": "THEORY",
      "itemType": "THEORY",
      "difficulty": "easy",
      "methodFamily": "theory-EE-feeder",
      "learningStage": 1,
      "id": "ve-foundation-theory-ee-83",
      "question": "Which term describes a circuit carrying power from a supply point toward distribution loads?",
      "answer": "feeder",
      "distractors": [
        "substation",
        "capacity factor",
        "single-line diagram"
      ],
      "solution": "feeder: a circuit carrying power from a supply point toward distribution loads."
    },
    {
      "subject": "EE",
      "topic": "Power System Analysis",
      "quizType": "THEORY",
      "itemType": "THEORY",
      "difficulty": "easy",
      "methodFamily": "theory-EE-feeder",
      "learningStage": 2,
      "id": "ve-foundation-theory-ee-84",
      "question": "Which description best defines feeder?",
      "answer": "a circuit carrying power from a supply point toward distribution loads",
      "distractors": [
        "a facility for switching, transforming or controlling electric power",
        "actual generated energy divided by rated capacity times total elapsed time",
        "a simplified representative one-line drawing of a three-phase network"
      ],
      "solution": "feeder: a circuit carrying power from a supply point toward distribution loads."
    },
    {
      "subject": "EE",
      "topic": "Power System Analysis",
      "quizType": "THEORY",
      "itemType": "THEORY",
      "difficulty": "easy",
      "methodFamily": "theory-EE-substation",
      "learningStage": 1,
      "id": "ve-foundation-theory-ee-85",
      "question": "Which term describes a facility for switching, transforming or controlling electric power?",
      "answer": "substation",
      "distractors": [
        "load factor",
        "demand factor",
        "line voltage"
      ],
      "solution": "substation: a facility for switching, transforming or controlling electric power."
    },
    {
      "subject": "EE",
      "topic": "Power System Analysis",
      "quizType": "THEORY",
      "itemType": "THEORY",
      "difficulty": "easy",
      "methodFamily": "theory-EE-substation",
      "learningStage": 2,
      "id": "ve-foundation-theory-ee-86",
      "question": "Which description best defines substation?",
      "answer": "a facility for switching, transforming or controlling electric power",
      "distractors": [
        "average demand divided by maximum demand for the same interval",
        "maximum demand divided by total connected load",
        "the potential difference between two phase conductors"
      ],
      "solution": "substation: a facility for switching, transforming or controlling electric power."
    },
    {
      "subject": "EE",
      "topic": "Power System Analysis",
      "quizType": "THEORY",
      "itemType": "THEORY",
      "difficulty": "easy",
      "methodFamily": "theory-EE-load-factor",
      "learningStage": 1,
      "id": "ve-foundation-theory-ee-87",
      "question": "Which term describes average demand divided by maximum demand for the same interval?",
      "answer": "load factor",
      "distractors": [
        "capacity factor",
        "diversity factor",
        "phase voltage"
      ],
      "solution": "load factor: average demand divided by maximum demand for the same interval."
    },
    {
      "subject": "EE",
      "topic": "Power System Analysis",
      "quizType": "THEORY",
      "itemType": "THEORY",
      "difficulty": "easy",
      "methodFamily": "theory-EE-load-factor",
      "learningStage": 2,
      "id": "ve-foundation-theory-ee-88",
      "question": "Which description best defines load factor?",
      "answer": "average demand divided by maximum demand for the same interval",
      "distractors": [
        "actual generated energy divided by rated capacity times total elapsed time",
        "sum of individual maximum demands divided by coincident group maximum demand",
        "the voltage across an individual phase winding or load"
      ],
      "solution": "load factor: average demand divided by maximum demand for the same interval."
    },
    {
      "subject": "EE",
      "topic": "Power System Analysis",
      "quizType": "THEORY",
      "itemType": "THEORY",
      "difficulty": "easy",
      "methodFamily": "theory-EE-capacity-factor",
      "learningStage": 1,
      "id": "ve-foundation-theory-ee-89",
      "question": "Which term describes actual generated energy divided by rated capacity times total elapsed time?",
      "answer": "capacity factor",
      "distractors": [
        "demand factor",
        "single-line diagram",
        "busbar"
      ],
      "solution": "capacity factor: actual generated energy divided by rated capacity times total elapsed time."
    },
    {
      "subject": "EE",
      "topic": "Power System Analysis",
      "quizType": "THEORY",
      "itemType": "THEORY",
      "difficulty": "easy",
      "methodFamily": "theory-EE-capacity-factor",
      "learningStage": 2,
      "id": "ve-foundation-theory-ee-90",
      "question": "Which description best defines capacity factor?",
      "answer": "actual generated energy divided by rated capacity times total elapsed time",
      "distractors": [
        "maximum demand divided by total connected load",
        "a simplified representative one-line drawing of a three-phase network",
        "a common conductor for connecting multiple electrical circuits"
      ],
      "solution": "capacity factor: actual generated energy divided by rated capacity times total elapsed time."
    },
    {
      "subject": "EE",
      "topic": "Power System Analysis",
      "quizType": "THEORY",
      "itemType": "THEORY",
      "difficulty": "easy",
      "methodFamily": "theory-EE-demand-factor",
      "learningStage": 1,
      "id": "ve-foundation-theory-ee-91",
      "question": "Which term describes maximum demand divided by total connected load?",
      "answer": "demand factor",
      "distractors": [
        "diversity factor",
        "line voltage",
        "feeder"
      ],
      "solution": "demand factor: maximum demand divided by total connected load."
    },
    {
      "subject": "EE",
      "topic": "Power System Analysis",
      "quizType": "THEORY",
      "itemType": "THEORY",
      "difficulty": "easy",
      "methodFamily": "theory-EE-demand-factor",
      "learningStage": 2,
      "id": "ve-foundation-theory-ee-92",
      "question": "Which description best defines demand factor?",
      "answer": "maximum demand divided by total connected load",
      "distractors": [
        "sum of individual maximum demands divided by coincident group maximum demand",
        "the potential difference between two phase conductors",
        "a circuit carrying power from a supply point toward distribution loads"
      ],
      "solution": "demand factor: maximum demand divided by total connected load."
    },
    {
      "subject": "EE",
      "topic": "Power System Analysis",
      "quizType": "THEORY",
      "itemType": "THEORY",
      "difficulty": "easy",
      "methodFamily": "theory-EE-diversity-factor",
      "learningStage": 1,
      "id": "ve-foundation-theory-ee-93",
      "question": "Which term describes sum of individual maximum demands divided by coincident group maximum demand?",
      "answer": "diversity factor",
      "distractors": [
        "single-line diagram",
        "phase voltage",
        "substation"
      ],
      "solution": "diversity factor: sum of individual maximum demands divided by coincident group maximum demand."
    },
    {
      "subject": "EE",
      "topic": "Power System Analysis",
      "quizType": "THEORY",
      "itemType": "THEORY",
      "difficulty": "easy",
      "methodFamily": "theory-EE-diversity-factor",
      "learningStage": 2,
      "id": "ve-foundation-theory-ee-94",
      "question": "Which description best defines diversity factor?",
      "answer": "sum of individual maximum demands divided by coincident group maximum demand",
      "distractors": [
        "a simplified representative one-line drawing of a three-phase network",
        "the voltage across an individual phase winding or load",
        "a facility for switching, transforming or controlling electric power"
      ],
      "solution": "diversity factor: sum of individual maximum demands divided by coincident group maximum demand."
    },
    {
      "subject": "EE",
      "topic": "Power System Analysis",
      "quizType": "THEORY",
      "itemType": "THEORY",
      "difficulty": "easy",
      "methodFamily": "theory-EE-single-line-diagram",
      "learningStage": 1,
      "id": "ve-foundation-theory-ee-95",
      "question": "Which term describes a simplified representative one-line drawing of a three-phase network?",
      "answer": "single-line diagram",
      "distractors": [
        "line voltage",
        "busbar",
        "load factor"
      ],
      "solution": "single-line diagram: a simplified representative one-line drawing of a three-phase network."
    },
    {
      "subject": "EE",
      "topic": "Power System Analysis",
      "quizType": "THEORY",
      "itemType": "THEORY",
      "difficulty": "easy",
      "methodFamily": "theory-EE-single-line-diagram",
      "learningStage": 2,
      "id": "ve-foundation-theory-ee-96",
      "question": "Which description best defines single-line diagram?",
      "answer": "a simplified representative one-line drawing of a three-phase network",
      "distractors": [
        "the potential difference between two phase conductors",
        "a common conductor for connecting multiple electrical circuits",
        "average demand divided by maximum demand for the same interval"
      ],
      "solution": "single-line diagram: a simplified representative one-line drawing of a three-phase network."
    },
    {
      "subject": "EE",
      "topic": "Power System Analysis",
      "quizType": "THEORY",
      "itemType": "THEORY",
      "difficulty": "easy",
      "methodFamily": "theory-EE-line-voltage",
      "learningStage": 1,
      "id": "ve-foundation-theory-ee-97",
      "question": "Which term describes the potential difference between two phase conductors?",
      "answer": "line voltage",
      "distractors": [
        "phase voltage",
        "feeder",
        "capacity factor"
      ],
      "solution": "line voltage: the potential difference between two phase conductors."
    },
    {
      "subject": "EE",
      "topic": "Power System Analysis",
      "quizType": "THEORY",
      "itemType": "THEORY",
      "difficulty": "easy",
      "methodFamily": "theory-EE-line-voltage",
      "learningStage": 2,
      "id": "ve-foundation-theory-ee-98",
      "question": "Which description best defines line voltage?",
      "answer": "the potential difference between two phase conductors",
      "distractors": [
        "the voltage across an individual phase winding or load",
        "a circuit carrying power from a supply point toward distribution loads",
        "actual generated energy divided by rated capacity times total elapsed time"
      ],
      "solution": "line voltage: the potential difference between two phase conductors."
    },
    {
      "subject": "EE",
      "topic": "Power System Analysis",
      "quizType": "THEORY",
      "itemType": "THEORY",
      "difficulty": "easy",
      "methodFamily": "theory-EE-phase-voltage",
      "learningStage": 1,
      "id": "ve-foundation-theory-ee-99",
      "question": "Which term describes the voltage across an individual phase winding or load?",
      "answer": "phase voltage",
      "distractors": [
        "busbar",
        "substation",
        "demand factor"
      ],
      "solution": "phase voltage: the voltage across an individual phase winding or load."
    },
    {
      "subject": "EE",
      "topic": "Power System Analysis",
      "quizType": "THEORY",
      "itemType": "THEORY",
      "difficulty": "easy",
      "methodFamily": "theory-EE-phase-voltage",
      "learningStage": 2,
      "id": "ve-foundation-theory-ee-100",
      "question": "Which description best defines phase voltage?",
      "answer": "the voltage across an individual phase winding or load",
      "distractors": [
        "a common conductor for connecting multiple electrical circuits",
        "a facility for switching, transforming or controlling electric power",
        "maximum demand divided by total connected load"
      ],
      "solution": "phase voltage: the voltage across an individual phase winding or load."
    },
    {
      "subject": "EE",
      "topic": "Instrumentation",
      "quizType": "THEORY",
      "itemType": "THEORY",
      "difficulty": "easy",
      "methodFamily": "theory-EE-resolution",
      "learningStage": 1,
      "id": "ve-foundation-theory-ee-101",
      "question": "Which term describes smallest distinguishable change in an instrument indication?",
      "answer": "resolution",
      "distractors": [
        "repeatability",
        "calibration",
        "oscilloscope"
      ],
      "solution": "resolution: smallest distinguishable change in an instrument indication."
    },
    {
      "subject": "EE",
      "topic": "Instrumentation",
      "quizType": "THEORY",
      "itemType": "THEORY",
      "difficulty": "easy",
      "methodFamily": "theory-EE-resolution",
      "learningStage": 2,
      "id": "ve-foundation-theory-ee-102",
      "question": "Which description best defines resolution?",
      "answer": "smallest distinguishable change in an instrument indication",
      "distractors": [
        "agreement of repeated measurements under the same conditions",
        "establishing the relationship between instrument indications and reference values",
        "an instrument displaying electrical waveforms versus time"
      ],
      "solution": "resolution: smallest distinguishable change in an instrument indication."
    },
    {
      "subject": "EE",
      "topic": "Instrumentation",
      "quizType": "THEORY",
      "itemType": "THEORY",
      "difficulty": "easy",
      "methodFamily": "theory-EE-repeatability",
      "learningStage": 1,
      "id": "ve-foundation-theory-ee-103",
      "question": "Which term describes agreement of repeated measurements under the same conditions?",
      "answer": "repeatability",
      "distractors": [
        "sensitivity",
        "offset error",
        "voltmeter"
      ],
      "solution": "repeatability: agreement of repeated measurements under the same conditions."
    },
    {
      "subject": "EE",
      "topic": "Instrumentation",
      "quizType": "THEORY",
      "itemType": "THEORY",
      "difficulty": "easy",
      "methodFamily": "theory-EE-repeatability",
      "learningStage": 2,
      "id": "ve-foundation-theory-ee-104",
      "question": "Which description best defines repeatability?",
      "answer": "agreement of repeated measurements under the same conditions",
      "distractors": [
        "change in instrument indication per change in input quantity",
        "a reading displacement present at zero input",
        "an instrument measuring potential difference"
      ],
      "solution": "repeatability: agreement of repeated measurements under the same conditions."
    },
    {
      "subject": "EE",
      "topic": "Instrumentation",
      "quizType": "THEORY",
      "itemType": "THEORY",
      "difficulty": "easy",
      "methodFamily": "theory-EE-sensitivity",
      "learningStage": 1,
      "id": "ve-foundation-theory-ee-105",
      "question": "Which term describes change in instrument indication per change in input quantity?",
      "answer": "sensitivity",
      "distractors": [
        "calibration",
        "full-scale value",
        "ammeter"
      ],
      "solution": "sensitivity: change in instrument indication per change in input quantity."
    },
    {
      "subject": "EE",
      "topic": "Instrumentation",
      "quizType": "THEORY",
      "itemType": "THEORY",
      "difficulty": "easy",
      "methodFamily": "theory-EE-sensitivity",
      "learningStage": 2,
      "id": "ve-foundation-theory-ee-106",
      "question": "Which description best defines sensitivity?",
      "answer": "change in instrument indication per change in input quantity",
      "distractors": [
        "establishing the relationship between instrument indications and reference values",
        "the upper end of a specified measurement range",
        "an instrument measuring electrical current"
      ],
      "solution": "sensitivity: change in instrument indication per change in input quantity."
    },
    {
      "subject": "EE",
      "topic": "Instrumentation",
      "quizType": "THEORY",
      "itemType": "THEORY",
      "difficulty": "easy",
      "methodFamily": "theory-EE-calibration",
      "learningStage": 1,
      "id": "ve-foundation-theory-ee-107",
      "question": "Which term describes establishing the relationship between instrument indications and reference values?",
      "answer": "calibration",
      "distractors": [
        "offset error",
        "oscilloscope",
        "wattmeter"
      ],
      "solution": "calibration: establishing the relationship between instrument indications and reference values."
    },
    {
      "subject": "EE",
      "topic": "Instrumentation",
      "quizType": "THEORY",
      "itemType": "THEORY",
      "difficulty": "easy",
      "methodFamily": "theory-EE-calibration",
      "learningStage": 2,
      "id": "ve-foundation-theory-ee-108",
      "question": "Which description best defines calibration?",
      "answer": "establishing the relationship between instrument indications and reference values",
      "distractors": [
        "a reading displacement present at zero input",
        "an instrument displaying electrical waveforms versus time",
        "an instrument measuring real electrical power"
      ],
      "solution": "calibration: establishing the relationship between instrument indications and reference values."
    },
    {
      "subject": "EE",
      "topic": "Instrumentation",
      "quizType": "THEORY",
      "itemType": "THEORY",
      "difficulty": "easy",
      "methodFamily": "theory-EE-offset-error",
      "learningStage": 1,
      "id": "ve-foundation-theory-ee-109",
      "question": "Which term describes a reading displacement present at zero input?",
      "answer": "offset error",
      "distractors": [
        "full-scale value",
        "voltmeter",
        "resolution"
      ],
      "solution": "offset error: a reading displacement present at zero input."
    },
    {
      "subject": "EE",
      "topic": "Instrumentation",
      "quizType": "THEORY",
      "itemType": "THEORY",
      "difficulty": "easy",
      "methodFamily": "theory-EE-offset-error",
      "learningStage": 2,
      "id": "ve-foundation-theory-ee-110",
      "question": "Which description best defines offset error?",
      "answer": "a reading displacement present at zero input",
      "distractors": [
        "the upper end of a specified measurement range",
        "an instrument measuring potential difference",
        "smallest distinguishable change in an instrument indication"
      ],
      "solution": "offset error: a reading displacement present at zero input."
    },
    {
      "subject": "EE",
      "topic": "Instrumentation",
      "quizType": "THEORY",
      "itemType": "THEORY",
      "difficulty": "easy",
      "methodFamily": "theory-EE-full-scale-value",
      "learningStage": 1,
      "id": "ve-foundation-theory-ee-111",
      "question": "Which term describes the upper end of a specified measurement range?",
      "answer": "full-scale value",
      "distractors": [
        "oscilloscope",
        "ammeter",
        "repeatability"
      ],
      "solution": "full-scale value: the upper end of a specified measurement range."
    },
    {
      "subject": "EE",
      "topic": "Instrumentation",
      "quizType": "THEORY",
      "itemType": "THEORY",
      "difficulty": "easy",
      "methodFamily": "theory-EE-full-scale-value",
      "learningStage": 2,
      "id": "ve-foundation-theory-ee-112",
      "question": "Which description best defines full-scale value?",
      "answer": "the upper end of a specified measurement range",
      "distractors": [
        "an instrument displaying electrical waveforms versus time",
        "an instrument measuring electrical current",
        "agreement of repeated measurements under the same conditions"
      ],
      "solution": "full-scale value: the upper end of a specified measurement range."
    },
    {
      "subject": "EE",
      "topic": "Instrumentation",
      "quizType": "THEORY",
      "itemType": "THEORY",
      "difficulty": "easy",
      "methodFamily": "theory-EE-oscilloscope",
      "learningStage": 1,
      "id": "ve-foundation-theory-ee-113",
      "question": "Which term describes an instrument displaying electrical waveforms versus time?",
      "answer": "oscilloscope",
      "distractors": [
        "voltmeter",
        "wattmeter",
        "sensitivity"
      ],
      "solution": "oscilloscope: an instrument displaying electrical waveforms versus time."
    },
    {
      "subject": "EE",
      "topic": "Instrumentation",
      "quizType": "THEORY",
      "itemType": "THEORY",
      "difficulty": "easy",
      "methodFamily": "theory-EE-oscilloscope",
      "learningStage": 2,
      "id": "ve-foundation-theory-ee-114",
      "question": "Which description best defines oscilloscope?",
      "answer": "an instrument displaying electrical waveforms versus time",
      "distractors": [
        "an instrument measuring potential difference",
        "an instrument measuring real electrical power",
        "change in instrument indication per change in input quantity"
      ],
      "solution": "oscilloscope: an instrument displaying electrical waveforms versus time."
    },
    {
      "subject": "EE",
      "topic": "Instrumentation",
      "quizType": "THEORY",
      "itemType": "THEORY",
      "difficulty": "easy",
      "methodFamily": "theory-EE-voltmeter",
      "learningStage": 1,
      "id": "ve-foundation-theory-ee-115",
      "question": "Which term describes an instrument measuring potential difference?",
      "answer": "voltmeter",
      "distractors": [
        "ammeter",
        "resolution",
        "calibration"
      ],
      "solution": "voltmeter: an instrument measuring potential difference."
    },
    {
      "subject": "EE",
      "topic": "Instrumentation",
      "quizType": "THEORY",
      "itemType": "THEORY",
      "difficulty": "easy",
      "methodFamily": "theory-EE-voltmeter",
      "learningStage": 2,
      "id": "ve-foundation-theory-ee-116",
      "question": "Which description best defines voltmeter?",
      "answer": "an instrument measuring potential difference",
      "distractors": [
        "an instrument measuring electrical current",
        "smallest distinguishable change in an instrument indication",
        "establishing the relationship between instrument indications and reference values"
      ],
      "solution": "voltmeter: an instrument measuring potential difference."
    },
    {
      "subject": "EE",
      "topic": "Instrumentation",
      "quizType": "THEORY",
      "itemType": "THEORY",
      "difficulty": "easy",
      "methodFamily": "theory-EE-ammeter",
      "learningStage": 1,
      "id": "ve-foundation-theory-ee-117",
      "question": "Which term describes an instrument measuring electrical current?",
      "answer": "ammeter",
      "distractors": [
        "wattmeter",
        "repeatability",
        "offset error"
      ],
      "solution": "ammeter: an instrument measuring electrical current."
    },
    {
      "subject": "EE",
      "topic": "Instrumentation",
      "quizType": "THEORY",
      "itemType": "THEORY",
      "difficulty": "easy",
      "methodFamily": "theory-EE-ammeter",
      "learningStage": 2,
      "id": "ve-foundation-theory-ee-118",
      "question": "Which description best defines ammeter?",
      "answer": "an instrument measuring electrical current",
      "distractors": [
        "an instrument measuring real electrical power",
        "agreement of repeated measurements under the same conditions",
        "a reading displacement present at zero input"
      ],
      "solution": "ammeter: an instrument measuring electrical current."
    },
    {
      "subject": "EE",
      "topic": "Instrumentation",
      "quizType": "THEORY",
      "itemType": "THEORY",
      "difficulty": "easy",
      "methodFamily": "theory-EE-wattmeter",
      "learningStage": 1,
      "id": "ve-foundation-theory-ee-119",
      "question": "Which term describes an instrument measuring real electrical power?",
      "answer": "wattmeter",
      "distractors": [
        "resolution",
        "sensitivity",
        "full-scale value"
      ],
      "solution": "wattmeter: an instrument measuring real electrical power."
    },
    {
      "subject": "EE",
      "topic": "Instrumentation",
      "quizType": "THEORY",
      "itemType": "THEORY",
      "difficulty": "easy",
      "methodFamily": "theory-EE-wattmeter",
      "learningStage": 2,
      "id": "ve-foundation-theory-ee-120",
      "question": "Which description best defines wattmeter?",
      "answer": "an instrument measuring real electrical power",
      "distractors": [
        "smallest distinguishable change in an instrument indication",
        "change in instrument indication per change in input quantity",
        "the upper end of a specified measurement range"
      ],
      "solution": "wattmeter: an instrument measuring real electrical power."
    }
  ]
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
        btn.disabled = veQuizLocked(getActiveUser());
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
      if(!veConfirmQuizChange(getActiveUser()))return;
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

      const locked=veQuizLocked(user);if(locked){exerciseDeckOpened=true;activeExerciseSubject=chosenSubj;selectedQuizMode=veDeckMode(user.dailyItems);}
      const showGate = !exerciseDeckOpened || !chosenSubj || !hasDeck;
      for(const el of headerEl.querySelectorAll('button'))if(el.id==='exercise-reshuffle-btn'||el.hasAttribute('data-subj')||String(el.getAttribute('onclick')).includes('returnToLevelPicker')){el.disabled=locked;el.classList.toggle('opacity-50',locked);}
      const lockNote=document.getElementById('ve-quiz-lock-note');if(lockNote)lockNote.textContent=locked?'Quiz locked to this subject and mode until all questions are answered.':'Choose a new set when ready.';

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
    function veDeckExpired(items){if(!Array.isArray(items)||!items.length)return false;if(items[0]?.quizLockVersion===1)return false;const m=String(items[0].id||'').match(/__(\d{13})_[a-z0-9]+$/);return !m||Date.now()-Number(m[1])>=86400000;}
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

      const remoteLocked=veQuizLocked(cloudProfile);const localItems=(localProfile.dailyItems||[]).filter(Boolean);
      const activeDailyItems = (remoteLocked&&cloudProfile.dailyItems[0]?.id!==localItems[0]?.id?cloudProfile.dailyItems:localItems).filter(Boolean);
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
        dailySubject: normalizeSubject(activeDailyItems[0]?.subject) || normalizeSubject(localProfile.dailySubject) || normalizeSubject(cloudProfile.dailySubject) || '',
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


const VE_STAGE_NAMES=['Foundation','Reinforcement','Transition','Application','Challenge'];
function veGuidedBank(){
 const tracks=[],fmt=x=>Number(x.toFixed(6)).toString();
 function add(id,subject,topic,title,gen){
  const t={id,subject,topic,title,items:[]};
  for(let s=1;s<=5;s++)for(let n=1;n<=8;n++){
   const [question,a,check,wrong,unit,solution]=gen(s,n);
   if(!Number.isFinite(a)||!Number.isFinite(check)||Math.abs(a-check)>1e-8*Math.max(1,Math.abs(a)))throw Error('Answer mismatch '+id+'/'+s+'/'+n);
   const label=x=>fmt(x)+(unit?' '+unit:''),answer=label(a);
   const distractors=[...new Set(wrong.filter(Number.isFinite).map(label))].filter(x=>x!==answer).slice(0,3);
   if(distractors.length!==3)throw Error('Choice collision '+id+'/'+s+'/'+n);
   t.items.push({id:'guided-'+id+'-'+s+'-'+n,subject,topic,quizType:'SOLVING',itemType:'FORMULA',difficulty:s<=2?'easy':s<=4?'medium':'hard',learningStage:s,methodFamily:id,question:question+(Number.isInteger(a)?'':' Round to six decimal places if needed.'),answer,distractors,solution:solution+' Answer: '+answer+'.'});
  }tracks.push(t);
 }
 add('dc','EE','Electric Circuits 1','DC circuits and power',(s,n)=>{
  const r=n+4,i=n+3,v=r*i,p=v*i;
  if(s<=2){const R=r+10*(s-1),I=i+2*(s-1),V=R*I;return ['A '+V+' V ideal source supplies a '+R+' Ω resistor. Find current.',I,V/R,[I*2,I/2,V*R],'A','I=V/R.'];}
  if(s===3)return ['A resistor draws '+i+' A and dissipates '+p+' W. Find resistance.',r,p/i**2,[r*2,r/2,p/i],'Ω','P=I²R; R=P/I².'];
  if(s===4)return ['A '+v+' V ideal source feeds two '+r+' Ω resistors in parallel. Find source current.',2*i,v/(r/2),[i,i/2,4*i],'A','Req=R/2; I=V/Req.'];
  const V=5*r*i;return ['An ideal '+V+' V source feeds a '+2*r+' Ω series resistor followed by two '+r+' Ω parallel resistors. Find power in ONE parallel resistor.',p,(V*(r/2)/(2*r+r/2))**2/r,[2*p,4*p,10*p],'W','Rtotal=2.5R; source current='+2*i+' A; branch current='+i+' A; P=Ibranch²R.'];
 });
 add('transformer','EE','Electrical Machines 1','Ideal transformers',(s,n)=>{
  const a=n+3,N=100*a,V=12*a,I=n+2;
  if(s<=2){const ratio=a+10*(s-1),v=12+2*n+s,p=v*ratio;return ['An ideal transformer has '+100*ratio+' primary and 100 secondary turns. Primary voltage is '+p+' V RMS. Find secondary voltage.',v,p/ratio,[v/2,2*v,p*ratio],'V','Vs=Vp(Ns/Np).'];}
  if(s===3)return ['An ideal transformer steps '+V+' V RMS down to 12 V RMS. Primary has '+N+' turns. Find secondary turns.',100,N*12/V,[50,200,N*a],'turns','Ns=Np(Vs/Vp).'];
  if(s===4)return ['An ideal transformer has a '+a+':1 primary-to-secondary turns ratio. Secondary current is '+I+' A RMS. Find primary current.',I/a,12*I/V,[I,I*a,2*I/a],'A','Ideal VA balance: Ip=Is/a.'];
  const R=2*n+4;return ['An ideal transformer with '+a+':1 turns ratio receives '+24*a+' V RMS. Its secondary feeds two '+R+' Ω resistors in parallel through a '+R+' Ω series line resistance. Find total power delivered to the two parallel resistors.',576/(4.5*R),(24/(1.5*R))**2*R/2,[576/R,576/(1.5*R),576/(9*R)],'W','Vs=24 V; load=R/2; total=1.5R; Pload=I²R/2.'];
 });
 add('algebra','MATH','Algebra and Complex Numbers','Linear equations and systems',(s,n)=>{
  const a=n+3,x=n+4,b=n+2;
  if(s<=2){const k=a+10*(s-1),c=k*x+b;return ['Solve '+k+'x + '+b+' = '+c+' for x.',x,(c-b)/k,[x+1,x-1,x+b],'','Subtract '+b+' and divide by '+k+'.'];}
  if(s===3){const c=a*x+b;return ['The equation kx + '+b+' = '+c+' has solution x='+x+'. Find k.',a,(c-b)/x,[a+1,a-1,a+b],'','k=(c−b)/x.'];}
  if(s===4){const y=n+1,A=2*x+y,B=x-y;return ['Solve 2x+y='+A+' and x−y='+B+'. Find x.',x,(A+B)/3,[y,x+y,x+1],'','Add equations: 3x=A+B.'];}
  const y=n+2,z=n+6,A=x+y+z,B=2*x+y-z,C=x-y+2*z;return ['Solve x+y+z='+A+', 2x+y−z='+B+', x−y+2z='+C+'. Find x+y.',x+y,A-(A+C-2*(B-A))/7,[x+z,y+z,A],'','Add first and third: 2x+3z=A+C. Subtract first from second: x−2z=B−A. Eliminate x, then x+y=A−z.'];
 });
 add('probability','MATH','Probability, Statistics and Data Analysis','Probability and reliability',(s,n)=>{
  if(s<=2){const k=n+1,N=24+10*(s-1);return ['A box contains '+k+' red and '+(N-k)+' blue balls. One is drawn uniformly. Find probability of red.',k/N,k/(k+N-k),[1-k/N,k/(2*N),(k+1)/N],'','P=favorable/total.'];}
  if(s===3){const k=n+1;return ['A box contains 20 balls. One random draw has probability '+fmt(k/20)+' of red. Find the number of red balls.',k,20*(k/20),[k+1,k-1,20-k],'balls','Red count=probability×20.'];}
  const p=(n+1)/20,q=(n+2)/25;
  if(s===4)return ['Two independent components have failure probabilities '+fmt(p)+' and '+fmt(q)+'. Find probability BOTH fail.',p*q,(p*100)*(q*100)/10000,[p+q,p*(1-q),(1-p)*(1-q),1-p*q],'','Independence gives P(both fail)=pq.'];
  return ['Two independent parallel components have failure probabilities '+fmt(p)+' and '+fmt(q)+'. The block is in series with an independent component of reliability 0.9. Find system reliability.',.9*(1-p*q),.9*((1-p)*(1-q)+(1-p)*q+p*(1-q)),[1-p*q,1-p*q*.9,.9*(1-p)*(1-q)],'','Parallel block survives unless both fail. Multiply its reliability by 0.9.'];
 });
 add('economy','ESAS','Engineering Economics','Engineering economics',(s,n)=>{
  if(s<=2){const y=5+s,c=10000+1000*n,S=1000;return ['Equipment costs PHP '+c+', salvage PHP '+S+', life '+y+' years. Find annual straight-line depreciation.',(c-S)/y,c/y-S/y,[c/y,S/y,(c+S)/y],'PHP/year','Depreciation=(cost−salvage)/life.'];}
  if(s===3){const d=1000+100*n,y=5+n,S=2000;return ['Annual straight-line depreciation is PHP '+d+' over '+y+' years, with salvage PHP '+S+'. Find original cost.',d*y+S,S+Array(y).fill(d).reduce((a,b)=>a+b,0),[d*y,d*y-S,d+S],'PHP','Cost=depreciation×life+salvage.'];}
  if(s===4){const c=12000+1000*n,S=2000;return ['An asset costs PHP '+c+', salvage PHP '+S+', life 5 years. Using straight-line depreciation, find book value after 2 full years.',c-2*(c-S)/5,S+3*(c-S)/5,[c-(c-S)/5,2*(c-S)/5,S],'PHP','BV=cost−2×annual depreciation.'];}
  const P=10000+n*1000,F=P*1.21,S=2000+n*100;return ['A project costs PHP '+P+' now, returns PHP '+S+' at year 1 end and PHP '+fmt(F)+' at year 2 end. At annual discount rate 10%, find net present worth.',S/1.1,-P+S/1.1+F/1.21,[S,S/1.1+F/1.21,S/1.21],'PHP','NPV=−P+S/1.1+F/1.21.'];
 });
 add('mechanics','ESAS','Engineering Mechanics','Force, work and energy',(s,n)=>{
  const m=n+3,a=n+4,F=m*a;
  if(s<=2){const M=m+10*(s-1);return ['A '+M+' kg body accelerates at '+a+' m/s². Find net force.',M*a,Array(a).fill(M).reduce((x,y)=>x+y,0),[M*a*2,M*a/2,M+a,M*a*3],'N','F=ma.'];}
  if(s===3)return ['A net force of '+F+' N accelerates a body at '+a+' m/s². Find its mass.',m,F/a,[2*m,m/2,F*a],'kg','m=F/a.'];
  if(s===4){const d=n+4;return ['A '+m+' kg cart starts from rest. Horizontal force '+F+' N acts over '+d+' m against constant friction '+m+' N. Find final kinetic energy.',(F-m)*d,F*d-m*d,[F*d,m*d,(F+m)*d],'J','Net work=(force−friction)×distance.'];}
  const h=n+3,d=n+2,E=2*m+10*m*h-m*d;return ['A '+m+' kg block enters a frictionless descent at 2 m/s and drops vertically '+h+' m. It then crosses '+d+' m horizontally against constant friction '+m+' N. Use g=10 m/s². Find final kinetic energy.',E,m*(2+10*h-d),[E+m*d,E-2*m,E-10*m*h],'J','Final KE=initial KE+gravitational work−friction work.'];
 });
 return tracks;
}
function veGuidedState(records,track){
 const state={next:1,wrong:0,done:false,used:new Set()};
 const ordered=(records||[]).filter(r=>r&&r.guidedVersion===1&&r.methodFamily===track&&Number.isFinite(Date.parse(r.answeredAt))&&typeof r.pickedCorrect==='boolean').sort((a,b)=>Date.parse(a.answeredAt)-Date.parse(b.answeredAt)||String(a.guidedAttemptId).localeCompare(String(b.guidedAttemptId)));
 for(const r of ordered){if(state.done||r.learningStage!==state.next||!r.originalItemId||state.used.has(r.originalItemId))continue;state.used.add(r.originalItemId);if(r.pickedCorrect){state.wrong=0;if(state.next===5)state.done=true;else state.next++;}else if(++state.wrong>=2){state.next=Math.max(1,state.next-1);state.wrong=0;}}
 return state;
}
function veGuidedNext(track,records){const state=veGuidedState(records,track.id);return {state,item:state.done?null:track.items.find(q=>q.learningStage===state.next&&!state.used.has(q.id))||null};}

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
      const subject=pool?.[0]?.subject,tracks=veGuidedBank().filter(t=>t.subject===subject),unique=[],ids=new Set(),prompts=new Set();
      for(const item of [...(pool||[]),...tracks.flatMap(t=>t.items.filter(q=>q.learningStage<=2))]){
        if(!item?.id||!item?.question||!String(item.answer??'').trim())continue;
        const id=String(item.originalItemId||item.id).split('__')[0],prompt=veMasteryIdentity(item,id);
        if(ids.has(id)||prompts.has(prompt))continue;ids.add(id);prompts.add(prompt);unique.push(item);
      }
      const mastery=veMasteryStates(user),history=Object.values(user?.dailyAnswers||{}),seen=new Set(history.map(a=>a.originalItemId)),used=new Set();
      const quota=veQuizQuota(mode,total),blocks=[];
      for(const t of tracks){
        if(quota.solving-blocks.length<5)break;
        const block=[];
        for(let stage=1;stage<=5;stage++){
          const options=t.items.filter(q=>q.learningStage===stage&&!used.has(q.id));
          const fresh=options.filter(q=>!seen.has(q.id)),q=pickRandomItems(fresh.length?fresh:options,1)[0];
          if(q)block.push({...q,veAdaptiveTrack:t.id,veAdaptiveBlock:t.id+'-block'});
        }
        if(block.length===5){blocks.push(...block);for(const q of block)used.add(q.id);}
      }
      function select(kind,count){
        const groups=new Map();
        for(const q of unique.filter(q=>!used.has(q.id)&&classifyExerciseItem(q)===kind)){const key=veMasteryTopic(q),st=mastery.get(key)||{level:0,missed:0,attempts:0};if(!groups.has(key))groups.set(key,{st,used:0,items:[]});groups.get(key).items.push({q,priority:(seen.has(q.id)?100:0)+(veMasteryDifficulty(q)>st.level?20:0)+Math.random()});}
        const gs=[...groups.values()],picked=[],families=new Set();
        while(picked.length<count){
          const avail=gs.flatMap(g=>g.items.map(x=>({g,x})));if(!avail.length)break;
          const unseen=avail.filter(({x})=>!seen.has(x.q.id)),eligible=unseen.length?unseen:avail;
          const freshFamily=eligible.filter(({x})=>!families.has(x.q.methodFamily||x.q.id));
          const options=freshFamily.length?freshFamily:eligible;
          options.sort((a,b)=>a.x.priority-b.x.priority+(a.g.used-b.g.used)*2);
          const {g,x}=options[0];g.items.splice(g.items.indexOf(x),1);g.used++;
          const q=x.q;families.add(q.methodFamily||q.id);used.add(q.id);picked.push(q);
        }return picked;
      }
      const solving=select('SOLVING',quota.solving-blocks.length),theory=select('THEORY',quota.theory);
      return {items:[...blocks,...pickRandomItems([...solving,...theory],total-blocks.length)],solvingCount:solving.length+blocks.length,theoryCount:theory.length,short:total-solving.length-theory.length-blocks.length};
    }
    function veAdaptNextQuizSlot(user,itemId,correct){
      const items=user.dailyItems||[],idx=items.findIndex(q=>q.id===itemId),q=items[idx],next=items[idx+1];
      if(!q?.veAdaptiveBlock||next?.veAdaptiveBlock!==q.veAdaptiveBlock||user.dailyAnswers?.[next.id])return;
      const prev=items[idx-1],previousWrong=prev?.veAdaptiveBlock===q.veAdaptiveBlock&&user.dailyAnswers?.[prev.id]?.pickedCorrect===false;
      const stage=correct?Math.min(5,q.learningStage+1):Math.max(1,q.learningStage-(previousWrong?1:0));
      if(next.learningStage===stage)return;
      const track=veGuidedBank().find(t=>t.id===q.veAdaptiveTrack);if(!track)return;
      const used=new Set(items.map(x=>x.originalItemId||x.id));const candidate=track.items.find(x=>x.learningStage===stage&&!used.has(x.id));
      if(!candidate)return;
      items[idx+1]={...candidate,id:next.id,originalItemId:candidate.id,exerciseQuizMode:next.exerciseQuizMode,exerciseQuizQuota:next.exerciseQuizQuota,quizLockVersion:1,masteryVersion:1,masteryDifficulty:veMasteryDifficulty(candidate),veAdaptiveTrack:q.veAdaptiveTrack,veAdaptiveBlock:q.veAdaptiveBlock};
      delete exerciseSessionChoicesCache[next.id];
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
      if(veQuizLocked(user)){activeExerciseSubject=normalizeSubject(user.dailyItems[0].subject);user.dailySubject=activeExerciseSubject;exerciseDeckOpened=true;return user;}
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
        user.dailyItems = picked.map(i => ({...i, exerciseQuizMode: mode, exerciseQuizQuota: veQuizQuota(mode), quizLockVersion:1, masteryVersion: 1, masteryDifficulty: veMasteryDifficulty(i), originalItemId: i.originalItemId || i.id, id: `${i.originalItemId || i.id}__${Date.now()}_${Math.random().toString(36).slice(2,8)}`}));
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

      const firstUnanswered=(activeUser.dailyItems||[]).find(q=>typeof activeUser.dailyAnswers?.[q.id]?.pickedCorrect!=='boolean');
      if(firstUnanswered?.id!==itemId)return;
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
      const isTheory = classifyExerciseItem(item)==='THEORY';

      activeUser.dailyAnswers = activeUser.dailyAnswers || {};
      activeUser.dailyAnswers[itemId] = {
        chosenText,
        pickedCorrect,
        masteryVersion: 1,
        masteryDifficulty: veMasteryDifficulty(item),
        learningStage:item?.learningStage||null,methodFamily:item?.methodFamily||null,
        answeredAt: new Date().toISOString(),
        originalItemId: item?.originalItemId || item?.id || itemId,
        question: String(item?.question || '').slice(0,12000),
        correctAnswer: String(item?.answer || '').slice(0,2000),
        subject: subj,
        itemType: isTheory ? 'THEORY' : 'FORMULA',
        topic: item?.topic || `[${subj === 'EE' ? 'EE Prof' : subj} • General Review]`
      };
      veAdaptNextQuizSlot(activeUser,itemId,pickedCorrect);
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
        if (targetCount > 0 && validIds.every(id=>typeof stored.dailyAnswers?.[id]?.pickedCorrect==='boolean')) {
          for(const id of validIds){stored.dailyAnswers[id].evaluatedSet=true;stored.dailyAnswers[id].practiceSetSize=targetCount;stored.dailyAnswers[id].fullPracticeSet=targetCount===50;}
          syncRatingDisplay(stored);
          showToast(targetCount+'-item practice set complete. Check Analytics for your results.');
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
      const note=document.getElementById('ve-quiz-eval-note');if(note)note.textContent=validIds.length&&done===total?'Practice results saved · '+total+' items'+(total<50?' (short set)':''):'Finish the active set to unlock subject and mode selection.';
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

      const firstUnansweredIdx=dailyItems.findIndex(q=>typeof savedAnswers[q.id]?.pickedCorrect!=='boolean');
      dailyItems.forEach((item, idx) => {
        if(firstUnansweredIdx>=0&&idx>firstUnansweredIdx)return;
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
              ${item.veAdaptiveBlock?`<span class="text-[9px] text-amber-300">Stage ${item.learningStage}/5 · ${escapeHtml(VE_STAGE_NAMES[item.learningStage-1])}</span>`:''}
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

    // Backend owns model fallback; avoid duplicate paid requests.
    async function callSolveApi(payload) {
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

    async function handleImageScanAndSolve(event) {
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
      const owner=currentAuthUser?.id;if(!owner)return null;
      const key=veHybridKey(question),cache=veHybridStore('cache',owner)||[];
      const existing=Array.isArray(cache)?cache.find(x=>x.key===key):null;
      // Recalculate on reuse to reject corrupted, stale or edited stored answers.
      const result=veHybridSolve(question,vaultData);if(!result)return null;
      if(existing&&existing.answer===result.answer){result.cacheHit=true;veHybridStat('cacheHits');}
      else {const next=[{key,answer:result.answer},...(Array.isArray(cache)?cache.filter(x=>x.key!==key):[])].slice(0,100);veHybridStore('cache',owner,next);}
      veHybridStat(source==='photo'?'localPhoto':'localTyped');return result;
    }

    async function solveCurrentText() {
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
      const { data, error } = await supabaseClient.auth.signInWithPassword({
        email,
        password
      });

      if (error || !data.user) {
        if (btn) btn.disabled = false;
        showAuthError(error?.message || 'Invalid email or password.');
        return;
      }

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
    function veEngAccessUI(){const ok=veCanUseEngineering(),tile=document.getElementById('ve-eng-tile'),label=document.getElementById('ve-eng-access');if(tile)tile.disabled=!ok;if(label)label.textContent=ok?'Beta / Owner':'🔒 Beta access';if(!ok){const panel=document.getElementById('ve-vault-engineering');if(panel&&!panel.classList.contains('hidden'))veVaultView('MENU');document.getElementById('ve-eng-fields')?.replaceChildren();const answer=document.getElementById('ve-eng-answer');if(answer)answer.textContent='';const extra=document.getElementById('ve-eng-power');if(extra){extra.hidden=true;extra.replaceChildren();}}}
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
      if(['owner','beta','regular'].includes(veAccountRole)){const ownerMockSwitch=document.getElementById('ve-owner-mock-switch');if(ownerMockSwitch)ownerMockSwitch.hidden=false;window.veShowBoardPilot?.();}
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
      if(updateRoute){const path=tabName==='quiz'?'/quiz.html':tabName==='mock'?'/mock-exam.html':'/';if(location.pathname!==path)history.pushState(null,'',path);}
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
  