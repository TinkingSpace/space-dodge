(() => {
    "use strict";

    document.title = "Space Dodge";

    const stylesheet = document.createElement("style");

    stylesheet.textContent = `
        :root {
            color-scheme: dark;
        }

        html, body {
            margin: 0;
            padding: 0;
            width: 100%;
            height: 100%;
            overflow-x: hidden;
        }

        body {
            overflow-y: hidden;
        }

        canvas {
            display: block;
            max-width: 100vw;
        }

        #pixelwolf-overlay {
            overflow-x: hidden;
            box-sizing: border-box;
            padding: 12px;
            position: fixed;
            inset: 0;
            z-index: 10;
            display: grid;
            place-items: center;
            background: radial-gradient(
                ellipse at 50% 40%,
                rgba(18,56,116,.88),
                rgba(2,4,13,.96)
            );
            font-family: Arial, sans-serif;
            color: #f4fbff;
            text-align: center;
            opacity: 1;
            transition: opacity 0.22s cubic-bezier(0.2, 0.8, 0.25, 1);
        }

        #pixelwolf-overlay[hidden] {
            display: none;
            opacity: 0;
        }

        .pixelwolf-panel {
            width: min(720px, 94vw);
            max-height: calc(100vh - 32px);
            overflow-y: auto;
            padding: clamp(20px, 4vw, 36px);
            box-sizing: border-box;
            border: 1px solid rgba(56, 215, 255, 0.75);
            border-radius: 20px;
            background: radial-gradient(
                ellipse at 50% 0%,
                rgba(8, 30, 72, 0.94),
                rgba(3, 11, 32, 0.96)
            );
            box-shadow:
                0 0 55px rgba(0, 161, 255, 0.42),
                inset 0 0 40px rgba(15, 90, 180, 0.25);
            backdrop-filter: blur(8px);
            transform-origin: center center;
            transition:
                transform 0.24s cubic-bezier(0.18, 0.89, 0.32, 1.15),
                opacity 0.22s cubic-bezier(0.2, 0.8, 0.25, 1),
                filter 0.22s ease-out;
            will-change: transform, opacity;
        }

        /* Animation States */
        .pixelwolf-panel.panel-entering {
            opacity: 0;
            transform: scale(0.85);
            filter: blur(4px);
        }

        .pixelwolf-panel.panel-active {
            opacity: 1;
            transform: scale(1);
            filter: blur(0px);
        }

        .pixelwolf-panel.panel-leaving {
            opacity: 0;
            transform: scale(0.85);
            filter: blur(3px);
            pointer-events: none !important;
        }

        /* Game Over Spezieller Pop-Effekt */
        .pixelwolf-panel[data-view="game-over"] h1 {
            animation: game-over-pop 0.45s cubic-bezier(0.18, 0.89, 0.32, 1.25) both;
        }

        @keyframes game-over-pop {
            0% {
                transform: scale(0.7);
                opacity: 0;
                filter: brightness(2);
            }
            60% {
                transform: scale(1.08);
                opacity: 1;
                filter: brightness(1.3);
            }
            100% {
                transform: scale(1);
                opacity: 1;
                filter: brightness(1);
            }
        }

        .pixelwolf-panel::-webkit-scrollbar {
            width: 6px;
        }

        .pixelwolf-panel::-webkit-scrollbar-thumb {
            background: rgba(56, 215, 255, 0.4);
            border-radius: 4px;
        }

        .pixelwolf-panel h1 {
            margin: 0 0 6px;
            font-size: clamp(34px, 8vw, 56px);
            letter-spacing: .08em;
            color: #e4f9ff;
            text-shadow:
                0 0 14px #00bfff,
                0 0 32px #0873e8;
            line-height: 1.1;
        }

        .pixelwolf-panel h2 {
            margin: 0 0 14px;
            color: #55ddff;
            font-size: 16px;
            letter-spacing: .12em;
        }

        .pixelwolf-panel p {
            line-height: 1.5;
            color: #bcecff;
            margin: 0 0 12px;
        }

        .pixelwolf-panel .stat {
            color: #ffd95c;
            font-size: 24px;
            font-weight: 700;
            margin: 6px 0 12px;
        }

        .menu-stats {
            display: flex;
            justify-content: center;
            gap: 10px;
            flex-wrap: wrap;
            margin: 14px 0 18px;
        }

        .menu-stat-pill {
            background: rgba(14, 52, 102, 0.65);
            border: 1px solid rgba(66, 223, 255, 0.45);
            border-radius: 20px;
            padding: 7px 16px;
            font-size: 14px;
            font-weight: 700;
            color: #e5f7ff;
            letter-spacing: .04em;
        }

.mission-notice-dot {
    position: absolute;
    top: 7px;
    right: 9px;
    width: 10px;
    height: 10px;
    border-radius: 50%;
    background: #ff3030;
    box-shadow: 0 0 8px #ff3030;
    border: 1px solid #ffffff;
    pointer-events: none;
}

        .menu-grid {
            display: grid;
            grid-template-columns: 1fr 1fr;
            gap: 11px;
            margin-top: 10px;
        }

        .cards-grid {
            display: grid;
            grid-template-columns: repeat(auto-fit, minmax(195px, 1fr));
            gap: 12px;
            margin: 14px 0;
        }

        .upgrade-card {
            margin: 0;
            padding: 14px;
            border: 1px solid rgba(74, 214, 255, .58);
            border-radius: 12px;
            background: rgba(12, 56, 104, .45);
            text-align: left;
            display: flex;
            flex-direction: column;
            justify-content: space-between;
        }

        .upgrade-card h3 {
            margin: 0 0 6px;
            color: #e9fbff;
            font-size: 16px;
        }

        .upgrade-card p {
            margin: 0 0 10px;
            font-size: 13px;
            flex-grow: 1;
        }

        .upgrade-card button {
            margin: 0;
            min-height: 40px;
            font-size: 12px;
        }

        .pixelwolf-panel button {
            width: 100%;
            min-height: 48px;
            margin: 6px 0;
            border: 1px solid #38d7ff;
            border-radius: 10px;
            color: white;
            background: linear-gradient(
                110deg,
                #063875,
                #087fc0,
                #063875
            );
            font: 700 14px Arial, sans-serif;
            letter-spacing: .08em;
            cursor: pointer;
            transition: transform .15s, filter .15s, box-shadow .15s;
            box-sizing: border-box;
        }

        .pixelwolf-panel button.btn-primary {
            min-height: 54px;
            font-size: 17px;
            background: linear-gradient(
                110deg,
                #0a4fb5,
                #00bfff,
                #0a4fb5
            );
            border-color: #8ce9ff;
            box-shadow: 0 0 24px rgba(0, 191, 255, 0.4);
            margin: 8px 0;
        }

        .pixelwolf-panel button:hover:not(:disabled) {
            transform: translateY(-2px);
            filter: brightness(1.22);
            box-shadow: 0 0 16px rgba(56, 215, 255, 0.4);
        }

        .pixelwolf-panel button:disabled {
            cursor: not-allowed;
            opacity: .48;
            filter: grayscale(0.4);
        }

        .pixelwolf-panel .back {
            margin-top: 16px;
            background: #142442;
            border-color: rgba(70, 150, 220, 0.6);
        }

        #pixelwolf-toast {
            position: fixed;
            top: 22px;
            left: 50%;
            z-index: 20;
            transform: translate(-50%, -12px);
            padding: 10px 16px;
            border: 1px solid #71e5ff;
            border-radius: 8px;
            background: rgba(4,26,57,.94);
            color: #e7fbff;
            font: 700 14px Arial, sans-serif;
            opacity: 0;
            pointer-events: none;
            transition: .2s;
        }

        #pixelwolf-toast.visible {
            opacity: 1;
            transform: translate(-50%, 0);
        }

        #pixelwolf-touch {
            position: fixed;
            inset: auto 0 16px;
            z-index: 5;
            display: none;
            justify-content: space-between;
            align-items: end;
            padding: 0 16px;
            pointer-events: none;
        }

        #pixelwolf-touch .cluster {
            display: grid;
            grid-template-columns: repeat(3, 52px);
            gap: 7px;
            pointer-events: auto;
        }

        #pixelwolf-touch button {
            width: 52px;
            height: 52px;
            border: 1px solid #5ce1ff;
            border-radius: 50%;
            background: rgba(4,47,92,.8);
            color: #fff;
            font-size: 19px;
            touch-action: none;
        }

        #pixelwolf-touch .up {
            grid-column: 2;
        }

        #pixelwolf-touch .left {
            grid-column: 1;
            grid-row: 2;
        }

        #pixelwolf-touch .down {
            grid-column: 2;
            grid-row: 2;
        }

        #pixelwolf-touch .right {
            grid-column: 3;
            grid-row: 2;
        }

        #pixelwolf-touch .actions {
            display: flex;
            gap: 9px;
            pointer-events: auto;
        }

        #pixelwolf-touch .actions button {
            width: 68px;
            height: 68px;
            font-size: 13px;
            font-weight: 700;
        }

        @media (pointer: coarse), (max-width: 760px) {
            #pixelwolf-touch.active {
                display: flex;
            }
        }

        @media (prefers-reduced-motion: reduce) {
            * {
                scroll-behavior: auto !important;
                transition: none !important;
                animation: none !important;
            }
            .pixelwolf-panel {
                transform: none !important;
                filter: none !important;
                opacity: 1 !important;
            }
            .pixelwolf-panel[data-view="game-over"] h1 {
                animation: none !important;
                transform: none !important;
            }
        }

        /* ==========================================================================
           FUTURISTISCHES FORTSCHRITTS- & BELOHNUNGSZENTRUM (VOLLBILD SCIENCE-FICTION)
           ========================================================================== */
        #pixelwolf-overlay:has(.pixelwolf-panel[data-view="progress"]) {
            padding: 0 !important;
        }

        .pixelwolf-panel[data-view="progress"] {
            width: 100vw !important;
            height: 100vh !important;
            max-width: 100vw !important;
            max-height: 100vh !important;
            border-radius: 0 !important;
            border: none !important;
            margin: 0 !important;
            padding: 0 !important;
            background: radial-gradient(ellipse at 50% 0%, #0d1e44 0%, #060e24 55%, #02050e 100%) !important;
            box-shadow: none !important;
            backdrop-filter: blur(12px);
            overflow-y: auto !important;
            overflow-x: hidden !important;
            display: flex;
            flex-direction: column;
            text-align: left;
            position: relative;
            box-sizing: border-box;
            color: #e2f1ff;
            font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, "Helvetica Neue", Arial, sans-serif;
        }

        .pixelwolf-panel[data-view="progress"]::-webkit-scrollbar {
            width: 8px;
        }

        .pixelwolf-panel[data-view="progress"]::-webkit-scrollbar-thumb {
            background: linear-gradient(180deg, #00f0ff, #7c3aed);
            border-radius: 4px;
        }

        /* Kosmischer animierter Sternenhintergrund & Nebel */
        .progress-cosmic-bg {
            position: fixed;
            inset: 0;
            pointer-events: none;
            z-index: 0;
            background-image: 
                radial-gradient(1px 1px at 30px 40px, #ffffff, rgba(0,0,0,0)),
                radial-gradient(1.5px 1.5px at 120px 180px, #00f0ff, rgba(0,0,0,0)),
                radial-gradient(1px 1px at 280px 90px, #ffffff, rgba(0,0,0,0)),
                radial-gradient(2px 2px at 420px 320px, #b47aff, rgba(0,0,0,0)),
                radial-gradient(1px 1px at 580px 220px, #ffffff, rgba(0,0,0,0)),
                radial-gradient(1.5px 1.5px at 740px 100px, #38bdf8, rgba(0,0,0,0)),
                radial-gradient(1px 1px at 890px 340px, #ffffff, rgba(0,0,0,0)),
                radial-gradient(2px 2px at 1020px 190px, #a855f7, rgba(0,0,0,0)),
                radial-gradient(1.2px 1.2px at 1200px 80px, #ffffff, rgba(0,0,0,0)),
                radial-gradient(1.8px 1.8px at 1350px 280px, #00f0ff, rgba(0,0,0,0));
            background-repeat: repeat;
            background-size: 650px 650px;
            opacity: 0.65;
            animation: cosmicStarsDrift 140s linear infinite;
        }

        @keyframes cosmicStarsDrift {
            from { background-position: 0 0; }
            to { background-position: -650px -650px; }
        }

        .progress-nebula-glow {
            position: fixed;
            inset: 0;
            pointer-events: none;
            z-index: 0;
            background: 
                radial-gradient(circle at 12% 18%, rgba(0, 229, 255, 0.08) 0%, transparent 45%),
                radial-gradient(circle at 88% 28%, rgba(168, 85, 247, 0.09) 0%, transparent 50%),
                radial-gradient(circle at 50% 85%, rgba(56, 189, 248, 0.06) 0%, transparent 40%);
        }

        /* Kopfbereich (Header) */
        .progress-header {
            position: relative;
            z-index: 2;
            padding: clamp(16px, 3vw, 24px) clamp(16px, 4vw, 40px) 16px;
            border-bottom: 1px solid rgba(0, 229, 255, 0.22);
            background: rgba(5, 12, 30, 0.78);
            backdrop-filter: blur(14px);
        }

        .progress-top-nav {
            display: flex;
            justify-content: space-between;
            align-items: center;
            flex-wrap: wrap;
            gap: 12px;
            margin-bottom: 16px;
        }

        .progress-back-btn {
            display: inline-flex !important;
            align-items: center !important;
            gap: 8px !important;
            padding: 9px 20px !important;
            background: rgba(14, 38, 77, 0.8) !important;
            border: 1px solid rgba(56, 189, 248, 0.6) !important;
            border-radius: 8px !important;
            color: #e0f2fe !important;
            font-size: 13px !important;
            font-weight: 700 !important;
            letter-spacing: 0.08em !important;
            cursor: pointer !important;
            transition: all 0.2s ease !important;
            box-shadow: 0 0 14px rgba(56, 189, 248, 0.25) !important;
            width: auto !important;
            margin: 0 !important;
        }

        .progress-back-btn:hover {
            background: rgba(22, 65, 130, 0.95) !important;
            border-color: #00f0ff !important;
            box-shadow: 0 0 22px rgba(0, 240, 255, 0.55) !important;
            transform: translateX(-3px) !important;
        }

        .progress-station-badge {
            display: inline-flex;
            align-items: center;
            gap: 6px;
            padding: 6px 14px;
            background: rgba(0, 229, 255, 0.1);
            border: 1px solid rgba(0, 229, 255, 0.35);
            border-radius: 4px;
            font-size: 11px;
            font-family: monospace;
            letter-spacing: 0.14em;
            color: #38bdf8;
            text-transform: uppercase;
        }

        .progress-title-block {
            margin-bottom: 16px;
        }

        .progress-main-title {
            margin: 0 0 4px 0 !important;
            font-size: clamp(26px, 5vw, 42px) !important;
            font-weight: 900 !important;
            letter-spacing: 0.1em !important;
            color: #ffffff !important;
            text-shadow: 0 0 20px rgba(0, 229, 255, 0.7), 0 0 40px rgba(168, 85, 247, 0.4) !important;
            text-transform: uppercase;
            line-height: 1.15 !important;
        }

        .progress-sub-title {
            margin: 0 !important;
            font-size: clamp(12px, 2vw, 14px) !important;
            letter-spacing: 0.15em !important;
            color: #7dd3fc !important;
            text-transform: uppercase;
            font-weight: 600 !important;
        }

        .progress-telemetry-row {
            display: flex;
            flex-wrap: wrap;
            gap: 10px;
            margin-bottom: 16px;
        }

        .progress-stat-chip {
            display: inline-flex;
            align-items: center;
            gap: 8px;
            padding: 8px 16px;
            background: rgba(10, 25, 55, 0.75);
            border: 1px solid rgba(56, 189, 248, 0.35);
            border-radius: 6px;
            font-size: 13px;
            font-weight: 700;
            color: #f0f9ff;
            letter-spacing: 0.04em;
            box-shadow: inset 0 0 10px rgba(0, 191, 255, 0.1);
        }

        .progress-xp-card {
            background: linear-gradient(135deg, rgba(14, 34, 75, 0.75) 0%, rgba(9, 20, 48, 0.85) 100%);
            border: 1px solid rgba(168, 85, 247, 0.45);
            border-radius: 12px;
            padding: 16px 20px;
            box-shadow: 0 0 25px rgba(168, 85, 247, 0.18);
        }

        .progress-xp-head {
            display: flex;
            justify-content: space-between;
            align-items: center;
            margin-bottom: 10px;
            flex-wrap: wrap;
            gap: 8px;
        }

        .progress-xp-level-badge {
            font-size: 16px;
            font-weight: 800;
            color: #e0e7ff;
            letter-spacing: 0.08em;
            display: flex;
            align-items: center;
            gap: 8px;
        }

        .progress-xp-counter {
            font-size: 14px;
            font-weight: 700;
            color: #38bdf8;
            font-family: monospace;
        }

        .progress-xp-bar-outer {
            height: 18px;
            background: rgba(6, 14, 30, 0.95);
            border-radius: 10px;
            overflow: hidden;
            border: 1px solid rgba(0, 229, 255, 0.45);
            position: relative;
            box-shadow: inset 0 2px 6px rgba(0, 0, 0, 0.7);
        }

        .progress-xp-bar-fill {
            height: 100%;
            background: linear-gradient(90deg, #7c3aed 0%, #00f0ff 70%, #00ffcc 100%);
            box-shadow: 0 0 20px #00f0ff;
            transition: width 0.4s cubic-bezier(0.2, 0.8, 0.25, 1);
            position: relative;
        }

        .progress-xp-bar-fill::after {
            content: '';
            position: absolute;
            inset: 0;
            background: linear-gradient(90deg, transparent, rgba(255, 255, 255, 0.45), transparent);
            animation: xpScan 2.5s infinite;
        }

        @keyframes xpScan {
            0% { transform: translateX(-100%); }
            100% { transform: translateX(200%); }
        }

        .progress-xp-foot {
            display: flex;
            justify-content: space-between;
            align-items: center;
            margin-top: 8px;
            font-size: 12px;
            color: #94a3b8;
        }

        /* Horizontale Level- & Fortschrittsleiste */
        .progress-track-section {
            position: relative;
            z-index: 2;
            padding: 24px clamp(16px, 4vw, 40px);
            background: rgba(3, 8, 22, 0.65);
            border-bottom: 1px solid rgba(0, 229, 255, 0.18);
        }

        .track-section-header {
            display: flex;
            justify-content: space-between;
            align-items: center;
            margin-bottom: 16px;
        }

        .track-section-title {
            margin: 0 !important;
            font-size: 16px !important;
            font-weight: 800 !important;
            letter-spacing: 0.12em !important;
            color: #38bdf8 !important;
            text-transform: uppercase;
            display: flex;
            align-items: center;
            gap: 8px;
        }

        .track-controls-cluster {
            display: flex;
            align-items: center;
            gap: 8px;
        }

        .track-nav-btn {
            width: 38px !important;
            height: 38px !important;
            min-height: 38px !important;
            padding: 0 !important;
            margin: 0 !important;
            display: grid !important;
            place-items: center !important;
            background: rgba(14, 38, 77, 0.85) !important;
            border: 1px solid rgba(56, 189, 248, 0.5) !important;
            border-radius: 8px !important;
            color: #38bdf8 !important;
            font-size: 16px !important;
            cursor: pointer !important;
            transition: all 0.18s ease !important;
        }

        .track-nav-btn:hover {
            background: rgba(28, 75, 145, 0.95) !important;
            border-color: #00f0ff !important;
            box-shadow: 0 0 16px rgba(0, 240, 255, 0.5) !important;
        }

        .progress-track-scroll {
            overflow-x: auto;
            overflow-y: hidden;
            scroll-behavior: smooth;
            -webkit-overflow-scrolling: touch;
            padding: 16px 10px 32px;
            border-radius: 14px;
            background: rgba(6, 14, 34, 0.75);
            border: 1px solid rgba(0, 229, 255, 0.22);
            box-shadow: inset 0 0 30px rgba(0, 0, 0, 0.65);
        }

        .progress-track-scroll::-webkit-scrollbar {
            height: 8px;
        }

        .progress-track-scroll::-webkit-scrollbar-track {
            background: rgba(8, 16, 36, 0.85);
            border-radius: 4px;
        }

        .progress-track-scroll::-webkit-scrollbar-thumb {
            background: linear-gradient(90deg, #7c3aed, #00f0ff);
            border-radius: 4px;
            box-shadow: 0 0 8px #00f0ff;
        }

        .progress-track-inner {
            display: flex;
            position: relative;
            min-width: max-content;
            padding: 8px 30px;
            align-items: flex-end;
        }

        .track-connecting-line-bg {
            position: absolute;
            top: 148px;
            height: 6px;
            background: rgba(26, 44, 76, 0.8);
            border-radius: 3px;
            z-index: 1;
        }

        .track-connecting-line-fill {
            position: absolute;
            top: 148px;
            height: 6px;
            background: linear-gradient(90deg, #00f0ff 0%, #a855f7 65%, #00ffcc 100%);
            border-radius: 3px;
            z-index: 2;
            transition: width 0.3s ease;
        }

        .track-node-col {
            width: 135px;
            flex-shrink: 0;
            display: flex;
            flex-direction: column;
            align-items: center;
            position: relative;
            z-index: 3;
            cursor: pointer;
            user-select: none;
            transition: transform 0.15s ease;
        }

        .track-node-col:hover {
            transform: translateY(-2px);
        }

        .node-reward-box {
            width: 118px;
            min-height: 98px;
            padding: 8px 6px;
            box-sizing: border-box;
            border-radius: 10px;
            background: rgba(12, 28, 62, 0.92);
            border: 1px solid rgba(56, 189, 248, 0.35);
            text-align: center;
            display: flex;
            flex-direction: column;
            align-items: center;
            justify-content: center;
            margin-bottom: 12px;
            position: relative;
        }

        .track-node-col:hover .node-reward-box {
            border-color: #00f0ff;
        }

        .node-reward-box.freigeschaltet {
            border-color: rgba(16, 185, 129, 0.6);
            background: rgba(8, 32, 45, 0.9);
        }

        .node-reward-box.erreicht {
            border-color: #fbbf24;
            background: rgba(35, 28, 12, 0.95);
        }

        .reward-icon-wrap {
            font-size: 20px;
            margin-bottom: 4px;
            display: grid;
            place-items: center;
        }

        .reward-mini-title {
            font-size: 11px;
            font-weight: 800;
            color: #ffffff;
            margin-bottom: 2px;
            white-space: nowrap;
            overflow: hidden;
            text-overflow: ellipsis;
            max-width: 105px;
        }

        .reward-mini-val {
            font-size: 10px;
            color: #7dd3fc;
            white-space: nowrap;
            overflow: hidden;
            text-overflow: ellipsis;
            max-width: 105px;
        }

        .reward-status-tag {
            font-size: 9px;
            font-weight: 800;
            letter-spacing: 0.06em;
            padding: 2px 6px;
            border-radius: 4px;
            text-transform: uppercase;
            margin-top: 5px;
        }

        .tag-freigeschaltet {
            background: rgba(16, 185, 129, 0.25);
            color: #34d399;
            border: 1px solid rgba(16, 185, 129, 0.5);
        }

        .tag-erreicht {
            background: rgba(245, 158, 11, 0.25);
            color: #fbbf24;
            border: 1px solid rgba(245, 158, 11, 0.65);
        }

        .tag-gesperrt {
            background: rgba(30, 41, 59, 0.55);
            color: #64748b;
            border: 1px solid rgba(51, 65, 85, 0.4);
        }

        .node-stem {
            width: 2px;
            height: 12px;
            background: rgba(56, 189, 248, 0.45);
            margin-bottom: 2px;
        }

        .track-node-circle {
            width: 38px;
            height: 38px;
            border-radius: 50%;
            display: grid;
            place-items: center;
            font-size: 13px;
            font-weight: 800;
            position: relative;
            z-index: 4;
        }

        .node-state-completed {
            background: #061e38;
            border: 2px solid #00f0ff;
            color: #00f0ff;
        }

        .node-state-current {
            background: #7c3aed;
            border: 3px solid #00ffcc;
            color: #ffffff;
            box-shadow: 0 0 12px rgba(0, 255, 204, 0.6);
        }

        .node-state-locked {
            background: #0b1324;
            border: 2px solid #233454;
            color: #475569;
        }

        .node-level-label {
            margin-top: 8px;
            font-size: 11px;
            font-weight: 800;
            color: #94a3b8;
            letter-spacing: 0.05em;
        }

        .node-current-tag {
            position: absolute;
            bottom: -22px;
            font-size: 9px;
            font-weight: 900;
            letter-spacing: 0.08em;
            background: #00ffcc;
            color: #022026;
            padding: 2px 6px;
            border-radius: 4px;
            white-space: nowrap;
            box-shadow: 0 0 10px #00ffcc;
        }

        /* Horizontale Level- & Fortschrittsleiste */
        .progress-modal-backdrop {
            position: fixed;
            inset: 0;
            z-index: 100;
            background: rgba(2, 6, 20, 0.88);
            backdrop-filter: blur(14px);
            display: grid;
            place-items: center;
            padding: 16px;
            box-sizing: border-box;
            opacity: 0;
            pointer-events: none;
            transition: opacity 0.22s ease;
        }

        .progress-modal-backdrop.active {
            opacity: 1;
            pointer-events: auto;
        }

        .progress-modal-window {
            width: min(640px, 94vw);
            max-height: 88vh;
            overflow-y: auto;
            background: radial-gradient(ellipse at 50% 0%, #0d224d 0%, #060e24 70%, #030612 100%);
            border: 1px solid rgba(0, 240, 255, 0.65);
            border-radius: 18px;
            padding: 24px;
            box-sizing: border-box;
            box-shadow: 0 0 50px rgba(0, 240, 255, 0.35), inset 0 0 30px rgba(12, 45, 95, 0.4);
            position: relative;
            transform: scale(0.92);
            transition: transform 0.24s cubic-bezier(0.18, 0.89, 0.32, 1.15);
        }

        .progress-modal-backdrop.active .progress-modal-window {
            transform: scale(1);
        }

        .progress-modal-close-btn {
            position: absolute;
            top: 16px;
            right: 16px;
            width: 34px !important;
            height: 34px !important;
            min-height: 34px !important;
            padding: 0 !important;
            margin: 0 !important;
            display: grid !important;
            place-items: center !important;
            background: rgba(15, 30, 60, 0.85) !important;
            border: 1px solid rgba(56, 189, 248, 0.45) !important;
            border-radius: 50% !important;
            color: #e0f2fe !important;
            font-size: 16px !important;
            cursor: pointer !important;
            transition: all 0.15s ease !important;
            z-index: 10;
        }

        .progress-modal-close-btn:hover {
            background: #e11d48 !important;
            border-color: #fda4af !important;
            transform: rotate(90deg) !important;
        }

        .modal-spec-block {
            background: rgba(8, 20, 48, 0.7);
            border: 1px solid rgba(56, 189, 248, 0.25);
            border-radius: 10px;
            padding: 14px;
            margin-bottom: 12px;
        }

        .modal-spec-title {
            font-size: 11px;
            font-weight: 800;
            color: #38bdf8;
            letter-spacing: 0.1em;
            text-transform: uppercase;
            margin-bottom: 6px;
        }

        .modal-spec-content {
            font-size: 13px;
            color: #e2f1ff;
            line-height: 1.5;
            margin: 0;
        }

        @media (max-width: 768px) {
            .progress-header {
                padding: 14px 16px;
            }
            .progress-track-section {
                padding: 16px 14px;
            }
        }
    `;

    document.head.appendChild(stylesheet);

    /* ==========================================================================
       ZENTRALE KONFIGURATIONSDATEN: LEVEL & BELOHNUNGEN (40 LEVEL BATTLE PASS)
       ========================================================================== */
    const PROGRESS_REWARDS = [
        { id: "lvl-1", level: 1, title: "Standard-Rakete", type: "skin", icon: "🚀", color: "#42dfff", summary: "Standard-Rakete freigeschaltet", coins: 0, dust: 0, skinId: "default", description: "Deine Grundausstattung für den Weltraumeinsatz. Verlässliche Lasertechnologie und reaktionsschnelle Steuerung." },
        { id: "lvl-2", level: 2, title: "Münz-Bonus", type: "coins", icon: "🪙", color: "#ffd700", summary: "+10 Münzen", coins: 10, dust: 0, description: "Erste Missionsbelohnung der Flottenleitung." },
        { id: "lvl-3", level: 3, title: "Asteroidenstaub", type: "dust", icon: "✨", color: "#5ce1ff", summary: "+5 Asteroidenstaub", coins: 0, dust: 5, description: "Mineralische Ablagerungen zur Kalibrierung und Aufrüstung." },
        { id: "lvl-4", level: 4, title: "Flotten-Erfahrung", type: "xp", icon: "⭐", color: "#a855f7", summary: "+15 XP", xp: 15, coins: 0, dust: 0, description: "Direkte Erfahrungspunkte zur Beschleunigung deines Rangs." },
        { id: "lvl-5", level: 5, title: "Solar-Skin", type: "skin", icon: "☀️", color: "#ffb347", summary: "Solar-Skin freigeschaltet", coins: 0, dust: 0, skinId: "solar", description: "Schaltet den Solar-Skin frei: 30% schnellere Waffenaufladung und solare Photonen-Aura." },
        { id: "lvl-6", level: 6, title: "Gepanzertes UFO", type: "ufo", icon: "🛸", color: "#ffad42", summary: "Gepanzertes UFO freigeschaltet", coins: 0, dust: 0, ufoUnlock: "armored", description: "Schaltet das Gepanzerte UFO frei. Erscheint ab sofort im Gefecht." },
        { id: "lvl-7", level: 7, title: "Münz-Vorrat", type: "coins", icon: "🪙", color: "#ffd700", summary: "+10 Münzen", coins: 10, dust: 0, description: "Wertvolle Credits für Upgrades und Ausrüstung." },
        { id: "lvl-8", level: 8, title: "Notfall-Schockwelle", type: "ability", icon: "💫", color: "#38bdf8", summary: "+1 Schockwellen-Ladung", coins: 0, dust: 0, shockwaves: 1, description: "Eine zusätzliche Schockwellen-Ladung für dein Magazin." },
        { id: "lvl-9", level: 9, title: "Asteroidenstaub", type: "dust", icon: "✨", color: "#5ce1ff", summary: "+5 Asteroidenstaub", coins: 0, dust: 5, description: "Feinster Asteroidenstaub aus dem Asteroidengürtel." },
        { id: "lvl-10", level: 10, title: "Plasma-Skin", type: "skin", icon: "⚡", color: "#00ffff", summary: "Plasma-Skin freigeschaltet", coins: 0, dust: 0, skinId: "plasma", description: "Schaltet den Plasma-Skin frei: Schüsse springen als Kettenblitze auf Begleitfeinde über." },
        { id: "lvl-11", level: 11, title: "Münz-Prämie", type: "coins", icon: "🪙", color: "#ffd700", summary: "+15 Münzen", coins: 15, dust: 0, description: "Belohnung für herausragenden Einsatz im Orbit." },
        { id: "lvl-12", level: 12, title: "Kamikaze-UFO", type: "ufo", icon: "💥", color: "#ff6622", summary: "Kamikaze-UFO freigeschaltet", coins: 0, dust: 0, ufoUnlock: "kamikaze", description: "Schaltet das Kamikaze-UFO frei. Diese schnellen Drohnen steuern direkt auf dich zu!" },
        { id: "lvl-13", level: 13, title: "Asteroidenstaub", type: "dust", icon: "✨", color: "#5ce1ff", summary: "+5 Asteroidenstaub", coins: 0, dust: 5, description: "Mineralstaub zur Schiffsverstärkung." },
        { id: "lvl-14", level: 14, title: "Notfall-Schockwelle", type: "ability", icon: "💫", color: "#38bdf8", summary: "+1 Schockwellen-Ladung", coins: 0, dust: 0, shockwaves: 1, description: "Eine zusätzliche Schockwellen-Ladung für kritische Situationen." },
        { id: "lvl-15", level: 15, title: "Schnelles UFO", type: "ufo", icon: "⚡", color: "#7dffcf", summary: "Schnelles UFO freigeschaltet", coins: 0, dust: 0, ufoUnlock: "scout", description: "Schaltet das Schnelle Scout-UFO frei. Wendig und schwer zu treffen!" },
        { id: "lvl-16", level: 16, title: "Zweites Leben", type: "life", icon: "❤️", color: "#ef4444", summary: "Dauerhaft max. 2 Leben", coins: 0, dust: 0, lifeUpgrade: 2, description: "Meilenstein! Erhöht deine maximalen Leben im Spiel dauerhaft auf 2!" },
        { id: "lvl-17", level: 17, title: "Staub-Depot", type: "dust", icon: "✨", color: "#5ce1ff", summary: "+10 Asteroidenstaub", coins: 0, dust: 10, description: "Reichhaltiger Asteroidenstaub für deine Werkstatt." },
        { id: "lvl-18", level: 18, title: "Münz-Zuschuss", type: "coins", icon: "🪙", color: "#ffd700", summary: "+15 Münzen", coins: 15, dust: 0, description: "Flottensold für deine Erfolge." },
        { id: "lvl-19", level: 19, title: "Notfall-Schockwelle", type: "ability", icon: "💫", color: "#38bdf8", summary: "+1 Schockwellen-Ladung", coins: 0, dust: 0, shockwaves: 1, description: "Eine zusätzliche Schockwellen-Ladung." },
        { id: "lvl-20", level: 20, title: "Shadow-Skin & Energieschuss+", type: "skin", icon: "🔮", color: "#b47aff", summary: "Shadow-Skin + 2× Aufladung & Energieschuss", coins: 0, dust: 0, skinId: "shadow", chargedUnlock: true, description: "Schaltet den Shadow-Skin sowie den aufladbaren Energieschuss frei und verdoppelt dauerhaft die Ladegeschwindigkeit des Energieschusses!" },
        { id: "lvl-21", level: 21, title: "Stealth-UFO", type: "ufo", icon: "👻", color: "#b060ff", summary: "Stealth-UFO freigeschaltet", coins: 0, dust: 0, ufoUnlock: "stealth", description: "Schaltet das Stealth-UFO frei. Es kann sich vorübergehend unsichtbar tarnen!" },
        { id: "lvl-22", level: 22, title: "Asteroidenstaub", type: "dust", icon: "✨", color: "#5ce1ff", summary: "+5 Asteroidenstaub", coins: 0, dust: 5, description: "Kristalline Staubpartikel." },
        { id: "lvl-23", level: 23, title: "Schockwellen-Kapazität", type: "capacity", icon: "📦", color: "#38bdf8", summary: "Schockwellen-Kapazität auf 10", coins: 0, dust: 0, shockwaveCap: 10, description: "Dauerhaftes Upgrade: Erhöht deine maximale Schockwellen-Kapazität von 5 auf 10 Ladungen!" },
        { id: "lvl-24", level: 24, title: "Elite-UFO", type: "ufo", icon: "👑", color: "#ff4b9a", summary: "Elite-UFO freigeschaltet", coins: 0, dust: 0, ufoUnlock: "heavy", description: "Schaltet das schwere Elite-UFO frei. Extrem widerstandsfähig mit hoher Belohnung!" },
        { id: "lvl-25", level: 25, title: "Münz-Schatz", type: "coins", icon: "🪙", color: "#ffd700", summary: "+20 Münzen", coins: 20, dust: 0, description: "Große Belohnung für erfahrene Piloten." },
        { id: "lvl-26", level: 26, title: "Asteroidenstaub", type: "dust", icon: "✨", color: "#5ce1ff", summary: "+10 Asteroidenstaub", coins: 0, dust: 10, description: "Konzentrierter Tiefenstaub." },
        { id: "lvl-27", level: 27, title: "Notfall-Schockwelle", type: "ability", icon: "💫", color: "#38bdf8", summary: "+1 Schockwellen-Ladung", coins: 0, dust: 0, shockwaves: 1, description: "Eine zusätzliche Schockwellen-Ladung." },
        { id: "lvl-28", level: 28, title: "Elite-Erfahrung", type: "xp", icon: "⭐", color: "#a855f7", summary: "+25 XP", xp: 25, coins: 0, dust: 0, description: "Starker XP-Schub für deinen Rangaufstieg." },
        { id: "lvl-29", level: 29, title: "Flotten-Dividende", type: "coins", icon: "🪙", color: "#ffd700", summary: "+20 Münzen", coins: 20, dust: 0, description: "Auszeichnung für herausragende Abschusszahlen." },
        { id: "lvl-30", level: 30, title: "Ice-Skin", type: "skin", icon: "❄️", color: "#8eeaff", summary: "Ice-Skin freigeschaltet", coins: 0, dust: 0, skinId: "ice", description: "Schaltet den Ice-Skin frei: Löst automatisch eine Frostnova aus, die nahe Feinde drastisch verlangsamt." },
        { id: "lvl-31", level: 31, title: "Münz-Zulage", type: "coins", icon: "🪙", color: "#ffd700", summary: "+15 Münzen", coins: 15, dust: 0, description: "Zusätzliche Mittel für die Flotte." },
        { id: "lvl-32", level: 32, title: "Drittes Leben", type: "life", icon: "💖", color: "#f43f5e", summary: "Dauerhaft max. 3 Leben", coins: 0, dust: 0, lifeUpgrade: 3, description: "Höchste Überlebensstufe! Erhöht deine maximalen Leben im Spiel dauerhaft auf 3!" },
        { id: "lvl-33", level: 33, title: "Staub-Kollektion", type: "dust", icon: "✨", color: "#5ce1ff", summary: "+10 Asteroidenstaub", coins: 0, dust: 10, description: "Wertvolles Baumaterial." },
        { id: "lvl-34", level: 34, title: "Schockwellen-Kapazität", type: "capacity", icon: "📦", color: "#38bdf8", summary: "Schockwellen-Kapazität auf 15", coins: 0, dust: 0, shockwaveCap: 15, description: "Dauerhaftes Upgrade: Erhöht deine maximale Schockwellen-Kapazität von 10 auf 15 Ladungen!" },
        { id: "lvl-35", level: 35, title: "Spektral-UFO", type: "ufo", icon: "🌌", color: "#c49bff", summary: "Spektral-UFO freigeschaltet", coins: 0, dust: 0, ufoUnlock: "spectral", description: "Schaltet die besondere spektrale UFO-Variante frei. Ätherisch und geheimnisvoll!" },
        { id: "lvl-36", level: 36, title: "Münz-Prämie", type: "coins", icon: "🪙", color: "#ffd700", summary: "+25 Münzen", coins: 25, dust: 0, description: "Ehrenbonus der Raumflotte." },
        { id: "lvl-37", level: 37, title: "Reinstaub", type: "dust", icon: "✨", color: "#5ce1ff", summary: "+15 Asteroidenstaub", coins: 0, dust: 15, description: "Höchste Reinheitsstufe für maximale Upgrades." },
        { id: "lvl-38", level: 38, title: "Schockwellen-Kapazität", type: "capacity", icon: "📦", color: "#38bdf8", summary: "Schockwellen-Kapazität auf 20", coins: 0, dust: 0, shockwaveCap: 20, description: "Ultimatives Kapazitäts-Upgrade: Erhöht deine Schockwellen-Kapazität dauerhaft auf 20 Ladungen!" },
        { id: "lvl-39", level: 39, title: "Apex-Sold", type: "coins", icon: "🪙", color: "#ffd700", summary: "+30 Münzen", coins: 30, dust: 0, description: "Höchste Belohnungsstufe vor der Meisterschaft." },
        { id: "lvl-40", level: 40, title: "Magma-Skin", type: "skin", icon: "🔥", color: "#ff5722", summary: "Magma-Skin freigeschaltet", coins: 0, dust: 0, skinId: "magma", description: "Meilenstein Level 40! Glühende Sternenkern-Thermik. Jeder zerstörte Feind detoniert in einer 115px Flächenexplosion!" }
    ];

    window.PixelWolfProgressConfig = {
        REWARDS: PROGRESS_REWARDS,
        MAX_LEVEL: 40,

        getReward(idOrLevel) {
            if (typeof idOrLevel === "number") {
                return PROGRESS_REWARDS.find(r => r.level === idOrLevel) || null;
            }
            return PROGRESS_REWARDS.find(r => r.id === String(idOrLevel)) ||
                   PROGRESS_REWARDS.find(r => `lvl-${r.level}` === String(idOrLevel)) || null;
        },

        getStatus(reward, currentLevel, claimedList = [], unlockedSkins = []) {
            if (!reward) return "GESPERRT";
            if (reward.ufoUnlock) {
                return currentLevel >= reward.level ? "FREIGESCHALTET" : "GESPERRT";
            }
            if (reward.skinId) {
                if (unlockedSkins.includes(reward.skinId)) return "FREIGESCHALTET";
                if (currentLevel >= reward.level) {
                    return claimedList.includes(reward.id) ? "FREIGESCHALTET" : "ERREICHT";
                }
                return "GESPERRT";
            }
            if (currentLevel >= reward.level) {
                return claimedList.includes(reward.id) ? "FREIGESCHALTET" : "ERREICHT";
            }
            return "GESPERRT";
        }
    };

    class GameUI {
        constructor(actions) {
            this.actions = actions;

            this.overlay = document.createElement("section");
            this.overlay.id = "pixelwolf-overlay";
            this.overlay.setAttribute("aria-live", "polite");

            document.body.appendChild(this.overlay);

            this.toast = document.createElement("div");
            this.toast.id = "pixelwolf-toast";

            document.body.appendChild(this.toast);

            this.toastTimer = null;

            this.touch = document.createElement("div");
            this.touch.id = "pixelwolf-touch";

            this.touch.innerHTML = `
                <div class="cluster" aria-label="Bewegung">
                    <button class="up" data-action="up"
                        aria-label="Nach oben">▲</button>

                    <button class="left" data-action="left"
                        aria-label="Nach links">◀</button>

                    <button class="down" data-action="down"
                        aria-label="Nach unten">▼</button>

                    <button class="right" data-action="right"
                        aria-label="Nach rechts">▶</button>
                </div>

                <div class="actions">
                    <button data-action="shockwave"
                        aria-label="Schockwelle">💥</button>

                    <button data-action="fire"
                        aria-label="Feuern">FIRE</button>
                </div>
            `;

            document.body.appendChild(this.touch);

            this.connectTouchButtons();
            this.bindOverlayEvents();

            this.transitioning = false;
            this.transitionTimer = null;
            this._lastProgress = null;

            window.addEventListener("keydown", event => {
                if (event.key === "Escape" && this.isProgressModalOpen()) {
                    this.closeProgressModal();
                }
            });
        }

        bindOverlayEvents() {
            this.overlay.addEventListener("click", event => {
                // Modal Backdrop click (Klick außerhalb des Modal-Fensters)
                if (event.target && event.target.classList && event.target.classList.contains("progress-modal-backdrop")) {
                    this.closeProgressModal();
                    return;
                }

                // Progress Action (open-reward, close-modal, scroll-track-left, scroll-track-right)
                const actionEl = event.target.closest("[data-progress-action]");
                if (actionEl) {
                    this.handleProgressAction(
                        actionEl.dataset.progressAction,
                        actionEl.dataset.targetId
                    );
                    return;
                }

                const button = event.target.closest("button[data-command]");
                if (!button || button.disabled) return;
                if (this.transitioning) return;

                if (this.onCommand) {
                    this.onCommand(
                        button.dataset.command,
                        button.dataset.upgrade
                    );
                }
            });
        }

        handleProgressAction(action, targetId) {
            if (action === "claim-reward") {
                if (this.onCommand) {
                    this.onCommand("claim-level-reward", targetId);
                }
            } else if (action === "open-reward") {
                this.openRewardModal(targetId);
            } else if (action === "close-modal") {
                this.closeProgressModal();
            } else if (action === "scroll-track-left") {
                const scrollEl = this.overlay.querySelector("#progress-track-scroll");
                if (scrollEl) scrollEl.scrollBy({ left: -380, behavior: "smooth" });
            } else if (action === "scroll-track-right") {
                const scrollEl = this.overlay.querySelector("#progress-track-scroll");
                if (scrollEl) scrollEl.scrollBy({ left: 380, behavior: "smooth" });
            }
        }

        closeProgressModal() {
            const backdrop = this.overlay.querySelector("#progress-modal-backdrop");
            if (backdrop) {
                backdrop.classList.remove("active");
            }
        }

        isProgressModalOpen() {
            const backdrop = this.overlay.querySelector("#progress-modal-backdrop");
            return Boolean(backdrop && backdrop.classList.contains("active"));
        }

        openRewardModal(rewardId) {
            const config = window.PixelWolfProgressConfig;
            const reward = config ? config.getReward(rewardId) : null;
            const progress = this._lastProgress || {};
            const currentLevel = Number(progress.level) || 1;
            const currentXP = Number(progress.xpInLevel) || 0;
            const claimedList = Array.isArray(progress.claimedLevelRewards) ? progress.claimedLevelRewards : [];
            const unlockedSkins = Array.isArray(progress.unlockedSkins) ? progress.unlockedSkins : ["default"];

            const modalWindow = this.overlay.querySelector("#progress-modal-window");
            const modalBackdrop = this.overlay.querySelector("#progress-modal-backdrop");
            if (!modalWindow || !modalBackdrop) return;

            if (!reward) {
                const levelNum = parseInt(String(rewardId).replace("lvl-", ""), 10) || 1;
                const isReached = currentLevel >= levelNum;
                modalWindow.innerHTML = `
                    <button class="progress-modal-close-btn" data-progress-action="close-modal" title="Schließen">✕</button>
                    <div style="text-align: center; margin-bottom: 20px;">
                        <div style="font-size: 38px; margin-bottom: 10px;">⭐</div>
                        <span class="progress-station-badge">SEKTOR-ETAPPE // CHECKPOINT</span>
                        <h2 style="color: #ffffff; margin: 10px 0 4px; font-size: 24px;">LEVEL ${levelNum}</h2>
                        <div style="color: #38bdf8; font-size: 13px;">${isReached ? "✓ Dieser Meilenstein wurde bereits erreicht!" : `🔒 Erfordert Spielerlevel ${levelNum}`}</div>
                    </div>
                    <div class="modal-spec-block">
                        <div class="modal-spec-title">FORTSCHRITTS-STATUS</div>
                        <p class="modal-spec-content">
                            Erhalte im Gefecht weitere XP durch das Vernichten von UFOs, Ausweichen und Bestehen von Missionen, um neue Level und wertvolle Ausrüstungs-Belohnungen freizuschalten.
                        </p>
                    </div>
                    <button class="progress-back-btn" data-progress-action="close-modal" style="width: 100% !important; justify-content: center; margin-top: 14px !important;">
                        SCHLIESSEN
                    </button>
                `;
                modalBackdrop.classList.add("active");
                return;
            }

            const status = config.getStatus(reward, currentLevel, claimedList, unlockedSkins);
            const isClaimed = status === "FREIGESCHALTET";
            const isReached = status === "ERREICHT";

            let statusPillHtml = "";
            let actionBtnHtml = "";

            if (isClaimed) {
                statusPillHtml = `<span class="reward-status-tag tag-freigeschaltet" style="font-size: 11px; padding: 4px 12px;">✓ FREIGESCHALTET &amp; AKTIV</span>`;
                actionBtnHtml = `
                    <button class="modal-action-btn" disabled style="width: 100%; min-height: 48px; background: rgba(16, 185, 129, 0.2); border: 1px solid #10b981; color: #34d399; font-weight: 800; border-radius: 8px;">
                        ✓ BELOHNUNG BEREITS EINGELÖST &amp; AKTIV
                    </button>
                `;
            } else if (isReached) {
                statusPillHtml = `<span class="reward-status-tag tag-erreicht" style="font-size: 11px; padding: 4px 12px;">✦ ERREICHT · BEREIT ZUM ABHOLEN</span>`;
                actionBtnHtml = `
                    <button class="btn-primary" data-command="claim-level-reward" data-upgrade="${reward.id}" style="width: 100%; min-height: 52px; font-size: 16px; font-weight: 900; letter-spacing: 0.1em; background: linear-gradient(110deg, #f59e0b, #fbbf24, #f59e0b); border-color: #fde68a; color: #1e1b4b; box-shadow: 0 0 25px rgba(245, 158, 11, 0.6); cursor: pointer;">
                        ✦ BELOHNUNG JETZT ABHOLEN
                    </button>
                `;
            } else {
                const xpRemaining = Math.max(0, (reward.level - currentLevel) * 100 - currentXP);
                statusPillHtml = `<span class="reward-status-tag tag-gesperrt" style="font-size: 11px; padding: 4px 12px;">🔒 GESPERRT · BENÖTIGT LEVEL ${reward.level}</span>`;
                actionBtnHtml = `
                    <button class="modal-action-btn" disabled style="width: 100%; min-height: 48px; background: rgba(30, 41, 59, 0.6); border: 1px solid #475569; color: #94a3b8; font-weight: 700; border-radius: 8px;">
                        🔒 GESPERRT (NOCH ${xpRemaining} XP BENÖTIGT)
                    </button>
                `;
            }

            const valuePills = [];
            if (reward.coins) valuePills.push(`<span class="progress-stat-chip" style="font-size: 12px; padding: 5px 12px;">🪙 +${reward.coins} Münzen</span>`);
            if (reward.dust) valuePills.push(`<span class="progress-stat-chip" style="font-size: 12px; padding: 5px 12px;">🪐 +${reward.dust} Asteroidenstaub</span>`);
            if (reward.xp) valuePills.push(`<span class="progress-stat-chip" style="font-size: 12px; padding: 5px 12px; color: #c084fc;">⭐ +${reward.xp} XP</span>`);
            if (reward.shockwaves) valuePills.push(`<span class="progress-stat-chip" style="font-size: 12px; padding: 5px 12px;">💫 +${reward.shockwaves} Schockwellen-Ladung</span>`);
            if (reward.shockwaveCap) valuePills.push(`<span class="progress-stat-chip" style="font-size: 12px; padding: 5px 12px; color: #38bdf8;">📦 Kapazität: ${reward.shockwaveCap} Ladungen</span>`);
            if (reward.lifeUpgrade) valuePills.push(`<span class="progress-stat-chip" style="font-size: 12px; padding: 5px 12px; color: #f43f5e;">❤️ Dauerhaft ${reward.lifeUpgrade} Leben</span>`);
            if (reward.ufoUnlock) valuePills.push(`<span class="progress-stat-chip" style="font-size: 12px; padding: 5px 12px; color: #fbbf24;">🛸 UFO-Freischaltung</span>`);
            if (reward.skinId) valuePills.push(`<span class="progress-stat-chip" style="font-size: 12px; padding: 5px 12px; color: ${reward.color};">🚀 Skin: ${reward.skinId.toUpperCase()}</span>`);

            modalWindow.innerHTML = `
                <button class="progress-modal-close-btn" data-progress-action="close-modal" title="Schließen">✕</button>
                <div style="text-align: center; margin-bottom: 20px;">
                    <div style="width: 70px; height: 70px; margin: 0 auto 14px; border-radius: 50%; display: grid; place-items: center; font-size: 34px; background: radial-gradient(circle, ${reward.color}44 0%, rgba(0,0,0,0.6) 80%); border: 2px solid ${reward.color}; box-shadow: 0 0 25px ${reward.color};">
                        ${reward.icon}
                    </div>
                    <div style="display: flex; justify-content: center; gap: 8px; margin-bottom: 8px; flex-wrap: wrap;">
                        <span class="progress-station-badge">LEVEL ${reward.level} BELOHNUNG</span>
                        ${statusPillHtml}
                    </div>
                    <h2 style="color: #ffffff; margin: 6px 0 4px; font-size: 26px; font-weight: 900; letter-spacing: 0.05em;">${reward.title}</h2>
                    <div style="color: ${reward.color}; font-size: 14px; font-weight: 700;">${reward.summary}</div>
                </div>

                <div class="modal-spec-block">
                    <div class="modal-spec-title">BESCHREIBUNG &amp; EFFEKT</div>
                    <p class="modal-spec-content">${reward.description}</p>
                </div>

                ${valuePills.length > 0 ? `
                    <div class="modal-spec-block">
                        <div class="modal-spec-title">ENTHALTENE RESSOURCEN</div>
                        <div style="display: flex; flex-wrap: wrap; gap: 8px; margin-top: 6px;">
                            ${valuePills.join("")}
                        </div>
                    </div>
                ` : ""}

                <div style="margin-top: 22px;">
                    ${actionBtnHtml}
                </div>
            `;

            modalBackdrop.classList.add("active");
        }

        /**
         * Führt einen eleganten Zoom-In/Out-Wechsel zwischen verschiedenen Menüs durch.
         */
        transitionTo(renderFn) {
            if (this.transitionTimer) {
                clearTimeout(this.transitionTimer);
                this.transitionTimer = null;
            }

            const currentPanel = this.overlay.querySelector(".pixelwolf-panel");
            const isReducedMotion = window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches;

            if (this.overlay.hidden || !currentPanel || isReducedMotion) {
                this.transitioning = false;
                this.overlay.hidden = false;
                renderFn();
                const newPanel = this.overlay.querySelector(".pixelwolf-panel");
                if (newPanel) {
                    newPanel.classList.remove("panel-entering", "panel-leaving");
                    newPanel.classList.add("panel-active");
                }
                return;
            }

            this.transitioning = true;
            currentPanel.classList.remove("panel-active", "panel-entering");
            currentPanel.classList.add("panel-leaving");

            this.transitionTimer = setTimeout(() => {
                this.transitionTimer = null;
                renderFn();

                const newPanel = this.overlay.querySelector(".pixelwolf-panel");
                if (newPanel) {
                    newPanel.classList.remove("panel-leaving", "panel-active");
                    newPanel.classList.add("panel-entering");

                    // Forciere Reflow für saubere Transition
                    void newPanel.offsetWidth;

                    requestAnimationFrame(() => {
                        newPanel.classList.remove("panel-entering");
                        newPanel.classList.add("panel-active");
                    });
                }

                this.transitioning = false;
            }, 200);
        }connectTouchButtons() {
            this.touch.querySelectorAll(
                "button[data-action]"
            ).forEach(button => {

                const action = button.dataset.action;

                const start = event => {
                    event.preventDefault();
                    this.actions.set(action, true);
                };

                const end = event => {
                    event.preventDefault();
                    this.actions.set(action, false);
                };

                button.addEventListener("pointerdown", start);
                button.addEventListener("pointerup", end);
                button.addEventListener("pointercancel", end);
                button.addEventListener("pointerleave", end);
            });
        }

_hasUnclaimedMission() {
    try {
        const missionState = JSON.parse(
            localStorage.getItem("pixelwolfMissions") || "null"
        );

        return Array.isArray(missionState?.active) &&
            missionState.active.some(mission =>
                mission.completed && !mission.rewarded
            );

    } catch (error) {
        console.warn("Missions-Benachrichtigung konnte nicht geladen werden.", error);
        return false;
    }
}

        showMainMenu(progress) {
            this.touch.classList.remove("active");
            const missionNotification = this._hasUnclaimedMission()
    ? '<span class="mission-notice-dot" aria-label="Neue Belohnung"></span>'
    : '';
            const activeAccount = window.PixelWolfAccounts ? window.PixelWolfAccounts.getActiveAccount() : null;
            const accountLabel = activeAccount ? `👤 ${activeAccount.username}` : "👤 ACCOUNT / ANMELDEN";

            this.transitionTo(() => {
                this.overlay.hidden = false;
                this.overlay.innerHTML = `
                    <div style="position:fixed; top:14px; left:14px; display:flex; gap:8px; z-index:50;">
                        <button data-command="leaderboard" title="Bestenliste"
                            style="width:38px; height:38px; min-height:38px; padding:0; margin:0; border-radius:8px; display:flex; align-items:center; justify-content:center; font-size:17px; background:linear-gradient(145deg,#0d254a,#06132b); border:1px solid #38bdf8; box-shadow:0 2px 10px rgba(56,189,248,0.25);">
                            🏆
                        </button>
                        <button data-command="account" title="${activeAccount ? `Account: ${activeAccount.username}` : 'Account / Anmelden'}"
                            style="width:38px; height:38px; min-height:38px; padding:0; margin:0; border-radius:8px; display:flex; align-items:center; justify-content:center; font-size:17px; background:linear-gradient(145deg,#0d254a,#06132b); border:1px solid ${activeAccount ? '#00ff88' : '#38bdf8'}; box-shadow:0 2px 10px rgba(56,189,248,0.25);">
                            👤
                        </button>
                    </div>
                    <div class="pixelwolf-panel" data-view="menu">
                        <h1>Space Dodge</h1>
                        <h2>PixelWolf</h2>

                        <div class="menu-stats">
                            <span class="menu-stat-pill">🪙 ${progress.coins} Münzen</span>
                            <span class="menu-stat-pill">✨ ${progress.asteroidDust} Staub</span>
                            <span class="menu-stat-pill">🏆 Rekord: ${progress.highscore}</span>
                            <span class="menu-stat-pill">⭐ Level ${progress.level} (${progress.xpInLevel}/100 XP)</span>
                        </div>

                        <p>
                            Verteidige dein Schiff, sammle Münzen und verbessere deine Ausrüstung.
                        </p>

                        <button class="btn-primary" data-command="play">
                            ▶ SPIELEN
                        </button>

                        <div class="menu-grid">
                            <button data-command="shop">
                                🛒 SHOP · ${progress.coins} 🪙
                            </button>

                            <button data-command="upgrades">
                                ⬆ UPGRADES
                            </button>

                            <button data-command="missions" style="position:relative;">
                              🎯 MISSIONEN
                              ${missionNotification}
                            </button>

                            <button data-command="settings">
                                ⚙ STEUERUNG
                            </button>
                            <button data-command="progress"
    style="grid-column:1 / -1; border-color:#b47aff;
    background:linear-gradient(110deg,#38216d,#7544b8,#38216d);">
    ✦ FORTSCHRITT & BELOHNUNGEN
</button>
                        </div>
                    </div>
                `;
            });
        }

        showAccountModal(onAccountChanged) {
            this.touch.classList.remove("active");
            const mgr = window.PixelWolfAccounts;
            if (!mgr) return;

            const active = mgr.getActiveAccount();
            const accounts = mgr.listAccounts();

            const accountChips = accounts.map(a => `
                <button type="button" class="acc-switch-chip" data-acc-name="${a.username}"
                    style="padding:6px 12px; font-size:12px; border-radius:999px; ${active && active.id === a.id ? 'border-color:#00ff88; color:#00ff88;' : ''}">
                    👤 ${a.username}${active && active.id === a.id ? ' (Aktiv)' : ''}
                </button>
            `).join("");

            this.transitionTo(() => {
                this.overlay.hidden = false;
                this.overlay.innerHTML = `
                    <div class="pixelwolf-panel" data-view="account" style="max-width:460px;">
                        <h1>Piloten-Account</h1>
                        <p style="margin-bottom:12px;">
                            ${active
                                ? `Angemeldet als <strong style="color:#00ff88;">${active.username}</strong>`
                                : "Kein Account aktiv. Melde dich an oder erstelle einen lokalen Account."}
                        </p>

                        ${accounts.length > 0 ? `
                            <div style="margin-bottom:14px;">
                                <div style="font-size:12px; color:#9ec9ff; margin-bottom:6px;">Vorhandene Accounts (klicken zum Ausfüllen):</div>
                                <div style="display:flex; flex-wrap:wrap; gap:6px; justify-content:center;">
                                    ${accountChips}
                                </div>
                            </div>
                        ` : ""}

                        <div style="display:flex; flex-direction:column; gap:10px; margin-bottom:12px;">
                            <input type="text" id="acc-username" maxlength="20" placeholder="Accountname (2–20 Zeichen)"
                                style="padding:10px 12px; border-radius:8px; border:1px solid #3c6ea8; background:#091326; color:#fff; font-size:14px;" />
                            <input type="password" id="acc-password" maxlength="64" placeholder="Passwort (min. 3 Zeichen)"
                                style="padding:10px 12px; border-radius:8px; border:1px solid #3c6ea8; background:#091326; color:#fff; font-size:14px;" />
                        </div>

                        <div id="acc-feedback" style="min-height:18px; font-size:13px; color:#ff7b7b; margin-bottom:10px;"></div>

                        <div class="menu-grid" style="margin-bottom:10px;">
                            <button type="button" id="acc-login-btn" class="btn-primary">🔓 ANMELDEN</button>
                            <button type="button" id="acc-register-btn">✨ NEU ERSTELLEN</button>
                        </div>

                        ${active ? `
                            <button type="button" id="acc-logout-btn" style="width:100%; margin-bottom:10px; border-color:#ff7b7b; color:#ffb3b3;">
                                🚪 ABMELDEN
                            </button>
                        ` : ""}

                        <button type="button" data-command="menu" style="width:100%;">
                            ◀ ZURÜCK ZUM HAUPTMENÜ
                        </button>
                    </div>
                `;

                const nameInput = this.overlay.querySelector("#acc-username");
                const passInput = this.overlay.querySelector("#acc-password");
                const feedback = this.overlay.querySelector("#acc-feedback");

                this.overlay.querySelectorAll(".acc-switch-chip").forEach(btn => {
                    btn.addEventListener("click", () => {
                        nameInput.value = btn.dataset.accName || "";
                        passInput.focus();
                    });
                });

                const loginBtn = this.overlay.querySelector("#acc-login-btn");
                if (loginBtn) {
                    loginBtn.addEventListener("click", async () => {
                        const res = await mgr.login(nameInput.value, passInput.value);
                        if (!res.ok) {
                            feedback.style.color = "#ff7b7b";
                            feedback.textContent = res.error;
                            return;
                        }
                        this.notify(`Willkommen zurück, ${res.account.username}!`);
                        if (onAccountChanged) onAccountChanged();
                    });
                }

                const regBtn = this.overlay.querySelector("#acc-register-btn");
                if (regBtn) {
                    regBtn.addEventListener("click", async () => {
                        const res = await mgr.register(nameInput.value, passInput.value);
                        if (!res.ok) {
                            feedback.style.color = "#ff7b7b";
                            feedback.textContent = res.error;
                            return;
                        }
                        this.notify(res.migrated
                            ? `Account ${res.account.username} erstellt & Spielstand übernommen!`
                            : `Account ${res.account.username} erstellt!`);
                        if (onAccountChanged) onAccountChanged();
                    });
                }

                const logoutBtn = this.overlay.querySelector("#acc-logout-btn");
                if (logoutBtn) {
                    logoutBtn.addEventListener("click", () => {
                        mgr.logout();
                        this.notify("Abgemeldet.");
                        if (onAccountChanged) onAccountChanged();
                    });
                }
            });
        }

showProgressCenter(progress, preservePosition = false) {
    const prevTrack = preservePosition ? this.overlay.querySelector(".progress-track-scroll") : null;
    const prevPanel = preservePosition ? (this.overlay.querySelector(".progress-center-panel") || this.overlay.querySelector(".pixelwolf-panel")) : null;
    const savedScrollLeft = prevTrack ? prevTrack.scrollLeft : 0;
    const savedScrollTop = prevPanel ? prevPanel.scrollTop : 0;
    const savedOverlayScrollTop = preservePosition ? (this.overlay.scrollTop || 0) : 0;
    this.touch.classList.remove("active");
    this._lastProgress = progress;

    const config = window.PixelWolfProgressConfig;
    const currentLevel = Number(progress.level) || 1;
    const currentXP = Math.max(0, Math.min(100, Number(progress.xpInLevel) || 0));
    const totalXP = Number(progress.totalXP) || ((currentLevel - 1) * 100 + currentXP);
    const coins = progress.coins || 0;
    const asteroidDust = progress.asteroidDust || 0;
    const claimedList = Array.isArray(progress.claimedLevelRewards) ? progress.claimedLevelRewards : [];
    const unlockedSkins = Array.isArray(progress.unlockedSkins) ? progress.unlockedSkins : ["default"];
    const maxLevel = config ? config.MAX_LEVEL : 50;

    // Track connecting line math
    // 50 nodes, each 135px wide. Distance from center of Node 1 to center of Node 50 = (50 - 1) * 135 = 6615px
    const totalTrackDistancePx = (maxLevel - 1) * 135;
    const filledDistancePx = currentLevel >= maxLevel 
        ? totalTrackDistancePx 
        : Math.max(0, Math.min(totalTrackDistancePx, Math.round(((currentLevel - 1) + (currentXP / 100)) * 135)));

    // Generate Nodes
    const nodesHtml = [];
    for (let l = 1; l <= maxLevel; l++) {
        const isCurrent = (l === currentLevel);
        const isCompleted = (l < currentLevel);

        const reward = config ? config.getReward(l) : null;
        let rewardBoxHtml = "";

        if (reward) {
            const status = config ? config.getStatus(reward, currentLevel, claimedList, unlockedSkins) : "GESPERRT";
            const statusClass = status.toLowerCase();
            const statusLabel = status === "FREIGESCHALTET" ? "✓ FREI" : status === "ERREICHT" ? "✦ ABHOLEN" : `🔒 LVL ${l}`;

            rewardBoxHtml = `
                <div class="node-reward-box ${statusClass}" style="--reward-color: ${reward.color};">
                    <div class="reward-icon-wrap" style="color: ${reward.color}; text-shadow: 0 0 10px ${reward.color};">
                        ${reward.icon}
                    </div>
                    <div class="reward-mini-title" title="${reward.title}">${reward.title}</div>
                    <div class="reward-mini-val" title="${reward.summary}">${reward.summary}</div>
                    <span class="reward-status-tag tag-${statusClass}">${statusLabel}</span>
                </div>
                <div class="node-stem"></div>
            `;
        } else {
            rewardBoxHtml = `
                <div class="node-reward-box ${isCompleted ? 'freigeschaltet' : isCurrent ? 'erreicht' : ''}" style="--reward-color: #38bdf8;">
                    <div class="reward-icon-wrap" style="color: #38bdf8;">⭐</div>
                    <div class="reward-mini-title">Level ${l}</div>
                    <div class="reward-mini-val">+XP Checkpoint</div>
                    <span class="reward-status-tag ${isCompleted ? 'tag-freigeschaltet' : isCurrent ? 'tag-erreicht' : 'tag-gesperrt'}">
                        ${isCompleted ? '✓ ERREICHT' : isCurrent ? '★ AKTUELL' : '🔒 GESPERRT'}
                    </span>
                </div>
                <div class="node-stem"></div>
            `;
        }

        const circleStateClass = isCurrent ? "node-state-current" : isCompleted ? "node-state-completed" : "node-state-locked";
        const circleContent = isCompleted ? "✓" : l;

        const isClaimable = reward && (config ? config.getStatus(reward, currentLevel, claimedList, unlockedSkins) : "") === "ERREICHT";
        const clickAction = isClaimable ? "claim-reward" : "open-reward";

        nodesHtml.push(`
            <div class="track-node-col" 
                 id="track-node-${l}" 
                 data-progress-action="${clickAction}" 
                 data-target-id="${reward ? reward.id : 'lvl-' + l}"
                 title="${isClaimable ? 'Klicken zum Abholen!' : 'Klicken für Details'}">
                ${rewardBoxHtml}
                <div class="track-node-circle ${circleStateClass}">
                    ${circleContent}
                    ${isCurrent ? '<span class="node-current-tag">DU BIST HIER</span>' : ''}
                </div>
                <div class="node-level-label">LEVEL ${l}</div>
            </div>
        `);
    }

    const existingProgressPanel = preservePosition ? this.overlay.querySelector(".pixelwolf-panel[data-view='progress']") : null;

    if (document.activeElement && this.overlay.contains(document.activeElement)) {
        document.activeElement.blur();
    }

    const renderProgress = () => {
        this.overlay.hidden = false;
        this.overlay.innerHTML = `
            <div class="pixelwolf-panel" data-view="progress">
                <!-- Kosmischer Sternenhintergrund -->
                <div class="progress-cosmic-bg"></div>
                <div class="progress-nebula-glow"></div>

                <!-- Kopfbereich -->
                <header class="progress-header">
                    <div class="progress-top-nav">
                        <button class="progress-back-btn" data-command="menu">
                            ◀ ZURÜCK ZUM HAUPTMENÜ
                        </button>
                        <div class="progress-station-badge">
                            🛰️ FORTSCHRITTSZENTRUM // BATTLE PASS
                        </div>
                    </div>

                    <div class="progress-title-block">
                        <h1 class="progress-main-title">FORTSCHRITTSZENTRUM</h1>
                        <h2 class="progress-sub-title">LEVEL- &amp; BELOHNUNGSÜBERSICHT (40 LEVEL)</h2>
                    </div>

                    <div class="progress-telemetry-row">
                        <span class="progress-stat-chip">⭐ LEVEL ${currentLevel}</span>
                        <span class="progress-stat-chip">✨ ${totalXP} GESAMT-XP</span>
                        <span class="progress-stat-chip">🪙 ${coins} MÜNZEN</span>
                        <span class="progress-stat-chip">🪐 ${asteroidDust} ASTEROIDENSTAUB</span>
                    </div>

                    <div class="progress-xp-card">
                        <div class="progress-xp-head">
                            <div class="progress-xp-level-badge">
                                <span>LEVEL ${currentLevel}</span>
                                ${currentLevel < maxLevel ? `<span style="color: #a855f7;">➜</span><span>LEVEL ${currentLevel + 1}</span>` : `<span style="color: #10b981;">(MAX-LEVEL)</span>`}
                            </div>
                            <div class="progress-xp-counter">${currentLevel >= maxLevel ? 'MAX' : `${currentXP} / 100 XP (${currentXP}%)`}</div>
                        </div>

                        <div class="progress-xp-bar-outer">
                            <div class="progress-xp-bar-fill" style="width: ${currentLevel >= maxLevel ? 100 : currentXP}%;"></div>
                        </div>

                        <div class="progress-xp-foot">
                            <span>Fortschritt zum nächsten Level</span>
                            <span>${currentLevel >= maxLevel ? 'Alle 40 Level erreicht!' : `Noch ${100 - currentXP} XP bis Level ${currentLevel + 1}`}</span>
                        </div>
                    </div>
                </header>

                <!-- Horizontale Level- und Belohnungsstrecke -->
                <section class="progress-track-section">
                    <div class="track-section-header">
                        <h2 class="track-section-title">
                            ✦ BATTLE PASS BELOHNUNGSSTRECKE (LEVEL 1 – ${maxLevel})
                        </h2>
                        <div class="track-controls-cluster">
                            <button class="track-nav-btn" data-progress-action="scroll-track-left" title="Nach links scrollen">◀</button>
                            <button class="track-nav-btn" data-progress-action="scroll-track-right" title="Nach rechts scrollen">▶</button>
                        </div>
                    </div>

                    <div class="progress-track-scroll" id="progress-track-scroll">
                        <div class="progress-track-inner">
                            <div class="track-connecting-line-bg" style="left: 97px; width: ${totalTrackDistancePx}px;"></div>
                            <div class="track-connecting-line-fill" style="left: 97px; width: ${filledDistancePx}px;"></div>
                            ${nodesHtml.join("")}
                        </div>
                    </div>

                    <div style="margin-top: 28px; text-align: center;">
                        <button class="progress-back-btn" data-command="menu" style="padding: 12px 32px !important; font-size: 14px !important;">
                            ◀ ZURÜCK ZUM HAUPTMENÜ
                        </button>
                    </div>
                </section>

                <!-- Detail Modal Backdrop -->
                <div class="progress-modal-backdrop" id="progress-modal-backdrop">
                    <div class="progress-modal-window" id="progress-modal-window">
                        <!-- Dynamischer Modal-Inhalt -->
                    </div>
                </div>
            </div>
        `;

        if (preservePosition) {
            const restoreScroll = () => {
                const newTrack = this.overlay.querySelector(".progress-track-scroll");
                const newPanel = this.overlay.querySelector(".progress-center-panel") || this.overlay.querySelector(".pixelwolf-panel");
                if (newTrack) newTrack.scrollLeft = savedScrollLeft;
                if (newPanel) newPanel.scrollTop = savedScrollTop;
                this.overlay.scrollTop = savedOverlayScrollTop;
            };
            restoreScroll();
            requestAnimationFrame(restoreScroll);
        } else {
            setTimeout(() => {
                const currentEl = this.overlay.querySelector("#track-node-" + currentLevel);
                if (currentEl) {
                    currentEl.scrollIntoView({ behavior: "smooth", inline: "center", block: "nearest" });
                }
            }, 120);
        }
    };

    if (existingProgressPanel && !this.overlay.hidden) {
        renderProgress();
        const newPanel = this.overlay.querySelector(".pixelwolf-panel");
        if (newPanel) newPanel.classList.add("panel-active");
    } else {
        this.transitionTo(renderProgress);
    }
}

        showUpgradeMenu(progress) {
            this.touch.classList.remove("active");
            const cards = progress.upgradeOptions.map(upgrade => {

                const maxed = upgrade.level >= upgrade.maxLevel;
                const affordable = progress.coins >= upgrade.cost;

                const label = maxed
                    ? "✓ MAXIMALE STUFE"
                    : affordable
                        ? `⬆ FÜR ${upgrade.cost} MÜNZEN`
                        : `🔒 NOCH ${upgrade.cost - progress.coins} MÜNZEN`;

                return `
                    <article class="upgrade-card">
                        <h3>
                            ${upgrade.icon}
                            ${upgrade.name}
                            <span style="font-size:13px; color:#55ddff;">(${upgrade.level}/${upgrade.maxLevel})</span>
                        </h3>

                        <p>${upgrade.description}</p>

                        <button
                            data-command="buy-upgrade"
                            data-upgrade="${upgrade.id}"
                            ${maxed || !affordable ? "disabled" : ""}
                        >
                            ${label}
                        </button>
                    </article>
                `;
            }).join("");

            const existingPanel = this.overlay.querySelector(".pixelwolf-panel[data-view='upgrade']");
            if (existingPanel && !this.overlay.hidden) {
                const statPill = existingPanel.querySelector(".menu-stat-pill");
                if (statPill) statPill.textContent = `🪙 ${progress.coins} Münzen verfügbar`;

                const grid = existingPanel.querySelector(".cards-grid");
                if (grid) grid.innerHTML = cards;
                return;
            }

            if (document.activeElement && this.overlay.contains(document.activeElement)) {
                document.activeElement.blur();
            }

            this.transitionTo(() => {
                this.overlay.hidden = false;
                this.overlay.innerHTML = `
                    <div class="pixelwolf-panel" data-view="upgrade">
                        <h1>UPGRADES</h1>
                        <h2>DAUERHAFTE SCHIFFS-VERBESSERUNGEN</h2>

                        <div class="menu-stats">
                            <span class="menu-stat-pill">🪙 ${progress.coins} Münzen verfügbar</span>
                        </div>

                        <p style="font-size: 13px; color: #9fe2ff;">
                            Jede nächste Stufe kostet 20 % mehr (max. 5 Stufen).<br>
                            <em>Tipp: Jeder Raketen-Skin besitzt seine eigenen Schiffs-Upgrades, die separat ausgebaut werden können!</em>
                        </p>

                        <div class="cards-grid">
                            ${cards}
                        </div>

                        <button class="back" data-command="menu">
                            ← ZURÜCK ZUM MENÜ
                        </button>
                    </div>
                `;
            });
        }

        showPause(progress) {
            this.touch.classList.remove("active");
            const missionNotification = this._hasUnclaimedMission()
    ? '<span class="mission-notice-dot" aria-label="Neue Belohnung"></span>'
    : '';
            if (document.activeElement && this.overlay.contains(document.activeElement)) {
                document.activeElement.blur();
            }

            this.transitionTo(() => {
                this.overlay.hidden = false;
                this.overlay.innerHTML = `
                    <div class="pixelwolf-panel" data-view="pause">
                        <h1>PAUSE</h1>
                        <h2>MISSION UNTERBROCHEN</h2>

                        <p class="stat">${progress.score} Punkte</p>

                        <p>
                            Level ${progress.level}
                            · ${progress.xpInLevel} / 100 XP
                        </p>

                        <button data-command="resume">
                            ▶ WEITERSPIELEN
                        </button>

                        <button data-command="restart">
                            ↻ RUNDE NEU STARTEN
                        </button>

                        <button data-command="missions" style="position:relative;">
                          🎯 MISSIONEN ANZEIGEN
                          ${missionNotification}
                        </button>

                        <button class="back" data-command="menu">
                            ⌂ ZUR LOBBY
                        </button>
                    </div>
                `;
            });
        }

        showGameOver(progress, onSubmitName = null) {
            this.touch.classList.remove("active");
            if (document.activeElement && this.overlay.contains(document.activeElement)) {
                document.activeElement.blur();
            }

            const isScoreEligible = progress.score > 0;

            this.transitionTo(() => {
                this.overlay.hidden = false;
                this.overlay.innerHTML = `
                    <div class="pixelwolf-panel" data-view="game-over">
                        <h1>GAME OVER</h1>
                        <h2>DEINE RUNDE</h2>

                        <p class="stat">${progress.score} Punkte</p>

                        <p>
                            Rekord: ${progress.highscore}
                            · Münzen: ${progress.coins}
                        </p>

                        ${isScoreEligible ? (() => {
                            const activeAcc = window.PixelWolfAccounts ? window.PixelWolfAccounts.getActiveAccount() : null;
                            if (activeAcc) {
                                return `<div style="margin: 12px 0; padding: 10px 12px; border-radius: 10px; background: rgba(8, 28, 62, 0.7); border: 1px solid rgba(0, 255, 136, 0.4); font-size: 13px; color: #00ff88;">
                                    🏆 Score für <strong>${activeAcc.username}</strong> in Bestenliste eingetragen!
                                </div>`;
                            }
                            return `<div style="margin: 12px 0; padding: 10px 12px; border-radius: 10px; background: rgba(8, 28, 62, 0.7); border: 1px solid rgba(56, 189, 248, 0.35); font-size: 13px; color: #9ec9ff;">
                                ℹ️ Melde dich über das Account-Menü an, um deinen Score in die Bestenliste einzutragen.
                            </div>`;
                        })() : ''}

                        <button data-command="restart">
                            ↻ NOCH EINE RUNDE
                        </button>

                        <button data-command="leaderboard">
                            🏆 BESTENLISTE
                        </button>

                        <button class="back" data-command="menu">
                            ⌂ ZUR LOBBY
                        </button>
                    </div>
                `;

                if (isScoreEligible && onSubmitName) {
                    const activeAcc = window.PixelWolfAccounts ? window.PixelWolfAccounts.getActiveAccount() : null;
                    if (activeAcc) {
                        onSubmitName(activeAcc.username, progress.score, activeAcc.id);
                    }
                }
            });
        }

        showShop(progress) {
            this.touch.classList.remove("active");
            const oldPanel = this.overlay.querySelector(".pixelwolf-panel");
            const oldScrollTop = oldPanel ? oldPanel.scrollTop : 0;
            console.log("SHOP VORHER:", oldScrollTop);

            if (document.activeElement && this.overlay.contains(document.activeElement)) {
            document.activeElement.blur();
}
            const remaining = Math.max(
                0,
                progress.chargedPrice - progress.coins
            );

            const label = progress.chargedUnlocked
                ? "✓ FREIGESCHALTET"
                : progress.coins >= progress.chargedPrice
                    ? `⚡ FÜR ${progress.chargedPrice} MÜNZEN`
                    : `🔒 NOCH ${remaining} MÜNZEN`;

            const chargedCard = `
                <article class="upgrade-card">
                    <h3>⚡ Energieschuss</h3>
                    <p>Halte FEUER gedrückt: Bis zu 3 Schaden durch gezielte Energieaufladung.</p>
                    <button
                        data-command="buy"
                        ${
                            progress.chargedUnlocked ||
                            progress.coins < progress.chargedPrice
                                ? "disabled"
                                : ""
                        }
                    >
                        ${label}
                    </button>
                </article>
            `;

            const shotItems = [
                {
                    id: "double",
                    name: "Doppelschuss",
                    price: 90,
                    unlocked: progress.doubleShotUnlocked,
                    command: "buy-double",
                    desc: "Feuert 2 Projektile nebeneinander ab. Kostet 1 Waffen-Energie pro Salve."
                },
                {
                    id: "triple",
                    name: "Dreifachschuss",
                    price: 150,
                    unlocked: progress.tripleShotUnlocked,
                    command: "buy-triple",
                    desc: "Feuert 3 Projektile nebeneinander ab. Erst nach dem Doppelschuss kaufbar."
                
                }
                ,
{
    id: "asteroidDestroyer",
    name: "Asteroidenzerstörer",
    price: 250,
    unlocked: progress.asteroidDestroyerUnlocked,
    command: "buy-asteroid-destroyer",
    desc: "Deine Schüsse können ab sofort normale und gepanzerte Asteroiden zerstören."
},
{
    id: "orbitalDrone",
    name: "Orbitale Kampfdrohne",
    price: 200,
    unlocked: progress.orbitalDroneUnlocked,
    command: "buy-orbital-drone",
    desc: "Eine kleine Begleitdrohne umkreist deine Rakete und nimmt UFOs automatisch unter Beschuss."
}
,
{
    id: "shockwave",
    name: "Schockwelle",
    price: 20,
    unlocked: false,
    command: "buy-shockwave",
    charges: progress.shockwaves || 0,
    maxCharges: progress.shockwaveCapacity || 5,
    desc: `Verbraucht eine Ladung und zerstört UFOs sowie feindliche Schüsse im Umkreis. Aktuelle Kapazität: ${progress.shockwaveCapacity || 5} Ladungen.`
}
            ].map(item => {
                const maxCap = item.maxCharges || 5;
                const isShockwave = item.id === "shockwave";
                return `
                <article class="upgrade-card">
                    <h3>🚀 ${item.name}</h3>
                    <p>${item.desc}</p>

                    <button
                        data-command="${item.command}"
                        ${
    isShockwave
        ? (item.charges >= maxCap || progress.coins < item.price ? "disabled" : "")
        : (
            item.unlocked ||
            progress.coins < item.price ||
            (item.id === "triple" && !progress.doubleShotUnlocked)
                ? "disabled"
                : ""
        )
}
                    >
                        ${
                            isShockwave
    ? (
        item.charges >= maxCap
            ? `✓ VORRAT VOLL (${item.charges}/${maxCap})`
            : `💥 ${item.charges}/${maxCap} · +1 FÜR ${item.price} MÜNZEN`
      )
    : (
        item.unlocked
            ? "✓ FREIGESCHALTET"
            : `FÜR ${item.price} MÜNZEN`
      )
                        }
                    </button>
                </article>
            `;}).join("");

            const skinCards = (progress.skinOptions || []).map(skin => {
                let action = "";

                if (skin.unlocked) {
                    action = `
                        <div style="display:flex; flex-direction:column; gap:6px;">
                            <button
                                data-command="upgrade-skin"
                                data-upgrade="${skin.id}"
                                ${
                                    skin.upgradeLevel >= 5 ||
                                    progress.asteroidDust < skin.upgradeCost
                                    ? "disabled"
                                    : ""
                                }
                            >
                                ${
                                    skin.upgradeLevel >= 5
                                        ? "✓ MAX. STUFE"
                                        : `⬆ STUFE (+1) · ${skin.upgradeCost} ✨`
                                }
                            </button>

                            <button
                                data-command="equip-skin"
                                data-upgrade="${skin.id}"
                                style="${skin.equipped ? 'background:#1a4b75;' : ''}"
                                ${skin.equipped ? "disabled" : ""}
                            >
                                ${
                                    skin.equipped
                                        ? "✓ AKTIV"
                                        : "AUSRÜSTEN"
                                }
                            </button>
                        </div>
                    `;
                } else {
                    const ready =
                        progress.level >= skin.level &&
                        skin.previousMaxed &&
                        progress.coins >= skin.price;

                    const reason =
                        progress.level < skin.level
                            ? `Level ${skin.level} nötig`
                            : !skin.previousMaxed
                                ? "Vorherigen Skin auf Stufe 5 bringen"
                                : `${skin.price} Münzen nötig`;

                    action = `
                        <button
                            data-command="buy-skin"
                            data-upgrade="${skin.id}"
                            ${ready ? "" : "disabled"}
                        >
                            ${
                                ready
                                    ? `FÜR ${skin.price} 🪙 FREISCHALTEN`
                                    : `🔒 ${reason}`
                            }
                        </button>
                    `;
                }
const skinCardStyles = {
    default: "background:linear-gradient(145deg, #18243a, #0b1425); border:1px solid #a9c8e8;",
    solar: "background:linear-gradient(145deg, #593016, #241508); border:1px solid #ff9d36; box-shadow:0 0 12px #ff9d3633;",
    plasma: "background:linear-gradient(145deg, #103d55, #091b30); border:1px solid #42dfff; box-shadow:0 0 12px #42dfff33;",
    shadow: "background:linear-gradient(145deg, #35204f, #160d28); border:1px solid #ae78ff; box-shadow:0 0 12px #ae78ff33;",
    ice: "background:linear-gradient(145deg, #16475d, #0b2038); border:1px solid #8ceaff; box-shadow:0 0 12px #8ceaff33;",
    magma: "background:linear-gradient(145deg, #612519, #260d0a); border:1px solid #ff6236; box-shadow:0 0 12px #ff623633;"
};

const skinCardStyle = skinCardStyles[skin.id] || "";
                return `
                    <article class="upgrade-card" style="${skinCardStyle}">
                        <h3>
                            🚀 ${skin.name}
                            <span style="font-size:13px; color:#55ddff;">(Stufe ${skin.upgradeLevel}/5)</span>
                        </h3>

                        <p>
    ${
        skin.unlocked
            ? (skin.equipped ? "🌟 Aktuell ausgerüstet." : "Freigeschaltet & bereit.")
            : `Ab Spieler-Level ${skin.level}. Vorheriger Skin muss Stufe 5 sein.`
    }
</p>

<div style="
    color:#55ddff;
    font-size:13px;
    margin-top:10px;
    min-height:58px;
    line-height:1.6;
">
    <strong>✨ BESONDERE    FÄHIGKEIT:</strong>

    <div style="margin-top:5px;">
        ${
    skin.id === "solar"
        ? "☀️ Energie lädt schneller auf."
        : skin.id === "plasma"
            ? "⚡ Plasmablitz springt auf bis zu 3 Gegner über."
            : skin.id === "shadow"
                ? "🌑 50 % mehr Münzen beim Einsammeln."
                : skin.id === "ice"
                    ? "❄️ Frostnova verlangsamt Gegner in der Nähe."
                    : skin.id === "magma"
                        ? "🌋 Magmaexplosion beschädigt Gegner in der Nähe."
                        : "🚀 Keine zusätzliche Fähigkeit."
}
    </div>
</div>

                        ${action}
                    </article>
                `;
            }).join("");

            this.overlay.hidden = false;

            const existingPanel = this.overlay.querySelector(".pixelwolf-panel[data-view='shop']");
            if (existingPanel && !this.overlay.hidden) {
                const statPill = existingPanel.querySelector(".menu-stat-pill");
                if (statPill) statPill.textContent = `🪙 ${progress.coins} Münzen`;

                const grids = existingPanel.querySelectorAll(".cards-grid");
                if (grids[0]) grids[0].innerHTML = `${chargedCard}${shotItems}`;
                if (grids[1]) grids[1].innerHTML = skinCards;
                return;
            }

            if (document.activeElement && this.overlay.contains(document.activeElement)) {
                document.activeElement.blur();
            }

            this.transitionTo(() => {
                this.overlay.hidden = false;
                this.overlay.innerHTML = `
                    <div class="pixelwolf-panel" data-view="shop">
                        <h1>SHOP</h1>
                        <h2>WAFFENSYSTEME & RAKETEN-SKINS</h2>

                        <div class="menu-stats">
                            <span class="menu-stat-pill">🪙 ${progress.coins} Münzen</span>
                            <span class="menu-stat-pill">⭐ Spieler-Level ${progress.level}</span>
                        </div>

                        <h3 style="margin: 12px 0 6px; color:#55ddff; text-align:left; font-size:16px;">⚡ WAFFEN-UPGRADES</h3>
                        <div class="cards-grid">
                            ${chargedCard}
                            ${shotItems}
                        </div>

                        <h3 style="margin: 16px 0 6px; color:#55ddff; text-align:left; font-size:16px;">🚀 RAKETEN-SKINS</h3>
                        <p style="font-size: 13px; color: #9fe2ff; text-align:left;">
                            Jeder Skin kann bis Stufe 5 verbessert werden. <em>Hinweis: Jeder Skin speichert seine eigenen Schiffs-Upgrades separat ab.</em>
                        </p>
                        <div class="cards-grid">
                            ${skinCards}
                        </div>

                        <button class="back" data-command="menu">
                            ← ZURÜCK ZUM MENÜ
                        </button>
                    </div>
                `;
            });
        }

        showLeaderboard(entries = [], progress) {
            this.touch.classList.remove("active");
            if (document.activeElement && this.overlay.contains(document.activeElement)) {
                document.activeElement.blur();
            }

            const rows = entries.length > 0 ? entries.map((entry, index) => {
                const medal = index === 0 ? "🥇" : index === 1 ? "🥈" : index === 2 ? "🥉" : `${index + 1}.`;
                return `
                    <div style="display:flex; justify-content:space-between; align-items:center; padding:10px 14px; margin-bottom:8px; border-radius:8px; background:rgba(12, 38, 77, 0.65); border:1px solid rgba(56, 189, 248, 0.3);">
                        <div style="display:flex; align-items:center; gap:10px; font-weight:700;">
                            <span style="font-size:16px; min-width:26px;">${medal}</span>
                            <span style="color:#ffffff;">${entry.name || "Pilot"}</span>
                        </div>
                        <div style="color:#ffd700; font-weight:800; font-size:15px;">
                            ${entry.score} Pkt.
                        </div>
                    </div>
                `;
            }).join("") : `
                <p style="color:#9fe2ff; padding:20px 0;">Noch keine Einträge vorhanden. Spiele eine Runde, um dich einzutragen!</p>
            `;

            this.transitionTo(() => {
                this.overlay.hidden = false;
                this.overlay.innerHTML = `
                    <div class="pixelwolf-panel" data-view="leaderboard">
                        <h1>BESTENLISTE</h1>
                        <h2>🏆 TOP HIGHSCORES</h2>

                        <div class="menu-stats">
                            <span class="menu-stat-pill">🏆 Dein Rekord: ${progress.highscore}</span>
                        </div>

                        <div style="max-height:340px; overflow-y:auto; margin:16px 0; padding-right:4px;">
                            ${rows}
                        </div>

                        <button class="back" data-command="menu">
                            ← ZURÜCK ZUM MENÜ
                        </button>
                    </div>
                `;
            });
        }

        showSettings() {
            this.touch.classList.remove("active");
            if (document.activeElement && this.overlay.contains(document.activeElement)) {
                document.activeElement.blur();
            }

            this.transitionTo(() => {
                this.overlay.hidden = false;
                this.overlay.innerHTML = `
                    <div class="pixelwolf-panel" data-view="settings">
                        <h1>STEUERUNG</h1>
                        <h2>TASTENBELEGUNG & BEDIENUNG</h2>

                        <div class="cards-grid" style="grid-template-columns: repeat(auto-fit, minmax(240px, 1fr)); text-align:left;">
                            <article class="upgrade-card">
                                <h3>⌨ TASTATUR</h3>
                                <p>
                                    <strong>Bewegen:</strong> WASD oder Pfeiltasten<br>
                                    <strong>Feuern:</strong> Leertaste<br>
                                    <strong>Energieschuss:</strong> Leertaste halten & loslassen<br>
                                    <strong>Schockwelle:</strong> Taste Q<br>
                                    <strong>Pause:</strong> Esc (auch zum Weiterspielen)
                                </p>
                            </article>

                            <article class="upgrade-card">
                                <h3>📱 TOUCH & SMARTPHONE</h3>
                                <p>
                                    <strong>D-Pad links:</strong> Bewegung ▲ ◀ ▼ ▶<br>
                                    <strong>FIRE rechts:</strong> Schießen / Aufladen<br>
                                    <strong>💥 rechts:</strong> Schockwelle auslösen<br>
                                    Auf Touch-Geräten werden Tasten automatisch eingeblendet.
                                </p>
                            </article>
                        </div>

                        <button class="back" data-command="menu">
                            ← ZURÜCK ZUM MENÜ
                        </button>
                    </div>
                `;
            });
        }

        animateMissionRewardCoins(missionId, rewardAmount = 25) {
            const btn = this.overlay.querySelector(`[data-command="claim-mission"][data-upgrade="${missionId}"]`);
            const rect = btn ? btn.getBoundingClientRect() : null;
            const originX = rect ? rect.left + rect.width / 2 : window.innerWidth / 2;
            const originY = rect ? rect.top + rect.height / 2 : window.innerHeight / 2;

            const container = document.createElement("div");
            container.style.cssText = "position:fixed;inset:0;pointer-events:none;z-index:9999;overflow:hidden;";
            document.body.appendChild(container);

            const count = Math.min(18, Math.max(8, Math.round((Number(rewardAmount) || 25) / 5)));
            const particles = [];

            for (let i = 0; i < count; i++) {
                const el = document.createElement("div");
                el.textContent = "🪙";
                el.style.cssText = `position:absolute;left:${originX}px;top:${originY}px;font-size:${16 + Math.random() * 10}px;will-change:transform,opacity;user-select:none;`;
                container.appendChild(el);

                const angle = (Math.PI * 2 * i) / count + (Math.random() - 0.5) * 0.45;
                const speed = 110 + Math.random() * 190;
                particles.push({
                    el,
                    vx: Math.cos(angle) * speed,
                    vy: Math.sin(angle) * speed - 40,
                    rot: Math.random() * 360,
                    vRot: (Math.random() - 0.5) * 720,
                    life: 0,
                    maxLife: 0.65 + Math.random() * 0.35
                });
            }

            let lastTime = performance.now();
            const step = (now) => {
                const dt = Math.min(0.05, (now - lastTime) / 1000);
                lastTime = now;
                let alive = 0;

                for (const p of particles) {
                    p.life += dt;
                    if (p.life >= p.maxLife) {
                        if (p.el.parentNode) p.el.remove();
                        continue;
                    }
                    alive++;
                    p.vy += 260 * dt;
                    const x = p.vx * p.life;
                    const y = p.vy * p.life * 0.65;
                    const rot = p.rot + p.vRot * p.life;
                    const alpha = Math.max(0, 1 - Math.pow(p.life / p.maxLife, 1.8));
                    p.el.style.transform = `translate3d(${x}px, ${y}px, 0) rotate(${rot}deg)`;
                    p.el.style.opacity = String(alpha);
                }

                if (alive > 0) {
                    requestAnimationFrame(step);
                } else {
                    container.remove();
                }
            };
            requestAnimationFrame(step);
        }

        showMissions(missions, progress, returnToPause = false) {
            this.touch.classList.remove("active");
            if (document.activeElement && this.overlay.contains(document.activeElement)) {
                document.activeElement.blur();
            }

            const cards = missions.map(m => {
                const statusColor = m.completed ? (m.rewarded ? "#55ddff" : "#00ff88") : "#bcecff";
                const statusText = m.rewarded ? "✓ ERLEDIGT" : m.completed ? "🎁 ABHOLBEREIT" : `${m.progress} / ${m.target}`;
                const barPercent = m.percent;
                const barColor = m.completed ? "#00ff88" : "#42dfff";

                return `
                    <article class="upgrade-card" style="position:relative;">
                        <h3 style="margin:0 0 4px;">
                            🎯 ${m.name}
                        </h3>
                        <p style="margin:0 0 8px; font-size:13px;">${m.desc}</p>

                        <div style="margin:6px 0 4px; background:rgba(255,255,255,0.08); border-radius:6px; height:8px; overflow:hidden;">
                            <div style="width:${barPercent}%; height:100%; background:${barColor}; border-radius:6px; transition:width 0.3s;"></div>
                        </div>

                        <div style="display:flex; justify-content:space-between; font-size:12px; color:${statusColor}; margin-bottom:8px;">
                            <span>${statusText}</span>
                            <span>🪙 ${m.reward} Münzen</span>
                        </div>

                        <button
                            data-command="claim-mission"
                            data-upgrade="${m.id}"
                            ${!m.completed || m.rewarded ? "disabled" : ""}
                            style="${m.completed && !m.rewarded ? 'background:linear-gradient(110deg,#0a6b2a,#00cc55,#0a6b2a); border-color:#00ff88;' : ''}"
                        >
                            ${m.rewarded ? "✓ Belohnung erhalten" : m.completed ? `🎁 ${m.reward} 🪙 ABHOLEN` : "🔒 Noch nicht abgeschlossen"}
                        </button>
                    </article>
                `;
            }).join("");

            

const hasUnclaimedRewards = missions.some(
    m => m.completed && !m.rewarded
);

const canReroll =
    progress.coins >= 50 &&
    !hasUnclaimedRewards;

const rerollCard = `
    <article class="upgrade-card" style="border-color:#b47aff;">
        <h3 style="color:#c99aff;">🔄 Missionen neu würfeln</h3>
        <p>Ersetze alle drei aktiven Missionen durch drei neue Aufgaben. Dein bisheriger Fortschritt geht verloren.</p>
        <div style="color:#d2b5ff;font-size:13px;margin-bottom:10px;">Kosten: 50 🪙</div>
        <button data-command="reroll-missions" ${canReroll ? "" : "disabled"}>
            ${hasUnclaimedRewards
                ? "🎁 ZUERST BELOHNUNG ABHOLEN"
                : progress.coins < 50
                    ? "🔒 50 MÜNZEN BENÖTIGT"
                    : "🔄 FÜR 50 MÜNZEN NEU WÜRFELN"}
        </button>
    </article>
`;

const allCards = cards + rerollCard;

            const existingPanel = this.overlay.querySelector(".pixelwolf-panel[data-view='missions']");
            if (existingPanel && !this.overlay.hidden) {
                const statPill = existingPanel.querySelector(".menu-stat-pill");
                if (statPill) statPill.textContent = `🪙 ${progress.coins} Münzen`;
                const grid = existingPanel.querySelector(".cards-grid");
                if (grid) grid.innerHTML = allCards;
                return;
            }

            this.transitionTo(() => {
                this.overlay.hidden = false;
                this.overlay.innerHTML = `
                    <div class="pixelwolf-panel" data-view="missions">
                        <h1>MISSIONEN</h1>
                        <h2>AKTIVE AUFGABEN</h2>

                        <div class="menu-stats">
                            <span class="menu-stat-pill">🪙 ${progress.coins} Münzen</span>
                            <span class="menu-stat-pill">🎯 ${missions.filter(m => m.completed && !m.rewarded).length} abholbereit</span>
                        </div>

                        <p style="font-size:13px; color:#9fe2ff;">
                            Schließe Missionen ab und hole deine Belohnungen ab. Abgeschlossene Missionen werden durch neue ersetzt.
                        </p>

                        <div class="cards-grid">
                            ${allCards}
                        </div>

                        <button class="back" data-command="${returnToPause ? "pause" : "menu"}">
                           ${returnToPause ? "← ZURÜCK ZUR PAUSE" : "← ZURÜCK ZUM MENÜ"}
                        </button>
                    </div>
                `;
            });
        }

showRerollConfirmation(progress, returnToPause = false) {
    this.touch.classList.remove("active");

    const returnTarget = returnToPause ? "pause" : "menu";

    this.transitionTo(() => {
        this.overlay.hidden = false;

        this.overlay.innerHTML = `
            <div class="pixelwolf-panel" data-view="reroll-confirm">

                <h1>MISSIONEN NEU WÜRFELN?</h1>

                <h2>NEUE HERAUSFORDERUNGEN</h2>

                <p style="
                    color:#c99aff;
                    font-size:16px;
                    font-weight:bold;
                ">
                    🔄 50 MÜNZEN
                </p>

                <p>
                    Möchtest du wirklich alle drei aktiven
                    Missionen durch neue ersetzen?
                </p>

                <p style="
                    color:#ffbd72;
                    font-size:13px;
                ">
                    Achtung: Dein bisheriger Missionsfortschritt
                    geht verloren.
                </p>

                <p>
                    Verfügbare Münzen: ${progress.coins} 🪙
                </p>

                <button
                    data-command="confirm-reroll-missions"
                    data-upgrade="${returnTarget}"
                    ${progress.coins < 50 ? "disabled" : ""}
                    style="
                        background:linear-gradient(
                            110deg,
                            #57258f,
                            #a34bdb,
                            #57258f
                        );
                        border-color:#c99aff;
                    "
                >
                    ✓ JA, FÜR 50 MÜNZEN
                </button>

                <button
                    class="back"
                    data-command="cancel-reroll-missions"
                    data-upgrade="${returnTarget}"
                >
                    ✕ ABBRECHEN
                </button>

            </div>
        `;
    });
}

        bindOverlay() {
            // Event-Delegation in bindOverlayEvents() übernimmt alle button[data-command] Klicks zuverlässig.
        }

        setCommandHandler(handler) {
            this.onCommand = handler;
        }

        hideOverlay() {
            if (this.transitionTimer) {
                clearTimeout(this.transitionTimer);
                this.transitionTimer = null;
            }
            this.transitioning = false;

            const currentPanel = this.overlay.querySelector(".pixelwolf-panel");
            const isReducedMotion = window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches;

            if (!currentPanel || isReducedMotion || this.overlay.hidden) {
                this.overlay.hidden = true;
                this.touch.classList.add("active");
                return;
            }

            currentPanel.classList.remove("panel-active", "panel-entering");
            currentPanel.classList.add("panel-leaving");

            setTimeout(() => {
                this.overlay.hidden = true;
                this.touch.classList.add("active");
                if (currentPanel) {
                    currentPanel.classList.remove("panel-leaving");
                }
            }, 180);
        }hideTouch() {
            this.touch.classList.remove("active");
        }

        notify(message) {
            this.toast.textContent = message;
            this.toast.classList.add("visible");

            clearTimeout(this.toastTimer);

            this.toastTimer = setTimeout(() => {
                this.toast.classList.remove("visible");
            }, 2200);
        }
    }

    window.PixelWolfUI = { GameUI };
})();