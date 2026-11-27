(() => {
    "use strict";

    const STORAGE_KEY = "pixelwolfMissions";
    const ACTIVE_COUNT = 5;

    const MISSION_POOL = [
        {
            id: "ufo15",
            name: "UFO-Jäger",
            desc: "Besiege 15 UFOs.",
            type: "ufoKills",
            target: 15,
            reward: 20
        },
        {
            id: "asteroid20",
            name: "Asteroiden-Vernichter",
            desc: "Zerstöre 20 Asteroiden.",
            type: "asteroidKills",
            target: 20,
            reward: 25
        },
        {
            id: "survive180",
            name: "Überlebenskünstler",
            desc: "Überlebe drei Minuten (180s) in einer Runde.",
            type: "surviveSeconds",
            target: 180,
            reward: 35
        },
        {
            id: "dust10",
            name: "Staub-Sammler",
            desc: "Sammle 10 Asteroidenstaub.",
            type: "dustCollected",
            target: 10,
            reward: 25
        },
        {
            id: "shockwave3",
            name: "Schockwellen-Taktiker",
            desc: "Benutze 3 Schockwellen.",
            type: "shockwavesUsed",
            target: 3,
            reward: 25
        },
        {
            id: "ufo10",
            name: "UFO-Abfangjäger",
            desc: "Zerstöre 10 UFOs.",
            type: "ufoKills",
            target: 10,
            reward: 15
        },
        {
            id: "score300",
            name: "Punkte-Meister",
            desc: "Erreiche 300 Punkte in einer Runde.",
            type: "scoreReach",
            target: 300,
            reward: 30
        },
        {
            id: "powerup5",
            name: "Power-Up-Sucher",
            desc: "Sammle 5 Power-ups.",
            type: "powerUpsCollected",
            target: 5,
            reward: 20
        },
        {
            id: "armored5",
            name: "Panzerknacker",
            desc: "Zerstöre 5 gepanzerte UFOs.",
            type: "armoredKills",
            target: 5,
            reward: 25
        },
        {
            id: "coins50",
            name: "Münzsammler",
            desc: "Sammle 50 Münzen in einer Runde.",
            type: "coinsInRun",
            target: 50,
            reward: 25
        }
    ];

    const RUN_TYPES = new Set([
        "surviveSeconds",
        "scoreReach",
        "coinsInRun",
        "ufoKills",
        "heavyKills",
        "armoredKills",
        "fighterKills",
        "asteroidKills",
        "shockwavesUsed",
        "powerUpsCollected",
        "levelUps",
        "dustCollected"
    ]);

    const COUNTER_DEFAULTS = {
        coinsInRun: 0,
        surviveSeconds: 0,
        scoreReach: 0,
        powerUpsCollected: 0,
        shockwavesUsed: 0,
        ufoKills: 0,
        heavyKills: 0,
        armoredKills: 0,
        fighterKills: 0,
        asteroidKills: 0,
        levelUps: 0,
        dustCollected: 0
    };

    const PERSISTENT_DEFAULTS = {
        ufoKills: 0,
        heavyKills: 0,
        armoredKills: 0,
        fighterKills: 0,
        asteroidKills: 0,
        shockwavesUsed: 0,
        levelUps: 0,
        powerUpsCollected: 0,
        dustCollected: 0,
        distinctUfoTypes: []
    };

    function safeNumber(value) {
        const number = Number(value);

        return Number.isFinite(number) && number >= 0
            ? number
            : 0;
    }

    function makeId() {
        return `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 10)}`;
    }

    class MissionSystem {
        constructor() {
            this.ACTIVE_COUNT = ACTIVE_COUNT;
            this.state = this._loadState();
        }

        _defaultState() {
            return {
                active: [],
                completedIds: [],
                usedIds: [],
                nextInstance: 1,
                runCounters: { ...COUNTER_DEFAULTS },
                persistentCounters: {
                    ...PERSISTENT_DEFAULTS,
                    distinctUfoTypes: []
                }
            };
        }

        _loadState() {
            const defaults = this._defaultState();

            try {
                const parsed = JSON.parse(
                    localStorage.getItem(STORAGE_KEY) || "null"
                );

                if (!parsed || typeof parsed !== "object") {
                    return defaults;
                }

                const knownIds = new Set(
                    MISSION_POOL.map(mission => mission.id)
                );

                const active = Array.isArray(parsed.active)
                    ? parsed.active
                    : [];

                const cleanActive = [];
                const seen = new Set();

                for (const item of active) {
                    if (
                        !item ||
                        !knownIds.has(item.missionId) ||
                        seen.has(item.missionId)
                    ) {
                        continue;
                    }

                    const def = MISSION_POOL.find(
                        mission => mission.id === item.missionId
                    );

                    const baseline =
                        item.baseline && typeof item.baseline === "object"
                            ? item.baseline
                            : {};

                    const baselineTypes = Array.isArray(
                        baseline.distinctUfoTypes
                    )
                        ? baseline.distinctUfoTypes.filter(
                            type => typeof type === "string"
                        )
                        : [];

                    cleanActive.push({
                        missionId: item.missionId,

                        instanceId:
                            typeof item.instanceId === "string"
                                ? item.instanceId
                                : makeId(),

                        progress: Math.min(
                            def.target,
                            safeNumber(item.progress)
                        ),

                        completed:
                            Boolean(item.completed) ||
                            safeNumber(item.progress) >= def.target,

                        rewarded: Boolean(item.rewarded),

                        baseline: {
                            counter: safeNumber(baseline.counter),
                            distinctUfoTypes: baselineTypes
                        }
                    });

                    seen.add(item.missionId);
                }

                const runCounters = { ...COUNTER_DEFAULTS };

                for (const key of Object.keys(runCounters)) {
                    runCounters[key] = safeNumber(
                        parsed.runCounters?.[key]
                    );
                }

                const persistentCounters = {
                    ...PERSISTENT_DEFAULTS
                };

                for (const key of Object.keys(PERSISTENT_DEFAULTS)) {
                    if (key === "distinctUfoTypes") {
                        continue;
                    }

                    persistentCounters[key] = safeNumber(
                        parsed.persistentCounters?.[key]
                    );
                }

                if (
                    Array.isArray(
                        parsed.persistentCounters?.distinctUfoTypes
                    )
                ) {
                    persistentCounters.distinctUfoTypes = [
                        ...new Set(
                            parsed.persistentCounters.distinctUfoTypes.filter(
                                type => typeof type === "string"
                            )
                        )
                    ];
                }

                return {
                    active: cleanActive.slice(0, ACTIVE_COUNT),

                    completedIds: Array.isArray(parsed.completedIds)
                        ? [
                            ...new Set(
                                parsed.completedIds.filter(
                                    id => knownIds.has(id)
                                )
                            )
                        ]
                        : [],

                    usedIds: Array.isArray(parsed.usedIds)
                        ? [
                            ...new Set(
                                parsed.usedIds.filter(
                                    id => knownIds.has(id)
                                )
                            )
                        ]
                        : [],

                    nextInstance: Math.max(
                        1,
                        Math.floor(safeNumber(parsed.nextInstance)) || 1
                    ),

                    runCounters,
                    persistentCounters
                };

            } catch {
                return defaults;
            }
        }

        _saveState() {
            try {
                localStorage.setItem(
                    STORAGE_KEY,
                    JSON.stringify(this.state)
                );
            } catch (error) {
                console.warn(
                    "PixelWolf: Missions konnten nicht gespeichert werden.",
                    error
                );
            }
        }

        _counterForType(type) {
            if (type === "distinctUfoTypes") {
                return this.state.persistentCounters.distinctUfoTypes.length;
            }

            if (
                type === "coinsInRun" ||
                type === "surviveSeconds" ||
                type === "scoreReach"
            ) {
                return safeNumber(this.state.runCounters[type]);
            }

            if (RUN_TYPES.has(type)) {
                return safeNumber(
                    this.state.persistentCounters[type]
                );
            }

            return 0;
        }

        _createActiveEntry(def) {
            const baseline = this._counterForType(def.type);

            return {
                missionId: def.id,
                instanceId: makeId(),
                progress: 0,
                completed: false,
                rewarded: false,

                baseline: {
                    counter: baseline,

                    distinctUfoTypes:
                        def.type === "distinctUfoTypes"
                            ? [
                                ...this.state.persistentCounters
                                    .distinctUfoTypes
                            ]
                            : []
                }
            };
        }

        initActiveMissions() {
            while (this.state.active.length < ACTIVE_COUNT) {
                const next = this._pickNextMission();

                if (!next) {
                    break;
                }

                this.state.active.push(
                    this._createActiveEntry(next)
                );
            }
            this._checkProgress();
            this._saveState();
        }

        _pickNextMission() {
            const activeIds = this.state.active.map(
                item => item.missionId
            );

            let candidates = MISSION_POOL.filter(mission =>
                !this.state.usedIds.includes(mission.id) &&
                !activeIds.includes(mission.id)
            );

            if (candidates.length === 0) {
                // Neuer Durchlauf durch den Missionspool.
                // Aktive Missionen bleiben ausgeschlossen.
                this.state.usedIds = [...activeIds];

                candidates = MISSION_POOL.filter(
                    mission => !activeIds.includes(mission.id)
                );
            }

            if (candidates.length === 0) {
                return null;
            }

            const chosen = candidates[
                Math.floor(Math.random() * candidates.length)
            ];

            this.state.usedIds.push(chosen.id);

            return chosen;
        }

        getMissionDef(id) {
            return MISSION_POOL.find(
                mission => mission.id === id
            ) || null;
        }

        getActiveMissions() {
            return this.state.active
                .map(active => {
                    const def = this.getMissionDef(active.missionId);

                    return def
                        ? { ...def, ...active }
                        : null;
                })
                .filter(Boolean);
        }

        onRunStart() {
    this.state.runCounters = {
        ...COUNTER_DEFAULTS
    };

    // Rundenbasierte Missionen zurücksetzen.
    for (const active of this.state.active) {
        const def = this.getMissionDef(active.missionId);

        if (!def) continue;

        // Abgeschlossene Missionen bleiben erhalten,
        // bis ihre Belohnung abgeholt wurde.
        if (active.completed || active.rewarded) continue;

        if (
            ![
                "surviveSeconds",
                "scoreReach",
                "coinsInRun"
            ].includes(def.type)
        ) {
            continue;
        }

        active.baseline.counter = 0;
        active.progress = 0;
    }

    this._saveState();
}
        
        onUfoKilled(ufoType) {
            this.state.persistentCounters.ufoKills++;

            if (ufoType === "heavy") {
                this.state.persistentCounters.heavyKills++;
            }

            if (ufoType === "armored") {
                this.state.persistentCounters.armoredKills++;
            }

            if (ufoType === "fighter") {
                this.state.persistentCounters.fighterKills++;
            }

            if (
                typeof ufoType === "string" &&
                ufoType &&
                !this.state.persistentCounters.distinctUfoTypes.includes(
                    ufoType
                )
            ) {
                this.state.persistentCounters.distinctUfoTypes.push(
                    ufoType
                );
            }

            this.state.runCounters.ufoKills++;

            this._checkProgress();
        }

        onDustCollected(amount = 1) {
            const count = safeNumber(amount) || 1;
            this.state.persistentCounters.dustCollected += count;
            this.state.runCounters.dustCollected += count;

            this._checkProgress();
        }

        onAsteroidKilled() {
            this.state.persistentCounters.asteroidKills++;
            this.state.runCounters.asteroidKills++;

            this._checkProgress();
        }

        onShockwaveUsed() {
            this.state.persistentCounters.shockwavesUsed++;
            this.state.runCounters.shockwavesUsed++;

            this._checkProgress();
        }

        onPowerUpCollected() {
            this.state.persistentCounters.powerUpsCollected++;
            this.state.runCounters.powerUpsCollected++;

            this._checkProgress();
        }

        onCoinCollected(amount) {
            this.state.runCounters.coinsInRun += safeNumber(amount);

            this._checkProgress();
        }

        onLevelUp() {
            this.state.persistentCounters.levelUps++;
            this.state.runCounters.levelUps++;

            this._checkProgress();
        }

        onSurviveSeconds(totalSeconds) {
            this.state.runCounters.surviveSeconds = Math.floor(
                safeNumber(totalSeconds)
            );

            this._checkProgress();
        }

        onScoreUpdate(score) {
            this.state.runCounters.scoreReach = safeNumber(score);

            this._checkProgress();
        }

        _getProgressFor(active, def) {
    if (def.type === "distinctUfoTypes") {
        return this.state.persistentCounters.distinctUfoTypes.length;
    }

    const current = this._counterForType(def.type);
    return Math.max(0, current - safeNumber(active.baseline.counter));
}

        _checkProgress() {
            let changed = false;

            for (const active of this.state.active) {
                if (active.completed || active.rewarded) {
                    continue;
                }

                const def = this.getMissionDef(
                    active.missionId
                );

                if (!def) {
                    continue;
                }

                const progress = Math.min(
                    def.target,
                    this._getProgressFor(active, def)
                );

                if (progress !== active.progress) {
                    active.progress = progress;
                    changed = true;
                }

                if (active.progress >= def.target) {
                    active.completed = true;

                    if (
                        !this.state.completedIds.includes(
                            active.missionId
                        )
                    ) {
                        this.state.completedIds.push(
                            active.missionId
                        );
                    }

                    changed = true;
                }
            }

            if (changed) {
                this._saveState();
            }

            return changed;
        }

        getClaimInfo(missionId) {
            const active = this.state.active.find(
                item => item.missionId === missionId
            );

            const def = this.getMissionDef(missionId);

            if (
                !active ||
                !def ||
                !active.completed ||
                active.rewarded
            ) {
                return null;
            }

            return {
                missionId,
                instanceId: active.instanceId,
                claimId: active.instanceId,
                reward: def.reward
            };
        }

        markRewarded(missionId, instanceId) {
            const active = this.state.active.find(
                item => item.missionId === missionId
            );

            if (
                !active ||
                !active.completed ||
                active.rewarded
            ) {
                return false;
            }

            if (
                instanceId &&
                active.instanceId !== instanceId
            ) {
                return false;
            }

            active.rewarded = true;

            this._saveState();

            return true;
        }

        // Kompatibilität für ältere Aufrufe.
        // Die App sollte getClaimInfo/markRewarded verwenden.
        claimReward(missionId) {
            const info = this.getClaimInfo(missionId);

            if (
                !info ||
                !this.markRewarded(
                    missionId,
                    info.instanceId
                )
            ) {
                return 0;
            }

            return info.reward;
        }

        replaceCompletedMission(missionId) {
            const index = this.state.active.findIndex(
                item => item.missionId === missionId
            );

            if (index < 0) {
                return false;
            }

            const old = this.state.active[index];

            if (!old.completed || !old.rewarded) {
                return false;
            }

            const next = this._pickNextMission();

            if (next) {
                this.state.active[index] =
                    this._createActiveEntry(next);
            } else {
                this.state.active.splice(index, 1);
            }

            // Wieder auf fünf aktive Missionen auffüllen.
            while (this.state.active.length < ACTIVE_COUNT) {
                const replacement = this._pickNextMission();

                if (!replacement) {
                    break;
                }

                this.state.active.push(
                    this._createActiveEntry(replacement)
                );
            }

            this._saveState();

            return true;
        }

rerollAllMissions() {
    // Alle bisherigen aktiven Missionen entfernen.
    this.state.active = [];

    // Fünf neue Missionen auswählen und speichern.
    this.initActiveMissions();

    return this.state.active.length === ACTIVE_COUNT;
}

        getDisplayData() {
            this.initActiveMissions();

            return this.state.active
                .map(active => {
                    const def = this.getMissionDef(
                        active.missionId
                    );

                    if (!def) {
                        return null;
                    }

                    return {
                        id: active.missionId,
                        name: def.name,
                        desc: def.desc,
                        target: def.target,
                        reward: def.reward,
                        progress: active.progress,
                        completed: active.completed,
                        rewarded: active.rewarded,

                        percent: Math.min(
                            100,
                            Math.round(
                                (active.progress / def.target) * 100
                            )
                        )
                    };
                })
                .filter(Boolean);
        }
    }

    window.PixelWolfMissions = {
        MissionSystem,
        MISSION_POOL
    };
})();