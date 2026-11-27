(() => {
    "use strict";

    const ACCOUNTS_KEY = "pixelwolfAccounts";
    const ACTIVE_ACCOUNT_KEY = "pixelwolfActiveAccountId";
    const ACCOUNT_DATA_PREFIX = "pixelwolfAccountData_";
    const LAST_PILOT_KEY = "pixelwolfLastPilotName";
    const CLEANUP_KEY = "pixelwolfNonOwnerCleanupV1";
    const MESSE_MODE_KEY = "pixelwolfMesseMode";
    const MESSE_LEADERBOARD_CLEARED_KEY = "pixelwolfMesseLeaderboardCleared";

    // Keys that belong to the global system or leaderboard, NOT per-account save state
    const GLOBAL_KEYS = new Set([
        ACCOUNTS_KEY,
        ACTIVE_ACCOUNT_KEY,
        LAST_PILOT_KEY,
        CLEANUP_KEY,
        MESSE_MODE_KEY,
        MESSE_LEADERBOARD_CLEARED_KEY,
        "pixelwolfLeaderboard",
        "pixelwolfLeaderboardResetV1"
    ]);

    function isAccountGameKey(key) {
        if (!key || !key.startsWith("pixelwolf")) return false;
        if (GLOBAL_KEYS.has(key)) return false;
        if (key.startsWith(ACCOUNT_DATA_PREFIX)) return false;
        return true;
    }

    function generateSalt() {
        const bytes = new Uint8Array(16);
        if (window.crypto && window.crypto.getRandomValues) {
            window.crypto.getRandomValues(bytes);
        } else {
            for (let i = 0; i < bytes.length; i++) {
                bytes[i] = Math.floor(Math.random() * 256);
            }
        }
        return Array.from(bytes, b => b.toString(16).padStart(2, "0")).join("");
    }

    // Pure-JS SHA-256 fallback when crypto.subtle is unavailable (e.g. file:// origin)
    function sha256Fallback(str) {
        const bytes = unescape(encodeURIComponent(str));
        const words = [];
        for (let i = 0; i < bytes.length; i++) {
            words[i >> 2] |= (bytes.charCodeAt(i) & 0xff) << (24 - (i % 4) * 8);
        }
        const bitLen = bytes.length * 8;
        words[bitLen >> 5] |= 0x80 << (24 - bitLen % 32);
        words[((bitLen + 64 >> 9) << 4) + 15] = bitLen;

        const K = [
            0x428a2f98,0x71374491,0xb5c0fbcf,0xe9b5dba5,0x3956c25b,0x59f111f1,0x923f82a4,0xab1c5ed5,
            0xd807aa98,0x12835b01,0x243185be,0x550c7dc3,0x72be5d74,0x80deb1fe,0x9bdc06a7,0xc19bf174,
            0xe49b69c1,0xefbe4786,0x0fc19dc6,0x240ca1cc,0x2de92c6f,0x4a7484aa,0x5cb0a9dc,0x76f988da,
            0x983e5152,0xa831c66d,0xb00327c8,0xbf597fc7,0xc6e00bf3,0xd5a79147,0x06ca6351,0x14292967,
            0x27b70a85,0x2e1b2138,0x4d2c6dfc,0x53380d13,0x650a7354,0x766a0abb,0x81c2c92e,0x92722c85,
            0xa2bfe8a1,0xa81a664b,0xc24b8b70,0xc76c51a3,0xd192e819,0xd6990624,0xf40e3585,0x106aa070,
            0x19a4c116,0x1e376c08,0x2748774c,0x34b0bcb5,0x391c0cb3,0x4ed8aa4a,0x5b9cca4f,0x682e6ff3,
            0x748f82ee,0x78a5636f,0x84c87814,0x8cc70208,0x90befffa,0xa4506ceb,0xbef9a3f7,0xc67178f2
        ];
        const H = [0x6a09e667,0xbb67ae85,0x3c6ef372,0xa54ff53a,0x510e527f,0x9b05688c,0x1f83d9ab,0x5be0cd19];
        const rotr = (x, n) => (x >>> n) | (x << (32 - n));
        const W = new Array(64);

        for (let i = 0; i < words.length; i += 16) {
            for (let t = 0; t < 16; t++) W[t] = words[i + t] | 0;
            for (let t = 16; t < 64; t++) {
                const s0 = rotr(W[t-15], 7) ^ rotr(W[t-15], 18) ^ (W[t-15] >>> 3);
                const s1 = rotr(W[t-2], 17) ^ rotr(W[t-2], 19) ^ (W[t-2] >>> 10);
                W[t] = (W[t-16] + s0 + W[t-7] + s1) | 0;
            }
            let [a, b, c, d, e, f, g, h] = H;
            for (let t = 0; t < 64; t++) {
                const S1 = rotr(e, 6) ^ rotr(e, 11) ^ rotr(e, 25);
                const ch = (e & f) ^ (~e & g);
                const temp1 = (h + S1 + ch + K[t] + W[t]) | 0;
                const S0 = rotr(a, 2) ^ rotr(a, 13) ^ rotr(a, 22);
                const maj = (a & b) ^ (a & c) ^ (b & c);
                const temp2 = (S0 + maj) | 0;
                h = g; g = f; f = e; e = (d + temp1) | 0;
                d = c; c = b; b = a; a = (temp1 + temp2) | 0;
            }
            H[0] = (H[0]+a)|0; H[1] = (H[1]+b)|0; H[2] = (H[2]+c)|0; H[3] = (H[3]+d)|0;
            H[4] = (H[4]+e)|0; H[5] = (H[5]+f)|0; H[6] = (H[6]+g)|0; H[7] = (H[7]+h)|0;
        }
        return H.map(x => (x >>> 0).toString(16).padStart(8, "0")).join("");
    }

    async function hashPassword(password, salt, algo = "sha256") {
        const payload = `${salt}:${password}`;
        if (algo === "sha256") {
            if (window.crypto && window.crypto.subtle && window.TextEncoder) {
                const data = new TextEncoder().encode(payload);
                const digest = await window.crypto.subtle.digest("SHA-256", data);
                return {
                    hash: Array.from(new Uint8Array(digest), b => b.toString(16).padStart(2, "0")).join(""),
                    algo: "sha256"
                };
            }
            return { hash: sha256Fallback(payload), algo: "sha256" };
        }
        return {
            hash: sha256Fallback(payload),
            algo: "sha256"
        };
    }

    class AccountManager {
        constructor() {
            this._accounts = this._loadAccounts();
            this._ensureOwnerAccount();
            this._cleanupNonOwnerAccountsOnce();
        }

        _cleanupNonOwnerAccountsOnce() {
            try {
                if (localStorage.getItem(CLEANUP_KEY) === "done") return;

                const owner = this._accounts.find(
                    a => a.id === "acc_owner" || (a.username && a.username.toLowerCase() === "owner")
                );
                if (!owner) return;

                const ownerDataKey = ACCOUNT_DATA_PREFIX + owner.id;
                const keysToDelete = [];
                for (let i = 0; i < localStorage.length; i++) {
                    const key = localStorage.key(i);
                    if (key && key.startsWith(ACCOUNT_DATA_PREFIX) && key !== ownerDataKey) {
                        keysToDelete.push(key);
                    }
                }
                for (const key of keysToDelete) {
                    localStorage.removeItem(key);
                }

                this._accounts = [owner];
                this._saveAccounts();

                const activeId = this.getActiveAccountId();
                if (activeId !== owner.id) {
                    const rawOwnerData = localStorage.getItem(ownerDataKey);
                    if (rawOwnerData) {
                        try {
                            const parsed = JSON.parse(rawOwnerData);
                            if (parsed && typeof parsed === "object" && Object.keys(parsed).length > 0) {
                                this._applyGameData(parsed);
                            }
                        } catch {}
                    }
                    localStorage.setItem(ACTIVE_ACCOUNT_KEY, owner.id);
                    localStorage.setItem(LAST_PILOT_KEY, owner.username);
                }

                localStorage.setItem(CLEANUP_KEY, "done");
            } catch {}
        }

        _ensureOwnerAccount() {
            const exists = this._accounts.some(a => a.username.toLowerCase() === "owner");
            if (exists) return;

            const ownerId = "acc_owner";
            const ownerAccount = {
                id: ownerId,
                username: "Owner",
                passwordHash: "b1a4409f528393fe173aee26101afd6abaf2c0a8da1b156d3ca0bd0f8513ab79",
                salt: "pw_owner_salt_2011",
                hashAlgo: "sha256",
                isOwner: true,
                createdAt: new Date().toISOString()
            };

            const existingData = this._collectCurrentGameData();
            this._accounts.unshift(ownerAccount);
            this._saveAccounts();

            try {
                if (!localStorage.getItem(ACCOUNT_DATA_PREFIX + ownerId)) {
                    localStorage.setItem(ACCOUNT_DATA_PREFIX + ownerId, JSON.stringify(existingData));
                }
                if (!this.getActiveAccountId()) {
                    localStorage.setItem(ACTIVE_ACCOUNT_KEY, ownerId);
                    localStorage.setItem(LAST_PILOT_KEY, "Owner");
                }
            } catch {}
        }

        _loadAccounts() {
            try {
                const raw = JSON.parse(localStorage.getItem(ACCOUNTS_KEY) || "[]");
                return Array.isArray(raw) ? raw : [];
            } catch {
                return [];
            }
        }

        _saveAccounts() {
            try {
                localStorage.setItem(ACCOUNTS_KEY, JSON.stringify(this._accounts));
            } catch {}
        }

        isMesseMode() {
            try {
                return localStorage.getItem(MESSE_MODE_KEY) === "true";
            } catch {
                return false;
            }
        }

        hasClearedMesseLeaderboard() {
            try {
                return localStorage.getItem(MESSE_LEADERBOARD_CLEARED_KEY) === "done";
            } catch {
                return false;
            }
        }

        setMesseMode(enabled, leaderboard = null) {
            const nextState = Boolean(enabled);
            let leaderboardClearedNow = false;
            try {
                localStorage.setItem(MESSE_MODE_KEY, String(nextState));
                if (nextState && !this.hasClearedMesseLeaderboard()) {
                    if (leaderboard && typeof leaderboard.clear === "function") {
                        leaderboard.clear();
                    } else {
                        localStorage.setItem("pixelwolfLeaderboard", "[]");
                    }
                    localStorage.setItem(MESSE_LEADERBOARD_CLEARED_KEY, "done");
                    leaderboardClearedNow = true;
                }
            } catch {}
            return { enabled: nextState, leaderboardClearedNow };
        }

        isOwnerAccount(accountOrId = null) {
            let acc = null;
            if (typeof accountOrId === "string") {
                acc = this._accounts.find(a => a.id === accountOrId) || null;
                if (!acc && accountOrId === "acc_owner") return true;
            } else if (accountOrId && typeof accountOrId === "object") {
                acc = accountOrId;
            } else {
                const activeId = this.getActiveAccountId();
                acc = activeId ? this._accounts.find(a => a.id === activeId) || null : null;
            }
            if (!acc) return false;
            return Boolean(
                acc.isOwner ||
                acc.id === "acc_owner" ||
                (acc.username && acc.username.toLowerCase() === "owner")
            );
        }

        getActiveAccountId() {
            try {
                return localStorage.getItem(ACTIVE_ACCOUNT_KEY) || null;
            } catch {
                return null;
            }
        }

        getActiveAccount() {
            const id = this.getActiveAccountId();
            if (!id) return null;
            const acc = this._accounts.find(a => a.id === id);
            return acc ? {
                id: acc.id,
                username: acc.username,
                createdAt: acc.createdAt,
                isOwner: this.isOwnerAccount(acc),
                isMesseVisitor: Boolean(acc.isMesseVisitor)
            } : null;
        }

        listAccounts() {
            return this._accounts.map(a => ({
                id: a.id,
                username: a.username,
                createdAt: a.createdAt,
                isOwner: this.isOwnerAccount(a),
                isMesseVisitor: Boolean(a.isMesseVisitor)
            }));
        }

        _collectCurrentGameData() {
            const data = {};
            try {
                for (let i = 0; i < localStorage.length; i++) {
                    const key = localStorage.key(i);
                    if (isAccountGameKey(key)) {
                        data[key] = localStorage.getItem(key);
                    }
                }
            } catch {}
            return data;
        }

        _clearCurrentGameData() {
            try {
                const keysToRemove = [];
                for (let i = 0; i < localStorage.length; i++) {
                    const key = localStorage.key(i);
                    if (isAccountGameKey(key)) {
                        keysToRemove.push(key);
                    }
                }
                for (const key of keysToRemove) {
                    localStorage.removeItem(key);
                }
            } catch {}
        }

        _applyGameData(data) {
            this._clearCurrentGameData();
            if (!data || typeof data !== "object") return;
            try {
                for (const [key, value] of Object.entries(data)) {
                    if (isAccountGameKey(key) && value !== null && value !== undefined) {
                        localStorage.setItem(key, String(value));
                    }
                }
            } catch {}
        }

        saveActiveAccountData() {
            const activeId = this.getActiveAccountId();
            if (!activeId) return;
            try {
                const snapshot = this._collectCurrentGameData();
                localStorage.setItem(ACCOUNT_DATA_PREFIX + activeId, JSON.stringify(snapshot));
            } catch {}
        }

        async register(username, password) {
            const cleanName = String(username || "").trim().slice(0, 20);
            const cleanPass = String(password || "");

            if (cleanName.length < 2) {
                return { ok: false, error: "Name muss mindestens 2 Zeichen lang sein." };
            }
            if (cleanPass.length < 3) {
                return { ok: false, error: "Passwort muss mindestens 3 Zeichen lang sein." };
            }
            if (this._accounts.some(a => a.username.toLowerCase() === cleanName.toLowerCase())) {
                return { ok: false, error: "Dieser Accountname existiert bereits." };
            }

            // Save any currently active account before switching
            this.saveActiveAccountData();

            const salt = generateSalt();
            const { hash, algo } = await hashPassword(cleanPass, salt);
            const id = "acc_" + Date.now().toString(36) + "_" + Math.random().toString(36).slice(2, 7);

            const isMesse = this.isMesseMode();
            const newAccount = {
                id,
                username: cleanName,
                passwordHash: hash,
                salt,
                hashAlgo: algo,
                isOwner: false,
                isMesseVisitor: isMesse,
                createdAt: new Date().toISOString()
            };

            // Migrate existing unowned localStorage save only outside Messe-Modus
            const isFirstAccount = !isMesse && this._accounts.length === 0 && !this.getActiveAccountId();
            const existingData = isFirstAccount ? this._collectCurrentGameData() : {};
            const hasExistingSave = Object.keys(existingData).length > 0;

            const messeInitialData = isMesse
                ? {
                    pixelwolfStartLevel: "4",
                    pixelwolfDoubleShotUnlocked: "true",
                    pixelwolfTotalXP: "100",
                    pixelwolfMaxLives: "3",
                    pixelwolfEquippedSkin: "default",
                    pixelwolfUnlockedSkins: JSON.stringify(["default"]),
                    pixelwolfSkinLevelDefault: "0",
                    pixelwolfSkinUpgrades: JSON.stringify({
                        default: { fireRate: 5, magnet: 5, movement: 5, energyRecharge: 5 },
                        solar:   { fireRate: 0, magnet: 0, movement: 0, energyRecharge: 0 },
                        plasma:  { fireRate: 0, magnet: 0, movement: 0, energyRecharge: 0 },
                        shadow:  { fireRate: 0, magnet: 0, movement: 0, energyRecharge: 0 },
                        ice:     { fireRate: 0, magnet: 0, movement: 0, energyRecharge: 0 },
                        magma:   { fireRate: 0, magnet: 0, movement: 0, energyRecharge: 0 }
                    })
                }
                : null;

            const initialAccountData = hasExistingSave
                ? existingData
                : (messeInitialData || {});

            this._accounts.push(newAccount);
            this._saveAccounts();

            try {
                localStorage.setItem(ACCOUNT_DATA_PREFIX + id, JSON.stringify(initialAccountData));
                localStorage.setItem(ACTIVE_ACCOUNT_KEY, id);
                localStorage.setItem(LAST_PILOT_KEY, cleanName);
            } catch {}

            if (messeInitialData) {
                this._applyGameData(messeInitialData);
            } else if (!hasExistingSave) {
                this._clearCurrentGameData();
            }

            return {
                ok: true,
                migrated: hasExistingSave,
                messeVisitor: isMesse,
                account: { id, username: cleanName, isOwner: false, isMesseVisitor: isMesse }
            };
        }

        async login(username, password) {
            const cleanName = String(username || "").trim();
            const cleanPass = String(password || "");
            const account = this._accounts.find(a => a.username.toLowerCase() === cleanName.toLowerCase());

            if (!account) {
                return { ok: false, error: "Account nicht gefunden." };
            }

            const { hash } = await hashPassword(cleanPass, account.salt, account.hashAlgo || "sha256");
            if (hash !== account.passwordHash) {
                return { ok: false, error: "Falsches Passwort." };
            }

            // Save current account's data before switching
            this.saveActiveAccountData();

            let targetData = {};
            try {
                targetData = JSON.parse(localStorage.getItem(ACCOUNT_DATA_PREFIX + account.id) || "{}");
            } catch {
                targetData = {};
            }

            this._applyGameData(targetData);

            try {
                localStorage.setItem(ACTIVE_ACCOUNT_KEY, account.id);
                localStorage.setItem(LAST_PILOT_KEY, account.username);
            } catch {}

            return {
                ok: true,
                account: { id: account.id, username: account.username }
            };
        }

        logout() {
            this.saveActiveAccountData();
            this._clearCurrentGameData();
            try {
                localStorage.removeItem(ACTIVE_ACCOUNT_KEY);
            } catch {}
            return { ok: true };
        }
    }

    window.PixelWolfAccounts = new AccountManager();
})();
