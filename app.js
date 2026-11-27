(() => {
    "use strict";

    const { GameState, InputController, Storage, clamp, random, overlaps } = window.PixelWolfCore;
    const { GameUI } = window.PixelWolfUI;
    const { MissionSystem } = window.PixelWolfMissions;
    const { Leaderboard } = window.PixelWolfLeaderboard || {};

    const COLORS = {
        space: 0x050816,
        cyan: 0x42dfff,
        blue: 0x008cff,
        green: 0x00ff88,
        gold: 0xffd700,
        white: 0xffffff
    };

    const SKIN_THEMES = {
        default: { primary: 0x42dfff, secondary: 0xffffff, tint: 0xffffff },
        solar:   { primary: 0xffa500, secondary: 0xffe066, tint: 0xffb347 },
        plasma:  { primary: 0x00ffff, secondary: 0x66aaff, tint: 0x62eaff },
        shadow:  { primary: 0x9933ff, secondary: 0xdd99ff, tint: 0xb69cff },
        ice:     { primary: 0x8eeaff, secondary: 0xbdf5ff, tint: 0x9eeeff },
        magma:   { primary: 0xff5722, secondary: 0xff8a50, tint: 0xff6333 }
    };

    function loadSkinList() {
        try {
            const saved = JSON.parse(localStorage.getItem("pixelwolfUnlockedSkins") || '["default"]');
            return Array.isArray(saved) && saved.includes("default") ? saved : ["default"];
        } catch { return ["default"]; }
    }

function loadEconomy() {
    try {
        const saved = JSON.parse(localStorage.getItem("pixelwolfEconomy"));
        if (!saved || typeof saved !== "object") return null;

        return {
            coins: Math.max(0, Number(saved.coins) || 0),
            claimedMissionRewards: Array.isArray(saved.claimedMissionRewards)
                ? saved.claimedMissionRewards.filter(id => typeof id === "string")
                : []
        };
    } catch {
        return null;
    }
}

function loadSkinUpgrades(equippedSkin, oldUpgrades) {
    const skins = ["default", "solar", "plasma", "shadow", "ice", "magma"];

    let saved = {};

    try {
        saved = JSON.parse(
            localStorage.getItem("pixelwolfSkinUpgrades") || "{}"
        );
    } catch {
        saved = {};
    }

    const result = {};

    for (const skin of skins) {
        if (saved[skin]) {
            result[skin] = {
                fireRate: clamp(saved[skin].fireRate || 0, 0, 5),
                magnet: clamp(saved[skin].magnet || 0, 0, 5),
                movement: clamp(saved[skin].movement || 0, 0, 5),
                energyRecharge: clamp(saved[skin].energyRecharge || 0, 0, 5)
            };
        } else {
            result[skin] = {
                fireRate: 0,
                magnet: 0,
                movement: 0,
                energyRecharge: 0
            };
        }
    }

    // Bisherige Upgrades dem aktuell ausgerüsteten Skin zuordnen.
    if (!localStorage.getItem("pixelwolfSkinUpgrades")) {
        result[equippedSkin] = {
            fireRate: oldUpgrades.fireRate,
            magnet: oldUpgrades.magnet,
            movement: oldUpgrades.movement,
            energyRecharge: 0
        };
    }

    return result;
}

    /**
     * PIXELWOLF's complete game coordinator. Every temporary game object is
     * registered in a collection and destroyed by resetRun(), so a new round
     * never relies on a page reload or leaves stale intervals behind.
     */
    class PixelWolfGame {
        constructor() {
            this.app = new PIXI.Application({
                resizeTo: window,
                backgroundColor: COLORS.space,
                antialias: true
            });
            document.body.appendChild(this.app.view);

            this.input = new InputController();
            this.ui = new GameUI(this.input);
            this.ui.setCommandHandler((command, value) => this.handleCommand(command, value));

            this.state = GameState.MENU;
            this.asteroidLayer = new PIXI.Container();
            this.world = new PIXI.Container();
            this.fxLayer = new PIXI.Container();
            this.hud = new PIXI.Container();

            // Reihenfolge bestimmt die Ebenen:
            // Hintergrund → Asteroiden → Spielobjekte → Effekte → HUD
            this.app.stage.addChild(
                this.createBackground(),
                this.asteroidLayer,
                this.world,
                this.fxLayer,
                this.hud
            );

            this.enemies = [];
            this.asteroids = [];
            this.bullets = [];
            this.enemyBullets = [];
            this.coinsOnScreen = [];
            this.powerUps = [];
            this.effects = [];
            this.trails = [];
            this.pendingBurstShots = [];
            this.player = null;

            // Orbital combat drone state
            this.orbitalDrone = null;
            this.droneAngle = 0;
            this.droneShootCooldown = 0;

            const savedEconomy = loadEconomy();
            this.economyClaims = savedEconomy?.claimedMissionRewards || [];
            this.claimedLevelRewards = this.loadClaimedLevelRewards();

            this.progress = {
                coins: savedEconomy
                ? savedEconomy.coins
                : Storage.number("pixelwolfCoins"),
                asteroidDust: Storage.number("pixelwolfAsteroidDust"),
                highscore: Storage.number("pixelwolfHighscore"),
                totalXP: Storage.number("pixelwolfTotalXP"),
                chargedUnlocked: Storage.flag("pixelwolfChargedShotUnlocked"),
                doubleShotUnlocked: Storage.flag("pixelwolfDoubleShotUnlocked"),
                tripleShotUnlocked: Storage.flag("pixelwolfTripleShotUnlocked"),
                asteroidDestroyerUnlocked: Storage.flag("pixelwolfAsteroidDestroyerUnlocked"),
                orbitalDroneUnlocked: Storage.flag("pixelwolfOrbitalDroneUnlocked"),
                shockwaves: Storage.number("pixelwolfShockwaves"),
                shockwaveCapacity: Math.max(5, Storage.number("pixelwolfShockwaveCapacity") || 5),
                maxLives: Math.max(1, Storage.number("pixelwolfMaxLives") || 1),
                unlockedSkins: loadSkinList(),
                equippedSkin: localStorage.getItem("pixelwolfEquippedSkin") || "default",
                skinLevels: {
                    default: clamp(Storage.number("pixelwolfSkinLevelDefault"), 0, 5),
                    solar: clamp(Storage.number("pixelwolfSkinLevelSolar"), 0, 5),
                    plasma: clamp(Storage.number("pixelwolfSkinLevelPlasma"), 0, 5),
                    shadow: clamp(Storage.number("pixelwolfSkinLevelShadow"), 0, 5),
                    ice: clamp(Storage.number("pixelwolfSkinLevelIce"), 0, 5),
                    magma: clamp(Storage.number("pixelwolfSkinLevelMagma"), 0, 5)
                },
                skinUpgrades: {}
            };

this.progress.skinUpgrades = loadSkinUpgrades(
    this.progress.equippedSkin,
    {
        fireRate: clamp(Storage.number("pixelwolfUpgradeFireRate"), 0, 5),
        magnet: clamp(Storage.number("pixelwolfUpgradeMagnet"), 0, 5),
        movement: clamp(Storage.number("pixelwolfUpgradeMovement"), 0, 5)
    }
);

            this.chargedPrice = 60;
            this.maxUpgradeLevel = 5;
            this.upgradeBasePrice = 20;
            this.score = 0;
            this.energy = 3;
            this.maxEnergy = 3;
            this.invulnerableTimer = 0;
            this.saveTimer = null;
            this.runLevel = 1;
            this.shockwaveCooldown = 0;
            this.chargeTime = 0;
            this.isCharging = false;
            this.fireCooldown = 0;
            this.energyRecharge = 0;
            this.trailCooldown = 0;
            // Skin-Fähigkeiten
            this.frostNovaCooldown = 0;
            this.magmaCooldown = 0;
            this.plasmaCooldown = 0;
            this.spawnTimers = {};

            // Buff-Timer für Power-Ups
            this.doubleCoinsTimer = 0;
            this.doublePointsTimer = 0;
            this.blueShieldActive = false;
            this.shieldBubble = null;

            this.createHud();
            this.resetSpawnTimers();
            this.updateHud();
            this.ui.showMainMenu(this.getProgress());

            // Mission-System initialisieren
            this.missions = new MissionSystem();
            this.missions.initActiveMissions();
            this.runTime = 0; // Sekunden in der aktuellen Runde

            // Leaderboard initialisieren
            this.leaderboard = Leaderboard ? new Leaderboard() : null;

            window.addEventListener("resize", () => this.onResize());
            this.app.ticker.add(delta => this.update(Math.min(0.05, delta / 60)));
        }

        // ---------- Screen and saved progress ----------

        loadClaimedLevelRewards() {
            try {
                const saved = JSON.parse(localStorage.getItem("pixelwolfClaimedLevelRewards") || "[]");
                return Array.isArray(saved) ? saved : [];
            } catch {
                return [];
            }
        }

        get playerLevel() {
            return Math.floor(this.progress.totalXP / 100) + 1;
        }

        get maxLives() {
            let lives = 1;
            if (this.claimedLevelRewards.includes("lvl-16") || this.claimedLevelRewards.includes("lvl-32")) {
                lives = 2;
            }
            if (this.claimedLevelRewards.includes("lvl-32")) {
                lives = 3;
            }
            return Math.max(lives, this.progress.maxLives || 1);
        }

        get shockwaveCapacity() {
            let cap = 5;
            if (this.claimedLevelRewards.includes("lvl-23")) cap = 10;
            if (this.claimedLevelRewards.includes("lvl-34")) cap = 15;
            if (this.claimedLevelRewards.includes("lvl-38")) cap = 20;
            return Math.max(cap, this.progress.shockwaveCapacity || 5);
        }

        getProgress() {
            const currentCap = this.shockwaveCapacity;
            this.progress.shockwaveCapacity = currentCap;
            const currentMaxLives = this.maxLives;
            this.progress.maxLives = currentMaxLives;

            return {
                ...this.progress,
                maxLives: currentMaxLives,
                currentLives: this.lives ?? currentMaxLives,
                shockwaveCapacity: currentCap,
                claimedLevelRewards: this.claimedLevelRewards || [],
                score: this.score,
                level: this.playerLevel,
                xpInLevel: this.progress.totalXP % 100,
                chargedPrice: this.chargedPrice,
                upgradeOptions: this.getUpgradeOptions(),
                doubleShotUnlocked: this.progress.doubleShotUnlocked,
                tripleShotUnlocked: this.progress.tripleShotUnlocked,
                unlockedSkins: this.progress.unlockedSkins,
                equippedSkin: this.progress.equippedSkin,
                skinLevels: this.progress.skinLevels,
                skinOptions: this.getSkinOptions()
            };
        }

        getSkinOptions() {
            const skins = [
                { id: "default", name: "Standard", level: 1, price: 0, tint: SKIN_THEMES.default.tint },
                { id: "solar", name: "Solar", level: 5, price: 100, tint: SKIN_THEMES.solar.tint },
                { id: "plasma", name: "Plasma", level: 10, price: 160, tint: SKIN_THEMES.plasma.tint },
                { id: "shadow", name: "Shadow", level: 20, price: 240, tint: SKIN_THEMES.shadow.tint },
                { id: "ice", name: "Ice", level: 30, price: 350, tint: SKIN_THEMES.ice.tint },
                { id: "magma", name: "Magma", level: 40, price: 500, tint: SKIN_THEMES.magma.tint }
            ];

            return skins.map((skin, index) => ({
                ...skin,
                upgradeLevel: this.progress.skinLevels[skin.id],
                unlocked: this.progress.unlockedSkins.includes(skin.id),
                previousMaxed: index === 0 || this.progress.skinLevels[skins[index - 1].id] >= 5,
                equipped: this.progress.equippedSkin === skin.id,
                upgradeCost: this.progress.skinLevels[skin.id] * 20
            }));
        }

getCurrentSkinUpgrades() {
    return this.progress.skinUpgrades[this.progress.equippedSkin];
}
        getUpgradeOptions() {
            const { fireRate, magnet, movement, energyRecharge } = this.getCurrentSkinUpgrades();
            const currentRechargeLevel = energyRecharge || 0;

            return [
                {
                    id: "fireRate",
                    icon: "⚡",
                    name: "Feuergeschwindigkeit",
                    level: fireRate,
                    maxLevel: this.maxUpgradeLevel,
                    cost: this.getUpgradeCost("fireRate"),
                    description: `Feuerrate: +${this.getUpgradeBonus(fireRate)} % gegenüber dem Grundwert.`
                },
                {
                    id: "energyRecharge",
                    icon: "🔋",
                    name: "Energieaufladung",
                    level: currentRechargeLevel,
                    maxLevel: this.maxUpgradeLevel,
                    cost: this.getUpgradeCost("energyRecharge"),
                    description: `Aufladezeit: -${this.getUpgradeBonus(currentRechargeLevel)} % Ladedauer (${this.getEnergyRechargeTime().toFixed(2)} s pro Energiepunkt).`
                },
                {
                    id: "magnet",
                    icon: "🧲",
                    name: "Münzmagnet",
                    level: magnet,
                    maxLevel: this.maxUpgradeLevel,
                    cost: this.getUpgradeCost("magnet"),
                    description: `Münzmagnet: +${this.getUpgradeBonus(magnet)} % Reichweite (${this.getMagnetRange()} Pixel).`
                },
                {
                    id: "movement",
                    icon: "🚀",
                    name: "Antrieb",
                    level: movement,
                    maxLevel: this.maxUpgradeLevel,
                    cost: this.getUpgradeCost("movement"),
                    description: `Bewegungsgeschwindigkeit: +${this.getUpgradeBonus(movement)} % gegenüber dem Grundwert.`
                }
            ];
        }

getSkinBaseMultiplier() {
    const multipliers = {
        default: 1,
        solar: 1.21,
        plasma: 1.21 ** 2,
        shadow: 1.21 ** 3,
        ice: (1.21 ** 3) * 0.9,
        magma: (1.21 ** 3) * 0.9
    };

    return multipliers[this.progress.equippedSkin] || 1;
}

        // Jeder Kauf erhöht den Preis um 20 % gegenüber dem vorherigen Kauf.
        getUpgradeCost(upgradeId) {
            const level = this.getCurrentSkinUpgrades()[upgradeId];
            if (level === undefined || level >= this.maxUpgradeLevel) return 0;
            return Math.ceil(this.upgradeBasePrice * (1.2 ** level));
        }

        // Gesamtbonus gegenüber dem Grundwert: Level 1 = +20 %, Level 2 = +44 % usw.
        getUpgradeBonus(level) {
            return Math.round(((1.2 ** level) - 1) * 100);
        }

        getFireCooldown(baseCooldown) {
    const upgrades = this.getCurrentSkinUpgrades();
    const skinMultiplier = this.getSkinBaseMultiplier();

    return baseCooldown / (skinMultiplier * (1.2 ** upgrades.fireRate));
}

getEnergyRechargeTime() {
    const baseRecharge = this.progress.equippedSkin === "solar" ? 0.9 : 1.3;
    const upgrades = this.getCurrentSkinUpgrades();
    const rechargeLevel = upgrades ? (upgrades.energyRecharge || 0) : 0;
    // Battle-Pass Level 20: Ladegeschwindigkeit verdoppelt
    const battlePassBonus = this.claimedLevelRewards &&
        this.claimedLevelRewards.includes("lvl-20") ? 2 : 1;
    return (baseRecharge / (1.2 ** rechargeLevel)) / battlePassBonus;
}

getMagnetRange() {
    const upgrades = this.getCurrentSkinUpgrades();

    return Math.round(
        65 *
        this.getSkinBaseMultiplier() *
        (1.25 ** upgrades.magnet)
    );
}

        saveProgress() {
            if (this.saveTimer) {
                clearTimeout(this.saveTimer);
                this.saveTimer = null;
            }

localStorage.setItem("pixelwolfEconomy", JSON.stringify({
    coins: this.progress.coins,
    claimedMissionRewards: this.economyClaims
}));
localStorage.setItem("pixelwolfClaimedLevelRewards", JSON.stringify(this.claimedLevelRewards || []));

            Storage.saveNumber("pixelwolfCoins", this.progress.coins);
            Storage.saveNumber("pixelwolfAsteroidDust", this.progress.asteroidDust);
            Storage.saveNumber("pixelwolfHighscore", this.progress.highscore);
            Storage.saveNumber("pixelwolfTotalXP", this.progress.totalXP);

            localStorage.setItem("pixelwolfChargedShotUnlocked", String(this.progress.chargedUnlocked));
            localStorage.setItem("pixelwolfDoubleShotUnlocked", String(this.progress.doubleShotUnlocked));
            localStorage.setItem("pixelwolfTripleShotUnlocked", String(this.progress.tripleShotUnlocked));
            localStorage.setItem("pixelwolfAsteroidDestroyerUnlocked", String(this.progress.asteroidDestroyerUnlocked));
            localStorage.setItem("pixelwolfOrbitalDroneUnlocked", String(this.progress.orbitalDroneUnlocked || false));
            Storage.saveNumber("pixelwolfShockwaves", this.progress.shockwaves);
            Storage.saveNumber("pixelwolfShockwaveCapacity", this.progress.shockwaveCapacity || 5);
            Storage.saveNumber("pixelwolfMaxLives", this.progress.maxLives || 1);
            localStorage.setItem("pixelwolfUnlockedSkins", JSON.stringify(this.progress.unlockedSkins));
            localStorage.setItem("pixelwolfEquippedSkin", this.progress.equippedSkin);

            for (const skin of ["default", "solar", "plasma", "shadow", "ice", "magma"]) {
                Storage.saveNumber(
                    `pixelwolfSkinLevel${skin[0].toUpperCase()}${skin.slice(1)}`,
                    this.progress.skinLevels[skin]
                );
            }

            localStorage.setItem(
    "pixelwolfSkinUpgrades",
    JSON.stringify(this.progress.skinUpgrades)
);
            if (window.PixelWolfAccounts) {
                window.PixelWolfAccounts.saveActiveAccountData();
            }
        }

        reloadFromStorage() {
            const savedEconomy = loadEconomy();
            this.economyClaims = savedEconomy?.claimedMissionRewards || [];
            this.claimedLevelRewards = this.loadClaimedLevelRewards();
            this.progress = {
                coins: savedEconomy ? savedEconomy.coins : Storage.number("pixelwolfCoins", 0),
                asteroidDust: Storage.number("pixelwolfAsteroidDust", 0),
                highscore: Storage.number("pixelwolfHighscore", 0),
                totalXP: Storage.number("pixelwolfTotalXP", 0),
                chargedUnlocked: Storage.flag("pixelwolfChargedShotUnlocked"),
                doubleShotUnlocked: Storage.flag("pixelwolfDoubleShotUnlocked"),
                tripleShotUnlocked: Storage.flag("pixelwolfTripleShotUnlocked"),
                asteroidDestroyerUnlocked: Storage.flag("pixelwolfAsteroidDestroyerUnlocked"),
                orbitalDroneUnlocked: Storage.flag("pixelwolfOrbitalDroneUnlocked"),
                shockwaves: Storage.number("pixelwolfShockwaves", 0),
                shockwaveCapacity: Math.max(5, Storage.number("pixelwolfShockwaveCapacity", 5) || 5),
                maxLives: Math.max(1, Storage.number("pixelwolfMaxLives", 1) || 1),
                unlockedSkins: loadSkinList(),
                equippedSkin: localStorage.getItem("pixelwolfEquippedSkin") || "default",
                skinLevels: {
                    default: clamp(Storage.number("pixelwolfSkinLevelDefault"), 0, 5),
                    solar: clamp(Storage.number("pixelwolfSkinLevelSolar"), 0, 5),
                    plasma: clamp(Storage.number("pixelwolfSkinLevelPlasma"), 0, 5),
                    shadow: clamp(Storage.number("pixelwolfSkinLevelShadow"), 0, 5),
                    ice: clamp(Storage.number("pixelwolfSkinLevelIce"), 0, 5),
                    magma: clamp(Storage.number("pixelwolfSkinLevelMagma"), 0, 5)
                }
            };
            this.progress.skinUpgrades = loadSkinUpgrades(
                this.progress.equippedSkin,
                {
                    fireRate: clamp(Storage.number("pixelwolfUpgradeFireRate"), 0, 5),
                    magnet: clamp(Storage.number("pixelwolfUpgradeMagnet"), 0, 5),
                    movement: clamp(Storage.number("pixelwolfUpgradeMovement"), 0, 5)
                }
            );
            this.score = 0;
            this.runLevel = 1;
            if (MissionSystem) {
                this.missions = new MissionSystem();
                this.missions.initActiveMissions();
            }
            this.updateHud();
            this.ui.showMainMenu(this.getProgress());
        }

        onResize() {
            if (this.player) this.keepInBounds(this.player);
            this.drawBackgroundBounds();
        }

        // ---------- Hintergrund ----------

        createBackground() {
            this.background = new PIXI.Container();
            this.backgroundFill = new PIXI.Graphics();
            this.background.addChild(this.backgroundFill);

            this.nebulae = [];
            this.galaxies = [];
            this.stars = [];
            this.shootingStars = [];
            this.planets = [];

            // Kosmischer Weltraubstaub
this.spaceDust = [];

for (let i = 0; i < 65; i++) {
    const particle = new PIXI.Graphics();

    const colors = [
        0x42dfff,
        0x8b72ff,
        0xffffff,
        0x4b9dff
    ];

    const color = colors[Math.floor(Math.random() * colors.length)];
    const size = random(0.7, 2.2);

    particle.beginFill(color, random(0.25, 0.7));
    particle.drawCircle(0, 0, size);
    particle.endFill();

    particle.x = random(0, window.innerWidth);
    particle.y = random(0, window.innerHeight);

    particle.vx = random(-9, 9);
    particle.vy = random(5, 24);

    particle.baseAlpha = particle.alpha;
    particle.phase = random(0, Math.PI * 2);
    particle.twinkleSpeed = random(1, 3);

    this.spaceDust.push(particle);
    this.background.addChild(particle);
}

            // Große, sehr transparente Nebelfelder im bisherigen dunkelblauen PixelWolf-Stil.
            for (let i = 0; i < 3; i += 1) {
                const nebula = new PIXI.Graphics();
                const color = [
                    0x173b83, 0x48256f, 0x075b78,
                    0x6b285f, 0x164c78, 0x34317c
                ][i];

                nebula.beginFill(color, 0.22);
                nebula.drawEllipse(0, 0, random(90, 210), random(55, 130));
                nebula.endFill();

                nebula.x = random(0, Math.max(1, window.innerWidth));
                nebula.y = random(0, Math.max(1, window.innerHeight));
                nebula.vx = random(-5, 5);
                nebula.vy = random(-3, 3);
                nebula.alpha = random(0.75, 1);

                this.nebulae.push(nebula);
                this.background.addChild(nebula);
            }

            // Schöne, leuchtende Spiralgalaxien
            for (let i = 0; i < 2; i += 1) {

    const galaxy = new PIXI.Container();

    const colors = [
        0x8c75ff,
        0x54d9ff,
        0xff8bd7,
        0x6495ff
    ];

    const color = colors[i];

    // Weicher äußerer Galaxieschein
    const glow = new PIXI.Graphics();
    glow.beginFill(color, 0.07);
    glow.drawEllipse(0, 0, 75, 27);
    glow.endFill();

    glow.beginFill(color, 0.10);
    glow.drawEllipse(0, 0, 55, 19);
    glow.endFill();

    galaxy.addChild(glow);

    // Spiral-Arme
    for (let arm = 0; arm < 3; arm += 1) {
        const spiral = new PIXI.Graphics();

        spiral.lineStyle(2.5, color, 0.42);

        for (let step = 0; step <= 35; step += 1) {
            const progress = step / 35;
            const angle = progress * Math.PI * 2.2 + arm * Math.PI * 2 / 3;
            const radius = 5 + progress * 52;

            const x = Math.cos(angle) * radius;
            const y = Math.sin(angle) * radius * 0.36;

            if (step === 0) {
                spiral.moveTo(x, y);
            } else {
                spiral.lineTo(x, y);
            }
        }

        galaxy.addChild(spiral);
    }

    // Kleine Sterne rund um die Galaxie
    for (let star = 0; star < 14; star += 1) {
        const dot = new PIXI.Graphics();

        dot.beginFill(0xffffff, random(0.35, 0.85));
        dot.drawCircle(0, 0, random(0.7, 1.5));
        dot.endFill();

        dot.x = random(-65, 65);
        dot.y = random(-24, 24);

        galaxy.addChild(dot);
    }

    // Heller Galaxiekern
    const coreGlow = new PIXI.Graphics();

    coreGlow.beginFill(color, 0.22);
    coreGlow.drawCircle(0, 0, 10);
    coreGlow.endFill();

    coreGlow.beginFill(0xffffff, 0.85);
    coreGlow.drawCircle(0, 0, 3.5);
    coreGlow.endFill();

    galaxy.addChild(coreGlow);

    galaxy.x = random(80, Math.max(81, window.innerWidth - 80));
    galaxy.y = random(60, Math.max(61, window.innerHeight - 60));

    galaxy.rotation = random(0, Math.PI);
    galaxy.spin = random(-0.025, 0.025);
    galaxy.scale.set(random(0.85, 1.3));

    this.galaxies.push(galaxy);
    this.background.addChild(galaxy);
}

            // Kleine leuchtende Sternencluster
this.starClusters = [];

for (let i = 0; i < 7; i += 1) {
    const cluster = new PIXI.Container();

    const color = [
        0x42dfff,
        0x9b7aff,
        0xffffff,
        0xff9cdb
    ][Math.floor(random(0, 4))];

    for (let j = 0; j < 9; j += 1) {
        const star = new PIXI.Graphics();

        star.beginFill(color, random(0.25, 0.7));
        star.drawCircle(0, 0, random(0.8, 2));
        star.endFill();

        star.x = random(-25, 25);
        star.y = random(-25, 25);

        cluster.addChild(star);
    }

    cluster.x = random(40, window.innerWidth - 40);
    cluster.y = random(40, window.innerHeight - 40);
    cluster.alpha = random(0.5, 0.9);

    this.starClusters.push(cluster);
    this.background.addChild(cluster);
}

            // Sterne.
            for (let index = 0; index < 105; index += 1) {
                const star = new PIXI.Graphics();

                star.beginFill(
                    index % 9 === 0 ? 0x9ce9ff : COLORS.white,
                    random(0.35, 1)
                );
                star.drawCircle(0, 0, random(0.7, 2.3));
                star.endFill();

                star.x = random(0, Math.max(1, window.innerWidth));
                star.y = random(0, Math.max(1, window.innerHeight));
                star.speed = random(16, 85);

                this.stars.push(star);
                this.background.addChild(star);
            }

            this.nextShootingStar = random(5, 11);
            this.nextPlanet = random(3, 6);
            this.drawBackgroundBounds();

            return this.background;
        }

        drawBackgroundBounds() {
            if (!this.backgroundFill || !this.app) return;

            this.backgroundFill.clear();
            this.backgroundFill.beginFill(COLORS.space);
            this.backgroundFill.drawRect(
                0,
                0,
                this.app.screen.width,
                this.app.screen.height
            );
            this.backgroundFill.endFill();
        }

        createShootingStar() {
            const star = new PIXI.Graphics();

            star.lineStyle(2, 0xbcefff, 0.9);
            star.moveTo(0, 0);
            star.lineTo(random(35, 75), -random(10, 24));
            star.beginFill(0xffffff, 1);
            star.drawCircle(0, 0, 2);
            star.endFill();

            star.x = random(20, this.app.screen.width);
            star.y = random(0, Math.max(40, this.app.screen.height * 0.55));
            star.vx = random(-300, -190);
            star.vy = random(140, 230);
            star.life = 1.2;

            this.background.addChild(star);
            this.shootingStars.push(star);
        }

createPlanet() {
    if (this.planets.length >= 3) return;

    const radius = random(25, 48);

    const colors = [
        0x3978d4, // Blau
        0x914bd1, // Lila
        0xd87935, // Orange
        0x32a879, // Grün
        0xd65391  // Pink
    ];

    const color = colors[Math.floor(random(0, colors.length))];

    const planet = new PIXI.Container();

    // Planetenring
    const ring = new PIXI.Graphics();
    ring.lineStyle(3, color, 0.65);
    ring.drawEllipse(0, 0, radius * 1.65, radius * 0.48);
    ring.rotation = -0.25;
    planet.addChild(ring);

    // Planet
    const body = new PIXI.Graphics();
    body.beginFill(color);
    body.drawCircle(0, 0, radius);
    body.endFill();

    // Dunkle Seite des Planeten
    body.beginFill(0x000000, 0.22);
    body.drawEllipse(radius * 0.35, 0, radius * 0.65, radius * 0.9);
    body.endFill();

    planet.addChild(body);

    planet.x = random(radius * 2, this.app.screen.width - radius * 2);
    planet.y = -radius * 2;

    planet.radius = radius;
    planet.speed = random(8, 18);
    planet.spin = random(-0.003, 0.003);

    this.background.addChild(planet);
    this.planets.push(planet);
}

        updateBackground(dt) {
            const speedFactor = this.state === GameState.PLAYING ? 1 : 0.18;

            for (const star of this.stars) {
                star.y += star.speed * dt * speedFactor;

                if (star.y > this.app.screen.height + 4) {
                    star.y = -4;
                    star.x = random(0, this.app.screen.width);
                }
            }
// Kosmischer Weltraubstaub
for (const particle of this.spaceDust) {
    particle.x += particle.vx * dt * speedFactor;
    particle.y += particle.vy * dt * speedFactor;

    particle.phase += particle.twinkleSpeed * dt;

    // Sanftes Aufleuchten
    particle.alpha =
        particle.baseAlpha *
        (0.65 + Math.sin(particle.phase) * 0.35);

    // Am Bildschirmrand wieder einsetzen
    if (particle.y > this.app.screen.height + 5) {
        particle.y = -5;
        particle.x = random(0, this.app.screen.width);
    }

    if (particle.x < -5) {
        particle.x = this.app.screen.width + 5;
    }

    if (particle.x > this.app.screen.width + 5) {
        particle.x = -5;
    }
}
            for (const nebula of this.nebulae) {
                nebula.x += nebula.vx * dt;
                nebula.y += nebula.vy * dt;

                if (nebula.x < -220) nebula.x = this.app.screen.width + 180;
                if (nebula.x > this.app.screen.width + 220) nebula.x = -180;
            }
// Planeten bewegen
this.nextPlanet -= dt * speedFactor;

if (this.nextPlanet <= 0) {
    this.createPlanet();
    this.nextPlanet = random(8, 14);
}

for (let i = this.planets.length - 1; i >= 0; i -= 1) {
    const planet = this.planets[i];

    planet.y += planet.speed * dt * speedFactor;
    planet.rotation += planet.spin * dt;

    if (planet.y > this.app.screen.height + planet.radius * 2) {
        this.background.removeChild(planet);
        planet.destroy({ children: true });
        this.planets.splice(i, 1);
    }
}
            for (const galaxy of this.galaxies) {
                galaxy.rotation += galaxy.spin * dt;
            }

            this.nextShootingStar -= dt * speedFactor;

            if (this.nextShootingStar <= 0) {
                this.createShootingStar();
                this.nextShootingStar = random(7, 15);
            }

            for (let i = this.shootingStars.length - 1; i >= 0; i -= 1) {
                const star = this.shootingStars[i];

                star.x += star.vx * dt;
                star.y += star.vy * dt;
                star.life -= dt;
                star.alpha = clamp(star.life / 1.2, 0, 1);

                if (
                    star.life <= 0 ||
                    star.x < -100 ||
                    star.y > this.app.screen.height + 80
                ) {
                    this.background.removeChild(star);
                    star.destroy();
                    this.shootingStars.splice(i, 1);
                }
            }
        }

        // ---------- HUD ----------

        createHud() {
            const style = {
                fontFamily: "Arial",
                fill: COLORS.white,
                fontWeight: "bold"
            };

            this.scoreLabel = new PIXI.Text("", { ...style, fontSize: 22 });
            this.scoreLabel.position.set(18, 14);

            this.levelLabel = new PIXI.Text("", {
                ...style,
                fontSize: 14,
                fill: COLORS.cyan
            });
            this.levelLabel.position.set(18, 44);

            this.shieldLabel = new PIXI.Text("", {
                ...style,
                fontSize: 16,
                fill: 0x48e5ff
            });
            this.shieldLabel.position.set(18, 70);
            this.shieldLabel.visible = false;

            this.energyLabel = new PIXI.Text("", {
                ...style,
                fontSize: 16,
                fill: 0xffd043
            });
            this.energyLabel.position.set(18, 70);

            this.livesLabel = new PIXI.Text("", {
                ...style,
                fontSize: 16,
                fill: 0xff4b72
            });
            this.livesLabel.position.set(18, 96);

            this.rightLabel = new PIXI.Text("", {
                ...style,
                fontSize: 15,
                fill: COLORS.gold,
                align: "right"
            });
            this.rightLabel.anchor.set(1, 0);

            this.chargeLabel = new PIXI.Text("", {
                ...style,
                fontSize: 13,
                fill: COLORS.green
            });
            this.chargeLabel.position.set(18, 122);

            this.buffLabel = new PIXI.Text("", {
                ...style,
                fontSize: 13,
                fill: 0x72e8ff
            });
            this.buffLabel.position.set(18, 146);

            this.hud.addChild(
                this.scoreLabel,
                this.levelLabel,
                this.shieldLabel,
                this.energyLabel,
                this.livesLabel,
                this.rightLabel,
                this.chargeLabel,
                this.buffLabel
            );
        }

        updateHud() {
            const currentEnergy = Math.max(0, Math.min(this.maxEnergy, this.energy));
            const energyBlocks =
                "▰".repeat(currentEnergy) +
                "▱".repeat(this.maxEnergy - currentEnergy);

            this.scoreLabel.text = `Punkte: ${this.score}`;
            this.levelLabel.text = `Runde ${this.runLevel} · Spieler-Level ${this.playerLevel}`;
            this.shieldLabel.visible = false;
            this.energyLabel.text = `Energie: ${energyBlocks}`;

            const curLives = this.lives ?? this.maxLives;
            const maxL = this.maxLives;
            this.livesLabel.text = `Leben:   ${"❤️ ".repeat(curLives)}${"🖤 ".repeat(Math.max(0, maxL - curLives))}`.trim();

            // Währungen und Schockwellen anzeigen
            const shockwaveCap = this.shockwaveCapacity;
            const currentCharges = Math.min(shockwaveCap, this.progress.shockwaves || 0);
            const shockwaveText = `💥 ${currentCharges}/${shockwaveCap}`;
            const dustText = `✨ ${this.progress.asteroidDust}`;

            this.rightLabel.text =
                `🪙 ${this.progress.coins}\n` +
                `${dustText}\n` +
                `${shockwaveText}`;

this.rightLabel.x = this.app.screen.width - 18;

            this.chargeLabel.visible =
                this.progress.chargedUnlocked &&
                this.state === GameState.PLAYING;

            if (this.progress.chargedUnlocked) {
                const damage = clamp(Math.ceil(this.chargeTime), 1, 3);

                this.chargeLabel.text = this.isCharging
                    ? `Energieschuss lädt: ${"▰".repeat(damage)}${"▱".repeat(3 - damage)}`
                    : "Energieschuss bereit";
            }

            // Aktive Buffs anzeigen
            const buffs = [];
            if (this.doubleCoinsTimer > 0) buffs.push(`×2 🪙 ${Math.ceil(this.doubleCoinsTimer)}s`);
            if (this.doublePointsTimer > 0) buffs.push(`×2 ⭐ ${Math.ceil(this.doublePointsTimer)}s`);
            if (this.blueShieldActive) buffs.push("🛡 Schild aktiv");

            this.buffLabel.visible = buffs.length > 0 && this.state === GameState.PLAYING;
            this.buffLabel.text = buffs.join("  ");
        }

        // ---------- State transitions ----------

        handleCommand(command, value) {
            switch (command) {
                case "play":
                case "new":
                case "restart":
                    this.startNewRun();
                    break;
                case "resume":
                    this.resume();
                    break;
                case "menu":
                    this.showMenu();
                    break;
                case "shop":
                    this.state = GameState.MENU;
                    this.ui.showShop(this.getProgress());
                    break;
                case "upgrades":
                    this.state = GameState.MENU;
                    this.ui.showUpgradeMenu(this.getProgress());
                    break;
                case "settings":
                    this.state = GameState.MENU;
                    this.ui.showSettings();
                    break;
                case "leaderboard":
                    this.state = GameState.MENU;
                    this.ui.showLeaderboard(this.leaderboard ? this.leaderboard.getEntries() : [], this.getProgress());
                    break;
                case "account":
                    this.state = GameState.MENU;
                    this.ui.showAccountModal(() => this.reloadFromStorage());
                    break;
                    case "progress":
                    this.state = GameState.MENU;
                    this.ui.showProgressCenter(this.getProgress());
                    break;
                case "claim-level-reward":
                    this.claimLevelReward(value);
                    break;
                case "buy":
                    this.buyChargedShot();
                    break;
                case "buy-upgrade":
                    this.buyUpgrade(value);
                    break;
                case "buy-double":
                    this.buyShotUpgrade("double");
                    break;
                case "buy-triple":
                    this.buyShotUpgrade("triple");
                    break;
                case "buy-asteroid-destroyer":
                    this.buyAsteroidDestroyer();
                    break;
                case "buy-orbital-drone":
                    this.buyOrbitalDrone();
                    break;
                case "buy-shockwave":
                    this.buyShockwave();
                    break;
                case "buy-skin":
                    this.buySkin(value);
                    break;
                case "upgrade-skin":
                    this.upgradeSkin(value);
                    break;
                case "equip-skin":
                    this.equipSkin(value);
                    break;
                case "missions": {
    const returnToPause = this.state === GameState.PAUSED;

    if (!returnToPause) {
        this.state = GameState.MENU;
    }

    this.ui.showMissions(
        this.missions.getDisplayData(),
        this.getProgress(),
        returnToPause
    );
    break;
}
case "pause":
    if (this.state === GameState.PAUSED) {
        this.ui.showPause(this.getProgress());
    }
    break;
                case "claim-mission":
                    this.claimMissionReward(value);
                    break;
                    case "reroll-missions": {
    const returnToPause = this.state === GameState.PAUSED;

    this.ui.showRerollConfirmation(
        this.getProgress(),
        returnToPause
    );

    break;
}

case "cancel-reroll-missions": {
    const returnToPause = value === "pause";

    this.ui.showMissions(
        this.missions.getDisplayData(),
        this.getProgress(),
        returnToPause
    );

    break;
}

case "confirm-reroll-missions": {
    const returnToPause = value === "pause";

    const activeMissions = this.missions.getDisplayData();

    // Keine noch nicht abgeholten Belohnungen verlieren.
    if (activeMissions.some(m => m.completed && !m.rewarded)) {
        this.ui.notify("Bitte hole zuerst deine Missionsbelohnungen ab.");
        this.ui.showMissions(
            activeMissions,
            this.getProgress(),
            returnToPause
        );
        break;
    }

    if (this.progress.coins < 50) {
        this.ui.notify("Du brauchst 50 Münzen zum Neuwürfeln.");
        this.ui.showMissions(
            activeMissions,
            this.getProgress(),
            returnToPause
        );
        break;
    }

    this.progress.coins -= 50;

    this.missions.rerollAllMissions();

    this.saveProgress();

    this.ui.notify("Fünf neue Missionen erhalten!");

    this.ui.showMissions(
        this.missions.getDisplayData(),
        this.getProgress(),
        returnToPause
    );

    break;
}
                default:
                    break;
            }
        }

        startNewRun() {
            this.resetRun();
            this.state = GameState.PLAYING;
            this.ui.hideOverlay();
            this.ui.notify("Neue Runde gestartet – viel Erfolg!");
            this.runTime = 0;
            this.missions.onRunStart();
        }

        resume() {
            if (this.state !== GameState.PAUSED) return;
            this.state = GameState.PLAYING;
            this.input.clear();
            this.ui.hideOverlay();
        }

        pause() {
            if (this.state !== GameState.PLAYING) return;
            this.state = GameState.PAUSED;
            this.input.clear();
            this.ui.showPause(this.getProgress());
        }

        showMenu() {
            this.state = GameState.MENU;
            this.input.clear();
            this.resetRun(false);
            this.ui.showMainMenu(this.getProgress());
            // runTime zurücksetzen wenn wir ins Menü gehen
            this.runTime = 0;
        }

        endRun() {
            if (this.state !== GameState.PLAYING) return;
            this.state = GameState.GAME_OVER;
            this.pendingBurstShots = [];
            this.input.clear();
            this.createExplosion(this.player.x, this.player.y, 1.5);
            this.destroyDisplayObject(this.player);
            this.player = null;

            // Orbital combat drone state
            this.orbitalDrone = null;
            this.droneAngle = 0;
            this.droneShootCooldown = 0;
            if (this.score > this.progress.highscore) {
                this.progress.highscore = this.score;
                this.saveProgress();
                this.ui.notify("Neuer Rekord!");
            }
            setTimeout(() => {
                this.ui.showGameOver(this.getProgress(), (name, score, accountId) => {
                    if (this.leaderboard) {
                        this.leaderboard.submit(name, score, accountId);
                        this.ui.notify(`Highscore von ${name} gespeichert!`);
                    }
                });
            }, 550);
        }

        /** Remove all run-specific objects, including every transient effect. */
        resetRun(createPlayer = true) {
            this.pendingBurstShots = [];
            this.clearCollection(this.enemies);
            this.clearCollection(this.asteroids);
            this.clearCollection(this.bullets);
            this.clearCollection(this.enemyBullets);
            this.clearCollection(this.coinsOnScreen);
            this.clearCollection(this.powerUps);
            this.clearCollection(this.effects);
            this.clearCollection(this.trails);
            this.destroyDisplayObject(this.player);
            this.player = createPlayer ? this.createPlayer() : null;
            this.score = 0;
            this.energy = this.maxEnergy;
            this.lives = this.maxLives;
            this.invulnerableTimer = 0;
            this.runLevel = 1;
            this.shockwaveCooldown = 0;
            this.chargeTime = 0;
            this.isCharging = false;
            this.fireCooldown = 0;
            this.energyRecharge = 0;
            this.trailCooldown = 0;
            this.doubleCoinsTimer = 0;
            this.doublePointsTimer = 0;
            this.blueShieldActive = false;
            this.destroyDisplayObject(this.shieldBubble);
            this.shieldBubble = null;
            // Drohne zurücksetzen
            this.destroyDisplayObject(this.orbitalDrone);
            this.orbitalDrone = null;
            this.droneAngle = 0;
            this.droneShootCooldown = 0;
            this.resetSpawnTimers();
            this.updateHud();
        }

        takePlayerDamage(amount, sourceEnemy = null) {
            if (!this.player || this.invulnerableTimer > 0 || this.state !== GameState.PLAYING) return;

            // Blaues Schutzschild absorbiert einen Treffer
            if (this.blueShieldActive) {
                this.blueShieldActive = false;

                this.destroyDisplayObject(this.shieldBubble);
                this.shieldBubble = null;

                if (sourceEnemy && this.enemies.includes(sourceEnemy)) {
                    this.destroyEnemy(sourceEnemy);
                }

                this.createExplosion(this.player.x, this.player.y, 0.5);
                this.ui.notify("Schutzschild hat den Gegner zerstört!");
                this.invulnerableTimer = 2.0;
                return;
            }

            // Direkter Lebensverlust
            if (this.lives === undefined) this.lives = this.maxLives;
            this.lives -= 1;

            this.createHitFlash(this.player.x, this.player.y);
            this.createExplosion(this.player.x, this.player.y, 0.45);

            if (this.lives > 0) {
                this.invulnerableTimer = 2.5;
                this.createExplosion(this.player.x, this.player.y, 1.0);
                this.ui.notify(`⚠️ Leben verloren! Noch ${this.lives} ${this.lives === 1 ? 'Leben' : 'Leben'} übrig.`);
                this.updateHud();
            } else {
                this.endRun();
            }
        }

        clearCollection(collection) {
            while (collection.length) this.destroyDisplayObject(collection.pop());
        }

        destroyDisplayObject(displayObject) {
            if (!displayObject) return;

            if (displayObject.glow) {
                if (displayObject.glow.parent) {
                    displayObject.glow.parent.removeChild(displayObject.glow);
                }

                displayObject.glow.destroy();
                displayObject.glow = null;
            }

            if (displayObject.healthBar) {
                if (displayObject.healthBar.parent) {
                    displayObject.healthBar.parent.removeChild(displayObject.healthBar);
                }

                displayObject.healthBar.destroy();
                displayObject.healthBar = null;
            }

            if (displayObject.parent) {
                displayObject.parent.removeChild(displayObject);
            }

            displayObject.destroy?.({ children: true });
        }

        // ---------- Shop: Kaufoptionen ----------

        buyChargedShot() {
            if (this.progress.chargedUnlocked || this.progress.coins < this.chargedPrice) return;
            this.progress.coins -= this.chargedPrice;
            this.progress.chargedUnlocked = true;
            this.saveProgress();
            this.ui.showShop(this.getProgress());
            this.ui.notify("Energieschuss freigeschaltet!");
        }

        buyShotUpgrade(kind) {
            const config = kind === "double"
                ? { key: "doubleShotUnlocked", price: 90, label: "Doppelschuss" }
                : { key: "tripleShotUnlocked", price: 150, label: "Dreifachschuss" };
            if (this.progress[config.key] || this.progress.coins < config.price) return;
            if (kind === "triple" && !this.progress.doubleShotUnlocked) {
                this.ui.notify("Schalte zuerst den Doppelschuss frei.");
                return;
            }
            this.progress.coins -= config.price;
            this.progress[config.key] = true;
            this.saveProgress();
            this.ui.showShop(this.getProgress());
            this.ui.notify(`${config.label} freigeschaltet!`);
        }

        buyAsteroidDestroyer() {
            const price = 250;
            if (this.progress.asteroidDestroyerUnlocked) return;
            if (this.progress.coins < price) {
                this.ui.notify(`Du brauchst noch ${price - this.progress.coins} Münzen.`);
                return;
            }
            this.progress.coins -= price;
            this.progress.asteroidDestroyerUnlocked = true;
            this.saveProgress();
            this.ui.showShop(this.getProgress());
            this.ui.notify("Asteroidenzerstörer freigeschaltet!");
        }

        buyOrbitalDrone() {
            const price = 200;
            if (this.progress.orbitalDroneUnlocked) return;
            if (this.progress.coins < price) {
                this.ui.notify(`Du brauchst noch ${price - this.progress.coins} Münzen.`);
                return;
            }
            this.progress.coins -= price;
            this.progress.orbitalDroneUnlocked = true;
            this.saveProgress();
            this.ui.showShop(this.getProgress());
            this.ui.notify("Orbitale Kampfdrohne freigeschaltet!");
        } 
        
        buyShockwave() {
            const price = 20;
            const maxCharges = this.shockwaveCapacity;

            // Aktuellen Vorrat prüfen
            const currentCharges = this.progress.shockwaves ?? 0;

            if (currentCharges >= maxCharges) {
                this.ui.notify(`Du hast bereits die maximale Kapazität (${maxCharges}) an Schockwellen!`);
                return;
            }

            if (this.progress.coins < price) {
                this.ui.notify(`Du brauchst noch ${price - this.progress.coins} Münzen.`);
                return;
            }

            // Kaufen und Vorrat erhöhen
            this.progress.coins -= price;
            this.progress.shockwaves = currentCharges + 1;

            this.saveProgress();
            this.ui.showShop(this.getProgress());

            this.ui.notify(`Schockwelle gekauft! Vorrat: ${this.progress.shockwaves}/${maxCharges}`);
        }

        buySkin(skinId) {
            const skin = this.getSkinOptions().find(item => item.id === skinId);
            if (!skin || skin.unlocked || this.progress.coins < skin.price || this.playerLevel < skin.level || !skin.previousMaxed) {
                this.ui.notify("Dafür musst du erst das vorherige Raketenskin voll upgraden und das nötige Level erreichen.");
                return;
            }
            this.progress.coins -= skin.price;
            this.progress.unlockedSkins.push(skin.id);
            this.progress.equippedSkin = skin.id;

        
            this.saveProgress();
            this.ui.showShop(this.getProgress());
            this.applyRocketSkin();
            this.ui.notify(`${skin.name}-Skin freigeschaltet! Eigene Upgrades verfügbar!`);
            }
            
           

upgradeSkin(skinId) {
    if (!this.progress.unlockedSkins.includes(skinId)) return;

    const level = this.progress.skinLevels[skinId];

    if (level >= 5) return;

    // Upgrade-Kosten in Asteroidenstaub
    const cost = level * 20;

    if (this.progress.asteroidDust < cost) {
        this.ui.notify(
            `Du brauchst noch ${cost - this.progress.asteroidDust} Asteroidenstaub.`
        );
        return;
    }

    // Asteroidenstaub abziehen
    this.progress.asteroidDust -= cost;

    // Skin verbessern
    this.progress.skinLevels[skinId] += 1;

    this.saveProgress();

    // Shop und HUD aktualisieren
    this.ui.showShop(this.getProgress());
    this.updateHud();

    this.ui.notify(`Raketenskin verbessert: Stufe ${level + 1}/5.`);
}


        equipSkin(skinId) {
            if (!this.progress.unlockedSkins.includes(skinId)) return;
            this.progress.equippedSkin = skinId;
            this.saveProgress();
            this.applyRocketSkin();
            this.ui.showShop(this.getProgress());
            this.ui.notify("Raketenskin ausgerüstet!");
        }

        applyRocketSkin() {
            if (!this.player) return;
            const skin = this.getSkinOptions().find(item => item.id === this.progress.equippedSkin);
            this.player.tint = skin ? skin.tint : 0xffffff;
        }

        buyUpgrade(upgradeId) {
    const upgrades = this.getCurrentSkinUpgrades();

    if (!(upgradeId in upgrades)) return;

    const currentLevel = upgrades[upgradeId];
    const cost = this.getUpgradeCost(upgradeId);

    if (currentLevel >= this.maxUpgradeLevel) {
        this.ui.notify("Dieses Upgrade hat bereits die höchste Stufe.");
        return;
    }

    if (this.progress.coins < cost) {
        this.ui.notify(`Du brauchst noch ${cost - this.progress.coins} Münzen.`);
        return;
    }

    this.progress.coins -= cost;
    upgrades[upgradeId] += 1;

    this.saveProgress();
    this.ui.showUpgradeMenu(this.getProgress());
    this.ui.notify("Upgrade gekauft!");
}

        claimMissionReward(missionId) {
    const info = this.missions.getClaimInfo(missionId);

    if (!info) return;

    // Belohnung nur einmal gutschreiben.
    let newlyClaimed = false;
    if (!this.economyClaims.includes(info.claimId)) {
        this.progress.coins += info.reward;
        this.economyClaims.push(info.claimId);
        newlyClaimed = true;

        // Münzen und Belohnungsnachweis gemeinsam speichern.
        this.saveProgress();
    }

    this.missions.markRewarded(missionId, info.instanceId);
    this.missions.replaceCompletedMission(missionId);

    if (newlyClaimed && this.ui.animateMissionRewardCoins) {
        this.ui.animateMissionRewardCoins(missionId, info.reward);
    }

    this.ui.notify(`Mission abgeschlossen! +${info.reward} 🪙`);

    this.ui.showMissions(
        this.missions.getDisplayData(),
        this.getProgress()
    );
}

claimLevelReward(rewardId) {
    if (!rewardId) return;
    if (this.claimedLevelRewards.includes(rewardId)) {
        this.ui.notify("Belohnung wurde bereits abgeholt.");
        return;
    }
    const reward = window.PixelWolfProgressConfig ? window.PixelWolfProgressConfig.getReward(rewardId) : null;
    if (!reward) return;

    if (this.playerLevel < reward.level) {
        this.ui.notify(`Level ${reward.level} noch nicht erreicht!`);
        return;
    }

    const currentCap = this.shockwaveCapacity;

    // Prüfung auf Schockwellen-Kapazität bei zusätzlicher Ladung
    if (reward.shockwaves) {
        const currentCharges = this.progress.shockwaves || 0;
        if (currentCharges + reward.shockwaves > currentCap) {
            this.ui.notify(`Schockwellen-Vorrat voll (${currentCharges}/${currentCap})! Bitte erst eine Schockwelle verbrauchen.`);
            return;
        }
    }

    if (reward.coins) {
        this.progress.coins += reward.coins;
    }
    if (reward.dust) {
        this.progress.asteroidDust += reward.dust;
    }
    if (reward.xp) {
        this.addXP(reward.xp);
    }
    if (reward.shockwaves) {
        this.progress.shockwaves = Math.min(currentCap, (this.progress.shockwaves || 0) + reward.shockwaves);
    }
    if (reward.shockwaveCap) {
        this.progress.shockwaveCapacity = Math.max(this.progress.shockwaveCapacity || 5, reward.shockwaveCap);
    }
    if (reward.lifeUpgrade) {
        this.progress.maxLives = Math.max(this.progress.maxLives || 1, reward.lifeUpgrade);
    }
    if (reward.skinId && !this.progress.unlockedSkins.includes(reward.skinId)) {
        this.progress.unlockedSkins.push(reward.skinId);
    }
    if (reward.chargedUnlock || reward.level === 20) {
        this.progress.chargedUnlocked = true;
    }

    this.claimedLevelRewards.push(rewardId);
    this.saveProgress();

    this.ui.notify(`Belohnung erhalten: ${reward.summary || reward.title}!`);
    this.ui.showProgressCenter(this.getProgress(), true);
}

        // ---------- Player, controls and weapons ----------

        createPlayer() {
            const rocket = PIXI.Sprite.from("assets/rocket.png");
            rocket.anchor.set(0.5);
            rocket.width = 48;
            rocket.height = 84;
            rocket.x = this.app.screen.width / 2;
            rocket.y = Math.max(100, this.app.screen.height - 110);
            rocket.vx = 0;
            rocket.vy = 0;
            this.world.addChild(rocket);
            const skin = this.getSkinOptions().find(item => item.id === this.progress.equippedSkin);
            rocket.tint = skin ? skin.tint : 0xffffff;
            this.createSkinAura(rocket);
            // Drohne spawnen wenn freigeschaltet
            if (this.progress.orbitalDroneUnlocked) {
                this.spawnOrbitalDrone();
            }
            return rocket;
        }

        spawnOrbitalDrone() {
            if (this.orbitalDrone) {
                this.destroyDisplayObject(this.orbitalDrone);
            }
            const drone = new PIXI.Graphics();
            // Drohnen-Körper
            drone.beginFill(0x00ffcc, 0.9);
            drone.drawPolygon([-8, 4, 0, -10, 8, 4, 0, 1]);
            drone.endFill();
            drone.lineStyle(1.5, 0xffffff, 0.6);
            drone.drawPolygon([-8, 4, 0, -10, 8, 4, 0, 1]);
            this.world.addChild(drone);
            this.orbitalDrone = drone;
            this.droneAngle = 0;
            this.droneShootCooldown = 2.5;
        }

        updateOrbitalDrone(dt) {
            if (!this.orbitalDrone || !this.player) return;
            // Drohne umkreist die Rakete
            this.droneAngle += dt * 2.2;
            const orbitRadius = 72;
            this.orbitalDrone.x = this.player.x + Math.cos(this.droneAngle) * orbitRadius;
            this.orbitalDrone.y = this.player.y + Math.sin(this.droneAngle) * orbitRadius;
            this.orbitalDrone.rotation = this.droneAngle + Math.PI / 2;

            // Automatisch UFOs angreifen
            this.droneShootCooldown -= dt;
            if (this.droneShootCooldown <= 0 && this.enemies.length > 0) {
                // Nächsten Feind finden
                let nearest = null;
                let nearestDist = Infinity;
                for (const enemy of this.enemies) {
                    const d = Math.hypot(enemy.x - this.orbitalDrone.x, enemy.y - this.orbitalDrone.y);
                    if (d < nearestDist) { nearest = enemy; nearestDist = d; }
                }
                if (nearest && nearestDist < 350) {
                    this.fireDroneShot(nearest);
                    this.droneShootCooldown = 1.8;
                } else {
                    this.droneShootCooldown = 0.5;
                }
            }
        }

        fireDroneShot(target) {
            if (!this.orbitalDrone) return;
            const shot = new PIXI.Graphics();
            shot.beginFill(0x00ffcc, 0.95);
            shot.drawCircle(0, 0, 4);
            shot.endFill();
            shot.x = this.orbitalDrone.x;
            shot.y = this.orbitalDrone.y;
            const dx = target.x - shot.x;
            const dy = target.y - shot.y;
            const len = Math.max(1, Math.hypot(dx, dy));
            shot.vx = (dx / len) * 480;
            shot.vy = (dy / len) * 480;
            shot.damage = 1;
            shot.speed = 480;
            shot.isDrone = true;
            this.world.addChild(shot);
            this.bullets.push(shot);
        }
        updatePlayer(dt) {
            if (this.invulnerableTimer > 0) {
                this.invulnerableTimer -= dt;
                this.player.alpha = (Math.floor(this.invulnerableTimer * 16) % 2 === 0) ? 0.35 : 1.0;
                if (this.invulnerableTimer <= 0) {
                    this.player.alpha = 1.0;
                }
            }

            // Jede Antriebsstufe erhöht die aktuelle Geschwindigkeit um weitere 20 %.
            const movementMultiplier =
            this.getSkinBaseMultiplier() *
            (1.2 ** this.getCurrentSkinUpgrades().movement);
            const acceleration = 900 * movementMultiplier;
            const topSpeed = 350 * movementMultiplier;
            const friction = Math.pow(0.0008, dt);
            let inputX = 0;
            let inputY = 0;
            if (this.input.isDown("left")) inputX -= 1;
            if (this.input.isDown("right")) inputX += 1;
            if (this.input.isDown("up")) inputY -= 1;
            if (this.input.isDown("down")) inputY += 1;
            if (inputX && inputY) { inputX *= 0.707; inputY *= 0.707; }
            this.player.vx = clamp(this.player.vx + inputX * acceleration * dt, -topSpeed, topSpeed) * friction;
            this.player.vy = clamp(this.player.vy + inputY * acceleration * dt, -topSpeed, topSpeed) * friction;
            this.player.x += this.player.vx * dt;
            this.player.y += this.player.vy * dt;
            this.player.rotation += (this.player.vx * 0.0015 - this.player.rotation) * Math.min(1, 9 * dt);

            this.keepInBounds(this.player);

            this.trailCooldown -= dt;
            if (this.trailCooldown <= 0) {
                this.createTrail();
                this.trailCooldown = 0.035;
            }
// Skin-Aura sanft pulsieren lassen
if (this.skinAura && this.skinAura.parent) {
    this.skinAuraTime += dt;

    const pulse = Math.sin(this.skinAuraTime * 3);

    this.skinAura.scale.set(1 + pulse * 0.045);
    this.skinAura.alpha = 0.55 + pulse * 0.2;
}
            // Schutzschild-Blase an Spielerposition halten
            if (this.shieldBubble && this.shieldBubble.parent) {
                this.shieldBubble.x = this.player.x;
                this.shieldBubble.y = this.player.y;
                this.shieldBubble.rotation += dt * 1.5;
                this.shieldBubble.alpha = 0.3 + Math.sin(Date.now() * 0.004) * 0.1;
            }
        }

createSkinAura(rocket) {
    const skin = this.progress.equippedSkin;
    const level = this.progress.skinLevels[skin] || 0;

    // Aura erst ab Skin-Level 4
    if (level < 4) {
        this.skinAura = null;
        return;
    }

    const theme = SKIN_THEMES[skin] || SKIN_THEMES.default;
    const color = theme.primary;

    const aura = new PIXI.Graphics();

    // Äußerer Leuchtring
    aura.lineStyle(8, color, 0.18);
    aura.drawEllipse(0, 0, 35, 51);

    // Mittlerer Leuchtring
    aura.lineStyle(4, color, 0.45);
    aura.drawEllipse(0, 0, 35, 51);

    // Innerer Leuchtring
    aura.lineStyle(2, color, 0.9);
    aura.drawEllipse(0, 0, 35, 51);

    aura.alpha = 0.7;

    // Aura an die Rakete hängen
    rocket.addChild(aura);

    this.skinAura = aura;
    this.skinAuraTime = 0;
}

        keepInBounds(object) {
            const halfWidth = object.width / 2;
            const halfHeight = object.height / 2;
            object.x = clamp(object.x, halfWidth, this.app.screen.width - halfWidth);
            object.y = clamp(object.y, halfHeight, this.app.screen.height - halfHeight);
        }

        updateWeapons(dt) {
            this.fireCooldown = Math.max(0, this.fireCooldown - dt);
            this.energyRecharge += dt;

            const rechargeTime = this.getEnergyRechargeTime();

if (this.energyRecharge >= rechargeTime) {
    if (this.energy < this.maxEnergy) {
        this.energy += 1;
        this.energyRecharge = 0;
    } else {
        this.energyRecharge = rechargeTime;
    }
}

            if (!this.progress.chargedUnlocked) {
                if (this.input.consume("fire") || (this.input.isDown("fire") && this.fireCooldown === 0)) this.fireShot(1);
                return;
            }

            if (this.input.isDown("fire")) {
                this.isCharging = true;
                this.chargeTime = Math.min(3, this.chargeTime + dt);
            }
            if (this.input.consumeReleased("fire")) {
                const damage = clamp(Math.ceil(Math.max(0.1, this.chargeTime)), 1, 3);
                this.fireShot(damage);
                this.chargeTime = 0;
                this.isCharging = false;
            }
        }

        fireShot(damage) {
            if (!this.player || this.fireCooldown > 0) return;

            // Ein Energiepunkt pro Salve – auch bei Doppel- oder Dreifachschuss.
            if (this.energy < 1) {
                this.ui.notify("Nicht genug Energie – sie lädt automatisch nach.");
                return;
            }

            this.energy -= 1;
            this.energyRecharge = 0;
            this.fireCooldown = this.getFireCooldown(damage > 1 ? 0.32 : 0.18);

            const count = this.progress.tripleShotUnlocked ? 3 : this.progress.doubleShotUnlocked ? 2 : 1;
            const spacing = 17;

            for (let index = 0; index < count; index += 1) {
                const offset = (index - (count - 1) / 2) * spacing;
                const bullet = PIXI.Sprite.from("assets/bullet.png");
                bullet.anchor.set(0.5);
                bullet.width = 10 + damage * 4;
                bullet.height = 24 + damage * 7;
                bullet.tint = damage > 1 ? COLORS.green : (count > 1 ? 0x8beaff : COLORS.cyan);
                bullet.x = this.player.x + offset;
                bullet.y = this.player.y - this.player.height * 0.48;
                bullet.damage = damage;
                bullet.speed = 670;
                this.world.addChild(bullet);
                this.bullets.push(bullet);
                const skin = this.progress.equippedSkin;
const skinLevel = this.progress.skinLevels[skin] || 0;

if (skinLevel >= 2) {
    const theme = SKIN_THEMES[skin] || SKIN_THEMES.default;
    this.createShotParticles(
        bullet.x,
        bullet.y,
        theme.primary
    );
}
            }
        }

createShotParticles(x, y, color) {
    for (let i = 0; i < 5; i++) {
        const particle = new PIXI.Graphics();

        particle.beginFill(color, 0.9);
        particle.drawCircle(0, 0, random(2, 4));
        particle.endFill();

        particle.x = x + random(-5, 5);
        particle.y = y;
        particle.vx = random(-45, 45);
        particle.vy = random(-100, -35);
        particle.life = 0.25;
        particle.maxLife = particle.life;
        particle.kind = "particle";

        this.fxLayer.addChild(particle);
        this.effects.push(particle);
    }
}

    useShockwave() {
    if (!this.player) return;

    // Prüfen, ob noch Schockwellen vorhanden sind
    if (this.progress.shockwaves < 1) {
        this.ui.notify("Keine Schockwellen mehr vorhanden!");
        return;
    }

    // Eine Ladung verbrauchen
    this.progress.shockwaves -= 1;
    // Missionsfortschritt: Schockwelle
    if (this.missions) this.missions.onShockwaveUsed();

    this.saveProgress();
    this.updateHud();

    const wave = new PIXI.Graphics();
    wave.lineStyle(4, COLORS.cyan, 0.95);
    wave.drawCircle(0, 0, 5);
    wave.x = this.player.x;
    wave.y = this.player.y;
    wave.life = 0.48;
    wave.maxLife = wave.life;
    wave.radius = 220;
    wave.kind = "shockwave";
    this.fxLayer.addChild(wave);
    this.effects.push(wave);

    this.destroyInRadius(
        this.enemies,
        wave.x,
        wave.y,
        wave.radius,
        entity => this.destroyEnemy(entity)
    );
// Asteroiden innerhalb der Schockwelle zerstören
this.destroyInRadius(
    this.asteroids,
    wave.x,
    wave.y,
    wave.radius,
    asteroid => this.destroyAsteroid(asteroid)
);
    // Feindliche Schüsse vernichten
    for (let i = this.enemyBullets.length - 1; i >= 0; i -= 1) {
        const shot = this.enemyBullets[i];

        if (Math.hypot(shot.x - wave.x, shot.y - wave.y) <= wave.radius) {
            this.createHitFlash(shot.x, shot.y);
            this.removeFrom(this.enemyBullets, i);
        }
    }

    this.ui.notify("Schockwelle ausgelöst!");
}

useFrostNova() {
    if (this.progress.equippedSkin !== "ice") return;
    if (this.frostNovaCooldown > 0) return;

    this.frostNovaCooldown = 10;

    const frostRadius = 160;

    // Gegner einfrieren/verlangsamen
    for (const enemy of this.enemies) {
        const distance = Math.hypot(
            enemy.x - this.player.x,
            enemy.y - this.player.y
        );
        if (distance <= frostRadius) {
            enemy.frostSlowTimer = 3.5;
        }
    }

    // --- Frostnova-Animation: sichtbarer blauer Ring ähnlich Schockwelle (etwas langsamer & ruhiger) ---
    // Äußerer Hauptring
    const ring = new PIXI.Graphics();
    ring.lineStyle(5, 0x66ddff, 0.95);
    ring.drawCircle(0, 0, frostRadius);
    ring.x = this.player.x;
    ring.y = this.player.y;
    ring.life = 0.8;
    ring.maxLife = 0.8;
    ring.radius = frostRadius;
    ring.kind = "shockwave";
    this.fxLayer.addChild(ring);
    this.effects.push(ring);

    // Mittlerer Ring
    const ring2 = new PIXI.Graphics();
    ring2.lineStyle(3, 0xaaf0ff, 0.7);
    ring2.drawCircle(0, 0, frostRadius * 0.65);
    ring2.x = this.player.x;
    ring2.y = this.player.y;
    ring2.life = 0.65;
    ring2.maxLife = 0.65;
    ring2.radius = frostRadius * 0.65;
    ring2.kind = "shockwave";
    this.fxLayer.addChild(ring2);
    this.effects.push(ring2);

    // Innerer Eis-Kern
    const ring3 = new PIXI.Graphics();
    ring3.lineStyle(6, 0xffffff, 0.45);
    ring3.drawCircle(0, 0, frostRadius * 0.3);
    ring3.x = this.player.x;
    ring3.y = this.player.y;
    ring3.life = 0.45;
    ring3.maxLife = 0.45;
    ring3.radius = frostRadius * 0.3;
    ring3.kind = "shockwave";
    this.fxLayer.addChild(ring3);
    this.effects.push(ring3);

    this.ui.notify("❄ FROSTNOVA aktiviert!");
}
        destroyInRadius(collection, x, y, radius, destroy) {
            for (const entity of [...collection]) {
                if (Math.hypot(entity.x - x, entity.y - y) <= radius) {
                    destroy(entity);
                }
            }
        }

        // ---------- Spawning and game objects ----------

        resetSpawnTimers() {
            this.spawnTimers = {
                enemy: 0.8,
                asteroid: 2.8,
                powerUp: random(11, 16),
                meteor: random(32, 48),
                meteorActive: 0,
                meteorStream: 0
            };
        }

        updateSpawns(dt) {
            this.spawnTimers.enemy -= dt;
            this.spawnTimers.asteroid -= dt;
            this.spawnTimers.powerUp -= dt;
            this.spawnTimers.meteor -= dt;

            if (this.spawnTimers.meteorActive > 0) {
                this.spawnTimers.meteorActive -= dt;
                this.spawnTimers.meteorStream -= dt;
                if (this.spawnTimers.meteorStream <= 0) {
                    this.spawnAsteroid(true);
                    this.spawnTimers.meteorStream = 0.35;
                }
            } else if (this.spawnTimers.meteor <= 0) {
                this.spawnTimers.meteorActive = 4.0;
                this.spawnTimers.meteorStream = 0;
                this.spawnTimers.meteor = random(42, 65);
                this.ui.notify("☄ Meteoritenschauer!");
            }

            if (this.spawnTimers.enemy <= 0) {
                this.spawnEnemy();
                this.spawnTimers.enemy = Math.max(0.46, 1.22 - this.runLevel * 0.055);
            }

            if (this.spawnTimers.asteroid <= 0) {
                this.spawnAsteroid();
                this.spawnTimers.asteroid = Math.max(1.1, 3.1 - this.runLevel * 0.1);
            }

            if (this.spawnTimers.powerUp <= 0) {
                this.spawnPowerUp();
                this.spawnTimers.powerUp = random(12, 18);
            }
        }

        spawnEnemy() {
            // Begrenzung der maximal gleichzeitig aktiven UFOs (flüssige Performance & Fairplay)
            const maxSimultaneousEnemies = Math.min(10, 4 + Math.floor(this.runLevel * 0.8));
            if (this.enemies.length >= maxSimultaneousEnemies) {
                return;
            }

            const lvl = this.playerLevel;

            // UFO-Freischaltungs-Definitionen nach Anforderungen:
            // Level 1: Normales UFO ("classic", "fighter")
            // Level 6: Gepanzertes UFO ("armored")
            // Level 12: Kamikaze-UFO ("kamikaze")
            // Level 15: Schnelles UFO ("scout")
            // Level 21: Stealth-UFO ("stealth")
            // Level 24: Elite-UFO ("heavy")
            // Level 35: Spektral-UFO ("spectral")
            const candidatePool = [
                { type: "classic", weight: 30, minLevel: 1 },
                { type: "fighter", weight: 15, minLevel: 4 },
                { type: "armored", weight: 20, minLevel: 6 },
                { type: "kamikaze", weight: 15, minLevel: 12 },
                { type: "scout", weight: 18, minLevel: 15 },
                { type: "stealth", weight: 12, minLevel: 21 },
                { type: "heavy", weight: 8, minLevel: 24 },
                { type: "spectral", weight: 10, minLevel: 35 }
            ];

            // Nur UFOs auswählen, deren Freischaltlevel erreicht ist!
            const unlockedPool = candidatePool.filter(c => lvl >= c.minLevel);
            const totalWeight = unlockedPool.reduce((sum, c) => sum + c.weight, 0);

            let randomWeight = Math.random() * totalWeight;
            let ufoType = "classic";

            for (const item of unlockedPool) {
                if (randomWeight < item.weight) {
                    ufoType = item.type;
                    break;
                }
                randomWeight -= item.weight;
            }

            const heavy = ufoType === "heavy";
            const fighter = ufoType === "fighter";
            const armored = ufoType === "armored";
            const stealth = ufoType === "stealth";
            const kamikaze = ufoType === "kamikaze";

            // Robuste Asset-Einbindung mit sicherem Fallback bei fehlenden Dateien
            let ufoTexturePath = heavy || armored ? "assets/ufo2.png" : "assets/ufo1.png";
            let ufo;
            try {
                ufo = PIXI.Sprite.from(ufoTexturePath);
                // Schnelle Überprüfung, ob Textur geladen oder Fallback nötig ist
                if (!ufo || !ufo.texture) {
                    throw new Error("Texture not found");
                }
            } catch (err) {
                // Fallback: sauber gezeichnetes Vektor-UFO, falls Bilddateien fehlen
                const gfx = new PIXI.Graphics();
                gfx.beginFill(heavy ? 0xff4b9a : armored ? 0xffad42 : 0x59dfff);
                gfx.drawEllipse(0, 0, heavy ? 44 : 26, heavy ? 22 : 16);
                gfx.endFill();
                ufo = gfx;
            }

            if (ufo.anchor) {
                ufo.anchor.set(0.5);
            }

            ufo.width = heavy ? 88 : armored ? 64 : fighter ? 66 : kamikaze ? 44 : stealth ? 56 : 52;
            ufo.height = heavy ? 54 : armored ? 34 : fighter ? 44 : kamikaze ? 30 : stealth ? 38 : 40;

            ufo.x = random(45, this.app.screen.width - 45);
            ufo.y = -55;

            ufo.speed = heavy
                ? random(75, 105)
                : fighter
                    ? random(115, 150)
                    : kamikaze
                        ? random(250, 320)
                        : stealth
                            ? random(90, 130)
                            : random(105, 160) + this.runLevel * 10;

            ufo.hp = heavy ? 5 : fighter ? 2 : armored ? 2 : stealth ? 2 : 1;
            ufo.maxHp = ufo.hp;

            ufo.points = heavy ? 10 : fighter ? 5 : armored ? 3 : stealth ? 4 : kamikaze ? 2 : 1;
            ufo.coinValue = heavy ? 6 : fighter ? 3 : armored ? 2 : stealth ? 3 : kamikaze ? 2 : 1;

            ufo.phase = random(0, Math.PI * 2);
            ufo.armored = armored || heavy;
            ufo.ufoType = ufoType;

            ufo.tint = heavy ? 0xff4b9a
                : fighter ? 0xff5555
                : armored ? 0xffad42
                : stealth ? 0xb060ff
                : kamikaze ? 0xff6622
                : ufoType === "scout" ? 0x7dffcf
                : ufoType === "spectral" ? 0xc49bff
                : 0xb5eaff;

            if (ufoType === "scout") {
                ufo.width *= 0.82;
                ufo.height *= 0.82;
                ufo.speed *= 1.18;
            }

            if (ufoType === "spectral") {
                ufo.width *= 1.08;
                ufo.alpha = 0.82;
                ufo.speed *= 0.9;
            }

            // Stealth-UFO: Tarn-Timer
            if (stealth) {
                ufo.stealthTimer = random(2.0, 4.0);
                ufo.stealthCloaked = false;
                ufo.stealthCloakDuration = 2.0;
            }

            // Kamikaze: kein Sinusbewegung, steuert direkt auf Spieler
            if (kamikaze) {
                ufo.kamikazeCharge = true;
            }

            ufo.trailCooldown = random(0.04, 0.1);

            if (fighter) {
                ufo.shootCooldown = random(1.2, 2.2);
            }

            const glow = new PIXI.Graphics();

            const glowColor = heavy ? 0xff2388
                : fighter ? 0xff3322
                : armored ? 0xff351e
                : stealth ? 0x9040ff
                : kamikaze ? 0xff4400
                : 0x168cff;

            glow.beginFill(glowColor, heavy ? 0.30 : 0.20);
            glow.drawEllipse(0, 0, ufo.width * 0.85, ufo.height * 0.9);
            glow.endFill();

            glow.x = ufo.x;
            glow.y = ufo.y;

            this.world.addChild(glow);
            ufo.glow = glow;

            // Lebensbalken wird bei Bedarf erstellt
            if (ufo.maxHp > 1) {
                ufo.healthBar = new PIXI.Graphics();
                this.fxLayer.addChild(ufo.healthBar);
                this.drawEnemyHealthBar(ufo);
            } else {
                ufo.healthBar = null;
            }
            this.world.addChild(ufo);
            this.enemies.push(ufo);
        }

            drawEnemyHealthBar(enemy) {
                if (!enemy.healthBar) return;

                const bar = enemy.healthBar;

                const barWidth = Math.max(32, Math.min(60, enemy.width * 0.85));
                const barHeight = 5;

                const healthPercent = clamp(enemy.hp / enemy.maxHp, 0, 1);

                // Positionierung im fxLayer über dem UFO
                bar.x = enemy.x;
                bar.y = enemy.y - enemy.height / 2 - 9;

                // Transparenz koppeln (z.B. bei Stealth oder Zerstörung)
                bar.alpha = enemy.alpha;
                bar.visible = enemy.visible && enemy.hp > 0 && enemy.y >= -10;

                // Farbe abhängig von den verbleibenden Lebenspunkten
                const color = healthPercent > 0.6
                    ? 0x00ff88
                    : healthPercent > 0.3
                        ? 0xffcc33
                        : 0xff3344;

                bar.clear();

                const startX = -barWidth / 2;
                const startY = -barHeight / 2;

                // Dunkler Hintergrund
                bar.beginFill(0x101827, 0.9);
                bar.lineStyle(1, 0xffffff, 0.7);
                bar.drawRoundedRect(startX, startY, barWidth, barHeight, 3);
                bar.endFill();

                // Gefüllter Lebensbalken
                if (healthPercent > 0) {
                    bar.beginFill(color, 1);
                    bar.drawRoundedRect(
                        startX + 1,
                        startY + 1,
                        Math.max(2, (barWidth - 2) * healthPercent),
                        barHeight - 2,
                        2
                    );
                    bar.endFill();
                }
            }

            spawnAsteroid(isMeteor = false) {
                const fire = isMeteor || Math.random() < Math.min(0.38, 0.18 + this.runLevel * 0.02);
                // 10 % Chance auf einen besonderen XP-Asteroiden
                const xpAsteroid = !fire && Math.random() < 0.05;
                const asteroid = new PIXI.Graphics();
                const radius = fire
        ? random(21, 31)
        : xpAsteroid
            ? random(24, 30)
            : random(13, 23);
                asteroid.beginFill(
        fire ? 0x842615 : xpAsteroid ? 0x542080 : 0x747786
    );

    asteroid.lineStyle(
        fire || xpAsteroid ? 3 : 2,
        fire ? 0xff7a26 : xpAsteroid ? 0xd46aff : 0xc5c8d4,
        0.95
    );
                const points = [];

                for (let index = 0; index < 9; index += 1) {
                    const angle = index / 9 * Math.PI * 2;
                    const distance = radius * random(0.68, 1);
                    points.push(Math.cos(angle) * distance, Math.sin(angle) * distance);
                }

                asteroid.drawPolygon(points);
                asteroid.endFill();
                asteroid.x = random(radius, this.app.screen.width - radius);
                asteroid.y = -radius * 2;
                asteroid.radius = radius;
                asteroid.speed = isMeteor ? random(230, 330) : random(95, 145) + this.runLevel * 8 + (fire ? 80 : 0);
                asteroid.vx = random(-56, 56);
                asteroid.spin = random(-2.2, 2.2);
                asteroid.decorative = true;
                asteroid.fire = fire;
                asteroid.xpBonus = xpAsteroid;

                // Leuchtender Schein für den Asteroiden
                const glow = new PIXI.Graphics();
                glow.lineStyle(
        fire || xpAsteroid ? 9 : 7,
        fire ? 0xff321e : xpAsteroid ? 0xb84cff : 0x268cff,
        fire || xpAsteroid ? 0.4 : 0.28
    );
                glow.drawPolygon(points);
                glow.x = asteroid.x;
                glow.y = asteroid.y;

                this.asteroidLayer.addChild(glow);
                asteroid.glow = glow;
                asteroid.trailCooldown = 0;

                // Lebenspunkte und Punkte
                asteroid.hp = fire ? 4 : 1;
                asteroid.points = fire ? 4 : 2;

                // Asteroiden geben keine Münzen
                asteroid.coinValue = 0;

                this.asteroidLayer.addChild(asteroid);
                this.asteroids.push(asteroid);
            }

            spawnPowerUp() {
                // Power-Up-Verteilung ohne Schockwellen
                const roll = Math.random();
                let type;

                if (roll < 0.30) type = "rapid";
                else if (roll < 0.50) type = "doubleCoins";
                else if (roll < 0.70) type = "doublePoints";
                else type = "blueShield";

                const powerUp = new PIXI.Container();
                const box = new PIXI.Graphics();

                const colorMap = {
                    rapid: COLORS.green,
                    shockwave: COLORS.blue,
                    doubleCoins: 0xffd700,
                    doublePoints: 0x55aaff,
                    blueShield: 0x22ccff
                };

                const iconMap = {
                    rapid: "⚡",
                    shockwave: "💥",
                    doubleCoins: "×2",
                    doublePoints: "×2",
                    blueShield: "🛡"
                };

                const color = colorMap[type];
                const iconText = iconMap[type];

                box.beginFill(color, 0.9);
                box.lineStyle(2, COLORS.white, 0.9);
                box.drawRoundedRect(-19, -19, 38, 38, 9);
                box.endFill();

                const icon = new PIXI.Text(iconText, {
                    fontSize: type === "doubleCoins" || type === "doublePoints" ? 18 : 23,
                    fontWeight: "bold",
                    fill: type === "doubleCoins" ? 0x3a2100 : (type === "doublePoints" ? 0x001a44 : COLORS.white)
                });
                icon.anchor.set(0.5);

                powerUp.addChild(box, icon);
                powerUp.x = random(36, this.app.screen.width - 36);
                powerUp.y = -36;
                powerUp.speed = 100;
                powerUp.type = type;

                this.world.addChild(powerUp);
                this.powerUps.push(powerUp);
            }

            createCoin(x, y, value) {
                const coin = new PIXI.Text("🪙", { fontSize: 25 });
                coin.anchor.set(0.5);
                coin.x = x;
                coin.y = y;
                coin.vx = random(-70, 70);
                coin.vy = random(-50, 20);
                coin.value = value;
                coin.life = 5;

                this.world.addChild(coin);
                this.coinsOnScreen.push(coin);
            }

            // ---------- Object updates and collisions ----------

            update(dt) {
                this.updateBackground(dt);

                if (this.input.consume("pause")) {
                    if (this.state === GameState.PLAYING) {
                        this.pause();
                        this.input.endFrame();
                        return;
                    } else if (this.state === GameState.PAUSED) {
                        this.resume();
                        this.input.endFrame();
                        return;
                    }
                }

                if (this.state !== GameState.PLAYING) {
                    this.updateVisualEffects(dt);
                    this.input.endFrame();
                    return;
                }

                if (this.input.consume("shockwave")) this.useShockwave();

                // Automatische Ice-Fähigkeit
                if (
                this.progress.equippedSkin === "ice" &&
                this.frostNovaCooldown <= 0 &&
                this.enemies.some(enemy =>
                Math.hypot(
                enemy.x - this.player.x,
                enemy.y - this.player.y
            ) <= 160
        )
    ) {
        this.useFrostNova();
    }

                this.updatePlayer(dt);
                this.updateWeapons(dt);
                this.updateOrbitalDrone(dt);
                this.updateSpawns(dt);
                this.updateBullets(dt);
                this.updateEnemies(dt);
                this.updateBurstShots(dt);
                this.updateEnemyBullets(dt);
                this.updateAsteroids(dt);
                this.updatePowerUps(dt);
                this.updateCoins(dt);
                this.updateVisualEffects(dt);
                this.updateBuffTimers(dt);

                // Schockwellen-Cooldown
                if (this.shockwaveCooldown > 0) {
                    this.shockwaveCooldown = Math.max(0, this.shockwaveCooldown - dt);
                }

                this.runLevel = 1 + Math.floor(this.score / 10);
                // Missionsfortschritt: Überlebenszeit und Score
                if (this.state === GameState.PLAYING && this.missions) {
                    this.runTime = (this.runTime || 0) + dt;
                    this.missions.onSurviveSeconds(this.runTime);
                    this.missions.onScoreUpdate(this.score);
                }
                this.updateHud();
                this.input.endFrame();
            }

            updateBuffTimers(dt) {
        if (this.doubleCoinsTimer > 0) {
            this.doubleCoinsTimer = Math.max(0, this.doubleCoinsTimer - dt);
        }

        if (this.doublePointsTimer > 0) {
            this.doublePointsTimer = Math.max(0, this.doublePointsTimer - dt);
        }

        if (this.frostNovaCooldown > 0) {
            this.frostNovaCooldown = Math.max(
                0,
                this.frostNovaCooldown - dt
            );
        }
    }

            updateBullets(dt) {
                for (let index = this.bullets.length - 1; index >= 0; index -= 1) {
                    const bullet = this.bullets[index];
                    if (bullet.isDrone) {
                        bullet.x += bullet.vx * dt;
                        bullet.y += bullet.vy * dt;
                    } else {
                        bullet.y -= bullet.speed * dt;
                    }

                    if (bullet.y < -40 || bullet.y > this.app.screen.height + 40 || bullet.x < -40 || bullet.x > this.app.screen.width + 40) {
                        this.removeFrom(this.bullets, index);
                        continue;
                    }

                    let hit = false;

                    // Treffer auf Gegner
                    for (const enemy of [...this.enemies]) {
                        if (!overlaps(bullet, enemy)) continue;

                        enemy.hp -= bullet.damage;

                        if (!enemy.healthBar && enemy.maxHp > 1) {
                            enemy.healthBar = new PIXI.Graphics();
                            this.fxLayer.addChild(enemy.healthBar);
                        }

                        this.drawEnemyHealthBar(enemy);

                        // Plasma-Skin: Kettenblitz auslösen,
    // solange der erste Gegner noch existiert
    if (this.progress.equippedSkin === "plasma") {
        this.applyPlasmaChain(enemy);
    }

    if (enemy.hp <= 0) {
        this.destroyEnemy(enemy);
    } else {
        this.createHitFlash(enemy.x, enemy.y);
    }

                        hit = true;
                        break;
                    }

                    // Treffer auf Asteroiden
                    if (!hit) {
                        for (const asteroid of [...this.asteroids]) {
                            if (!overlaps(bullet, asteroid)) continue;

                            hit = true;

                            // Ohne Upgrade bleibt der Asteroid unbeschädigt
                            if (this.progress.asteroidDestroyerUnlocked) {
                                asteroid.hp -= bullet.damage;

                                if (asteroid.hp <= 0) {
                                this.destroyAsteroid(asteroid);
                                } else {
                                    this.createHitFlash(asteroid.x, asteroid.y);
                                }
                            }

                            break;
                        }
                    }

                    // Getroffene Schüsse entfernen
                    if (hit && this.bullets.includes(bullet)) {
                        this.removeEntity(this.bullets, bullet);
                    }
                }
            }

    destroyAsteroid(asteroid) {
    const index = this.asteroids.indexOf(asteroid);

    // Prüfen, ob der Asteroid noch existiert
    if (index === -1) return;

    this.score += asteroid.points;

    // Missionsfortschritt: Asteroid
    if (this.missions) this.missions.onAsteroidKilled();

    this.createExplosion(asteroid.x, asteroid.y, 0.8);

    // Zufälliger Asteroidenstaub mit unterschiedlichen Chancen
const roll = Math.random();
let dust;

if (roll < 0.20) {
    dust = 1;       // 20 %
} else if (roll < 0.50) {
    dust = 2;       // 30 %
} else if (roll < 0.70) {
    dust = 3;       // 20 %
} else if (roll < 0.90) {
    dust = 4;       // 20 %
} else {
    dust = 5;       // 10 %
}

this.progress.asteroidDust += dust;
if (this.missions) this.missions.onDustCollected(dust);

    // XP-Bonus für besondere Asteroiden
    if (asteroid.xpBonus) {
        this.addXP(25);
        this.ui.notify("+25 XP für XP-Asteroid!");
    }

    // Staub speichern
    this.saveProgress();

    this.removeEntity(this.asteroids, asteroid);
}

    applyPlasmaChain(startEnemy) {
        if (!startEnemy) return;

        const visited = new Set([startEnemy]);

        // Position speichern, damit wir auch nach einer Zerstörung
        // nicht mehr auf das zerstörte Gegner-Objekt zugreifen.
        let currentX = startEnemy.x;
        let currentY = startEnemy.y;

        // Bis zu 3 weitere Gegner treffen
        for (let jump = 0; jump < 3; jump++) {
            let nearest = null;
            let nearestDistance = 190;

            for (const enemy of [...this.enemies]) {
                if (!enemy || visited.has(enemy)) continue;

                const distance = Math.hypot(
                    enemy.x - currentX,
                    enemy.y - currentY
                );

                if (distance < nearestDistance) {
                    nearest = enemy;
                    nearestDistance = distance;
                }
            }

            if (!nearest) break;

            visited.add(nearest);

            // Position VOR der möglichen Zerstörung speichern
            const nextX = nearest.x;
            const nextY = nearest.y;

            this.createPlasmaLightning(
                currentX,
                currentY,
                nextX,
                nextY
            );

            nearest.hp -= 1;

            if (nearest.hp <= 0) {
                this.destroyEnemy(nearest);
            } else {
                if (!nearest.healthBar && nearest.maxHp > 1) {
                    nearest.healthBar = new PIXI.Graphics();
                    this.fxLayer.addChild(nearest.healthBar);
                }

                this.drawEnemyHealthBar(nearest);
                this.createHitFlash(nextX, nextY);
            }

            // Für den nächsten Kettenblitz nur gespeicherte
            // Koordinaten verwenden.
            currentX = nextX;
            currentY = nextY;
        }
    }

    createPlasmaLightning(x1, y1, x2, y2) {
        const lightning = new PIXI.Graphics();

        lightning.lineStyle(5, 0x00ffff, 0.95);
        lightning.moveTo(0, 0);

        const segments = 6;

        for (let i = 1; i < segments; i++) {
            const progress = i / segments;

            lightning.lineTo(
                (x2 - x1) * progress + random(-9, 9),
                (y2 - y1) * progress + random(-9, 9)
            );
        }

        lightning.lineTo(x2 - x1, y2 - y1);

        lightning.x = x1;
        lightning.y = y1;
        lightning.life = 0.2;
        lightning.maxLife = 0.2;
        lightning.kind = "lightning";

        this.fxLayer.addChild(lightning);
        this.effects.push(lightning);
    }

            updateEnemies(dt) {
                for (let index = this.enemies.length - 1; index >= 0; index -= 1) {
                    const enemy = this.enemies[index];

                    enemy.phase += dt * 3.2;
                    // Frostnova: Verlangsamung aktualisieren
                    if (enemy.frostSlowTimer > 0) {
                    enemy.frostSlowTimer = Math.max(0, enemy.frostSlowTimer - dt);
                    }

    const slowMultiplier = enemy.frostSlowTimer > 0 ? 0.45 : 1;
                    // Kamikaze-UFO: Direkt auf Spieler zusteuern
                    if (enemy.ufoType === "kamikaze" && this.player) {
                        const dx = this.player.x - enemy.x;
                        const dy = this.player.y - enemy.y;
                        const distance = Math.max(1, Math.hypot(dx, dy));
                        enemy.x += (dx / distance) * enemy.speed * slowMultiplier * dt;
                        enemy.y += (dy / distance) * enemy.speed * slowMultiplier * dt;
                    } else {
                        enemy.y += enemy.speed * slowMultiplier * dt;
                        enemy.x += Math.sin(enemy.phase) * 44 * slowMultiplier * dt;
                    }

                    // Stealth-UFO: Tarnung und Teleport
                    if (enemy.ufoType === "stealth") {
                        enemy.stealthTimer -= dt;

                        if (enemy.stealthCloaked) {
                            enemy.stealthCloakDuration -= dt;

                            if (enemy.stealthCloakDuration <= 0) {
                                // Wieder auftauchen an zufälliger Position
                                enemy.stealthCloaked = false;
                                enemy.alpha = 1.0;
                                enemy.x = random(45, this.app.screen.width - 45);
                                enemy.stealthTimer = random(2.5, 4.5);
                                enemy.stealthCloakDuration = 2.0;
                                if (enemy.glow) enemy.glow.visible = true;
                            } else {
                                // Getarnt: dezente Silhouette und Vorwarnung bei Annäherung
                                const distToPlayer = this.player
                                    ? Math.hypot(this.player.x - enemy.x, this.player.y - enemy.y)
                                    : 999;

                                if (distToPlayer < 200) {
                                    // Spieler in Gefahrenzone: Flimmern/Warnschimmer sichtbar
                                    const dangerFactor = 1 - distToPlayer / 200;
                                    enemy.alpha = 0.22 + dangerFactor * 0.28 + Math.sin(enemy.phase * 6) * 0.12;
                                    if (enemy.glow) {
                                        enemy.glow.visible = true;
                                        enemy.glow.alpha = 0.15 + dangerFactor * 0.25;
                                    }
                                } else {
                                    // Normale Tarnung: dezente Kontur bleibt schemenhaft sichtbar
                                    enemy.alpha = 0.14 + Math.sin(enemy.phase * 3) * 0.04;
                                    if (enemy.glow) enemy.glow.visible = false;
                                }
                            }
                        } else if (enemy.stealthTimer <= 0) {
                            // Tarnung aktivieren
                            enemy.stealthCloaked = true;
                        }
                    }

                    if (enemy.glow) {
                        enemy.glow.x = enemy.x;
                        enemy.glow.y = enemy.y;
                        enemy.glow.alpha = 0.15 + Math.sin(enemy.phase * 2) * 0.06;
                    }

                    if (enemy.healthBar) {
                        enemy.healthBar.x = enemy.x;
                        enemy.healthBar.y = enemy.y - enemy.height / 2 - 9;
                        enemy.healthBar.alpha = enemy.alpha;
                        enemy.healthBar.visible = enemy.visible && enemy.hp > 0 && enemy.y >= -10;
                    }

                    enemy.trailCooldown -= dt;

                    if (enemy.trailCooldown <= 0) {
                        this.createUfoNebulaTrail(enemy);
                        enemy.trailCooldown = random(0.045, 0.085);
                    }

                    // Fighter-UFO: Angriffsmuster
                    if (enemy.ufoType === "fighter" && this.player) {
                        enemy.shootCooldown -= dt;

                        if (enemy.shootCooldown <= 0) {
                            const pattern = Math.random();

                            if (pattern < 0.4) {
                                // Einzelschuss (gezielt)
                                this.fireEnemyShot(enemy);
                            } else if (pattern < 0.7) {
                                // Fächerschuss: 3 Kugeln im Fächer
                                this.fireEnemySpreadShot(enemy);
                            } else {
                                // Salve: 3 schnelle Schüsse hintereinander
                                this.fireEnemyBurstShot(enemy);
                            }

                            enemy.shootCooldown = random(2.5, 4.0);
                        }
                    }

                    if (enemy.y > this.app.screen.height + 60) {
                        this.removeFrom(this.enemies, index);
                        continue;
                    }

                    if (this.player && this.invulnerableTimer <= 0 && overlaps(enemy, this.player)) {
                    this.takePlayerDamage(1, enemy);
                    }
                }
            }fireEnemyShot(enemy) {
                if (!this.player || !enemy) return;

                const shot = new PIXI.Graphics();

                shot.beginFill(0xff3d55, 0.98);
                shot.lineStyle(2, 0xffb2bd, 0.95);
                shot.drawCircle(0, 0, 7);
                shot.endFill();

                shot.x = enemy.x;
                shot.y = enemy.y + enemy.height * 0.45;

                const dx = this.player.x - shot.x;
                const dy = this.player.y - shot.y;

                const length = Math.max(1, Math.hypot(dx, dy));

                shot.vx = (dx / length) * 155;
                shot.vy = (dy / length) * 155;

                this.world.addChild(shot);
                this.enemyBullets.push(shot);
            }

            fireEnemySpreadShot(enemy) {
                if (!this.player || !enemy) return;

                const baseX = enemy.x;
                const baseY = enemy.y + enemy.height * 0.45;

                const dx = this.player.x - baseX;
                const dy = this.player.y - baseY;
                const baseAngle = Math.atan2(dy, dx);
                const spreadAngle = 0.3; // ~17 Grad Fächerwinkel

                for (let i = -1; i <= 1; i += 1) {
                    const angle = baseAngle + i * spreadAngle;
                    const shot = new PIXI.Graphics();

                    shot.beginFill(0xff6644, 0.98);
                    shot.lineStyle(2, 0xffccaa, 0.9);
                    shot.drawCircle(0, 0, 5);
                    shot.endFill();

                    shot.x = baseX;
                    shot.y = baseY;
                    shot.vx = Math.cos(angle) * 140;
                    shot.vy = Math.sin(angle) * 140;

                    this.world.addChild(shot);
                    this.enemyBullets.push(shot);
                }
            }

            fireEnemyBurstShot(enemy) {
                if (!this.player || !enemy) return;

                // 3 schnelle Schüsse mit 120 ms Verzögerung über den Game-Ticker
                for (let i = 0; i < 3; i += 1) {
                    this.pendingBurstShots.push({
                        enemy,
                        delay: i * 0.12
                    });
                }
            }

            updateBurstShots(dt) {
                for (let i = this.pendingBurstShots.length - 1; i >= 0; i -= 1) {
                    const burst = this.pendingBurstShots[i];
                    burst.delay -= dt;

                    if (burst.delay <= 0) {
                        this.pendingBurstShots.splice(i, 1);

                        const enemy = burst.enemy;
                        if (!this.player || !enemy || !enemy.parent || !this.enemies.includes(enemy)) {
                            continue;
                        }

                        const shot = new PIXI.Graphics();
                        shot.beginFill(0xff2244, 0.98);
                        shot.lineStyle(2, 0xff99aa, 0.9);
                        shot.drawCircle(0, 0, 6);
                        shot.endFill();

                        shot.x = enemy.x;
                        shot.y = enemy.y + enemy.height * 0.45;

                        const dx = this.player.x - shot.x;
                        const dy = this.player.y - shot.y;
                        const length = Math.max(1, Math.hypot(dx, dy));

                        shot.vx = (dx / length) * 170;
                        shot.vy = (dy / length) * 170;

                        this.world.addChild(shot);
                        this.enemyBullets.push(shot);
                    }
                }
            }

            updateEnemyBullets(dt) {
                for (let index = this.enemyBullets.length - 1; index >= 0; index -= 1) {
                    const shot = this.enemyBullets[index];

                    shot.x += shot.vx * dt;
                    shot.y += shot.vy * dt;

                    if (
                        shot.x < -20 ||
                        shot.x > this.app.screen.width + 20 ||
                        shot.y < -20 ||
                        shot.y > this.app.screen.height + 20
                    ) {
                        this.removeFrom(this.enemyBullets, index);
                        continue;
                    }

                    if (this.player && this.invulnerableTimer <= 0) {
        // Engere Hitbox passend zur sichtbaren Rakete
        const halfWidth = this.player.width * 0.32;
        const halfHeight = this.player.height * 0.42;

        // Nächster Punkt innerhalb der Raketen-Hitbox
        const closestX = Math.max(
            this.player.x - halfWidth,
            Math.min(shot.x, this.player.x + halfWidth)
        );

        const closestY = Math.max(
            this.player.y - halfHeight,
            Math.min(shot.y, this.player.y + halfHeight)
        );

        const hitDistance = Math.hypot(
            shot.x - closestX,
            shot.y - closestY
        );

        // UFO-Geschoss hat einen Radius von 7 Pixeln
        if (hitDistance <= 7) {
            this.removeFrom(this.enemyBullets, index);
            this.takePlayerDamage(1);
            continue;
        }
    }
                }
            }

            updateAsteroids(dt) {
                for (let index = this.asteroids.length - 1; index >= 0; index -= 1) {
                    const asteroid = this.asteroids[index];

                    asteroid.x += asteroid.vx * dt;
                    asteroid.y += asteroid.speed * dt;
                    asteroid.rotation += asteroid.spin * dt;

                    // Glow folgt dem Asteroiden.
                    if (asteroid.glow) {
                        asteroid.glow.x = asteroid.x;
                        asteroid.glow.y = asteroid.y;
                        asteroid.glow.rotation = asteroid.rotation;
                    }

                    // Feuerschweif für Feuer-Asteroiden.
                    if (asteroid.fire) {
                        asteroid.trailCooldown -= dt;

                        if (asteroid.trailCooldown <= 0) {
                            this.createAsteroidTrail(asteroid);
                            asteroid.trailCooldown = 0.035;
                        }
                    }

                    if (
                        this.player &&
                        this.invulnerableTimer <= 0
                    ) {
                        // Verbesserte kreisförmige Hitbox: radius * 0.75 als Kollisionsradius
                        const hitRadius = asteroid.radius * 0.75;
                        const dist = Math.hypot(
                            asteroid.x - this.player.x,
                            asteroid.y - this.player.y
                        );
                        const playerHitRadius = Math.min(this.player.width, this.player.height) * 0.32;
                        if (dist <= hitRadius + playerHitRadius) {
                            // Feuer-Asteroiden verursachen moderaten schweren Schaden (2 Schaden), normale Asteroiden 1 Schaden.
                            // Wichtig: Das normale Lebenssystem wird nicht umgangen!
                            const damageAmount = asteroid.fire ? 2 : 1;
                            this.takePlayerDamage(damageAmount);
                            this.createHitFlash(asteroid.x, asteroid.y);
                        }
                    }

                    if (asteroid.x < -asteroid.radius) {
                        asteroid.x = this.app.screen.width + asteroid.radius;
                    }

                    if (asteroid.x > this.app.screen.width + asteroid.radius) {
                        asteroid.x = -asteroid.radius;
                    }

                    if (asteroid.y > this.app.screen.height + asteroid.radius * 2) {
                        this.removeFrom(this.asteroids, index);
                    }
                }
            }

            updatePowerUps(dt) {
                for (let index = this.powerUps.length - 1; index >= 0; index -= 1) {
                    const powerUp = this.powerUps[index];

                    powerUp.y += powerUp.speed * dt;
                    powerUp.rotation += dt * 1.5;

                    if (powerUp.y > this.app.screen.height + 45) {
                        this.removeFrom(this.powerUps, index);
                        continue;
                    }

                    if (this.player && overlaps(powerUp, this.player)) {
                        switch (powerUp.type) {
                            case "rapid":
                                this.energy = this.maxEnergy;
                                this.ui.notify("Energie aufgeladen!");
                                break;
                            case "shockwave":
                                this.progress.shockwaves = Math.min(5, (this.progress.shockwaves || 0) + 1);
                                this.saveProgress();
                                this.ui.notify("Schockwelle erhalten – Q oder 💥 drücken.");
                                break;
                            case "doubleCoins":
                                this.doubleCoinsTimer = 15;
                                this.ui.notify("×2 Münzen für 15 Sekunden!");
                                break;
                            case "doublePoints":
                                this.doublePointsTimer = 15;
                                this.ui.notify("×2 Punkte für 15 Sekunden!");
                                break;
                            case "blueShield":
                                this.blueShieldActive = true;
                                this.createShieldBubble();
                                this.ui.notify("🛡 Schutzschild aktiviert!");
                                break;
                        }

                        this.createExplosion(powerUp.x, powerUp.y, 0.6);
                        // Missionsfortschritt: Power-Up gesammelt
                        if (this.missions) this.missions.onPowerUpCollected();
                        this.removeFrom(this.powerUps, index);
                    }
                }
            }

            createShieldBubble() {
                // Altes Schild entfernen falls vorhanden
                this.destroyDisplayObject(this.shieldBubble);

                const bubble = new PIXI.Graphics();
                bubble.lineStyle(3, 0x22ccff, 0.6);
                bubble.beginFill(0x22ccff, 0.08);
                bubble.drawCircle(0, 0, 52);
                bubble.endFill();

                // Zweiter Ring für visuellen Effekt
                bubble.lineStyle(1.5, 0x88eeff, 0.3);
                bubble.drawCircle(0, 0, 46);

                if (this.player) {
                    bubble.x = this.player.x;
                    bubble.y = this.player.y;
                }

                this.fxLayer.addChild(bubble);
                this.shieldBubble = bubble;
            }

            updateCoins(dt) {
                for (let index = this.coinsOnScreen.length - 1; index >= 0; index -= 1) {
                    const coin = this.coinsOnScreen[index];

                    coin.life -= dt;
                    coin.vy += 110 * dt;
                    coin.vx *= Math.pow(0.22, dt);
                    coin.x += coin.vx * dt;
                    coin.y += coin.vy * dt;
                    coin.rotation += dt * 6;

                    if (this.player) {
                        const distance = Math.hypot(
                            this.player.x - coin.x,
                            this.player.y - coin.y
                        );
                        const magnetRange = this.getMagnetRange();

                        if (distance < magnetRange) {
                            const pull = 500 * (1 - distance / magnetRange);
                            coin.vx += (this.player.x - coin.x) / Math.max(distance, 1) * pull * dt;
                            coin.vy += (this.player.y - coin.y) / Math.max(distance, 1) * pull * dt;
                        }
                    }

                    if (this.player && overlaps(coin, this.player)) {
                        const isShadow = this.progress.equippedSkin === "shadow";
                    const coinMultiplier = (isShadow ? 1.5 : 1) *
                    (this.doubleCoinsTimer > 0 ? 2 : 1);

                    const finalValue = Math.round(coin.value * coinMultiplier);
                    this.progress.coins += finalValue;
                        // Missionsfortschritt: Münzen gesammelt
                        if (this.missions) this.missions.onCoinCollected(finalValue);
                        this.saveProgress();
                        this.createCoinText(coin.x, coin.y, finalValue);
                        this.removeFrom(this.coinsOnScreen, index);
                        continue;
                    }

                    if (coin.life <= 0 || coin.y > this.app.screen.height + 45) {
                        this.removeFrom(this.coinsOnScreen, index);
                    }
                }
            }

            destroyEnemy(enemy, fromMagma = false) {
                const position = { x: enemy.x, y: enemy.y };

                const basePoints = enemy.points;
                const finalPoints = this.doublePointsTimer > 0 ? basePoints * 2 : basePoints;

                this.removeEntity(this.enemies, enemy);
                this.score += finalPoints;
                this.addXP(1);
                // Missionsfortschritt: UFO-Kill
                if (this.missions) this.missions.onUfoKilled(enemy.ufoType);
                const explosionPower = enemy.armored
        ? 1.15
        : enemy.ufoType === "scout" || enemy.ufoType === "kamikaze"
            ? 0.45
            : 0.85;

    this.createExplosion(
        position.x,
        position.y,
        explosionPower
    );
                this.createSkinKillEffect(
        position.x,
        position.y,
        explosionPower
    );
                this.createCoin(position.x, position.y, enemy.coinValue);
                // Magma-Fähigkeit: Explosion beschädigt Gegner in der Nähe
    if (this.progress.equippedSkin === "magma" && !fromMagma) {
        const magmaRadius = 115;

        this.createExplosion(position.x, position.y, 1.4);

        for (const target of [...this.enemies]) {
            const distance = Math.hypot(
                target.x - position.x,
                target.y - position.y
            );

            if (distance > magmaRadius) continue;

            target.hp -= 1;

            if (target.hp <= 0) {
                this.destroyEnemy(target, true);
            } else {
                this.createHitFlash(target.x, target.y);
                this.drawEnemyHealthBar(target);
            }
        }
    }
            }

            
    createSkinKillEffect(x, y, scale = 1) {
        const skin = this.progress.equippedSkin;
        const level = this.progress.skinLevels[skin] || 0;

        if (level < 3) return;

        const theme = SKIN_THEMES[skin] || SKIN_THEMES.default;
        const colors = [theme.primary, theme.secondary];

        const explosion = new PIXI.Container();
        explosion.x = x;
        explosion.y = y;
        // Druckwelle an die Größe des UFOs anpassen
        const effectScale = Math.max(0.65, Math.min(1.2, scale));
        explosion.scale.set(effectScale);
        explosion.life = 0.55;
        explosion.maxLife = explosion.life;
        explosion.kind = "explosion";

        // Level 3: Normaler Energiering
        const outerRing = new PIXI.Graphics();
        outerRing.lineStyle(4, colors[0], 1);
        outerRing.drawCircle(0, 0, 20);
        outerRing.kind = "blast-ring";
        explosion.addChild(outerRing);

        const innerRing = new PIXI.Graphics();
        innerRing.lineStyle(3, colors[1], 1);
        innerRing.drawCircle(0, 0, 11);
        innerRing.kind = "blast-ring";
        explosion.addChild(innerRing);

        // Level 4: Zusätzlicher Energiering
        if (level >= 4) {
            const extraRing = new PIXI.Graphics();
            extraRing.lineStyle(3, colors[1], 1);
            extraRing.drawCircle(0, 0, 31);
            extraRing.kind = "blast-ring";
            explosion.addChild(extraRing);
        }

        // Level 5: Doppelter Plasma-Energiering
        if (level >= 5) {
            const plasmaRing = new PIXI.Graphics();
            plasmaRing.lineStyle(4, colors[0], 1);
            plasmaRing.drawCircle(0, 0, 42);
            plasmaRing.kind = "blast-ring";
            explosion.addChild(plasmaRing);

            const middleRing = new PIXI.Graphics();
            middleRing.lineStyle(2, colors[1], 1);
            middleRing.drawCircle(0, 0, 25);
            middleRing.kind = "blast-ring";
            explosion.addChild(middleRing);
        }

        // Level 4 und 5: Zusätzlicher äußerer Energiering
    if (level >= 4) {
        const shockwave = new PIXI.Graphics();

        shockwave.lineStyle(
            level >= 5 ? 5 : 3,
            colors[0],
            0.9
        );

        shockwave.drawCircle(
            0,
            0,
            level >= 5 ? 52 : 38
        );

        shockwave.kind = "blast-ring";
        explosion.addChild(shockwave);

        // Leuchtender zweiter Ring auf Level 5
        if (level >= 5) {
            const glowRing = new PIXI.Graphics();

            glowRing.lineStyle(2, colors[1], 0.7);
            glowRing.drawCircle(0, 0, 46);

            glowRing.kind = "blast-ring";
            explosion.addChild(glowRing);
        }
    }

        // Partikelanzahl je nach Level
        const particleCount = level >= 5 ? 32 : level >= 4 ? 24 : 16;

        for (let i = 0; i < particleCount; i++) {
            const particle = new PIXI.Graphics();

            particle.beginFill(colors[i % colors.length]);
            particle.drawCircle(
                0,
                0,
                random(2, level >= 5 ? 5 : 4)
            );
            particle.endFill();

            const angle = random(0, Math.PI * 2);

            const speed = level >= 5
                ? random(130, 280)
                : level >= 4
                    ? random(110, 250)
                    : random(90, 230);

            particle.vx = Math.cos(angle) * speed;
            particle.vy = Math.sin(angle) * speed;

            explosion.addChild(particle);
        }

        // Effekt hinzufügen
        this.fxLayer.addChild(explosion);
        this.effects.push(explosion);
    }


            addXP(amount) {
                const oldLevel = this.playerLevel;
                this.progress.totalXP += amount;
                this.saveProgress();

                if (this.playerLevel > oldLevel) {
                    this.ui.notify(`Spieler-Level ${this.playerLevel} erreicht!`);
                    // Missionsfortschritt: Level-Aufstieg
                    if (this.missions) this.missions.onLevelUp();
                }
            }

            removeFrom(collection, index) {
                const [entity] = collection.splice(index, 1);
                this.destroyDisplayObject(entity);
            }

            removeEntity(collection, entity) {
                const index = collection.indexOf(entity);
                if (index >= 0) this.removeFrom(collection, index);
            }

            // ---------- Visual effects ----------

            createUfoNebulaTrail(enemy) {
                const puff = new PIXI.Graphics();
                const color = enemy.armored
                    ? 0xffa34a
                    : enemy.ufoType === "spectral"
                        ? 0xb58cff
                        : enemy.ufoType === "stealth"
                            ? 0x9040ff
                            : enemy.ufoType === "kamikaze"
                                ? 0xff6622
                                : 0x59dfff;

                puff.beginFill(color, 0.25);
                puff.drawCircle(0, 0, random(4, 8));
                puff.endFill();

                puff.x = enemy.x + random(-enemy.width * 0.25, enemy.width * 0.25);
                puff.y = enemy.y + enemy.height * 0.35;
                puff.vx = random(-12, 12);
                puff.vy = random(22, 48);
                puff.life = 0.45;
                puff.maxLife = puff.life;
                puff.kind = "particle";

                this.fxLayer.addChild(puff);
                this.effects.push(puff);
            }

            createAsteroidTrail(asteroid) {
                const particle = new PIXI.Graphics();

                particle.beginFill(
                    Math.random() > 0.5 ? 0xff2600 : 0xff9a21,
                    0.9
                );
                particle.drawCircle(0, 0, random(3, 7));
                particle.endFill();

                particle.x = asteroid.x + random(-5, 5);
                particle.y = asteroid.y - asteroid.radius * 0.5;
                particle.vx = random(-25, 25);
                particle.vy = random(-100, -45);
                particle.life = 0.35;
                particle.maxLife = particle.life;
                particle.kind = "particle";

                this.asteroidLayer.addChild(particle);
                this.effects.push(particle);
            }

createTrail() {
    if (!this.player) return;

    const skin = this.progress.equippedSkin;
    const level = this.progress.skinLevels[skin] || 0;

    const theme = SKIN_THEMES[skin] || SKIN_THEMES.default;

    const colors = level >= 1
        ? [theme.primary, theme.secondary]
        : [0xff9a1f, COLORS.cyan];

    // Verbesserter Schweif ab Skin-Level 2
    const upgradedTrail = level >= 2;

    const particle = new PIXI.Graphics();

    const particleColor =
        colors[Math.floor(Math.random() * colors.length)];

    particle.beginFill(
        particleColor,
        upgradedTrail ? 0.95 : 0.82
    );

    if (upgradedTrail) {
        // Größere, längliche Flammenpartikel
        const size = random(3, 5);
        particle.drawEllipse(0, 0, size, size * 1.8);
    } else {
        // Normaler Schweif
        particle.drawCircle(0, 0, random(2, 4));
    }

    particle.endFill();

    // Position direkt am Antrieb
    const exhaustOffset = this.player.height * 0.42;
    const rotation = this.player.rotation;

    particle.x = this.player.x - Math.sin(rotation) * exhaustOffset;
    particle.y = this.player.y + Math.cos(rotation) * exhaustOffset;

    // Partikel passend zur Raketenrotation bewegen
    particle.rotation = rotation;

    particle.vx = random(-24, 24) - Math.sin(rotation) * (upgradedTrail ? 35 : 25);
    particle.vy = random(80, 145) + (Math.cos(rotation) - 1) * (upgradedTrail ? 35 : 25);

    particle.life = upgradedTrail ? 0.52 : 0.42;
    particle.maxLife = particle.life;
    particle.kind = "particle";

    this.fxLayer.addChild(particle);
    this.trails.push(particle);
}


            createHitFlash(x, y) {
                const flash = new PIXI.Graphics();
                flash.beginFill(COLORS.white, 0.95);
                flash.drawCircle(0, 0, 8);
                flash.endFill();

                flash.x = x;
                flash.y = y;
                flash.life = 0.14;
                flash.maxLife = flash.life;
                flash.kind = "flash";

                this.fxLayer.addChild(flash);
                this.effects.push(flash);
            }

            createExplosion(x, y, power) {
                const explosion = new PIXI.Container();
                explosion.x = x;
                explosion.y = y;
                explosion.life = 0.65;
                explosion.maxLife = explosion.life;
                explosion.kind = "explosion";

                // Äußerer Energiering
                const outerRing = new PIXI.Graphics();
                outerRing.lineStyle(4, 0x42dfff, 1);
                outerRing.drawCircle(0, 0, 18 * power);
                outerRing.kind = "blast-ring";
                explosion.addChild(outerRing);

                // Innerer Lichtblitz
                const innerRing = new PIXI.Graphics();
                innerRing.lineStyle(3, 0xffffff, 1);
                innerRing.drawCircle(0, 0, 10 * power);
                innerRing.kind = "blast-ring";
                explosion.addChild(innerRing);

                // Heller Explosionskern in der Mitte
const core = new PIXI.Graphics();

// Äußerer blauer Lichtschein
core.beginFill(0x42dfff, 0.85);
core.drawCircle(0, 0, 11 * power);
core.endFill();

// Weißer Energieblitz
core.beginFill(0xffffff, 1);
core.drawCircle(0, 0, 6 * power);
core.endFill();

// Kleiner heller Mittelpunkt
core.beginFill(0xffffff, 1);
core.drawCircle(0, 0, 3 * power);
core.endFill();

core.kind = "blast-core";
explosion.addChild(core);

                // Explosionspartikel
                const colors = [
                    0x42dfff,
                    0x008cff,
                    0xffffff,
                    0xffb321,
                    0xff5b29
                ];

                for (let index = 0; index < Math.round(22 * power); index += 1) {
                    const particle = new PIXI.Graphics();

                    particle.beginFill(colors[index % colors.length]);
                    particle.drawCircle(0, 0, random(2.5, 5) * power);
                    particle.endFill();

                    const angle = random(0, Math.PI * 2);
                    const speed = random(100, 300) * power;

                    particle.vx = Math.cos(angle) * speed;
                    particle.vy = Math.sin(angle) * speed;

                    explosion.addChild(particle);
                }

                this.fxLayer.addChild(explosion);
                this.effects.push(explosion);
            }

            createCoinText(x, y, value) {
                const text = new PIXI.Text(`+${value} 🪙`, {
                    fontFamily: "Arial",
                    fontSize: 18,
                    fontWeight: "bold",
                    fill: COLORS.gold
                });

                text.anchor.set(0.5);
                text.x = x;
                text.y = y;
                text.life = 0.75;
                text.maxLife = text.life;
                text.kind = "text";

                this.fxLayer.addChild(text);
                this.effects.push(text);
            }

            updateVisualEffects(dt) {
                this.updateEffectCollection(this.trails, dt);
                this.updateEffectCollection(this.effects, dt);
            }

            updateEffectCollection(collection, dt) {
                for (let index = collection.length - 1; index >= 0; index -= 1) {
                    const effect = collection[index];
                    effect.life -= dt;

                    const progress = clamp(
                        1 - effect.life / effect.maxLife,
                        0,
                        1
                    );

                    if (effect.kind === "particle") {
                        effect.x += effect.vx * dt;
                        effect.y += effect.vy * dt;
                        effect.scale.set(1 - progress * 0.65);
                    } else if (effect.kind === "flash") {
                        effect.scale.set(1 + progress * 2);
                    } else if (effect.kind === "explosion") {
                        for (const particle of effect.children) {
                            if (particle.kind === "blast-ring") {
    const scale = 0.5 + progress * 3;
    particle.scale.set(scale);
    particle.alpha = 1 - progress;

} else if (particle.kind === "blast-core") {

    // Kern blitzt auf und dehnt sich aus
    const coreScale = 0.25 + progress * 1.5;
    particle.scale.set(coreScale);
    particle.alpha = 1 - progress;

} else {
    particle.x += particle.vx * dt;
    particle.y += particle.vy * dt;

    particle.vx *= Math.pow(0.045, dt);
    particle.vy *= Math.pow(0.045, dt);

    particle.scale.set(1 - progress * 0.7);
}
                        }
                    } else if (effect.kind === "shockwave") {
                        const scale = 1 + progress * effect.radius / 5;
                        effect.scale.set(scale);
                    } else if (effect.kind === "text") {
                        effect.y -= 32 * dt;
                    }

                    effect.alpha = 1 - progress;

                    if (effect.life <= 0) {
                        this.removeFrom(collection, index);
                    }
                }
            }
        }

        window.addEventListener("DOMContentLoaded", () => {
            window.pixelWolfGame = new PixelWolfGame();
        });
    })();