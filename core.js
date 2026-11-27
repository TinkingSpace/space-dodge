(() => {
    "use strict";

    const GameState = Object.freeze({
        MENU: "menu",
        PLAYING: "playing",
        PAUSED: "paused",
        GAME_OVER: "game-over"
    });
    class InputController {
        constructor() {
            this.actions = new Set();
            this.justPressed = new Set();
            this.justReleased = new Set();

            this.keyMap = {
                ArrowLeft: "left", a: "left", A: "left",
                ArrowRight: "right", d: "right", D: "right",
                ArrowUp: "up", w: "up", W: "up",
                ArrowDown: "down", s: "down", S: "down",
                Space: "fire", " ": "fire",
                KeyQ: "shockwave", q: "shockwave", Q: "shockwave", e: "shockwave", E: "shockwave",
                Escape: "pause"
            };

            const isTypingInInput = (el) => {
                const target = el || document.activeElement;
                if (!target) return false;
                const tag = target.tagName;
                return tag === "INPUT" || tag === "TEXTAREA" || tag === "SELECT" || target.isContentEditable;
            };

            window.addEventListener("keydown", event => {
                if (isTypingInInput(event.target) || isTypingInInput(document.activeElement)) return;

                const action = this.keyMap[event.code] || this.keyMap[event.key];

                if (!action) return;

                if ([
                    "left", "right", "up", "down",
                    "fire", "shockwave"
                ].includes(action)) {
                    event.preventDefault();
                }

                if (!this.actions.has(action)) {
                    this.justPressed.add(action);
                }

                this.actions.add(action);
            });

            window.addEventListener("keyup", event => {
                if (isTypingInInput(event.target) || isTypingInInput(document.activeElement)) return;

                const action = this.keyMap[event.code] || this.keyMap[event.key];

                if (!action) return;

                this.actions.delete(action);
                this.justReleased.add(action);
            });

            window.addEventListener("focusin", event => {
                if (isTypingInInput(event.target)) this.clear();
            });

            window.addEventListener("blur", () => this.clear());
        }

        isDown(action) {
            return this.actions.has(action);
        }

        consume(action) {
            if (!this.justPressed.has(action)) return false;

            this.justPressed.delete(action);
            return true;
        }

        consumeReleased(action) {
            if (!this.justReleased.has(action)) return false;

            this.justReleased.delete(action);
            return true;
        }

        set(action, isDown) {
            if (isDown) {
                if (!this.actions.has(action)) {
                    this.justPressed.add(action);
                }

                this.actions.add(action);
            } else {
                if (this.actions.has(action)) {
                    this.justReleased.add(action);
                }

                this.actions.delete(action);
            }
        }

        endFrame() {
            this.justPressed.clear();
            this.justReleased.clear();
        }

        clear() {
            for (const action of this.actions) {
                this.justReleased.add(action);
            }

            this.actions.clear();
            this.justPressed.clear();
        }
    }

    class Storage {
        static number(key, fallback = 0) {
            try {
                const raw = localStorage.getItem(key);
                if (raw === null) return fallback;
                const value = Number(raw);
                return Number.isFinite(value) && value >= 0 ? value : fallback;
            } catch {
                return fallback;
            }
        }

        static flag(key) {
            try {
                return localStorage.getItem(key) === "true";
            } catch {
                return false;
            }
        }

        static saveNumber(key, value) {
            try {
                localStorage.setItem(
                    key,
                    String(Math.max(0, Math.floor(value)))
                );
            } catch {}
        }
    }

    function clamp(value, min, max) {
        return Math.max(min, Math.min(max, value));
    }

    function random(min, max) {
        return Math.random() * (max - min) + min;
    }

    function overlaps(first, second) {
        if (!first || !second) return false;

        // Wenn beide DisplayObject-Koordinaten (x, y, width, height) vorhanden sind,
        // verwenden wir eine schnelle AABB-Berechnung ohne getBounds()-Transformationsmatrizen.
        if (typeof first.x === "number" && typeof second.x === "number" &&
            typeof first.width === "number" && typeof second.width === "number") {
            const aAnchorX = first.anchor ? first.anchor.x : 0;
            const aAnchorY = first.anchor ? first.anchor.y : 0;
            const bAnchorX = second.anchor ? second.anchor.x : 0;
            const bAnchorY = second.anchor ? second.anchor.y : 0;

            const aLeft = first.x - aAnchorX * first.width;
            const aTop = first.y - aAnchorY * first.height;
            const bLeft = second.x - bAnchorX * second.width;
            const bTop = second.y - bAnchorY * second.height;

            return (
                aLeft < bLeft + second.width &&
                aLeft + first.width > bLeft &&
                aTop < bTop + second.height &&
                aTop + first.height > bTop
            );
        }

        const a = first.getBounds();
        const b = second.getBounds();

        return (
            a.x < b.x + b.width &&
            a.x + a.width > b.x &&
            a.y < b.y + b.height &&
            a.y + a.height > b.y
        );
    }

    window.PixelWolfCore = {
        GameState,
        InputController,
        Storage,
        clamp,
        random,
        overlaps
    };
})();