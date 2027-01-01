// ==================== MAIN APPLICATION (數學探險室) ====================
// Dual profiles (Victoria -> G4 default, Amelia -> G1 default)
// Independent localStorage key: math_adventure_profiles_v1
// Daily anti-farming coins, stars/gold stars, strict fraction/ratio grading,
// iPad scratchpad & optional floating math keypad.

const STORAGE_KEY_MATH = "math_adventure_profiles_v1";

const PROFILES = [
    {
        id: "victoria",
        name: "Victoria",
        defaultGradeId: "g4",
        allowedGradeIds: ["g4", "g5", "g6"],
        gradeLabel: "四～六年級",
        badgeClass: "from-teal-500 to-cyan-600",
        pillBg: "bg-teal-50 border-teal-200 text-teal-900"
    },
    {
        id: "amelia",
        name: "Amelia",
        defaultGradeId: "g1",
        allowedGradeIds: null,
        gradeLabel: "預設一年級",
        badgeClass: "from-emerald-400 to-teal-500",
        pillBg: "bg-emerald-50 border-emerald-200 text-emerald-900"
    }
];

const RANKS = [
    { min: 0,  icon: "🌱", title: "數學新手" },
    { min: 6,  icon: "🧭", title: "算數探險家" },
    { min: 16, icon: "🚀", title: "計算小隊長" },
    { min: 30, icon: "⚡", title: "速算特攻隊" },
    { min: 50, icon: "🏆", title: "數學小達人" },
    { min: 70, icon: "👑", title: "計算大王者" }
];

// ==================== APP STATE ====================
let activeProfileId = "victoria";
let hasChosenProfileThisSession = false;
let currentGradeId = "g4";
let currentUnitId = "g4-u1";
let currentStage = "basic"; // 'basic' | 'advanced'

let drawerSelectedGradeId = "g4";
let activeQuestions = [];
let isRetryRound = false;
let isGraded = false;
let currentRoundClaim = { firstSubmitted: false, firstScore: 0, retryClaimed: false };

let globalPencilOnly = false;
let dockPadOpen = false;
let keypadOpen = false;
let lastFocusedInput = null;
let toastTimer = null;

function createEmptyProfileState(defaultGradeId = "g4") {
    const grade = window.MATH_GRADES.find(g => g.id === defaultGradeId) || window.MATH_GRADES[0];
    return {
        lastGradeId: grade.id,
        lastUnitId: grade.units[0].id,
        pinnedGradeId: null,
        pinnedUnitId: null,
        streak: 0,
        lastPracticeDate: null,
        coins: 30,
        claimedNewYearWish2026: false,
        scratchTickets: 1,         // 1 free welcome trial scratch card per kid!
        scratchPerfectProgress: 0, // 0..4 (every 5 first-try 100% earns +1 scratch card)
        scratchWelcomeGranted: true,
        dailyCoinClaims: {}, // legacy / reserved
        progress: {},        // `${unitId}` -> { basic: 0|1|2, advanced: 0|1|2 } (1=pass star, 2=perfect gold star)
        history: [],         // [{ date, time, unitId, gradeShort, unitCode, unitTitle, stage, isRetry, correct, total, score }]
        pet: null
    };
}

let appStorage = {
    version: 1,
    soundEnabled: true,
    profiles: {
        victoria: createEmptyProfileState("g4"),
        amelia: createEmptyProfileState("g1")
    }
};

let userState = appStorage.profiles.victoria;

// ==================== UTILITIES ====================
function getTodayStr() {
    const d = new Date();
    const y = d.getFullYear();
    const m = String(d.getMonth() + 1).padStart(2, "0");
    const day = String(d.getDate()).padStart(2, "0");
    return `${y}-${m}-${day}`;
}

function getCurrentTimeStr() {
    const d = new Date();
    const hh = String(d.getHours()).padStart(2, "0");
    const mm = String(d.getMinutes()).padStart(2, "0");
    return `${hh}:${mm}`;
}

function getYesterdayStr() {
    const d = new Date(Date.now() - 86400000);
    const y = d.getFullYear();
    const m = String(d.getMonth() + 1).padStart(2, "0");
    const day = String(d.getDate()).padStart(2, "0");
    return `${y}-${m}-${day}`;
}

