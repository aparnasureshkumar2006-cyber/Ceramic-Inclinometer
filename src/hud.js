import { clamp, formatTime, radToDeg } from './math.js';
import { LEVELS } from './levels.js';

export class HudController {
  constructor(actions = {}) {
    this.actions = actions;
    this.el = {
      hudTop: document.getElementById('hud-top'),
      hudBottom: document.getElementById('hud-bottom'),
      levelLabel: document.getElementById('hud-level-label'),
      activeNode: document.getElementById('hud-active-node'),
      switchbacks: document.getElementById('hud-switchbacks'),
      integrityVal: document.getElementById('hud-integrity-val'),
      integrityFill: document.getElementById('hud-integrity-fill'),
      balanceVal: document.getElementById('hud-balance-val'),
      balanceFill: document.getElementById('hud-balance-fill'),
      thermalVal: document.getElementById('hud-thermal-val'),
      thermalFill: document.getElementById('hud-thermal-fill'),
      brakeVal: document.getElementById('hud-brake-val'),
      timer: document.getElementById('hud-timer'),
      iconMute: document.getElementById('icon-mute'),
      toast: document.getElementById('hud-toast'),
      nodeStrip: document.getElementById('node-strip'),

      overlayTitle: document.getElementById('overlay-title'),
      overlayPause: document.getElementById('overlay-pause'),
      overlayWin: document.getElementById('overlay-win'),
      overlayLose: document.getElementById('overlay-lose'),

      card0: document.getElementById('select-level-0'),
      card1: document.getElementById('select-level-1'),
      best0: document.getElementById('best-time-0'),
      best1: document.getElementById('best-time-1'),

      winEyebrow: document.getElementById('win-eyebrow'),
      winTitle: document.getElementById('win-title'),
      winGrade: document.getElementById('win-grade'),
      winTime: document.getElementById('win-time'),
      winIntegrity: document.getElementById('win-integrity'),
      winMaxTip: document.getElementById('win-max-tip'),
      winScore: document.getElementById('win-score'),
      btnNextLevel: document.getElementById('btn-next-level'),

      loseReason: document.getElementById('lose-reason'),
      loseTime: document.getElementById('lose-time'),
      loseSwbk: document.getElementById('lose-swbk'),
      loseMaxTip: document.getElementById('lose-max-tip'),
      loseThermal: document.getElementById('lose-thermal'),
    };

    this.nodePillRefs = [];
    this._lastMode = null;
    this._bindEvents();
  }

  _bindEvents() {
    this.el.card0?.addEventListener('click', () => this.actions.onSelectLevel?.(0));
    this.el.card1?.addEventListener('click', () => this.actions.onSelectLevel?.(1));
    document.getElementById('btn-play')?.addEventListener('click', () => this.actions.onStart?.());
    document.getElementById('btn-mute')?.addEventListener('click', () => this.actions.onToggleMute?.());
    document.getElementById('btn-pause')?.addEventListener('click', () => this.actions.onTogglePause?.());
    document.getElementById('btn-restart')?.addEventListener('click', () => this.actions.onRestart?.());

    document.getElementById('btn-resume')?.addEventListener('click', () => this.actions.onTogglePause?.());
    document.getElementById('btn-pause-restart')?.addEventListener('click', () => this.actions.onRestart?.());
    document.getElementById('btn-pause-menu')?.addEventListener('click', () => this.actions.onMenu?.());

    this.el.btnNextLevel?.addEventListener('click', () => this.actions.onNext?.());
    document.getElementById('btn-win-retry')?.addEventListener('click', () => this.actions.onRestart?.());
    document.getElementById('btn-win-menu')?.addEventListener('click', () => this.actions.onMenu?.());

    document.getElementById('btn-lose-retry')?.addEventListener('click', () => this.actions.onRestart?.());
    document.getElementById('btn-lose-menu')?.addEventListener('click', () => this.actions.onMenu?.());
  }

  rebuildNodePills(state) {
    const strip = this.el.nodeStrip;
    if (!strip) return;
    strip.innerHTML = '';
    this.nodePillRefs = [];

    state.nodes.forEach((node, idx) => {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'node-pill';
      btn.dataset.nodeId = String(idx);
      btn.innerHTML = `
        <span class="pill-key">${idx + 1}</span>
        <span class="pill-meta">
          <strong>${node.label}</strong>
          <small class="pill-deg">0.0°</small>
        </span>
        <span class="pill-dot"></span>
      `;
      btn.addEventListener('click', () => this.actions.onSelectNode?.(idx));
      strip.appendChild(btn);
      this.nodePillRefs.push({
        btn,
        degEl: btn.querySelector('.pill-deg'),
        dotEl: btn.querySelector('.pill-dot'),
      });
    });
  }

