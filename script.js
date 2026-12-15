(() => {
  "use strict";

  /**
   * Central configuration for Cuckoo Stroboscope.
   * All gameplay and rendering logic operates in a fixed 16:9 logical space.
   */
  const CONFIG = Object.freeze({
    LOGICAL_WIDTH: 1280,
    LOGICAL_HEIGHT: 720,
    MAX_DELTA_SEC: 0.05,
    STROBE_INTERVAL_SEC: 2.2,
    STROBE_FLASH_DECAY: 2.6,
    RING_SPEED: 380,
    DUST_MOTE_COUNT: 48,
    PHYSICS: Object.freeze({
      GRAVITY: 1650,
      FALL_GRAVITY_MULTIPLIER: 1.25,
      JUMP_CUT_GRAVITY_MULTIPLIER: 2.15,
      MAX_FALL_SPEED: 980,
      MAX_RUN_SPEED: 320,
      GROUND_ACCEL: 2600,
      GROUND_DECEL: 3000,
      AIR_ACCEL: 1900,
      AIR_DECEL: 1000,
      JUMP_VELOCITY: -810,
      DASH_SPEED: 760,
      DASH_DURATION_SEC: 0.16,
      DASH_COOLDOWN_SEC: 0.36,
      COYOTE_TIME_SEC: 0.09,
      JUMP_BUFFER_SEC: 0.1,
      RESPAWN_Y: 710,
    }),
    BATTERY_DEFAULTS: Object.freeze({
      maxPrimary: 100,
      maxSecondary: 100,
      passiveDrainPerSec: 0,
      dashCost: 26,
      strobeActivateCost: 8,
      strobeFlashCost: 24,
      ambientRechargePerSec: 2.5,
      safeZoneRechargePerSec: 28,
      lowThreshold: 25,
    }),
    PALETTE: Object.freeze({
      woodDark: "#120a06",
      woodMid: "#23140c",
      woodLight: "#3b2314",
      woodHighlight: "#573520",
      brassLight: "#ffe194",
      brassMid: "#d9a441",
      brassDark: "#7a5016",
      copperLight: "#f0a06e",
      copperMid: "#c46835",
      copperDark: "#692c12",
      ironLight: "#5c5a57",
      ironDark: "#24211f",
      amberGlow: "#ffbe4d",
      parchment: "#f6ead4",
      muted: "#c2a782",
    }),
  });

  const METALLIC_MATERIALS = Object.freeze({
    brass: {
      light: CONFIG.PALETTE.brassLight,
      mid: CONFIG.PALETTE.brassMid,
      dark: CONFIG.PALETTE.brassDark,
      rim: "#f8d47c",
    },
    copper: {
      light: CONFIG.PALETTE.copperLight,
      mid: CONFIG.PALETTE.copperMid,
      dark: CONFIG.PALETTE.copperDark,
      rim: "#e88b58",
    },
    bronze: {
      light: "#d4ab72",
      mid: "#8d6334",
      dark: "#472e13",
      rim: "#ba8b52",
    },
    iron: {
      light: "#696560",
      mid: "#3e3a37",
      dark: "#1c1917",
      rim: "#7e7872",
    },
  });

  /**
   * Reusable 2D Canvas drawing helpers for the Steampunk Clockmaker Attic theme.
   */
  const SteampunkArt = {
    /**
     * Creates a radial metallic gradient centered slightly upper-left for 3D sheen.
     * @param {CanvasRenderingContext2D} ctx
     * @param {number} cx
     * @param {number} cy
     * @param {number} radius
     * @param {"brass"|"copper"|"bronze"|"iron"} materialName
     */
    createMetallicGradient(ctx, cx, cy, radius, materialName = "brass") {
      const mat = METALLIC_MATERIALS[materialName] || METALLIC_MATERIALS.brass;
      const grad = ctx.createRadialGradient(
        cx - radius * 0.28,
        cy - radius * 0.28,
        radius * 0.08,
        cx,
        cy,
        radius
      );
      grad.addColorStop(0, mat.light);
      grad.addColorStop(0.55, mat.mid);
      grad.addColorStop(1, mat.dark);
      return grad;
    },

    _staticBgCache: new Map(),
    _vignetteCache: new Map(),
    _gearSpriteCache: new Map(),

    /**
     * Reusable dark wooden attic background with timber planks, sloped rafters,
     * leaded dormer window, and brass steam pipework (with offscreen static layer caching).
     * @param {CanvasRenderingContext2D} ctx
     * @param {number} width
     * @param {number} height
     * @param {number} elapsed
     * @param {number} flashIntensity
     */
    drawAtticBackground(ctx, width, height, elapsed, flashIntensity, envTheme = "warm") {
      const isMoonlit = envTheme === "moonlitVault";
      const isGrandBell = envTheme === "grandBellAttic";
      const cacheScale = Math.min(window.devicePixelRatio || 1, 2);
      const cacheKey = `${envTheme}:${width}x${height}@${cacheScale}`;

      let cached = this._staticBgCache.get(cacheKey);
      if (!cached) {
        const off = document.createElement("canvas");
        off.width = Math.round(width * cacheScale);
        off.height = Math.round(height * cacheScale);
        const octx = off.getContext("2d");
        octx.setTransform(cacheScale, 0, 0, cacheScale, 0, 0);

        // Base dark timber / slate / royal cathedral clocktower backdrop
        const wallGrad = octx.createLinearGradient(0, 0, 0, height);
        if (isMoonlit) {
          wallGrad.addColorStop(0, "#070b14");
          wallGrad.addColorStop(0.46, "#11192a");
          wallGrad.addColorStop(1, "#090b12");
        } else if (isGrandBell) {
          wallGrad.addColorStop(0, "#140608");
          wallGrad.addColorStop(0.44, "#240d11");
          wallGrad.addColorStop(1, "#0d0405");
        } else {
          wallGrad.addColorStop(0, "#0e0805");
          wallGrad.addColorStop(0.45, "#1b1009");
          wallGrad.addColorStop(1, "#0b0604");
        }
        octx.fillStyle = wallGrad;
        octx.fillRect(0, 0, width, height);

        // Vertical wooden wall planking
        const plankWidth = 64;
        for (let x = 0, idx = 0; x < width; x += plankWidth, idx += 1) {
          const shade = isMoonlit
            ? idx % 3 === 0
              ? "rgba(34, 48, 72, 0.24)"
              : idx % 2 === 0
                ? "rgba(20, 28, 44, 0.28)"
                : "rgba(12, 16, 26, 0.34)"
            : isGrandBell
              ? idx % 3 === 0
                ? "rgba(74, 24, 26, 0.24)"
                : idx % 2 === 0
                  ? "rgba(42, 14, 16, 0.28)"
                  : "rgba(22, 8, 9, 0.34)"
              : idx % 3 === 0
                ? "rgba(62, 36, 19, 0.22)"
                : idx % 2 === 0
                  ? "rgba(32, 18, 10, 0.28)"
                  : "rgba(18, 10, 6, 0.3)";
          octx.fillStyle = shade;
          octx.fillRect(x, 0, plankWidth - 2, height);

          octx.fillStyle = "rgba(5, 3, 2, 0.72)";
          octx.fillRect(x + plankWidth - 2, 0, 2, height);

          octx.strokeStyle = isMoonlit
            ? "rgba(68, 92, 130, 0.14)"
            : isGrandBell
              ? "rgba(138, 66, 52, 0.16)"
              : "rgba(88, 54, 28, 0.14)";
          octx.lineWidth = 1;
          octx.beginPath();
          const grainX = x + 16 + ((idx * 19) % 24);
          octx.moveTo(grainX, 20);
          octx.bezierCurveTo(grainX + 5, height * 0.35, grainX - 5, height * 0.65, grainX + 2, height - 20);
          octx.stroke();

          octx.fillStyle = "rgba(18, 14, 12, 0.75)";
          octx.beginPath();
          octx.arc(x + 12, 138, 2.2, 0, Math.PI * 2);
          octx.arc(x + plankWidth - 14, 138, 2.2, 0, Math.PI * 2);
          octx.fill();
        }

        // Static horizontal/vertical steam pipes & collar joints
        this._drawStaticPipework(octx, width);

        // Heavy timber attic roof rafters, crossbeams & iron gusset plates
        this._drawAtticTimberFrame(octx, width, height, isMoonlit, isGrandBell);

        cached = off;
        this._staticBgCache.set(cacheKey, cached);
      }

      ctx.drawImage(cached, 0, 0, width, height);

      // Grand Cathedral Brass Resonance Arches & swaying sanctuary bells in Level 5
      if (isGrandBell) {
        this._drawGrandBellCathedralBackdrop(ctx, width, height, elapsed, flashIntensity);
      }

      // Arched attic dormer window + dynamic volumetric shaft
      this._drawDormerWindow(ctx, width / 2, 142, 118, 138, elapsed, flashIntensity, isMoonlit, isGrandBell);

      // Animated pressure gauge needles on pipes
      this.drawPressureGauge(ctx, 298, 148, 22, Math.sin(elapsed * 1.4) * 0.7 - 0.3);
      this.drawPressureGauge(ctx, 982, 148, 22, Math.cos(elapsed * 1.1) * 0.6 + 0.2);
    },

    _drawStaticPipework(ctx, width) {
      const drawPipe = (x1, y1, x2, y2, thickness, colorMain, colorHighlight) => {
        ctx.save();
        ctx.lineCap = "round";
        ctx.strokeStyle = colorMain;
        ctx.lineWidth = thickness;
        ctx.beginPath();
        ctx.moveTo(x1, y1);
        ctx.lineTo(x2, y2);
        ctx.stroke();

        ctx.strokeStyle = colorHighlight;
        ctx.lineWidth = Math.max(2, thickness * 0.26);
        ctx.beginPath();
        ctx.moveTo(x1, y1 - thickness * 0.22);
        ctx.lineTo(x2, y2 - thickness * 0.22);
        ctx.stroke();
        ctx.restore();
      };

      drawPipe(0, 148, 355, 148, 12, "#6a3317", "#c47141");
      drawPipe(355, 148, 355, 290, 10, "#6a3317", "#c47141");
      drawPipe(925, 148, width, 148, 12, "#6d4c1b", "#d4a44a");
      drawPipe(925, 148, 925, 280, 10, "#6d4c1b", "#d4a44a");

      const joints = [130, 250, 1030, 1150];
      for (const jx of joints) {
        ctx.fillStyle = "#8d6334";
        ctx.fillRect(jx - 5, 139, 10, 18);
        ctx.strokeStyle = "#36200d";
        ctx.lineWidth = 1.5;
        ctx.strokeRect(jx - 5, 139, 10, 18);
      }
    },

    _drawGrandBellCathedralBackdrop(ctx, width, height, elapsed, flashIntensity) {
      const cx = width / 2;
      const cy = 296;
      ctx.save();

      // Concentric architectural brass rings framing the Master Clock Vault
      for (const r of [215, 290, 368]) {
        ctx.strokeStyle = `rgba(217, 164, 65, ${0.14 + flashIntensity * 0.08})`;
        ctx.lineWidth = r === 290 ? 2.4 : 1.5;
        ctx.setLineDash(r === 215 ? [8, 6] : []);
        ctx.beginPath();
        ctx.arc(cx, cy, r, Math.PI * 0.88, Math.PI * 2.12);
        ctx.stroke();
      }
      ctx.setLineDash([]);

      // Twin ornate brass sanctuary bell silhouettes in the high alcove shoulders
      for (const bx of [cx - 178, cx + 178]) {
        const sway = Math.sin(elapsed * 1.4 + (bx < cx ? 0 : Math.PI)) * 0.04;
        ctx.save();
        ctx.translate(bx, 118);
        ctx.rotate(sway);
        ctx.fillStyle = "rgba(182, 128, 42, 0.34)";
        ctx.strokeStyle = "rgba(255, 224, 138, 0.48)";
        ctx.lineWidth = 1.5;
        ctx.beginPath();
        ctx.moveTo(-12, 0);
        ctx.quadraticCurveTo(-18, 22, -22, 34);
        ctx.lineTo(22, 34);
        ctx.quadraticCurveTo(18, 22, 12, 0);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
        ctx.restore();
      }

      ctx.restore();
    },

    _drawDormerWindow(ctx, cx, cy, w, h, elapsed, flashIntensity, isMoonlit = false, isGrandBell = false) {
      ctx.save();
      const left = cx - w / 2;
      const top = cy - h / 2;

      // Warm golden, radiant cathedral gold, or cool moonlit window glow
      const paneGrad = ctx.createRadialGradient(cx, cy - 10, 12, cx, cy, h * 0.85);
      const boost = flashIntensity * 0.18;
      if (isMoonlit) {
        paneGrad.addColorStop(0, `rgba(196, 232, 255, ${0.46 + boost})`);
        paneGrad.addColorStop(0.55, `rgba(88, 142, 202, ${0.26 + boost * 0.5})`);
        paneGrad.addColorStop(1, "rgba(14, 22, 36, 0.8)");
      } else if (isGrandBell) {
        paneGrad.addColorStop(0, `rgba(255, 238, 168, ${0.55 + boost})`);
        paneGrad.addColorStop(0.55, `rgba(232, 148, 52, ${0.3 + boost * 0.5})`);
        paneGrad.addColorStop(1, "rgba(32, 10, 12, 0.8)");
      } else {
        paneGrad.addColorStop(0, `rgba(255, 224, 146, ${0.42 + boost})`);
        paneGrad.addColorStop(0.55, `rgba(214, 136, 54, ${0.24 + boost * 0.5})`);
        paneGrad.addColorStop(1, "rgba(38, 22, 12, 0.75)");
      }

      ctx.beginPath();
      ctx.moveTo(left, cy + h / 2);
      ctx.lineTo(left, cy);
      ctx.arc(cx, cy, w / 2, Math.PI, 0, false);
      ctx.lineTo(left + w, cy + h / 2);
      ctx.closePath();

      ctx.fillStyle = paneGrad;
      ctx.fill();

      // Mullion crossbars
      ctx.strokeStyle = isMoonlit ? "#0f1622" : isGrandBell ? "#220a0c" : "#1c1009";
      ctx.lineWidth = 5;
      ctx.stroke();

      ctx.beginPath();
      ctx.moveTo(cx, top + 12);
      ctx.lineTo(cx, cy + h / 2);
      ctx.moveTo(left + 4, cy + 4);
      ctx.lineTo(left + w - 4, cy + 4);
      ctx.lineWidth = 4;
      ctx.stroke();

      // Volumetric light beam descending from the window
      const pulse = 0.055 + Math.sin(elapsed * 0.9) * 0.012 + flashIntensity * 0.06;
      const beamGrad = ctx.createLinearGradient(cx, cy, cx + 80, 620);
      if (isMoonlit) {
        beamGrad.addColorStop(0, `rgba(176, 224, 255, ${pulse * 1.9})`);
        beamGrad.addColorStop(1, "rgba(120, 180, 240, 0)");
      } else {
        beamGrad.addColorStop(0, `rgba(255, 210, 120, ${pulse * (isGrandBell ? 2.3 : 1.9)})`);
        beamGrad.addColorStop(1, "rgba(255, 190, 85, 0)");
      }
      ctx.fillStyle = beamGrad;
      ctx.beginPath();
      ctx.moveTo(left + 8, cy + h / 2);
      ctx.lineTo(left + w - 8, cy + h / 2);
      ctx.lineTo(cx + 280, 620);
      ctx.lineTo(cx - 190, 620);
      ctx.closePath();
      ctx.fill();
      ctx.restore();
    },

    _drawPipework(ctx, width, elapsed) {
      const drawPipe = (x1, y1, x2, y2, thickness, colorMain, colorHighlight) => {
        ctx.save();
        ctx.lineCap = "round";
        ctx.strokeStyle = colorMain;
        ctx.lineWidth = thickness;
        ctx.beginPath();
        ctx.moveTo(x1, y1);
        ctx.lineTo(x2, y2);
        ctx.stroke();

        ctx.strokeStyle = colorHighlight;
        ctx.lineWidth = Math.max(2, thickness * 0.26);
        ctx.beginPath();
        ctx.moveTo(x1, y1 - thickness * 0.22);
        ctx.lineTo(x2, y2 - thickness * 0.22);
        ctx.stroke();
        ctx.restore();
      };

      // Left & right copper/brass steam conduits
      drawPipe(0, 148, 355, 148, 12, "#6a3317", "#c47141");
      drawPipe(355, 148, 355, 290, 10, "#6a3317", "#c47141");
      drawPipe(925, 148, width, 148, 12, "#6d4c1b", "#d4a44a");
      drawPipe(925, 148, 925, 280, 10, "#6d4c1b", "#d4a44a");

      // Pipe collar joints
      const joints = [130, 250, 1030, 1150];
      for (const jx of joints) {
        ctx.fillStyle = "#8d6334";
        ctx.fillRect(jx - 5, 139, 10, 18);
        ctx.strokeStyle = "#36200d";
        ctx.lineWidth = 1.5;
        ctx.strokeRect(jx - 5, 139, 10, 18);
      }

      // Small pressure gauges mounted on the pipes
      this.drawPressureGauge(ctx, 298, 148, 22, Math.sin(elapsed * 1.4) * 0.7 - 0.3);
      this.drawPressureGauge(ctx, 982, 148, 22, Math.cos(elapsed * 1.1) * 0.6 + 0.2);
    },

    /**
     * Small steampunk brass pressure gauge decoration.
     */
    drawPressureGauge(ctx, x, y, radius, needleAngle) {
      ctx.save();
      ctx.translate(x, y);
      ctx.fillStyle = this.createMetallicGradient(ctx, 0, 0, radius, "brass");
      ctx.beginPath();
      ctx.arc(0, 0, radius, 0, Math.PI * 2);
      ctx.fill();

      ctx.fillStyle = "#efe0c0";
      ctx.beginPath();
      ctx.arc(0, 0, radius * 0.76, 0, Math.PI * 2);
      ctx.fill();

      // Tick marks
      ctx.strokeStyle = "#4d351b";
      ctx.lineWidth = 1.2;
      for (let i = -3; i <= 3; i++) {
        const a = -Math.PI / 2 + i * 0.36;
        ctx.beginPath();
        ctx.moveTo(Math.cos(a) * radius * 0.54, Math.sin(a) * radius * 0.54);
        ctx.lineTo(Math.cos(a) * radius * 0.7, Math.sin(a) * radius * 0.7);
        ctx.stroke();
      }

      // Needle
      ctx.save();
      ctx.rotate(needleAngle - Math.PI / 2);
      ctx.strokeStyle = "#9c2b1c";
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(-4, 0);
      ctx.lineTo(radius * 0.6, 0);
      ctx.stroke();
      ctx.restore();

      ctx.fillStyle = "#2b1c0e";
      ctx.beginPath();
      ctx.arc(0, 0, 3, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    },

    _drawAtticTimberFrame(ctx, width, height, isMoonlit = false, isGrandBell = false) {
      const beamGrad = ctx.createLinearGradient(0, 0, 0, 96);
      if (isMoonlit) {
        beamGrad.addColorStop(0, "#1c2436");
        beamGrad.addColorStop(0.5, "#141a28");
        beamGrad.addColorStop(1, "#0b0e17");
      } else if (isGrandBell) {
        beamGrad.addColorStop(0, "#381814");
        beamGrad.addColorStop(0.5, "#260f0d");
        beamGrad.addColorStop(1, "#140706");
      } else {
        beamGrad.addColorStop(0, "#2d1a0f");
        beamGrad.addColorStop(0.5, "#1f120a");
        beamGrad.addColorStop(1, "#110905");
      }

      // Upper horizontal crossbeam
      ctx.fillStyle = beamGrad;
      ctx.fillRect(0, 62, width, 30);
      ctx.strokeStyle = "#090503";
      ctx.lineWidth = 2;
      ctx.strokeRect(0, 62, width, 30);

      // Sloped attic roof rafters (left and right gable silhouette)
      ctx.fillStyle = isMoonlit ? "#0f1420" : isGrandBell ? "#180809" : "#160c07";
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.lineTo(390, 0);
      ctx.lineTo(0, 265);
      ctx.closePath();
      ctx.fill();

      ctx.beginPath();
      ctx.moveTo(width, 0);
      ctx.lineTo(width - 390, 0);
      ctx.lineTo(width, 265);
      ctx.closePath();
      ctx.fill();

      // Inner rafter trim beams
      ctx.strokeStyle = isMoonlit ? "#26334c" : isGrandBell ? "#5a281d" : "#3c2313";
      ctx.lineWidth = 18;
      ctx.beginPath();
      ctx.moveTo(-10, 268);
      ctx.lineTo(392, -4);
      ctx.moveTo(width + 10, 268);
      ctx.lineTo(width - 392, -4);
      ctx.stroke();

      // Vertical side attic posts
      const postW = 36;
      ctx.fillStyle = isMoonlit ? "#101622" : isGrandBell ? "#1d090a" : "#190e08";
      ctx.fillRect(0, 0, postW, height);
      ctx.fillRect(width - postW, 0, postW, height);
      ctx.strokeStyle = isMoonlit ? "#243044" : isGrandBell ? "#4d231b" : "#341e11";
      ctx.lineWidth = 2;
      ctx.strokeRect(0, 0, postW, height);
      ctx.strokeRect(width - postW, 0, postW, height);

      // Iron gusset brackets with brass rivets at beam junctions
      const brackets = [
        { x: 36, y: 62 },
        { x: width - 84, y: 62 },
      ];
      for (const b of brackets) {
        ctx.fillStyle = "#262321";
        ctx.fillRect(b.x, b.y, 48, 30);
        ctx.strokeStyle = "#524c47";
        ctx.lineWidth = 1.5;
        ctx.strokeRect(b.x, b.y, 48, 30);
        this._drawRivetRow(ctx, b.x + 10, b.y + 8, 3, 14, "#b88a3a");
        this._drawRivetRow(ctx, b.x + 10, b.y + 22, 3, 14, "#b88a3a");
      }
    },

    _drawRivetRow(ctx, startX, y, count, spacing, color) {
      ctx.fillStyle = color;
      for (let i = 0; i < count; i++) {
        ctx.beginPath();
        ctx.arc(startX + i * spacing, y, 2.3, 0, Math.PI * 2);
        ctx.fill();
      }
    },

    /**
     * Reusable brass / copper / bronze gear drawing function with detailed teeth,
     * stepped mechanical center, directional movement marker, and optional frozen state.
     * @param {CanvasRenderingContext2D} ctx
     * @param {{
     *   x: number,
     *   y: number,
     *   radius: number,
     *   teeth?: number,
     *   angle?: number,
     *   direction?: 1|-1,
     *   material?: "brass"|"copper"|"bronze"|"iron",
     *   spokes?: number,
     *   hasRivets?: boolean,
     *   isFrozen?: boolean,
     *   alpha?: number
     * }} opts
     */
    _getGearSprite(outerR, teeth, material, spokes, hasRivets, direction, frozenVisual) {
      const spriteScale = 2;
      const key = `${outerR}|${teeth}|${material}|${spokes}|${hasRivets ? 1 : 0}|${direction}|${frozenVisual ? 1 : 0}`;
      let sprite = this._gearSpriteCache.get(key);
      if (sprite) return sprite;

      const pad = Math.ceil(outerR + 6);
      const size = pad * 2;
      const off = document.createElement("canvas");
      off.width = size * spriteScale;
      off.height = size * spriteScale;
      const gctx = off.getContext("2d");
      gctx.setTransform(spriteScale, 0, 0, spriteScale, pad * spriteScale, pad * spriteScale);

      const toothHeight = Math.max(5.5, outerR * 0.145);
      const rootR = outerR - toothHeight;
      const rimInnerR = rootR * 0.7;
      const hubR = Math.max(8, outerR * 0.24);
      const mat = METALLIC_MATERIALS[material] || METALLIC_MATERIALS.brass;

      gctx.fillStyle = this.createMetallicGradient(gctx, 0, 0, outerR, material);
      gctx.beginPath();
      this._traceGearPath(gctx, teeth, rootR, outerR);

      if (spokes >= 3 && rimInnerR > hubR + 7) {
        const spokeStep = (Math.PI * 2) / spokes;
        const padAngle = Math.min(0.24, spokeStep * 0.22);
        for (let i = 0; i < spokes; i++) {
          const a0 = i * spokeStep + padAngle;
          const a1 = (i + 1) * spokeStep - padAngle;
          if (a1 > a0) {
            gctx.moveTo(Math.cos(a0) * rimInnerR, Math.sin(a0) * rimInnerR);
            gctx.arc(0, 0, rimInnerR, a0, a1, false);
            gctx.lineTo(Math.cos(a1) * (hubR + 4), Math.sin(a1) * (hubR + 4));
            gctx.arc(0, 0, hubR + 4, a1, a0, true);
            gctx.closePath();
          }
        }
      }

      const boreR = Math.max(3, hubR * 0.32);
      gctx.moveTo(boreR, 0);
      gctx.arc(0, 0, boreR, 0, Math.PI * 2, true);
      gctx.fill("evenodd");

      gctx.strokeStyle = mat.dark;
      gctx.lineWidth = 1.6;
      this._traceGearOutline(gctx, teeth, rootR, outerR);
      gctx.stroke();

      gctx.strokeStyle = "rgba(255, 232, 168, 0.26)";
      gctx.lineWidth = 1.2;
      gctx.beginPath();
      gctx.arc(0, 0, rootR, 0, Math.PI * 2);
      gctx.stroke();

      const midRimR = (rootR + rimInnerR) * 0.5;
      gctx.strokeStyle = mat.rim;
      gctx.lineWidth = 1.4;
      gctx.beginPath();
      gctx.arc(0, 0, midRimR, 0, Math.PI * 2);
      gctx.stroke();

      if (hasRivets && outerR >= 34) {
        const rivetCount = Math.max(4, spokes);
        for (let i = 0; i < rivetCount; i++) {
          const ra = (i / rivetCount) * Math.PI * 2;
          const rx = Math.cos(ra) * midRimR;
          const ry = Math.sin(ra) * midRimR;

          if (i === 0) {
            gctx.fillStyle = frozenVisual ? "#8ee8ff" : "#fff1c1";
            gctx.beginPath();
            gctx.arc(rx, ry, Math.max(3.2, outerR * 0.06), 0, Math.PI * 2);
            gctx.fill();
            gctx.strokeStyle = mat.dark;
            gctx.lineWidth = 1.2;
            gctx.stroke();

            gctx.save();
            gctx.translate(rx, ry);
            gctx.rotate(ra + (direction >= 0 ? Math.PI / 2 : -Math.PI / 2));
            gctx.fillStyle = frozenVisual ? "#8ee8ff" : CONFIG.PALETTE.amberGlow;
            gctx.beginPath();
            gctx.moveTo(7, 0);
            gctx.lineTo(1, -3.5);
            gctx.lineTo(1, 3.5);
            gctx.closePath();
            gctx.fill();
            gctx.restore();
          } else {
            gctx.fillStyle = mat.light;
            gctx.beginPath();
            gctx.arc(rx, ry, 2.2, 0, Math.PI * 2);
            gctx.fill();
          }
        }
      }

      gctx.fillStyle = this.createMetallicGradient(gctx, 0, 0, hubR, material === "copper" ? "brass" : "bronze");
      gctx.beginPath();
      gctx.arc(0, 0, hubR, 0, Math.PI * 2);
      gctx.fill();
      gctx.strokeStyle = mat.dark;
      gctx.lineWidth = 1.5;
      gctx.stroke();

      gctx.strokeStyle = mat.light;
      gctx.lineWidth = 1.3;
      gctx.beginPath();
      gctx.arc(0, 0, hubR * 0.68, 0, Math.PI * 2);
      gctx.stroke();

      const hexR = Math.max(4, hubR * 0.44);
      gctx.fillStyle = frozenVisual ? "#64a7bd" : "#2c241d";
      gctx.beginPath();
      for (let i = 0; i < 6; i++) {
        const ha = (i / 6) * Math.PI * 2;
        const hx = Math.cos(ha) * hexR;
        const hy = Math.sin(ha) * hexR;
        if (i === 0) gctx.moveTo(hx, hy);
        else gctx.lineTo(hx, hy);
      }
      gctx.closePath();
      gctx.fill();
      gctx.strokeStyle = mat.light;
      gctx.lineWidth = 1;
      gctx.stroke();

      gctx.strokeStyle = "#0e0804";
      gctx.lineWidth = 1.5;
      gctx.beginPath();
      gctx.moveTo(-hexR * 0.55, 0);
      gctx.lineTo(hexR * 0.55, 0);
      gctx.stroke();

      sprite = { canvas: off, pad, size };
      this._gearSpriteCache.set(key, sprite);
      return sprite;
    },

    drawGear(ctx, opts) {
      const {
        x,
        y,
        radius,
        teeth = 14,
        angle = 0,
        direction = 1,
        material = "brass",
        spokes = 5,
        hasRivets = true,
        isFrozen = false,
        isFrozenByParent = false,
        alpha = 1,
      } = opts;
      const frozenVisual = Boolean(isFrozen || isFrozenByParent);
      const outerR = radius;
      const rootR = outerR - Math.max(5.5, outerR * 0.145);
      const sprite = this._getGearSprite(outerR, teeth, material, spokes, hasRivets, direction, frozenVisual);

      ctx.save();
      ctx.globalAlpha = alpha;
      ctx.translate(x, y);

      // Soft drop shadow behind gear
      ctx.fillStyle = "rgba(0, 0, 0, 0.34)";
      ctx.beginPath();
      ctx.arc(3, 5, outerR * 0.94, 0, Math.PI * 2);
      ctx.fill();

      // Blit cached HiDPI metallic gear wheel rotated at current angle
      ctx.save();
      ctx.rotate(angle);
      ctx.drawImage(sprite.canvas, -sprite.pad, -sprite.pad, sprite.size, sprite.size);
      ctx.restore();

      // Frozen stasis ring, interaction-zone aura, & countdown arc
      if (opts.playerInRange && !opts.isHazard) {
        ctx.strokeStyle = "rgba(255, 224, 130, 0.5)";
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.arc(0, 0, outerR + 7, 0, Math.PI * 2);
        ctx.stroke();
      }

      if (opts.isHazard && !frozenVisual) {
        ctx.strokeStyle = "rgba(240, 82, 58, 0.72)";
        ctx.lineWidth = 2.6;
        ctx.setLineDash([6, 4]);
        ctx.beginPath();
        ctx.arc(0, 0, outerR + 4, 0, Math.PI * 2);
        ctx.stroke();
        ctx.setLineDash([]);
      }

      if (frozenVisual) {
        ctx.strokeStyle = "rgba(142, 232, 255, 0.45)";
        ctx.lineWidth = 2;
        ctx.setLineDash([5, 4]);
        ctx.beginPath();
        ctx.arc(0, 0, rootR * 0.88, 0, Math.PI * 2);
        ctx.stroke();
        ctx.setLineDash([]);

        if (isFrozen && opts.freezeDuration > 0 && opts.freezeTimer > 0) {
          const ratio = Math.max(0, Math.min(1, opts.freezeTimer / opts.freezeDuration));
          const warningPulse = opts.freezeTimer < 0.85 ? 0.55 + Math.sin(opts.freezeTimer * 18) * 0.45 : 1;
          ctx.strokeStyle = `rgba(142, 232, 255, ${0.9 * warningPulse})`;
          ctx.lineWidth = 3.5;
          ctx.beginPath();
          ctx.arc(0, 0, outerR + 5, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * ratio);
          ctx.stroke();
        }
      }

      ctx.restore();

      // Upright countdown badge above frozen gear
      if (isFrozen && opts.freezeDuration > 0 && opts.freezeTimer > 0) {
        ctx.save();
        ctx.globalAlpha = Math.min(1, alpha + 0.25);
        const label = `${opts.freezeTimer.toFixed(1)}s`;
        ctx.font = "700 11px ui-monospace, SFMono-Regular, Menlo, Consolas, monospace";
        const tw = ctx.measureText(label).width + 10;
        const bx = x - tw / 2;
        const by = y - outerR - 20;
        ctx.fillStyle = "rgba(10, 18, 26, 0.88)";
        ctx.fillRect(bx, by, tw, 16);
        ctx.strokeStyle = "rgba(142, 232, 255, 0.78)";
        ctx.lineWidth = 1;
        ctx.strokeRect(bx, by, tw, 16);
        ctx.fillStyle = "#c8f4ff";
        ctx.textAlign = "center";
        ctx.fillText(label, x, by + 11.5);
        ctx.restore();
      }
    },

    _traceGearOutline(ctx, teeth, rootR, outerR) {
      ctx.beginPath();
      this._traceGearPath(ctx, teeth, rootR, outerR);
    },

    _traceGearPath(ctx, teeth, rootR, outerR) {
      const step = (Math.PI * 2) / teeth;
      for (let i = 0; i < teeth; i++) {
        const base = i * step;
        const a0 = base;
        const a1 = base + step * 0.22;
        const a2 = base + step * 0.34;
        const a3 = base + step * 0.66;
        const a4 = base + step * 0.78;

        if (i === 0) {
          ctx.moveTo(Math.cos(a0) * rootR, Math.sin(a0) * rootR);
        } else {
          ctx.lineTo(Math.cos(a0) * rootR, Math.sin(a0) * rootR);
        }
        ctx.lineTo(Math.cos(a1) * rootR, Math.sin(a1) * rootR);
        ctx.lineTo(Math.cos(a2) * outerR, Math.sin(a2) * outerR);
        ctx.lineTo(Math.cos(a3) * outerR, Math.sin(a3) * outerR);
        ctx.lineTo(Math.cos(a4) * rootR, Math.sin(a4) * rootR);
      }
      ctx.closePath();
    },

    /**
     * Reusable animated pendulum drawing function.
     * @param {CanvasRenderingContext2D} ctx
     * @param {{
     *   pivotX: number,
     *   pivotY: number,
     *   length: number,
     *   angle: number,
     *   bobRadius?: number,
     *   material?: "brass"|"copper"|"bronze",
     *   glowIntensity?: number
     * }} opts
     */
    drawPendulum(ctx, opts) {
      const {
        pivotX,
        pivotY,
        length,
        angle,
        bobRadius = 26,
        material = "brass",
        glowIntensity = 0,
      } = opts;
      const mat = METALLIC_MATERIALS[material] || METALLIC_MATERIALS.brass;

      ctx.save();
      ctx.translate(pivotX, pivotY);

      // Subtle swept bronze motion arc behind the swinging pendulum bob
      const velGlow = Math.min(0.28, (Math.cos(angle * 2.5) * 0.14) + 0.08);
      ctx.strokeStyle = `rgba(217, 164, 65, ${velGlow})`;
      ctx.lineWidth = bobRadius * 0.42;
      ctx.lineCap = "round";
      ctx.beginPath();
      ctx.arc(0, 0, length, Math.PI / 2 + angle - 0.12, Math.PI / 2 + angle + 0.12);
      ctx.stroke();

      ctx.rotate(angle);

      // Shadow behind pendulum rod & bob
      ctx.strokeStyle = "rgba(0, 0, 0, 0.45)";
      ctx.lineWidth = 8;
      ctx.beginPath();
      ctx.moveTo(4, 12);
      ctx.lineTo(4, length);
      ctx.stroke();

      // Dual brass/iron rod
      ctx.strokeStyle = mat.dark;
      ctx.lineWidth = 6;
      ctx.beginPath();
      ctx.moveTo(0, 10);
      ctx.lineTo(0, length);
      ctx.stroke();

      ctx.strokeStyle = mat.light;
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(-1, 10);
      ctx.lineTo(-1, length);
      ctx.stroke();

      // Regulator collar partway down the rod
      ctx.fillStyle = mat.mid;
      ctx.fillRect(-6, length * 0.56, 12, 8);
      ctx.strokeStyle = mat.dark;
      ctx.lineWidth = 1.2;
      ctx.strokeRect(-6, length * 0.56, 12, 8);

      // Warm glow aura around bob during strobe flash
      if (glowIntensity > 0.02) {
        const aura = ctx.createRadialGradient(0, length, bobRadius * 0.4, 0, length, bobRadius * 2.2);
        aura.addColorStop(0, `rgba(255, 212, 121, ${0.42 * glowIntensity})`);
        aura.addColorStop(1, "rgba(255, 190, 77, 0)");
        ctx.fillStyle = aura;
        ctx.beginPath();
        ctx.arc(0, length, bobRadius * 2.2, 0, Math.PI * 2);
        ctx.fill();
      }

      // Pendulum bob disc
      ctx.fillStyle = this.createMetallicGradient(ctx, 0, length, bobRadius, material);
      ctx.beginPath();
      ctx.arc(0, length, bobRadius, 0, Math.PI * 2);
      ctx.fill();

      // Decorative inner copper ring on bob
      ctx.strokeStyle = material === "brass" ? CONFIG.PALETTE.copperMid : CONFIG.PALETTE.brassLight;
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.arc(0, length, bobRadius * 0.62, 0, Math.PI * 2);
      ctx.stroke();

      ctx.strokeStyle = mat.dark;
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(0, length, bobRadius, 0, Math.PI * 2);
      ctx.stroke();

      // Finial tip below bob
      ctx.fillStyle = mat.mid;
      ctx.beginPath();
      ctx.moveTo(-4, length + bobRadius - 1);
      ctx.lineTo(4, length + bobRadius - 1);
      ctx.lineTo(0, length + bobRadius + 11);
      ctx.closePath();
      ctx.fill();

      ctx.restore();
    },

    /**
     * Reusable antique clock & cuckoo stroboscope timepiece renderer.
     * @param {CanvasRenderingContext2D} ctx
     * @param {{
     *   x: number,
     *   y: number,
     *   radius: number,
     *   hourAngle: number,
     *   minuteAngle: number,
     *   shutterAngle?: number,
     *   material?: "brass"|"copper"|"bronze",
     *   variant?: "cuckooMaster"|"wall",
     *   glowIntensity?: number
     * }} opts
     */
    drawAntiqueClock(ctx, opts) {
      const {
        x,
        y,
        radius,
        hourAngle,
        minuteAngle,
        shutterAngle = 0,
        material = "brass",
        variant = "wall",
        glowIntensity = 0,
        showCuckooWeights = true,
      } = opts;

      const mat = METALLIC_MATERIALS[material] || METALLIC_MATERIALS.brass;

      ctx.save();
      ctx.translate(x, y);

      // Carved dark-oak cuckoo clock gable housing for the master centerpiece
      if (variant === "cuckooMaster") {
        this._drawCuckooGableCase(ctx, radius, glowIntensity, showCuckooWeights);
      }

      // Drop shadow
      ctx.fillStyle = "rgba(0, 0, 0, 0.45)";
      ctx.beginPath();
      ctx.arc(4, 6, radius + 6, 0, Math.PI * 2);
      ctx.fill();

      // Outer brass/copper bezel
      ctx.fillStyle = this.createMetallicGradient(ctx, 0, 0, radius + 8, material);
      ctx.beginPath();
      ctx.arc(0, 0, radius + 8, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = mat.dark;
      ctx.lineWidth = 2.5;
      ctx.stroke();

      // Clock face
      const faceR = radius - 6;
      if (variant === "cuckooMaster") {
        const faceGrad = ctx.createRadialGradient(0, 0, 14, 0, 0, faceR);
        faceGrad.addColorStop(0, `rgba(68, 42, 20, ${0.95})`);
        faceGrad.addColorStop(0.65, "#1f120a");
        faceGrad.addColorStop(1, "#120a05");
        ctx.fillStyle = faceGrad;
      } else {
        const faceGrad = ctx.createRadialGradient(-faceR * 0.2, -faceR * 0.2, 6, 0, 0, faceR);
        faceGrad.addColorStop(0, "#f5e6c4");
        faceGrad.addColorStop(0.8, "#d4bc8e");
        faceGrad.addColorStop(1, "#9b7d4e");
        ctx.fillStyle = faceGrad;
      }
      ctx.beginPath();
      ctx.arc(0, 0, faceR, 0, Math.PI * 2);
      ctx.fill();

      // Rotating stroboscope shutter vanes on the master clock
      if (variant === "cuckooMaster") {
        ctx.save();
        ctx.rotate(shutterAngle);
        const slots = 16;
        for (let i = 0; i < slots; i++) {
          const a = (i / slots) * Math.PI * 2;
          ctx.save();
          ctx.rotate(a);
          const alphaBase = i % 2 === 0 ? 0.24 : 0.13;
          ctx.fillStyle =
            i % 2 === 0
              ? `rgba(255, 196, 86, ${alphaBase + glowIntensity * 0.28})`
              : `rgba(196, 104, 53, ${alphaBase + glowIntensity * 0.16})`;
          ctx.beginPath();
          ctx.moveTo(faceR * 0.26, -5);
          ctx.lineTo(faceR * 0.88, -13);
          ctx.lineTo(faceR * 0.88, 13);
          ctx.lineTo(faceR * 0.26, 5);
          ctx.closePath();
          ctx.fill();
          ctx.restore();
        }
        ctx.restore();

        // Inner brass chapter ring
        ctx.strokeStyle = `rgba(255, 212, 121, ${0.42 + glowIntensity * 0.45})`;
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.arc(0, 0, faceR * 0.72, 0, Math.PI * 2);
        ctx.stroke();
      }

      // 12-hour markers
      for (let i = 0; i < 12; i++) {
        const a = (i / 12) * Math.PI * 2;
        const inner = i % 3 === 0 ? faceR * 0.77 : faceR * 0.86;
        ctx.strokeStyle =
          variant === "cuckooMaster"
            ? i % 3 === 0
              ? CONFIG.PALETTE.brassLight
              : CONFIG.PALETTE.parchment
            : "#2d1c0f";
        ctx.lineWidth = i % 3 === 0 ? 3 : 1.5;
        ctx.beginPath();
        ctx.moveTo(Math.cos(a) * inner, Math.sin(a) * inner);
        ctx.lineTo(Math.cos(a) * (faceR - 3), Math.sin(a) * (faceR - 3));
        ctx.stroke();
      }

      // Ornate clock hands
      const handColorMain = variant === "cuckooMaster" ? CONFIG.PALETTE.parchment : "#23150a";
      const handColorSec = variant === "cuckooMaster" ? CONFIG.PALETTE.amberGlow : "#8c2d19";
      this._drawClockHand(ctx, hourAngle, faceR * 0.54, Math.max(3, radius * 0.036), handColorMain);
      this._drawClockHand(ctx, minuteAngle, faceR * 0.78, Math.max(2, radius * 0.022), handColorSec);

      // Center pin
      ctx.fillStyle = mat.light;
      ctx.beginPath();
      ctx.arc(0, 0, Math.max(4, radius * 0.065), 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = mat.dark;
      ctx.lineWidth = 1.5;
      ctx.stroke();

      // Subtle glass sheen arc
      ctx.strokeStyle = "rgba(255, 245, 220, 0.16)";
      ctx.lineWidth = Math.max(2, radius * 0.04);
      ctx.beginPath();
      ctx.arc(0, 0, faceR * 0.88, -Math.PI * 0.85, -Math.PI * 0.3);
      ctx.stroke();

      ctx.restore();
    },

    _drawCuckooGableCase(ctx, radius, glowIntensity, showCuckooWeights = true) {
      const caseW = radius * 2.35;
      const roofPeakY = -radius * 1.62;
      const eaveY = -radius * 0.82;
      const bottomY = radius * 1.24;

      // Carved dark-oak back housing
      const woodGrad = ctx.createLinearGradient(0, roofPeakY, 0, bottomY);
      woodGrad.addColorStop(0, "#3a2112");
      woodGrad.addColorStop(0.5, "#24130a");
      woodGrad.addColorStop(1, "#140a05");

      ctx.fillStyle = woodGrad;
      ctx.beginPath();
      ctx.moveTo(0, roofPeakY);
      ctx.lineTo(caseW * 0.5, eaveY);
      ctx.lineTo(caseW * 0.44, bottomY);
      ctx.lineTo(-caseW * 0.44, bottomY);
      ctx.lineTo(-caseW * 0.5, eaveY);
      ctx.closePath();
      ctx.fill();
      ctx.strokeStyle = "#5c3820";
      ctx.lineWidth = 3;
      ctx.stroke();

      // Steampunk eaves trim & brass corner finials
      ctx.strokeStyle = "#d9a441";
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.moveTo(-caseW * 0.55, eaveY + 8);
      ctx.lineTo(0, roofPeakY - 10);
      ctx.lineTo(caseW * 0.55, eaveY + 8);
      ctx.stroke();

      // Small arched cuckoo door perched above the main dial
      const doorW = 36;
      const doorH = 42;
      const doorY = -radius * 1.06;
      ctx.fillStyle = `rgba(255, 190, 77, ${0.18 + glowIntensity * 0.38})`;
      ctx.beginPath();
      ctx.arc(0, doorY - doorH * 0.25, doorW / 2, Math.PI, 0, false);
      ctx.lineTo(doorW / 2, doorY + doorH * 0.35);
      ctx.lineTo(-doorW / 2, doorY + doorH * 0.35);
      ctx.closePath();
      ctx.fill();
      ctx.strokeStyle = "#d9a441";
      ctx.lineWidth = 2.5;
      ctx.stroke();

      // Cuckoo silhouette emblem inside door arch
      ctx.fillStyle = "#160c07";
      ctx.beginPath();
      ctx.ellipse(0, doorY + 2, 8, 10, 0, 0, Math.PI * 2);
      ctx.arc(4, doorY - 8, 5, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = "#ffbe4d";
      ctx.beginPath();
      ctx.moveTo(8, doorY - 9);
      ctx.lineTo(14, doorY - 7);
      ctx.lineTo(8, doorY - 5);
      ctx.closePath();
      ctx.fill();

      // Brass pine-cone clock weights (omitted in Level 1 introductory chamber)
      if (showCuckooWeights) {
        for (const wx of [-caseW * 0.28, caseW * 0.28]) {
          ctx.strokeStyle = "#7a5016";
          ctx.lineWidth = 2;
          ctx.setLineDash([4, 3]);
          ctx.beginPath();
          ctx.moveTo(wx, bottomY - 10);
          ctx.lineTo(wx, bottomY + 58);
          ctx.stroke();
          ctx.setLineDash([]);

          ctx.fillStyle = this.createMetallicGradient(ctx, wx, bottomY + 66, 12, "copper");
          ctx.beginPath();
          ctx.ellipse(wx, bottomY + 68, 7, 13, 0, 0, Math.PI * 2);
          ctx.fill();
        }
      }
    },

    _drawClockHand(ctx, angle, length, width, color) {
      ctx.save();
      ctx.rotate(angle - Math.PI / 2);
      ctx.strokeStyle = color;
      ctx.lineWidth = width;
      ctx.lineCap = "round";
      ctx.beginPath();
      ctx.moveTo(-length * 0.16, 0);
      ctx.lineTo(length, 0);
      ctx.stroke();
      ctx.restore();
    },

    /**
     * Reusable wooden platform / attic floorboard segment renderer.
     * Supports broken plank edges (`leftBroken` / `rightBroken`) for boarding gaps.
     * @param {CanvasRenderingContext2D} ctx
     * @param {{
     *   x: number,
     *   y: number,
     *   width: number,
     *   height: number,
     *   planks?: number,
     *   leftBroken?: boolean,
     *   rightBroken?: boolean,
     *   supports?: boolean
     * }} opts
     */
    drawWoodenPlatform(ctx, opts) {
      const {
        x,
        y,
        width,
        height,
        planks = 2,
        leftBroken = false,
        rightBroken = false,
        supports = true,
      } = opts;

      ctx.save();

      // Drop shadow beneath platform
      ctx.fillStyle = "rgba(0, 0, 0, 0.45)";
      ctx.fillRect(x + 4, y + 6, width - 4, height);

      // Optional timber support corbels underneath
      if (supports && width >= 110) {
        const corbelPositions = [x + 28, x + width - 48];
        for (const cx of corbelPositions) {
          ctx.fillStyle = "#26150b";
          ctx.beginPath();
          ctx.moveTo(cx, y + height);
          ctx.lineTo(cx + 22, y + height);
          ctx.lineTo(cx + 6, y + height + 22);
          ctx.lineTo(cx, y + height + 22);
          ctx.closePath();
          ctx.fill();
          ctx.strokeStyle = "#120905";
          ctx.lineWidth = 1.5;
          ctx.stroke();
        }
      }

      // Main wooden platform body (with splintered polygon ends if bordering a boarding gap)
      const woodGrad = ctx.createLinearGradient(0, y, 0, y + height);
      woodGrad.addColorStop(0, "#56341d");
      woodGrad.addColorStop(0.25, "#3f2413");
      woodGrad.addColorStop(1, "#221209");

      ctx.fillStyle = woodGrad;
      this._tracePlatformContour(ctx, x, y, width, height, leftBroken, rightBroken);
      ctx.fill();

      // Top golden highlight edge catching attic lantern light
      ctx.strokeStyle = opts.isSafeBoarding
        ? "rgba(134, 236, 172, 0.56)"
        : "rgba(255, 206, 120, 0.38)";
      ctx.lineWidth = opts.isSafeBoarding ? 2.6 : 2;
      ctx.beginPath();
      ctx.moveTo(leftBroken ? x + 6 : x, y + 1);
      ctx.lineTo(rightBroken ? x + width - 6 : x + width, y + 1);
      ctx.stroke();

      // Horizontal plank seams & vertical plank joins
      const plankH = height / planks;
      for (let p = 1; p < planks; p++) {
        const py = y + p * plankH;
        ctx.strokeStyle = "rgba(10, 5, 2, 0.75)";
        ctx.lineWidth = 1.5;
        ctx.beginPath();
        ctx.moveTo(x + 4, py);
        ctx.lineTo(x + width - 4, py);
        ctx.stroke();
      }

      const segmentStep = 84;
      for (let sx = x + segmentStep; sx < x + width - 24; sx += segmentStep) {
        ctx.strokeStyle = "rgba(12, 6, 3, 0.55)";
        ctx.lineWidth = 1.2;
        ctx.beginPath();
        ctx.moveTo(sx, y + 2);
        ctx.lineTo(sx, y + height - 2);
        ctx.stroke();

        // Brass/iron nails beside seam
        ctx.fillStyle = "#b88a3a";
        ctx.beginPath();
        ctx.arc(sx - 6, y + 7, 1.6, 0, Math.PI * 2);
        ctx.arc(sx + 6, y + 7, 1.6, 0, Math.PI * 2);
        ctx.fill();
      }

      // Cast-iron end brackets on intact edges
      if (!leftBroken) {
        this._drawPlatformBracket(ctx, x, y, height);
      }
      if (!rightBroken) {
        this._drawPlatformBracket(ctx, x + width - 12, y, height);
      }

      // Outer dark wood contour
      ctx.strokeStyle = "#120904";
      ctx.lineWidth = 1.8;
      this._tracePlatformContour(ctx, x, y, width, height, leftBroken, rightBroken);
      ctx.stroke();

      ctx.restore();
    },

    _tracePlatformContour(ctx, x, y, width, height, leftBroken, rightBroken) {
      ctx.beginPath();
      if (leftBroken) {
        ctx.moveTo(x + 6, y);
        ctx.lineTo(x, y + height * 0.32);
        ctx.lineTo(x + 8, y + height * 0.65);
        ctx.lineTo(x - 2, y + height);
      } else {
        ctx.moveTo(x, y);
        ctx.lineTo(x, y + height);
      }

      if (rightBroken) {
        ctx.lineTo(x + width + 2, y + height);
        ctx.lineTo(x + width - 7, y + height * 0.62);
        ctx.lineTo(x + width + 1, y + height * 0.3);
        ctx.lineTo(x + width - 6, y);
      } else {
        ctx.lineTo(x + width, y + height);
        ctx.lineTo(x + width, y);
      }
      ctx.closePath();
    },

    _drawPlatformBracket(ctx, x, y, height) {
      ctx.fillStyle = "#2b2724";
      ctx.fillRect(x, y, 12, height);
      ctx.strokeStyle = "#5b534c";
      ctx.lineWidth = 1;
      ctx.strokeRect(x, y, 12, height);
      ctx.fillStyle = "#d9a441";
      ctx.beginPath();
      ctx.arc(x + 6, y + 6, 1.8, 0, Math.PI * 2);
      ctx.arc(x + 6, y + height - 6, 1.8, 0, Math.PI * 2);
      ctx.fill();
    },

    /**
     * Reusable boarding gap renderer exposing sub-floor joists & iron struts.
     * @param {CanvasRenderingContext2D} ctx
     * @param {{ x: number, y: number, width: number, height: number }} opts
     */
    drawBoardingGap(ctx, opts) {
      const { x, y, width, height } = opts;
      ctx.save();

      // Deep dark void behind missing boards
      const voidGrad = ctx.createLinearGradient(0, y, 0, y + height + 26);
      voidGrad.addColorStop(0, "rgba(6, 3, 2, 0.94)");
      voidGrad.addColorStop(1, "rgba(14, 8, 5, 0.65)");
      ctx.fillStyle = voidGrad;
      ctx.fillRect(x, y, width, height + 18);

      // Exposed iron support strut / joist running beneath the gap
      ctx.fillStyle = "#2b2522";
      ctx.fillRect(x - 6, y + height * 0.44, width + 12, 10);
      ctx.strokeStyle = "#4d443d";
      ctx.lineWidth = 1.2;
      ctx.strokeRect(x - 6, y + height * 0.44, width + 12, 10);

      // Rivets along exposed sub-joist
      const rivetStep = 24;
      ctx.fillStyle = "#9b7232";
      for (let rx = x + 12; rx < x + width - 8; rx += rivetStep) {
        ctx.beginPath();
        ctx.arc(rx, y + height * 0.44 + 5, 1.8, 0, Math.PI * 2);
        ctx.fill();
      }

      // Subtle dashed safety/gap indicator edge on the sub-beam
      ctx.strokeStyle = "rgba(217, 164, 65, 0.22)";
      ctx.lineWidth = 1;
      ctx.setLineDash([4, 4]);
      ctx.beginPath();
      ctx.moveTo(x + 4, y + 3);
      ctx.lineTo(x + width - 4, y + 3);
      ctx.stroke();
      ctx.setLineDash([]);

      ctx.restore();
    },

    /**
     * Hanging brass filament lantern with warm golden radial glow.
     * @param {CanvasRenderingContext2D} ctx
     * @param {{ x: number, y: number, chainLen: number, swayAngle: number, flashIntensity: number }} opts
     */
    drawLantern(ctx, opts) {
      const { x, y, chainLen, swayAngle, flashIntensity } = opts;

      ctx.save();
      ctx.translate(x, y);
      ctx.rotate(swayAngle);

      // Suspension chain
      ctx.strokeStyle = "#594326";
      ctx.lineWidth = 2.5;
      ctx.setLineDash([5, 3]);
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.lineTo(0, chainLen);
      ctx.stroke();
      ctx.setLineDash([]);

      const ly = chainLen;

      // Warm radial golden light pool
      const glowRadius = 175 + flashIntensity * 45;
      const glow = ctx.createRadialGradient(0, ly + 16, 8, 0, ly + 16, glowRadius);
      glow.addColorStop(0, `rgba(255, 224, 140, ${0.42 + flashIntensity * 0.2})`);
      glow.addColorStop(0.35, `rgba(255, 174, 66, ${0.18 + flashIntensity * 0.12})`);
      glow.addColorStop(1, "rgba(255, 145, 36, 0)");
      ctx.fillStyle = glow;
      ctx.beginPath();
      ctx.arc(0, ly + 16, glowRadius, 0, Math.PI * 2);
      ctx.fill();

      // Brass lantern cap & base
      ctx.fillStyle = this.createMetallicGradient(ctx, 0, ly + 4, 18, "brass");
      ctx.beginPath();
      ctx.moveTo(-14, ly + 6);
      ctx.lineTo(14, ly + 6);
      ctx.lineTo(8, ly);
      ctx.lineTo(-8, ly);
      ctx.closePath();
      ctx.fill();

      // Glowing glass chamber
      ctx.fillStyle = "rgba(255, 220, 128, 0.88)";
      ctx.fillRect(-9, ly + 6, 18, 22);
      ctx.strokeStyle = "#6e4410";
      ctx.lineWidth = 2;
      ctx.strokeRect(-9, ly + 6, 18, 22);

      // Filament core
      ctx.fillStyle = "#fff6db";
      ctx.beginPath();
      ctx.arc(0, ly + 17, 4.2, 0, Math.PI * 2);
      ctx.fill();

      // Lantern bottom finial
      ctx.fillStyle = "#8d6334";
      ctx.fillRect(-12, ly + 28, 24, 5);

      ctx.restore();
    },

    /**
     * Renders floating golden dust motes, warm strobe illumination, and soft edge vignette.
     */
    drawAtmosphere(ctx, width, height, flashIntensity, dustMotes) {
      // Drifting dust motes illuminated by golden attic light (batched fill per frame)
      ctx.save();
      const baseAlpha = Math.min(0.95, 0.24 + flashIntensity * 0.32);
      ctx.fillStyle = `rgba(255, 222, 142, ${baseAlpha})`;
      ctx.beginPath();
      for (const mote of dustMotes) {
        ctx.moveTo(mote.x + mote.size, mote.y);
        ctx.arc(mote.x, mote.y, mote.size, 0, Math.PI * 2);
      }
      ctx.fill();
      ctx.restore();

      // Warm golden strobe flash wash across the workshop (kept subtle so scene stays legible)
      if (flashIntensity > 0.01) {
        const flashGrad = ctx.createRadialGradient(width / 2, height * 0.44, 40, width / 2, height * 0.44, 640);
        flashGrad.addColorStop(0, `rgba(255, 232, 168, ${flashIntensity * 0.12})`);
        flashGrad.addColorStop(0.6, `rgba(255, 180, 72, ${flashIntensity * 0.05})`);
        flashGrad.addColorStop(1, "rgba(0, 0, 0, 0)");
        ctx.fillStyle = flashGrad;
        ctx.fillRect(0, 0, width, height);
      }

      // Soft attic corner vignette cached on offscreen canvas
      const vigKey = `${width}x${height}`;
      let vigCanvas = this._vignetteCache.get(vigKey);
      if (!vigCanvas) {
        vigCanvas = document.createElement("canvas");
        vigCanvas.width = width;
        vigCanvas.height = height;
        const vctx = vigCanvas.getContext("2d");
        const vig = vctx.createRadialGradient(width / 2, height / 2, width * 0.28, width / 2, height / 2, width * 0.68);
        vig.addColorStop(0, "rgba(0, 0, 0, 0)");
        vig.addColorStop(1, "rgba(6, 3, 2, 0.56)");
        vctx.fillStyle = vig;
        vctx.fillRect(0, 0, width, height);
        this._vignetteCache.set(vigKey, vigCanvas);
      }
      ctx.drawImage(vigCanvas, 0, 0, width, height);
    },

    /**
     * Draws a brass & emerald voltaic safe charging pad on a wooden platform.
     * @param {CanvasRenderingContext2D} ctx
     * @param {{ x: number, y: number, width: number, height: number, label?: string }} zone
     * @param {number} elapsed
     * @param {boolean} isPlayerInside
     */
    drawSafeRechargeZone(ctx, zone, elapsed, isPlayerInside) {
      const cx = zone.x + zone.width / 2;
      const baseY = zone.y + zone.height;
      const pulse = 0.65 + Math.sin(elapsed * 4) * 0.2;

      ctx.save();

      // Soft vertical recharge aura field
      const fieldGrad = ctx.createLinearGradient(0, zone.y, 0, baseY);
      fieldGrad.addColorStop(0, "rgba(104, 232, 156, 0)");
      fieldGrad.addColorStop(
        1,
        isPlayerInside
          ? `rgba(116, 245, 168, ${0.34 * pulse})`
          : `rgba(92, 204, 138, ${0.15 * pulse})`
      );
      ctx.fillStyle = fieldGrad;
      ctx.fillRect(zone.x + 6, zone.y, zone.width - 12, zone.height);

      // Brass-copper base plate bolted onto the floorboards
      ctx.fillStyle = this.createMetallicGradient(ctx, cx, baseY - 4, zone.width * 0.45, "brass");
      ctx.fillRect(zone.x + 4, baseY - 7, zone.width - 8, 7);
      ctx.strokeStyle = "#2b1908";
      ctx.lineWidth = 1.4;
      ctx.strokeRect(zone.x + 4, baseY - 7, zone.width - 8, 7);

      // Twin induction coils at pad edges
      for (const coilX of [zone.x + 11, zone.x + zone.width - 11]) {
        ctx.fillStyle = this.createMetallicGradient(ctx, coilX, baseY - 14, 10, "copper");
        ctx.fillRect(coilX - 4, baseY - 21, 8, 14);
        ctx.fillStyle = isPlayerInside ? "#b8ffd6" : "#7ee0a6";
        ctx.beginPath();
        ctx.arc(coilX, baseY - 23, isPlayerInside ? 4 : 3, 0, Math.PI * 2);
        ctx.fill();
      }

      // Rising energy particles inside the safe zone
      for (let i = 0; i < 4; i++) {
        const phase = ((elapsed * (isPlayerInside ? 1.4 : 0.7) + i * 0.25) % 1);
        const py = baseY - 10 - phase * (zone.height - 12);
        const px = cx + Math.sin(elapsed * 3 + i * 2) * (zone.width * 0.26);
        ctx.fillStyle = `rgba(148, 255, 190, ${(1 - phase) * (isPlayerInside ? 0.85 : 0.45)})`;
        ctx.beginPath();
        ctx.arc(px, py, isPlayerInside ? 2.4 : 1.7, 0, Math.PI * 2);
        ctx.fill();
      }

      // Compact pad label
      ctx.font = "700 9.5px system-ui, -apple-system, sans-serif";
      ctx.textAlign = "center";
      ctx.fillStyle = isPlayerInside ? "#c6ffe0" : "rgba(176, 238, 200, 0.72)";
      ctx.fillText(isPlayerInside ? "RECHARGING" : (zone.label || "CHARGE PAD"), cx, baseY + 11);

      ctx.restore();
    },

    /**
     * Draws a gear-driven moving wooden platform along its iron track rail,
     * showing clear visual link to its driving gear and LOCKED status when frozen.
     * @param {CanvasRenderingContext2D} ctx
     * @param {object} platform
     * @param {GearSystem|null} gearSystem
     */
    drawMovingPlatform(ctx, platform, gearSystem) {
      const driver =
        platform.drivenByGearId && gearSystem
          ? gearSystem.getGear(platform.drivenByGearId)
          : null;
      const isLocked = Boolean(platform.isLocked);

      ctx.save();

      // Track rail along movement span
      ctx.strokeStyle = isLocked ? "rgba(142, 232, 255, 0.45)" : "rgba(217, 164, 65, 0.34)";
      ctx.lineWidth = 3;
      ctx.setLineDash([6, 5]);
      ctx.beginPath();
      if (platform.axis === "y") {
        const cx = platform.x + platform.width / 2;
        ctx.moveTo(cx, platform.minPos + platform.height / 2);
        ctx.lineTo(cx, platform.maxPos + platform.height / 2);
      } else {
        const cy = platform.y + platform.height / 2;
        ctx.moveTo(platform.minPos, cy);
        ctx.lineTo(platform.maxPos + platform.width, cy);
      }
      ctx.stroke();
      ctx.setLineDash([]);

      // Subtle mechanical linkage to its driving gear
      if (driver) {
        ctx.strokeStyle = isLocked
          ? "rgba(142, 232, 255, 0.32)"
          : "rgba(255, 190, 77, 0.16)";
        ctx.lineWidth = isLocked ? 1.8 : 1.2;
        ctx.beginPath();
        ctx.moveTo(driver.x, driver.y);
        ctx.lineTo(platform.x + platform.width / 2, platform.y + platform.height / 2);
        ctx.stroke();
      }

      // Draw the wooden shuttle deck
      this.drawWoodenPlatform(ctx, {
        x: platform.x,
        y: platform.y,
        width: platform.width,
        height: platform.height,
        planks: platform.planks || 1,
        leftBroken: false,
        rightBroken: false,
        supports: false,
        isSafeBoarding: isLocked,
      });

      // Brass/cyan carriage rollers & lock status tag
      const cx = platform.x + platform.width / 2;
      for (const wheelX of [platform.x + 16, platform.x + platform.width - 16]) {
        ctx.fillStyle = isLocked ? "#8ee8ff" : CONFIG.PALETTE.brassMid;
        ctx.beginPath();
        ctx.arc(wheelX, platform.y + platform.height + 2, 4.5, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = "#1c1209";
        ctx.lineWidth = 1.2;
        ctx.stroke();
      }

      const badge = isLocked
        ? "LOCKED • SAFE"
        : platform.drivenByGearId
          ? `GEAR ${platform.drivenByGearId.toUpperCase()}`
          : "MOVING";
      ctx.font = "700 9.5px ui-monospace, SFMono-Regular, Menlo, Consolas, monospace";
      ctx.textAlign = "center";
      const tw = ctx.measureText(badge).width + 10;
      const bx = cx - tw / 2;
      const by = platform.y - 16;
      ctx.fillStyle = isLocked ? "rgba(10, 22, 30, 0.9)" : "rgba(22, 13, 8, 0.85)";
      ctx.fillRect(bx, by, tw, 14);
      ctx.strokeStyle = isLocked ? "rgba(142, 232, 255, 0.82)" : "rgba(217, 164, 65, 0.52)";
      ctx.lineWidth = 1;
      ctx.strokeRect(bx, by, tw, 14);
      ctx.fillStyle = isLocked ? "#c8f4ff" : CONFIG.PALETTE.brassLight;
      ctx.fillText(badge, cx, by + 10);

      ctx.restore();
    },

    /**
     * Draws the small steampunk clockmaker character with standing, walking, and jumping animations.
     * @param {CanvasRenderingContext2D} ctx
     * @param {object} player
     */
    drawClockmakerPlayer(ctx, player) {
      // High-speed dash afterimage trail
      if (player.dashTrail && player.dashTrail.length > 0) {
        for (const ghost of player.dashTrail) {
          ctx.save();
          ctx.globalAlpha = ghost.alpha * 0.42;
          ctx.fillStyle = "#ffcf6e";
          ctx.beginPath();
          ctx.roundRect(ghost.x + 3, ghost.y + 6, player.width - 6, player.height - 8, 6);
          ctx.fill();
          ctx.restore();
        }
      }
      // Footstep & landing dust puffs
      for (const puff of player.dustPuffs) {
        ctx.save();
        ctx.fillStyle = `rgba(224, 192, 138, ${puff.alpha})`;
        ctx.beginPath();
        ctx.arc(puff.x, puff.y, puff.radius, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      }

      const cx = player.x + player.width / 2;
      const bottomY = player.y + player.height;
      const isWalking = player.animState === "walk";
      const isJumping = player.animState === "jump";

      // Subtle breathing bob while standing, lively stride bob while walking
      const idleBob = player.animState === "idle" ? Math.sin(player.animTimer * 3.2) * 1.3 : 0;
      const walkBob = isWalking ? -Math.abs(Math.sin(player.walkCycle)) * 3.2 : 0;
      const bodyTilt = isWalking
        ? 0.08
        : isJumping
          ? Math.max(-0.14, Math.min(0.14, player.vy * 0.00016))
          : 0;

      // Ground contact shadow when grounded
      if (player.isGrounded) {
        ctx.save();
        ctx.fillStyle = "rgba(0, 0, 0, 0.38)";
        ctx.beginPath();
        ctx.ellipse(cx, bottomY + 1, 14 * player.squashX, 4, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      }

      ctx.save();
      ctx.translate(cx, bottomY);
      ctx.scale(player.facing * player.squashX, player.squashY);

      if (player.respawnFlash > 0) {
        ctx.globalAlpha = 0.55 + Math.sin(player.respawnFlash * 32) * 0.45;
      }

      // Compute leg and arm angles per animation state
      let frontLegAngle = 0;
      let backLegAngle = 0;
      let frontArmAngle = 0.12;
      let backArmAngle = -0.15;

      if (isWalking) {
        const swing = Math.sin(player.walkCycle);
        frontLegAngle = swing * 0.52;
        backLegAngle = -swing * 0.52;
        frontArmAngle = -swing * 0.46;
        backArmAngle = swing * 0.46;
      } else if (isJumping) {
        if (player.vy < 0) {
          frontLegAngle = -0.35;
          backLegAngle = 0.28;
          frontArmAngle = -0.68;
          backArmAngle = 0.48;
        } else {
          frontLegAngle = 0.22;
          backLegAngle = -0.18;
          frontArmAngle = -0.38;
          backArmAngle = 0.35;
        }
      } else {
        frontArmAngle = 0.08 + Math.sin(player.animTimer * 2.2) * 0.04;
      }

      ctx.translate(0, idleBob + walkBob);
      ctx.rotate(bodyTilt);

      // Wind-up brass key & fluttering coat-tail scarf behind the clockmaker coat
      ctx.save();
      const speedRatio = Math.min(1, Math.abs(player.vx) / 320);
      const flutter = Math.sin(player.animTimer * (9 + speedRatio * 10)) * (2.5 + speedRatio * 3.5);
      ctx.strokeStyle = "#5c2718";
      ctx.lineWidth = 4.2;
      ctx.lineCap = "round";
      ctx.beginPath();
      ctx.moveTo(-6, -29);
      ctx.quadraticCurveTo(-13 - speedRatio * 6, -27 + flutter * 0.5, -17 - speedRatio * 9, -24 + flutter);
      ctx.stroke();

      ctx.translate(-9, -23);
      ctx.strokeStyle = "#b8822b";
      ctx.lineWidth = 2.4;
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.lineTo(-7, 0);
      ctx.stroke();

      const keySpin = Math.cos(player.keyAngle);
      ctx.fillStyle = this.createMetallicGradient(ctx, -9, 0, 5, "brass");
      ctx.beginPath();
      ctx.ellipse(-9, -3.2 * keySpin, 2.8, Math.max(1.2, Math.abs(3.2 * keySpin)), 0, 0, Math.PI * 2);
      ctx.ellipse(-9, 3.2 * keySpin, 2.8, Math.max(1.2, Math.abs(3.2 * keySpin)), 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();

      // Back arm
      this._drawPlayerLimb(ctx, -2, -26, backArmAngle, 10, "#4a2a19", "#d9b48f");

      // Back & front legs with brass-buckled boots
      this._drawPlayerLeg(ctx, -3, -13, backLegAngle);
      this._drawPlayerLeg(ctx, 3, -13, frontLegAngle);

      // Clockmaker coat & tan leather apron
      ctx.fillStyle = "#4d2318";
      ctx.beginPath();
      ctx.roundRect(-9, -30, 18, 19, 4);
      ctx.fill();
      ctx.strokeStyle = "#220e09";
      ctx.lineWidth = 1.4;
      ctx.stroke();

      // Leather apron front
      ctx.fillStyle = "#9c6834";
      ctx.beginPath();
      ctx.roundRect(-6, -27, 13, 15, 2.5);
      ctx.fill();

      // Brass belt & pocket-watch chain
      ctx.fillStyle = "#2b190e";
      ctx.fillRect(-9, -18, 18, 3);
      ctx.fillStyle = CONFIG.PALETTE.brassLight;
      ctx.fillRect(0, -18.5, 4, 4);

      ctx.strokeStyle = CONFIG.PALETTE.brassMid;
      ctx.lineWidth = 1.1;
      ctx.beginPath();
      ctx.moveTo(-2, -16);
      ctx.quadraticCurveTo(3, -13, 6, -16);
      ctx.stroke();

      // Warm brass-amber scarf collar
      ctx.fillStyle = "#c46835";
      ctx.beginPath();
      ctx.roundRect(-8, -32, 16, 4.5, 2);
      ctx.fill();

      // Head
      ctx.fillStyle = "#edd0b0";
      ctx.beginPath();
      ctx.arc(1, -37, 7.5, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = "#5c3921";
      ctx.lineWidth = 1.2;
      ctx.stroke();

      // Expressive eye
      ctx.fillStyle = "#1b1009";
      ctx.beginPath();
      ctx.arc(4.8, -37.2, 1.35, 0, Math.PI * 2);
      ctx.fill();

      // Clockmaker hat with brass band & magnifying loupe goggles
      ctx.fillStyle = "#24160e";
      ctx.beginPath();
      ctx.roundRect(-10, -43, 21, 3.2, 1.5);
      ctx.fill();
      ctx.beginPath();
      ctx.roundRect(-7, -51, 15, 9, [4, 4, 0, 0]);
      ctx.fill();

      // Brass hatband
      ctx.fillStyle = CONFIG.PALETTE.brassMid;
      ctx.fillRect(-7, -44.5, 15, 2.2);

      // Brass goggle perched on front brim with glowing cyan-gold lens
      ctx.fillStyle = this.createMetallicGradient(ctx, 5, -45, 4, "brass");
      ctx.beginPath();
      ctx.arc(5.5, -45, 3.6, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = "#7cf4ff";
      ctx.beginPath();
      ctx.arc(5.8, -45, 2, 0, Math.PI * 2);
      ctx.fill();

      // Front arm holding tiny brass tuning wrench
      this._drawPlayerLimb(ctx, 2, -26, frontArmAngle, 11, "#663322", "#edd0b0", true);

      ctx.restore();
    },

    _drawPlayerLimb(ctx, x, y, angle, length, sleeveColor, handColor, hasWrench = false) {
      ctx.save();
      ctx.translate(x, y);
      ctx.rotate(angle);

      ctx.strokeStyle = sleeveColor;
      ctx.lineWidth = 4.2;
      ctx.lineCap = "round";
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.lineTo(0, length);
      ctx.stroke();

      ctx.fillStyle = handColor;
      ctx.beginPath();
      ctx.arc(0, length, 2.4, 0, Math.PI * 2);
      ctx.fill();

      if (hasWrench) {
        ctx.strokeStyle = CONFIG.PALETTE.brassLight;
        ctx.lineWidth = 1.8;
        ctx.beginPath();
        ctx.moveTo(0, length);
        ctx.lineTo(5, length + 4);
        ctx.stroke();
      }

      ctx.restore();
    },

    _drawPlayerLeg(ctx, x, y, angle) {
      ctx.save();
      ctx.translate(x, y);
      ctx.rotate(angle);

      // Trousers
      ctx.strokeStyle = "#2b1d14";
      ctx.lineWidth = 4.6;
      ctx.lineCap = "round";
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.lineTo(0, 9);
      ctx.stroke();

      // Leather boot with brass buckle
      ctx.fillStyle = "#190f0a";
      ctx.beginPath();
      ctx.roundRect(-2.4, 8, 6.8, 5, 1.8);
      ctx.fill();
      ctx.fillStyle = CONFIG.PALETTE.brassMid;
      ctx.fillRect(-1, 8.8, 2.4, 1.5);

      ctx.restore();
    },

    /**
     * Draws the carved brass-and-oak attic exit doorway at the end of a level.
     * @param {CanvasRenderingContext2D} ctx
     * @param {{ x: number, y: number, width: number, height: number, label?: string }} exit
     * @param {number} elapsed
     * @param {boolean} isNear
     */
    drawLevelExit(ctx, exit, elapsed, isNear, isLocked = false, plaqueLabel = "", unlockAnim = 1) {
      const cx = exit.x + exit.width / 2;
      const archR = exit.width / 2;
      const archCY = exit.y + archR;
      const pulse = 0.72 + Math.sin(elapsed * 3.4) * 0.24;
      const openFactor = isLocked ? 0 : Math.max(0, Math.min(1, unlockAnim));

      ctx.save();

      // Warm welcoming golden light halo behind exit doorway (dimmed when sealed)
      const glow = ctx.createRadialGradient(cx, exit.y + exit.height * 0.5, 10, cx, exit.y + exit.height * 0.5, 86 + openFactor * 16);
      if (isLocked) {
        glow.addColorStop(0, "rgba(196, 118, 52, 0.24)");
        glow.addColorStop(1, "rgba(196, 118, 52, 0)");
      } else {
        glow.addColorStop(0, `rgba(255, 224, 134, ${(isNear ? 0.62 : 0.38 * pulse) * Math.max(0.35, openFactor)})`);
        glow.addColorStop(1, "rgba(255, 180, 72, 0)");
      }
      ctx.fillStyle = glow;
      ctx.beginPath();
      ctx.arc(cx, exit.y + exit.height * 0.5, 92, 0, Math.PI * 2);
      ctx.fill();

      // Arched brass doorframe
      ctx.fillStyle = "#160d07";
      ctx.beginPath();
      ctx.arc(cx, archCY, archR, Math.PI, 0, false);
      ctx.lineTo(exit.x + exit.width, exit.y + exit.height);
      ctx.lineTo(exit.x, exit.y + exit.height);
      ctx.closePath();
      ctx.fill();

      // Inner portal glow (sealed copper-shadow vs animated open golden portal)
      const innerGrad = ctx.createLinearGradient(0, exit.y, 0, exit.y + exit.height);
      if (isLocked) {
        innerGrad.addColorStop(0, "rgba(92, 50, 26, 0.58)");
        innerGrad.addColorStop(1, "rgba(38, 20, 12, 0.85)");
      } else {
        innerGrad.addColorStop(0, `rgba(255, 232, 156, ${isNear ? 0.96 : 0.72 * pulse})`);
        innerGrad.addColorStop(1, `rgba(208, 122, 48, ${isNear ? 0.78 : 0.52})`);
      }
      ctx.fillStyle = innerGrad;
      ctx.beginPath();
      ctx.arc(cx, archCY + 3, archR - 6, Math.PI, 0, false);
      ctx.lineTo(exit.x + exit.width - 6, exit.y + exit.height);
      ctx.lineTo(exit.x + 6, exit.y + exit.height);
      ctx.closePath();
      ctx.fill();

      if (isLocked || openFactor < 0.98) {
        // Wrought-iron security crossbar sliding outward cleanly as the exit unseals
        const retract = isLocked ? 0 : openFactor;
        const barAlpha = isLocked ? 1 : Math.max(0, 1 - retract);
        const shift = retract * 22;
        ctx.save();
        ctx.globalAlpha = barAlpha;
        ctx.strokeStyle = "#8d6334";
        ctx.lineWidth = 4;
        ctx.beginPath();
        ctx.moveTo(exit.x + 10 - shift, exit.y + exit.height * 0.44);
        ctx.lineTo(exit.x + exit.width - 10 - shift, exit.y + exit.height * 0.74);
        ctx.moveTo(exit.x + exit.width - 10 + shift, exit.y + exit.height * 0.44);
        ctx.lineTo(exit.x + 10 + shift, exit.y + exit.height * 0.74);
        ctx.stroke();

        ctx.fillStyle = "#d9a441";
        ctx.beginPath();
        ctx.arc(cx, exit.y + exit.height * 0.59, 6.5 * (1 - retract * 0.6), 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = "#1b1008";
        ctx.beginPath();
        ctx.arc(cx, exit.y + exit.height * 0.59, 2.5 * (1 - retract * 0.6), 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      }

      if (!isLocked) {
        // Rising golden sanctuary embers inside the unlocked portal
        const emberSpeed = isNear ? 2.2 : 1.25;
        for (let i = 0; i < 6; i++) {
          const cycle = (elapsed * emberSpeed + i * 0.37) % 1;
          const ex = exit.x + 14 + ((i * 19 + Math.sin(elapsed * 2 + i) * 5) % Math.max(12, exit.width - 28));
          const ey = exit.y + exit.height - 6 - cycle * (exit.height - 18);
          ctx.fillStyle = `rgba(255, 245, 196, ${(1 - cycle) * 0.8})`;
          ctx.beginPath();
          ctx.arc(ex, ey, 1.8 + (1 - cycle) * 1.2, 0, Math.PI * 2);
          ctx.fill();
        }
      }

      // Brass arch trim
      ctx.strokeStyle = isLocked ? CONFIG.PALETTE.copperMid : CONFIG.PALETTE.brassMid;
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.arc(cx, archCY, archR, Math.PI, 0, false);
      ctx.lineTo(exit.x + exit.width, exit.y + exit.height);
      ctx.moveTo(exit.x, exit.y + exit.height);
      ctx.lineTo(exit.x, archCY);
      ctx.stroke();

      // Hanging brass plaque above doorway
      const text = plaqueLabel || exit.label || "EXIT";
      ctx.font = "700 10.5px Georgia, Times New Roman, serif";
      const plaqueW = Math.max(48, Math.min(92, ctx.measureText(text).width + 14));
      ctx.textAlign = "center";
      ctx.fillStyle = "#1b1008";
      ctx.fillRect(cx - plaqueW / 2, exit.y - 22, plaqueW, 17);
      ctx.strokeStyle = isLocked ? CONFIG.PALETTE.copperLight : CONFIG.PALETTE.brassLight;
      ctx.lineWidth = 1.2;
      ctx.strokeRect(cx - plaqueW / 2, exit.y - 22, plaqueW, 17);
      ctx.fillStyle = isLocked ? "#ffc896" : CONFIG.PALETTE.brassLight;
      ctx.fillText(text, cx, exit.y - 10);

      ctx.restore();
    },

    /**
     * Draws an unsynchronized moving cuckoo counterweight obstacle with its guide path,
     * mounting pulley, brass link chain, and cast-iron crimson-trimmed pinecone body.
     */
    drawCuckooWeight(ctx, weight, elapsed) {
      const { x, y, width, height, anchorX, anchorY, pattern } = weight;
      const topY = y - height / 2;

      ctx.save();

      // Subtle dashed movement trajectory hint so timing patterns are clearly readable
      ctx.strokeStyle = "rgba(255, 134, 98, 0.28)";
      ctx.lineWidth = 1.5;
      ctx.setLineDash([5, 5]);
      if (pattern === "vertical") {
        ctx.beginPath();
        ctx.moveTo(anchorX, weight.minY);
        ctx.lineTo(anchorX, weight.maxY);
        ctx.stroke();
      } else if (pattern === "patrol") {
        ctx.strokeStyle = "#4d3826";
        ctx.lineWidth = 4;
        ctx.setLineDash([]);
        ctx.beginPath();
        ctx.moveTo(weight.minX - 10, anchorY);
        ctx.lineTo(weight.maxX + 10, anchorY);
        ctx.stroke();
      } else if (pattern === "pendulum") {
        ctx.beginPath();
        ctx.arc(
          anchorX,
          anchorY,
          weight.length,
          Math.PI / 2 - weight.maxAngle,
          Math.PI / 2 + weight.maxAngle
        );
        ctx.stroke();
      } else if (pattern === "elliptical") {
        ctx.beginPath();
        ctx.ellipse(weight.cx, weight.cy, weight.rx, weight.ry, 0, 0, Math.PI * 2);
        ctx.stroke();
      }
      ctx.setLineDash([]);

      // Overhead pulley wheel at suspension point
      ctx.fillStyle = "#8d6334";
      ctx.beginPath();
      ctx.arc(anchorX, anchorY, 7, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = "#26160a";
      ctx.lineWidth = 1.5;
      ctx.stroke();

      // Suspended brass link chain (non-damaging visual tether)
      ctx.strokeStyle = "#b58334";
      ctx.lineWidth = 2.4;
      ctx.setLineDash([4, 3]);
      ctx.beginPath();
      ctx.moveTo(anchorX, anchorY);
      ctx.lineTo(x, topY);
      ctx.stroke();
      ctx.setLineDash([]);

      // Heavy cast-iron & crimson-bronze pinecone cuckoo weight body
      ctx.translate(x, y);
      if (pattern === "pendulum") {
        ctx.rotate(-weight.currentAngle * 0.45);
      }

      // Subtle crimson danger aura pulse around solid weight obstacle
      const pulse = 0.2 + Math.sin(elapsed * 4.5 + weight.initialPhase) * 0.08;
      ctx.fillStyle = `rgba(235, 86, 58, ${pulse})`;
      ctx.beginPath();
      ctx.ellipse(0, 2, width * 0.68, height * 0.56, 0, 0, Math.PI * 2);
      ctx.fill();

      // Faceted iron pinecone shell
      const bodyGrad = ctx.createLinearGradient(-width / 2, -height / 2, width / 2, height / 2);
      bodyGrad.addColorStop(0, "#4a4341");
      bodyGrad.addColorStop(0.5, "#262120");
      bodyGrad.addColorStop(1, "#120f0e");

      ctx.fillStyle = bodyGrad;
      ctx.beginPath();
      ctx.moveTo(0, -height / 2 + 4);
      ctx.quadraticCurveTo(width * 0.62, -height * 0.16, width * 0.42, height * 0.28);
      ctx.lineTo(0, height / 2);
      ctx.lineTo(-width * 0.42, height * 0.28);
      ctx.quadraticCurveTo(-width * 0.62, -height * 0.16, 0, -height / 2 + 4);
      ctx.closePath();
      ctx.fill();

      ctx.strokeStyle = "#c97a40";
      ctx.lineWidth = 1.6;
      ctx.stroke();

      // Warning crimson collar & bronze pinecone scale bands
      ctx.fillStyle = "#c9402e";
      ctx.fillRect(-width * 0.36, -height * 0.18, width * 0.72, 5);
      ctx.strokeStyle = "rgba(255, 198, 120, 0.45)";
      ctx.lineWidth = 1;
      for (const bandY of [-2, 6, 14]) {
        ctx.beginPath();
        ctx.moveTo(-width * 0.28, bandY);
        ctx.lineTo(0, bandY + 4);
        ctx.lineTo(width * 0.28, bandY);
        ctx.stroke();
      }

      // Top brass suspension loop
      ctx.strokeStyle = CONFIG.PALETTE.brassMid;
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(0, -height / 2 + 2, 4, 0, Math.PI * 2);
      ctx.stroke();

      ctx.restore();
    },

    /**
     * Draws contextual visual tutorial markers (arrows & callouts) for Level 1.
     */
    drawTutorialHintMarker(ctx, x, y, text, elapsed, color = "#ffe08a") {
      const bob = Math.sin(elapsed * 4.2) * 5;
      ctx.save();
      ctx.translate(x, y + bob);

      // Callout pill
      ctx.font = "700 10.5px system-ui, -apple-system, sans-serif";
      const tw = ctx.measureText(text).width + 14;
      ctx.fillStyle = "rgba(18, 10, 5, 0.9)";
      ctx.fillRect(-tw / 2, -28, tw, 18);
      ctx.strokeStyle = color;
      ctx.lineWidth = 1.3;
      ctx.strokeRect(-tw / 2, -28, tw, 18);
      ctx.fillStyle = color;
      ctx.textAlign = "center";
      ctx.fillText(text, 0, -15);

      // Downward pointing chevron arrow
      ctx.beginPath();
      ctx.moveTo(-6, -6);
      ctx.lineTo(6, -6);
      ctx.lineTo(0, 2);
      ctx.closePath();
      ctx.fill();

      ctx.restore();
    },
  };

  /**
   * Lightweight Web Audio API synthesizer for steampunk UI clicks, ticks, and strobe chimes.
   */
  class SoundEngine {
    constructor() {
      this.enabled = true;
      this.musicEnabled = true;
      this.masterMuted = false;
      this.volume = 0.7;
      this.musicVolume = 0.55;
      this.ctx = null;
      this.masterGain = null;
      this.sfxGain = null;
      this.musicGain = null;
      this._musicStep = 0;
      this._musicTimer = 0;
      this._userInteracted = false;

      const markGesture = () => {
        this._userInteracted = true;
        if (this.ctx && this.ctx.state === "suspended") {
          this.ctx.resume().catch(() => { });
        }
      };
      window.addEventListener("pointerdown", markGesture, { passive: true });
      window.addEventListener("keydown", markGesture, { passive: true });
    }

    _ensureContext(forMusic = false) {
      if (this.masterMuted) return null;
      if (forMusic ? !this.musicEnabled : !this.enabled) {
        return null;
      }
      if (!this.ctx) {
        if (!this._userInteracted) {
          return null;
        }
        const AudioCtx = window.AudioContext || window.webkitAudioContext;
        if (AudioCtx) {
          this.ctx = new AudioCtx();
          this.masterGain = this.ctx.createGain();
          this.sfxGain = this.ctx.createGain();
          this.musicGain = this.ctx.createGain();
          this.sfxGain.connect(this.masterGain);
          this.musicGain.connect(this.masterGain);
          this.masterGain.connect(this.ctx.destination);
          this._syncGains();
        }
      }
      if (this.ctx && this.ctx.state === "suspended") {
        this.ctx.resume().catch(() => { });
      }
      return this.ctx;
    }

    _syncGains() {
      if (!this.ctx || !this.masterGain || !this.sfxGain || !this.musicGain) return;
      const t = this.ctx.currentTime;
      this.masterGain.gain.setValueAtTime(this.masterMuted ? 0 : 1, t);
      this.sfxGain.gain.setValueAtTime(this.enabled ? this.volume : 0, t);
      this.musicGain.gain.setValueAtTime(this.musicEnabled ? this.musicVolume * 0.28 : 0, t);
    }

    _playTone({ freq, endFreq = null, dur = 0.1, type = "triangle", vol = 0.12, bus = "sfx", delay = 0 }) {
      const ctx = this._ensureContext(bus === "music");
      if (!ctx) return;
      const dest = bus === "music" ? this.musicGain : this.sfxGain;
      if (!dest) return;

      const now = ctx.currentTime + delay;
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = type;
      osc.frequency.setValueAtTime(freq, now);
      if (endFreq !== null) {
        osc.frequency.exponentialRampToValueAtTime(Math.max(20, endFreq), now + dur);
      }
      gain.gain.setValueAtTime(Math.max(0.0001, vol), now);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + dur);
      osc.connect(gain);
      gain.connect(dest);
      osc.start(now);
      osc.stop(now + dur + 0.02);
    }

    setEnabled(enabled) {
      this.enabled = Boolean(enabled);
      this._syncGains();
    }

    setMusicEnabled(enabled) {
      this.musicEnabled = Boolean(enabled);
      this._syncGains();
    }

    setMasterMuted(muted) {
      this.masterMuted = Boolean(muted);
      this._syncGains();
    }

    setVolume(volume01) {
      this.volume = Math.min(1, Math.max(0, volume01));
      this._syncGains();
    }

    setMusicVolume(volume01) {
      this.musicVolume = Math.min(1, Math.max(0, volume01));
      this._syncGains();
    }

    updateMusic(dt, screen, isActivePlay) {
      if (this.masterMuted || !this.musicEnabled || this.musicVolume <= 0 || !this._userInteracted) {
        return;
      }
      const ctx = this._ensureContext(true);
      if (!ctx || ctx.state !== "running") return;

      // D-minor clockmaker waltz & warm bass ostinato (steampunk atmosphere)
      const stepDur = screen === "PLAYING" && isActivePlay ? 0.42 : 0.56;
      this._musicTimer += dt;
      if (this._musicTimer < stepDur) return;
      this._musicTimer -= stepDur;

      const melody = [
        293.66, 349.23, 440.0, 523.25, 440.0, 349.23,
        293.66, 329.63, 392.0, 466.16, 440.0, 329.63,
      ];
      const bassRoots = [73.42, 73.42, 73.42, 58.27, 58.27, 55.0];
      const idx = this._musicStep % melody.length;
      const bass = bassRoots[Math.floor(idx / 2) % bassRoots.length];
      const levelScale = screen === "PLAYING" && isActivePlay ? 1 : 0.65;

      // Plucked brass music-box note
      this._playTone({
        freq: melody[idx],
        endFreq: melody[idx] * 0.996,
        dur: stepDur * 0.85,
        type: "triangle",
        vol: 0.16 * levelScale,
        bus: "music",
      });

      // Soft warm pipe-organ bass drone every 2 beats
      if (idx % 2 === 0) {
        this._playTone({
          freq: bass,
          dur: stepDur * 1.9,
          type: "sine",
          vol: 0.22 * levelScale,
          bus: "music",
        });
      }

      // Subtle waltz escapement brush on beat 0 & 3
      if (idx % 3 === 0) {
        this._playTone({
          freq: 880,
          endFreq: 440,
          dur: 0.04,
          type: "sine",
          vol: 0.045 * levelScale,
          bus: "music",
        });
      }

      this._musicStep = (this._musicStep + 1) % melody.length;
    }

    playClockTick(isAccent = false) {
      this._playTone({
        freq: isAccent ? 1560 : 1140,
        endFreq: isAccent ? 680 : 520,
        dur: 0.035,
        type: "triangle",
        vol: isAccent ? 0.065 : 0.048,
      });
    }

    playPendulumSwing() {
      this._playTone({ freq: 215, endFreq: 278, dur: 0.16, type: "sine", vol: 0.055 });
      this._playTone({ freq: 659.25, endFreq: 640, dur: 0.18, type: "sine", vol: 0.04, delay: 0.03 });
    }

    playGearRotation() {
      this._playTone({ freq: 370, endFreq: 235, dur: 0.045, type: "triangle", vol: 0.042 });
    }

    playClick() {
      this._playTone({ freq: 520, endFreq: 220, dur: 0.06, type: "triangle", vol: 0.14 });
    }

    playStrobe() {
      this._playTone({ freq: 780, endFreq: 420, dur: 0.17, type: "sine", vol: 0.11 });
      this._playTone({ freq: 1640, endFreq: 900, dur: 0.06, type: "triangle", vol: 0.07 });
    }

    playGearFreeze(chimeSynced = false) {
      this._playTone({ freq: 659.25, dur: 0.24, type: "sine", vol: 0.1 });
      this._playTone({ freq: 987.77, dur: 0.28, type: "triangle", vol: 0.09, delay: 0.03 });
      if (chimeSynced) {
        this._playTone({ freq: 1318.5, dur: 0.36, type: "sine", vol: 0.11, delay: 0.06 });
      }
    }

    playBatteryWarning() {
      this._playTone({ freq: 560, endFreq: 420, dur: 0.09, type: "triangle", vol: 0.12 });
      this._playTone({ freq: 560, endFreq: 390, dur: 0.11, type: "triangle", vol: 0.12, delay: 0.11 });
    }

    playStart() {
      [440, 554.37, 659.25].forEach((freq, idx) => {
        this._playTone({ freq, dur: 0.28, type: "triangle", vol: 0.13, delay: idx * 0.055 });
      });
    }

    playLocked() {
      this._playTone({ freq: 160, endFreq: 95, dur: 0.095, type: "square", vol: 0.08 });
    }

    playJump() {
      this._playTone({ freq: 240, endFreq: 490, dur: 0.115, type: "triangle", vol: 0.1 });
    }

    playLand() {
      this._playTone({ freq: 130, endFreq: 65, dur: 0.065, type: "sine", vol: 0.09 });
    }

    playChimeFreeze() {
      this.playGearFreeze(true);
    }

    playDash() {
      this._playTone({ freq: 340, endFreq: 140, dur: 0.135, type: "sawtooth", vol: 0.08 });
    }

    playLevelComplete() {
      [523.25, 659.25, 783.99, 1046.5].forEach((freq, idx) => {
        this._playTone({ freq, dur: 0.36, type: "triangle", vol: 0.14, delay: idx * 0.08 });
      });
    }

    playWeightHit() {
      this._playTone({ freq: 155, endFreq: 62, dur: 0.23, type: "triangle", vol: 0.18 });
    }

    playGrandFinaleChime() {
      const bellNotes = [
        { freq: 196.0, delay: 0, dur: 1.5, type: "triangle", vol: 0.22 },
        { freq: 392.0, delay: 0.04, dur: 1.3, type: "sine", vol: 0.14 },
        { freq: 523.25, delay: 0.24, dur: 0.9, type: "triangle", vol: 0.14 },
        { freq: 659.25, delay: 0.42, dur: 0.95, type: "triangle", vol: 0.14 },
        { freq: 783.99, delay: 0.62, dur: 1.1, type: "triangle", vol: 0.15 },
        { freq: 1046.5, delay: 0.85, dur: 1.4, type: "sine", vol: 0.16 },
      ];
      bellNotes.forEach((n) => {
        this._playTone({ freq: n.freq, dur: n.dur, type: n.type, vol: n.vol, delay: n.delay });
      });
    }
  }

  /**
   * Reusable 2D platformer character & physics controller shared across all levels.
   */
  class Player {
    constructor(spawn = { x: 112, y: 570 }) {
      this.width = 30;
      this.height = 46;
      this.dustPuffs = [];
      this._stepDustCooldown = 0;
      this.reset(spawn);
    }

    /**
     * Resets character position, velocity, and animation timers for level start or restart.
     * @param {{ x: number, y: number }} spawn
     */
    reset(spawn = { x: 112, y: 570 }) {
      this.x = spawn.x;
      this.y = spawn.y - this.height;
      this.vx = 0;
      this.vy = 0;
      this.facing = 1;
      this.isGrounded = false;
      this.animState = "idle";
      this.animTimer = 0;
      this.walkCycle = 0;
      this.keyAngle = 0;
      this.coyoteTimer = 0;
      this.jumpBufferTimer = 0;
      this.squashX = 1;
      this.squashY = 1;
      this.dashTimer = 0;
      this.dashCooldown = 0;
      this.dashTrail = [];
      this.standingPlatform = null;
      this.lastSafeSpawn = { x: spawn.x, y: spawn.y };
      this.respawnFlash = 0;
      this.hitCooldown = 0;
      this.dustPuffs = [];
      this._stepDustCooldown = 0;
    }

    applyKnockback(pushDir, speedX = 310, liftY = -220, bounds = null) {
      this.dashTimer = 0;
      this.vx = pushDir * speedX;
      this.vy = Math.min(this.vy, liftY);
      this.isGrounded = false;
      this.standingPlatform = null;
      this.x += pushDir * 12;
      if (bounds) {
        this.x = Math.max(bounds.left, Math.min(bounds.right - this.width, this.x));
      }
      this.hitCooldown = 0.65;
      this.respawnFlash = 0.65;
      this._spawnDust(this.x + this.width / 2, this.y + this.height / 2, 7);
    }

    isInsideZone(zone) {
      const cx = this.x + this.width / 2;
      const bottomY = this.y + this.height;
      return (
        cx >= zone.x &&
        cx <= zone.x + zone.width &&
        bottomY >= zone.y &&
        bottomY <= zone.y + zone.height + 10
      );
    }

    _spawnDust(x, y, count = 4) {
      for (let i = 0; i < count; i++) {
        this.dustPuffs.push({
          x: x + (Math.random() - 0.5) * 14,
          y: y - Math.random() * 4,
          vx: (Math.random() - 0.5) * 55,
          vy: -14 - Math.random() * 30,
          radius: 2.2 + Math.random() * 2.4,
          alpha: 0.45,
        });
      }
    }

    /**
     * Advances character physics, dash, platform landing, ground detection, and boundary clamping.
     * @param {number} dt
     * @param {{ moveLeft: boolean, moveRight: boolean, jumpPressed: boolean, jumpHeld: boolean, dashPressed?: boolean }} input
     * @param {{
     *   platforms: Array<{ x: number, y: number, width: number, height: number }>,
     *   bounds: { left: number, right: number, top: number },
     *   spawn: { x: number, y: number }
     * }} levelGeometry
     * @param {{
     *   onJump?: () => void,
     *   onLand?: () => void,
     *   onFallRespawn?: () => void,
     *   canDash?: () => boolean,
     *   onDash?: () => void,
     *   onDashDenied?: () => void
     * }} callbacks
     */
    update(dt, input, levelGeometry, callbacks = {}) {
      const P = CONFIG.PHYSICS;
      const dir = (input.moveRight ? 1 : 0) - (input.moveLeft ? 1 : 0);

      this.dashCooldown = Math.max(0, this.dashCooldown - dt);
      this.hitCooldown = Math.max(0, this.hitCooldown - dt);

      // High-speed dash trigger (consumes energy via callbacks)
      if (input.dashPressed && this.dashTimer <= 0 && this.dashCooldown <= 0) {
        const allowed = callbacks.canDash ? callbacks.canDash() : true;
        if (allowed) {
          if (dir !== 0) this.facing = dir;
          this.dashTimer = P.DASH_DURATION_SEC;
          this.dashCooldown = P.DASH_COOLDOWN_SEC;
          this.vx = this.facing * P.DASH_SPEED;
          this.vy = 0;
          this.squashX = 1.24;
          this.squashY = 0.82;
          this._spawnDust(this.x + this.width / 2, this.y + this.height, 6);
          if (callbacks.onDash) callbacks.onDash();
        } else if (callbacks.onDashDenied) {
          callbacks.onDashDenied();
        }
      }

      if (this.dashTimer > 0) {
        this.dashTimer = Math.max(0, this.dashTimer - dt);
        this.vx = this.facing * P.DASH_SPEED;
        this.vy = 0;
        this.dashTrail.push({ x: this.x, y: this.y, alpha: 0.9 });
      } else if (dir !== 0) {
        this.facing = dir;
        const accel = this.isGrounded ? P.GROUND_ACCEL : P.AIR_ACCEL;
        this.vx += dir * accel * dt;
        this.vx = Math.max(-P.MAX_RUN_SPEED, Math.min(P.MAX_RUN_SPEED, this.vx));
      } else {
        const decel = this.isGrounded ? P.GROUND_DECEL : P.AIR_DECEL;
        if (Math.abs(this.vx) <= decel * dt) {
          this.vx = 0;
        } else {
          this.vx -= Math.sign(this.vx) * decel * dt;
        }
      }

      // Coyote time & jump buffering for crisp platformer feel
      this.coyoteTimer = this.isGrounded
        ? P.COYOTE_TIME_SEC
        : Math.max(0, this.coyoteTimer - dt);

      if (input.jumpPressed) {
        this.jumpBufferTimer = P.JUMP_BUFFER_SEC;
      } else {
        this.jumpBufferTimer = Math.max(0, this.jumpBufferTimer - dt);
      }

      if (this.coyoteTimer > 0 && this.jumpBufferTimer > 0) {
        this.dashTimer = 0;
        this.vy = P.JUMP_VELOCITY;
        this.isGrounded = false;
        this.coyoteTimer = 0;
        this.jumpBufferTimer = 0;
        this.squashX = 0.82;
        this.squashY = 1.2;
        this._spawnDust(this.x + this.width / 2, this.y + this.height, 5);
        if (callbacks.onJump) callbacks.onJump();
      }

      // Gravity (suspended briefly during active dash)
      if (this.dashTimer <= 0) {
        let gravityScale = 1;
        if (this.vy < 0 && !input.jumpHeld) {
          gravityScale = P.JUMP_CUT_GRAVITY_MULTIPLIER;
        } else if (this.vy > 0) {
          gravityScale = P.FALL_GRAVITY_MULTIPLIER;
        }
        this.vy = Math.min(P.MAX_FALL_SPEED, this.vy + P.GRAVITY * gravityScale * dt);
      }

      // Carry player smoothly when standing on a moving platform
      if (
        this.isGrounded &&
        this.standingPlatform &&
        (this.standingPlatform.deltaX !== 0 || this.standingPlatform.deltaY !== 0)
      ) {
        this.x += this.standingPlatform.deltaX;
        this.y += this.standingPlatform.deltaY;
      }

      // Vertical & horizontal 4-way solid platform collisions, level bounds, safe landing & fall detection
      const bounds = levelGeometry.bounds;
      const prevX = this.x;
      this.x += this.vx * dt;

      CollisionSystem.resolveHorizontalPlatforms(this, levelGeometry.platforms, prevX);
      CollisionSystem.clampToLevelBounds(this, bounds);

      const wasGrounded = this.isGrounded;
      const prevBottom = this.y + this.height;
      const prevTop = this.y;
      this.y += this.vy * dt;

      CollisionSystem.clampToLevelTop(this, bounds);
      CollisionSystem.resolveVerticalPlatforms(this, levelGeometry.platforms, prevBottom, prevTop);
      CollisionSystem.detectSafeLanding(this, levelGeometry.safeZones || []);

      if (this.isGrounded && !wasGrounded) {
        this.squashX = 1.18;
        this.squashY = 0.84;
        this._spawnDust(this.x + this.width / 2, this.y + this.height, 6);
        if (callbacks.onLand) callbacks.onLand(this.standingPlatform);
      }

      // Fall detection when dropping through a boarding gap
      const fallY = levelGeometry.fallY || P.RESPAWN_Y;
      if (CollisionSystem.detectFall(this, fallY)) {
        if (callbacks.onFallDetected) {
          callbacks.onFallDetected();
        } else {
          const recovery = this.lastSafeSpawn || levelGeometry.spawn;
          this.reset(recovery);
          this.respawnFlash = 0.85;
          if (callbacks.onFallRespawn) {
            callbacks.onFallRespawn();
          }
        }
      }

      // Animation state & procedural timers
      this.animTimer += dt;
      this.squashX += (1 - this.squashX) * Math.min(1, dt * 14);
      this.squashY += (1 - this.squashY) * Math.min(1, dt * 14);
      if (this.respawnFlash > 0) {
        this.respawnFlash = Math.max(0, this.respawnFlash - dt);
      }

      if (!this.isGrounded) {
        this.animState = "jump";
        this.keyAngle += dt * 7;
      } else if (Math.abs(this.vx) > 18) {
        this.animState = "walk";
        this.walkCycle += (Math.abs(this.vx) / P.MAX_RUN_SPEED) * dt * 14;
        this.keyAngle += dt * 8.5;
        this._stepDustCooldown -= dt;
        if (this._stepDustCooldown <= 0) {
          this._spawnDust(this.x + this.width / 2 - this.facing * 5, this.y + this.height, 2);
          this._stepDustCooldown = 0.18;
        }
      } else {
        this.animState = "idle";
        this.walkCycle = 0;
        this.keyAngle += dt * 2.2;
      }

      // Update footstep dust puffs & dash afterimage trail
      for (let i = this.dustPuffs.length - 1; i >= 0; i--) {
        const puff = this.dustPuffs[i];
        puff.x += puff.vx * dt;
        puff.y += puff.vy * dt;
        puff.alpha -= dt * 1.4;
        if (puff.alpha <= 0) {
          this.dustPuffs.splice(i, 1);
        }
      }

      for (let i = this.dashTrail.length - 1; i >= 0; i--) {
        this.dashTrail[i].alpha -= dt * 5.2;
        if (this.dashTrail[i].alpha <= 0) {
          this.dashTrail.splice(i, 1);
        }
      }
    }
  }

  /**
   * Tracks keyboard state and pointer coordinates mapped into 1280x720 logical space.
   */
  class InputManager {
    constructor(canvas, handlers) {
      this.canvas = canvas;
      this.handlers = handlers;
      this.keysDown = new Set();
      this._jumpPressed = false;
      this._dashPressed = false;
      this.pointer = {
        x: CONFIG.LOGICAL_WIDTH / 2,
        y: CONFIG.LOGICAL_HEIGHT / 2,
        inside: false,
      };

      this._bindEvents();
    }

    /**
     * Returns current movement, jump & dash input state, consuming edge-triggered presses.
     */
    consumeMovementInput() {
      const moveLeft = this.keysDown.has("KeyA") || this.keysDown.has("ArrowLeft");
      const moveRight = this.keysDown.has("KeyD") || this.keysDown.has("ArrowRight");
      const jumpHeld = this.keysDown.has("Space");
      const jumpPressed = this._jumpPressed;
      const dashPressed = this._dashPressed;
      this._jumpPressed = false;
      this._dashPressed = false;
      return { moveLeft, moveRight, jumpPressed, jumpHeld, dashPressed };
    }

    clearKeys() {
      this.keysDown.clear();
      this._jumpPressed = false;
      this._dashPressed = false;
    }

    _toLogicalCoords(clientX, clientY) {
      const rect = this.canvas.getBoundingClientRect();
      if (rect.width === 0 || rect.height === 0) {
        return { x: CONFIG.LOGICAL_WIDTH / 2, y: CONFIG.LOGICAL_HEIGHT / 2 };
      }
      return {
        x: ((clientX - rect.left) / rect.width) * CONFIG.LOGICAL_WIDTH,
        y: ((clientY - rect.top) / rect.height) * CONFIG.LOGICAL_HEIGHT,
      };
    }

    _bindEvents() {
      window.addEventListener("keydown", (event) => {
        this.keysDown.add(event.code);

        if (event.code === "Space") {
          if (this.handlers.canRetry && this.handlers.canRetry()) {
            event.preventDefault();
            if (!event.repeat) {
              this.handlers.onRetry();
            }
            return;
          }
          if (this.handlers.canControlPlayer()) {
            event.preventDefault();
            if (!event.repeat) {
              this._jumpPressed = true;
            }
          }
        } else if (
          (event.code === "ShiftLeft" || event.code === "ShiftRight") &&
          !event.repeat &&
          this.handlers.canControlPlayer()
        ) {
          this._dashPressed = true;
        } else if (event.code === "KeyE" && !event.repeat && this.handlers.canControlPlayer()) {
          this.handlers.onToggleStrobeAim();
        } else if (
          (event.code === "KeyQ" || event.code === "ArrowUp") &&
          !event.repeat &&
          this.handlers.canControlPlayer()
        ) {
          event.preventDefault();
          this.handlers.onCycleTarget(1);
        } else if (event.code === "ArrowDown" && !event.repeat && this.handlers.canControlPlayer()) {
          event.preventDefault();
          this.handlers.onCycleTarget(-1);
        } else if (event.code === "KeyF" && !event.repeat && this.handlers.canControlPlayer()) {
          this.handlers.onTriggerStrobe(this.pointer.x, this.pointer.y);
        } else if (event.code === "KeyP" && !event.repeat) {
          this.handlers.onTogglePause();
        } else if (event.code === "KeyR" && !event.repeat) {
          this.handlers.onRestart();
        } else if (event.code === "KeyM" && !event.repeat) {
          this.handlers.onToggleSound();
        } else if (event.code === "Escape" && !event.repeat) {
          this.handlers.onEscape();
        }
      });

      window.addEventListener("keyup", (event) => {
        this.keysDown.delete(event.code);
      });

      window.addEventListener("blur", () => {
        this.clearKeys();
      });

      this.canvas.addEventListener("pointermove", (event) => {
        const pos = this._toLogicalCoords(event.clientX, event.clientY);
        this.pointer.x = pos.x;
        this.pointer.y = pos.y;
        this.pointer.inside = true;
        if (this.handlers.onPointerMove) {
          this.handlers.onPointerMove(pos.x, pos.y);
        }
      });

      this.canvas.addEventListener("pointerleave", () => {
        this.pointer.inside = false;
      });

      this.canvas.addEventListener("pointerdown", (event) => {
        const pos = this._toLogicalCoords(event.clientX, event.clientY);
        this.pointer.x = pos.x;
        this.pointer.y = pos.y;
        this.pointer.inside = true;
        this.handlers.onTriggerStrobe(pos.x, pos.y);
      });
    }
  }

  /**
   * Represents a single mechanical gear with independent or connected rotation,
   * supporting freezing and restarting in later phases.
   */
  class Gear {
    /**
     * @param {{
     *   id: string,
     *   x: number,
     *   y: number,
     *   radius: number,
     *   teeth?: number,
     *   speed?: number,
     *   direction?: 1|-1,
     *   angle?: number,
     *   material?: "brass"|"copper"|"bronze"|"iron",
     *   spokes?: number,
     *   layer?: "background"|"foreground",
     *   connectedTo?: string|null,
     *   alpha?: number
     * }} config
     */
    constructor(config) {
      this.id = config.id;
      this.x = config.x;
      this.y = config.y;
      this.radius = config.radius;
      this.teeth = config.teeth || 14;
      this.baseSpeed = config.speed !== undefined ? config.speed : 0.6;
      this.speed = this.baseSpeed;
      this.baseDirection = config.direction === -1 ? -1 : 1;
      this.direction = this.baseDirection;
      this.initialAngle = config.angle || 0;
      this.angle = this.initialAngle;
      this.material = config.material || "brass";
      this.spokes = config.spokes || 5;
      this.layer = config.layer || "background";
      this.connectedTo = config.connectedTo || null;
      this.targetable = config.targetable !== undefined ? Boolean(config.targetable) : true;
      this.nodeLabel = config.nodeLabel || "";
      this.nodeOrder = config.nodeOrder !== undefined ? config.nodeOrder : null;
      this.interactRadius =
        config.interactRadius !== undefined ? config.interactRadius : this.radius + 68;
      this.playerInRange = false;
      this.isHazard = Boolean(config.isHazard);
      this.alpha = config.alpha !== undefined ? config.alpha : 1;
      this.isFrozen = false;
      this.isFrozenByParent = false;
      this.freezeTimer = 0;
      this.freezeDuration = 0;
      this.spinFactor = 1;
    }

    /**
     * Advances gear rotation smoothly with inertia ramp-up, deriving opposite direction
     * & tooth-ratio speed when meshed to a parent gear. Supports timed freezes & recovery.
     * @param {number} dt
     * @param {Gear|null} parentGear
     */
    update(dt, parentGear = null) {
      if (this.isFrozen) {
        this.spinFactor = 0;
        if (this.freezeDuration > 0) {
          this.freezeTimer -= dt;
          if (this.freezeTimer <= 0) {
            this.unfreeze();
          }
        }
        return;
      }

      if (parentGear) {
        if (parentGear.isFrozen || parentGear.isFrozenByParent) {
          this.isFrozenByParent = true;
          this.spinFactor = Math.max(0, this.spinFactor - dt * 6);
          return;
        }
        this.isFrozenByParent = false;
        this.direction = parentGear.direction === 1 ? -1 : 1;
        this.speed = parentGear.speed * (parentGear.teeth / this.teeth);
      } else {
        this.isFrozenByParent = false;
        this.direction = this.baseDirection;
        this.speed = this.baseSpeed;
      }

      this.spinFactor = Math.min(1, this.spinFactor + dt * 2.6);
      this.angle += this.speed * this.direction * this.spinFactor * dt;
    }

    /**
     * Freezes this gear indefinitely (duration = 0) or for `duration` seconds.
     * @param {number} duration
     */
    freeze(duration = 0) {
      this.isFrozen = true;
      this.spinFactor = 0;
      this.freezeDuration = duration;
      this.freezeTimer = duration;
    }

    unfreeze() {
      this.isFrozen = false;
      this.isFrozenByParent = false;
      this.freezeTimer = 0;
      this.freezeDuration = 0;
    }

    restart() {
      this.angle = this.initialAngle;
      this.speed = this.baseSpeed;
      this.direction = this.baseDirection;
      this.spinFactor = 1;
      this.unfreeze();
    }
  }

  /**
   * Manages all gears configured for the active level, including connected gear trains,
   * target selection, layer filtering, freezing, and restarting.
   */
  class GearSystem {
    constructor(gearConfigs = []) {
      this.gears = [];
      this.gearMap = new Map();
      this.loadFromConfig(gearConfigs);
    }

    loadFromConfig(gearConfigs = []) {
      this.gears = [];
      this.gearMap.clear();
      for (const cfg of gearConfigs) {
        const gear = new Gear(cfg);
        this.gears.push(gear);
        this.gearMap.set(gear.id, gear);
      }
    }

    getGear(id) {
      return this.gearMap.get(id) || null;
    }

    getGearsByLayer(layer) {
      return this.gears.filter((gear) => gear.layer === layer);
    }

    /**
     * Returns all targetable gears sorted by `nodeOrder` when configured, else left-to-right.
     */
    getTargetableGears() {
      const targetable = this.gears.filter((gear) => gear.targetable);
      const list = targetable.length > 0 ? targetable : this.gears;
      return [...list].sort((a, b) => {
        const oa = a.nodeOrder !== null ? a.nodeOrder : Infinity;
        const ob = b.nodeOrder !== null ? b.nodeOrder : Infinity;
        return oa - ob || a.x - b.x || a.y - b.y;
      });
    }

    /**
     * Finds the closest targetable gear within `maxDistance` of logical coordinates (x, y).
     */
    findNearestGear(x, y, maxDistance = 120) {
      const candidates = this.getTargetableGears();
      let best = null;
      let bestDist = maxDistance;
      for (const gear of candidates) {
        const d = Math.hypot(gear.x - x, gear.y - y) - gear.radius * 0.35;
        if (d < bestDist) {
          bestDist = d;
          best = gear;
        }
      }
      return best;
    }

    /**
     * Returns pairs of connected gears so visual linkages/axles can be rendered.
     */
    getConnections() {
      const pairs = [];
      for (const gear of this.gears) {
        if (gear.connectedTo) {
          const parent = this.gearMap.get(gear.connectedTo);
          if (parent) {
            pairs.push({ parent, child: gear });
          }
        }
      }
      return pairs;
    }

    update(dt) {
      // Root driver gears update first, then connected gears inherit tooth-ratio motion
      for (const gear of this.gears) {
        if (!gear.connectedTo) {
          gear.update(dt, null);
        }
      }
      for (const gear of this.gears) {
        if (gear.connectedTo) {
          gear.update(dt, this.gearMap.get(gear.connectedTo) || null);
        }
      }
    }

    freezeAll(duration = 0) {
      for (const gear of this.gears) {
        gear.freeze(duration);
      }
    }

    unfreezeAll() {
      for (const gear of this.gears) {
        gear.unfreeze();
      }
    }

    freezeGear(id, duration = 0) {
      const gear = this.getGear(id);
      if (gear) gear.freeze(duration);
    }

    unfreezeGear(id) {
      const gear = this.getGear(id);
      if (gear) gear.unfreeze();
    }

    restartAll() {
      for (const gear of this.gears) {
        gear.restart();
      }
    }

    restartGear(id) {
      const gear = this.getGear(id);
      if (gear) gear.restart();
    }
  }

  /**
   * Pendulum-Chime Stroboscope controller: synchronizes the swinging clock pendulum,
   * shutter disc rotation, directional gear targeting, and timed freeze flashes.
   */
  class StroboscopeSystem {
    constructor() {
      this.isActive = false;
      this.targetGearId = null;
      this.pendulumPhase = 0;
      this.pendulumAngle = 0;
      this.inChimeWindow = false;
      this.chimePulseTimer = 0;
      this.shutterAngle = 0;
      this.beamFlashTimer = 0;
      this.beamOrigin = { x: 120, y: 580 };
      this.beamTarget = { x: 640, y: 296 };
      this.feedbackText = "";
      this.feedbackPos = { x: 640, y: 260 };
      this.feedbackTimer = 0;
    }

    reset(gearSystem) {
      this.isActive = false;
      this.pendulumPhase = 0;
      this.pendulumAngle = 0;
      this.inChimeWindow = false;
      this.chimePulseTimer = 0;
      this.shutterAngle = 0;
      this.beamFlashTimer = 0;
      this.feedbackText = "";
      this.feedbackTimer = 0;
      this._ensureValidTarget(gearSystem);
    }

    _ensureValidTarget(gearSystem) {
      if (!gearSystem) return null;
      const existing = this.targetGearId ? gearSystem.getGear(this.targetGearId) : null;
      if (existing) return existing;

      // Default to a fast-spinning gear node if available
      const sorted = gearSystem.getTargetableGears();
      const fastGear = sorted.find((g) => g.speed >= 1.0) || sorted[0] || null;
      this.targetGearId = fastGear ? fastGear.id : null;
      return fastGear;
    }

    toggleActive(gearSystem) {
      this.isActive = !this.isActive;
      this._ensureValidTarget(gearSystem);
      return this.isActive;
    }

    cycleTarget(gearSystem, step = 1) {
      const targets = gearSystem.getTargetableGears();
      if (targets.length === 0) return null;

      this.isActive = true;
      const idx = targets.findIndex((g) => g.id === this.targetGearId);
      const nextIdx = idx === -1 ? 0 : (idx + step + targets.length) % targets.length;
      this.targetGearId = targets[nextIdx].id;
      return targets[nextIdx];
    }

    aimNear(gearSystem, x, y) {
      const nearest = gearSystem.findNearestGear(x, y, 105);
      if (nearest) {
        this.targetGearId = nearest.id;
      }
      return nearest;
    }

    update(dt, gearSystem) {
      const wasInChime = this.inChimeWindow;
      this.pendulumPhase += dt * 2.35;
      this.pendulumAngle = Math.sin(this.pendulumPhase) * 0.34;
      this.inChimeWindow = Math.abs(this.pendulumAngle) <= 0.115;

      if (this.inChimeWindow && !wasInChime) {
        this.chimePulseTimer = 0.35;
      } else {
        this.chimePulseTimer = Math.max(0, this.chimePulseTimer - dt);
      }

      // Shutter disc spins noticeably faster when armed
      const shutterSpeed = this.isActive ? 4.4 : 0.9;
      this.shutterAngle += dt * shutterSpeed;

      this.beamFlashTimer = Math.max(0, this.beamFlashTimer - dt);
      this.feedbackTimer = Math.max(0, this.feedbackTimer - dt);

      this._ensureValidTarget(gearSystem);
    }

    /**
     * Fires a timed flash from `emitterPos` toward the targeted gear node,
     * freezing it temporarily (extended duration when synced with the pendulum chime).
     */
    triggerTimedFlash(gearSystem, emitterPos, durations = {}) {
      const targetGear = this._ensureValidTarget(gearSystem);
      if (!targetGear) {
        return { hitGear: null, chimeSynced: false, duration: 0 };
      }

      const chimeSynced = this.inChimeWindow;
      const standardDur = durations.standard || 2.8;
      const chimeDur = durations.chime || 4.5;
      const duration = chimeSynced ? chimeDur : standardDur;
      targetGear.freeze(duration);

      this.beamOrigin = { x: emitterPos.x, y: emitterPos.y };
      this.beamTarget = { x: targetGear.x, y: targetGear.y };
      this.beamFlashTimer = 0.45;
      this.feedbackText = chimeSynced
        ? `CHIME SYNC! FROZEN ${duration.toFixed(1)}s`
        : `FROZEN ${duration.toFixed(1)}s`;
      this.feedbackPos = { x: targetGear.x, y: targetGear.y - targetGear.radius - 28 };
      this.feedbackTimer = 1.35;

      return { hitGear: targetGear, chimeSynced, duration };
    }
  }

  /**
   * Dual-battery energy management system with configurable per-level consumption,
   * passive drain, safe-zone recharging, action gating, and low-energy warnings.
   */
  class EnergySystem {
    constructor(config = CONFIG.BATTERY_DEFAULTS) {
      this.config = { ...CONFIG.BATTERY_DEFAULTS, ...config };
      this.cell1 = this.config.maxPrimary;
      this.cell2 = this.config.maxSecondary;
      this.inSafeZone = false;
      this.warningMessage = "";
      this.warningTimer = 0;
      this.rejectedCell = 0;
      this.rejectedTimer = 0;
      this._wasLow1 = false;
      this._wasLow2 = false;
    }

    reset(levelBatteryConfig = {}) {
      this.config = { ...CONFIG.BATTERY_DEFAULTS, ...levelBatteryConfig };
      this.cell1 = this.config.maxPrimary;
      this.cell2 = this.config.maxSecondary;
      this.inSafeZone = false;
      this.warningMessage = "";
      this.warningTimer = 0;
      this.rejectedCell = 0;
      this.rejectedTimer = 0;
      this._wasLow1 = false;
      this._wasLow2 = false;
    }

    update(dt, inSafeZone = false) {
      this.inSafeZone = Boolean(inSafeZone);
      const netRate =
        this.config.ambientRechargePerSec +
        (this.inSafeZone ? this.config.safeZoneRechargePerSec : 0) -
        this.config.passiveDrainPerSec;

      this.cell1 = Math.max(0, Math.min(this.config.maxPrimary, this.cell1 + netRate * dt));
      this.cell2 = Math.max(0, Math.min(this.config.maxSecondary, this.cell2 + netRate * dt));

      const low1Now = this.isLow(1);
      const low2Now = this.isLow(2);
      if (low1Now && !this._wasLow1 && !this.inSafeZone && this.warningTimer <= 0.2) {
        this.warningMessage = "DASH BATTERY LOW (CELL I) — RECHARGE ON A GREEN CHARGE PAD";
        this.warningTimer = 1.8;
      } else if (low2Now && !this._wasLow2 && !this.inSafeZone && this.warningTimer <= 0.2) {
        this.warningMessage = "STROBE BATTERY LOW (CELL II) — RECHARGE ON A GREEN CHARGE PAD";
        this.warningTimer = 1.8;
      }
      this._wasLow1 = low1Now;
      this._wasLow2 = low2Now;

      this.warningTimer = Math.max(0, this.warningTimer - dt);
      if (this.warningTimer === 0) {
        this.warningMessage = "";
      }
      this.rejectedTimer = Math.max(0, this.rejectedTimer - dt);
      if (this.rejectedTimer === 0) {
        this.rejectedCell = 0;
      }
    }

    isLow(cellIndex) {
      if (cellIndex === 1) return this.cell1 <= this.config.lowThreshold;
      if (cellIndex === 2) return this.cell2 <= this.config.lowThreshold;
      return false;
    }

    _flagInsufficient(cellIndex, message) {
      this.rejectedCell = cellIndex;
      this.rejectedTimer = 0.35;
      this.warningMessage = message;
      this.warningTimer = 1.8;
    }

    canAffordDash() {
      return this.cell1 >= this.config.dashCost;
    }

    consumeDash() {
      if (!this.canAffordDash()) {
        this._flagInsufficient(1, "LOW DASH BATTERY (CELL I) — RECHARGE AT CHARGE PAD");
        return false;
      }
      this.cell1 = Math.max(0, this.cell1 - this.config.dashCost);
      if (this.isLow(1)) {
        this.warningMessage = "DASH BATTERY LOW — FIND A CHARGE PAD";
        this.warningTimer = 1.4;
      }
      return true;
    }

    canAffordStrobeActivate() {
      return this.cell2 >= this.config.strobeActivateCost;
    }

    consumeStrobeActivate() {
      if (!this.canAffordStrobeActivate()) {
        this._flagInsufficient(2, "LOW STROBE BATTERY (CELL II) — RECHARGE AT CHARGE PAD");
        return false;
      }
      this.cell2 = Math.max(0, this.cell2 - this.config.strobeActivateCost);
      return true;
    }

    canAffordStrobeFlash() {
      return this.cell2 >= this.config.strobeFlashCost;
    }

    consumeStrobeFlash() {
      if (!this.canAffordStrobeFlash()) {
        this._flagInsufficient(2, "INSUFFICIENT STROBE ENERGY — STAND AT A CHARGE PAD");
        return false;
      }
      this.cell2 = Math.max(0, this.cell2 - this.config.strobeFlashCost);
      if (this.isLow(2)) {
        this.warningMessage = "STROBE BATTERY LOW — STAND AT A CHARGE PAD";
        this.warningTimer = 1.4;
      }
      return true;
    }
  }

  /**
   * Represents a static or gear-driven moving wooden platform in the clockmaker attic.
   */
  class Platform {
    constructor(config) {
      this.id = config.id || "";
      this.type = config.type === "moving" ? "moving" : "static";
      this.x = config.x;
      this.y = config.y;
      this.width = config.width;
      this.height = config.height || 24;
      this.planks = config.planks || 2;
      this.leftBroken = Boolean(config.leftBroken);
      this.rightBroken = Boolean(config.rightBroken);
      this.supports = config.supports !== undefined ? config.supports : this.type === "static";
      this.isSafeBoarding = Boolean(config.isSafeBoarding);
      this.solidSides = Boolean(config.solidSides);

      // Moving platform properties
      this.axis = config.axis === "y" ? "y" : "x";
      this.minPos = config.minPos !== undefined ? config.minPos : (this.axis === "y" ? this.y : this.x);
      this.maxPos = config.maxPos !== undefined ? config.maxPos : (this.axis === "y" ? this.y : this.x);
      this.speed = config.speed !== undefined ? config.speed : 1.8;
      this.phase = config.initialPhase || 0;
      this.drivenByGearId = config.drivenByGearId || null;
      this.isLocked = false;
      this.deltaX = 0;
      this.deltaY = 0;
    }

    update(dt, gearSystem) {
      const prevX = this.x;
      const prevY = this.y;

      if (this.type === "moving") {
        const driver =
          this.drivenByGearId && gearSystem ? gearSystem.getGear(this.drivenByGearId) : null;
        if (driver && (driver.isFrozen || driver.isFrozenByParent)) {
          this.isLocked = true;
        } else {
          this.isLocked = false;
          this.phase += this.speed * dt;
          const t = 0.5 - 0.5 * Math.cos(this.phase);
          const pos = this.minPos + (this.maxPos - this.minPos) * t;
          if (this.axis === "y") {
            this.y = pos;
          } else {
            this.x = pos;
          }
        }
      }

      this.deltaX = this.x - prevX;
      this.deltaY = this.y - prevY;
    }
  }

  /**
   * Manages per-level static platforms, gear-driven moving bridges, boarding gaps, and safe zones.
   */
  class PlatformSystem {
    constructor(levelMeta = null) {
      this.platforms = [];
      this.boardingGaps = [];
      this.safeZones = [];
      if (levelMeta) {
        this.loadFromLevel(levelMeta);
      }
    }

    loadFromLevel(levelMeta) {
      const pList = levelMeta.platforms || ATTIC_SCENE.platforms;
      const gList = levelMeta.boardingGaps || ATTIC_SCENE.boardingGaps;
      const sList = levelMeta.safeZones || ATTIC_SCENE.safeZones;

      this.platforms = pList.map((cfg) => new Platform(cfg));
      this.boardingGaps = gList.map((gap) => ({ ...gap }));
      this.safeZones = sList.map((zone) => ({ ...zone }));
    }

    update(dt, gearSystem) {
      for (const platform of this.platforms) {
        platform.update(dt, gearSystem);
      }
    }
  }

  /**
   * Unsynchronized moving cuckoo counterweight obstacle supporting vertical dwell drops,
   * horizontal trolley patrols, pendulum sweeps, and elliptical pulley orbits.
   */
  class CuckooWeight {
    constructor(config) {
      this.id = config.id || "";
      this.pattern = config.pattern || "vertical";
      this.waveform = config.waveform || "sine";
      this.width = config.width || 30;
      this.height = config.height || 48;
      this.speed = config.speed || 1.8;
      this.initialPhase = config.initialPhase || 0;
      this.phase = this.initialPhase;

      this.anchorX = config.anchorX !== undefined ? config.anchorX : (config.x || 640);
      this.anchorY = config.anchorY !== undefined ? config.anchorY : 92;

      this.minY = config.minY !== undefined ? config.minY : (config.y || 300);
      this.maxY = config.maxY !== undefined ? config.maxY : (config.y || 500);
      this.minX = config.minX !== undefined ? config.minX : (config.x || 400);
      this.maxX = config.maxX !== undefined ? config.maxX : (config.x || 600);
      this.length = config.length || 220;
      this.maxAngle = config.maxAngle || 0.45;
      this.cx = config.cx || 640;
      this.cy = config.cy || 200;
      this.rx = config.rx || 80;
      this.ry = config.ry || 45;

      this.x = config.x !== undefined ? config.x : this.anchorX;
      this.y = config.y !== undefined ? config.y : this.minY;
      this.vx = 0;
      this.vy = 0;
      this.currentAngle = 0;
      this.update(0);
    }

    update(dt) {
      const prevX = this.x;
      const prevY = this.y;
      this.phase += this.speed * dt;

      if (this.pattern === "vertical") {
        this.x = this.anchorX;
        if (this.waveform === "dwell") {
          // Shaped wave creates crisp drop & hold bottom blocks plus long raised safe windows
          const raw = 0.5 - 0.5 * Math.cos(this.phase);
          const shaped = Math.pow(raw, 1.8);
          this.y = this.minY + (this.maxY - this.minY) * shaped;
        } else {
          const t = 0.5 - 0.5 * Math.cos(this.phase);
          this.y = this.minY + (this.maxY - this.minY) * t;
        }
      } else if (this.pattern === "patrol") {
        const t = 0.5 - 0.5 * Math.cos(this.phase);
        this.x = this.minX + (this.maxX - this.minX) * t;
        this.anchorX = this.x;
      } else if (this.pattern === "pendulum") {
        this.currentAngle = Math.sin(this.phase) * this.maxAngle;
        this.x = this.anchorX + Math.sin(this.currentAngle) * this.length;
        this.y = this.anchorY + Math.cos(this.currentAngle) * this.length;
      } else if (this.pattern === "elliptical") {
        this.x = this.cx + Math.cos(this.phase) * this.rx;
        this.y = this.cy + Math.sin(this.phase) * this.ry;
      }

      if (dt > 0) {
        this.vx = (this.x - prevX) / dt;
        this.vy = (this.y - prevY) / dt;
      }
    }

    /**
     * Forgiving core hitbox inset inside the visual pinecone weight body.
     */
    getCollisionBox() {
      const w = Math.max(12, this.width - 10);
      const h = Math.max(18, this.height - 10);
      return {
        x: this.x - w / 2,
        y: this.y - h / 2,
        width: w,
        height: h,
      };
    }
  }

  /**
   * Manages level-configured unsynchronized cuckoo weights and fair player collision checks.
   */
  class CuckooWeightSystem {
    constructor(levelMeta = null) {
      this.weights = [];
      if (levelMeta) {
        this.loadFromLevel(levelMeta);
      }
    }

    loadFromLevel(levelMeta) {
      const list = Array.isArray(levelMeta.cuckooWeights) ? levelMeta.cuckooWeights : [];
      this.weights = list.map((cfg) => new CuckooWeight(cfg));
    }

    update(dt) {
      for (const weight of this.weights) {
        weight.update(dt);
      }
    }

    checkPlayerCollision(player) {
      if (!player || player.hitCooldown > 0) return null;
      const px = player.x + 4;
      const py = player.y + 4;
      const pw = Math.max(10, player.width - 8);
      const ph = Math.max(16, player.height - 6);

      for (const weight of this.weights) {
        const box = weight.getCollisionBox();
        const intersects =
          px < box.x + box.width &&
          px + pw > box.x &&
          py < box.y + box.height &&
          py + ph > box.y;
        if (intersects) {
          return weight;
        }
      }
      return null;
    }
  }

  /**
   * Centralized collision detection and spatial interaction manager shared across all 5 levels.
   * Handles solid 4-way platform physics, boundary clamping, moving obstacles, gear zones,
   * safe landings, falls, and exit detection without letting the player pass through geometry.
   */
  class CollisionSystem {
    static aabbIntersects(a, b) {
      return (
        a.x < b.x + b.width &&
        a.x + a.width > b.x &&
        a.y < b.y + b.height &&
        a.y + a.height > b.y
      );
    }

    static circleIntersectsRect(cx, cy, radius, rect) {
      const closestX = Math.max(rect.x, Math.min(cx, rect.x + rect.width));
      const closestY = Math.max(rect.y, Math.min(cy, rect.y + rect.height));
      const dx = cx - closestX;
      const dy = cy - closestY;
      return dx * dx + dy * dy <= radius * radius;
    }

    static resolveHorizontalPlatforms(player, platforms, prevX) {
      const skinY = 5;
      for (const platform of platforms) {
        const overlapsY =
          player.y + player.height > platform.y + skinY &&
          player.y < platform.y + platform.height - skinY;
        if (!overlapsY) continue;

        const prevPlatformLeft = platform.x - (platform.deltaX || 0);
        const prevPlatformRight = prevPlatformLeft + platform.width;

        if (prevX + player.width <= prevPlatformLeft + 6 && player.x + player.width > platform.x) {
          player.x = platform.x - player.width;
          player.vx = 0;
        } else if (prevX >= prevPlatformRight - 6 && player.x < platform.x + platform.width) {
          player.x = platform.x + platform.width;
          player.vx = 0;
        } else if (
          player.x + player.width > platform.x &&
          player.x < platform.x + platform.width
        ) {
          const pushLeft = player.x + player.width - platform.x;
          const pushRight = platform.x + platform.width - player.x;
          player.x = pushLeft <= pushRight ? platform.x - player.width : platform.x + platform.width;
          player.vx = 0;
        }
      }
    }

    static clampToLevelBounds(player, bounds) {
      if (player.x < bounds.left) {
        player.x = bounds.left;
        player.vx = 0;
      } else if (player.x + player.width > bounds.right) {
        player.x = bounds.right - player.width;
        player.vx = 0;
      }
    }

    static clampToLevelTop(player, bounds) {
      if (player.y < bounds.top) {
        player.y = bounds.top;
        if (player.vy < 0) player.vy = 0;
      }
    }

    static resolveVerticalPlatforms(player, platforms, prevBottom, prevTop) {
      player.isGrounded = false;
      player.standingPlatform = null;
      const newBottom = player.y + player.height;
      const newTop = player.y;

      for (const platform of platforms) {
        const overlapsX =
          player.x + player.width > platform.x + 2 &&
          player.x < platform.x + platform.width - 2;
        if (!overlapsX) continue;

        const prevPlatformTop = platform.y - (platform.deltaY || 0);
        const prevPlatformBottom = prevPlatformTop + platform.height;

        if (player.vy >= 0 && prevBottom <= prevPlatformTop + 14 && newBottom >= platform.y) {
          player.y = platform.y - player.height;
          player.vy = 0;
          player.isGrounded = true;
          player.standingPlatform = platform;
          return;
        }

        if (player.vy < 0 && prevTop >= prevPlatformBottom - 12 && newTop < platform.y + platform.height) {
          player.y = platform.y + platform.height;
          player.vy = 0;
        }
      }
    }

    static detectSafeLanding(player, safeZones) {
      if (player.isGrounded && player.standingPlatform && player.standingPlatform.isSafeBoarding) {
        const minSafeX = player.standingPlatform.x + 24;
        const maxSafeX = Math.max(
          minSafeX,
          player.standingPlatform.x + player.standingPlatform.width - player.width - 24
        );
        player.lastSafeSpawn = {
          x: Math.max(minSafeX, Math.min(maxSafeX, player.x)),
          y: player.standingPlatform.y,
        };
      }
      return Array.isArray(safeZones) && safeZones.some((zone) => player.isInsideZone(zone));
    }

    static detectFall(player, fallY) {
      return player.y > fallY;
    }

    static detectMovingObstacles(player, cuckooWeightSystem) {
      if (!player || !cuckooWeightSystem) return null;
      const hit = cuckooWeightSystem.checkPlayerCollision(player);
      if (!hit) return null;

      // Resolve solid obstacle separation so the player never passes straight through it
      const box = hit.getCollisionBox();
      const playerCenterX = player.x + player.width / 2;
      const pushDir =
        Math.abs(playerCenterX - hit.x) > 3
          ? Math.sign(playerCenterX - hit.x)
          : Math.abs(hit.vx) > 4
            ? Math.sign(hit.vx)
            : -player.facing;
      if (pushDir < 0) {
        player.x = box.x - player.width;
      } else {
        player.x = box.x + box.width;
      }
      return { obstacle: hit, pushDir };
    }

    static evaluateGearInteractionZones(player, gearSystem) {
      const nearbyNodes = [];
      let hazardGear = null;
      if (!player || !gearSystem) return { nearbyNodes, hazardGear };

      const pCenterX = player.x + player.width / 2;
      const pCenterY = player.y + player.height / 2;
      const playerRect = {
        x: player.x + 3,
        y: player.y + 3,
        width: player.width - 6,
        height: player.height - 6,
      };

      for (const gear of gearSystem.gears) {
        const dist = Math.hypot(gear.x - pCenterX, gear.y - pCenterY);
        gear.playerInRange = gear.targetable && dist <= gear.interactRadius;
        if (gear.playerInRange) {
          nearbyNodes.push({ gear, dist });
        }

        const isFrozen = gear.isFrozen || gear.isFrozenByParent;
        if (gear.isHazard && !isFrozen && player.hitCooldown <= 0) {
          if (CollisionSystem.circleIntersectsRect(gear.x, gear.y, gear.radius * 0.9, playerRect)) {
            hazardGear = gear;
          }
        }
      }

      nearbyNodes.sort((a, b) => a.dist - b.dist);
      return { nearbyNodes, hazardGear };
    }

    static detectExitArea(player, exit) {
      if (!player || !exit) return false;
      const playerRect = {
        x: player.x,
        y: player.y,
        width: player.width,
        height: player.height,
      };
      const exitRect = {
        x: exit.x + 8,
        y: exit.y + 8,
        width: Math.max(8, exit.width - 16),
        height: Math.max(8, exit.height - 8),
      };
      return CollisionSystem.aabbIntersects(playerRect, exitRect);
    }
  }

  /**
   * Scene definitions for the Clockmaker Attic props (platforms, gaps, safe zones, bounds).
   */
  const ATTIC_SCENE = Object.freeze({
    bounds: { left: 36, right: 1244, top: 62 },
    fallY: 705,
    spawn: { x: 112, y: 616 },
    safeZones: [
      { id: "pad-left", x: 62, y: 556, width: 82, height: 60, label: "CHARGE PAD" },
      { id: "pad-right", x: 1094, y: 412, width: 82, height: 60, label: "CHARGE PAD" },
    ],
    platforms: [
      // Upper attic rafter catwalks & gear-driven center shuttle
      { id: "upper-l", type: "static", x: 64, y: 326, width: 246, height: 22, planks: 1, leftBroken: false, rightBroken: true, supports: true, isSafeBoarding: true },
      { id: "shuttle-top", type: "moving", x: 480, y: 326, width: 108, height: 20, axis: "x", minPos: 420, maxPos: 750, speed: 1.85, drivenByGearId: "c-left", planks: 1 },
      { id: "upper-r", type: "static", x: 970, y: 326, width: 246, height: 22, planks: 1, leftBroken: true, rightBroken: false, supports: true, isSafeBoarding: true },
      // Mid-level clockmaker shelves
      { id: "mid-l", type: "static", x: 64, y: 472, width: 286, height: 26, planks: 2, leftBroken: false, rightBroken: true, supports: true },
      { id: "mid-r", type: "static", x: 930, y: 472, width: 286, height: 26, planks: 2, leftBroken: true, rightBroken: false, supports: true, isSafeBoarding: true },
      // Main attic safe boarding floor decks separated by wide boarding gaps
      { id: "floor-l", type: "static", x: 36, y: 616, width: 212, height: 42, planks: 2, leftBroken: false, rightBroken: true, supports: false, isSafeBoarding: true, solidSides: true },
      { id: "bridge-l", type: "moving", x: 260, y: 616, width: 96, height: 24, axis: "x", minPos: 256, maxPos: 344, speed: 2.35, drivenByGearId: "fg-l2", planks: 1 },
      { id: "floor-c", type: "static", x: 448, y: 616, width: 384, height: 42, planks: 2, leftBroken: true, rightBroken: true, supports: false, isSafeBoarding: true, solidSides: true },
      { id: "bridge-r", type: "moving", x: 845, y: 616, width: 96, height: 24, axis: "x", minPos: 840, maxPos: 928, speed: 2.35, initialPhase: Math.PI, drivenByGearId: "fg-r2", planks: 1 },
      { id: "floor-r", type: "static", x: 1032, y: 616, width: 212, height: 42, planks: 2, leftBroken: true, rightBroken: false, supports: false, isSafeBoarding: true, solidSides: true },
    ],
    boardingGaps: [
      { x: 248, y: 616, width: 200, height: 42 },
      { x: 832, y: 616, width: 200, height: 42 },
    ],
  });

  /**
   * 2D Canvas renderer operating in 1280x720 logical coordinates with HiDPI support.
   */
  class Renderer {
    constructor(canvas) {
      this.canvas = canvas;
      const ctx = canvas.getContext("2d");
      if (!ctx) {
        throw new Error("Unable to acquire 2D canvas rendering context.");
      }
      this.ctx = ctx;
      this.scaleX = 1;
      this.scaleY = 1;

      this.resize();
      window.addEventListener("resize", () => this.resize());
      if (typeof window.ResizeObserver === "function") {
        this._resizeObserver = new window.ResizeObserver(() => this.resize());
        this._resizeObserver.observe(this.canvas);
      }
    }

    resize() {
      const rect = this.canvas.getBoundingClientRect();
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      const targetWidth = Math.max(1, Math.round((rect.width || CONFIG.LOGICAL_WIDTH) * dpr));
      const targetHeight = Math.max(1, Math.round((rect.height || CONFIG.LOGICAL_HEIGHT) * dpr));

      if (this.canvas.width !== targetWidth || this.canvas.height !== targetHeight) {
        this.canvas.width = targetWidth;
        this.canvas.height = targetHeight;
      }

      this.scaleX = this.canvas.width / CONFIG.LOGICAL_WIDTH;
      this.scaleY = this.canvas.height / CONFIG.LOGICAL_HEIGHT;
    }

    render(state, pointer) {
      const ctx = this.ctx;
      const { LOGICAL_WIDTH: w, LOGICAL_HEIGHT: h } = CONFIG;

      ctx.save();
      ctx.setTransform(this.scaleX, 0, 0, this.scaleY, 0, 0);

      // 1. Dark wooden / moonlit slate attic background, dormer window, pipes & rafters
      SteampunkArt.drawAtticBackground(
        ctx,
        w,
        h,
        state.elapsed,
        state.flashIntensity,
        state.envTheme || "warm"
      );

      // 2. Background interlocking brass/copper/bronze gear trains (driven by level config)
      if (state.gearSystem) {
        for (const pair of state.gearSystem.getConnections()) {
          if (pair.parent.layer === "background" && pair.child.layer === "background") {
            this._drawGearLinkage(ctx, pair.parent, pair.child, 0.45);
          }
        }
        for (const gear of state.gearSystem.getGearsByLayer("background")) {
          SteampunkArt.drawGear(ctx, gear);
        }
      }

      // 3. Secondary antique wall clocks & swinging pendulums
      SteampunkArt.drawPendulum(ctx, {
        pivotX: 168,
        pivotY: 318,
        length: 92,
        angle: -state.pendulumAngle * 0.85,
        bobRadius: 12,
        material: "copper",
        glowIntensity: state.flashIntensity * 0.5,
      });
      SteampunkArt.drawAntiqueClock(ctx, {
        x: 168,
        y: 318,
        radius: 44,
        hourAngle: state.dialAngle * 0.12,
        minuteAngle: state.dialAngle * 0.9,
        material: "copper",
        variant: "wall",
      });

      SteampunkArt.drawPendulum(ctx, {
        pivotX: 1112,
        pivotY: 318,
        length: 92,
        angle: state.pendulumAngle * 0.85,
        bobRadius: 12,
        material: "brass",
        glowIntensity: state.flashIntensity * 0.5,
      });
      SteampunkArt.drawAntiqueClock(ctx, {
        x: 1112,
        y: 318,
        radius: 44,
        hourAngle: -state.dialAngle * 0.14 + 1.2,
        minuteAngle: state.dialAngle * 1.05,
        material: "brass",
        variant: "wall",
      });

      // 4. Centerpiece master pendulum, Chime Resonance Arc & Cuckoo Stroboscope Clock
      const clockCenterX = w / 2;
      const clockCenterY = 296;
      const strobe = state.stroboscope;
      const pendulumAngle = strobe ? strobe.pendulumAngle : state.pendulumAngle;

      if (strobe) {
        this._drawPendulumChimeArc(
          ctx,
          clockCenterX,
          clockCenterY,
          256,
          strobe.inChimeWindow,
          strobe.chimePulseTimer
        );
      }

      SteampunkArt.drawPendulum(ctx, {
        pivotX: clockCenterX,
        pivotY: clockCenterY,
        length: 256,
        angle: pendulumAngle,
        bobRadius: 26,
        material: "brass",
        glowIntensity: strobe && strobe.inChimeWindow ? Math.max(state.flashIntensity, 0.72) : state.flashIntensity,
      });

      SteampunkArt.drawAntiqueClock(ctx, {
        x: clockCenterX,
        y: clockCenterY,
        radius: 136,
        hourAngle: state.dialAngle * 0.25,
        minuteAngle: -state.dialAngle * 1.4,
        shutterAngle: strobe ? strobe.shutterAngle : state.dialAngle,
        material: "brass",
        variant: "cuckooMaster",
        showCuckooWeights: state.showCuckooWeights !== false,
        glowIntensity: strobe && strobe.isActive ? Math.max(state.flashIntensity, 0.35) : state.flashIntensity,
      });

      // 5. Foreground corner gear mechanisms
      if (state.gearSystem) {
        for (const pair of state.gearSystem.getConnections()) {
          if (pair.parent.layer === "foreground" && pair.child.layer === "foreground") {
            this._drawGearLinkage(ctx, pair.parent, pair.child, 0.75);
          }
        }
        for (const gear of state.gearSystem.getGearsByLayer("foreground")) {
          SteampunkArt.drawGear(ctx, gear);
        }
      }

      // 6. Boarding gaps, static & moving wooden platforms, and safe recharge zones
      const pSystem = state.platformSystem;
      const gaps = pSystem ? pSystem.boardingGaps : ATTIC_SCENE.boardingGaps;
      const platforms = pSystem ? pSystem.platforms : ATTIC_SCENE.platforms;
      const safeZones = pSystem ? pSystem.safeZones : (state.safeZones || ATTIC_SCENE.safeZones);

      for (const gap of gaps) {
        SteampunkArt.drawBoardingGap(ctx, gap);
      }
      for (const platform of platforms) {
        if (platform.type === "moving") {
          SteampunkArt.drawMovingPlatform(ctx, platform, state.gearSystem);
        } else {
          SteampunkArt.drawWoodenPlatform(ctx, platform);
        }
      }

      for (const zone of safeZones) {
        const inside =
          state.screen === "PLAYING" && state.player ? state.player.isInsideZone(zone) : false;
        SteampunkArt.drawSafeRechargeZone(ctx, zone, state.elapsed, inside);
      }

      if (state.screen === "PLAYING" && Array.isArray(state.dashMarkers)) {
        for (const marker of state.dashMarkers) {
          ctx.save();
          ctx.font = "700 10.5px ui-monospace, SFMono-Regular, Menlo, Consolas, monospace";
          const tw = ctx.measureText(marker.label).width + 16;
          const bx = marker.x - tw / 2;
          const by = marker.y - 11;
          ctx.fillStyle = "rgba(18, 12, 8, 0.78)";
          ctx.fillRect(bx, by, tw, 20);
          ctx.strokeStyle = "rgba(255, 206, 108, 0.56)";
          ctx.lineWidth = 1.1;
          ctx.setLineDash([4, 3]);
          ctx.strokeRect(bx, by, tw, 20);
          ctx.setLineDash([]);
          ctx.fillStyle = "#ffe194";
          ctx.textAlign = "center";
          ctx.fillText(marker.label, marker.x, marker.y + 3);
          ctx.restore();
        }
      }

      // 7. Hanging brass lanterns casting warm golden light
      SteampunkArt.drawLantern(ctx, {
        x: 410,
        y: 92,
        chainLen: 82,
        swayAngle: Math.sin(state.elapsed * 1.3) * 0.04,
        flashIntensity: state.flashIntensity,
      });
      SteampunkArt.drawLantern(ctx, {
        x: 870,
        y: 92,
        chainLen: 82,
        swayAngle: Math.cos(state.elapsed * 1.15) * 0.04,
        flashIntensity: state.flashIntensity,
      });

      // 8. Exit doorway, Cuckoo Weight obstacles, Player character & stroboscope aiming/flash beam
      if (state.screen === "PLAYING") {
        if (state.cuckooWeightSystem && state.cuckooWeightSystem.weights.length > 0) {
          for (const weight of state.cuckooWeightSystem.weights) {
            SteampunkArt.drawCuckooWeight(ctx, weight, state.elapsed);
          }
        }
        if (state.exit) {
          const nearExit =
            state.player &&
            Math.hypot(
              state.player.x + state.player.width / 2 - (state.exit.x + state.exit.width / 2),
              state.player.y + state.player.height / 2 - (state.exit.y + state.exit.height / 2)
            ) < 95;
          const isExitLocked = Boolean(
            state.requireProgressForExit && state.progressCurrent < state.progressTarget
          );
          const exitPlaque = isExitLocked
            ? `SEALED ${state.progressCurrent}/${state.progressTarget}`
            : state.requireProgressForExit
              ? "EXIT OPEN"
              : (state.exit.label || "EXIT");
          SteampunkArt.drawLevelExit(
            ctx,
            state.exit,
            state.elapsed,
            Boolean(nearExit),
            isExitLocked,
            exitPlaque,
            state.exitUnlockAnim !== undefined ? state.exitUnlockAnim : 1
          );
        }
        if (state.player) {
          SteampunkArt.drawClockmakerPlayer(ctx, state.player);
          if (state.stroboscope && state.gearSystem) {
            this._drawStroboscopeAimAndBeam(ctx, state);
          }
        }
        if (state.tutorialEnabled && !state.isCompleted) {
          this._drawTutorialVisualHints(ctx, state);
        }
      }

      // 8. Golden strobe pulse rings & mechanical atmosphere
      const flashStrength =
        state.settings && state.settings.flashMode === "gentle"
          ? state.flashIntensity * 0.45
          : state.flashIntensity;

      this._drawPulseRings(ctx, state.pulseRings);
      SteampunkArt.drawAtmosphere(ctx, w, h, flashStrength, state.dustMotes);

      // Subtle low-battery pulsing warning edge vignette during gameplay
      if (
        state.screen === "PLAYING" &&
        state.energySystem &&
        (state.energySystem.isLow(1) || state.energySystem.isLow(2))
      ) {
        const warnPulse = 0.08 + Math.sin(state.elapsed * 7.5) * 0.06;
        const warnGrad = ctx.createLinearGradient(0, h - 130, 0, h);
        warnGrad.addColorStop(0, "rgba(235, 72, 48, 0)");
        warnGrad.addColorStop(1, `rgba(235, 72, 48, ${warnPulse})`);
        ctx.fillStyle = warnGrad;
        ctx.fillRect(0, h - 130, w, 130);
      }

      if (state.screen === "PLAYING") {
        if (state.isFinaleRunning) {
          this._drawFinaleSequenceOverlay(ctx, state, w, h);
        } else if (state.levelBannerTimer > 0) {
          this._drawLevelBanner(ctx, state.currentLevel, state.levelBannerTimer);
        }

        if (state.transitionTimer > 0) {
          this._drawLevelTransitionCurtain(
            ctx,
            w,
            h,
            state.transitionTimer,
            state.transitionDuration || 0.65
          );
        }

        if (pointer.inside && !state.isPaused && !state.isFinaleRunning && !state.isFailed) {
          this._drawPointerReticle(ctx, pointer);
        }
      }

      ctx.restore();
    }

    _drawLevelTransitionCurtain(ctx, w, h, timer, duration) {
      const progress = 1 - Math.max(0, Math.min(1, timer / Math.max(0.05, duration)));
      // Cubic ease-out brass shutter aperture parting smoothly from center
      const ease = 1 - Math.pow(1 - progress, 3);
      const halfOpen = ease * (w * 0.56);

      ctx.save();
      ctx.fillStyle = "#0e0704";
      ctx.fillRect(0, 0, Math.max(0, w / 2 - halfOpen), h);
      ctx.fillRect(Math.min(w, w / 2 + halfOpen), 0, Math.max(0, w / 2 - halfOpen), h);

      ctx.strokeStyle = CONFIG.PALETTE.brassMid;
      ctx.lineWidth = 4;
      if (w / 2 - halfOpen > 2) {
        ctx.beginPath();
        ctx.moveTo(w / 2 - halfOpen, 0);
        ctx.lineTo(w / 2 - halfOpen, h);
        ctx.moveTo(w / 2 + halfOpen, 0);
        ctx.lineTo(w / 2 + halfOpen, h);
        ctx.stroke();
      }
      ctx.restore();
    }

    _drawFinaleSequenceOverlay(ctx, state, w, h) {
      const t = Math.min(1, state.finaleTimer / Math.max(0.1, state.finaleDuration));
      const fadeIn = Math.min(1, state.finaleTimer / 0.35);

      ctx.save();

      // Golden cathedral light shafts radiating from the Grand Cuckoo Bell crown
      const burstGrad = ctx.createRadialGradient(w / 2, 150, 18, w / 2, 220, 540);
      burstGrad.addColorStop(0, `rgba(255, 244, 186, ${0.42 * fadeIn})`);
      burstGrad.addColorStop(0.45, `rgba(255, 196, 82, ${0.18 * (1 - t * 0.4)})`);
      burstGrad.addColorStop(1, "rgba(255, 190, 77, 0)");
      ctx.fillStyle = burstGrad;
      ctx.fillRect(0, 0, w, h);

      // Golden sparks / brass confetti particles raining through the attic
      if (Array.isArray(state.finaleSparks)) {
        for (const spark of state.finaleSparks) {
          ctx.fillStyle = spark.color;
          ctx.globalAlpha = Math.max(0, spark.alpha);
          ctx.beginPath();
          ctx.arc(spark.x, spark.y, spark.size, 0, Math.PI * 2);
          ctx.fill();
        }
      }

      // Grand Finale celebratory crest banner across lower-center sky
      ctx.globalAlpha = fadeIn;
      const boxW = 580;
      const boxH = 88;
      const bx = (w - boxW) / 2;
      const by = h * 0.62;
      ctx.fillStyle = "rgba(18, 8, 8, 0.92)";
      ctx.fillRect(bx, by, boxW, boxH);
      ctx.strokeStyle = "#ffe194";
      ctx.lineWidth = 2.4;
      ctx.strokeRect(bx, by, boxW, boxH);

      ctx.fillStyle = "#ffe89e";
      ctx.font = "700 24px Georgia, Times New Roman, serif";
      ctx.textAlign = "center";
      ctx.fillText("GRAND CUCKOO BELL ATTUNED", w / 2, by + 35);

      ctx.fillStyle = "#f0c87e";
      ctx.font = "600 13.5px system-ui, -apple-system, sans-serif";
      ctx.fillText("All 8 Master Nodes Synchronized — Cathedral Bell Awakening!", w / 2, by + 62);

      ctx.restore();
    }

    _drawLevelBanner(ctx, levelNumber, timer) {
      const { LOGICAL_WIDTH: w, PALETTE } = CONFIG;
      const levelMeta = LEVEL_METADATA[levelNumber] || LEVEL_METADATA[1];
      const fadeIn = Math.min(1, (3.2 - timer) / 0.35);
      const fadeOut = Math.min(1, timer / 0.6);
      const alpha = Math.max(0, Math.min(fadeIn, fadeOut));

      ctx.save();
      ctx.globalAlpha = alpha;

      const boxW = levelMeta.completionCondition ? 560 : 470;
      const boxH = levelMeta.completionCondition ? 88 : 74;
      const bx = (w - boxW) / 2;
      const by = 82;

      ctx.fillStyle = "rgba(18, 10, 5, 0.9)";
      ctx.fillRect(bx, by, boxW, boxH);
      ctx.strokeStyle = PALETTE.brassMid;
      ctx.lineWidth = 2;
      ctx.strokeRect(bx, by, boxW, boxH);

      ctx.fillStyle = PALETTE.brassLight;
      ctx.font = "700 21px Georgia, Times New Roman, serif";
      ctx.textAlign = "center";
      ctx.fillText(
        `LEVEL ${levelNumber}: ${levelMeta.name.toUpperCase()}`,
        w / 2,
        by + 30
      );

      ctx.fillStyle = PALETTE.muted;
      ctx.font = "500 13px system-ui, -apple-system, sans-serif";
      ctx.fillText(levelMeta.objective, w / 2, by + 52);

      if (levelMeta.completionCondition) {
        ctx.fillStyle = "#ffe194";
        ctx.font = "600 11.5px system-ui, -apple-system, sans-serif";
        ctx.fillText(`Goal: ${levelMeta.completionCondition}`, w / 2, by + 73);
      }
      ctx.restore();
    }

    _drawPulseRings(ctx, rings) {
      for (const ring of rings) {
        ctx.save();
        ctx.strokeStyle = `rgba(255, 212, 121, ${ring.alpha})`;
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.arc(ring.x, ring.y, ring.radius, 0, Math.PI * 2);
        ctx.stroke();

        ctx.strokeStyle = `rgba(196, 104, 53, ${ring.alpha * 0.55})`;
        ctx.lineWidth = 1.5;
        ctx.beginPath();
        ctx.arc(ring.x, ring.y, Math.max(4, ring.radius - 10), 0, Math.PI * 2);
        ctx.stroke();
        ctx.restore();
      }
    }

    _drawPointerReticle(ctx, pointer) {
      ctx.save();
      ctx.strokeStyle = "rgba(255, 212, 121, 0.72)";
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.arc(pointer.x, pointer.y, 13, 0, Math.PI * 2);
      ctx.moveTo(pointer.x - 19, pointer.y);
      ctx.lineTo(pointer.x - 7, pointer.y);
      ctx.moveTo(pointer.x + 7, pointer.y);
      ctx.lineTo(pointer.x + 19, pointer.y);
      ctx.moveTo(pointer.x, pointer.y - 19);
      ctx.lineTo(pointer.x, pointer.y - 7);
      ctx.moveTo(pointer.x, pointer.y + 7);
      ctx.lineTo(pointer.x, pointer.y + 19);
      ctx.stroke();
      ctx.restore();
    }

    _drawGearLinkage(ctx, gearA, gearB, alpha = 0.6) {
      ctx.save();
      ctx.globalAlpha = alpha;
      ctx.strokeStyle = "#3c2817";
      ctx.lineWidth = 7;
      ctx.lineCap = "round";
      ctx.beginPath();
      ctx.moveTo(gearA.x, gearA.y);
      ctx.lineTo(gearB.x, gearB.y);
      ctx.stroke();

      ctx.strokeStyle = "#8d6334";
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(gearA.x, gearA.y);
      ctx.lineTo(gearB.x, gearB.y);
      ctx.stroke();
      ctx.restore();
    }

    _drawPendulumChimeArc(ctx, pivotX, pivotY, length, inChimeWindow, chimePulseTimer) {
      ctx.save();
      ctx.translate(pivotX, pivotY);

      // Full pendulum sweep guide arc
      ctx.strokeStyle = "rgba(217, 164, 65, 0.2)";
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(0, 0, length, Math.PI / 2 - 0.36, Math.PI / 2 + 0.36);
      ctx.stroke();

      // Central Pendulum-Chime timing window
      const chimeBoost = inChimeWindow ? 1 : chimePulseTimer * 1.5;
      ctx.strokeStyle = inChimeWindow
        ? "rgba(255, 224, 130, 0.92)"
        : `rgba(217, 164, 65, ${0.38 + chimeBoost * 0.35})`;
      ctx.lineWidth = inChimeWindow ? 5 : 3;
      ctx.beginPath();
      ctx.arc(0, 0, length, Math.PI / 2 - 0.115, Math.PI / 2 + 0.115);
      ctx.stroke();

      // Subtle CHIME badge below center arc when aligned
      if (inChimeWindow) {
        ctx.fillStyle = "rgba(255, 224, 130, 0.95)";
        ctx.font = "700 11px system-ui, -apple-system, sans-serif";
        ctx.textAlign = "center";
        ctx.fillText("CHIME SYNC", 0, length + 42);
      }
      ctx.restore();
    }

    _drawStroboscopeAimAndBeam(ctx, state) {
      const { stroboscope, gearSystem, player } = state;
      const targetGear = stroboscope.targetGearId
        ? gearSystem.getGear(stroboscope.targetGearId)
        : null;

      // Render compact node labels under targetable multi-node gears (for clear route planning)
      const targetableGears = gearSystem.getTargetableGears();
      if (targetableGears.length >= 2) {
        for (const gear of targetableGears) {
          if (!gear.nodeLabel) continue;
          if (stroboscope.isActive && targetGear && gear.id === targetGear.id) continue;
          const isAttuned = Boolean(state.attunedNodeIds && state.attunedNodeIds.has(gear.id));
          const badge = isAttuned ? `${gear.nodeLabel} OK` : gear.nodeLabel;
          ctx.save();
          ctx.font = "700 10px ui-monospace, SFMono-Regular, Menlo, Consolas, monospace";
          const bw = ctx.measureText(badge).width + 10;
          const bx = gear.x - bw / 2;
          const by = gear.y + gear.radius + 10;
          ctx.fillStyle = "rgba(14, 8, 5, 0.84)";
          ctx.fillRect(bx, by, bw, 15);
          ctx.strokeStyle = gear.isFrozen || isAttuned ? "#8ee8ff" : "rgba(217, 164, 65, 0.58)";
          ctx.lineWidth = 1;
          ctx.strokeRect(bx, by, bw, 15);
          ctx.fillStyle = gear.isFrozen || isAttuned ? "#b8f2ff" : "#ffe194";
          ctx.textAlign = "center";
          ctx.fillText(badge, gear.x, by + 11);
          ctx.restore();
        }
      }

      const emitterX = player.x + player.width / 2 + player.facing * 10;
      const emitterY = player.y + 20;

      // Active aiming cone, shutter aperture at emitter & target lock brackets
      if (stroboscope.isActive && targetGear) {
        const dx = targetGear.x - emitterX;
        const dy = targetGear.y - emitterY;
        const dist = Math.max(1, Math.hypot(dx, dy));
        const angle = Math.atan2(dy, dx);

        // Translucent golden aiming cone
        const coneGrad = ctx.createLinearGradient(emitterX, emitterY, targetGear.x, targetGear.y);
        coneGrad.addColorStop(0, "rgba(255, 218, 128, 0.28)");
        coneGrad.addColorStop(1, "rgba(255, 190, 77, 0.06)");

        ctx.save();
        ctx.fillStyle = coneGrad;
        ctx.beginPath();
        ctx.moveTo(emitterX, emitterY);
        ctx.lineTo(
          emitterX + Math.cos(angle - 0.08) * dist,
          emitterY + Math.sin(angle - 0.08) * dist
        );
        ctx.lineTo(
          emitterX + Math.cos(angle + 0.08) * dist,
          emitterY + Math.sin(angle + 0.08) * dist
        );
        ctx.closePath();
        ctx.fill();

        // Dashed sightline
        ctx.strokeStyle = stroboscope.inChimeWindow
          ? "rgba(255, 232, 148, 0.8)"
          : "rgba(255, 198, 92, 0.45)";
        ctx.lineWidth = 1.5;
        ctx.setLineDash([7, 6]);
        ctx.beginPath();
        ctx.moveTo(emitterX, emitterY);
        ctx.lineTo(targetGear.x, targetGear.y);
        ctx.stroke();
        ctx.setLineDash([]);

        // Spinning shutter-disc ring around emitter
        ctx.translate(emitterX, emitterY);
        ctx.rotate(stroboscope.shutterAngle);
        ctx.strokeStyle = "rgba(255, 214, 120, 0.82)";
        ctx.lineWidth = 1.8;
        ctx.beginPath();
        ctx.arc(0, 0, 14, 0, Math.PI * 2);
        ctx.stroke();
        for (let i = 0; i < 6; i++) {
          const sa = (i / 6) * Math.PI * 2;
          ctx.beginPath();
          ctx.moveTo(Math.cos(sa) * 6, Math.sin(sa) * 6);
          ctx.lineTo(Math.cos(sa) * 14, Math.sin(sa) * 14);
          ctx.stroke();
        }
        ctx.restore();

        // Rotating brass target lock brackets around targeted gear node
        ctx.save();
        ctx.translate(targetGear.x, targetGear.y);
        ctx.rotate(state.elapsed * 0.9);
        const lockR = targetGear.radius + 11;
        ctx.strokeStyle = targetGear.isFrozen
          ? "#8ee8ff"
          : stroboscope.inChimeWindow
            ? "#ffe89e"
            : "#ffbe4d";
        ctx.lineWidth = 2.4;
        for (let i = 0; i < 4; i++) {
          const a = (i / 4) * Math.PI * 2;
          ctx.beginPath();
          ctx.arc(0, 0, lockR, a - 0.24, a + 0.24);
          ctx.stroke();
        }
        ctx.restore();

        // Compact target info tag
        ctx.save();
        const speedVal = targetGear.speed.toFixed(1);
        const prefix = targetGear.nodeLabel || "TARGET";
        const tag = targetGear.isFrozen
          ? `${prefix} • FROZEN ${targetGear.freezeTimer.toFixed(1)}s`
          : `${prefix} • ${speedVal} rad/s`;
        ctx.font = "700 11px ui-monospace, SFMono-Regular, Menlo, Consolas, monospace";
        const tw = ctx.measureText(tag).width + 12;
        const tx = targetGear.x - tw / 2;
        const ty = targetGear.y + targetGear.radius + 12;
        ctx.fillStyle = "rgba(14, 8, 5, 0.86)";
        ctx.fillRect(tx, ty, tw, 17);
        ctx.strokeStyle = targetGear.isFrozen ? "#8ee8ff" : "rgba(255, 200, 92, 0.72)";
        ctx.lineWidth = 1;
        ctx.strokeRect(tx, ty, tw, 17);
        ctx.fillStyle = targetGear.isFrozen ? "#c8f4ff" : "#ffe89e";
        ctx.textAlign = "center";
        ctx.fillText(tag, targetGear.x, ty + 12);
        ctx.restore();
      }

      // Timed Flash Beam & Shutter Aperture Flare (non-blinding localized light)
      if (stroboscope.beamFlashTimer > 0) {
        const t = stroboscope.beamFlashTimer / 0.45;
        ctx.save();
        ctx.strokeStyle = `rgba(255, 236, 170, ${t * 0.9})`;
        ctx.lineWidth = 10 * t + 2;
        ctx.lineCap = "round";
        ctx.beginPath();
        ctx.moveTo(stroboscope.beamOrigin.x, stroboscope.beamOrigin.y);
        ctx.lineTo(stroboscope.beamTarget.x, stroboscope.beamTarget.y);
        ctx.stroke();

        ctx.strokeStyle = `rgba(255, 255, 240, ${t})`;
        ctx.lineWidth = 3 * t + 1;
        ctx.beginPath();
        ctx.moveTo(stroboscope.beamOrigin.x, stroboscope.beamOrigin.y);
        ctx.lineTo(stroboscope.beamTarget.x, stroboscope.beamTarget.y);
        ctx.stroke();

        // Localized golden spotlight halo around the frozen gear node
        const hitGlow = ctx.createRadialGradient(
          stroboscope.beamTarget.x,
          stroboscope.beamTarget.y,
          6,
          stroboscope.beamTarget.x,
          stroboscope.beamTarget.y,
          95
        );
        hitGlow.addColorStop(0, `rgba(255, 238, 175, ${t * 0.48})`);
        hitGlow.addColorStop(1, "rgba(255, 190, 77, 0)");
        ctx.fillStyle = hitGlow;
        ctx.beginPath();
        ctx.arc(stroboscope.beamTarget.x, stroboscope.beamTarget.y, 95, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      }

      // Floating feedback label (e.g. "CHIME SYNC! FROZEN 4.5s")
      if (stroboscope.feedbackTimer > 0 && stroboscope.feedbackText) {
        const alpha = Math.min(1, stroboscope.feedbackTimer / 0.4);
        const riseY = (1.35 - stroboscope.feedbackTimer) * 14;
        ctx.save();
        ctx.globalAlpha = alpha;
        ctx.font = "700 12px system-ui, -apple-system, sans-serif";
        ctx.textAlign = "center";
        ctx.fillStyle = "#0b0604";
        ctx.fillText(stroboscope.feedbackText, stroboscope.feedbackPos.x + 1, stroboscope.feedbackPos.y - riseY + 1);
        ctx.fillStyle = "#8ee8ff";
        ctx.fillText(stroboscope.feedbackText, stroboscope.feedbackPos.x, stroboscope.feedbackPos.y - riseY);
        ctx.restore();
      }
    }

    _drawTutorialVisualHints(ctx, state) {
      const { tutorialStep, gearSystem, exit, elapsed } = state;
      const node1 = gearSystem ? gearSystem.getGear("fg-l2") : null;
      const node2 = gearSystem ? gearSystem.getGear("fg-r2") : null;

      if (tutorialStep === 1) {
        SteampunkArt.drawTutorialHintMarker(ctx, 185, 560, "A / D MOVE • SPACE JUMP", elapsed);
      } else if (tutorialStep === 2 && node1) {
        SteampunkArt.drawTutorialHintMarker(ctx, node1.x, node1.y - node1.radius - 16, "PRESS [E] TO ACTIVATE STROBE", elapsed);
      } else if (tutorialStep === 3 && node1) {
        SteampunkArt.drawTutorialHintMarker(ctx, node1.x, node1.y - node1.radius - 16, "PRESS [F] OR CLICK NODE 1", elapsed);
      } else if (tutorialStep === 4) {
        SteampunkArt.drawTutorialHintMarker(ctx, 495, 560, "SAFE BOARDING • CROSS BRIDGE", elapsed, "#8ee8ff");
      } else if (tutorialStep === 5) {
        if (node2 && !node2.isFrozen && state.player && state.player.x < 940) {
          const aimedAtNode2 = state.stroboscope && state.stroboscope.targetGearId === "fg-r2";
          const hintLabel = aimedAtNode2 ? "PRESS [F] OR CLICK NODE 2" : "PRESS [Q] TO AIM NODE 2";
          SteampunkArt.drawTutorialHintMarker(ctx, node2.x, node2.y - node2.radius - 16, hintLabel, elapsed);
        } else if (exit) {
          SteampunkArt.drawTutorialHintMarker(ctx, exit.x + exit.width / 2, exit.y - 30, "ENTER EXIT!", elapsed, "#ffe89e");
        }
      }
    }
  }

  const SETTINGS_STORAGE_KEY = "cuckoo_stroboscope_settings";
  const PROGRESS_STORAGE_KEY = "cuckoo_stroboscope_progress";
  const TOTAL_LEVELS = 5;

  const BASE_ATTIC_GEARS = Object.freeze([
    // Left connected background gear train (Large CW -> Medium CCW -> Small fast CW)
    { id: "l-bull", x: 205, y: 268, radius: 92, teeth: 18, speed: 0.62, direction: 1, material: "brass", spokes: 6, layer: "background", alpha: 0.65 },
    { id: "l-idler", x: 320, y: 350, radius: 60, teeth: 12, connectedTo: "l-bull", material: "copper", spokes: 5, layer: "background", alpha: 0.74 },
    { id: "l-pinion", x: 258, y: 419, radius: 40, teeth: 8, connectedTo: "l-idler", material: "brass", spokes: 4, layer: "background", alpha: 0.84 },

    // Right connected background gear train (Large CCW -> Medium CW -> Small fast CCW)
    { id: "r-bull", x: 1075, y: 270, radius: 96, teeth: 20, speed: 0.56, direction: -1, material: "bronze", spokes: 6, layer: "background", alpha: 0.65 },
    { id: "r-idler", x: 957, y: 354, radius: 60, teeth: 12, connectedTo: "r-bull", material: "copper", spokes: 5, layer: "background", alpha: 0.74 },
    { id: "r-pinion", x: 1017, y: 422, radius: 38, teeth: 8, connectedTo: "r-idler", material: "brass", spokes: 4, layer: "background", alpha: 0.84 },

    // Fast counter-rotating center escapement gears flanking the master clock
    { id: "c-left", x: 522, y: 404, radius: 64, teeth: 14, speed: 1.55, direction: -1, material: "copper", spokes: 5, layer: "background", alpha: 0.82 },
    { id: "c-right", x: 758, y: 404, radius: 64, teeth: 14, speed: 1.55, direction: 1, material: "brass", spokes: 5, layer: "background", alpha: 0.82 },

    // Foreground corner connected gear pairs (Fast driven pinions)
    { id: "fg-l1", x: 112, y: 548, radius: 66, teeth: 14, speed: 0.95, direction: 1, material: "brass", spokes: 5, layer: "foreground", alpha: 0.94 },
    { id: "fg-l2", x: 199, y: 498, radius: 42, teeth: 9, connectedTo: "fg-l1", material: "copper", spokes: 4, layer: "foreground", alpha: 0.94 },
    { id: "fg-r1", x: 1168, y: 548, radius: 66, teeth: 14, speed: 0.95, direction: -1, material: "copper", spokes: 6, layer: "foreground", alpha: 0.94 },
    { id: "fg-r2", x: 1081, y: 498, radius: 42, teeth: 9, connectedTo: "fg-r1", material: "brass", spokes: 4, layer: "foreground", alpha: 0.94 },
  ]);

  const LEVEL1_GEARS = Object.freeze([
    // Gentle background clockwork decor (non-targetable so Level 1 focuses strictly on the 2-node stroboscope)
    { id: "l-bull", x: 205, y: 268, radius: 92, teeth: 18, speed: 0.45, direction: 1, material: "brass", spokes: 6, layer: "background", targetable: false, alpha: 0.56 },
    { id: "l-idler", x: 320, y: 350, radius: 60, teeth: 12, connectedTo: "l-bull", material: "copper", spokes: 5, layer: "background", targetable: false, alpha: 0.62 },
    { id: "r-bull", x: 1075, y: 270, radius: 96, teeth: 20, speed: 0.42, direction: -1, material: "bronze", spokes: 6, layer: "background", targetable: false, alpha: 0.56 },
    { id: "r-idler", x: 957, y: 354, radius: 60, teeth: 12, connectedTo: "r-bull", material: "copper", spokes: 5, layer: "background", targetable: false, alpha: 0.62 },

    // Two-Node Stroboscope Targetable Fast Gears driving Level 1's crossing bridges
    { id: "fg-l1", x: 112, y: 548, radius: 66, teeth: 14, speed: 0.9, direction: 1, material: "brass", spokes: 5, layer: "foreground", targetable: false, alpha: 0.9 },
    { id: "fg-l2", x: 199, y: 498, radius: 42, teeth: 9, connectedTo: "fg-l1", material: "copper", spokes: 4, layer: "foreground", targetable: true, nodeLabel: "NODE 1", alpha: 0.96 },
    { id: "fg-r1", x: 1168, y: 548, radius: 66, teeth: 14, speed: 0.9, direction: -1, material: "copper", spokes: 6, layer: "foreground", targetable: false, alpha: 0.9 },
    { id: "fg-r2", x: 1081, y: 498, radius: 42, teeth: 9, connectedTo: "fg-r1", material: "brass", spokes: 4, layer: "foreground", targetable: true, nodeLabel: "NODE 2", alpha: 0.96 },
  ]);

  const LEVEL2_GEARS = Object.freeze([
    // Left & right 3-gear compound clockwork trains (opposite directions, cascading tooth ratios)
    { id: "l-bull", x: 205, y: 266, radius: 90, teeth: 18, speed: 0.78, direction: 1, material: "brass", spokes: 6, layer: "background", targetable: false, alpha: 0.62 },
    { id: "l-idler", x: 318, y: 348, radius: 58, teeth: 12, connectedTo: "l-bull", material: "copper", spokes: 5, layer: "background", targetable: false, alpha: 0.7 },
    { id: "l-pinion", x: 256, y: 416, radius: 38, teeth: 8, connectedTo: "l-idler", material: "brass", spokes: 4, layer: "background", targetable: false, alpha: 0.78 },

    { id: "r-bull", x: 1074, y: 268, radius: 92, teeth: 20, speed: 0.74, direction: -1, material: "bronze", spokes: 6, layer: "background", targetable: false, alpha: 0.62 },
    { id: "r-idler", x: 960, y: 350, radius: 58, teeth: 12, connectedTo: "r-bull", material: "copper", spokes: 5, layer: "background", targetable: false, alpha: 0.7 },
    { id: "r-pinion", x: 1020, y: 418, radius: 38, teeth: 8, connectedTo: "r-idler", material: "brass", spokes: 4, layer: "background", targetable: false, alpha: 0.78 },

    // NODE 1: Left shuttle drive train (controls lv2-br1 across Gap 1)
    { id: "fg-l1", x: 112, y: 548, radius: 66, teeth: 14, speed: 1.05, direction: 1, material: "brass", spokes: 5, layer: "foreground", targetable: false, alpha: 0.92 },
    { id: "fg-l2", x: 199, y: 498, radius: 42, teeth: 9, connectedTo: "fg-l1", material: "copper", spokes: 4, layer: "foreground", targetable: true, nodeLabel: "NODE 1", alpha: 0.96 },

    // NODE 2: Center-left lift drive train (controls lv2-lift-c over Center Pit)
    { id: "c-drive-l", x: 444, y: 466, radius: 58, teeth: 14, speed: 1.2, direction: -1, material: "bronze", spokes: 5, layer: "foreground", targetable: false, alpha: 0.88 },
    { id: "c-left", x: 536, y: 412, radius: 44, teeth: 10, connectedTo: "c-drive-l", material: "brass", spokes: 5, layer: "foreground", targetable: true, nodeLabel: "NODE 2", alpha: 0.96 },

    // NODE 3: Center-right high-speed pinion train (controls upper shuttle lv2-br2)
    { id: "c-drive-r", x: 862, y: 266, radius: 50, teeth: 12, speed: 1.45, direction: 1, material: "bronze", spokes: 5, layer: "background", targetable: false, alpha: 0.8 },
    { id: "c-right", x: 774, y: 294, radius: 38, teeth: 8, connectedTo: "c-drive-r", material: "copper", spokes: 4, layer: "foreground", targetable: true, nodeLabel: "NODE 3", alpha: 0.96 },

    // NODE 4: East tower elevator drive train (controls lv2-lift-r up to Clock Tower EXIT)
    { id: "fg-r1", x: 1168, y: 548, radius: 66, teeth: 14, speed: 1.35, direction: -1, material: "copper", spokes: 6, layer: "foreground", targetable: false, alpha: 0.92 },
    { id: "fg-r2", x: 1081, y: 498, radius: 42, teeth: 9, connectedTo: "fg-r1", material: "brass", spokes: 4, layer: "foreground", targetable: true, nodeLabel: "NODE 4", alpha: 0.96 },
  ]);

  const LEVEL3_GEARS = Object.freeze([
    // NODE 1: Lower-left meshed pair (drives lv3-br1 across Gap 1)
    { id: "fg-l1", x: 112, y: 548, radius: 66, teeth: 14, speed: 1.15, direction: 1, material: "brass", spokes: 5, layer: "foreground", targetable: false, alpha: 0.92 },
    { id: "fg-l2", x: 199, y: 498, radius: 42, teeth: 9, connectedTo: "fg-l1", material: "copper", spokes: 4, layer: "foreground", targetable: true, nodeLabel: "NODE 1", nodeOrder: 1, alpha: 0.96 },

    // NODE 2: East tower lift meshed pair (drives lv3-lift-e up to upper rafters)
    { id: "fg-r1", x: 1184, y: 504, radius: 58, teeth: 14, speed: 1.25, direction: -1, material: "copper", spokes: 6, layer: "foreground", targetable: false, alpha: 0.92 },
    { id: "fg-r2", x: 1096, y: 456, radius: 40, teeth: 9, connectedTo: "fg-r1", material: "brass", spokes: 4, layer: "foreground", targetable: true, nodeLabel: "NODE 2", nodeOrder: 2, alpha: 0.96 },

    // NODE 3: Upper-right 3-gear interconnected train (freezing r-idler cascades stasis to fast child r-pinion!)
    { id: "r-bull", x: 960, y: 246, radius: 66, teeth: 18, speed: 0.92, direction: -1, material: "bronze", spokes: 6, layer: "background", targetable: false, alpha: 0.72 },
    { id: "r-idler", x: 872, y: 286, radius: 44, teeth: 11, connectedTo: "r-bull", material: "copper", spokes: 5, layer: "foreground", targetable: true, nodeLabel: "NODE 3", nodeOrder: 3, alpha: 0.96 },
    { id: "r-pinion", x: 798, y: 254, radius: 34, teeth: 8, connectedTo: "r-idler", material: "brass", spokes: 4, layer: "foreground", targetable: false, alpha: 0.9 },

    // NODE 4: Center-left interconnected escapement train (drives upper shuttle lv3-up-br2)
    { id: "c-drive", x: 434, y: 236, radius: 46, teeth: 12, speed: 1.4, direction: 1, material: "bronze", spokes: 5, layer: "background", targetable: false, alpha: 0.78 },
    { id: "c-right", x: 364, y: 266, radius: 34, teeth: 9, connectedTo: "c-drive", material: "copper", spokes: 4, layer: "background", targetable: false, alpha: 0.74 },
    { id: "c-left", x: 510, y: 272, radius: 38, teeth: 8, connectedTo: "c-drive", material: "brass", spokes: 4, layer: "foreground", targetable: true, nodeLabel: "NODE 4", nodeOrder: 4, alpha: 0.96 },

    // NODE 5: Belfry 3-gear compound train (accelerating pinion drives final Belfry Crown lift lv3-lift-w)
    { id: "l-bull", x: 186, y: 206, radius: 66, teeth: 18, speed: 0.95, direction: 1, material: "brass", spokes: 6, layer: "background", targetable: false, alpha: 0.72 },
    { id: "l-idler", x: 290, y: 256, radius: 44, teeth: 11, connectedTo: "l-bull", material: "copper", spokes: 5, layer: "background", targetable: false, alpha: 0.8 },
    { id: "l-pinion", x: 232, y: 306, radius: 34, teeth: 8, connectedTo: "l-idler", material: "brass", spokes: 4, layer: "foreground", targetable: true, nodeLabel: "NODE 5", nodeOrder: 5, alpha: 0.96 },
  ]);

  const LEVEL4_GEARS = Object.freeze([
    // NODE 1: Lower-left meshed pair driving Entry Shuttle lv4-br1
    { id: "fg-l1", x: 110, y: 548, radius: 64, teeth: 14, speed: 1.28, direction: 1, material: "brass", spokes: 5, layer: "foreground", targetable: false, alpha: 0.92 },
    { id: "fg-l2", x: 196, y: 500, radius: 40, teeth: 9, connectedTo: "fg-l1", material: "copper", spokes: 4, layer: "foreground", targetable: true, nodeLabel: "NODE 1", nodeOrder: 1, alpha: 0.96 },

    // NODE 2: Center elevator drive pair (locks lv4-lift-mid up toward East Pendulum)
    { id: "c-drive-lo", x: 614, y: 514, radius: 52, teeth: 13, speed: 1.4, direction: -1, material: "bronze", spokes: 5, layer: "foreground", targetable: false, alpha: 0.88 },
    { id: "c-right", x: 696, y: 472, radius: 38, teeth: 9, connectedTo: "c-drive-lo", material: "brass", spokes: 4, layer: "foreground", targetable: true, nodeLabel: "NODE 2", nodeOrder: 2, alpha: 0.96 },

    // NODE 3: Lower-east bridge drive pair (locks lv4-bridge-e under swinging pendulum weight)
    { id: "fg-r1", x: 1088, y: 566, radius: 60, teeth: 14, speed: 1.38, direction: 1, material: "copper", spokes: 5, layer: "foreground", targetable: false, alpha: 0.92 },
    { id: "fg-r2", x: 1002, y: 518, radius: 40, teeth: 9, connectedTo: "fg-r1", material: "brass", spokes: 4, layer: "foreground", targetable: true, nodeLabel: "NODE 3", nodeOrder: 3, alpha: 0.96 },

    // NODE 4: East 3-gear compound tower lift train (locks lv4-lift-e up to upper rafters)
    { id: "r-bull", x: 1174, y: 210, radius: 62, teeth: 18, speed: 1.05, direction: -1, material: "bronze", spokes: 6, layer: "background", targetable: false, alpha: 0.72 },
    { id: "r-idler", x: 1084, y: 260, radius: 42, teeth: 11, connectedTo: "r-bull", material: "copper", spokes: 5, layer: "foreground", targetable: false, alpha: 0.86 },
    { id: "r-pinion", x: 1012, y: 294, radius: 32, teeth: 8, connectedTo: "r-idler", material: "brass", spokes: 4, layer: "foreground", targetable: true, nodeLabel: "NODE 4", nodeOrder: 4, alpha: 0.96 },

    // NODE 5: Upper-center high-speed orbital bridge drive train (locks lv4-upper-shuttle)
    { id: "c-drive-hi", x: 784, y: 316, radius: 48, teeth: 12, speed: 1.55, direction: 1, material: "bronze", spokes: 5, layer: "background", targetable: false, alpha: 0.78 },
    { id: "c-upper", x: 706, y: 280, radius: 34, teeth: 8, connectedTo: "c-drive-hi", material: "copper", spokes: 4, layer: "foreground", targetable: true, nodeLabel: "NODE 5", nodeOrder: 5, alpha: 0.96 },

    // NODE 6: Upper-west 3-gear compound finale train (locks lv4-final-br to Belfry EXIT)
    { id: "l-bull", x: 206, y: 296, radius: 64, teeth: 18, speed: 1.1, direction: 1, material: "brass", spokes: 6, layer: "background", targetable: false, alpha: 0.74 },
    { id: "l-idler", x: 298, y: 250, radius: 42, teeth: 11, connectedTo: "l-bull", material: "copper", spokes: 5, layer: "foreground", targetable: false, alpha: 0.86 },
    { id: "l-pinion", x: 232, y: 206, radius: 32, teeth: 8, connectedTo: "l-idler", material: "brass", spokes: 4, layer: "foreground", targetable: true, nodeLabel: "NODE 6", nodeOrder: 6, alpha: 0.96 },
  ]);

  const LEVEL5_GEARS = Object.freeze([
    // NODE 1: Lower-left bridge pair (locks lv5-br1 across Gap 1)
    { id: "fg-l1", x: 110, y: 548, radius: 64, teeth: 14, speed: 1.35, direction: 1, material: "brass", spokes: 5, layer: "foreground", targetable: false, alpha: 0.92 },
    { id: "fg-l2", x: 196, y: 500, radius: 40, teeth: 9, connectedTo: "fg-l1", material: "copper", spokes: 4, layer: "foreground", targetable: true, nodeLabel: "NODE 1", nodeOrder: 1, alpha: 0.96 },

    // NODE 2: Lower-east bridge pair (locks lv5-br2 into Lower-East Sanctuary Pad B)
    { id: "c-drive-lo", x: 906, y: 540, radius: 52, teeth: 13, speed: 1.45, direction: -1, material: "bronze", spokes: 5, layer: "foreground", targetable: false, alpha: 0.88 },
    { id: "c-lo", x: 992, y: 506, radius: 38, teeth: 9, connectedTo: "c-drive-lo", material: "brass", spokes: 4, layer: "foreground", targetable: true, nodeLabel: "NODE 2", nodeOrder: 2, alpha: 0.96 },

    // NODE 3: East vertical elevator pair (locks lv5-lift-e up to East Mid Shelf)
    { id: "fg-r1", x: 1182, y: 506, radius: 58, teeth: 14, speed: 1.45, direction: -1, material: "copper", spokes: 6, layer: "foreground", targetable: false, alpha: 0.92 },
    { id: "fg-r2", x: 1094, y: 462, radius: 38, teeth: 9, connectedTo: "fg-r1", material: "brass", spokes: 4, layer: "foreground", targetable: true, nodeLabel: "NODE 3", nodeOrder: 3, alpha: 0.96 },

    // NODE 4: East 3-gear compound rafter train (locks lv5-bridge-e under pendulum weight)
    { id: "r-bull", x: 1176, y: 208, radius: 62, teeth: 18, speed: 1.15, direction: -1, material: "bronze", spokes: 6, layer: "background", targetable: false, alpha: 0.74 },
    { id: "r-idler", x: 1084, y: 256, radius: 42, teeth: 11, connectedTo: "r-bull", material: "copper", spokes: 5, layer: "foreground", targetable: false, alpha: 0.86 },
    { id: "r-pinion", x: 1004, y: 294, radius: 32, teeth: 8, connectedTo: "r-idler", material: "brass", spokes: 4, layer: "foreground", targetable: true, nodeLabel: "NODE 4", nodeOrder: 4, alpha: 0.96 },

    // NODE 5: Skylight East escapement pair (locks lv5-up-r under elliptical orbit weight)
    { id: "c-drive-r", x: 816, y: 404, radius: 48, teeth: 12, speed: 1.6, direction: 1, material: "bronze", spokes: 5, layer: "background", targetable: false, alpha: 0.82 },
    { id: "c-right", x: 734, y: 368, radius: 36, teeth: 8, connectedTo: "c-drive-r", material: "copper", spokes: 4, layer: "foreground", targetable: true, nodeLabel: "NODE 5", nodeOrder: 5, alpha: 0.96 },

    // NODE 6: Skylight West escapement pair (locks lv5-up-l before Sky Dash #2)
    { id: "c-drive-l", x: 464, y: 404, radius: 48, teeth: 12, speed: 1.65, direction: -1, material: "bronze", spokes: 5, layer: "background", targetable: false, alpha: 0.82 },
    { id: "c-left", x: 546, y: 368, radius: 36, teeth: 8, connectedTo: "c-drive-l", material: "brass", spokes: 4, layer: "foreground", targetable: true, nodeLabel: "NODE 6", nodeOrder: 6, alpha: 0.96 },

    // NODE 7: West Belfry 3-gear compound lift train (locks lv5-lift-w up to High-West Shelf)
    { id: "l-bull", x: 198, y: 224, radius: 62, teeth: 18, speed: 1.2, direction: 1, material: "brass", spokes: 6, layer: "background", targetable: false, alpha: 0.74 },
    { id: "l-idler", x: 290, y: 268, radius: 42, teeth: 11, connectedTo: "l-bull", material: "copper", spokes: 5, layer: "foreground", targetable: false, alpha: 0.86 },
    { id: "l-pinion", x: 218, y: 314, radius: 34, teeth: 8, connectedTo: "l-idler", material: "brass", spokes: 4, layer: "foreground", targetable: true, nodeLabel: "NODE 7", nodeOrder: 7, alpha: 0.96 },

    // NODE 8: High Cathedral Crown drive train (locks lv5-crown-br into Grand Cuckoo Bell Sanctuary)
    { id: "c-crown-drive", x: 350, y: 110, radius: 42, teeth: 11, speed: 1.85, direction: 1, material: "copper", spokes: 5, layer: "background", targetable: false, alpha: 0.84 },
    { id: "c-crown", x: 422, y: 126, radius: 32, teeth: 8, connectedTo: "c-crown-drive", material: "brass", spokes: 4, layer: "foreground", targetable: true, nodeLabel: "NODE 8", nodeOrder: 8, alpha: 0.98 },
  ]);

  const LEVEL_METADATA = Object.freeze({
    1: {
      name: "Attic Threshold",
      objective: "Learn controls, freeze Node 1 & Node 2, and reach the Exit",
      targetProgress: 2,
      showCuckooWeights: false,
      tutorialEnabled: true,
      freezeDurationStandard: 4.2,
      freezeDurationChime: 6.0,
      spawn: ATTIC_SCENE.spawn,
      exit: { x: 1142, y: 530, width: 64, height: 86, label: "EXIT" },
      safeZones: ATTIC_SCENE.safeZones,
      platforms: [
        // Single-screen introductory attic layout (clear sightlines, beginner-friendly)
        { id: "mid-l", type: "static", x: 64, y: 472, width: 240, height: 24, planks: 2, leftBroken: false, rightBroken: true, supports: true },
        { id: "mid-r", type: "static", x: 976, y: 472, width: 240, height: 24, planks: 2, leftBroken: true, rightBroken: false, supports: true, isSafeBoarding: true },
        { id: "floor-l", type: "static", x: 36, y: 616, width: 212, height: 42, planks: 2, leftBroken: false, rightBroken: true, supports: false, isSafeBoarding: true, solidSides: true },
        { id: "bridge-l", type: "moving", x: 260, y: 616, width: 106, height: 24, axis: "x", minPos: 254, maxPos: 338, speed: 1.75, drivenByGearId: "fg-l2", planks: 1 },
        { id: "floor-c", type: "static", x: 448, y: 616, width: 384, height: 42, planks: 2, leftBroken: true, rightBroken: true, supports: false, isSafeBoarding: true, solidSides: true },
        { id: "bridge-r", type: "moving", x: 845, y: 616, width: 106, height: 24, axis: "x", minPos: 838, maxPos: 922, speed: 1.75, initialPhase: Math.PI, drivenByGearId: "fg-r2", planks: 1 },
        { id: "floor-r", type: "static", x: 1032, y: 616, width: 212, height: 42, planks: 2, leftBroken: true, rightBroken: false, supports: false, isSafeBoarding: true, solidSides: true },
      ],
      boardingGaps: ATTIC_SCENE.boardingGaps,
      gears: LEVEL1_GEARS,
      batteryConfig: {
        ...CONFIG.BATTERY_DEFAULTS,
        passiveDrainPerSec: 0,
        dashCost: 22,
        strobeActivateCost: 5,
        strobeFlashCost: 18,
        ambientRechargePerSec: 3.5,
        safeZoneRechargePerSec: 34,
      },
    },
    2: {
      name: "Brass Gearworks",
      objective: "Freeze Nodes 1->2->3->4 in order & cross 3 attic gaps",
      completionCondition: "Attune all 4 Gear Nodes & enter the Tower EXIT",
      targetProgress: 4,
      requiredNodes: ["fg-l2", "c-left", "c-right", "fg-r2"],
      requireProgressForExit: true,
      routeGuideEnabled: true,
      routeSteps: [
        { nodeId: "fg-l2", badge: "ROUTE 1/4", message: "Freeze NODE 1 [E -> F] to lock Bridge 1 & cross to Center Charge Pad (manage Cell I & II!)." },
        { nodeId: "c-left", badge: "ROUTE 2/4", message: "Recharge at Pad B, board Center Lift, & freeze NODE 2 [Q -> F] near the top before targeting Node 3." },
        { nodeId: "c-right", badge: "ROUTE 3/4", message: "Switch aim [Q] to NODE 3, freeze Upper Shuttle [F], & drop onto Mezzanine Charge Pad C!" },
        { nodeId: "fg-r2", badge: "ROUTE 4/4", message: "Recharge at Pad C (ambient charge is OFF), lock NODE 4 Tower Lift [Q -> F], & reach EXIT!" },
      ],
      routeCompleteBadge: "EXIT OPEN",
      routeCompleteMessage: "All 4 Gear Nodes attuned! Ride Lift 4 onto the Clock Tower balcony and enter EXIT!",
      showCuckooWeights: true,
      freezeDurationStandard: 3.2,
      freezeDurationChime: 4.8,
      spawn: { x: 86, y: 604 },
      exit: { x: 1158, y: 168, width: 64, height: 86, label: "EXIT" },
      safeZones: [
        { id: "pad-2a", x: 50, y: 544, width: 76, height: 60, label: "CHARGE PAD" },
        { id: "pad-2b", x: 422, y: 526, width: 84, height: 60, label: "CHARGE PAD" },
        { id: "pad-2c", x: 882, y: 408, width: 80, height: 60, label: "CHARGE PAD" },
      ],
      cuckooWeights: [
        { id: "cw2-pend", pattern: "pendulum", anchorX: 275, anchorY: 160, length: 398, maxAngle: 0.34, width: 28, height: 44, speed: 1.55, initialPhase: 0.5 },
      ],
      platforms: [
        { id: "lv2-fl", type: "static", x: 36, y: 604, width: 168, height: 42, planks: 2, leftBroken: false, rightBroken: true, supports: false, isSafeBoarding: true, solidSides: true },
        { id: "lv2-br1", type: "moving", x: 222, y: 590, width: 94, height: 22, axis: "x", minPos: 210, maxPos: 288, speed: 2.55, drivenByGearId: "fg-l2", planks: 1 },
        { id: "lv2-fc", type: "static", x: 388, y: 586, width: 172, height: 42, planks: 2, leftBroken: true, rightBroken: true, supports: false, isSafeBoarding: true, solidSides: true },
        { id: "lv2-lift-c", type: "moving", x: 580, y: 470, width: 92, height: 22, axis: "y", minPos: 376, maxPos: 552, speed: 2.2, drivenByGearId: "c-left", planks: 1 },
        { id: "lv2-br2", type: "moving", x: 706, y: 376, width: 94, height: 22, axis: "x", minPos: 688, maxPos: 778, speed: 2.85, initialPhase: Math.PI, drivenByGearId: "c-right", planks: 1 },
        { id: "lv2-mezz", type: "static", x: 858, y: 468, width: 128, height: 24, planks: 2, leftBroken: true, rightBroken: true, supports: true, isSafeBoarding: true },
        { id: "lv2-lift-r", type: "moving", x: 1012, y: 356, width: 92, height: 22, axis: "y", minPos: 262, maxPos: 436, speed: 2.75, initialPhase: Math.PI * 0.5, drivenByGearId: "fg-r2", planks: 1 },
        { id: "lv2-exit-deck", type: "static", x: 1134, y: 254, width: 110, height: 24, planks: 1, leftBroken: true, rightBroken: false, supports: true, isSafeBoarding: true },
      ],
      boardingGaps: [
        { x: 204, y: 604, width: 184, height: 42 },
        { x: 560, y: 604, width: 320, height: 42 },
        { x: 880, y: 604, width: 364, height: 42 },
      ],
      gears: LEVEL2_GEARS,
      batteryConfig: {
        ...CONFIG.BATTERY_DEFAULTS,
        passiveDrainPerSec: 0.35,
        dashCost: 26,
        strobeActivateCost: 8,
        strobeFlashCost: 25,
        ambientRechargePerSec: 0,
        safeZoneRechargePerSec: 26,
        lowThreshold: 25,
      },
    },
    3: {
      name: "Pendulum Loft",
      objective: "Conserve batteries across the S-curve rafters & freeze Nodes 1->5",
      completionCondition: "Attune all 5 Interconnected Nodes & reach Belfry EXIT",
      targetProgress: 5,
      requiredNodes: ["fg-l2", "fg-r2", "r-idler", "c-left", "l-pinion"],
      requireProgressForExit: true,
      routeGuideEnabled: true,
      routeSteps: [
        { nodeId: "fg-l2", badge: "ROUTE 1/5", message: "Lock NODE 1 [E -> F], cross to Center Step, then HIGH-SPEED DASH [Shift] across the Chasm to East Pad B!" },
        { nodeId: "fg-r2", badge: "ROUTE 2/5", message: "Recharge both cells at Pad B, board East Lift, & lock NODE 2 [Q -> F] near the top onto East Rafters!" },
        { nodeId: "r-idler", badge: "ROUTE 3/5", message: "Conserve Strobe! Time CHIME SYNC on NODE 3 [Q -> F] to freeze both R-IDLER & R-PINION across Shuttle 1." },
        { nodeId: "c-left", badge: "ROUTE 4/5", message: "Aim NODE 4 [Q -> F] to lock Shuttle 2, then [Shift] SKY DASH left onto West Belfry Charge Pad C!" },
        { nodeId: "l-pinion", badge: "ROUTE 5/5", message: "Recharge Cell II at Pad C, ride Belfry Lift & freeze NODE 5 [Q -> F] at apex to unlock Belfry EXIT!" },
      ],
      routeCompleteBadge: "EXIT OPEN",
      routeCompleteMessage: "All 5 Interconnected Nodes attuned! Ascend into the illuminated Northwest Belfry EXIT!",
      showCuckooWeights: true,
      freezeDurationStandard: 2.8,
      freezeDurationChime: 4.5,
      spawn: { x: 84, y: 604 },
      exit: { x: 64, y: 90, width: 64, height: 86, label: "EXIT" },
      dashMarkers: [
        { x: 758, y: 556, label: "<< SHIFT DASH CHASM >>" },
        { x: 378, y: 318, label: "<< SKY DASH LEFT [SHIFT]" },
      ],
      safeZones: [
        { id: "pad-3a", x: 50, y: 544, width: 76, height: 60, label: "CHARGE PAD" },
        { id: "pad-3b", x: 966, y: 508, width: 80, height: 60, label: "CHARGE PAD" },
        { id: "pad-3c", x: 48, y: 324, width: 76, height: 60, label: "CHARGE PAD" },
      ],
      cuckooWeights: [
        { id: "cw3-pend", pattern: "pendulum", anchorX: 760, anchorY: 160, length: 325, maxAngle: 0.42, width: 28, height: 44, speed: 1.75, initialPhase: 1.2 },
      ],
      platforms: [
        // Sweep 1 (Lower Gallery Left -> Right + Dash Chasm)
        { id: "lv3-fl", type: "static", x: 36, y: 604, width: 154, height: 42, planks: 2, leftBroken: false, rightBroken: true, supports: false, isSafeBoarding: true, solidSides: true },
        { id: "lv3-br1", type: "moving", x: 204, y: 590, width: 92, height: 22, axis: "x", minPos: 198, maxPos: 294, speed: 2.7, drivenByGearId: "fg-l2", planks: 1 },
        { id: "lv3-fc-step", type: "static", x: 468, y: 572, width: 136, height: 36, planks: 2, leftBroken: true, rightBroken: true, supports: true, isSafeBoarding: true, solidSides: true },
        { id: "lv3-fe", type: "static", x: 916, y: 568, width: 168, height: 46, planks: 2, leftBroken: true, rightBroken: false, supports: false, isSafeBoarding: true, solidSides: true },

        // East Piston Elevator (NODE 2)
        { id: "lv3-lift-e", type: "moving", x: 1096, y: 450, width: 94, height: 22, axis: "y", minPos: 344, maxPos: 552, speed: 2.55, drivenByGearId: "fg-r2", planks: 1 },

        // Sweep 2 (Upper Rafters Right -> Left across Master Clock Pendulum)
        { id: "lv3-upper-e", type: "static", x: 936, y: 344, width: 138, height: 24, planks: 2, leftBroken: true, rightBroken: true, supports: true, isSafeBoarding: true },
        { id: "lv3-up-br1", type: "moving", x: 780, y: 344, width: 92, height: 22, axis: "x", minPos: 744, maxPos: 826, speed: 2.95, drivenByGearId: "r-pinion", planks: 1 },
        { id: "lv3-up-br2", type: "moving", x: 530, y: 344, width: 92, height: 22, axis: "x", minPos: 500, maxPos: 568, speed: 3.05, initialPhase: Math.PI, drivenByGearId: "c-left", planks: 1 },
        { id: "lv3-upper-w", type: "static", x: 36, y: 384, width: 160, height: 24, planks: 2, leftBroken: false, rightBroken: true, supports: true, isSafeBoarding: true },

        // Final Northwest Belfry Lift (NODE 5) & Crown Exit
        { id: "lv3-lift-w", type: "moving", x: 204, y: 270, width: 92, height: 22, axis: "y", minPos: 176, maxPos: 356, speed: 2.95, drivenByGearId: "l-pinion", planks: 1 },
        { id: "lv3-exit-crown", type: "static", x: 36, y: 176, width: 134, height: 24, planks: 1, leftBroken: false, rightBroken: true, supports: true, isSafeBoarding: true },
      ],
      boardingGaps: [
        { x: 190, y: 604, width: 278, height: 42 },
        { x: 604, y: 604, width: 312, height: 42 },
      ],
      gears: LEVEL3_GEARS,
      batteryConfig: {
        ...CONFIG.BATTERY_DEFAULTS,
        passiveDrainPerSec: 0.4,
        dashCost: 34,
        strobeActivateCost: 10,
        strobeFlashCost: 26,
        ambientRechargePerSec: 1.1,
        safeZoneRechargePerSec: 24,
        lowThreshold: 28,
      },
    },
    4: {
      name: "Lantern Rafters",
      envTheme: "moonlitVault",
      objective: "Dodge unsynchronized cuckoo weights & lock Nodes 1->6 in sequence",
      completionCondition: "Attune all 6 Gear Nodes & reach Moonlit Belfry EXIT",
      targetProgress: 6,
      requiredNodes: ["fg-l2", "c-right", "fg-r2", "r-pinion", "c-upper", "l-pinion"],
      requireProgressForExit: true,
      routeGuideEnabled: true,
      routeSteps: [
        { nodeId: "fg-l2", badge: "ROUTE 1/6", message: "Watch Weight 1 lift, time CHIME SYNC on NODE 1 [E -> F], & dash past the Low Patrol Weight onto Mid Deck!" },
        { nodeId: "c-right", badge: "ROUTE 2/6", message: "Hop past the Low Trolley Weight, board Center Lift, & lock NODE 2 [Q -> F] at top height." },
        { nodeId: "fg-r2", badge: "ROUTE 3/6", message: "Time the swinging Pendulum Weight! Lock NODE 3 [Q -> F] on Chime Sync to cross cleanly to East Pad B." },
        { nodeId: "r-pinion", badge: "ROUTE 4/6", message: "Recharge both cells at Pad B, then freeze NODE 4 Tower Lift [Q -> F] to reach the Upper Moonlit Rafters." },
        { nodeId: "c-upper", badge: "ROUTE 5/6", message: "Wait for Orbital Weight 4 to arc overhead! Lock NODE 5 [Q -> F], cross Shuttle, & recharge at Pad C!" },
        { nodeId: "l-pinion", badge: "ROUTE 6/6", message: "Recharge at Pad C, time Drop Weight 5, lock NODE 6 [Q -> F] with Chime Sync, & enter Belfry EXIT!" },
      ],
      routeCompleteBadge: "EXIT OPEN",
      routeCompleteMessage: "All 6 Nodes attuned! Slip cleanly past the final counterweight into the illuminated Belfry EXIT!",
      showCuckooWeights: true,
      freezeDurationStandard: 2.3,
      freezeDurationChime: 4.1,
      spawn: { x: 84, y: 604 },
      exit: { x: 52, y: 98, width: 64, height: 86, label: "EXIT" },
      safeZones: [
        { id: "pad-4a", x: 48, y: 544, width: 76, height: 60, label: "CHARGE PAD" },
        { id: "pad-4b", x: 1126, y: 392, width: 80, height: 60, label: "CHARGE PAD" },
        { id: "pad-4c", x: 360, y: 196, width: 78, height: 60, label: "CHARGE PAD" },
      ],
      cuckooWeights: [
        // 1. Vertical dwell counterweight guarding Lower Bridge 1
        { id: "cw-drop-w", pattern: "vertical", waveform: "dwell", anchorX: 292, anchorY: 92, minY: 432, maxY: 544, width: 32, height: 50, speed: 1.65, initialPhase: 0.4 },
        // 2. Horizontal overhead trolley weight patrolling Mid-Low Safe Deck
        { id: "cw-patrol-low", pattern: "patrol", anchorY: 468, y: 544, minX: 486, maxX: 604, width: 30, height: 46, speed: 1.95, initialPhase: 1.1 },
        // 3. Long pendulum sweeping weight arcing across Bridge E
        { id: "cw-pend-e", pattern: "pendulum", anchorX: 882, anchorY: 162, length: 242, maxAngle: 0.5, width: 32, height: 50, speed: 1.85, initialPhase: 2.3 },
        // 4. Orbital elliptical counterweight sweeping through Upper Dormer Shuttle
        { id: "cw-orbit-c", pattern: "elliptical", anchorX: 640, anchorY: 92, cx: 640, cy: 174, rx: 94, ry: 50, width: 30, height: 46, speed: 2.25, initialPhase: 0.8 },
        // 5. Fast vertical counterweight guarding Final Belfry Bridge
        { id: "cw-drop-final", pattern: "vertical", waveform: "sine", anchorX: 214, anchorY: 92, minY: 120, maxY: 192, width: 28, height: 44, speed: 2.55, initialPhase: 1.9 },
      ],
      platforms: [
        { id: "lv4-fl", type: "static", x: 36, y: 604, width: 160, height: 42, planks: 2, leftBroken: false, rightBroken: true, supports: false, isSafeBoarding: true, solidSides: true },
        { id: "lv4-br1", type: "moving", x: 240, y: 590, width: 90, height: 22, axis: "x", minPos: 214, maxPos: 344, speed: 3.1, drivenByGearId: "fg-l2", planks: 1 },
        { id: "lv4-mid-low", type: "static", x: 454, y: 580, width: 182, height: 42, planks: 2, leftBroken: true, rightBroken: true, supports: false, isSafeBoarding: true, solidSides: true },
        { id: "lv4-lift-mid", type: "moving", x: 660, y: 480, width: 90, height: 22, axis: "y", minPos: 400, maxPos: 562, speed: 2.85, drivenByGearId: "c-right", planks: 1 },
        { id: "lv4-bridge-e", type: "moving", x: 840, y: 434, width: 92, height: 22, axis: "x", minPos: 786, maxPos: 938, speed: 3.25, initialPhase: Math.PI, drivenByGearId: "fg-r2", planks: 1 },
        { id: "lv4-east-deck", type: "static", x: 1076, y: 452, width: 168, height: 26, planks: 2, leftBroken: true, rightBroken: false, supports: true, isSafeBoarding: true },
        { id: "lv4-lift-e", type: "moving", x: 966, y: 330, width: 90, height: 22, axis: "y", minPos: 236, maxPos: 424, speed: 3.05, drivenByGearId: "r-pinion", planks: 1 },
        { id: "lv4-upper-deck", type: "static", x: 786, y: 236, width: 132, height: 24, planks: 1, leftBroken: true, rightBroken: true, supports: true, isSafeBoarding: true },
        { id: "lv4-upper-shuttle", type: "moving", x: 590, y: 236, width: 92, height: 22, axis: "x", minPos: 540, maxPos: 676, speed: 3.35, initialPhase: 1.2, drivenByGearId: "c-upper", planks: 1 },
        { id: "lv4-upper-w", type: "static", x: 334, y: 256, width: 134, height: 24, planks: 2, leftBroken: true, rightBroken: true, supports: true, isSafeBoarding: true },
        { id: "lv4-final-br", type: "moving", x: 210, y: 226, width: 88, height: 22, axis: "x", minPos: 186, maxPos: 240, speed: 3.45, drivenByGearId: "l-pinion", planks: 1 },
        { id: "lv4-exit-deck", type: "static", x: 36, y: 184, width: 96, height: 24, planks: 1, leftBroken: false, rightBroken: true, supports: true, isSafeBoarding: true },
      ],
      boardingGaps: [
        { x: 196, y: 604, width: 258, height: 42 },
        { x: 636, y: 604, width: 608, height: 42 },
      ],
      gears: LEVEL4_GEARS,
      batteryConfig: {
        ...CONFIG.BATTERY_DEFAULTS,
        passiveDrainPerSec: 0.45,
        dashCost: 30,
        strobeActivateCost: 9,
        strobeFlashCost: 25,
        ambientRechargePerSec: 1.75,
        safeZoneRechargePerSec: 22,
        lowThreshold: 28,
      },
    },
    5: {
      name: "Grand Cuckoo Bell",
      envTheme: "grandBellAttic",
      hasFinaleSequence: true,
      objective: "Master all 8 Gear Nodes, dodge 5 weights, & ascend to the Grand Bell",
      completionCondition: "Attune all 8 Master Nodes & ring the Grand Cuckoo Bell EXIT",
      targetProgress: 8,
      requiredNodes: ["fg-l2", "c-lo", "fg-r2", "r-pinion", "c-right", "c-left", "l-pinion", "c-crown"],
      requireProgressForExit: true,
      routeGuideEnabled: true,
      routeSteps: [
        { nodeId: "fg-l2", badge: "ROUTE 1/8", message: "Time Weight 1 lift, lock NODE 1 [E -> F] on Chime Sync, hop to Step, then [Shift] DASH CHASM #1!" },
        { nodeId: "c-lo", badge: "ROUTE 2/8", message: "Conserve Cell II! Lock NODE 2 [Q -> F] to cross onto Lower-East Pad B and restore both cells." },
        { nodeId: "fg-r2", badge: "ROUTE 3/8", message: "Board East Piston Lift and freeze NODE 3 [Q -> F] near top height onto the East Tower Shelf." },
        { nodeId: "r-pinion", badge: "ROUTE 4/8", message: "Time swinging Pendulum Weight 2! Lock NODE 4 [Q -> F] with Chime Sync & land on Pad C." },
        { nodeId: "c-right", badge: "ROUTE 5/8", message: "Recharge at Pad C, watch Orbital Weight 3 arc overhead, & freeze Skylight Bridge NODE 5 [Q -> F]!" },
        { nodeId: "c-left", badge: "ROUTE 6/8", message: "Quickly lock NODE 6 [Q -> F], hop Shuttle 2, then [Shift] SKY DASH LEFT to West Pad D!" },
        { nodeId: "l-pinion", badge: "ROUTE 7/8", message: "Recharge at Pad D, ride West Belfry Lift, lock NODE 7 [Q -> F] at apex, & hop past Patrol Weight 4!" },
        { nodeId: "c-crown", badge: "ROUTE 8/8", message: "Final trial! Watch Drop Weight 5 lift, Chime Sync NODE 8 [Q -> F], & claim the Grand Cuckoo Bell!" },
      ],
      routeCompleteBadge: "BELL UNLOCKED",
      routeCompleteMessage: "All 8 Master Nodes Attuned! Cross past the final counterweight & ring the Grand Cuckoo Bell EXIT!",
      showCuckooWeights: true,
      freezeDurationStandard: 1.95,
      freezeDurationChime: 3.95,
      spawn: { x: 78, y: 604 },
      exit: { x: 608, y: 110, width: 64, height: 86, label: "BELL EXIT" },
      dashMarkers: [
        { x: 642, y: 556, label: "<< SHIFT DASH CHASM >>" },
        { x: 356, y: 318, label: "<< SKY DASH LEFT [SHIFT]" },
      ],
      safeZones: [
        { id: "pad-5a", x: 46, y: 544, width: 72, height: 60, label: "CHARGE PAD" },
        { id: "pad-5b", x: 1152, y: 532, width: 78, height: 60, label: "CHARGE PAD" },
        { id: "pad-5c", x: 828, y: 288, width: 78, height: 60, label: "CHARGE PAD" },
        { id: "pad-5d", x: 52, y: 344, width: 76, height: 60, label: "CHARGE PAD" },
      ],
      cuckooWeights: [
        { id: "cw5-drop-1", pattern: "vertical", waveform: "dwell", anchorX: 254, anchorY: 92, minY: 432, maxY: 542, width: 30, height: 48, speed: 1.85, initialPhase: 0.3 },
        { id: "cw5-pend-e", pattern: "pendulum", anchorX: 1018, anchorY: 112, length: 226, maxAngle: 0.46, width: 30, height: 48, speed: 2.05, initialPhase: 1.4 },
        { id: "cw5-orbit-c", pattern: "elliptical", anchorX: 640, anchorY: 92, cx: 640, cy: 204, rx: 102, ry: 56, width: 30, height: 46, speed: 2.35, initialPhase: 0.9 },
        { id: "cw5-patrol-w", pattern: "patrol", anchorY: 112, y: 162, minX: 266, maxX: 332, width: 28, height: 42, speed: 2.35, initialPhase: 0.7 },
        { id: "cw5-drop-crown", pattern: "vertical", waveform: "dwell", anchorX: 472, anchorY: 64, minY: 112, maxY: 176, width: 28, height: 42, speed: 2.68, initialPhase: 2.1 },
      ],
      platforms: [
        // Leg 1 (Lower Gallery + Dash Chasm #1)
        { id: "lv5-fl", type: "static", x: 36, y: 604, width: 140, height: 42, planks: 2, leftBroken: false, rightBroken: true, supports: false, isSafeBoarding: true, solidSides: true },
        { id: "lv5-br1", type: "moving", x: 230, y: 590, width: 86, height: 22, axis: "x", minPos: 194, maxPos: 300, speed: 3.25, drivenByGearId: "fg-l2", planks: 1 },
        { id: "lv5-low-step", type: "static", x: 382, y: 582, width: 92, height: 32, planks: 1, leftBroken: true, rightBroken: true, supports: true, isSafeBoarding: true, solidSides: true },
        { id: "lv5-mid-r", type: "static", x: 808, y: 582, width: 94, height: 32, planks: 1, leftBroken: true, rightBroken: true, supports: true, isSafeBoarding: true, solidSides: true },
        { id: "lv5-br2", type: "moving", x: 940, y: 582, width: 86, height: 22, axis: "x", minPos: 920, maxPos: 996, speed: 3.4, initialPhase: Math.PI, drivenByGearId: "c-lo", planks: 1 },
        { id: "lv5-fe", type: "static", x: 1102, y: 592, width: 142, height: 42, planks: 2, leftBroken: true, rightBroken: false, supports: false, isSafeBoarding: true, solidSides: true },

        // Leg 2 (East Spire Climb)
        { id: "lv5-lift-e", type: "moving", x: 1004, y: 470, width: 86, height: 22, axis: "y", minPos: 380, maxPos: 562, speed: 3.1, drivenByGearId: "fg-r2", planks: 1 },
        { id: "lv5-mid-e", type: "static", x: 1120, y: 380, width: 124, height: 24, planks: 2, leftBroken: true, rightBroken: false, supports: true, isSafeBoarding: true },
        { id: "lv5-bridge-e", type: "moving", x: 980, y: 360, width: 86, height: 22, axis: "x", minPos: 952, maxPos: 1044, speed: 3.45, drivenByGearId: "r-pinion", planks: 1 },
        { id: "lv5-top-e", type: "static", x: 806, y: 348, width: 126, height: 24, planks: 2, leftBroken: true, rightBroken: true, supports: true, isSafeBoarding: true },

        // Leg 3 (Dormer Skylight Dual Shuttles + Sky Dash #2)
        { id: "lv5-up-r", type: "moving", x: 690, y: 282, width: 86, height: 22, axis: "x", minPos: 668, maxPos: 742, speed: 3.55, drivenByGearId: "c-right", planks: 1 },
        { id: "lv5-up-l", type: "moving", x: 530, y: 282, width: 86, height: 22, axis: "x", minPos: 506, maxPos: 560, speed: 3.65, initialPhase: Math.PI, drivenByGearId: "c-left", planks: 1 },
        { id: "lv5-top-w", type: "static", x: 36, y: 404, width: 124, height: 24, planks: 2, leftBroken: false, rightBroken: true, supports: true, isSafeBoarding: true },

        // Leg 4 (West Belfry Ascent & Central Grand Cuckoo Bell Sanctuary)
        { id: "lv5-lift-w", type: "moving", x: 174, y: 276, width: 74, height: 22, axis: "y", minPos: 196, maxPos: 374, speed: 3.25, drivenByGearId: "l-pinion", planks: 1 },
        { id: "lv5-high-w", type: "static", x: 264, y: 196, width: 92, height: 22, planks: 1, leftBroken: true, rightBroken: true, supports: true, isSafeBoarding: true },
        { id: "lv5-crown-br", type: "moving", x: 430, y: 196, width: 86, height: 22, axis: "x", minPos: 400, maxPos: 484, speed: 3.75, drivenByGearId: "c-crown", planks: 1 },
        { id: "lv5-bell-sanctuary", type: "static", x: 584, y: 196, width: 112, height: 24, planks: 2, leftBroken: true, rightBroken: true, supports: true, isSafeBoarding: true },
      ],
      boardingGaps: [
        { x: 176, y: 604, width: 206, height: 42 },
        { x: 474, y: 604, width: 334, height: 42 },
        { x: 902, y: 604, width: 200, height: 42 },
      ],
      gears: LEVEL5_GEARS,
      batteryConfig: {
        ...CONFIG.BATTERY_DEFAULTS,
        passiveDrainPerSec: 0.55,
        dashCost: 32,
        strobeActivateCost: 10,
        strobeFlashCost: 26,
        ambientRechargePerSec: 0.9,
        safeZoneRechargePerSec: 21,
        lowThreshold: 30,
      },
    },
  });

  /**
   * Coordinates the main requestAnimationFrame loop, screen navigation, HUD state, and UI bindings.
   */
  class Game {
    constructor() {
      this.container = document.getElementById("game-container");
      this.canvas = document.getElementById("game-canvas");
      this.mainMenu = document.getElementById("main-menu");
      this.gameplayHud = document.getElementById("gameplay-hud");
      this.gameplayBottomHud = document.getElementById("gameplay-bottom-hud");
      this.pauseOverlay = document.getElementById("pause-overlay");
      this.levelCompleteOverlay = document.getElementById("level-complete-overlay");
      this.failureOverlay = document.getElementById("failure-overlay");
      this.failureCrestEl = document.getElementById("failure-crest");
      this.failureTitleEl = document.getElementById("failure-title");
      this.failureReasonEl = document.getElementById("failure-reason");
      this.failureRetryTipEl = document.getElementById("failure-retry-tip");
      this.failureTimeEl = document.getElementById("failure-time");
      this.failureNodesEl = document.getElementById("failure-nodes");
      this.retryCheckpointBtn = document.getElementById("btn-retry-checkpoint");
      this.failureRestartBtn = document.getElementById("btn-failure-restart");
      this.failureHomeBtn = document.getElementById("btn-failure-home");

      this.tutorialHintBar = document.getElementById("tutorial-hint-bar");
      this.tutorialStepBadge = document.getElementById("tutorial-step-badge");
      this.tutorialHintText = document.getElementById("tutorial-hint-text");
      this.feedbackToastEl = document.getElementById("feedback-toast");
      this.feedbackToastBadgeEl = document.getElementById("feedback-toast-badge");
      this.feedbackToastTextEl = document.getElementById("feedback-toast-text");

      this.completeCrestEl = document.getElementById("complete-crest");
      this.completeTitleEl = document.getElementById("complete-title");
      this.completeUnlockNoticeEl = document.getElementById("complete-unlock-notice");
      this.completeSubtitleEl = document.getElementById("complete-subtitle");
      this.completeTimeEl = document.getElementById("complete-time");
      this.completeFreezesEl = document.getElementById("complete-freezes");
      this.completePulsesEl = document.getElementById("complete-pulses");
      this.nextLevelBtn = document.getElementById("btn-next-level");
      this.nextLevelLabel = document.getElementById("btn-next-level-label");
      this.nextLevelHint = document.getElementById("btn-next-level-hint");
      this.replayLevelBtn = document.getElementById("btn-replay-level");
      this.completeHomeBtn = document.getElementById("btn-complete-home");

      this.levelBadge = document.getElementById("hud-level-badge");
      this.levelNameEl = document.getElementById("hud-level-name");
      this.progressTextEl = document.getElementById("hud-progress-text");
      this.progressFillEl = document.getElementById("hud-progress-fill");
      this.objectiveEl = document.getElementById("hud-objective");

      this.batteryCell1 = document.getElementById("battery-cell-1");
      this.batteryFill1 = document.getElementById("battery-fill-1");
      this.batteryPct1 = document.getElementById("battery-pct-1");
      this.batteryCell2 = document.getElementById("battery-cell-2");
      this.batteryFill2 = document.getElementById("battery-fill-2");
      this.batteryPct2 = document.getElementById("battery-pct-2");
      this.rechargeIndicator = document.getElementById("recharge-indicator");
      this.energyWarningBanner = document.getElementById("energy-warning-banner");
      this.strobeChargeFill = document.getElementById("strobe-charge-fill");
      this.strobeChargeText = document.getElementById("strobe-charge-text");

      this.strobeToggleBtn = document.getElementById("btn-strobe-toggle");
      this.strobeAimLabel = document.getElementById("strobe-aim-label");
      this.strobeBtn = document.getElementById("btn-strobe");
      this.pauseBtn = document.getElementById("btn-pause");
      this.pauseBtnLabel = document.getElementById("btn-pause-label");
      this.restartBtn = document.getElementById("btn-restart");
      this.resetGameBtn = document.getElementById("btn-reset-game");
      this.hudSoundBtn = document.getElementById("btn-hud-sound");
      this.homeBtn = document.getElementById("btn-home");

      this.pauseSummaryEl = document.getElementById("pause-summary");
      this.pauseTipEl = document.getElementById("pause-tip");
      this.resumeOverlayBtn = document.getElementById("btn-resume-overlay");
      this.restartOverlayBtn = document.getElementById("btn-restart-overlay");
      this.pauseResetGameBtn = document.getElementById("btn-pause-reset-game");
      this.homeOverlayBtn = document.getElementById("btn-home-overlay");

      this.resetGameOverlay = document.getElementById("reset-game-overlay");
      this.resetGameYesBtn = document.getElementById("btn-reset-game-yes");
      this.resetGameCancelBtn = document.getElementById("btn-reset-game-cancel");

      this.playBtn = document.getElementById("btn-play");
      this.playLabelEl = document.getElementById("btn-play-label");
      this.playHintEl = document.getElementById("btn-play-hint");
      this.levelsBtn = document.getElementById("btn-levels");
      this.levelsHintEl = document.getElementById("btn-levels-hint");
      this.howToBtn = document.getElementById("btn-how-to-play");
      this.settingsBtn = document.getElementById("btn-settings");
      this.soundBtn = document.getElementById("btn-sound");
      this.soundIcon = document.getElementById("sound-icon");
      this.soundLabel = document.getElementById("sound-label");
      this.menuResetGameBtn = document.getElementById("btn-menu-reset-game");

      this.modalBackdrop = document.getElementById("menu-modal-backdrop");
      this.modals = {
        levels: document.getElementById("modal-levels"),
        howto: document.getElementById("modal-howto"),
        settings: document.getElementById("modal-settings"),
      };
      this.progressUnlockedStat = document.getElementById("progress-unlocked-stat");
      this.progressCompletedStat = document.getElementById("progress-completed-stat");
      this.progressCurrentStat = document.getElementById("progress-current-stat");
      this.levelGrid = document.getElementById("level-grid");
      this.levelFeedback = document.getElementById("level-feedback");
      this.resetConfirmBar = document.getElementById("reset-confirm-bar");
      this.resetProgressBtn = document.getElementById("btn-reset-progress");
      this.confirmResetBtn = document.getElementById("btn-confirm-reset");
      this.cancelResetBtn = document.getElementById("btn-cancel-reset");

      this.settingSound = document.getElementById("setting-sound");
      this.settingVolume = document.getElementById("setting-volume");
      this.settingVolumeValue = document.getElementById("setting-volume-value");
      this.settingMusic = document.getElementById("setting-music");
      this.settingMusicVolume = document.getElementById("setting-music-volume");
      this.settingMusicVolumeValue = document.getElementById("setting-music-volume-value");
      this.settingAutoStrobe = document.getElementById("setting-autostrobe");
      this.settingHints = document.getElementById("setting-hints");
      this.settingFlash = document.getElementById("setting-flash");
      this.settingsProgressDesc = document.getElementById("settings-progress-desc");
      this.settingsResetBtn = document.getElementById("btn-settings-reset");
      this.settingsResetConfirm = document.getElementById("settings-reset-confirm");
      this.settingsConfirmResetBtn = document.getElementById("btn-settings-confirm-reset");
      this.settingsCancelResetBtn = document.getElementById("btn-settings-cancel-reset");

      this.sound = new SoundEngine();
      this.renderer = new Renderer(this.canvas);
      this.gearSystem = new GearSystem(LEVEL_METADATA[1].gears);
      this.platformSystem = new PlatformSystem(LEVEL_METADATA[1]);
      this.cuckooWeightSystem = new CuckooWeightSystem(LEVEL_METADATA[1]);
      this.stroboscope = new StroboscopeSystem();
      this.stroboscope.reset(this.gearSystem);
      this.energySystem = new EnergySystem(LEVEL_METADATA[1].batteryConfig);
      this.player = new Player(LEVEL_METADATA[1].spawn);
      this.input = new InputManager(this.canvas, {
        canControlPlayer: () =>
          this.state.screen === "PLAYING" &&
          !this.state.isPaused &&
          !this.state.isResetConfirmOpen &&
          !this.state.isCompleted &&
          !this.state.isFailed &&
          !this.state.isFinaleRunning &&
          !this.activeModal,
        canRetry: () =>
          this.state.screen === "PLAYING" &&
          this.state.isFailed &&
          !this.state.isResetConfirmOpen &&
          !this.activeModal,
        onRetry: () => this.retryFromCheckpoint(),
        onToggleStrobeAim: () => {
          if (
            this.state.screen === "PLAYING" &&
            !this.state.isPaused &&
            !this.state.isResetConfirmOpen &&
            !this.state.isCompleted &&
            !this.state.isFailed &&
            !this.state.isFinaleRunning
          ) {
            this.toggleStrobeAim();
          }
        },
        onCycleTarget: (step) => {
          if (
            this.state.screen === "PLAYING" &&
            !this.state.isPaused &&
            !this.state.isResetConfirmOpen &&
            !this.state.isCompleted &&
            !this.state.isFailed &&
            !this.state.isFinaleRunning
          ) {
            this.cycleStrobeTarget(step);
          }
        },
        onPointerMove: (x, y) => {
          if (
            this.state.screen === "PLAYING" &&
            !this.state.isPaused &&
            !this.state.isResetConfirmOpen &&
            !this.state.isCompleted &&
            !this.state.isFailed &&
            !this.state.isFinaleRunning &&
            this.stroboscope.isActive
          ) {
            this.stroboscope.aimNear(this.gearSystem, x, y);
          }
        },
        onTriggerStrobe: (x, y) => {
          if (
            this.state.screen === "PLAYING" &&
            !this.state.isPaused &&
            !this.state.isResetConfirmOpen &&
            !this.state.isCompleted &&
            !this.state.isFailed &&
            !this.state.isFinaleRunning
          ) {
            this.triggerStrobe(x, y, true);
          }
        },
        onTogglePause: () => {
          if (
            this.state.screen === "PLAYING" &&
            !this.state.isResetConfirmOpen &&
            !this.state.isCompleted &&
            !this.state.isFailed &&
            !this.state.isFinaleRunning
          ) {
            this.togglePause();
          }
        },
        onRestart: () => {
          if (this.state.screen === "PLAYING" && !this.state.isResetConfirmOpen) {
            if (this.state.isFailed) {
              this.retryFromCheckpoint();
            } else {
              this.restartLevel();
            }
          }
        },
        onToggleSound: () => this.toggleSound(),
        onEscape: () => {
          if (this.state.isResetConfirmOpen) {
            this.cancelResetGameConfirm();
          } else if (this.activeModal) {
            this.closeModal();
          } else if (this.state.screen === "PLAYING") {
            this.goHome();
          }
        },
      });

      const savedProgress = this._loadProgress();
      this.activeModal = null;
      this.state = {
        screen: "MENU",
        currentLevel: savedProgress.currentLevel,
        unlockedLevel: savedProgress.unlockedLevel,
        completedLevels: new Set(savedProgress.completedLevels),
        bestTimes: { ...savedProgress.bestTimes },
        coins: 0,
        isResetConfirmOpen: false,
        levelTime: 0,
        progressCurrent: 0,
        progressTarget: LEVEL_METADATA[1].targetProgress,
        attunedNodeIds: new Set(),
        requireProgressForExit: false,
        gearsFrozenCount: 0,
        isCompleted: false,
        isFailed: false,
        failureReason: "",
        nearbyGearNodes: [],
        isFinaleRunning: false,
        finaleTimer: 0,
        finaleDuration: 3.2,
        finalePulseCooldown: 0,
        finaleSparks: [],
        envTheme: "warm",
        showCuckooWeights: false,
        tutorialEnabled: true,
        routeGuideEnabled: false,
        tutorialStep: 1,
        tutorialHasMoved: false,
        exitLockCooldown: 0,
        exitUnlockAnim: 0,
        exitUnlockNotified: false,
        needsChargeSuccessNotice: false,
        feedbackToast: { timer: 0, type: "success", badge: "", message: "" },
        transitionTimer: 0,
        transitionDuration: 0.65,
        clockTickTimer: 0,
        clockTickAccent: false,
        gearAudioTimer: 0,
        batteryWarnAudioCooldown: 0,
        lastPendulumChimeState: false,
        dashMarkers: [],
        exit: LEVEL_METADATA[1].exit,
        batteries: { primary: 100, secondary: 100 },
        strobeCharge: 100,
        levelBannerTimer: 0,
        isPaused: false,
        elapsed: 0,
        strobeTimer: 0,
        flashIntensity: 0,
        dialAngle: 0,
        pendulumAngle: 0,
        pulseRings: [],
        pulseCount: 0,
        dustMotes: this._createDustMotes(CONFIG.DUST_MOTE_COUNT),
        gearSystem: this.gearSystem,
        platformSystem: this.platformSystem,
        cuckooWeightSystem: this.cuckooWeightSystem,
        stroboscope: this.stroboscope,
        energySystem: this.energySystem,
        safeZones: LEVEL_METADATA[1].safeZones,
        player: this.player,
        settings: this._loadSettings(),
      };

      this.lastTimestamp = 0;
      this._rafId = 0;
      this._hudCache = Object.create(null);

      document.addEventListener("visibilitychange", () => {
        if (!document.hidden) {
          this.lastTimestamp = performance.now();
        }
      });

      this._applySettingsToSystems();
      this._bindUiButtons();
      this._syncScreenUi();
    }

    _setHudText(el, key, value) {
      if (!el) return;
      if (this._hudCache[key] !== value) {
        this._hudCache[key] = value;
        el.textContent = value;
      }
    }

    _setHudWidth(el, key, widthStr) {
      if (!el) return;
      if (this._hudCache[key] !== widthStr) {
        this._hudCache[key] = widthStr;
        el.style.width = widthStr;
      }
    }

    _toggleHudClass(el, key, cls, flag) {
      if (!el) return;
      const b = Boolean(flag);
      if (this._hudCache[key] !== b) {
        this._hudCache[key] = b;
        el.classList.toggle(cls, b);
      }
    }

    _setHudAttr(el, key, attr, value) {
      if (!el) return;
      if (this._hudCache[key] !== value) {
        this._hudCache[key] = value;
        el.setAttribute(attr, value);
      }
    }

    _loadSettings() {
      const defaults = {
        soundEnabled: true,
        musicEnabled: true,
        masterMuted: false,
        volume: 70,
        musicVolume: 55,
        autoStrobe: true,
        hintsEnabled: true,
        flashMode: "full",
      };
      try {
        const raw = window.localStorage.getItem(SETTINGS_STORAGE_KEY);
        if (!raw) return defaults;
        return { ...defaults, ...JSON.parse(raw) };
      } catch {
        return defaults;
      }
    }

    _saveSettings() {
      try {
        window.localStorage.setItem(
          SETTINGS_STORAGE_KEY,
          JSON.stringify(this.state.settings)
        );
      } catch {
        // Ignore storage errors in restricted environments.
      }
    }

    _loadProgress() {
      const defaults = {
        unlockedLevel: 1,
        currentLevel: 1,
        completedLevels: [],
        bestTimes: {},
      };
      try {
        const raw = window.localStorage.getItem(PROGRESS_STORAGE_KEY);
        if (!raw) return defaults;
        const parsed = JSON.parse(raw);
        if (!parsed || typeof parsed !== "object") return defaults;

        const completedSet = new Set();
        if (Array.isArray(parsed.completedLevels)) {
          for (const lvl of parsed.completedLevels) {
            const num = Math.floor(Number(lvl));
            if (Number.isFinite(num) && num >= 1 && num <= TOTAL_LEVELS) {
              completedSet.add(num);
            }
          }
        }

        let unlocked = Math.floor(Number(parsed.unlockedLevel) || 1);
        unlocked = Math.max(1, Math.min(TOTAL_LEVELS, unlocked));
        if (completedSet.size > 0) {
          const maxCompleted = Math.max(...completedSet);
          unlocked = Math.max(unlocked, Math.min(TOTAL_LEVELS, maxCompleted + 1));
        }

        let current = Math.floor(Number(parsed.currentLevel) || 1);
        current = Math.max(1, Math.min(unlocked, current));

        const bestTimes = {};
        if (parsed.bestTimes && typeof parsed.bestTimes === "object") {
          for (let lvl = 1; lvl <= TOTAL_LEVELS; lvl++) {
            const t = Number(parsed.bestTimes[lvl]);
            if (Number.isFinite(t) && t > 0) {
              bestTimes[lvl] = Math.round(t * 10) / 10;
            }
          }
        }

        return {
          unlockedLevel: unlocked,
          currentLevel: current,
          completedLevels: Array.from(completedSet).sort((a, b) => a - b),
          bestTimes,
        };
      } catch {
        return defaults;
      }
    }

    _saveProgress(overrideCurrentLevel = null) {
      const trackedCurrent = Math.max(
        1,
        Math.min(
          this.state.unlockedLevel,
          Math.floor(overrideCurrentLevel !== null ? overrideCurrentLevel : this.state.currentLevel)
        )
      );
      const payload = {
        version: 1,
        unlockedLevel: this.state.unlockedLevel,
        currentLevel: trackedCurrent,
        completedLevels: Array.from(this.state.completedLevels || []).sort((a, b) => a - b),
        bestTimes: this.state.bestTimes || {},
      };
      try {
        window.localStorage.setItem(PROGRESS_STORAGE_KEY, JSON.stringify(payload));
      } catch {
        // Ignore storage errors in restricted environments.
      }
    }

    resetProgress() {
      this.state.unlockedLevel = 1;
      this.state.currentLevel = 1;
      this.state.completedLevels = new Set();
      this.state.bestTimes = {};
      this.state.coins = 0;
      this.state.progressCurrent = 0;
      this.state.attunedNodeIds = new Set();
      this.state.gearsFrozenCount = 0;
      this.state.pulseCount = 0;
      this.state.isResetConfirmOpen = false;
      try {
        window.localStorage.removeItem(PROGRESS_STORAGE_KEY);
      } catch {
        // Ignore storage errors in restricted environments.
      }
      this._hideResetConfirmations();
      if (this.levelFeedback) {
        this.levelFeedback.textContent = "All saved progression has been reset to Level 1.";
      }
      this.sound.playClick();
      this._syncScreenUi();
    }

    openResetGameConfirm() {
      this.sound.playClick();
      this.input.clearKeys();
      this.state.isResetConfirmOpen = true;
      this._syncScreenUi();
    }

    cancelResetGameConfirm() {
      this.sound.playClick();
      this.state.isResetConfirmOpen = false;
      this.lastTimestamp = performance.now();
      this._syncScreenUi();
    }

    confirmResetGame() {
      const wasPlaying = this.state.screen === "PLAYING";
      this.state.isResetConfirmOpen = false;
      this.closeModal();
      this.resetProgress();
      if (wasPlaying) {
        this.startLevel(1);
        this.showPlayerFeedback(
          "info",
          "GAME RESET",
          "Entire game progress reset to the beginning of Level 1.",
          2.6
        );
      } else {
        this._resetLevelState(1);
        this.goHome();
      }
    }

    _hideResetConfirmations() {
      if (this.resetConfirmBar) {
        this.resetConfirmBar.classList.add("is-hidden");
      }
      if (this.resetProgressBtn) {
        this.resetProgressBtn.classList.remove("is-hidden");
      }
      if (this.settingsResetConfirm) {
        this.settingsResetConfirm.classList.add("is-hidden");
      }
      if (this.settingsResetBtn) {
        this.settingsResetBtn.classList.remove("is-hidden");
      }
    }

    _applySettingsToSystems() {
      const {
        soundEnabled,
        musicEnabled,
        masterMuted,
        volume,
        musicVolume,
        autoStrobe,
        flashMode,
      } = this.state.settings;

      this.sound.setEnabled(soundEnabled);
      this.sound.setMusicEnabled(musicEnabled !== false);
      this.sound.setMasterMuted(Boolean(masterMuted));
      this.sound.setVolume(volume / 100);
      this.sound.setMusicVolume((musicVolume !== undefined ? musicVolume : 55) / 100);

      const audioActive = !masterMuted && (soundEnabled || musicEnabled !== false);

      if (this.soundBtn) {
        this.soundBtn.setAttribute("aria-pressed", String(audioActive));
        this.soundBtn.classList.toggle("is-muted", !audioActive);
      }
      if (this.soundIcon) {
        this.soundIcon.innerHTML = audioActive ? "&#128266;" : "&#128263;";
      }
      if (this.soundLabel) {
        this.soundLabel.textContent = audioActive ? "Sound: ON" : "Sound: OFF";
      }
      if (this.hudSoundBtn) {
        this.hudSoundBtn.setAttribute("aria-pressed", String(audioActive));
        this.hudSoundBtn.textContent = audioActive ? "Sound: ON" : "Sound: OFF";
      }
      if (this.settingSound) {
        this.settingSound.checked = Boolean(soundEnabled);
      }
      if (this.settingVolume) {
        this.settingVolume.value = String(volume);
      }
      if (this.settingVolumeValue) {
        this.settingVolumeValue.textContent = `${volume}%`;
      }
      if (this.settingMusic) {
        this.settingMusic.checked = musicEnabled !== false;
      }
      if (this.settingMusicVolume) {
        this.settingMusicVolume.value = String(musicVolume !== undefined ? musicVolume : 55);
      }
      if (this.settingMusicVolumeValue) {
        this.settingMusicVolumeValue.textContent = `${musicVolume !== undefined ? musicVolume : 55}%`;
      }
      if (this.settingAutoStrobe) {
        this.settingAutoStrobe.checked = autoStrobe;
      }
      if (this.settingHints) {
        this.settingHints.checked = this.state.settings.hintsEnabled !== false;
      }
      if (this.settingFlash) {
        this.settingFlash.value = flashMode;
      }
    }

    _createDustMotes(count) {
      const motes = [];
      for (let i = 0; i < count; i++) {
        motes.push({
          x: Math.random() * CONFIG.LOGICAL_WIDTH,
          y: 70 + Math.random() * (CONFIG.LOGICAL_HEIGHT - 140),
          vx: (Math.random() - 0.5) * 14,
          vy: -6 - Math.random() * 14,
          size: 1 + Math.random() * 2.1,
          alpha: 0.16 + Math.random() * 0.34,
        });
      }
      return motes;
    }

    _bindUiButtons() {
      // Main menu navigation buttons
      if (this.playBtn) {
        this.playBtn.addEventListener("click", () => {
          this.startLevel(this.state.currentLevel || 1);
        });
      }
      if (this.levelsBtn) {
        this.levelsBtn.addEventListener("click", () => {
          this.sound.playClick();
          this.openModal("levels");
        });
      }
      if (this.howToBtn) {
        this.howToBtn.addEventListener("click", () => {
          this.sound.playClick();
          this.openModal("howto");
        });
      }
      if (this.settingsBtn) {
        this.settingsBtn.addEventListener("click", () => {
          this.sound.playClick();
          this.openModal("settings");
        });
      }
      if (this.soundBtn) {
        this.soundBtn.addEventListener("click", () => this.toggleSound());
      }

      // Modal close buttons & backdrop click
      document.querySelectorAll("[data-close-modal]").forEach((btn) => {
        btn.addEventListener("click", () => {
          this.sound.playClick();
          this.closeModal();
        });
      });

      if (this.modalBackdrop) {
        this.modalBackdrop.addEventListener("click", (event) => {
          if (event.target === this.modalBackdrop) {
            this.sound.playClick();
            this.closeModal();
          }
        });
      }

      // Level selection cards
      if (this.levelGrid) {
        this.levelGrid.addEventListener("click", (event) => {
          const card = event.target.closest(".level-card");
          if (!card) return;
          const levelNum = Number(card.dataset.level);
          if (levelNum <= this.state.unlockedLevel) {
            this.startLevel(levelNum);
          } else {
            this.sound.playLocked();
            card.classList.remove("is-shaking");
            void card.offsetWidth;
            card.classList.add("is-shaking");
            if (this.levelFeedback) {
              this.levelFeedback.textContent = `Level ${levelNum} is locked. Complete Level ${this.state.unlockedLevel} to unlock it.`;
            }
          }
        });
      }

      // Settings controls
      if (this.settingSound) {
        this.settingSound.addEventListener("change", () => {
          this.setSoundEnabled(this.settingSound.checked);
          this.sound.playClick();
        });
      }
      if (this.settingVolume) {
        this.settingVolume.addEventListener("input", () => {
          this.state.settings.volume = Number(this.settingVolume.value);
          this._applySettingsToSystems();
          this._saveSettings();
        });
      }
      if (this.settingMusic) {
        this.settingMusic.addEventListener("change", () => {
          this.setMusicEnabled(this.settingMusic.checked);
          this.sound.playClick();
        });
      }
      if (this.settingMusicVolume) {
        this.settingMusicVolume.addEventListener("input", () => {
          this.state.settings.musicVolume = Number(this.settingMusicVolume.value);
          this._applySettingsToSystems();
          this._saveSettings();
        });
      }
      if (this.settingAutoStrobe) {
        this.settingAutoStrobe.addEventListener("change", () => {
          this.state.settings.autoStrobe = this.settingAutoStrobe.checked;
          this._saveSettings();
          this.sound.playClick();
        });
      }
      if (this.settingHints) {
        this.settingHints.addEventListener("change", () => {
          this.state.settings.hintsEnabled = this.settingHints.checked;
          this._saveSettings();
          this.sound.playClick();
          this._syncGameplayHud();
        });
      }
      if (this.settingFlash) {
        this.settingFlash.addEventListener("change", () => {
          this.state.settings.flashMode = this.settingFlash.value;
          this._saveSettings();
          this.sound.playClick();
        });
      }

      // Reset progress with confirmation (Level Selection & Workshop Settings)
      if (this.resetProgressBtn) {
        this.resetProgressBtn.addEventListener("click", () => {
          this.sound.playClick();
          this.resetProgressBtn.classList.add("is-hidden");
          if (this.resetConfirmBar) {
            this.resetConfirmBar.classList.remove("is-hidden");
          }
          if (this.levelFeedback) {
            this.levelFeedback.textContent = "Confirm reset below or cancel to keep your progress.";
          }
        });
      }
      if (this.confirmResetBtn) {
        this.confirmResetBtn.addEventListener("click", () => this.resetProgress());
      }
      if (this.cancelResetBtn) {
        this.cancelResetBtn.addEventListener("click", () => {
          this.sound.playClick();
          this._hideResetConfirmations();
          if (this.levelFeedback) {
            this.levelFeedback.textContent = "Reset cancelled. Saved progress preserved.";
          }
        });
      }
      if (this.settingsResetBtn) {
        this.settingsResetBtn.addEventListener("click", () => {
          this.sound.playClick();
          this.settingsResetBtn.classList.add("is-hidden");
          if (this.settingsResetConfirm) {
            this.settingsResetConfirm.classList.remove("is-hidden");
          }
        });
      }
      if (this.settingsConfirmResetBtn) {
        this.settingsConfirmResetBtn.addEventListener("click", () => this.resetProgress());
      }
      if (this.settingsCancelResetBtn) {
        this.settingsCancelResetBtn.addEventListener("click", () => {
          this.sound.playClick();
          this._hideResetConfirmations();
        });
      }

      // Gameplay HUD & Pause overlay navigation buttons
      if (this.strobeToggleBtn) {
        this.strobeToggleBtn.addEventListener("click", () => this.toggleStrobeAim());
      }
      if (this.strobeBtn) {
        this.strobeBtn.addEventListener("click", () => {
          this.triggerStrobe(CONFIG.LOGICAL_WIDTH / 2, 296, true);
        });
      }
      if (this.pauseBtn) {
        this.pauseBtn.addEventListener("click", () => this.togglePause());
      }
      if (this.restartBtn) {
        this.restartBtn.addEventListener("click", () => this.restartLevel());
      }
      if (this.resetGameBtn) {
        this.resetGameBtn.addEventListener("click", () => this.openResetGameConfirm());
      }
      if (this.hudSoundBtn) {
        this.hudSoundBtn.addEventListener("click", () => this.toggleSound());
      }
      if (this.homeBtn) {
        this.homeBtn.addEventListener("click", () => {
          this.sound.playClick();
          this.goHome();
        });
      }
      if (this.resumeOverlayBtn) {
        this.resumeOverlayBtn.addEventListener("click", () => this.resumeGame());
      }
      if (this.restartOverlayBtn) {
        this.restartOverlayBtn.addEventListener("click", () => this.restartLevel());
      }
      if (this.pauseResetGameBtn) {
        this.pauseResetGameBtn.addEventListener("click", () => this.openResetGameConfirm());
      }
      if (this.homeOverlayBtn) {
        this.homeOverlayBtn.addEventListener("click", () => {
          this.sound.playClick();
          this.goHome();
        });
      }
      if (this.menuResetGameBtn) {
        this.menuResetGameBtn.addEventListener("click", () => this.openResetGameConfirm());
      }
      if (this.resetGameYesBtn) {
        this.resetGameYesBtn.addEventListener("click", () => this.confirmResetGame());
      }
      if (this.resetGameCancelBtn) {
        this.resetGameCancelBtn.addEventListener("click", () => this.cancelResetGameConfirm());
      }
      if (this.resetGameOverlay) {
        this.resetGameOverlay.addEventListener("click", (event) => {
          if (event.target === this.resetGameOverlay) {
            this.cancelResetGameConfirm();
          }
        });
      }
      if (this.nextLevelBtn) {
        this.nextLevelBtn.addEventListener("click", () => {
          this.sound.playClick();
          this.nextLevel();
        });
      }
      if (this.replayLevelBtn) {
        this.replayLevelBtn.addEventListener("click", () => this.restartLevel());
      }
      if (this.completeHomeBtn) {
        this.completeHomeBtn.addEventListener("click", () => {
          this.sound.playClick();
          this.goHome();
        });
      }
      if (this.retryCheckpointBtn) {
        this.retryCheckpointBtn.addEventListener("click", () => this.retryFromCheckpoint());
      }
      if (this.failureRestartBtn) {
        this.failureRestartBtn.addEventListener("click", () => this.restartLevel());
      }
      if (this.failureHomeBtn) {
        this.failureHomeBtn.addEventListener("click", () => {
          this.sound.playClick();
          this.goHome();
        });
      }
    }

    _syncScreenUi() {
      const inMenu = this.state.screen === "MENU";
      const isFailed = !inMenu && this.state.isFailed && !this.state.isCompleted;
      const isPaused = !inMenu && this.state.isPaused && !this.state.isCompleted && !isFailed;
      const isCompleted = !inMenu && this.state.isCompleted;
      const isResetConfirm = Boolean(this.state.isResetConfirmOpen);
      const showGuide =
        !inMenu &&
        !isPaused &&
        !isResetConfirm &&
        !isFailed &&
        !isCompleted &&
        !this.state.isFinaleRunning &&
        (this.state.tutorialEnabled || this.state.routeGuideEnabled);

      if (this.container) {
        this.container.classList.toggle("is-menu", inMenu);
        this.container.classList.toggle("is-paused", isPaused);
      }
      if (this.mainMenu) {
        this.mainMenu.classList.toggle("is-hidden", !inMenu);
      }
      if (this.gameplayHud) {
        this.gameplayHud.classList.toggle("is-hidden", inMenu);
      }
      if (this.gameplayBottomHud) {
        this.gameplayBottomHud.classList.toggle("is-hidden", inMenu);
      }
      if (this.tutorialHintBar) {
        this.tutorialHintBar.classList.toggle("is-hidden", !showGuide);
      }
      if (this.pauseOverlay) {
        this.pauseOverlay.classList.toggle("is-hidden", !isPaused);
      }
      if (this.failureOverlay) {
        this.failureOverlay.classList.toggle("is-hidden", !isFailed);
      }
      if (this.levelCompleteOverlay) {
        this.levelCompleteOverlay.classList.toggle("is-hidden", !isCompleted);
      }
      if (this.resetGameOverlay) {
        this.resetGameOverlay.classList.toggle("is-hidden", !isResetConfirm);
      }

      this._syncMenuProgressionUi();
      this._syncLevelSelectionCards();
      this._syncGameplayHud();
    }

    _syncMenuProgressionUi() {
      const completedCount = this.state.completedLevels ? this.state.completedLevels.size : 0;
      const unlocked = Math.max(1, Math.min(TOTAL_LEVELS, this.state.unlockedLevel || 1));
      const current = Math.max(1, Math.min(unlocked, this.state.currentLevel || 1));
      const levelMeta = LEVEL_METADATA[current] || LEVEL_METADATA[1];
      const hasProgress = unlocked > 1 || completedCount > 0 || current > 1;

      if (this.playLabelEl) {
        this.playLabelEl.textContent = hasProgress ? "Continue" : "Play Game";
      }
      if (this.playHintEl) {
        this.playHintEl.textContent = `Level ${current}`;
      }
      if (this.levelsHintEl) {
        this.levelsHintEl.textContent =
          completedCount > 0
            ? `${completedCount}/${TOTAL_LEVELS} Cleared`
            : `${unlocked}/${TOTAL_LEVELS} Unlocked`;
      }
      if (this.progressUnlockedStat) {
        this.progressUnlockedStat.innerHTML = `Unlocked: <strong>${unlocked} / ${TOTAL_LEVELS}</strong>`;
      }
      if (this.progressCompletedStat) {
        this.progressCompletedStat.innerHTML = `Completed: <strong>${completedCount} / ${TOTAL_LEVELS}</strong>`;
      }
      if (this.progressCurrentStat) {
        this.progressCurrentStat.innerHTML = `Current: <strong>Level ${current} &middot; ${levelMeta.name}</strong>`;
      }
      if (this.settingsProgressDesc) {
        this.settingsProgressDesc.textContent =
          `${unlocked}/${TOTAL_LEVELS} unlocked • ${completedCount}/${TOTAL_LEVELS} completed • Current: Level ${current}`;
      }
    }

    _syncGameplayHud() {
      const levelMeta = LEVEL_METADATA[this.state.currentLevel] || LEVEL_METADATA[1];
      const progressPct = Math.min(
        100,
        Math.round((this.state.progressCurrent / Math.max(1, this.state.progressTarget)) * 100)
      );

      this._setHudText(this.levelBadge, "levelBadge", `LEVEL ${this.state.currentLevel}`);
      this._setHudText(this.levelNameEl, "levelName", levelMeta.name);
      this._setHudText(
        this.progressTextEl,
        "progressText",
        `${this.state.progressCurrent} / ${this.state.progressTarget} (${progressPct}%)`
      );
      this._setHudWidth(this.progressFillEl, "progressFill", `${progressPct}%`);

      let objMsg = levelMeta.objective;
      if (this.state.progressCurrent >= this.state.progressTarget) {
        objMsg = levelMeta.completionCondition
          ? `EXIT UNLOCKED! Enter the Clock Tower EXIT (${levelMeta.name})`
          : `Reach the glowing brass EXIT door! (${levelMeta.name})`;
      } else if (levelMeta.completionCondition) {
        objMsg = `${levelMeta.objective} (${this.state.progressCurrent}/${this.state.progressTarget})`;
      }
      this._setHudText(this.objectiveEl, "objective", objMsg);

      // Dual-battery gauge & low-energy visual warnings
      const b1 = Math.round(this.energySystem.cell1);
      const b2 = Math.round(this.energySystem.cell2);
      const b1Max = this.energySystem.config.maxPrimary || 100;
      const b2Max = this.energySystem.config.maxSecondary || 100;
      const b1Pct = Math.round((this.energySystem.cell1 / b1Max) * 100);
      const b2Pct = Math.round((this.energySystem.cell2 / b2Max) * 100);
      const b1Low = this.energySystem.isLow(1);
      const b2Low = this.energySystem.isLow(2);

      this.state.batteries.primary = this.energySystem.cell1;
      this.state.batteries.secondary = this.energySystem.cell2;

      this._setHudWidth(this.batteryFill1, "b1Width", `${b1Pct}%`);
      this._toggleHudClass(this.batteryFill1, "b1FillLow", "is-low", b1Low);
      this._setHudText(this.batteryPct1, "b1Pct", `${b1}%`);
      this._toggleHudClass(this.batteryCell1, "b1Low", "is-low", b1Low);
      this._toggleHudClass(
        this.batteryCell1,
        "b1Chg",
        "is-recharging",
        this.energySystem.inSafeZone && b1Pct < 100
      );
      this._toggleHudClass(
        this.batteryCell1,
        "b1Rej",
        "is-rejected",
        this.energySystem.rejectedCell === 1
      );

      this._setHudWidth(this.batteryFill2, "b2Width", `${b2Pct}%`);
      this._toggleHudClass(this.batteryFill2, "b2FillLow", "is-low", b2Low);
      this._setHudText(this.batteryPct2, "b2Pct", `${b2}%`);
      this._toggleHudClass(this.batteryCell2, "b2Low", "is-low", b2Low);
      this._toggleHudClass(
        this.batteryCell2,
        "b2Chg",
        "is-recharging",
        this.energySystem.inSafeZone && b2Pct < 100
      );
      this._toggleHudClass(
        this.batteryCell2,
        "b2Rej",
        "is-rejected",
        this.energySystem.rejectedCell === 2
      );

      const showCharging = this.energySystem.inSafeZone && (b1Pct < 100 || b2Pct < 100);
      this._toggleHudClass(this.rechargeIndicator, "chgInd", "is-hidden", !showCharging);

      const showWarning =
        this.state.screen === "PLAYING" &&
        !this.state.isPaused &&
        this.energySystem.warningTimer > 0 &&
        Boolean(this.energySystem.warningMessage);
      this._toggleHudClass(this.energyWarningBanner, "warnVis", "is-hidden", !showWarning);
      if (showWarning) {
        this._setHudText(this.energyWarningBanner, "warnMsg", this.energySystem.warningMessage);
      }

      // Stroboscope charge indicator
      const charge = Math.round(this.state.strobeCharge);
      const isReady = charge >= 25;
      this._setHudWidth(this.strobeChargeFill, "strobeWidth", `${charge}%`);
      this._setHudText(this.strobeChargeText, "strobeText", charge >= 99 ? "READY" : `${charge}%`);
      this._toggleHudClass(this.strobeBtn, "strobeReady", "is-ready", isReady);
      this._toggleHudClass(this.strobeToggleBtn, "strobeArmed", "is-armed", this.stroboscope.isActive);
      this._setHudAttr(
        this.strobeToggleBtn,
        "strobePressed",
        "aria-pressed",
        String(this.stroboscope.isActive)
      );
      this._setHudText(this.strobeAimLabel, "strobeAim", this.stroboscope.isActive ? "Armed" : "Aim");

      this._setHudText(this.pauseBtnLabel, "pauseBtn", this.state.isPaused ? "Resume" : "Pause");
      this._setHudText(
        this.pauseSummaryEl,
        "pauseSum",
        `Level ${this.state.currentLevel}: ${levelMeta.name} • Progress ${this.state.progressCurrent}/${this.state.progressTarget} (${progressPct}%)`
      );
      if (this.pauseTipEl) {
        const pauseTipText = b1Low || b2Low
          ? "Paused — One of your batteries is low. Stand on a green-gold Charge Pad after resuming to refill both cells!"
          : this.state.currentLevel >= 2
            ? "Paused — Timer, gear freezes, and batteries are preserved. Press [P] anytime to resume without losing progress."
            : "Paused — Move with [A]/[D], jump with [Space], aim [E]/[Q], and freeze gears with [F]. Press [P] to resume.";
        this._setHudText(this.pauseTipEl, "pauseTip", pauseTipText);
      }

      if (this.feedbackToastEl) {
        const toast = this.state.feedbackToast;
        const showToast =
          this.state.screen === "PLAYING" &&
          !this.state.isPaused &&
          !this.state.isFailed &&
          toast &&
          toast.timer > 0 &&
          Boolean(toast.message);
        this._toggleHudClass(this.feedbackToastEl, "toastHid", "is-hidden", !showToast);
        if (showToast) {
          this._toggleHudClass(this.feedbackToastEl, "toastInfo", "is-info", toast.type === "info");
          this._toggleHudClass(this.feedbackToastEl, "toastWarn", "is-warning", toast.type === "warning");
          this._setHudText(this.feedbackToastBadgeEl, "toastBadge", toast.badge || "NOTICE");
          this._setHudText(this.feedbackToastTextEl, "toastText", toast.message);
        }
      }

      if (this.tutorialHintBar) {
        const hintsAllowed = this.state.settings.hintsEnabled !== false;
        const contextual = hintsAllowed ? this._getContextualHint(levelMeta) : null;
        const showGuide =
          this.state.screen === "PLAYING" &&
          !this.state.isPaused &&
          !this.state.isCompleted &&
          !this.state.isFailed &&
          !this.state.isFinaleRunning &&
          Boolean(contextual);
        this._toggleHudClass(this.tutorialHintBar, "guideHid", "is-hidden", !showGuide);
        if (showGuide && contextual) {
          this._setHudText(this.tutorialStepBadge, "guideBadge", contextual.badge);
          this._setHudText(this.tutorialHintText, "guideMsg", contextual.message);
        }
      }
    }

    showPlayerFeedback(type = "success", badge = "SUCCESS", message = "", duration = 2.4) {
      if (!message) return;
      this.state.feedbackToast = {
        timer: duration,
        type,
        badge,
        message,
      };
    }

    _isNearCuckooWeight() {
      if (!this.state.showCuckooWeights || !this.cuckooWeightSystem || !this.cuckooWeightSystem.weights.length) {
        return false;
      }
      const px = this.player.x + this.player.width / 2;
      const py = this.player.y + this.player.height / 2;
      for (const w of this.cuckooWeightSystem.weights) {
        const cx = w.x + w.width / 2;
        const cy = w.y + w.height / 2;
        if (Math.hypot(px - cx, py - cy) <= 118) {
          return true;
        }
      }
      return false;
    }

    _getContextualHint(levelMeta) {
      const b1Low = this.energySystem.isLow(1);
      const b2Low = this.energySystem.isLow(2);
      if (b1Low || b2Low) {
        return {
          badge: "BATTERY LOW",
          message: "Stand on a glowing emerald Charge Pad to refill Cell I (Dash) & Cell II (Strobe).",
        };
      }
      if (this._isNearCuckooWeight()) {
        return {
          badge: "WATCH WEIGHTS",
          message: "Cuckoo counterweight nearby — wait for its steady swing or patrol arc to clear before crossing.",
        };
      }
      if (
        this.energySystem.inSafeZone &&
        (this.energySystem.cell1 < 95 || this.energySystem.cell2 < 95)
      ) {
        return {
          badge: "RECHARGING",
          message: "Safe Deck Charge Pad active — restoring both Cell I & Cell II energy.",
        };
      }
      if (this.stroboscope.isActive && this.stroboscope.inChimeWindow) {
        return {
          badge: "CHIME SYNC",
          message: "Pendulum aligned at center! Press [F] or click the gear now for an extended freeze!",
        };
      }
      if (this.state.tutorialEnabled) {
        const step = this.state.tutorialStep;
        const aimedAtNode2 = this.stroboscope.targetGearId === "fg-r2";
        const node2Frozen = Boolean(this.gearSystem.getGear("fg-r2")?.isFrozen);
        const step5Hint = node2Frozen
          ? "Bridge 2 is locked! Cross safely and walk into the brass EXIT doorway to complete Level 1!"
          : aimedAtNode2
            ? "NODE 2 targeted! Press [F] (or click NODE 2) to freeze the right bridge!"
            : "Press [Q] to aim at NODE 2, then press [F] to freeze the second bridge before crossing!";
        const hints = {
          1: "Move with [A]/[D] or Arrow Keys, jump with [Space], and dash with [Shift] (uses Cell I).",
          2: "Press [E] (or click Aim) to arm the Stroboscope beam (uses Cell II) and aim at NODE 1.",
          3: "Aim at NODE 1 and press [F] (or click it) on the pendulum chime to freeze the moving bridge!",
          4: "Green-trimmed decks are Safe Boarding zones & Charge Pads. Jump onto the center deck safely!",
          5: step5Hint,
        };
        return {
          badge: `STEP ${step}/5`,
          message: hints[step] || hints[5],
        };
      }
      if (this.state.routeGuideEnabled) {
        const attuned = this.state.attunedNodeIds || new Set();
        const steps = Array.isArray(levelMeta.routeSteps) ? levelMeta.routeSteps : [];
        const nextStep = steps.find((step) => !attuned.has(step.nodeId));
        return {
          badge: nextStep ? nextStep.badge : (levelMeta.routeCompleteBadge || "EXIT OPEN"),
          message: nextStep
            ? nextStep.message
            : (levelMeta.routeCompleteMessage || "All required gear nodes attuned — Enter the glowing EXIT!"),
        };
      }
      return null;
    }

    openModal(modalKey) {
      this.closeModal();
      const target = this.modals[modalKey];
      if (!target || !this.modalBackdrop) return;

      this.activeModal = modalKey;
      this._hideResetConfirmations();
      this._syncMenuProgressionUi();
      this._syncLevelSelectionCards();
      if (modalKey === "levels" && this.levelFeedback) {
        this.levelFeedback.textContent = "";
      }
      this.modalBackdrop.classList.remove("is-hidden");
      target.classList.remove("is-hidden");
    }

    closeModal() {
      this.activeModal = null;
      this._hideResetConfirmations();
      if (this.modalBackdrop) {
        this.modalBackdrop.classList.add("is-hidden");
      }
      Object.values(this.modals).forEach((modal) => {
        if (modal) modal.classList.add("is-hidden");
      });
    }

    setSoundEnabled(enabled) {
      this.state.settings.soundEnabled = Boolean(enabled);
      if (enabled) {
        this.state.settings.masterMuted = false;
      }
      this._applySettingsToSystems();
      this._saveSettings();
    }

    setMusicEnabled(enabled) {
      this.state.settings.musicEnabled = Boolean(enabled);
      if (enabled) {
        this.state.settings.masterMuted = false;
      }
      this._applySettingsToSystems();
      this._saveSettings();
    }

    toggleSound() {
      // Quick-mute toggles master audio cleanly without disturbing independent SFX/Music prefs or gameplay
      this.state.settings.masterMuted = !this.state.settings.masterMuted;
      this._applySettingsToSystems();
      this._saveSettings();
      if (!this.state.settings.masterMuted) {
        this.sound.playClick();
      }
    }

    _syncLevelSelectionCards() {
      if (!this.levelGrid) return;
      const completedSet = this.state.completedLevels || new Set();
      const bestTimes = this.state.bestTimes || {};

      this.levelGrid.querySelectorAll(".level-card").forEach((card) => {
        const levelNum = Number(card.dataset.level);
        const unlocked = levelNum <= this.state.unlockedLevel;
        const completed = completedSet.has(levelNum);
        const isCurrent = unlocked && levelNum === this.state.currentLevel;

        card.classList.toggle("is-unlocked", unlocked);
        card.classList.toggle("is-locked", !unlocked);
        card.classList.toggle("is-completed", completed);
        card.classList.toggle("is-current", isCurrent);
        card.setAttribute("aria-disabled", unlocked ? "false" : "true");

        const pillEl = card.querySelector(".level-state-pill");
        if (pillEl) {
          if (completed) {
            pillEl.innerHTML = "&#10003; COMPLETED";
          } else if (unlocked) {
            pillEl.innerHTML = "&#9881; UNLOCKED";
          } else {
            pillEl.innerHTML = "&#128274; LOCKED";
          }
        }

        const statusEl = card.querySelector(".level-status");
        if (statusEl) {
          if (completed) {
            const best = bestTimes[levelNum];
            statusEl.textContent = best ? `Best ${best.toFixed(1)}s` : "Completed";
          } else if (unlocked) {
            statusEl.textContent = "Ready to Play";
          } else {
            statusEl.textContent = `Complete Stage ${levelNum - 1}`;
          }
        }

        const currentTagEl = card.querySelector(".level-current-tag");
        if (currentTagEl) {
          currentTagEl.classList.toggle("is-hidden", !isCurrent);
        }
      });
    }

    _resetLevelState(levelNumber) {
      const levelMeta = LEVEL_METADATA[levelNumber] || LEVEL_METADATA[1];
      this.state.currentLevel = levelNumber;
      this.state.isPaused = false;
      this.state.isCompleted = false;
      this.state.isFailed = false;
      this.state.failureReason = "";
      this.state.nearbyGearNodes = [];
      this.state.isFinaleRunning = false;
      this.state.finaleTimer = 0;
      this.state.finalePulseCooldown = 0;
      this.state.finaleSparks = [];
      this.state.levelTime = 0;
      this.state.progressCurrent = 0;
      this.state.progressTarget = levelMeta.targetProgress;
      this.state.attunedNodeIds = new Set();
      this.state.requireProgressForExit = Boolean(levelMeta.requireProgressForExit);
      this.state.gearsFrozenCount = 0;
      this.state.envTheme = levelMeta.envTheme || "warm";
      this.state.showCuckooWeights = levelMeta.showCuckooWeights !== false;
      this.state.tutorialEnabled = Boolean(levelMeta.tutorialEnabled);
      this.state.routeGuideEnabled = Boolean(levelMeta.routeGuideEnabled);
      this.state.tutorialStep = 1;
      this.state.tutorialHasMoved = false;
      this.state.exitLockCooldown = 0;
      this.state.exitUnlockAnim = levelMeta.requireProgressForExit ? 0 : 1;
      this.state.exitUnlockNotified = !levelMeta.requireProgressForExit;
      this.state.needsChargeSuccessNotice = false;
      this.state.feedbackToast = { timer: 0, type: "success", badge: "", message: "" };
      this.state.transitionTimer = 0.65;
      this.state.transitionDuration = 0.65;
      this.state.dashMarkers = levelMeta.dashMarkers || [];
      this.state.exit = levelMeta.exit || null;
      this.energySystem.reset(levelMeta.batteryConfig);
      this.state.batteries.primary = this.energySystem.cell1;
      this.state.batteries.secondary = this.energySystem.cell2;
      this.state.safeZones = levelMeta.safeZones || ATTIC_SCENE.safeZones;
      this.state.strobeCharge = 100;
      this.state.pulseCount = 0;
      this.state.pulseRings = [];
      this.state.strobeTimer = 0;
      this.state.flashIntensity = 0;
      this.state.dialAngle = 0;
      this.state.pendulumAngle = 0;
      this.state.levelBannerTimer = 3.2;

      this.gearSystem.loadFromConfig(levelMeta.gears);
      this.platformSystem.loadFromLevel(levelMeta);
      this.cuckooWeightSystem.loadFromLevel(levelMeta);
      this.stroboscope.reset(this.gearSystem);
      this.player.reset(levelMeta.spawn || ATTIC_SCENE.spawn);
      this.input.clearKeys();
      this.lastTimestamp = performance.now();
    }

    toggleStrobeAim() {
      if (!this.stroboscope.isActive && this.state.screen === "PLAYING") {
        if (!this.energySystem.consumeStrobeActivate()) {
          this.sound.playLocked();
          this._syncGameplayHud();
          return false;
        }
      }
      const active = this.stroboscope.toggleActive(this.gearSystem);
      this.sound.playClick();
      this._syncGameplayHud();
      return active;
    }

    cycleStrobeTarget(step = 1) {
      const target = this.stroboscope.cycleTarget(this.gearSystem, step);
      this.sound.playClick();
      this._syncGameplayHud();
      return target;
    }

    startLevel(levelNumber = 1) {
      const targetLevel = Math.max(1, Math.min(TOTAL_LEVELS, Math.floor(Number(levelNumber) || 1)));
      if (targetLevel > this.state.unlockedLevel) {
        this.sound.playLocked();
        return false;
      }
      this.closeModal();
      this.state.screen = "PLAYING";
      this._resetLevelState(targetLevel);
      this._saveProgress(targetLevel);
      this._syncScreenUi();
      this.sound.playStart();
      this.triggerStrobe(CONFIG.LOGICAL_WIDTH / 2, 296, false);
      return true;
    }

    restartLevel() {
      if (this.state.screen !== "PLAYING") {
        return;
      }
      this.closeModal();
      this._resetLevelState(this.state.currentLevel);
      this._syncScreenUi();
      this.sound.playStart();
      this.triggerStrobe(CONFIG.LOGICAL_WIDTH / 2, 296, false);
    }

    pauseGame() {
      if (this.state.screen !== "PLAYING" || this.state.isPaused || this.state.isCompleted || this.state.isFailed || this.state.isFinaleRunning) {
        return;
      }
      this.state.isPaused = true;
      this.input.clearKeys();
      this.sound.playClick();
      this._syncScreenUi();
    }

    resumeGame() {
      if (this.state.screen !== "PLAYING" || !this.state.isPaused) {
        return;
      }
      this.state.isPaused = false;
      this.lastTimestamp = performance.now();
      this.sound.playClick();
      this._syncScreenUi();
    }

    togglePause() {
      if (this.state.isCompleted || this.state.isFailed || this.state.isFinaleRunning) {
        return;
      }
      if (this.state.isPaused) {
        this.resumeGame();
      } else {
        this.pauseGame();
      }
    }

    triggerFailure(crestLabel, title, reason) {
      if (
        this.state.screen !== "PLAYING" ||
        this.state.isFailed ||
        this.state.isCompleted ||
        this.state.isFinaleRunning
      ) {
        return;
      }
      this.state.isFailed = true;
      this.state.isPaused = false;
      this.state.failureReason = reason;
      this.input.clearKeys();

      if (this.failureCrestEl) {
        this.failureCrestEl.textContent = crestLabel || "HAZARD ENCOUNTERED";
      }
      if (this.failureTitleEl) {
        this.failureTitleEl.textContent = title || "CLOCKWORK HALTED";
      }
      if (this.failureReasonEl) {
        this.failureReasonEl.textContent = reason;
      }
      if (this.failureRetryTipEl) {
        const crest = (crestLabel || "").toUpperCase();
        let retryTip = "Press [R] or [Space] to respawn at your last Safe Deck checkpoint, or Restart Level to refill batteries.";
        if (crest.includes("WEIGHT") || crest.includes("OBSTACLE")) {
          retryTip = "Tip: Watch the counterweight's steady swing cycle and cross right after it passes. Press [R] or [Space] to retry from your last Safe Deck.";
        } else if (crest.includes("GAP")) {
          retryTip = "Tip: Freeze the linked gear node with [E] → [F] to hold moving bridges in place across gaps. Press [R] or [Space] to retry safely.";
        } else if (crest.includes("GEAR")) {
          retryTip = "Tip: Freeze spinning foreground cogs before stepping near their teeth. Press [R] or [Space] to return to your last Safe Deck.";
        }
        this.failureRetryTipEl.textContent = retryTip;
      }
      if (this.failureTimeEl) {
        this.failureTimeEl.textContent = `${this.state.levelTime.toFixed(1)}s`;
      }
      if (this.failureNodesEl) {
        this.failureNodesEl.textContent = `${this.state.progressCurrent} / ${this.state.progressTarget}`;
      }

      this.sound.playWeightHit();
      this._syncScreenUi();
    }

    retryFromCheckpoint() {
      if (this.state.screen !== "PLAYING" || !this.state.isFailed) {
        return;
      }
      const levelMeta = LEVEL_METADATA[this.state.currentLevel] || LEVEL_METADATA[1];
      const safeSpawn = this.player.lastSafeSpawn || levelMeta.spawn || ATTIC_SCENE.spawn;
      this.player.reset(safeSpawn);
      this.player.hitCooldown = 0.85;
      this.player.respawnFlash = 0.9;
      this.state.isFailed = false;
      this.state.failureReason = "";
      this.energySystem.warningMessage = "";
      this.energySystem.warningTimer = 0;
      this.showPlayerFeedback(
        "info",
        "RETRY READY",
        "Returned safely to your last Safe Deck — check timing before crossing.",
        2.3
      );
      this.input.clearKeys();
      this.lastTimestamp = performance.now();
      this.sound.playClick();
      this._syncScreenUi();
    }

    goHome() {
      const wasCompleted = this.state.isCompleted;
      const finishedLevel = this.state.currentLevel;
      this.closeModal();
      this.state.screen = "MENU";
      if (wasCompleted) {
        this.state.currentLevel = finishedLevel < TOTAL_LEVELS ? finishedLevel + 1 : TOTAL_LEVELS;
      }
      this.state.isPaused = false;
      this.state.isCompleted = false;
      this.state.isFailed = false;
      this.state.failureReason = "";
      this.state.nearbyGearNodes = [];
      this.state.isFinaleRunning = false;
      this.state.finaleTimer = 0;
      this.state.finaleSparks = [];
      this.state.envTheme = "warm";
      this.state.showCuckooWeights = true;
      this.state.tutorialEnabled = false;
      this.state.routeGuideEnabled = false;
      this.state.requireProgressForExit = false;
      this.state.dashMarkers = [];
      this.state.exit = null;
      this.state.levelBannerTimer = 0;
      this.state.pulseRings = [];
      this.input.clearKeys();
      this.gearSystem.loadFromConfig(BASE_ATTIC_GEARS);
      this.platformSystem.loadFromLevel(ATTIC_SCENE);
      this.cuckooWeightSystem.loadFromLevel(ATTIC_SCENE);
      this.lastTimestamp = performance.now();
      this._syncScreenUi();
    }

    startFinaleSequence() {
      if (this.state.screen !== "PLAYING" || this.state.isCompleted || this.state.isFinaleRunning) {
        return;
      }
      this.state.isFinaleRunning = true;
      this.state.isPaused = false;
      this.state.finaleTimer = 0;
      this.state.finalePulseCooldown = 0;
      this.state.flashIntensity = 1;
      this.input.clearKeys();
      this.player.vx = 0;
      this.player.vy = 0;
      this.player.hitCooldown = 99;
      this.gearSystem.freezeAll(4.0);

      // Spawn celebration sparks & initial resonance pulse from Grand Bell
      const sparks = [];
      const colors = ["#ffe89e", "#ffb84d", "#8ee8ff", "#ff8e6b"];
      for (let i = 0; i < 75; i++) {
        const angle = Math.random() * Math.PI * 2;
        const speed = 70 + Math.random() * 210;
        sparks.push({
          x: 640 + (Math.random() - 0.5) * 80,
          y: 145 + (Math.random() - 0.5) * 40,
          vx: Math.cos(angle) * speed,
          vy: Math.sin(angle) * speed - 90,
          size: 2 + Math.random() * 2.8,
          alpha: 0.75 + Math.random() * 0.25,
          color: colors[i % colors.length],
        });
      }
      this.state.finaleSparks = sparks;
      this.state.pulseRings.push({ x: 640, y: 150, radius: 18, alpha: 1 });
      this.sound.playGrandFinaleChime();
      this._syncScreenUi();
    }

    completeLevel() {
      if (this.state.screen !== "PLAYING" || this.state.isCompleted) {
        return;
      }
      this.state.isCompleted = true;
      this.state.isFinaleRunning = false;
      this.state.isPaused = false;
      this.input.clearKeys();

      const levelNum = this.state.currentLevel;
      const levelMeta = LEVEL_METADATA[levelNum] || LEVEL_METADATA[1];
      if (!this.state.completedLevels) {
        this.state.completedLevels = new Set();
      }
      this.state.completedLevels.add(levelNum);

      const clearTime = Math.round(this.state.levelTime * 10) / 10;
      if (clearTime > 0 && (!this.state.bestTimes[levelNum] || clearTime < this.state.bestTimes[levelNum])) {
        this.state.bestTimes[levelNum] = clearTime;
      }

      if (levelNum < TOTAL_LEVELS && this.state.unlockedLevel <= levelNum) {
        this.state.unlockedLevel = levelNum + 1;
      }

      const nextTrackedCurrent = levelNum < TOTAL_LEVELS ? levelNum + 1 : TOTAL_LEVELS;
      this._saveProgress(nextTrackedCurrent);

      if (this.completeCrestEl) {
        this.completeCrestEl.textContent =
          levelNum === 5 ? "GRAND FINALE VICTORY" : "CHAMBER ATTUNED";
      }
      if (this.completeTitleEl) {
        this.completeTitleEl.textContent =
          levelNum === 5 ? "Master Clockmaker!" : `Level ${levelNum} Complete!`;
      }
      if (this.completeUnlockNoticeEl) {
        if (levelNum < TOTAL_LEVELS) {
          const nextMeta = LEVEL_METADATA[levelNum + 1] || {};
          this.completeUnlockNoticeEl.textContent =
            `✓ Progress Saved • Level ${levelNum + 1} (${nextMeta.name || "Next Stage"}) Unlocked!`;
        } else {
          this.completeUnlockNoticeEl.textContent =
            "★ All 5 Chambers Completed • Campaign Mastery Saved!";
        }
      }
      if (this.completeSubtitleEl) {
        if (levelNum === 1) {
          this.completeSubtitleEl.textContent =
            `${levelMeta.name} cleared — You mastered controls, two-node aiming, gear freezing, and safe boarding!`;
        } else if (levelNum === 2) {
          this.completeSubtitleEl.textContent =
            `${levelMeta.name} conquered — Multi-node freeze order, boarding gaps, and dual-battery routing mastered!`;
        } else if (levelNum === 3) {
          this.completeSubtitleEl.textContent =
            `${levelMeta.name} attuned — Interconnected gear trains, high-speed dashes, and dual-battery rationing mastered!`;
        } else if (levelNum === 4) {
          this.completeSubtitleEl.textContent =
            `${levelMeta.name} traversed — You outmaneuvered unsynchronized cuckoo weights with precision Chime Sync timing!`;
        } else if (levelNum === 5) {
          this.completeSubtitleEl.textContent =
            `Grand Cuckoo Bell synchronized! You conquered all 5 Chambers of Cuckoo Stroboscope with total clockwork mastery!`;
        } else {
          this.completeSubtitleEl.textContent =
            `${levelMeta.name} synchronized — All clockwork mechanisms stabilized.`;
        }
      }
      if (this.completeTimeEl) {
        this.completeTimeEl.textContent = `${this.state.levelTime.toFixed(1)}s`;
      }
      if (this.completeFreezesEl) {
        this.completeFreezesEl.textContent = String(this.state.gearsFrozenCount);
      }
      if (this.completePulsesEl) {
        this.completePulsesEl.textContent = String(this.state.pulseCount);
      }
      if (this.nextLevelLabel) {
        this.nextLevelLabel.textContent = levelNum < 5 ? `Next: Level ${levelNum + 1}` : "Play Campaign Again";
      }
      if (this.nextLevelHint) {
        this.nextLevelHint.textContent = levelNum < 5 ? `Stage ${levelNum + 1}` : "Level 1";
      }

      if (levelNum !== 5) {
        this.sound.playLevelComplete();
      }
      this._syncScreenUi();
    }

    nextLevel() {
      const next = this.state.currentLevel < 5 ? this.state.currentLevel + 1 : 1;
      this.startLevel(next);
    }

    triggerStrobe(x, y, isManual = false) {
      if (this.state.isPaused || this.state.isCompleted || this.state.isFailed || this.state.isFinaleRunning) {
        return;
      }

      let pulseOriginX = x;
      let pulseOriginY = y;
      let chimeSynced = false;
      let didHitGear = false;

      if (this.state.screen === "PLAYING" && isManual) {
        if (this.state.strobeCharge < 25) {
          this.sound.playLocked();
          return;
        }
        if (!this.energySystem.consumeStrobeFlash()) {
          this.sound.playLocked();
          this._syncGameplayHud();
          return;
        }

        // If clicking directly near a gear on the canvas, lock onto that gear node
        if (x !== CONFIG.LOGICAL_WIDTH / 2 || y !== 296) {
          this.stroboscope.aimNear(this.gearSystem, x, y);
        }
        this.stroboscope.isActive = true;

        const targetBefore = this.gearSystem.getGear(this.stroboscope.targetGearId);
        const wasAlreadyFrozen = Boolean(targetBefore && targetBefore.isFrozen);
        const levelMeta = LEVEL_METADATA[this.state.currentLevel] || LEVEL_METADATA[1];

        const emitterPos = {
          x: this.player.x + this.player.width / 2 + this.player.facing * 10,
          y: this.player.y + 20,
        };
        const result = this.stroboscope.triggerTimedFlash(this.gearSystem, emitterPos, {
          standard: levelMeta.freezeDurationStandard || CONFIG.STROBE_FREEZE_SEC,
          chime: levelMeta.freezeDurationChime || CONFIG.CHIME_FREEZE_SEC,
        });
        chimeSynced = result.chimeSynced;

        if (result.hitGear) {
          didHitGear = true;
          pulseOriginX = result.hitGear.x;
          pulseOriginY = result.hitGear.y;
          const prevProgress = this.state.progressCurrent;
          if (!wasAlreadyFrozen) {
            this.state.gearsFrozenCount += 1;
          }
          if (Array.isArray(levelMeta.requiredNodes) && levelMeta.requiredNodes.length > 0) {
            this.state.attunedNodeIds.add(result.hitGear.id);
            this.state.progressCurrent = levelMeta.requiredNodes.filter((id) =>
              this.state.attunedNodeIds.has(id)
            ).length;
          } else if (!wasAlreadyFrozen && this.state.progressCurrent < this.state.progressTarget) {
            this.state.progressCurrent += 1;
          }

          const nodeLabel = result.hitGear.nodeLabel || "Gear";
          const freezeSecs = result.duration ? result.duration.toFixed(1) : "3.0";
          if (
            this.state.requireProgressForExit &&
            !this.state.exitUnlockNotified &&
            this.state.progressCurrent >= this.state.progressTarget &&
            prevProgress < this.state.progressTarget
          ) {
            this.state.exitUnlockNotified = true;
            this.showPlayerFeedback(
              "success",
              "EXIT OPEN!",
              `All ${this.state.progressTarget} nodes attuned — head to the glowing brass EXIT!`,
              3.0
            );
          } else {
            this.showPlayerFeedback(
              "success",
              chimeSynced ? "CHIME SYNC!" : "GEAR FROZEN",
              `${nodeLabel} locked for ${freezeSecs}s${chimeSynced ? " (Chime Bonus!)" : ""}`,
              2.1
            );
          }
        }

        this.state.strobeCharge = Math.max(0, this.state.strobeCharge - 75);
      }

      this.state.flashIntensity = 1;
      this.state.strobeTimer = 0;
      this.state.pulseCount += 1;
      this.state.pulseRings.push({ x: pulseOriginX, y: pulseOriginY, radius: 14, alpha: 0.95 });

      if (isManual && this.state.screen === "PLAYING") {
        this.sound.playStrobe();
        if (didHitGear) {
          this.sound.playGearFreeze(chimeSynced);
        }
      }

      if (this.container) {
        this.container.classList.add("is-strobing");
        window.setTimeout(() => {
          this.container.classList.remove("is-strobing");
        }, 170);
      }

      if (this.state.screen === "PLAYING") {
        this._syncGameplayHud();
      }
    }

    start() {
      if (this._rafId) {
        window.cancelAnimationFrame(this._rafId);
      }
      this.lastTimestamp = performance.now();
      const tick = (now) => {
        const rawDelta = (now - this.lastTimestamp) / 1000;
        this.lastTimestamp = now;
        const dt = Math.min(Math.max(rawDelta, 0), CONFIG.MAX_DELTA_SEC);

        this.update(dt);
        this.renderer.render(this.state, this.input.pointer);

        this._rafId = window.requestAnimationFrame(tick);
      };
      this._rafId = window.requestAnimationFrame(tick);
    }

    _updateTutorialProgress(moveInput) {
      if (!this.state.tutorialEnabled) return;

      if (moveInput && (moveInput.left || moveInput.right || moveInput.jump)) {
        this.state.tutorialHasMoved = true;
      }

      const node1 = this.gearSystem.getGear("fg-l2");
      const node2 = this.gearSystem.getGear("fg-r2");

      if (this.state.tutorialStep === 1) {
        if ((this.state.tutorialHasMoved && this.player.x >= 165) || this.stroboscope.isActive) {
          this.state.tutorialStep = 2;
        }
      }
      if (this.state.tutorialStep === 2) {
        if (this.stroboscope.isActive || (node1 && node1.isFrozen)) {
          this.state.tutorialStep = 3;
        }
      }
      if (this.state.tutorialStep === 3) {
        if (node1 && node1.isFrozen) {
          this.state.tutorialStep = 4;
        }
      }
      if (this.state.tutorialStep === 4) {
        if (this.player.x >= 470 && this.player.isGrounded) {
          this.state.tutorialStep = 5;
        }
      }
    }

    _checkExitReached() {
      const exit = this.state.exit;
      if (!exit || this.state.isCompleted || this.state.isFailed) return false;
      const overlaps = CollisionSystem.detectExitArea(this.player, exit);

      if (overlaps) {
        if (this.state.requireProgressForExit && this.state.progressCurrent < this.state.progressTarget) {
          if (this.state.exitLockCooldown <= 0) {
            this.state.exitLockCooldown = 1.2;
            this.sound.playLocked();
            this.energySystem.warningMessage =
              `EXIT SEALED — ATTUNE ALL ${this.state.progressTarget} GEAR NODES (${this.state.progressCurrent}/${this.state.progressTarget}) FIRST`;
            this.energySystem.warningTimer = 2.0;
          }
          return false;
        }
        const levelMeta = LEVEL_METADATA[this.state.currentLevel] || LEVEL_METADATA[1];
        if (levelMeta.hasFinaleSequence) {
          this.startFinaleSequence();
        } else {
          this.completeLevel();
        }
        return true;
      }
      return false;
    }

    update(dt) {
      // Independent steampunk ambient soundtrack runs softly even across Menu/Pause
      this.sound.updateMusic(
        dt,
        this.state.screen,
        !this.state.isPaused && !this.state.isResetConfirmOpen && !this.state.isFailed && !this.state.isCompleted
      );

      if (this.state.isPaused || this.state.isResetConfirmOpen || this.state.isCompleted || this.state.isFailed) {
        return;
      }

      this.state.elapsed += dt;
      this.state.dialAngle += dt * 0.85;
      if (this.state.transitionTimer > 0) {
        this.state.transitionTimer = Math.max(0, this.state.transitionTimer - dt);
      }

      const wasInChime = this.stroboscope.inChimeWindow;
      this.stroboscope.update(dt, this.gearSystem);
      this.state.pendulumAngle = this.stroboscope.pendulumAngle;

      // Pendulum movement whoosh / chime pulse when crossing center harmonic beat
      if (this.stroboscope.inChimeWindow && !wasInChime && this.state.screen === "PLAYING") {
        this.sound.playPendulumSwing();
      }

      // Background clockwork escapement ticking (every 0.5s) & gear rotation ratchet cadence
      this.state.clockTickTimer += dt;
      if (this.state.clockTickTimer >= 0.5) {
        this.state.clockTickTimer -= 0.5;
        this.state.clockTickAccent = !this.state.clockTickAccent;
        this.sound.playClockTick(this.state.clockTickAccent);
      }

      const hasSpinningTargetGear = this.gearSystem.gears.some(
        (g) => g.layer === "foreground" && !g.isFrozen && !g.isFrozenByParent
      );
      if (hasSpinningTargetGear && this.state.screen === "PLAYING") {
        this.state.gearAudioTimer += dt;
        if (this.state.gearAudioTimer >= 0.42) {
          this.state.gearAudioTimer -= 0.42;
          this.sound.playGearRotation();
        }
      }

      // Exit unlock animation progression once completion progress reaches target
      const exitOpen = !this.state.requireProgressForExit || this.state.progressCurrent >= this.state.progressTarget;
      if (exitOpen && this.state.exitUnlockAnim < 1) {
        this.state.exitUnlockAnim = Math.min(1, this.state.exitUnlockAnim + dt * 1.65);
      } else if (!exitOpen) {
        this.state.exitUnlockAnim = 0;
      }
      this.state.flashIntensity = Math.max(
        0,
        this.state.flashIntensity - dt * CONFIG.STROBE_FLASH_DECAY
      );

      if (this.state.isFinaleRunning) {
        this.state.finaleTimer += dt;
        this.state.finalePulseCooldown -= dt;
        if (this.state.finalePulseCooldown <= 0) {
          this.state.finalePulseCooldown = 0.65;
          this.state.pulseRings.push({ x: 640, y: 150, radius: 18, alpha: 0.95 });
          this.state.flashIntensity = 0.72;
        }
        for (const spark of this.state.finaleSparks) {
          spark.vy += 260 * dt;
          spark.x += spark.vx * dt;
          spark.y += spark.vy * dt;
          spark.alpha = Math.max(0, spark.alpha - dt * 0.24);
        }
        for (let i = this.state.pulseRings.length - 1; i >= 0; i--) {
          const ring = this.state.pulseRings[i];
          ring.radius += CONFIG.RING_SPEED * dt;
          ring.alpha -= dt * 0.6;
          if (ring.alpha <= 0) {
            this.state.pulseRings.splice(i, 1);
          }
        }
        if (this.state.finaleTimer >= this.state.finaleDuration) {
          this.completeLevel();
        }
        return;
      }

      this.gearSystem.update(dt);
      this.platformSystem.update(dt, this.gearSystem);
      this.cuckooWeightSystem.update(dt);

      if (this.state.screen === "PLAYING") {
        this.state.levelTime += dt;
        if (this.state.feedbackToast && this.state.feedbackToast.timer > 0) {
          this.state.feedbackToast.timer = Math.max(0, this.state.feedbackToast.timer - dt);
        }
        if (this.state.exitLockCooldown > 0) {
          this.state.exitLockCooldown = Math.max(0, this.state.exitLockCooldown - dt);
        }
        const levelMeta = LEVEL_METADATA[this.state.currentLevel] || LEVEL_METADATA[1];
        const moveInput = this.input.consumeMovementInput();
        this.player.update(
          dt,
          moveInput,
          {
            platforms: this.platformSystem.platforms,
            safeZones: this.platformSystem.safeZones,
            bounds: ATTIC_SCENE.bounds,
            fallY: ATTIC_SCENE.fallY,
            spawn: levelMeta.spawn || ATTIC_SCENE.spawn,
          },
          {
            onJump: () => this.sound.playJump(),
            onLand: () => this.sound.playLand(),
            onFallDetected: () => {
              this.triggerFailure(
                "BOARDING GAP FALL",
                "FELL INTO ATTIC CHASM",
                "You dropped through an unbridged boarding gap. Lock the moving bridges or dash cleanly across."
              );
            },
            canDash: () => this.energySystem.canAffordDash(),
            onDash: () => {
              this.energySystem.consumeDash();
              this.sound.playDash();
            },
            onDashDenied: () => {
              this.energySystem.consumeDash();
              this.sound.playLocked();
            },
          }
        );

        if (this.state.isFailed) {
          return;
        }

        const safeZones = this.platformSystem.safeZones;
        const inSafeZone = CollisionSystem.detectSafeLanding(this.player, safeZones);
        this.energySystem.update(dt, inSafeZone);

        if (this.energySystem.cell1 < 85 || this.energySystem.cell2 < 85) {
          this.state.needsChargeSuccessNotice = true;
        } else if (
          inSafeZone &&
          this.state.needsChargeSuccessNotice &&
          this.energySystem.cell1 >= 99 &&
          this.energySystem.cell2 >= 99
        ) {
          this.state.needsChargeSuccessNotice = false;
          this.showPlayerFeedback(
            "success",
            "BATTERIES FULL",
            "Cell I (Dash) & Cell II (Strobe) recharged to 100%!",
            2.1
          );
        }

        // Battery warning alert sound when either energy cell drops low or rejects action
        if (this.state.batteryWarnAudioCooldown > 0) {
          this.state.batteryWarnAudioCooldown = Math.max(0, this.state.batteryWarnAudioCooldown - dt);
        }
        const anyLow = this.energySystem.isLow(1) || this.energySystem.isLow(2);
        if ((anyLow || this.energySystem.rejectedTimer > 0.25) && this.state.batteryWarnAudioCooldown <= 0) {
          this.sound.playBatteryWarning();
          this.state.batteryWarnAudioCooldown = 2.0;
        }

        // Gear-related interaction zones & spinning hazard checks
        const gearZoneInfo = CollisionSystem.evaluateGearInteractionZones(
          this.player,
          this.gearSystem
        );
        this.state.nearbyGearNodes = gearZoneInfo.nearbyNodes;
        if (gearZoneInfo.hazardGear) {
          this.triggerFailure(
            "GEAR HAZARD",
            "CAUGHT IN SPINNING TEETH",
            `Spinning ${gearZoneInfo.hazardGear.nodeLabel || "clockwork gear"} stopped you — freeze hazard cogs before passing.`
          );
          return;
        }

        // Moving obstacle collision detection (cuckoo counterweights & escapement pendulums)
        const obstacleHit = CollisionSystem.detectMovingObstacles(
          this.player,
          this.cuckooWeightSystem
        );
        if (obstacleHit) {
          this.triggerFailure(
            "UNSAFE OBSTACLE",
            "STRUCK BY COUNTERWEIGHT",
            "An unsynchronized moving counterweight blocked your route. Observe the swing pattern and time a clear opening."
          );
          return;
        }

        // Recharge stroboscope capacitor from Cell II when available
        if (this.energySystem.cell2 >= 5 && this.state.strobeCharge < 100) {
          this.state.strobeCharge = Math.min(100, this.state.strobeCharge + dt * 55);
        }

        this._updateTutorialProgress(moveInput);
        if (this._checkExitReached()) {
          return;
        }

        this._syncGameplayHud();
      }

      if (this.state.levelBannerTimer > 0) {
        this.state.levelBannerTimer = Math.max(0, this.state.levelBannerTimer - dt);
      }

      if (this.state.settings.autoStrobe) {
        this.state.strobeTimer += dt;
        if (this.state.strobeTimer >= CONFIG.STROBE_INTERVAL_SEC) {
          this.triggerStrobe(CONFIG.LOGICAL_WIDTH / 2, 296, false);
        }
      }

      for (const mote of this.state.dustMotes) {
        mote.x += (mote.vx + Math.sin(this.state.elapsed + mote.y * 0.02) * 5) * dt;
        mote.y += mote.vy * dt;
        if (mote.y < 60) {
          mote.y = CONFIG.LOGICAL_HEIGHT - 60;
          mote.x = Math.random() * CONFIG.LOGICAL_WIDTH;
        }
        if (mote.x < 0) mote.x = CONFIG.LOGICAL_WIDTH;
        if (mote.x > CONFIG.LOGICAL_WIDTH) mote.x = 0;
      }

      for (let i = this.state.pulseRings.length - 1; i >= 0; i--) {
        const ring = this.state.pulseRings[i];
        ring.radius += CONFIG.RING_SPEED * dt;
        ring.alpha -= dt * 0.75;
        if (ring.alpha <= 0) {
          this.state.pulseRings.splice(i, 1);
        }
      }
    }
  }

  window.addEventListener("DOMContentLoaded", () => {
    const game = new Game();
    game.start();
  });
})();
