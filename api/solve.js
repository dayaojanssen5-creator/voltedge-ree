<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>VOLTEDGE REE | Auto-Solve &amp; Study Guide</title>
  <script src="https://cdn.tailwindcss.com"></script>

  <script>
    window.MathJax = {
      tex: {
        inlineMath: [['\\(', '\\)'], ['$', '$']],
        displayMath: [['$$', '$$'], ['\\[', '\\]']]
      },
      svg: { fontCache: 'global' }
    };
  </script>
  <script id="MathJax-script" async src="https://cdn.jsdelivr.net/npm/mathjax@3/es5/tex-svg.js"></script>
  <script src="https://cdn.jsdelivr.net/npm/tesseract.js@5/dist/tesseract.min.js"></script>

  <link rel="preconnect" href="https://fonts.googleapis.com">
  <link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
  <link href="https://fonts.googleapis.com/css2?family=Inter:wght@400;500;600;700&family=JetBrains+Mono:wght@500;700&family=Montserrat:wght@700;800;900&display=swap" rel="stylesheet">
  <style>
    :root {
      --navy-deep: #0A192F;
      --navy-card: #112240;
      --navy-border: #1E3A5F;
      --electric-amber: #FFB703;
      --slate-light: #CCD6F6;
    }

    body {
      font-family: 'Inter', sans-serif;
      background-color: #050C17;
      background-image:
        radial-gradient(circle at 20% 20%, rgba(255, 183, 3, 0.08) 0%, transparent 45%),
        radial-gradient(circle at 80% 80%, rgba(17, 34, 64, 0.9) 0%, transparent 50%);
      color: var(--slate-light);
      min-height: 100vh;
      margin: 0;
    }

    h1, h2, h3, .font-heading { font-family: 'Montserrat', sans-serif; }
    .font-mono-code { font-family: 'JetBrains Mono', monospace; }

    .pcb-pattern {
      background-image: url("data:image/svg+xml,%3Csvg width='120' height='120' viewBox='0 0 120 120' xmlns='http://www.w3.org/2000/svg'%3E%3Cg fill='none' stroke='%23FFB703' stroke-opacity='0.06' stroke-width='1.2'%3E%3Cpath d='M10 10h30l10 10h40M10 60h20l15-15h35l10 10h20M20 110V80l15-15V30M90 10v30l-15 15v45'/%3E%3Ccircle cx='10' cy='10' r='2.5' fill='%23FFB703' fill-opacity='0.08'/%3E%3Ccircle cx='90' cy='20' r='2.5' fill='%23FFB703' fill-opacity='0.08'/%3E%3Ccircle cx='35' cy='30' r='2.5' fill='%23FFB703' fill-opacity='0.08'/%3E%3Ccircle cx='75' cy='100' r='2.5' fill='%23FFB703' fill-opacity='0.08'/%3E%3C/g%3E%3C/svg%3E");
    }

    .web-scroll::-webkit-scrollbar { width: 6px; }
    .web-scroll::-webkit-scrollbar-track { background: transparent; }
    .web-scroll::-webkit-scrollbar-thumb { background: rgba(255, 183, 3, 0.25); border-radius: 9999px; }

    .math-sheet-box {
      background: #F8FAFC;
      color: #0F172A;
      border-radius: 10px;
      padding: 10px 12px;
      overflow-x: auto;
      border-left: 3px solid #FFB703;
    }

    @keyframes fadeSlideUp {
      from { opacity: 0; transform: translateY(8px); }
      to { opacity: 1; transform: translateY(0); }
    }
    .animate-view { animation: fadeSlideUp 0.22s ease-out forwards; }
    .nav-btn.active { color: var(--electric-amber); }
  </style>
