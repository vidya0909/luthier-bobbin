/**
 * sound-effects.js
 * ----------------
 * Phase 19: Original procedural Web Audio API sound effects for Rhythm.
 *
 * - Zero external audio file dependencies.
 * - Never autoplays before user interaction; AudioContext is lazily created/resumed
 *   only on an explicit user gesture.
 * - Respects sfxEnabled and sfxVolume from localStorage ("rhythm_workshop_settings").
 */

const SoundFX = (() => {
  const SETTINGS_KEY = "rhythm_workshop_settings";

  const state = {
    ctx: null,
    unlocked: false,
    isBound: false,
    settings: {
      musicVolume: 70,
      sfxVolume: 80,
      sfxEnabled: true
    },
    playedCount: 0,
    lastSound: null,
    lastGain: 0
  };

  function clampVolume(val, fallback) {
    if (typeof val !== "number" || Number.isNaN(val)) return fallback;
    return Math.max(0, Math.min(100, Math.round(val)));
  }

  function loadSettingsFromStorage() {
    try {
      if (typeof localStorage === "undefined") return;
      const raw = localStorage.getItem(SETTINGS_KEY);
      if (!raw) return;
      const parsed = JSON.parse(raw);
      state.settings = {
        musicVolume: clampVolume(parsed.musicVolume, 70),
        sfxVolume: clampVolume(parsed.sfxVolume, 80),
        sfxEnabled: typeof parsed.sfxEnabled === "boolean" ? parsed.sfxEnabled : true
      };
    } catch (err) {
      // Keep default settings if localStorage is unavailable or malformed
    }
  }

  function setSettings(next = {}) {
    state.settings = {
      musicVolume:
        next.musicVolume !== undefined
          ? clampVolume(next.musicVolume, state.settings.musicVolume)
          : state.settings.musicVolume,
      sfxVolume:
        next.sfxVolume !== undefined
          ? clampVolume(next.sfxVolume, state.settings.sfxVolume)
          : state.settings.sfxVolume,
      sfxEnabled:
        typeof next.sfxEnabled === "boolean" ? next.sfxEnabled : state.settings.sfxEnabled
    };
    return getSettings();
  }

  function getSettings() {
    return { ...state.settings };
  }

  function isEnabled() {
    return Boolean(state.settings.sfxEnabled && state.settings.sfxVolume > 0);
  }

  function getGainMultiplier() {
    if (!state.settings.sfxEnabled) return 0;
    return Math.max(0, Math.min(1, state.settings.sfxVolume / 100));
  }

  function getAudioContextClass() {
    if (typeof window === "undefined") return null;
    return window.AudioContext || window.webkitAudioContext || null;
  }

  /**
   * Unlocks Web Audio on the first user interaction (never called on page load).
   */
  function unlock() {
    state.unlocked = true;
    const AudioCtx = getAudioContextClass();
    if (!AudioCtx) return null;

    if (!state.ctx) {
      try {
        state.ctx = new AudioCtx();
      } catch (err) {
        return null;
      }
    }

    if (state.ctx && state.ctx.state === "suspended" && typeof state.ctx.resume === "function") {
      try {
        state.ctx.resume();
      } catch (err) {
        // Ignore resume errors in restricted environments
      }
    }

    return state.ctx;
  }

  /**
   * Schedules a single synthesized tone with smooth attack/release envelope.
   */
  function scheduleTone({
    freq = 440,
    endFreq = null,
    type = "triangle",
    delay = 0,
    duration = 0.1,
    volume = 0.2
  }) {
    if (!state.unlocked || !isEnabled()) return;

    const gainScale = getGainMultiplier();
    const peakGain = Math.max(0.0001, volume * gainScale);
    state.lastGain = peakGain;

    const ctx = state.ctx || unlock();
    if (!ctx || typeof ctx.createOscillator !== "function" || typeof ctx.createGain !== "function") {
      return;
    }

    const startTime = (ctx.currentTime || 0) + delay;
    const stopTime = startTime + duration;

    const osc = ctx.createOscillator();
    const gainNode = ctx.createGain();

    osc.type = type;
    osc.frequency.setValueAtTime(freq, startTime);
    if (typeof endFreq === "number" && endFreq > 0) {
      osc.frequency.exponentialRampToValueAtTime(endFreq, stopTime);
    }

    gainNode.gain.setValueAtTime(0.0001, startTime);
    gainNode.gain.linearRampToValueAtTime(peakGain, startTime + Math.min(0.012, duration * 0.25));
    gainNode.gain.exponentialRampToValueAtTime(0.0001, stopTime);

    osc.connect(gainNode);
    gainNode.connect(ctx.destination);

    osc.start(startTime);
    osc.stop(stopTime + 0.01);
  }

  function recordSound(name) {
    if (!state.unlocked || !isEnabled()) return false;
    state.playedCount += 1;
    state.lastSound = name;
    state.lastGain = getGainMultiplier();
    return true;
  }

  function playClick() {
    if (!recordSound("click")) return false;
    scheduleTone({ freq: 520, endFreq: 210, type: "triangle", duration: 0.045, volume: 0.18 });
    return true;
  }

  function playWindCorrect() {
    if (!recordSound("windCorrect")) return false;
    scheduleTone({ freq: 440, endFreq: 554.37, type: "triangle", duration: 0.085, volume: 0.22 });
    return true;
  }

  function playWindIncorrect() {
    if (!recordSound("windIncorrect")) return false;
    scheduleTone({ freq: 165, endFreq: 105, type: "sawtooth", duration: 0.14, volume: 0.2 });
    return true;
  }

  function playPatternComplete() {
    if (!recordSound("patternComplete")) return false;
    const notes = [523.25, 659.25, 783.99];
    notes.forEach((freq, idx) => {
      scheduleTone({
        freq,
        type: "triangle",
        delay: idx * 0.065,
        duration: 0.16,
        volume: 0.24
      });
    });
    return true;
  }

  function playComboMilestone(comboCount = 2) {
    if (!recordSound("comboMilestone")) return false;
    const boost = Math.min(4, Math.max(0, comboCount - 2)) * 22;
    const notes = [783.99 + boost, 987.77 + boost, 1174.66 + boost];
    notes.forEach((freq, idx) => {
      scheduleTone({
        freq,
        type: "sine",
        delay: idx * 0.055,
        duration: 0.18,
        volume: 0.24
      });
    });
    return true;
  }

  function playVictory() {
    if (!recordSound("victory")) return false;
    const notes = [523.25, 659.25, 783.99, 1046.5];
    notes.forEach((freq, idx) => {
      scheduleTone({
        freq,
        type: "triangle",
        delay: idx * 0.09,
        duration: idx === notes.length - 1 ? 0.36 : 0.16,
        volume: 0.26
      });
    });
    return true;
  }

  function playGameOver() {
    if (!recordSound("gameOver")) return false;
    const notes = [329.63, 293.66, 261.63, 220.0];
    notes.forEach((freq, idx) => {
      scheduleTone({
        freq,
        type: "triangle",
        delay: idx * 0.11,
        duration: idx === notes.length - 1 ? 0.34 : 0.15,
        volume: 0.24
      });
    });
    return true;
  }

  function initBindings() {
    if (state.isBound || typeof document === "undefined") return;
    state.isBound = true;

    const handleFirstGesture = () => {
      unlock();
    };

    document.addEventListener("pointerdown", handleFirstGesture, { passive: true });
    document.addEventListener("keydown", handleFirstGesture, { passive: true });

    document.addEventListener("click", (event) => {
      const target = event && event.target;
      const btn =
        target && typeof target.closest === "function"
          ? target.closest("button, .btn-workshop, .btn-hud, .btn-control, .level-card")
          : null;
      if (!btn) return;
      unlock();
      playClick();
    });
  }

  function getSnapshot() {
    return {
      unlocked: state.unlocked,
      sfxEnabled: state.settings.sfxEnabled,
      sfxVolume: state.settings.sfxVolume,
      musicVolume: state.settings.musicVolume,
      playedCount: state.playedCount,
      lastSound: state.lastSound,
      lastGain: state.lastGain
    };
  }

  loadSettingsFromStorage();

  return {
    unlock,
    setSettings,
    getSettings,
    isEnabled,
    getGainMultiplier,
    playClick,
    playWindCorrect,
    playWindIncorrect,
    playPatternComplete,
    playComboMilestone,
    playVictory,
    playGameOver,
    initBindings,
    getSnapshot
  };
})();

if (typeof window !== "undefined") {
  window.SoundFX = SoundFX;
}

if (typeof document !== "undefined") {
  document.addEventListener("DOMContentLoaded", () => {
    SoundFX.initBindings();
  });
}
