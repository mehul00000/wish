(() => {
  "use strict";

  const STORAGE_KEY = "ny2027_visitor_logs_v1";
  const ENVELOPE_KEY = "ny2027_envelope_config_v2";
  const DEFAULT_ENVELOPE = {
    eyebrow: "Happy New Year 2027 🎉",
    body: `Happiesttttt New Yearrrrr khatarnak bauniiiiii 🌷

May this year bring u immense happiness, love and all the good things u deserve.
May God bless u with all the health .

May all ur wishes come true (good ones, not the dirty ones)

Wish u get everything u want this year and in ur life.
All success, all prosperity, all money, all bade bade gifts😭....

Uk u r genuinely really sweet.
U might think too much, actually u do think way faaltu ka, but as much as ik about u, or got to know about u, u r a good person, a kind one, who likes to take care of her loved ones.

Sweet si h tu (dumb meethi nhi 😭)
And I wish tu aisi hi rhe.
Maana tune bohot kaand kr rakhe h aur abhi aur bhi kregi 😆, but chill kr, new year h, naye kaand honge, naye kisse honge, aur hopefully kam problems hongi 😂

Aur jitna enjoy tune ab tk life ko kiya h utna hi tu aage bhi kre.
Iss saal thodi bakchodi kam krio.., yha lg gyi, yha gir gyi, yha kuch aur kr liya, buddhu si 😭

And u can always come to me whenever u need me or someone, like u need some time, some gyan, some help, some peace, sb milega, atleast I'll try.

Why ......coz u deserve it.
Yup u do.

And bauniiiiii, rona dhona mt krio. and u can always get a hug from me and a shoulder to cry on (bass naak mt puch diyo).
But yes, u need not think twice about whether u can be who u r or not, u can be whoever u wanna be, around me at least.

Aur iss saal jldi mil le bauniiiiii.
Bohot kuch krna h.
Bohot saari bakchodi, bohot saari baatein, bohot saari memories banani h.(Ofc terko hi first step lena padega cuz me tu fattu hu 😭🥀)

And stay happy always.
Not just this year, but always.
May this year be kinder to u, may u laugh a little louder, stress a little lesser, overthink a little less (ik impossible h), and enjoy every little thing.

Once again,

Haaappppppppppppppyyyyyyyyy
Neeeeewwwwwww
Yeeeeaaaarrrrrr
Khaaaatttaaaarrrrnnnaaaakkk
Baaauuuunnniiiiiii 🌷

And yes, u look good, so stop doubting urself, overthink km kr aur khud ko thoda credit diya kr.

And, I wud love ur voice notes so bhej diya kr 😋 

And and and,

May u
Eat a lot of new good no no greattt food this year.
Explore new places, do stupid things, laugh at the dumbest jokes and make memories u'll randomly remember and laugh about later.

Hehe.

Here's to another year of u being u.

🌷`,
    sign: "— With lots of good vibes ✨"
  };
  const MONTHS = [
    "January", "February", "March", "April", "May", "June",
    "July", "August", "September", "October", "November", "December"
  ];
  const NO_REACTIONS = [
    "Arre yaar, pakka nahi? 😢",
    "Soch le dobara ek baar! 🥺",
    "Cat disappointed ho gayi... 😭",
    "Galti se daba diya na? 👀",
    "Chalo chai/coffee bhi meri taraf se! ☕",
    "Itna bhaav? Pleaseeee 🥹",
    "No button bhaag gaya, ab Yes hi bacha hai! 😼"
  ];

  // App state
  const state = {
    currentUserName: "",
    sessionId: null,
    soundEnabled: true,
    // Envelope challenge
    tapCount: 0,
    tapWindowStart: null,
    tapTimerRAF: null,
    envelopeOpened: false,
    // Ask page
    saidYes: false,
    noClicks: 0,
    selectedDay: "",
    selectedMonth: "",
    selectedYear: "",
    // Admin filter & live cache
    adminFilter: "all",
    adminSearch: "",
    remoteLogs: null
  };

  let unsubscribeVisitors = null;
  let unsubscribeEnvelope = null;

  function getFirebase() {
    return window.NY_FIREBASE && window.NY_FIREBASE.enabled ? window.NY_FIREBASE : null;
  }

  function updateBackendStatusPill() {
    const pill = $("backend-status-pill");
    if (!pill) return;
    if (getFirebase()) {
      pill.textContent = "🟢 Firebase Firestore Connected (Live cross-device sync)";
      pill.classList.remove("backend-local");
      pill.classList.add("backend-live");
    } else {
      pill.textContent = "🟡 Local Mode — add Firebase keys in firebase-config.js";
      pill.classList.remove("backend-live");
      pill.classList.add("backend-local");
    }
  }

  // DOM helpers
  const $ = (id) => document.getElementById(id);
  const views = {
    welcome: $("view-welcome"),
    envelope: $("view-envelope"),
    ask: $("view-ask"),
    final: $("view-final"),
    admin: $("view-admin")
  };

  // ==================== SOUND FX (Web Audio API) ====================
  let audioCtx = null;
  function getAudioCtx() {
    if (!state.soundEnabled) return null;
    if (!audioCtx && (window.AudioContext || window.webkitAudioContext)) {
      audioCtx = new (window.AudioContext || window.webkitAudioContext)();
    }
    if (audioCtx && audioCtx.state === "suspended") {
      audioCtx.resume().catch(() => {});
    }
    return audioCtx;
  }

  function playTone(freq, duration = 0.08, type = "sine", volume = 0.07) {
    const ctx = getAudioCtx();
    if (!ctx) return;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, ctx.currentTime);
    gain.gain.setValueAtTime(volume, ctx.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + duration);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start();
    osc.stop(ctx.currentTime + duration);
  }

  function playPopSound() {
    playTone(520, 0.06, "triangle", 0.06);
  }

  function playSuccessChord() {
    [523.25, 659.25, 783.99, 1046.5].forEach((f, i) => {
      setTimeout(() => playTone(f, 0.25, "triangle", 0.08), i * 65);
    });
  }

  function playOopsSound() {
    playTone(260, 0.12, "sawtooth", 0.045);
    setTimeout(() => playTone(200, 0.18, "sawtooth", 0.04), 100);
  }

  $("sound-toggle").addEventListener("click", () => {
    state.soundEnabled = !state.soundEnabled;
    $("sound-toggle").textContent = state.soundEnabled ? "🔊" : "🔇";
  });

  // ==================== CONFETTI ENGINE ====================
  const canvas = $("confetti-canvas");
  const ctx = canvas.getContext("2d");
  let particles = [];
  const COLORS = ["#ec4899", "#f47298", "#f5b041", "#fbbf24", "#a855f7", "#38bdf8", "#34d399", "#fb7185"];

  function resizeCanvas() {
    canvas.width = window.innerWidth;
    canvas.height = window.innerHeight;
  }
  window.addEventListener("resize", resizeCanvas);
  resizeCanvas();

  function spawnConfettiBurst(x, y, count = 70, spread = 120) {
    for (let i = 0; i < count; i++) {
      const angle = (Math.random() * spread - spread / 2) * (Math.PI / 180) - Math.PI / 2;
      const speed = 5 + Math.random() * 11;
      particles.push({
        x,
        y,
        vx: Math.cos(angle) * speed + (Math.random() - 0.5) * 4,
        vy: Math.sin(angle) * speed - Math.random() * 3,
        size: 5 + Math.random() * 7,
        color: COLORS[Math.floor(Math.random() * COLORS.length)],
        rotation: Math.random() * 360,
        rotSpeed: (Math.random() - 0.5) * 14,
        gravity: 0.22 + Math.random() * 0.12,
        drag: 0.985,
        life: 1,
        decay: 0.006 + Math.random() * 0.006,
        shape: Math.random() > 0.35 ? "rect" : "circle"
      });
    }
  }

  function partyPopperCannons() {
    const w = canvas.width;
    const h = canvas.height;
    spawnConfettiBurst(w * 0.12, h * 0.72, 65, 75);
    spawnConfettiBurst(w * 0.88, h * 0.72, 65, 75);
    setTimeout(() => {
      spawnConfettiBurst(w * 0.5, h * 0.28, 60, 180);
    }, 180);
    setTimeout(() => {
      spawnFirework(w * 0.24, h * 0.22);
      spawnFirework(w * 0.76, h * 0.25);
    }, 320);
  }

  function spawnFirework(cx, cy) {
    const count = 36;
    const hueColor = COLORS[Math.floor(Math.random() * COLORS.length)];
    for (let i = 0; i < count; i++) {
      const angle = (Math.PI * 2 * i) / count;
      const speed = 2.8 + Math.random() * 4.5;
      particles.push({
        x: cx,
        y: cy,
        vx: Math.cos(angle) * speed,
        vy: Math.sin(angle) * speed,
        size: 3 + Math.random() * 3.5,
        color: i % 3 === 0 ? "#fff7d6" : hueColor,
        rotation: 0,
        rotSpeed: 0,
        gravity: 0.08,
        drag: 0.96,
        life: 1,
        decay: 0.014 + Math.random() * 0.008,
        shape: "circle"
      });
    }
  }

  function ambientNewYearConfetti() {
    if (document.body.classList.contains("admin-mode")) return;
    const x = Math.random() * canvas.width;
    particles.push({
      x,
      y: -12,
      vx: (Math.random() - 0.5) * 1.5,
      vy: 1.6 + Math.random() * 1.8,
      size: 4 + Math.random() * 5,
      color: COLORS[Math.floor(Math.random() * COLORS.length)],
      rotation: Math.random() * 360,
      rotSpeed: (Math.random() - 0.5) * 5,
      gravity: 0.015,
      drag: 0.998,
      life: 1,
      decay: 0.0022,
      shape: Math.random() > 0.4 ? "rect" : "circle"
    });
  }

  function animateConfetti() {
    ctx.clearRect(0, 0, canvas.width, canvas.height);

    // Gentle ongoing confetti on welcome & final views
    if ((views.welcome.classList.contains("active") || views.final.classList.contains("active")) && Math.random() < 0.22) {
      ambientNewYearConfetti();
    }

    for (let i = particles.length - 1; i >= 0; i--) {
      const p = particles[i];
      p.vx *= p.drag;
      p.vy = p.vy * p.drag + p.gravity;
      p.x += p.vx;
      p.y += p.vy;
      p.rotation += p.rotSpeed;
      p.life -= p.decay;

      if (p.life <= 0 || p.y > canvas.height + 30) {
        particles.splice(i, 1);
        continue;
      }

      ctx.save();
      ctx.globalAlpha = Math.max(0, p.life);
      ctx.translate(p.x, p.y);
      ctx.rotate((p.rotation * Math.PI) / 180);
      ctx.fillStyle = p.color;

      if (p.shape === "rect") {
        ctx.fillRect(-p.size / 2, -p.size / 3, p.size, p.size * 0.65);
      } else {
        ctx.beginPath();
        ctx.arc(0, 0, p.size / 2, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();
    }

    requestAnimationFrame(animateConfetti);
  }
  animateConfetti();

  // ==================== LOCAL STORAGE TRACKING ====================
  function loadEnvelopeConfig() {
    try {
      const raw = localStorage.getItem(ENVELOPE_KEY);
      if (!raw) return { ...DEFAULT_ENVELOPE };
      const parsed = JSON.parse(raw);
      return {
        eyebrow: typeof parsed.eyebrow === "string" && parsed.eyebrow.trim() ? parsed.eyebrow : DEFAULT_ENVELOPE.eyebrow,
        body: typeof parsed.body === "string" && parsed.body.trim() ? parsed.body : DEFAULT_ENVELOPE.body,
        sign: typeof parsed.sign === "string" && parsed.sign.trim() ? parsed.sign : DEFAULT_ENVELOPE.sign
      };
    } catch {
      return { ...DEFAULT_ENVELOPE };
    }
  }

  function saveEnvelopeConfig(cfg) {
    try {
      localStorage.setItem(ENVELOPE_KEY, JSON.stringify(cfg));
    } catch {
      // Ignore storage quota errors gracefully
    }
  }

  function applyEnvelopeContent(visitorName) {
    const cfg = loadEnvelopeConfig();
    const safeName = visitorName || state.currentUserName || "friend";
    const eyebrowEl = $("letter-eyebrow");
    const bodyEl = $("letter-body");
    const signEl = $("letter-sign");
    if (eyebrowEl) eyebrowEl.textContent = cfg.eyebrow;
    if (signEl) signEl.textContent = cfg.sign;
    if (bodyEl) {
      const rendered = escapeHtml(cfg.body.replace(/\{name\}/gi, safeName)).replace(/\n/g, "<br />");
      bodyEl.innerHTML = rendered;
    }
  }

  function loadLogs() {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      const parsed = raw ? JSON.parse(raw) : [];
      return Array.isArray(parsed) ? parsed : [];
    } catch {
      return [];
    }
  }

  function saveLogs(logs) {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(logs));
    } catch {
      // Ignore storage quota errors gracefully
    }
  }

  function formatTimestamp(isoString) {
    try {
      const d = new Date(isoString);
      return d.toLocaleString(undefined, {
        day: "2-digit",
        month: "short",
        year: "numeric",
        hour: "2-digit",
        minute: "2-digit",
        second: "2-digit"
      });
    } catch {
      return isoString || "—";
    }
  }

  function createSessionLog(name) {
    const logs = loadLogs();
    const id = "s_" + Date.now() + "_" + Math.random().toString(36).slice(2, 7);
    const entry = {
      id,
      name,
      envelopeOpened: false,
      envelopeOpenedAt: null,
      noClicks: 0,
      saidYes: false,
      chosenDate: "",
      chosenDay: "",
      chosenMonth: "",
      chosenYear: "",
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString()
    };
    logs.unshift(entry);
    saveLogs(logs);
    state.sessionId = id;

    const fb = getFirebase();
    if (fb) {
      fb.createVisitor(entry).catch((err) => console.error("Firebase createVisitor error:", err));
    }
  }

  function updateSessionLog(patch) {
    if (!state.sessionId) return;
    const logs = loadLogs();
    const idx = logs.findIndex((item) => item.id === state.sessionId);
    if (idx !== -1) {
      logs[idx] = {
        ...logs[idx],
        ...patch,
        updatedAt: new Date().toISOString()
      };
      saveLogs(logs);
    }

    const fb = getFirebase();
    if (fb) {
      fb.updateVisitor(state.sessionId, patch).catch((err) => console.error("Firebase updateVisitor error:", err));
    }
  }

  // ==================== NAVIGATION ====================
  function showView(viewKey) {
    // Reset floating No button when leaving ask page
    if (viewKey !== "ask") {
      resetNoButtonPosition();
    }

    Object.entries(views).forEach(([key, el]) => {
      el.classList.toggle("active", key === viewKey);
    });

    const isAdmin = viewKey === "admin";
    document.body.classList.toggle("admin-mode", isAdmin);

    if (isAdmin) {
      populateEnvelopeEditor();
      renderAdminDashboard();
    }
  }

  document.querySelectorAll("[data-nav]").forEach((btn) => {
    btn.addEventListener("click", () => {
      const target = btn.getAttribute("data-nav");
      if (target && views[target]) {
        playPopSound();
        showView(target);
      }
    });
  });

  // ==================== PAGE 1: WELCOME ====================
  const nameForm = $("name-form");
  const nameInput = $("name-input");
  const nameError = $("name-error");

  // Initial celebratory confetti burst on load
  setTimeout(() => {
    partyPopperCannons();
  }, 350);

  nameForm.addEventListener("submit", (e) => {
    e.preventDefault();
    const rawName = nameInput.value.trim();

    if (!rawName) {
      nameError.hidden = false;
      nameInput.focus();
      return;
    }
    nameError.hidden = true;

    // Secret trigger: if user writes "mehul" or "Mehul"
    if (rawName.toLowerCase() === "mehul") {
      playSuccessChord();
      showView("admin");
      return;
    }

    state.currentUserName = rawName;
    createSessionLog(rawName);
    resetEnvelopeChallenge();
    resetAskPage();

    $("user-name-display").textContent = rawName;
    applyEnvelopeContent(rawName);
    $("final-name-display").textContent = rawName;

    playPopSound();
    showView("envelope");
  });

  // ==================== PAGE 2: ENVELOPE (10 TAPS UNDER 2S) ====================
  const envelopeBtn = $("envelope-btn");
  const tapCountEl = $("tap-count");
  const tapTimerEl = $("tap-timer");
  const timerFillEl = $("timer-fill");
  const envFeedbackEl = $("envelope-feedback");
  const CHALLENGE_TAPS = 10;
  const CHALLENGE_MS = 2000;

  function stopTapTimer() {
    if (state.tapTimerRAF) {
      cancelAnimationFrame(state.tapTimerRAF);
      state.tapTimerRAF = null;
    }
  }

  function resetEnvelopeChallenge() {
    stopTapTimer();
    state.tapCount = 0;
    state.tapWindowStart = null;
    state.envelopeOpened = false;
    tapCountEl.textContent = "0";
    tapTimerEl.textContent = "2.0s";
    timerFillEl.style.width = "100%";
    envelopeBtn.classList.remove("opened", "shake", "tap-pop");
    envFeedbackEl.textContent = "";
    envFeedbackEl.classList.remove("success");
    $("envelope-instruction").innerHTML =
      "Tap the envelope <strong>10 times fast</strong> under <strong>2 seconds</strong> to open it!";
  }

  function tickTapTimer() {
    if (state.envelopeOpened || !state.tapWindowStart) return;
    const elapsed = performance.now() - state.tapWindowStart;
    const remaining = Math.max(0, CHALLENGE_MS - elapsed);

    tapTimerEl.textContent = (remaining / 1000).toFixed(1) + "s";
    timerFillEl.style.width = (remaining / CHALLENGE_MS) * 100 + "%";

    if (remaining <= 0) {
      // Failed within 2 seconds -> shake & reset
      stopTapTimer();
      state.tapCount = 0;
      state.tapWindowStart = null;
      tapCountEl.textContent = "0";
      tapTimerEl.textContent = "2.0s";
      timerFillEl.style.width = "100%";

      envelopeBtn.classList.remove("shake");
      void envelopeBtn.offsetWidth;
      envelopeBtn.classList.add("shake");
      envFeedbackEl.textContent = "Too slow! Try tapping 10 times faster under 2 seconds! ⚡";
      envFeedbackEl.classList.remove("success");
      playOopsSound();
      return;
    }

    state.tapTimerRAF = requestAnimationFrame(tickTapTimer);
  }

  function openEnvelope() {
    stopTapTimer();
    state.envelopeOpened = true;
    envelopeBtn.classList.add("opened");
    tapTimerEl.textContent = "Done!";
    timerFillEl.style.width = "100%";
    envFeedbackEl.textContent = "Yay! Envelope opened! Press Next when ready 💖";
    envFeedbackEl.classList.add("success");
    $("envelope-instruction").innerHTML = "<strong>Unlocked! ✨</strong> Read your New Year note below.";

    const rect = envelopeBtn.getBoundingClientRect();
    spawnConfettiBurst(rect.left + rect.width / 2, rect.top + rect.height / 2, 95, 140);
    playSuccessChord();

    updateSessionLog({
      envelopeOpened: true,
      envelopeOpenedAt: new Date().toISOString()
    });
  }

  // Allow scrolling & selecting text inside the opened letter without re-triggering button click
  const envLetterEl = document.querySelector(".env-letter");
  if (envLetterEl) {
    envLetterEl.addEventListener("click", (e) => {
      if (state.envelopeOpened) {
        e.stopPropagation();
      }
    });
  }

  envelopeBtn.addEventListener("click", () => {
    if (state.envelopeOpened) {
      // Play cute gentle confetti pop if already open
      const rect = envelopeBtn.getBoundingClientRect();
      spawnConfettiBurst(rect.left + rect.width / 2, rect.top + 30, 30, 100);
      playPopSound();
      return;
    }

    if (!state.tapWindowStart) {
      state.tapWindowStart = performance.now();
      envFeedbackEl.textContent = "Keep tapping!! ⚡";
      envFeedbackEl.classList.remove("success");
      tickTapTimer();
    }

    state.tapCount += 1;
    tapCountEl.textContent = String(Math.min(state.tapCount, CHALLENGE_TAPS));

    // Tactile pop animation
    envelopeBtn.classList.add("tap-pop");
    setTimeout(() => envelopeBtn.classList.remove("tap-pop"), 75);
    playTone(400 + state.tapCount * 42, 0.055, "triangle", 0.06);

    const rect = envelopeBtn.getBoundingClientRect();
    spawnConfettiBurst(
      rect.left + rect.width / 2 + (Math.random() - 0.5) * 80,
      rect.top + rect.height / 2,
      6,
      80
    );

    if (state.tapCount >= CHALLENGE_TAPS) {
      openEnvelope();
    }
  });

  // ==================== PAGE 3: GHOOMNE CHALEGI? ====================
  const askTitle = $("ask-title");
  const askCaption = $("ask-caption");
  const askCatImg = $("ask-cat-img");
  const musicNotes = $("music-notes");
  const yesBtn = $("yes-btn");
  const noBtn = $("no-btn");
  const choiceZone = $("choice-zone");
  const dateSection = $("date-section");
  const selectDay = $("select-day");
  const selectMonth = $("select-month");
  const selectYear = $("select-year");
  const dateValidationMsg = $("date-validation-msg");
  const askNextBtn = $("ask-next-btn");

  // Populate Month & Year dropdowns
  function initDateSelectors() {
    selectMonth.innerHTML = '<option value="">Month</option>';
    MONTHS.forEach((m, idx) => {
      const opt = document.createElement("option");
      opt.value = String(idx + 1);
      opt.textContent = m;
      selectMonth.appendChild(opt);
    });

    const currentYear = new Date().getFullYear();
    selectYear.innerHTML = '<option value="">Year</option>';
    for (let y = currentYear; y <= currentYear + 5; y++) {
      const opt = document.createElement("option");
      opt.value = String(y);
      opt.textContent = String(y);
      selectYear.appendChild(opt);
    }

    populateDayOptions();
  }

  function getDaysInMonth(month, year) {
    if (!month) return 31;
    const y = year ? Number(year) : 2028; // allow Feb 29 if year not chosen yet
    return new Date(y, Number(month), 0).getDate();
  }

  function populateDayOptions() {
    const prevDay = selectDay.value;
    const maxDays = getDaysInMonth(selectMonth.value, selectYear.value);
    selectDay.innerHTML = '<option value="">Day</option>';
    for (let d = 1; d <= maxDays; d++) {
      const opt = document.createElement("option");
      opt.value = String(d);
      opt.textContent = String(d).padStart(2, "0");
      selectDay.appendChild(opt);
    }
    if (prevDay && Number(prevDay) <= maxDays) {
      selectDay.value = prevDay;
    } else if (prevDay && Number(prevDay) > maxDays) {
      selectDay.value = "";
    }
  }

  function validateDateSelection() {
    const d = selectDay.value;
    const m = selectMonth.value;
    const y = selectYear.value;

    state.selectedDay = d;
    state.selectedMonth = m;
    state.selectedYear = y;

    const valid = Boolean(d && m && y && Number(d) <= getDaysInMonth(m, y));
    askNextBtn.disabled = !valid;

    if (valid) {
      const monthName = MONTHS[Number(m) - 1];
      const dateObj = new Date(Number(y), Number(m) - 1, Number(d));
      const weekday = dateObj.toLocaleDateString(undefined, { weekday: "long" });
      dateValidationMsg.textContent = `Selected: ${d} ${monthName} ${y} (${weekday}) ✓`;
      dateValidationMsg.classList.add("valid");
    } else {
      dateValidationMsg.textContent = "Please choose a valid Date, Month & Year to continue.";
      dateValidationMsg.classList.remove("valid");
    }
    return valid;
  }

  selectDay.addEventListener("change", validateDateSelection);
  selectMonth.addEventListener("change", () => {
    populateDayOptions();
    validateDateSelection();
  });
  selectYear.addEventListener("change", () => {
    populateDayOptions();
    validateDateSelection();
  });

  function resetNoButtonPosition() {
    noBtn.classList.remove("floating");
    noBtn.style.left = "";
    noBtn.style.top = "";
  }

  function moveNoButtonRandomly() {
    const rect = noBtn.getBoundingClientRect();
    const catRect = $("ask-cat-frame").getBoundingClientRect();
    const btnW = rect.width || 120;
    const btnH = rect.height || 48;
    const pad = 20;
    const maxX = Math.max(pad, window.innerWidth - btnW - pad);
    const maxY = Math.max(pad, window.innerHeight - btnH - pad);

    let randomX = pad;
    let randomY = pad;
    for (let attempt = 0; attempt < 20; attempt++) {
      randomX = Math.floor(pad + Math.random() * (maxX - pad));
      randomY = Math.floor(pad + Math.random() * (maxY - pad));
      const overlapsCat =
        randomX < catRect.right + 16 &&
        randomX + btnW > catRect.left - 16 &&
        randomY < catRect.bottom + 16 &&
        randomY + btnH > catRect.top - 16;
      if (!overlapsCat) break;
    }

    noBtn.classList.add("floating");
    noBtn.style.left = randomX + "px";
    noBtn.style.top = randomY + "px";
  }

  function resetAskPage() {
    state.saidYes = false;
    state.noClicks = 0;
    state.selectedDay = "";
    state.selectedMonth = "";
    state.selectedYear = "";

    resetNoButtonPosition();
    choiceZone.hidden = false;
    noBtn.hidden = false;
    yesBtn.style.transform = "";
    dateSection.hidden = true;
    musicNotes.hidden = true;

    askCatImg.src = "assets/cat-pleading.jpg";
    askCatImg.alt = "Cute pleading cat asking a question";
    askCatImg.classList.remove("cat-happy-dance");
    askCatImg.classList.add("cat-bob");

    askTitle.textContent = "Ghoomne chalegi ?";
    askCaption.textContent = "Soch samajh ke choose karna 🥺";
    askCaption.hidden = false;

    selectDay.value = "";
    selectMonth.value = "";
    selectYear.value = "";
    populateDayOptions();
    validateDateSelection();
  }

  noBtn.addEventListener("click", () => {
    state.noClicks += 1;
    moveNoButtonRandomly();

    // Switch to funny shocked cat meme
    askCatImg.src = "assets/cat-no-reaction.jpg";
    askCatImg.alt = "Shocked funny cat reaction meme";
    askCaption.textContent = NO_REACTIONS[(state.noClicks - 1) % NO_REACTIONS.length];

    // Gently grow Yes button to make it irresistibly inviting
    const scale = Math.min(1.45, 1 + state.noClicks * 0.06);
    yesBtn.style.transform = `scale(${scale})`;

    playOopsSound();
    updateSessionLog({ noClicks: state.noClicks });
  });

  yesBtn.addEventListener("click", () => {
    state.saidYes = true;
    resetNoButtonPosition();
    choiceZone.hidden = true;
    noBtn.hidden = true;

    // Party popper animation + Happy Happy Dancing Cat!
    partyPopperCannons();
    playSuccessChord();

    askCatImg.src = "assets/cat-happy-dance.jpg";
    askCatImg.alt = "Happy happy dancing cat celebrating";
    askCatImg.classList.remove("cat-bob");
    askCatImg.classList.add("cat-happy-dance");
    musicNotes.hidden = false;

    askTitle.textContent = "YAAAY! Happy Happy Happy!! 🎉";
    askCaption.textContent = "";
    askCaption.hidden = true;
    dateSection.hidden = false;

    updateSessionLog({ saidYes: true });
    validateDateSelection();
  });

  askNextBtn.addEventListener("click", () => {
    if (!validateDateSelection()) return;

    const monthName = MONTHS[Number(state.selectedMonth) - 1];
    const formattedDate = `${state.selectedDay} ${monthName} ${state.selectedYear}`;

    updateSessionLog({
      saidYes: true,
      chosenDay: state.selectedDay,
      chosenMonth: monthName,
      chosenYear: state.selectedYear,
      chosenDate: formattedDate
    });

    $("final-date-display").textContent = formattedDate;
    partyPopperCannons();
    playSuccessChord();
    showView("final");
  });

  // ==================== PAGE 4: FINAL ====================
  $("replay-confetti-btn").addEventListener("click", () => {
    partyPopperCannons();
    playSuccessChord();
  });

  $("restart-btn").addEventListener("click", () => {
    playPopSound();
    nameInput.value = "";
    showView("welcome");
    nameInput.focus();
  });

  // ==================== SECRET ADMIN DASHBOARD (MEHUL) ====================
  function escapeHtml(str) {
    return String(str ?? "")
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;")
      .replace(/'/g, "&#39;");
  }

  function populateEnvelopeEditor() {
    const cfg = loadEnvelopeConfig();
    const eyeInput = $("env-edit-eyebrow");
    const bodyInput = $("env-edit-body");
    const signInput = $("env-edit-sign");
    if (eyeInput) eyeInput.value = cfg.eyebrow;
    if (bodyInput) bodyInput.value = cfg.body;
    if (signInput) signInput.value = cfg.sign;
  }

  function showEditorStatus(msg) {
    const status = $("editor-status");
    if (!status) return;
    status.textContent = msg;
    status.hidden = false;
    clearTimeout(showEditorStatus._t);
    showEditorStatus._t = setTimeout(() => {
      status.hidden = true;
    }, 2400);
  }

  let envelopeSyncTimer = null;
  function syncEnvelopeEditorLive(immediate = false) {
    const cfg = {
      eyebrow: $("env-edit-eyebrow").value.trim() || DEFAULT_ENVELOPE.eyebrow,
      body: $("env-edit-body").value || DEFAULT_ENVELOPE.body,
      sign: $("env-edit-sign").value.trim() || DEFAULT_ENVELOPE.sign
    };
    saveEnvelopeConfig(cfg);
    applyEnvelopeContent(state.currentUserName || "friend");

    const fb = getFirebase();
    if (fb) {
      clearTimeout(envelopeSyncTimer);
      const push = () => {
        fb.saveEnvelope(cfg).catch((err) => console.error("Firebase saveEnvelope error:", err));
      };
      if (immediate) {
        push();
      } else {
        envelopeSyncTimer = setTimeout(push, 400);
      }
    }
  }

  ["env-edit-eyebrow", "env-edit-body", "env-edit-sign"].forEach((id) => {
    const el = $(id);
    if (el) {
      el.addEventListener("input", () => {
        syncEnvelopeEditorLive(false);
        showEditorStatus("Updated live ✓");
      });
    }
  });

  $("env-edit-save-btn").addEventListener("click", () => {
    syncEnvelopeEditorLive(true);
    playSuccessChord();
    showEditorStatus(getFirebase() ? "Saved to Firebase ✓" : "Saved ✓");
  });

  $("env-edit-reset-btn").addEventListener("click", () => {
    localStorage.removeItem(ENVELOPE_KEY);
    populateEnvelopeEditor();
    applyEnvelopeContent(state.currentUserName || "friend");
    const fb = getFirebase();
    if (fb) {
      fb.resetEnvelope(DEFAULT_ENVELOPE).catch((err) => console.error("Firebase resetEnvelope error:", err));
    }
    playPopSound();
    showEditorStatus("Reset to default");
  });

  // Sync envelope text & visitor logs in real time across open tabs
  window.addEventListener("storage", (e) => {
    if (e.key === ENVELOPE_KEY) {
      applyEnvelopeContent(state.currentUserName || "friend");
      if (views.admin.classList.contains("active")) {
        populateEnvelopeEditor();
      }
    }
    if (e.key === STORAGE_KEY && views.admin.classList.contains("active")) {
      renderAdminDashboard();
    }
  });

  function getActiveLogs() {
    if (getFirebase() && Array.isArray(state.remoteLogs)) {
      return state.remoteLogs;
    }
    return loadLogs();
  }

  function renderAdminDashboard() {
    updateBackendStatusPill();
    const logs = getActiveLogs();

    // Update KPI stats
    $("stat-total").textContent = String(logs.length);
    $("stat-opened").textContent = String(logs.filter((l) => l.envelopeOpened).length);
    $("stat-yes").textContent = String(logs.filter((l) => l.saidYes).length);
    $("stat-dates").textContent = String(logs.filter((l) => l.chosenDate).length);

    // Apply search & filter
    const q = state.adminSearch.trim().toLowerCase();
    const filtered = logs.filter((l) => {
      if (state.adminFilter === "opened" && !l.envelopeOpened) return false;
      if (state.adminFilter === "yes" && !l.saidYes) return false;
      if (state.adminFilter === "dated" && !l.chosenDate) return false;
      if (q) {
        const hay = `${l.name} ${l.chosenDate}`.toLowerCase();
        return hay.includes(q);
      }
      return true;
    });

    const tbody = $("admin-tbody");
    const emptyEl = $("admin-empty");

    if (filtered.length === 0) {
      tbody.innerHTML = "";
      emptyEl.hidden = false;
      return;
    }

    emptyEl.hidden = true;
    tbody.innerHTML = filtered
      .map((item, index) => {
        const openedBadge = item.envelopeOpened
          ? '<span class="pill pill-yes">Opened ✓</span>'
          : '<span class="pill pill-no">Not opened</span>';
        const yesBadge = item.saidYes
          ? '<span class="pill pill-pink">Yes! 💖</span>'
          : '<span class="pill pill-no">Pending</span>';
        const dateCell = item.chosenDate ? `<strong>${escapeHtml(item.chosenDate)}</strong>` : "—";
        const timeStr = formatTimestamp(item.updatedAt || item.createdAt);

        return `
          <tr>
            <td>${index + 1}</td>
            <td><strong>${escapeHtml(item.name)}</strong></td>
            <td>${openedBadge}</td>
            <td>${Number(item.noClicks || 0)}</td>
            <td>${yesBadge}</td>
            <td>${dateCell}</td>
            <td>${escapeHtml(timeStr)}</td>
            <td><button type="button" class="row-delete-btn" data-delete-id="${escapeHtml(item.id)}" aria-label="Delete ${escapeHtml(item.name)}">Delete</button></td>
          </tr>
        `;
      })
      .join("");

    tbody.querySelectorAll(".row-delete-btn").forEach((btn) => {
      btn.addEventListener("click", async () => {
        const id = btn.getAttribute("data-delete-id");
        if (!id) return;
        const fb = getFirebase();
        if (fb) {
          try {
            await fb.deleteVisitor(id);
          } catch (err) {
            console.error("Firebase deleteVisitor error:", err);
          }
        }
        const nextLogs = loadLogs().filter((entry) => entry.id !== id);
        saveLogs(nextLogs);
        if (Array.isArray(state.remoteLogs)) {
          state.remoteLogs = state.remoteLogs.filter((entry) => entry.id !== id);
        }
        playPopSound();
        renderAdminDashboard();
      });
    });
  }

  $("admin-search").addEventListener("input", (e) => {
    state.adminSearch = e.target.value;
    renderAdminDashboard();
  });

  document.querySelectorAll(".filter-pill").forEach((pill) => {
    pill.addEventListener("click", () => {
      document.querySelectorAll(".filter-pill").forEach((p) => p.classList.remove("active"));
      pill.classList.add("active");
      state.adminFilter = pill.getAttribute("data-filter") || "all";
      renderAdminDashboard();
    });
  });

  $("admin-exit-btn").addEventListener("click", () => {
    nameInput.value = "";
    showView("welcome");
    nameInput.focus();
  });

  $("admin-clear-btn").addEventListener("click", async () => {
    if (confirm("Clear all saved visitor logs?")) {
      const fb = getFirebase();
      if (fb) {
        try {
          await fb.clearAllVisitors();
        } catch (err) {
          console.error("Firebase clearAllVisitors error:", err);
        }
      }
      localStorage.removeItem(STORAGE_KEY);
      if (Array.isArray(state.remoteLogs)) {
        state.remoteLogs = [];
      }
      renderAdminDashboard();
    }
  });

  $("admin-export-btn").addEventListener("click", () => {
    const logs = getActiveLogs();
    if (!logs.length) {
      alert("No visitor records to export yet.");
      return;
    }
    const headers = ["Name", "EnvelopeOpened", "NoClicks", "SaidYes", "ChosenDate", "Timestamp"];
    const rows = logs.map((l) => [
      `"${String(l.name || "").replace(/"/g, '""')}"`,
      l.envelopeOpened ? "Yes" : "No",
      l.noClicks || 0,
      l.saidYes ? "Yes" : "No",
      `"${String(l.chosenDate || "").replace(/"/g, '""')}"`,
      `"${formatTimestamp(l.updatedAt || l.createdAt).replace(/"/g, '""')}"`
    ]);
    const csv = [headers.join(","), ...rows.map((r) => r.join(","))].join("\n");
    const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = "new-year-visitor-logs.csv";
    document.body.appendChild(a);
    a.click();
    a.remove();
    URL.revokeObjectURL(url);
  });

  function attachFirebaseListeners() {
    const fb = getFirebase();
    updateBackendStatusPill();
    if (!fb) return;

    if (unsubscribeVisitors) unsubscribeVisitors();
    unsubscribeVisitors = fb.subscribeVisitors((rows) => {
      state.remoteLogs = rows;
      if (views.admin.classList.contains("active")) {
        renderAdminDashboard();
      }
    });

    if (unsubscribeEnvelope) unsubscribeEnvelope();
    unsubscribeEnvelope = fb.subscribeEnvelope((remoteCfg) => {
      if (!remoteCfg || typeof remoteCfg !== "object") return;
      const merged = {
        eyebrow: typeof remoteCfg.eyebrow === "string" && remoteCfg.eyebrow.trim() ? remoteCfg.eyebrow : DEFAULT_ENVELOPE.eyebrow,
        body: typeof remoteCfg.body === "string" ? remoteCfg.body : DEFAULT_ENVELOPE.body,
        sign: typeof remoteCfg.sign === "string" && remoteCfg.sign.trim() ? remoteCfg.sign : DEFAULT_ENVELOPE.sign
      };
      saveEnvelopeConfig(merged);
      applyEnvelopeContent(state.currentUserName || "friend");
      if (views.admin.classList.contains("active")) {
        const activeId = document.activeElement ? document.activeElement.id : "";
        if (!["env-edit-eyebrow", "env-edit-body", "env-edit-sign"].includes(activeId)) {
          populateEnvelopeEditor();
        }
      }
    });
  }

  window.addEventListener("ny-firebase-ready", (e) => {
    if (e.detail && e.detail.enabled) {
      attachFirebaseListeners();
    } else {
      updateBackendStatusPill();
    }
  });

  // Init
  initDateSelectors();
  applyEnvelopeContent("friend");
  updateBackendStatusPill();
  if (getFirebase()) {
    attachFirebaseListeners();
  }
})();