function escapeHtml(str) {
    return String(str ?? "")
        .replace(/&/g, "&amp;")
        .replace(/</g, "&lt;")
        .replace(/>/g, "&gt;")
        .replace(/"/g, "&quot;");
}

function getActiveProfileMeta() {
    return PROFILES.find(p => p.id === activeProfileId) || PROFILES[0];
}

function getAllowedGradesForActiveProfile() {
    const meta = getActiveProfileMeta();
    if (!Array.isArray(meta.allowedGradeIds) || meta.allowedGradeIds.length === 0) {
        return window.MATH_GRADES;
    }
    return window.MATH_GRADES.filter(g => meta.allowedGradeIds.includes(g.id));
}

function isGradeAllowedForActiveProfile(gradeId) {
    return getAllowedGradesForActiveProfile().some(g => g.id === gradeId);
}

function getActiveProfileState() {
    if (!appStorage.profiles[activeProfileId]) {
        const meta = getActiveProfileMeta();
        appStorage.profiles[activeProfileId] = createEmptyProfileState(meta.defaultGradeId);
    }
    userState = appStorage.profiles[activeProfileId];
    return userState;
}

function loadAppStorage() {
    try {
        const raw = localStorage.getItem(STORAGE_KEY_MATH);
        if (raw) {
            const parsed = JSON.parse(raw);
            appStorage.soundEnabled = parsed.soundEnabled !== false;
            PROFILES.forEach(p => {
                const base = createEmptyProfileState(p.defaultGradeId);
                const saved = parsed.profiles?.[p.id] || {};
                const merged = {
                    ...base,
                    ...saved,
                    progress: saved.progress || {},
                    dailyCoinClaims: saved.dailyCoinClaims || {},
                    history: Array.isArray(saved.history) ? saved.history : []
                };
                // Grant 1 free welcome scratch card to existing profiles migrating to scratch-card update!
                if (!saved.scratchWelcomeGranted) {
                    merged.scratchWelcomeGranted = true;
                    merged.scratchTickets = (Number(saved.scratchTickets) || 0) + 1;
                    merged.scratchPerfectProgress = Number(saved.scratchPerfectProgress) || 0;
                }
                appStorage.profiles[p.id] = merged;
            });
        }
    } catch (e) {
        console.warn("Could not load math profiles:", e);
    }
    userState = getActiveProfileState();
}

function saveAppStorage() {
    try {
        localStorage.setItem(STORAGE_KEY_MATH, JSON.stringify(appStorage));
    } catch (e) {
        console.warn("Could not save math profiles:", e);
    }
}

// ==================== SOUND & CONFETTI ====================
let audioCtx = null;
function playChime(type = "pop") {
    if (!appStorage.soundEnabled) return;
    try {
        const AudioCtx = window.AudioContext || window.webkitAudioContext;
        if (!AudioCtx) return;
        if (!audioCtx) audioCtx = new AudioCtx();
        if (audioCtx.state === "suspended") audioCtx.resume();

        const now = audioCtx.currentTime;
        const notes = type === "perfect"
            ? [523.25, 659.25, 783.99, 1046.5]
            : type === "pass"
                ? [523.25, 659.25, 783.99]
                : type === "wrong"
                    ? [280, 220]
                    : [620];

        notes.forEach((freq, idx) => {
            const osc = audioCtx.createOscillator();
            const gain = audioCtx.createGain();
            osc.type = type === "wrong" ? "triangle" : "sine";
            osc.frequency.setValueAtTime(freq, now + idx * 0.085);
            gain.gain.setValueAtTime(0.001, now + idx * 0.085);
            gain.gain.exponentialRampToValueAtTime(0.11, now + idx * 0.085 + 0.02);
            gain.gain.exponentialRampToValueAtTime(0.001, now + idx * 0.085 + 0.22);
            osc.connect(gain);
            gain.connect(audioCtx.destination);
            osc.start(now + idx * 0.085);
            osc.stop(now + idx * 0.085 + 0.25);
        });
    } catch (_) {}
}

function toggleSound() {
    appStorage.soundEnabled = !appStorage.soundEnabled;
    saveAppStorage();
    updateSoundButton();
    if (appStorage.soundEnabled) playChime("pop");
}

function updateSoundButton() {
    const btn = document.getElementById("btn-sound-toggle");
    if (btn) btn.textContent = appStorage.soundEnabled ? "🔊" : "🔇";
}

function launchConfetti(count = 75) {
    const canvas = document.getElementById("confetti-canvas");
    if (!canvas) return;
    canvas.classList.remove("hidden");
    const ctx = canvas.getContext("2d");
    canvas.width = window.innerWidth;
    canvas.height = window.innerHeight;
    const colors = ["#0d9488", "#14b8a6", "#f59e0b", "#38bdf8", "#f43f5e", "#a855f7"];
    const pieces = Array.from({ length: count }, () => ({
        x: Math.random() * canvas.width,
        y: -20 - Math.random() * 140,
        vx: (Math.random() - 0.5) * 4,
        vy: 3 + Math.random() * 4,
        size: 6 + Math.random() * 6,
        rot: Math.random() * 360,
        vrot: (Math.random() - 0.5) * 10,
        color: colors[Math.floor(Math.random() * colors.length)]
    }));
    let frames = 0;
    function tick() {
        frames++;
        ctx.clearRect(0, 0, canvas.width, canvas.height);
        let alive = false;
        for (const p of pieces) {
            p.x += p.vx;
            p.y += p.vy;
            p.rot += p.vrot;
            if (p.y < canvas.height + 30) alive = true;
            ctx.save();
            ctx.translate(p.x, p.y);
            ctx.rotate((p.rot * Math.PI) / 180);
            ctx.fillStyle = p.color;
            ctx.fillRect(-p.size / 2, -p.size / 2, p.size, p.size * 0.65);
            ctx.restore();
        }
        if (alive && frames < 160) requestAnimationFrame(tick);
        else canvas.classList.add("hidden");
    }
    requestAnimationFrame(tick);
}

// ==================== TOAST & MODAL ====================
function showToast(msg, duration = 3000) {
    const banner = document.getElementById("toast-banner");
    const text = document.getElementById("toast-message");
    if (!banner || !text) return;
    text.textContent = msg;
    banner.classList.remove("hidden");
    if (toastTimer) clearTimeout(toastTimer);
    toastTimer = setTimeout(() => banner.classList.add("hidden"), duration);
}

function hideToast() {
    document.getElementById("toast-banner")?.classList.add("hidden");
}

function openConfirmModal(title, body, confirmLabel, onConfirm) {
    document.getElementById("modal-title").textContent = title;
    document.getElementById("modal-body").textContent = body;
    const btn = document.getElementById("modal-confirm-btn");
    btn.textContent = confirmLabel || "確認";
    btn.onclick = () => {
        closeModal();
        if (onConfirm) onConfirm();
    };
    document.getElementById("custom-modal").classList.remove("hidden");
}

function closeModal() {
    document.getElementById("custom-modal").classList.add("hidden");
}

// ==================== PROFILE SWITCHER ====================
function computeProfileSummary(profileId) {
    const st = appStorage.profiles[profileId] || createEmptyProfileState();
    let totalStars = 0;
    let perfectCount = 0;
    Object.values(st.progress || {}).forEach(p => {
        if (p.basic > 0) totalStars++;
        if (p.advanced > 0) totalStars++;
        if (p.basic === 2) perfectCount++;
        if (p.advanced === 2) perfectCount++;
    });
    return { totalStars, perfectCount, coins: st.coins || 0, streak: st.streak || 0, pet: st.pet };
}

function openProfileChooser() {
    renderProfileChooserCards();
    document.getElementById("btn-close-profile-chooser").classList.toggle("hidden", !hasChosenProfileThisSession);
    document.getElementById("profile-chooser-overlay").classList.remove("hidden");
}

function closeProfileChooser() {
    if (!hasChosenProfileThisSession) return;
    document.getElementById("profile-chooser-overlay").classList.add("hidden");
}

function renderProfileChooserCards() {
    const container = document.getElementById("profile-chooser-cards");
    if (!container) return;
    container.innerHTML = PROFILES.map(meta => {
        const info = computeProfileSummary(meta.id);
        const petHtml = info.pet
            ? `<div class="w-24 h-24 mx-auto">${window.renderPetSvg(info.pet.species, "happy", "w-24 h-24", info.pet)}</div>
               <div class="text-xs font-extrabold text-amber-700 bg-amber-50 border border-amber-200 px-2.5 py-0.5 rounded-full inline-block">
                   ${window.PET_CATALOG[info.pet.species]?.emoji || "🐾"} ${escapeHtml(info.pet.name)} · Lv.${info.pet.level || 1}
               </div>`
            : `<div class="w-24 h-24 mx-auto rounded-3xl bg-gradient-to-br ${meta.badgeClass} text-white flex items-center justify-center text-4xl font-black shadow-md">
                   ${meta.name[0]}
               </div>
               <div class="text-xs font-extrabold text-brand-700 bg-brand-50 border border-brand-200 px-2.5 py-0.5 rounded-full inline-block">
                   🎁 還沒領養小寵物
               </div>`;

        return `
            <button type="button" onclick="chooseProfile('${meta.id}')"
                class="group p-5 rounded-3xl border-2 border-slate-200 hover:border-brand-500 hover:bg-brand-50/40 bg-white shadow-sm hover:shadow-lg active:scale-98 transition flex flex-col items-center gap-2">
                ${petHtml}
                <div class="text-2xl font-black text-slate-800 group-hover:text-brand-700">${escapeHtml(meta.name)}</div>
                <div class="text-xs font-bold text-slate-400">${meta.gradeLabel}</div>
                <div class="flex items-center justify-center gap-3 text-xs font-extrabold text-slate-500 pt-0.5">
                    <span>⭐ ${info.totalStars}</span>
                    <span>🪙 ${info.coins}</span>
                    <span>🔥 ${info.streak}天</span>
                </div>
            </button>
        `;
    }).join("");
}

function chooseProfile(profileId) {
    activeProfileId = profileId;
    hasChosenProfileThisSession = true;
    userState = getActiveProfileState();
    const meta = getActiveProfileMeta();

    if (userState.pet) {
        window.refreshPetStatus(userState.pet);
        saveAppStorage();
    }

    document.getElementById("profile-chooser-overlay").classList.add("hidden");

    // Pick last visited unit (if allowed for this profile) or default grade's first unit
    const allowedGrades = getAllowedGradesForActiveProfile();
    const savedFound = userState.lastUnitId ? window.findMathUnit(userState.lastUnitId) : null;
    if (savedFound && isGradeAllowedForActiveProfile(savedFound.grade.id)) {
        currentGradeId = savedFound.grade.id;
        currentUnitId = savedFound.unit.id;
    } else {
        const g = allowedGrades.find(x => x.id === meta.defaultGradeId) || allowedGrades[0];
        currentGradeId = g.id;
        currentUnitId = g.units[0].id;
    }
    drawerSelectedGradeId = currentGradeId;
    currentStage = "basic";

    renderProfileHeaderUI();
    renderRewardsUI();
    selectUnit(currentUnitId, "basic");

    if (!userState.pet) {
        openAdoptModal();
    }
}

function renderProfileHeaderUI() {
    const meta = getActiveProfileMeta();
    const st = getActiveProfileState();
    const pill = document.getElementById("btn-profile-pill");
    if (pill) {
        pill.className = `flex items-center gap-1.5 px-2.5 sm:px-3 py-2 rounded-2xl border font-black text-xs sm:text-sm transition shrink-0 hover:brightness-95 ${meta.pillBg}`;
    }
    document.getElementById("header-profile-name").textContent = meta.name;
    document.getElementById("header-coin-count").textContent = st.coins || 0;
    document.getElementById("header-pet-emoji").textContent = st.pet
        ? (window.PET_CATALOG[st.pet.species]?.emoji || "🐾")
        : "🎁";
    document.getElementById("header-pet-label").textContent = st.pet ? st.pet.name : "領養寵物";
    document.getElementById("header-pet-dot").classList.toggle("hidden", !window.petNeedsAttention(st.pet, st));
}

function renderRewardsUI() {
    const summary = computeProfileSummary(activeProfileId);
    document.getElementById("header-star-count").textContent = summary.totalStars;
    document.getElementById("header-streak-count").textContent = summary.streak;
}

// ==================== GRADE & UNIT DRAWER ====================
function openDrawer() {
    drawerSelectedGradeId = currentGradeId;
    renderDrawer();
    document.getElementById("bookshelf-backdrop").classList.remove("hidden");
    const drawer = document.getElementById("bookshelf-drawer");
    drawer.classList.remove("drawer-closed");
    drawer.classList.add("drawer-open");
}

function closeDrawer() {
    document.getElementById("bookshelf-backdrop").classList.add("hidden");
    const drawer = document.getElementById("bookshelf-drawer");
    drawer.classList.remove("drawer-open");
    drawer.classList.add("drawer-closed");
}

function selectDrawerGrade(gradeId) {
    drawerSelectedGradeId = gradeId;
    renderDrawer();
}

function renderDrawer() {
    const st = getActiveProfileState();
    const allowedGrades = getAllowedGradesForActiveProfile();
    if (!allowedGrades.some(g => g.id === drawerSelectedGradeId)) {
        drawerSelectedGradeId = allowedGrades[0]?.id || currentGradeId;
    }

    const pinnedBox = document.getElementById("drawer-pinned-box");
    const pinnedFound = st.pinnedUnitId ? window.findMathUnit(st.pinnedUnitId) : null;
    if (pinnedFound && isGradeAllowedForActiveProfile(pinnedFound.grade.id)) {
        pinnedBox.classList.remove("hidden");
        pinnedBox.innerHTML = `
            <button type="button" onclick="selectUnit('${pinnedFound.unit.id}', 'basic'); closeDrawer();"
                class="w-full text-left px-3.5 py-2.5 rounded-2xl bg-amber-50 hover:bg-amber-100 border border-amber-200 flex items-center justify-between gap-2 transition">
                <div class="min-w-0">
                    <div class="text-[10px] font-black text-amber-700 uppercase">本週釘選進度</div>
                    <div class="text-xs font-black text-slate-800 truncate">${pinnedFound.grade.shortName} · ${pinnedFound.unit.code} ${escapeHtml(pinnedFound.unit.title)}</div>
                </div>
                <span class="text-xs font-black text-amber-700 shrink-0">前往 →</span>
            </button>
        `;
    } else {
        pinnedBox.classList.add("hidden");
    }

    // Grade tabs (filtered by active profile's allowed grades)
    const tabsEl = document.getElementById("drawer-grades-list");
    tabsEl.innerHTML = allowedGrades.map(g => {
        const selected = g.id === drawerSelectedGradeId;
        return `
            <button type="button" onclick="selectDrawerGrade('${g.id}')"
                class="px-3.5 py-2 rounded-xl text-xs font-black whitespace-nowrap transition shrink-0 ${
                    selected
                        ? "bg-brand-600 text-white shadow-xs"
                        : "bg-slate-100 text-slate-600 hover:bg-slate-200"
                }">
                ${g.shortName}
            </button>
        `;
    }).join("");

    const activeGrade = allowedGrades.find(g => g.id === drawerSelectedGradeId) || allowedGrades[0];
    let earnedStars = 0;
    const maxStars = activeGrade.units.length * 2;
    activeGrade.units.forEach(u => {
        const pr = st.progress[u.id] || {};
        if (pr.basic > 0) earnedStars++;
        if (pr.advanced > 0) earnedStars++;
    });

    document.getElementById("drawer-grade-summary").innerHTML = `
        <span class="font-extrabold text-slate-700">${escapeHtml(activeGrade.title)}</span>
        <span class="font-black text-brand-700">⭐ ${earnedStars} / ${maxStars}</span>
    `;

    // Units list
    const listEl = document.getElementById("drawer-units-container");
    listEl.innerHTML = activeGrade.units.map(u => {
        const isCurrent = u.id === currentUnitId;
        const pr = st.progress[u.id] || {};
        const s1 = pr.basic === 2 ? "🌟" : pr.basic === 1 ? "⭐" : "☆";
        const s2 = pr.advanced === 2 ? "🌟" : pr.advanced === 1 ? "⭐" : "☆";
        const isPinned = st.pinnedUnitId === u.id;
        return `
            <button type="button" onclick="selectUnit('${u.id}', 'basic'); closeDrawer();"
                class="w-full text-left p-3.5 rounded-2xl border transition flex items-center justify-between gap-3 ${
                    isCurrent
                        ? "bg-brand-50 border-brand-400 shadow-2xs"
                        : "bg-white border-slate-200 hover:border-brand-300 hover:bg-slate-50"
                }">
                <div class="min-w-0">
                    <div class="flex items-center gap-2">
                        <span class="px-2 py-0.5 rounded-lg text-[11px] font-black ${isCurrent ? "bg-brand-600 text-white" : "bg-slate-100 text-slate-600"}">${u.code}</span>
                        <span class="font-black text-sm text-slate-800 truncate">${escapeHtml(u.title)}</span>
                        ${isPinned ? `<span class="text-[10px] font-black text-amber-600 bg-amber-50 border border-amber-200 px-1.5 py-0.5 rounded-md">本週</span>` : ""}
                    </div>
                    <div class="text-xs text-slate-500 mt-1 truncate">${escapeHtml(u.desc)}</div>
                </div>
                <div class="text-sm tracking-widest shrink-0" title="基礎 / 進階星星">${s1}${s2}</div>
            </button>
        `;
    }).join("");
}

// ==================== UNIT NAVIGATION & STAGE SWITCH ====================
function selectUnit(unitId, stage = "basic") {
    const found = window.findMathUnit(unitId);
    if (!found || !isGradeAllowedForActiveProfile(found.grade.id)) return;
    currentGradeId = found.grade.id;
    currentUnitId = found.unit.id;
    currentStage = stage;

    const st = getActiveProfileState();
    st.lastGradeId = currentGradeId;
    st.lastUnitId = currentUnitId;
    saveAppStorage();

    renderUnitHeader();
    startNewQuizRound(false);
}

function switchStage(stage) {
    if (stage !== "basic" && stage !== "advanced") return;
    currentStage = stage;
    renderUnitHeader();
    startNewQuizRound(false);
}

function navigateAdjacentUnit(delta) {
    const allUnits = getAllowedGradesForActiveProfile().flatMap(g => g.units);
    const idx = allUnits.findIndex(u => u.id === currentUnitId);
    if (idx === -1) return;
    const next = allUnits[idx + delta];
    if (next) selectUnit(next.id, "basic");
}

function togglePinCurrentUnit() {
    const st = getActiveProfileState();
    if (st.pinnedUnitId === currentUnitId) {
        st.pinnedUnitId = null;
        st.pinnedGradeId = null;
        showToast("已取消本週進度釘選");
    } else {
        st.pinnedUnitId = currentUnitId;
        st.pinnedGradeId = currentGradeId;
        showToast("已將本單元設為本週進度！");
    }
    saveAppStorage();
    renderUnitHeader();
}

function jumpToPinnedUnit() {
    const st = getActiveProfileState();
    if (st.pinnedUnitId) selectUnit(st.pinnedUnitId, "basic");
}

function renderUnitHeader() {
    const found = window.findMathUnit(currentUnitId);
    if (!found) return;
    const { grade, unit } = found;
    const st = getActiveProfileState();
    const pr = st.progress[unit.id] || {};

    document.getElementById("header-unit-pill").textContent = `${grade.shortName} ${unit.code}`;
    document.getElementById("current-grade-label").textContent = `${grade.title}`;
    document.getElementById("current-unit-badge").textContent = unit.code;
    document.getElementById("current-unit-title").textContent = unit.title;
    document.getElementById("current-unit-desc").textContent = unit.desc;

    // Prev / Next availability (scoped to allowed grades for this profile)
    const allUnits = getAllowedGradesForActiveProfile().flatMap(g => g.units);
    const idx = allUnits.findIndex(u => u.id === currentUnitId);
    document.getElementById("btn-prev-unit").disabled = idx <= 0;
    document.getElementById("btn-next-unit").disabled = idx >= allUnits.length - 1;

    // Pin state
    const isPinned = st.pinnedUnitId === unit.id;
    const pinBtn = document.getElementById("btn-pin-unit");
    pinBtn.className = isPinned
        ? "px-3 py-1.5 rounded-xl text-xs font-extrabold border transition bg-amber-100 border-amber-300 text-amber-900"
        : "px-3 py-1.5 rounded-xl text-xs font-extrabold border transition bg-slate-50 border-slate-200 text-slate-600 hover:bg-amber-50 hover:border-amber-200 hover:text-amber-800";
    document.getElementById("btn-pin-label").textContent = isPinned ? "已設為本週進度" : "設為本週進度";

    // Pinned quick-return bar
    const returnBar = document.getElementById("pinned-return-bar");
    const pinnedFound = st.pinnedUnitId ? window.findMathUnit(st.pinnedUnitId) : null;
    if (pinnedFound && pinnedFound.unit.id !== currentUnitId && isGradeAllowedForActiveProfile(pinnedFound.grade.id)) {
        returnBar.classList.remove("hidden");
        document.getElementById("pinned-return-text").textContent =
            `本週進度：${pinnedFound.grade.shortName} ${pinnedFound.unit.code} ${pinnedFound.unit.title}`;
    } else {
        returnBar.classList.add("hidden");
    }

    // Stars strip
    const s1 = pr.basic === 2 ? "🌟" : pr.basic === 1 ? "⭐" : "☆";
    const s2 = pr.advanced === 2 ? "🌟" : pr.advanced === 1 ? "⭐" : "☆";
    document.getElementById("unit-stars-strip").innerHTML = `<span>本單元星星：</span><span class="text-sm tracking-widest">${s1}${s2}</span>`;

    // Stage tabs
    const basicBtn = document.getElementById("tab-stage-basic");
    const advBtn = document.getElementById("tab-stage-advanced");
    basicBtn.className = currentStage === "basic"
        ? "px-3 py-3 rounded-xl text-xs sm:text-sm font-extrabold transition flex items-center justify-center gap-1.5 bg-white text-brand-700 shadow-xs"
        : "px-3 py-3 rounded-xl text-xs sm:text-sm font-extrabold transition flex items-center justify-center gap-1.5 text-slate-600 hover:text-slate-900";
    advBtn.className = currentStage === "advanced"
        ? "px-3 py-3 rounded-xl text-xs sm:text-sm font-extrabold transition flex items-center justify-center gap-1.5 bg-white text-brand-700 shadow-xs"
        : "px-3 py-3 rounded-xl text-xs sm:text-sm font-extrabold transition flex items-center justify-center gap-1.5 text-slate-600 hover:text-slate-900";

    document.getElementById("tab-star-basic").textContent = pr.basic === 2 ? "🌟" : pr.basic === 1 ? "⭐" : "";
    document.getElementById("tab-star-advanced").textContent = pr.advanced === 2 ? "🌟" : pr.advanced === 1 ? "⭐" : "";

    document.getElementById("quiz-stage-heading").textContent = currentStage === "basic"
        ? `關卡一・基礎計算（${unit.basicDesc}）`
        : `關卡二・進階挖空／變形（${unit.advDesc}）`;
}

// ==================== QUIZ GENERATION & RENDERING ====================
function startNewQuizRound(retryOnly = false, missedList = null) {
    isRetryRound = retryOnly;
    isGraded = false;
    window.MathScratchpad.clearAllInline();

    if (retryOnly && Array.isArray(missedList) && missedList.length > 0) {
        activeQuestions = missedList;
    } else {
        activeQuestions = window.generateMathQuiz(currentUnitId, currentStage, 10);
        // Every fresh 10-question set starts a clean per-round reward claim!
        currentRoundClaim = { firstSubmitted: false, firstScore: 0, retryClaimed: false };
    }

    document.getElementById("quiz-score-banner").classList.add("hidden");
    renderQuestionsList();
    updateProgressBar();
    updateSubmitReminder();
}

function updateSubmitReminder() {
    const el = document.getElementById("submit-check-reminder");
    if (!el) return;
    if (isRetryRound) {
        el.textContent = "把錯題全部訂正對，即可獲得 +10 🪙 訂正獎勵！";
        el.className = "text-xs sm:text-sm font-bold text-slate-600 text-center";
    } else if (!currentRoundClaim.firstSubmitted) {
        el.textContent = "一次全對直接領 200 🪙（含 +100 全對大獎勵）＋刮刮卡集點 +1，送出前再檢查一下喔！";
        el.className = "text-xs sm:text-sm font-extrabold text-brand-700 text-center";
    } else {
        el.textContent = "這組題目已批改完成，可點「只重練錯題」訂正或「換一組新題目」再挑戰 200 🪙！";
        el.className = "text-xs sm:text-sm font-bold text-slate-500 text-center";
    }
}

window.calculateMathCoinReward = function(claim, { isRetryRound: retryMode, correctCount, total }) {
    const score = total > 0 ? Math.round((correctCount / total) * 100) : 0;
    const isPerfect = correctCount === total && total > 0;
    let earnedCoins = 0;
    let coinNote = "";

    if (!retryMode) {
        if (!claim.firstSubmitted) {
            claim.firstSubmitted = true;
            claim.firstScore = score;
            if (isPerfect) {
                earnedCoins = 200;
                coinNote = "🪙 一次全對大獎勵！獲得 100 + 100 = +200 金幣！";
            } else if (score >= 60) {
                earnedCoins = score;
                coinNote = `🪙 本回合 ${score} 分獲得 +${score} 金幣！（訂正到全對可再領 +10 🪙）`;
            } else {
                earnedCoins = 0;
                coinNote = "未達 60 分門檻不發金幣；把錯題訂正到全對可領 +10 🪙 鼓勵喔！";
            }
        } else {
            earnedCoins = 0;
            coinNote = "這組題目已經批改過囉！請點「只重練錯題」或「換一組新題目」再挑戰！";
        }
    } else {
        if (isPerfect) {
            if (!claim.retryClaimed && claim.firstScore < 100) {
                claim.retryClaimed = true;
                earnedCoins = 10;
                coinNote = "🪙 錯題全部訂正完成！獲得 +10 訂正獎勵金幣！";
            } else {
                earnedCoins = 0;
                coinNote = "錯題都訂正對了！本回合的訂正金幣已領過囉！";
            }
        } else {
            earnedCoins = 0;
            coinNote = "還有題目沒訂正對，全部訂正對就能領 +10 🪙 喔！";
        }
    }

    return { score, isPerfect, earnedCoins, coinNote };
};

window.recordFirstTryPerfectForScratch = function(profile) {
    profile.scratchPerfectProgress = (Number(profile.scratchPerfectProgress) || 0) + 1;
    let earnedTicket = false;
    if (profile.scratchPerfectProgress >= 5) {
        profile.scratchPerfectProgress -= 5;
        profile.scratchTickets = (Number(profile.scratchTickets) || 0) + 1;
        earnedTicket = true;
    }
    return { earnedTicket, progress: profile.scratchPerfectProgress, tickets: profile.scratchTickets || 0 };
};

function renderVerticalInputHtml(q, qIdx) {
    const v = q.vertical;
    const maxLen = Math.max(v.top.length, v.bottom.length, v.result.length) + 1;

    const makeRow = (rowName, str, prefix = "") => {
        const padded = str.padStart(maxLen, " ");
        let cells = "";
        for (let col = 0; col < maxLen; col++) {
            const char = padded[col];
            const strIdx = col - (maxLen - str.length);
            const blankIdx = v.blanks.findIndex(b => b.row === rowName && b.idx === strIdx);
            if (col === 0 && prefix) {
                cells += `<span class="w-10 h-11 flex items-center justify-center text-slate-500 font-black text-xl">${prefix}</span>`;
            } else if (blankIdx !== -1) {
                cells += `<input type="text" inputmode="numeric" maxlength="1"
                    data-qidx="${qIdx}" data-field="blank_${blankIdx}"
                    oninput="handleQuizInputChange(${qIdx}); autoAdvanceVertical(this, ${qIdx}, ${blankIdx});"
                    onfocus="setLastFocusedInput(this)"
                    placeholder="?"
                    class="math-input w-10 h-11 rounded-xl border-2 border-brand-400 bg-brand-50/40 text-center font-black text-xl text-slate-900 focus:outline-none focus:border-brand-600 focus:bg-white">`;
            } else {
                cells += `<span class="w-10 h-11 flex items-center justify-center font-black text-2xl text-slate-800">${char === " " ? "" : char}</span>`;
            }
        }
        return `<div class="flex items-center justify-end gap-1">${cells}</div>`;
    };

    return `
        <div class="inline-flex flex-col items-end bg-slate-50 border border-slate-200 rounded-2xl px-5 py-3.5 mt-2">
            ${makeRow("top", v.top)}
            ${makeRow("bottom", v.bottom, v.op)}
            <div class="w-full h-0.5 bg-slate-700 my-1.5 rounded-full"></div>
            ${makeRow("result", v.result)}
        </div>
    `;
}

function autoAdvanceVertical(el, qIdx, blankIdx) {
    if (el.value.trim().length === 1) {
        const next = document.querySelector(`[data-qidx="${qIdx}"][data-field="blank_${blankIdx + 1}"]`);
        if (next) next.focus();
    }
}

function renderInputAreaHtml(q, qIdx) {
    const baseInputCls = "math-input pencil-input rounded-2xl border-2 border-slate-300 bg-white px-4 py-2 font-black text-slate-900 focus:outline-none focus:border-brand-500 transition";

    if (q.inputType === "number") {
        return `
            <div class="flex items-center gap-2.5 flex-wrap">
                <input type="text" inputmode="decimal" autocomplete="off"
                    data-qidx="${qIdx}" data-field="value"
                    oninput="handleQuizInputChange(${qIdx})"
                    onfocus="setLastFocusedInput(this)"
                    placeholder="輸入答案"
                    class="${baseInputCls} w-40 sm:w-48 text-center">
                ${q.unitSuffix ? `<span class="text-base sm:text-lg font-extrabold text-slate-600">${escapeHtml(q.unitSuffix)}</span>` : ""}
            </div>
        `;
    }

    if (q.inputType === "remainder") {
        return `
            <div class="flex items-center gap-2 sm:gap-3 flex-wrap">
                <div class="flex items-center gap-1.5">
                    <span class="text-xs font-extrabold text-slate-500">商</span>
                    <input type="text" inputmode="numeric" autocomplete="off"
                        data-qidx="${qIdx}" data-field="q"
                        oninput="handleQuizInputChange(${qIdx})"
                        onfocus="setLastFocusedInput(this)"
                        placeholder="商"
                        class="${baseInputCls} w-24 sm:w-28 text-center">
                </div>
                <span class="text-xl font-black text-slate-400">⋯</span>
                <div class="flex items-center gap-1.5">
                    <span class="text-xs font-extrabold text-slate-500">餘</span>
                    <input type="text" inputmode="numeric" autocomplete="off"
                        data-qidx="${qIdx}" data-field="r"
                        oninput="handleQuizInputChange(${qIdx})"
                        onfocus="setLastFocusedInput(this)"
                        placeholder="0"
                        class="${baseInputCls} w-24 sm:w-28 text-center">
                </div>
            </div>
        `;
    }

    if (q.inputType === "fraction") {
        return `
            <div class="flex items-center gap-2.5 flex-wrap">
                <div class="flex flex-col items-center">
                    <span class="text-[10px] font-bold text-slate-400 mb-0.5">整數(選填)</span>
                    <input type="text" inputmode="numeric" autocomplete="off"
                        data-qidx="${qIdx}" data-field="whole"
                        oninput="handleQuizInputChange(${qIdx})"
                        onfocus="setLastFocusedInput(this)"
                        placeholder="整"
                        class="math-input w-16 h-14 rounded-2xl border-2 border-slate-200 bg-slate-50/70 text-center font-black text-xl text-slate-900 focus:outline-none focus:border-brand-500 focus:bg-white">
                </div>
                <div class="flex flex-col items-center gap-1.5">
                    <input type="text" inputmode="numeric" autocomplete="off"
                        data-qidx="${qIdx}" data-field="num"
                        oninput="handleQuizInputChange(${qIdx})"
                        onfocus="setLastFocusedInput(this)"
                        placeholder="分子"
                        class="math-input w-24 h-12 rounded-xl border-2 border-slate-300 bg-white text-center font-black text-xl text-slate-900 focus:outline-none focus:border-brand-500">
                    <div class="w-24 h-1 bg-slate-800 rounded-full"></div>
                    <input type="text" inputmode="numeric" autocomplete="off"
                        data-qidx="${qIdx}" data-field="den"
                        oninput="handleQuizInputChange(${qIdx})"
                        onfocus="setLastFocusedInput(this)"
                        placeholder="分母"
                        class="math-input w-24 h-12 rounded-xl border-2 border-slate-300 bg-white text-center font-black text-xl text-slate-900 focus:outline-none focus:border-brand-500">
                </div>
            </div>
        `;
    }

    if (q.inputType === "ratio") {
        return `
            <div class="flex items-center gap-2.5">
                <input type="text" inputmode="numeric" autocomplete="off"
                    data-qidx="${qIdx}" data-field="a"
                    oninput="handleQuizInputChange(${qIdx})"
                    onfocus="setLastFocusedInput(this)"
                    placeholder="前項"
                    class="${baseInputCls} w-24 sm:w-28 text-center">
                <span class="text-2xl font-black text-slate-700">:</span>
                <input type="text" inputmode="numeric" autocomplete="off"
                    data-qidx="${qIdx}" data-field="b"
                    oninput="handleQuizInputChange(${qIdx})"
                    onfocus="setLastFocusedInput(this)"
                    placeholder="後項"
                    class="${baseInputCls} w-24 sm:w-28 text-center">
            </div>
        `;
    }

    if (q.inputType === "vertical") {
        return renderVerticalInputHtml(q, qIdx);
    }

    if (q.inputType === "pair") {
        return `
            <div class="flex items-center gap-3 flex-wrap">
                <div class="flex items-center gap-1.5">
                    <input type="text" inputmode="numeric" autocomplete="off"
                        data-qidx="${qIdx}" data-field="v0"
                        oninput="handleQuizInputChange(${qIdx})"
                        onfocus="setLastFocusedInput(this)"
                        class="${baseInputCls} w-24 sm:w-28 text-center">
                    <span class="text-sm font-extrabold text-slate-600">${escapeHtml(q.labels[0])}</span>
                </div>
                <div class="flex items-center gap-1.5">
                    <input type="text" inputmode="numeric" autocomplete="off"
                        data-qidx="${qIdx}" data-field="v1"
                        oninput="handleQuizInputChange(${qIdx})"
                        onfocus="setLastFocusedInput(this)"
                        class="${baseInputCls} w-24 sm:w-28 text-center">
                    <span class="text-sm font-extrabold text-slate-600">${escapeHtml(q.labels[1])}</span>
                </div>
            </div>
        `;
    }

    return "";
}

function renderQuestionsList() {
    const container = document.getElementById("quiz-questions-container");
    container.innerHTML = activeQuestions.map((q, idx) => `
        <article id="q-card-${idx}" class="bg-white rounded-3xl p-4 sm:p-6 border-2 border-slate-200/80 shadow-2xs space-y-4 transition">
            <div class="flex items-start justify-between gap-3">
                <div class="flex items-start gap-3 min-w-0 flex-1">
                    <span class="w-8 h-8 rounded-xl bg-slate-100 text-slate-600 font-black text-sm flex items-center justify-center shrink-0 mt-0.5">
                        ${idx + 1}
                    </span>
                    <div class="min-w-0 flex-1">
                        <div class="text-xl sm:text-2xl font-black text-slate-800 leading-relaxed flex flex-wrap items-center gap-1.5">
                            ${q.promptHtml}
                        </div>
                        ${q.promptNote ? `<p class="text-xs font-semibold text-slate-500 mt-1">${escapeHtml(q.promptNote)}</p>` : ""}
                    </div>
                </div>

                <button type="button" onclick="toggleInlineScratchpad(${idx})" id="btn-pad-toggle-${idx}"
                    class="shrink-0 px-3 py-2 rounded-xl bg-slate-100 hover:bg-brand-50 hover:text-brand-700 text-slate-600 font-extrabold text-xs transition border border-slate-200/80">
                    草稿紙
                </button>
            </div>

            <div class="pl-0 sm:pl-11">
                ${renderInputAreaHtml(q, idx)}
            </div>

            <!-- Feedback Banner (Shown after grading) -->
            <div id="q-feedback-${idx}" class="hidden pl-0 sm:pl-11"></div>

            <!-- Per-Question Inline Scratchpad (Hidden by default) -->
            <div id="q-pad-wrap-${idx}" class="hidden pt-2 border-t border-slate-100 space-y-2">
                <div class="flex flex-wrap items-center justify-between gap-2 text-xs" data-pad-toolbar="q-${idx}">
                    <div class="flex items-center gap-2">
                        <span class="font-bold text-slate-400">筆色：</span>
                        <button type="button" data-pad-tool="#0f172a" onclick="setPadColor('q-${idx}', '#0f172a')" class="w-6 h-6 rounded-full bg-slate-900 ring-2 ring-offset-2 ring-brand-500 scale-110 transition" title="深色"></button>
                        <button type="button" data-pad-tool="#0d9488" onclick="setPadColor('q-${idx}', '#0d9488')" class="w-6 h-6 rounded-full bg-teal-600 border-2 border-white shadow-xs transition" title="湖水綠"></button>
                        <button type="button" data-pad-tool="#e11d48" onclick="setPadColor('q-${idx}', '#e11d48')" class="w-6 h-6 rounded-full bg-rose-600 border-2 border-white shadow-xs transition" title="紅色"></button>
                        <button type="button" data-pad-tool="eraser" onclick="setPadEraser('q-${idx}')" class="px-2.5 py-1 rounded-lg bg-slate-100 hover:bg-slate-200 font-bold text-slate-700 transition">橡皮擦</button>
                    </div>
                    <div class="flex items-center gap-1.5">
                        <button type="button" onclick="expandPadHeight('q-${idx}', 'q-pad-canvas-${idx}')" class="px-2.5 py-1 rounded-lg bg-brand-50 hover:bg-brand-100 font-bold text-brand-700">加高 ↕</button>
                        <button type="button" onclick="undoPad('q-${idx}')" class="px-2.5 py-1 rounded-lg bg-slate-100 hover:bg-slate-200 font-bold text-slate-700">復原</button>
                        <button type="button" onclick="togglePadGrid('q-${idx}')" class="px-2.5 py-1 rounded-lg bg-slate-100 hover:bg-slate-200 font-bold text-slate-700">格線</button>
                        <button type="button" onclick="clearPad('q-${idx}')" class="px-2.5 py-1 rounded-lg bg-rose-50 hover:bg-rose-100 font-bold text-rose-700">清空</button>
                    </div>
                </div>
                <div class="relative select-none">
                    <canvas id="q-pad-canvas-${idx}" class="w-full h-[380px] sm:h-[440px] rounded-2xl border-2 border-slate-200 bg-white cursor-crosshair transition-colors"></canvas>
                </div>
            </div>
        </article>
    `).join("");
}

function collectQuestionInput(q, idx) {
    const getVal = (field) => {
        const el = document.querySelector(`[data-qidx="${idx}"][data-field="${field}"]`);
        return el ? el.value : "";
    };
    if (q.inputType === "number") return { value: getVal("value") };
    if (q.inputType === "remainder") return { q: getVal("q"), r: getVal("r") };
    if (q.inputType === "fraction") return { whole: getVal("whole"), num: getVal("num"), den: getVal("den") };
    if (q.inputType === "ratio") return { a: getVal("a"), b: getVal("b") };
    if (q.inputType === "vertical") {
        return { blanks: q.vertical.blanks.map((_, bIdx) => getVal(`blank_${bIdx}`)) };
    }
    if (q.inputType === "pair") return { v0: getVal("v0"), v1: getVal("v1") };
    return {};
}

function isQuestionFilled(q, idx) {
    const inp = collectQuestionInput(q, idx);
    if (q.inputType === "number") return Boolean(inp.value.trim());
    if (q.inputType === "remainder") return Boolean(inp.q.trim());
    if (q.inputType === "fraction") return Boolean(inp.whole.trim() || (inp.num.trim() && inp.den.trim()));
    if (q.inputType === "ratio") return Boolean(inp.a.trim() && inp.b.trim());
    if (q.inputType === "vertical") return inp.blanks.every(v => Boolean(v.trim()));
    if (q.inputType === "pair") return Boolean(inp.v0.trim() && inp.v1.trim());
    return false;
}

function handleQuizInputChange() {
    updateProgressBar();
}

function updateProgressBar() {
    const total = activeQuestions.length;
    const filled = activeQuestions.reduce((acc, q, idx) => acc + (isQuestionFilled(q, idx) ? 1 : 0), 0);
    const pct = total > 0 ? Math.round((filled / total) * 100) : 0;
    document.getElementById("quiz-progress-bar").style.width = `${pct}%`;
    document.getElementById("quiz-progress-label").textContent = `已寫 ${filled} / ${total} 題`;
}

// ==================== GRADING & ANTI-FARMING COINS ====================
function requestGradeQuiz() {
    if (activeQuestions.length === 0) return;
    const unfilledCount = activeQuestions.reduce((acc, q, idx) => acc + (isQuestionFilled(q, idx) ? 0 : 1), 0);
    if (unfilledCount > 0) {
        openConfirmModal(
            "還有題目沒寫完喔",
            `目前還有 ${unfilledCount} 題空白，確定要直接送出批改嗎？`,
            "直接批改",
            () => gradeCurrentQuiz()
        );
        return;
    }
    gradeCurrentQuiz();
}

function updateStreakForToday(st) {
    const today = getTodayStr();
    if (st.lastPracticeDate === today) return;
    if (st.lastPracticeDate === getYesterdayStr()) {
        st.streak = (st.streak || 0) + 1;
    } else {
        st.streak = 1;
    }
    st.lastPracticeDate = today;
}

function gradeCurrentQuiz() {
    const wasAlreadyGraded = isGraded;
    isGraded = true;
    let correctCount = 0;
    const missedQuestions = [];

    activeQuestions.forEach((q, idx) => {
        const input = collectQuestionInput(q, idx);
        const res = window.gradeMathQuestion(q, input);
        const card = document.getElementById(`q-card-${idx}`);
        const fb = document.getElementById(`q-feedback-${idx}`);

        if (res.correct) {
            correctCount++;
            card.className = "bg-emerald-50/40 rounded-3xl p-4 sm:p-6 border-2 border-emerald-300 shadow-2xs space-y-4 transition";
            fb.className = "pl-0 sm:pl-11";
            fb.innerHTML = `<div class="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-emerald-100 text-emerald-800 text-xs sm:text-sm font-extrabold">✓ 答對了！</div>`;
        } else {
            missedQuestions.push(q);
            const isUnreduced = res.status === "unreduced";
            card.className = isUnreduced
                ? "bg-amber-50/50 rounded-3xl p-4 sm:p-6 border-2 border-amber-300 shadow-2xs space-y-4 transition"
                : "bg-rose-50/40 rounded-3xl p-4 sm:p-6 border-2 border-rose-300 shadow-2xs space-y-4 transition";
            fb.className = "pl-0 sm:pl-11";
            fb.innerHTML = `
                <div class="rounded-2xl p-3 text-xs sm:text-sm space-y-1 ${isUnreduced ? "bg-amber-100/80 text-amber-950" : "bg-rose-100/80 text-rose-900"}">
                    <div class="font-black">${isUnreduced ? `差一點！${escapeHtml(res.message)}` : "再算一次看看喔！"}</div>
                    <div class="font-bold">正確答案：<span class="underline">${escapeHtml(q.answerDisplay)}</span></div>
                    ${q.explain ? `<div class="text-xs opacity-90">提示：${escapeHtml(q.explain)}</div>` : ""}
                </div>
            `;
        }
    });

    const total = activeQuestions.length;
    const ratio = total > 0 ? correctCount / total : 0;
    const isPerfect = correctCount === total && total > 0;
    const isPass = ratio >= 0.8;

    // Award stars & per-round coins / scratch card points
    const st = getActiveProfileState();
    const reward = window.calculateMathCoinReward(currentRoundClaim, { isRetryRound, correctCount, total });

    if (!isRetryRound && isPass) {
        updateStreakForToday(st);
        if (!st.progress[currentUnitId]) st.progress[currentUnitId] = { basic: 0, advanced: 0 };
        const prevStar = st.progress[currentUnitId][currentStage] || 0;
        const newStar = isPerfect ? 2 : 1;
        if (newStar > prevStar) st.progress[currentUnitId][currentStage] = newStar;
    } else if (isRetryRound && isPerfect) {
        updateStreakForToday(st);
    }

    if (reward.earnedCoins > 0) {
        st.coins = (st.coins || 0) + reward.earnedCoins;
    }

    // Record practice history once per graded round (units & scores, no coins clutter)
    if (!wasAlreadyGraded && total > 0) {
        window.recordPracticeHistory(st, {
            unitId: currentUnitId,
            stage: currentStage,
            isRetry: isRetryRound,
            correct: correctCount,
            total,
            score: reward.score
        });
    }

    // Every 5 first-try 100% perfects (reward.earnedCoins === 200) earns +1 scratch card!
    let scratchNote = "";
    if (reward.earnedCoins === 200) {
        const res = window.recordFirstTryPerfectForScratch(st);
        if (res.earnedTicket) {
            scratchNote = ` ｜ 🎟️ 集滿 5 次一次全對！獲得 +1 張刮刮卡！`;
        } else {
            scratchNote = ` ｜ 🎟️ 刮刮卡集點 ${res.progress} / 5`;
        }
    }
    const coinNote = reward.coinNote + scratchNote;

    saveAppStorage();
    renderProfileHeaderUI();
    renderRewardsUI();
    renderUnitHeader();
    updateSubmitReminder();

    // Update score banner
    const banner = document.getElementById("quiz-score-banner");
    banner.classList.remove("hidden");
    document.getElementById("quiz-score-text").textContent = `答對 ${correctCount} / ${total} 題（${reward.score} 分）！`;
    document.getElementById("quiz-score-sub").textContent = isPerfect
        ? (reward.earnedCoins === 200
            ? "太厲害了！一次就全部算對，拿到雙倍金幣＋閃亮滿分金星 🌟！"
            : "全部答對了！繼續保持細心檢查的好習慣 🌟！")
        : isPass
            ? "很不錯喔！達標收集到星星 ⭐，下次送出前再檢查一下就能拿一次全對 200 🪙！"
            : "再接再厲！點「只重練錯題」把這幾題算熟吧！";

    const coinBadge = document.getElementById("quiz-coin-reward");
    if (coinNote) {
        coinBadge.textContent = coinNote;
        coinBadge.classList.remove("hidden");
    } else {
        coinBadge.classList.add("hidden");
    }

    const retryBtn = document.getElementById("btn-retry-missed");
    if (missedQuestions.length > 0) {
        retryBtn.classList.remove("hidden");
        retryBtn.onclick = () => startNewQuizRound(true, missedQuestions);
    } else {
        retryBtn.classList.add("hidden");
    }

    const nextStageBtn = document.getElementById("btn-next-stage");
    if (currentStage === "basic") {
        nextStageBtn.textContent = "挑戰進階挖空 →";
        nextStageBtn.onclick = () => switchStage("advanced");
    } else {
        nextStageBtn.textContent = "前往下一個單元 →";
        nextStageBtn.onclick = () => navigateAdjacentUnit(1);
    }

    if (isPerfect) {
        playChime("perfect");
        launchConfetti(100);
    } else if (isPass) {
        playChime("pass");
        launchConfetti(45);
    } else {
        playChime("wrong");
    }

    banner.scrollIntoView({ behavior: "smooth", block: "center" });
}

// ==================== SCRATCHPAD CONTROLS ====================
function toggleInlineScratchpad(idx) {
    const wrap = document.getElementById(`q-pad-wrap-${idx}`);
    const btn = document.getElementById(`btn-pad-toggle-${idx}`);
    if (!wrap) return;
    const willOpen = wrap.classList.contains("hidden");
    wrap.classList.toggle("hidden", !willOpen);
    btn.className = willOpen
        ? "shrink-0 px-3 py-2 rounded-xl bg-brand-600 text-white font-extrabold text-xs transition shadow-xs"
        : "shrink-0 px-3 py-2 rounded-xl bg-slate-100 hover:bg-brand-50 hover:text-brand-700 text-slate-600 font-extrabold text-xs transition border border-slate-200/80";

    if (willOpen) {
        const padId = `q-${idx}`;
        if (!window.MathScratchpad.get(padId)) {
            const canvas = document.getElementById(`q-pad-canvas-${idx}`);
            window.MathScratchpad.mount(padId, canvas, { pencilOnly: globalPencilOnly });
        } else {
            window.MathScratchpad.get(padId).resize();
        }
    }
}

function toggleDockScratchpad() {
    dockPadOpen = !dockPadOpen;
    const dock = document.getElementById("dock-scratchpad-panel");
    const btn = document.getElementById("btn-toggle-dock-pad");
    dock.classList.toggle("hidden", !dockPadOpen);
    btn.className = dockPadOpen
        ? "hidden lg:inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs sm:text-sm font-bold bg-brand-600 text-white shadow-xs transition"
        : "hidden lg:inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs sm:text-sm font-bold bg-brand-50 text-brand-700 hover:bg-brand-100 transition";

    if (dockPadOpen) {
        if (!window.MathScratchpad.get("dock")) {
            window.MathScratchpad.mount("dock", document.getElementById("dock-pad-canvas"), {
                pencilOnly: globalPencilOnly,
                gridSize: 34
            });
        } else {
            window.MathScratchpad.get("dock").resize();
        }
    }
}

function expandPadHeight(padId, canvasId) {
    const canvas = document.getElementById(canvasId);
    if (!canvas) return;
    const currentH = canvas.getBoundingClientRect().height || 440;
    const nextH = currentH >= 760 ? 440 : Math.min(800, Math.round(currentH + 180));
    canvas.style.height = `${nextH}px`;
    window.MathScratchpad.get(padId)?.resize();
}

function toggleGlobalPencilOnly() {
    globalPencilOnly = !globalPencilOnly;
    window.MathScratchpad.setGlobalPencilOnly(globalPencilOnly);
    const btn = document.getElementById("btn-pencil-only");
    btn.textContent = globalPencilOnly ? "草稿防誤觸：僅限觸控筆" : "草稿防誤觸：筆與手指";
    btn.className = globalPencilOnly
        ? "px-3.5 py-2 rounded-xl text-xs sm:text-sm font-bold bg-brand-600 text-white transition"
        : "px-3.5 py-2 rounded-xl text-xs sm:text-sm font-bold bg-slate-100 text-slate-700 hover:bg-slate-200 transition";
}

function updatePadToolbarUI(id, activeTool) {
    const bar = document.querySelector(`[data-pad-toolbar="${id}"]`);
    if (!bar) return;
    bar.querySelectorAll("[data-pad-tool]").forEach(btn => {
        const tool = btn.getAttribute("data-pad-tool");
        const isActive = tool === activeTool;
        if (tool === "eraser") {
            btn.className = isActive
                ? "px-2.5 py-1 rounded-lg bg-amber-500 text-white font-extrabold shadow-xs transition"
                : "px-2.5 py-1 rounded-lg bg-slate-100 hover:bg-slate-200 font-bold text-slate-700 transition";
        } else {
            const bgCls = tool === "#0f172a" ? "bg-slate-900" : tool === "#0d9488" ? "bg-teal-600" : "bg-rose-600";
            btn.className = isActive
                ? `w-6 h-6 rounded-full ${bgCls} ring-2 ring-offset-2 ring-brand-500 scale-110 transition`
                : `w-6 h-6 rounded-full ${bgCls} border-2 border-white shadow-xs transition`;
        }
    });
}

function setPadColor(id, color) {
    window.MathScratchpad.get(id)?.setColor(color);
    updatePadToolbarUI(id, color);
}
function setPadEraser(id) {
    window.MathScratchpad.get(id)?.setEraser(true);
    updatePadToolbarUI(id, "eraser");
}
function undoPad(id) {
    window.MathScratchpad.get(id)?.undo();
}
function clearPad(id) {
    window.MathScratchpad.get(id)?.clear();
}
function togglePadGrid(id) {
    window.MathScratchpad.get(id)?.toggleGrid();
}

// ==================== OPTIONAL FLOATING MATH KEYPAD ====================
function setLastFocusedInput(el) {
    lastFocusedInput = el;
}

function toggleMathKeypad() {
    keypadOpen = !keypadOpen;
    document.getElementById("math-keypad-bar").classList.toggle("hidden", !keypadOpen);
    const btn = document.getElementById("btn-toggle-keypad");
    btn.className = keypadOpen
        ? "px-3.5 py-2 rounded-xl text-xs sm:text-sm font-bold bg-brand-600 text-white transition"
        : "px-3.5 py-2 rounded-xl text-xs sm:text-sm font-bold bg-slate-100 text-slate-700 hover:bg-slate-200 transition";
}

function keypadPress(key) {
    if (!lastFocusedInput || !document.body.contains(lastFocusedInput)) {
        const first = document.querySelector(".math-input");
        if (first) {
            first.focus();
            lastFocusedInput = first;
        } else return;
    }
    const el = lastFocusedInput;
    if (key === "BACK") {
        el.value = el.value.slice(0, -1);
    } else if (key === "NEXT") {
        const all = Array.from(document.querySelectorAll(".math-input"));
        const idx = all.indexOf(el);
        if (idx !== -1 && all[idx + 1]) {
            all[idx + 1].focus();
            lastFocusedInput = all[idx + 1];
        }
        return;
    } else {
        if (el.maxLength > 0 && el.value.length >= el.maxLength) return;
        el.value += key;
    }
    el.dispatchEvent(new Event("input", { bubbles: true }));
    el.focus();
}

// ==================== PRACTICE HISTORY & ACHIEVEMENTS MODAL ====================
let achActiveTab = "overview"; // 'overview' | 'history'

window.recordPracticeHistory = function(profile, { unitId, stage, isRetry, correct, total, score }) {
    if (!profile) return;
    if (!Array.isArray(profile.history)) profile.history = [];
    const found = window.findMathUnit(unitId);
    profile.history.unshift({
        date: getTodayStr(),
        time: getCurrentTimeStr(),
        unitId,
        gradeShort: found ? found.grade.shortName : "",
        unitCode: found ? found.unit.code : "",
        unitTitle: found ? found.unit.title : unitId,
        stage: stage === "advanced" ? "advanced" : "basic",
        isRetry: Boolean(isRetry),
        correct,
        total,
        score
    });
    if (profile.history.length > 200) {
        profile.history.length = 200;
    }
};

function switchAchievementsTab(tab) {
    achActiveTab = tab === "history" ? "history" : "overview";
    const isHistory = achActiveTab === "history";
    document.getElementById("ach-panel-overview")?.classList.toggle("hidden", isHistory);
    document.getElementById("ach-panel-history")?.classList.toggle("hidden", !isHistory);

    const btnOverview = document.getElementById("btn-ach-tab-overview");
    const btnHistory = document.getElementById("btn-ach-tab-history");
    if (btnOverview) {
        btnOverview.className = !isHistory
            ? "py-2 px-3 rounded-xl text-xs sm:text-sm font-black bg-white text-brand-700 shadow-xs transition"
            : "py-2 px-3 rounded-xl text-xs sm:text-sm font-extrabold text-slate-600 hover:text-slate-900 transition";
    }
    if (btnHistory) {
        btnHistory.className = isHistory
            ? "py-2 px-3 rounded-xl text-xs sm:text-sm font-black bg-white text-brand-700 shadow-xs transition"
            : "py-2 px-3 rounded-xl text-xs sm:text-sm font-extrabold text-slate-600 hover:text-slate-900 transition";
    }
    if (isHistory) renderPracticeHistoryList();
}

function formatHistoryDateLabel(dateStr) {
    const today = getTodayStr();
    const yesterday = getYesterdayStr();
    const parts = String(dateStr || "").split("-");
    const shortMd = parts.length === 3 ? `${Number(parts[1])}/${Number(parts[2])}` : dateStr;
    if (dateStr === today) return `${shortMd}（今天）`;
    if (dateStr === yesterday) return `${shortMd}（昨天）`;
    return parts.length === 3 ? `${parts[0]}/${parts[1]}/${parts[2]}` : dateStr;
}

function renderPracticeHistoryList() {
    const container = document.getElementById("ach-panel-history");
    if (!container) return;
    const st = getActiveProfileState();
    const list = Array.isArray(st.history) ? st.history : [];

    if (list.length === 0) {
        container.innerHTML = `
            <div class="rounded-2xl bg-slate-50 border border-slate-200/80 p-6 text-center space-y-1.5">
                <div class="text-2xl">📝</div>
                <div class="text-sm font-black text-slate-700">還沒有練習紀錄喔！</div>
                <p class="text-xs text-slate-500">完成任一回合並送出批改後，這裡就會自動依日期記下練習單元與成績。</p>
            </div>
        `;
        return;
    }

    // Group entries by date (preserving newest-first order)
    const groups = [];
    const groupMap = new Map();
    for (const item of list) {
        const d = item.date || "未知日期";
        if (!groupMap.has(d)) {
            const g = { date: d, items: [] };
            groupMap.set(d, g);
            groups.push(g);
        }
        groupMap.get(d).items.push(item);
    }

    container.innerHTML = groups.map(g => {
        const fullRounds = g.items.filter(x => !x.isRetry);
        const avgScore = fullRounds.length > 0
            ? Math.round(fullRounds.reduce((s, x) => s + (x.score || 0), 0) / fullRounds.length)
            : null;
        const summaryText = avgScore !== null
            ? `共 ${g.items.length} 回・平均 ${avgScore} 分`
            : `共 ${g.items.length} 回訂正`;

        const rowsHtml = g.items.map(item => {
            const stageTag = item.isRetry
                ? `<span class="px-1.5 py-0.5 rounded-md bg-amber-100 text-amber-800 text-[10px] font-extrabold">錯題訂正</span>`
                : item.stage === "advanced"
                    ? `<span class="px-1.5 py-0.5 rounded-md bg-violet-100 text-violet-800 text-[10px] font-extrabold">進階</span>`
                    : `<span class="px-1.5 py-0.5 rounded-md bg-teal-100 text-teal-800 text-[10px] font-extrabold">基礎</span>`;

            const scoreCls = item.score === 100
                ? "bg-emerald-100 text-emerald-800 border-emerald-200"
                : item.score >= 80
                    ? "bg-sky-100 text-sky-800 border-sky-200"
                    : "bg-rose-100 text-rose-800 border-rose-200";

            return `
                <div class="flex items-center justify-between gap-2.5 px-3 py-2.5 rounded-xl bg-white border border-slate-100">
                    <div class="min-w-0 flex-1">
                        <div class="flex items-center gap-1.5 flex-wrap">
                            <span class="text-xs font-black text-slate-800 truncate">${escapeHtml(item.gradeShort)} ${escapeHtml(item.unitCode)} ${escapeHtml(item.unitTitle)}</span>
                        </div>
                        <div class="flex items-center gap-1.5 mt-1">
                            ${stageTag}
                            <span class="text-[11px] font-bold text-slate-400">${escapeHtml(item.time || "")}</span>
                        </div>
                    </div>
                    <div class="shrink-0 text-right">
                        <span class="inline-block px-2.5 py-1 rounded-xl border text-xs font-black ${scoreCls}">
                            ${item.score} 分
                        </span>
                        <div class="text-[10px] font-bold text-slate-400 mt-0.5">${item.correct} / ${item.total} 題</div>
                    </div>
                </div>
            `;
        }).join("");

        return `
            <div class="rounded-2xl bg-slate-50 border border-slate-200/80 p-3 space-y-2">
                <div class="flex items-center justify-between px-1">
                    <span class="text-xs font-black text-slate-700">${escapeHtml(formatHistoryDateLabel(g.date))}</span>
                    <span class="text-[11px] font-extrabold text-brand-700">${summaryText}</span>
                </div>
                <div class="space-y-1.5">${rowsHtml}</div>
            </div>
        `;
    }).join("");
}

function openAchievementsModal(defaultTab = "overview") {
    const meta = getActiveProfileMeta();
    const summary = computeProfileSummary(activeProfileId);
    let rank = RANKS[0];
    let nextRank = null;
    for (let i = 0; i < RANKS.length; i++) {
        if (summary.totalStars >= RANKS[i].min) {
            rank = RANKS[i];
            nextRank = RANKS[i + 1] || null;
        }
    }
    document.getElementById("ach-modal-title").textContent = `${meta.name} 的數學成就與紀錄`;
    document.getElementById("ach-rank-icon").textContent = rank.icon;
    document.getElementById("ach-rank-title").textContent = rank.title;
    if (nextRank) {
        const remain = nextRank.min - summary.totalStars;
        const pct = Math.min(100, Math.max(8, Math.round(((summary.totalStars - rank.min) / (nextRank.min - rank.min)) * 100)));
        document.getElementById("ach-rank-next").textContent = `再收集 ${remain} 顆 ⭐ 升級「${nextRank.title}」！`;
        document.getElementById("ach-rank-bar").style.width = `${pct}%`;
    } else {
        document.getElementById("ach-rank-next").textContent = "已達最高稱號！太厲害了！";
        document.getElementById("ach-rank-bar").style.width = "100%";
    }
    document.getElementById("ach-total-stars").textContent = summary.totalStars;
    document.getElementById("ach-streak").textContent = `${summary.streak} 天`;
    document.getElementById("ach-perfect-count").textContent = summary.perfectCount;
    switchAchievementsTab(defaultTab);
    document.getElementById("achievements-modal").classList.remove("hidden");
}

function closeAchievementsModal() {
    document.getElementById("achievements-modal").classList.add("hidden");
}

function openBackupModal() {
    const ta = document.getElementById("backup-code-textarea");
    if (ta) ta.value = JSON.stringify(appStorage);
    document.getElementById("backup-modal").classList.remove("hidden");
}

function closeBackupModal() {
    document.getElementById("backup-modal").classList.add("hidden");
}

async function copyBackupCode() {
    const ta = document.getElementById("backup-code-textarea");
    if (!ta) return;
    ta.value = JSON.stringify(appStorage);
    try {
        await navigator.clipboard.writeText(ta.value);
        showToast("已複製數學探險室備份碼！");
    } catch (_) {
        ta.select();
        document.execCommand("copy");
        showToast("已複製數學探險室備份碼！");
    }
}

function restoreBackupCode() {
    const ta = document.getElementById("backup-code-textarea");
    if (!ta || !ta.value.trim()) return;
    try {
        const parsed = JSON.parse(ta.value.trim());
        if (!parsed || !parsed.profiles || !parsed.profiles.victoria || !parsed.profiles.amelia) {
            throw new Error("Invalid format");
        }
        appStorage = parsed;
        saveAppStorage();
        closeBackupModal();
        renderProfileChooserCards();
        if (hasChosenProfileThisSession) {
            userState = getActiveProfileState();
            renderProfileHeaderUI();
            renderRewardsUI();
            renderUnitHeader();
        }
        showToast("備份還原成功！");
    } catch (_) {
        showToast("備份碼格式不正確，請確認是否完整貼上喔！");
    }
}

// ==================== INIT ====================
function initApp() {
    loadAppStorage();
    updateSoundButton();
    renderProfileChooserCards();
    document.getElementById("profile-chooser-overlay").classList.remove("hidden");
}

window.addEventListener("DOMContentLoaded", initApp);