  sync(state) {
    const isPlaying = state.mode === 'playing';
    const isPaused = state.mode === 'paused';
    const isTitle = state.mode === 'title';
    const isWon = state.mode === 'won';
    const isLost = state.mode === 'lost';

    // Update overlay visibility only when mode changes
    if (this._lastMode !== state.mode) {
      this._lastMode = state.mode;
      this.el.hudTop.classList.toggle('hidden', isTitle);
      this.el.hudBottom.classList.toggle('hidden', isTitle);
      this.el.overlayTitle.classList.toggle('hidden', !isTitle);
      this.el.overlayPause.classList.toggle('hidden', !isPaused);
      this.el.overlayWin.classList.toggle('hidden', !isWon);
      this.el.overlayLose.classList.toggle('hidden', !isLost);

      if (isWon) {
        const isLast = state.levelIndex >= LEVELS.length - 1;
        this.el.winEyebrow.textContent = isLast ? 'PYROMETER VAULT MASTERED' : 'GLAZE SET CLEANLY';
        this.el.winTitle.textContent = isLast ? 'ALL CHAMBERS CLEARED' : 'CHAMBER CLEARED';
        this.el.winGrade.textContent = state.grade;
        this.el.winGrade.dataset.grade = state.grade;
        this.el.winTime.textContent = formatTime(state.elapsedTime);
        this.el.winIntegrity.textContent = `${Math.round(state.vessel.integrity)}%`;
        this.el.winMaxTip.textContent = `${radToDeg(state.maxTipAngle).toFixed(1)}°`;
        this.el.winScore.textContent = String(state.score);
        this.el.btnNextLevel.textContent = isLast ? 'PLAY LEVEL 1 AGAIN' : 'NEXT CHAMBER →';
      }

      if (isLost) {
        this.el.loseReason.textContent = state.loseReason || 'The ceramic load was compromised.';
        this.el.loseTime.textContent = formatTime(state.elapsedTime);
        this.el.loseSwbk.textContent = `${state.switchbacksCleared} / ${state.totalSwitchbacks}`;
        this.el.loseMaxTip.textContent = `${radToDeg(state.maxTipAngle).toFixed(1)}°`;
        this.el.loseThermal.textContent = state.hasThermalCracks ? `${Math.round(state.thermalPressure)}%` : 'CALM';
      }
    }

    // Title screen best times & selected card
    if (isTitle) {
      this.el.card0.classList.toggle('active', state.levelIndex === 0);
      this.el.card1.classList.toggle('active', state.levelIndex === 1);
      const t0 = state.bestTimes['chamber-1'];
      const t1 = state.bestTimes['chamber-2'];
      this.el.best0.textContent = typeof t0 === 'number' ? `BEST: ${formatTime(t0)}` : 'BEST: —';
      this.el.best1.textContent = typeof t1 === 'number' ? `BEST: ${formatTime(t1)}` : 'BEST: —';
      return;
    }

    // Top HUD telemetry
    this.el.levelLabel.textContent = LEVELS[state.levelIndex]?.shortName ?? state.levelName;
    this.el.activeNode.textContent = `${state.activeNodeIndex + 1} / ${state.nodes.length}`;
    this.el.switchbacks.textContent = `${state.switchbacksCleared} / ${state.totalSwitchbacks}`;

    const integrity = Math.round(clamp(state.vessel.integrity, 0, 100));
    this.el.integrityVal.textContent = `${integrity}%`;
    this.el.integrityFill.style.width = `${integrity}%`;
    this.el.integrityFill.dataset.tone = integrity < 32 ? 'danger' : integrity < 64 ? 'warn' : 'safe';

    const balance = Math.round(clamp(state.glazeBalance, 0, 100));
    this.el.balanceVal.textContent = `${balance}%`;
    this.el.balanceFill.style.width = `${balance}%`;

    if (state.hasThermalCracks) {
      const thermal = Math.round(clamp(state.thermalPressure, 0, 100));
      this.el.thermalVal.textContent = `${thermal}%`;
      this.el.thermalFill.style.width = `${thermal}%`;
      this.el.thermalFill.dataset.tone = thermal >= 75 ? 'danger' : thermal >= 45 ? 'warn' : 'active';
    } else {
      this.el.thermalVal.textContent = 'CALM';
      this.el.thermalFill.style.width = '8%';
      this.el.thermalFill.dataset.tone = 'calm';
    }

    this.el.brakeVal.textContent = `${Math.round(state.vessel.brakeCharge)}%`;
    this.el.timer.textContent = formatTime(state.elapsedTime);
    this.el.iconMute.textContent = state.muted ? '🔇' : '🔊';

    // Toast banner
    if (state.toastText && state.toastTimer > 0 && isPlaying) {
      this.el.toast.textContent = state.toastText;
      this.el.toast.dataset.tone = state.toastTone;
      this.el.toast.classList.remove('hidden');
    } else {
      this.el.toast.classList.add('hidden');
    }

    // Node selector pills
    this.nodePillRefs.forEach((ref, idx) => {
      const node = state.nodes[idx];
      if (!node) return;
      const deg = radToDeg(node.angle);
      ref.btn.classList.toggle('active', idx === state.activeNodeIndex);
      ref.btn.classList.toggle('aligned', node.alignedWithTarget);
      ref.degEl.textContent = `${deg >= 0 ? '+' : ''}${deg.toFixed(1)}°`;
      const absDeflect = Math.abs(node.plumbAngle);
      ref.dotEl.dataset.state = absDeflect > 0.36 ? 'danger' : node.alignedWithTarget ? 'safe' : 'idle';
    });
  }
}