</head>
<body class="pcb-pattern">

  <div class="w-full min-h-screen bg-[#0A192F]/95 flex flex-col justify-between relative">

    <!-- AUTH SCREEN -->
    <div id="auth-screen" class="flex-1 overflow-y-auto web-scroll px-5 py-8 flex flex-col items-center justify-center">
      <div class="w-full max-w-md space-y-5">
        <div class="text-center">
          <div class="w-14 h-14 mx-auto rounded-2xl bg-gradient-to-br from-amber-400 to-orange-500 flex items-center justify-center text-slate-950 shadow-xl mb-2.5">
            <svg class="w-8 h-8" fill="currentColor" viewBox="0 0 24 24"><path d="M13 2L3 14h9l-1 8 10-12h-9l1-8z"/></svg>
          </div>
          <h1 class="text-2xl font-black tracking-tight text-white">VOLT<span class="text-amber-400">EDGE</span> REE</h1>
          <p class="text-xs text-slate-400 mt-1">Snap any problem to see formulas, calculator keys &amp; steps</p>
        </div>

        <div class="bg-[#112240] border border-[#1E3A5F] rounded-2xl p-4 shadow-2xl">
          <div class="grid grid-cols-2 gap-1 bg-[#0A192F] p-1 rounded-xl border border-[#1E3A5F] mb-3.5">
            <button type="button" id="auth-tab-login" onclick="switchAuthMode('login')" class="py-1.5 rounded-lg text-xs font-bold bg-amber-400 text-slate-950 transition">Email Sign In</button>
            <button type="button" id="auth-tab-register" onclick="switchAuthMode('register')" class="py-1.5 rounded-lg text-xs font-bold text-slate-400 hover:text-white transition">New Account</button>
          </div>

          <div id="auth-error" class="hidden mb-3 px-3 py-2 rounded-xl bg-rose-500/15 border border-rose-500/40 text-rose-300 text-[11px] font-medium"></div>

          <form id="login-form" onsubmit="handleEmailLogin(event)" class="space-y-3">
            <div>
              <label class="block text-[11px] font-semibold text-slate-300 uppercase tracking-wider mb-1">Email Address</label>
              <input id="login-email" type="email" required value="janssen@voltedge.ph"
                class="w-full bg-[#0A192F] border border-[#1E3A5F] rounded-xl px-3 py-2 text-xs text-white focus:outline-none focus:border-amber-400" />
            </div>
            <div>
              <label class="block text-[11px] font-semibold text-slate-300 uppercase tracking-wider mb-1">Password</label>
              <input id="login-pass" type="password" required value="futureREE2026"
                class="w-full bg-[#0A192F] border border-[#1E3A5F] rounded-xl px-3 py-2 text-xs text-white focus:outline-none focus:border-amber-400" />
            </div>
            <button type="submit" class="w-full py-2.5 rounded-xl bg-gradient-to-r from-amber-400 to-orange-500 hover:from-amber-300 hover:to-orange-400 text-slate-950 font-heading font-extrabold text-xs tracking-wide uppercase shadow-lg transition">
              Enter Study Portal →
            </button>
          </form>

          <form id="register-form" onsubmit="handleEmailRegister(event)" class="space-y-2.5 hidden">
            <div>
              <label class="block text-[10px] font-semibold text-slate-300 uppercase tracking-wider mb-1">Full Name</label>
              <input id="reg-name" type="text" required placeholder="e.g., Enzo Cruz"
                class="w-full bg-[#0A192F] border border-[#1E3A5F] rounded-xl px-3 py-2 text-xs text-white" />
            </div>
            <div>
              <label class="block text-[10px] font-semibold text-slate-300 uppercase tracking-wider mb-1">Email Address</label>
              <input id="reg-email" type="email" required placeholder="student@email.com"
                class="w-full bg-[#0A192F] border border-[#1E3A5F] rounded-xl px-3 py-2 text-xs text-white" />
            </div>
            <div class="grid grid-cols-2 gap-2">
              <div>
                <label class="block text-[10px] font-semibold text-slate-300 uppercase tracking-wider mb-1">Password</label>
                <input id="reg-pass" type="password" required minlength="6" placeholder="Min 6 chars"
                  class="w-full bg-[#0A192F] border border-[#1E3A5F] rounded-xl px-3 py-2 text-xs text-white" />
              </div>
              <div>
                <label class="block text-[10px] font-semibold text-slate-300 uppercase tracking-wider mb-1">Target Exam</label>
                <select id="reg-batch" class="w-full bg-[#0A192F] border border-[#1E3A5F] rounded-xl px-2 py-2 text-xs text-white">
                  <option value="April 2027 REE">Apr 26–27, 2027 REE</option>
                  <option value="September 2027 REE">Sep 3–4, 2027 REE</option>
                </select>
              </div>
            </div>
            <div>
              <label class="block text-[10px] font-semibold text-slate-300 uppercase tracking-wider mb-1">School / University</label>
              <input id="reg-school" type="text" required placeholder="e.g., Central Colleges of the Philippines"
                class="w-full bg-[#0A192F] border border-[#1E3A5F] rounded-xl px-3 py-2 text-xs text-white" />
            </div>
            <button type="submit" class="w-full py-2.5 rounded-xl bg-amber-400 hover:bg-amber-300 text-slate-950 font-heading font-extrabold text-xs tracking-wide uppercase shadow-lg transition">
              Create Account
            </button>
          </form>

          <div class="mt-3.5 pt-3 border-t border-[#1E3A5F]">
            <div class="flex items-center justify-between mb-1.5">
              <span class="text-[10px] font-bold uppercase tracking-wider text-slate-400">Quick Demo Accounts</span>
              <span id="account-count-badge" class="text-[10px] font-mono-code text-amber-400">2 users</span>
            </div>
            <div id="saved-accounts-list" class="flex flex-wrap gap-1.5 max-h-16 overflow-y-auto web-scroll"></div>
          </div>
        </div>
      </div>
    </div>

    <!-- MAIN APP SHELL -->
    <div id="main-app-shell" class="hidden flex-1 flex flex-col">

      <!-- Clean Header -->
      <header class="px-5 py-3.5 border-b border-[#1E3A5F]/80 bg-[#0A192F]/95 backdrop-blur-md shrink-0">
        <div class="max-w-3xl mx-auto flex items-center justify-between">
          <div class="flex items-center gap-2.5 min-w-0">
            <div class="w-9 h-9 rounded-xl bg-gradient-to-br from-amber-400 to-orange-500 flex items-center justify-center text-slate-950 font-black shadow-lg shadow-amber-500/20 shrink-0">
              <svg class="w-5 h-5" fill="currentColor" viewBox="0 0 24 24"><path d="M13 2L3 14h9l-1 8 10-12h-9l1-8z"/></svg>
            </div>
            <div class="min-w-0">
              <div class="flex items-center gap-1.5">
                <span class="font-heading font-extrabold text-sm tracking-wider text-white">VOLT<span class="text-amber-400">EDGE</span></span>
                <span class="text-[9px] font-bold uppercase px-1.5 py-0.5 rounded bg-amber-400/15 text-amber-400 border border-amber-400/30">REE</span>
              </div>
              <p id="header-welcome" class="text-[11px] text-slate-400 truncate">Welcome back, <span class="text-slate-200 font-medium">Future Engr. Janssen</span></p>
            </div>
          </div>
          <div class="flex items-center gap-1.5 shrink-0">
            <div class="flex items-center gap-1 bg-[#112240] border border-[#1E3A5F] px-2.5 py-1 rounded-full">
              <span class="text-xs">⚡</span>
              <span id="header-streak" class="text-xs font-bold text-amber-400">14d</span>
            </div>
            <button onclick="handleLogout()" title="Log Out" class="p-1.5 rounded-full bg-[#112240] border border-[#1E3A5F] text-slate-400 hover:text-rose-400 hover:border-rose-500/40 transition">
              <svg class="w-3.5 h-3.5" fill="none" stroke="currentColor" stroke-width="2.2" viewBox="0 0 24 24">
                <path stroke-linecap="round" stroke-linejoin="round" d="M17 16l4-4m0 0l-4-4m4 4H7m6 4v1a3 3 0 01-3 3H6a3 3 0 01-3-3V7a3 3 0 013-3h4a3 3 0 013 3v1"/>
              </svg>
            </button>
          </div>
        </div>
      </header>

      <!-- Scrollable Main Content -->
      <main id="screen-container" class="flex-1 overflow-y-auto web-scroll px-5 py-4">
        <div class="max-w-3xl mx-auto space-y-4">

          <!-- TAB 1: HOME -->
          <section id="tab-home" class="hidden space-y-4 animate-view">
            <div class="relative overflow-hidden rounded-2xl bg-gradient-to-br from-[#112240] via-[#162C52] to-[#0D1E3A] border border-amber-400/30 p-4 shadow-lg">
              <div class="flex items-center justify-between gap-2 mb-2">
                <div>
                  <span id="batch-badge" class="text-[10px] font-bold uppercase tracking-widest text-amber-400">PRC APRIL 26–27, 2027 REE EXAM</span>
                  <p id="filing-info" class="text-[10px] text-slate-400 mt-0.5">LERIS Filing: Jan 26 – Mar 29, 2027 • Day 1 Starts 8:00 AM PHT</p>
                </div>
                <select id="exam-schedule-select" onchange="updateTargetExam()" class="bg-[#0A192F] border border-[#1E3A5F] rounded-lg px-2 py-1 text-[10px] font-bold text-amber-300 focus:outline-none">
                  <option value="2027-04-26T08:00:00+08:00">Apr 26, 2027</option>
                  <option value="2027-09-03T08:00:00+08:00">Sep 3, 2027</option>
                </select>
              </div>
              <div class="grid grid-cols-4 gap-2 text-center my-2">
                <div class="bg-[#0A192F]/80 rounded-xl py-2.5 border border-[#1E3A5F]">
                  <div id="cd-days" class="font-mono-code text-xl font-bold text-white">--</div>
                  <div class="text-[9px] uppercase text-slate-400">Days</div>
                </div>
                <div class="bg-[#0A192F]/80 rounded-xl py-2.5 border border-[#1E3A5F]">
                  <div id="cd-hours" class="font-mono-code text-xl font-bold text-white">--</div>
                  <div class="text-[9px] uppercase text-slate-400">Hrs</div>
                </div>
                <div class="bg-[#0A192F]/80 rounded-xl py-2.5 border border-[#1E3A5F]">
                  <div id="cd-mins" class="font-mono-code text-xl font-bold text-white">--</div>
                  <div class="text-[9px] uppercase text-slate-400">Min</div>
                </div>
                <div class="bg-[#0A192F]/80 rounded-xl py-2.5 border border-amber-400/40">
                  <div id="cd-secs" class="font-mono-code text-xl font-bold text-amber-400">--</div>
                  <div class="text-[9px] uppercase text-amber-400/80">Sec</div>
                </div>
              </div>
            </div>

            <div class="rounded-2xl bg-gradient-to-r from-amber-400 to-orange-500 p-4 text-slate-950 shadow-lg space-y-2.5">
              <div>
                <span class="text-[10px] font-extrabold uppercase tracking-wider bg-slate-950/15 px-2 py-0.5 rounded">AI Student Mentor</span>
                <h2 class="font-heading font-extrabold text-base mt-1">Auto-Solve, Calculator Keys &amp; Keypoints</h2>
                <p id="home-guide-status" class="text-xs font-medium text-slate-900/80">Snap any question to get formulas, calculator setup &amp; steps</p>
              </div>
              <div class="grid grid-cols-2 gap-2 pt-0.5">
                <button onclick="openScannerDirectly()" class="bg-slate-950 text-amber-400 hover:bg-slate-900 font-bold text-xs py-2.5 px-3 rounded-xl shadow transition flex items-center justify-center gap-1.5">
                  <span>📷 Scan Problem</span>
                </button>
                <button onclick="switchTab('guide'); setGuideSubView('solutions');" class="bg-white/90 text-slate-950 hover:bg-white font-bold text-xs py-2.5 px-3 rounded-xl shadow transition">
                  Worked Guides →
                </button>
              </div>
            </div>

            <div>
              <div class="flex items-center justify-between mb-2.5">
                <h3 class="font-heading font-bold text-xs uppercase tracking-wider text-slate-300">PRC Syllabus Weights</h3>
                <span id="home-avg-badge" class="text-xs font-mono-code text-amber-400 font-bold">74.0% Weighted</span>
              </div>
              <div class="space-y-2.5">
                <div class="bg-[#112240] border border-[#1E3A5F] rounded-xl p-3.5">
                  <div class="flex justify-between items-center mb-1.5">
                    <div>
                      <span class="text-xs font-bold text-white">Mathematics</span>
                      <span class="ml-1.5 text-[10px] font-mono-code text-amber-400 bg-amber-400/10 px-1.5 py-0.5 rounded">25%</span>
                    </div>
                    <span id="math-pct-label" class="text-xs font-mono-code font-bold text-slate-200">82%</span>
                  </div>
                  <div class="w-full h-2 bg-[#0A192F] rounded-full overflow-hidden">
                    <div id="math-pct-bar" class="h-full bg-amber-400 rounded-full" style="width: 82%"></div>
                  </div>
                </div>
                <div class="bg-[#112240] border border-[#1E3A5F] rounded-xl p-3.5">
                  <div class="flex justify-between items-center mb-1.5">
                    <div>
                      <span class="text-xs font-bold text-white">ESAS</span>
                      <span class="ml-1.5 text-[10px] font-mono-code text-sky-400 bg-sky-400/10 px-1.5 py-0.5 rounded">30%</span>
                    </div>
                    <span id="esas-pct-label" class="text-xs font-mono-code font-bold text-slate-200">71%</span>
                  </div>
                  <div class="w-full h-2 bg-[#0A192F] rounded-full overflow-hidden">
                    <div id="esas-pct-bar" class="h-full bg-sky-400 rounded-full" style="width: 71%"></div>
                  </div>
                </div>
                <div class="bg-[#112240] border border-[#1E3A5F] rounded-xl p-3.5">
                  <div class="flex justify-between items-center mb-1.5">
                    <div>
                      <span class="text-xs font-bold text-white">EE Professional Subjects</span>
                      <span class="ml-1.5 text-[10px] font-mono-code text-emerald-400 bg-emerald-400/10 px-1.5 py-0.5 rounded">45%</span>
                    </div>
                    <span id="ee-pct-label" class="text-xs font-mono-code font-bold text-slate-200">69%</span>
                  </div>
                  <div class="w-full h-2 bg-[#0A192F] rounded-full overflow-hidden">
                    <div id="ee-pct-bar" class="h-full bg-emerald-400 rounded-full" style="width: 69%"></div>
                  </div>
                </div>
              </div>
            </div>
          </section>

          <!-- TAB 2: SCAN & AUTO-SOLVE -->
          <section id="tab-guide" class="space-y-3.5 animate-view">
            <div class="bg-[#112240] border border-[#1E3A5F] rounded-2xl p-3.5 flex items-center justify-between gap-3">
              <div>
                <h2 class="font-heading font-extrabold text-base text-white">Auto-Solve &amp; Study Guide</h2>
                <p class="text-xs text-slate-400">Scan a photo — automatically shows keypoints, formula, calculator keys &amp; steps</p>
              </div>
              <div class="bg-[#0A192F] border border-[#1E3A5F] rounded-xl px-3 py-1.5 text-center shrink-0">
                <div id="guide-count-label" class="font-mono-code text-sm font-bold text-amber-400">3</div>
                <div class="text-[10px] text-slate-400">Saved</div>
              </div>
            </div>

            <div class="grid grid-cols-2 gap-1.5 bg-[#112240] p-1 rounded-xl border border-[#1E3A5F]">
              <button type="button" id="guide-btn-scan" onclick="setGuideSubView('scan')" class="py-2 rounded-lg text-xs font-bold bg-amber-400 text-slate-950 transition flex items-center justify-center gap-1.5">
                <span>📷 Scan &amp; Auto-Solve</span>
              </button>
              <button type="button" id="guide-btn-solutions" onclick="setGuideSubView('solutions')" class="py-2 rounded-lg text-xs font-bold text-slate-300 hover:text-white transition">
                Worked Guides (<span id="tab-count-badge">3</span>)
              </button>
            </div>

            <!-- SUB-VIEW A: SCANNER + AUTOMATIC 4-PART BREAKDOWN -->
            <div id="guide-scan-panel" class="space-y-3.5">
              <div class="bg-[#112240] border border-[#1E3A5F] rounded-2xl p-4 space-y-3">
                <div class="flex items-start gap-2.5">
                  <span class="w-7 h-7 rounded-lg bg-emerald-500/15 border border-emerald-500/30 text-emerald-400 flex items-center justify-center shrink-0 mt-0.5">
                    <svg class="w-4 h-4" fill="none" stroke="currentColor" stroke-width="2" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" d="M3 9a2 2 0 012-2h.93a2 2 0 001.664-.89l.812-1.22A2 2 0 0110.07 4h3.86a2 2 0 011.664.89l.812 1.22A2 2 0 0018.07 7H19a2 2 0 012 2v9a2 2 0 01-2 2H5a2 2 0 01-2-2V9z"/><path stroke-linecap="round" stroke-linejoin="round" d="M15 13a3 3 0 11-6 0 3 3 0 016 0z"/></svg>
                  </span>
                  <div>
                    <h3 class="font-heading font-bold text-sm text-white">Scan Question Photo</h3>
                    <p class="text-xs text-slate-400">Automatically finds the formula, calculator input, keypoints &amp; solution</p>
                  </div>
                </div>

                <input id="ocr-camera-input" type="file" accept="image/*" capture="environment" onchange="handleImageScanAndSolve(event)" class="hidden" />
                <input id="ocr-gallery-input" type="file" accept="image/*" onchange="handleImageScanAndSolve(event)" class="hidden" />

                <div class="grid grid-cols-2 gap-2.5">
                  <button type="button" onclick="document.getElementById('ocr-camera-input').click()"
                    class="py-2.5 px-3 rounded-xl bg-amber-400 hover:bg-amber-300 text-slate-950 font-bold text-xs transition flex items-center justify-center gap-1.5">
                    <span>📷 Take Photo</span>
                  </button>
                  <button type="button" onclick="document.getElementById('ocr-gallery-input').click()"
                    class="py-2.5 px-3 rounded-xl bg-[#0A192F] hover:bg-[#162C52] border border-[#1E3A5F] text-amber-300 font-bold text-xs transition flex items-center justify-center gap-1.5">
                    <span>🖼️ Upload Photo</span>
                  </button>
                </div>

                <div id="ocr-status-box" class="bg-[#0A192F] border border-[#1E3A5F] rounded-xl p-3 space-y-2">
                  <img id="ocr-preview-img" src="" alt="Scanned problem preview" class="hidden w-full max-h-44 object-contain rounded-lg border border-[#1E3A5F]" />
                  <div id="ocr-placeholder-note" class="text-center py-2 text-[11px] text-slate-400">
                    Tap <span class="text-amber-400 font-semibold">Take Photo</span> or <span class="text-amber-300 font-semibold">Upload Photo</span> — or type a question below
                  </div>
                  <div class="flex items-center justify-between text-[11px]">
                    <span id="ocr-status-text" class="text-amber-400 font-semibold">Ready to scan &amp; solve</span>
                    <span id="ocr-pct-text" class="font-mono-code text-slate-300">0%</span>
                  </div>
                  <div class="w-full h-1.5 bg-[#112240] rounded-full overflow-hidden">
                    <div id="ocr-progress-bar" class="h-full bg-amber-400 transition-all duration-200" style="width: 0%"></div>
                  </div>
                </div>
              </div>

              <div class="bg-[#112240] border border-[#1E3A5F] rounded-2xl p-4 space-y-3">
                <div class="flex items-center justify-between gap-2">
                  <h3 class="font-heading font-bold text-xs uppercase tracking-wider text-amber-400">PROBLEM &amp; AUTO-SOLUTION</h3>
                  <button type="button" onclick="solveCurrentText()"
                    class="px-3 py-1.5 rounded-lg bg-emerald-500/20 hover:bg-emerald-500/30 border border-emerald-500/40 text-emerald-300 font-bold text-xs transition">
                    ⚡ Solve Text Now
                  </button>
                </div>

                <div>
                  <label class="block text-[11px] text-slate-300 mb-1">Question (Scanned from photo or typed)</label>
                  <textarea id="new-item-prompt" rows="3" placeholder="Snap a photo above or paste any REE / ESAS / Math question here..."
                    class="w-full bg-[#0A192F] border border-[#1E3A5F] rounded-xl px-3 py-2 text-xs text-white placeholder-slate-500 focus:outline-none focus:border-amber-400"></textarea>
                </div>

                <div id="auto-result-card" class="hidden space-y-3 pt-2 border-t border-[#1E3A5F]">
                  <div class="flex items-center justify-between gap-2 flex-wrap">
                    <span id="res-subject-badge" class="text-[10px] font-bold uppercase px-2.5 py-0.5 rounded bg-emerald-500/15 text-emerald-400 border border-emerald-500/30">EE</span>
                    <span id="res-final-answer" class="text-xs font-mono-code font-bold text-amber-400"></span>
                  </div>

                  <div class="bg-[#0A192F] border border-sky-400/30 rounded-xl p-3 space-y-1">
                    <div class="text-[10px] font-heading font-bold uppercase tracking-wider text-sky-400">1. Keypoints &amp; Given Clues</div>
                    <div id="res-keypoints" class="text-xs text-slate-200 leading-relaxed"></div>
                  </div>

                  <div class="bg-[#0A192F] border border-amber-400/30 rounded-xl p-3 space-y-1.5">
                    <div class="text-[10px] font-heading font-bold uppercase tracking-wider text-amber-400">2. Formula Used</div>
                    <div id="res-formula" class="math-sheet-box text-xs"></div>
                  </div>

                  <div class="bg-[#0A192F] border border-purple-400/30 rounded-xl p-3 space-y-1">
                    <div class="text-[10px] font-heading font-bold uppercase tracking-wider text-purple-300">3. How to Input in Scientific Calculator</div>
                    <div id="res-calculator" class="text-xs font-mono-code text-slate-200 leading-relaxed"></div>
                  </div>

                  <div class="bg-[#0A192F] border border-emerald-400/30 rounded-xl p-3 space-y-1.5">
                    <div class="text-[10px] font-heading font-bold uppercase tracking-wider text-emerald-400">4. Step-by-Step Solution</div>
                    <div id="res-steps" class="math-sheet-box text-xs"></div>
                  </div>

                  <button type="button" onclick="saveCurrentAutoSolution()"
                    class="w-full py-2.5 rounded-xl bg-amber-400 hover:bg-amber-300 text-slate-950 font-heading font-extrabold text-xs uppercase transition">
                    Save to Worked Guides
                  </button>
                </div>
              </div>
            </div>

            <!-- SUB-VIEW B: WORKED GUIDES LIST -->
            <div id="guide-solutions-panel" class="hidden space-y-3">
              <div class="flex gap-1.5 overflow-x-auto pb-1">
                <button onclick="setGuideFilter('ALL')" class="guide-filter-btn px-2.5 py-1 rounded-lg text-[10px] font-bold bg-amber-400 text-slate-950 shrink-0">All</button>
                <button onclick="setGuideFilter('EE')" class="guide-filter-btn px-2.5 py-1 rounded-lg text-[10px] font-bold bg-[#112240] text-slate-300 border border-[#1E3A5F] shrink-0">EE Prof</button>
                <button onclick="setGuideFilter('ESAS')" class="guide-filter-btn px-2.5 py-1 rounded-lg text-[10px] font-bold bg-[#112240] text-slate-300 border border-[#1E3A5F] shrink-0">ESAS</button>
                <button onclick="setGuideFilter('MATH')" class="guide-filter-btn px-2.5 py-1 rounded-lg text-[10px] font-bold bg-[#112240] text-slate-300 border border-[#1E3A5F] shrink-0">Math</button>
              </div>
              <div id="worked-solutions-list" class="space-y-3"></div>
            </div>
          </section>

          <!-- TAB 3: FORMULA VAULT -->
          <section id="tab-vault" class="hidden space-y-3.5 animate-view">
            <div class="flex items-center justify-between">
              <div>
                <h2 class="font-heading font-extrabold text-base text-white">Complete REE Formula Vault</h2>
                <p class="text-xs text-slate-400">Formulas, calculator input tricks &amp; board exam keypoints</p>
              </div>
              <span id="vault-count-badge" class="text-[10px] font-mono-code px-2 py-1 rounded bg-amber-400/15 text-amber-400 border border-amber-400/30 font-bold">18 Formulas</span>
            </div>

            <div class="relative">
              <input id="vault-search" type="text" oninput="filterVault()" placeholder="Search ohm, transformer, synchronous, per-unit, laplace, PEC, thermo..."
                class="w-full bg-[#112240] border border-[#1E3A5F] rounded-xl pl-9 pr-3 py-2.5 text-xs text-white placeholder-slate-400 focus:outline-none focus:border-amber-400" />
              <svg class="w-4 h-4 text-slate-400 absolute left-3 top-3" fill="none" stroke="currentColor" stroke-width="2" viewBox="0 0 24 24">
                <path stroke-linecap="round" stroke-linejoin="round" d="M21 21l-4.35-4.35M17 11A6 6 0 115 11a6 6 0 0112 0z"/>
              </svg>
            </div>

            <div class="flex gap-1.5 overflow-x-auto pb-1">
              <button onclick="setVaultCategory('ALL')" class="vault-cat-btn active px-2.5 py-1 rounded-lg text-[10px] font-bold bg-amber-400 text-slate-950 shrink-0">All</button>
              <button onclick="setVaultCategory('EE')" class="vault-cat-btn px-2.5 py-1 rounded-lg text-[10px] font-bold bg-[#112240] text-slate-300 border border-[#1E3A5F] shrink-0">EE Prof (45%)</button>
              <button onclick="setVaultCategory('ESAS')" class="vault-cat-btn px-2.5 py-1 rounded-lg text-[10px] font-bold bg-[#112240] text-slate-300 border border-[#1E3A5F] shrink-0">ESAS &amp; PEC (30%)</button>
              <button onclick="setVaultCategory('MATH')" class="vault-cat-btn px-2.5 py-1 rounded-lg text-[10px] font-bold bg-[#112240] text-slate-300 border border-[#1E3A5F] shrink-0">Math (25%)</button>
            </div>

            <div id="vault-list" class="space-y-3"></div>
          </section>

          <!-- TAB 4: ANALYTICS -->
          <section id="tab-analytics" class="hidden space-y-4 animate-view">
            <div>
              <h2 class="font-heading font-extrabold text-base text-white">Account &amp; Readiness</h2>
              <p class="text-xs text-slate-400">PRC Passing Requirement: 70% Gen. Avg (No grade less than 50%)</p>
            </div>

            <div class="bg-[#112240] border border-[#1E3A5F] rounded-2xl p-4 flex items-center justify-between">
              <div>
                <span class="text-[10px] font-bold uppercase tracking-wider text-slate-400">Projected REE Rating</span>
                <div id="projected-rating" class="font-heading font-black text-3xl text-amber-400 mt-0.5">74.0%</div>
                <span id="saved-guide-badge" class="inline-block mt-1 text-[10px] font-semibold text-emerald-400 bg-emerald-500/10 border border-emerald-500/30 px-2 py-0.5 rounded">
                  Saved Problems: 3
                </span>
              </div>
              <div class="relative w-20 h-20 flex items-center justify-center">
                <svg class="w-20 h-20 transform -rotate-90" viewBox="0 0 36 36">
                  <path class="text-[#0A192F]" stroke-width="3.5" stroke="currentColor" fill="none" d="M18 2.0845 a 15.9155 15.9155 0 0 1 0 31.831 a 15.9155 15.9155 0 0 1 0 -31.831" />
                  <path class="text-amber-400" stroke-dasharray="74.0, 100" stroke-width="3.5" stroke-linecap="round" stroke="currentColor" fill="none" d="M18 2.0845 a 15.9155 15.9155 0 0 1 0 31.831 a 15.9155 15.9155 0 0 1 0 -31.831" />
                </svg>
                <span class="absolute font-mono-code text-xs font-bold text-white">PASS</span>
              </div>
            </div>

            <div class="bg-[#112240] border border-[#1E3A5F] rounded-2xl p-4 space-y-3">
              <div class="flex items-center gap-3">
                <div id="profile-initials" class="w-11 h-11 rounded-full bg-amber-400/20 border border-amber-400 text-amber-400 font-heading font-extrabold flex items-center justify-center text-sm shrink-0">JK</div>
                <div class="min-w-0">
                  <h4 id="profile-name" class="text-xs font-bold text-white truncate">Janssen Karl</h4>
                  <p id="profile-email" class="text-[11px] font-mono-code text-amber-400 truncate">janssen@voltedge.ph</p>
                  <p id="profile-school" class="text-[10px] text-slate-400 truncate">Central Colleges of the Philippines</p>
                </div>
              </div>

              <button onclick="handleLogout()" class="w-full py-2.5 rounded-xl bg-rose-500/10 hover:bg-rose-500/20 border border-rose-500/30 text-rose-400 font-bold text-xs transition flex items-center justify-center gap-2">
                <span>Log Out / Switch Account</span>
              </button>
            </div>
          </section>

        </div>
      </main>

      <!-- Bottom Navigation Bar -->
      <nav class="bg-[#081224] border-t border-[#1E3A5F] px-3 py-2 shrink-0">
        <div class="max-w-3xl mx-auto grid grid-cols-4 gap-1">
          <button onclick="switchTab('home')" data-tab="home" class="nav-btn flex flex-col items-center justify-center py-1 text-slate-400 hover:text-amber-300 transition">
            <svg class="w-5 h-5 mb-0.5" fill="none" stroke="currentColor" stroke-width="2" viewBox="0 0 24 24">
              <path stroke-linecap="round" stroke-linejoin="round" d="M3 12l2-2m0 0l7-7 7 7M5 10v10a1 1 0 001 1h3m10-11l2 2m-2-2v10a1 1 0 01-1 1h-3m-6 0a1 1 0 001-1v-4a1 1 0 011-1h2a1 1 0 011 1v4a1 1 0 001 1m-6 0h6"/>
            </svg>
            <span class="text-[10px] font-semibold">Home</span>
          </button>

          <button onclick="switchTab('guide')" data-tab="guide" class="nav-btn active flex flex-col items-center justify-center py-1 text-slate-400 hover:text-amber-300 transition">
            <svg class="w-5 h-5 mb-0.5" fill="none" stroke="currentColor" stroke-width="2" viewBox="0 0 24 24">
              <path stroke-linecap="round" stroke-linejoin="round" d="M3 9a2 2 0 012-2h.93a2 2 0 001.664-.89l.812-1.22A2 2 0 0110.07 4h3.86a2 2 0 011.664.89l.812 1.22A2 2 0 0018.07 7H19a2 2 0 012 2v9a2 2 0 01-2 2H5a2 2 0 01-2-2V9z"/><path stroke-linecap="round" stroke-linejoin="round" d="M15 13a3 3 0 11-6 0 3 3 0 016 0z"/>
            </svg>
            <span class="text-[10px] font-semibold">Scan &amp; Solve</span>
          </button>

          <button onclick="switchTab('vault')" data-tab="vault" class="nav-btn flex flex-col items-center justify-center py-1 text-slate-400 hover:text-amber-300 transition">
            <svg class="w-5 h-5 mb-0.5" fill="none" stroke="currentColor" stroke-width="2" viewBox="0 0 24 24">
              <path stroke-linecap="round" stroke-linejoin="round" d="M12 6.253v13m0-13C10.832 5.477 9.246 5 7.5 5S4.168 5.477 3 6.253v13C4.168 18.477 5.754 18 7.5 18s3.332.477 4.5 1.253m0-13C13.168 5.477 14.754 5 16.5 5c1.747 0 3.332.477 4.5 1.253v13C19.832 18.477 18.247 18 16.5 18c-1.746 0-3.332.477-4.5 1.253"/>
            </svg>
            <span class="text-[10px] font-semibold">Formulas</span>
          </button>

          <button onclick="switchTab('analytics')" data-tab="analytics" class="nav-btn flex flex-col items-center justify-center py-1 text-slate-400 hover:text-amber-300 transition">
            <svg class="w-5 h-5 mb-0.5" fill="none" stroke="currentColor" stroke-width="2" viewBox="0 0 24 24">
              <path stroke-linecap="round" stroke-linejoin="round" d="M9 19v-6a2 2 0 00-2-2H5a2 2 0 00-2 2v6a2 2 0 002 2h2a2 2 0 002-2zm0 0V9a2 2 0 012-2h2a2 2 0 012 2v10m-6 0a2 2 0 002 2h2a2 2 0 002-2m0 0V5a2 2 0 012-2h2a2 2 0 012 2v14a2 2 0 01-2 2h-2a2 2 0 01-2-2z"/>
            </svg>
            <span class="text-[10px] font-semibold">Analytics</span>
          </button>
        </div>
      </nav>
    </div>

    <div id="toast" class="hidden fixed top-5 left-1/2 transform -translate-x-1/2 bg-amber-400 text-slate-950 font-bold text-xs px-4 py-2 rounded-full shadow-xl z-50 whitespace-nowrap"></div>
  </div>

  <script>
    let lastSolvedDraft = null;

    function getLocalDateKey(date = new Date()) {
      const y = date.getFullYear();
      const m = String(date.getMonth() + 1).padStart(2, '0');
      const d = String(date.getDate()).padStart(2, '0');
      return `${y}-${m}-${d}`;
    }

    function getDayDifference(prevKey, currKey) {
      if (!prevKey) return 0;
      const [py, pm, pd] = prevKey.split('-').map(Number);
      const [cy, cm, cd] = currKey.split('-').map(Number);
      const prevUtc = Date.UTC(py, pm - 1, pd);
      const currUtc = Date.UTC(cy, cm - 1, cd);
      return Math.floor((currUtc - prevUtc) / 86400000);
    }

    function syncUserStreak(user, resetToZeroOnMiss = true) {
      const todayKey = getLocalDateKey();
      const users = getUsers();
      const stored = users[user.email] || user;

      if (!stored.lastActiveDate) {
        stored.lastActiveDate = todayKey;
        users[user.email] = stored;
        saveUsers(users);
        return stored;
      }

      const diffDays = getDayDifference(stored.lastActiveDate, todayKey);
      if (diffDays >= 1) {
        stored.streak = resetToZeroOnMiss ? 0 : 1;
        stored.lastActiveDate = todayKey;
        users[user.email] = stored;
        saveUsers(users);
      }

      return stored;
    }

    function formatSolutionText(text = '') {
      return String(text)
        .replace(/\r\n/g, '\n')
        .replace(/\.\s*,?\s*(\d+\.\s+)/g, '\n$1')
        .replace(/(^|\n)\s*[.,':]+\s*(?=\n|$)/g, '$1')
        .replace(/,\s*\n/g, '\n')
        .replace(/\n{2,}/g, '\n')
        .trim()
        .replace(/\n/g, '<br>');
    }

    function typesetMath(element) {
      if (window.MathJax && typeof window.MathJax.typesetPromise === 'function') {
        window.MathJax.typesetPromise(element ? [element] : undefined).catch(() => {});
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

    async function handleImageScanAndSolve(event) {
      const file = event.target.files[0];
      if (!file) return;

      const previewImg = document.getElementById('ocr-preview-img');
      const placeholderNote = document.getElementById('ocr-placeholder-note');
      const statusText = document.getElementById('ocr-status-text');
      const pctText = document.getElementById('ocr-pct-text');
      const bar = document.getElementById('ocr-progress-bar');

      previewImg.src = URL.createObjectURL(file);
      previewImg.classList.remove('hidden');
      placeholderNote.classList.add('hidden');
      statusText.textContent = 'Reading photo & generating 4-part guide...';
      pctText.textContent = '50%';
      bar.style.width = '50%';

      try {
        const imageBase64 = await fileToBase64(file);
        const res = await fetch('/api/solve', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ imageBase64, mimeType: file.type })
        });
        const data = await res.json();
        if (!res.ok) throw new Error(data.error || `HTTP ${res.status}`);

        document.getElementById('new-item-prompt').value = data.question;
        renderAutoResultCard(data);
        statusText.textContent = 'Solved! Review keypoints, formula & calculator steps below.';
        pctText.textContent = '100%';
        bar.style.width = '100%';
        showToast('Solved & explained!');
      } catch (err) {
        statusText.textContent = err.message || 'Could not reach /api/solve';
        pctText.textContent = '0%';
        bar.style.width = '0%';
        showToast(err.message || 'Connect /api/solve on Vercel to auto-solve');
      }
      event.target.value = '';
    }

    async function solveCurrentText() {
      const textPrompt = document.getElementById('new-item-prompt').value.trim();
      if (!textPrompt) {
        showToast('Enter or scan a question first');
        return;
      }
      showToast('Generating formula, calculator keys & steps...');
      try {
        const res = await fetch('/api/solve', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ textPrompt })
        });
        const data = await res.json();
        if (!res.ok) throw new Error(data.error || `HTTP ${res.status}`);
        renderAutoResultCard(data);
        showToast('Solution ready!');
      } catch (err) {
        showToast(err.message || 'Connect /api/solve on Vercel to auto-solve');
      }
    }

    function renderAutoResultCard(data) {
      lastSolvedDraft = {
        id: `w_${Date.now()}`,
        subject: ['EE', 'ESAS', 'MATH'].includes(data.subject) ? data.subject : 'EE',
        question: data.question || document.getElementById('new-item-prompt').value.trim(),
        keypoints: data.keypoints || '',
        formula: data.formula || '',
        calculator: data.calculator || '',
        steps: data.steps || '',
        answer: data.answer || ''
      };

      document.getElementById('res-subject-badge').textContent = lastSolvedDraft.subject;
      document.getElementById('res-final-answer').textContent = `Ans: ${lastSolvedDraft.answer}`;
      document.getElementById('res-keypoints').innerHTML = formatSolutionText(lastSolvedDraft.keypoints);
      document.getElementById('res-formula').innerHTML = formatSolutionText(lastSolvedDraft.formula);
      document.getElementById('res-calculator').innerHTML = formatSolutionText(lastSolvedDraft.calculator);
      document.getElementById('res-steps').innerHTML = formatSolutionText(lastSolvedDraft.steps);

      const card = document.getElementById('auto-result-card');
      card.classList.remove('hidden');
      typesetMath(card);
    }

    function saveCurrentAutoSolution() {
      if (!lastSolvedDraft) return;
      const activeUser = getActiveUser();
      if (!activeUser) return;

      const users = getUsers();
      users[activeUser.email].workedItems = [lastSolvedDraft, ...(users[activeUser.email].workedItems || [])];
      saveUsers(users);
      renderWorkedSolutions(users[activeUser.email]);
      setGuideSubView('solutions');
      showToast('Saved to Worked Guides!');
    }

    function fileToBase64(file) {
      return new Promise((resolve, reject) => {
        const reader = new FileReader();
        reader.onload = () => resolve(reader.result.split(',')[1]);
        reader.onerror = reject;
        reader.readAsDataURL(file);
      });
    }

    const starterWorkedItems = () => [
      {
        id: 'w_ee_1',
        subject: 'EE',
        question: 'Two wattmeters read W₁ = 18.5 kW and W₂ = 6.2 kW on a balanced three-phase inductive load. Find total real power P_T and lagging power factor.',
        keypoints: '• Two-wattmeter method works on any 3-wire balanced or unbalanced 3-phase load.\n• Both readings positive → power factor is greater than 0.5.\n• Watch out for "leading" vs "lagging": inductive load means lagging pf.',
        formula: '$$P_T = W_1 + W_2, \\quad \\theta = \\arctan\\left(\\frac{\\sqrt{3}(W_1 - W_2)}{W_1 + W_2}\\right), \\quad \\text{pf} = \\cos\\theta$$',
        calculator: '1. Set calculator to DEG mode.\n2. Total Power: 18.5 + 6.2 = 24.7\n3. Angle θ: SHIFT tan( (√(3) × (18.5 - 6.2)) ÷ (18.5 + 6.2) ) = 40.78°\n4. Power Factor: cos(Ans) = 0.757 lagging',
        steps: '1. Add both wattmeter readings to get total real power:\n$$P_T = 18.5 + 6.2 = 24.7\\text{ kW}$$\n2. Solve for the phase angle using the two-wattmeter angle formula:\n$$\\theta = \\arctan\\left(\\frac{\\sqrt{3}(18.5 - 6.2)}{24.7}\\right) = 40.78^\\circ$$\n3. Take the cosine of the angle for power factor:\n$$\\text{pf} = \\cos(40.78^\\circ) \\approx 0.757\\text{ lagging}$$',
        answer: 'P_T = 24.7 kW, pf ≈ 0.757 lagging'
      },
      {
        id: 'w_esas_1',
        subject: 'ESAS',
        question: 'Under PEC recommendations, what is the maximum recommended voltage drop on a branch circuit vs. feeder + branch circuit combined?',
        keypoints: '• PEC voltage drop recommendations help maintain efficiency and equipment performance.\n• 3% max applies to the farthest outlet on a branch circuit.\n• 5% max applies to feeder + branch circuit combined.',
        formula: '$$\\text{VD}_{\\text{branch, max}} = 3\\%, \\quad \\text{VD}_{\\text{feeder + branch, max}} = 5\\%$$',
        calculator: 'Quick check: Multiply nominal system voltage (e.g., 230 V) × 0.03 = 6.9 V max branch drop, or × 0.05 = 11.5 V max combined drop.',
        steps: '1. State the recommended branch circuit limit:\n$$\\text{VD}_{\\text{branch, max}} = 3\\%$$\n2. State the recommended combined feeder and branch limit:\n$$\\text{VD}_{\\text{feeder + branch, max}} = 5\\%$$',
        answer: '3% branch max; 5% combined max'
      },
      {
        id: 'w_math_1',
        subject: 'MATH',
        question: 'Find the Laplace Transform of f(t) = 5e^(-3t) for s > -3.',
        keypoints: '• Exponential decay e^(-at) shifts the pole in the s-domain to s = -a.\n• Constant multiplier 5 factors straight outside the Laplace operator.',
        formula: '$$\\mathcal{L}\\{e^{-at}\\} = \\frac{1}{s + a}$$',
        calculator: 'Symbolic transform: Match a = 3 from e^(-3t) and multiply numerator by 5.',
        steps: '1. Factor out the constant 5 from the Laplace transform:\n$$\\mathcal{L}\\{5e^{-3t}\\} = 5\\mathcal{L}\\{e^{-3t}\\}$$\n2. Substitute a = 3 into the standard exponential transform:\n$$\\mathcal{L}\\{5e^{-3t}\\} = 5 \\cdot \\frac{1}{s + 3} = \\frac{5}{s + 3}$$',
        answer: '5 / (s + 3)'
      }
    ];

    const STORAGE_USERS_KEY = 'voltedge_ree_vercel_users_v1';
    const STORAGE_SESSION_KEY = 'voltedge_ree_vercel_email_v1';

    const defaultSeedUsers = {
      'janssen@voltedge.ph': {
        email: 'janssen@voltedge.ph',
        password: 'futureREE2026',
        name: 'Janssen Karl',
        school: 'Central Colleges of the Philippines',
        batch: 'April 2027 REE',
        streak: 14,
        lastActiveDate: getLocalDateKey(),
        mathPct: 82,
        esasPct: 71,
        eePct: 69,
        workedItems: starterWorkedItems()
      },
      'jomari@voltedge.ph': {
        email: 'jomari@voltedge.ph',
        password: 'ree2027pass',
        name: 'Jomari Santos',
        school: 'Central Colleges of the Philippines',
        batch: 'September 2027 REE',
        streak: 9,
        lastActiveDate: getLocalDateKey(),
        mathPct: 76,
        esasPct: 74,
        eePct: 72,
        workedItems: starterWorkedItems()
      }
    };

    function getUsers() {
      const raw = localStorage.getItem(STORAGE_USERS_KEY);
      if (!raw) {
        localStorage.setItem(STORAGE_USERS_KEY, JSON.stringify(defaultSeedUsers));
        return JSON.parse(JSON.stringify(defaultSeedUsers));
      }
      return JSON.parse(raw);
    }

    function saveUsers(usersMap) {
      localStorage.setItem(STORAGE_USERS_KEY, JSON.stringify(usersMap));
    }

    function getActiveUser() {
      const activeEmail = localStorage.getItem(STORAGE_SESSION_KEY);
      if (!activeEmail) return null;
      return getUsers()[activeEmail] || null;
    }

    function renderSavedAccountsChips() {
      const users = getUsers();
      const list = Object.values(users);
      const container = document.getElementById('saved-accounts-list');
      document.getElementById('account-count-badge').textContent = `${list.length} ${list.length === 1 ? 'user' : 'users'}`;
      container.innerHTML = '';

      list.forEach(user => {
        const chip = document.createElement('button');
        chip.type = 'button';
        chip.className = 'px-2.5 py-1 rounded-lg bg-[#0A192F] hover:bg-[#162C52] border border-[#1E3A5F] hover:border-amber-400/50 text-[10px] font-mono-code text-slate-300 transition truncate max-w-full';
        chip.textContent = user.email;
        chip.onclick = () => {
          switchAuthMode('login');
          document.getElementById('login-email').value = user.email;
          document.getElementById('login-pass').value = user.password;
          showAuthError('');
        };
        container.appendChild(chip);
      });
    }

    function showAuthError(msg) {
      const box = document.getElementById('auth-error');
      if (!msg) { box.classList.add('hidden'); box.textContent = ''; }
      else { box.textContent = msg; box.classList.remove('hidden'); }
    }

    function switchAuthMode(mode) {
      showAuthError('');
      document.getElementById('login-form').classList.toggle('hidden', mode !== 'login');
      document.getElementById('register-form').classList.toggle('hidden', mode !== 'register');
      document.getElementById('auth-tab-login').className = mode === 'login' ? 'py-1.5 rounded-lg text-xs font-bold bg-amber-400 text-slate-950 transition' : 'py-1.5 rounded-lg text-xs font-bold text-slate-400 hover:text-white transition';
      document.getElementById('auth-tab-register').className = mode === 'register' ? 'py-1.5 rounded-lg text-xs font-bold bg-amber-400 text-slate-950 transition' : 'py-1.5 rounded-lg text-xs font-bold text-slate-400 hover:text-white transition';
    }

    function handleEmailLogin(event) {
      event.preventDefault();
      const email = document.getElementById('login-email').value.trim().toLowerCase();
      const password = document.getElementById('login-pass').value;
      const account = getUsers()[email];
      if (!account) { showAuthError('Email not registered. Switch to "New Account".'); return; }
      if (account.password !== password) { showAuthError('Incorrect password.'); return; }
      showAuthError('');
      localStorage.setItem(STORAGE_SESSION_KEY, email);
      loadUserIntoPortal(account);
    }

    function handleEmailRegister(event) {
      event.preventDefault();
      const name = document.getElementById('reg-name').value.trim();
      const email = document.getElementById('reg-email').value.trim().toLowerCase();
      const password = document.getElementById('reg-pass').value;
      const batch = document.getElementById('reg-batch').value;
      const school = document.getElementById('reg-school').value.trim();
      const users = getUsers();
      if (users[email]) { showAuthError('That email is already registered.'); return; }

      const newAccount = {
        email, password, name, school, batch,
        streak: 1, lastActiveDate: getLocalDateKey(),
        mathPct: 65, esasPct: 65, eePct: 65,
        workedItems: starterWorkedItems()
      };
      users[email] = newAccount;
      saveUsers(users);
      renderSavedAccountsChips();
      localStorage.setItem(STORAGE_SESSION_KEY, email);
      loadUserIntoPortal(newAccount);
    }

    function loadUserIntoPortal(user) {
      user = syncUserStreak(user, true);
      const firstName = user.name.split(' ')[0];
      const initials = user.name.split(' ').map(n => n[0]).join('').substring(0, 2).toUpperCase();

      document.getElementById('header-welcome').innerHTML = `Welcome back, <span class="text-slate-200 font-medium">Future Engr. ${firstName}</span>`;
      document.getElementById('header-streak').textContent = `${user.streak}d`;

      document.getElementById('profile-initials').textContent = initials || 'EE';
      document.getElementById('profile-name').textContent = user.name;
      document.getElementById('profile-email').textContent = user.email;
      document.getElementById('profile-school').textContent = user.school;

      const avg = ((user.mathPct * 0.25) + (user.esasPct * 0.30) + (user.eePct * 0.45)).toFixed(1);
      document.getElementById('home-avg-badge').textContent = `${avg}% Weighted`;
      document.getElementById('projected-rating').textContent = `${avg}%`;
      document.getElementById('math-pct-label').textContent = `${user.mathPct}%`;
      document.getElementById('math-pct-bar').style.width = `${user.mathPct}%`;
      document.getElementById('esas-pct-label').textContent = `${user.esasPct}%`;
      document.getElementById('esas-pct-bar').style.width = `${user.esasPct}%`;
      document.getElementById('ee-pct-label').textContent = `${user.eePct}%`;
      document.getElementById('ee-pct-bar').style.width = `${user.eePct}%`;

      renderWorkedSolutions(user);
      refreshPrcCountdown();

      document.getElementById('auth-screen').classList.add('hidden');
      const appShell = document.getElementById('main-app-shell');
      appShell.classList.remove('hidden');
      appShell.classList.add('animate-view');
      switchTab('guide');
    }

    function handleLogout() {
      localStorage.removeItem(STORAGE_SESSION_KEY);
      document.getElementById('main-app-shell').classList.add('hidden');
      document.getElementById('auth-screen').classList.remove('hidden');
      renderSavedAccountsChips();
    }

    function switchTab(tabName) {
      ['home', 'guide', 'vault', 'analytics'].forEach(t => {
        document.getElementById(`tab-${t}`).classList.add('hidden');
      });
      const activeSection = document.getElementById(`tab-${tabName}`);
      activeSection.classList.remove('hidden');
      document.querySelectorAll('.nav-btn').forEach(btn => {
        btn.classList.toggle('active', btn.dataset.tab === tabName);
      });
      document.getElementById('screen-container').scrollTop = 0;
      typesetMath(activeSection);
    }

    function showToast(msg) {
      const toast = document.getElementById('toast');
      toast.textContent = msg;
      toast.classList.remove('hidden');
      setTimeout(() => toast.classList.add('hidden'), 3200);
    }

    let activeGuideFilter = 'ALL';

    function setGuideSubView(view) {
      const solPanel = document.getElementById('guide-solutions-panel');
      const scanPanel = document.getElementById('guide-scan-panel');
      const btnSol = document.getElementById('guide-btn-solutions');
      const btnScan = document.getElementById('guide-btn-scan');

      if (view === 'solutions') {
        solPanel.classList.remove('hidden');
        scanPanel.classList.add('hidden');
        btnSol.className = 'py-2 rounded-lg text-xs font-bold bg-amber-400 text-slate-950 transition';
        btnScan.className = 'py-2 rounded-lg text-xs font-bold text-slate-300 hover:text-white transition';
        typesetMath(solPanel);
      } else {
        scanPanel.classList.remove('hidden');
        solPanel.classList.add('hidden');
        btnScan.className = 'py-2 rounded-lg text-xs font-bold bg-amber-400 text-slate-950 transition';
        btnSol.className = 'py-2 rounded-lg text-xs font-bold text-slate-300 hover:text-white transition';
      }
    }

    function setGuideFilter(cat) {
      activeGuideFilter = cat;
      document.querySelectorAll('.guide-filter-btn').forEach(btn => {
        const match = (cat === 'ALL' && btn.textContent === 'All') ||
                      (cat === 'EE' && btn.textContent === 'EE Prof') ||
                      (cat === 'ESAS' && btn.textContent === 'ESAS') ||
                      (cat === 'MATH' && btn.textContent === 'Math');
        btn.className = match
          ? 'guide-filter-btn px-2.5 py-1 rounded-lg text-[10px] font-bold bg-amber-400 text-slate-950 shrink-0'
          : 'guide-filter-btn px-2.5 py-1 rounded-lg text-[10px] font-bold bg-[#112240] text-slate-300 border border-[#1E3A5F] shrink-0';
      });
      const user = getActiveUser();
      if (user) renderWorkedSolutions(user);
    }

    function renderWorkedSolutions(user) {
      const items = user.workedItems || starterWorkedItems();
      document.getElementById('guide-count-label').textContent = items.length;
      document.getElementById('tab-count-badge').textContent = items.length;
      document.getElementById('saved-guide-badge').textContent = `Saved Problems: ${items.length}`;

      const filtered = activeGuideFilter === 'ALL'
        ? items
        : items.filter(i => i.subject === activeGuideFilter);

      const list = document.getElementById('worked-solutions-list');
      list.innerHTML = '';

      filtered.forEach(item => {
        const badgeColor = item.subject === 'EE' ? 'text-emerald-400 bg-emerald-500/15' :
                           item.subject === 'ESAS' ? 'text-sky-400 bg-sky-500/15' :
                           'text-amber-400 bg-amber-400/15';
        const card = document.createElement('div');
        card.className = 'bg-[#112240] border border-[#1E3A5F] rounded-2xl p-4 space-y-3';
        card.innerHTML = `
          <div class="flex items-center justify-between gap-2 flex-wrap">
            <span class="text-[9px] font-bold uppercase px-2 py-0.5 rounded ${badgeColor}">${item.subject}</span>
            <span class="text-[11px] font-mono-code text-emerald-400 font-bold">Ans: ${item.answer}</span>
          </div>
          <p class="text-xs text-white font-semibold leading-relaxed">${item.question}</p>
          ${item.keypoints ? `
          <div class="bg-[#0A192F] border border-sky-400/25 rounded-xl p-2.5 space-y-1">
            <div class="text-[10px] font-bold uppercase text-sky-400">Keypoints</div>
            <div class="text-[11px] text-slate-300 leading-relaxed">${formatSolutionText(item.keypoints)}</div>
          </div>` : ''}
          ${item.formula ? `
          <div class="space-y-1">
            <div class="text-[10px] font-bold uppercase text-amber-400">Formula</div>
            <div class="math-sheet-box text-xs">${formatSolutionText(item.formula)}</div>
          </div>` : ''}
          ${item.calculator ? `
          <div class="bg-[#0A192F] border border-purple-400/25 rounded-xl p-2.5 space-y-1">
            <div class="text-[10px] font-bold uppercase text-purple-300">Calculator Input</div>
            <div class="text-[11px] font-mono-code text-slate-300 leading-relaxed">${formatSolutionText(item.calculator)}</div>
          </div>` : ''}
          <div class="space-y-1">
            <div class="text-[10px] font-bold uppercase text-emerald-400">How to Solve</div>
            <div class="math-sheet-box text-xs">${formatSolutionText(item.steps)}</div>
          </div>
        `;
        list.appendChild(card);
      });

      typesetMath(list);
    }

    const vaultData = [
      {
        cat: "EE",
        title: "Ohm's Law & DC / Single-Phase AC Power",
        formula: "$$V = IR, \\quad P = VI\\cos\\theta = I^2R, \\quad Q = VI\\sin\\theta, \\quad S = VI$$",
        calc: "Complex Mode (CMPLX): Enter V∠θ_v × conj(I∠θ_i) to get P + jQ directly.",
        note: "Keypoint: Real power P (Watts) is dissipated only in resistance; reactive power Q (VAR) is positive for inductive loads."
      },
      {
        cat: "EE",
        title: "Balanced Three-Phase Power (Wye & Delta)",
        formula: "$$P_{3\\phi} = \\sqrt{3}V_L I_L \\cos\\theta, \\quad Q_{3\\phi} = \\sqrt{3}V_L I_L \\sin\\theta, \\quad S_{3\\phi} = \\sqrt{3}V_L I_L$$",
        calc: "DEG Mode: √(3) × V_L × I_L × cos(θ). Remember V_L = √3 V_φ in Wye; I_L = √3 I_φ in Delta.",
        note: "Keypoint: Unless stated 'per phase', voltages in REE problems are always Line-to-Line (V_L)."
      },
      {
        cat: "EE",
        title: "Two-Wattmeter Method (3-Phase Power & PF)",
        formula: "$$P_T = W_1 + W_2, \\quad Q_T = \\sqrt{3}(W_1 - W_2), \\quad \\theta = \\arctan\\left(\\frac{\\sqrt{3}(W_1 - W_2)}{W_1 + W_2}\\right)$$",
        calc: "DEG Mode: SHIFT tan( (√(3) × (W1 - W2)) ÷ (W1 + W2) ), then press cos(Ans).",
        note: "Keypoint: If pf = 0.5, one wattmeter reads 0. If pf is less than 0.5, one wattmeter reads negative (reverse coil)."
      },
      {
        cat: "EE",
        title: "Magnetic Circuit Reluctance & Flux",
        formula: "$$\\mathcal{R} = \\frac{l}{\\mu_0 \\mu_r A}, \\quad \\Phi = \\frac{\\mathcal{F}}{\\mathcal{R}} = \\frac{NI}{\\mathcal{R}}, \\quad B = \\frac{\\Phi}{A}$$",
        calc: "Use μ₀ = 4π × 10⁻⁷ H/m. Convert cm to m (×10⁻²) and cm² to m² (×10⁻⁴) before dividing.",
        note: "Keypoint: For series magnetic loops with an air gap (μ_r = 1), R_total = R_core + R_gap."
      },
      {
        cat: "EE",
        title: "Transformer EMF, Turns Ratio & Per-Unit",
        formula: "$$E = 4.44 f N \\Phi_{\\max}, \\quad a = \\frac{N_1}{N_2} = \\frac{V_1}{V_2} = \\frac{I_2}{I_1}, \\quad Z_{\\text{pu,new}} = Z_{\\text{pu,old}}\\left(\\frac{V_{\\text{old}}}{V_{\\text{new}}}\\right)^2\\left(\\frac{S_{\\text{new}}}{S_{\\text{old}}}\\right)$$",
        calc: "Store base ratios in calculator memory A/B to avoid rounding errors during per-unit base changes.",
        note: "Keypoint: In per-unit base conversion, voltage ratio is squared while MVA ratio is linear."
      },
      {
        cat: "EE",
        title: "Synchronous Speed & Induction Motor Slip",
        formula: "$$N_s = \\frac{120f}{P}, \\quad s = \\frac{N_s - N_r}{N_s}, \\quad f_r = s f$$",
        calc: "Enter (120 × f) ÷ P for N_s, then (N_s - N_r) ÷ N_s for slip s.",
        note: "Keypoint: P is total number of poles (always an even integer: 2, 4, 6, 8...)."
      },
      {
        cat: "EE",
        title: "Transmission Line ABCD & Voltage Regulation",
        formula: "$$V_S = A V_R + B I_R, \\quad \\%\\text{VR} = \\frac{|V_{R,\\text{NL}}| - |V_{R,\\text{FL}}|}{|V_{R,\\text{FL}}|} \\times 100\\%$$",
        calc: "CMPLX Mode: V_S = A × (V_R∠0°) + B × (I_R∠-θ). Use SHIFT + (Abs) for magnitude |V_S|.",
        note: "Keypoint: For a short line, A = 1, B = Z, C = 0, D = 1, so |V_R,NL| = |V_S|."
      },
      {
        cat: "EE",
        title: "Symmetrical Components (a-Operator)",
        formula: "$$a = 1\\angle 120^\\circ = -0.5 + j0.866, \\quad a^2 = 1\\angle 240^\\circ, \\quad 1 + a + a^2 = 0$$",
        calc: "CMPLX Mode: Store 1∠120 into variable A and 1∠240 into variable B for instant sequence math.",
        note: "Keypoint: Zero-sequence current I_a0 = (1/3)(I_a + I_b + I_c) is zero in ungrounded 3-wire systems."
      },
      {
        cat: "ESAS",
        title: "PEC Voltage Drop & Continuous Feeder Sizing",
        formula: "$$\\text{VD}_{1\\phi} = \\frac{2KIL}{\\text{CM}}, \\quad \\text{VD}_{3\\phi} = \\frac{\\sqrt{3}KIL}{\\text{CM}}, \\quad I_{\\text{amp}} \\ge 1.25I_{\\text{cont}} + I_{\\text{non-cont}}$$",
        calc: "Use K ≈ 12.9 Ω·CM/ft for copper at 75°C and K ≈ 21.2 Ω·CM/ft for aluminum.",
        note: "Keypoint: PEC recommends ≤ 3% branch drop and ≤ 5% feeder + branch combined; continuous load runs ≥ 3 hours."
      },
      {
        cat: "ESAS",
        title: "PEC Motor Branch Circuit & OCPD Sizing",
        formula: "$$I_{\\text{conductor}} \\ge 1.25 \\times I_{\\text{FLC}}, \\quad I_{\\text{inverse-time breaker}} \\le 2.50 \\times I_{\\text{FLC}}$$",
        calc: "Multiply table FLC by 1.25 for conductor ampacity; multiply FLC by 2.50 for standard inverse-time breaker.",
        note: "Keypoint: Always use PEC Table Full-Load Current (FLC) rather than motor nameplate current for conductor/OCPD sizing."
      },
      {
        cat: "ESAS",
        title: "Illumination (Inverse Square & Lumen Method)",
        formula: "$$E = \\frac{I}{d^2}\\cos\\theta, \\quad E_{\\text{avg}} = \\frac{N \\cdot \\Phi_{\\text{lamp}} \\cdot \\text{CU} \\cdot \\text{MF}}{A}$$",
        calc: "DEG Mode: (I ÷ d^2) × cos(θ). Ensure area A is in m² when illumination E is in lux (lm/m²).",
        note: "Keypoint: 1 foot-candle (fc) = 10.764 lux; Maintenance Factor (MF) = LLF."
      },
      {
        cat: "ESAS",
        title: "Engineering Economy: Compound Interest & Annuity",
        formula: "$$F = P(1 + i)^n, \\quad P = A\\left[\\frac{(1 + i)^n - 1}{i(1 + i)^n}\\right]$$",
        calc: "Convert nominal rate r compounded m times/year to effective rate per period: i = r ÷ m, total periods n = m × years.",
        note: "Keypoint: Check whether cash flows occur at end of period (ordinary annuity) or beginning (annuity due)."
      },
      {
        cat: "ESAS",
        title: "Thermodynamics: Ideal Gas & First Law",
        formula: "$$PV = mRT, \\quad \\frac{P_1 V_1}{T_1} = \\frac{P_2 V_2}{T_2}, \\quad Q = \\Delta U + W$$",
        calc: "Always convert °C to Kelvin (T_K = T_C + 273.15) and gauge pressure to absolute pressure (P_abs = P_g + 101.325 kPa).",
        note: "Keypoint: For air, R = 0.287 kJ/(kg·K) and specific heat ratio k = 1.4."
      },
      {
        cat: "MATH",
        title: "Quadratic Formula & Discriminant",
        formula: "$$x = \\frac{-b \\pm \\sqrt{b^2 - 4ac}}{2a}, \\quad \\Delta = b^2 - 4ac$$",
        calc: "Equation Mode (MODE → 5 → 3 on Casio fx-991EX / Canon F-789SGA): Enter a, b, c directly.",
        note: "Keypoint: Δ greater than 0 gives two real roots; Δ = 0 gives equal roots; Δ less than 0 gives complex conjugate roots."
      },
      {
        cat: "MATH",
        title: "Derivatives & Integration Power / Exponential Rules",
        formula: "$$\\frac{d}{dx}(u^n) = n u^{n-1}\\frac{du}{dx}, \\quad \\int u^n du = \\frac{u^{n+1}}{n+1} + C, \\quad \\int \\frac{du}{u} = \\ln|u| + C$$",
        calc: "Use calculator numerical derivative (d/dx) and definite integral (∫dx) in RAD mode to verify multiple-choice options.",
        note: "Keypoint: Always switch calculator to RAD mode before evaluating trigonometric calculus functions."
      },
      {
        cat: "MATH",
        title: "Laplace Transform Standard Pairs",
        formula: "$$\\mathcal{L}\\{1\\} = \\frac{1}{s}, \\quad \\mathcal{L}\\{e^{-at}\\} = \\frac{1}{s+a}, \\quad \\mathcal{L}\\{\\sin(\\omega t)\\} = \\frac{\\omega}{s^2 + \\omega^2}, \\quad \\mathcal{L}\\{\\cos(\\omega t)\\} = \\frac{s}{s^2 + \\omega^2}$$",
        calc: "Use partial fractions or plug a test value of s (e.g., s = 2) into the integral ∫₀^∞ f(t)e^(-st)dt to match choices.",
        note: "Keypoint: Notice sin(ωt) has ω in the numerator, while cos(ωt) has s in the numerator."
      },
      {
        cat: "MATH",
        title: "First-Order Linear Differential Equation",
        formula: "$$\\frac{dy}{dx} + P(x)y = Q(x) \\implies y \\cdot \\text{IF} = \\int Q(x)\\cdot \\text{IF}\\,dx + C, \\quad \\text{IF} = e^{\\int P(x)dx}$$",
        calc: "Test candidate solutions by substituting a sample x and y(x) into dy/dx + P(x)y to see if it equals Q(x).",
        note: "Keypoint: Standard form requires the coefficient of dy/dx to be 1 before finding P(x)."
      },
      {
        cat: "MATH",
        title: "Complex Numbers: Euler's & De Moivre's Theorem",
        formula: "$$z = x + jy = r\\angle\\theta = r e^{j\\theta}, \\quad (r\\angle\\theta)^n = r^n\\angle(n\\theta)$$",
        calc: "CMPLX Mode: Press SHIFT + (+) for Pol(x, y) to get r and θ; press SHIFT + (-) for Rec(r, θ) to get x and y.",
        note: "Keypoint: In Euler's formula r·e^(jθ), θ must be in radians when converting manually."
      }
    ];

    let activeVaultCat = 'ALL';

    function setVaultCategory(cat) {
      activeVaultCat = cat;
      document.querySelectorAll('.vault-cat-btn').forEach(btn => {
        const isMatch = (cat === 'ALL' && btn.textContent === 'All') ||
                        (cat === 'EE' && btn.textContent.includes('EE')) ||
                        (cat === 'ESAS' && btn.textContent.includes('ESAS')) ||
                        (cat === 'MATH' && btn.textContent.includes('Math'));
        btn.className = isMatch
          ? "vault-cat-btn active px-2.5 py-1 rounded-lg text-[10px] font-bold bg-amber-400 text-slate-950 shrink-0"
          : "vault-cat-btn px-2.5 py-1 rounded-lg text-[10px] font-bold bg-[#112240] text-slate-300 border border-[#1E3A5F] shrink-0";
      });
      filterVault();
    }

    function filterVault() {
      const query = document.getElementById('vault-search').value.toLowerCase();
      const list = document.getElementById('vault-list');
      list.innerHTML = '';

      const filtered = vaultData.filter(item => {
        const matchesCat = activeVaultCat === 'ALL' || item.cat === activeVaultCat;
        const matchesText = item.title.toLowerCase().includes(query) ||
                            item.formula.toLowerCase().includes(query) ||
                            item.note.toLowerCase().includes(query) ||
                            (item.calc && item.calc.toLowerCase().includes(query));
        return matchesCat && matchesText;
      });

      document.getElementById('vault-count-badge').textContent = `${filtered.length} Formulas`;

      filtered.forEach(item => {
        const badgeColor = item.cat === 'EE' ? 'text-emerald-400 bg-emerald-500/15' :
                           item.cat === 'ESAS' ? 'text-sky-400 bg-sky-500/15' :
                           'text-amber-400 bg-amber-400/15';
        const card = document.createElement('div');
        card.className = "bg-[#112240] border border-[#1E3A5F] rounded-2xl p-4 space-y-2.5";
        card.innerHTML = `
          <div class="flex items-center justify-between gap-2">
            <h4 class="text-xs font-bold text-white">${item.title}</h4>
            <span class="text-[9px] font-bold px-2 py-0.5 rounded ${badgeColor} shrink-0">${item.cat}</span>
          </div>
          <div class="math-sheet-box text-xs">${item.formula}</div>
          <div class="bg-[#0A192F] border border-purple-400/25 rounded-xl p-2.5 text-[11px] font-mono-code text-purple-200">
            <span class="font-bold text-purple-300">Calculator:</span> ${item.calc}
          </div>
          <p class="text-[11px] text-slate-300 leading-relaxed">${item.note}</p>
        `;
        list.appendChild(card);
      });

      typesetMath(list);
    }

    renderSavedAccountsChips();
    filterVault();
    refreshPrcCountdown();
    const existingSessionUser = getActiveUser();
    if (existingSessionUser) {
      loadUserIntoPortal(existingSessionUser);
    } else {
      typesetMath();
    }
  </script>
</body>
</html>
