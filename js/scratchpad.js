// ==================== iPAD + APPLE PENCIL SCRATCHPAD MODULE ====================
// High-responsiveness handwriting canvas for elementary math vertical calculations.
// Features:
// - CSS background alignment grid (never erased by eraser!)
// - Quadratic Bézier curve smoothing + Apple Pencil getCoalescedEvents() 240Hz support
// - Subtle Apple Pencil pressure sensitivity
// - Live visual eraser circle cursor showing exact erase radius under Pencil/finger
// - Smart palm rejection (manual pencil-only toggle + automatic 500ms post-pen palm guard)
// - Preserves strokes cleanly across height expansions & resizes

(function() {
    const instances = new Map();

    class Scratchpad {
        constructor(canvas, options = {}) {
            this.canvas = canvas;
            this.ctx = canvas.getContext("2d");
            this.strokes = []; // { color, width, isEraser, points: [{x, y, w}] }
            this.currentStroke = null;
            this.color = options.color || "#0f172a";
            this.lineWidth = options.lineWidth || 2.8;
            this.eraserSize = options.eraserSize || 28;
            this.isEraser = false;
            this.showGrid = options.showGrid !== false;
            this.pencilOnly = Boolean(options.pencilOnly);
            this.gridSize = options.gridSize || 34;
            this._activePointerId = null;
            this._lastPenTs = 0;

            this._setupEraserRing();
            this._applyGridStyle();
            this._bindEvents();
            this.resize();
        }

        _setupEraserRing() {
            const parent = this.canvas.parentElement;
            if (!parent) return;
            if (getComputedStyle(parent).position === "static") {
                parent.style.position = "relative";
            }
            const ring = document.createElement("div");
            ring.className = "scratchpad-eraser-ring";
            Object.assign(ring.style, {
                position: "absolute",
                pointerEvents: "none",
                borderRadius: "9999px",
                border: "2px solid #d97706",
                backgroundColor: "rgba(251, 191, 36, 0.22)",
                boxShadow: "0 0 0 1.5px rgba(255, 255, 255, 0.85)",
                transform: "translate(-50%, -50%)",
                display: "none",
                zIndex: "25",
                width: `${this.eraserSize}px`,
                height: `${this.eraserSize}px`
            });
            parent.appendChild(ring);
            this.eraserRing = ring;
        }

        _showEraserRing(pt) {
            if (!this.eraserRing || !this.isEraser) return;
            this.eraserRing.style.width = `${this.eraserSize}px`;
            this.eraserRing.style.height = `${this.eraserSize}px`;
            this.eraserRing.style.left = `${this.canvas.offsetLeft + pt.x}px`;
            this.eraserRing.style.top = `${this.canvas.offsetTop + pt.y}px`;
            this.eraserRing.style.display = "block";
        }

        _hideEraserRing() {
            if (this.eraserRing) {
                this.eraserRing.style.display = "none";
            }
        }

        _applyGridStyle() {
            this.canvas.style.backgroundColor = "#ffffff";
            this.canvas.style.webkitUserSelect = "none";
            this.canvas.style.userSelect = "none";
            this.canvas.style.webkitTouchCallout = "none";
            if (this.showGrid) {
                const s = this.gridSize;
                this.canvas.style.backgroundImage =
                    "linear-gradient(to right, #e2e8f0 1px, transparent 1px), linear-gradient(to bottom, #e2e8f0 1px, transparent 1px)";
                this.canvas.style.backgroundSize = `${s}px ${s}px`;
            } else {
                this.canvas.style.backgroundImage = "none";
            }
        }

        _syncTouchAction() {
            // In pencil-only mode, allow finger scrolling on iPad; otherwise lock canvas for smooth drawing
            this.canvas.style.touchAction = this.pencilOnly ? "pan-y" : "none";
        }

        _shouldIgnorePointer(e) {
            if (e.pointerType === "pen") {
                this._lastPenTs = performance.now();
                return false;
            }
            if (e.pointerType === "touch") {
                if (this.pencilOnly) return true;
                // Automatic palm guard: ignore stray touch within 500ms after Apple Pencil contact
                if (performance.now() - this._lastPenTs < 500) return true;
            }
            return false;
        }

        _computeWidth(e) {
            if (this.isEraser) return this.eraserSize;
            if (e.pointerType === "pen" && typeof e.pressure === "number" && e.pressure > 0 && e.pressure <= 1) {
                return Math.max(1.8, Math.min(4.2, this.lineWidth * (0.65 + e.pressure * 0.85)));
            }
            return this.lineWidth;
        }

        _bindEvents() {
            const c = this.canvas;
            this._syncTouchAction();

            // Prevent iPad Safari magnifier / scroll hijack while drawing
            c.addEventListener("touchstart", (e) => {
                if (!this.pencilOnly) e.preventDefault();
            }, { passive: false });

            c.addEventListener("pointerdown", (e) => {
                if (this._shouldIgnorePointer(e)) return;
                if (this._activePointerId !== null) return;
                e.preventDefault();
                try { c.setPointerCapture(e.pointerId); } catch (_) {}
                this._activePointerId = e.pointerId;

                const pt = this._getPos(e);
                const w = this._computeWidth(e);
                this.currentStroke = {
                    color: this.color,
                    width: w,
                    isEraser: this.isEraser,
                    points: [pt]
                };
                this.strokes.push(this.currentStroke);

                if (this.isEraser) this._showEraserRing(pt);
                this._drawDot(this.currentStroke, pt);
            });

            c.addEventListener("pointermove", (e) => {
                // Support Apple Pencil Hover & mouse hover preview for eraser ring
                if (this._activePointerId === null) {
                    if (this.isEraser && (e.pointerType === "pen" || e.pointerType === "mouse")) {
                        this._showEraserRing(this._getPos(e));
                    }
                    return;
                }
                if (e.pointerId !== this._activePointerId || !this.currentStroke) return;
                e.preventDefault();

                const events = typeof e.getCoalescedEvents === "function" ? e.getCoalescedEvents() : [e];
                const list = events && events.length > 0 ? events : [e];
                for (const ev of list) {
                    const pt = this._getPos(ev);
                    const pts = this.currentStroke.points;
                    const prev = pts[pts.length - 1];
                    const dx = pt.x - prev.x;
                    const dy = pt.y - prev.y;
                    // Tiny distance filter avoids micro-jitter
                    if (dx * dx + dy * dy < 1.2) continue;
                    pts.push(pt);
                    this._drawSmoothTail(this.currentStroke);
                    if (this.isEraser) this._showEraserRing(pt);
                }
            });

            const endStroke = (e) => {
                if (e.pointerId !== this._activePointerId) return;
                this._activePointerId = null;
                this.currentStroke = null;
                if (e.pointerType === "touch") {
                    this._hideEraserRing();
                } else if (this.isEraser) {
                    // Brief keep for pen/mouse, hide on leave
                    this._hideEraserRing();
                }
            };
            c.addEventListener("pointerup", endStroke);
            c.addEventListener("pointercancel", endStroke);
            c.addEventListener("pointerleave", () => {
                if (this._activePointerId === null) this._hideEraserRing();
            });
        }

        _getPos(e) {
            const rect = this.canvas.getBoundingClientRect();
            return {
                x: e.clientX - rect.left,
                y: e.clientY - rect.top
            };
        }

        resize() {
            const rect = this.canvas.getBoundingClientRect();
            if (rect.width === 0 || rect.height === 0) return;
            const dpr = Math.min(window.devicePixelRatio || 1, 2);
            this.canvas.width = Math.round(rect.width * dpr);
            this.canvas.height = Math.round(rect.height * dpr);
            this.ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
            this.redraw();
        }

        _configureCtx(stroke) {
            const ctx = this.ctx;
            ctx.lineCap = "round";
            ctx.lineJoin = "round";
            ctx.lineWidth = stroke.width;
            if (stroke.isEraser) {
                ctx.globalCompositeOperation = "destination-out";
                ctx.strokeStyle = "rgba(0,0,0,1)";
                ctx.fillStyle = "rgba(0,0,0,1)";
            } else {
                ctx.globalCompositeOperation = "source-over";
                ctx.strokeStyle = stroke.color;
                ctx.fillStyle = stroke.color;
            }
        }

        _drawDot(stroke, pt) {
            const ctx = this.ctx;
            ctx.save();
            this._configureCtx(stroke);
            ctx.beginPath();
            ctx.arc(pt.x, pt.y, stroke.width / 2, 0, Math.PI * 2);
            ctx.fill();
            ctx.restore();
        }

        // Smooth midpoint quadratic Bézier curve for the latest point
        _drawSmoothTail(stroke) {
            const pts = stroke.points;
            const n = pts.length;
            if (n < 2) return;
            const ctx = this.ctx;
            ctx.save();
            this._configureCtx(stroke);
            ctx.beginPath();
            if (n === 2) {
                ctx.moveTo(pts[0].x, pts[0].y);
                ctx.lineTo(pts[1].x, pts[1].y);
            } else {
                const p0 = pts[n - 3];
                const p1 = pts[n - 2];
                const p2 = pts[n - 1];
                const mid1x = (p0.x + p1.x) / 2;
                const mid1y = (p0.y + p1.y) / 2;
                const mid2x = (p1.x + p2.x) / 2;
                const mid2y = (p1.y + p2.y) / 2;
                ctx.moveTo(mid1x, mid1y);
                ctx.quadraticCurveTo(p1.x, p1.y, mid2x, mid2y);
            }
            ctx.stroke();
            ctx.restore();
        }

        redraw() {
            const rect = this.canvas.getBoundingClientRect();
            const ctx = this.ctx;
            ctx.clearRect(0, 0, rect.width, rect.height);

            for (const stroke of this.strokes) {
                const pts = stroke.points;
                if (!pts.length) continue;
                ctx.save();
                this._configureCtx(stroke);
                if (pts.length === 1) {
                    ctx.beginPath();
                    ctx.arc(pts[0].x, pts[0].y, stroke.width / 2, 0, Math.PI * 2);
                    ctx.fill();
                } else if (pts.length === 2) {
                    ctx.beginPath();
                    ctx.moveTo(pts[0].x, pts[0].y);
                    ctx.lineTo(pts[1].x, pts[1].y);
                    ctx.stroke();
                } else {
                    ctx.beginPath();
                    ctx.moveTo(pts[0].x, pts[0].y);
                    for (let i = 1; i < pts.length - 1; i++) {
                        const midX = (pts[i].x + pts[i + 1].x) / 2;
                        const midY = (pts[i].y + pts[i + 1].y) / 2;
                        ctx.quadraticCurveTo(pts[i].x, pts[i].y, midX, midY);
                    }
                    const last = pts[pts.length - 1];
                    ctx.lineTo(last.x, last.y);
                    ctx.stroke();
                }
                ctx.restore();
            }
        }

        setColor(color) {
            this.color = color;
            this.isEraser = false;
            this._hideEraserRing();
            this.canvas.style.cursor = "crosshair";
            this.canvas.classList.remove("border-amber-400");
            this.canvas.classList.add("border-slate-200");
        }

        setEraser(flag) {
            this.isEraser = Boolean(flag);
            if (this.isEraser) {
                this.canvas.style.cursor = "none";
                this.canvas.classList.remove("border-slate-200");
                this.canvas.classList.add("border-amber-400");
            } else {
                this._hideEraserRing();
                this.canvas.style.cursor = "crosshair";
                this.canvas.classList.remove("border-amber-400");
                this.canvas.classList.add("border-slate-200");
            }
        }

        toggleGrid() {
            this.showGrid = !this.showGrid;
            this._applyGridStyle();
            return this.showGrid;
        }

        setPencilOnly(flag) {
            this.pencilOnly = Boolean(flag);
            this._syncTouchAction();
        }

        undo() {
            if (this.strokes.length > 0) {
                this.strokes.pop();
                this.redraw();
            }
        }

        clear() {
            this.strokes = [];
            this.redraw();
        }

        destroy() {
            if (this.eraserRing && this.eraserRing.parentElement) {
                this.eraserRing.remove();
            }
        }
    }

    window.MathScratchpad = {
        mount(id, canvasEl, options = {}) {
            if (!canvasEl) return null;
            if (instances.has(id)) instances.get(id).destroy();
            const pad = new Scratchpad(canvasEl, options);
            instances.set(id, pad);
            return pad;
        },
        get(id) {
            return instances.get(id) || null;
        },
        destroy(id) {
            if (instances.has(id)) {
                instances.get(id).destroy();
                instances.delete(id);
            }
        },
        clearAllInline() {
            for (const [key, pad] of instances.entries()) {
                if (key !== "dock") {
                    pad.destroy();
                    instances.delete(key);
                }
            }
        },
        setGlobalPencilOnly(flag) {
            for (const pad of instances.values()) {
                pad.setPencilOnly(flag);
            }
        },
        resizeAll() {
            for (const pad of instances.values()) {
                pad.resize();
            }
        }
    };

    window.addEventListener("resize", () => {
        window.MathScratchpad.resizeAll();
    });
})();
