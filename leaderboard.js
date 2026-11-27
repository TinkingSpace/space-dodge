(() => {
    "use strict";

    // =========================================================
    // PixelWolf Leaderboard – lokale Bestenliste
    // Struktur: Array von { name, score, date }
    // Vorbereitet für spätere Online-Erweiterung über eine REST-API.
    // =========================================================

    const STORAGE_KEY = "pixelwolfLeaderboard";
    const RESET_KEY = "pixelwolfLeaderboardResetV1";
    const MAX_ENTRIES = 10;

    class Leaderboard {
        constructor() {
            this._resetOnce();
            this._entries = this._load();
        }

        _resetOnce() {
            try {
                if (localStorage.getItem(RESET_KEY) === "done") return;
                localStorage.setItem(STORAGE_KEY, "[]");
                localStorage.setItem(RESET_KEY, "done");
            } catch {}
        }

        clear() {
            this._entries = [];
            this._save();
        }

        _deduplicate(entries) {
            const byKey = new Map();
            for (const entry of entries) {
                const key = entry.accountId
                    ? `id:${entry.accountId}`
                    : `name:${String(entry.name || "Pilot").trim().toLowerCase()}`;
                const existing = byKey.get(key);
                if (!existing || entry.score > existing.score) {
                    byKey.set(key, entry);
                }
            }
            return Array.from(byKey.values())
                .sort((a, b) => b.score - a.score)
                .slice(0, MAX_ENTRIES);
        }

        _load() {
            try {
                const raw = JSON.parse(localStorage.getItem(STORAGE_KEY) || "[]");
                if (!Array.isArray(raw)) return [];
                const valid = raw.filter(e => e && typeof e.score === "number" && e.score > 0);
                const cleaned = this._deduplicate(valid);
                if (cleaned.length !== valid.length) {
                    try {
                        localStorage.setItem(STORAGE_KEY, JSON.stringify(cleaned));
                    } catch {}
                }
                return cleaned;
            } catch {
                return [];
            }
        }

        _save() {
            try {
                localStorage.setItem(STORAGE_KEY, JSON.stringify(this._entries));
            } catch {}
        }

        /**
         * Neuen Score eintragen.
         * @param {string} name      Spielername (max. 20 Zeichen)
         * @param {number} score     Erreichter Punktestand
         * @param {string} [accountId] Eindeutige Account-ID
         * @returns {number|null} Rang (1-basiert) oder null wenn nicht eingetragen
         */
        submit(name, score, accountId = null) {
            if (typeof score !== "number" || score <= 0) return null;
            const safeName = String(name || "Pilot").slice(0, 20).trim() || "Pilot";
            const cleanScore = Math.floor(score);
            const cleanAccountId = accountId ? String(accountId).trim() : null;
            const today = new Date().toISOString().slice(0, 10);

            const existingIndex = cleanAccountId
                ? this._entries.findIndex(e => e.accountId === cleanAccountId)
                : this._entries.findIndex(e => !e.accountId && e.name === safeName);

            let targetEntry;
            if (existingIndex !== -1) {
                targetEntry = this._entries[existingIndex];
                if (cleanScore > targetEntry.score) {
                    targetEntry.score = cleanScore;
                    targetEntry.name = safeName;
                    targetEntry.date = today;
                }
            } else {
                targetEntry = {
                    name: safeName,
                    score: cleanScore,
                    date: today
                };
                if (cleanAccountId) {
                    targetEntry.accountId = cleanAccountId;
                }
                this._entries.push(targetEntry);
            }

            this._entries = this._deduplicate(this._entries);
            this._save();

            const rank = this._entries.findIndex(e =>
                cleanAccountId ? e.accountId === cleanAccountId : e === targetEntry
            ) + 1;
            return rank > 0 ? rank : null;
        }

        getEntries() {
            return [...this._entries];
        }

        isHighScore(score) {
            if (typeof score !== "number" || score <= 0) return false;
            if (this._entries.length < MAX_ENTRIES) return true;
            return score > (this._entries[this._entries.length - 1]?.score || 0);
        }

        /**
         * Vorbereitung für Online-Bestenliste.
         * Diese Methode kann später gegen einen API-Aufruf ausgetauscht werden.
         * @returns {Promise<Array>}
         */
        async fetchOnline() {
            // Platzhalter – gibt lokale Einträge zurück bis Online-API verfügbar ist.
            return this.getEntries();
        }
    }

    window.PixelWolfLeaderboard = { Leaderboard };
})();