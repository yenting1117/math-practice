// ==================== iPAD + APPLE PENCIL SCRATCHPAD MODULE ====================
// Supports per-question inline scratchpads AND a docked side scratchpad for iPad landscape.
// Features: faint alignment gridlines, Apple Pencil palm-rejection mode, pen colors, eraser, undo, clear.

(function() {
    const instances = new Map();

    class Scratchpad {
        constructor(canvas, options = {}) {
            this.canvas = canvas;
            this.ctx = canvas.getContext("2d");
            this.strokes = []; // Array of { color, width, isEraser, points: [{x, y}] }
            this.currentStroke = null;
            this.color = options.color || "#0f172a";
            this.lineWidth = options.lineWidth || 2.6;
            this.isEraser = false;
            this.showGrid = options.showGrid !== false;
            this.pencilOnly = Boolean(options.pencilOnly);
            this.gridSize = options.gridSize || 34;
            this._activePointerId = null;

            this._bindEvents();
            this.resize();
        }

        _bindEvents() {
            const c = this.canvas;
            c.style.touchAction = "none";

            c.addEventListener("pointerdown", (e) => {
                if (this.pencilOnly && e.pointerType === "touch") return;
                if (this._activePointerId !== null) return;
                e.preventDefault();
                c.setPointerCapture(e.pointerId);
                this._activePointerId = e.pointerId;
                const pt = this._getPos(e);
                this.currentStroke = {
                    color: this.color,
                    width: this.isEraser ? 18 : this.lineWidth,
                    isEraser: this.isEraser,
                    points: [pt]
                };
                this.strokes.push(this.currentStroke);
                this._drawSegment(this.currentStroke, pt, pt);
            });

            c.addEventListener("pointermove", (e) => {
                if (e.pointerId !== this._activePointerId || !this.currentStroke) return;
                e.preventDefault();
                const pts = this.currentStroke.points;
                const prev = pts[pts.length - 1];
                const pt = this._getPos(e);
                pts.push(pt);
                this._drawSegment(this.currentStroke, prev, pt);
            });

            const endStroke = (e) => {
                if (e.pointerId !== this._activePointerId) return;
                this._activePointerId = null;
                this.currentStroke = null;
            };
            c.addEventListener("pointerup", endStroke);
            c.addEventListener("pointercancel", endStroke);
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

        _drawGrid() {
            if (!this.showGrid) return;
            const rect = this.canvas.getBoundingClientRect();
            const ctx = this.ctx;
            ctx.save();
            ctx.strokeStyle = "#e2e8f0";
            ctx.lineWidth = 1;
            const step = this.gridSize;
            ctx.beginPath();
            for (let x = step; x < rect.width; x += step) {
                ctx.moveTo(x + 0.5, 0);
                ctx.lineTo(x + 0.5, rect.height);
            }
            for (let y = step; y < rect.height; y += step) {
                ctx.moveTo(0, y + 0.5);
                ctx.lineTo(rect.width, y + 0.5);
            }
            ctx.stroke();
            ctx.restore();
        }

        _drawSegment(stroke, p1, p2) {
            const ctx = this.ctx;
            ctx.save();
            ctx.lineCap = "round";
            ctx.lineJoin = "round";
            if (stroke.isEraser) {
                ctx.strokeStyle = "#ffffff";
                ctx.lineWidth = stroke.width;
            } else {
                ctx.strokeStyle = stroke.color;
                ctx.lineWidth = stroke.width;
            }
            ctx.beginPath();
            ctx.moveTo(p1.x, p1.y);
            ctx.lineTo(p2.x, p2.y);
            ctx.stroke();
            ctx.restore();
            if (stroke.isEraser && this.showGrid) {
                // Keep faint grid visible after erasing
                this.redraw();
            }
        }

        redraw() {
            const rect = this.canvas.getBoundingClientRect();
            const ctx = this.ctx;
            ctx.clearRect(0, 0, rect.width, rect.height);
            ctx.fillStyle = "#ffffff";
            ctx.fillRect(0, 0, rect.width, rect.height);
            this._drawGrid();

            for (const stroke of this.strokes) {
                if (!stroke.points.length) continue;
                ctx.save();
                ctx.lineCap = "round";
                ctx.lineJoin = "round";
                ctx.strokeStyle = stroke.isEraser ? "#ffffff" : stroke.color;
                ctx.lineWidth = stroke.width;
                ctx.beginPath();
                ctx.moveTo(stroke.points[0].x, stroke.points[0].y);
                for (let i = 1; i < stroke.points.length; i++) {
                    ctx.lineTo(stroke.points[i].x, stroke.points[i].y);
                }
                if (stroke.points.length === 1) {
                    ctx.lineTo(stroke.points[0].x + 0.1, stroke.points[0].y + 0.1);
                }
                ctx.stroke();
                ctx.restore();
            }
        }

        setColor(color) {
            this.color = color;
            this.isEraser = false;
        }

        setEraser(flag) {
            this.isEraser = Boolean(flag);
        }

        toggleGrid() {
            this.showGrid = !this.showGrid;
            this.redraw();
            return this.showGrid;
        }

        setPencilOnly(flag) {
            this.pencilOnly = Boolean(flag);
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
    }

    window.MathScratchpad = {
        mount(id, canvasEl, options = {}) {
            if (!canvasEl) return null;
            const pad = new Scratchpad(canvasEl, options);
            instances.set(id, pad);
            return pad;
        },
        get(id) {
            return instances.get(id) || null;
        },
        destroy(id) {
            instances.delete(id);
        },
        clearAllInline() {
            for (const [key] of instances.entries()) {
                if (key !== "dock") instances.delete(key);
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
