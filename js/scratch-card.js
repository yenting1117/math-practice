// ==================== PET ROOM 9-CELL SCRATCH-OFF CARD MODULE ====================
// Earn 1 scratch ticket for every 5 first-try 100% perfect math rounds!
// Mechanics: Classic 3x3 Match-3 scratch card with real silver-foil canvas scratching
// (supports Apple Pencil, finger, and mouse). Every card guarantees exactly 1 winning
// set of 3 matching symbols — zero empty/loser cards!

(function() {
    const PRIZE_TIERS = [
        { id: "outfit",  weight: 40, emoji: "🎁", label: "限定裝扮",   sub: "獨家造型", color: "from-pink-500 to-rose-500" },
        { id: "coin500", weight: 12, emoji: "💎", label: "+500 金幣", sub: "特級大獎", color: "from-violet-500 to-indigo-500", coins: 500 },
        { id: "coin250", weight: 23, emoji: "💰", label: "+250 金幣", sub: "豪華金幣", color: "from-amber-400 to-orange-500",  coins: 250 },
        { id: "coin150", weight: 25, emoji: "🪙", label: "+150 金幣", sub: "幸運金幣", color: "from-teal-500 to-emerald-500",  coins: 150 }
    ];

    // Active card state per profile (persists in memory if modal closes mid-scratch)
    const activeCardsByProfile = {};

    function pickWeightedTier() {
        const total = PRIZE_TIERS.reduce((s, t) => s + t.weight, 0);
        let r = Math.random() * total;
        for (const t of PRIZE_TIERS) {
            r -= t.weight;
            if (r <= 0) return t;
        }
        return PRIZE_TIERS[PRIZE_TIERS.length - 1];
    }

    function shuffle(arr) {
        const copy = arr.slice();
        for (let i = copy.length - 1; i > 0; i--) {
            const j = Math.floor(Math.random() * (i + 1));
            [copy[i], copy[j]] = [copy[j], copy[i]];
        }
        return copy;
    }

    // Pure generator exported for automated testing!
    function generateScratchCardData(ownedItems = []) {
        const winTier = pickWeightedTier();
        let resolvedPrize;

        if (winTier.id === "outfit") {
            const unowned = (window.PET_SCRATCH_OUTFITS || []).filter(o => !ownedItems.includes(o.id));
            if (unowned.length > 0) {
                const pickedOutfit = unowned[Math.floor(Math.random() * unowned.length)];
                resolvedPrize = {
                    type: "outfit",
                    tierId: "outfit",
                    emoji: pickedOutfit.emoji,
                    label: pickedOutfit.name,
                    outfitId: pickedOutfit.id,
                    slot: pickedOutfit.slot,
                    coins: 0
                };
            } else {
                // All limited outfits already collected -> Super Jackpot +350 coins!
                resolvedPrize = {
                    type: "coins",
                    tierId: "outfit",
                    emoji: "👑",
                    label: "圖鑑全滿 +350 🪙",
                    coins: 350
                };
            }
        } else {
            resolvedPrize = {
                type: "coins",
                tierId: winTier.id,
                emoji: winTier.emoji,
                label: winTier.label,
                coins: winTier.coins
            };
        }

        // Build 9 cells: 3 matching winning symbols + 3 decoy symbols x 2 each = 9 cells
        const decoys = PRIZE_TIERS.filter(t => t.id !== winTier.id);
        const cells = [];
        for (let i = 0; i < 3; i++) {
            cells.push({
                tierId: winTier.id,
                emoji: resolvedPrize.type === "outfit" ? resolvedPrize.emoji : winTier.emoji,
                label: resolvedPrize.type === "outfit" ? "限定裝扮" : winTier.label,
                isWin: true,
                revealed: false
            });
        }
        for (const d of decoys) {
            for (let i = 0; i < 2; i++) {
                cells.push({
                    tierId: d.id,
                    emoji: d.emoji,
                    label: d.label,
                    isWin: false,
                    revealed: false
                });
            }
        }

        return {
            prize: resolvedPrize,
            cells: shuffle(cells),
            claimed: false
        };
    }

    function getActiveCard() {
        return activeCardsByProfile[activeProfileId] || null;
    }

    window.startNewScratchCard = function() {
        const profile = getActiveProfileState();
        if (!profile || !profile.pet) return;
        if ((profile.scratchTickets || 0) <= 0) {
            window.setTempPetMoodPublic?.("idle", "還沒有刮刮卡喔！再多拿幾次「一次全對 100 分」就能集點換卡！🎟️", 2000);
            return;
        }
        window.ensurePetChristmasFields(profile.pet);
        profile.scratchTickets -= 1;
        saveAppStorage();
        activeCardsByProfile[activeProfileId] = generateScratchCardData(profile.pet.ownedItems);
        playChime("pop");
        renderProfileHeaderUI();
        renderPetRoom();
    };

    window.revealAllScratchCells = function() {
        const card = getActiveCard();
        if (!card || card.claimed) return;
        card.cells.forEach((c, idx) => {
            c.revealed = true;
            const canvas = document.getElementById(`scratch-foil-${idx}`);
            if (canvas) canvas.classList.add("hidden");
        });
        checkCardWinCondition();
    };

    function checkCardWinCondition() {
        const card = getActiveCard();
        if (!card || card.claimed) return;
        const allWinRevealed = card.cells.filter(c => c.isWin).every(c => c.revealed);
        if (!allWinRevealed) return;

        card.claimed = true;
        const profile = getActiveProfileState();
        const pet = profile.pet;
        window.ensurePetChristmasFields(pet);

        let toastMsg = "";
        if (card.prize.type === "outfit") {
            if (!pet.ownedItems.includes(card.prize.outfitId)) {
                pet.ownedItems.push(card.prize.outfitId);
            }
            // Auto-equip the brand new limited outfit right away!
            if (card.prize.slot === "hat") pet.equippedHat = card.prize.outfitId;
            else if (card.prize.slot === "face") pet.equippedFace = card.prize.outfitId;
            else if (card.prize.slot === "neck") pet.equippedNeck = card.prize.outfitId;
            toastMsg = `🎉 恭喜刮中限定裝扮「${card.prize.emoji} ${card.prize.label}」！已自動幫 ${pet.name} 戴上囉！`;
        } else {
            profile.coins = (profile.coins || 0) + card.prize.coins;
            toastMsg = `🎉 恭喜刮中 ${card.prize.emoji} +${card.prize.coins} 金幣！`;
        }

        saveAppStorage();
        playChime("perfect");
        launchConfetti(110);
        window.spawnPetEffectPublic?.(card.prize.emoji, 6);
        window.setTempPetMoodPublic?.("happy", toastMsg, 3200);
        renderProfileHeaderUI();
        renderPetRoom();
    }

    window.dismissClaimedScratchCard = function() {
        activeCardsByProfile[activeProfileId] = null;
        renderPetRoom();
    };

    function initFoilCanvasesAndGrid(card) {
        const grid = document.getElementById("scratch-card-grid");
        if (!grid) return;

        const cellStates = card.cells.map((cell, idx) => {
            const canvas = document.getElementById(`scratch-foil-${idx}`);
            if (!canvas || cell.revealed) return null;
            const rect = canvas.getBoundingClientRect();
            const w = Math.max(70, Math.round(rect.width || 90));
            const h = Math.max(58, Math.round(rect.height || 70));
            canvas.width = w;
            canvas.height = h;
            const ctx = canvas.getContext("2d");

            // Shiny silver metallic foil gradient
            const grad = ctx.createLinearGradient(0, 0, w, h);
            grad.addColorStop(0, "#cbd5e1");
            grad.addColorStop(0.35, "#f1f5f9");
            grad.addColorStop(0.65, "#94a3b8");
            grad.addColorStop(1, "#e2e8f0");
            ctx.fillStyle = grad;
            ctx.fillRect(0, 0, w, h);

            // Subtle diagonal sheen lines
            ctx.strokeStyle = "rgba(255,255,255,0.45)";
            ctx.lineWidth = 2;
            ctx.beginPath();
            ctx.moveTo(w * 0.15, 0); ctx.lineTo(0, h * 0.45);
            ctx.moveTo(w * 0.75, 0); ctx.lineTo(w * 0.2, h);
            ctx.stroke();

            // Cute "?" mark
            ctx.fillStyle = "#475569";
            ctx.font = "900 20px Inter, sans-serif";
            ctx.textAlign = "center";
            ctx.textBaseline = "middle";
            ctx.fillText("?", w / 2, h / 2);

            return { idx, canvas, ctx, w, h, moveCounter: 0 };
        });

        const brushRadius = 20;

        const scratchPointAcrossGrid = (clientX, clientY) => {
            if (card.claimed) return;
            for (const st of cellStates) {
                if (!st || card.cells[st.idx].revealed) continue;
                const r = st.canvas.getBoundingClientRect();
                if (r.width === 0 || r.height === 0) continue;
                // Hit-test with generous margin so sweeping across gaps scratches seamlessly
                if (
                    clientX < r.left - 8 ||
                    clientX > r.right + 8 ||
                    clientY < r.top - 8 ||
                    clientY > r.bottom + 8
                ) continue;

                const x = ((clientX - r.left) / r.width) * st.w;
                const y = ((clientY - r.top) / r.height) * st.h;
                st.ctx.save();
                st.ctx.globalCompositeOperation = "destination-out";
                st.ctx.beginPath();
                st.ctx.arc(x, y, brushRadius, 0, Math.PI * 2);
                st.ctx.fill();
                st.ctx.restore();

                st.moveCounter++;
                if (st.moveCounter % 3 === 0) {
                    const imgData = st.ctx.getImageData(0, 0, st.w, st.h).data;
                    let clearPixels = 0;
                    const totalSamples = Math.floor(imgData.length / 16);
                    for (let p = 3; p < imgData.length; p += 16) {
                        if (imgData[p] === 0) clearPixels++;
                    }
                    if (clearPixels / Math.max(1, totalSamples) >= 0.40) {
                        card.cells[st.idx].revealed = true;
                        st.canvas.classList.add("hidden");
                        playChime("pop");
                        checkCardWinCondition();
                    }
                }
            }
        };

        // Unified grid-level touch & pointer lock: prevents iPad Safari from scrolling the modal or background page!
        grid.style.touchAction = "none";
        grid.style.webkitUserSelect = "none";
        grid.style.userSelect = "none";
        grid.style.webkitTouchCallout = "none";

        grid.addEventListener("touchstart", (e) => { e.preventDefault(); }, { passive: false });
        grid.addEventListener("touchmove", (e) => { e.preventDefault(); }, { passive: false });

        let activePointerId = null;
        grid.addEventListener("pointerdown", (e) => {
            if (activePointerId !== null) return;
            e.preventDefault();
            activePointerId = e.pointerId;
            try { grid.setPointerCapture(e.pointerId); } catch (_) {}
            scratchPointAcrossGrid(e.clientX, e.clientY);
        });

        grid.addEventListener("pointermove", (e) => {
            if (e.pointerId !== activePointerId) return;
            e.preventDefault();
            const events = typeof e.getCoalescedEvents === "function" ? e.getCoalescedEvents() : [e];
            const list = events && events.length > 0 ? events : [e];
            for (const ev of list) {
                scratchPointAcrossGrid(ev.clientX, ev.clientY);
            }
        });

        const stopScratch = (e) => {
            if (e.pointerId !== activePointerId) return;
            activePointerId = null;
        };
        grid.addEventListener("pointerup", stopScratch);
        grid.addEventListener("pointercancel", stopScratch);
    }

    window.renderScratchPanel = function() {
        const panel = document.getElementById("pet-panel-scratch");
        if (!panel) return;
        const profile = getActiveProfileState();
        const pet = profile.pet;
        if (!pet) return;
        window.ensurePetChristmasFields(pet);

        const tickets = profile.scratchTickets || 0;
        const prog = profile.scratchPerfectProgress || 0;
        const card = getActiveCard();

        // Build progress + card area HTML
        let stageHtml = "";
        if (!card) {
            stageHtml = `
                <div class="rounded-2xl bg-gradient-to-br from-amber-50 via-yellow-50 to-orange-50 border-2 border-amber-200 p-4 text-center space-y-2.5">
                    <div class="flex items-center justify-between text-xs font-extrabold">
                        <span class="text-amber-800">🎟️ 集滿 5 次「一次全對」送 1 張</span>
                        <span class="px-2 py-0.5 rounded-full bg-white border border-amber-200 text-amber-700">${prog} / 5 次</span>
                    </div>
                    <div class="grid grid-cols-5 gap-1.5">
                        ${Array.from({ length: 5 }, (_, i) => `
                            <div class="h-2.5 rounded-full ${i < prog ? "bg-amber-400" : "bg-amber-200/60"}"></div>
                        `).join("")}
                    </div>
                    <div class="pt-1">
                        <button type="button" onclick="startNewScratchCard()" ${tickets <= 0 ? "disabled" : ""}
                            class="w-full py-3 rounded-2xl font-black text-sm shadow transition ${
                                tickets > 0
                                    ? "bg-gradient-to-r from-amber-400 to-orange-500 hover:brightness-105 active:scale-98 text-slate-900"
                                    : "bg-slate-200 text-slate-400 cursor-not-allowed"
                            }">
                            ${tickets > 0 ? `🎟️ 開始刮一張九宮格！（目前有 ${tickets} 張）` : "目前沒有刮刮卡（再去拚一次全對集點吧！）"}
                        </button>
                    </div>
                </div>
            `;
        } else {
            const cellsHtml = card.cells.map((cell, idx) => {
                const highlightWin = card.claimed && cell.isWin;
                return `
                    <div class="relative h-[68px] rounded-2xl border-2 flex flex-col items-center justify-center select-none overflow-hidden transition ${
                        highlightWin
                            ? "border-amber-400 bg-amber-50 ring-2 ring-amber-300 scale-[1.03]"
                            : "border-slate-200 bg-white"
                    }">
                        <span class="text-2xl leading-none">${cell.emoji}</span>
                        <span class="text-[10px] font-black text-slate-600 mt-0.5 truncate max-w-[92%]">${cell.label}</span>
                        ${!cell.revealed ? `<canvas id="scratch-foil-${idx}" class="absolute inset-0 w-full h-full cursor-pointer"></canvas>` : ""}
                    </div>
                `;
            }).join("");

            const footerHtml = card.claimed
                ? `
                    <div class="rounded-2xl bg-emerald-50 border border-emerald-200 px-3 py-2 flex items-center justify-between gap-2">
                        <span class="text-xs font-black text-emerald-800">🎉 中獎：${card.prize.emoji} ${card.prize.label}！</span>
                        <button type="button" onclick="dismissClaimedScratchCard()"
                            class="px-3 py-1.5 rounded-xl bg-brand-600 hover:bg-brand-700 text-white font-black text-xs shrink-0">
                            ${tickets > 0 ? `再刮下一張 (${tickets})` : "完成"}
                        </button>
                    </div>
                `
                : `
                    <div class="flex items-center justify-between text-[11px] font-bold text-amber-800">
                        <span>用 Apple Pencil 或手指刮開，湊滿 3 個一樣就中獎！</span>
                        <button type="button" onclick="revealAllScratchCells()"
                            class="px-2.5 py-1 rounded-lg bg-white border border-amber-300 hover:bg-amber-100 font-black text-amber-900 shrink-0">
                            一鍵全刮
                        </button>
                    </div>
                `;

            stageHtml = `
                <div class="rounded-2xl bg-gradient-to-br from-amber-50 to-orange-50 border-2 border-amber-300 p-3 space-y-2.5 touch-none select-none">
                    <div id="scratch-card-grid" class="grid grid-cols-3 gap-2 touch-none select-none">${cellsHtml}</div>
                    ${footerHtml}
                </div>
            `;
        }

        // Limited Outfits Collection Gallery
        const ownedCount = window.PET_SCRATCH_OUTFITS.filter(o => pet.ownedItems.includes(o.id)).length;
        const galleryHtml = window.PET_SCRATCH_OUTFITS.map(item => {
            const owned = pet.ownedItems.includes(item.id);
            const equipped = pet.equippedHat === item.id || pet.equippedFace === item.id || pet.equippedNeck === item.id;
            return `
                <button type="button" onclick="toggleScratchOutfit('${item.id}')"
                    class="px-2.5 py-2 rounded-2xl border-2 text-left transition flex items-center justify-between gap-1.5 ${
                        equipped
                            ? "border-emerald-400 bg-emerald-50/80 shadow-xs"
                            : owned
                                ? "border-amber-200 bg-white hover:bg-amber-50/60 active:scale-95"
                                : "border-dashed border-slate-200 bg-slate-50/80 opacity-70"
                    }">
                    <div class="flex items-center gap-1.5 min-w-0">
                        <span class="text-lg shrink-0">${owned ? item.emoji : "❓"}</span>
                        <span class="font-black text-[11px] text-slate-800 truncate">${owned ? item.name : "神秘限定"}</span>
                    </div>
                    ${equipped
                        ? `<span class="px-1.5 py-0.5 rounded-full text-[9px] font-black bg-emerald-500 text-white shrink-0">穿戴中</span>`
                        : owned
                            ? `<span class="px-1.5 py-0.5 rounded-full text-[9px] font-black bg-amber-100 text-amber-800 shrink-0">穿戴</span>`
                            : ""}
                </button>
            `;
        }).join("");

        panel.innerHTML = `
            ${stageHtml}
            <div class="space-y-1.5">
                <div class="flex items-center justify-between text-[11px] font-black text-amber-800">
                    <span>🎁 刮刮樂限定裝扮圖鑑</span>
                    <span>已收集 ${ownedCount} / ${window.PET_SCRATCH_OUTFITS.length}</span>
                </div>
                <div class="grid grid-cols-2 sm:grid-cols-3 gap-1.5">${galleryHtml}</div>
            </div>
        `;

        if (card) {
            requestAnimationFrame(() => {
                initFoilCanvasesAndGrid(card);
            });
        }
    };

    window.generateScratchCardData = generateScratchCardData;
})();
