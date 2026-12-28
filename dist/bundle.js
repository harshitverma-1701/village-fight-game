(() => {
  var __create = Object.create;
  var __defProp = Object.defineProperty;
  var __getOwnPropDesc = Object.getOwnPropertyDescriptor;
  var __getOwnPropNames = Object.getOwnPropertyNames;
  var __getProtoOf = Object.getPrototypeOf;
  var __hasOwnProp = Object.prototype.hasOwnProperty;
  var __commonJS = (cb, mod) => function __require() {
    try {
      return mod || (0, cb[__getOwnPropNames(cb)[0]])((mod = { exports: {} }).exports, mod), mod.exports;
    } catch (e) {
      throw mod = 0, e;
    }
  };
  var __copyProps = (to, from, except, desc) => {
    if (from && typeof from === "object" || typeof from === "function") {
      for (let key of __getOwnPropNames(from))
        if (!__hasOwnProp.call(to, key) && key !== except)
          __defProp(to, key, { get: () => from[key], enumerable: !(desc = __getOwnPropDesc(from, key)) || desc.enumerable });
    }
    return to;
  };
  var __toESM = (mod, isNodeMode, target) => (target = mod != null ? __create(__getProtoOf(mod)) : {}, __copyProps(
    // If the importer is in node compatibility mode or this is not an ESM
    // file that has been converted to a CommonJS file using a Babel-
    // compatible transform (i.e. "__esModule" has not been set), then set
    // "default" to the CommonJS "module.exports" for node compatibility.
    isNodeMode || !mod || !mod.__esModule ? __defProp(target, "default", { value: mod, enumerable: true }) : target,
    mod
  ));

  // ../tmp/pf-build-phaser-shim-mqy5Do/phaser-global-shim.cjs
  var require_phaser_global_shim = __commonJS({
    "../tmp/pf-build-phaser-shim-mqy5Do/phaser-global-shim.cjs"(exports, module) {
      module.exports = globalThis.Phaser;
    }
  });

  // src/main.ts
  var import_phaser4 = __toESM(require_phaser_global_shim());

  // src/scenes/BootScene.ts
  var import_phaser = __toESM(require_phaser_global_shim());

  // ../opt/pillowfort/web-kit/platform.ts
  var HOST_STORAGE_TIMEOUT_MS = 2e3;
  var timedOutStorages = /* @__PURE__ */ new WeakSet();
  function getPillowfort() {
    return globalThis.pillowfort;
  }
  function callHostStorage(storage, fn) {
    if (timedOutStorages.has(storage)) {
      return Promise.reject(new Error("Host storage timed out"));
    }
    return new Promise((resolve, reject) => {
      let settled = false;
      const timer = setTimeout(() => {
        if (settled) return;
        settled = true;
        timedOutStorages.add(storage);
        console.warn(
          "[web-kit] host storage timed out; falling back to localStorage for this session."
        );
        reject(new Error("Host storage timed out"));
      }, HOST_STORAGE_TIMEOUT_MS);
      Promise.resolve().then(fn).then(
        (value) => {
          clearTimeout(timer);
          if (!settled) {
            settled = true;
            resolve(value);
          }
        },
        (err) => {
          clearTimeout(timer);
          if (!settled) {
            settled = true;
            reject(err);
          }
        }
      );
    });
  }
  function readLocalStorage(key, defaultValue) {
    try {
      const raw = globalThis.localStorage?.getItem(key);
      if (raw === null || raw === void 0) return defaultValue;
      return JSON.parse(raw);
    } catch {
      return defaultValue;
    }
  }
  function writeLocalStorage(key, value) {
    try {
      if (value === void 0) {
        globalThis.localStorage?.removeItem(key);
        return;
      }
      const serialized = JSON.stringify(value);
      if (serialized !== void 0) {
        globalThis.localStorage?.setItem(key, serialized);
      }
    } catch {
    }
  }
  async function loadState(key, defaultValue) {
    const storage = getPillowfort()?.storage;
    if (storage?.get) {
      try {
        const value = await callHostStorage(
          storage,
          () => storage.get(key, defaultValue)
        );
        return value === null || value === void 0 ? defaultValue : value;
      } catch {
      }
    }
    return readLocalStorage(key, defaultValue);
  }
  async function saveState(key, value) {
    const storage = getPillowfort()?.storage;
    if (storage?.set) {
      try {
        return await callHostStorage(storage, () => storage.set(key, value));
      } catch {
      }
    }
    writeLocalStorage(key, value);
    return value;
  }
  function setTouchControls(controls) {
    try {
      globalThis.pillowfort?.gamepad?.setControls(controls);
    } catch {
    }
  }

  // ../opt/pillowfort/web-kit/audio.ts
  function clamp01(v) {
    return Number.isFinite(v) ? Math.min(1, Math.max(0, v)) : 0;
  }
  async function readSavedMute(key) {
    const val = await loadState(key, null);
    return typeof val === "boolean" ? val : null;
  }
  function writeSavedMute(key, muted) {
    void saveState(key, muted);
  }
  function createAudio(options = {}) {
    let bgmVolume = clamp01(options.bgmVolume ?? 0.5);
    let sfxVolume = clamp01(options.sfxVolume ?? 0.8);
    let muted = Boolean(options.muted ?? false);
    const muteStorageKey = options.muteStorageKey;
    const defaultSfxMinGapMs = Math.max(0, options.defaultSfxMinGapMs ?? 40);
    const now = options.now ?? (() => performance.now());
    let ctx = null;
    let masterGain = null;
    let bgmGain = null;
    let sfxGain = null;
    let disposed = false;
    let muteExplicitlySet = false;
    const rawBytes = /* @__PURE__ */ new Map();
    const decoded = /* @__PURE__ */ new Map();
    const pendingLoads = /* @__PURE__ */ new Map();
    const registeredKeys = /* @__PURE__ */ new Set();
    const pendingDecodes = /* @__PURE__ */ new Map();
    const lastSfxAt = /* @__PURE__ */ new Map();
    let currentBgm = null;
    let pendingBgm = null;
    let loadingBgmKey = null;
    let bgmGeneration = 0;
    if (muteStorageKey) {
      void readSavedMute(muteStorageKey).then((saved) => {
        if (!disposed && !muteExplicitlySet && saved !== null) {
          muted = saved;
          syncGains();
        }
      });
    }
    function syncGains() {
      if (masterGain) masterGain.gain.value = muted ? 0 : 1;
      if (bgmGain) bgmGain.gain.value = bgmVolume;
      if (sfxGain) sfxGain.gain.value = sfxVolume;
    }
    function ensureContext() {
      if (disposed) return null;
      if (ctx) return ctx;
      const ctor = options.createContext ?? (() => {
        const AudioCtx = globalThis.AudioContext ?? globalThis.webkitAudioContext;
        if (!AudioCtx) throw new Error("AudioContext unavailable");
        return new AudioCtx();
      });
      try {
        ctx = ctor();
        masterGain = ctx.createGain();
        bgmGain = ctx.createGain();
        sfxGain = ctx.createGain();
        bgmGain.connect(masterGain);
        sfxGain.connect(masterGain);
        masterGain.connect(ctx.destination);
        syncGains();
        return ctx;
      } catch {
        ctx = null;
        return null;
      }
    }
    async function fetchBytes(url) {
      try {
        const res = await fetch(String(url));
        if (!res.ok) return null;
        return await res.arrayBuffer();
      } catch {
        return null;
      }
    }
    async function resolveBuffer(keyOrUrl) {
      if (disposed) return null;
      const cached = decoded.get(keyOrUrl);
      if (cached) return cached;
      const inflight = pendingDecodes.get(keyOrUrl);
      if (inflight) return inflight;
      const task = (async () => {
        try {
          const pendingLoad = pendingLoads.get(keyOrUrl);
          if (pendingLoad) {
            await pendingLoad;
            if (disposed) return null;
            const afterLoad = decoded.get(keyOrUrl);
            if (afterLoad) return afterLoad;
          }
          const audioCtx = ensureContext();
          if (!audioCtx) return null;
          let bytes = rawBytes.get(keyOrUrl);
          if (!bytes) {
            if (registeredKeys.has(keyOrUrl)) return null;
            const fetched = await fetchBytes(keyOrUrl);
            if (!fetched || disposed) return null;
            bytes = fetched;
          }
          const buf = await audioCtx.decodeAudioData(bytes.slice(0));
          if (disposed) return null;
          rawBytes.delete(keyOrUrl);
          decoded.set(keyOrUrl, buf);
          return buf;
        } catch {
          rawBytes.delete(keyOrUrl);
          return null;
        } finally {
          pendingDecodes.delete(keyOrUrl);
        }
      })();
      pendingDecodes.set(keyOrUrl, task);
      return task;
    }
    function stopBgm(fadeMs = 0) {
      bgmGeneration++;
      pendingBgm = null;
      loadingBgmKey = null;
      if (!currentBgm) return;
      const active = currentBgm;
      currentBgm = null;
      try {
        if (fadeMs > 0 && ctx && active.gain.gain.linearRampToValueAtTime) {
          const t = ctx.currentTime;
          active.gain.gain.cancelScheduledValues?.(t);
          active.gain.gain.setValueAtTime?.(active.gain.gain.value, t);
          active.gain.gain.linearRampToValueAtTime(0, t + fadeMs / 1e3);
          active.source.stop(t + fadeMs / 1e3);
        } else {
          active.source.stop();
        }
      } catch {
      }
    }
    function startBgmNow(key, opts, gen) {
      loadingBgmKey = key;
      void resolveBuffer(key).then((buffer) => {
        if (gen === bgmGeneration && loadingBgmKey === key) {
          loadingBgmKey = null;
        }
        if (disposed || gen !== bgmGeneration || !buffer || !ctx || !bgmGain) {
          return;
        }
        if (ctx.state === "suspended") {
          pendingBgm = { key, opts };
          return;
        }
        const source = ctx.createBufferSource();
        const gain = ctx.createGain();
        const targetVol = clamp01(opts.volume ?? 1);
        source.buffer = buffer;
        source.loop = opts.loop ?? true;
        source.connect(gain);
        gain.connect(bgmGain);
        const fadeMs = Math.max(0, opts.fadeMs ?? 0);
        if (fadeMs > 0 && gain.gain.linearRampToValueAtTime) {
          const t = ctx.currentTime;
          gain.gain.setValueAtTime?.(0, t);
          gain.gain.linearRampToValueAtTime(targetVol, t + fadeMs / 1e3);
        } else {
          gain.gain.value = targetVol;
        }
        source.onended = () => {
          if (currentBgm?.source === source) {
            currentBgm = null;
          }
        };
        source.start();
        currentBgm = { key, source, gain };
      });
    }
    function playBgm(keyOrUrl, opts = {}) {
      if (disposed) return;
      if (currentBgm?.key === keyOrUrl || loadingBgmKey === keyOrUrl) return;
      stopBgm(opts.fadeMs ?? 0);
      const gen = ++bgmGeneration;
      const audioCtx = ensureContext();
      if (!audioCtx || audioCtx.state === "suspended") {
        pendingBgm = { key: keyOrUrl, opts };
        return;
      }
      startBgmNow(keyOrUrl, opts, gen);
    }
    async function unlock() {
      if (disposed) return;
      const audioCtx = ensureContext();
      if (!audioCtx) return;
      if (audioCtx.state === "suspended") {
        try {
          await audioCtx.resume();
        } catch {
          return;
        }
      }
      if (audioCtx.state === "running") {
        abort.abort();
        if (pendingBgm && !disposed) {
          const { key, opts } = pendingBgm;
          pendingBgm = null;
          startBgmNow(key, opts, bgmGeneration);
        }
      }
    }
    const abort = new AbortController();
    const win = globalThis.window;
    if (win?.addEventListener) {
      const onGesture = () => {
        void unlock();
      };
      win.addEventListener("pointerdown", onGesture, { signal: abort.signal });
      win.addEventListener("keydown", onGesture, { signal: abort.signal });
    }
    return {
      get context() {
        return ctx;
      },
      get bgmGain() {
        return bgmGain;
      },
      get sfxGain() {
        return sfxGain;
      },
      unlock,
      async load(tracks) {
        if (disposed) return { loaded: [], failed: Object.keys(tracks) };
        const loaded = [];
        const failed = [];
        await Promise.all(
          Object.entries(tracks).map(([key, url]) => {
            registeredKeys.add(key);
            const task = (async () => {
              const bytes = await fetchBytes(url);
              if (!bytes || disposed) {
                failed.push(key);
                return;
              }
              if (ctx) {
                try {
                  const buf = await ctx.decodeAudioData(bytes.slice(0));
                  if (disposed) {
                    failed.push(key);
                    return;
                  }
                  decoded.set(key, buf);
                  loaded.push(key);
                  return;
                } catch {
                  failed.push(key);
                  return;
                }
              }
              rawBytes.set(key, bytes);
              loaded.push(key);
            })();
            const tracked = task.finally(() => {
              if (pendingLoads.get(key) === tracked) {
                pendingLoads.delete(key);
              }
            });
            pendingLoads.set(key, tracked);
            return tracked;
          })
        );
        return { loaded, failed };
      },
      playBgm,
      stopBgm,
      playSfx(keyOrUrl, opts = {}) {
        if (disposed || muted) return;
        const audioCtx = ensureContext();
        if (!audioCtx || audioCtx.state === "suspended" || !sfxGain) return;
        const minGap = opts.minGapMs ?? defaultSfxMinGapMs;
        const t = now();
        const prev = lastSfxAt.get(keyOrUrl);
        if (minGap > 0 && prev !== void 0 && t - prev < minGap) return;
        lastSfxAt.set(keyOrUrl, t);
        void resolveBuffer(keyOrUrl).then((buffer) => {
          if (disposed || muted || !buffer || !ctx || !sfxGain) return;
          const source = ctx.createBufferSource();
          const gain = ctx.createGain();
          source.buffer = buffer;
          const baseRate = opts.rate ?? 1;
          const jitter = opts.jitter ?? 0;
          if (source.playbackRate) {
            source.playbackRate.value = jitter > 0 ? Math.max(0.25, baseRate + (Math.random() * 2 - 1) * jitter) : baseRate;
          }
          gain.gain.value = clamp01(opts.volume ?? 1);
          source.connect(gain);
          gain.connect(sfxGain);
          source.start();
        });
      },
      setMuted(next) {
        muteExplicitlySet = true;
        muted = Boolean(next);
        syncGains();
        if (muteStorageKey) writeSavedMute(muteStorageKey, muted);
      },
      toggleMute() {
        muteExplicitlySet = true;
        muted = !muted;
        syncGains();
        if (muteStorageKey) writeSavedMute(muteStorageKey, muted);
        return muted;
      },
      isMuted: () => muted,
      setBgmVolume(volume) {
        bgmVolume = clamp01(volume);
        syncGains();
      },
      setSfxVolume(volume) {
        sfxVolume = clamp01(volume);
        syncGains();
      },
      dispose() {
        disposed = true;
        stopBgm();
        abort.abort();
        const toClose = ctx;
        ctx = null;
        masterGain = null;
        bgmGain = null;
        sfxGain = null;
        void toClose?.close?.().catch(() => {
        });
      }
    };
  }

  // src/audio/sfx.ts
  var SoundBank = class {
    audio;
    bgmLoaded = false;
    bgmStarted = false;
    loadedTracks = /* @__PURE__ */ new Set();
    noiseBuffer = null;
    constructor() {
      this.audio = createAudio({
        bgmVolume: 0.36,
        sfxVolume: 0.82,
        muteStorageKey: "afternoon_panchayat_muted",
        defaultSfxMinGapMs: 28
      });
    }
    async preload() {
      try {
        const res = await this.audio.load({
          bgm: "assets/audio/panchayat_bgm.mp3",
          sasur: "assets/audio/sasur.mp3",
          dekh: "assets/audio/dekh.mp3",
          dekh_hit: "assets/audio/dekh_hit.mp3",
          cow_moo_1: "assets/audio/cow_moo_1.mp3",
          cow_moo_2: "assets/audio/cow_moo_2.mp3",
          cowbell_1: "assets/audio/cowbell_1.mp3",
          cowbell_2: "assets/audio/cowbell_2.mp3"
        });
        for (const k of res.loaded) {
          this.loadedTracks.add(k);
        }
        this.bgmLoaded = this.loadedTracks.has("bgm");
      } catch {
        this.bgmLoaded = false;
      }
    }
    unlockAndStartBgm() {
      this.audio.unlock();
      if (this.bgmLoaded && !this.bgmStarted) {
        this.bgmStarted = true;
        this.audio.playBgm("bgm", { loop: true, volume: 0.36, fadeMs: 600 });
      }
    }
    playVoice(key) {
      if (this.audio.isMuted()) return;
      this.audio.unlock();
      if (this.loadedTracks.has(key)) {
        const gap = key === "dekh" ? 1200 : 500;
        this.audio.playSfx(key, { volume: 1, minGapMs: gap });
      }
    }
    playCowMoo() {
      if (this.audio.isMuted()) return;
      const ctx = this.audio.context;
      if (!ctx || ctx.state !== "running") return;
      const key = Math.random() < 0.55 ? "cow_moo_1" : "cow_moo_2";
      if (this.loadedTracks.has(key)) {
        this.audio.playSfx(key, {
          volume: 0.22,
          rate: 0.94 + Math.random() * 0.12,
          minGapMs: 4e3
        });
      } else if (this.audio.sfxGain) {
        this.playFallbackCowMoo(ctx, this.audio.sfxGain, ctx.currentTime);
      }
    }
    playCowbell() {
      if (this.audio.isMuted()) return;
      const ctx = this.audio.context;
      if (!ctx || ctx.state !== "running") return;
      const key = Math.random() < 0.6 ? "cowbell_1" : "cowbell_2";
      if (this.loadedTracks.has(key)) {
        this.audio.playSfx(key, {
          volume: 0.16,
          rate: 0.93 + Math.random() * 0.14,
          minGapMs: 2500
        });
      } else if (this.audio.sfxGain) {
        this.playFallbackCowbell(ctx, this.audio.sfxGain, ctx.currentTime);
      }
    }
    toggleMute() {
      return this.audio.toggleMute();
    }
    isMuted() {
      return this.audio.isMuted();
    }
    getNoiseBuffer(ctx) {
      if (this.noiseBuffer && this.noiseBuffer.sampleRate === ctx.sampleRate) {
        return this.noiseBuffer;
      }
      const len = Math.floor(ctx.sampleRate * 0.8);
      const buf = ctx.createBuffer(1, len, ctx.sampleRate);
      const data = buf.getChannelData(0);
      for (let i = 0; i < len; i++) {
        data[i] = Math.random() * 2 - 1;
      }
      this.noiseBuffer = buf;
      return buf;
    }
    play(name) {
      if (this.audio.isMuted()) return;
      const ctx = this.audio.context;
      const out = this.audio.sfxGain;
      if (!ctx || !out || ctx.state === "suspended") return;
      const now = ctx.currentTime;
      switch (name) {
        case "whoosh_broom":
          this.playNoiseSweep(ctx, out, now, 0.16, 1800, 420, 0.3);
          this.playTone(ctx, out, now, "triangle", 280, 120, 0.12, 0.14);
          break;
        case "whoosh_bamboo":
          this.playNoiseSweep(ctx, out, now, 0.14, 1100, 260, 0.34);
          this.playTone(ctx, out, now, "sine", 340, 140, 0.12, 0.2);
          break;
        case "whoosh_heavy":
          this.playNoiseSweep(ctx, out, now, 0.18, 600, 160, 0.34);
          this.playTone(ctx, out, now, "triangle", 190, 80, 0.16, 0.22);
          break;
        case "hit_light":
          this.playNoiseSweep(ctx, out, now, 0.09, 1600, 420, 0.4);
          this.playTone(ctx, out, now, "triangle", 270, 95, 0.1, 0.36);
          break;
        case "hit_heavy":
          this.playNoiseSweep(ctx, out, now, 0.16, 1200, 180, 0.52);
          this.playTone(ctx, out, now, "sawtooth", 175, 44, 0.21, 0.44);
          this.playTone(ctx, out, now, "sine", 100, 36, 0.24, 0.52);
          break;
        case "block":
          this.playTone(ctx, out, now, "square", 620, 280, 0.07, 0.22);
          this.playTone(ctx, out, now, "triangle", 960, 500, 0.05, 0.24);
          this.playNoiseSweep(ctx, out, now, 0.06, 2200, 800, 0.2);
          break;
        case "stumble":
          this.playTone(ctx, out, now, "sine", 310, 150, 0.14, 0.18);
          this.playTone(ctx, out, now + 0.07, "triangle", 180, 260, 0.1, 0.14);
          break;
        case "door_creak":
          this.playDoorCreak(ctx, out, now);
          break;
        case "lauki_throw":
          this.playTone(ctx, out, now, "sine", 210, 540, 0.18, 0.28);
          this.playNoiseSweep(ctx, out, now, 0.16, 800, 320, 0.24);
          break;
        case "lauki_splat":
          this.playNoiseSweep(ctx, out, now, 0.22, 1400, 190, 0.55);
          this.playTone(ctx, out, now, "sawtooth", 260, 55, 0.18, 0.38);
          this.playTone(ctx, out, now + 0.04, "triangle", 480, 110, 0.14, 0.26);
          break;
        case "cooker_whistle":
          this.playCookerWhistle(ctx, out, now);
          break;
        case "steam_burst":
          this.playNoiseSweep(ctx, out, now, 0.42, 3400, 900, 0.52);
          this.playTone(ctx, out, now, "square", 520, 160, 0.14, 0.24);
          this.playTone(ctx, out, now, "sine", 130, 42, 0.26, 0.44);
          break;
        case "super":
          this.playTone(ctx, out, now, "sawtooth", 220, 620, 0.26, 0.26);
          this.playTone(ctx, out, now, "sine", 440, 820, 0.3, 0.28);
          break;
        case "bell":
          this.playBellStrike(ctx, out, now, 0.34);
          this.playBellStrike(ctx, out, now + 0.18, 0.3);
          break;
        case "ko":
          this.playTone(ctx, out, now, "sine", 135, 36, 0.65, 0.58);
          this.playBellStrike(ctx, out, now + 0.04, 0.4);
          this.playNoiseSweep(ctx, out, now, 0.35, 900, 120, 0.38);
          break;
        case "jump":
          this.playTone(ctx, out, now, "sine", 190, 360, 0.1, 0.16);
          break;
        case "land":
          this.playNoiseSweep(ctx, out, now, 0.07, 360, 110, 0.18);
          break;
        case "ui":
          this.playTone(ctx, out, now, "triangle", 520, 760, 0.07, 0.22);
          break;
      }
    }
    playDoorCreak(ctx, out, start) {
      const osc = ctx.createOscillator();
      const lfo = ctx.createOscillator();
      const lfoGain = ctx.createGain();
      const filter = ctx.createBiquadFilter();
      const gain = ctx.createGain();
      osc.type = "sawtooth";
      osc.frequency.setValueAtTime(190, start);
      osc.frequency.linearRampToValueAtTime(360, start + 0.14);
      osc.frequency.linearRampToValueAtTime(240, start + 0.28);
      osc.frequency.linearRampToValueAtTime(420, start + 0.44);
      lfo.type = "sine";
      lfo.frequency.setValueAtTime(24, start);
      lfoGain.gain.setValueAtTime(38, start);
      lfo.connect(lfoGain);
      lfoGain.connect(osc.frequency);
      filter.type = "bandpass";
      filter.frequency.setValueAtTime(920, start);
      filter.Q.value = 4.2;
      gain.gain.setValueAtTime(1e-3, start);
      gain.gain.linearRampToValueAtTime(0.32, start + 0.05);
      gain.gain.setValueAtTime(0.28, start + 0.36);
      gain.gain.exponentialRampToValueAtTime(1e-3, start + 0.48);
      osc.connect(filter);
      filter.connect(gain);
      gain.connect(out);
      osc.start(start);
      lfo.start(start);
      osc.stop(start + 0.5);
      lfo.stop(start + 0.5);
      this.playTone(ctx, out, start + 0.72, "sawtooth", 340, 180, 0.16, 0.18);
      this.playNoiseSweep(ctx, out, start + 0.88, 0.1, 480, 90, 0.42);
      this.playTone(ctx, out, start + 0.88, "sine", 120, 44, 0.12, 0.38);
    }
    playCookerWhistle(ctx, out, start) {
      const dur = 0.28;
      const osc = ctx.createOscillator();
      const g = ctx.createGain();
      osc.type = "sine";
      osc.frequency.setValueAtTime(1950, start);
      osc.frequency.exponentialRampToValueAtTime(2750, start + 0.1);
      osc.frequency.exponentialRampToValueAtTime(2350, start + dur);
      g.gain.setValueAtTime(1e-3, start);
      g.gain.linearRampToValueAtTime(0.24, start + 0.03);
      g.gain.exponentialRampToValueAtTime(1e-3, start + dur);
      osc.connect(g);
      g.connect(out);
      osc.start(start);
      osc.stop(start + dur + 0.02);
      this.playNoiseSweep(ctx, out, start, dur, 3800, 2200, 0.24);
    }
    playTone(ctx, out, start, type, freqStart, freqEnd, dur, peakGain) {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = type;
      osc.frequency.setValueAtTime(freqStart, start);
      osc.frequency.exponentialRampToValueAtTime(Math.max(20, freqEnd), start + dur);
      gain.gain.setValueAtTime(1e-3, start);
      gain.gain.linearRampToValueAtTime(peakGain, start + 0.01);
      gain.gain.exponentialRampToValueAtTime(1e-3, start + dur);
      osc.connect(gain);
      gain.connect(out);
      osc.start(start);
      osc.stop(start + dur + 0.02);
    }
    playNoiseSweep(ctx, out, start, dur, freqStart, freqEnd, peakGain) {
      const src = ctx.createBufferSource();
      src.buffer = this.getNoiseBuffer(ctx);
      const filter = ctx.createBiquadFilter();
      filter.type = "bandpass";
      filter.Q.value = 1.4;
      filter.frequency.setValueAtTime(freqStart, start);
      filter.frequency.exponentialRampToValueAtTime(Math.max(40, freqEnd), start + dur);
      const gain = ctx.createGain();
      gain.gain.setValueAtTime(1e-3, start);
      gain.gain.linearRampToValueAtTime(peakGain, start + 0.012);
      gain.gain.exponentialRampToValueAtTime(1e-3, start + dur);
      src.connect(filter);
      filter.connect(gain);
      gain.connect(out);
      src.start(start);
      src.stop(start + dur + 0.02);
    }
    playBellStrike(ctx, out, start, peak) {
      const freqs = [780, 1170, 1560, 2110];
      freqs.forEach((f, idx) => {
        const osc = ctx.createOscillator();
        const g = ctx.createGain();
        osc.type = idx === 0 ? "triangle" : "sine";
        osc.frequency.setValueAtTime(f, start);
        const amp = peak / (idx + 1.2);
        g.gain.setValueAtTime(1e-3, start);
        g.gain.linearRampToValueAtTime(amp, start + 6e-3);
        g.gain.exponentialRampToValueAtTime(1e-3, start + 0.55 - idx * 0.08);
        osc.connect(g);
        g.connect(out);
        osc.start(start);
        osc.stop(start + 0.6);
      });
    }
    playFallbackCowMoo(ctx, out, start) {
      const dur = 1.4;
      const osc = ctx.createOscillator();
      const filter = ctx.createBiquadFilter();
      const gain = ctx.createGain();
      osc.type = "sawtooth";
      osc.frequency.setValueAtTime(118, start);
      osc.frequency.linearRampToValueAtTime(142, start + 0.55);
      osc.frequency.linearRampToValueAtTime(104, start + dur);
      filter.type = "bandpass";
      filter.frequency.setValueAtTime(420, start);
      filter.Q.value = 3.2;
      gain.gain.setValueAtTime(1e-3, start);
      gain.gain.linearRampToValueAtTime(0.11, start + 0.25);
      gain.gain.setValueAtTime(0.095, start + 0.9);
      gain.gain.exponentialRampToValueAtTime(1e-3, start + dur);
      osc.connect(filter);
      filter.connect(gain);
      gain.connect(out);
      osc.start(start);
      osc.stop(start + dur + 0.05);
    }
    playFallbackCowbell(ctx, out, start) {
      const freqs = [530, 785, 1135];
      freqs.forEach((f, idx) => {
        const osc = ctx.createOscillator();
        const g = ctx.createGain();
        osc.type = "sine";
        osc.frequency.setValueAtTime(f, start);
        const amp = 0.075 / (idx + 1.1);
        g.gain.setValueAtTime(1e-3, start);
        g.gain.linearRampToValueAtTime(amp, start + 8e-3);
        g.gain.exponentialRampToValueAtTime(1e-3, start + 0.52 - idx * 0.1);
        osc.connect(g);
        g.connect(out);
        osc.start(start);
        osc.stop(start + 0.56);
      });
    }
  };

  // src/scenes/BootScene.ts
  var PRADHAN_POSES = [
    "stance",
    "guard",
    "windup",
    "swing",
    "kick",
    "block",
    "stumble",
    "hurt",
    "ko",
    "victory_body"
  ];
  var BANRAKAS_POSES = [
    "stance",
    "guard",
    "windup",
    "swing",
    "kick",
    "block",
    "tantrum",
    "hurt",
    "ko",
    "victory_body"
  ];
  var BootScene = class extends import_phaser.default.Scene {
    constructor() {
      super("BootScene");
    }
    preload() {
      const { width, height } = this.scale;
      const label = this.add.text(width / 2, height / 2 - 22, "LOADING VILLAGE PANCHAYAT...", {
        fontFamily: "ChakraPetch, sans-serif",
        fontSize: "24px",
        color: "#f4c430"
      }).setOrigin(0.5);
      const barW = Math.min(360, width * 0.65);
      const barH = 14;
      const barBg = this.add.rectangle(width / 2, height / 2 + 16, barW, barH, 3876374).setStrokeStyle(2, 16041008, 0.9);
      const barFill = this.add.rectangle(width / 2 - barW / 2 + 2, height / 2 + 16, 4, barH - 4, 16041008).setOrigin(0, 0.5);
      this.load.on("progress", (pct) => {
        barFill.width = Math.max(4, (barW - 4) * pct);
      });
      this.load.on("complete", () => {
        label.destroy();
        barBg.destroy();
        barFill.destroy();
      });
      this.load.image("bg_panchayat", "assets/backgrounds/panchayat_afternoon.png");
      this.load.image("portrait_pradhan_normal", "assets/portraits/pradhan_normal.png");
      this.load.image("portrait_pradhan_angry", "assets/portraits/pradhan_angry.png");
      this.load.image("portrait_pradhan_alt", "assets/portraits/pradhan_alt.png");
      this.load.image("portrait_banrakas_normal", "assets/portraits/banrakas_normal.png");
      this.load.image("portrait_banrakas_angry", "assets/portraits/banrakas_angry.png");
      this.load.image("portrait_banrakas_alt", "assets/portraits/banrakas_alt.png");
      for (const pose of PRADHAN_POSES) {
        this.load.image(`pradhan_${pose}`, `assets/sprites/pradhan_${pose}.png`);
      }
      for (const pose of BANRAKAS_POSES) {
        this.load.image(`banrakas_${pose}`, `assets/sprites/banrakas_${pose}.png`);
      }
      for (let i = 0; i < 7; i++) {
        this.load.image(`pradhan_walk_${i}`, `assets/sprites/pradhan_walk_${i}.png`);
        this.load.image(`banrakas_walk_${i}`, `assets/sprites/banrakas_walk_${i}.png`);
      }
      this.load.image("prop_lauki", "assets/sprites/prop_lauki.png");
      this.load.image("prop_cooker", "assets/sprites/prop_cooker.png");
      this.load.image("prop_broom", "assets/sprites/prop_broom.png");
      this.load.image("prop_bamboo", "assets/sprites/prop_bamboo.png");
    }
    create() {
      const soundBank = new SoundBank();
      this.registry.set("soundBank", soundBank);
      void soundBank.preload();
      const startFightScene = () => {
        this.scene.start("FightScene");
      };
      if (document.fonts && document.fonts.ready) {
        document.fonts.ready.then(startFightScene, startFightScene);
      } else {
        startFightScene();
      }
    }
  };

  // src/scenes/FightScene.ts
  var import_phaser3 = __toESM(require_phaser_global_shim());

  // src/data/moves.ts
  var STAGE_WIDTH = 1280;
  var STAGE_HEIGHT = 720;
  var GROUND_Y = 612;
  var STAGE_LEFT = 92;
  var STAGE_RIGHT = 1188;
  var GRAVITY = 2250;
  var FIGHTER_SPECS = {
    pradhan: {
      id: "pradhan",
      name: "PRADHAN JI",
      subtitle: "Village Sarpanch \u2022 Bamboo Stick & Lauki",
      maxHp: 1e3,
      walkSpeed: 330,
      jumpVel: -875,
      weight: 1,
      bodyWidth: 78,
      standHeight: 202,
      accentColor: 16041008,
      accentHex: "#f4c430",
      moves: {
        hit: {
          id: "hit",
          name: "Bamboo Stick Whack",
          startup: 12,
          active: 7,
          recovery: 20,
          damage: 75,
          chipDamage: 12,
          knockbackX: 260,
          knockbackY: 0,
          hitstun: 18,
          blockstun: 12,
          hitstop: 5,
          superGain: 34,
          superCost: 0,
          moveVelX: 210,
          hitbox: { offsetX: 98, offsetY: -124, w: 124, h: 66 },
          sfx: "whoosh_bamboo"
        },
        kick: {
          id: "kick",
          name: "Chappal Kick",
          startup: 11,
          active: 8,
          recovery: 19,
          damage: 90,
          chipDamage: 15,
          knockbackX: 350,
          knockbackY: -165,
          hitstun: 22,
          blockstun: 14,
          hitstop: 7,
          superGain: 38,
          superCost: 0,
          moveVelX: 160,
          hitbox: { offsetX: 92, offsetY: -96, w: 118, h: 74 },
          sfx: "whoosh_heavy"
        },
        airAttack: {
          id: "airAttack",
          name: "Flying Bamboo Swat",
          startup: 7,
          active: 12,
          recovery: 10,
          damage: 72,
          chipDamage: 10,
          knockbackX: 240,
          knockbackY: 80,
          hitstun: 18,
          blockstun: 12,
          hitstop: 5,
          superGain: 30,
          superCost: 0,
          hitbox: { offsetX: 78, offsetY: -86, w: 110, h: 76 },
          sfx: "whoosh_bamboo"
        },
        special: {
          id: "special",
          name: "LAUKI FENK",
          startup: 18,
          active: 8,
          recovery: 22,
          damage: 200,
          // 20% of 1000 maxHp
          chipDamage: 50,
          // quarter damage on block
          knockbackX: 410,
          knockbackY: -220,
          hitstun: 26,
          blockstun: 16,
          hitstop: 8,
          superGain: 0,
          superCost: 100,
          invulnFrames: 12,
          projectile: "lauki",
          sfx: "lauki_throw"
        }
      }
    },
    banrakas: {
      id: "banrakas",
      name: "BANRAKAS",
      subtitle: "Village Instigator \u2022 Broom & Cooker",
      maxHp: 1e3,
      walkSpeed: 315,
      jumpVel: -865,
      weight: 1.05,
      bodyWidth: 82,
      standHeight: 202,
      accentColor: 15235886,
      accentHex: "#f08936",
      moves: {
        hit: {
          id: "hit",
          name: "Broom Whack",
          startup: 13,
          active: 7,
          recovery: 21,
          damage: 80,
          chipDamage: 14,
          knockbackX: 280,
          knockbackY: 0,
          hitstun: 19,
          blockstun: 13,
          hitstop: 6,
          superGain: 34,
          superCost: 0,
          moveVelX: 220,
          hitbox: { offsetX: 102, offsetY: -124, w: 128, h: 66 },
          sfx: "whoosh_broom"
        },
        kick: {
          id: "kick",
          name: "Slipper Punt",
          startup: 11,
          active: 8,
          recovery: 19,
          damage: 90,
          chipDamage: 15,
          knockbackX: 355,
          knockbackY: -170,
          hitstun: 22,
          blockstun: 14,
          hitstop: 7,
          superGain: 38,
          superCost: 0,
          moveVelX: 165,
          hitbox: { offsetX: 94, offsetY: -98, w: 120, h: 76 },
          sfx: "whoosh_heavy"
        },
        airAttack: {
          id: "airAttack",
          name: "Aerial Broom Bonk",
          startup: 7,
          active: 12,
          recovery: 10,
          damage: 74,
          chipDamage: 10,
          knockbackX: 250,
          knockbackY: 85,
          hitstun: 18,
          blockstun: 12,
          hitstop: 5,
          superGain: 30,
          superCost: 0,
          hitbox: { offsetX: 80, offsetY: -86, w: 112, h: 76 },
          sfx: "whoosh_broom"
        },
        special: {
          id: "special",
          name: "COOKER TANTRUM",
          startup: 24,
          active: 8,
          recovery: 24,
          damage: 200,
          // 20% of 1000 maxHp
          chipDamage: 50,
          // quarter damage on block
          knockbackX: 380,
          knockbackY: -150,
          hitstun: 60,
          // 1 second stun!
          blockstun: 16,
          hitstop: 9,
          superGain: 0,
          superCost: 100,
          invulnFrames: 12,
          projectile: "cooker",
          sfx: "cooker_whistle"
        }
      }
    }
  };

  // src/combat/CombatEngine.ts
  function emptyInput() {
    return {
      left: false,
      right: false,
      up: false,
      block: false,
      hit: false,
      kick: false,
      special: false
    };
  }
  function rectsOverlap(a, b) {
    return a.x < b.x + b.w && a.x + a.w > b.x && a.y < b.y + b.h && a.y + a.h > b.y;
  }
  var CombatEngine = class {
    fighters;
    projectiles = [];
    afterimages = [];
    events = [];
    round = 1;
    roundPhase = "intro";
    phaseTimer = 105;
    roundTimer = 60;
    hitstopFrames = 0;
    superFlashFrames = 0;
    superFlashOwner = null;
    winnerIndex = null;
    matchWinner = null;
    score = 0;
    nextProjId = 1;
    constructor() {
      this.fighters = [
        this.createFighter(0, "pradhan", 360, 1),
        this.createFighter(1, "banrakas", 920, -1)
      ];
    }
    createFighter(index, id, x, facing) {
      const spec = FIGHTER_SPECS[id];
      return {
        index,
        id,
        name: spec.name,
        x,
        y: GROUND_Y,
        vx: 0,
        vy: 0,
        facing,
        grounded: true,
        hp: spec.maxHp,
        maxHp: spec.maxHp,
        displayHp: spec.maxHp,
        superMeter: 100,
        maxSuper: 100,
        state: "idle",
        stateFrame: 0,
        currentMove: null,
        moveHitConnected: false,
        stunFrames: 0,
        invulnFrames: 0,
        comboCount: 0,
        comboTimer: 0,
        flashFrames: 0,
        angryPortraitFrames: 0,
        roundsWon: 0,
        walkSpeed: spec.walkSpeed,
        jumpVel: spec.jumpVel,
        weight: spec.weight,
        bodyWidth: spec.bodyWidth,
        standHeight: spec.standHeight,
        prevInput: emptyInput()
      };
    }
    resetMatch() {
      this.round = 1;
      this.matchWinner = null;
      this.score = 0;
      this.fighters[0].roundsWon = 0;
      this.fighters[1].roundsWon = 0;
      this.fighters[0].superMeter = this.fighters[0].maxSuper;
      this.fighters[1].superMeter = this.fighters[1].maxSuper;
      this.startRound(1);
    }
    resetTitleDemo() {
      this.round = 1;
      this.roundPhase = "fighting";
      this.roundTimer = 60;
      this.hitstopFrames = 0;
      this.superFlashFrames = 0;
      this.projectiles = [];
      this.afterimages = [];
      this.events = [];
      this.resetFighterForRound(this.fighters[0], 400, 1);
      this.resetFighterForRound(this.fighters[1], 880, -1);
    }
    startRound(roundNum) {
      this.round = roundNum;
      this.roundPhase = "intro";
      this.phaseTimer = 105;
      this.roundTimer = 60;
      this.hitstopFrames = 0;
      this.superFlashFrames = 0;
      this.superFlashOwner = null;
      this.winnerIndex = null;
      this.projectiles = [];
      this.afterimages = [];
      this.resetFighterForRound(this.fighters[0], 360, 1);
      this.resetFighterForRound(this.fighters[1], 920, -1);
      this.events.push({ type: "round_start", label: `ROUND ${roundNum}`, sfx: "bell" });
    }
    resetFighterForRound(f, x, facing) {
      f.x = x;
      f.y = GROUND_Y;
      f.vx = 0;
      f.vy = 0;
      f.facing = facing;
      f.grounded = true;
      f.hp = f.maxHp;
      f.displayHp = f.maxHp;
      f.superMeter = f.maxSuper;
      f.state = "idle";
      f.stateFrame = 0;
      f.currentMove = null;
      f.moveHitConnected = false;
      f.stunFrames = 0;
      f.invulnFrames = 0;
      f.comboCount = 0;
      f.comboTimer = 0;
      f.flashFrames = 0;
      f.angryPortraitFrames = 0;
      f.prevInput = emptyInput();
    }
    getMoveDef(f, moveId) {
      return FIGHTER_SPECS[f.id].moves[moveId];
    }
    getPushbox(f) {
      const w = f.bodyWidth * 0.78;
      const h = f.standHeight * 0.85;
      return { x: f.x - w / 2, y: f.y - h, w, h };
    }
    getHurtbox(f) {
      if (f.state === "knockdown" || f.state === "defeat") {
        return { x: f.x - 68, y: f.y - 46, w: 136, h: 46 };
      }
      const w = f.bodyWidth;
      const h = f.standHeight;
      return {
        x: f.x - w / 2,
        y: f.y - h,
        w,
        h
      };
    }
    getActiveHitbox(f) {
      if (f.state !== "attack" || !f.currentMove) return null;
      const move = this.getMoveDef(f, f.currentMove);
      if (!move.hitbox) return null;
      if (f.stateFrame < move.startup || f.stateFrame >= move.startup + move.active) {
        return null;
      }
      const hb = move.hitbox;
      const cx = f.x + hb.offsetX * f.facing;
      return {
        x: cx - hb.w / 2,
        y: f.y + hb.offsetY - hb.h / 2,
        w: hb.w,
        h: hb.h
      };
    }
    getProjectileBox(p) {
      return {
        x: p.x - p.w / 2,
        y: p.y - p.h / 2,
        w: p.w,
        h: p.h
      };
    }
    /** Advance one deterministic 1/60s simulation tick. */
    step(inputs) {
      this.events = [];
      const dt = 1 / 60;
      for (let i = this.afterimages.length - 1; i >= 0; i--) {
        this.afterimages[i].alpha -= 0.07;
        if (this.afterimages[i].alpha <= 0) this.afterimages.splice(i, 1);
      }
      for (const f of this.fighters) {
        if (f.displayHp > f.hp) {
          f.displayHp = Math.max(f.hp, f.displayHp - 6.5);
        } else {
          f.displayHp = f.hp;
        }
        if (f.flashFrames > 0) f.flashFrames--;
        if (f.angryPortraitFrames > 0) f.angryPortraitFrames--;
      }
      if (this.superFlashFrames > 0) {
        this.superFlashFrames--;
        return this.events;
      }
      if (this.hitstopFrames > 0) {
        this.hitstopFrames--;
        return this.events;
      }
      if (this.roundPhase === "intro") {
        this.phaseTimer--;
        if (this.phaseTimer === 32) {
          this.events.push({ type: "fight_go", label: "FIGHT!", sfx: "bell" });
        }
        if (this.phaseTimer <= 0) {
          this.roundPhase = "fighting";
        }
        this.updateFighterIdleOnly(this.fighters[0]);
        this.updateFighterIdleOnly(this.fighters[1]);
        return this.events;
      }
      if (this.roundPhase === "ko") {
        this.phaseTimer--;
        if (this.phaseTimer % 2 === 0) {
          this.integratePhysics(this.fighters[0], dt);
          this.integratePhysics(this.fighters[1], dt);
        }
        if (this.phaseTimer <= 0) {
          this.finishRound();
        }
        return this.events;
      }
      if (this.roundPhase === "round_over") {
        this.phaseTimer--;
        this.updateFighterIdleOnly(this.fighters[0]);
        this.updateFighterIdleOnly(this.fighters[1]);
        if (this.phaseTimer <= 0) {
          this.startRound(this.round + 1);
        }
        return this.events;
      }
      if (this.roundPhase === "match_over") {
        this.updateFighterIdleOnly(this.fighters[0]);
        this.updateFighterIdleOnly(this.fighters[1]);
        return this.events;
      }
      this.roundTimer = Math.max(0, this.roundTimer - dt);
      if (this.roundTimer <= 0) {
        this.triggerTimeOver();
        return this.events;
      }
      const passiveSuperPerTick = 16 * dt;
      for (const f of this.fighters) {
        if (f.superMeter < f.maxSuper) {
          f.superMeter = Math.min(f.maxSuper, f.superMeter + passiveSuperPerTick);
        }
      }
      this.updateFighter(this.fighters[0], this.fighters[1], inputs[0], dt);
      this.updateFighter(this.fighters[1], this.fighters[0], inputs[1], dt);
      this.resolvePushboxes();
      this.updateFacing();
      this.updateProjectiles(dt);
      this.checkMeleeHit(this.fighters[0], this.fighters[1], inputs[1]);
      this.checkMeleeHit(this.fighters[1], this.fighters[0], inputs[0]);
      this.checkProjectileHits(inputs);
      this.fighters[0].prevInput = { ...inputs[0] };
      this.fighters[1].prevInput = { ...inputs[1] };
      if (this.fighters[0].hp <= 0 || this.fighters[1].hp <= 0) {
        this.triggerKO();
      }
      return this.events;
    }
    updateFighterIdleOnly(f) {
      f.stateFrame++;
      this.integratePhysics(f, 1 / 60);
    }
    updateFacing() {
      const f0 = this.fighters[0];
      const f1 = this.fighters[1];
      const canTurn = (f) => f.grounded && (f.state === "idle" || f.state === "walk" || f.state === "block");
      if (Math.abs(f0.x - f1.x) > 8) {
        if (canTurn(f0)) f0.facing = f1.x >= f0.x ? 1 : -1;
        if (canTurn(f1)) f1.facing = f0.x >= f1.x ? 1 : -1;
      }
    }
    isPressed(cur, prev, key) {
      return cur[key] && !prev[key];
    }
    isHoldingBack(f, inp) {
      return f.facing === 1 && inp.left || f.facing === -1 && inp.right;
    }
    updateFighter(f, opp, inp, dt) {
      f.stateFrame++;
      if (f.invulnFrames > 0) f.invulnFrames--;
      if (f.comboTimer > 0) {
        f.comboTimer--;
        if (f.comboTimer === 0) f.comboCount = 0;
      }
      if (f.state === "hitstun" || f.state === "blockstun" || f.state === "stunned") {
        f.stunFrames--;
        if (f.grounded) f.vx *= 0.84;
        this.integratePhysics(f, dt);
        if (f.stunFrames <= 0) {
          f.state = f.grounded ? "idle" : "jump";
          f.stateFrame = 0;
        }
        return;
      }
      if (f.state === "knockdown") {
        if (f.grounded) f.vx *= 0.82;
        this.integratePhysics(f, dt);
        if (f.grounded && f.stateFrame > 38) {
          f.state = "wakeup";
          f.stateFrame = 0;
          f.invulnFrames = 16;
        }
        return;
      }
      if (f.state === "wakeup") {
        f.vx *= 0.75;
        this.integratePhysics(f, dt);
        if (f.stateFrame >= 16) {
          f.state = "idle";
          f.stateFrame = 0;
        }
        return;
      }
      if (f.state === "attack" && f.currentMove) {
        const move = this.getMoveDef(f, f.currentMove);
        const totalFrames = move.startup + move.active + move.recovery;
        if (move.moveVelX && f.stateFrame >= move.startup && f.stateFrame < move.startup + move.active) {
          f.vx = move.moveVelX * f.facing;
        } else if (f.grounded) {
          f.vx *= 0.8;
        }
        if (f.stateFrame === move.startup) {
          if (move.projectile) {
            this.spawnProjectile(f, move);
          }
        }
        if (f.stateFrame === move.startup + move.active && !f.moveHitConnected && (f.currentMove === "hit" || f.currentMove === "kick") && f.grounded) {
          f.vx = 185 * f.facing;
          this.events.push({
            type: "stumble",
            x: f.x,
            y: GROUND_Y,
            sfx: "stumble"
          });
        }
        this.integratePhysics(f, dt);
        if (f.currentMove === "airAttack" && f.grounded) {
          f.state = "idle";
          f.currentMove = null;
          f.stateFrame = 0;
          f.vx *= 0.4;
          return;
        }
        if (f.stateFrame >= totalFrames) {
          f.state = f.grounded ? "idle" : "jump";
          f.currentMove = null;
          f.stateFrame = 0;
        }
        return;
      }
      const triggeredMove = this.checkMoveTrigger(f, inp);
      if (triggeredMove) {
        this.startMove(f, triggeredMove);
        this.integratePhysics(f, dt);
        return;
      }
      if (!f.grounded) {
        this.integratePhysics(f, dt);
        return;
      }
      if (inp.block) {
        f.state = "block";
        f.vx *= 0.7;
        this.integratePhysics(f, dt);
        return;
      }
      if (inp.up) {
        f.grounded = false;
        f.vy = f.jumpVel;
        if (inp.left && !inp.right) f.vx = -f.walkSpeed * 0.95;
        else if (inp.right && !inp.left) f.vx = f.walkSpeed * 0.95;
        else f.vx = 0;
        f.state = "jump";
        f.stateFrame = 0;
        this.events.push({ type: "jump", x: f.x, y: GROUND_Y, sfx: "jump" });
        this.integratePhysics(f, dt);
        return;
      }
      const dir = (inp.right ? 1 : 0) - (inp.left ? 1 : 0);
      if (dir !== 0) {
        const oppThreat = opp.state === "attack" && Math.abs(opp.x - f.x) < 320 || this.projectiles.some((p) => p.ownerIndex !== f.index);
        if (this.isHoldingBack(f, inp) && oppThreat) {
          f.state = "block";
          f.vx = dir * f.walkSpeed * 0.25;
        } else {
          f.state = "walk";
          const wobble = 0.93 + 0.14 * Math.abs(Math.sin(f.stateFrame * 0.22));
          f.vx = dir * f.walkSpeed * wobble * (dir === f.facing ? 1 : 0.84);
          if (f.stateFrame % 16 === 0) {
            this.events.push({ type: "walk_dust", x: f.x - dir * 18, y: GROUND_Y });
          }
        }
      } else {
        f.state = "idle";
        f.vx *= 0.65;
        if (Math.abs(f.vx) < 8) f.vx = 0;
      }
      this.integratePhysics(f, dt);
    }
    checkMoveTrigger(f, inp) {
      const prev = f.prevInput;
      if (f.grounded && this.isPressed(inp, prev, "special") && f.superMeter >= f.maxSuper) {
        return "special";
      }
      if (!f.grounded) {
        if (this.isPressed(inp, prev, "hit") || this.isPressed(inp, prev, "kick")) {
          return "airAttack";
        }
        return null;
      }
      if (this.isPressed(inp, prev, "kick")) return "kick";
      if (this.isPressed(inp, prev, "hit")) return "hit";
      return null;
    }
    startMove(f, moveId) {
      const move = this.getMoveDef(f, moveId);
      f.state = "attack";
      f.currentMove = moveId;
      f.stateFrame = 0;
      f.moveHitConnected = false;
      if (move.invulnFrames) f.invulnFrames = move.invulnFrames;
      if (move.superCost > 0) {
        f.superMeter = Math.max(0, f.superMeter - move.superCost);
        this.superFlashFrames = 22;
        this.superFlashOwner = f.index;
        this.events.push({
          type: "panchayat_door",
          sfx: "door_creak"
        });
        this.events.push({
          type: "super_flash",
          x: f.x,
          y: f.y - 120,
          attackerIndex: f.index,
          label: move.name,
          sfx: "super",
          shake: 8
        });
      } else {
        this.events.push({
          type: "whiff",
          x: f.x + 50 * f.facing,
          y: f.y - 110,
          sfx: move.sfx
        });
      }
    }
    spawnProjectile(f, move) {
      if (!move.projectile) return;
      if (move.projectile === "lauki") {
        this.events.push({ type: "whiff", sfx: "lauki_throw" });
        this.projectiles.push({
          id: this.nextProjId++,
          ownerIndex: f.index,
          kind: "lauki",
          x: f.x + 48 * f.facing,
          y: f.y - 165,
          vx: 585 * f.facing,
          vy: -430,
          gravity: 1120,
          rotation: 0,
          rotSpeed: 0.22 * f.facing,
          facing: f.facing,
          w: 58,
          h: 58,
          damage: move.damage,
          chipDamage: move.chipDamage,
          knockbackX: move.knockbackX,
          knockbackY: move.knockbackY,
          hitstun: move.hitstun,
          blockstun: move.blockstun,
          hitstop: move.hitstop,
          stunOnHit: 0,
          life: 140,
          maxLife: 140,
          age: 0,
          hasHit: false
        });
      } else if (move.projectile === "cooker") {
        this.events.push({ type: "cooker_whistle", x: f.x + 56 * f.facing, y: f.y - 135, sfx: "cooker_whistle" });
        this.projectiles.push({
          id: this.nextProjId++,
          ownerIndex: f.index,
          kind: "cooker",
          x: f.x + 56 * f.facing,
          y: f.y - 135,
          vx: 620 * f.facing,
          vy: -175,
          gravity: 430,
          rotation: 0,
          rotSpeed: 0.14 * f.facing,
          facing: f.facing,
          w: 64,
          h: 54,
          damage: move.damage,
          chipDamage: move.chipDamage,
          knockbackX: move.knockbackX,
          knockbackY: move.knockbackY,
          hitstun: move.hitstun,
          blockstun: move.blockstun,
          hitstop: move.hitstop,
          stunOnHit: 60,
          // 1 full second stun!
          life: 140,
          maxLife: 140,
          age: 0,
          hasHit: false
        });
      }
    }
    updateProjectiles(dt) {
      for (let i = this.projectiles.length - 1; i >= 0; i--) {
        const p = this.projectiles[i];
        p.age++;
        p.life--;
        p.vy += p.gravity * dt;
        p.x += p.vx * dt;
        p.y += p.vy * dt;
        p.rotation += p.rotSpeed;
        if (p.kind === "cooker" && p.age % 16 === 0) {
          this.events.push({
            type: "cooker_whistle",
            x: p.x,
            y: p.y - 20,
            sfx: "cooker_whistle"
          });
        }
        if (p.y >= GROUND_Y - 14) {
          if (p.kind === "lauki") {
            this.events.push({
              type: "lauki_splat",
              x: p.x,
              y: GROUND_Y - 12,
              sfx: "lauki_splat",
              shake: 5
            });
          } else {
            this.events.push({
              type: "cooker_burst",
              x: p.x,
              y: GROUND_Y - 18,
              sfx: "steam_burst",
              shake: 9
            });
          }
          this.projectiles.splice(i, 1);
          continue;
        }
        if (p.life <= 0 || p.x < STAGE_LEFT - 120 || p.x > STAGE_RIGHT + 120) {
          this.projectiles.splice(i, 1);
        }
      }
    }
    integratePhysics(f, dt) {
      const wasGrounded = f.grounded;
      f.x += f.vx * dt;
      if (!f.grounded) {
        f.vy += GRAVITY * dt;
        f.y += f.vy * dt;
        if (f.y >= GROUND_Y) {
          f.y = GROUND_Y;
          f.vy = 0;
          f.grounded = true;
          if (!wasGrounded) {
            this.events.push({ type: "land", x: f.x, y: GROUND_Y, sfx: "land" });
            if (f.state === "jump") {
              f.state = "idle";
              f.stateFrame = 0;
              f.vx *= 0.35;
            }
          }
        }
      }
      if (f.x < STAGE_LEFT) {
        f.x = STAGE_LEFT;
        if (f.vx < 0) f.vx = 0;
      } else if (f.x > STAGE_RIGHT) {
        f.x = STAGE_RIGHT;
        if (f.vx > 0) f.vx = 0;
      }
    }
    resolvePushboxes() {
      const f0 = this.fighters[0];
      const f1 = this.fighters[1];
      const b0 = this.getPushbox(f0);
      const b1 = this.getPushbox(f1);
      if (!rectsOverlap(b0, b1)) return;
      const overlapX = Math.min(b0.x + b0.w, b1.x + b1.w) - Math.max(b0.x, b1.x);
      if (overlapX <= 0) return;
      const push = overlapX * 0.52;
      if (f0.x <= f1.x) {
        f0.x = Math.max(STAGE_LEFT, f0.x - push);
        f1.x = Math.min(STAGE_RIGHT, f1.x + push);
      } else {
        f0.x = Math.min(STAGE_RIGHT, f0.x + push);
        f1.x = Math.max(STAGE_LEFT, f1.x - push);
      }
    }
    canBlockAttack(defender, defInput) {
      if (!defender.grounded) return false;
      if (defender.state === "attack" || defender.state === "hitstun" || defender.state === "stunned" || defender.state === "knockdown" || defender.state === "wakeup") {
        return false;
      }
      return defInput.block || this.isHoldingBack(defender, defInput);
    }
    checkMeleeHit(attacker, defender, defInput) {
      if (attacker.moveHitConnected) return;
      if (defender.invulnFrames > 0 || defender.state === "knockdown") return;
      const hitbox = this.getActiveHitbox(attacker);
      if (!hitbox) return;
      const hurtbox = this.getHurtbox(defender);
      if (!rectsOverlap(hitbox, hurtbox)) return;
      attacker.moveHitConnected = true;
      const move = this.getMoveDef(attacker, attacker.currentMove);
      const contactX = (Math.max(hitbox.x, hurtbox.x) + Math.min(hitbox.x + hitbox.w, hurtbox.x + hurtbox.w)) / 2;
      const contactY = (Math.max(hitbox.y, hurtbox.y) + Math.min(hitbox.y + hitbox.h, hurtbox.y + hurtbox.h)) / 2;
      this.applyImpact(attacker, defender, defInput, {
        damage: move.damage,
        chipDamage: move.chipDamage,
        knockbackX: move.knockbackX,
        knockbackY: move.knockbackY,
        hitstun: move.hitstun,
        blockstun: move.blockstun,
        hitstop: move.hitstop,
        superGain: move.superGain,
        knockdown: !!move.knockdown,
        heavy: move.damage >= 85,
        contactX,
        contactY,
        dir: attacker.facing,
        projectileKind: null,
        stunOnHit: 0
      });
    }
    checkProjectileHits(inputs) {
      for (let i = this.projectiles.length - 1; i >= 0; i--) {
        const p = this.projectiles[i];
        if (p.hasHit) continue;
        const attacker = this.fighters[p.ownerIndex];
        const defIdx = 1 - p.ownerIndex;
        const defender = this.fighters[defIdx];
        if (defender.invulnFrames > 0 || defender.state === "knockdown") continue;
        const pBox = this.getProjectileBox(p);
        const hurtbox = this.getHurtbox(defender);
        if (!rectsOverlap(pBox, hurtbox)) continue;
        p.hasHit = true;
        const contactX = p.x;
        const contactY = Math.min(p.y, defender.y - 80);
        if (p.kind === "lauki") {
          this.events.push({
            type: "lauki_splat",
            x: contactX,
            y: contactY,
            sfx: "lauki_splat",
            shake: 10
          });
        } else {
          this.events.push({
            type: "cooker_burst",
            x: contactX,
            y: contactY,
            sfx: "steam_burst",
            shake: 12
          });
        }
        this.applyImpact(attacker, defender, inputs[defIdx], {
          damage: p.damage,
          chipDamage: p.chipDamage,
          knockbackX: p.knockbackX,
          knockbackY: p.knockbackY,
          hitstun: p.hitstun,
          blockstun: p.blockstun,
          hitstop: p.hitstop,
          superGain: 0,
          knockdown: false,
          heavy: true,
          contactX,
          contactY,
          dir: p.facing,
          projectileKind: p.kind,
          stunOnHit: p.stunOnHit
        });
        this.projectiles.splice(i, 1);
      }
    }
    applyImpact(attacker, defender, defInput, hit) {
      if (this.canBlockAttack(defender, defInput)) {
        defender.hp = Math.max(1, defender.hp - hit.chipDamage);
        defender.state = "blockstun";
        defender.stateFrame = 0;
        defender.stunFrames = hit.blockstun;
        defender.vx = hit.knockbackX * 0.52 * hit.dir / defender.weight;
        defender.superMeter = Math.min(defender.maxSuper, defender.superMeter + 18);
        attacker.superMeter = Math.min(
          attacker.maxSuper,
          attacker.superMeter + Math.round(hit.superGain * 0.65)
        );
        this.hitstopFrames = Math.max(3, Math.floor(hit.hitstop * 0.65));
        if (defender.x <= STAGE_LEFT + 14 || defender.x >= STAGE_RIGHT - 14) {
          attacker.vx = -hit.knockbackX * 0.45 * hit.dir;
        }
        this.events.push({
          type: "block",
          x: hit.contactX,
          y: hit.contactY,
          defenderIndex: defender.index,
          label: "BLOCK!",
          sfx: "block",
          shake: 3
        });
        return;
      }
      const comboScale = hit.projectileKind ? 1 : Math.max(0.65, 1 - attacker.comboCount * 0.08);
      const finalDamage = Math.round(hit.damage * comboScale);
      defender.hp = Math.max(0, defender.hp - finalDamage);
      defender.flashFrames = 8;
      defender.angryPortraitFrames = 48;
      defender.currentMove = null;
      attacker.comboCount++;
      attacker.comboTimer = 54;
      if (attacker.index === 0) {
        this.score += finalDamage * attacker.comboCount;
      }
      if (hit.superGain > 0) {
        attacker.superMeter = Math.min(attacker.maxSuper, attacker.superMeter + hit.superGain);
        defender.superMeter = Math.min(
          defender.maxSuper,
          defender.superMeter + Math.round(hit.superGain * 0.9)
        );
      } else {
        defender.superMeter = Math.min(defender.maxSuper, defender.superMeter + 36);
      }
      this.hitstopFrames = hit.hitstop;
      if (hit.knockdown || defender.hp <= 0) {
        defender.state = "knockdown";
        defender.stateFrame = 0;
        defender.vx = hit.knockbackX * hit.dir / defender.weight;
        defender.vy = Math.min(-230, hit.knockbackY);
        defender.grounded = false;
      } else if (hit.stunOnHit > 0) {
        defender.state = "stunned";
        defender.stateFrame = 0;
        defender.stunFrames = hit.stunOnHit;
        defender.vx = hit.knockbackX * 0.7 * hit.dir / defender.weight;
      } else {
        defender.state = "hitstun";
        defender.stateFrame = 0;
        defender.stunFrames = hit.hitstun;
        defender.vx = hit.knockbackX * hit.dir / defender.weight;
        if (hit.knockbackY < -60) {
          defender.vy = hit.knockbackY;
          defender.grounded = false;
        }
      }
      if (defender.x <= STAGE_LEFT + 16 || defender.x >= STAGE_RIGHT - 16) {
        attacker.vx = -hit.knockbackX * 0.35 * hit.dir;
      }
      if (hit.projectileKind === "cooker" && defender.id === "pradhan") {
        this.events.push({
          type: "speech_bubble",
          speakerIndex: defender.index,
          voiceKey: "sasur"
        });
      } else if (hit.projectileKind === "lauki" && defender.id === "banrakas") {
        this.events.push({
          type: "speech_bubble",
          speakerIndex: defender.index,
          voiceKey: "dekh_hit"
        });
      }
      this.events.push({
        type: "hit",
        x: hit.contactX,
        y: hit.contactY,
        heavy: hit.heavy,
        attackerIndex: attacker.index,
        defenderIndex: defender.index,
        damage: finalDamage,
        label: hit.projectileKind === "lauki" ? "SPLAT!" : hit.projectileKind === "cooker" ? "STUNNED!" : hit.heavy ? "DHADHAM!" : "THWACK!",
        sfx: hit.projectileKind ? void 0 : hit.heavy ? "hit_heavy" : "hit_light",
        shake: hit.heavy ? 10 : 5
      });
    }
    triggerKO() {
      this.roundPhase = "ko";
      this.phaseTimer = 95;
      this.hitstopFrames = 14;
      const p0Dead = this.fighters[0].hp <= 0;
      const p1Dead = this.fighters[1].hp <= 0;
      if (p0Dead && p1Dead) {
        this.winnerIndex = -1;
        this.events.push({ type: "ko", label: "DOUBLE K.O.!", sfx: "ko", shake: 15 });
      } else if (p1Dead) {
        this.winnerIndex = 0;
        this.score += 1e3;
        this.events.push({ type: "ko", label: "K.O.!", sfx: "ko", shake: 15 });
      } else {
        this.winnerIndex = 1;
        this.events.push({ type: "ko", label: "K.O.!", sfx: "ko", shake: 15 });
      }
    }
    triggerTimeOver() {
      this.roundPhase = "ko";
      this.phaseTimer = 90;
      const pct0 = this.fighters[0].hp / this.fighters[0].maxHp;
      const pct1 = this.fighters[1].hp / this.fighters[1].maxHp;
      if (Math.abs(pct0 - pct1) < 1e-3) {
        this.winnerIndex = -1;
      } else {
        this.winnerIndex = pct0 > pct1 ? 0 : 1;
      }
      this.events.push({ type: "time_over", label: "TIME OVER!", sfx: "bell", shake: 6 });
    }
    finishRound() {
      if (this.winnerIndex === 0) {
        this.fighters[0].roundsWon++;
        this.fighters[0].state = "victory";
        this.fighters[1].state = "defeat";
      } else if (this.winnerIndex === 1) {
        this.fighters[1].roundsWon++;
        this.fighters[1].state = "victory";
        this.fighters[0].state = "defeat";
      } else {
        if (this.fighters[0].roundsWon < 1) this.fighters[0].roundsWon++;
        if (this.fighters[1].roundsWon < 1) this.fighters[1].roundsWon++;
      }
      if (this.fighters[0].roundsWon >= 2 || this.fighters[1].roundsWon >= 2) {
        this.roundPhase = "match_over";
        this.matchWinner = this.fighters[0].roundsWon >= 2 ? this.fighters[0].name : this.fighters[1].name;
        this.events.push({
          type: "match_over",
          label: `${this.matchWinner} WINS!`,
          sfx: "bell"
        });
      } else {
        this.roundPhase = "round_over";
        this.phaseTimer = 95;
      }
    }
  };

  // src/ai/FighterAI.ts
  var FighterAI = class {
    decisionTimer = 0;
    holdAction = "idle";
    reactionCooldown = 0;
    reset() {
      this.decisionTimer = 10;
      this.holdAction = "idle";
      this.reactionCooldown = 0;
    }
    decide(me, opp, projectiles) {
      const inp = emptyInput();
      const dx = opp.x - me.x;
      const dist = Math.abs(dx);
      const towardLeft = dx < 0;
      if (this.reactionCooldown > 0) this.reactionCooldown--;
      const threatProj = projectiles.find(
        (p) => p.ownerIndex !== me.index && Math.abs(p.x - me.x) < 280 && Math.sign(p.vx) === Math.sign(me.x - p.x)
      );
      if (threatProj && me.grounded && this.reactionCooldown === 0) {
        const r = Math.random();
        if (r < 0.42) {
          inp.up = true;
          if (towardLeft) inp.left = true;
          else inp.right = true;
          this.reactionCooldown = 28;
          return inp;
        } else if (r < 0.78) {
          inp.block = true;
          this.holdAction = "block";
          this.decisionTimer = 18;
          this.reactionCooldown = 20;
          return inp;
        }
      }
      if (opp.state === "attack" && dist < 200 && me.grounded && this.reactionCooldown === 0) {
        if (Math.random() < 0.45) {
          inp.block = true;
          this.holdAction = "block";
          this.decisionTimer = 16;
          this.reactionCooldown = 24;
          return inp;
        }
      }
      this.decisionTimer--;
      if (this.decisionTimer <= 0) {
        this.decisionTimer = 14 + Math.floor(Math.random() * 18);
        if (me.superMeter >= me.maxSuper && dist > 150 && dist < 680 && me.grounded && Math.random() < 0.58) {
          inp.special = true;
          return inp;
        }
        if (dist < 165) {
          const r = Math.random();
          if (r < 0.42) {
            inp.hit = true;
          } else if (r < 0.74) {
            inp.kick = true;
          } else if (r < 0.88) {
            this.holdAction = "block";
          } else {
            this.holdAction = "retreat";
          }
        } else if (dist < 340) {
          const r = Math.random();
          if (r < 0.56) {
            this.holdAction = "approach";
          } else if (r < 0.72) {
            inp.hit = true;
          } else if (r < 0.86) {
            inp.up = true;
            if (towardLeft) inp.left = true;
            else inp.right = true;
          } else {
            this.holdAction = "retreat";
          }
        } else {
          const r = Math.random();
          if (r < 0.78) {
            this.holdAction = "approach";
          } else {
            this.holdAction = "idle";
          }
        }
      }
      if (!me.grounded && dist < 175 && me.vy > -120 && Math.random() < 0.22) {
        inp.hit = true;
      }
      if (this.holdAction === "approach") {
        if (towardLeft) inp.left = true;
        else inp.right = true;
      } else if (this.holdAction === "retreat") {
        if (towardLeft) inp.right = true;
        else inp.left = true;
      } else if (this.holdAction === "block") {
        inp.block = true;
      }
      return inp;
    }
  };

  // src/fighters/FighterRig.ts
  var import_phaser2 = __toESM(require_phaser_global_shim());
  var POSE_ORIGIN_X = 0.5;
  var POSE_ORIGIN_Y = 496 / 512;
  var FighterRig = class {
    scene;
    underGfx;
    overGfx;
    tracks;
    constructor(scene, parentContainer, depth = 20) {
      this.scene = scene;
      this.underGfx = scene.add.graphics().setDepth(depth - 1);
      this.overGfx = scene.add.graphics().setDepth(depth + 3);
      parentContainer.add(this.underGfx);
      const makeTrack = (prefix, weaponKey, specialPropKey, x) => {
        const spr = scene.add.image(x, GROUND_Y, `${prefix}_walk_0`).setOrigin(POSE_ORIGIN_X, POSE_ORIGIN_Y).setDepth(depth);
        const weapon = scene.add.image(x, GROUND_Y - 120, weaponKey).setOrigin(0.15, 0.5).setDepth(depth + 1).setVisible(false);
        const specProp = scene.add.image(x, GROUND_Y - 170, specialPropKey).setOrigin(0.5, 0.5).setDepth(depth + 2).setVisible(false);
        const victoryHeadKey = prefix === "pradhan" ? "portrait_pradhan_normal" : "portrait_banrakas_alt";
        const victoryHead = scene.add.image(x, GROUND_Y - 196, victoryHeadKey).setOrigin(0.5, 0.8).setDepth(depth + 2).setVisible(false);
        parentContainer.add([spr, weapon, specProp, victoryHead]);
        return {
          sprite: spr,
          weaponSprite: weapon,
          specialProp: specProp,
          victoryHead,
          activeKey: `${prefix}_walk_0`
        };
      };
      this.tracks = [
        makeTrack("pradhan", "prop_bamboo", "prop_lauki", 360),
        makeTrack("banrakas", "prop_broom", "prop_cooker", 920)
      ];
      parentContainer.add(this.overGfx);
    }
    destroy() {
      this.underGfx.destroy();
      this.overGfx.destroy();
      for (const t of this.tracks) {
        t.sprite.destroy();
        t.weaponSprite.destroy();
        t.specialProp.destroy();
        t.victoryHead.destroy();
      }
    }
    setPose(track, texKey) {
      if (track.activeKey !== texKey && this.scene.textures.exists(texKey)) {
        track.sprite.setTexture(texKey);
        track.activeKey = texKey;
      }
    }
    render(fighters, _afterimages, time, hitstopFrames) {
      this.underGfx.clear();
      this.overGfx.clear();
      for (let i = 0; i < 2; i++) {
        this.updateFighterVisual(fighters[i], this.tracks[i], time, hitstopFrames);
      }
    }
    updateFighterVisual(f, track, time, hitstopFrames) {
      const spr = track.sprite;
      const weapon = track.weaponSprite;
      const specProp = track.specialProp;
      const victoryHead = track.victoryHead;
      const p = f.id;
      const dir = f.facing;
      weapon.setVisible(false);
      specProp.setVisible(false);
      victoryHead.setVisible(false);
      const groundDist = Math.max(0, GROUND_Y - f.y);
      const shadowScale = Math.max(0.42, 1 - groundDist / 380);
      this.underGfx.fillStyle(3810320, 0.34 * shadowScale);
      this.underGfx.fillEllipse(
        f.x,
        GROUND_Y - 2,
        148 * shadowScale,
        20 * shadowScale
      );
      let offsetX = 0;
      let offsetY = 0;
      let scaleX = 1;
      let scaleY = 1;
      let angleDeg = 0;
      if (f.state === "idle") {
        this.setPose(track, `${p}_walk_0`);
        const breath = Math.sin(time * 55e-4 + f.index * 1.4);
        scaleY = 1 + breath * 0.024;
        scaleX = 1 - breath * 0.014;
        offsetY = -Math.max(0, breath) * 2.2;
      } else if (f.state === "victory") {
        this.setPose(track, `${p}_victory_body`);
        const bounce = Math.abs(Math.sin(time * 9e-3));
        offsetY = -bounce * 12;
        scaleY = 1 + bounce * 0.03;
        const glow = 0.25 + 0.14 * Math.sin(time * 0.01);
        this.underGfx.fillStyle(FIGHTER_SPECS[f.id].accentColor, glow);
        this.underGfx.fillEllipse(f.x, GROUND_Y + 2, 175, 32);
        const wobAngle = Math.sin(time * 0.014) * 16;
        const squash = Math.sin(time * 0.022) * 0.1;
        const headSize = 76;
        const neckX = f.x + offsetX + (p === "pradhan" ? 11 : 6) * dir;
        const neckY = f.y + offsetY - (p === "pradhan" ? 192 : 190) * scaleY;
        victoryHead.setVisible(true).setPosition(neckX, neckY).setFlipX(dir === -1).setDisplaySize(headSize * (1 + squash), headSize * (1 - squash)).setAngle(wobAngle);
      } else if (f.state === "walk") {
        const walkingBackward = f.vx * dir < -5;
        const rawIdx = Math.floor(f.stateFrame / 5) % 6;
        const frameIdx = walkingBackward ? 6 - rawIdx : rawIdx + 1;
        this.setPose(track, `${p}_walk_${frameIdx}`);
        const phase = f.stateFrame / 5 * (Math.PI / 3);
        const stepBob = Math.abs(Math.sin(phase));
        const comicSway = Math.sin(phase);
        offsetY = -stepBob * 5.5;
        angleDeg = comicSway * 2.8 + (walkingBackward ? -1.5 : 1.5) * dir;
        scaleX = 1 + (1 - stepBob) * 0.02;
        scaleY = 1 - (1 - stepBob) * 0.02;
      } else if (f.state === "jump") {
        this.setPose(track, `${p}_kick`);
        angleDeg = (f.vy < 0 ? -7 : 8) * dir;
        scaleY = f.vy < 0 ? 1.04 : 0.96;
      } else if (f.state === "block" || f.state === "blockstun") {
        this.setPose(track, `${p}_block`);
        if (f.state === "blockstun") {
          offsetX = -9 * dir + (f.stateFrame % 2 === 0 ? 3 : -3);
          angleDeg = -7 * dir;
          scaleX = 0.95;
          scaleY = 1.04;
        }
      } else if (f.state === "hitstun" || f.state === "stunned") {
        this.setPose(track, `${p}_hurt`);
        const flail = Math.sin(time * 0.045) * 6;
        angleDeg = -13 * dir + flail;
        offsetX = -10 * dir + (hitstopFrames > 0 ? hitstopFrames % 2 === 0 ? 5 : -5 : 0);
        offsetY = -Math.abs(Math.sin(time * 0.035)) * 5;
        if (f.state === "stunned") {
          this.drawDizzyStars(f.x, f.y - 216, time);
        }
      } else if (f.state === "knockdown" || f.state === "defeat") {
        this.setPose(track, `${p}_ko`);
        if (!f.grounded) {
          angleDeg = -18 * dir;
        }
      } else if (f.state === "wakeup") {
        this.setPose(track, `${p}_walk_0`);
        const prog = Math.min(1, f.stateFrame / 16);
        scaleY = 0.72 + 0.28 * prog;
        angleDeg = (1 - prog) * -14 * dir;
      } else if (f.state === "attack" && f.currentMove) {
        const move = FIGHTER_SPECS[f.id].moves[f.currentMove];
        const sf = f.stateFrame;
        if (f.currentMove === "hit" || f.currentMove === "airAttack") {
          weapon.setVisible(true).setFlipX(dir === -1);
          if (p === "pradhan") {
            weapon.setScale(0.62, 0.42);
          } else {
            weapon.setScale(0.56, 0.56);
          }
          if (sf < move.startup) {
            const prog = sf / Math.max(1, move.startup);
            this.setPose(track, `${p}_windup`);
            const shake = Math.sin(sf * 1.9) * 2.5;
            offsetX = -dir * 16 * prog + shake;
            angleDeg = -dir * 10 * prog;
            scaleX = 1 - 0.05 * prog;
            scaleY = 1 + 0.05 * prog;
            const handX = p === "pradhan" ? f.x + offsetX - dir * 20 : f.x + offsetX - dir * 26;
            const handY = p === "pradhan" ? f.y - 194 : f.y - 170;
            const windAng = p === "pradhan" ? -115 - prog * 22 : -26 - prog * 18;
            weapon.setPosition(handX, handY).setOrigin(dir === 1 ? 0.14 : 0.86, 0.5).setAngle(dir === 1 ? windAng : -windAng);
          } else if (sf < move.startup + move.active) {
            const prog = (sf - move.startup) / Math.max(1, move.active);
            this.setPose(track, `${p}_swing`);
            offsetX = dir * (24 + prog * 8);
            angleDeg = dir * (8 + prog * 8);
            scaleX = 1.07;
            scaleY = 0.94;
            const handX = p === "pradhan" ? f.x + offsetX + dir * 28 : f.x + offsetX + dir * 32;
            const handY = p === "pradhan" ? f.y - 158 + prog * 14 : f.y - 148 + prog * 14;
            const swingAng = p === "pradhan" ? -40 + prog * 92 : -28 + prog * 52;
            weapon.setPosition(handX, handY).setOrigin(dir === 1 ? 0.14 : 0.86, 0.5).setAngle(dir === 1 ? swingAng : -swingAng);
            this.drawWeaponSmear(f, 1 - prog * 0.5);
          } else {
            const prog = (sf - move.startup - move.active) / Math.max(1, move.recovery);
            if (!f.moveHitConnected) {
              this.setPose(track, p === "pradhan" ? "pradhan_stumble" : "banrakas_swing");
              const wobble = Math.sin(prog * Math.PI * 3) * 8;
              offsetX = dir * (26 * (1 - prog * 0.5));
              angleDeg = dir * (16 * (1 - prog * 0.4)) + wobble;
              offsetY = Math.abs(Math.sin(prog * Math.PI * 2)) * -7;
            } else {
              this.setPose(track, `${p}_swing`);
              offsetX = dir * 16 * (1 - prog);
              angleDeg = dir * 8 * (1 - prog);
            }
            const handX = p === "pradhan" ? f.x + offsetX + dir * 34 : f.x + offsetX + dir * 34;
            const handY = p === "pradhan" ? f.y - 150 : f.y - 138;
            const droopAng = 22 - prog * 12;
            weapon.setPosition(handX, handY).setOrigin(dir === 1 ? 0.14 : 0.86, 0.5).setAngle(dir === 1 ? droopAng : -droopAng);
          }
        } else if (f.currentMove === "kick") {
          if (sf < move.startup) {
            const prog = sf / Math.max(1, move.startup);
            this.setPose(track, `${p}_windup`);
            offsetX = -dir * 12 * prog;
            angleDeg = -dir * 8 * prog;
            scaleY = 0.94;
          } else if (sf < move.startup + move.active) {
            const prog = (sf - move.startup) / Math.max(1, move.active);
            this.setPose(track, `${p}_kick`);
            offsetX = dir * 22;
            angleDeg = -dir * 6;
            scaleX = 1.05;
            this.drawWeaponSmear(f, 1 - prog * 0.5);
          } else {
            const prog = (sf - move.startup - move.active) / Math.max(1, move.recovery);
            if (!f.moveHitConnected) {
              this.setPose(track, p === "pradhan" ? "pradhan_stumble" : "banrakas_swing");
              offsetX = dir * 22 * (1 - prog * 0.5);
              angleDeg = dir * 15 * (1 - prog * 0.4) + Math.sin(prog * Math.PI * 3) * 7;
            } else {
              this.setPose(track, `${p}_kick`);
              offsetX = dir * 14 * (1 - prog);
            }
          }
        } else if (f.currentMove === "special") {
          if (p === "pradhan") {
            if (sf < move.startup) {
              const prog = sf / Math.max(1, move.startup);
              this.setPose(track, "pradhan_windup");
              offsetX = -dir * 10 * prog;
              angleDeg = -dir * 8 * prog + Math.sin(sf * 1.6) * 2;
              specProp.setVisible(true).setScale(0.32).setPosition(f.x + offsetX + dir * 10, f.y - 210 - prog * 18).setAngle(-25 * dir + Math.sin(sf * 1.4) * 8);
            } else {
              const prog = (sf - move.startup) / Math.max(1, move.active + move.recovery);
              this.setPose(track, "pradhan_stumble");
              offsetX = dir * 24 * (1 - prog * 0.6);
              angleDeg = dir * 12 * (1 - prog);
            }
          } else {
            if (sf < move.startup) {
              const stomp = Math.abs(Math.sin(sf * 0.65));
              this.setPose(track, "banrakas_tantrum");
              offsetY = -stomp * 14;
              angleDeg = Math.sin(sf * 0.9) * 7;
              specProp.setVisible(true).setScale(0.32).setFlipX(dir === -1).setPosition(f.x - dir * 16, f.y - 196 + offsetY).setAngle(Math.sin(sf * 1.3) * 14);
            } else {
              const prog = (sf - move.startup) / Math.max(1, move.active + move.recovery);
              this.setPose(track, "banrakas_swing");
              offsetX = dir * 22 * (1 - prog * 0.6);
              angleDeg = dir * 10 * (1 - prog);
            }
          }
        }
      }
      spr.setPosition(f.x + offsetX, f.y + offsetY).setFlipX(dir === -1).setScale(scaleX, scaleY).setAngle(angleDeg);
      const flash = f.flashFrames > 0 && f.flashFrames % 2 === 0;
      if (flash) {
        spr.setTint(16777215).setTintMode(import_phaser2.default.TintModes.FILL);
      } else if (f.state === "stunned") {
        spr.setTint(16773299).setTintMode(import_phaser2.default.TintModes.MULTIPLY);
      } else {
        spr.clearTint().setTintMode(import_phaser2.default.TintModes.MULTIPLY);
      }
    }
    drawWeaponSmear(f, alpha) {
      const g = this.overGfx;
      const dir = f.facing;
      const color = FIGHTER_SPECS[f.id].accentColor;
      const cx = f.x + 26 * dir;
      const cy = f.y - 122;
      const radius = 112;
      const startA = dir === 1 ? -1.1 : Math.PI + 1.1;
      const endA = dir === 1 ? 0.5 : Math.PI - 0.5;
      const anticlockwise = dir === -1;
      g.lineStyle(18, color, alpha * 0.42);
      g.beginPath();
      g.arc(cx, cy, radius, startA, endA, anticlockwise);
      g.strokePath();
      g.lineStyle(7, 16777215, alpha * 0.72);
      g.beginPath();
      g.arc(cx, cy, radius + 5, startA * 0.8, endA * 0.9, anticlockwise);
      g.strokePath();
    }
    drawDizzyStars(cx, cy, time) {
      const g = this.overGfx;
      for (let i = 0; i < 3; i++) {
        const ang = time * 8e-3 + i * Math.PI * 2 / 3;
        const sx = cx + Math.cos(ang) * 34;
        const sy = cy + Math.sin(ang) * 10;
        g.fillStyle(16769357, 0.96);
        g.lineStyle(2, 1708554, 1);
        g.fillCircle(sx, sy, 6.5);
        g.strokeCircle(sx, sy, 6.5);
      }
    }
  };

  // src/ambient/TabelaAmbience.ts
  var TabelaAmbience = class {
    scene;
    container;
    gfx;
    patches = [];
    tails = [];
    flies = [];
    elapsed = 0;
    bellSwayTimer = 0;
    bellSwayPhase = 0;
    // Ambient audio timers (seconds)
    nextBellTimer = 4.5;
    nextMooTimer = 9;
    constructor(scene, worldContainer, stageW, stageH) {
      this.scene = scene;
      this.container = scene.add.container(0, 0).setDepth(2);
      worldContainer.add(this.container);
      this.buildBreathingPatches(stageW, stageH);
      this.gfx = scene.add.graphics();
      this.container.add(this.gfx);
      this.tails.push({
        rootX: 33.2,
        rootY: 462,
        length: 56,
        restAngle: -0.05,
        swishDir: -1,
        swayPhase: 0.4,
        swishTimer: 0,
        swishDuration: 0.72,
        swishStrength: 0,
        angle: -0.05,
        tipLag: 0,
        isSitting: false,
        shooTriggered: false
      });
      this.tails.push({
        rootX: 454,
        rootY: 576,
        length: 21,
        restAngle: -0.35,
        swishDir: -1,
        // whips upward/left across flank to shoo flies
        swayPhase: 2.1,
        swishTimer: 0,
        swishDuration: 0.62,
        swishStrength: 0,
        angle: -0.35,
        tipLag: 0,
        isSitting: true,
        shooTriggered: false
      });
      this.flies = [
        {
          cowIndex: 0,
          homeX: 36,
          homeY: 492,
          x: 34,
          y: 488,
          vx: 0,
          vy: 0,
          wanderPhase: 0.5,
          wanderSpeed: 2.8,
          wingPhase: 0,
          hoverTime: 1.5,
          shooCooldown: 0,
          fleeTimer: 0
        },
        {
          cowIndex: 1,
          homeX: 438,
          homeY: 552,
          x: 444,
          y: 548,
          vx: 0,
          vy: 0,
          wanderPhase: 2.3,
          wanderSpeed: 3.1,
          wingPhase: 1.2,
          hoverTime: 0.6,
          shooCooldown: 0,
          fleeTimer: 0
        },
        {
          cowIndex: 2,
          homeX: 256,
          homeY: 472,
          x: 260,
          y: 470,
          vx: 0,
          vy: 0,
          wanderPhase: 4.1,
          wanderSpeed: 2.5,
          wingPhase: 2.4,
          hoverTime: 0,
          shooCooldown: 0,
          fleeTimer: 0
        }
      ];
      this.nextBellTimer = 3.8 + Math.random() * 3;
      this.nextMooTimer = 7.5 + Math.random() * 4.5;
    }
    buildBreathingPatches(stageW, stageH) {
      const bgTex = this.scene.textures.get("bg_panchayat");
      const srcImg = bgTex?.getSourceImage();
      if (!srcImg) return;
      const srcW = srcImg.width;
      const srcH = srcImg.height;
      if (!srcW || !srcH) return;
      const sx = srcW / stageW;
      const sy = srcH / stageH;
      const defs = [
        // 0: White cow torso (left of wooden post)
        {
          key: "cow_patch_white_body",
          wx: 34,
          wy: 420,
          ww: 68,
          wh: 94,
          originX: 0.5,
          originY: 1,
          phase: 0,
          speed: 1.45,
          amp: 0.022
        },
        // 1: White cow head & neck (right of wooden post)
        {
          key: "cow_patch_white_head",
          wx: 124,
          wy: 398,
          ww: 90,
          wh: 82,
          originX: 0.35,
          originY: 1,
          phase: 0.25,
          speed: 1.45,
          amp: 0.024
        },
        // 2: Brown cow head munching hay
        {
          key: "cow_patch_brown_head",
          wx: 226,
          wy: 446,
          ww: 68,
          wh: 72,
          originX: 0.5,
          originY: 1,
          phase: 1.7,
          speed: 2.35,
          amp: 0.03,
          chewPattern: true
        },
        // 3: Sitting spotted cow body & head
        {
          key: "cow_patch_sitting",
          wx: 270,
          wy: 484,
          ww: 186,
          wh: 112,
          originX: 0.5,
          originY: 1,
          phase: 3.1,
          speed: 1.25,
          amp: 0.022
        }
      ];
      for (const d of defs) {
        const px = Math.max(0, Math.round(d.wx * sx));
        const py = Math.max(0, Math.round(d.wy * sy));
        const pw = Math.max(2, Math.min(srcW - px, Math.round(d.ww * sx)));
        const ph = Math.max(2, Math.min(srcH - py, Math.round(d.wh * sy)));
        if (!this.scene.textures.exists(d.key)) {
          const canvasTex = this.scene.textures.createCanvas(d.key, pw, ph);
          if (canvasTex) {
            const ctx = canvasTex.getContext();
            ctx.clearRect(0, 0, pw, ph);
            ctx.drawImage(srcImg, px, py, pw, ph, 0, 0, pw, ph);
            ctx.globalCompositeOperation = "destination-in";
            const cx = pw * 0.5;
            const cy = ph * 0.52;
            ctx.save();
            ctx.translate(cx, cy);
            ctx.scale(pw * 0.5, ph * 0.5);
            const grad = ctx.createRadialGradient(0, 0, 0.52, 0, 0, 1);
            grad.addColorStop(0, "rgba(255,255,255,1)");
            grad.addColorStop(0.78, "rgba(255,255,255,0.92)");
            grad.addColorStop(1, "rgba(255,255,255,0)");
            ctx.fillStyle = grad;
            ctx.beginPath();
            ctx.arc(0, 0, 1, 0, Math.PI * 2);
            ctx.fill();
            ctx.restore();
            ctx.globalCompositeOperation = "source-over";
            canvasTex.refresh();
          }
        }
        const img = this.scene.add.image(d.wx + d.ww * d.originX, d.wy + d.wh * d.originY, d.key).setOrigin(d.originX, d.originY).setDisplaySize(d.ww, d.wh);
        this.container.add(img);
        this.patches.push({
          sprite: img,
          baseScaleX: img.scaleX,
          baseScaleY: img.scaleY,
          phase: d.phase,
          speed: d.speed,
          amp: d.amp,
          chewPattern: d.chewPattern,
          mooBoost: 0
        });
      }
    }
    update(dt, soundBank, allowAmbientAudio) {
      this.elapsed += dt;
      for (const p of this.patches) {
        p.phase += dt * p.speed;
        if (p.mooBoost > 0) {
          p.mooBoost = Math.max(0, p.mooBoost - dt * 0.85);
        }
        let breath = 0.5 + 0.5 * Math.sin(p.phase);
        if (p.chewPattern) {
          breath = Math.pow(0.5 + 0.5 * Math.sin(p.phase), 1.6) * (0.65 + 0.35 * Math.sin(p.phase * 0.37));
        }
        const boost = Math.sin(Math.min(1, p.mooBoost) * Math.PI) * 0.022;
        const scaleYMult = 1 + breath * p.amp + boost;
        const scaleXMult = 1 + breath * (p.amp * 0.25);
        p.sprite.setScale(p.baseScaleX * scaleXMult, p.baseScaleY * scaleYMult);
      }
      if (this.bellSwayTimer > 0) {
        this.bellSwayTimer = Math.max(0, this.bellSwayTimer - dt);
        this.bellSwayPhase += dt * 13.5;
      }
      for (const f of this.flies) {
        f.wanderPhase += dt * f.wanderSpeed;
        f.wingPhase += dt * 44;
        if (f.shooCooldown > 0) {
          f.shooCooldown = Math.max(0, f.shooCooldown - dt);
        }
        if (f.fleeTimer > 0) {
          f.fleeTimer = Math.max(0, f.fleeTimer - dt);
          f.x += f.vx * dt;
          f.y += f.vy * dt;
          f.vx *= 0.94;
          f.vy *= 0.94;
          f.x += Math.sin(f.wanderPhase * 4.5) * 14 * dt;
          f.y += Math.cos(f.wanderPhase * 5.2) * 12 * dt;
        } else {
          const targetX = f.homeX + Math.sin(f.wanderPhase) * 18 + Math.cos(f.wanderPhase * 0.43) * 9;
          const targetY = f.homeY + Math.sin(f.wanderPhase * 1.7) * 11;
          f.x += (targetX - f.x) * Math.min(1, dt * 3.2);
          f.y += (targetY - f.y) * Math.min(1, dt * 3.2);
          const dist = Math.hypot(f.x - f.homeX, f.y - f.homeY);
          if (dist < 24 && f.shooCooldown <= 0 && f.cowIndex < this.tails.length) {
            f.hoverTime += dt;
            if (f.hoverTime > 2.4 + f.cowIndex * 0.7) {
              const tail = this.tails[f.cowIndex];
              if (tail && tail.swishTimer <= 0) {
                this.triggerTailSwish(tail, 0.85 + Math.random() * 0.3);
                f.hoverTime = 0;
                f.shooCooldown = 4.2 + Math.random() * 3.2;
              }
            }
          }
        }
      }
      for (let i = 0; i < this.tails.length; i++) {
        const tail = this.tails[i];
        tail.swayPhase += dt * (tail.isSitting ? 1.3 : 1.7);
        let targetAngle = tail.restAngle + Math.sin(tail.swayPhase) * (tail.isSitting ? 0.045 : 0.065);
        let lag = Math.cos(tail.swayPhase) * 0.05;
        if (tail.swishTimer > 0) {
          tail.swishTimer = Math.max(0, tail.swishTimer - dt);
          const progress = 1 - tail.swishTimer / tail.swishDuration;
          const whip = Math.sin(progress * Math.PI) * Math.pow(1 - progress * 0.35, 1.2) + Math.sin(progress * Math.PI * 2.2) * 0.22 * (1 - progress);
          const maxSwing = tail.isSitting ? 0.92 : 0.68;
          targetAngle = tail.restAngle + tail.swishDir * maxSwing * tail.swishStrength * whip;
          lag = -tail.swishDir * Math.cos(progress * Math.PI) * 0.45 * tail.swishStrength;
          if (!tail.shooTriggered && progress >= 0.36) {
            tail.shooTriggered = true;
            this.shooFliesNearCow(i);
          }
        }
        tail.angle += (targetAngle - tail.angle) * Math.min(1, dt * 16);
        tail.tipLag += (lag - tail.tipLag) * Math.min(1, dt * 12);
      }
      if (allowAmbientAudio) {
        this.nextBellTimer -= dt;
        this.nextMooTimer -= dt;
        if (this.nextBellTimer <= 0) {
          soundBank.playCowbell();
          this.bellSwayTimer = 1.35;
          this.bellSwayPhase = 0;
          if (this.patches[3]) {
            this.patches[3].mooBoost = Math.max(this.patches[3].mooBoost, 0.45);
          }
          this.nextBellTimer = 7 + Math.random() * 6.5;
          if (this.nextMooTimer < 2.4) this.nextMooTimer = 2.4 + Math.random() * 2;
        }
        if (this.nextMooTimer <= 0) {
          soundBank.playCowMoo();
          const patchIdx = Math.random() < 0.55 ? 1 : 3;
          if (this.patches[patchIdx]) {
            this.patches[patchIdx].mooBoost = 1;
          }
          this.nextMooTimer = 11.5 + Math.random() * 8.5;
          if (this.nextBellTimer < 2.8) this.nextBellTimer = 2.8 + Math.random() * 2;
        }
      }
      this.render();
    }
    triggerTailSwish(tail, strength) {
      tail.swishDuration = tail.isSitting ? 0.62 : 0.76;
      tail.swishTimer = tail.swishDuration;
      tail.swishStrength = strength;
      tail.shooTriggered = false;
      if (!tail.isSitting) {
        tail.swishDir = Math.random() < 0.7 ? -1 : 0.65;
      } else {
        tail.swishDir = Math.random() < 0.78 ? -1 : 0.55;
      }
    }
    shooFliesNearCow(cowIndex) {
      for (const f of this.flies) {
        if (f.cowIndex !== cowIndex) continue;
        f.fleeTimer = 1.2 + Math.random() * 0.7;
        const dirX = cowIndex === 0 ? -0.6 - Math.random() * 0.5 : 0.5 + Math.random() * 0.6;
        f.vx = dirX * 72;
        f.vy = -52 - Math.random() * 36;
      }
    }
    render() {
      const g = this.gfx;
      g.clear();
      for (const tail of this.tails) {
        this.drawTail(g, tail);
      }
      if (this.bellSwayTimer > 0.02) {
        this.drawSwayingCowbell(g);
      }
      for (const f of this.flies) {
        this.drawFly(g, f);
      }
    }
    drawTail(g, tail) {
      const steps = 6;
      const pts = [];
      for (let i = 0; i <= steps; i++) {
        const t = i / steps;
        const dist = tail.length * t;
        const segAngle = tail.angle * (0.55 + 0.45 * t) + tail.tipLag * t * t;
        const x = tail.rootX + Math.sin(segAngle) * dist;
        const y = tail.rootY + Math.cos(segAngle) * dist;
        pts.push({ x, y });
      }
      if (tail.isSitting) {
        g.lineStyle(5.5, 8148269, 0.24);
        g.beginPath();
        g.moveTo(pts[0].x, pts[0].y + 4);
        for (let i = 1; i < pts.length; i++) {
          g.lineTo(pts[i].x, pts[i].y + 4);
        }
        g.strokePath();
      }
      for (let i = 0; i < pts.length - 1; i++) {
        const t = i / (pts.length - 1);
        const outlineW = (tail.isSitting ? 4.8 : 5.2) * (1 - t * 0.34);
        g.lineStyle(outlineW, 2365455, 0.92);
        g.beginPath();
        g.moveTo(pts[i].x, pts[i].y);
        g.lineTo(pts[i + 1].x, pts[i + 1].y);
        g.strokePath();
      }
      const shaftColor = tail.isSitting ? 15721419 : 14932680;
      for (let i = 0; i < pts.length - 1; i++) {
        const t = i / (pts.length - 1);
        const fillW = (tail.isSitting ? 2.4 : 2.6) * (1 - t * 0.38);
        g.lineStyle(fillW, shaftColor, 0.96);
        g.beginPath();
        g.moveTo(pts[i].x, pts[i].y);
        g.lineTo(pts[i + 1].x, pts[i + 1].y);
        g.strokePath();
      }
      const tip = pts[pts.length - 1];
      const prev = pts[pts.length - 2];
      const dirAng = Math.atan2(tip.y - prev.y, tip.x - prev.x);
      const cos = Math.cos(dirAng);
      const sin = Math.sin(dirAng);
      const tuftLen = tail.isSitting ? 15 : 19;
      const tuftW = tail.isSitting ? 5.2 : 5.6;
      const p0x = tip.x - cos * 3;
      const p0y = tip.y - sin * 3;
      const midX = tip.x + cos * (tuftLen * 0.45);
      const midY = tip.y + sin * (tuftLen * 0.45);
      const endX = tip.x + cos * tuftLen;
      const endY = tip.y + sin * tuftLen;
      const perpX = -sin;
      const perpY = cos;
      g.fillStyle(2760986, 0.94);
      g.beginPath();
      g.moveTo(p0x, p0y);
      g.lineTo(midX + perpX * tuftW, midY + perpY * tuftW);
      g.lineTo(endX, endY);
      g.lineTo(midX - perpX * tuftW, midY - perpY * tuftW);
      g.closePath();
      g.fillPath();
      g.lineStyle(1.4, 6048312, 0.65);
      g.beginPath();
      g.moveTo(tip.x, tip.y);
      g.lineTo(endX - cos * 3, endY - sin * 3);
      g.strokePath();
      g.lineStyle(1.2, 2365455, 0.85);
      g.beginPath();
      g.moveTo(endX - cos * 4 + perpX * 2, endY - sin * 4 + perpY * 2);
      g.lineTo(endX + cos * 3 + perpX * 3.5, endY + sin * 3 + perpY * 3.5);
      g.moveTo(endX - cos * 4 - perpX * 2, endY - sin * 4 - perpY * 2);
      g.lineTo(endX + cos * 2 - perpX * 2.5, endY + sin * 2 - perpY * 2.5);
      g.strokePath();
    }
    drawSwayingCowbell(g) {
      const pivotX = 306;
      const pivotY = 559;
      const damp = Math.min(1, this.bellSwayTimer / 1.35);
      const swing = Math.sin(this.bellSwayPhase) * 0.38 * damp;
      const bx = pivotX + Math.sin(swing) * 7.5;
      const by = pivotY + Math.cos(swing) * 7.5;
      g.fillStyle(12880699, 0.9 * damp);
      g.lineStyle(1.6, 2496525, 0.85 * damp);
      g.fillCircle(bx, by, 4.4);
      g.strokeCircle(bx, by, 4.4);
      g.fillStyle(16770972, 0.8 * damp);
      g.fillCircle(bx - 1.2, by - 1.2, 1.3);
      if (damp > 0.35) {
        const ringR = 8 + (1 - damp) * 14;
        g.lineStyle(1.3, 16773314, (damp - 0.35) * 0.55);
        g.strokeCircle(bx, by, ringR);
      }
    }
    drawFly(g, f) {
      const flutter = Math.sin(f.wingPhase) * 1.4;
      g.fillStyle(16117986, 0.48);
      g.fillEllipse(f.x - 1.5, f.y - 1.4 + flutter * 0.35, 3.2, 1.8);
      g.fillEllipse(f.x + 1.5, f.y - 1.4 - flutter * 0.35, 3.2, 1.8);
      g.fillStyle(2037778, 0.88);
      g.fillCircle(f.x, f.y, 1.65);
    }
    destroy() {
      this.patches = [];
      this.tails = [];
      this.flies = [];
      this.container.destroy(true);
    }
  };

  // src/scenes/FightScene.ts
  var DOOR_X = 594;
  var DOOR_Y = 324;
  var DOOR_W = 92;
  var DOOR_H = 152;
  var FightScene = class extends import_phaser3.default.Scene {
    engine;
    ai;
    rig;
    soundBank;
    screenState = "title";
    mode = "1p";
    showHitboxes = false;
    accumulator = 0;
    shakeIntensity = 0;
    superBannerTimer = 0;
    doorAnimFrames = 0;
    doorAnimDuration = 72;
    // Stage & graphics layers (world coordinates 1280x720)
    worldContainer;
    tabelaAmbience;
    doorGfx;
    atmosphereGfx;
    fxGfx;
    hitboxGfx;
    superOverlay;
    projectileSprites = /* @__PURE__ */ new Map();
    particles = [];
    petals = [];
    dustMotes = [];
    callouts = [];
    // HUD
    hudContainer;
    hudGfx;
    p1Port;
    p2Port;
    timerText;
    p1ComboText;
    p2ComboText;
    p1SuperReadyText;
    p2SuperReadyText;
    announceText;
    announceSubText;
    controlsBarText;
    hitboxBtnText;
    muteBtnText;
    // Overlays
    titleContainer;
    gameOverContainer;
    gameOverTitle;
    gameOverSub;
    gameOverWinnerPortrait;
    // Keyboard bindings
    keys;
    isCoarsePointer = false;
    constructor() {
      super("FightScene");
    }
    create() {
      this.screenState = "title";
      this.mode = "1p";
      this.showHitboxes = false;
      this.accumulator = 0;
      this.shakeIntensity = 0;
      this.superBannerTimer = 0;
      this.doorAnimFrames = 0;
      this.particles = [];
      this.petals = [];
      this.dustMotes = [];
      this.callouts = [];
      this.projectileSprites.clear();
      this.isCoarsePointer = typeof window !== "undefined" && window.matchMedia?.("(pointer: coarse)")?.matches === true;
      this.soundBank = this.registry.get("soundBank") ?? new SoundBank();
      this.engine = new CombatEngine();
      this.engine.resetTitleDemo();
      this.ai = new FighterAI();
      this.worldContainer = this.add.container(0, 0);
      this.buildStage();
      this.rig = new FighterRig(this, this.worldContainer, 20);
      this.fxGfx = this.add.graphics().setDepth(26);
      this.worldContainer.add(this.fxGfx);
      this.hitboxGfx = this.add.graphics().setDepth(35);
      this.worldContainer.add(this.hitboxGfx);
      this.superOverlay = this.add.rectangle(STAGE_WIDTH / 2, STAGE_HEIGHT / 2, STAGE_WIDTH, STAGE_HEIGHT, 3874569, 0).setDepth(18);
      this.worldContainer.add(this.superOverlay);
      this.buildHUD();
      this.buildTitleOverlay();
      this.buildGameOverOverlay();
      this.setupKeyboard();
      this.registerWindowHandle();
      const unlockOnce = () => {
        this.soundBank.unlockAndStartBgm();
      };
      this.input.once("pointerdown", unlockOnce);
      this.input.keyboard?.once("keydown", unlockOnce);
      this.updateLayout(this.scale.width, this.scale.height);
      const onResize = (gameSize) => {
        this.updateLayout(gameSize.width, gameSize.height);
      };
      this.scale.on("resize", onResize);
      this.events.once("shutdown", () => {
        this.scale.off("resize", onResize);
        setTouchControls(null);
        this.clearProjectileSprites();
        this.tabelaAmbience?.destroy();
      });
      this.setScreen("title");
    }
    buildStage() {
      const bg = this.add.image(STAGE_WIDTH / 2, STAGE_HEIGHT / 2, "bg_panchayat").setDisplaySize(STAGE_WIDTH, STAGE_HEIGHT).setDepth(0);
      this.worldContainer.add(bg);
      this.tabelaAmbience = new TabelaAmbience(this, this.worldContainer, STAGE_WIDTH, STAGE_HEIGHT);
      this.doorGfx = this.add.graphics().setDepth(3);
      this.worldContainer.add(this.doorGfx);
      this.atmosphereGfx = this.add.graphics().setDepth(24);
      this.worldContainer.add(this.atmosphereGfx);
      const petalColors = [15219496, 15880750, 14035746, 16739125];
      for (let i = 0; i < 28; i++) {
        this.petals.push({
          x: Math.random() * STAGE_WIDTH,
          y: Math.random() * STAGE_HEIGHT,
          vx: -14 - Math.random() * 22,
          vy: 26 + Math.random() * 34,
          size: 4 + Math.random() * 4.5,
          rot: Math.random() * Math.PI * 2,
          rotSpeed: (Math.random() - 0.5) * 0.08,
          swayPhase: Math.random() * Math.PI * 2,
          color: petalColors[i % petalColors.length]
        });
      }
      for (let i = 0; i < 24; i++) {
        this.dustMotes.push({
          x: Math.random() * STAGE_WIDTH,
          y: 120 + Math.random() * (GROUND_Y - 120),
          vx: 10 + Math.random() * 18,
          size: 1.8 + Math.random() * 2.4,
          phase: Math.random() * Math.PI * 2,
          alpha: 0.22 + Math.random() * 0.28
        });
      }
    }
    buildHUD() {
      this.hudContainer = this.add.container(0, 0).setDepth(40);
      this.worldContainer.add(this.hudContainer);
      this.hudGfx = this.add.graphics();
      this.hudContainer.add(this.hudGfx);
      this.p1Port = this.add.image(66, 56, "portrait_pradhan_normal").setDisplaySize(86, 86);
      this.p2Port = this.add.image(STAGE_WIDTH - 66, 56, "portrait_banrakas_normal").setDisplaySize(86, 86);
      this.hudContainer.add([this.p1Port, this.p2Port]);
      const p1SuperLbl = this.add.text(28, 652, "SUPER", {
        fontFamily: "ChakraPetch, sans-serif",
        fontSize: "13px",
        color: "#fff4cf",
        stroke: "#1a1109",
        strokeThickness: 4
      }).setOrigin(0, 0.5);
      const p2SuperLbl = this.add.text(STAGE_WIDTH - 28, 652, "SUPER", {
        fontFamily: "ChakraPetch, sans-serif",
        fontSize: "13px",
        color: "#fff4cf",
        stroke: "#1a1109",
        strokeThickness: 4
      }).setOrigin(1, 0.5);
      this.hudContainer.add([p1SuperLbl, p2SuperLbl]);
      const p1Name = this.add.text(118, 16, "PRADHAN JI", {
        fontFamily: "Bangers, sans-serif",
        fontSize: "28px",
        color: "#ffe26a",
        stroke: "#1a1109",
        strokeThickness: 5,
        letterSpacing: 2
      }).setOrigin(0, 0);
      const p2Name = this.add.text(STAGE_WIDTH - 118, 16, "BANRAKAS", {
        fontFamily: "Bangers, sans-serif",
        fontSize: "28px",
        color: "#ff9c4a",
        stroke: "#1a1109",
        strokeThickness: 5,
        letterSpacing: 2
      }).setOrigin(1, 0);
      this.timerText = this.add.text(STAGE_WIDTH / 2, 50, "60", {
        fontFamily: "Bangers, sans-serif",
        fontSize: "46px",
        color: "#fff8e2",
        stroke: "#1a1109",
        strokeThickness: 7
      }).setOrigin(0.5);
      this.p1ComboText = this.add.text(118, 128, "", {
        fontFamily: "Bangers, sans-serif",
        fontSize: "34px",
        color: "#ffdf5c",
        stroke: "#1a1109",
        strokeThickness: 6
      }).setOrigin(0, 0);
      this.p2ComboText = this.add.text(STAGE_WIDTH - 118, 128, "", {
        fontFamily: "Bangers, sans-serif",
        fontSize: "34px",
        color: "#ff9c4a",
        stroke: "#1a1109",
        strokeThickness: 6
      }).setOrigin(1, 0);
      this.p1SuperReadyText = this.add.text(92, 650, "LAUKI FENK! [R]", {
        fontFamily: "Bangers, sans-serif",
        fontSize: "20px",
        color: "#ffe259",
        stroke: "#1a1109",
        strokeThickness: 4
      }).setOrigin(0, 0.5).setVisible(false);
      this.p2SuperReadyText = this.add.text(STAGE_WIDTH - 92, 650, "COOKER TANTRUM! [L]", {
        fontFamily: "Bangers, sans-serif",
        fontSize: "20px",
        color: "#ff9c4a",
        stroke: "#1a1109",
        strokeThickness: 4
      }).setOrigin(1, 0.5).setVisible(false);
      this.announceText = this.add.text(STAGE_WIDTH / 2, STAGE_HEIGHT * 0.36, "", {
        fontFamily: "Bangers, sans-serif",
        fontSize: "84px",
        color: "#ffe052",
        stroke: "#1a1109",
        strokeThickness: 11,
        letterSpacing: 3
      }).setOrigin(0.5).setVisible(false);
      this.announceSubText = this.add.text(STAGE_WIDTH / 2, STAGE_HEIGHT * 0.47, "", {
        fontFamily: "ChakraPetch, sans-serif",
        fontSize: "24px",
        color: "#fff8e2",
        stroke: "#1a1109",
        strokeThickness: 5
      }).setOrigin(0.5).setVisible(false);
      this.controlsBarText = this.add.text(STAGE_WIDTH / 2, 694, "", {
        fontFamily: "ChakraPetch, sans-serif",
        fontSize: "13px",
        color: "#fff4dc",
        backgroundColor: "#2a1a0ecc",
        padding: { x: 10, y: 4 }
      }).setOrigin(0.5);
      this.hitboxBtnText = this.createHudPill(STAGE_WIDTH / 2 - 120, 102, "[H] HITBOX: OFF", () => {
        this.toggleHitboxes();
      });
      this.muteBtnText = this.createHudPill(STAGE_WIDTH / 2 + 18, 102, "[M] AUDIO: ON", () => {
        this.toggleMute();
      });
      const menuBtn = this.createHudPill(STAGE_WIDTH / 2 + 132, 102, "[ESC] MENU", () => {
        this.soundBank.play("ui");
        this.setScreen("title");
      });
      this.hudContainer.add([
        p1Name,
        p2Name,
        this.timerText,
        this.p1ComboText,
        this.p2ComboText,
        this.p1SuperReadyText,
        this.p2SuperReadyText,
        this.announceText,
        this.announceSubText,
        this.controlsBarText,
        this.hitboxBtnText,
        this.muteBtnText,
        menuBtn
      ]);
    }
    createHudPill(x, y, label, onClick) {
      const t = this.add.text(x, y, label, {
        fontFamily: "ChakraPetch, sans-serif",
        fontSize: "13px",
        color: "#fff4dc",
        backgroundColor: "#2d1c0fdd",
        padding: { x: 8, y: 4 }
      }).setOrigin(0.5).setInteractive({ useHandCursor: true });
      t.on("pointerdown", (ptr) => {
        ptr.event.stopPropagation();
        this.soundBank.unlockAndStartBgm();
        onClick();
      });
      return t;
    }
    buildTitleOverlay() {
      this.titleContainer = this.add.container(0, 0).setDepth(50);
      this.worldContainer.add(this.titleContainer);
      const scrim = this.add.graphics();
      scrim.fillStyle(2299146, 0.72);
      scrim.fillRoundedRect(128, 52, 1024, 398, 20);
      scrim.lineStyle(4, 16041008, 0.95);
      scrim.strokeRoundedRect(128, 52, 1024, 398, 20);
      this.titleContainer.add(scrim);
      const leftPort = this.add.image(210, 212, "portrait_pradhan_normal").setDisplaySize(130, 130);
      const rightPort = this.add.image(1070, 212, "portrait_banrakas_normal").setDisplaySize(130, 130);
      const title = this.add.text(STAGE_WIDTH / 2, 112, "AFTERNOON PANCHAYAT CLASH", {
        fontFamily: "Bangers, sans-serif",
        fontSize: "54px",
        color: "#ffe052",
        stroke: "#1a1008",
        strokeThickness: 10,
        letterSpacing: 3
      }).setOrigin(0.5);
      const subtitle = this.add.text(STAGE_WIDTH / 2, 166, "PRADHAN JI  vs  BANRAKAS  \u2022  BEST OF 3 ROUNDS", {
        fontFamily: "ChakraPetch, sans-serif",
        fontSize: "18px",
        color: "#fff4db",
        stroke: "#1a1008",
        strokeThickness: 4
      }).setOrigin(0.5);
      const btn1P = this.createMenuButton(
        STAGE_WIDTH / 2 - 142,
        242,
        250,
        62,
        "1P VS AI",
        16041008,
        "#1a1008",
        () => {
          this.soundBank.unlockAndStartBgm();
          this.soundBank.play("ui");
          this.startMatch("1p");
        }
      );
      const btn2P = this.createMenuButton(
        STAGE_WIDTH / 2 + 142,
        242,
        250,
        62,
        "2P LOCAL",
        15235886,
        "#1a1008",
        () => {
          this.soundBank.unlockAndStartBgm();
          this.soundBank.play("ui");
          this.startMatch("2p");
        }
      );
      const legendLines = this.isCoarsePointer ? "TOUCH CONTROLS: D-Pad Move/Jump  \u2022  A Hit  \u2022  B Kick  \u2022  X Block  \u2022  Y Special (Ready at Start!)" : "P1 (PRADHAN JI): A/D Move \u2022 W Jump \u2022 S Block \u2022 F Hit \u2022 G Kick \u2022 R Special (Lauki Fenk)\nP2 (BANRAKAS): Arrows Move/Jump \u2022 Down Block \u2022 J Hit \u2022 K Kick \u2022 L Special (Cooker Tantrum)\nSPECIALS: Ready at start & fast recharge  \u2022  [H] Hitboxes  \u2022  [M] Mute";
      const legend = this.add.text(STAGE_WIDTH / 2, 360, legendLines, {
        fontFamily: "ChakraPetch, sans-serif",
        fontSize: "15px",
        color: "#fff0d2",
        align: "center",
        lineSpacing: 8
      }).setOrigin(0.5);
      this.titleContainer.add([leftPort, rightPort, title, subtitle, btn1P, btn2P, legend]);
    }
    buildGameOverOverlay() {
      this.gameOverContainer = this.add.container(0, 0).setDepth(55).setVisible(false);
      this.worldContainer.add(this.gameOverContainer);
      const panel = this.add.graphics();
      panel.fillStyle(2299146, 0.88);
      panel.fillRoundedRect(320, 146, 640, 370, 20);
      panel.lineStyle(4, 16041008, 0.95);
      panel.strokeRoundedRect(320, 146, 640, 370, 20);
      this.gameOverWinnerPortrait = this.add.image(STAGE_WIDTH / 2, 232, "portrait_pradhan_normal").setDisplaySize(136, 136);
      this.gameOverTitle = this.add.text(STAGE_WIDTH / 2, 326, "PRADHAN JI WINS!", {
        fontFamily: "Bangers, sans-serif",
        fontSize: "58px",
        color: "#ffe052",
        stroke: "#1a1008",
        strokeThickness: 9
      }).setOrigin(0.5);
      this.gameOverSub = this.add.text(STAGE_WIDTH / 2, 378, "ROUNDS: 2 - 0", {
        fontFamily: "ChakraPetch, sans-serif",
        fontSize: "20px",
        color: "#fff4db"
      }).setOrigin(0.5);
      const rematchBtn = this.createMenuButton(
        STAGE_WIDTH / 2 - 130,
        454,
        224,
        56,
        "REMATCH",
        16041008,
        "#1a1008",
        () => {
          this.soundBank.play("ui");
          this.startMatch(this.mode);
        }
      );
      const menuBtn = this.createMenuButton(
        STAGE_WIDTH / 2 + 130,
        454,
        224,
        56,
        "MAIN MENU",
        5387808,
        "#fff4db",
        () => {
          this.soundBank.play("ui");
          this.setScreen("title");
        }
      );
      this.gameOverContainer.add([
        panel,
        this.gameOverWinnerPortrait,
        this.gameOverTitle,
        this.gameOverSub,
        rematchBtn,
        menuBtn
      ]);
    }
    createMenuButton(x, y, w, h, label, bgColor, textColor, onClick) {
      const c = this.add.container(x, y);
      const bg = this.add.graphics();
      const draw = (hover) => {
        bg.clear();
        bg.fillStyle(bgColor, hover ? 1 : 0.94);
        bg.fillRoundedRect(-w / 2, -h / 2, w, h, 12);
        bg.lineStyle(3.5, 1708040, 1);
        bg.strokeRoundedRect(-w / 2, -h / 2, w, h, 12);
        if (hover) {
          bg.lineStyle(2.5, 16777215, 0.85);
          bg.strokeRoundedRect(-w / 2 + 3, -h / 2 + 3, w - 6, h - 6, 9);
        }
      };
      draw(false);
      const txt = this.add.text(0, 2, label, {
        fontFamily: "Bangers, sans-serif",
        fontSize: "32px",
        color: textColor,
        letterSpacing: 2
      }).setOrigin(0.5);
      const hit = this.add.zone(0, 0, w, h).setInteractive({ useHandCursor: true });
      hit.on("pointerover", () => draw(true));
      hit.on("pointerout", () => draw(false));
      hit.on("pointerdown", () => {
        c.setScale(0.96);
        this.time.delayedCall(70, () => c.setScale(1));
        onClick();
      });
      c.add([bg, txt, hit]);
      return c;
    }
    setupKeyboard() {
      const kb = this.input.keyboard;
      if (!kb) return;
      this.keys = kb.addKeys({
        // P1: A/D move, W jump, S block, F hit, G kick, R special
        W: import_phaser3.default.Input.Keyboard.KeyCodes.W,
        A: import_phaser3.default.Input.Keyboard.KeyCodes.A,
        S: import_phaser3.default.Input.Keyboard.KeyCodes.S,
        D: import_phaser3.default.Input.Keyboard.KeyCodes.D,
        F: import_phaser3.default.Input.Keyboard.KeyCodes.F,
        G: import_phaser3.default.Input.Keyboard.KeyCodes.G,
        R: import_phaser3.default.Input.Keyboard.KeyCodes.R,
        // P2: Arrows move/jump, Down block, J hit, K kick, L special
        UP: import_phaser3.default.Input.Keyboard.KeyCodes.UP,
        DOWN: import_phaser3.default.Input.Keyboard.KeyCodes.DOWN,
        LEFT: import_phaser3.default.Input.Keyboard.KeyCodes.LEFT,
        RIGHT: import_phaser3.default.Input.Keyboard.KeyCodes.RIGHT,
        J: import_phaser3.default.Input.Keyboard.KeyCodes.J,
        K: import_phaser3.default.Input.Keyboard.KeyCodes.K,
        L: import_phaser3.default.Input.Keyboard.KeyCodes.L,
        // Globals
        H: import_phaser3.default.Input.Keyboard.KeyCodes.H,
        M: import_phaser3.default.Input.Keyboard.KeyCodes.M,
        ESC: import_phaser3.default.Input.Keyboard.KeyCodes.ESC,
        ENTER: import_phaser3.default.Input.Keyboard.KeyCodes.ENTER
      });
      kb.on("keydown-H", () => this.toggleHitboxes());
      kb.on("keydown-M", () => this.toggleMute());
      kb.on("keydown-ESC", () => {
        if (this.screenState === "playing" || this.screenState === "gameover") {
          this.setScreen("title");
        }
      });
      kb.on("keydown-ENTER", () => {
        if (this.screenState === "title") {
          this.soundBank.unlockAndStartBgm();
          this.startMatch("1p");
        } else if (this.screenState === "gameover") {
          this.startMatch(this.mode);
        }
      });
    }
    setScreen(next) {
      this.screenState = next;
      this.titleContainer.setVisible(next === "title");
      this.hudContainer.setVisible(next !== "title");
      this.gameOverContainer.setVisible(next === "gameover");
      if (next === "title") {
        this.engine.resetTitleDemo();
        this.clearProjectileSprites();
        this.announceText.setVisible(false);
        this.announceSubText.setVisible(false);
        setTouchControls(null);
      } else if (next === "playing") {
        if (this.isCoarsePointer) {
          setTouchControls({
            dpad: "wasd",
            a: { label: "HIT", key: "KeyF" },
            b: { label: "KICK", key: "KeyG" },
            x: { label: "BLOCK", key: "KeyS" },
            y: { label: "SPECIAL", key: "KeyR" }
          });
        }
        this.updateControlsBarText();
      } else if (next === "gameover") {
        setTouchControls(null);
        const p0Won = this.engine.fighters[0].roundsWon >= 2;
        this.gameOverWinnerPortrait.setTexture(
          p0Won ? "portrait_pradhan_normal" : "portrait_banrakas_alt"
        );
        this.gameOverTitle.setText(`${this.engine.matchWinner ?? "PRADHAN JI"} WINS!`);
        this.gameOverTitle.setColor(p0Won ? "#ffe052" : "#ff9c4a");
        this.gameOverSub.setText(
          `ROUNDS: ${this.engine.fighters[0].roundsWon} - ${this.engine.fighters[1].roundsWon}   \u2022   SCORE: ${this.engine.score}`
        );
      }
    }
    updateControlsBarText() {
      if (this.isCoarsePointer) {
        this.controlsBarText.setText(
          "D-PAD: Move/Jump  \u2022  A: Hit  \u2022  B: Kick  \u2022  X: Block  \u2022  Y: Special"
        );
      } else if (this.mode === "1p") {
        this.controlsBarText.setText(
          "P1 (PRADHAN JI): A/D Move \u2022 W Jump \u2022 S Block \u2022 F Hit \u2022 G Kick \u2022 R Special"
        );
      } else {
        this.controlsBarText.setText(
          "P1: A/D Move, W Jump, S Block, F Hit, G Kick, R Special   |   P2: Arrows, Down Block, J Hit, K Kick, L Special"
        );
      }
    }
    startMatch(mode = "1p") {
      this.mode = mode;
      this.ai.reset();
      this.engine.resetMatch();
      this.particles = [];
      this.clearProjectileSprites();
      this.setScreen("playing");
      this.showAnnouncement("ROUND 1", "PRADHAN JI vs BANRAKAS", 65);
      this.soundBank.play("bell");
    }
    toggleHitboxes() {
      this.showHitboxes = !this.showHitboxes;
      this.hitboxBtnText.setText(`[H] HITBOX: ${this.showHitboxes ? "ON" : "OFF"}`);
      this.hitboxBtnText.setColor(this.showHitboxes ? "#7cff88" : "#fff4dc");
    }
    toggleMute() {
      const muted = this.soundBank.toggleMute();
      this.muteBtnText.setText(`[M] AUDIO: ${muted ? "OFF" : "ON"}`);
      this.muteBtnText.setColor(muted ? "#ff8a8a" : "#fff4dc");
    }
    readPlayer1Input() {
      const k = this.keys;
      const inp = emptyInput();
      if (!k) return inp;
      inp.left = k.A.isDown;
      inp.right = k.D.isDown;
      inp.up = k.W.isDown;
      inp.block = k.S.isDown;
      inp.hit = k.F.isDown;
      inp.kick = k.G.isDown;
      inp.special = k.R.isDown;
      const gp = navigator.getGamepads?.()?.[0];
      if (gp) {
        if (gp.axes[0] < -0.35 || gp.buttons[14]?.pressed) inp.left = true;
        if (gp.axes[0] > 0.35 || gp.buttons[15]?.pressed) inp.right = true;
        if (gp.axes[1] < -0.45 || gp.buttons[12]?.pressed) inp.up = true;
        if (gp.axes[1] > 0.45 || gp.buttons[13]?.pressed || gp.buttons[4]?.pressed) inp.block = true;
        if (gp.buttons[0]?.pressed) inp.hit = true;
        if (gp.buttons[1]?.pressed) inp.kick = true;
        if (gp.buttons[2]?.pressed || gp.buttons[3]?.pressed) inp.special = true;
      }
      return inp;
    }
    readPlayer2Input() {
      if (this.mode === "1p") {
        return this.ai.decide(
          this.engine.fighters[1],
          this.engine.fighters[0],
          this.engine.projectiles
        );
      }
      const k = this.keys;
      const inp = emptyInput();
      if (!k) return inp;
      inp.left = k.LEFT.isDown;
      inp.right = k.RIGHT.isDown;
      inp.up = k.UP.isDown;
      inp.block = k.DOWN.isDown;
      inp.hit = k.J.isDown;
      inp.kick = k.K.isDown;
      inp.special = k.L.isDown;
      const gp = navigator.getGamepads?.()?.[1];
      if (gp) {
        if (gp.axes[0] < -0.35 || gp.buttons[14]?.pressed) inp.left = true;
        if (gp.axes[0] > 0.35 || gp.buttons[15]?.pressed) inp.right = true;
        if (gp.axes[1] < -0.45 || gp.buttons[12]?.pressed) inp.up = true;
        if (gp.axes[1] > 0.45 || gp.buttons[13]?.pressed || gp.buttons[4]?.pressed) inp.block = true;
        if (gp.buttons[0]?.pressed) inp.hit = true;
        if (gp.buttons[1]?.pressed) inp.kick = true;
        if (gp.buttons[2]?.pressed || gp.buttons[3]?.pressed) inp.special = true;
      }
      return inp;
    }
    stepSimulationTick() {
      if (this.screenState === "playing") {
        const inp1 = this.readPlayer1Input();
        const inp2 = this.readPlayer2Input();
        const events = this.engine.step([inp1, inp2]);
        this.handleCombatEvents(events);
        if (this.engine.roundPhase === "match_over" && this.screenState === "playing") {
          this.setScreen("gameover");
        }
      }
      this.updateAtmosphere(1 / 60);
      const allowCowAudio = this.screenState === "playing" && this.engine.superFlashFrames === 0 && this.engine.roundPhase === "fighting";
      this.tabelaAmbience.update(1 / 60, this.soundBank, allowCowAudio);
      this.updateParticles(1 / 60);
      this.updateCallouts();
      if (this.doorAnimFrames > 0) {
        this.doorAnimFrames--;
      }
      if (this.shakeIntensity > 0) {
        this.shakeIntensity = Math.max(0, this.shakeIntensity - 0.75);
      }
      if (this.superBannerTimer > 0) {
        this.superBannerTimer--;
        if (this.superBannerTimer === 0) {
          this.announceText.setVisible(false);
          this.announceSubText.setVisible(false);
        }
      }
    }
    handleCombatEvents(events) {
      for (const ev of events) {
        if (ev.sfx) this.soundBank.play(ev.sfx);
        if (ev.shake) this.shakeIntensity = Math.max(this.shakeIntensity, ev.shake);
        switch (ev.type) {
          case "hit":
            this.spawnHitSparks(ev.x ?? 640, ev.y ?? 500, !!ev.heavy, 16768853);
            this.spawnDust(ev.x ?? 640, GROUND_Y, ev.heavy ? 12 : 6);
            if (ev.label) {
              this.spawnCallout(
                ev.x ?? 640,
                (ev.y ?? 500) - 26,
                ev.label,
                ev.heavy ? "#ff6a33" : "#ffe259",
                ev.heavy ? 36 : 26
              );
            }
            break;
          case "block":
            this.spawnHitSparks(ev.x ?? 640, ev.y ?? 500, false, 7526143);
            this.spawnCallout(ev.x ?? 640, (ev.y ?? 500) - 24, "BLOCK!", "#78dcff", 24);
            break;
          case "stumble":
            this.spawnDust(ev.x ?? 640, GROUND_Y, 8);
            this.spawnCallout(ev.x ?? 640, GROUND_Y - 190, "WHOA!", "#ffd27a", 22);
            break;
          case "walk_dust":
            this.spawnDust(ev.x ?? 640, GROUND_Y, 2);
            break;
          case "panchayat_door":
            this.doorAnimFrames = this.doorAnimDuration;
            break;
          case "speech_bubble":
            if (ev.voiceKey) {
              this.soundBank.playVoice(ev.voiceKey);
            }
            break;
          case "lauki_splat":
            this.spawnLaukiSplat(ev.x ?? 640, ev.y ?? 520);
            break;
          case "cooker_whistle":
            this.spawnSteamPuffs(ev.x ?? 640, ev.y ?? 500, 5, false);
            break;
          case "cooker_burst":
            this.spawnSteamPuffs(ev.x ?? 640, ev.y ?? 520, 22, true);
            this.spawnDust(ev.x ?? 640, GROUND_Y, 12);
            break;
          case "jump":
          case "land":
            this.spawnDust(ev.x ?? 640, GROUND_Y, 6);
            break;
          case "super_flash":
            this.showAnnouncement(ev.label ?? "SPECIAL!", "", 52);
            break;
          case "round_start":
            this.showAnnouncement(ev.label ?? "ROUND", "READY...", 68);
            break;
          case "fight_go":
            this.showAnnouncement("FIGHT!", "", 34);
            break;
          case "ko":
          case "time_over":
            this.showAnnouncement(ev.label ?? "K.O.!", "", 85);
            break;
        }
      }
    }
    showAnnouncement(main, sub, frames) {
      this.announceText.setText(main).setVisible(true).setScale(1.18);
      this.tweens.add({
        targets: this.announceText,
        scaleX: 1,
        scaleY: 1,
        duration: 180,
        ease: "Back.easeOut"
      });
      if (sub) {
        this.announceSubText.setText(sub).setVisible(true);
      } else {
        this.announceSubText.setVisible(false);
      }
      this.superBannerTimer = frames;
    }
    spawnHitSparks(x, y, heavy, color) {
      const count = heavy ? 16 : 9;
      for (let i = 0; i < count; i++) {
        const ang = Math.PI * 2 * i / count + (Math.random() - 0.5) * 0.4;
        const spd = (heavy ? 260 : 180) + Math.random() * 240;
        this.particles.push({
          x,
          y,
          vx: Math.cos(ang) * spd,
          vy: Math.sin(ang) * spd - 40,
          size: heavy ? 6 + Math.random() * 5 : 4 + Math.random() * 3,
          color: i % 3 === 0 ? 16777215 : color,
          alpha: 1,
          life: 18 + Math.floor(Math.random() * 10),
          maxLife: 28,
          gravity: 420,
          kind: "spark"
        });
      }
    }
    spawnLaukiSplat(x, y) {
      const colors = [7059510, 10281043, 15267268, 4950562];
      for (let i = 0; i < 24; i++) {
        const ang = Math.random() * Math.PI * 2;
        const spd = 120 + Math.random() * 320;
        this.particles.push({
          x,
          y,
          vx: Math.cos(ang) * spd,
          vy: Math.sin(ang) * spd - 140,
          size: 7 + Math.random() * 9,
          color: colors[i % colors.length],
          alpha: 1,
          life: 28 + Math.floor(Math.random() * 16),
          maxLife: 44,
          gravity: 680,
          kind: "gourd"
        });
      }
    }
    spawnSteamPuffs(x, y, count, burst) {
      for (let i = 0; i < count; i++) {
        const ang = Math.random() * Math.PI * 2;
        const spd = burst ? 90 + Math.random() * 240 : 20 + Math.random() * 60;
        this.particles.push({
          x: x + (Math.random() - 0.5) * (burst ? 36 : 16),
          y: y + (Math.random() - 0.5) * (burst ? 36 : 16),
          vx: Math.cos(ang) * spd,
          vy: (burst ? Math.sin(ang) * spd : -70 - Math.random() * 60) - 35,
          size: burst ? 18 + Math.random() * 24 : 10 + Math.random() * 12,
          color: i % 3 === 0 ? 16777215 : 15331058,
          alpha: 0.9,
          life: (burst ? 32 : 18) + Math.floor(Math.random() * 14),
          maxLife: burst ? 46 : 32,
          gravity: -65,
          kind: "steam"
        });
      }
    }
    spawnDust(x, y, count) {
      for (let i = 0; i < count; i++) {
        this.particles.push({
          x: x + (Math.random() - 0.5) * 52,
          y: y - Math.random() * 8,
          vx: (Math.random() - 0.5) * 165,
          vy: -42 - Math.random() * 95,
          size: 10 + Math.random() * 13,
          color: 14201468,
          alpha: 0.7,
          life: 22 + Math.floor(Math.random() * 12),
          maxLife: 34,
          gravity: 140,
          kind: "dust"
        });
      }
    }
    spawnCallout(x, y, label, color, fontSize) {
      const text = this.add.text(x, y, label, {
        fontFamily: "Bangers, sans-serif",
        fontSize: `${fontSize}px`,
        color,
        stroke: "#1a1108",
        strokeThickness: 6
      }).setOrigin(0.5).setDepth(32);
      this.worldContainer.add(text);
      this.callouts.push({ text, vy: -1.6, life: 28, maxLife: 28 });
    }
    updateAtmosphere(dt) {
      for (const p of this.petals) {
        p.swayPhase += dt * 2.4;
        p.x += (p.vx + Math.sin(p.swayPhase) * 26) * dt;
        p.y += p.vy * dt;
        p.rot += p.rotSpeed;
        if (p.y > GROUND_Y + 35) {
          p.y = -14;
          p.x = Math.random() * (STAGE_WIDTH + 160);
        }
        if (p.x < -20) {
          p.x = STAGE_WIDTH + 16;
        }
      }
      for (const d of this.dustMotes) {
        d.phase += dt * 1.4;
        d.x += d.vx * dt;
        d.y += Math.sin(d.phase) * 8 * dt;
        if (d.x > STAGE_WIDTH + 12) {
          d.x = -12;
          d.y = 120 + Math.random() * (GROUND_Y - 120);
        }
      }
    }
    updateParticles(dt) {
      for (let i = this.particles.length - 1; i >= 0; i--) {
        const p = this.particles[i];
        p.life--;
        if (p.life <= 0) {
          this.particles.splice(i, 1);
          continue;
        }
        p.vy += p.gravity * dt;
        p.x += p.vx * dt;
        p.y += p.vy * dt;
        if (p.kind === "dust" || p.kind === "steam") {
          p.size += 0.4;
        }
        p.alpha = p.life / p.maxLife * (p.kind === "spark" || p.kind === "gourd" ? 1 : 0.78);
      }
    }
    updateCallouts() {
      for (let i = this.callouts.length - 1; i >= 0; i--) {
        const c = this.callouts[i];
        c.life--;
        c.text.y += c.vy;
        c.text.setAlpha(Math.max(0, c.life / c.maxLife));
        if (c.life <= 0) {
          c.text.destroy();
          this.callouts.splice(i, 1);
        }
      }
    }
    clearProjectileSprites() {
      for (const img of this.projectileSprites.values()) {
        img.destroy();
      }
      this.projectileSprites.clear();
    }
    update(time, delta) {
      const dtSec = Math.min(0.05, delta / 1e3);
      this.accumulator += dtSec;
      const stepSec = 1 / 60;
      while (this.accumulator >= stepSec) {
        this.accumulator -= stepSec;
        this.stepSimulationTick();
      }
      const base = this.computeLayoutTransform(this.scale.width, this.scale.height);
      const sx = this.shakeIntensity > 0 ? (Math.random() - 0.5) * this.shakeIntensity * 2 : 0;
      const sy = this.shakeIntensity > 0 ? (Math.random() - 0.5) * this.shakeIntensity * 1.6 : 0;
      this.worldContainer.setPosition(base.x + sx, base.y + sy);
      this.superOverlay.setAlpha(this.engine.superFlashFrames > 0 ? 0.34 : 0);
      this.renderPanchayatDoor();
      this.renderAtmosphere();
      this.rig.render(this.engine.fighters, this.engine.afterimages, time, this.engine.hitstopFrames);
      this.renderEffects();
      this.renderHitboxes();
      if (this.screenState !== "title") {
        this.renderHUD(time);
      }
    }
    renderPanchayatDoor() {
      const g = this.doorGfx;
      g.clear();
      if (this.doorAnimFrames <= 0) return;
      const elapsed = this.doorAnimDuration - this.doorAnimFrames;
      let openFrac = 0;
      if (elapsed < 20) {
        openFrac = elapsed / 20;
      } else if (elapsed < 50) {
        openFrac = 1;
      } else {
        openFrac = Math.max(0, 1 - (elapsed - 50) / 22);
      }
      g.fillStyle(1773833, 0.92 * Math.min(1, openFrac * 1.4));
      g.fillRect(DOOR_X, DOOR_Y, DOOR_W, DOOR_H);
      const halfW = DOOR_W / 2;
      const leafW = Math.max(8, halfW * (1 - openFrac * 0.72));
      const skewY = openFrac * 10;
      g.fillStyle(8146987, 1);
      g.lineStyle(2.5, 2495753, 1);
      g.beginPath();
      g.moveTo(DOOR_X, DOOR_Y);
      g.lineTo(DOOR_X + leafW, DOOR_Y - skewY);
      g.lineTo(DOOR_X + leafW, DOOR_Y + DOOR_H + skewY);
      g.lineTo(DOOR_X, DOOR_Y + DOOR_H);
      g.closePath();
      g.fillPath();
      g.strokePath();
      g.fillStyle(8146987, 1);
      g.beginPath();
      g.moveTo(DOOR_X + DOOR_W, DOOR_Y);
      g.lineTo(DOOR_X + DOOR_W - leafW, DOOR_Y - skewY);
      g.lineTo(DOOR_X + DOOR_W - leafW, DOOR_Y + DOOR_H + skewY);
      g.lineTo(DOOR_X + DOOR_W, DOOR_Y + DOOR_H);
      g.closePath();
      g.fillPath();
      g.strokePath();
      if (openFrac > 0.1 && openFrac < 0.95) {
        g.lineStyle(2.5, 16774614, 0.85);
        g.strokeCircle(DOOR_X - 6, DOOR_Y + 34, 8 + openFrac * 6);
        g.strokeCircle(DOOR_X + DOOR_W + 6, DOOR_Y + 34, 8 + openFrac * 6);
      }
    }
    renderAtmosphere() {
      const g = this.atmosphereGfx;
      g.clear();
      for (const d of this.dustMotes) {
        g.fillStyle(16773577, d.alpha);
        g.fillCircle(d.x, d.y, d.size);
      }
      for (const p of this.petals) {
        const cos = Math.cos(p.rot);
        const sin = Math.sin(p.rot);
        const rx = p.size * 1.3;
        const ry = p.size * 0.65;
        g.fillStyle(p.color, 0.92);
        g.beginPath();
        g.moveTo(p.x + cos * rx, p.y + sin * rx);
        g.lineTo(p.x - sin * ry, p.y + cos * ry);
        g.lineTo(p.x - cos * rx, p.y - sin * rx);
        g.lineTo(p.x + sin * ry, p.y - cos * ry);
        g.closePath();
        g.fillPath();
      }
    }
    renderEffects() {
      const g = this.fxGfx;
      g.clear();
      const activeIds = /* @__PURE__ */ new Set();
      for (const p of this.engine.projectiles) {
        activeIds.add(p.id);
        let img = this.projectileSprites.get(p.id);
        if (!img) {
          const key = p.kind === "lauki" ? "prop_lauki" : "prop_cooker";
          img = this.add.image(p.x, p.y, key).setDepth(27).setScale(p.kind === "lauki" ? 0.32 : 0.34);
          this.worldContainer.add(img);
          this.projectileSprites.set(p.id, img);
        }
        img.setPosition(p.x, p.y).setRotation(p.rotation).setFlipX(p.facing === -1);
        g.fillStyle(p.kind === "lauki" ? 9232458 : 16777215, 0.28);
        g.fillCircle(p.x - p.vx * 0.02, p.y - p.vy * 0.02, p.kind === "lauki" ? 20 : 24);
      }
      for (const [id, img] of this.projectileSprites.entries()) {
        if (!activeIds.has(id)) {
          img.destroy();
          this.projectileSprites.delete(id);
        }
      }
      for (const pt of this.particles) {
        g.fillStyle(pt.color, pt.alpha);
        if (pt.kind === "spark" || pt.kind === "gourd") {
          g.fillCircle(pt.x, pt.y, pt.size * 0.65);
          g.lineStyle(2, 1708296, pt.alpha * 0.75);
          g.strokeCircle(pt.x, pt.y, pt.size * 0.65);
        } else {
          g.fillCircle(pt.x, pt.y, pt.size * 0.55);
        }
      }
    }
    renderHitboxes() {
      const g = this.hitboxGfx;
      g.clear();
      if (!this.showHitboxes) return;
      for (const f of this.engine.fighters) {
        const pb = this.engine.getPushbox(f);
        g.lineStyle(2, 16770125, 0.85);
        g.strokeRect(pb.x, pb.y, pb.w, pb.h);
        const hurt = this.engine.getHurtbox(f);
        g.fillStyle(2678886, 0.22);
        g.lineStyle(2.5, 2678886, 0.95);
        g.fillRect(hurt.x, hurt.y, hurt.w, hurt.h);
        g.strokeRect(hurt.x, hurt.y, hurt.w, hurt.h);
        const hit = this.engine.getActiveHitbox(f);
        if (hit) {
          g.fillStyle(16723524, 0.34);
          g.lineStyle(3, 16723524, 1);
          g.fillRect(hit.x, hit.y, hit.w, hit.h);
          g.strokeRect(hit.x, hit.y, hit.w, hit.h);
        }
      }
      for (const p of this.engine.projectiles) {
        const box = this.engine.getProjectileBox(p);
        g.fillStyle(3400447, 0.28);
        g.lineStyle(2.5, 3400447, 1);
        g.fillRect(box.x, box.y, box.w, box.h);
        g.strokeRect(box.x, box.y, box.w, box.h);
      }
    }
    renderHUD(time) {
      const g = this.hudGfx;
      g.clear();
      const f0 = this.engine.fighters[0];
      const f1 = this.engine.fighters[1];
      const p1Key = f0.state === "victory" ? "portrait_pradhan_normal" : f0.angryPortraitFrames > 0 || f0.state === "hitstun" || f0.state === "stunned" || f0.state === "knockdown" ? "portrait_pradhan_angry" : f0.superMeter >= f0.maxSuper ? "portrait_pradhan_alt" : "portrait_pradhan_normal";
      if (this.p1Port.texture.key !== p1Key) this.p1Port.setTexture(p1Key);
      const p2Key = f1.state === "victory" ? "portrait_banrakas_alt" : f1.angryPortraitFrames > 0 || f1.state === "hitstun" || f1.state === "stunned" || f1.state === "knockdown" ? "portrait_banrakas_angry" : f1.superMeter >= f1.maxSuper ? "portrait_banrakas_alt" : "portrait_banrakas_normal";
      if (this.p2Port.texture.key !== p2Key) this.p2Port.setTexture(p2Key);
      const applyPortraitWobble = (img, baseSize, baseY, active, phaseOffset) => {
        if (active) {
          const wobAngle = Math.sin(time * 0.014 + phaseOffset) * 14;
          const squash = Math.sin(time * 0.022 + phaseOffset) * 0.1;
          const bounce = Math.abs(Math.sin(time * 0.011 + phaseOffset)) * 10;
          img.setAngle(wobAngle);
          img.setDisplaySize(baseSize * (1 + squash), baseSize * (1 - squash));
          img.setY(baseY - bounce);
        } else {
          img.setAngle(0);
          img.setDisplaySize(baseSize, baseSize);
          img.setY(baseY);
        }
      };
      applyPortraitWobble(this.p1Port, 86, 56, f0.state === "victory", 0);
      applyPortraitWobble(this.p2Port, 86, 56, f1.state === "victory", 1.2);
      if (this.screenState === "gameover") {
        applyPortraitWobble(this.gameOverWinnerPortrait, 140, 232, true, 0.7);
      }
      g.fillStyle(2759182, 0.9);
      g.lineStyle(4, 16041008, 1);
      g.fillRoundedRect(20, 12, 92, 88, 10);
      g.strokeRoundedRect(20, 12, 92, 88, 10);
      g.lineStyle(4, 15235886, 1);
      g.fillRoundedRect(STAGE_WIDTH - 112, 12, 92, 88, 10);
      g.strokeRoundedRect(STAGE_WIDTH - 112, 12, 92, 88, 10);
      g.fillStyle(2759182, 0.94);
      g.lineStyle(4, 16041008, 1);
      g.fillRoundedRect(STAGE_WIDTH / 2 - 46, 16, 92, 66, 12);
      g.strokeRoundedRect(STAGE_WIDTH / 2 - 46, 16, 92, 66, 12);
      const barW = 468;
      const barH = 28;
      const barY = 50;
      const p1X = 118;
      g.fillStyle(2364429, 0.92);
      g.fillRoundedRect(p1X, barY, barW, barH, 6);
      const p1DispPct = Math.max(0, f0.displayHp / f0.maxHp);
      const p1HpPct = Math.max(0, f0.hp / f0.maxHp);
      if (p1DispPct > 0) {
        g.fillStyle(16763196, 1);
        g.fillRoundedRect(p1X + barW * (1 - p1DispPct), barY + 2, barW * p1DispPct, barH - 4, 4);
      }
      if (p1HpPct > 0) {
        g.fillStyle(p1HpPct < 0.25 ? 16728642 : 3135070, 1);
        g.fillRoundedRect(p1X + barW * (1 - p1HpPct), barY + 2, barW * p1HpPct, barH - 4, 4);
      }
      g.lineStyle(3.5, 1708040, 1);
      g.strokeRoundedRect(p1X, barY, barW, barH, 6);
      const p2X = STAGE_WIDTH - 118 - barW;
      g.fillStyle(2364429, 0.92);
      g.fillRoundedRect(p2X, barY, barW, barH, 6);
      const p2DispPct = Math.max(0, f1.displayHp / f1.maxHp);
      const p2HpPct = Math.max(0, f1.hp / f1.maxHp);
      if (p2DispPct > 0) {
        g.fillStyle(16763196, 1);
        g.fillRoundedRect(p2X, barY + 2, barW * p2DispPct, barH - 4, 4);
      }
      if (p2HpPct > 0) {
        g.fillStyle(p2HpPct < 0.25 ? 16728642 : 3135070, 1);
        g.fillRoundedRect(p2X, barY + 2, barW * p2HpPct, barH - 4, 4);
      }
      g.lineStyle(3.5, 1708040, 1);
      g.strokeRoundedRect(p2X, barY, barW, barH, 6);
      for (let i = 0; i < 2; i++) {
        const ox1 = 568 - i * 26;
        g.fillStyle(f0.roundsWon > i ? 16767306 : 3876890, 1);
        g.lineStyle(2.5, 1708040, 1);
        g.fillCircle(ox1, 32, 8.5);
        g.strokeCircle(ox1, 32, 8.5);
        const ox2 = STAGE_WIDTH - 568 + i * 26;
        g.fillStyle(f1.roundsWon > i ? 16751690 : 3876890, 1);
        g.fillCircle(ox2, 32, 8.5);
        g.strokeCircle(ox2, 32, 8.5);
      }
      const sW = 246;
      const sH = 18;
      const sY = 668;
      const pulse = 0.75 + 0.25 * Math.sin(time * 0.015);
      const p1SuperPct = f0.superMeter / f0.maxSuper;
      g.fillStyle(2496268, 0.92);
      g.fillRoundedRect(24, sY, sW, sH, 6);
      if (p1SuperPct > 0) {
        g.fillStyle(p1SuperPct >= 1 ? 16769625 : 3907327, p1SuperPct >= 1 ? pulse : 0.95);
        g.fillRoundedRect(26, sY + 2, (sW - 4) * p1SuperPct, sH - 4, 4);
      }
      g.lineStyle(3, 1708040, 1);
      g.strokeRoundedRect(24, sY, sW, sH, 6);
      this.p1SuperReadyText.setVisible(p1SuperPct >= 1);
      const p2SuperPct = f1.superMeter / f1.maxSuper;
      const p2SX = STAGE_WIDTH - 24 - sW;
      g.fillStyle(2496268, 0.92);
      g.fillRoundedRect(p2SX, sY, sW, sH, 6);
      if (p2SuperPct > 0) {
        g.fillStyle(p2SuperPct >= 1 ? 16751690 : 3907327, p2SuperPct >= 1 ? pulse : 0.95);
        const fillW = (sW - 4) * p2SuperPct;
        g.fillRoundedRect(p2SX + sW - 2 - fillW, sY + 2, fillW, sH - 4, 4);
      }
      g.lineStyle(3, 1708040, 1);
      g.strokeRoundedRect(p2SX, sY, sW, sH, 6);
      this.p2SuperReadyText.setVisible(p2SuperPct >= 1);
      const secs = Math.ceil(this.engine.roundTimer);
      this.timerText.setText(secs.toString().padStart(2, "0"));
      this.timerText.setColor(secs <= 10 ? "#ff6454" : "#fff8e2");
      this.p1ComboText.setText(f0.comboCount >= 2 ? `${f0.comboCount} HIT COMBO!` : "");
      this.p2ComboText.setText(f1.comboCount >= 2 ? `${f1.comboCount} HIT COMBO!` : "");
    }
    computeLayoutTransform(vw, vh) {
      const scale = Math.min(vw / STAGE_WIDTH, vh / STAGE_HEIGHT);
      const x = (vw - STAGE_WIDTH * scale) * 0.5;
      const y = (vh - STAGE_HEIGHT * scale) * 0.5;
      return { scale, x, y };
    }
    updateLayout(vw, vh) {
      const { scale, x, y } = this.computeLayoutTransform(vw, vh);
      this.worldContainer.setScale(scale);
      this.worldContainer.setPosition(x, y);
    }
    registerWindowHandle() {
      const scene = this;
      window.game = {
        get state() {
          const f0 = scene.engine.fighters[0];
          const f1 = scene.engine.fighters[1];
          return {
            screen: scene.screenState,
            mode: scene.mode,
            round: scene.engine.round,
            roundPhase: scene.engine.roundPhase,
            timer: Math.ceil(scene.engine.roundTimer),
            score: scene.engine.score,
            lives: Math.max(0, 2 - f1.roundsWon),
            showHitboxes: scene.showHitboxes,
            muted: scene.soundBank.isMuted(),
            player: {
              x: Math.round(f0.x),
              y: Math.round(f0.y),
              hp: f0.hp,
              superMeter: f0.superMeter,
              state: f0.state,
              roundsWon: f0.roundsWon
            },
            opponent: {
              x: Math.round(f1.x),
              y: Math.round(f1.y),
              hp: f1.hp,
              superMeter: f1.superMeter,
              state: f1.state,
              roundsWon: f1.roundsWon
            },
            winner: scene.engine.matchWinner
          };
        },
        sim(seconds) {
          const ticks = Math.max(1, Math.round(seconds * 60));
          for (let i = 0; i < ticks; i++) {
            scene.stepSimulationTick();
          }
        },
        pause() {
          scene.scene.pause();
        },
        resume() {
          scene.scene.resume();
        },
        startMatch(mode) {
          scene.startMatch(mode ?? "1p");
        },
        toggleHitboxes() {
          scene.toggleHitboxes();
        }
      };
    }
  };

  // src/main.ts
  var config = {
    type: import_phaser4.default.AUTO,
    parent: "game-container",
    backgroundColor: "#2b1e14",
    scale: {
      mode: import_phaser4.default.Scale.RESIZE,
      width: window.innerWidth,
      height: window.innerHeight
    },
    render: {
      antialias: true,
      mipmapFilter: "LINEAR_MIPMAP_LINEAR"
    },
    scene: [BootScene, FightScene]
  };
  var game = new import_phaser4.default.Game(config);
  window.addEventListener("webglcontextlost", (ev) => {
    ev.preventDefault();
  });
  window.addEventListener("webglcontextrestored", () => {
    if (game.isBooted) {
      game.scale.refresh();
    }
  });
})();
//# sourceMappingURL=data:application/json;base64,ewogICJ2ZXJzaW9uIjogMywKICAic291cmNlcyI6IFsiLi4vLi4vdG1wL3BmLWJ1aWxkLXBoYXNlci1zaGltLW1xeTVEby9waGFzZXItZ2xvYmFsLXNoaW0uY2pzIiwgIi4uL3NyYy9tYWluLnRzIiwgIi4uL3NyYy9zY2VuZXMvQm9vdFNjZW5lLnRzIiwgIi4uLy4uL29wdC9waWxsb3dmb3J0L3dlYi1raXQvcGxhdGZvcm0udHMiLCAiLi4vLi4vb3B0L3BpbGxvd2ZvcnQvd2ViLWtpdC9hdWRpby50cyIsICIuLi9zcmMvYXVkaW8vc2Z4LnRzIiwgIi4uL3NyYy9zY2VuZXMvRmlnaHRTY2VuZS50cyIsICIuLi9zcmMvZGF0YS9tb3Zlcy50cyIsICIuLi9zcmMvY29tYmF0L0NvbWJhdEVuZ2luZS50cyIsICIuLi9zcmMvYWkvRmlnaHRlckFJLnRzIiwgIi4uL3NyYy9maWdodGVycy9GaWdodGVyUmlnLnRzIiwgIi4uL3NyYy9hbWJpZW50L1RhYmVsYUFtYmllbmNlLnRzIl0sCiAgInNvdXJjZXNDb250ZW50IjogWyJtb2R1bGUuZXhwb3J0cyA9IGdsb2JhbFRoaXMuUGhhc2VyO1xuIiwgImltcG9ydCBQaGFzZXIgZnJvbSAncGhhc2VyJztcbmltcG9ydCB7IEJvb3RTY2VuZSB9IGZyb20gJy4vc2NlbmVzL0Jvb3RTY2VuZSc7XG5pbXBvcnQgeyBGaWdodFNjZW5lIH0gZnJvbSAnLi9zY2VuZXMvRmlnaHRTY2VuZSc7XG5cbmNvbnN0IGNvbmZpZzogUGhhc2VyLlR5cGVzLkNvcmUuR2FtZUNvbmZpZyA9IHtcbiAgdHlwZTogUGhhc2VyLkFVVE8sXG4gIHBhcmVudDogJ2dhbWUtY29udGFpbmVyJyxcbiAgYmFja2dyb3VuZENvbG9yOiAnIzJiMWUxNCcsXG4gIHNjYWxlOiB7XG4gICAgbW9kZTogUGhhc2VyLlNjYWxlLlJFU0laRSxcbiAgICB3aWR0aDogd2luZG93LmlubmVyV2lkdGgsXG4gICAgaGVpZ2h0OiB3aW5kb3cuaW5uZXJIZWlnaHQsXG4gIH0sXG4gIHJlbmRlcjoge1xuICAgIGFudGlhbGlhczogdHJ1ZSxcbiAgICBtaXBtYXBGaWx0ZXI6ICdMSU5FQVJfTUlQTUFQX0xJTkVBUicsXG4gIH0sXG4gIHNjZW5lOiBbQm9vdFNjZW5lLCBGaWdodFNjZW5lXSxcbn07XG5cbmNvbnN0IGdhbWUgPSBuZXcgUGhhc2VyLkdhbWUoY29uZmlnKTtcblxud2luZG93LmFkZEV2ZW50TGlzdGVuZXIoJ3dlYmdsY29udGV4dGxvc3QnLCAoZXYpID0+IHtcbiAgZXYucHJldmVudERlZmF1bHQoKTtcbn0pO1xuXG53aW5kb3cuYWRkRXZlbnRMaXN0ZW5lcignd2ViZ2xjb250ZXh0cmVzdG9yZWQnLCAoKSA9PiB7XG4gIGlmIChnYW1lLmlzQm9vdGVkKSB7XG4gICAgZ2FtZS5zY2FsZS5yZWZyZXNoKCk7XG4gIH1cbn0pO1xuIiwgImltcG9ydCBQaGFzZXIgZnJvbSAncGhhc2VyJztcbmltcG9ydCB7IFNvdW5kQmFuayB9IGZyb20gJy4uL2F1ZGlvL3NmeCc7XG5cbmNvbnN0IFBSQURIQU5fUE9TRVMgPSBbXG4gICdzdGFuY2UnLFxuICAnZ3VhcmQnLFxuICAnd2luZHVwJyxcbiAgJ3N3aW5nJyxcbiAgJ2tpY2snLFxuICAnYmxvY2snLFxuICAnc3R1bWJsZScsXG4gICdodXJ0JyxcbiAgJ2tvJyxcbiAgJ3ZpY3RvcnlfYm9keScsXG5dIGFzIGNvbnN0O1xuXG5jb25zdCBCQU5SQUtBU19QT1NFUyA9IFtcbiAgJ3N0YW5jZScsXG4gICdndWFyZCcsXG4gICd3aW5kdXAnLFxuICAnc3dpbmcnLFxuICAna2ljaycsXG4gICdibG9jaycsXG4gICd0YW50cnVtJyxcbiAgJ2h1cnQnLFxuICAna28nLFxuICAndmljdG9yeV9ib2R5Jyxcbl0gYXMgY29uc3Q7XG5cbmV4cG9ydCBjbGFzcyBCb290U2NlbmUgZXh0ZW5kcyBQaGFzZXIuU2NlbmUge1xuICBjb25zdHJ1Y3RvcigpIHtcbiAgICBzdXBlcignQm9vdFNjZW5lJyk7XG4gIH1cblxuICBwcmVsb2FkKCk6IHZvaWQge1xuICAgIGNvbnN0IHsgd2lkdGgsIGhlaWdodCB9ID0gdGhpcy5zY2FsZTtcbiAgICBjb25zdCBsYWJlbCA9IHRoaXMuYWRkXG4gICAgICAudGV4dCh3aWR0aCAvIDIsIGhlaWdodCAvIDIgLSAyMiwgJ0xPQURJTkcgVklMTEFHRSBQQU5DSEFZQVQuLi4nLCB7XG4gICAgICAgIGZvbnRGYW1pbHk6ICdDaGFrcmFQZXRjaCwgc2Fucy1zZXJpZicsXG4gICAgICAgIGZvbnRTaXplOiAnMjRweCcsXG4gICAgICAgIGNvbG9yOiAnI2Y0YzQzMCcsXG4gICAgICB9KVxuICAgICAgLnNldE9yaWdpbigwLjUpO1xuXG4gICAgY29uc3QgYmFyVyA9IE1hdGgubWluKDM2MCwgd2lkdGggKiAwLjY1KTtcbiAgICBjb25zdCBiYXJIID0gMTQ7XG4gICAgY29uc3QgYmFyQmcgPSB0aGlzLmFkZFxuICAgICAgLnJlY3RhbmdsZSh3aWR0aCAvIDIsIGhlaWdodCAvIDIgKyAxNiwgYmFyVywgYmFySCwgMHgzYjI2MTYpXG4gICAgICAuc2V0U3Ryb2tlU3R5bGUoMiwgMHhmNGM0MzAsIDAuOSk7XG4gICAgY29uc3QgYmFyRmlsbCA9IHRoaXMuYWRkXG4gICAgICAucmVjdGFuZ2xlKHdpZHRoIC8gMiAtIGJhclcgLyAyICsgMiwgaGVpZ2h0IC8gMiArIDE2LCA0LCBiYXJIIC0gNCwgMHhmNGM0MzApXG4gICAgICAuc2V0T3JpZ2luKDAsIDAuNSk7XG5cbiAgICB0aGlzLmxvYWQub24oJ3Byb2dyZXNzJywgKHBjdDogbnVtYmVyKSA9PiB7XG4gICAgICBiYXJGaWxsLndpZHRoID0gTWF0aC5tYXgoNCwgKGJhclcgLSA0KSAqIHBjdCk7XG4gICAgfSk7XG5cbiAgICB0aGlzLmxvYWQub24oJ2NvbXBsZXRlJywgKCkgPT4ge1xuICAgICAgbGFiZWwuZGVzdHJveSgpO1xuICAgICAgYmFyQmcuZGVzdHJveSgpO1xuICAgICAgYmFyRmlsbC5kZXN0cm95KCk7XG4gICAgfSk7XG5cbiAgICAvLyBBZnRlcm5vb24gdmlsbGFnZSBzdGFnZSBiYWNrZHJvcFxuICAgIHRoaXMubG9hZC5pbWFnZSgnYmdfcGFuY2hheWF0JywgJ2Fzc2V0cy9iYWNrZ3JvdW5kcy9wYW5jaGF5YXRfYWZ0ZXJub29uLnBuZycpO1xuXG4gICAgLy8gUG9ydHJhaXRzIChub3JtYWwsIGFuZ3J5IG9uIGhpdCwgYWx0KVxuICAgIHRoaXMubG9hZC5pbWFnZSgncG9ydHJhaXRfcHJhZGhhbl9ub3JtYWwnLCAnYXNzZXRzL3BvcnRyYWl0cy9wcmFkaGFuX25vcm1hbC5wbmcnKTtcbiAgICB0aGlzLmxvYWQuaW1hZ2UoJ3BvcnRyYWl0X3ByYWRoYW5fYW5ncnknLCAnYXNzZXRzL3BvcnRyYWl0cy9wcmFkaGFuX2FuZ3J5LnBuZycpO1xuICAgIHRoaXMubG9hZC5pbWFnZSgncG9ydHJhaXRfcHJhZGhhbl9hbHQnLCAnYXNzZXRzL3BvcnRyYWl0cy9wcmFkaGFuX2FsdC5wbmcnKTtcbiAgICB0aGlzLmxvYWQuaW1hZ2UoJ3BvcnRyYWl0X2JhbnJha2FzX25vcm1hbCcsICdhc3NldHMvcG9ydHJhaXRzL2JhbnJha2FzX25vcm1hbC5wbmcnKTtcbiAgICB0aGlzLmxvYWQuaW1hZ2UoJ3BvcnRyYWl0X2JhbnJha2FzX2FuZ3J5JywgJ2Fzc2V0cy9wb3J0cmFpdHMvYmFucmFrYXNfYW5ncnkucG5nJyk7XG4gICAgdGhpcy5sb2FkLmltYWdlKCdwb3J0cmFpdF9iYW5yYWthc19hbHQnLCAnYXNzZXRzL3BvcnRyYWl0cy9iYW5yYWthc19hbHQucG5nJyk7XG5cbiAgICAvLyBDdXQtb3V0IGZpZ2h0ZXIgcG9zZXMgKDUxMng1MTIgUE9ULCBib3R0b20tY2VudGVyIGFuY2hvcmVkKVxuICAgIGZvciAoY29uc3QgcG9zZSBvZiBQUkFESEFOX1BPU0VTKSB7XG4gICAgICB0aGlzLmxvYWQuaW1hZ2UoYHByYWRoYW5fJHtwb3NlfWAsIGBhc3NldHMvc3ByaXRlcy9wcmFkaGFuXyR7cG9zZX0ucG5nYCk7XG4gICAgfVxuICAgIGZvciAoY29uc3QgcG9zZSBvZiBCQU5SQUtBU19QT1NFUykge1xuICAgICAgdGhpcy5sb2FkLmltYWdlKGBiYW5yYWthc18ke3Bvc2V9YCwgYGFzc2V0cy9zcHJpdGVzL2JhbnJha2FzXyR7cG9zZX0ucG5nYCk7XG4gICAgfVxuICAgIGZvciAobGV0IGkgPSAwOyBpIDwgNzsgaSsrKSB7XG4gICAgICB0aGlzLmxvYWQuaW1hZ2UoYHByYWRoYW5fd2Fsa18ke2l9YCwgYGFzc2V0cy9zcHJpdGVzL3ByYWRoYW5fd2Fsa18ke2l9LnBuZ2ApO1xuICAgICAgdGhpcy5sb2FkLmltYWdlKGBiYW5yYWthc193YWxrXyR7aX1gLCBgYXNzZXRzL3Nwcml0ZXMvYmFucmFrYXNfd2Fsa18ke2l9LnBuZ2ApO1xuICAgIH1cblxuICAgIC8vIFdlYXBvbnMgJiBzcGVjaWFsIHByb2plY3RpbGUgcHJvcHNcbiAgICB0aGlzLmxvYWQuaW1hZ2UoJ3Byb3BfbGF1a2knLCAnYXNzZXRzL3Nwcml0ZXMvcHJvcF9sYXVraS5wbmcnKTtcbiAgICB0aGlzLmxvYWQuaW1hZ2UoJ3Byb3BfY29va2VyJywgJ2Fzc2V0cy9zcHJpdGVzL3Byb3BfY29va2VyLnBuZycpO1xuICAgIHRoaXMubG9hZC5pbWFnZSgncHJvcF9icm9vbScsICdhc3NldHMvc3ByaXRlcy9wcm9wX2Jyb29tLnBuZycpO1xuICAgIHRoaXMubG9hZC5pbWFnZSgncHJvcF9iYW1ib28nLCAnYXNzZXRzL3Nwcml0ZXMvcHJvcF9iYW1ib28ucG5nJyk7XG4gIH1cblxuICBjcmVhdGUoKTogdm9pZCB7XG4gICAgY29uc3Qgc291bmRCYW5rID0gbmV3IFNvdW5kQmFuaygpO1xuICAgIHRoaXMucmVnaXN0cnkuc2V0KCdzb3VuZEJhbmsnLCBzb3VuZEJhbmspO1xuICAgIHZvaWQgc291bmRCYW5rLnByZWxvYWQoKTtcblxuICAgIGNvbnN0IHN0YXJ0RmlnaHRTY2VuZSA9ICgpID0+IHtcbiAgICAgIHRoaXMuc2NlbmUuc3RhcnQoJ0ZpZ2h0U2NlbmUnKTtcbiAgICB9O1xuXG4gICAgaWYgKGRvY3VtZW50LmZvbnRzICYmIGRvY3VtZW50LmZvbnRzLnJlYWR5KSB7XG4gICAgICBkb2N1bWVudC5mb250cy5yZWFkeS50aGVuKHN0YXJ0RmlnaHRTY2VuZSwgc3RhcnRGaWdodFNjZW5lKTtcbiAgICB9IGVsc2Uge1xuICAgICAgc3RhcnRGaWdodFNjZW5lKCk7XG4gICAgfVxuICB9XG59XG4iLCAiLyoqXG4gKiBAZmlsZW92ZXJ2aWV3IFBsYXRmb3JtIHN0b3JhZ2UsIGF1dG8tc2F2ZSwgYW5kIHRvdWNoLWdhbWVwYWQgaGVscGVycyBmb3JcbiAqIFBpbGxvd2ZvcnQgV2ViIGdhbWVzLlxuICpcbiAqIFdyYXBzIGB3aW5kb3cucGlsbG93Zm9ydD8uc3RvcmFnZWAgKHdpdGggYSBzYWZlIGBsb2NhbFN0b3JhZ2VgIGZhbGxiYWNrIGZvclxuICogbG9jYWwgcGxheXRlc3RzIGFuZCBzdGFuZGFsb25lIHByZXZpZXdzKSBhbmQgYHdpbmRvdy5waWxsb3dmb3J0Py5nYW1lcGFkYFxuICogc28gZ2FtZXMgZG8gbm90IG5lZWQgdG8gcmUtaW1wbGVtZW50IHBlcnNpc3RlbmNlIHBsdW1iaW5nIG9yIHJlYWQgU0RLIGAuZC50c2BcbiAqIGZpbGVzIG9uIGV2ZXJ5IGJ1aWxkLlxuICovXG5cbi8qKiBBIHRvdWNoLWdhbWVwYWQgYnV0dG9uIHNwZWMgbWF0Y2hpbmcgYHBpbGxvd2ZvcnQvZ2FtZXBhZC5kLnRzYC4gKi9cbmV4cG9ydCB0eXBlIEdhbWVwYWRCdXR0b24gPSB0cnVlIHwgc3RyaW5nIHwge2xhYmVsOiBzdHJpbmc7IGtleTogc3RyaW5nfTtcblxuLyoqIFRvdWNoLWdhbWVwYWQgY29udHJvbCBsYXlvdXQgbWF0Y2hpbmcgYHBpbGxvd2ZvcnQvZ2FtZXBhZC5kLnRzYC4gKi9cbmV4cG9ydCBpbnRlcmZhY2UgR2FtZXBhZENvbnRyb2xzIHtcbiAgZHBhZD86IHRydWUgfCAnYXJyb3dzJyB8ICd3YXNkJztcbiAgYT86IEdhbWVwYWRCdXR0b247XG4gIGI/OiBHYW1lcGFkQnV0dG9uO1xuICB4PzogR2FtZXBhZEJ1dHRvbjtcbiAgeT86IEdhbWVwYWRCdXR0b247XG4gIGxvb2s/OiAoZHg6IG51bWJlciwgZHk6IG51bWJlcikgPT4gdm9pZDtcbiAgem9vbT86IHRydWU7XG59XG5cbi8qKiBPcHRpb25zIGZvciByZWdpc3RlckF1dG9TYXZlKCksIG1hdGNoaW5nIGBwaWxsb3dmb3J0L3N0b3JhZ2UuZC50c2AuICovXG5leHBvcnQgaW50ZXJmYWNlIEF1dG9TYXZlT3B0aW9ucyB7XG4gIC8qKiBQZXJpb2RpYyBzYXZlIGludGVydmFsIGluIG1zIChkZWZhdWx0IDEwMDAwLCBtaW4gMTAwMDsgMCBkaXNhYmxlcykuICovXG4gIGludGVydmFsTXM/OiBudW1iZXI7XG4gIC8qKiBXaGVuIHNldCwgcGVyc2lzdHMgdGhlIGNhbGxiYWNrJ3MgcmV0dXJuIHZhbHVlIHVuZGVyIHRoaXMgc2luZ2xlIGtleS4gKi9cbiAga2V5Pzogc3RyaW5nO1xufVxuXG4vKiogQ2FsbGJhY2sgcGFzc2VkIHRvIHJlZ2lzdGVyQXV0b1NhdmUoKS4gKi9cbmV4cG9ydCB0eXBlIEF1dG9TYXZlQ2FsbGJhY2sgPSAoXG4gIHJlYXNvbjogc3RyaW5nLFxuKSA9PlxuICB8IFJlY29yZDxzdHJpbmcsIHVua25vd24+XG4gIHwgdW5rbm93blxuICB8IHZvaWRcbiAgfCBQcm9taXNlPFJlY29yZDxzdHJpbmcsIHVua25vd24+IHwgdW5rbm93biB8IHZvaWQ+O1xuXG5pbnRlcmZhY2UgUGlsbG93Zm9ydFN0b3JhZ2Uge1xuICBnZXQ8VCA9IHVua25vd24+KGtleTogc3RyaW5nLCBkZWZhdWx0VmFsdWU/OiBUKTogUHJvbWlzZTxUIHwgbnVsbD47XG4gIHNldDxUPihrZXk6IHN0cmluZywgdmFsdWU6IFQpOiBQcm9taXNlPFQ+O1xuICBkZWxldGUoa2V5OiBzdHJpbmcpOiBQcm9taXNlPHZvaWQ+O1xuICBvbkF1dG9TYXZlKGNhbGxiYWNrOiBBdXRvU2F2ZUNhbGxiYWNrLCBvcHRpb25zPzogQXV0b1NhdmVPcHRpb25zKTogKCkgPT4gdm9pZDtcbn1cblxuaW50ZXJmYWNlIFBpbGxvd2ZvcnRHbG9iYWwge1xuICBzdG9yYWdlPzogUGlsbG93Zm9ydFN0b3JhZ2U7XG4gIGdhbWVwYWQ/OiB7XG4gICAgc2V0Q29udHJvbHMoY29udHJvbHM6IEdhbWVwYWRDb250cm9scyB8IG51bGwpOiB2b2lkO1xuICB9O1xufVxuXG4vKipcbiAqIE1heCB0aW1lIChtcykgdG8gd2FpdCBmb3IgdGhlIHBhcmVudC1mcmFtZSBzdG9yYWdlIGJyaWRnZSBiZWZvcmUgZmFsbGluZyBiYWNrXG4gKiB0byBgbG9jYWxTdG9yYWdlYC4gUHJldmVudHMgMTVzIGZyZWV6ZXMgd2hlbiBhIGdhbWUgaXMgZW1iZWRkZWQgaW4gYW4gaWZyYW1lXG4gKiB3aXRob3V0IFBpbGxvd2ZvcnQncyBzdG9yYWdlIGhvc3QgKGUuZy4gWmlwbGluZSBTeFMgb3IgQ3Jvd2RQaXgpLlxuICovXG5jb25zdCBIT1NUX1NUT1JBR0VfVElNRU9VVF9NUyA9IDIwMDA7XG5cbi8qKiBTdG9yYWdlIGluc3RhbmNlcyB0aGF0IHRpbWVkIG91dCB3aXRoIG5vIGhvc3QgcmVzcG9uZGVyIChjaXJjdWl0IGJyZWFrZXIpLiAqL1xuY29uc3QgdGltZWRPdXRTdG9yYWdlcyA9IG5ldyBXZWFrU2V0PFBpbGxvd2ZvcnRTdG9yYWdlPigpO1xuXG5mdW5jdGlvbiBnZXRQaWxsb3dmb3J0KCk6IFBpbGxvd2ZvcnRHbG9iYWwgfCB1bmRlZmluZWQge1xuICByZXR1cm4gKGdsb2JhbFRoaXMgYXMge3BpbGxvd2ZvcnQ/OiBQaWxsb3dmb3J0R2xvYmFsfSkucGlsbG93Zm9ydDtcbn1cblxuZnVuY3Rpb24gY2FsbEhvc3RTdG9yYWdlPFQ+KFxuICBzdG9yYWdlOiBQaWxsb3dmb3J0U3RvcmFnZSxcbiAgZm46ICgpID0+IFByb21pc2U8VD4sXG4pOiBQcm9taXNlPFQ+IHtcbiAgaWYgKHRpbWVkT3V0U3RvcmFnZXMuaGFzKHN0b3JhZ2UpKSB7XG4gICAgcmV0dXJuIFByb21pc2UucmVqZWN0KG5ldyBFcnJvcignSG9zdCBzdG9yYWdlIHRpbWVkIG91dCcpKTtcbiAgfVxuICByZXR1cm4gbmV3IFByb21pc2U8VD4oKHJlc29sdmUsIHJlamVjdCkgPT4ge1xuICAgIGxldCBzZXR0bGVkID0gZmFsc2U7XG4gICAgY29uc3QgdGltZXIgPSBzZXRUaW1lb3V0KCgpID0+IHtcbiAgICAgIGlmIChzZXR0bGVkKSByZXR1cm47XG4gICAgICBzZXR0bGVkID0gdHJ1ZTtcbiAgICAgIHRpbWVkT3V0U3RvcmFnZXMuYWRkKHN0b3JhZ2UpO1xuICAgICAgY29uc29sZS53YXJuKFxuICAgICAgICAnW3dlYi1raXRdIGhvc3Qgc3RvcmFnZSB0aW1lZCBvdXQ7IGZhbGxpbmcgYmFjayB0byBsb2NhbFN0b3JhZ2UgZm9yIHRoaXMgc2Vzc2lvbi4nLFxuICAgICAgKTtcbiAgICAgIHJlamVjdChuZXcgRXJyb3IoJ0hvc3Qgc3RvcmFnZSB0aW1lZCBvdXQnKSk7XG4gICAgfSwgSE9TVF9TVE9SQUdFX1RJTUVPVVRfTVMpO1xuXG4gICAgUHJvbWlzZS5yZXNvbHZlKClcbiAgICAgIC50aGVuKGZuKVxuICAgICAgLnRoZW4oXG4gICAgICAgICh2YWx1ZSkgPT4ge1xuICAgICAgICAgIGNsZWFyVGltZW91dCh0aW1lcik7XG4gICAgICAgICAgaWYgKCFzZXR0bGVkKSB7XG4gICAgICAgICAgICBzZXR0bGVkID0gdHJ1ZTtcbiAgICAgICAgICAgIHJlc29sdmUodmFsdWUpO1xuICAgICAgICAgIH1cbiAgICAgICAgfSxcbiAgICAgICAgKGVycikgPT4ge1xuICAgICAgICAgIGNsZWFyVGltZW91dCh0aW1lcik7XG4gICAgICAgICAgaWYgKCFzZXR0bGVkKSB7XG4gICAgICAgICAgICBzZXR0bGVkID0gdHJ1ZTtcbiAgICAgICAgICAgIHJlamVjdChlcnIpO1xuICAgICAgICAgIH1cbiAgICAgICAgfSxcbiAgICAgICk7XG4gIH0pO1xufVxuXG5mdW5jdGlvbiByZWFkTG9jYWxTdG9yYWdlPFQ+KGtleTogc3RyaW5nLCBkZWZhdWx0VmFsdWU6IFQpOiBUIHtcbiAgdHJ5IHtcbiAgICBjb25zdCByYXcgPSBnbG9iYWxUaGlzLmxvY2FsU3RvcmFnZT8uZ2V0SXRlbShrZXkpO1xuICAgIGlmIChyYXcgPT09IG51bGwgfHwgcmF3ID09PSB1bmRlZmluZWQpIHJldHVybiBkZWZhdWx0VmFsdWU7XG4gICAgcmV0dXJuIEpTT04ucGFyc2UocmF3KSBhcyBUO1xuICB9IGNhdGNoIHtcbiAgICByZXR1cm4gZGVmYXVsdFZhbHVlO1xuICB9XG59XG5cbmZ1bmN0aW9uIHdyaXRlTG9jYWxTdG9yYWdlKGtleTogc3RyaW5nLCB2YWx1ZTogdW5rbm93bik6IHZvaWQge1xuICB0cnkge1xuICAgIGlmICh2YWx1ZSA9PT0gdW5kZWZpbmVkKSB7XG4gICAgICBnbG9iYWxUaGlzLmxvY2FsU3RvcmFnZT8ucmVtb3ZlSXRlbShrZXkpO1xuICAgICAgcmV0dXJuO1xuICAgIH1cbiAgICBjb25zdCBzZXJpYWxpemVkID0gSlNPTi5zdHJpbmdpZnkodmFsdWUpO1xuICAgIGlmIChzZXJpYWxpemVkICE9PSB1bmRlZmluZWQpIHtcbiAgICAgIGdsb2JhbFRoaXMubG9jYWxTdG9yYWdlPy5zZXRJdGVtKGtleSwgc2VyaWFsaXplZCk7XG4gICAgfVxuICB9IGNhdGNoIHtcbiAgICAvLyBPcGFxdWUgYmxvYjogaWZyYW1lcyBhbmQgcXVvdGEgZXJyb3JzIHRocm93OyBpZ25vcmUgc2FmZWx5LlxuICB9XG59XG5cbi8qKlxuICogUmVhZHMgcGVyc2lzdGVkIEpTT04gZm9yIGBrZXlgLCBmYWxsaW5nIGJhY2sgdG8gYGxvY2FsU3RvcmFnZWAgYW5kIHRoZW5cbiAqIGBkZWZhdWx0VmFsdWVgIHdoZW4gbWlzc2luZyBvciB1bnJlYWRhYmxlLlxuICovXG5leHBvcnQgYXN5bmMgZnVuY3Rpb24gbG9hZFN0YXRlPFQ+KGtleTogc3RyaW5nLCBkZWZhdWx0VmFsdWU6IFQpOiBQcm9taXNlPFQ+IHtcbiAgY29uc3Qgc3RvcmFnZSA9IGdldFBpbGxvd2ZvcnQoKT8uc3RvcmFnZTtcbiAgaWYgKHN0b3JhZ2U/LmdldCkge1xuICAgIHRyeSB7XG4gICAgICBjb25zdCB2YWx1ZSA9IGF3YWl0IGNhbGxIb3N0U3RvcmFnZShzdG9yYWdlLCAoKSA9PlxuICAgICAgICBzdG9yYWdlLmdldDxUPihrZXksIGRlZmF1bHRWYWx1ZSksXG4gICAgICApO1xuICAgICAgcmV0dXJuIHZhbHVlID09PSBudWxsIHx8IHZhbHVlID09PSB1bmRlZmluZWQgPyBkZWZhdWx0VmFsdWUgOiB2YWx1ZTtcbiAgICB9IGNhdGNoIHtcbiAgICAgIC8vIEZhbGwgdGhyb3VnaCB0byBsb2NhbFN0b3JhZ2UgZmFsbGJhY2suXG4gICAgfVxuICB9XG4gIHJldHVybiByZWFkTG9jYWxTdG9yYWdlKGtleSwgZGVmYXVsdFZhbHVlKTtcbn1cblxuLyoqXG4gKiBQZXJzaXN0cyBKU09OLXNlcmlhbGl6YWJsZSBgdmFsdWVgIHVuZGVyIGBrZXlgIHZpYSBwbGF0Zm9ybSBzdG9yYWdlLCBmYWxsaW5nXG4gKiBiYWNrIHRvIGBsb2NhbFN0b3JhZ2VgLiBOZXZlciB0aHJvd3Mgb24gc3RvcmFnZSB1bmF2YWlsYWJpbGl0eS5cbiAqL1xuZXhwb3J0IGFzeW5jIGZ1bmN0aW9uIHNhdmVTdGF0ZTxUPihrZXk6IHN0cmluZywgdmFsdWU6IFQpOiBQcm9taXNlPFQ+IHtcbiAgY29uc3Qgc3RvcmFnZSA9IGdldFBpbGxvd2ZvcnQoKT8uc3RvcmFnZTtcbiAgaWYgKHN0b3JhZ2U/LnNldCkge1xuICAgIHRyeSB7XG4gICAgICByZXR1cm4gYXdhaXQgY2FsbEhvc3RTdG9yYWdlKHN0b3JhZ2UsICgpID0+IHN0b3JhZ2Uuc2V0KGtleSwgdmFsdWUpKTtcbiAgICB9IGNhdGNoIHtcbiAgICAgIC8vIEZhbGwgdGhyb3VnaCB0byBsb2NhbFN0b3JhZ2UgZmFsbGJhY2suXG4gICAgfVxuICB9XG4gIHdyaXRlTG9jYWxTdG9yYWdlKGtleSwgdmFsdWUpO1xuICByZXR1cm4gdmFsdWU7XG59XG5cbi8qKiBEZWxldGVzIGBrZXlgIGZyb20gcGxhdGZvcm0gc3RvcmFnZSAob3IgYGxvY2FsU3RvcmFnZWAgZmFsbGJhY2spLiAqL1xuZXhwb3J0IGFzeW5jIGZ1bmN0aW9uIGRlbGV0ZVN0YXRlKGtleTogc3RyaW5nKTogUHJvbWlzZTx2b2lkPiB7XG4gIGNvbnN0IHN0b3JhZ2UgPSBnZXRQaWxsb3dmb3J0KCk/LnN0b3JhZ2U7XG4gIGlmIChzdG9yYWdlPy5kZWxldGUpIHtcbiAgICB0cnkge1xuICAgICAgYXdhaXQgY2FsbEhvc3RTdG9yYWdlKHN0b3JhZ2UsICgpID0+IHN0b3JhZ2UuZGVsZXRlKGtleSkpO1xuICAgICAgcmV0dXJuO1xuICAgIH0gY2F0Y2gge1xuICAgICAgLy8gRmFsbCB0aHJvdWdoIHRvIGxvY2FsU3RvcmFnZSBmYWxsYmFjay5cbiAgICB9XG4gIH1cbiAgdHJ5IHtcbiAgICBnbG9iYWxUaGlzLmxvY2FsU3RvcmFnZT8ucmVtb3ZlSXRlbShrZXkpO1xuICB9IGNhdGNoIHtcbiAgICAvLyBJZ25vcmUgaW4gb3BhcXVlIGlmcmFtZXMuXG4gIH1cbn1cblxuZnVuY3Rpb24gbWlycm9yQXV0b1NhdmVUb0xvY2FsU3RvcmFnZShcbiAgZGF0YTogdW5rbm93bixcbiAgb3B0aW9uczogQXV0b1NhdmVPcHRpb25zLFxuKTogdm9pZCB7XG4gIGlmIChkYXRhID09PSB1bmRlZmluZWQgfHwgZGF0YSA9PT0gbnVsbCkgcmV0dXJuO1xuICBpZiAob3B0aW9ucy5rZXkpIHtcbiAgICB3cml0ZUxvY2FsU3RvcmFnZShvcHRpb25zLmtleSwgZGF0YSk7XG4gIH0gZWxzZSBpZiAodHlwZW9mIGRhdGEgPT09ICdvYmplY3QnICYmICFBcnJheS5pc0FycmF5KGRhdGEpKSB7XG4gICAgZm9yIChjb25zdCBbaywgdl0gb2YgT2JqZWN0LmVudHJpZXMoZGF0YSBhcyBSZWNvcmQ8c3RyaW5nLCB1bmtub3duPikpIHtcbiAgICAgIGlmICh2ICE9PSB1bmRlZmluZWQpIHdyaXRlTG9jYWxTdG9yYWdlKGssIHYpO1xuICAgIH1cbiAgfVxufVxuXG5hc3luYyBmdW5jdGlvbiBwZXJzaXN0QXV0b1NhdmVSZXN1bHQoXG4gIGRhdGE6IHVua25vd24sXG4gIG9wdGlvbnM6IEF1dG9TYXZlT3B0aW9ucyxcbik6IFByb21pc2U8dm9pZD4ge1xuICBpZiAoZGF0YSA9PT0gdW5kZWZpbmVkIHx8IGRhdGEgPT09IG51bGwpIHJldHVybjtcbiAgaWYgKG9wdGlvbnMua2V5KSB7XG4gICAgYXdhaXQgc2F2ZVN0YXRlKG9wdGlvbnMua2V5LCBkYXRhKTtcbiAgfSBlbHNlIGlmICh0eXBlb2YgZGF0YSA9PT0gJ29iamVjdCcgJiYgIUFycmF5LmlzQXJyYXkoZGF0YSkpIHtcbiAgICBhd2FpdCBQcm9taXNlLmFsbChcbiAgICAgIE9iamVjdC5lbnRyaWVzKGRhdGEgYXMgUmVjb3JkPHN0cmluZywgdW5rbm93bj4pXG4gICAgICAgIC5maWx0ZXIoKFssIHZdKSA9PiB2ICE9PSB1bmRlZmluZWQpXG4gICAgICAgIC5tYXAoKFtrLCB2XSkgPT4gc2F2ZVN0YXRlKGssIHYpKSxcbiAgICApO1xuICB9XG59XG5cbi8qKlxuICogUmVnaXN0ZXJzIGFuIGF1dG8tc2F2ZSBjYWxsYmFjayB1c2luZyBgcGlsbG93Zm9ydC5zdG9yYWdlLm9uQXV0b1NhdmVgIHdoZW5cbiAqIGF2YWlsYWJsZSwgb3IgZmFsbHMgYmFjayB0byBgdmlzaWJpbGl0eWNoYW5nZWAsIGBwYWdlaGlkZWAsIGFuZCBhIHBlcmlvZGljXG4gKiB0aW1lciB3cml0aW5nIHRocm91Z2ggYHNhdmVTdGF0ZWAuIFJldHVybnMgYHVuc3Vic2NyaWJlKClgLlxuICovXG5leHBvcnQgZnVuY3Rpb24gcmVnaXN0ZXJBdXRvU2F2ZShcbiAgY2FsbGJhY2s6IEF1dG9TYXZlQ2FsbGJhY2ssXG4gIG9wdGlvbnM6IEF1dG9TYXZlT3B0aW9ucyA9IHt9LFxuKTogKCkgPT4gdm9pZCB7XG4gIGNvbnN0IHN0b3JhZ2UgPSBnZXRQaWxsb3dmb3J0KCk/LnN0b3JhZ2U7XG4gIGlmIChzdG9yYWdlPy5vbkF1dG9TYXZlICYmICF0aW1lZE91dFN0b3JhZ2VzLmhhcyhzdG9yYWdlKSkge1xuICAgIHJldHVybiBzdG9yYWdlLm9uQXV0b1NhdmUoYXN5bmMgKHJlYXNvbikgPT4ge1xuICAgICAgY29uc3QgZGF0YSA9IGF3YWl0IGNhbGxiYWNrKHJlYXNvbik7XG4gICAgICBpZiAodGltZWRPdXRTdG9yYWdlcy5oYXMoc3RvcmFnZSkpIHtcbiAgICAgICAgYXdhaXQgcGVyc2lzdEF1dG9TYXZlUmVzdWx0KGRhdGEsIG9wdGlvbnMpO1xuICAgICAgICByZXR1cm4gdW5kZWZpbmVkO1xuICAgICAgfVxuICAgICAgLy8gTWlycm9yIHRvIGxvY2FsU3RvcmFnZSAoY2F1Z2h0IG5vLW9wIGluIHJlYWwgUGlsbG93Zm9ydCBnYW1lIGlmcmFtZXMpXG4gICAgICAvLyBzbyBob3N0bGVzcyBpZnJhbWVzIHN0aWxsIHBlcnNpc3QgaWYgbm8gZWFybGllciByZWFkIHRpbWVkIG91dCwgd2hpbGVcbiAgICAgIC8vIHJldHVybmluZyBgZGF0YWAgcHJlc2VydmVzIHN0b3JhZ2UuanMncyBzZXRCYXRjaCArIGZsdXNoSW1tZWRpYXRlLlxuICAgICAgbWlycm9yQXV0b1NhdmVUb0xvY2FsU3RvcmFnZShkYXRhLCBvcHRpb25zKTtcbiAgICAgIHJldHVybiBkYXRhO1xuICAgIH0sIG9wdGlvbnMpO1xuICB9XG5cbiAgbGV0IGRpc3Bvc2VkID0gZmFsc2U7XG4gIGNvbnN0IHJ1biA9IGFzeW5jIChyZWFzb246IHN0cmluZykgPT4ge1xuICAgIGlmIChkaXNwb3NlZCkgcmV0dXJuO1xuICAgIHRyeSB7XG4gICAgICBjb25zdCBkYXRhID0gYXdhaXQgY2FsbGJhY2socmVhc29uKTtcbiAgICAgIGF3YWl0IHBlcnNpc3RBdXRvU2F2ZVJlc3VsdChkYXRhLCBvcHRpb25zKTtcbiAgICB9IGNhdGNoIChlcnJvcikge1xuICAgICAgY29uc29sZS5lcnJvcignW3dlYi1raXRdIGF1dG8tc2F2ZTonLCBlcnJvcik7XG4gICAgfVxuICB9O1xuXG4gIGNvbnN0IGFib3J0ID0gbmV3IEFib3J0Q29udHJvbGxlcigpO1xuICBjb25zdCBsaXN0ZW5lck9wdHMgPSB7c2lnbmFsOiBhYm9ydC5zaWduYWx9O1xuICBjb25zdCBkb2MgPSAoZ2xvYmFsVGhpcyBhcyB7ZG9jdW1lbnQ/OiBEb2N1bWVudH0pLmRvY3VtZW50O1xuICBjb25zdCB3aW4gPSAoZ2xvYmFsVGhpcyBhcyB7d2luZG93PzogV2luZG93fSkud2luZG93O1xuICBkb2M/LmFkZEV2ZW50TGlzdGVuZXIoXG4gICAgJ3Zpc2liaWxpdHljaGFuZ2UnLFxuICAgICgpID0+IHtcbiAgICAgIGlmIChkb2M/LnZpc2liaWxpdHlTdGF0ZSA9PT0gJ2hpZGRlbicpIHZvaWQgcnVuKCd2aXNpYmlsaXR5Y2hhbmdlJyk7XG4gICAgfSxcbiAgICBsaXN0ZW5lck9wdHMsXG4gICk7XG4gIHdpbj8uYWRkRXZlbnRMaXN0ZW5lcigncGFnZWhpZGUnLCAoKSA9PiB2b2lkIHJ1bigncGFnZWhpZGUnKSwgbGlzdGVuZXJPcHRzKTtcblxuICBjb25zdCByYXdJbnRlcnZhbCA9IG9wdGlvbnMuaW50ZXJ2YWxNcyA/PyAxMDAwMDtcbiAgbGV0IHRpbWVyOiBSZXR1cm5UeXBlPHR5cGVvZiBzZXRJbnRlcnZhbD4gfCBudWxsID0gbnVsbDtcbiAgaWYgKE51bWJlci5pc0Zpbml0ZShyYXdJbnRlcnZhbCkgJiYgcmF3SW50ZXJ2YWwgPiAwKSB7XG4gICAgY29uc3QgY2xhbXBlZE1zID0gTWF0aC5tYXgoMTAwMCwgcmF3SW50ZXJ2YWwpO1xuICAgIHRpbWVyID0gc2V0SW50ZXJ2YWwoKCkgPT4gdm9pZCBydW4oJ2ludGVydmFsJyksIGNsYW1wZWRNcyk7XG4gIH1cblxuICByZXR1cm4gKCkgPT4ge1xuICAgIGRpc3Bvc2VkID0gdHJ1ZTtcbiAgICBhYm9ydC5hYm9ydCgpO1xuICAgIGlmICh0aW1lciAhPT0gbnVsbCkgY2xlYXJJbnRlcnZhbCh0aW1lcik7XG4gIH07XG59XG5cbi8qKlxuICogU2hvd3Mgb3IgdXBkYXRlcyB0b3VjaCBjb250cm9scyBvbiBwaG9uZXMsIG9yIGhpZGVzIHRoZW0gd2hlbiBgbnVsbGAuXG4gKiBTYWZlIG5vLW9wIHdoZW4gdGhlIHRvdWNoLWdhbWVwYWQgc2NyaXB0IGlzIG5vdCBsb2FkZWQuXG4gKi9cbmV4cG9ydCBmdW5jdGlvbiBzZXRUb3VjaENvbnRyb2xzKGNvbnRyb2xzOiBHYW1lcGFkQ29udHJvbHMgfCBudWxsKTogdm9pZCB7XG4gIHRyeSB7XG4gICAgKFxuICAgICAgZ2xvYmFsVGhpcyBhcyB7cGlsbG93Zm9ydD86IFBpbGxvd2ZvcnRHbG9iYWx9XG4gICAgKS5waWxsb3dmb3J0Py5nYW1lcGFkPy5zZXRDb250cm9scyhjb250cm9scyk7XG4gIH0gY2F0Y2gge1xuICAgIC8vIElnbm9yZSBpZiB0b3VjaC1nYW1lcGFkIGhvc3Qgc2NyaXB0IGlzIHVuYXZhaWxhYmxlLlxuICB9XG59XG4iLCAiLyoqXG4gKiBAZmlsZW92ZXJ2aWV3IEVuZ2luZS1hZ25vc3RpYyBXZWIgQXVkaW8gcGx1bWJpbmcgZm9yIFBpbGxvd2ZvcnQgV2ViIGdhbWVzLlxuICpcbiAqIEhhbmRsZXMgZmlyc3QtZ2VzdHVyZSBBdWRpb0NvbnRleHQgdW5sb2NrLCBpZnJhbWUtc2FmZSBgZmV0Y2goc3RyaW5nKWAgYXVkaW9cbiAqIGxvYWRpbmcsIGxvb3BpbmcgQkdNIHdpdGggY3Jvc3NmYWRlL3N0b3AsIHJhdGUtbGltaXRlZCBvbmUtc2hvdCBTRlgsIHZvbHVtZVxuICogYnVzZXMsIGFuZCBvcHRpb25hbCBtdXRlIHBlcnNpc3RlbmNlLiBDb250YWlucyBubyBwcmVzZXQgc291bmRzOyBleHBvc2VzXG4gKiBgY29udGV4dGAgYW5kIGBzZnhHYWluYC9gYmdtR2FpbmAgc28gZ2FtZXMgd2l0aCBjdXN0b20gV2ViIEF1ZGlvIHN5bnRocyBjYW5cbiAqIGNvbm5lY3QgaW50byB0aGUgc2FtZSB1bmxvY2tlZCwgbXV0ZS1hd2FyZSBidXMuXG4gKi9cblxuaW1wb3J0IHtsb2FkU3RhdGUsIHNhdmVTdGF0ZX0gZnJvbSAnQHBpbGxvd2ZvcnQvd2ViLWtpdC9wbGF0Zm9ybSc7XG5cbi8qKiBPcHRpb25zIGZvciBjcmVhdGVBdWRpbygpLiAqL1xuZXhwb3J0IGludGVyZmFjZSBBdWRpb09wdGlvbnMge1xuICAvKiogSW5pdGlhbCBCR00gYnVzIGdhaW4gaW4gWzAsIDFdLiBEZWZhdWx0IDAuNS4gKi9cbiAgYmdtVm9sdW1lPzogbnVtYmVyO1xuICAvKiogSW5pdGlhbCBTRlggYnVzIGdhaW4gaW4gWzAsIDFdLiBEZWZhdWx0IDAuOC4gKi9cbiAgc2Z4Vm9sdW1lPzogbnVtYmVyO1xuICAvKiogSW5pdGlhbCBtdXRlIHN0YXRlIChvdmVycmlkZGVuIGlmIGBtdXRlU3RvcmFnZUtleWAgaGFzIGEgc2F2ZWQgdmFsdWUpLiAqL1xuICBtdXRlZD86IGJvb2xlYW47XG4gIC8qKiBXaGVuIHNldCwgbG9hZHMgYW5kIHBlcnNpc3RzIHRoZSBtdXRlIGJvb2xlYW4gdW5kZXIgdGhpcyBzdG9yYWdlIGtleS4gKi9cbiAgbXV0ZVN0b3JhZ2VLZXk/OiBzdHJpbmc7XG4gIC8qKiBEZWZhdWx0IG1pbmltdW0gbXMgYmV0d2VlbiBpZGVudGljYWwgU0ZYIHBsYXlzLiBEZWZhdWx0IDQwLiAqL1xuICBkZWZhdWx0U2Z4TWluR2FwTXM/OiBudW1iZXI7XG4gIC8qKiBUZXN0IGhvb2sgZm9yIHN1cHBseWluZyBhIGZha2UgQXVkaW9Db250ZXh0LiAqL1xuICBjcmVhdGVDb250ZXh0PzogKCkgPT4gQXVkaW9Db250ZXh0O1xuICAvKiogVGVzdCBob29rIGZvciB0aGUgbW9ub3RvbmljIGNsb2NrIChtcykuIERlZmF1bHRzIHRvIGBwZXJmb3JtYW5jZS5ub3dgLiAqL1xuICBub3c/OiAoKSA9PiBudW1iZXI7XG59XG5cbi8qKiBPcHRpb25zIGZvciBwbGF5QmdtKCkuICovXG5leHBvcnQgaW50ZXJmYWNlIEJnbVBsYXlPcHRpb25zIHtcbiAgbG9vcD86IGJvb2xlYW47XG4gIC8qKiBQZXItdHJhY2sgZ2FpbiBtdWx0aXBsaWVyIGluIFswLCAxXS4gRGVmYXVsdCAxLiAqL1xuICB2b2x1bWU/OiBudW1iZXI7XG4gIC8qKiBPcHRpb25hbCBmYWRlLWluL291dCBkdXJhdGlvbiBpbiBtcy4gRGVmYXVsdCAwLiAqL1xuICBmYWRlTXM/OiBudW1iZXI7XG59XG5cbi8qKiBPcHRpb25zIGZvciBwbGF5U2Z4KCkuICovXG5leHBvcnQgaW50ZXJmYWNlIFNmeFBsYXlPcHRpb25zIHtcbiAgLyoqIFBlci1wbGF5IGdhaW4gbXVsdGlwbGllciBpbiBbMCwgMV0uIERlZmF1bHQgMS4gKi9cbiAgdm9sdW1lPzogbnVtYmVyO1xuICAvKiogQmFzZSBwbGF5YmFjayByYXRlLiBEZWZhdWx0IDEuICovXG4gIHJhdGU/OiBudW1iZXI7XG4gIC8qKiBSYW5kb20gXHUwMEIxIHBsYXliYWNrIHJhdGUgc3ByZWFkIChlLmcuIDAuMDggXHUyMTkyIFtyYXRlLTAuMDgsIHJhdGUrMC4wOF0pLiAqL1xuICBqaXR0ZXI/OiBudW1iZXI7XG4gIC8qKiBNaW5pbXVtIG1zIGJldHdlZW4gcGxheXMgb2YgdGhlIHNhbWUga2V5LiBEZWZhdWx0cyB0byBgZGVmYXVsdFNmeE1pbkdhcE1zYC4gKi9cbiAgbWluR2FwTXM/OiBudW1iZXI7XG59XG5cbi8qKiBIYW5kbGUgcmV0dXJuZWQgYnkgY3JlYXRlQXVkaW8oKS4gKi9cbmV4cG9ydCBpbnRlcmZhY2UgQXVkaW9NYW5hZ2VyIHtcbiAgLyoqIFVubG9ja2VkIEF1ZGlvQ29udGV4dCAobnVsbCBiZWZvcmUgZmlyc3QgdW5sb2NrIG9yIHdoZW4gdW5zdXBwb3J0ZWQpLiAqL1xuICByZWFkb25seSBjb250ZXh0OiBBdWRpb0NvbnRleHQgfCBudWxsO1xuICAvKiogQkdNIGdhaW4gYnVzIGZvciBjdXN0b20gcm91dGluZy4gKi9cbiAgcmVhZG9ubHkgYmdtR2FpbjogR2Fpbk5vZGUgfCBudWxsO1xuICAvKiogU0ZYIGdhaW4gYnVzIGZvciBjdXN0b20gV2ViIEF1ZGlvIHN5bnRocy4gKi9cbiAgcmVhZG9ubHkgc2Z4R2FpbjogR2Fpbk5vZGUgfCBudWxsO1xuICAvKiogTGF6aWx5IGNyZWF0ZXMgYW5kIHJlc3VtZXMgdGhlIEF1ZGlvQ29udGV4dDsgc2FmZSB0byBjYWxsIHJlcGVhdGVkbHkuICovXG4gIHVubG9jaygpOiBQcm9taXNlPHZvaWQ+O1xuICAvKiogUHJlbG9hZHMgbmFtZWQgYXVkaW8gVVJMcyBpbiBwYXJhbGxlbDsgbmV2ZXIgcmVqZWN0cyBvbiBtaXNzaW5nIGZpbGVzLiAqL1xuICBsb2FkKFxuICAgIHRyYWNrczogUmVjb3JkPHN0cmluZywgc3RyaW5nIHwgVVJMPixcbiAgKTogUHJvbWlzZTx7bG9hZGVkOiBzdHJpbmdbXTsgZmFpbGVkOiBzdHJpbmdbXX0+O1xuICAvKiogUGxheXMgYSBwcmVsb2FkZWQga2V5IG9yIFVSTCBhcyBsb29waW5nIEJHTS4gKi9cbiAgcGxheUJnbShrZXlPclVybDogc3RyaW5nLCBvcHRpb25zPzogQmdtUGxheU9wdGlvbnMpOiB2b2lkO1xuICAvKiogU3RvcHMgYWN0aXZlIEJHTSAod2l0aCBvcHRpb25hbCBmYWRlLW91dCBpbiBtcykuICovXG4gIHN0b3BCZ20oZmFkZU1zPzogbnVtYmVyKTogdm9pZDtcbiAgLyoqIFBsYXlzIGEgcHJlbG9hZGVkIGtleSBvciBVUkwgYXMgYSBvbmUtc2hvdCBTRlguICovXG4gIHBsYXlTZngoa2V5T3JVcmw6IHN0cmluZywgb3B0aW9ucz86IFNmeFBsYXlPcHRpb25zKTogdm9pZDtcbiAgc2V0TXV0ZWQobXV0ZWQ6IGJvb2xlYW4pOiB2b2lkO1xuICB0b2dnbGVNdXRlKCk6IGJvb2xlYW47XG4gIGlzTXV0ZWQoKTogYm9vbGVhbjtcbiAgc2V0QmdtVm9sdW1lKHZvbHVtZTogbnVtYmVyKTogdm9pZDtcbiAgc2V0U2Z4Vm9sdW1lKHZvbHVtZTogbnVtYmVyKTogdm9pZDtcbiAgLyoqIFN0b3BzIGF1ZGlvLCByZW1vdmVzIGdlc3R1cmUgbGlzdGVuZXJzLCBhbmQgY2xvc2VzIHRoZSBBdWRpb0NvbnRleHQuICovXG4gIGRpc3Bvc2UoKTogdm9pZDtcbn1cblxuZnVuY3Rpb24gY2xhbXAwMSh2OiBudW1iZXIpOiBudW1iZXIge1xuICByZXR1cm4gTnVtYmVyLmlzRmluaXRlKHYpID8gTWF0aC5taW4oMSwgTWF0aC5tYXgoMCwgdikpIDogMDtcbn1cblxuYXN5bmMgZnVuY3Rpb24gcmVhZFNhdmVkTXV0ZShrZXk6IHN0cmluZyk6IFByb21pc2U8Ym9vbGVhbiB8IG51bGw+IHtcbiAgY29uc3QgdmFsID0gYXdhaXQgbG9hZFN0YXRlPGJvb2xlYW4gfCBudWxsPihrZXksIG51bGwpO1xuICByZXR1cm4gdHlwZW9mIHZhbCA9PT0gJ2Jvb2xlYW4nID8gdmFsIDogbnVsbDtcbn1cblxuZnVuY3Rpb24gd3JpdGVTYXZlZE11dGUoa2V5OiBzdHJpbmcsIG11dGVkOiBib29sZWFuKTogdm9pZCB7XG4gIHZvaWQgc2F2ZVN0YXRlKGtleSwgbXV0ZWQpO1xufVxuXG4vKiogQ3JlYXRlcyBhbiBlbmdpbmUtYWdub3N0aWMgV2ViIEF1ZGlvIG1hbmFnZXIgd2l0aCBhdXRvbWF0aWMgZ2VzdHVyZSB1bmxvY2suICovXG5leHBvcnQgZnVuY3Rpb24gY3JlYXRlQXVkaW8ob3B0aW9uczogQXVkaW9PcHRpb25zID0ge30pOiBBdWRpb01hbmFnZXIge1xuICBsZXQgYmdtVm9sdW1lID0gY2xhbXAwMShvcHRpb25zLmJnbVZvbHVtZSA/PyAwLjUpO1xuICBsZXQgc2Z4Vm9sdW1lID0gY2xhbXAwMShvcHRpb25zLnNmeFZvbHVtZSA/PyAwLjgpO1xuICBsZXQgbXV0ZWQgPSBCb29sZWFuKG9wdGlvbnMubXV0ZWQgPz8gZmFsc2UpO1xuICBjb25zdCBtdXRlU3RvcmFnZUtleSA9IG9wdGlvbnMubXV0ZVN0b3JhZ2VLZXk7XG4gIGNvbnN0IGRlZmF1bHRTZnhNaW5HYXBNcyA9IE1hdGgubWF4KDAsIG9wdGlvbnMuZGVmYXVsdFNmeE1pbkdhcE1zID8/IDQwKTtcbiAgY29uc3Qgbm93ID0gb3B0aW9ucy5ub3cgPz8gKCgpID0+IHBlcmZvcm1hbmNlLm5vdygpKTtcblxuICBsZXQgY3R4OiBBdWRpb0NvbnRleHQgfCBudWxsID0gbnVsbDtcbiAgbGV0IG1hc3RlckdhaW46IEdhaW5Ob2RlIHwgbnVsbCA9IG51bGw7XG4gIGxldCBiZ21HYWluOiBHYWluTm9kZSB8IG51bGwgPSBudWxsO1xuICBsZXQgc2Z4R2FpbjogR2Fpbk5vZGUgfCBudWxsID0gbnVsbDtcbiAgbGV0IGRpc3Bvc2VkID0gZmFsc2U7XG4gIGxldCBtdXRlRXhwbGljaXRseVNldCA9IGZhbHNlO1xuXG4gIGNvbnN0IHJhd0J5dGVzID0gbmV3IE1hcDxzdHJpbmcsIEFycmF5QnVmZmVyPigpO1xuICBjb25zdCBkZWNvZGVkID0gbmV3IE1hcDxzdHJpbmcsIEF1ZGlvQnVmZmVyPigpO1xuICBjb25zdCBwZW5kaW5nTG9hZHMgPSBuZXcgTWFwPHN0cmluZywgUHJvbWlzZTx2b2lkPj4oKTtcbiAgY29uc3QgcmVnaXN0ZXJlZEtleXMgPSBuZXcgU2V0PHN0cmluZz4oKTtcbiAgY29uc3QgcGVuZGluZ0RlY29kZXMgPSBuZXcgTWFwPHN0cmluZywgUHJvbWlzZTxBdWRpb0J1ZmZlciB8IG51bGw+PigpO1xuICBjb25zdCBsYXN0U2Z4QXQgPSBuZXcgTWFwPHN0cmluZywgbnVtYmVyPigpO1xuXG4gIGxldCBjdXJyZW50QmdtOiB7XG4gICAga2V5OiBzdHJpbmc7XG4gICAgc291cmNlOiBBdWRpb0J1ZmZlclNvdXJjZU5vZGU7XG4gICAgZ2FpbjogR2Fpbk5vZGU7XG4gIH0gfCBudWxsID0gbnVsbDtcbiAgbGV0IHBlbmRpbmdCZ206IHtrZXk6IHN0cmluZzsgb3B0czogQmdtUGxheU9wdGlvbnN9IHwgbnVsbCA9IG51bGw7XG4gIGxldCBsb2FkaW5nQmdtS2V5OiBzdHJpbmcgfCBudWxsID0gbnVsbDtcbiAgbGV0IGJnbUdlbmVyYXRpb24gPSAwO1xuXG4gIGlmIChtdXRlU3RvcmFnZUtleSkge1xuICAgIHZvaWQgcmVhZFNhdmVkTXV0ZShtdXRlU3RvcmFnZUtleSkudGhlbigoc2F2ZWQpID0+IHtcbiAgICAgIGlmICghZGlzcG9zZWQgJiYgIW11dGVFeHBsaWNpdGx5U2V0ICYmIHNhdmVkICE9PSBudWxsKSB7XG4gICAgICAgIG11dGVkID0gc2F2ZWQ7XG4gICAgICAgIHN5bmNHYWlucygpO1xuICAgICAgfVxuICAgIH0pO1xuICB9XG5cbiAgZnVuY3Rpb24gc3luY0dhaW5zKCk6IHZvaWQge1xuICAgIGlmIChtYXN0ZXJHYWluKSBtYXN0ZXJHYWluLmdhaW4udmFsdWUgPSBtdXRlZCA/IDAgOiAxO1xuICAgIGlmIChiZ21HYWluKSBiZ21HYWluLmdhaW4udmFsdWUgPSBiZ21Wb2x1bWU7XG4gICAgaWYgKHNmeEdhaW4pIHNmeEdhaW4uZ2Fpbi52YWx1ZSA9IHNmeFZvbHVtZTtcbiAgfVxuXG4gIGZ1bmN0aW9uIGVuc3VyZUNvbnRleHQoKTogQXVkaW9Db250ZXh0IHwgbnVsbCB7XG4gICAgaWYgKGRpc3Bvc2VkKSByZXR1cm4gbnVsbDtcbiAgICBpZiAoY3R4KSByZXR1cm4gY3R4O1xuICAgIGNvbnN0IGN0b3IgPVxuICAgICAgb3B0aW9ucy5jcmVhdGVDb250ZXh0ID8/XG4gICAgICAoKCkgPT4ge1xuICAgICAgICBjb25zdCBBdWRpb0N0eCA9XG4gICAgICAgICAgZ2xvYmFsVGhpcy5BdWRpb0NvbnRleHQgPz9cbiAgICAgICAgICAoZ2xvYmFsVGhpcyBhcyB7d2Via2l0QXVkaW9Db250ZXh0PzogdHlwZW9mIEF1ZGlvQ29udGV4dH0pXG4gICAgICAgICAgICAud2Via2l0QXVkaW9Db250ZXh0O1xuICAgICAgICBpZiAoIUF1ZGlvQ3R4KSB0aHJvdyBuZXcgRXJyb3IoJ0F1ZGlvQ29udGV4dCB1bmF2YWlsYWJsZScpO1xuICAgICAgICByZXR1cm4gbmV3IEF1ZGlvQ3R4KCk7XG4gICAgICB9KTtcbiAgICB0cnkge1xuICAgICAgY3R4ID0gY3RvcigpO1xuICAgICAgbWFzdGVyR2FpbiA9IGN0eC5jcmVhdGVHYWluKCk7XG4gICAgICBiZ21HYWluID0gY3R4LmNyZWF0ZUdhaW4oKTtcbiAgICAgIHNmeEdhaW4gPSBjdHguY3JlYXRlR2FpbigpO1xuICAgICAgYmdtR2Fpbi5jb25uZWN0KG1hc3RlckdhaW4pO1xuICAgICAgc2Z4R2Fpbi5jb25uZWN0KG1hc3RlckdhaW4pO1xuICAgICAgbWFzdGVyR2Fpbi5jb25uZWN0KGN0eC5kZXN0aW5hdGlvbik7XG4gICAgICBzeW5jR2FpbnMoKTtcbiAgICAgIHJldHVybiBjdHg7XG4gICAgfSBjYXRjaCB7XG4gICAgICBjdHggPSBudWxsO1xuICAgICAgcmV0dXJuIG51bGw7XG4gICAgfVxuICB9XG5cbiAgYXN5bmMgZnVuY3Rpb24gZmV0Y2hCeXRlcyh1cmw6IHN0cmluZyB8IFVSTCk6IFByb21pc2U8QXJyYXlCdWZmZXIgfCBudWxsPiB7XG4gICAgdHJ5IHtcbiAgICAgIC8vIFBsYWluIHN0cmluZyBmZXRjaCgpIHdvcmtzIGluc2lkZSB0aGUgYmxvYjogcHJldmlldyBpZnJhbWUgYnJpZGdlLlxuICAgICAgY29uc3QgcmVzID0gYXdhaXQgZmV0Y2goU3RyaW5nKHVybCkpO1xuICAgICAgaWYgKCFyZXMub2spIHJldHVybiBudWxsO1xuICAgICAgcmV0dXJuIGF3YWl0IHJlcy5hcnJheUJ1ZmZlcigpO1xuICAgIH0gY2F0Y2gge1xuICAgICAgcmV0dXJuIG51bGw7XG4gICAgfVxuICB9XG5cbiAgYXN5bmMgZnVuY3Rpb24gcmVzb2x2ZUJ1ZmZlcihrZXlPclVybDogc3RyaW5nKTogUHJvbWlzZTxBdWRpb0J1ZmZlciB8IG51bGw+IHtcbiAgICBpZiAoZGlzcG9zZWQpIHJldHVybiBudWxsO1xuICAgIGNvbnN0IGNhY2hlZCA9IGRlY29kZWQuZ2V0KGtleU9yVXJsKTtcbiAgICBpZiAoY2FjaGVkKSByZXR1cm4gY2FjaGVkO1xuICAgIGNvbnN0IGluZmxpZ2h0ID0gcGVuZGluZ0RlY29kZXMuZ2V0KGtleU9yVXJsKTtcbiAgICBpZiAoaW5mbGlnaHQpIHJldHVybiBpbmZsaWdodDtcblxuICAgIGNvbnN0IHRhc2sgPSAoYXN5bmMgKCkgPT4ge1xuICAgICAgdHJ5IHtcbiAgICAgICAgY29uc3QgcGVuZGluZ0xvYWQgPSBwZW5kaW5nTG9hZHMuZ2V0KGtleU9yVXJsKTtcbiAgICAgICAgaWYgKHBlbmRpbmdMb2FkKSB7XG4gICAgICAgICAgYXdhaXQgcGVuZGluZ0xvYWQ7XG4gICAgICAgICAgaWYgKGRpc3Bvc2VkKSByZXR1cm4gbnVsbDtcbiAgICAgICAgICBjb25zdCBhZnRlckxvYWQgPSBkZWNvZGVkLmdldChrZXlPclVybCk7XG4gICAgICAgICAgaWYgKGFmdGVyTG9hZCkgcmV0dXJuIGFmdGVyTG9hZDtcbiAgICAgICAgfVxuICAgICAgICBjb25zdCBhdWRpb0N0eCA9IGVuc3VyZUNvbnRleHQoKTtcbiAgICAgICAgaWYgKCFhdWRpb0N0eCkgcmV0dXJuIG51bGw7XG4gICAgICAgIGxldCBieXRlcyA9IHJhd0J5dGVzLmdldChrZXlPclVybCk7XG4gICAgICAgIGlmICghYnl0ZXMpIHtcbiAgICAgICAgICBpZiAocmVnaXN0ZXJlZEtleXMuaGFzKGtleU9yVXJsKSkgcmV0dXJuIG51bGw7XG4gICAgICAgICAgY29uc3QgZmV0Y2hlZCA9IGF3YWl0IGZldGNoQnl0ZXMoa2V5T3JVcmwpO1xuICAgICAgICAgIGlmICghZmV0Y2hlZCB8fCBkaXNwb3NlZCkgcmV0dXJuIG51bGw7XG4gICAgICAgICAgYnl0ZXMgPSBmZXRjaGVkO1xuICAgICAgICB9XG4gICAgICAgIC8vIFNsaWNlIHNvIGRlY29kZUF1ZGlvRGF0YSBkZXRhY2hpbmcgdGhlIGJ1ZmZlciBkb2VzIG5vdCBjb3JydXB0IGNhY2hlLlxuICAgICAgICBjb25zdCBidWYgPSBhd2FpdCBhdWRpb0N0eC5kZWNvZGVBdWRpb0RhdGEoYnl0ZXMuc2xpY2UoMCkpO1xuICAgICAgICBpZiAoZGlzcG9zZWQpIHJldHVybiBudWxsO1xuICAgICAgICByYXdCeXRlcy5kZWxldGUoa2V5T3JVcmwpO1xuICAgICAgICBkZWNvZGVkLnNldChrZXlPclVybCwgYnVmKTtcbiAgICAgICAgcmV0dXJuIGJ1ZjtcbiAgICAgIH0gY2F0Y2gge1xuICAgICAgICByYXdCeXRlcy5kZWxldGUoa2V5T3JVcmwpO1xuICAgICAgICByZXR1cm4gbnVsbDtcbiAgICAgIH0gZmluYWxseSB7XG4gICAgICAgIHBlbmRpbmdEZWNvZGVzLmRlbGV0ZShrZXlPclVybCk7XG4gICAgICB9XG4gICAgfSkoKTtcbiAgICBwZW5kaW5nRGVjb2Rlcy5zZXQoa2V5T3JVcmwsIHRhc2spO1xuICAgIHJldHVybiB0YXNrO1xuICB9XG5cbiAgZnVuY3Rpb24gc3RvcEJnbShmYWRlTXMgPSAwKTogdm9pZCB7XG4gICAgYmdtR2VuZXJhdGlvbisrO1xuICAgIHBlbmRpbmdCZ20gPSBudWxsO1xuICAgIGxvYWRpbmdCZ21LZXkgPSBudWxsO1xuICAgIGlmICghY3VycmVudEJnbSkgcmV0dXJuO1xuICAgIGNvbnN0IGFjdGl2ZSA9IGN1cnJlbnRCZ207XG4gICAgY3VycmVudEJnbSA9IG51bGw7XG4gICAgdHJ5IHtcbiAgICAgIGlmIChmYWRlTXMgPiAwICYmIGN0eCAmJiBhY3RpdmUuZ2Fpbi5nYWluLmxpbmVhclJhbXBUb1ZhbHVlQXRUaW1lKSB7XG4gICAgICAgIGNvbnN0IHQgPSBjdHguY3VycmVudFRpbWU7XG4gICAgICAgIGFjdGl2ZS5nYWluLmdhaW4uY2FuY2VsU2NoZWR1bGVkVmFsdWVzPy4odCk7XG4gICAgICAgIGFjdGl2ZS5nYWluLmdhaW4uc2V0VmFsdWVBdFRpbWU/LihhY3RpdmUuZ2Fpbi5nYWluLnZhbHVlLCB0KTtcbiAgICAgICAgYWN0aXZlLmdhaW4uZ2Fpbi5saW5lYXJSYW1wVG9WYWx1ZUF0VGltZSgwLCB0ICsgZmFkZU1zIC8gMTAwMCk7XG4gICAgICAgIGFjdGl2ZS5zb3VyY2Uuc3RvcCh0ICsgZmFkZU1zIC8gMTAwMCk7XG4gICAgICB9IGVsc2Uge1xuICAgICAgICBhY3RpdmUuc291cmNlLnN0b3AoKTtcbiAgICAgIH1cbiAgICB9IGNhdGNoIHtcbiAgICAgIC8vIFNvdXJjZSBtYXkgYWxyZWFkeSBoYXZlIGVuZGVkLlxuICAgIH1cbiAgfVxuXG4gIGZ1bmN0aW9uIHN0YXJ0QmdtTm93KGtleTogc3RyaW5nLCBvcHRzOiBCZ21QbGF5T3B0aW9ucywgZ2VuOiBudW1iZXIpOiB2b2lkIHtcbiAgICBsb2FkaW5nQmdtS2V5ID0ga2V5O1xuICAgIHZvaWQgcmVzb2x2ZUJ1ZmZlcihrZXkpLnRoZW4oKGJ1ZmZlcikgPT4ge1xuICAgICAgaWYgKGdlbiA9PT0gYmdtR2VuZXJhdGlvbiAmJiBsb2FkaW5nQmdtS2V5ID09PSBrZXkpIHtcbiAgICAgICAgbG9hZGluZ0JnbUtleSA9IG51bGw7XG4gICAgICB9XG4gICAgICBpZiAoZGlzcG9zZWQgfHwgZ2VuICE9PSBiZ21HZW5lcmF0aW9uIHx8ICFidWZmZXIgfHwgIWN0eCB8fCAhYmdtR2Fpbikge1xuICAgICAgICByZXR1cm47XG4gICAgICB9XG4gICAgICBpZiAoY3R4LnN0YXRlID09PSAnc3VzcGVuZGVkJykge1xuICAgICAgICBwZW5kaW5nQmdtID0ge2tleSwgb3B0c307XG4gICAgICAgIHJldHVybjtcbiAgICAgIH1cbiAgICAgIGNvbnN0IHNvdXJjZSA9IGN0eC5jcmVhdGVCdWZmZXJTb3VyY2UoKTtcbiAgICAgIGNvbnN0IGdhaW4gPSBjdHguY3JlYXRlR2FpbigpO1xuICAgICAgY29uc3QgdGFyZ2V0Vm9sID0gY2xhbXAwMShvcHRzLnZvbHVtZSA/PyAxKTtcbiAgICAgIHNvdXJjZS5idWZmZXIgPSBidWZmZXI7XG4gICAgICBzb3VyY2UubG9vcCA9IG9wdHMubG9vcCA/PyB0cnVlO1xuICAgICAgc291cmNlLmNvbm5lY3QoZ2Fpbik7XG4gICAgICBnYWluLmNvbm5lY3QoYmdtR2Fpbik7XG4gICAgICBjb25zdCBmYWRlTXMgPSBNYXRoLm1heCgwLCBvcHRzLmZhZGVNcyA/PyAwKTtcbiAgICAgIGlmIChmYWRlTXMgPiAwICYmIGdhaW4uZ2Fpbi5saW5lYXJSYW1wVG9WYWx1ZUF0VGltZSkge1xuICAgICAgICBjb25zdCB0ID0gY3R4LmN1cnJlbnRUaW1lO1xuICAgICAgICBnYWluLmdhaW4uc2V0VmFsdWVBdFRpbWU/LigwLCB0KTtcbiAgICAgICAgZ2Fpbi5nYWluLmxpbmVhclJhbXBUb1ZhbHVlQXRUaW1lKHRhcmdldFZvbCwgdCArIGZhZGVNcyAvIDEwMDApO1xuICAgICAgfSBlbHNlIHtcbiAgICAgICAgZ2Fpbi5nYWluLnZhbHVlID0gdGFyZ2V0Vm9sO1xuICAgICAgfVxuICAgICAgc291cmNlLm9uZW5kZWQgPSAoKSA9PiB7XG4gICAgICAgIGlmIChjdXJyZW50QmdtPy5zb3VyY2UgPT09IHNvdXJjZSkge1xuICAgICAgICAgIGN1cnJlbnRCZ20gPSBudWxsO1xuICAgICAgICB9XG4gICAgICB9O1xuICAgICAgc291cmNlLnN0YXJ0KCk7XG4gICAgICBjdXJyZW50QmdtID0ge2tleSwgc291cmNlLCBnYWlufTtcbiAgICB9KTtcbiAgfVxuXG4gIGZ1bmN0aW9uIHBsYXlCZ20oa2V5T3JVcmw6IHN0cmluZywgb3B0czogQmdtUGxheU9wdGlvbnMgPSB7fSk6IHZvaWQge1xuICAgIGlmIChkaXNwb3NlZCkgcmV0dXJuO1xuICAgIGlmIChjdXJyZW50QmdtPy5rZXkgPT09IGtleU9yVXJsIHx8IGxvYWRpbmdCZ21LZXkgPT09IGtleU9yVXJsKSByZXR1cm47XG4gICAgc3RvcEJnbShvcHRzLmZhZGVNcyA/PyAwKTtcbiAgICBjb25zdCBnZW4gPSArK2JnbUdlbmVyYXRpb247XG4gICAgY29uc3QgYXVkaW9DdHggPSBlbnN1cmVDb250ZXh0KCk7XG4gICAgaWYgKCFhdWRpb0N0eCB8fCBhdWRpb0N0eC5zdGF0ZSA9PT0gJ3N1c3BlbmRlZCcpIHtcbiAgICAgIHBlbmRpbmdCZ20gPSB7a2V5OiBrZXlPclVybCwgb3B0c307XG4gICAgICByZXR1cm47XG4gICAgfVxuICAgIHN0YXJ0QmdtTm93KGtleU9yVXJsLCBvcHRzLCBnZW4pO1xuICB9XG5cbiAgYXN5bmMgZnVuY3Rpb24gdW5sb2NrKCk6IFByb21pc2U8dm9pZD4ge1xuICAgIGlmIChkaXNwb3NlZCkgcmV0dXJuO1xuICAgIGNvbnN0IGF1ZGlvQ3R4ID0gZW5zdXJlQ29udGV4dCgpO1xuICAgIGlmICghYXVkaW9DdHgpIHJldHVybjtcbiAgICBpZiAoYXVkaW9DdHguc3RhdGUgPT09ICdzdXNwZW5kZWQnKSB7XG4gICAgICB0cnkge1xuICAgICAgICBhd2FpdCBhdWRpb0N0eC5yZXN1bWUoKTtcbiAgICAgIH0gY2F0Y2gge1xuICAgICAgICByZXR1cm47XG4gICAgICB9XG4gICAgfVxuICAgIGlmIChhdWRpb0N0eC5zdGF0ZSA9PT0gJ3J1bm5pbmcnKSB7XG4gICAgICBhYm9ydC5hYm9ydCgpO1xuICAgICAgaWYgKHBlbmRpbmdCZ20gJiYgIWRpc3Bvc2VkKSB7XG4gICAgICAgIGNvbnN0IHtrZXksIG9wdHN9ID0gcGVuZGluZ0JnbTtcbiAgICAgICAgcGVuZGluZ0JnbSA9IG51bGw7XG4gICAgICAgIHN0YXJ0QmdtTm93KGtleSwgb3B0cywgYmdtR2VuZXJhdGlvbik7XG4gICAgICB9XG4gICAgfVxuICB9XG5cbiAgY29uc3QgYWJvcnQgPSBuZXcgQWJvcnRDb250cm9sbGVyKCk7XG4gIGNvbnN0IHdpbiA9IChnbG9iYWxUaGlzIGFzIHt3aW5kb3c/OiBXaW5kb3d9KS53aW5kb3c7XG4gIGlmICh3aW4/LmFkZEV2ZW50TGlzdGVuZXIpIHtcbiAgICBjb25zdCBvbkdlc3R1cmUgPSAoKSA9PiB7XG4gICAgICB2b2lkIHVubG9jaygpO1xuICAgIH07XG4gICAgd2luLmFkZEV2ZW50TGlzdGVuZXIoJ3BvaW50ZXJkb3duJywgb25HZXN0dXJlLCB7c2lnbmFsOiBhYm9ydC5zaWduYWx9KTtcbiAgICB3aW4uYWRkRXZlbnRMaXN0ZW5lcigna2V5ZG93bicsIG9uR2VzdHVyZSwge3NpZ25hbDogYWJvcnQuc2lnbmFsfSk7XG4gIH1cblxuICByZXR1cm4ge1xuICAgIGdldCBjb250ZXh0KCkge1xuICAgICAgcmV0dXJuIGN0eDtcbiAgICB9LFxuICAgIGdldCBiZ21HYWluKCkge1xuICAgICAgcmV0dXJuIGJnbUdhaW47XG4gICAgfSxcbiAgICBnZXQgc2Z4R2FpbigpIHtcbiAgICAgIHJldHVybiBzZnhHYWluO1xuICAgIH0sXG4gICAgdW5sb2NrLFxuICAgIGFzeW5jIGxvYWQodHJhY2tzKSB7XG4gICAgICBpZiAoZGlzcG9zZWQpIHJldHVybiB7bG9hZGVkOiBbXSwgZmFpbGVkOiBPYmplY3Qua2V5cyh0cmFja3MpfTtcbiAgICAgIGNvbnN0IGxvYWRlZDogc3RyaW5nW10gPSBbXTtcbiAgICAgIGNvbnN0IGZhaWxlZDogc3RyaW5nW10gPSBbXTtcbiAgICAgIGF3YWl0IFByb21pc2UuYWxsKFxuICAgICAgICBPYmplY3QuZW50cmllcyh0cmFja3MpLm1hcCgoW2tleSwgdXJsXSkgPT4ge1xuICAgICAgICAgIHJlZ2lzdGVyZWRLZXlzLmFkZChrZXkpO1xuICAgICAgICAgIGNvbnN0IHRhc2sgPSAoYXN5bmMgKCkgPT4ge1xuICAgICAgICAgICAgY29uc3QgYnl0ZXMgPSBhd2FpdCBmZXRjaEJ5dGVzKHVybCk7XG4gICAgICAgICAgICBpZiAoIWJ5dGVzIHx8IGRpc3Bvc2VkKSB7XG4gICAgICAgICAgICAgIGZhaWxlZC5wdXNoKGtleSk7XG4gICAgICAgICAgICAgIHJldHVybjtcbiAgICAgICAgICAgIH1cbiAgICAgICAgICAgIGlmIChjdHgpIHtcbiAgICAgICAgICAgICAgdHJ5IHtcbiAgICAgICAgICAgICAgICBjb25zdCBidWYgPSBhd2FpdCBjdHguZGVjb2RlQXVkaW9EYXRhKGJ5dGVzLnNsaWNlKDApKTtcbiAgICAgICAgICAgICAgICBpZiAoZGlzcG9zZWQpIHtcbiAgICAgICAgICAgICAgICAgIGZhaWxlZC5wdXNoKGtleSk7XG4gICAgICAgICAgICAgICAgICByZXR1cm47XG4gICAgICAgICAgICAgICAgfVxuICAgICAgICAgICAgICAgIGRlY29kZWQuc2V0KGtleSwgYnVmKTtcbiAgICAgICAgICAgICAgICBsb2FkZWQucHVzaChrZXkpO1xuICAgICAgICAgICAgICAgIHJldHVybjtcbiAgICAgICAgICAgICAgfSBjYXRjaCB7XG4gICAgICAgICAgICAgICAgZmFpbGVkLnB1c2goa2V5KTtcbiAgICAgICAgICAgICAgICByZXR1cm47XG4gICAgICAgICAgICAgIH1cbiAgICAgICAgICAgIH1cbiAgICAgICAgICAgIHJhd0J5dGVzLnNldChrZXksIGJ5dGVzKTtcbiAgICAgICAgICAgIGxvYWRlZC5wdXNoKGtleSk7XG4gICAgICAgICAgfSkoKTtcbiAgICAgICAgICBjb25zdCB0cmFja2VkID0gdGFzay5maW5hbGx5KCgpID0+IHtcbiAgICAgICAgICAgIGlmIChwZW5kaW5nTG9hZHMuZ2V0KGtleSkgPT09IHRyYWNrZWQpIHtcbiAgICAgICAgICAgICAgcGVuZGluZ0xvYWRzLmRlbGV0ZShrZXkpO1xuICAgICAgICAgICAgfVxuICAgICAgICAgIH0pO1xuICAgICAgICAgIHBlbmRpbmdMb2Fkcy5zZXQoa2V5LCB0cmFja2VkKTtcbiAgICAgICAgICByZXR1cm4gdHJhY2tlZDtcbiAgICAgICAgfSksXG4gICAgICApO1xuICAgICAgcmV0dXJuIHtsb2FkZWQsIGZhaWxlZH07XG4gICAgfSxcbiAgICBwbGF5QmdtLFxuICAgIHN0b3BCZ20sXG4gICAgcGxheVNmeChrZXlPclVybCwgb3B0cyA9IHt9KSB7XG4gICAgICBpZiAoZGlzcG9zZWQgfHwgbXV0ZWQpIHJldHVybjtcbiAgICAgIGNvbnN0IGF1ZGlvQ3R4ID0gZW5zdXJlQ29udGV4dCgpO1xuICAgICAgaWYgKCFhdWRpb0N0eCB8fCBhdWRpb0N0eC5zdGF0ZSA9PT0gJ3N1c3BlbmRlZCcgfHwgIXNmeEdhaW4pIHJldHVybjtcbiAgICAgIGNvbnN0IG1pbkdhcCA9IG9wdHMubWluR2FwTXMgPz8gZGVmYXVsdFNmeE1pbkdhcE1zO1xuICAgICAgY29uc3QgdCA9IG5vdygpO1xuICAgICAgY29uc3QgcHJldiA9IGxhc3RTZnhBdC5nZXQoa2V5T3JVcmwpO1xuICAgICAgaWYgKG1pbkdhcCA+IDAgJiYgcHJldiAhPT0gdW5kZWZpbmVkICYmIHQgLSBwcmV2IDwgbWluR2FwKSByZXR1cm47XG4gICAgICBsYXN0U2Z4QXQuc2V0KGtleU9yVXJsLCB0KTtcblxuICAgICAgdm9pZCByZXNvbHZlQnVmZmVyKGtleU9yVXJsKS50aGVuKChidWZmZXIpID0+IHtcbiAgICAgICAgaWYgKGRpc3Bvc2VkIHx8IG11dGVkIHx8ICFidWZmZXIgfHwgIWN0eCB8fCAhc2Z4R2FpbikgcmV0dXJuO1xuICAgICAgICBjb25zdCBzb3VyY2UgPSBjdHguY3JlYXRlQnVmZmVyU291cmNlKCk7XG4gICAgICAgIGNvbnN0IGdhaW4gPSBjdHguY3JlYXRlR2FpbigpO1xuICAgICAgICBzb3VyY2UuYnVmZmVyID0gYnVmZmVyO1xuICAgICAgICBjb25zdCBiYXNlUmF0ZSA9IG9wdHMucmF0ZSA/PyAxO1xuICAgICAgICBjb25zdCBqaXR0ZXIgPSBvcHRzLmppdHRlciA/PyAwO1xuICAgICAgICBpZiAoc291cmNlLnBsYXliYWNrUmF0ZSkge1xuICAgICAgICAgIHNvdXJjZS5wbGF5YmFja1JhdGUudmFsdWUgPVxuICAgICAgICAgICAgaml0dGVyID4gMFxuICAgICAgICAgICAgICA/IE1hdGgubWF4KDAuMjUsIGJhc2VSYXRlICsgKE1hdGgucmFuZG9tKCkgKiAyIC0gMSkgKiBqaXR0ZXIpXG4gICAgICAgICAgICAgIDogYmFzZVJhdGU7XG4gICAgICAgIH1cbiAgICAgICAgZ2Fpbi5nYWluLnZhbHVlID0gY2xhbXAwMShvcHRzLnZvbHVtZSA/PyAxKTtcbiAgICAgICAgc291cmNlLmNvbm5lY3QoZ2Fpbik7XG4gICAgICAgIGdhaW4uY29ubmVjdChzZnhHYWluKTtcbiAgICAgICAgc291cmNlLnN0YXJ0KCk7XG4gICAgICB9KTtcbiAgICB9LFxuICAgIHNldE11dGVkKG5leHQpIHtcbiAgICAgIG11dGVFeHBsaWNpdGx5U2V0ID0gdHJ1ZTtcbiAgICAgIG11dGVkID0gQm9vbGVhbihuZXh0KTtcbiAgICAgIHN5bmNHYWlucygpO1xuICAgICAgaWYgKG11dGVTdG9yYWdlS2V5KSB3cml0ZVNhdmVkTXV0ZShtdXRlU3RvcmFnZUtleSwgbXV0ZWQpO1xuICAgIH0sXG4gICAgdG9nZ2xlTXV0ZSgpIHtcbiAgICAgIG11dGVFeHBsaWNpdGx5U2V0ID0gdHJ1ZTtcbiAgICAgIG11dGVkID0gIW11dGVkO1xuICAgICAgc3luY0dhaW5zKCk7XG4gICAgICBpZiAobXV0ZVN0b3JhZ2VLZXkpIHdyaXRlU2F2ZWRNdXRlKG11dGVTdG9yYWdlS2V5LCBtdXRlZCk7XG4gICAgICByZXR1cm4gbXV0ZWQ7XG4gICAgfSxcbiAgICBpc011dGVkOiAoKSA9PiBtdXRlZCxcbiAgICBzZXRCZ21Wb2x1bWUodm9sdW1lKSB7XG4gICAgICBiZ21Wb2x1bWUgPSBjbGFtcDAxKHZvbHVtZSk7XG4gICAgICBzeW5jR2FpbnMoKTtcbiAgICB9LFxuICAgIHNldFNmeFZvbHVtZSh2b2x1bWUpIHtcbiAgICAgIHNmeFZvbHVtZSA9IGNsYW1wMDEodm9sdW1lKTtcbiAgICAgIHN5bmNHYWlucygpO1xuICAgIH0sXG4gICAgZGlzcG9zZSgpIHtcbiAgICAgIGRpc3Bvc2VkID0gdHJ1ZTtcbiAgICAgIHN0b3BCZ20oKTtcbiAgICAgIGFib3J0LmFib3J0KCk7XG4gICAgICBjb25zdCB0b0Nsb3NlID0gY3R4O1xuICAgICAgY3R4ID0gbnVsbDtcbiAgICAgIG1hc3RlckdhaW4gPSBudWxsO1xuICAgICAgYmdtR2FpbiA9IG51bGw7XG4gICAgICBzZnhHYWluID0gbnVsbDtcbiAgICAgIHZvaWQgdG9DbG9zZT8uY2xvc2U/LigpLmNhdGNoKCgpID0+IHt9KTtcbiAgICB9LFxuICB9O1xufVxuIiwgImltcG9ydCB7IGNyZWF0ZUF1ZGlvLCBBdWRpb01hbmFnZXIgfSBmcm9tICdAcGlsbG93Zm9ydC93ZWIta2l0L2F1ZGlvJztcblxuZXhwb3J0IGNsYXNzIFNvdW5kQmFuayB7XG4gIHByaXZhdGUgYXVkaW86IEF1ZGlvTWFuYWdlcjtcbiAgcHJpdmF0ZSBiZ21Mb2FkZWQgPSBmYWxzZTtcbiAgcHJpdmF0ZSBiZ21TdGFydGVkID0gZmFsc2U7XG4gIHByaXZhdGUgbG9hZGVkVHJhY2tzID0gbmV3IFNldDxzdHJpbmc+KCk7XG4gIHByaXZhdGUgbm9pc2VCdWZmZXI6IEF1ZGlvQnVmZmVyIHwgbnVsbCA9IG51bGw7XG5cbiAgY29uc3RydWN0b3IoKSB7XG4gICAgdGhpcy5hdWRpbyA9IGNyZWF0ZUF1ZGlvKHtcbiAgICAgIGJnbVZvbHVtZTogMC4zNixcbiAgICAgIHNmeFZvbHVtZTogMC44MixcbiAgICAgIG11dGVTdG9yYWdlS2V5OiAnYWZ0ZXJub29uX3BhbmNoYXlhdF9tdXRlZCcsXG4gICAgICBkZWZhdWx0U2Z4TWluR2FwTXM6IDI4LFxuICAgIH0pO1xuICB9XG5cbiAgYXN5bmMgcHJlbG9hZCgpOiBQcm9taXNlPHZvaWQ+IHtcbiAgICB0cnkge1xuICAgICAgY29uc3QgcmVzID0gYXdhaXQgdGhpcy5hdWRpby5sb2FkKHtcbiAgICAgICAgYmdtOiAnYXNzZXRzL2F1ZGlvL3BhbmNoYXlhdF9iZ20ubXAzJyxcbiAgICAgICAgc2FzdXI6ICdhc3NldHMvYXVkaW8vc2FzdXIubXAzJyxcbiAgICAgICAgZGVraDogJ2Fzc2V0cy9hdWRpby9kZWtoLm1wMycsXG4gICAgICAgIGRla2hfaGl0OiAnYXNzZXRzL2F1ZGlvL2Rla2hfaGl0Lm1wMycsXG4gICAgICAgIGNvd19tb29fMTogJ2Fzc2V0cy9hdWRpby9jb3dfbW9vXzEubXAzJyxcbiAgICAgICAgY293X21vb18yOiAnYXNzZXRzL2F1ZGlvL2Nvd19tb29fMi5tcDMnLFxuICAgICAgICBjb3diZWxsXzE6ICdhc3NldHMvYXVkaW8vY293YmVsbF8xLm1wMycsXG4gICAgICAgIGNvd2JlbGxfMjogJ2Fzc2V0cy9hdWRpby9jb3diZWxsXzIubXAzJyxcbiAgICAgIH0pO1xuICAgICAgZm9yIChjb25zdCBrIG9mIHJlcy5sb2FkZWQpIHtcbiAgICAgICAgdGhpcy5sb2FkZWRUcmFja3MuYWRkKGspO1xuICAgICAgfVxuICAgICAgdGhpcy5iZ21Mb2FkZWQgPSB0aGlzLmxvYWRlZFRyYWNrcy5oYXMoJ2JnbScpO1xuICAgIH0gY2F0Y2gge1xuICAgICAgdGhpcy5iZ21Mb2FkZWQgPSBmYWxzZTtcbiAgICB9XG4gIH1cblxuICB1bmxvY2tBbmRTdGFydEJnbSgpOiB2b2lkIHtcbiAgICB0aGlzLmF1ZGlvLnVubG9jaygpO1xuICAgIGlmICh0aGlzLmJnbUxvYWRlZCAmJiAhdGhpcy5iZ21TdGFydGVkKSB7XG4gICAgICB0aGlzLmJnbVN0YXJ0ZWQgPSB0cnVlO1xuICAgICAgdGhpcy5hdWRpby5wbGF5QmdtKCdiZ20nLCB7IGxvb3A6IHRydWUsIHZvbHVtZTogMC4zNiwgZmFkZU1zOiA2MDAgfSk7XG4gICAgfVxuICB9XG5cbiAgcGxheVZvaWNlKGtleTogJ3Nhc3VyJyB8ICdkZWtoJyB8ICdkZWtoX2hpdCcpOiB2b2lkIHtcbiAgICBpZiAodGhpcy5hdWRpby5pc011dGVkKCkpIHJldHVybjtcbiAgICB0aGlzLmF1ZGlvLnVubG9jaygpO1xuICAgIGlmICh0aGlzLmxvYWRlZFRyYWNrcy5oYXMoa2V5KSkge1xuICAgICAgY29uc3QgZ2FwID0ga2V5ID09PSAnZGVraCcgPyAxMjAwIDogNTAwO1xuICAgICAgdGhpcy5hdWRpby5wbGF5U2Z4KGtleSwgeyB2b2x1bWU6IDEuMCwgbWluR2FwTXM6IGdhcCB9KTtcbiAgICB9XG4gIH1cblxuICBwbGF5Q293TW9vKCk6IHZvaWQge1xuICAgIGlmICh0aGlzLmF1ZGlvLmlzTXV0ZWQoKSkgcmV0dXJuO1xuICAgIGNvbnN0IGN0eCA9IHRoaXMuYXVkaW8uY29udGV4dDtcbiAgICBpZiAoIWN0eCB8fCBjdHguc3RhdGUgIT09ICdydW5uaW5nJykgcmV0dXJuO1xuICAgIGNvbnN0IGtleSA9IE1hdGgucmFuZG9tKCkgPCAwLjU1ID8gJ2Nvd19tb29fMScgOiAnY293X21vb18yJztcbiAgICBpZiAodGhpcy5sb2FkZWRUcmFja3MuaGFzKGtleSkpIHtcbiAgICAgIHRoaXMuYXVkaW8ucGxheVNmeChrZXksIHtcbiAgICAgICAgdm9sdW1lOiAwLjIyLFxuICAgICAgICByYXRlOiAwLjk0ICsgTWF0aC5yYW5kb20oKSAqIDAuMTIsXG4gICAgICAgIG1pbkdhcE1zOiA0MDAwLFxuICAgICAgfSk7XG4gICAgfSBlbHNlIGlmICh0aGlzLmF1ZGlvLnNmeEdhaW4pIHtcbiAgICAgIHRoaXMucGxheUZhbGxiYWNrQ293TW9vKGN0eCwgdGhpcy5hdWRpby5zZnhHYWluLCBjdHguY3VycmVudFRpbWUpO1xuICAgIH1cbiAgfVxuXG4gIHBsYXlDb3diZWxsKCk6IHZvaWQge1xuICAgIGlmICh0aGlzLmF1ZGlvLmlzTXV0ZWQoKSkgcmV0dXJuO1xuICAgIGNvbnN0IGN0eCA9IHRoaXMuYXVkaW8uY29udGV4dDtcbiAgICBpZiAoIWN0eCB8fCBjdHguc3RhdGUgIT09ICdydW5uaW5nJykgcmV0dXJuO1xuICAgIGNvbnN0IGtleSA9IE1hdGgucmFuZG9tKCkgPCAwLjYgPyAnY293YmVsbF8xJyA6ICdjb3diZWxsXzInO1xuICAgIGlmICh0aGlzLmxvYWRlZFRyYWNrcy5oYXMoa2V5KSkge1xuICAgICAgdGhpcy5hdWRpby5wbGF5U2Z4KGtleSwge1xuICAgICAgICB2b2x1bWU6IDAuMTYsXG4gICAgICAgIHJhdGU6IDAuOTMgKyBNYXRoLnJhbmRvbSgpICogMC4xNCxcbiAgICAgICAgbWluR2FwTXM6IDI1MDAsXG4gICAgICB9KTtcbiAgICB9IGVsc2UgaWYgKHRoaXMuYXVkaW8uc2Z4R2Fpbikge1xuICAgICAgdGhpcy5wbGF5RmFsbGJhY2tDb3diZWxsKGN0eCwgdGhpcy5hdWRpby5zZnhHYWluLCBjdHguY3VycmVudFRpbWUpO1xuICAgIH1cbiAgfVxuXG4gIHRvZ2dsZU11dGUoKTogYm9vbGVhbiB7XG4gICAgcmV0dXJuIHRoaXMuYXVkaW8udG9nZ2xlTXV0ZSgpO1xuICB9XG5cbiAgaXNNdXRlZCgpOiBib29sZWFuIHtcbiAgICByZXR1cm4gdGhpcy5hdWRpby5pc011dGVkKCk7XG4gIH1cblxuICBwcml2YXRlIGdldE5vaXNlQnVmZmVyKGN0eDogQXVkaW9Db250ZXh0KTogQXVkaW9CdWZmZXIge1xuICAgIGlmICh0aGlzLm5vaXNlQnVmZmVyICYmIHRoaXMubm9pc2VCdWZmZXIuc2FtcGxlUmF0ZSA9PT0gY3R4LnNhbXBsZVJhdGUpIHtcbiAgICAgIHJldHVybiB0aGlzLm5vaXNlQnVmZmVyO1xuICAgIH1cbiAgICBjb25zdCBsZW4gPSBNYXRoLmZsb29yKGN0eC5zYW1wbGVSYXRlICogMC44KTtcbiAgICBjb25zdCBidWYgPSBjdHguY3JlYXRlQnVmZmVyKDEsIGxlbiwgY3R4LnNhbXBsZVJhdGUpO1xuICAgIGNvbnN0IGRhdGEgPSBidWYuZ2V0Q2hhbm5lbERhdGEoMCk7XG4gICAgZm9yIChsZXQgaSA9IDA7IGkgPCBsZW47IGkrKykge1xuICAgICAgZGF0YVtpXSA9IE1hdGgucmFuZG9tKCkgKiAyIC0gMTtcbiAgICB9XG4gICAgdGhpcy5ub2lzZUJ1ZmZlciA9IGJ1ZjtcbiAgICByZXR1cm4gYnVmO1xuICB9XG5cbiAgcGxheShuYW1lOiBzdHJpbmcpOiB2b2lkIHtcbiAgICBpZiAodGhpcy5hdWRpby5pc011dGVkKCkpIHJldHVybjtcbiAgICBjb25zdCBjdHggPSB0aGlzLmF1ZGlvLmNvbnRleHQ7XG4gICAgY29uc3Qgb3V0ID0gdGhpcy5hdWRpby5zZnhHYWluO1xuICAgIGlmICghY3R4IHx8ICFvdXQgfHwgY3R4LnN0YXRlID09PSAnc3VzcGVuZGVkJykgcmV0dXJuO1xuXG4gICAgY29uc3Qgbm93ID0gY3R4LmN1cnJlbnRUaW1lO1xuXG4gICAgc3dpdGNoIChuYW1lKSB7XG4gICAgICBjYXNlICd3aG9vc2hfYnJvb20nOlxuICAgICAgICAvLyBCcmlzdGx5IGJyb29tIHN3aXNoXG4gICAgICAgIHRoaXMucGxheU5vaXNlU3dlZXAoY3R4LCBvdXQsIG5vdywgMC4xNiwgMTgwMCwgNDIwLCAwLjMpO1xuICAgICAgICB0aGlzLnBsYXlUb25lKGN0eCwgb3V0LCBub3csICd0cmlhbmdsZScsIDI4MCwgMTIwLCAwLjEyLCAwLjE0KTtcbiAgICAgICAgYnJlYWs7XG4gICAgICBjYXNlICd3aG9vc2hfYmFtYm9vJzpcbiAgICAgICAgLy8gU25hcHB5IGJhbWJvbyBjYW5lIHdoaXBcbiAgICAgICAgdGhpcy5wbGF5Tm9pc2VTd2VlcChjdHgsIG91dCwgbm93LCAwLjE0LCAxMTAwLCAyNjAsIDAuMzQpO1xuICAgICAgICB0aGlzLnBsYXlUb25lKGN0eCwgb3V0LCBub3csICdzaW5lJywgMzQwLCAxNDAsIDAuMTIsIDAuMik7XG4gICAgICAgIGJyZWFrO1xuICAgICAgY2FzZSAnd2hvb3NoX2hlYXZ5JzpcbiAgICAgICAgdGhpcy5wbGF5Tm9pc2VTd2VlcChjdHgsIG91dCwgbm93LCAwLjE4LCA2MDAsIDE2MCwgMC4zNCk7XG4gICAgICAgIHRoaXMucGxheVRvbmUoY3R4LCBvdXQsIG5vdywgJ3RyaWFuZ2xlJywgMTkwLCA4MCwgMC4xNiwgMC4yMik7XG4gICAgICAgIGJyZWFrO1xuICAgICAgY2FzZSAnaGl0X2xpZ2h0JzpcbiAgICAgICAgdGhpcy5wbGF5Tm9pc2VTd2VlcChjdHgsIG91dCwgbm93LCAwLjA5LCAxNjAwLCA0MjAsIDAuNCk7XG4gICAgICAgIHRoaXMucGxheVRvbmUoY3R4LCBvdXQsIG5vdywgJ3RyaWFuZ2xlJywgMjcwLCA5NSwgMC4xLCAwLjM2KTtcbiAgICAgICAgYnJlYWs7XG4gICAgICBjYXNlICdoaXRfaGVhdnknOlxuICAgICAgICB0aGlzLnBsYXlOb2lzZVN3ZWVwKGN0eCwgb3V0LCBub3csIDAuMTYsIDEyMDAsIDE4MCwgMC41Mik7XG4gICAgICAgIHRoaXMucGxheVRvbmUoY3R4LCBvdXQsIG5vdywgJ3Nhd3Rvb3RoJywgMTc1LCA0NCwgMC4yMSwgMC40NCk7XG4gICAgICAgIHRoaXMucGxheVRvbmUoY3R4LCBvdXQsIG5vdywgJ3NpbmUnLCAxMDAsIDM2LCAwLjI0LCAwLjUyKTtcbiAgICAgICAgYnJlYWs7XG4gICAgICBjYXNlICdibG9jayc6XG4gICAgICAgIHRoaXMucGxheVRvbmUoY3R4LCBvdXQsIG5vdywgJ3NxdWFyZScsIDYyMCwgMjgwLCAwLjA3LCAwLjIyKTtcbiAgICAgICAgdGhpcy5wbGF5VG9uZShjdHgsIG91dCwgbm93LCAndHJpYW5nbGUnLCA5NjAsIDUwMCwgMC4wNSwgMC4yNCk7XG4gICAgICAgIHRoaXMucGxheU5vaXNlU3dlZXAoY3R4LCBvdXQsIG5vdywgMC4wNiwgMjIwMCwgODAwLCAwLjIpO1xuICAgICAgICBicmVhaztcbiAgICAgIGNhc2UgJ3N0dW1ibGUnOlxuICAgICAgICAvLyBGdW5ueSBjb21pYyBzbGlwL3N0dW1ibGUgd29iYmxlXG4gICAgICAgIHRoaXMucGxheVRvbmUoY3R4LCBvdXQsIG5vdywgJ3NpbmUnLCAzMTAsIDE1MCwgMC4xNCwgMC4xOCk7XG4gICAgICAgIHRoaXMucGxheVRvbmUoY3R4LCBvdXQsIG5vdyArIDAuMDcsICd0cmlhbmdsZScsIDE4MCwgMjYwLCAwLjEsIDAuMTQpO1xuICAgICAgICBicmVhaztcbiAgICAgIGNhc2UgJ2Rvb3JfY3JlYWsnOlxuICAgICAgICAvLyBGdW5ueSB3b29kZW4gUGFuY2hheWF0IGRvb3IgY3JlYWtpbmcgb3BlbiB0aGVuIHNsYW1taW5nIHNodXQhXG4gICAgICAgIHRoaXMucGxheURvb3JDcmVhayhjdHgsIG91dCwgbm93KTtcbiAgICAgICAgYnJlYWs7XG4gICAgICBjYXNlICdsYXVraV90aHJvdyc6XG4gICAgICAgIC8vIENvbWVkaWMgYXJjIHRocm93IGJvaW5nLXdob29zaFxuICAgICAgICB0aGlzLnBsYXlUb25lKGN0eCwgb3V0LCBub3csICdzaW5lJywgMjEwLCA1NDAsIDAuMTgsIDAuMjgpO1xuICAgICAgICB0aGlzLnBsYXlOb2lzZVN3ZWVwKGN0eCwgb3V0LCBub3csIDAuMTYsIDgwMCwgMzIwLCAwLjI0KTtcbiAgICAgICAgYnJlYWs7XG4gICAgICBjYXNlICdsYXVraV9zcGxhdCc6XG4gICAgICAgIC8vIEp1aWN5IHZlZ2V0YWJsZSBzcGxhdCFcbiAgICAgICAgdGhpcy5wbGF5Tm9pc2VTd2VlcChjdHgsIG91dCwgbm93LCAwLjIyLCAxNDAwLCAxOTAsIDAuNTUpO1xuICAgICAgICB0aGlzLnBsYXlUb25lKGN0eCwgb3V0LCBub3csICdzYXd0b290aCcsIDI2MCwgNTUsIDAuMTgsIDAuMzgpO1xuICAgICAgICB0aGlzLnBsYXlUb25lKGN0eCwgb3V0LCBub3cgKyAwLjA0LCAndHJpYW5nbGUnLCA0ODAsIDExMCwgMC4xNCwgMC4yNik7XG4gICAgICAgIGJyZWFrO1xuICAgICAgY2FzZSAnY29va2VyX3doaXN0bGUnOlxuICAgICAgICAvLyBJY29uaWMgc2hyaWxsIEluZGlhbiBwcmVzc3VyZSBjb29rZXIgd2hpc3RsZSAoXCJzZWV0aVwiKSFcbiAgICAgICAgdGhpcy5wbGF5Q29va2VyV2hpc3RsZShjdHgsIG91dCwgbm93KTtcbiAgICAgICAgYnJlYWs7XG4gICAgICBjYXNlICdzdGVhbV9idXJzdCc6XG4gICAgICAgIC8vIEV4cGxvc2l2ZSBzdGVhbSBoaXNzICsgbWV0YWxsaWMgY29va2VyIGNsYW5rXG4gICAgICAgIHRoaXMucGxheU5vaXNlU3dlZXAoY3R4LCBvdXQsIG5vdywgMC40MiwgMzQwMCwgOTAwLCAwLjUyKTtcbiAgICAgICAgdGhpcy5wbGF5VG9uZShjdHgsIG91dCwgbm93LCAnc3F1YXJlJywgNTIwLCAxNjAsIDAuMTQsIDAuMjQpO1xuICAgICAgICB0aGlzLnBsYXlUb25lKGN0eCwgb3V0LCBub3csICdzaW5lJywgMTMwLCA0MiwgMC4yNiwgMC40NCk7XG4gICAgICAgIGJyZWFrO1xuICAgICAgY2FzZSAnc3VwZXInOlxuICAgICAgICB0aGlzLnBsYXlUb25lKGN0eCwgb3V0LCBub3csICdzYXd0b290aCcsIDIyMCwgNjIwLCAwLjI2LCAwLjI2KTtcbiAgICAgICAgdGhpcy5wbGF5VG9uZShjdHgsIG91dCwgbm93LCAnc2luZScsIDQ0MCwgODIwLCAwLjMsIDAuMjgpO1xuICAgICAgICBicmVhaztcbiAgICAgIGNhc2UgJ2JlbGwnOlxuICAgICAgICB0aGlzLnBsYXlCZWxsU3RyaWtlKGN0eCwgb3V0LCBub3csIDAuMzQpO1xuICAgICAgICB0aGlzLnBsYXlCZWxsU3RyaWtlKGN0eCwgb3V0LCBub3cgKyAwLjE4LCAwLjMpO1xuICAgICAgICBicmVhaztcbiAgICAgIGNhc2UgJ2tvJzpcbiAgICAgICAgdGhpcy5wbGF5VG9uZShjdHgsIG91dCwgbm93LCAnc2luZScsIDEzNSwgMzYsIDAuNjUsIDAuNTgpO1xuICAgICAgICB0aGlzLnBsYXlCZWxsU3RyaWtlKGN0eCwgb3V0LCBub3cgKyAwLjA0LCAwLjQpO1xuICAgICAgICB0aGlzLnBsYXlOb2lzZVN3ZWVwKGN0eCwgb3V0LCBub3csIDAuMzUsIDkwMCwgMTIwLCAwLjM4KTtcbiAgICAgICAgYnJlYWs7XG4gICAgICBjYXNlICdqdW1wJzpcbiAgICAgICAgdGhpcy5wbGF5VG9uZShjdHgsIG91dCwgbm93LCAnc2luZScsIDE5MCwgMzYwLCAwLjEsIDAuMTYpO1xuICAgICAgICBicmVhaztcbiAgICAgIGNhc2UgJ2xhbmQnOlxuICAgICAgICB0aGlzLnBsYXlOb2lzZVN3ZWVwKGN0eCwgb3V0LCBub3csIDAuMDcsIDM2MCwgMTEwLCAwLjE4KTtcbiAgICAgICAgYnJlYWs7XG4gICAgICBjYXNlICd1aSc6XG4gICAgICAgIHRoaXMucGxheVRvbmUoY3R4LCBvdXQsIG5vdywgJ3RyaWFuZ2xlJywgNTIwLCA3NjAsIDAuMDcsIDAuMjIpO1xuICAgICAgICBicmVhaztcbiAgICB9XG4gIH1cblxuICBwcml2YXRlIHBsYXlEb29yQ3JlYWsoY3R4OiBBdWRpb0NvbnRleHQsIG91dDogR2Fpbk5vZGUsIHN0YXJ0OiBudW1iZXIpOiB2b2lkIHtcbiAgICAvLyBXYXJibHkgcnVzdHkgaGluZ2UgY3JlYWsgb3BlbiAoMC4wcyAtPiAwLjQycykgKyB3b29kZW4gc2xhbSBzaHV0ICgwLjg1cylcbiAgICBjb25zdCBvc2MgPSBjdHguY3JlYXRlT3NjaWxsYXRvcigpO1xuICAgIGNvbnN0IGxmbyA9IGN0eC5jcmVhdGVPc2NpbGxhdG9yKCk7XG4gICAgY29uc3QgbGZvR2FpbiA9IGN0eC5jcmVhdGVHYWluKCk7XG4gICAgY29uc3QgZmlsdGVyID0gY3R4LmNyZWF0ZUJpcXVhZEZpbHRlcigpO1xuICAgIGNvbnN0IGdhaW4gPSBjdHguY3JlYXRlR2FpbigpO1xuXG4gICAgb3NjLnR5cGUgPSAnc2F3dG9vdGgnO1xuICAgIG9zYy5mcmVxdWVuY3kuc2V0VmFsdWVBdFRpbWUoMTkwLCBzdGFydCk7XG4gICAgb3NjLmZyZXF1ZW5jeS5saW5lYXJSYW1wVG9WYWx1ZUF0VGltZSgzNjAsIHN0YXJ0ICsgMC4xNCk7XG4gICAgb3NjLmZyZXF1ZW5jeS5saW5lYXJSYW1wVG9WYWx1ZUF0VGltZSgyNDAsIHN0YXJ0ICsgMC4yOCk7XG4gICAgb3NjLmZyZXF1ZW5jeS5saW5lYXJSYW1wVG9WYWx1ZUF0VGltZSg0MjAsIHN0YXJ0ICsgMC40NCk7XG5cbiAgICBsZm8udHlwZSA9ICdzaW5lJztcbiAgICBsZm8uZnJlcXVlbmN5LnNldFZhbHVlQXRUaW1lKDI0LCBzdGFydCk7XG4gICAgbGZvR2Fpbi5nYWluLnNldFZhbHVlQXRUaW1lKDM4LCBzdGFydCk7XG4gICAgbGZvLmNvbm5lY3QobGZvR2Fpbik7XG4gICAgbGZvR2Fpbi5jb25uZWN0KG9zYy5mcmVxdWVuY3kpO1xuXG4gICAgZmlsdGVyLnR5cGUgPSAnYmFuZHBhc3MnO1xuICAgIGZpbHRlci5mcmVxdWVuY3kuc2V0VmFsdWVBdFRpbWUoOTIwLCBzdGFydCk7XG4gICAgZmlsdGVyLlEudmFsdWUgPSA0LjI7XG5cbiAgICBnYWluLmdhaW4uc2V0VmFsdWVBdFRpbWUoMC4wMDEsIHN0YXJ0KTtcbiAgICBnYWluLmdhaW4ubGluZWFyUmFtcFRvVmFsdWVBdFRpbWUoMC4zMiwgc3RhcnQgKyAwLjA1KTtcbiAgICBnYWluLmdhaW4uc2V0VmFsdWVBdFRpbWUoMC4yOCwgc3RhcnQgKyAwLjM2KTtcbiAgICBnYWluLmdhaW4uZXhwb25lbnRpYWxSYW1wVG9WYWx1ZUF0VGltZSgwLjAwMSwgc3RhcnQgKyAwLjQ4KTtcblxuICAgIG9zYy5jb25uZWN0KGZpbHRlcik7XG4gICAgZmlsdGVyLmNvbm5lY3QoZ2Fpbik7XG4gICAgZ2Fpbi5jb25uZWN0KG91dCk7XG4gICAgb3NjLnN0YXJ0KHN0YXJ0KTtcbiAgICBsZm8uc3RhcnQoc3RhcnQpO1xuICAgIG9zYy5zdG9wKHN0YXJ0ICsgMC41KTtcbiAgICBsZm8uc3RvcChzdGFydCArIDAuNSk7XG5cbiAgICAvLyBTZWNvbmQgc2hvcnRlciBjcmVhayArIHdvb2RlbiBkb29yIHNsYW0gc2h1dFxuICAgIHRoaXMucGxheVRvbmUoY3R4LCBvdXQsIHN0YXJ0ICsgMC43MiwgJ3Nhd3Rvb3RoJywgMzQwLCAxODAsIDAuMTYsIDAuMTgpO1xuICAgIHRoaXMucGxheU5vaXNlU3dlZXAoY3R4LCBvdXQsIHN0YXJ0ICsgMC44OCwgMC4xLCA0ODAsIDkwLCAwLjQyKTtcbiAgICB0aGlzLnBsYXlUb25lKGN0eCwgb3V0LCBzdGFydCArIDAuODgsICdzaW5lJywgMTIwLCA0NCwgMC4xMiwgMC4zOCk7XG4gIH1cblxuICBwcml2YXRlIHBsYXlDb29rZXJXaGlzdGxlKGN0eDogQXVkaW9Db250ZXh0LCBvdXQ6IEdhaW5Ob2RlLCBzdGFydDogbnVtYmVyKTogdm9pZCB7XG4gICAgLy8gSGlnaC1waXRjaGVkIHByZXNzdXJpemVkIHN0ZWFtIHdoaXN0bGVcbiAgICBjb25zdCBkdXIgPSAwLjI4O1xuICAgIGNvbnN0IG9zYyA9IGN0eC5jcmVhdGVPc2NpbGxhdG9yKCk7XG4gICAgY29uc3QgZyA9IGN0eC5jcmVhdGVHYWluKCk7XG4gICAgb3NjLnR5cGUgPSAnc2luZSc7XG4gICAgb3NjLmZyZXF1ZW5jeS5zZXRWYWx1ZUF0VGltZSgxOTUwLCBzdGFydCk7XG4gICAgb3NjLmZyZXF1ZW5jeS5leHBvbmVudGlhbFJhbXBUb1ZhbHVlQXRUaW1lKDI3NTAsIHN0YXJ0ICsgMC4xKTtcbiAgICBvc2MuZnJlcXVlbmN5LmV4cG9uZW50aWFsUmFtcFRvVmFsdWVBdFRpbWUoMjM1MCwgc3RhcnQgKyBkdXIpO1xuICAgIGcuZ2Fpbi5zZXRWYWx1ZUF0VGltZSgwLjAwMSwgc3RhcnQpO1xuICAgIGcuZ2Fpbi5saW5lYXJSYW1wVG9WYWx1ZUF0VGltZSgwLjI0LCBzdGFydCArIDAuMDMpO1xuICAgIGcuZ2Fpbi5leHBvbmVudGlhbFJhbXBUb1ZhbHVlQXRUaW1lKDAuMDAxLCBzdGFydCArIGR1cik7XG4gICAgb3NjLmNvbm5lY3QoZyk7XG4gICAgZy5jb25uZWN0KG91dCk7XG4gICAgb3NjLnN0YXJ0KHN0YXJ0KTtcbiAgICBvc2Muc3RvcChzdGFydCArIGR1ciArIDAuMDIpO1xuXG4gICAgdGhpcy5wbGF5Tm9pc2VTd2VlcChjdHgsIG91dCwgc3RhcnQsIGR1ciwgMzgwMCwgMjIwMCwgMC4yNCk7XG4gIH1cblxuICBwcml2YXRlIHBsYXlUb25lKFxuICAgIGN0eDogQXVkaW9Db250ZXh0LFxuICAgIG91dDogR2Fpbk5vZGUsXG4gICAgc3RhcnQ6IG51bWJlcixcbiAgICB0eXBlOiBPc2NpbGxhdG9yVHlwZSxcbiAgICBmcmVxU3RhcnQ6IG51bWJlcixcbiAgICBmcmVxRW5kOiBudW1iZXIsXG4gICAgZHVyOiBudW1iZXIsXG4gICAgcGVha0dhaW46IG51bWJlclxuICApOiB2b2lkIHtcbiAgICBjb25zdCBvc2MgPSBjdHguY3JlYXRlT3NjaWxsYXRvcigpO1xuICAgIGNvbnN0IGdhaW4gPSBjdHguY3JlYXRlR2FpbigpO1xuICAgIG9zYy50eXBlID0gdHlwZTtcbiAgICBvc2MuZnJlcXVlbmN5LnNldFZhbHVlQXRUaW1lKGZyZXFTdGFydCwgc3RhcnQpO1xuICAgIG9zYy5mcmVxdWVuY3kuZXhwb25lbnRpYWxSYW1wVG9WYWx1ZUF0VGltZShNYXRoLm1heCgyMCwgZnJlcUVuZCksIHN0YXJ0ICsgZHVyKTtcbiAgICBnYWluLmdhaW4uc2V0VmFsdWVBdFRpbWUoMC4wMDEsIHN0YXJ0KTtcbiAgICBnYWluLmdhaW4ubGluZWFyUmFtcFRvVmFsdWVBdFRpbWUocGVha0dhaW4sIHN0YXJ0ICsgMC4wMSk7XG4gICAgZ2Fpbi5nYWluLmV4cG9uZW50aWFsUmFtcFRvVmFsdWVBdFRpbWUoMC4wMDEsIHN0YXJ0ICsgZHVyKTtcbiAgICBvc2MuY29ubmVjdChnYWluKTtcbiAgICBnYWluLmNvbm5lY3Qob3V0KTtcbiAgICBvc2Muc3RhcnQoc3RhcnQpO1xuICAgIG9zYy5zdG9wKHN0YXJ0ICsgZHVyICsgMC4wMik7XG4gIH1cblxuICBwcml2YXRlIHBsYXlOb2lzZVN3ZWVwKFxuICAgIGN0eDogQXVkaW9Db250ZXh0LFxuICAgIG91dDogR2Fpbk5vZGUsXG4gICAgc3RhcnQ6IG51bWJlcixcbiAgICBkdXI6IG51bWJlcixcbiAgICBmcmVxU3RhcnQ6IG51bWJlcixcbiAgICBmcmVxRW5kOiBudW1iZXIsXG4gICAgcGVha0dhaW46IG51bWJlclxuICApOiB2b2lkIHtcbiAgICBjb25zdCBzcmMgPSBjdHguY3JlYXRlQnVmZmVyU291cmNlKCk7XG4gICAgc3JjLmJ1ZmZlciA9IHRoaXMuZ2V0Tm9pc2VCdWZmZXIoY3R4KTtcbiAgICBjb25zdCBmaWx0ZXIgPSBjdHguY3JlYXRlQmlxdWFkRmlsdGVyKCk7XG4gICAgZmlsdGVyLnR5cGUgPSAnYmFuZHBhc3MnO1xuICAgIGZpbHRlci5RLnZhbHVlID0gMS40O1xuICAgIGZpbHRlci5mcmVxdWVuY3kuc2V0VmFsdWVBdFRpbWUoZnJlcVN0YXJ0LCBzdGFydCk7XG4gICAgZmlsdGVyLmZyZXF1ZW5jeS5leHBvbmVudGlhbFJhbXBUb1ZhbHVlQXRUaW1lKE1hdGgubWF4KDQwLCBmcmVxRW5kKSwgc3RhcnQgKyBkdXIpO1xuICAgIGNvbnN0IGdhaW4gPSBjdHguY3JlYXRlR2FpbigpO1xuICAgIGdhaW4uZ2Fpbi5zZXRWYWx1ZUF0VGltZSgwLjAwMSwgc3RhcnQpO1xuICAgIGdhaW4uZ2Fpbi5saW5lYXJSYW1wVG9WYWx1ZUF0VGltZShwZWFrR2Fpbiwgc3RhcnQgKyAwLjAxMik7XG4gICAgZ2Fpbi5nYWluLmV4cG9uZW50aWFsUmFtcFRvVmFsdWVBdFRpbWUoMC4wMDEsIHN0YXJ0ICsgZHVyKTtcbiAgICBzcmMuY29ubmVjdChmaWx0ZXIpO1xuICAgIGZpbHRlci5jb25uZWN0KGdhaW4pO1xuICAgIGdhaW4uY29ubmVjdChvdXQpO1xuICAgIHNyYy5zdGFydChzdGFydCk7XG4gICAgc3JjLnN0b3Aoc3RhcnQgKyBkdXIgKyAwLjAyKTtcbiAgfVxuXG4gIHByaXZhdGUgcGxheUJlbGxTdHJpa2UoY3R4OiBBdWRpb0NvbnRleHQsIG91dDogR2Fpbk5vZGUsIHN0YXJ0OiBudW1iZXIsIHBlYWs6IG51bWJlcik6IHZvaWQge1xuICAgIGNvbnN0IGZyZXFzID0gWzc4MCwgMTE3MCwgMTU2MCwgMjExMF07XG4gICAgZnJlcXMuZm9yRWFjaCgoZiwgaWR4KSA9PiB7XG4gICAgICBjb25zdCBvc2MgPSBjdHguY3JlYXRlT3NjaWxsYXRvcigpO1xuICAgICAgY29uc3QgZyA9IGN0eC5jcmVhdGVHYWluKCk7XG4gICAgICBvc2MudHlwZSA9IGlkeCA9PT0gMCA/ICd0cmlhbmdsZScgOiAnc2luZSc7XG4gICAgICBvc2MuZnJlcXVlbmN5LnNldFZhbHVlQXRUaW1lKGYsIHN0YXJ0KTtcbiAgICAgIGNvbnN0IGFtcCA9IHBlYWsgLyAoaWR4ICsgMS4yKTtcbiAgICAgIGcuZ2Fpbi5zZXRWYWx1ZUF0VGltZSgwLjAwMSwgc3RhcnQpO1xuICAgICAgZy5nYWluLmxpbmVhclJhbXBUb1ZhbHVlQXRUaW1lKGFtcCwgc3RhcnQgKyAwLjAwNik7XG4gICAgICBnLmdhaW4uZXhwb25lbnRpYWxSYW1wVG9WYWx1ZUF0VGltZSgwLjAwMSwgc3RhcnQgKyAwLjU1IC0gaWR4ICogMC4wOCk7XG4gICAgICBvc2MuY29ubmVjdChnKTtcbiAgICAgIGcuY29ubmVjdChvdXQpO1xuICAgICAgb3NjLnN0YXJ0KHN0YXJ0KTtcbiAgICAgIG9zYy5zdG9wKHN0YXJ0ICsgMC42KTtcbiAgICB9KTtcbiAgfVxuXG4gIHByaXZhdGUgcGxheUZhbGxiYWNrQ293TW9vKGN0eDogQXVkaW9Db250ZXh0LCBvdXQ6IEdhaW5Ob2RlLCBzdGFydDogbnVtYmVyKTogdm9pZCB7XG4gICAgY29uc3QgZHVyID0gMS40O1xuICAgIGNvbnN0IG9zYyA9IGN0eC5jcmVhdGVPc2NpbGxhdG9yKCk7XG4gICAgY29uc3QgZmlsdGVyID0gY3R4LmNyZWF0ZUJpcXVhZEZpbHRlcigpO1xuICAgIGNvbnN0IGdhaW4gPSBjdHguY3JlYXRlR2FpbigpO1xuICAgIG9zYy50eXBlID0gJ3Nhd3Rvb3RoJztcbiAgICBvc2MuZnJlcXVlbmN5LnNldFZhbHVlQXRUaW1lKDExOCwgc3RhcnQpO1xuICAgIG9zYy5mcmVxdWVuY3kubGluZWFyUmFtcFRvVmFsdWVBdFRpbWUoMTQyLCBzdGFydCArIDAuNTUpO1xuICAgIG9zYy5mcmVxdWVuY3kubGluZWFyUmFtcFRvVmFsdWVBdFRpbWUoMTA0LCBzdGFydCArIGR1cik7XG5cbiAgICBmaWx0ZXIudHlwZSA9ICdiYW5kcGFzcyc7XG4gICAgZmlsdGVyLmZyZXF1ZW5jeS5zZXRWYWx1ZUF0VGltZSg0MjAsIHN0YXJ0KTtcbiAgICBmaWx0ZXIuUS52YWx1ZSA9IDMuMjtcblxuICAgIGdhaW4uZ2Fpbi5zZXRWYWx1ZUF0VGltZSgwLjAwMSwgc3RhcnQpO1xuICAgIGdhaW4uZ2Fpbi5saW5lYXJSYW1wVG9WYWx1ZUF0VGltZSgwLjExLCBzdGFydCArIDAuMjUpO1xuICAgIGdhaW4uZ2Fpbi5zZXRWYWx1ZUF0VGltZSgwLjA5NSwgc3RhcnQgKyAwLjkpO1xuICAgIGdhaW4uZ2Fpbi5leHBvbmVudGlhbFJhbXBUb1ZhbHVlQXRUaW1lKDAuMDAxLCBzdGFydCArIGR1cik7XG5cbiAgICBvc2MuY29ubmVjdChmaWx0ZXIpO1xuICAgIGZpbHRlci5jb25uZWN0KGdhaW4pO1xuICAgIGdhaW4uY29ubmVjdChvdXQpO1xuICAgIG9zYy5zdGFydChzdGFydCk7XG4gICAgb3NjLnN0b3Aoc3RhcnQgKyBkdXIgKyAwLjA1KTtcbiAgfVxuXG4gIHByaXZhdGUgcGxheUZhbGxiYWNrQ293YmVsbChjdHg6IEF1ZGlvQ29udGV4dCwgb3V0OiBHYWluTm9kZSwgc3RhcnQ6IG51bWJlcik6IHZvaWQge1xuICAgIGNvbnN0IGZyZXFzID0gWzUzMCwgNzg1LCAxMTM1XTtcbiAgICBmcmVxcy5mb3JFYWNoKChmLCBpZHgpID0+IHtcbiAgICAgIGNvbnN0IG9zYyA9IGN0eC5jcmVhdGVPc2NpbGxhdG9yKCk7XG4gICAgICBjb25zdCBnID0gY3R4LmNyZWF0ZUdhaW4oKTtcbiAgICAgIG9zYy50eXBlID0gJ3NpbmUnO1xuICAgICAgb3NjLmZyZXF1ZW5jeS5zZXRWYWx1ZUF0VGltZShmLCBzdGFydCk7XG4gICAgICBjb25zdCBhbXAgPSAwLjA3NSAvIChpZHggKyAxLjEpO1xuICAgICAgZy5nYWluLnNldFZhbHVlQXRUaW1lKDAuMDAxLCBzdGFydCk7XG4gICAgICBnLmdhaW4ubGluZWFyUmFtcFRvVmFsdWVBdFRpbWUoYW1wLCBzdGFydCArIDAuMDA4KTtcbiAgICAgIGcuZ2Fpbi5leHBvbmVudGlhbFJhbXBUb1ZhbHVlQXRUaW1lKDAuMDAxLCBzdGFydCArIDAuNTIgLSBpZHggKiAwLjEpO1xuICAgICAgb3NjLmNvbm5lY3QoZyk7XG4gICAgICBnLmNvbm5lY3Qob3V0KTtcbiAgICAgIG9zYy5zdGFydChzdGFydCk7XG4gICAgICBvc2Muc3RvcChzdGFydCArIDAuNTYpO1xuICAgIH0pO1xuICB9XG59XG4iLCAiaW1wb3J0IFBoYXNlciBmcm9tICdwaGFzZXInO1xuaW1wb3J0IHsgc2V0VG91Y2hDb250cm9scyB9IGZyb20gJ0BwaWxsb3dmb3J0L3dlYi1raXQvcGxhdGZvcm0nO1xuaW1wb3J0IHsgQ29tYmF0RW5naW5lLCBlbXB0eUlucHV0IH0gZnJvbSAnLi4vY29tYmF0L0NvbWJhdEVuZ2luZSc7XG5pbXBvcnQgeyBGaWdodGVyQUkgfSBmcm9tICcuLi9haS9GaWdodGVyQUknO1xuaW1wb3J0IHsgRmlnaHRlclJpZyB9IGZyb20gJy4uL2ZpZ2h0ZXJzL0ZpZ2h0ZXJSaWcnO1xuaW1wb3J0IHsgU291bmRCYW5rIH0gZnJvbSAnLi4vYXVkaW8vc2Z4JztcbmltcG9ydCB7IFRhYmVsYUFtYmllbmNlIH0gZnJvbSAnLi4vYW1iaWVudC9UYWJlbGFBbWJpZW5jZSc7XG5pbXBvcnQge1xuICBHUk9VTkRfWSxcbiAgU1RBR0VfSEVJR0hULFxuICBTVEFHRV9XSURUSCxcbn0gZnJvbSAnLi4vZGF0YS9tb3Zlcyc7XG5pbXBvcnQge1xuICBDb21iYXRFdmVudCxcbiAgR2FtZU1vZGUsXG4gIElucHV0U3RhdGUsXG4gIFByb2plY3RpbGVFbnRpdHksXG4gIFNjcmVlblN0YXRlLFxufSBmcm9tICcuLi90eXBlcyc7XG5cbmludGVyZmFjZSBQYXJ0aWNsZSB7XG4gIHg6IG51bWJlcjtcbiAgeTogbnVtYmVyO1xuICB2eDogbnVtYmVyO1xuICB2eTogbnVtYmVyO1xuICBzaXplOiBudW1iZXI7XG4gIGNvbG9yOiBudW1iZXI7XG4gIGFscGhhOiBudW1iZXI7XG4gIGxpZmU6IG51bWJlcjtcbiAgbWF4TGlmZTogbnVtYmVyO1xuICBncmF2aXR5OiBudW1iZXI7XG4gIGtpbmQ6ICdkdXN0JyB8ICdzcGFyaycgfCAnc3RlYW0nIHwgJ2dvdXJkJztcbn1cblxuaW50ZXJmYWNlIEd1bG1vaGFyUGV0YWwge1xuICB4OiBudW1iZXI7XG4gIHk6IG51bWJlcjtcbiAgdng6IG51bWJlcjtcbiAgdnk6IG51bWJlcjtcbiAgc2l6ZTogbnVtYmVyO1xuICByb3Q6IG51bWJlcjtcbiAgcm90U3BlZWQ6IG51bWJlcjtcbiAgc3dheVBoYXNlOiBudW1iZXI7XG4gIGNvbG9yOiBudW1iZXI7XG59XG5cbmludGVyZmFjZSBEdXN0TW90ZSB7XG4gIHg6IG51bWJlcjtcbiAgeTogbnVtYmVyO1xuICB2eDogbnVtYmVyO1xuICBzaXplOiBudW1iZXI7XG4gIHBoYXNlOiBudW1iZXI7XG4gIGFscGhhOiBudW1iZXI7XG59XG5cbmludGVyZmFjZSBGbG9hdGluZ0NhbGxvdXQge1xuICB0ZXh0OiBQaGFzZXIuR2FtZU9iamVjdHMuVGV4dDtcbiAgdnk6IG51bWJlcjtcbiAgbGlmZTogbnVtYmVyO1xuICBtYXhMaWZlOiBudW1iZXI7XG59XG5cbi8vIE1lYXN1cmVkIHdvb2RlbiBkb3VibGUtZG9vciBib3VuZHMgaW4gYXNzZXRzL2JhY2tncm91bmRzL3BhbmNoYXlhdF9hZnRlcm5vb24ucG5nIG1hcHBlZCB0byAxMjgweDcyMFxuY29uc3QgRE9PUl9YID0gNTk0O1xuY29uc3QgRE9PUl9ZID0gMzI0O1xuY29uc3QgRE9PUl9XID0gOTI7XG5jb25zdCBET09SX0ggPSAxNTI7XG5cbmV4cG9ydCBjbGFzcyBGaWdodFNjZW5lIGV4dGVuZHMgUGhhc2VyLlNjZW5lIHtcbiAgcHJpdmF0ZSBlbmdpbmUhOiBDb21iYXRFbmdpbmU7XG4gIHByaXZhdGUgYWkhOiBGaWdodGVyQUk7XG4gIHByaXZhdGUgcmlnITogRmlnaHRlclJpZztcbiAgcHJpdmF0ZSBzb3VuZEJhbmshOiBTb3VuZEJhbms7XG5cbiAgcHJpdmF0ZSBzY3JlZW5TdGF0ZTogU2NyZWVuU3RhdGUgPSAndGl0bGUnO1xuICBwcml2YXRlIG1vZGU6IEdhbWVNb2RlID0gJzFwJztcbiAgcHJpdmF0ZSBzaG93SGl0Ym94ZXMgPSBmYWxzZTtcbiAgcHJpdmF0ZSBhY2N1bXVsYXRvciA9IDA7XG4gIHByaXZhdGUgc2hha2VJbnRlbnNpdHkgPSAwO1xuICBwcml2YXRlIHN1cGVyQmFubmVyVGltZXIgPSAwO1xuICBwcml2YXRlIGRvb3JBbmltRnJhbWVzID0gMDtcbiAgcHJpdmF0ZSByZWFkb25seSBkb29yQW5pbUR1cmF0aW9uID0gNzI7XG5cbiAgLy8gU3RhZ2UgJiBncmFwaGljcyBsYXllcnMgKHdvcmxkIGNvb3JkaW5hdGVzIDEyODB4NzIwKVxuICBwcml2YXRlIHdvcmxkQ29udGFpbmVyITogUGhhc2VyLkdhbWVPYmplY3RzLkNvbnRhaW5lcjtcbiAgcHJpdmF0ZSB0YWJlbGFBbWJpZW5jZSE6IFRhYmVsYUFtYmllbmNlO1xuICBwcml2YXRlIGRvb3JHZnghOiBQaGFzZXIuR2FtZU9iamVjdHMuR3JhcGhpY3M7XG4gIHByaXZhdGUgYXRtb3NwaGVyZUdmeCE6IFBoYXNlci5HYW1lT2JqZWN0cy5HcmFwaGljcztcbiAgcHJpdmF0ZSBmeEdmeCE6IFBoYXNlci5HYW1lT2JqZWN0cy5HcmFwaGljcztcbiAgcHJpdmF0ZSBoaXRib3hHZnghOiBQaGFzZXIuR2FtZU9iamVjdHMuR3JhcGhpY3M7XG4gIHByaXZhdGUgc3VwZXJPdmVybGF5ITogUGhhc2VyLkdhbWVPYmplY3RzLlJlY3RhbmdsZTtcbiAgcHJpdmF0ZSBwcm9qZWN0aWxlU3ByaXRlcyA9IG5ldyBNYXA8bnVtYmVyLCBQaGFzZXIuR2FtZU9iamVjdHMuSW1hZ2U+KCk7XG5cbiAgcHJpdmF0ZSBwYXJ0aWNsZXM6IFBhcnRpY2xlW10gPSBbXTtcbiAgcHJpdmF0ZSBwZXRhbHM6IEd1bG1vaGFyUGV0YWxbXSA9IFtdO1xuICBwcml2YXRlIGR1c3RNb3RlczogRHVzdE1vdGVbXSA9IFtdO1xuICBwcml2YXRlIGNhbGxvdXRzOiBGbG9hdGluZ0NhbGxvdXRbXSA9IFtdO1xuXG4gIC8vIEhVRFxuICBwcml2YXRlIGh1ZENvbnRhaW5lciE6IFBoYXNlci5HYW1lT2JqZWN0cy5Db250YWluZXI7XG4gIHByaXZhdGUgaHVkR2Z4ITogUGhhc2VyLkdhbWVPYmplY3RzLkdyYXBoaWNzO1xuICBwcml2YXRlIHAxUG9ydCE6IFBoYXNlci5HYW1lT2JqZWN0cy5JbWFnZTtcbiAgcHJpdmF0ZSBwMlBvcnQhOiBQaGFzZXIuR2FtZU9iamVjdHMuSW1hZ2U7XG4gIHByaXZhdGUgdGltZXJUZXh0ITogUGhhc2VyLkdhbWVPYmplY3RzLlRleHQ7XG4gIHByaXZhdGUgcDFDb21ib1RleHQhOiBQaGFzZXIuR2FtZU9iamVjdHMuVGV4dDtcbiAgcHJpdmF0ZSBwMkNvbWJvVGV4dCE6IFBoYXNlci5HYW1lT2JqZWN0cy5UZXh0O1xuICBwcml2YXRlIHAxU3VwZXJSZWFkeVRleHQhOiBQaGFzZXIuR2FtZU9iamVjdHMuVGV4dDtcbiAgcHJpdmF0ZSBwMlN1cGVyUmVhZHlUZXh0ITogUGhhc2VyLkdhbWVPYmplY3RzLlRleHQ7XG4gIHByaXZhdGUgYW5ub3VuY2VUZXh0ITogUGhhc2VyLkdhbWVPYmplY3RzLlRleHQ7XG4gIHByaXZhdGUgYW5ub3VuY2VTdWJUZXh0ITogUGhhc2VyLkdhbWVPYmplY3RzLlRleHQ7XG4gIHByaXZhdGUgY29udHJvbHNCYXJUZXh0ITogUGhhc2VyLkdhbWVPYmplY3RzLlRleHQ7XG4gIHByaXZhdGUgaGl0Ym94QnRuVGV4dCE6IFBoYXNlci5HYW1lT2JqZWN0cy5UZXh0O1xuICBwcml2YXRlIG11dGVCdG5UZXh0ITogUGhhc2VyLkdhbWVPYmplY3RzLlRleHQ7XG5cbiAgLy8gT3ZlcmxheXNcbiAgcHJpdmF0ZSB0aXRsZUNvbnRhaW5lciE6IFBoYXNlci5HYW1lT2JqZWN0cy5Db250YWluZXI7XG4gIHByaXZhdGUgZ2FtZU92ZXJDb250YWluZXIhOiBQaGFzZXIuR2FtZU9iamVjdHMuQ29udGFpbmVyO1xuICBwcml2YXRlIGdhbWVPdmVyVGl0bGUhOiBQaGFzZXIuR2FtZU9iamVjdHMuVGV4dDtcbiAgcHJpdmF0ZSBnYW1lT3ZlclN1YiE6IFBoYXNlci5HYW1lT2JqZWN0cy5UZXh0O1xuICBwcml2YXRlIGdhbWVPdmVyV2lubmVyUG9ydHJhaXQhOiBQaGFzZXIuR2FtZU9iamVjdHMuSW1hZ2U7XG5cbiAgLy8gS2V5Ym9hcmQgYmluZGluZ3NcbiAgcHJpdmF0ZSBrZXlzITogUmVjb3JkPHN0cmluZywgUGhhc2VyLklucHV0LktleWJvYXJkLktleT47XG4gIHByaXZhdGUgaXNDb2Fyc2VQb2ludGVyID0gZmFsc2U7XG5cbiAgY29uc3RydWN0b3IoKSB7XG4gICAgc3VwZXIoJ0ZpZ2h0U2NlbmUnKTtcbiAgfVxuXG4gIGNyZWF0ZSgpOiB2b2lkIHtcbiAgICB0aGlzLnNjcmVlblN0YXRlID0gJ3RpdGxlJztcbiAgICB0aGlzLm1vZGUgPSAnMXAnO1xuICAgIHRoaXMuc2hvd0hpdGJveGVzID0gZmFsc2U7XG4gICAgdGhpcy5hY2N1bXVsYXRvciA9IDA7XG4gICAgdGhpcy5zaGFrZUludGVuc2l0eSA9IDA7XG4gICAgdGhpcy5zdXBlckJhbm5lclRpbWVyID0gMDtcbiAgICB0aGlzLmRvb3JBbmltRnJhbWVzID0gMDtcbiAgICB0aGlzLnBhcnRpY2xlcyA9IFtdO1xuICAgIHRoaXMucGV0YWxzID0gW107XG4gICAgdGhpcy5kdXN0TW90ZXMgPSBbXTtcbiAgICB0aGlzLmNhbGxvdXRzID0gW107XG4gICAgdGhpcy5wcm9qZWN0aWxlU3ByaXRlcy5jbGVhcigpO1xuXG4gICAgdGhpcy5pc0NvYXJzZVBvaW50ZXIgPVxuICAgICAgdHlwZW9mIHdpbmRvdyAhPT0gJ3VuZGVmaW5lZCcgJiZcbiAgICAgIHdpbmRvdy5tYXRjaE1lZGlhPy4oJyhwb2ludGVyOiBjb2Fyc2UpJyk/Lm1hdGNoZXMgPT09IHRydWU7XG5cbiAgICB0aGlzLnNvdW5kQmFuayA9ICh0aGlzLnJlZ2lzdHJ5LmdldCgnc291bmRCYW5rJykgYXMgU291bmRCYW5rKSA/PyBuZXcgU291bmRCYW5rKCk7XG4gICAgdGhpcy5lbmdpbmUgPSBuZXcgQ29tYmF0RW5naW5lKCk7XG4gICAgdGhpcy5lbmdpbmUucmVzZXRUaXRsZURlbW8oKTtcbiAgICB0aGlzLmFpID0gbmV3IEZpZ2h0ZXJBSSgpO1xuXG4gICAgdGhpcy53b3JsZENvbnRhaW5lciA9IHRoaXMuYWRkLmNvbnRhaW5lcigwLCAwKTtcblxuICAgIHRoaXMuYnVpbGRTdGFnZSgpO1xuICAgIHRoaXMucmlnID0gbmV3IEZpZ2h0ZXJSaWcodGhpcywgdGhpcy53b3JsZENvbnRhaW5lciwgMjApO1xuXG4gICAgdGhpcy5meEdmeCA9IHRoaXMuYWRkLmdyYXBoaWNzKCkuc2V0RGVwdGgoMjYpO1xuICAgIHRoaXMud29ybGRDb250YWluZXIuYWRkKHRoaXMuZnhHZngpO1xuXG4gICAgdGhpcy5oaXRib3hHZnggPSB0aGlzLmFkZC5ncmFwaGljcygpLnNldERlcHRoKDM1KTtcbiAgICB0aGlzLndvcmxkQ29udGFpbmVyLmFkZCh0aGlzLmhpdGJveEdmeCk7XG5cbiAgICB0aGlzLnN1cGVyT3ZlcmxheSA9IHRoaXMuYWRkXG4gICAgICAucmVjdGFuZ2xlKFNUQUdFX1dJRFRIIC8gMiwgU1RBR0VfSEVJR0hUIC8gMiwgU1RBR0VfV0lEVEgsIFNUQUdFX0hFSUdIVCwgMHgzYjFmMDksIDApXG4gICAgICAuc2V0RGVwdGgoMTgpO1xuICAgIHRoaXMud29ybGRDb250YWluZXIuYWRkKHRoaXMuc3VwZXJPdmVybGF5KTtcblxuICAgIHRoaXMuYnVpbGRIVUQoKTtcbiAgICB0aGlzLmJ1aWxkVGl0bGVPdmVybGF5KCk7XG4gICAgdGhpcy5idWlsZEdhbWVPdmVyT3ZlcmxheSgpO1xuICAgIHRoaXMuc2V0dXBLZXlib2FyZCgpO1xuICAgIHRoaXMucmVnaXN0ZXJXaW5kb3dIYW5kbGUoKTtcblxuICAgIGNvbnN0IHVubG9ja09uY2UgPSAoKSA9PiB7XG4gICAgICB0aGlzLnNvdW5kQmFuay51bmxvY2tBbmRTdGFydEJnbSgpO1xuICAgIH07XG4gICAgdGhpcy5pbnB1dC5vbmNlKCdwb2ludGVyZG93bicsIHVubG9ja09uY2UpO1xuICAgIHRoaXMuaW5wdXQua2V5Ym9hcmQ/Lm9uY2UoJ2tleWRvd24nLCB1bmxvY2tPbmNlKTtcblxuICAgIHRoaXMudXBkYXRlTGF5b3V0KHRoaXMuc2NhbGUud2lkdGgsIHRoaXMuc2NhbGUuaGVpZ2h0KTtcbiAgICBjb25zdCBvblJlc2l6ZSA9IChnYW1lU2l6ZTogUGhhc2VyLlN0cnVjdHMuU2l6ZSkgPT4ge1xuICAgICAgdGhpcy51cGRhdGVMYXlvdXQoZ2FtZVNpemUud2lkdGgsIGdhbWVTaXplLmhlaWdodCk7XG4gICAgfTtcbiAgICB0aGlzLnNjYWxlLm9uKCdyZXNpemUnLCBvblJlc2l6ZSk7XG5cbiAgICB0aGlzLmV2ZW50cy5vbmNlKCdzaHV0ZG93bicsICgpID0+IHtcbiAgICAgIHRoaXMuc2NhbGUub2ZmKCdyZXNpemUnLCBvblJlc2l6ZSk7XG4gICAgICBzZXRUb3VjaENvbnRyb2xzKG51bGwpO1xuICAgICAgdGhpcy5jbGVhclByb2plY3RpbGVTcHJpdGVzKCk7XG4gICAgICB0aGlzLnRhYmVsYUFtYmllbmNlPy5kZXN0cm95KCk7XG4gICAgfSk7XG5cbiAgICB0aGlzLnNldFNjcmVlbigndGl0bGUnKTtcbiAgfVxuXG4gIHByaXZhdGUgYnVpbGRTdGFnZSgpOiB2b2lkIHtcbiAgICAvLyAxLiBCcmlnaHQgc3VtbWVyIGFmdGVybm9vbiBJbmRpYW4gdmlsbGFnZSBQYW5jaGF5YXQgQmhhd2FuIGJhY2tkcm9wXG4gICAgY29uc3QgYmcgPSB0aGlzLmFkZFxuICAgICAgLmltYWdlKFNUQUdFX1dJRFRIIC8gMiwgU1RBR0VfSEVJR0hUIC8gMiwgJ2JnX3BhbmNoYXlhdCcpXG4gICAgICAuc2V0RGlzcGxheVNpemUoU1RBR0VfV0lEVEgsIFNUQUdFX0hFSUdIVClcbiAgICAgIC5zZXREZXB0aCgwKTtcbiAgICB0aGlzLndvcmxkQ29udGFpbmVyLmFkZChiZyk7XG5cbiAgICAvLyAxYi4gU3VidGxlIGFtYmllbnQgZGVzaSBjb3cgdGFiZWxhIGxpZmUgKGJyZWF0aGluZywgdGFpbCBzd2lzaGVzLCBmbGllcywgbW9vcyAmIGJlbGxzKVxuICAgIHRoaXMudGFiZWxhQW1iaWVuY2UgPSBuZXcgVGFiZWxhQW1iaWVuY2UodGhpcywgdGhpcy53b3JsZENvbnRhaW5lciwgU1RBR0VfV0lEVEgsIFNUQUdFX0hFSUdIVCk7XG5cbiAgICAvLyAyLiBBbmltYXRlZCBQYW5jaGF5YXQgd29vZGVuIGRvdWJsZS1kb29yIG92ZXJsYXkgKG9wZW5zL2Nsb3NlcyBvbiBzcGVjaWFscyEpXG4gICAgdGhpcy5kb29yR2Z4ID0gdGhpcy5hZGQuZ3JhcGhpY3MoKS5zZXREZXB0aCgzKTtcbiAgICB0aGlzLndvcmxkQ29udGFpbmVyLmFkZCh0aGlzLmRvb3JHZngpO1xuXG4gICAgLy8gMy4gRmFsbGluZyByZWQgZ3VsbW9oYXIgcGV0YWxzICYgZHJpZnRpbmcgc3VtbWVyIGR1c3QgbGF5ZXJcbiAgICB0aGlzLmF0bW9zcGhlcmVHZnggPSB0aGlzLmFkZC5ncmFwaGljcygpLnNldERlcHRoKDI0KTtcbiAgICB0aGlzLndvcmxkQ29udGFpbmVyLmFkZCh0aGlzLmF0bW9zcGhlcmVHZngpO1xuXG4gICAgY29uc3QgcGV0YWxDb2xvcnMgPSBbMHhlODNiMjgsIDB4ZjI1MjJlLCAweGQ2MmIyMiwgMHhmZjZiMzVdO1xuICAgIGZvciAobGV0IGkgPSAwOyBpIDwgMjg7IGkrKykge1xuICAgICAgdGhpcy5wZXRhbHMucHVzaCh7XG4gICAgICAgIHg6IE1hdGgucmFuZG9tKCkgKiBTVEFHRV9XSURUSCxcbiAgICAgICAgeTogTWF0aC5yYW5kb20oKSAqIFNUQUdFX0hFSUdIVCxcbiAgICAgICAgdng6IC0xNCAtIE1hdGgucmFuZG9tKCkgKiAyMixcbiAgICAgICAgdnk6IDI2ICsgTWF0aC5yYW5kb20oKSAqIDM0LFxuICAgICAgICBzaXplOiA0ICsgTWF0aC5yYW5kb20oKSAqIDQuNSxcbiAgICAgICAgcm90OiBNYXRoLnJhbmRvbSgpICogTWF0aC5QSSAqIDIsXG4gICAgICAgIHJvdFNwZWVkOiAoTWF0aC5yYW5kb20oKSAtIDAuNSkgKiAwLjA4LFxuICAgICAgICBzd2F5UGhhc2U6IE1hdGgucmFuZG9tKCkgKiBNYXRoLlBJICogMixcbiAgICAgICAgY29sb3I6IHBldGFsQ29sb3JzW2kgJSBwZXRhbENvbG9ycy5sZW5ndGhdLFxuICAgICAgfSk7XG4gICAgfVxuXG4gICAgZm9yIChsZXQgaSA9IDA7IGkgPCAyNDsgaSsrKSB7XG4gICAgICB0aGlzLmR1c3RNb3Rlcy5wdXNoKHtcbiAgICAgICAgeDogTWF0aC5yYW5kb20oKSAqIFNUQUdFX1dJRFRILFxuICAgICAgICB5OiAxMjAgKyBNYXRoLnJhbmRvbSgpICogKEdST1VORF9ZIC0gMTIwKSxcbiAgICAgICAgdng6IDEwICsgTWF0aC5yYW5kb20oKSAqIDE4LFxuICAgICAgICBzaXplOiAxLjggKyBNYXRoLnJhbmRvbSgpICogMi40LFxuICAgICAgICBwaGFzZTogTWF0aC5yYW5kb20oKSAqIE1hdGguUEkgKiAyLFxuICAgICAgICBhbHBoYTogMC4yMiArIE1hdGgucmFuZG9tKCkgKiAwLjI4LFxuICAgICAgfSk7XG4gICAgfVxuICB9XG5cbiAgcHJpdmF0ZSBidWlsZEhVRCgpOiB2b2lkIHtcbiAgICB0aGlzLmh1ZENvbnRhaW5lciA9IHRoaXMuYWRkLmNvbnRhaW5lcigwLCAwKS5zZXREZXB0aCg0MCk7XG4gICAgdGhpcy53b3JsZENvbnRhaW5lci5hZGQodGhpcy5odWRDb250YWluZXIpO1xuXG4gICAgdGhpcy5odWRHZnggPSB0aGlzLmFkZC5ncmFwaGljcygpO1xuICAgIHRoaXMuaHVkQ29udGFpbmVyLmFkZCh0aGlzLmh1ZEdmeCk7XG5cbiAgICAvLyBGaWdodGVyIHBvcnRyYWl0cyBpbiB0b3AgY29ybmVycyAoc3dhcCB0byBhbmdyeSBvbiBoaXQhKVxuICAgIHRoaXMucDFQb3J0ID0gdGhpcy5hZGRcbiAgICAgIC5pbWFnZSg2NiwgNTYsICdwb3J0cmFpdF9wcmFkaGFuX25vcm1hbCcpXG4gICAgICAuc2V0RGlzcGxheVNpemUoODYsIDg2KTtcbiAgICB0aGlzLnAyUG9ydCA9IHRoaXMuYWRkXG4gICAgICAuaW1hZ2UoU1RBR0VfV0lEVEggLSA2NiwgNTYsICdwb3J0cmFpdF9iYW5yYWthc19ub3JtYWwnKVxuICAgICAgLnNldERpc3BsYXlTaXplKDg2LCA4Nik7XG4gICAgdGhpcy5odWRDb250YWluZXIuYWRkKFt0aGlzLnAxUG9ydCwgdGhpcy5wMlBvcnRdKTtcblxuICAgIC8vIFN1cGVyIG1ldGVyIGxhYmVsc1xuICAgIGNvbnN0IHAxU3VwZXJMYmwgPSB0aGlzLmFkZFxuICAgICAgLnRleHQoMjgsIDY1MiwgJ1NVUEVSJywge1xuICAgICAgICBmb250RmFtaWx5OiAnQ2hha3JhUGV0Y2gsIHNhbnMtc2VyaWYnLFxuICAgICAgICBmb250U2l6ZTogJzEzcHgnLFxuICAgICAgICBjb2xvcjogJyNmZmY0Y2YnLFxuICAgICAgICBzdHJva2U6ICcjMWExMTA5JyxcbiAgICAgICAgc3Ryb2tlVGhpY2tuZXNzOiA0LFxuICAgICAgfSlcbiAgICAgIC5zZXRPcmlnaW4oMCwgMC41KTtcbiAgICBjb25zdCBwMlN1cGVyTGJsID0gdGhpcy5hZGRcbiAgICAgIC50ZXh0KFNUQUdFX1dJRFRIIC0gMjgsIDY1MiwgJ1NVUEVSJywge1xuICAgICAgICBmb250RmFtaWx5OiAnQ2hha3JhUGV0Y2gsIHNhbnMtc2VyaWYnLFxuICAgICAgICBmb250U2l6ZTogJzEzcHgnLFxuICAgICAgICBjb2xvcjogJyNmZmY0Y2YnLFxuICAgICAgICBzdHJva2U6ICcjMWExMTA5JyxcbiAgICAgICAgc3Ryb2tlVGhpY2tuZXNzOiA0LFxuICAgICAgfSlcbiAgICAgIC5zZXRPcmlnaW4oMSwgMC41KTtcbiAgICB0aGlzLmh1ZENvbnRhaW5lci5hZGQoW3AxU3VwZXJMYmwsIHAyU3VwZXJMYmxdKTtcblxuICAgIC8vIEZpZ2h0ZXIgbmFtZXNcbiAgICBjb25zdCBwMU5hbWUgPSB0aGlzLmFkZFxuICAgICAgLnRleHQoMTE4LCAxNiwgJ1BSQURIQU4gSkknLCB7XG4gICAgICAgIGZvbnRGYW1pbHk6ICdCYW5nZXJzLCBzYW5zLXNlcmlmJyxcbiAgICAgICAgZm9udFNpemU6ICcyOHB4JyxcbiAgICAgICAgY29sb3I6ICcjZmZlMjZhJyxcbiAgICAgICAgc3Ryb2tlOiAnIzFhMTEwOScsXG4gICAgICAgIHN0cm9rZVRoaWNrbmVzczogNSxcbiAgICAgICAgbGV0dGVyU3BhY2luZzogMixcbiAgICAgIH0pXG4gICAgICAuc2V0T3JpZ2luKDAsIDApO1xuXG4gICAgY29uc3QgcDJOYW1lID0gdGhpcy5hZGRcbiAgICAgIC50ZXh0KFNUQUdFX1dJRFRIIC0gMTE4LCAxNiwgJ0JBTlJBS0FTJywge1xuICAgICAgICBmb250RmFtaWx5OiAnQmFuZ2Vycywgc2Fucy1zZXJpZicsXG4gICAgICAgIGZvbnRTaXplOiAnMjhweCcsXG4gICAgICAgIGNvbG9yOiAnI2ZmOWM0YScsXG4gICAgICAgIHN0cm9rZTogJyMxYTExMDknLFxuICAgICAgICBzdHJva2VUaGlja25lc3M6IDUsXG4gICAgICAgIGxldHRlclNwYWNpbmc6IDIsXG4gICAgICB9KVxuICAgICAgLnNldE9yaWdpbigxLCAwKTtcblxuICAgIC8vIENlbnRlciA2MHMgcm91bmQgdGltZXJcbiAgICB0aGlzLnRpbWVyVGV4dCA9IHRoaXMuYWRkXG4gICAgICAudGV4dChTVEFHRV9XSURUSCAvIDIsIDUwLCAnNjAnLCB7XG4gICAgICAgIGZvbnRGYW1pbHk6ICdCYW5nZXJzLCBzYW5zLXNlcmlmJyxcbiAgICAgICAgZm9udFNpemU6ICc0NnB4JyxcbiAgICAgICAgY29sb3I6ICcjZmZmOGUyJyxcbiAgICAgICAgc3Ryb2tlOiAnIzFhMTEwOScsXG4gICAgICAgIHN0cm9rZVRoaWNrbmVzczogNyxcbiAgICAgIH0pXG4gICAgICAuc2V0T3JpZ2luKDAuNSk7XG5cbiAgICAvLyBDb21ibyBjb3VudGVyc1xuICAgIHRoaXMucDFDb21ib1RleHQgPSB0aGlzLmFkZFxuICAgICAgLnRleHQoMTE4LCAxMjgsICcnLCB7XG4gICAgICAgIGZvbnRGYW1pbHk6ICdCYW5nZXJzLCBzYW5zLXNlcmlmJyxcbiAgICAgICAgZm9udFNpemU6ICczNHB4JyxcbiAgICAgICAgY29sb3I6ICcjZmZkZjVjJyxcbiAgICAgICAgc3Ryb2tlOiAnIzFhMTEwOScsXG4gICAgICAgIHN0cm9rZVRoaWNrbmVzczogNixcbiAgICAgIH0pXG4gICAgICAuc2V0T3JpZ2luKDAsIDApO1xuXG4gICAgdGhpcy5wMkNvbWJvVGV4dCA9IHRoaXMuYWRkXG4gICAgICAudGV4dChTVEFHRV9XSURUSCAtIDExOCwgMTI4LCAnJywge1xuICAgICAgICBmb250RmFtaWx5OiAnQmFuZ2Vycywgc2Fucy1zZXJpZicsXG4gICAgICAgIGZvbnRTaXplOiAnMzRweCcsXG4gICAgICAgIGNvbG9yOiAnI2ZmOWM0YScsXG4gICAgICAgIHN0cm9rZTogJyMxYTExMDknLFxuICAgICAgICBzdHJva2VUaGlja25lc3M6IDYsXG4gICAgICB9KVxuICAgICAgLnNldE9yaWdpbigxLCAwKTtcblxuICAgIC8vIFN1cGVyIHJlYWR5IGJhZGdlc1xuICAgIHRoaXMucDFTdXBlclJlYWR5VGV4dCA9IHRoaXMuYWRkXG4gICAgICAudGV4dCg5MiwgNjUwLCAnTEFVS0kgRkVOSyEgW1JdJywge1xuICAgICAgICBmb250RmFtaWx5OiAnQmFuZ2Vycywgc2Fucy1zZXJpZicsXG4gICAgICAgIGZvbnRTaXplOiAnMjBweCcsXG4gICAgICAgIGNvbG9yOiAnI2ZmZTI1OScsXG4gICAgICAgIHN0cm9rZTogJyMxYTExMDknLFxuICAgICAgICBzdHJva2VUaGlja25lc3M6IDQsXG4gICAgICB9KVxuICAgICAgLnNldE9yaWdpbigwLCAwLjUpXG4gICAgICAuc2V0VmlzaWJsZShmYWxzZSk7XG5cbiAgICB0aGlzLnAyU3VwZXJSZWFkeVRleHQgPSB0aGlzLmFkZFxuICAgICAgLnRleHQoU1RBR0VfV0lEVEggLSA5MiwgNjUwLCAnQ09PS0VSIFRBTlRSVU0hIFtMXScsIHtcbiAgICAgICAgZm9udEZhbWlseTogJ0JhbmdlcnMsIHNhbnMtc2VyaWYnLFxuICAgICAgICBmb250U2l6ZTogJzIwcHgnLFxuICAgICAgICBjb2xvcjogJyNmZjljNGEnLFxuICAgICAgICBzdHJva2U6ICcjMWExMTA5JyxcbiAgICAgICAgc3Ryb2tlVGhpY2tuZXNzOiA0LFxuICAgICAgfSlcbiAgICAgIC5zZXRPcmlnaW4oMSwgMC41KVxuICAgICAgLnNldFZpc2libGUoZmFsc2UpO1xuXG4gICAgLy8gQ2VudGVyIHJvdW5kL0tPL1N1cGVyIGFubm91bmNlbWVudHNcbiAgICB0aGlzLmFubm91bmNlVGV4dCA9IHRoaXMuYWRkXG4gICAgICAudGV4dChTVEFHRV9XSURUSCAvIDIsIFNUQUdFX0hFSUdIVCAqIDAuMzYsICcnLCB7XG4gICAgICAgIGZvbnRGYW1pbHk6ICdCYW5nZXJzLCBzYW5zLXNlcmlmJyxcbiAgICAgICAgZm9udFNpemU6ICc4NHB4JyxcbiAgICAgICAgY29sb3I6ICcjZmZlMDUyJyxcbiAgICAgICAgc3Ryb2tlOiAnIzFhMTEwOScsXG4gICAgICAgIHN0cm9rZVRoaWNrbmVzczogMTEsXG4gICAgICAgIGxldHRlclNwYWNpbmc6IDMsXG4gICAgICB9KVxuICAgICAgLnNldE9yaWdpbigwLjUpXG4gICAgICAuc2V0VmlzaWJsZShmYWxzZSk7XG5cbiAgICB0aGlzLmFubm91bmNlU3ViVGV4dCA9IHRoaXMuYWRkXG4gICAgICAudGV4dChTVEFHRV9XSURUSCAvIDIsIFNUQUdFX0hFSUdIVCAqIDAuNDcsICcnLCB7XG4gICAgICAgIGZvbnRGYW1pbHk6ICdDaGFrcmFQZXRjaCwgc2Fucy1zZXJpZicsXG4gICAgICAgIGZvbnRTaXplOiAnMjRweCcsXG4gICAgICAgIGNvbG9yOiAnI2ZmZjhlMicsXG4gICAgICAgIHN0cm9rZTogJyMxYTExMDknLFxuICAgICAgICBzdHJva2VUaGlja25lc3M6IDUsXG4gICAgICB9KVxuICAgICAgLnNldE9yaWdpbigwLjUpXG4gICAgICAuc2V0VmlzaWJsZShmYWxzZSk7XG5cbiAgICAvLyBCb3R0b20gY29tcGFjdCBjb250cm9sIHN0cmlwXG4gICAgdGhpcy5jb250cm9sc0JhclRleHQgPSB0aGlzLmFkZFxuICAgICAgLnRleHQoU1RBR0VfV0lEVEggLyAyLCA2OTQsICcnLCB7XG4gICAgICAgIGZvbnRGYW1pbHk6ICdDaGFrcmFQZXRjaCwgc2Fucy1zZXJpZicsXG4gICAgICAgIGZvbnRTaXplOiAnMTNweCcsXG4gICAgICAgIGNvbG9yOiAnI2ZmZjRkYycsXG4gICAgICAgIGJhY2tncm91bmRDb2xvcjogJyMyYTFhMGVjYycsXG4gICAgICAgIHBhZGRpbmc6IHsgeDogMTAsIHk6IDQgfSxcbiAgICAgIH0pXG4gICAgICAuc2V0T3JpZ2luKDAuNSk7XG5cbiAgICAvLyBVdGlsaXR5IGJ1dHRvbnMgdW5kZXIgdGltZXJcbiAgICB0aGlzLmhpdGJveEJ0blRleHQgPSB0aGlzLmNyZWF0ZUh1ZFBpbGwoU1RBR0VfV0lEVEggLyAyIC0gMTIwLCAxMDIsICdbSF0gSElUQk9YOiBPRkYnLCAoKSA9PiB7XG4gICAgICB0aGlzLnRvZ2dsZUhpdGJveGVzKCk7XG4gICAgfSk7XG4gICAgdGhpcy5tdXRlQnRuVGV4dCA9IHRoaXMuY3JlYXRlSHVkUGlsbChTVEFHRV9XSURUSCAvIDIgKyAxOCwgMTAyLCAnW01dIEFVRElPOiBPTicsICgpID0+IHtcbiAgICAgIHRoaXMudG9nZ2xlTXV0ZSgpO1xuICAgIH0pO1xuICAgIGNvbnN0IG1lbnVCdG4gPSB0aGlzLmNyZWF0ZUh1ZFBpbGwoU1RBR0VfV0lEVEggLyAyICsgMTMyLCAxMDIsICdbRVNDXSBNRU5VJywgKCkgPT4ge1xuICAgICAgdGhpcy5zb3VuZEJhbmsucGxheSgndWknKTtcbiAgICAgIHRoaXMuc2V0U2NyZWVuKCd0aXRsZScpO1xuICAgIH0pO1xuXG4gICAgdGhpcy5odWRDb250YWluZXIuYWRkKFtcbiAgICAgIHAxTmFtZSxcbiAgICAgIHAyTmFtZSxcbiAgICAgIHRoaXMudGltZXJUZXh0LFxuICAgICAgdGhpcy5wMUNvbWJvVGV4dCxcbiAgICAgIHRoaXMucDJDb21ib1RleHQsXG4gICAgICB0aGlzLnAxU3VwZXJSZWFkeVRleHQsXG4gICAgICB0aGlzLnAyU3VwZXJSZWFkeVRleHQsXG4gICAgICB0aGlzLmFubm91bmNlVGV4dCxcbiAgICAgIHRoaXMuYW5ub3VuY2VTdWJUZXh0LFxuICAgICAgdGhpcy5jb250cm9sc0JhclRleHQsXG4gICAgICB0aGlzLmhpdGJveEJ0blRleHQsXG4gICAgICB0aGlzLm11dGVCdG5UZXh0LFxuICAgICAgbWVudUJ0bixcbiAgICBdKTtcbiAgfVxuXG4gIHByaXZhdGUgY3JlYXRlSHVkUGlsbChcbiAgICB4OiBudW1iZXIsXG4gICAgeTogbnVtYmVyLFxuICAgIGxhYmVsOiBzdHJpbmcsXG4gICAgb25DbGljazogKCkgPT4gdm9pZFxuICApOiBQaGFzZXIuR2FtZU9iamVjdHMuVGV4dCB7XG4gICAgY29uc3QgdCA9IHRoaXMuYWRkXG4gICAgICAudGV4dCh4LCB5LCBsYWJlbCwge1xuICAgICAgICBmb250RmFtaWx5OiAnQ2hha3JhUGV0Y2gsIHNhbnMtc2VyaWYnLFxuICAgICAgICBmb250U2l6ZTogJzEzcHgnLFxuICAgICAgICBjb2xvcjogJyNmZmY0ZGMnLFxuICAgICAgICBiYWNrZ3JvdW5kQ29sb3I6ICcjMmQxYzBmZGQnLFxuICAgICAgICBwYWRkaW5nOiB7IHg6IDgsIHk6IDQgfSxcbiAgICAgIH0pXG4gICAgICAuc2V0T3JpZ2luKDAuNSlcbiAgICAgIC5zZXRJbnRlcmFjdGl2ZSh7IHVzZUhhbmRDdXJzb3I6IHRydWUgfSk7XG5cbiAgICB0Lm9uKCdwb2ludGVyZG93bicsIChwdHI6IFBoYXNlci5JbnB1dC5Qb2ludGVyKSA9PiB7XG4gICAgICBwdHIuZXZlbnQuc3RvcFByb3BhZ2F0aW9uKCk7XG4gICAgICB0aGlzLnNvdW5kQmFuay51bmxvY2tBbmRTdGFydEJnbSgpO1xuICAgICAgb25DbGljaygpO1xuICAgIH0pO1xuICAgIHJldHVybiB0O1xuICB9XG5cbiAgcHJpdmF0ZSBidWlsZFRpdGxlT3ZlcmxheSgpOiB2b2lkIHtcbiAgICB0aGlzLnRpdGxlQ29udGFpbmVyID0gdGhpcy5hZGQuY29udGFpbmVyKDAsIDApLnNldERlcHRoKDUwKTtcbiAgICB0aGlzLndvcmxkQ29udGFpbmVyLmFkZCh0aGlzLnRpdGxlQ29udGFpbmVyKTtcblxuICAgIGNvbnN0IHNjcmltID0gdGhpcy5hZGQuZ3JhcGhpY3MoKTtcbiAgICBzY3JpbS5maWxsU3R5bGUoMHgyMzE1MGEsIDAuNzIpO1xuICAgIHNjcmltLmZpbGxSb3VuZGVkUmVjdCgxMjgsIDUyLCAxMDI0LCAzOTgsIDIwKTtcbiAgICBzY3JpbS5saW5lU3R5bGUoNCwgMHhmNGM0MzAsIDAuOTUpO1xuICAgIHNjcmltLnN0cm9rZVJvdW5kZWRSZWN0KDEyOCwgNTIsIDEwMjQsIDM5OCwgMjApO1xuICAgIHRoaXMudGl0bGVDb250YWluZXIuYWRkKHNjcmltKTtcblxuICAgIGNvbnN0IGxlZnRQb3J0ID0gdGhpcy5hZGQuaW1hZ2UoMjEwLCAyMTIsICdwb3J0cmFpdF9wcmFkaGFuX25vcm1hbCcpLnNldERpc3BsYXlTaXplKDEzMCwgMTMwKTtcbiAgICBjb25zdCByaWdodFBvcnQgPSB0aGlzLmFkZC5pbWFnZSgxMDcwLCAyMTIsICdwb3J0cmFpdF9iYW5yYWthc19ub3JtYWwnKS5zZXREaXNwbGF5U2l6ZSgxMzAsIDEzMCk7XG5cbiAgICBjb25zdCB0aXRsZSA9IHRoaXMuYWRkXG4gICAgICAudGV4dChTVEFHRV9XSURUSCAvIDIsIDExMiwgJ0FGVEVSTk9PTiBQQU5DSEFZQVQgQ0xBU0gnLCB7XG4gICAgICAgIGZvbnRGYW1pbHk6ICdCYW5nZXJzLCBzYW5zLXNlcmlmJyxcbiAgICAgICAgZm9udFNpemU6ICc1NHB4JyxcbiAgICAgICAgY29sb3I6ICcjZmZlMDUyJyxcbiAgICAgICAgc3Ryb2tlOiAnIzFhMTAwOCcsXG4gICAgICAgIHN0cm9rZVRoaWNrbmVzczogMTAsXG4gICAgICAgIGxldHRlclNwYWNpbmc6IDMsXG4gICAgICB9KVxuICAgICAgLnNldE9yaWdpbigwLjUpO1xuXG4gICAgY29uc3Qgc3VidGl0bGUgPSB0aGlzLmFkZFxuICAgICAgLnRleHQoU1RBR0VfV0lEVEggLyAyLCAxNjYsICdQUkFESEFOIEpJICB2cyAgQkFOUkFLQVMgIFx1MjAyMiAgQkVTVCBPRiAzIFJPVU5EUycsIHtcbiAgICAgICAgZm9udEZhbWlseTogJ0NoYWtyYVBldGNoLCBzYW5zLXNlcmlmJyxcbiAgICAgICAgZm9udFNpemU6ICcxOHB4JyxcbiAgICAgICAgY29sb3I6ICcjZmZmNGRiJyxcbiAgICAgICAgc3Ryb2tlOiAnIzFhMTAwOCcsXG4gICAgICAgIHN0cm9rZVRoaWNrbmVzczogNCxcbiAgICAgIH0pXG4gICAgICAuc2V0T3JpZ2luKDAuNSk7XG5cbiAgICBjb25zdCBidG4xUCA9IHRoaXMuY3JlYXRlTWVudUJ1dHRvbihcbiAgICAgIFNUQUdFX1dJRFRIIC8gMiAtIDE0MixcbiAgICAgIDI0MixcbiAgICAgIDI1MCxcbiAgICAgIDYyLFxuICAgICAgJzFQIFZTIEFJJyxcbiAgICAgIDB4ZjRjNDMwLFxuICAgICAgJyMxYTEwMDgnLFxuICAgICAgKCkgPT4ge1xuICAgICAgICB0aGlzLnNvdW5kQmFuay51bmxvY2tBbmRTdGFydEJnbSgpO1xuICAgICAgICB0aGlzLnNvdW5kQmFuay5wbGF5KCd1aScpO1xuICAgICAgICB0aGlzLnN0YXJ0TWF0Y2goJzFwJyk7XG4gICAgICB9XG4gICAgKTtcblxuICAgIGNvbnN0IGJ0bjJQID0gdGhpcy5jcmVhdGVNZW51QnV0dG9uKFxuICAgICAgU1RBR0VfV0lEVEggLyAyICsgMTQyLFxuICAgICAgMjQyLFxuICAgICAgMjUwLFxuICAgICAgNjIsXG4gICAgICAnMlAgTE9DQUwnLFxuICAgICAgMHhlODdiMmUsXG4gICAgICAnIzFhMTAwOCcsXG4gICAgICAoKSA9PiB7XG4gICAgICAgIHRoaXMuc291bmRCYW5rLnVubG9ja0FuZFN0YXJ0QmdtKCk7XG4gICAgICAgIHRoaXMuc291bmRCYW5rLnBsYXkoJ3VpJyk7XG4gICAgICAgIHRoaXMuc3RhcnRNYXRjaCgnMnAnKTtcbiAgICAgIH1cbiAgICApO1xuXG4gICAgY29uc3QgbGVnZW5kTGluZXMgPSB0aGlzLmlzQ29hcnNlUG9pbnRlclxuICAgICAgPyAnVE9VQ0ggQ09OVFJPTFM6IEQtUGFkIE1vdmUvSnVtcCAgXHUyMDIyICBBIEhpdCAgXHUyMDIyICBCIEtpY2sgIFx1MjAyMiAgWCBCbG9jayAgXHUyMDIyICBZIFNwZWNpYWwgKFJlYWR5IGF0IFN0YXJ0ISknXG4gICAgICA6ICdQMSAoUFJBREhBTiBKSSk6IEEvRCBNb3ZlIFx1MjAyMiBXIEp1bXAgXHUyMDIyIFMgQmxvY2sgXHUyMDIyIEYgSGl0IFx1MjAyMiBHIEtpY2sgXHUyMDIyIFIgU3BlY2lhbCAoTGF1a2kgRmVuaylcXG4nICtcbiAgICAgICAgJ1AyIChCQU5SQUtBUyk6IEFycm93cyBNb3ZlL0p1bXAgXHUyMDIyIERvd24gQmxvY2sgXHUyMDIyIEogSGl0IFx1MjAyMiBLIEtpY2sgXHUyMDIyIEwgU3BlY2lhbCAoQ29va2VyIFRhbnRydW0pXFxuJyArXG4gICAgICAgICdTUEVDSUFMUzogUmVhZHkgYXQgc3RhcnQgJiBmYXN0IHJlY2hhcmdlICBcdTIwMjIgIFtIXSBIaXRib3hlcyAgXHUyMDIyICBbTV0gTXV0ZSc7XG5cbiAgICBjb25zdCBsZWdlbmQgPSB0aGlzLmFkZFxuICAgICAgLnRleHQoU1RBR0VfV0lEVEggLyAyLCAzNjAsIGxlZ2VuZExpbmVzLCB7XG4gICAgICAgIGZvbnRGYW1pbHk6ICdDaGFrcmFQZXRjaCwgc2Fucy1zZXJpZicsXG4gICAgICAgIGZvbnRTaXplOiAnMTVweCcsXG4gICAgICAgIGNvbG9yOiAnI2ZmZjBkMicsXG4gICAgICAgIGFsaWduOiAnY2VudGVyJyxcbiAgICAgICAgbGluZVNwYWNpbmc6IDgsXG4gICAgICB9KVxuICAgICAgLnNldE9yaWdpbigwLjUpO1xuXG4gICAgdGhpcy50aXRsZUNvbnRhaW5lci5hZGQoW2xlZnRQb3J0LCByaWdodFBvcnQsIHRpdGxlLCBzdWJ0aXRsZSwgYnRuMVAsIGJ0bjJQLCBsZWdlbmRdKTtcbiAgfVxuXG4gIHByaXZhdGUgYnVpbGRHYW1lT3Zlck92ZXJsYXkoKTogdm9pZCB7XG4gICAgdGhpcy5nYW1lT3ZlckNvbnRhaW5lciA9IHRoaXMuYWRkLmNvbnRhaW5lcigwLCAwKS5zZXREZXB0aCg1NSkuc2V0VmlzaWJsZShmYWxzZSk7XG4gICAgdGhpcy53b3JsZENvbnRhaW5lci5hZGQodGhpcy5nYW1lT3ZlckNvbnRhaW5lcik7XG5cbiAgICBjb25zdCBwYW5lbCA9IHRoaXMuYWRkLmdyYXBoaWNzKCk7XG4gICAgcGFuZWwuZmlsbFN0eWxlKDB4MjMxNTBhLCAwLjg4KTtcbiAgICBwYW5lbC5maWxsUm91bmRlZFJlY3QoMzIwLCAxNDYsIDY0MCwgMzcwLCAyMCk7XG4gICAgcGFuZWwubGluZVN0eWxlKDQsIDB4ZjRjNDMwLCAwLjk1KTtcbiAgICBwYW5lbC5zdHJva2VSb3VuZGVkUmVjdCgzMjAsIDE0NiwgNjQwLCAzNzAsIDIwKTtcblxuICAgIHRoaXMuZ2FtZU92ZXJXaW5uZXJQb3J0cmFpdCA9IHRoaXMuYWRkXG4gICAgICAuaW1hZ2UoU1RBR0VfV0lEVEggLyAyLCAyMzIsICdwb3J0cmFpdF9wcmFkaGFuX25vcm1hbCcpXG4gICAgICAuc2V0RGlzcGxheVNpemUoMTM2LCAxMzYpO1xuXG4gICAgdGhpcy5nYW1lT3ZlclRpdGxlID0gdGhpcy5hZGRcbiAgICAgIC50ZXh0KFNUQUdFX1dJRFRIIC8gMiwgMzI2LCAnUFJBREhBTiBKSSBXSU5TIScsIHtcbiAgICAgICAgZm9udEZhbWlseTogJ0JhbmdlcnMsIHNhbnMtc2VyaWYnLFxuICAgICAgICBmb250U2l6ZTogJzU4cHgnLFxuICAgICAgICBjb2xvcjogJyNmZmUwNTInLFxuICAgICAgICBzdHJva2U6ICcjMWExMDA4JyxcbiAgICAgICAgc3Ryb2tlVGhpY2tuZXNzOiA5LFxuICAgICAgfSlcbiAgICAgIC5zZXRPcmlnaW4oMC41KTtcblxuICAgIHRoaXMuZ2FtZU92ZXJTdWIgPSB0aGlzLmFkZFxuICAgICAgLnRleHQoU1RBR0VfV0lEVEggLyAyLCAzNzgsICdST1VORFM6IDIgLSAwJywge1xuICAgICAgICBmb250RmFtaWx5OiAnQ2hha3JhUGV0Y2gsIHNhbnMtc2VyaWYnLFxuICAgICAgICBmb250U2l6ZTogJzIwcHgnLFxuICAgICAgICBjb2xvcjogJyNmZmY0ZGInLFxuICAgICAgfSlcbiAgICAgIC5zZXRPcmlnaW4oMC41KTtcblxuICAgIGNvbnN0IHJlbWF0Y2hCdG4gPSB0aGlzLmNyZWF0ZU1lbnVCdXR0b24oXG4gICAgICBTVEFHRV9XSURUSCAvIDIgLSAxMzAsXG4gICAgICA0NTQsXG4gICAgICAyMjQsXG4gICAgICA1NixcbiAgICAgICdSRU1BVENIJyxcbiAgICAgIDB4ZjRjNDMwLFxuICAgICAgJyMxYTEwMDgnLFxuICAgICAgKCkgPT4ge1xuICAgICAgICB0aGlzLnNvdW5kQmFuay5wbGF5KCd1aScpO1xuICAgICAgICB0aGlzLnN0YXJ0TWF0Y2godGhpcy5tb2RlKTtcbiAgICAgIH1cbiAgICApO1xuXG4gICAgY29uc3QgbWVudUJ0biA9IHRoaXMuY3JlYXRlTWVudUJ1dHRvbihcbiAgICAgIFNUQUdFX1dJRFRIIC8gMiArIDEzMCxcbiAgICAgIDQ1NCxcbiAgICAgIDIyNCxcbiAgICAgIDU2LFxuICAgICAgJ01BSU4gTUVOVScsXG4gICAgICAweDUyMzYyMCxcbiAgICAgICcjZmZmNGRiJyxcbiAgICAgICgpID0+IHtcbiAgICAgICAgdGhpcy5zb3VuZEJhbmsucGxheSgndWknKTtcbiAgICAgICAgdGhpcy5zZXRTY3JlZW4oJ3RpdGxlJyk7XG4gICAgICB9XG4gICAgKTtcblxuICAgIHRoaXMuZ2FtZU92ZXJDb250YWluZXIuYWRkKFtcbiAgICAgIHBhbmVsLFxuICAgICAgdGhpcy5nYW1lT3Zlcldpbm5lclBvcnRyYWl0LFxuICAgICAgdGhpcy5nYW1lT3ZlclRpdGxlLFxuICAgICAgdGhpcy5nYW1lT3ZlclN1YixcbiAgICAgIHJlbWF0Y2hCdG4sXG4gICAgICBtZW51QnRuLFxuICAgIF0pO1xuICB9XG5cbiAgcHJpdmF0ZSBjcmVhdGVNZW51QnV0dG9uKFxuICAgIHg6IG51bWJlcixcbiAgICB5OiBudW1iZXIsXG4gICAgdzogbnVtYmVyLFxuICAgIGg6IG51bWJlcixcbiAgICBsYWJlbDogc3RyaW5nLFxuICAgIGJnQ29sb3I6IG51bWJlcixcbiAgICB0ZXh0Q29sb3I6IHN0cmluZyxcbiAgICBvbkNsaWNrOiAoKSA9PiB2b2lkXG4gICk6IFBoYXNlci5HYW1lT2JqZWN0cy5Db250YWluZXIge1xuICAgIGNvbnN0IGMgPSB0aGlzLmFkZC5jb250YWluZXIoeCwgeSk7XG4gICAgY29uc3QgYmcgPSB0aGlzLmFkZC5ncmFwaGljcygpO1xuICAgIGNvbnN0IGRyYXcgPSAoaG92ZXI6IGJvb2xlYW4pID0+IHtcbiAgICAgIGJnLmNsZWFyKCk7XG4gICAgICBiZy5maWxsU3R5bGUoYmdDb2xvciwgaG92ZXIgPyAxIDogMC45NCk7XG4gICAgICBiZy5maWxsUm91bmRlZFJlY3QoLXcgLyAyLCAtaCAvIDIsIHcsIGgsIDEyKTtcbiAgICAgIGJnLmxpbmVTdHlsZSgzLjUsIDB4MWExMDA4LCAxKTtcbiAgICAgIGJnLnN0cm9rZVJvdW5kZWRSZWN0KC13IC8gMiwgLWggLyAyLCB3LCBoLCAxMik7XG4gICAgICBpZiAoaG92ZXIpIHtcbiAgICAgICAgYmcubGluZVN0eWxlKDIuNSwgMHhmZmZmZmYsIDAuODUpO1xuICAgICAgICBiZy5zdHJva2VSb3VuZGVkUmVjdCgtdyAvIDIgKyAzLCAtaCAvIDIgKyAzLCB3IC0gNiwgaCAtIDYsIDkpO1xuICAgICAgfVxuICAgIH07XG4gICAgZHJhdyhmYWxzZSk7XG5cbiAgICBjb25zdCB0eHQgPSB0aGlzLmFkZFxuICAgICAgLnRleHQoMCwgMiwgbGFiZWwsIHtcbiAgICAgICAgZm9udEZhbWlseTogJ0JhbmdlcnMsIHNhbnMtc2VyaWYnLFxuICAgICAgICBmb250U2l6ZTogJzMycHgnLFxuICAgICAgICBjb2xvcjogdGV4dENvbG9yLFxuICAgICAgICBsZXR0ZXJTcGFjaW5nOiAyLFxuICAgICAgfSlcbiAgICAgIC5zZXRPcmlnaW4oMC41KTtcblxuICAgIGNvbnN0IGhpdCA9IHRoaXMuYWRkXG4gICAgICAuem9uZSgwLCAwLCB3LCBoKVxuICAgICAgLnNldEludGVyYWN0aXZlKHsgdXNlSGFuZEN1cnNvcjogdHJ1ZSB9KTtcblxuICAgIGhpdC5vbigncG9pbnRlcm92ZXInLCAoKSA9PiBkcmF3KHRydWUpKTtcbiAgICBoaXQub24oJ3BvaW50ZXJvdXQnLCAoKSA9PiBkcmF3KGZhbHNlKSk7XG4gICAgaGl0Lm9uKCdwb2ludGVyZG93bicsICgpID0+IHtcbiAgICAgIGMuc2V0U2NhbGUoMC45Nik7XG4gICAgICB0aGlzLnRpbWUuZGVsYXllZENhbGwoNzAsICgpID0+IGMuc2V0U2NhbGUoMSkpO1xuICAgICAgb25DbGljaygpO1xuICAgIH0pO1xuXG4gICAgYy5hZGQoW2JnLCB0eHQsIGhpdF0pO1xuICAgIHJldHVybiBjO1xuICB9XG5cbiAgcHJpdmF0ZSBzZXR1cEtleWJvYXJkKCk6IHZvaWQge1xuICAgIGNvbnN0IGtiID0gdGhpcy5pbnB1dC5rZXlib2FyZDtcbiAgICBpZiAoIWtiKSByZXR1cm47XG4gICAgdGhpcy5rZXlzID0ga2IuYWRkS2V5cyh7XG4gICAgICAvLyBQMTogQS9EIG1vdmUsIFcganVtcCwgUyBibG9jaywgRiBoaXQsIEcga2ljaywgUiBzcGVjaWFsXG4gICAgICBXOiBQaGFzZXIuSW5wdXQuS2V5Ym9hcmQuS2V5Q29kZXMuVyxcbiAgICAgIEE6IFBoYXNlci5JbnB1dC5LZXlib2FyZC5LZXlDb2Rlcy5BLFxuICAgICAgUzogUGhhc2VyLklucHV0LktleWJvYXJkLktleUNvZGVzLlMsXG4gICAgICBEOiBQaGFzZXIuSW5wdXQuS2V5Ym9hcmQuS2V5Q29kZXMuRCxcbiAgICAgIEY6IFBoYXNlci5JbnB1dC5LZXlib2FyZC5LZXlDb2Rlcy5GLFxuICAgICAgRzogUGhhc2VyLklucHV0LktleWJvYXJkLktleUNvZGVzLkcsXG4gICAgICBSOiBQaGFzZXIuSW5wdXQuS2V5Ym9hcmQuS2V5Q29kZXMuUixcbiAgICAgIC8vIFAyOiBBcnJvd3MgbW92ZS9qdW1wLCBEb3duIGJsb2NrLCBKIGhpdCwgSyBraWNrLCBMIHNwZWNpYWxcbiAgICAgIFVQOiBQaGFzZXIuSW5wdXQuS2V5Ym9hcmQuS2V5Q29kZXMuVVAsXG4gICAgICBET1dOOiBQaGFzZXIuSW5wdXQuS2V5Ym9hcmQuS2V5Q29kZXMuRE9XTixcbiAgICAgIExFRlQ6IFBoYXNlci5JbnB1dC5LZXlib2FyZC5LZXlDb2Rlcy5MRUZULFxuICAgICAgUklHSFQ6IFBoYXNlci5JbnB1dC5LZXlib2FyZC5LZXlDb2Rlcy5SSUdIVCxcbiAgICAgIEo6IFBoYXNlci5JbnB1dC5LZXlib2FyZC5LZXlDb2Rlcy5KLFxuICAgICAgSzogUGhhc2VyLklucHV0LktleWJvYXJkLktleUNvZGVzLkssXG4gICAgICBMOiBQaGFzZXIuSW5wdXQuS2V5Ym9hcmQuS2V5Q29kZXMuTCxcbiAgICAgIC8vIEdsb2JhbHNcbiAgICAgIEg6IFBoYXNlci5JbnB1dC5LZXlib2FyZC5LZXlDb2Rlcy5ILFxuICAgICAgTTogUGhhc2VyLklucHV0LktleWJvYXJkLktleUNvZGVzLk0sXG4gICAgICBFU0M6IFBoYXNlci5JbnB1dC5LZXlib2FyZC5LZXlDb2Rlcy5FU0MsXG4gICAgICBFTlRFUjogUGhhc2VyLklucHV0LktleWJvYXJkLktleUNvZGVzLkVOVEVSLFxuICAgIH0pIGFzIFJlY29yZDxzdHJpbmcsIFBoYXNlci5JbnB1dC5LZXlib2FyZC5LZXk+O1xuXG4gICAga2Iub24oJ2tleWRvd24tSCcsICgpID0+IHRoaXMudG9nZ2xlSGl0Ym94ZXMoKSk7XG4gICAga2Iub24oJ2tleWRvd24tTScsICgpID0+IHRoaXMudG9nZ2xlTXV0ZSgpKTtcbiAgICBrYi5vbigna2V5ZG93bi1FU0MnLCAoKSA9PiB7XG4gICAgICBpZiAodGhpcy5zY3JlZW5TdGF0ZSA9PT0gJ3BsYXlpbmcnIHx8IHRoaXMuc2NyZWVuU3RhdGUgPT09ICdnYW1lb3ZlcicpIHtcbiAgICAgICAgdGhpcy5zZXRTY3JlZW4oJ3RpdGxlJyk7XG4gICAgICB9XG4gICAgfSk7XG4gICAga2Iub24oJ2tleWRvd24tRU5URVInLCAoKSA9PiB7XG4gICAgICBpZiAodGhpcy5zY3JlZW5TdGF0ZSA9PT0gJ3RpdGxlJykge1xuICAgICAgICB0aGlzLnNvdW5kQmFuay51bmxvY2tBbmRTdGFydEJnbSgpO1xuICAgICAgICB0aGlzLnN0YXJ0TWF0Y2goJzFwJyk7XG4gICAgICB9IGVsc2UgaWYgKHRoaXMuc2NyZWVuU3RhdGUgPT09ICdnYW1lb3ZlcicpIHtcbiAgICAgICAgdGhpcy5zdGFydE1hdGNoKHRoaXMubW9kZSk7XG4gICAgICB9XG4gICAgfSk7XG4gIH1cblxuICBwcml2YXRlIHNldFNjcmVlbihuZXh0OiBTY3JlZW5TdGF0ZSk6IHZvaWQge1xuICAgIHRoaXMuc2NyZWVuU3RhdGUgPSBuZXh0O1xuICAgIHRoaXMudGl0bGVDb250YWluZXIuc2V0VmlzaWJsZShuZXh0ID09PSAndGl0bGUnKTtcbiAgICB0aGlzLmh1ZENvbnRhaW5lci5zZXRWaXNpYmxlKG5leHQgIT09ICd0aXRsZScpO1xuICAgIHRoaXMuZ2FtZU92ZXJDb250YWluZXIuc2V0VmlzaWJsZShuZXh0ID09PSAnZ2FtZW92ZXInKTtcblxuICAgIGlmIChuZXh0ID09PSAndGl0bGUnKSB7XG4gICAgICB0aGlzLmVuZ2luZS5yZXNldFRpdGxlRGVtbygpO1xuICAgICAgdGhpcy5jbGVhclByb2plY3RpbGVTcHJpdGVzKCk7XG4gICAgICB0aGlzLmFubm91bmNlVGV4dC5zZXRWaXNpYmxlKGZhbHNlKTtcbiAgICAgIHRoaXMuYW5ub3VuY2VTdWJUZXh0LnNldFZpc2libGUoZmFsc2UpO1xuICAgICAgc2V0VG91Y2hDb250cm9scyhudWxsKTtcbiAgICB9IGVsc2UgaWYgKG5leHQgPT09ICdwbGF5aW5nJykge1xuICAgICAgaWYgKHRoaXMuaXNDb2Fyc2VQb2ludGVyKSB7XG4gICAgICAgIHNldFRvdWNoQ29udHJvbHMoe1xuICAgICAgICAgIGRwYWQ6ICd3YXNkJyxcbiAgICAgICAgICBhOiB7IGxhYmVsOiAnSElUJywga2V5OiAnS2V5RicgfSxcbiAgICAgICAgICBiOiB7IGxhYmVsOiAnS0lDSycsIGtleTogJ0tleUcnIH0sXG4gICAgICAgICAgeDogeyBsYWJlbDogJ0JMT0NLJywga2V5OiAnS2V5UycgfSxcbiAgICAgICAgICB5OiB7IGxhYmVsOiAnU1BFQ0lBTCcsIGtleTogJ0tleVInIH0sXG4gICAgICAgIH0pO1xuICAgICAgfVxuICAgICAgdGhpcy51cGRhdGVDb250cm9sc0JhclRleHQoKTtcbiAgICB9IGVsc2UgaWYgKG5leHQgPT09ICdnYW1lb3ZlcicpIHtcbiAgICAgIHNldFRvdWNoQ29udHJvbHMobnVsbCk7XG4gICAgICBjb25zdCBwMFdvbiA9IHRoaXMuZW5naW5lLmZpZ2h0ZXJzWzBdLnJvdW5kc1dvbiA+PSAyO1xuICAgICAgdGhpcy5nYW1lT3Zlcldpbm5lclBvcnRyYWl0LnNldFRleHR1cmUoXG4gICAgICAgIHAwV29uID8gJ3BvcnRyYWl0X3ByYWRoYW5fbm9ybWFsJyA6ICdwb3J0cmFpdF9iYW5yYWthc19hbHQnXG4gICAgICApO1xuICAgICAgdGhpcy5nYW1lT3ZlclRpdGxlLnNldFRleHQoYCR7dGhpcy5lbmdpbmUubWF0Y2hXaW5uZXIgPz8gJ1BSQURIQU4gSkknfSBXSU5TIWApO1xuICAgICAgdGhpcy5nYW1lT3ZlclRpdGxlLnNldENvbG9yKHAwV29uID8gJyNmZmUwNTInIDogJyNmZjljNGEnKTtcbiAgICAgIHRoaXMuZ2FtZU92ZXJTdWIuc2V0VGV4dChcbiAgICAgICAgYFJPVU5EUzogJHt0aGlzLmVuZ2luZS5maWdodGVyc1swXS5yb3VuZHNXb259IC0gJHt0aGlzLmVuZ2luZS5maWdodGVyc1sxXS5yb3VuZHNXb259ICAgXHUyMDIyICAgU0NPUkU6ICR7dGhpcy5lbmdpbmUuc2NvcmV9YFxuICAgICAgKTtcbiAgICB9XG4gIH1cblxuICBwcml2YXRlIHVwZGF0ZUNvbnRyb2xzQmFyVGV4dCgpOiB2b2lkIHtcbiAgICBpZiAodGhpcy5pc0NvYXJzZVBvaW50ZXIpIHtcbiAgICAgIHRoaXMuY29udHJvbHNCYXJUZXh0LnNldFRleHQoXG4gICAgICAgICdELVBBRDogTW92ZS9KdW1wICBcdTIwMjIgIEE6IEhpdCAgXHUyMDIyICBCOiBLaWNrICBcdTIwMjIgIFg6IEJsb2NrICBcdTIwMjIgIFk6IFNwZWNpYWwnXG4gICAgICApO1xuICAgIH0gZWxzZSBpZiAodGhpcy5tb2RlID09PSAnMXAnKSB7XG4gICAgICB0aGlzLmNvbnRyb2xzQmFyVGV4dC5zZXRUZXh0KFxuICAgICAgICAnUDEgKFBSQURIQU4gSkkpOiBBL0QgTW92ZSBcdTIwMjIgVyBKdW1wIFx1MjAyMiBTIEJsb2NrIFx1MjAyMiBGIEhpdCBcdTIwMjIgRyBLaWNrIFx1MjAyMiBSIFNwZWNpYWwnXG4gICAgICApO1xuICAgIH0gZWxzZSB7XG4gICAgICB0aGlzLmNvbnRyb2xzQmFyVGV4dC5zZXRUZXh0KFxuICAgICAgICAnUDE6IEEvRCBNb3ZlLCBXIEp1bXAsIFMgQmxvY2ssIEYgSGl0LCBHIEtpY2ssIFIgU3BlY2lhbCAgIHwgICBQMjogQXJyb3dzLCBEb3duIEJsb2NrLCBKIEhpdCwgSyBLaWNrLCBMIFNwZWNpYWwnXG4gICAgICApO1xuICAgIH1cbiAgfVxuXG4gIHB1YmxpYyBzdGFydE1hdGNoKG1vZGU6IEdhbWVNb2RlID0gJzFwJyk6IHZvaWQge1xuICAgIHRoaXMubW9kZSA9IG1vZGU7XG4gICAgdGhpcy5haS5yZXNldCgpO1xuICAgIHRoaXMuZW5naW5lLnJlc2V0TWF0Y2goKTtcbiAgICB0aGlzLnBhcnRpY2xlcyA9IFtdO1xuICAgIHRoaXMuY2xlYXJQcm9qZWN0aWxlU3ByaXRlcygpO1xuICAgIHRoaXMuc2V0U2NyZWVuKCdwbGF5aW5nJyk7XG4gICAgdGhpcy5zaG93QW5ub3VuY2VtZW50KCdST1VORCAxJywgJ1BSQURIQU4gSkkgdnMgQkFOUkFLQVMnLCA2NSk7XG4gICAgdGhpcy5zb3VuZEJhbmsucGxheSgnYmVsbCcpO1xuICB9XG5cbiAgcHVibGljIHRvZ2dsZUhpdGJveGVzKCk6IHZvaWQge1xuICAgIHRoaXMuc2hvd0hpdGJveGVzID0gIXRoaXMuc2hvd0hpdGJveGVzO1xuICAgIHRoaXMuaGl0Ym94QnRuVGV4dC5zZXRUZXh0KGBbSF0gSElUQk9YOiAke3RoaXMuc2hvd0hpdGJveGVzID8gJ09OJyA6ICdPRkYnfWApO1xuICAgIHRoaXMuaGl0Ym94QnRuVGV4dC5zZXRDb2xvcih0aGlzLnNob3dIaXRib3hlcyA/ICcjN2NmZjg4JyA6ICcjZmZmNGRjJyk7XG4gIH1cblxuICBwdWJsaWMgdG9nZ2xlTXV0ZSgpOiB2b2lkIHtcbiAgICBjb25zdCBtdXRlZCA9IHRoaXMuc291bmRCYW5rLnRvZ2dsZU11dGUoKTtcbiAgICB0aGlzLm11dGVCdG5UZXh0LnNldFRleHQoYFtNXSBBVURJTzogJHttdXRlZCA/ICdPRkYnIDogJ09OJ31gKTtcbiAgICB0aGlzLm11dGVCdG5UZXh0LnNldENvbG9yKG11dGVkID8gJyNmZjhhOGEnIDogJyNmZmY0ZGMnKTtcbiAgfVxuXG4gIHByaXZhdGUgcmVhZFBsYXllcjFJbnB1dCgpOiBJbnB1dFN0YXRlIHtcbiAgICBjb25zdCBrID0gdGhpcy5rZXlzO1xuICAgIGNvbnN0IGlucCA9IGVtcHR5SW5wdXQoKTtcbiAgICBpZiAoIWspIHJldHVybiBpbnA7XG5cbiAgICBpbnAubGVmdCA9IGsuQS5pc0Rvd247XG4gICAgaW5wLnJpZ2h0ID0gay5ELmlzRG93bjtcbiAgICBpbnAudXAgPSBrLlcuaXNEb3duO1xuICAgIGlucC5ibG9jayA9IGsuUy5pc0Rvd247XG4gICAgaW5wLmhpdCA9IGsuRi5pc0Rvd247XG4gICAgaW5wLmtpY2sgPSBrLkcuaXNEb3duO1xuICAgIGlucC5zcGVjaWFsID0gay5SLmlzRG93bjtcblxuICAgIC8vIEhhcmR3YXJlIGdhbWVwYWQgMFxuICAgIGNvbnN0IGdwID0gbmF2aWdhdG9yLmdldEdhbWVwYWRzPy4oKT8uWzBdO1xuICAgIGlmIChncCkge1xuICAgICAgaWYgKGdwLmF4ZXNbMF0gPCAtMC4zNSB8fCBncC5idXR0b25zWzE0XT8ucHJlc3NlZCkgaW5wLmxlZnQgPSB0cnVlO1xuICAgICAgaWYgKGdwLmF4ZXNbMF0gPiAwLjM1IHx8IGdwLmJ1dHRvbnNbMTVdPy5wcmVzc2VkKSBpbnAucmlnaHQgPSB0cnVlO1xuICAgICAgaWYgKGdwLmF4ZXNbMV0gPCAtMC40NSB8fCBncC5idXR0b25zWzEyXT8ucHJlc3NlZCkgaW5wLnVwID0gdHJ1ZTtcbiAgICAgIGlmIChncC5heGVzWzFdID4gMC40NSB8fCBncC5idXR0b25zWzEzXT8ucHJlc3NlZCB8fCBncC5idXR0b25zWzRdPy5wcmVzc2VkKSBpbnAuYmxvY2sgPSB0cnVlO1xuICAgICAgaWYgKGdwLmJ1dHRvbnNbMF0/LnByZXNzZWQpIGlucC5oaXQgPSB0cnVlO1xuICAgICAgaWYgKGdwLmJ1dHRvbnNbMV0/LnByZXNzZWQpIGlucC5raWNrID0gdHJ1ZTtcbiAgICAgIGlmIChncC5idXR0b25zWzJdPy5wcmVzc2VkIHx8IGdwLmJ1dHRvbnNbM10/LnByZXNzZWQpIGlucC5zcGVjaWFsID0gdHJ1ZTtcbiAgICB9XG4gICAgcmV0dXJuIGlucDtcbiAgfVxuXG4gIHByaXZhdGUgcmVhZFBsYXllcjJJbnB1dCgpOiBJbnB1dFN0YXRlIHtcbiAgICBpZiAodGhpcy5tb2RlID09PSAnMXAnKSB7XG4gICAgICByZXR1cm4gdGhpcy5haS5kZWNpZGUoXG4gICAgICAgIHRoaXMuZW5naW5lLmZpZ2h0ZXJzWzFdLFxuICAgICAgICB0aGlzLmVuZ2luZS5maWdodGVyc1swXSxcbiAgICAgICAgdGhpcy5lbmdpbmUucHJvamVjdGlsZXNcbiAgICAgICk7XG4gICAgfVxuXG4gICAgY29uc3QgayA9IHRoaXMua2V5cztcbiAgICBjb25zdCBpbnAgPSBlbXB0eUlucHV0KCk7XG4gICAgaWYgKCFrKSByZXR1cm4gaW5wO1xuXG4gICAgaW5wLmxlZnQgPSBrLkxFRlQuaXNEb3duO1xuICAgIGlucC5yaWdodCA9IGsuUklHSFQuaXNEb3duO1xuICAgIGlucC51cCA9IGsuVVAuaXNEb3duO1xuICAgIGlucC5ibG9jayA9IGsuRE9XTi5pc0Rvd247XG4gICAgaW5wLmhpdCA9IGsuSi5pc0Rvd247XG4gICAgaW5wLmtpY2sgPSBrLksuaXNEb3duO1xuICAgIGlucC5zcGVjaWFsID0gay5MLmlzRG93bjtcblxuICAgIC8vIEhhcmR3YXJlIGdhbWVwYWQgMVxuICAgIGNvbnN0IGdwID0gbmF2aWdhdG9yLmdldEdhbWVwYWRzPy4oKT8uWzFdO1xuICAgIGlmIChncCkge1xuICAgICAgaWYgKGdwLmF4ZXNbMF0gPCAtMC4zNSB8fCBncC5idXR0b25zWzE0XT8ucHJlc3NlZCkgaW5wLmxlZnQgPSB0cnVlO1xuICAgICAgaWYgKGdwLmF4ZXNbMF0gPiAwLjM1IHx8IGdwLmJ1dHRvbnNbMTVdPy5wcmVzc2VkKSBpbnAucmlnaHQgPSB0cnVlO1xuICAgICAgaWYgKGdwLmF4ZXNbMV0gPCAtMC40NSB8fCBncC5idXR0b25zWzEyXT8ucHJlc3NlZCkgaW5wLnVwID0gdHJ1ZTtcbiAgICAgIGlmIChncC5heGVzWzFdID4gMC40NSB8fCBncC5idXR0b25zWzEzXT8ucHJlc3NlZCB8fCBncC5idXR0b25zWzRdPy5wcmVzc2VkKSBpbnAuYmxvY2sgPSB0cnVlO1xuICAgICAgaWYgKGdwLmJ1dHRvbnNbMF0/LnByZXNzZWQpIGlucC5oaXQgPSB0cnVlO1xuICAgICAgaWYgKGdwLmJ1dHRvbnNbMV0/LnByZXNzZWQpIGlucC5raWNrID0gdHJ1ZTtcbiAgICAgIGlmIChncC5idXR0b25zWzJdPy5wcmVzc2VkIHx8IGdwLmJ1dHRvbnNbM10/LnByZXNzZWQpIGlucC5zcGVjaWFsID0gdHJ1ZTtcbiAgICB9XG4gICAgcmV0dXJuIGlucDtcbiAgfVxuXG4gIHByaXZhdGUgc3RlcFNpbXVsYXRpb25UaWNrKCk6IHZvaWQge1xuICAgIGlmICh0aGlzLnNjcmVlblN0YXRlID09PSAncGxheWluZycpIHtcbiAgICAgIGNvbnN0IGlucDEgPSB0aGlzLnJlYWRQbGF5ZXIxSW5wdXQoKTtcbiAgICAgIGNvbnN0IGlucDIgPSB0aGlzLnJlYWRQbGF5ZXIySW5wdXQoKTtcbiAgICAgIGNvbnN0IGV2ZW50cyA9IHRoaXMuZW5naW5lLnN0ZXAoW2lucDEsIGlucDJdKTtcbiAgICAgIHRoaXMuaGFuZGxlQ29tYmF0RXZlbnRzKGV2ZW50cyk7XG5cbiAgICAgIGlmICh0aGlzLmVuZ2luZS5yb3VuZFBoYXNlID09PSAnbWF0Y2hfb3ZlcicgJiYgdGhpcy5zY3JlZW5TdGF0ZSA9PT0gJ3BsYXlpbmcnKSB7XG4gICAgICAgIHRoaXMuc2V0U2NyZWVuKCdnYW1lb3ZlcicpO1xuICAgICAgfVxuICAgIH1cblxuICAgIC8vIFVwZGF0ZSBhbWJpZW50IGFmdGVybm9vbiBndWxtb2hhciBwZXRhbHMsIGRyaWZ0aW5nIGR1c3QgJiBjb3cgdGFiZWxhIGxpZmVcbiAgICB0aGlzLnVwZGF0ZUF0bW9zcGhlcmUoMSAvIDYwKTtcbiAgICBjb25zdCBhbGxvd0Nvd0F1ZGlvID1cbiAgICAgIHRoaXMuc2NyZWVuU3RhdGUgPT09ICdwbGF5aW5nJyAmJlxuICAgICAgdGhpcy5lbmdpbmUuc3VwZXJGbGFzaEZyYW1lcyA9PT0gMCAmJlxuICAgICAgdGhpcy5lbmdpbmUucm91bmRQaGFzZSA9PT0gJ2ZpZ2h0aW5nJztcbiAgICB0aGlzLnRhYmVsYUFtYmllbmNlLnVwZGF0ZSgxIC8gNjAsIHRoaXMuc291bmRCYW5rLCBhbGxvd0Nvd0F1ZGlvKTtcblxuICAgIC8vIFVwZGF0ZSBjb21iYXQgcGFydGljbGVzLCBjYWxsb3V0cyAmIGRvb3IgYW5pbWF0aW9uXG4gICAgdGhpcy51cGRhdGVQYXJ0aWNsZXMoMSAvIDYwKTtcbiAgICB0aGlzLnVwZGF0ZUNhbGxvdXRzKCk7XG5cbiAgICBpZiAodGhpcy5kb29yQW5pbUZyYW1lcyA+IDApIHtcbiAgICAgIHRoaXMuZG9vckFuaW1GcmFtZXMtLTtcbiAgICB9XG5cbiAgICBpZiAodGhpcy5zaGFrZUludGVuc2l0eSA+IDApIHtcbiAgICAgIHRoaXMuc2hha2VJbnRlbnNpdHkgPSBNYXRoLm1heCgwLCB0aGlzLnNoYWtlSW50ZW5zaXR5IC0gMC43NSk7XG4gICAgfVxuICAgIGlmICh0aGlzLnN1cGVyQmFubmVyVGltZXIgPiAwKSB7XG4gICAgICB0aGlzLnN1cGVyQmFubmVyVGltZXItLTtcbiAgICAgIGlmICh0aGlzLnN1cGVyQmFubmVyVGltZXIgPT09IDApIHtcbiAgICAgICAgdGhpcy5hbm5vdW5jZVRleHQuc2V0VmlzaWJsZShmYWxzZSk7XG4gICAgICAgIHRoaXMuYW5ub3VuY2VTdWJUZXh0LnNldFZpc2libGUoZmFsc2UpO1xuICAgICAgfVxuICAgIH1cbiAgfVxuXG4gIHByaXZhdGUgaGFuZGxlQ29tYmF0RXZlbnRzKGV2ZW50czogQ29tYmF0RXZlbnRbXSk6IHZvaWQge1xuICAgIGZvciAoY29uc3QgZXYgb2YgZXZlbnRzKSB7XG4gICAgICBpZiAoZXYuc2Z4KSB0aGlzLnNvdW5kQmFuay5wbGF5KGV2LnNmeCk7XG4gICAgICBpZiAoZXYuc2hha2UpIHRoaXMuc2hha2VJbnRlbnNpdHkgPSBNYXRoLm1heCh0aGlzLnNoYWtlSW50ZW5zaXR5LCBldi5zaGFrZSk7XG5cbiAgICAgIHN3aXRjaCAoZXYudHlwZSkge1xuICAgICAgICBjYXNlICdoaXQnOlxuICAgICAgICAgIHRoaXMuc3Bhd25IaXRTcGFya3MoZXYueCA/PyA2NDAsIGV2LnkgPz8gNTAwLCAhIWV2LmhlYXZ5LCAweGZmZGY1NSk7XG4gICAgICAgICAgdGhpcy5zcGF3bkR1c3QoZXYueCA/PyA2NDAsIEdST1VORF9ZLCBldi5oZWF2eSA/IDEyIDogNik7XG4gICAgICAgICAgaWYgKGV2LmxhYmVsKSB7XG4gICAgICAgICAgICB0aGlzLnNwYXduQ2FsbG91dChcbiAgICAgICAgICAgICAgZXYueCA/PyA2NDAsXG4gICAgICAgICAgICAgIChldi55ID8/IDUwMCkgLSAyNixcbiAgICAgICAgICAgICAgZXYubGFiZWwsXG4gICAgICAgICAgICAgIGV2LmhlYXZ5ID8gJyNmZjZhMzMnIDogJyNmZmUyNTknLFxuICAgICAgICAgICAgICBldi5oZWF2eSA/IDM2IDogMjZcbiAgICAgICAgICAgICk7XG4gICAgICAgICAgfVxuICAgICAgICAgIGJyZWFrO1xuXG4gICAgICAgIGNhc2UgJ2Jsb2NrJzpcbiAgICAgICAgICB0aGlzLnNwYXduSGl0U3BhcmtzKGV2LnggPz8gNjQwLCBldi55ID8/IDUwMCwgZmFsc2UsIDB4NzJkNmZmKTtcbiAgICAgICAgICB0aGlzLnNwYXduQ2FsbG91dChldi54ID8/IDY0MCwgKGV2LnkgPz8gNTAwKSAtIDI0LCAnQkxPQ0shJywgJyM3OGRjZmYnLCAyNCk7XG4gICAgICAgICAgYnJlYWs7XG5cbiAgICAgICAgY2FzZSAnc3R1bWJsZSc6XG4gICAgICAgICAgdGhpcy5zcGF3bkR1c3QoZXYueCA/PyA2NDAsIEdST1VORF9ZLCA4KTtcbiAgICAgICAgICB0aGlzLnNwYXduQ2FsbG91dChldi54ID8/IDY0MCwgR1JPVU5EX1kgLSAxOTAsICdXSE9BIScsICcjZmZkMjdhJywgMjIpO1xuICAgICAgICAgIGJyZWFrO1xuXG4gICAgICAgIGNhc2UgJ3dhbGtfZHVzdCc6XG4gICAgICAgICAgdGhpcy5zcGF3bkR1c3QoZXYueCA/PyA2NDAsIEdST1VORF9ZLCAyKTtcbiAgICAgICAgICBicmVhaztcblxuICAgICAgICBjYXNlICdwYW5jaGF5YXRfZG9vcic6XG4gICAgICAgICAgdGhpcy5kb29yQW5pbUZyYW1lcyA9IHRoaXMuZG9vckFuaW1EdXJhdGlvbjtcbiAgICAgICAgICBicmVhaztcblxuICAgICAgICBjYXNlICdzcGVlY2hfYnViYmxlJzpcbiAgICAgICAgICBpZiAoZXYudm9pY2VLZXkpIHtcbiAgICAgICAgICAgIHRoaXMuc291bmRCYW5rLnBsYXlWb2ljZShldi52b2ljZUtleSk7XG4gICAgICAgICAgfVxuICAgICAgICAgIGJyZWFrO1xuXG4gICAgICAgIGNhc2UgJ2xhdWtpX3NwbGF0JzpcbiAgICAgICAgICB0aGlzLnNwYXduTGF1a2lTcGxhdChldi54ID8/IDY0MCwgZXYueSA/PyA1MjApO1xuICAgICAgICAgIGJyZWFrO1xuXG4gICAgICAgIGNhc2UgJ2Nvb2tlcl93aGlzdGxlJzpcbiAgICAgICAgICB0aGlzLnNwYXduU3RlYW1QdWZmcyhldi54ID8/IDY0MCwgZXYueSA/PyA1MDAsIDUsIGZhbHNlKTtcbiAgICAgICAgICBicmVhaztcblxuICAgICAgICBjYXNlICdjb29rZXJfYnVyc3QnOlxuICAgICAgICAgIHRoaXMuc3Bhd25TdGVhbVB1ZmZzKGV2LnggPz8gNjQwLCBldi55ID8/IDUyMCwgMjIsIHRydWUpO1xuICAgICAgICAgIHRoaXMuc3Bhd25EdXN0KGV2LnggPz8gNjQwLCBHUk9VTkRfWSwgMTIpO1xuICAgICAgICAgIGJyZWFrO1xuXG4gICAgICAgIGNhc2UgJ2p1bXAnOlxuICAgICAgICBjYXNlICdsYW5kJzpcbiAgICAgICAgICB0aGlzLnNwYXduRHVzdChldi54ID8/IDY0MCwgR1JPVU5EX1ksIDYpO1xuICAgICAgICAgIGJyZWFrO1xuXG4gICAgICAgIGNhc2UgJ3N1cGVyX2ZsYXNoJzpcbiAgICAgICAgICB0aGlzLnNob3dBbm5vdW5jZW1lbnQoZXYubGFiZWwgPz8gJ1NQRUNJQUwhJywgJycsIDUyKTtcbiAgICAgICAgICBicmVhaztcblxuICAgICAgICBjYXNlICdyb3VuZF9zdGFydCc6XG4gICAgICAgICAgdGhpcy5zaG93QW5ub3VuY2VtZW50KGV2LmxhYmVsID8/ICdST1VORCcsICdSRUFEWS4uLicsIDY4KTtcbiAgICAgICAgICBicmVhaztcblxuICAgICAgICBjYXNlICdmaWdodF9nbyc6XG4gICAgICAgICAgdGhpcy5zaG93QW5ub3VuY2VtZW50KCdGSUdIVCEnLCAnJywgMzQpO1xuICAgICAgICAgIGJyZWFrO1xuXG4gICAgICAgIGNhc2UgJ2tvJzpcbiAgICAgICAgY2FzZSAndGltZV9vdmVyJzpcbiAgICAgICAgICB0aGlzLnNob3dBbm5vdW5jZW1lbnQoZXYubGFiZWwgPz8gJ0suTy4hJywgJycsIDg1KTtcbiAgICAgICAgICBicmVhaztcbiAgICAgIH1cbiAgICB9XG4gIH1cblxuICBwcml2YXRlIHNob3dBbm5vdW5jZW1lbnQobWFpbjogc3RyaW5nLCBzdWI6IHN0cmluZywgZnJhbWVzOiBudW1iZXIpOiB2b2lkIHtcbiAgICB0aGlzLmFubm91bmNlVGV4dC5zZXRUZXh0KG1haW4pLnNldFZpc2libGUodHJ1ZSkuc2V0U2NhbGUoMS4xOCk7XG4gICAgdGhpcy50d2VlbnMuYWRkKHtcbiAgICAgIHRhcmdldHM6IHRoaXMuYW5ub3VuY2VUZXh0LFxuICAgICAgc2NhbGVYOiAxLFxuICAgICAgc2NhbGVZOiAxLFxuICAgICAgZHVyYXRpb246IDE4MCxcbiAgICAgIGVhc2U6ICdCYWNrLmVhc2VPdXQnLFxuICAgIH0pO1xuICAgIGlmIChzdWIpIHtcbiAgICAgIHRoaXMuYW5ub3VuY2VTdWJUZXh0LnNldFRleHQoc3ViKS5zZXRWaXNpYmxlKHRydWUpO1xuICAgIH0gZWxzZSB7XG4gICAgICB0aGlzLmFubm91bmNlU3ViVGV4dC5zZXRWaXNpYmxlKGZhbHNlKTtcbiAgICB9XG4gICAgdGhpcy5zdXBlckJhbm5lclRpbWVyID0gZnJhbWVzO1xuICB9XG5cbiAgcHJpdmF0ZSBzcGF3bkhpdFNwYXJrcyh4OiBudW1iZXIsIHk6IG51bWJlciwgaGVhdnk6IGJvb2xlYW4sIGNvbG9yOiBudW1iZXIpOiB2b2lkIHtcbiAgICBjb25zdCBjb3VudCA9IGhlYXZ5ID8gMTYgOiA5O1xuICAgIGZvciAobGV0IGkgPSAwOyBpIDwgY291bnQ7IGkrKykge1xuICAgICAgY29uc3QgYW5nID0gKE1hdGguUEkgKiAyICogaSkgLyBjb3VudCArIChNYXRoLnJhbmRvbSgpIC0gMC41KSAqIDAuNDtcbiAgICAgIGNvbnN0IHNwZCA9IChoZWF2eSA/IDI2MCA6IDE4MCkgKyBNYXRoLnJhbmRvbSgpICogMjQwO1xuICAgICAgdGhpcy5wYXJ0aWNsZXMucHVzaCh7XG4gICAgICAgIHgsXG4gICAgICAgIHksXG4gICAgICAgIHZ4OiBNYXRoLmNvcyhhbmcpICogc3BkLFxuICAgICAgICB2eTogTWF0aC5zaW4oYW5nKSAqIHNwZCAtIDQwLFxuICAgICAgICBzaXplOiBoZWF2eSA/IDYgKyBNYXRoLnJhbmRvbSgpICogNSA6IDQgKyBNYXRoLnJhbmRvbSgpICogMyxcbiAgICAgICAgY29sb3I6IGkgJSAzID09PSAwID8gMHhmZmZmZmYgOiBjb2xvcixcbiAgICAgICAgYWxwaGE6IDEsXG4gICAgICAgIGxpZmU6IDE4ICsgTWF0aC5mbG9vcihNYXRoLnJhbmRvbSgpICogMTApLFxuICAgICAgICBtYXhMaWZlOiAyOCxcbiAgICAgICAgZ3Jhdml0eTogNDIwLFxuICAgICAgICBraW5kOiAnc3BhcmsnLFxuICAgICAgfSk7XG4gICAgfVxuICB9XG5cbiAgcHJpdmF0ZSBzcGF3bkxhdWtpU3BsYXQoeDogbnVtYmVyLCB5OiBudW1iZXIpOiB2b2lkIHtcbiAgICAvLyBCdXJzdCBvZiBncmVlbiBib3R0bGUgZ291cmQgcmluZCBjaHVua3MsIHBhbGUgcHVscCwgYW5kIHNlZWRzIVxuICAgIGNvbnN0IGNvbG9ycyA9IFsweDZiYjgzNiwgMHg5Y2UwNTMsIDB4ZThmNWM0LCAweDRiOGEyMl07XG4gICAgZm9yIChsZXQgaSA9IDA7IGkgPCAyNDsgaSsrKSB7XG4gICAgICBjb25zdCBhbmcgPSBNYXRoLnJhbmRvbSgpICogTWF0aC5QSSAqIDI7XG4gICAgICBjb25zdCBzcGQgPSAxMjAgKyBNYXRoLnJhbmRvbSgpICogMzIwO1xuICAgICAgdGhpcy5wYXJ0aWNsZXMucHVzaCh7XG4gICAgICAgIHgsXG4gICAgICAgIHksXG4gICAgICAgIHZ4OiBNYXRoLmNvcyhhbmcpICogc3BkLFxuICAgICAgICB2eTogTWF0aC5zaW4oYW5nKSAqIHNwZCAtIDE0MCxcbiAgICAgICAgc2l6ZTogNyArIE1hdGgucmFuZG9tKCkgKiA5LFxuICAgICAgICBjb2xvcjogY29sb3JzW2kgJSBjb2xvcnMubGVuZ3RoXSxcbiAgICAgICAgYWxwaGE6IDEsXG4gICAgICAgIGxpZmU6IDI4ICsgTWF0aC5mbG9vcihNYXRoLnJhbmRvbSgpICogMTYpLFxuICAgICAgICBtYXhMaWZlOiA0NCxcbiAgICAgICAgZ3Jhdml0eTogNjgwLFxuICAgICAgICBraW5kOiAnZ291cmQnLFxuICAgICAgfSk7XG4gICAgfVxuICB9XG5cbiAgcHJpdmF0ZSBzcGF3blN0ZWFtUHVmZnMoeDogbnVtYmVyLCB5OiBudW1iZXIsIGNvdW50OiBudW1iZXIsIGJ1cnN0OiBib29sZWFuKTogdm9pZCB7XG4gICAgZm9yIChsZXQgaSA9IDA7IGkgPCBjb3VudDsgaSsrKSB7XG4gICAgICBjb25zdCBhbmcgPSBNYXRoLnJhbmRvbSgpICogTWF0aC5QSSAqIDI7XG4gICAgICBjb25zdCBzcGQgPSBidXJzdCA/IDkwICsgTWF0aC5yYW5kb20oKSAqIDI0MCA6IDIwICsgTWF0aC5yYW5kb20oKSAqIDYwO1xuICAgICAgdGhpcy5wYXJ0aWNsZXMucHVzaCh7XG4gICAgICAgIHg6IHggKyAoTWF0aC5yYW5kb20oKSAtIDAuNSkgKiAoYnVyc3QgPyAzNiA6IDE2KSxcbiAgICAgICAgeTogeSArIChNYXRoLnJhbmRvbSgpIC0gMC41KSAqIChidXJzdCA/IDM2IDogMTYpLFxuICAgICAgICB2eDogTWF0aC5jb3MoYW5nKSAqIHNwZCxcbiAgICAgICAgdnk6IChidXJzdCA/IE1hdGguc2luKGFuZykgKiBzcGQgOiAtNzAgLSBNYXRoLnJhbmRvbSgpICogNjApIC0gMzUsXG4gICAgICAgIHNpemU6IGJ1cnN0ID8gMTggKyBNYXRoLnJhbmRvbSgpICogMjQgOiAxMCArIE1hdGgucmFuZG9tKCkgKiAxMixcbiAgICAgICAgY29sb3I6IGkgJSAzID09PSAwID8gMHhmZmZmZmYgOiAweGU5ZWVmMixcbiAgICAgICAgYWxwaGE6IDAuOSxcbiAgICAgICAgbGlmZTogKGJ1cnN0ID8gMzIgOiAxOCkgKyBNYXRoLmZsb29yKE1hdGgucmFuZG9tKCkgKiAxNCksXG4gICAgICAgIG1heExpZmU6IGJ1cnN0ID8gNDYgOiAzMixcbiAgICAgICAgZ3Jhdml0eTogLTY1LFxuICAgICAgICBraW5kOiAnc3RlYW0nLFxuICAgICAgfSk7XG4gICAgfVxuICB9XG5cbiAgcHJpdmF0ZSBzcGF3bkR1c3QoeDogbnVtYmVyLCB5OiBudW1iZXIsIGNvdW50OiBudW1iZXIpOiB2b2lkIHtcbiAgICBmb3IgKGxldCBpID0gMDsgaSA8IGNvdW50OyBpKyspIHtcbiAgICAgIHRoaXMucGFydGljbGVzLnB1c2goe1xuICAgICAgICB4OiB4ICsgKE1hdGgucmFuZG9tKCkgLSAwLjUpICogNTIsXG4gICAgICAgIHk6IHkgLSBNYXRoLnJhbmRvbSgpICogOCxcbiAgICAgICAgdng6IChNYXRoLnJhbmRvbSgpIC0gMC41KSAqIDE2NSxcbiAgICAgICAgdnk6IC00MiAtIE1hdGgucmFuZG9tKCkgKiA5NSxcbiAgICAgICAgc2l6ZTogMTAgKyBNYXRoLnJhbmRvbSgpICogMTMsXG4gICAgICAgIGNvbG9yOiAweGQ4YjI3YyxcbiAgICAgICAgYWxwaGE6IDAuNyxcbiAgICAgICAgbGlmZTogMjIgKyBNYXRoLmZsb29yKE1hdGgucmFuZG9tKCkgKiAxMiksXG4gICAgICAgIG1heExpZmU6IDM0LFxuICAgICAgICBncmF2aXR5OiAxNDAsXG4gICAgICAgIGtpbmQ6ICdkdXN0JyxcbiAgICAgIH0pO1xuICAgIH1cbiAgfVxuXG4gIHByaXZhdGUgc3Bhd25DYWxsb3V0KFxuICAgIHg6IG51bWJlcixcbiAgICB5OiBudW1iZXIsXG4gICAgbGFiZWw6IHN0cmluZyxcbiAgICBjb2xvcjogc3RyaW5nLFxuICAgIGZvbnRTaXplOiBudW1iZXJcbiAgKTogdm9pZCB7XG4gICAgY29uc3QgdGV4dCA9IHRoaXMuYWRkXG4gICAgICAudGV4dCh4LCB5LCBsYWJlbCwge1xuICAgICAgICBmb250RmFtaWx5OiAnQmFuZ2Vycywgc2Fucy1zZXJpZicsXG4gICAgICAgIGZvbnRTaXplOiBgJHtmb250U2l6ZX1weGAsXG4gICAgICAgIGNvbG9yLFxuICAgICAgICBzdHJva2U6ICcjMWExMTA4JyxcbiAgICAgICAgc3Ryb2tlVGhpY2tuZXNzOiA2LFxuICAgICAgfSlcbiAgICAgIC5zZXRPcmlnaW4oMC41KVxuICAgICAgLnNldERlcHRoKDMyKTtcbiAgICB0aGlzLndvcmxkQ29udGFpbmVyLmFkZCh0ZXh0KTtcbiAgICB0aGlzLmNhbGxvdXRzLnB1c2goeyB0ZXh0LCB2eTogLTEuNiwgbGlmZTogMjgsIG1heExpZmU6IDI4IH0pO1xuICB9XG5cbiAgcHJpdmF0ZSB1cGRhdGVBdG1vc3BoZXJlKGR0OiBudW1iZXIpOiB2b2lkIHtcbiAgICBmb3IgKGNvbnN0IHAgb2YgdGhpcy5wZXRhbHMpIHtcbiAgICAgIHAuc3dheVBoYXNlICs9IGR0ICogMi40O1xuICAgICAgcC54ICs9IChwLnZ4ICsgTWF0aC5zaW4ocC5zd2F5UGhhc2UpICogMjYpICogZHQ7XG4gICAgICBwLnkgKz0gcC52eSAqIGR0O1xuICAgICAgcC5yb3QgKz0gcC5yb3RTcGVlZDtcbiAgICAgIGlmIChwLnkgPiBHUk9VTkRfWSArIDM1KSB7XG4gICAgICAgIHAueSA9IC0xNDtcbiAgICAgICAgcC54ID0gTWF0aC5yYW5kb20oKSAqIChTVEFHRV9XSURUSCArIDE2MCk7XG4gICAgICB9XG4gICAgICBpZiAocC54IDwgLTIwKSB7XG4gICAgICAgIHAueCA9IFNUQUdFX1dJRFRIICsgMTY7XG4gICAgICB9XG4gICAgfVxuXG4gICAgZm9yIChjb25zdCBkIG9mIHRoaXMuZHVzdE1vdGVzKSB7XG4gICAgICBkLnBoYXNlICs9IGR0ICogMS40O1xuICAgICAgZC54ICs9IGQudnggKiBkdDtcbiAgICAgIGQueSArPSBNYXRoLnNpbihkLnBoYXNlKSAqIDggKiBkdDtcbiAgICAgIGlmIChkLnggPiBTVEFHRV9XSURUSCArIDEyKSB7XG4gICAgICAgIGQueCA9IC0xMjtcbiAgICAgICAgZC55ID0gMTIwICsgTWF0aC5yYW5kb20oKSAqIChHUk9VTkRfWSAtIDEyMCk7XG4gICAgICB9XG4gICAgfVxuICB9XG5cbiAgcHJpdmF0ZSB1cGRhdGVQYXJ0aWNsZXMoZHQ6IG51bWJlcik6IHZvaWQge1xuICAgIGZvciAobGV0IGkgPSB0aGlzLnBhcnRpY2xlcy5sZW5ndGggLSAxOyBpID49IDA7IGktLSkge1xuICAgICAgY29uc3QgcCA9IHRoaXMucGFydGljbGVzW2ldO1xuICAgICAgcC5saWZlLS07XG4gICAgICBpZiAocC5saWZlIDw9IDApIHtcbiAgICAgICAgdGhpcy5wYXJ0aWNsZXMuc3BsaWNlKGksIDEpO1xuICAgICAgICBjb250aW51ZTtcbiAgICAgIH1cbiAgICAgIHAudnkgKz0gcC5ncmF2aXR5ICogZHQ7XG4gICAgICBwLnggKz0gcC52eCAqIGR0O1xuICAgICAgcC55ICs9IHAudnkgKiBkdDtcbiAgICAgIGlmIChwLmtpbmQgPT09ICdkdXN0JyB8fCBwLmtpbmQgPT09ICdzdGVhbScpIHtcbiAgICAgICAgcC5zaXplICs9IDAuNDtcbiAgICAgIH1cbiAgICAgIHAuYWxwaGEgPSAocC5saWZlIC8gcC5tYXhMaWZlKSAqIChwLmtpbmQgPT09ICdzcGFyaycgfHwgcC5raW5kID09PSAnZ291cmQnID8gMSA6IDAuNzgpO1xuICAgIH1cbiAgfVxuXG4gIHByaXZhdGUgdXBkYXRlQ2FsbG91dHMoKTogdm9pZCB7XG4gICAgZm9yIChsZXQgaSA9IHRoaXMuY2FsbG91dHMubGVuZ3RoIC0gMTsgaSA+PSAwOyBpLS0pIHtcbiAgICAgIGNvbnN0IGMgPSB0aGlzLmNhbGxvdXRzW2ldO1xuICAgICAgYy5saWZlLS07XG4gICAgICBjLnRleHQueSArPSBjLnZ5O1xuICAgICAgYy50ZXh0LnNldEFscGhhKE1hdGgubWF4KDAsIGMubGlmZSAvIGMubWF4TGlmZSkpO1xuICAgICAgaWYgKGMubGlmZSA8PSAwKSB7XG4gICAgICAgIGMudGV4dC5kZXN0cm95KCk7XG4gICAgICAgIHRoaXMuY2FsbG91dHMuc3BsaWNlKGksIDEpO1xuICAgICAgfVxuICAgIH1cbiAgfVxuXG4gIHByaXZhdGUgY2xlYXJQcm9qZWN0aWxlU3ByaXRlcygpOiB2b2lkIHtcbiAgICBmb3IgKGNvbnN0IGltZyBvZiB0aGlzLnByb2plY3RpbGVTcHJpdGVzLnZhbHVlcygpKSB7XG4gICAgICBpbWcuZGVzdHJveSgpO1xuICAgIH1cbiAgICB0aGlzLnByb2plY3RpbGVTcHJpdGVzLmNsZWFyKCk7XG4gIH1cblxuICB1cGRhdGUodGltZTogbnVtYmVyLCBkZWx0YTogbnVtYmVyKTogdm9pZCB7XG4gICAgY29uc3QgZHRTZWMgPSBNYXRoLm1pbigwLjA1LCBkZWx0YSAvIDEwMDApO1xuICAgIHRoaXMuYWNjdW11bGF0b3IgKz0gZHRTZWM7XG4gICAgY29uc3Qgc3RlcFNlYyA9IDEgLyA2MDtcbiAgICB3aGlsZSAodGhpcy5hY2N1bXVsYXRvciA+PSBzdGVwU2VjKSB7XG4gICAgICB0aGlzLmFjY3VtdWxhdG9yIC09IHN0ZXBTZWM7XG4gICAgICB0aGlzLnN0ZXBTaW11bGF0aW9uVGljaygpO1xuICAgIH1cblxuICAgIGNvbnN0IGJhc2UgPSB0aGlzLmNvbXB1dGVMYXlvdXRUcmFuc2Zvcm0odGhpcy5zY2FsZS53aWR0aCwgdGhpcy5zY2FsZS5oZWlnaHQpO1xuICAgIGNvbnN0IHN4ID0gdGhpcy5zaGFrZUludGVuc2l0eSA+IDAgPyAoTWF0aC5yYW5kb20oKSAtIDAuNSkgKiB0aGlzLnNoYWtlSW50ZW5zaXR5ICogMiA6IDA7XG4gICAgY29uc3Qgc3kgPSB0aGlzLnNoYWtlSW50ZW5zaXR5ID4gMCA/IChNYXRoLnJhbmRvbSgpIC0gMC41KSAqIHRoaXMuc2hha2VJbnRlbnNpdHkgKiAxLjYgOiAwO1xuICAgIHRoaXMud29ybGRDb250YWluZXIuc2V0UG9zaXRpb24oYmFzZS54ICsgc3gsIGJhc2UueSArIHN5KTtcblxuICAgIC8vIFdhcm0gZ29sZGVuIGZsYXNoIGRpbSBvbiBzcGVjaWFsIGFjdGl2YXRpb25cbiAgICB0aGlzLnN1cGVyT3ZlcmxheS5zZXRBbHBoYSh0aGlzLmVuZ2luZS5zdXBlckZsYXNoRnJhbWVzID4gMCA/IDAuMzQgOiAwKTtcblxuICAgIC8vIFJlbmRlciBhbmltYXRlZCBQYW5jaGF5YXQgZG9vciAob3BlbnMgJiBjbG9zZXMgb24gc3BlY2lhbHMhKVxuICAgIHRoaXMucmVuZGVyUGFuY2hheWF0RG9vcigpO1xuXG4gICAgLy8gUmVuZGVyIGFmdGVybm9vbiBndWxtb2hhciBwZXRhbHMgJiBkcmlmdGluZyBkdXN0XG4gICAgdGhpcy5yZW5kZXJBdG1vc3BoZXJlKCk7XG5cbiAgICAvLyBSZW5kZXIgZmlnaHRlcnNcbiAgICB0aGlzLnJpZy5yZW5kZXIodGhpcy5lbmdpbmUuZmlnaHRlcnMsIHRoaXMuZW5naW5lLmFmdGVyaW1hZ2VzLCB0aW1lLCB0aGlzLmVuZ2luZS5oaXRzdG9wRnJhbWVzKTtcblxuICAgIC8vIFJlbmRlciBwcm9qZWN0aWxlcyAmIHBhcnRpY2xlc1xuICAgIHRoaXMucmVuZGVyRWZmZWN0cygpO1xuXG4gICAgLy8gUmVuZGVyIGhpdGJveGVzIGlmIHRvZ2dsZWRcbiAgICB0aGlzLnJlbmRlckhpdGJveGVzKCk7XG5cbiAgICAvLyBSZW5kZXIgSFVEXG4gICAgaWYgKHRoaXMuc2NyZWVuU3RhdGUgIT09ICd0aXRsZScpIHtcbiAgICAgIHRoaXMucmVuZGVySFVEKHRpbWUpO1xuICAgIH1cbiAgfVxuXG4gIHByaXZhdGUgcmVuZGVyUGFuY2hheWF0RG9vcigpOiB2b2lkIHtcbiAgICBjb25zdCBnID0gdGhpcy5kb29yR2Z4O1xuICAgIGcuY2xlYXIoKTtcbiAgICBpZiAodGhpcy5kb29yQW5pbUZyYW1lcyA8PSAwKSByZXR1cm47XG5cbiAgICBjb25zdCBlbGFwc2VkID0gdGhpcy5kb29yQW5pbUR1cmF0aW9uIC0gdGhpcy5kb29yQW5pbUZyYW1lcztcbiAgICBsZXQgb3BlbkZyYWMgPSAwO1xuICAgIGlmIChlbGFwc2VkIDwgMjApIHtcbiAgICAgIG9wZW5GcmFjID0gZWxhcHNlZCAvIDIwO1xuICAgIH0gZWxzZSBpZiAoZWxhcHNlZCA8IDUwKSB7XG4gICAgICBvcGVuRnJhYyA9IDEuMDtcbiAgICB9IGVsc2Uge1xuICAgICAgb3BlbkZyYWMgPSBNYXRoLm1heCgwLCAxIC0gKGVsYXBzZWQgLSA1MCkgLyAyMik7XG4gICAgfVxuXG4gICAgLy8gRGFyayBpbnRlcmlvciByb29tIHJldmVhbGVkIGJlaGluZCB0aGUgc3dpbmdpbmcgd29vZGVuIGRvdWJsZSBkb29yc1xuICAgIGcuZmlsbFN0eWxlKDB4MWIxMTA5LCAwLjkyICogTWF0aC5taW4oMSwgb3BlbkZyYWMgKiAxLjQpKTtcbiAgICBnLmZpbGxSZWN0KERPT1JfWCwgRE9PUl9ZLCBET09SX1csIERPT1JfSCk7XG5cbiAgICAvLyBMZWZ0ICYgcmlnaHQgd29vZGVuIGRvb3IgcGFuZWxzIHN3aW5naW5nIG9wZW4gb3V0d2FyZCB3aXRoIGZvcmVzaG9ydGVuaW5nXG4gICAgY29uc3QgaGFsZlcgPSBET09SX1cgLyAyO1xuICAgIGNvbnN0IGxlYWZXID0gTWF0aC5tYXgoOCwgaGFsZlcgKiAoMSAtIG9wZW5GcmFjICogMC43MikpO1xuICAgIGNvbnN0IHNrZXdZID0gb3BlbkZyYWMgKiAxMDtcblxuICAgIC8vIExlZnQgZG9vciBwYW5lbFxuICAgIGcuZmlsbFN0eWxlKDB4N2M1MDJiLCAxKTtcbiAgICBnLmxpbmVTdHlsZSgyLjUsIDB4MjYxNTA5LCAxKTtcbiAgICBnLmJlZ2luUGF0aCgpO1xuICAgIGcubW92ZVRvKERPT1JfWCwgRE9PUl9ZKTtcbiAgICBnLmxpbmVUbyhET09SX1ggKyBsZWFmVywgRE9PUl9ZIC0gc2tld1kpO1xuICAgIGcubGluZVRvKERPT1JfWCArIGxlYWZXLCBET09SX1kgKyBET09SX0ggKyBza2V3WSk7XG4gICAgZy5saW5lVG8oRE9PUl9YLCBET09SX1kgKyBET09SX0gpO1xuICAgIGcuY2xvc2VQYXRoKCk7XG4gICAgZy5maWxsUGF0aCgpO1xuICAgIGcuc3Ryb2tlUGF0aCgpO1xuXG4gICAgLy8gUmlnaHQgZG9vciBwYW5lbFxuICAgIGcuZmlsbFN0eWxlKDB4N2M1MDJiLCAxKTtcbiAgICBnLmJlZ2luUGF0aCgpO1xuICAgIGcubW92ZVRvKERPT1JfWCArIERPT1JfVywgRE9PUl9ZKTtcbiAgICBnLmxpbmVUbyhET09SX1ggKyBET09SX1cgLSBsZWFmVywgRE9PUl9ZIC0gc2tld1kpO1xuICAgIGcubGluZVRvKERPT1JfWCArIERPT1JfVyAtIGxlYWZXLCBET09SX1kgKyBET09SX0ggKyBza2V3WSk7XG4gICAgZy5saW5lVG8oRE9PUl9YICsgRE9PUl9XLCBET09SX1kgKyBET09SX0gpO1xuICAgIGcuY2xvc2VQYXRoKCk7XG4gICAgZy5maWxsUGF0aCgpO1xuICAgIGcuc3Ryb2tlUGF0aCgpO1xuXG4gICAgLy8gRnVubnkgY29taWMgY3JlYWsgdmlicmF0aW9uIGxpbmVzIG5lYXIgaGluZ2VzXG4gICAgaWYgKG9wZW5GcmFjID4gMC4xICYmIG9wZW5GcmFjIDwgMC45NSkge1xuICAgICAgZy5saW5lU3R5bGUoMi41LCAweGZmZjVkNiwgMC44NSk7XG4gICAgICBnLnN0cm9rZUNpcmNsZShET09SX1ggLSA2LCBET09SX1kgKyAzNCwgOCArIG9wZW5GcmFjICogNik7XG4gICAgICBnLnN0cm9rZUNpcmNsZShET09SX1ggKyBET09SX1cgKyA2LCBET09SX1kgKyAzNCwgOCArIG9wZW5GcmFjICogNik7XG4gICAgfVxuICB9XG5cbiAgcHJpdmF0ZSByZW5kZXJBdG1vc3BoZXJlKCk6IHZvaWQge1xuICAgIGNvbnN0IGcgPSB0aGlzLmF0bW9zcGhlcmVHZng7XG4gICAgZy5jbGVhcigpO1xuXG4gICAgLy8gTGlnaHQgZHJpZnRpbmcgYWZ0ZXJub29uIGR1c3QgbW90ZXNcbiAgICBmb3IgKGNvbnN0IGQgb2YgdGhpcy5kdXN0TW90ZXMpIHtcbiAgICAgIGcuZmlsbFN0eWxlKDB4ZmZmMWM5LCBkLmFscGhhKTtcbiAgICAgIGcuZmlsbENpcmNsZShkLngsIGQueSwgZC5zaXplKTtcbiAgICB9XG5cbiAgICAvLyBGYWxsaW5nIHJlZCBndWxtb2hhciBwZXRhbHNcbiAgICBmb3IgKGNvbnN0IHAgb2YgdGhpcy5wZXRhbHMpIHtcbiAgICAgIGNvbnN0IGNvcyA9IE1hdGguY29zKHAucm90KTtcbiAgICAgIGNvbnN0IHNpbiA9IE1hdGguc2luKHAucm90KTtcbiAgICAgIGNvbnN0IHJ4ID0gcC5zaXplICogMS4zO1xuICAgICAgY29uc3QgcnkgPSBwLnNpemUgKiAwLjY1O1xuICAgICAgZy5maWxsU3R5bGUocC5jb2xvciwgMC45Mik7XG4gICAgICBnLmJlZ2luUGF0aCgpO1xuICAgICAgZy5tb3ZlVG8ocC54ICsgY29zICogcngsIHAueSArIHNpbiAqIHJ4KTtcbiAgICAgIGcubGluZVRvKHAueCAtIHNpbiAqIHJ5LCBwLnkgKyBjb3MgKiByeSk7XG4gICAgICBnLmxpbmVUbyhwLnggLSBjb3MgKiByeCwgcC55IC0gc2luICogcngpO1xuICAgICAgZy5saW5lVG8ocC54ICsgc2luICogcnksIHAueSAtIGNvcyAqIHJ5KTtcbiAgICAgIGcuY2xvc2VQYXRoKCk7XG4gICAgICBnLmZpbGxQYXRoKCk7XG4gICAgfVxuICB9XG5cbiAgcHJpdmF0ZSByZW5kZXJFZmZlY3RzKCk6IHZvaWQge1xuICAgIGNvbnN0IGcgPSB0aGlzLmZ4R2Z4O1xuICAgIGcuY2xlYXIoKTtcblxuICAgIC8vIFN5bmMgcmFzdGVyIHByb2plY3RpbGUgc3ByaXRlcyAoTGF1a2kgJiBQcmVzc3VyZSBDb29rZXIpXG4gICAgY29uc3QgYWN0aXZlSWRzID0gbmV3IFNldDxudW1iZXI+KCk7XG4gICAgZm9yIChjb25zdCBwIG9mIHRoaXMuZW5naW5lLnByb2plY3RpbGVzKSB7XG4gICAgICBhY3RpdmVJZHMuYWRkKHAuaWQpO1xuICAgICAgbGV0IGltZyA9IHRoaXMucHJvamVjdGlsZVNwcml0ZXMuZ2V0KHAuaWQpO1xuICAgICAgaWYgKCFpbWcpIHtcbiAgICAgICAgY29uc3Qga2V5ID0gcC5raW5kID09PSAnbGF1a2knID8gJ3Byb3BfbGF1a2knIDogJ3Byb3BfY29va2VyJztcbiAgICAgICAgaW1nID0gdGhpcy5hZGRcbiAgICAgICAgICAuaW1hZ2UocC54LCBwLnksIGtleSlcbiAgICAgICAgICAuc2V0RGVwdGgoMjcpXG4gICAgICAgICAgLnNldFNjYWxlKHAua2luZCA9PT0gJ2xhdWtpJyA/IDAuMzIgOiAwLjM0KTtcbiAgICAgICAgdGhpcy53b3JsZENvbnRhaW5lci5hZGQoaW1nKTtcbiAgICAgICAgdGhpcy5wcm9qZWN0aWxlU3ByaXRlcy5zZXQocC5pZCwgaW1nKTtcbiAgICAgIH1cbiAgICAgIGltZy5zZXRQb3NpdGlvbihwLngsIHAueSkuc2V0Um90YXRpb24ocC5yb3RhdGlvbikuc2V0RmxpcFgocC5mYWNpbmcgPT09IC0xKTtcblxuICAgICAgLy8gU3VidGxlIG1vdGlvbiB0cmFpbCByaW5nIGJlaGluZCBwcm9qZWN0aWxlXG4gICAgICBnLmZpbGxTdHlsZShwLmtpbmQgPT09ICdsYXVraScgPyAweDhjZTA0YSA6IDB4ZmZmZmZmLCAwLjI4KTtcbiAgICAgIGcuZmlsbENpcmNsZShwLnggLSBwLnZ4ICogMC4wMiwgcC55IC0gcC52eSAqIDAuMDIsIHAua2luZCA9PT0gJ2xhdWtpJyA/IDIwIDogMjQpO1xuICAgIH1cblxuICAgIGZvciAoY29uc3QgW2lkLCBpbWddIG9mIHRoaXMucHJvamVjdGlsZVNwcml0ZXMuZW50cmllcygpKSB7XG4gICAgICBpZiAoIWFjdGl2ZUlkcy5oYXMoaWQpKSB7XG4gICAgICAgIGltZy5kZXN0cm95KCk7XG4gICAgICAgIHRoaXMucHJvamVjdGlsZVNwcml0ZXMuZGVsZXRlKGlkKTtcbiAgICAgIH1cbiAgICB9XG5cbiAgICAvLyBQYXJ0aWNsZXNcbiAgICBmb3IgKGNvbnN0IHB0IG9mIHRoaXMucGFydGljbGVzKSB7XG4gICAgICBnLmZpbGxTdHlsZShwdC5jb2xvciwgcHQuYWxwaGEpO1xuICAgICAgaWYgKHB0LmtpbmQgPT09ICdzcGFyaycgfHwgcHQua2luZCA9PT0gJ2dvdXJkJykge1xuICAgICAgICBnLmZpbGxDaXJjbGUocHQueCwgcHQueSwgcHQuc2l6ZSAqIDAuNjUpO1xuICAgICAgICBnLmxpbmVTdHlsZSgyLCAweDFhMTEwOCwgcHQuYWxwaGEgKiAwLjc1KTtcbiAgICAgICAgZy5zdHJva2VDaXJjbGUocHQueCwgcHQueSwgcHQuc2l6ZSAqIDAuNjUpO1xuICAgICAgfSBlbHNlIHtcbiAgICAgICAgZy5maWxsQ2lyY2xlKHB0LngsIHB0LnksIHB0LnNpemUgKiAwLjU1KTtcbiAgICAgIH1cbiAgICB9XG4gIH1cblxuICBwcml2YXRlIHJlbmRlckhpdGJveGVzKCk6IHZvaWQge1xuICAgIGNvbnN0IGcgPSB0aGlzLmhpdGJveEdmeDtcbiAgICBnLmNsZWFyKCk7XG4gICAgaWYgKCF0aGlzLnNob3dIaXRib3hlcykgcmV0dXJuO1xuXG4gICAgZm9yIChjb25zdCBmIG9mIHRoaXMuZW5naW5lLmZpZ2h0ZXJzKSB7XG4gICAgICBjb25zdCBwYiA9IHRoaXMuZW5naW5lLmdldFB1c2hib3goZik7XG4gICAgICBnLmxpbmVTdHlsZSgyLCAweGZmZTQ0ZCwgMC44NSk7XG4gICAgICBnLnN0cm9rZVJlY3QocGIueCwgcGIueSwgcGIudywgcGIuaCk7XG5cbiAgICAgIGNvbnN0IGh1cnQgPSB0aGlzLmVuZ2luZS5nZXRIdXJ0Ym94KGYpO1xuICAgICAgZy5maWxsU3R5bGUoMHgyOGUwNjYsIDAuMjIpO1xuICAgICAgZy5saW5lU3R5bGUoMi41LCAweDI4ZTA2NiwgMC45NSk7XG4gICAgICBnLmZpbGxSZWN0KGh1cnQueCwgaHVydC55LCBodXJ0LncsIGh1cnQuaCk7XG4gICAgICBnLnN0cm9rZVJlY3QoaHVydC54LCBodXJ0LnksIGh1cnQudywgaHVydC5oKTtcblxuICAgICAgY29uc3QgaGl0ID0gdGhpcy5lbmdpbmUuZ2V0QWN0aXZlSGl0Ym94KGYpO1xuICAgICAgaWYgKGhpdCkge1xuICAgICAgICBnLmZpbGxTdHlsZSgweGZmMmU0NCwgMC4zNCk7XG4gICAgICAgIGcubGluZVN0eWxlKDMsIDB4ZmYyZTQ0LCAxKTtcbiAgICAgICAgZy5maWxsUmVjdChoaXQueCwgaGl0LnksIGhpdC53LCBoaXQuaCk7XG4gICAgICAgIGcuc3Ryb2tlUmVjdChoaXQueCwgaGl0LnksIGhpdC53LCBoaXQuaCk7XG4gICAgICB9XG4gICAgfVxuXG4gICAgZm9yIChjb25zdCBwIG9mIHRoaXMuZW5naW5lLnByb2plY3RpbGVzKSB7XG4gICAgICBjb25zdCBib3ggPSB0aGlzLmVuZ2luZS5nZXRQcm9qZWN0aWxlQm94KHApO1xuICAgICAgZy5maWxsU3R5bGUoMHgzM2UyZmYsIDAuMjgpO1xuICAgICAgZy5saW5lU3R5bGUoMi41LCAweDMzZTJmZiwgMSk7XG4gICAgICBnLmZpbGxSZWN0KGJveC54LCBib3gueSwgYm94LncsIGJveC5oKTtcbiAgICAgIGcuc3Ryb2tlUmVjdChib3gueCwgYm94LnksIGJveC53LCBib3guaCk7XG4gICAgfVxuICB9XG5cbiAgcHJpdmF0ZSByZW5kZXJIVUQodGltZTogbnVtYmVyKTogdm9pZCB7XG4gICAgY29uc3QgZyA9IHRoaXMuaHVkR2Z4O1xuICAgIGcuY2xlYXIoKTtcblxuICAgIGNvbnN0IGYwID0gdGhpcy5lbmdpbmUuZmlnaHRlcnNbMF07XG4gICAgY29uc3QgZjEgPSB0aGlzLmVuZ2luZS5maWdodGVyc1sxXTtcblxuICAgIC8vIFN3YXAgSFVEIHBvcnRyYWl0cyB0byBhbmdyeSBmYWNlIG9uIGhpdCwgc21pbGluZyBmYWNlIG9uIHZpY3RvcnksIGNvb2wvZ3JpbiBvbiBmdWxsIHN1cGVyIVxuICAgIGNvbnN0IHAxS2V5ID1cbiAgICAgIGYwLnN0YXRlID09PSAndmljdG9yeSdcbiAgICAgICAgPyAncG9ydHJhaXRfcHJhZGhhbl9ub3JtYWwnXG4gICAgICAgIDogZjAuYW5ncnlQb3J0cmFpdEZyYW1lcyA+IDAgfHwgZjAuc3RhdGUgPT09ICdoaXRzdHVuJyB8fCBmMC5zdGF0ZSA9PT0gJ3N0dW5uZWQnIHx8IGYwLnN0YXRlID09PSAna25vY2tkb3duJ1xuICAgICAgICA/ICdwb3J0cmFpdF9wcmFkaGFuX2FuZ3J5J1xuICAgICAgICA6IGYwLnN1cGVyTWV0ZXIgPj0gZjAubWF4U3VwZXJcbiAgICAgICAgPyAncG9ydHJhaXRfcHJhZGhhbl9hbHQnXG4gICAgICAgIDogJ3BvcnRyYWl0X3ByYWRoYW5fbm9ybWFsJztcbiAgICBpZiAodGhpcy5wMVBvcnQudGV4dHVyZS5rZXkgIT09IHAxS2V5KSB0aGlzLnAxUG9ydC5zZXRUZXh0dXJlKHAxS2V5KTtcblxuICAgIGNvbnN0IHAyS2V5ID1cbiAgICAgIGYxLnN0YXRlID09PSAndmljdG9yeSdcbiAgICAgICAgPyAncG9ydHJhaXRfYmFucmFrYXNfYWx0J1xuICAgICAgICA6IGYxLmFuZ3J5UG9ydHJhaXRGcmFtZXMgPiAwIHx8IGYxLnN0YXRlID09PSAnaGl0c3R1bicgfHwgZjEuc3RhdGUgPT09ICdzdHVubmVkJyB8fCBmMS5zdGF0ZSA9PT0gJ2tub2NrZG93bidcbiAgICAgICAgPyAncG9ydHJhaXRfYmFucmFrYXNfYW5ncnknXG4gICAgICAgIDogZjEuc3VwZXJNZXRlciA+PSBmMS5tYXhTdXBlclxuICAgICAgICA/ICdwb3J0cmFpdF9iYW5yYWthc19hbHQnXG4gICAgICAgIDogJ3BvcnRyYWl0X2JhbnJha2FzX25vcm1hbCc7XG4gICAgaWYgKHRoaXMucDJQb3J0LnRleHR1cmUua2V5ICE9PSBwMktleSkgdGhpcy5wMlBvcnQuc2V0VGV4dHVyZShwMktleSk7XG5cbiAgICAvLyBGdW4gd29iYmxlIG9uIEhVRCBjb3JuZXIgcG9ydHJhaXQgd2hlbiBhIGZpZ2h0ZXIgd2luc1xuICAgIGNvbnN0IGFwcGx5UG9ydHJhaXRXb2JibGUgPSAoXG4gICAgICBpbWc6IFBoYXNlci5HYW1lT2JqZWN0cy5JbWFnZSxcbiAgICAgIGJhc2VTaXplOiBudW1iZXIsXG4gICAgICBiYXNlWTogbnVtYmVyLFxuICAgICAgYWN0aXZlOiBib29sZWFuLFxuICAgICAgcGhhc2VPZmZzZXQ6IG51bWJlclxuICAgICkgPT4ge1xuICAgICAgaWYgKGFjdGl2ZSkge1xuICAgICAgICBjb25zdCB3b2JBbmdsZSA9IE1hdGguc2luKHRpbWUgKiAwLjAxNCArIHBoYXNlT2Zmc2V0KSAqIDE0O1xuICAgICAgICBjb25zdCBzcXVhc2ggPSBNYXRoLnNpbih0aW1lICogMC4wMjIgKyBwaGFzZU9mZnNldCkgKiAwLjE7XG4gICAgICAgIGNvbnN0IGJvdW5jZSA9IE1hdGguYWJzKE1hdGguc2luKHRpbWUgKiAwLjAxMSArIHBoYXNlT2Zmc2V0KSkgKiAxMDtcbiAgICAgICAgaW1nLnNldEFuZ2xlKHdvYkFuZ2xlKTtcbiAgICAgICAgaW1nLnNldERpc3BsYXlTaXplKGJhc2VTaXplICogKDEgKyBzcXVhc2gpLCBiYXNlU2l6ZSAqICgxIC0gc3F1YXNoKSk7XG4gICAgICAgIGltZy5zZXRZKGJhc2VZIC0gYm91bmNlKTtcbiAgICAgIH0gZWxzZSB7XG4gICAgICAgIGltZy5zZXRBbmdsZSgwKTtcbiAgICAgICAgaW1nLnNldERpc3BsYXlTaXplKGJhc2VTaXplLCBiYXNlU2l6ZSk7XG4gICAgICAgIGltZy5zZXRZKGJhc2VZKTtcbiAgICAgIH1cbiAgICB9O1xuXG4gICAgYXBwbHlQb3J0cmFpdFdvYmJsZSh0aGlzLnAxUG9ydCwgODYsIDU2LCBmMC5zdGF0ZSA9PT0gJ3ZpY3RvcnknLCAwKTtcbiAgICBhcHBseVBvcnRyYWl0V29iYmxlKHRoaXMucDJQb3J0LCA4NiwgNTYsIGYxLnN0YXRlID09PSAndmljdG9yeScsIDEuMik7XG5cbiAgICAvLyBDb250aW51b3VzIHNtaWxpbmcgZmFjZSB3b2JibGUgb24gdGhlIE1hdGNoIFdpbm5lciAvIEdhbWUgT3ZlciBzY3JlZW4hXG4gICAgaWYgKHRoaXMuc2NyZWVuU3RhdGUgPT09ICdnYW1lb3ZlcicpIHtcbiAgICAgIGFwcGx5UG9ydHJhaXRXb2JibGUodGhpcy5nYW1lT3Zlcldpbm5lclBvcnRyYWl0LCAxNDAsIDIzMiwgdHJ1ZSwgMC43KTtcbiAgICB9XG5cbiAgICAvLyBQb3J0cmFpdCBmcmFtZXNcbiAgICBnLmZpbGxTdHlsZSgweDJhMWEwZSwgMC45KTtcbiAgICBnLmxpbmVTdHlsZSg0LCAweGY0YzQzMCwgMSk7XG4gICAgZy5maWxsUm91bmRlZFJlY3QoMjAsIDEyLCA5MiwgODgsIDEwKTtcbiAgICBnLnN0cm9rZVJvdW5kZWRSZWN0KDIwLCAxMiwgOTIsIDg4LCAxMCk7XG5cbiAgICBnLmxpbmVTdHlsZSg0LCAweGU4N2IyZSwgMSk7XG4gICAgZy5maWxsUm91bmRlZFJlY3QoU1RBR0VfV0lEVEggLSAxMTIsIDEyLCA5MiwgODgsIDEwKTtcbiAgICBnLnN0cm9rZVJvdW5kZWRSZWN0KFNUQUdFX1dJRFRIIC0gMTEyLCAxMiwgOTIsIDg4LCAxMCk7XG5cbiAgICAvLyBDZW50ZXIgdGltZXIgcGxhcXVlXG4gICAgZy5maWxsU3R5bGUoMHgyYTFhMGUsIDAuOTQpO1xuICAgIGcubGluZVN0eWxlKDQsIDB4ZjRjNDMwLCAxKTtcbiAgICBnLmZpbGxSb3VuZGVkUmVjdChTVEFHRV9XSURUSCAvIDIgLSA0NiwgMTYsIDkyLCA2NiwgMTIpO1xuICAgIGcuc3Ryb2tlUm91bmRlZFJlY3QoU1RBR0VfV0lEVEggLyAyIC0gNDYsIDE2LCA5MiwgNjYsIDEyKTtcblxuICAgIC8vIEhlYWx0aCBiYXJzXG4gICAgY29uc3QgYmFyVyA9IDQ2ODtcbiAgICBjb25zdCBiYXJIID0gMjg7XG4gICAgY29uc3QgYmFyWSA9IDUwO1xuXG4gICAgLy8gUDEgSGVhbHRoIEJhclxuICAgIGNvbnN0IHAxWCA9IDExODtcbiAgICBnLmZpbGxTdHlsZSgweDI0MTQwZCwgMC45Mik7XG4gICAgZy5maWxsUm91bmRlZFJlY3QocDFYLCBiYXJZLCBiYXJXLCBiYXJILCA2KTtcbiAgICBjb25zdCBwMURpc3BQY3QgPSBNYXRoLm1heCgwLCBmMC5kaXNwbGF5SHAgLyBmMC5tYXhIcCk7XG4gICAgY29uc3QgcDFIcFBjdCA9IE1hdGgubWF4KDAsIGYwLmhwIC8gZjAubWF4SHApO1xuICAgIGlmIChwMURpc3BQY3QgPiAwKSB7XG4gICAgICBnLmZpbGxTdHlsZSgweGZmYzkzYywgMSk7XG4gICAgICBnLmZpbGxSb3VuZGVkUmVjdChwMVggKyBiYXJXICogKDEgLSBwMURpc3BQY3QpLCBiYXJZICsgMiwgYmFyVyAqIHAxRGlzcFBjdCwgYmFySCAtIDQsIDQpO1xuICAgIH1cbiAgICBpZiAocDFIcFBjdCA+IDApIHtcbiAgICAgIGcuZmlsbFN0eWxlKHAxSHBQY3QgPCAwLjI1ID8gMHhmZjQyNDIgOiAweDJmZDY1ZSwgMSk7XG4gICAgICBnLmZpbGxSb3VuZGVkUmVjdChwMVggKyBiYXJXICogKDEgLSBwMUhwUGN0KSwgYmFyWSArIDIsIGJhclcgKiBwMUhwUGN0LCBiYXJIIC0gNCwgNCk7XG4gICAgfVxuICAgIGcubGluZVN0eWxlKDMuNSwgMHgxYTEwMDgsIDEpO1xuICAgIGcuc3Ryb2tlUm91bmRlZFJlY3QocDFYLCBiYXJZLCBiYXJXLCBiYXJILCA2KTtcblxuICAgIC8vIFAyIEhlYWx0aCBCYXJcbiAgICBjb25zdCBwMlggPSBTVEFHRV9XSURUSCAtIDExOCAtIGJhclc7XG4gICAgZy5maWxsU3R5bGUoMHgyNDE0MGQsIDAuOTIpO1xuICAgIGcuZmlsbFJvdW5kZWRSZWN0KHAyWCwgYmFyWSwgYmFyVywgYmFySCwgNik7XG4gICAgY29uc3QgcDJEaXNwUGN0ID0gTWF0aC5tYXgoMCwgZjEuZGlzcGxheUhwIC8gZjEubWF4SHApO1xuICAgIGNvbnN0IHAySHBQY3QgPSBNYXRoLm1heCgwLCBmMS5ocCAvIGYxLm1heEhwKTtcbiAgICBpZiAocDJEaXNwUGN0ID4gMCkge1xuICAgICAgZy5maWxsU3R5bGUoMHhmZmM5M2MsIDEpO1xuICAgICAgZy5maWxsUm91bmRlZFJlY3QocDJYLCBiYXJZICsgMiwgYmFyVyAqIHAyRGlzcFBjdCwgYmFySCAtIDQsIDQpO1xuICAgIH1cbiAgICBpZiAocDJIcFBjdCA+IDApIHtcbiAgICAgIGcuZmlsbFN0eWxlKHAySHBQY3QgPCAwLjI1ID8gMHhmZjQyNDIgOiAweDJmZDY1ZSwgMSk7XG4gICAgICBnLmZpbGxSb3VuZGVkUmVjdChwMlgsIGJhclkgKyAyLCBiYXJXICogcDJIcFBjdCwgYmFySCAtIDQsIDQpO1xuICAgIH1cbiAgICBnLmxpbmVTdHlsZSgzLjUsIDB4MWExMDA4LCAxKTtcbiAgICBnLnN0cm9rZVJvdW5kZWRSZWN0KHAyWCwgYmFyWSwgYmFyVywgYmFySCwgNik7XG5cbiAgICAvLyBCZXN0LW9mLTMgcm91bmQgd2luIG9yYnNcbiAgICBmb3IgKGxldCBpID0gMDsgaSA8IDI7IGkrKykge1xuICAgICAgY29uc3Qgb3gxID0gNTY4IC0gaSAqIDI2O1xuICAgICAgZy5maWxsU3R5bGUoZjAucm91bmRzV29uID4gaSA/IDB4ZmZkOTRhIDogMHgzYjI4MWEsIDEpO1xuICAgICAgZy5saW5lU3R5bGUoMi41LCAweDFhMTAwOCwgMSk7XG4gICAgICBnLmZpbGxDaXJjbGUob3gxLCAzMiwgOC41KTtcbiAgICAgIGcuc3Ryb2tlQ2lyY2xlKG94MSwgMzIsIDguNSk7XG5cbiAgICAgIGNvbnN0IG94MiA9IFNUQUdFX1dJRFRIIC0gNTY4ICsgaSAqIDI2O1xuICAgICAgZy5maWxsU3R5bGUoZjEucm91bmRzV29uID4gaSA/IDB4ZmY5YzRhIDogMHgzYjI4MWEsIDEpO1xuICAgICAgZy5maWxsQ2lyY2xlKG94MiwgMzIsIDguNSk7XG4gICAgICBnLnN0cm9rZUNpcmNsZShveDIsIDMyLCA4LjUpO1xuICAgIH1cblxuICAgIC8vIEJvdHRvbSBTdXBlciBNZXRlcnNcbiAgICBjb25zdCBzVyA9IDI0NjtcbiAgICBjb25zdCBzSCA9IDE4O1xuICAgIGNvbnN0IHNZID0gNjY4O1xuICAgIGNvbnN0IHB1bHNlID0gMC43NSArIDAuMjUgKiBNYXRoLnNpbih0aW1lICogMC4wMTUpO1xuXG4gICAgY29uc3QgcDFTdXBlclBjdCA9IGYwLnN1cGVyTWV0ZXIgLyBmMC5tYXhTdXBlcjtcbiAgICBnLmZpbGxTdHlsZSgweDI2MTcwYywgMC45Mik7XG4gICAgZy5maWxsUm91bmRlZFJlY3QoMjQsIHNZLCBzVywgc0gsIDYpO1xuICAgIGlmIChwMVN1cGVyUGN0ID4gMCkge1xuICAgICAgZy5maWxsU3R5bGUocDFTdXBlclBjdCA+PSAxID8gMHhmZmUyNTkgOiAweDNiOWVmZiwgcDFTdXBlclBjdCA+PSAxID8gcHVsc2UgOiAwLjk1KTtcbiAgICAgIGcuZmlsbFJvdW5kZWRSZWN0KDI2LCBzWSArIDIsIChzVyAtIDQpICogcDFTdXBlclBjdCwgc0ggLSA0LCA0KTtcbiAgICB9XG4gICAgZy5saW5lU3R5bGUoMywgMHgxYTEwMDgsIDEpO1xuICAgIGcuc3Ryb2tlUm91bmRlZFJlY3QoMjQsIHNZLCBzVywgc0gsIDYpO1xuICAgIHRoaXMucDFTdXBlclJlYWR5VGV4dC5zZXRWaXNpYmxlKHAxU3VwZXJQY3QgPj0gMSk7XG5cbiAgICBjb25zdCBwMlN1cGVyUGN0ID0gZjEuc3VwZXJNZXRlciAvIGYxLm1heFN1cGVyO1xuICAgIGNvbnN0IHAyU1ggPSBTVEFHRV9XSURUSCAtIDI0IC0gc1c7XG4gICAgZy5maWxsU3R5bGUoMHgyNjE3MGMsIDAuOTIpO1xuICAgIGcuZmlsbFJvdW5kZWRSZWN0KHAyU1gsIHNZLCBzVywgc0gsIDYpO1xuICAgIGlmIChwMlN1cGVyUGN0ID4gMCkge1xuICAgICAgZy5maWxsU3R5bGUocDJTdXBlclBjdCA+PSAxID8gMHhmZjljNGEgOiAweDNiOWVmZiwgcDJTdXBlclBjdCA+PSAxID8gcHVsc2UgOiAwLjk1KTtcbiAgICAgIGNvbnN0IGZpbGxXID0gKHNXIC0gNCkgKiBwMlN1cGVyUGN0O1xuICAgICAgZy5maWxsUm91bmRlZFJlY3QocDJTWCArIHNXIC0gMiAtIGZpbGxXLCBzWSArIDIsIGZpbGxXLCBzSCAtIDQsIDQpO1xuICAgIH1cbiAgICBnLmxpbmVTdHlsZSgzLCAweDFhMTAwOCwgMSk7XG4gICAgZy5zdHJva2VSb3VuZGVkUmVjdChwMlNYLCBzWSwgc1csIHNILCA2KTtcbiAgICB0aGlzLnAyU3VwZXJSZWFkeVRleHQuc2V0VmlzaWJsZShwMlN1cGVyUGN0ID49IDEpO1xuXG4gICAgY29uc3Qgc2VjcyA9IE1hdGguY2VpbCh0aGlzLmVuZ2luZS5yb3VuZFRpbWVyKTtcbiAgICB0aGlzLnRpbWVyVGV4dC5zZXRUZXh0KHNlY3MudG9TdHJpbmcoKS5wYWRTdGFydCgyLCAnMCcpKTtcbiAgICB0aGlzLnRpbWVyVGV4dC5zZXRDb2xvcihzZWNzIDw9IDEwID8gJyNmZjY0NTQnIDogJyNmZmY4ZTInKTtcblxuICAgIHRoaXMucDFDb21ib1RleHQuc2V0VGV4dChmMC5jb21ib0NvdW50ID49IDIgPyBgJHtmMC5jb21ib0NvdW50fSBISVQgQ09NQk8hYCA6ICcnKTtcbiAgICB0aGlzLnAyQ29tYm9UZXh0LnNldFRleHQoZjEuY29tYm9Db3VudCA+PSAyID8gYCR7ZjEuY29tYm9Db3VudH0gSElUIENPTUJPIWAgOiAnJyk7XG4gIH1cblxuICBwcml2YXRlIGNvbXB1dGVMYXlvdXRUcmFuc2Zvcm0odnc6IG51bWJlciwgdmg6IG51bWJlcik6IHsgc2NhbGU6IG51bWJlcjsgeDogbnVtYmVyOyB5OiBudW1iZXIgfSB7XG4gICAgY29uc3Qgc2NhbGUgPSBNYXRoLm1pbih2dyAvIFNUQUdFX1dJRFRILCB2aCAvIFNUQUdFX0hFSUdIVCk7XG4gICAgY29uc3QgeCA9ICh2dyAtIFNUQUdFX1dJRFRIICogc2NhbGUpICogMC41O1xuICAgIGNvbnN0IHkgPSAodmggLSBTVEFHRV9IRUlHSFQgKiBzY2FsZSkgKiAwLjU7XG4gICAgcmV0dXJuIHsgc2NhbGUsIHgsIHkgfTtcbiAgfVxuXG4gIHByaXZhdGUgdXBkYXRlTGF5b3V0KHZ3OiBudW1iZXIsIHZoOiBudW1iZXIpOiB2b2lkIHtcbiAgICBjb25zdCB7IHNjYWxlLCB4LCB5IH0gPSB0aGlzLmNvbXB1dGVMYXlvdXRUcmFuc2Zvcm0odncsIHZoKTtcbiAgICB0aGlzLndvcmxkQ29udGFpbmVyLnNldFNjYWxlKHNjYWxlKTtcbiAgICB0aGlzLndvcmxkQ29udGFpbmVyLnNldFBvc2l0aW9uKHgsIHkpO1xuICB9XG5cbiAgcHJpdmF0ZSByZWdpc3RlcldpbmRvd0hhbmRsZSgpOiB2b2lkIHtcbiAgICBjb25zdCBzY2VuZSA9IHRoaXM7XG4gICAgd2luZG93LmdhbWUgPSB7XG4gICAgICBnZXQgc3RhdGUoKSB7XG4gICAgICAgIGNvbnN0IGYwID0gc2NlbmUuZW5naW5lLmZpZ2h0ZXJzWzBdO1xuICAgICAgICBjb25zdCBmMSA9IHNjZW5lLmVuZ2luZS5maWdodGVyc1sxXTtcbiAgICAgICAgcmV0dXJuIHtcbiAgICAgICAgICBzY3JlZW46IHNjZW5lLnNjcmVlblN0YXRlLFxuICAgICAgICAgIG1vZGU6IHNjZW5lLm1vZGUsXG4gICAgICAgICAgcm91bmQ6IHNjZW5lLmVuZ2luZS5yb3VuZCxcbiAgICAgICAgICByb3VuZFBoYXNlOiBzY2VuZS5lbmdpbmUucm91bmRQaGFzZSxcbiAgICAgICAgICB0aW1lcjogTWF0aC5jZWlsKHNjZW5lLmVuZ2luZS5yb3VuZFRpbWVyKSxcbiAgICAgICAgICBzY29yZTogc2NlbmUuZW5naW5lLnNjb3JlLFxuICAgICAgICAgIGxpdmVzOiBNYXRoLm1heCgwLCAyIC0gZjEucm91bmRzV29uKSxcbiAgICAgICAgICBzaG93SGl0Ym94ZXM6IHNjZW5lLnNob3dIaXRib3hlcyxcbiAgICAgICAgICBtdXRlZDogc2NlbmUuc291bmRCYW5rLmlzTXV0ZWQoKSxcbiAgICAgICAgICBwbGF5ZXI6IHtcbiAgICAgICAgICAgIHg6IE1hdGgucm91bmQoZjAueCksXG4gICAgICAgICAgICB5OiBNYXRoLnJvdW5kKGYwLnkpLFxuICAgICAgICAgICAgaHA6IGYwLmhwLFxuICAgICAgICAgICAgc3VwZXJNZXRlcjogZjAuc3VwZXJNZXRlcixcbiAgICAgICAgICAgIHN0YXRlOiBmMC5zdGF0ZSxcbiAgICAgICAgICAgIHJvdW5kc1dvbjogZjAucm91bmRzV29uLFxuICAgICAgICAgIH0sXG4gICAgICAgICAgb3Bwb25lbnQ6IHtcbiAgICAgICAgICAgIHg6IE1hdGgucm91bmQoZjEueCksXG4gICAgICAgICAgICB5OiBNYXRoLnJvdW5kKGYxLnkpLFxuICAgICAgICAgICAgaHA6IGYxLmhwLFxuICAgICAgICAgICAgc3VwZXJNZXRlcjogZjEuc3VwZXJNZXRlcixcbiAgICAgICAgICAgIHN0YXRlOiBmMS5zdGF0ZSxcbiAgICAgICAgICAgIHJvdW5kc1dvbjogZjEucm91bmRzV29uLFxuICAgICAgICAgIH0sXG4gICAgICAgICAgd2lubmVyOiBzY2VuZS5lbmdpbmUubWF0Y2hXaW5uZXIsXG4gICAgICAgIH07XG4gICAgICB9LFxuICAgICAgc2ltKHNlY29uZHM6IG51bWJlcikge1xuICAgICAgICBjb25zdCB0aWNrcyA9IE1hdGgubWF4KDEsIE1hdGgucm91bmQoc2Vjb25kcyAqIDYwKSk7XG4gICAgICAgIGZvciAobGV0IGkgPSAwOyBpIDwgdGlja3M7IGkrKykge1xuICAgICAgICAgIHNjZW5lLnN0ZXBTaW11bGF0aW9uVGljaygpO1xuICAgICAgICB9XG4gICAgICB9LFxuICAgICAgcGF1c2UoKSB7XG4gICAgICAgIHNjZW5lLnNjZW5lLnBhdXNlKCk7XG4gICAgICB9LFxuICAgICAgcmVzdW1lKCkge1xuICAgICAgICBzY2VuZS5zY2VuZS5yZXN1bWUoKTtcbiAgICAgIH0sXG4gICAgICBzdGFydE1hdGNoKG1vZGU/OiBHYW1lTW9kZSkge1xuICAgICAgICBzY2VuZS5zdGFydE1hdGNoKG1vZGUgPz8gJzFwJyk7XG4gICAgICB9LFxuICAgICAgdG9nZ2xlSGl0Ym94ZXMoKSB7XG4gICAgICAgIHNjZW5lLnRvZ2dsZUhpdGJveGVzKCk7XG4gICAgICB9LFxuICAgIH07XG4gIH1cbn1cbiIsICJpbXBvcnQgeyBGaWdodGVySWQsIE1vdmVEZWYsIE1vdmVJZCB9IGZyb20gJy4uL3R5cGVzJztcblxuZXhwb3J0IGNvbnN0IFNUQUdFX1dJRFRIID0gMTI4MDtcbmV4cG9ydCBjb25zdCBTVEFHRV9IRUlHSFQgPSA3MjA7XG5leHBvcnQgY29uc3QgR1JPVU5EX1kgPSA2MTI7XG5leHBvcnQgY29uc3QgU1RBR0VfTEVGVCA9IDkyO1xuZXhwb3J0IGNvbnN0IFNUQUdFX1JJR0hUID0gMTE4ODtcbmV4cG9ydCBjb25zdCBHUkFWSVRZID0gMjI1MDtcblxuZXhwb3J0IGludGVyZmFjZSBGaWdodGVyU3BlYyB7XG4gIGlkOiBGaWdodGVySWQ7XG4gIG5hbWU6IHN0cmluZztcbiAgc3VidGl0bGU6IHN0cmluZztcbiAgbWF4SHA6IG51bWJlcjtcbiAgd2Fsa1NwZWVkOiBudW1iZXI7XG4gIGp1bXBWZWw6IG51bWJlcjtcbiAgd2VpZ2h0OiBudW1iZXI7XG4gIGJvZHlXaWR0aDogbnVtYmVyO1xuICBzdGFuZEhlaWdodDogbnVtYmVyO1xuICBhY2NlbnRDb2xvcjogbnVtYmVyO1xuICBhY2NlbnRIZXg6IHN0cmluZztcbiAgbW92ZXM6IFJlY29yZDxNb3ZlSWQsIE1vdmVEZWY+O1xufVxuXG5leHBvcnQgY29uc3QgRklHSFRFUl9TUEVDUzogUmVjb3JkPEZpZ2h0ZXJJZCwgRmlnaHRlclNwZWM+ID0ge1xuICBwcmFkaGFuOiB7XG4gICAgaWQ6ICdwcmFkaGFuJyxcbiAgICBuYW1lOiAnUFJBREhBTiBKSScsXG4gICAgc3VidGl0bGU6ICdWaWxsYWdlIFNhcnBhbmNoIFx1MjAyMiBCYW1ib28gU3RpY2sgJiBMYXVraScsXG4gICAgbWF4SHA6IDEwMDAsXG4gICAgd2Fsa1NwZWVkOiAzMzAsXG4gICAganVtcFZlbDogLTg3NSxcbiAgICB3ZWlnaHQ6IDEuMCxcbiAgICBib2R5V2lkdGg6IDc4LFxuICAgIHN0YW5kSGVpZ2h0OiAyMDIsXG4gICAgYWNjZW50Q29sb3I6IDB4ZjRjNDMwLFxuICAgIGFjY2VudEhleDogJyNmNGM0MzAnLFxuICAgIG1vdmVzOiB7XG4gICAgICBoaXQ6IHtcbiAgICAgICAgaWQ6ICdoaXQnLFxuICAgICAgICBuYW1lOiAnQmFtYm9vIFN0aWNrIFdoYWNrJyxcbiAgICAgICAgc3RhcnR1cDogMTIsXG4gICAgICAgIGFjdGl2ZTogNyxcbiAgICAgICAgcmVjb3Zlcnk6IDIwLFxuICAgICAgICBkYW1hZ2U6IDc1LFxuICAgICAgICBjaGlwRGFtYWdlOiAxMixcbiAgICAgICAga25vY2tiYWNrWDogMjYwLFxuICAgICAgICBrbm9ja2JhY2tZOiAwLFxuICAgICAgICBoaXRzdHVuOiAxOCxcbiAgICAgICAgYmxvY2tzdHVuOiAxMixcbiAgICAgICAgaGl0c3RvcDogNSxcbiAgICAgICAgc3VwZXJHYWluOiAzNCxcbiAgICAgICAgc3VwZXJDb3N0OiAwLFxuICAgICAgICBtb3ZlVmVsWDogMjEwLFxuICAgICAgICBoaXRib3g6IHsgb2Zmc2V0WDogOTgsIG9mZnNldFk6IC0xMjQsIHc6IDEyNCwgaDogNjYgfSxcbiAgICAgICAgc2Z4OiAnd2hvb3NoX2JhbWJvbycsXG4gICAgICB9LFxuICAgICAga2ljazoge1xuICAgICAgICBpZDogJ2tpY2snLFxuICAgICAgICBuYW1lOiAnQ2hhcHBhbCBLaWNrJyxcbiAgICAgICAgc3RhcnR1cDogMTEsXG4gICAgICAgIGFjdGl2ZTogOCxcbiAgICAgICAgcmVjb3Zlcnk6IDE5LFxuICAgICAgICBkYW1hZ2U6IDkwLFxuICAgICAgICBjaGlwRGFtYWdlOiAxNSxcbiAgICAgICAga25vY2tiYWNrWDogMzUwLFxuICAgICAgICBrbm9ja2JhY2tZOiAtMTY1LFxuICAgICAgICBoaXRzdHVuOiAyMixcbiAgICAgICAgYmxvY2tzdHVuOiAxNCxcbiAgICAgICAgaGl0c3RvcDogNyxcbiAgICAgICAgc3VwZXJHYWluOiAzOCxcbiAgICAgICAgc3VwZXJDb3N0OiAwLFxuICAgICAgICBtb3ZlVmVsWDogMTYwLFxuICAgICAgICBoaXRib3g6IHsgb2Zmc2V0WDogOTIsIG9mZnNldFk6IC05NiwgdzogMTE4LCBoOiA3NCB9LFxuICAgICAgICBzZng6ICd3aG9vc2hfaGVhdnknLFxuICAgICAgfSxcbiAgICAgIGFpckF0dGFjazoge1xuICAgICAgICBpZDogJ2FpckF0dGFjaycsXG4gICAgICAgIG5hbWU6ICdGbHlpbmcgQmFtYm9vIFN3YXQnLFxuICAgICAgICBzdGFydHVwOiA3LFxuICAgICAgICBhY3RpdmU6IDEyLFxuICAgICAgICByZWNvdmVyeTogMTAsXG4gICAgICAgIGRhbWFnZTogNzIsXG4gICAgICAgIGNoaXBEYW1hZ2U6IDEwLFxuICAgICAgICBrbm9ja2JhY2tYOiAyNDAsXG4gICAgICAgIGtub2NrYmFja1k6IDgwLFxuICAgICAgICBoaXRzdHVuOiAxOCxcbiAgICAgICAgYmxvY2tzdHVuOiAxMixcbiAgICAgICAgaGl0c3RvcDogNSxcbiAgICAgICAgc3VwZXJHYWluOiAzMCxcbiAgICAgICAgc3VwZXJDb3N0OiAwLFxuICAgICAgICBoaXRib3g6IHsgb2Zmc2V0WDogNzgsIG9mZnNldFk6IC04NiwgdzogMTEwLCBoOiA3NiB9LFxuICAgICAgICBzZng6ICd3aG9vc2hfYmFtYm9vJyxcbiAgICAgIH0sXG4gICAgICBzcGVjaWFsOiB7XG4gICAgICAgIGlkOiAnc3BlY2lhbCcsXG4gICAgICAgIG5hbWU6ICdMQVVLSSBGRU5LJyxcbiAgICAgICAgc3RhcnR1cDogMTgsXG4gICAgICAgIGFjdGl2ZTogOCxcbiAgICAgICAgcmVjb3Zlcnk6IDIyLFxuICAgICAgICBkYW1hZ2U6IDIwMCwgLy8gMjAlIG9mIDEwMDAgbWF4SHBcbiAgICAgICAgY2hpcERhbWFnZTogNTAsIC8vIHF1YXJ0ZXIgZGFtYWdlIG9uIGJsb2NrXG4gICAgICAgIGtub2NrYmFja1g6IDQxMCxcbiAgICAgICAga25vY2tiYWNrWTogLTIyMCxcbiAgICAgICAgaGl0c3R1bjogMjYsXG4gICAgICAgIGJsb2Nrc3R1bjogMTYsXG4gICAgICAgIGhpdHN0b3A6IDgsXG4gICAgICAgIHN1cGVyR2FpbjogMCxcbiAgICAgICAgc3VwZXJDb3N0OiAxMDAsXG4gICAgICAgIGludnVsbkZyYW1lczogMTIsXG4gICAgICAgIHByb2plY3RpbGU6ICdsYXVraScsXG4gICAgICAgIHNmeDogJ2xhdWtpX3Rocm93JyxcbiAgICAgIH0sXG4gICAgfSxcbiAgfSxcblxuICBiYW5yYWthczoge1xuICAgIGlkOiAnYmFucmFrYXMnLFxuICAgIG5hbWU6ICdCQU5SQUtBUycsXG4gICAgc3VidGl0bGU6ICdWaWxsYWdlIEluc3RpZ2F0b3IgXHUyMDIyIEJyb29tICYgQ29va2VyJyxcbiAgICBtYXhIcDogMTAwMCxcbiAgICB3YWxrU3BlZWQ6IDMxNSxcbiAgICBqdW1wVmVsOiAtODY1LFxuICAgIHdlaWdodDogMS4wNSxcbiAgICBib2R5V2lkdGg6IDgyLFxuICAgIHN0YW5kSGVpZ2h0OiAyMDIsXG4gICAgYWNjZW50Q29sb3I6IDB4ZTg3YjJlLFxuICAgIGFjY2VudEhleDogJyNmMDg5MzYnLFxuICAgIG1vdmVzOiB7XG4gICAgICBoaXQ6IHtcbiAgICAgICAgaWQ6ICdoaXQnLFxuICAgICAgICBuYW1lOiAnQnJvb20gV2hhY2snLFxuICAgICAgICBzdGFydHVwOiAxMyxcbiAgICAgICAgYWN0aXZlOiA3LFxuICAgICAgICByZWNvdmVyeTogMjEsXG4gICAgICAgIGRhbWFnZTogODAsXG4gICAgICAgIGNoaXBEYW1hZ2U6IDE0LFxuICAgICAgICBrbm9ja2JhY2tYOiAyODAsXG4gICAgICAgIGtub2NrYmFja1k6IDAsXG4gICAgICAgIGhpdHN0dW46IDE5LFxuICAgICAgICBibG9ja3N0dW46IDEzLFxuICAgICAgICBoaXRzdG9wOiA2LFxuICAgICAgICBzdXBlckdhaW46IDM0LFxuICAgICAgICBzdXBlckNvc3Q6IDAsXG4gICAgICAgIG1vdmVWZWxYOiAyMjAsXG4gICAgICAgIGhpdGJveDogeyBvZmZzZXRYOiAxMDIsIG9mZnNldFk6IC0xMjQsIHc6IDEyOCwgaDogNjYgfSxcbiAgICAgICAgc2Z4OiAnd2hvb3NoX2Jyb29tJyxcbiAgICAgIH0sXG4gICAgICBraWNrOiB7XG4gICAgICAgIGlkOiAna2ljaycsXG4gICAgICAgIG5hbWU6ICdTbGlwcGVyIFB1bnQnLFxuICAgICAgICBzdGFydHVwOiAxMSxcbiAgICAgICAgYWN0aXZlOiA4LFxuICAgICAgICByZWNvdmVyeTogMTksXG4gICAgICAgIGRhbWFnZTogOTAsXG4gICAgICAgIGNoaXBEYW1hZ2U6IDE1LFxuICAgICAgICBrbm9ja2JhY2tYOiAzNTUsXG4gICAgICAgIGtub2NrYmFja1k6IC0xNzAsXG4gICAgICAgIGhpdHN0dW46IDIyLFxuICAgICAgICBibG9ja3N0dW46IDE0LFxuICAgICAgICBoaXRzdG9wOiA3LFxuICAgICAgICBzdXBlckdhaW46IDM4LFxuICAgICAgICBzdXBlckNvc3Q6IDAsXG4gICAgICAgIG1vdmVWZWxYOiAxNjUsXG4gICAgICAgIGhpdGJveDogeyBvZmZzZXRYOiA5NCwgb2Zmc2V0WTogLTk4LCB3OiAxMjAsIGg6IDc2IH0sXG4gICAgICAgIHNmeDogJ3dob29zaF9oZWF2eScsXG4gICAgICB9LFxuICAgICAgYWlyQXR0YWNrOiB7XG4gICAgICAgIGlkOiAnYWlyQXR0YWNrJyxcbiAgICAgICAgbmFtZTogJ0FlcmlhbCBCcm9vbSBCb25rJyxcbiAgICAgICAgc3RhcnR1cDogNyxcbiAgICAgICAgYWN0aXZlOiAxMixcbiAgICAgICAgcmVjb3Zlcnk6IDEwLFxuICAgICAgICBkYW1hZ2U6IDc0LFxuICAgICAgICBjaGlwRGFtYWdlOiAxMCxcbiAgICAgICAga25vY2tiYWNrWDogMjUwLFxuICAgICAgICBrbm9ja2JhY2tZOiA4NSxcbiAgICAgICAgaGl0c3R1bjogMTgsXG4gICAgICAgIGJsb2Nrc3R1bjogMTIsXG4gICAgICAgIGhpdHN0b3A6IDUsXG4gICAgICAgIHN1cGVyR2FpbjogMzAsXG4gICAgICAgIHN1cGVyQ29zdDogMCxcbiAgICAgICAgaGl0Ym94OiB7IG9mZnNldFg6IDgwLCBvZmZzZXRZOiAtODYsIHc6IDExMiwgaDogNzYgfSxcbiAgICAgICAgc2Z4OiAnd2hvb3NoX2Jyb29tJyxcbiAgICAgIH0sXG4gICAgICBzcGVjaWFsOiB7XG4gICAgICAgIGlkOiAnc3BlY2lhbCcsXG4gICAgICAgIG5hbWU6ICdDT09LRVIgVEFOVFJVTScsXG4gICAgICAgIHN0YXJ0dXA6IDI0LFxuICAgICAgICBhY3RpdmU6IDgsXG4gICAgICAgIHJlY292ZXJ5OiAyNCxcbiAgICAgICAgZGFtYWdlOiAyMDAsIC8vIDIwJSBvZiAxMDAwIG1heEhwXG4gICAgICAgIGNoaXBEYW1hZ2U6IDUwLCAvLyBxdWFydGVyIGRhbWFnZSBvbiBibG9ja1xuICAgICAgICBrbm9ja2JhY2tYOiAzODAsXG4gICAgICAgIGtub2NrYmFja1k6IC0xNTAsXG4gICAgICAgIGhpdHN0dW46IDYwLCAvLyAxIHNlY29uZCBzdHVuIVxuICAgICAgICBibG9ja3N0dW46IDE2LFxuICAgICAgICBoaXRzdG9wOiA5LFxuICAgICAgICBzdXBlckdhaW46IDAsXG4gICAgICAgIHN1cGVyQ29zdDogMTAwLFxuICAgICAgICBpbnZ1bG5GcmFtZXM6IDEyLFxuICAgICAgICBwcm9qZWN0aWxlOiAnY29va2VyJyxcbiAgICAgICAgc2Z4OiAnY29va2VyX3doaXN0bGUnLFxuICAgICAgfSxcbiAgICB9LFxuICB9LFxufTtcbiIsICJpbXBvcnQge1xuICBBZnRlcmltYWdlLFxuICBDb21iYXRFdmVudCxcbiAgRmlnaHRlckVudGl0eSxcbiAgRmlnaHRlcklkLFxuICBJbnB1dFN0YXRlLFxuICBNb3ZlRGVmLFxuICBNb3ZlSWQsXG4gIFByb2plY3RpbGVFbnRpdHksXG4gIFJlY3QsXG4gIFJvdW5kUGhhc2UsXG59IGZyb20gJy4uL3R5cGVzJztcbmltcG9ydCB7XG4gIEZJR0hURVJfU1BFQ1MsXG4gIEdSQVZJVFksXG4gIEdST1VORF9ZLFxuICBTVEFHRV9MRUZULFxuICBTVEFHRV9SSUdIVCxcbn0gZnJvbSAnLi4vZGF0YS9tb3Zlcyc7XG5cbmV4cG9ydCBmdW5jdGlvbiBlbXB0eUlucHV0KCk6IElucHV0U3RhdGUge1xuICByZXR1cm4ge1xuICAgIGxlZnQ6IGZhbHNlLFxuICAgIHJpZ2h0OiBmYWxzZSxcbiAgICB1cDogZmFsc2UsXG4gICAgYmxvY2s6IGZhbHNlLFxuICAgIGhpdDogZmFsc2UsXG4gICAga2ljazogZmFsc2UsXG4gICAgc3BlY2lhbDogZmFsc2UsXG4gIH07XG59XG5cbmZ1bmN0aW9uIHJlY3RzT3ZlcmxhcChhOiBSZWN0LCBiOiBSZWN0KTogYm9vbGVhbiB7XG4gIHJldHVybiBhLnggPCBiLnggKyBiLncgJiYgYS54ICsgYS53ID4gYi54ICYmIGEueSA8IGIueSArIGIuaCAmJiBhLnkgKyBhLmggPiBiLnk7XG59XG5cbmV4cG9ydCBjbGFzcyBDb21iYXRFbmdpbmUge1xuICBmaWdodGVyczogW0ZpZ2h0ZXJFbnRpdHksIEZpZ2h0ZXJFbnRpdHldO1xuICBwcm9qZWN0aWxlczogUHJvamVjdGlsZUVudGl0eVtdID0gW107XG4gIGFmdGVyaW1hZ2VzOiBBZnRlcmltYWdlW10gPSBbXTtcbiAgZXZlbnRzOiBDb21iYXRFdmVudFtdID0gW107XG5cbiAgcm91bmQgPSAxO1xuICByb3VuZFBoYXNlOiBSb3VuZFBoYXNlID0gJ2ludHJvJztcbiAgcGhhc2VUaW1lciA9IDEwNTtcbiAgcm91bmRUaW1lciA9IDYwLjA7XG4gIGhpdHN0b3BGcmFtZXMgPSAwO1xuICBzdXBlckZsYXNoRnJhbWVzID0gMDtcbiAgc3VwZXJGbGFzaE93bmVyOiAwIHwgMSB8IG51bGwgPSBudWxsO1xuICB3aW5uZXJJbmRleDogMCB8IDEgfCAtMSB8IG51bGwgPSBudWxsO1xuICBtYXRjaFdpbm5lcjogc3RyaW5nIHwgbnVsbCA9IG51bGw7XG4gIHNjb3JlID0gMDtcblxuICBwcml2YXRlIG5leHRQcm9qSWQgPSAxO1xuXG4gIGNvbnN0cnVjdG9yKCkge1xuICAgIHRoaXMuZmlnaHRlcnMgPSBbXG4gICAgICB0aGlzLmNyZWF0ZUZpZ2h0ZXIoMCwgJ3ByYWRoYW4nLCAzNjAsIDEpLFxuICAgICAgdGhpcy5jcmVhdGVGaWdodGVyKDEsICdiYW5yYWthcycsIDkyMCwgLTEpLFxuICAgIF07XG4gIH1cblxuICBwcml2YXRlIGNyZWF0ZUZpZ2h0ZXIoXG4gICAgaW5kZXg6IDAgfCAxLFxuICAgIGlkOiBGaWdodGVySWQsXG4gICAgeDogbnVtYmVyLFxuICAgIGZhY2luZzogMSB8IC0xXG4gICk6IEZpZ2h0ZXJFbnRpdHkge1xuICAgIGNvbnN0IHNwZWMgPSBGSUdIVEVSX1NQRUNTW2lkXTtcbiAgICByZXR1cm4ge1xuICAgICAgaW5kZXgsXG4gICAgICBpZCxcbiAgICAgIG5hbWU6IHNwZWMubmFtZSxcbiAgICAgIHgsXG4gICAgICB5OiBHUk9VTkRfWSxcbiAgICAgIHZ4OiAwLFxuICAgICAgdnk6IDAsXG4gICAgICBmYWNpbmcsXG4gICAgICBncm91bmRlZDogdHJ1ZSxcbiAgICAgIGhwOiBzcGVjLm1heEhwLFxuICAgICAgbWF4SHA6IHNwZWMubWF4SHAsXG4gICAgICBkaXNwbGF5SHA6IHNwZWMubWF4SHAsXG4gICAgICBzdXBlck1ldGVyOiAxMDAsXG4gICAgICBtYXhTdXBlcjogMTAwLFxuICAgICAgc3RhdGU6ICdpZGxlJyxcbiAgICAgIHN0YXRlRnJhbWU6IDAsXG4gICAgICBjdXJyZW50TW92ZTogbnVsbCxcbiAgICAgIG1vdmVIaXRDb25uZWN0ZWQ6IGZhbHNlLFxuICAgICAgc3R1bkZyYW1lczogMCxcbiAgICAgIGludnVsbkZyYW1lczogMCxcbiAgICAgIGNvbWJvQ291bnQ6IDAsXG4gICAgICBjb21ib1RpbWVyOiAwLFxuICAgICAgZmxhc2hGcmFtZXM6IDAsXG4gICAgICBhbmdyeVBvcnRyYWl0RnJhbWVzOiAwLFxuICAgICAgcm91bmRzV29uOiAwLFxuICAgICAgd2Fsa1NwZWVkOiBzcGVjLndhbGtTcGVlZCxcbiAgICAgIGp1bXBWZWw6IHNwZWMuanVtcFZlbCxcbiAgICAgIHdlaWdodDogc3BlYy53ZWlnaHQsXG4gICAgICBib2R5V2lkdGg6IHNwZWMuYm9keVdpZHRoLFxuICAgICAgc3RhbmRIZWlnaHQ6IHNwZWMuc3RhbmRIZWlnaHQsXG4gICAgICBwcmV2SW5wdXQ6IGVtcHR5SW5wdXQoKSxcbiAgICB9O1xuICB9XG5cbiAgcmVzZXRNYXRjaCgpOiB2b2lkIHtcbiAgICB0aGlzLnJvdW5kID0gMTtcbiAgICB0aGlzLm1hdGNoV2lubmVyID0gbnVsbDtcbiAgICB0aGlzLnNjb3JlID0gMDtcbiAgICB0aGlzLmZpZ2h0ZXJzWzBdLnJvdW5kc1dvbiA9IDA7XG4gICAgdGhpcy5maWdodGVyc1sxXS5yb3VuZHNXb24gPSAwO1xuICAgIHRoaXMuZmlnaHRlcnNbMF0uc3VwZXJNZXRlciA9IHRoaXMuZmlnaHRlcnNbMF0ubWF4U3VwZXI7XG4gICAgdGhpcy5maWdodGVyc1sxXS5zdXBlck1ldGVyID0gdGhpcy5maWdodGVyc1sxXS5tYXhTdXBlcjtcbiAgICB0aGlzLnN0YXJ0Um91bmQoMSk7XG4gIH1cblxuICByZXNldFRpdGxlRGVtbygpOiB2b2lkIHtcbiAgICB0aGlzLnJvdW5kID0gMTtcbiAgICB0aGlzLnJvdW5kUGhhc2UgPSAnZmlnaHRpbmcnO1xuICAgIHRoaXMucm91bmRUaW1lciA9IDYwO1xuICAgIHRoaXMuaGl0c3RvcEZyYW1lcyA9IDA7XG4gICAgdGhpcy5zdXBlckZsYXNoRnJhbWVzID0gMDtcbiAgICB0aGlzLnByb2plY3RpbGVzID0gW107XG4gICAgdGhpcy5hZnRlcmltYWdlcyA9IFtdO1xuICAgIHRoaXMuZXZlbnRzID0gW107XG4gICAgdGhpcy5yZXNldEZpZ2h0ZXJGb3JSb3VuZCh0aGlzLmZpZ2h0ZXJzWzBdLCA0MDAsIDEpO1xuICAgIHRoaXMucmVzZXRGaWdodGVyRm9yUm91bmQodGhpcy5maWdodGVyc1sxXSwgODgwLCAtMSk7XG4gIH1cblxuICBzdGFydFJvdW5kKHJvdW5kTnVtOiBudW1iZXIpOiB2b2lkIHtcbiAgICB0aGlzLnJvdW5kID0gcm91bmROdW07XG4gICAgdGhpcy5yb3VuZFBoYXNlID0gJ2ludHJvJztcbiAgICB0aGlzLnBoYXNlVGltZXIgPSAxMDU7XG4gICAgdGhpcy5yb3VuZFRpbWVyID0gNjAuMDtcbiAgICB0aGlzLmhpdHN0b3BGcmFtZXMgPSAwO1xuICAgIHRoaXMuc3VwZXJGbGFzaEZyYW1lcyA9IDA7XG4gICAgdGhpcy5zdXBlckZsYXNoT3duZXIgPSBudWxsO1xuICAgIHRoaXMud2lubmVySW5kZXggPSBudWxsO1xuICAgIHRoaXMucHJvamVjdGlsZXMgPSBbXTtcbiAgICB0aGlzLmFmdGVyaW1hZ2VzID0gW107XG4gICAgdGhpcy5yZXNldEZpZ2h0ZXJGb3JSb3VuZCh0aGlzLmZpZ2h0ZXJzWzBdLCAzNjAsIDEpO1xuICAgIHRoaXMucmVzZXRGaWdodGVyRm9yUm91bmQodGhpcy5maWdodGVyc1sxXSwgOTIwLCAtMSk7XG4gICAgdGhpcy5ldmVudHMucHVzaCh7IHR5cGU6ICdyb3VuZF9zdGFydCcsIGxhYmVsOiBgUk9VTkQgJHtyb3VuZE51bX1gLCBzZng6ICdiZWxsJyB9KTtcbiAgfVxuXG4gIHByaXZhdGUgcmVzZXRGaWdodGVyRm9yUm91bmQoZjogRmlnaHRlckVudGl0eSwgeDogbnVtYmVyLCBmYWNpbmc6IDEgfCAtMSk6IHZvaWQge1xuICAgIGYueCA9IHg7XG4gICAgZi55ID0gR1JPVU5EX1k7XG4gICAgZi52eCA9IDA7XG4gICAgZi52eSA9IDA7XG4gICAgZi5mYWNpbmcgPSBmYWNpbmc7XG4gICAgZi5ncm91bmRlZCA9IHRydWU7XG4gICAgZi5ocCA9IGYubWF4SHA7XG4gICAgZi5kaXNwbGF5SHAgPSBmLm1heEhwO1xuICAgIGYuc3VwZXJNZXRlciA9IGYubWF4U3VwZXI7XG4gICAgZi5zdGF0ZSA9ICdpZGxlJztcbiAgICBmLnN0YXRlRnJhbWUgPSAwO1xuICAgIGYuY3VycmVudE1vdmUgPSBudWxsO1xuICAgIGYubW92ZUhpdENvbm5lY3RlZCA9IGZhbHNlO1xuICAgIGYuc3R1bkZyYW1lcyA9IDA7XG4gICAgZi5pbnZ1bG5GcmFtZXMgPSAwO1xuICAgIGYuY29tYm9Db3VudCA9IDA7XG4gICAgZi5jb21ib1RpbWVyID0gMDtcbiAgICBmLmZsYXNoRnJhbWVzID0gMDtcbiAgICBmLmFuZ3J5UG9ydHJhaXRGcmFtZXMgPSAwO1xuICAgIGYucHJldklucHV0ID0gZW1wdHlJbnB1dCgpO1xuICB9XG5cbiAgZ2V0TW92ZURlZihmOiBGaWdodGVyRW50aXR5LCBtb3ZlSWQ6IE1vdmVJZCk6IE1vdmVEZWYge1xuICAgIHJldHVybiBGSUdIVEVSX1NQRUNTW2YuaWRdLm1vdmVzW21vdmVJZF07XG4gIH1cblxuICBnZXRQdXNoYm94KGY6IEZpZ2h0ZXJFbnRpdHkpOiBSZWN0IHtcbiAgICBjb25zdCB3ID0gZi5ib2R5V2lkdGggKiAwLjc4O1xuICAgIGNvbnN0IGggPSBmLnN0YW5kSGVpZ2h0ICogMC44NTtcbiAgICByZXR1cm4geyB4OiBmLnggLSB3IC8gMiwgeTogZi55IC0gaCwgdywgaCB9O1xuICB9XG5cbiAgZ2V0SHVydGJveChmOiBGaWdodGVyRW50aXR5KTogUmVjdCB7XG4gICAgaWYgKGYuc3RhdGUgPT09ICdrbm9ja2Rvd24nIHx8IGYuc3RhdGUgPT09ICdkZWZlYXQnKSB7XG4gICAgICByZXR1cm4geyB4OiBmLnggLSA2OCwgeTogZi55IC0gNDYsIHc6IDEzNiwgaDogNDYgfTtcbiAgICB9XG4gICAgY29uc3QgdyA9IGYuYm9keVdpZHRoO1xuICAgIGNvbnN0IGggPSBmLnN0YW5kSGVpZ2h0O1xuICAgIHJldHVybiB7XG4gICAgICB4OiBmLnggLSB3IC8gMixcbiAgICAgIHk6IGYueSAtIGgsXG4gICAgICB3LFxuICAgICAgaCxcbiAgICB9O1xuICB9XG5cbiAgZ2V0QWN0aXZlSGl0Ym94KGY6IEZpZ2h0ZXJFbnRpdHkpOiBSZWN0IHwgbnVsbCB7XG4gICAgaWYgKGYuc3RhdGUgIT09ICdhdHRhY2snIHx8ICFmLmN1cnJlbnRNb3ZlKSByZXR1cm4gbnVsbDtcbiAgICBjb25zdCBtb3ZlID0gdGhpcy5nZXRNb3ZlRGVmKGYsIGYuY3VycmVudE1vdmUpO1xuICAgIGlmICghbW92ZS5oaXRib3gpIHJldHVybiBudWxsO1xuICAgIGlmIChmLnN0YXRlRnJhbWUgPCBtb3ZlLnN0YXJ0dXAgfHwgZi5zdGF0ZUZyYW1lID49IG1vdmUuc3RhcnR1cCArIG1vdmUuYWN0aXZlKSB7XG4gICAgICByZXR1cm4gbnVsbDtcbiAgICB9XG4gICAgY29uc3QgaGIgPSBtb3ZlLmhpdGJveDtcbiAgICBjb25zdCBjeCA9IGYueCArIGhiLm9mZnNldFggKiBmLmZhY2luZztcbiAgICByZXR1cm4ge1xuICAgICAgeDogY3ggLSBoYi53IC8gMixcbiAgICAgIHk6IGYueSArIGhiLm9mZnNldFkgLSBoYi5oIC8gMixcbiAgICAgIHc6IGhiLncsXG4gICAgICBoOiBoYi5oLFxuICAgIH07XG4gIH1cblxuICBnZXRQcm9qZWN0aWxlQm94KHA6IFByb2plY3RpbGVFbnRpdHkpOiBSZWN0IHtcbiAgICByZXR1cm4ge1xuICAgICAgeDogcC54IC0gcC53IC8gMixcbiAgICAgIHk6IHAueSAtIHAuaCAvIDIsXG4gICAgICB3OiBwLncsXG4gICAgICBoOiBwLmgsXG4gICAgfTtcbiAgfVxuXG4gIC8qKiBBZHZhbmNlIG9uZSBkZXRlcm1pbmlzdGljIDEvNjBzIHNpbXVsYXRpb24gdGljay4gKi9cbiAgc3RlcChpbnB1dHM6IFtJbnB1dFN0YXRlLCBJbnB1dFN0YXRlXSk6IENvbWJhdEV2ZW50W10ge1xuICAgIHRoaXMuZXZlbnRzID0gW107XG4gICAgY29uc3QgZHQgPSAxIC8gNjA7XG5cbiAgICBmb3IgKGxldCBpID0gdGhpcy5hZnRlcmltYWdlcy5sZW5ndGggLSAxOyBpID49IDA7IGktLSkge1xuICAgICAgdGhpcy5hZnRlcmltYWdlc1tpXS5hbHBoYSAtPSAwLjA3O1xuICAgICAgaWYgKHRoaXMuYWZ0ZXJpbWFnZXNbaV0uYWxwaGEgPD0gMCkgdGhpcy5hZnRlcmltYWdlcy5zcGxpY2UoaSwgMSk7XG4gICAgfVxuXG4gICAgZm9yIChjb25zdCBmIG9mIHRoaXMuZmlnaHRlcnMpIHtcbiAgICAgIGlmIChmLmRpc3BsYXlIcCA+IGYuaHApIHtcbiAgICAgICAgZi5kaXNwbGF5SHAgPSBNYXRoLm1heChmLmhwLCBmLmRpc3BsYXlIcCAtIDYuNSk7XG4gICAgICB9IGVsc2Uge1xuICAgICAgICBmLmRpc3BsYXlIcCA9IGYuaHA7XG4gICAgICB9XG4gICAgICBpZiAoZi5mbGFzaEZyYW1lcyA+IDApIGYuZmxhc2hGcmFtZXMtLTtcbiAgICAgIGlmIChmLmFuZ3J5UG9ydHJhaXRGcmFtZXMgPiAwKSBmLmFuZ3J5UG9ydHJhaXRGcmFtZXMtLTtcbiAgICB9XG5cbiAgICBpZiAodGhpcy5zdXBlckZsYXNoRnJhbWVzID4gMCkge1xuICAgICAgdGhpcy5zdXBlckZsYXNoRnJhbWVzLS07XG4gICAgICByZXR1cm4gdGhpcy5ldmVudHM7XG4gICAgfVxuXG4gICAgaWYgKHRoaXMuaGl0c3RvcEZyYW1lcyA+IDApIHtcbiAgICAgIHRoaXMuaGl0c3RvcEZyYW1lcy0tO1xuICAgICAgcmV0dXJuIHRoaXMuZXZlbnRzO1xuICAgIH1cblxuICAgIGlmICh0aGlzLnJvdW5kUGhhc2UgPT09ICdpbnRybycpIHtcbiAgICAgIHRoaXMucGhhc2VUaW1lci0tO1xuICAgICAgaWYgKHRoaXMucGhhc2VUaW1lciA9PT0gMzIpIHtcbiAgICAgICAgdGhpcy5ldmVudHMucHVzaCh7IHR5cGU6ICdmaWdodF9nbycsIGxhYmVsOiAnRklHSFQhJywgc2Z4OiAnYmVsbCcgfSk7XG4gICAgICB9XG4gICAgICBpZiAodGhpcy5waGFzZVRpbWVyIDw9IDApIHtcbiAgICAgICAgdGhpcy5yb3VuZFBoYXNlID0gJ2ZpZ2h0aW5nJztcbiAgICAgIH1cbiAgICAgIHRoaXMudXBkYXRlRmlnaHRlcklkbGVPbmx5KHRoaXMuZmlnaHRlcnNbMF0pO1xuICAgICAgdGhpcy51cGRhdGVGaWdodGVySWRsZU9ubHkodGhpcy5maWdodGVyc1sxXSk7XG4gICAgICByZXR1cm4gdGhpcy5ldmVudHM7XG4gICAgfVxuXG4gICAgaWYgKHRoaXMucm91bmRQaGFzZSA9PT0gJ2tvJykge1xuICAgICAgdGhpcy5waGFzZVRpbWVyLS07XG4gICAgICBpZiAodGhpcy5waGFzZVRpbWVyICUgMiA9PT0gMCkge1xuICAgICAgICB0aGlzLmludGVncmF0ZVBoeXNpY3ModGhpcy5maWdodGVyc1swXSwgZHQpO1xuICAgICAgICB0aGlzLmludGVncmF0ZVBoeXNpY3ModGhpcy5maWdodGVyc1sxXSwgZHQpO1xuICAgICAgfVxuICAgICAgaWYgKHRoaXMucGhhc2VUaW1lciA8PSAwKSB7XG4gICAgICAgIHRoaXMuZmluaXNoUm91bmQoKTtcbiAgICAgIH1cbiAgICAgIHJldHVybiB0aGlzLmV2ZW50cztcbiAgICB9XG5cbiAgICBpZiAodGhpcy5yb3VuZFBoYXNlID09PSAncm91bmRfb3ZlcicpIHtcbiAgICAgIHRoaXMucGhhc2VUaW1lci0tO1xuICAgICAgdGhpcy51cGRhdGVGaWdodGVySWRsZU9ubHkodGhpcy5maWdodGVyc1swXSk7XG4gICAgICB0aGlzLnVwZGF0ZUZpZ2h0ZXJJZGxlT25seSh0aGlzLmZpZ2h0ZXJzWzFdKTtcbiAgICAgIGlmICh0aGlzLnBoYXNlVGltZXIgPD0gMCkge1xuICAgICAgICB0aGlzLnN0YXJ0Um91bmQodGhpcy5yb3VuZCArIDEpO1xuICAgICAgfVxuICAgICAgcmV0dXJuIHRoaXMuZXZlbnRzO1xuICAgIH1cblxuICAgIGlmICh0aGlzLnJvdW5kUGhhc2UgPT09ICdtYXRjaF9vdmVyJykge1xuICAgICAgdGhpcy51cGRhdGVGaWdodGVySWRsZU9ubHkodGhpcy5maWdodGVyc1swXSk7XG4gICAgICB0aGlzLnVwZGF0ZUZpZ2h0ZXJJZGxlT25seSh0aGlzLmZpZ2h0ZXJzWzFdKTtcbiAgICAgIHJldHVybiB0aGlzLmV2ZW50cztcbiAgICB9XG5cbiAgICAvLyBBY3RpdmUgZmlnaHRpbmcgcGhhc2VcbiAgICB0aGlzLnJvdW5kVGltZXIgPSBNYXRoLm1heCgwLCB0aGlzLnJvdW5kVGltZXIgLSBkdCk7XG4gICAgaWYgKHRoaXMucm91bmRUaW1lciA8PSAwKSB7XG4gICAgICB0aGlzLnRyaWdnZXJUaW1lT3ZlcigpO1xuICAgICAgcmV0dXJuIHRoaXMuZXZlbnRzO1xuICAgIH1cblxuICAgIC8vIEZhc3QgcGFzc2l2ZSBTVVBFUiBiYXIgcmVmaWxsICh+NnMgZnVsbCBjb29sZG93biwgZXZlbiBmYXN0ZXIgd2l0aCBoaXRzL2Jsb2NrcylcbiAgICBjb25zdCBwYXNzaXZlU3VwZXJQZXJUaWNrID0gMTYgKiBkdDtcbiAgICBmb3IgKGNvbnN0IGYgb2YgdGhpcy5maWdodGVycykge1xuICAgICAgaWYgKGYuc3VwZXJNZXRlciA8IGYubWF4U3VwZXIpIHtcbiAgICAgICAgZi5zdXBlck1ldGVyID0gTWF0aC5taW4oZi5tYXhTdXBlciwgZi5zdXBlck1ldGVyICsgcGFzc2l2ZVN1cGVyUGVyVGljayk7XG4gICAgICB9XG4gICAgfVxuXG4gICAgdGhpcy51cGRhdGVGaWdodGVyKHRoaXMuZmlnaHRlcnNbMF0sIHRoaXMuZmlnaHRlcnNbMV0sIGlucHV0c1swXSwgZHQpO1xuICAgIHRoaXMudXBkYXRlRmlnaHRlcih0aGlzLmZpZ2h0ZXJzWzFdLCB0aGlzLmZpZ2h0ZXJzWzBdLCBpbnB1dHNbMV0sIGR0KTtcblxuICAgIHRoaXMucmVzb2x2ZVB1c2hib3hlcygpO1xuICAgIHRoaXMudXBkYXRlRmFjaW5nKCk7XG4gICAgdGhpcy51cGRhdGVQcm9qZWN0aWxlcyhkdCk7XG5cbiAgICB0aGlzLmNoZWNrTWVsZWVIaXQodGhpcy5maWdodGVyc1swXSwgdGhpcy5maWdodGVyc1sxXSwgaW5wdXRzWzFdKTtcbiAgICB0aGlzLmNoZWNrTWVsZWVIaXQodGhpcy5maWdodGVyc1sxXSwgdGhpcy5maWdodGVyc1swXSwgaW5wdXRzWzBdKTtcbiAgICB0aGlzLmNoZWNrUHJvamVjdGlsZUhpdHMoaW5wdXRzKTtcblxuICAgIHRoaXMuZmlnaHRlcnNbMF0ucHJldklucHV0ID0geyAuLi5pbnB1dHNbMF0gfTtcbiAgICB0aGlzLmZpZ2h0ZXJzWzFdLnByZXZJbnB1dCA9IHsgLi4uaW5wdXRzWzFdIH07XG5cbiAgICBpZiAodGhpcy5maWdodGVyc1swXS5ocCA8PSAwIHx8IHRoaXMuZmlnaHRlcnNbMV0uaHAgPD0gMCkge1xuICAgICAgdGhpcy50cmlnZ2VyS08oKTtcbiAgICB9XG5cbiAgICByZXR1cm4gdGhpcy5ldmVudHM7XG4gIH1cblxuICBwcml2YXRlIHVwZGF0ZUZpZ2h0ZXJJZGxlT25seShmOiBGaWdodGVyRW50aXR5KTogdm9pZCB7XG4gICAgZi5zdGF0ZUZyYW1lKys7XG4gICAgdGhpcy5pbnRlZ3JhdGVQaHlzaWNzKGYsIDEgLyA2MCk7XG4gIH1cblxuICBwcml2YXRlIHVwZGF0ZUZhY2luZygpOiB2b2lkIHtcbiAgICBjb25zdCBmMCA9IHRoaXMuZmlnaHRlcnNbMF07XG4gICAgY29uc3QgZjEgPSB0aGlzLmZpZ2h0ZXJzWzFdO1xuICAgIGNvbnN0IGNhblR1cm4gPSAoZjogRmlnaHRlckVudGl0eSkgPT5cbiAgICAgIGYuZ3JvdW5kZWQgJiZcbiAgICAgIChmLnN0YXRlID09PSAnaWRsZScgfHwgZi5zdGF0ZSA9PT0gJ3dhbGsnIHx8IGYuc3RhdGUgPT09ICdibG9jaycpO1xuXG4gICAgaWYgKE1hdGguYWJzKGYwLnggLSBmMS54KSA+IDgpIHtcbiAgICAgIGlmIChjYW5UdXJuKGYwKSkgZjAuZmFjaW5nID0gZjEueCA+PSBmMC54ID8gMSA6IC0xO1xuICAgICAgaWYgKGNhblR1cm4oZjEpKSBmMS5mYWNpbmcgPSBmMC54ID49IGYxLnggPyAxIDogLTE7XG4gICAgfVxuICB9XG5cbiAgcHJpdmF0ZSBpc1ByZXNzZWQoY3VyOiBJbnB1dFN0YXRlLCBwcmV2OiBJbnB1dFN0YXRlLCBrZXk6IGtleW9mIElucHV0U3RhdGUpOiBib29sZWFuIHtcbiAgICByZXR1cm4gY3VyW2tleV0gJiYgIXByZXZba2V5XTtcbiAgfVxuXG4gIHByaXZhdGUgaXNIb2xkaW5nQmFjayhmOiBGaWdodGVyRW50aXR5LCBpbnA6IElucHV0U3RhdGUpOiBib29sZWFuIHtcbiAgICByZXR1cm4gKGYuZmFjaW5nID09PSAxICYmIGlucC5sZWZ0KSB8fCAoZi5mYWNpbmcgPT09IC0xICYmIGlucC5yaWdodCk7XG4gIH1cblxuICBwcml2YXRlIHVwZGF0ZUZpZ2h0ZXIoXG4gICAgZjogRmlnaHRlckVudGl0eSxcbiAgICBvcHA6IEZpZ2h0ZXJFbnRpdHksXG4gICAgaW5wOiBJbnB1dFN0YXRlLFxuICAgIGR0OiBudW1iZXJcbiAgKTogdm9pZCB7XG4gICAgZi5zdGF0ZUZyYW1lKys7XG4gICAgaWYgKGYuaW52dWxuRnJhbWVzID4gMCkgZi5pbnZ1bG5GcmFtZXMtLTtcbiAgICBpZiAoZi5jb21ib1RpbWVyID4gMCkge1xuICAgICAgZi5jb21ib1RpbWVyLS07XG4gICAgICBpZiAoZi5jb21ib1RpbWVyID09PSAwKSBmLmNvbWJvQ291bnQgPSAwO1xuICAgIH1cblxuICAgIC8vIFN0dW5uZWQgLyBoaXRzdHVuIC8gYmxvY2tzdHVuXG4gICAgaWYgKGYuc3RhdGUgPT09ICdoaXRzdHVuJyB8fCBmLnN0YXRlID09PSAnYmxvY2tzdHVuJyB8fCBmLnN0YXRlID09PSAnc3R1bm5lZCcpIHtcbiAgICAgIGYuc3R1bkZyYW1lcy0tO1xuICAgICAgaWYgKGYuZ3JvdW5kZWQpIGYudnggKj0gMC44NDtcbiAgICAgIHRoaXMuaW50ZWdyYXRlUGh5c2ljcyhmLCBkdCk7XG4gICAgICBpZiAoZi5zdHVuRnJhbWVzIDw9IDApIHtcbiAgICAgICAgZi5zdGF0ZSA9IGYuZ3JvdW5kZWQgPyAnaWRsZScgOiAnanVtcCc7XG4gICAgICAgIGYuc3RhdGVGcmFtZSA9IDA7XG4gICAgICB9XG4gICAgICByZXR1cm47XG4gICAgfVxuXG4gICAgaWYgKGYuc3RhdGUgPT09ICdrbm9ja2Rvd24nKSB7XG4gICAgICBpZiAoZi5ncm91bmRlZCkgZi52eCAqPSAwLjgyO1xuICAgICAgdGhpcy5pbnRlZ3JhdGVQaHlzaWNzKGYsIGR0KTtcbiAgICAgIGlmIChmLmdyb3VuZGVkICYmIGYuc3RhdGVGcmFtZSA+IDM4KSB7XG4gICAgICAgIGYuc3RhdGUgPSAnd2FrZXVwJztcbiAgICAgICAgZi5zdGF0ZUZyYW1lID0gMDtcbiAgICAgICAgZi5pbnZ1bG5GcmFtZXMgPSAxNjtcbiAgICAgIH1cbiAgICAgIHJldHVybjtcbiAgICB9XG5cbiAgICBpZiAoZi5zdGF0ZSA9PT0gJ3dha2V1cCcpIHtcbiAgICAgIGYudnggKj0gMC43NTtcbiAgICAgIHRoaXMuaW50ZWdyYXRlUGh5c2ljcyhmLCBkdCk7XG4gICAgICBpZiAoZi5zdGF0ZUZyYW1lID49IDE2KSB7XG4gICAgICAgIGYuc3RhdGUgPSAnaWRsZSc7XG4gICAgICAgIGYuc3RhdGVGcmFtZSA9IDA7XG4gICAgICB9XG4gICAgICByZXR1cm47XG4gICAgfVxuXG4gICAgLy8gQWN0aXZlIGF0dGFja1xuICAgIGlmIChmLnN0YXRlID09PSAnYXR0YWNrJyAmJiBmLmN1cnJlbnRNb3ZlKSB7XG4gICAgICBjb25zdCBtb3ZlID0gdGhpcy5nZXRNb3ZlRGVmKGYsIGYuY3VycmVudE1vdmUpO1xuICAgICAgY29uc3QgdG90YWxGcmFtZXMgPSBtb3ZlLnN0YXJ0dXAgKyBtb3ZlLmFjdGl2ZSArIG1vdmUucmVjb3Zlcnk7XG5cbiAgICAgIC8vIEZvcndhcmQgbHVuZ2UgZHVyaW5nIGFjdGl2ZSBmcmFtZXNcbiAgICAgIGlmIChcbiAgICAgICAgbW92ZS5tb3ZlVmVsWCAmJlxuICAgICAgICBmLnN0YXRlRnJhbWUgPj0gbW92ZS5zdGFydHVwICYmXG4gICAgICAgIGYuc3RhdGVGcmFtZSA8IG1vdmUuc3RhcnR1cCArIG1vdmUuYWN0aXZlXG4gICAgICApIHtcbiAgICAgICAgZi52eCA9IG1vdmUubW92ZVZlbFggKiBmLmZhY2luZztcbiAgICAgIH0gZWxzZSBpZiAoZi5ncm91bmRlZCkge1xuICAgICAgICBmLnZ4ICo9IDAuODtcbiAgICAgIH1cblxuICAgICAgLy8gU3Bhd24gcHJvamVjdGlsZSB3aGVuIHN0YXJ0dXAgZmluaXNoZXNcbiAgICAgIGlmIChmLnN0YXRlRnJhbWUgPT09IG1vdmUuc3RhcnR1cCkge1xuICAgICAgICBpZiAobW92ZS5wcm9qZWN0aWxlKSB7XG4gICAgICAgICAgdGhpcy5zcGF3blByb2plY3RpbGUoZiwgbW92ZSk7XG4gICAgICAgIH1cbiAgICAgIH1cblxuICAgICAgLy8gU3R1bWJsZSBjbHVtc2lseSBmb3J3YXJkIGFmdGVyIG1pc3NpbmcgYSBtZWxlZSBzd2luZyFcbiAgICAgIGlmIChcbiAgICAgICAgZi5zdGF0ZUZyYW1lID09PSBtb3ZlLnN0YXJ0dXAgKyBtb3ZlLmFjdGl2ZSAmJlxuICAgICAgICAhZi5tb3ZlSGl0Q29ubmVjdGVkICYmXG4gICAgICAgIChmLmN1cnJlbnRNb3ZlID09PSAnaGl0JyB8fCBmLmN1cnJlbnRNb3ZlID09PSAna2ljaycpICYmXG4gICAgICAgIGYuZ3JvdW5kZWRcbiAgICAgICkge1xuICAgICAgICBmLnZ4ID0gMTg1ICogZi5mYWNpbmc7XG4gICAgICAgIHRoaXMuZXZlbnRzLnB1c2goe1xuICAgICAgICAgIHR5cGU6ICdzdHVtYmxlJyxcbiAgICAgICAgICB4OiBmLngsXG4gICAgICAgICAgeTogR1JPVU5EX1ksXG4gICAgICAgICAgc2Z4OiAnc3R1bWJsZScsXG4gICAgICAgIH0pO1xuICAgICAgfVxuXG4gICAgICB0aGlzLmludGVncmF0ZVBoeXNpY3MoZiwgZHQpO1xuXG4gICAgICAvLyBMYW5kaW5nIGNhbmNlbHMgYWlyIGF0dGFjayBjbGVhbmx5XG4gICAgICBpZiAoZi5jdXJyZW50TW92ZSA9PT0gJ2FpckF0dGFjaycgJiYgZi5ncm91bmRlZCkge1xuICAgICAgICBmLnN0YXRlID0gJ2lkbGUnO1xuICAgICAgICBmLmN1cnJlbnRNb3ZlID0gbnVsbDtcbiAgICAgICAgZi5zdGF0ZUZyYW1lID0gMDtcbiAgICAgICAgZi52eCAqPSAwLjQ7XG4gICAgICAgIHJldHVybjtcbiAgICAgIH1cblxuICAgICAgaWYgKGYuc3RhdGVGcmFtZSA+PSB0b3RhbEZyYW1lcykge1xuICAgICAgICBmLnN0YXRlID0gZi5ncm91bmRlZCA/ICdpZGxlJyA6ICdqdW1wJztcbiAgICAgICAgZi5jdXJyZW50TW92ZSA9IG51bGw7XG4gICAgICAgIGYuc3RhdGVGcmFtZSA9IDA7XG4gICAgICB9XG4gICAgICByZXR1cm47XG4gICAgfVxuXG4gICAgLy8gQ2hlY2sgYXR0YWNrIHRyaWdnZXJzIChlZGdlLXRyaWdnZXJlZClcbiAgICBjb25zdCB0cmlnZ2VyZWRNb3ZlID0gdGhpcy5jaGVja01vdmVUcmlnZ2VyKGYsIGlucCk7XG4gICAgaWYgKHRyaWdnZXJlZE1vdmUpIHtcbiAgICAgIHRoaXMuc3RhcnRNb3ZlKGYsIHRyaWdnZXJlZE1vdmUpO1xuICAgICAgdGhpcy5pbnRlZ3JhdGVQaHlzaWNzKGYsIGR0KTtcbiAgICAgIHJldHVybjtcbiAgICB9XG5cbiAgICAvLyBBaXJib3JuZSBtb3ZlbWVudFxuICAgIGlmICghZi5ncm91bmRlZCkge1xuICAgICAgdGhpcy5pbnRlZ3JhdGVQaHlzaWNzKGYsIGR0KTtcbiAgICAgIHJldHVybjtcbiAgICB9XG5cbiAgICAvLyBFeHBsaWNpdCBibG9jayBrZXkgKFMgZm9yIFAxLCBEb3duIGZvciBQMilcbiAgICBpZiAoaW5wLmJsb2NrKSB7XG4gICAgICBmLnN0YXRlID0gJ2Jsb2NrJztcbiAgICAgIGYudnggKj0gMC43O1xuICAgICAgdGhpcy5pbnRlZ3JhdGVQaHlzaWNzKGYsIGR0KTtcbiAgICAgIHJldHVybjtcbiAgICB9XG5cbiAgICAvLyBKdW1wIChXIGZvciBQMSwgVXAgZm9yIFAyKVxuICAgIGlmIChpbnAudXApIHtcbiAgICAgIGYuZ3JvdW5kZWQgPSBmYWxzZTtcbiAgICAgIGYudnkgPSBmLmp1bXBWZWw7XG4gICAgICBpZiAoaW5wLmxlZnQgJiYgIWlucC5yaWdodCkgZi52eCA9IC1mLndhbGtTcGVlZCAqIDAuOTU7XG4gICAgICBlbHNlIGlmIChpbnAucmlnaHQgJiYgIWlucC5sZWZ0KSBmLnZ4ID0gZi53YWxrU3BlZWQgKiAwLjk1O1xuICAgICAgZWxzZSBmLnZ4ID0gMDtcbiAgICAgIGYuc3RhdGUgPSAnanVtcCc7XG4gICAgICBmLnN0YXRlRnJhbWUgPSAwO1xuICAgICAgdGhpcy5ldmVudHMucHVzaCh7IHR5cGU6ICdqdW1wJywgeDogZi54LCB5OiBHUk9VTkRfWSwgc2Z4OiAnanVtcCcgfSk7XG4gICAgICB0aGlzLmludGVncmF0ZVBoeXNpY3MoZiwgZHQpO1xuICAgICAgcmV0dXJuO1xuICAgIH1cblxuICAgIC8vIFdhbGsgbGVmdCAvIHJpZ2h0IChvciBndWFyZCBpZiBob2xkaW5nIGJhY2sgYWdhaW5zdCBhY3RpdmUgdGhyZWF0KVxuICAgIGNvbnN0IGRpciA9IChpbnAucmlnaHQgPyAxIDogMCkgLSAoaW5wLmxlZnQgPyAxIDogMCk7XG4gICAgaWYgKGRpciAhPT0gMCkge1xuICAgICAgY29uc3Qgb3BwVGhyZWF0ID1cbiAgICAgICAgKG9wcC5zdGF0ZSA9PT0gJ2F0dGFjaycgJiYgTWF0aC5hYnMob3BwLnggLSBmLngpIDwgMzIwKSB8fFxuICAgICAgICB0aGlzLnByb2plY3RpbGVzLnNvbWUoKHApID0+IHAub3duZXJJbmRleCAhPT0gZi5pbmRleCk7XG4gICAgICBpZiAodGhpcy5pc0hvbGRpbmdCYWNrKGYsIGlucCkgJiYgb3BwVGhyZWF0KSB7XG4gICAgICAgIGYuc3RhdGUgPSAnYmxvY2snO1xuICAgICAgICBmLnZ4ID0gZGlyICogZi53YWxrU3BlZWQgKiAwLjI1O1xuICAgICAgfSBlbHNlIHtcbiAgICAgICAgZi5zdGF0ZSA9ICd3YWxrJztcbiAgICAgICAgLy8gU21vb3RoIG5vcm1hbCB3YWxrIHdpdGggYSBzbGlnaHQgamF1bnR5IGNvbWljIGNhZGVuY2VcbiAgICAgICAgY29uc3Qgd29iYmxlID0gMC45MyArIDAuMTQgKiBNYXRoLmFicyhNYXRoLnNpbihmLnN0YXRlRnJhbWUgKiAwLjIyKSk7XG4gICAgICAgIGYudnggPSBkaXIgKiBmLndhbGtTcGVlZCAqIHdvYmJsZSAqIChkaXIgPT09IGYuZmFjaW5nID8gMS4wIDogMC44NCk7XG4gICAgICAgIGlmIChmLnN0YXRlRnJhbWUgJSAxNiA9PT0gMCkge1xuICAgICAgICAgIHRoaXMuZXZlbnRzLnB1c2goeyB0eXBlOiAnd2Fsa19kdXN0JywgeDogZi54IC0gZGlyICogMTgsIHk6IEdST1VORF9ZIH0pO1xuICAgICAgICB9XG4gICAgICB9XG4gICAgfSBlbHNlIHtcbiAgICAgIGYuc3RhdGUgPSAnaWRsZSc7XG4gICAgICBmLnZ4ICo9IDAuNjU7XG4gICAgICBpZiAoTWF0aC5hYnMoZi52eCkgPCA4KSBmLnZ4ID0gMDtcbiAgICB9XG5cbiAgICB0aGlzLmludGVncmF0ZVBoeXNpY3MoZiwgZHQpO1xuICB9XG5cbiAgcHJpdmF0ZSBjaGVja01vdmVUcmlnZ2VyKGY6IEZpZ2h0ZXJFbnRpdHksIGlucDogSW5wdXRTdGF0ZSk6IE1vdmVJZCB8IG51bGwge1xuICAgIGNvbnN0IHByZXYgPSBmLnByZXZJbnB1dDtcblxuICAgIC8vIFNwZWNpYWwgKE9OTFkgd2hlbiBTVVBFUiBiYXIgaXMgZnVsbCwgZ3JvdW5kZWQpXG4gICAgaWYgKGYuZ3JvdW5kZWQgJiYgdGhpcy5pc1ByZXNzZWQoaW5wLCBwcmV2LCAnc3BlY2lhbCcpICYmIGYuc3VwZXJNZXRlciA+PSBmLm1heFN1cGVyKSB7XG4gICAgICByZXR1cm4gJ3NwZWNpYWwnO1xuICAgIH1cblxuICAgIC8vIEFpciBhdHRhY2tcbiAgICBpZiAoIWYuZ3JvdW5kZWQpIHtcbiAgICAgIGlmICh0aGlzLmlzUHJlc3NlZChpbnAsIHByZXYsICdoaXQnKSB8fCB0aGlzLmlzUHJlc3NlZChpbnAsIHByZXYsICdraWNrJykpIHtcbiAgICAgICAgcmV0dXJuICdhaXJBdHRhY2snO1xuICAgICAgfVxuICAgICAgcmV0dXJuIG51bGw7XG4gICAgfVxuXG4gICAgLy8gR3JvdW5kZWQgbm9ybWFsc1xuICAgIGlmICh0aGlzLmlzUHJlc3NlZChpbnAsIHByZXYsICdraWNrJykpIHJldHVybiAna2ljayc7XG4gICAgaWYgKHRoaXMuaXNQcmVzc2VkKGlucCwgcHJldiwgJ2hpdCcpKSByZXR1cm4gJ2hpdCc7XG5cbiAgICByZXR1cm4gbnVsbDtcbiAgfVxuXG4gIHByaXZhdGUgc3RhcnRNb3ZlKGY6IEZpZ2h0ZXJFbnRpdHksIG1vdmVJZDogTW92ZUlkKTogdm9pZCB7XG4gICAgY29uc3QgbW92ZSA9IHRoaXMuZ2V0TW92ZURlZihmLCBtb3ZlSWQpO1xuICAgIGYuc3RhdGUgPSAnYXR0YWNrJztcbiAgICBmLmN1cnJlbnRNb3ZlID0gbW92ZUlkO1xuICAgIGYuc3RhdGVGcmFtZSA9IDA7XG4gICAgZi5tb3ZlSGl0Q29ubmVjdGVkID0gZmFsc2U7XG4gICAgaWYgKG1vdmUuaW52dWxuRnJhbWVzKSBmLmludnVsbkZyYW1lcyA9IG1vdmUuaW52dWxuRnJhbWVzO1xuXG4gICAgaWYgKG1vdmUuc3VwZXJDb3N0ID4gMCkge1xuICAgICAgZi5zdXBlck1ldGVyID0gTWF0aC5tYXgoMCwgZi5zdXBlck1ldGVyIC0gbW92ZS5zdXBlckNvc3QpO1xuICAgICAgdGhpcy5zdXBlckZsYXNoRnJhbWVzID0gMjI7XG4gICAgICB0aGlzLnN1cGVyRmxhc2hPd25lciA9IGYuaW5kZXg7XG5cbiAgICAgIC8vIEJvdGggc3BlY2lhbHMgb3BlbiAmIGNsb3NlIHRoZSBQYW5jaGF5YXQgZG9vciB3aXRoIGEgZnVubnkgY3JlYWshXG4gICAgICB0aGlzLmV2ZW50cy5wdXNoKHtcbiAgICAgICAgdHlwZTogJ3BhbmNoYXlhdF9kb29yJyxcbiAgICAgICAgc2Z4OiAnZG9vcl9jcmVhaycsXG4gICAgICB9KTtcblxuICAgICAgdGhpcy5ldmVudHMucHVzaCh7XG4gICAgICAgIHR5cGU6ICdzdXBlcl9mbGFzaCcsXG4gICAgICAgIHg6IGYueCxcbiAgICAgICAgeTogZi55IC0gMTIwLFxuICAgICAgICBhdHRhY2tlckluZGV4OiBmLmluZGV4LFxuICAgICAgICBsYWJlbDogbW92ZS5uYW1lLFxuICAgICAgICBzZng6ICdzdXBlcicsXG4gICAgICAgIHNoYWtlOiA4LFxuICAgICAgfSk7XG4gICAgfSBlbHNlIHtcbiAgICAgIHRoaXMuZXZlbnRzLnB1c2goe1xuICAgICAgICB0eXBlOiAnd2hpZmYnLFxuICAgICAgICB4OiBmLnggKyA1MCAqIGYuZmFjaW5nLFxuICAgICAgICB5OiBmLnkgLSAxMTAsXG4gICAgICAgIHNmeDogbW92ZS5zZngsXG4gICAgICB9KTtcbiAgICB9XG4gIH1cblxuICBwcml2YXRlIHNwYXduUHJvamVjdGlsZShmOiBGaWdodGVyRW50aXR5LCBtb3ZlOiBNb3ZlRGVmKTogdm9pZCB7XG4gICAgaWYgKCFtb3ZlLnByb2plY3RpbGUpIHJldHVybjtcblxuICAgIGlmIChtb3ZlLnByb2plY3RpbGUgPT09ICdsYXVraScpIHtcbiAgICAgIC8vIFByYWRoYW4gSmkncyBMYXVraSBGZW5rIFx1MjAxNCBwYXJhYm9saWMgYXJjIHRocm93IVxuICAgICAgdGhpcy5ldmVudHMucHVzaCh7IHR5cGU6ICd3aGlmZicsIHNmeDogJ2xhdWtpX3Rocm93JyB9KTtcbiAgICAgIHRoaXMucHJvamVjdGlsZXMucHVzaCh7XG4gICAgICAgIGlkOiB0aGlzLm5leHRQcm9qSWQrKyxcbiAgICAgICAgb3duZXJJbmRleDogZi5pbmRleCxcbiAgICAgICAga2luZDogJ2xhdWtpJyxcbiAgICAgICAgeDogZi54ICsgNDggKiBmLmZhY2luZyxcbiAgICAgICAgeTogZi55IC0gMTY1LFxuICAgICAgICB2eDogNTg1ICogZi5mYWNpbmcsXG4gICAgICAgIHZ5OiAtNDMwLFxuICAgICAgICBncmF2aXR5OiAxMTIwLFxuICAgICAgICByb3RhdGlvbjogMCxcbiAgICAgICAgcm90U3BlZWQ6IDAuMjIgKiBmLmZhY2luZyxcbiAgICAgICAgZmFjaW5nOiBmLmZhY2luZyxcbiAgICAgICAgdzogNTgsXG4gICAgICAgIGg6IDU4LFxuICAgICAgICBkYW1hZ2U6IG1vdmUuZGFtYWdlLFxuICAgICAgICBjaGlwRGFtYWdlOiBtb3ZlLmNoaXBEYW1hZ2UsXG4gICAgICAgIGtub2NrYmFja1g6IG1vdmUua25vY2tiYWNrWCxcbiAgICAgICAga25vY2tiYWNrWTogbW92ZS5rbm9ja2JhY2tZLFxuICAgICAgICBoaXRzdHVuOiBtb3ZlLmhpdHN0dW4sXG4gICAgICAgIGJsb2Nrc3R1bjogbW92ZS5ibG9ja3N0dW4sXG4gICAgICAgIGhpdHN0b3A6IG1vdmUuaGl0c3RvcCxcbiAgICAgICAgc3R1bk9uSGl0OiAwLFxuICAgICAgICBsaWZlOiAxNDAsXG4gICAgICAgIG1heExpZmU6IDE0MCxcbiAgICAgICAgYWdlOiAwLFxuICAgICAgICBoYXNIaXQ6IGZhbHNlLFxuICAgICAgfSk7XG4gICAgfSBlbHNlIGlmIChtb3ZlLnByb2plY3RpbGUgPT09ICdjb29rZXInKSB7XG4gICAgICAvLyBCYW5yYWthcydzIENvb2tlciBUYW50cnVtIFx1MjAxNCB3aGlzdGxpbmcgcHJlc3N1cmUgY29va2VyIVxuICAgICAgdGhpcy5ldmVudHMucHVzaCh7IHR5cGU6ICdjb29rZXJfd2hpc3RsZScsIHg6IGYueCArIDU2ICogZi5mYWNpbmcsIHk6IGYueSAtIDEzNSwgc2Z4OiAnY29va2VyX3doaXN0bGUnIH0pO1xuICAgICAgdGhpcy5wcm9qZWN0aWxlcy5wdXNoKHtcbiAgICAgICAgaWQ6IHRoaXMubmV4dFByb2pJZCsrLFxuICAgICAgICBvd25lckluZGV4OiBmLmluZGV4LFxuICAgICAgICBraW5kOiAnY29va2VyJyxcbiAgICAgICAgeDogZi54ICsgNTYgKiBmLmZhY2luZyxcbiAgICAgICAgeTogZi55IC0gMTM1LFxuICAgICAgICB2eDogNjIwICogZi5mYWNpbmcsXG4gICAgICAgIHZ5OiAtMTc1LFxuICAgICAgICBncmF2aXR5OiA0MzAsXG4gICAgICAgIHJvdGF0aW9uOiAwLFxuICAgICAgICByb3RTcGVlZDogMC4xNCAqIGYuZmFjaW5nLFxuICAgICAgICBmYWNpbmc6IGYuZmFjaW5nLFxuICAgICAgICB3OiA2NCxcbiAgICAgICAgaDogNTQsXG4gICAgICAgIGRhbWFnZTogbW92ZS5kYW1hZ2UsXG4gICAgICAgIGNoaXBEYW1hZ2U6IG1vdmUuY2hpcERhbWFnZSxcbiAgICAgICAga25vY2tiYWNrWDogbW92ZS5rbm9ja2JhY2tYLFxuICAgICAgICBrbm9ja2JhY2tZOiBtb3ZlLmtub2NrYmFja1ksXG4gICAgICAgIGhpdHN0dW46IG1vdmUuaGl0c3R1bixcbiAgICAgICAgYmxvY2tzdHVuOiBtb3ZlLmJsb2Nrc3R1bixcbiAgICAgICAgaGl0c3RvcDogbW92ZS5oaXRzdG9wLFxuICAgICAgICBzdHVuT25IaXQ6IDYwLCAvLyAxIGZ1bGwgc2Vjb25kIHN0dW4hXG4gICAgICAgIGxpZmU6IDE0MCxcbiAgICAgICAgbWF4TGlmZTogMTQwLFxuICAgICAgICBhZ2U6IDAsXG4gICAgICAgIGhhc0hpdDogZmFsc2UsXG4gICAgICB9KTtcbiAgICB9XG4gIH1cblxuICBwcml2YXRlIHVwZGF0ZVByb2plY3RpbGVzKGR0OiBudW1iZXIpOiB2b2lkIHtcbiAgICBmb3IgKGxldCBpID0gdGhpcy5wcm9qZWN0aWxlcy5sZW5ndGggLSAxOyBpID49IDA7IGktLSkge1xuICAgICAgY29uc3QgcCA9IHRoaXMucHJvamVjdGlsZXNbaV07XG4gICAgICBwLmFnZSsrO1xuICAgICAgcC5saWZlLS07XG4gICAgICBwLnZ5ICs9IHAuZ3Jhdml0eSAqIGR0O1xuICAgICAgcC54ICs9IHAudnggKiBkdDtcbiAgICAgIHAueSArPSBwLnZ5ICogZHQ7XG4gICAgICBwLnJvdGF0aW9uICs9IHAucm90U3BlZWQ7XG5cbiAgICAgIC8vIFByZXNzdXJlIGNvb2tlciB3aGlzdGxlcyBpbiBmbGlnaHQhXG4gICAgICBpZiAocC5raW5kID09PSAnY29va2VyJyAmJiBwLmFnZSAlIDE2ID09PSAwKSB7XG4gICAgICAgIHRoaXMuZXZlbnRzLnB1c2goe1xuICAgICAgICAgIHR5cGU6ICdjb29rZXJfd2hpc3RsZScsXG4gICAgICAgICAgeDogcC54LFxuICAgICAgICAgIHk6IHAueSAtIDIwLFxuICAgICAgICAgIHNmeDogJ2Nvb2tlcl93aGlzdGxlJyxcbiAgICAgICAgfSk7XG4gICAgICB9XG5cbiAgICAgIC8vIEdyb3VuZCBpbXBhY3Qgc3BsYXQgLyBzdGVhbSBidXJzdFxuICAgICAgaWYgKHAueSA+PSBHUk9VTkRfWSAtIDE0KSB7XG4gICAgICAgIGlmIChwLmtpbmQgPT09ICdsYXVraScpIHtcbiAgICAgICAgICB0aGlzLmV2ZW50cy5wdXNoKHtcbiAgICAgICAgICAgIHR5cGU6ICdsYXVraV9zcGxhdCcsXG4gICAgICAgICAgICB4OiBwLngsXG4gICAgICAgICAgICB5OiBHUk9VTkRfWSAtIDEyLFxuICAgICAgICAgICAgc2Z4OiAnbGF1a2lfc3BsYXQnLFxuICAgICAgICAgICAgc2hha2U6IDUsXG4gICAgICAgICAgfSk7XG4gICAgICAgIH0gZWxzZSB7XG4gICAgICAgICAgdGhpcy5ldmVudHMucHVzaCh7XG4gICAgICAgICAgICB0eXBlOiAnY29va2VyX2J1cnN0JyxcbiAgICAgICAgICAgIHg6IHAueCxcbiAgICAgICAgICAgIHk6IEdST1VORF9ZIC0gMTgsXG4gICAgICAgICAgICBzZng6ICdzdGVhbV9idXJzdCcsXG4gICAgICAgICAgICBzaGFrZTogOSxcbiAgICAgICAgICB9KTtcbiAgICAgICAgfVxuICAgICAgICB0aGlzLnByb2plY3RpbGVzLnNwbGljZShpLCAxKTtcbiAgICAgICAgY29udGludWU7XG4gICAgICB9XG5cbiAgICAgIGlmIChwLmxpZmUgPD0gMCB8fCBwLnggPCBTVEFHRV9MRUZUIC0gMTIwIHx8IHAueCA+IFNUQUdFX1JJR0hUICsgMTIwKSB7XG4gICAgICAgIHRoaXMucHJvamVjdGlsZXMuc3BsaWNlKGksIDEpO1xuICAgICAgfVxuICAgIH1cbiAgfVxuXG4gIHByaXZhdGUgaW50ZWdyYXRlUGh5c2ljcyhmOiBGaWdodGVyRW50aXR5LCBkdDogbnVtYmVyKTogdm9pZCB7XG4gICAgY29uc3Qgd2FzR3JvdW5kZWQgPSBmLmdyb3VuZGVkO1xuICAgIGYueCArPSBmLnZ4ICogZHQ7XG4gICAgaWYgKCFmLmdyb3VuZGVkKSB7XG4gICAgICBmLnZ5ICs9IEdSQVZJVFkgKiBkdDtcbiAgICAgIGYueSArPSBmLnZ5ICogZHQ7XG4gICAgICBpZiAoZi55ID49IEdST1VORF9ZKSB7XG4gICAgICAgIGYueSA9IEdST1VORF9ZO1xuICAgICAgICBmLnZ5ID0gMDtcbiAgICAgICAgZi5ncm91bmRlZCA9IHRydWU7XG4gICAgICAgIGlmICghd2FzR3JvdW5kZWQpIHtcbiAgICAgICAgICB0aGlzLmV2ZW50cy5wdXNoKHsgdHlwZTogJ2xhbmQnLCB4OiBmLngsIHk6IEdST1VORF9ZLCBzZng6ICdsYW5kJyB9KTtcbiAgICAgICAgICBpZiAoZi5zdGF0ZSA9PT0gJ2p1bXAnKSB7XG4gICAgICAgICAgICBmLnN0YXRlID0gJ2lkbGUnO1xuICAgICAgICAgICAgZi5zdGF0ZUZyYW1lID0gMDtcbiAgICAgICAgICAgIGYudnggKj0gMC4zNTtcbiAgICAgICAgICB9XG4gICAgICAgIH1cbiAgICAgIH1cbiAgICB9XG4gICAgaWYgKGYueCA8IFNUQUdFX0xFRlQpIHtcbiAgICAgIGYueCA9IFNUQUdFX0xFRlQ7XG4gICAgICBpZiAoZi52eCA8IDApIGYudnggPSAwO1xuICAgIH0gZWxzZSBpZiAoZi54ID4gU1RBR0VfUklHSFQpIHtcbiAgICAgIGYueCA9IFNUQUdFX1JJR0hUO1xuICAgICAgaWYgKGYudnggPiAwKSBmLnZ4ID0gMDtcbiAgICB9XG4gIH1cblxuICBwcml2YXRlIHJlc29sdmVQdXNoYm94ZXMoKTogdm9pZCB7XG4gICAgY29uc3QgZjAgPSB0aGlzLmZpZ2h0ZXJzWzBdO1xuICAgIGNvbnN0IGYxID0gdGhpcy5maWdodGVyc1sxXTtcbiAgICBjb25zdCBiMCA9IHRoaXMuZ2V0UHVzaGJveChmMCk7XG4gICAgY29uc3QgYjEgPSB0aGlzLmdldFB1c2hib3goZjEpO1xuICAgIGlmICghcmVjdHNPdmVybGFwKGIwLCBiMSkpIHJldHVybjtcblxuICAgIGNvbnN0IG92ZXJsYXBYID0gTWF0aC5taW4oYjAueCArIGIwLncsIGIxLnggKyBiMS53KSAtIE1hdGgubWF4KGIwLngsIGIxLngpO1xuICAgIGlmIChvdmVybGFwWCA8PSAwKSByZXR1cm47XG5cbiAgICBjb25zdCBwdXNoID0gb3ZlcmxhcFggKiAwLjUyO1xuICAgIGlmIChmMC54IDw9IGYxLngpIHtcbiAgICAgIGYwLnggPSBNYXRoLm1heChTVEFHRV9MRUZULCBmMC54IC0gcHVzaCk7XG4gICAgICBmMS54ID0gTWF0aC5taW4oU1RBR0VfUklHSFQsIGYxLnggKyBwdXNoKTtcbiAgICB9IGVsc2Uge1xuICAgICAgZjAueCA9IE1hdGgubWluKFNUQUdFX1JJR0hULCBmMC54ICsgcHVzaCk7XG4gICAgICBmMS54ID0gTWF0aC5tYXgoU1RBR0VfTEVGVCwgZjEueCAtIHB1c2gpO1xuICAgIH1cbiAgfVxuXG4gIHByaXZhdGUgY2FuQmxvY2tBdHRhY2soZGVmZW5kZXI6IEZpZ2h0ZXJFbnRpdHksIGRlZklucHV0OiBJbnB1dFN0YXRlKTogYm9vbGVhbiB7XG4gICAgaWYgKCFkZWZlbmRlci5ncm91bmRlZCkgcmV0dXJuIGZhbHNlO1xuICAgIGlmIChcbiAgICAgIGRlZmVuZGVyLnN0YXRlID09PSAnYXR0YWNrJyB8fFxuICAgICAgZGVmZW5kZXIuc3RhdGUgPT09ICdoaXRzdHVuJyB8fFxuICAgICAgZGVmZW5kZXIuc3RhdGUgPT09ICdzdHVubmVkJyB8fFxuICAgICAgZGVmZW5kZXIuc3RhdGUgPT09ICdrbm9ja2Rvd24nIHx8XG4gICAgICBkZWZlbmRlci5zdGF0ZSA9PT0gJ3dha2V1cCdcbiAgICApIHtcbiAgICAgIHJldHVybiBmYWxzZTtcbiAgICB9XG4gICAgcmV0dXJuIGRlZklucHV0LmJsb2NrIHx8IHRoaXMuaXNIb2xkaW5nQmFjayhkZWZlbmRlciwgZGVmSW5wdXQpO1xuICB9XG5cbiAgcHJpdmF0ZSBjaGVja01lbGVlSGl0KFxuICAgIGF0dGFja2VyOiBGaWdodGVyRW50aXR5LFxuICAgIGRlZmVuZGVyOiBGaWdodGVyRW50aXR5LFxuICAgIGRlZklucHV0OiBJbnB1dFN0YXRlXG4gICk6IHZvaWQge1xuICAgIGlmIChhdHRhY2tlci5tb3ZlSGl0Q29ubmVjdGVkKSByZXR1cm47XG4gICAgaWYgKGRlZmVuZGVyLmludnVsbkZyYW1lcyA+IDAgfHwgZGVmZW5kZXIuc3RhdGUgPT09ICdrbm9ja2Rvd24nKSByZXR1cm47XG5cbiAgICBjb25zdCBoaXRib3ggPSB0aGlzLmdldEFjdGl2ZUhpdGJveChhdHRhY2tlcik7XG4gICAgaWYgKCFoaXRib3gpIHJldHVybjtcbiAgICBjb25zdCBodXJ0Ym94ID0gdGhpcy5nZXRIdXJ0Ym94KGRlZmVuZGVyKTtcbiAgICBpZiAoIXJlY3RzT3ZlcmxhcChoaXRib3gsIGh1cnRib3gpKSByZXR1cm47XG5cbiAgICBhdHRhY2tlci5tb3ZlSGl0Q29ubmVjdGVkID0gdHJ1ZTtcbiAgICBjb25zdCBtb3ZlID0gdGhpcy5nZXRNb3ZlRGVmKGF0dGFja2VyLCBhdHRhY2tlci5jdXJyZW50TW92ZSEpO1xuICAgIGNvbnN0IGNvbnRhY3RYID1cbiAgICAgIChNYXRoLm1heChoaXRib3gueCwgaHVydGJveC54KSArIE1hdGgubWluKGhpdGJveC54ICsgaGl0Ym94LncsIGh1cnRib3gueCArIGh1cnRib3gudykpIC8gMjtcbiAgICBjb25zdCBjb250YWN0WSA9XG4gICAgICAoTWF0aC5tYXgoaGl0Ym94LnksIGh1cnRib3gueSkgKyBNYXRoLm1pbihoaXRib3gueSArIGhpdGJveC5oLCBodXJ0Ym94LnkgKyBodXJ0Ym94LmgpKSAvIDI7XG5cbiAgICB0aGlzLmFwcGx5SW1wYWN0KGF0dGFja2VyLCBkZWZlbmRlciwgZGVmSW5wdXQsIHtcbiAgICAgIGRhbWFnZTogbW92ZS5kYW1hZ2UsXG4gICAgICBjaGlwRGFtYWdlOiBtb3ZlLmNoaXBEYW1hZ2UsXG4gICAgICBrbm9ja2JhY2tYOiBtb3ZlLmtub2NrYmFja1gsXG4gICAgICBrbm9ja2JhY2tZOiBtb3ZlLmtub2NrYmFja1ksXG4gICAgICBoaXRzdHVuOiBtb3ZlLmhpdHN0dW4sXG4gICAgICBibG9ja3N0dW46IG1vdmUuYmxvY2tzdHVuLFxuICAgICAgaGl0c3RvcDogbW92ZS5oaXRzdG9wLFxuICAgICAgc3VwZXJHYWluOiBtb3ZlLnN1cGVyR2FpbixcbiAgICAgIGtub2NrZG93bjogISFtb3ZlLmtub2NrZG93bixcbiAgICAgIGhlYXZ5OiBtb3ZlLmRhbWFnZSA+PSA4NSxcbiAgICAgIGNvbnRhY3RYLFxuICAgICAgY29udGFjdFksXG4gICAgICBkaXI6IGF0dGFja2VyLmZhY2luZyxcbiAgICAgIHByb2plY3RpbGVLaW5kOiBudWxsLFxuICAgICAgc3R1bk9uSGl0OiAwLFxuICAgIH0pO1xuICB9XG5cbiAgcHJpdmF0ZSBjaGVja1Byb2plY3RpbGVIaXRzKGlucHV0czogW0lucHV0U3RhdGUsIElucHV0U3RhdGVdKTogdm9pZCB7XG4gICAgZm9yIChsZXQgaSA9IHRoaXMucHJvamVjdGlsZXMubGVuZ3RoIC0gMTsgaSA+PSAwOyBpLS0pIHtcbiAgICAgIGNvbnN0IHAgPSB0aGlzLnByb2plY3RpbGVzW2ldO1xuICAgICAgaWYgKHAuaGFzSGl0KSBjb250aW51ZTtcbiAgICAgIGNvbnN0IGF0dGFja2VyID0gdGhpcy5maWdodGVyc1twLm93bmVySW5kZXhdO1xuICAgICAgY29uc3QgZGVmSWR4ID0gKDEgLSBwLm93bmVySW5kZXgpIGFzIDAgfCAxO1xuICAgICAgY29uc3QgZGVmZW5kZXIgPSB0aGlzLmZpZ2h0ZXJzW2RlZklkeF07XG4gICAgICBpZiAoZGVmZW5kZXIuaW52dWxuRnJhbWVzID4gMCB8fCBkZWZlbmRlci5zdGF0ZSA9PT0gJ2tub2NrZG93bicpIGNvbnRpbnVlO1xuXG4gICAgICBjb25zdCBwQm94ID0gdGhpcy5nZXRQcm9qZWN0aWxlQm94KHApO1xuICAgICAgY29uc3QgaHVydGJveCA9IHRoaXMuZ2V0SHVydGJveChkZWZlbmRlcik7XG4gICAgICBpZiAoIXJlY3RzT3ZlcmxhcChwQm94LCBodXJ0Ym94KSkgY29udGludWU7XG5cbiAgICAgIHAuaGFzSGl0ID0gdHJ1ZTtcbiAgICAgIGNvbnN0IGNvbnRhY3RYID0gcC54O1xuICAgICAgY29uc3QgY29udGFjdFkgPSBNYXRoLm1pbihwLnksIGRlZmVuZGVyLnkgLSA4MCk7XG5cbiAgICAgIC8vIFZpc3VhbCBzcGxhdCAvIHN0ZWFtIGJ1cnN0IG9uIGltcGFjdFxuICAgICAgaWYgKHAua2luZCA9PT0gJ2xhdWtpJykge1xuICAgICAgICB0aGlzLmV2ZW50cy5wdXNoKHtcbiAgICAgICAgICB0eXBlOiAnbGF1a2lfc3BsYXQnLFxuICAgICAgICAgIHg6IGNvbnRhY3RYLFxuICAgICAgICAgIHk6IGNvbnRhY3RZLFxuICAgICAgICAgIHNmeDogJ2xhdWtpX3NwbGF0JyxcbiAgICAgICAgICBzaGFrZTogMTAsXG4gICAgICAgIH0pO1xuICAgICAgfSBlbHNlIHtcbiAgICAgICAgdGhpcy5ldmVudHMucHVzaCh7XG4gICAgICAgICAgdHlwZTogJ2Nvb2tlcl9idXJzdCcsXG4gICAgICAgICAgeDogY29udGFjdFgsXG4gICAgICAgICAgeTogY29udGFjdFksXG4gICAgICAgICAgc2Z4OiAnc3RlYW1fYnVyc3QnLFxuICAgICAgICAgIHNoYWtlOiAxMixcbiAgICAgICAgfSk7XG4gICAgICB9XG5cbiAgICAgIHRoaXMuYXBwbHlJbXBhY3QoYXR0YWNrZXIsIGRlZmVuZGVyLCBpbnB1dHNbZGVmSWR4XSwge1xuICAgICAgICBkYW1hZ2U6IHAuZGFtYWdlLFxuICAgICAgICBjaGlwRGFtYWdlOiBwLmNoaXBEYW1hZ2UsXG4gICAgICAgIGtub2NrYmFja1g6IHAua25vY2tiYWNrWCxcbiAgICAgICAga25vY2tiYWNrWTogcC5rbm9ja2JhY2tZLFxuICAgICAgICBoaXRzdHVuOiBwLmhpdHN0dW4sXG4gICAgICAgIGJsb2Nrc3R1bjogcC5ibG9ja3N0dW4sXG4gICAgICAgIGhpdHN0b3A6IHAuaGl0c3RvcCxcbiAgICAgICAgc3VwZXJHYWluOiAwLFxuICAgICAgICBrbm9ja2Rvd246IGZhbHNlLFxuICAgICAgICBoZWF2eTogdHJ1ZSxcbiAgICAgICAgY29udGFjdFgsXG4gICAgICAgIGNvbnRhY3RZLFxuICAgICAgICBkaXI6IHAuZmFjaW5nLFxuICAgICAgICBwcm9qZWN0aWxlS2luZDogcC5raW5kLFxuICAgICAgICBzdHVuT25IaXQ6IHAuc3R1bk9uSGl0LFxuICAgICAgfSk7XG5cbiAgICAgIHRoaXMucHJvamVjdGlsZXMuc3BsaWNlKGksIDEpO1xuICAgIH1cbiAgfVxuXG4gIHByaXZhdGUgYXBwbHlJbXBhY3QoXG4gICAgYXR0YWNrZXI6IEZpZ2h0ZXJFbnRpdHksXG4gICAgZGVmZW5kZXI6IEZpZ2h0ZXJFbnRpdHksXG4gICAgZGVmSW5wdXQ6IElucHV0U3RhdGUsXG4gICAgaGl0OiB7XG4gICAgICBkYW1hZ2U6IG51bWJlcjtcbiAgICAgIGNoaXBEYW1hZ2U6IG51bWJlcjtcbiAgICAgIGtub2NrYmFja1g6IG51bWJlcjtcbiAgICAgIGtub2NrYmFja1k6IG51bWJlcjtcbiAgICAgIGhpdHN0dW46IG51bWJlcjtcbiAgICAgIGJsb2Nrc3R1bjogbnVtYmVyO1xuICAgICAgaGl0c3RvcDogbnVtYmVyO1xuICAgICAgc3VwZXJHYWluOiBudW1iZXI7XG4gICAgICBrbm9ja2Rvd246IGJvb2xlYW47XG4gICAgICBoZWF2eTogYm9vbGVhbjtcbiAgICAgIGNvbnRhY3RYOiBudW1iZXI7XG4gICAgICBjb250YWN0WTogbnVtYmVyO1xuICAgICAgZGlyOiAxIHwgLTE7XG4gICAgICBwcm9qZWN0aWxlS2luZDogJ2xhdWtpJyB8ICdjb29rZXInIHwgbnVsbDtcbiAgICAgIHN0dW5PbkhpdDogbnVtYmVyO1xuICAgIH1cbiAgKTogdm9pZCB7XG4gICAgLy8gQmxvY2tlZCEgKFNwZWNpYWxzIGRlYWwgcXVhcnRlciBkYW1hZ2UgPSA1MCBvbiBibG9jaywgbm8gc3R1biwgbm8gdm9pY2UgbGluZSlcbiAgICBpZiAodGhpcy5jYW5CbG9ja0F0dGFjayhkZWZlbmRlciwgZGVmSW5wdXQpKSB7XG4gICAgICBkZWZlbmRlci5ocCA9IE1hdGgubWF4KDEsIGRlZmVuZGVyLmhwIC0gaGl0LmNoaXBEYW1hZ2UpO1xuICAgICAgZGVmZW5kZXIuc3RhdGUgPSAnYmxvY2tzdHVuJztcbiAgICAgIGRlZmVuZGVyLnN0YXRlRnJhbWUgPSAwO1xuICAgICAgZGVmZW5kZXIuc3R1bkZyYW1lcyA9IGhpdC5ibG9ja3N0dW47XG4gICAgICBkZWZlbmRlci52eCA9IChoaXQua25vY2tiYWNrWCAqIDAuNTIgKiBoaXQuZGlyKSAvIGRlZmVuZGVyLndlaWdodDtcbiAgICAgIGRlZmVuZGVyLnN1cGVyTWV0ZXIgPSBNYXRoLm1pbihkZWZlbmRlci5tYXhTdXBlciwgZGVmZW5kZXIuc3VwZXJNZXRlciArIDE4KTtcbiAgICAgIGF0dGFja2VyLnN1cGVyTWV0ZXIgPSBNYXRoLm1pbihcbiAgICAgICAgYXR0YWNrZXIubWF4U3VwZXIsXG4gICAgICAgIGF0dGFja2VyLnN1cGVyTWV0ZXIgKyBNYXRoLnJvdW5kKGhpdC5zdXBlckdhaW4gKiAwLjY1KVxuICAgICAgKTtcbiAgICAgIHRoaXMuaGl0c3RvcEZyYW1lcyA9IE1hdGgubWF4KDMsIE1hdGguZmxvb3IoaGl0LmhpdHN0b3AgKiAwLjY1KSk7XG5cbiAgICAgIGlmIChkZWZlbmRlci54IDw9IFNUQUdFX0xFRlQgKyAxNCB8fCBkZWZlbmRlci54ID49IFNUQUdFX1JJR0hUIC0gMTQpIHtcbiAgICAgICAgYXR0YWNrZXIudnggPSAtaGl0Lmtub2NrYmFja1ggKiAwLjQ1ICogaGl0LmRpcjtcbiAgICAgIH1cblxuICAgICAgdGhpcy5ldmVudHMucHVzaCh7XG4gICAgICAgIHR5cGU6ICdibG9jaycsXG4gICAgICAgIHg6IGhpdC5jb250YWN0WCxcbiAgICAgICAgeTogaGl0LmNvbnRhY3RZLFxuICAgICAgICBkZWZlbmRlckluZGV4OiBkZWZlbmRlci5pbmRleCxcbiAgICAgICAgbGFiZWw6ICdCTE9DSyEnLFxuICAgICAgICBzZng6ICdibG9jaycsXG4gICAgICAgIHNoYWtlOiAzLFxuICAgICAgfSk7XG4gICAgICByZXR1cm47XG4gICAgfVxuXG4gICAgLy8gQ2xlYW4gaGl0ISAoU3BlY2lhbHMgZGVhbCBleGFjdCAyMCUgPSAyMDAgZGFtYWdlIHVuc2NhbGVkKVxuICAgIGNvbnN0IGNvbWJvU2NhbGUgPSBoaXQucHJvamVjdGlsZUtpbmQgPyAxLjAgOiBNYXRoLm1heCgwLjY1LCAxIC0gYXR0YWNrZXIuY29tYm9Db3VudCAqIDAuMDgpO1xuICAgIGNvbnN0IGZpbmFsRGFtYWdlID0gTWF0aC5yb3VuZChoaXQuZGFtYWdlICogY29tYm9TY2FsZSk7XG4gICAgZGVmZW5kZXIuaHAgPSBNYXRoLm1heCgwLCBkZWZlbmRlci5ocCAtIGZpbmFsRGFtYWdlKTtcbiAgICBkZWZlbmRlci5mbGFzaEZyYW1lcyA9IDg7XG4gICAgZGVmZW5kZXIuYW5ncnlQb3J0cmFpdEZyYW1lcyA9IDQ4O1xuICAgIGRlZmVuZGVyLmN1cnJlbnRNb3ZlID0gbnVsbDtcblxuICAgIGF0dGFja2VyLmNvbWJvQ291bnQrKztcbiAgICBhdHRhY2tlci5jb21ib1RpbWVyID0gNTQ7XG4gICAgaWYgKGF0dGFja2VyLmluZGV4ID09PSAwKSB7XG4gICAgICB0aGlzLnNjb3JlICs9IGZpbmFsRGFtYWdlICogYXR0YWNrZXIuY29tYm9Db3VudDtcbiAgICB9XG5cbiAgICAvLyBTVVBFUiBiYXIgZmlsbHMgcmFwaWRseSBieSBoaXR0aW5nIGFuZCBnZXR0aW5nIGhpdCFcbiAgICBpZiAoaGl0LnN1cGVyR2FpbiA+IDApIHtcbiAgICAgIGF0dGFja2VyLnN1cGVyTWV0ZXIgPSBNYXRoLm1pbihhdHRhY2tlci5tYXhTdXBlciwgYXR0YWNrZXIuc3VwZXJNZXRlciArIGhpdC5zdXBlckdhaW4pO1xuICAgICAgZGVmZW5kZXIuc3VwZXJNZXRlciA9IE1hdGgubWluKFxuICAgICAgICBkZWZlbmRlci5tYXhTdXBlcixcbiAgICAgICAgZGVmZW5kZXIuc3VwZXJNZXRlciArIE1hdGgucm91bmQoaGl0LnN1cGVyR2FpbiAqIDAuOSlcbiAgICAgICk7XG4gICAgfSBlbHNlIHtcbiAgICAgIC8vIEdldHRpbmcgaGl0IGJ5IGEgc3BlY2lhbCBzdGlsbCBjaGFyZ2VzIGRlZmVuZGVyJ3Mgc3VwZXIgbWV0ZXIgcmFwaWRseSFcbiAgICAgIGRlZmVuZGVyLnN1cGVyTWV0ZXIgPSBNYXRoLm1pbihkZWZlbmRlci5tYXhTdXBlciwgZGVmZW5kZXIuc3VwZXJNZXRlciArIDM2KTtcbiAgICB9XG5cbiAgICB0aGlzLmhpdHN0b3BGcmFtZXMgPSBoaXQuaGl0c3RvcDtcblxuICAgIGlmIChoaXQua25vY2tkb3duIHx8IGRlZmVuZGVyLmhwIDw9IDApIHtcbiAgICAgIGRlZmVuZGVyLnN0YXRlID0gJ2tub2NrZG93bic7XG4gICAgICBkZWZlbmRlci5zdGF0ZUZyYW1lID0gMDtcbiAgICAgIGRlZmVuZGVyLnZ4ID0gKGhpdC5rbm9ja2JhY2tYICogaGl0LmRpcikgLyBkZWZlbmRlci53ZWlnaHQ7XG4gICAgICBkZWZlbmRlci52eSA9IE1hdGgubWluKC0yMzAsIGhpdC5rbm9ja2JhY2tZKTtcbiAgICAgIGRlZmVuZGVyLmdyb3VuZGVkID0gZmFsc2U7XG4gICAgfSBlbHNlIGlmIChoaXQuc3R1bk9uSGl0ID4gMCkge1xuICAgICAgLy8gQ29va2VyIFRhbnRydW0gc3R1bnMgZm9yIDEgZnVsbCBzZWNvbmQgKDYwIGZyYW1lcykhXG4gICAgICBkZWZlbmRlci5zdGF0ZSA9ICdzdHVubmVkJztcbiAgICAgIGRlZmVuZGVyLnN0YXRlRnJhbWUgPSAwO1xuICAgICAgZGVmZW5kZXIuc3R1bkZyYW1lcyA9IGhpdC5zdHVuT25IaXQ7XG4gICAgICBkZWZlbmRlci52eCA9IChoaXQua25vY2tiYWNrWCAqIDAuNyAqIGhpdC5kaXIpIC8gZGVmZW5kZXIud2VpZ2h0O1xuICAgIH0gZWxzZSB7XG4gICAgICBkZWZlbmRlci5zdGF0ZSA9ICdoaXRzdHVuJztcbiAgICAgIGRlZmVuZGVyLnN0YXRlRnJhbWUgPSAwO1xuICAgICAgZGVmZW5kZXIuc3R1bkZyYW1lcyA9IGhpdC5oaXRzdHVuO1xuICAgICAgZGVmZW5kZXIudnggPSAoaGl0Lmtub2NrYmFja1ggKiBoaXQuZGlyKSAvIGRlZmVuZGVyLndlaWdodDtcbiAgICAgIGlmIChoaXQua25vY2tiYWNrWSA8IC02MCkge1xuICAgICAgICBkZWZlbmRlci52eSA9IGhpdC5rbm9ja2JhY2tZO1xuICAgICAgICBkZWZlbmRlci5ncm91bmRlZCA9IGZhbHNlO1xuICAgICAgfVxuICAgIH1cblxuICAgIGlmIChkZWZlbmRlci54IDw9IFNUQUdFX0xFRlQgKyAxNiB8fCBkZWZlbmRlci54ID49IFNUQUdFX1JJR0hUIC0gMTYpIHtcbiAgICAgIGF0dGFja2VyLnZ4ID0gLWhpdC5rbm9ja2JhY2tYICogMC4zNSAqIGhpdC5kaXI7XG4gICAgfVxuXG4gICAgLy8gU3BlY2lhbCBoaXQgdm9pY2UgbGluZXM6XG4gICAgLy8gLSBDb29rZXIgVGFudHJ1bSBoaXRzIFByYWRoYW4gSmk6IEJhbnJha2FzIG1ha2VzIE5PIHNvdW5kOyBQcmFkaGFuIEppIHNob3V0cyBcIkFlZSBzYXN1ciEhXCJcbiAgICAvLyAtIExhdWtpIEZlbmsgaGl0cyBCYW5yYWthczogQmFucmFrYXMgY3JpZXMgXCJhYWguLmRla2ggcmFoYSBoYWkgQmlub2RcIlxuICAgIGlmIChoaXQucHJvamVjdGlsZUtpbmQgPT09ICdjb29rZXInICYmIGRlZmVuZGVyLmlkID09PSAncHJhZGhhbicpIHtcbiAgICAgIHRoaXMuZXZlbnRzLnB1c2goe1xuICAgICAgICB0eXBlOiAnc3BlZWNoX2J1YmJsZScsXG4gICAgICAgIHNwZWFrZXJJbmRleDogZGVmZW5kZXIuaW5kZXgsXG4gICAgICAgIHZvaWNlS2V5OiAnc2FzdXInLFxuICAgICAgfSk7XG4gICAgfSBlbHNlIGlmIChoaXQucHJvamVjdGlsZUtpbmQgPT09ICdsYXVraScgJiYgZGVmZW5kZXIuaWQgPT09ICdiYW5yYWthcycpIHtcbiAgICAgIHRoaXMuZXZlbnRzLnB1c2goe1xuICAgICAgICB0eXBlOiAnc3BlZWNoX2J1YmJsZScsXG4gICAgICAgIHNwZWFrZXJJbmRleDogZGVmZW5kZXIuaW5kZXgsXG4gICAgICAgIHZvaWNlS2V5OiAnZGVraF9oaXQnLFxuICAgICAgfSk7XG4gICAgfVxuXG4gICAgdGhpcy5ldmVudHMucHVzaCh7XG4gICAgICB0eXBlOiAnaGl0JyxcbiAgICAgIHg6IGhpdC5jb250YWN0WCxcbiAgICAgIHk6IGhpdC5jb250YWN0WSxcbiAgICAgIGhlYXZ5OiBoaXQuaGVhdnksXG4gICAgICBhdHRhY2tlckluZGV4OiBhdHRhY2tlci5pbmRleCxcbiAgICAgIGRlZmVuZGVySW5kZXg6IGRlZmVuZGVyLmluZGV4LFxuICAgICAgZGFtYWdlOiBmaW5hbERhbWFnZSxcbiAgICAgIGxhYmVsOlxuICAgICAgICBoaXQucHJvamVjdGlsZUtpbmQgPT09ICdsYXVraSdcbiAgICAgICAgICA/ICdTUExBVCEnXG4gICAgICAgICAgOiBoaXQucHJvamVjdGlsZUtpbmQgPT09ICdjb29rZXInXG4gICAgICAgICAgPyAnU1RVTk5FRCEnXG4gICAgICAgICAgOiBoaXQuaGVhdnlcbiAgICAgICAgICA/ICdESEFESEFNISdcbiAgICAgICAgICA6ICdUSFdBQ0shJyxcbiAgICAgIHNmeDogaGl0LnByb2plY3RpbGVLaW5kID8gdW5kZWZpbmVkIDogaGl0LmhlYXZ5ID8gJ2hpdF9oZWF2eScgOiAnaGl0X2xpZ2h0JyxcbiAgICAgIHNoYWtlOiBoaXQuaGVhdnkgPyAxMCA6IDUsXG4gICAgfSk7XG4gIH1cblxuICBwcml2YXRlIHRyaWdnZXJLTygpOiB2b2lkIHtcbiAgICB0aGlzLnJvdW5kUGhhc2UgPSAna28nO1xuICAgIHRoaXMucGhhc2VUaW1lciA9IDk1O1xuICAgIHRoaXMuaGl0c3RvcEZyYW1lcyA9IDE0O1xuXG4gICAgY29uc3QgcDBEZWFkID0gdGhpcy5maWdodGVyc1swXS5ocCA8PSAwO1xuICAgIGNvbnN0IHAxRGVhZCA9IHRoaXMuZmlnaHRlcnNbMV0uaHAgPD0gMDtcbiAgICBpZiAocDBEZWFkICYmIHAxRGVhZCkge1xuICAgICAgdGhpcy53aW5uZXJJbmRleCA9IC0xO1xuICAgICAgdGhpcy5ldmVudHMucHVzaCh7IHR5cGU6ICdrbycsIGxhYmVsOiAnRE9VQkxFIEsuTy4hJywgc2Z4OiAna28nLCBzaGFrZTogMTUgfSk7XG4gICAgfSBlbHNlIGlmIChwMURlYWQpIHtcbiAgICAgIHRoaXMud2lubmVySW5kZXggPSAwO1xuICAgICAgdGhpcy5zY29yZSArPSAxMDAwO1xuICAgICAgdGhpcy5ldmVudHMucHVzaCh7IHR5cGU6ICdrbycsIGxhYmVsOiAnSy5PLiEnLCBzZng6ICdrbycsIHNoYWtlOiAxNSB9KTtcbiAgICB9IGVsc2Uge1xuICAgICAgdGhpcy53aW5uZXJJbmRleCA9IDE7XG4gICAgICB0aGlzLmV2ZW50cy5wdXNoKHsgdHlwZTogJ2tvJywgbGFiZWw6ICdLLk8uIScsIHNmeDogJ2tvJywgc2hha2U6IDE1IH0pO1xuICAgIH1cbiAgfVxuXG4gIHByaXZhdGUgdHJpZ2dlclRpbWVPdmVyKCk6IHZvaWQge1xuICAgIHRoaXMucm91bmRQaGFzZSA9ICdrbyc7XG4gICAgdGhpcy5waGFzZVRpbWVyID0gOTA7XG4gICAgY29uc3QgcGN0MCA9IHRoaXMuZmlnaHRlcnNbMF0uaHAgLyB0aGlzLmZpZ2h0ZXJzWzBdLm1heEhwO1xuICAgIGNvbnN0IHBjdDEgPSB0aGlzLmZpZ2h0ZXJzWzFdLmhwIC8gdGhpcy5maWdodGVyc1sxXS5tYXhIcDtcbiAgICBpZiAoTWF0aC5hYnMocGN0MCAtIHBjdDEpIDwgMC4wMDEpIHtcbiAgICAgIHRoaXMud2lubmVySW5kZXggPSAtMTtcbiAgICB9IGVsc2Uge1xuICAgICAgdGhpcy53aW5uZXJJbmRleCA9IHBjdDAgPiBwY3QxID8gMCA6IDE7XG4gICAgfVxuICAgIHRoaXMuZXZlbnRzLnB1c2goeyB0eXBlOiAndGltZV9vdmVyJywgbGFiZWw6ICdUSU1FIE9WRVIhJywgc2Z4OiAnYmVsbCcsIHNoYWtlOiA2IH0pO1xuICB9XG5cbiAgcHJpdmF0ZSBmaW5pc2hSb3VuZCgpOiB2b2lkIHtcbiAgICBpZiAodGhpcy53aW5uZXJJbmRleCA9PT0gMCkge1xuICAgICAgdGhpcy5maWdodGVyc1swXS5yb3VuZHNXb24rKztcbiAgICAgIHRoaXMuZmlnaHRlcnNbMF0uc3RhdGUgPSAndmljdG9yeSc7XG4gICAgICB0aGlzLmZpZ2h0ZXJzWzFdLnN0YXRlID0gJ2RlZmVhdCc7XG4gICAgfSBlbHNlIGlmICh0aGlzLndpbm5lckluZGV4ID09PSAxKSB7XG4gICAgICB0aGlzLmZpZ2h0ZXJzWzFdLnJvdW5kc1dvbisrO1xuICAgICAgdGhpcy5maWdodGVyc1sxXS5zdGF0ZSA9ICd2aWN0b3J5JztcbiAgICAgIHRoaXMuZmlnaHRlcnNbMF0uc3RhdGUgPSAnZGVmZWF0JztcbiAgICB9IGVsc2Uge1xuICAgICAgaWYgKHRoaXMuZmlnaHRlcnNbMF0ucm91bmRzV29uIDwgMSkgdGhpcy5maWdodGVyc1swXS5yb3VuZHNXb24rKztcbiAgICAgIGlmICh0aGlzLmZpZ2h0ZXJzWzFdLnJvdW5kc1dvbiA8IDEpIHRoaXMuZmlnaHRlcnNbMV0ucm91bmRzV29uKys7XG4gICAgfVxuXG4gICAgaWYgKHRoaXMuZmlnaHRlcnNbMF0ucm91bmRzV29uID49IDIgfHwgdGhpcy5maWdodGVyc1sxXS5yb3VuZHNXb24gPj0gMikge1xuICAgICAgdGhpcy5yb3VuZFBoYXNlID0gJ21hdGNoX292ZXInO1xuICAgICAgdGhpcy5tYXRjaFdpbm5lciA9XG4gICAgICAgIHRoaXMuZmlnaHRlcnNbMF0ucm91bmRzV29uID49IDIgPyB0aGlzLmZpZ2h0ZXJzWzBdLm5hbWUgOiB0aGlzLmZpZ2h0ZXJzWzFdLm5hbWU7XG4gICAgICB0aGlzLmV2ZW50cy5wdXNoKHtcbiAgICAgICAgdHlwZTogJ21hdGNoX292ZXInLFxuICAgICAgICBsYWJlbDogYCR7dGhpcy5tYXRjaFdpbm5lcn0gV0lOUyFgLFxuICAgICAgICBzZng6ICdiZWxsJyxcbiAgICAgIH0pO1xuICAgIH0gZWxzZSB7XG4gICAgICB0aGlzLnJvdW5kUGhhc2UgPSAncm91bmRfb3Zlcic7XG4gICAgICB0aGlzLnBoYXNlVGltZXIgPSA5NTtcbiAgICB9XG4gIH1cbn1cbiIsICJpbXBvcnQgeyBGaWdodGVyRW50aXR5LCBJbnB1dFN0YXRlLCBQcm9qZWN0aWxlRW50aXR5IH0gZnJvbSAnLi4vdHlwZXMnO1xuaW1wb3J0IHsgZW1wdHlJbnB1dCB9IGZyb20gJy4uL2NvbWJhdC9Db21iYXRFbmdpbmUnO1xuXG5leHBvcnQgY2xhc3MgRmlnaHRlckFJIHtcbiAgcHJpdmF0ZSBkZWNpc2lvblRpbWVyID0gMDtcbiAgcHJpdmF0ZSBob2xkQWN0aW9uOiAnYXBwcm9hY2gnIHwgJ3JldHJlYXQnIHwgJ2lkbGUnIHwgJ2Jsb2NrJyA9ICdpZGxlJztcbiAgcHJpdmF0ZSByZWFjdGlvbkNvb2xkb3duID0gMDtcblxuICByZXNldCgpOiB2b2lkIHtcbiAgICB0aGlzLmRlY2lzaW9uVGltZXIgPSAxMDtcbiAgICB0aGlzLmhvbGRBY3Rpb24gPSAnaWRsZSc7XG4gICAgdGhpcy5yZWFjdGlvbkNvb2xkb3duID0gMDtcbiAgfVxuXG4gIGRlY2lkZShcbiAgICBtZTogRmlnaHRlckVudGl0eSxcbiAgICBvcHA6IEZpZ2h0ZXJFbnRpdHksXG4gICAgcHJvamVjdGlsZXM6IFByb2plY3RpbGVFbnRpdHlbXVxuICApOiBJbnB1dFN0YXRlIHtcbiAgICBjb25zdCBpbnAgPSBlbXB0eUlucHV0KCk7XG4gICAgY29uc3QgZHggPSBvcHAueCAtIG1lLng7XG4gICAgY29uc3QgZGlzdCA9IE1hdGguYWJzKGR4KTtcbiAgICBjb25zdCB0b3dhcmRMZWZ0ID0gZHggPCAwO1xuXG4gICAgaWYgKHRoaXMucmVhY3Rpb25Db29sZG93biA+IDApIHRoaXMucmVhY3Rpb25Db29sZG93bi0tO1xuXG4gICAgLy8gMS4gRGVmZW5zaXZlIHJlYWN0aW9uIHRvIGluY29taW5nIGxhdWtpIG9yIHByZXNzdXJlIGNvb2tlclxuICAgIGNvbnN0IHRocmVhdFByb2ogPSBwcm9qZWN0aWxlcy5maW5kKFxuICAgICAgKHApID0+XG4gICAgICAgIHAub3duZXJJbmRleCAhPT0gbWUuaW5kZXggJiZcbiAgICAgICAgTWF0aC5hYnMocC54IC0gbWUueCkgPCAyODAgJiZcbiAgICAgICAgTWF0aC5zaWduKHAudngpID09PSBNYXRoLnNpZ24obWUueCAtIHAueClcbiAgICApO1xuICAgIGlmICh0aHJlYXRQcm9qICYmIG1lLmdyb3VuZGVkICYmIHRoaXMucmVhY3Rpb25Db29sZG93biA9PT0gMCkge1xuICAgICAgY29uc3QgciA9IE1hdGgucmFuZG9tKCk7XG4gICAgICBpZiAociA8IDAuNDIpIHtcbiAgICAgICAgaW5wLnVwID0gdHJ1ZTtcbiAgICAgICAgaWYgKHRvd2FyZExlZnQpIGlucC5sZWZ0ID0gdHJ1ZTtcbiAgICAgICAgZWxzZSBpbnAucmlnaHQgPSB0cnVlO1xuICAgICAgICB0aGlzLnJlYWN0aW9uQ29vbGRvd24gPSAyODtcbiAgICAgICAgcmV0dXJuIGlucDtcbiAgICAgIH0gZWxzZSBpZiAociA8IDAuNzgpIHtcbiAgICAgICAgaW5wLmJsb2NrID0gdHJ1ZTtcbiAgICAgICAgdGhpcy5ob2xkQWN0aW9uID0gJ2Jsb2NrJztcbiAgICAgICAgdGhpcy5kZWNpc2lvblRpbWVyID0gMTg7XG4gICAgICAgIHRoaXMucmVhY3Rpb25Db29sZG93biA9IDIwO1xuICAgICAgICByZXR1cm4gaW5wO1xuICAgICAgfVxuICAgIH1cblxuICAgIC8vIDIuIERlZmVuc2l2ZSByZWFjdGlvbiB3aGVuIG9wcG9uZW50IGlzIGFjdGl2ZWx5IHN3aW5naW5nIGNsb3NlIGJ5XG4gICAgaWYgKG9wcC5zdGF0ZSA9PT0gJ2F0dGFjaycgJiYgZGlzdCA8IDIwMCAmJiBtZS5ncm91bmRlZCAmJiB0aGlzLnJlYWN0aW9uQ29vbGRvd24gPT09IDApIHtcbiAgICAgIGlmIChNYXRoLnJhbmRvbSgpIDwgMC40NSkge1xuICAgICAgICBpbnAuYmxvY2sgPSB0cnVlO1xuICAgICAgICB0aGlzLmhvbGRBY3Rpb24gPSAnYmxvY2snO1xuICAgICAgICB0aGlzLmRlY2lzaW9uVGltZXIgPSAxNjtcbiAgICAgICAgdGhpcy5yZWFjdGlvbkNvb2xkb3duID0gMjQ7XG4gICAgICAgIHJldHVybiBpbnA7XG4gICAgICB9XG4gICAgfVxuXG4gICAgLy8gMy4gUmUtZXZhbHVhdGUgdGFjdGljYWwgcGxhbiBwZXJpb2RpY2FsbHlcbiAgICB0aGlzLmRlY2lzaW9uVGltZXItLTtcbiAgICBpZiAodGhpcy5kZWNpc2lvblRpbWVyIDw9IDApIHtcbiAgICAgIHRoaXMuZGVjaXNpb25UaW1lciA9IDE0ICsgTWF0aC5mbG9vcihNYXRoLnJhbmRvbSgpICogMTgpO1xuXG4gICAgICAvLyBVbmxlYXNoIHNwZWNpYWwgd2hlbiBTVVBFUiBiYXIgaXMgZnVsbCFcbiAgICAgIGlmIChtZS5zdXBlck1ldGVyID49IG1lLm1heFN1cGVyICYmIGRpc3QgPiAxNTAgJiYgZGlzdCA8IDY4MCAmJiBtZS5ncm91bmRlZCAmJiBNYXRoLnJhbmRvbSgpIDwgMC41OCkge1xuICAgICAgICBpbnAuc3BlY2lhbCA9IHRydWU7XG4gICAgICAgIHJldHVybiBpbnA7XG4gICAgICB9XG5cbiAgICAgIGlmIChkaXN0IDwgMTY1KSB7XG4gICAgICAgIGNvbnN0IHIgPSBNYXRoLnJhbmRvbSgpO1xuICAgICAgICBpZiAociA8IDAuNDIpIHtcbiAgICAgICAgICBpbnAuaGl0ID0gdHJ1ZTtcbiAgICAgICAgfSBlbHNlIGlmIChyIDwgMC43NCkge1xuICAgICAgICAgIGlucC5raWNrID0gdHJ1ZTtcbiAgICAgICAgfSBlbHNlIGlmIChyIDwgMC44OCkge1xuICAgICAgICAgIHRoaXMuaG9sZEFjdGlvbiA9ICdibG9jayc7XG4gICAgICAgIH0gZWxzZSB7XG4gICAgICAgICAgdGhpcy5ob2xkQWN0aW9uID0gJ3JldHJlYXQnO1xuICAgICAgICB9XG4gICAgICB9IGVsc2UgaWYgKGRpc3QgPCAzNDApIHtcbiAgICAgICAgY29uc3QgciA9IE1hdGgucmFuZG9tKCk7XG4gICAgICAgIGlmIChyIDwgMC41Nikge1xuICAgICAgICAgIHRoaXMuaG9sZEFjdGlvbiA9ICdhcHByb2FjaCc7XG4gICAgICAgIH0gZWxzZSBpZiAociA8IDAuNzIpIHtcbiAgICAgICAgICBpbnAuaGl0ID0gdHJ1ZTtcbiAgICAgICAgfSBlbHNlIGlmIChyIDwgMC44Nikge1xuICAgICAgICAgIGlucC51cCA9IHRydWU7XG4gICAgICAgICAgaWYgKHRvd2FyZExlZnQpIGlucC5sZWZ0ID0gdHJ1ZTtcbiAgICAgICAgICBlbHNlIGlucC5yaWdodCA9IHRydWU7XG4gICAgICAgIH0gZWxzZSB7XG4gICAgICAgICAgdGhpcy5ob2xkQWN0aW9uID0gJ3JldHJlYXQnO1xuICAgICAgICB9XG4gICAgICB9IGVsc2Uge1xuICAgICAgICBjb25zdCByID0gTWF0aC5yYW5kb20oKTtcbiAgICAgICAgaWYgKHIgPCAwLjc4KSB7XG4gICAgICAgICAgdGhpcy5ob2xkQWN0aW9uID0gJ2FwcHJvYWNoJztcbiAgICAgICAgfSBlbHNlIHtcbiAgICAgICAgICB0aGlzLmhvbGRBY3Rpb24gPSAnaWRsZSc7XG4gICAgICAgIH1cbiAgICAgIH1cbiAgICB9XG5cbiAgICAvLyBBaXIgYXR0YWNrIGlmIGp1bXBpbmcgY2xvc2UgdG8gb3Bwb25lbnRcbiAgICBpZiAoIW1lLmdyb3VuZGVkICYmIGRpc3QgPCAxNzUgJiYgbWUudnkgPiAtMTIwICYmIE1hdGgucmFuZG9tKCkgPCAwLjIyKSB7XG4gICAgICBpbnAuaGl0ID0gdHJ1ZTtcbiAgICB9XG5cbiAgICAvLyBFeGVjdXRlIHN1c3RhaW5lZCBtb3ZlbWVudC9ndWFyZCBhY3Rpb25cbiAgICBpZiAodGhpcy5ob2xkQWN0aW9uID09PSAnYXBwcm9hY2gnKSB7XG4gICAgICBpZiAodG93YXJkTGVmdCkgaW5wLmxlZnQgPSB0cnVlO1xuICAgICAgZWxzZSBpbnAucmlnaHQgPSB0cnVlO1xuICAgIH0gZWxzZSBpZiAodGhpcy5ob2xkQWN0aW9uID09PSAncmV0cmVhdCcpIHtcbiAgICAgIGlmICh0b3dhcmRMZWZ0KSBpbnAucmlnaHQgPSB0cnVlO1xuICAgICAgZWxzZSBpbnAubGVmdCA9IHRydWU7XG4gICAgfSBlbHNlIGlmICh0aGlzLmhvbGRBY3Rpb24gPT09ICdibG9jaycpIHtcbiAgICAgIGlucC5ibG9jayA9IHRydWU7XG4gICAgfVxuXG4gICAgcmV0dXJuIGlucDtcbiAgfVxufVxuIiwgImltcG9ydCBQaGFzZXIgZnJvbSAncGhhc2VyJztcbmltcG9ydCB7IEFmdGVyaW1hZ2UsIEZpZ2h0ZXJFbnRpdHksIEZpZ2h0ZXJJZCB9IGZyb20gJy4uL3R5cGVzJztcbmltcG9ydCB7IEZJR0hURVJfU1BFQ1MsIEdST1VORF9ZIH0gZnJvbSAnLi4vZGF0YS9tb3Zlcyc7XG5cbmNvbnN0IFBPU0VfT1JJR0lOX1ggPSAwLjU7XG5jb25zdCBQT1NFX09SSUdJTl9ZID0gNDk2IC8gNTEyO1xuXG5pbnRlcmZhY2UgRmlnaHRlclZpc3VhbFRyYWNrIHtcbiAgc3ByaXRlOiBQaGFzZXIuR2FtZU9iamVjdHMuSW1hZ2U7XG4gIHdlYXBvblNwcml0ZTogUGhhc2VyLkdhbWVPYmplY3RzLkltYWdlO1xuICBzcGVjaWFsUHJvcDogUGhhc2VyLkdhbWVPYmplY3RzLkltYWdlO1xuICB2aWN0b3J5SGVhZDogUGhhc2VyLkdhbWVPYmplY3RzLkltYWdlO1xuICBhY3RpdmVLZXk6IHN0cmluZztcbn1cblxuZXhwb3J0IGNsYXNzIEZpZ2h0ZXJSaWcge1xuICBwcml2YXRlIHNjZW5lOiBQaGFzZXIuU2NlbmU7XG4gIHByaXZhdGUgdW5kZXJHZng6IFBoYXNlci5HYW1lT2JqZWN0cy5HcmFwaGljcztcbiAgcHJpdmF0ZSBvdmVyR2Z4OiBQaGFzZXIuR2FtZU9iamVjdHMuR3JhcGhpY3M7XG4gIHByaXZhdGUgdHJhY2tzOiBbRmlnaHRlclZpc3VhbFRyYWNrLCBGaWdodGVyVmlzdWFsVHJhY2tdO1xuXG4gIGNvbnN0cnVjdG9yKFxuICAgIHNjZW5lOiBQaGFzZXIuU2NlbmUsXG4gICAgcGFyZW50Q29udGFpbmVyOiBQaGFzZXIuR2FtZU9iamVjdHMuQ29udGFpbmVyLFxuICAgIGRlcHRoID0gMjBcbiAgKSB7XG4gICAgdGhpcy5zY2VuZSA9IHNjZW5lO1xuXG4gICAgdGhpcy51bmRlckdmeCA9IHNjZW5lLmFkZC5ncmFwaGljcygpLnNldERlcHRoKGRlcHRoIC0gMSk7XG4gICAgdGhpcy5vdmVyR2Z4ID0gc2NlbmUuYWRkLmdyYXBoaWNzKCkuc2V0RGVwdGgoZGVwdGggKyAzKTtcbiAgICBwYXJlbnRDb250YWluZXIuYWRkKHRoaXMudW5kZXJHZngpO1xuXG4gICAgY29uc3QgbWFrZVRyYWNrID0gKFxuICAgICAgcHJlZml4OiBGaWdodGVySWQsXG4gICAgICB3ZWFwb25LZXk6IHN0cmluZyxcbiAgICAgIHNwZWNpYWxQcm9wS2V5OiBzdHJpbmcsXG4gICAgICB4OiBudW1iZXJcbiAgICApOiBGaWdodGVyVmlzdWFsVHJhY2sgPT4ge1xuICAgICAgY29uc3Qgc3ByID0gc2NlbmUuYWRkXG4gICAgICAgIC5pbWFnZSh4LCBHUk9VTkRfWSwgYCR7cHJlZml4fV93YWxrXzBgKVxuICAgICAgICAuc2V0T3JpZ2luKFBPU0VfT1JJR0lOX1gsIFBPU0VfT1JJR0lOX1kpXG4gICAgICAgIC5zZXREZXB0aChkZXB0aCk7XG4gICAgICBjb25zdCB3ZWFwb24gPSBzY2VuZS5hZGRcbiAgICAgICAgLmltYWdlKHgsIEdST1VORF9ZIC0gMTIwLCB3ZWFwb25LZXkpXG4gICAgICAgIC5zZXRPcmlnaW4oMC4xNSwgMC41KVxuICAgICAgICAuc2V0RGVwdGgoZGVwdGggKyAxKVxuICAgICAgICAuc2V0VmlzaWJsZShmYWxzZSk7XG4gICAgICBjb25zdCBzcGVjUHJvcCA9IHNjZW5lLmFkZFxuICAgICAgICAuaW1hZ2UoeCwgR1JPVU5EX1kgLSAxNzAsIHNwZWNpYWxQcm9wS2V5KVxuICAgICAgICAuc2V0T3JpZ2luKDAuNSwgMC41KVxuICAgICAgICAuc2V0RGVwdGgoZGVwdGggKyAyKVxuICAgICAgICAuc2V0VmlzaWJsZShmYWxzZSk7XG4gICAgICBjb25zdCB2aWN0b3J5SGVhZEtleSA9XG4gICAgICAgIHByZWZpeCA9PT0gJ3ByYWRoYW4nID8gJ3BvcnRyYWl0X3ByYWRoYW5fbm9ybWFsJyA6ICdwb3J0cmFpdF9iYW5yYWthc19hbHQnO1xuICAgICAgY29uc3QgdmljdG9yeUhlYWQgPSBzY2VuZS5hZGRcbiAgICAgICAgLmltYWdlKHgsIEdST1VORF9ZIC0gMTk2LCB2aWN0b3J5SGVhZEtleSlcbiAgICAgICAgLnNldE9yaWdpbigwLjUsIDAuOClcbiAgICAgICAgLnNldERlcHRoKGRlcHRoICsgMilcbiAgICAgICAgLnNldFZpc2libGUoZmFsc2UpO1xuXG4gICAgICBwYXJlbnRDb250YWluZXIuYWRkKFtzcHIsIHdlYXBvbiwgc3BlY1Byb3AsIHZpY3RvcnlIZWFkXSk7XG4gICAgICByZXR1cm4ge1xuICAgICAgICBzcHJpdGU6IHNwcixcbiAgICAgICAgd2VhcG9uU3ByaXRlOiB3ZWFwb24sXG4gICAgICAgIHNwZWNpYWxQcm9wOiBzcGVjUHJvcCxcbiAgICAgICAgdmljdG9yeUhlYWQsXG4gICAgICAgIGFjdGl2ZUtleTogYCR7cHJlZml4fV93YWxrXzBgLFxuICAgICAgfTtcbiAgICB9O1xuXG4gICAgdGhpcy50cmFja3MgPSBbXG4gICAgICBtYWtlVHJhY2soJ3ByYWRoYW4nLCAncHJvcF9iYW1ib28nLCAncHJvcF9sYXVraScsIDM2MCksXG4gICAgICBtYWtlVHJhY2soJ2JhbnJha2FzJywgJ3Byb3BfYnJvb20nLCAncHJvcF9jb29rZXInLCA5MjApLFxuICAgIF07XG4gICAgcGFyZW50Q29udGFpbmVyLmFkZCh0aGlzLm92ZXJHZngpO1xuICB9XG5cbiAgZGVzdHJveSgpOiB2b2lkIHtcbiAgICB0aGlzLnVuZGVyR2Z4LmRlc3Ryb3koKTtcbiAgICB0aGlzLm92ZXJHZnguZGVzdHJveSgpO1xuICAgIGZvciAoY29uc3QgdCBvZiB0aGlzLnRyYWNrcykge1xuICAgICAgdC5zcHJpdGUuZGVzdHJveSgpO1xuICAgICAgdC53ZWFwb25TcHJpdGUuZGVzdHJveSgpO1xuICAgICAgdC5zcGVjaWFsUHJvcC5kZXN0cm95KCk7XG4gICAgICB0LnZpY3RvcnlIZWFkLmRlc3Ryb3koKTtcbiAgICB9XG4gIH1cblxuICBwcml2YXRlIHNldFBvc2UodHJhY2s6IEZpZ2h0ZXJWaXN1YWxUcmFjaywgdGV4S2V5OiBzdHJpbmcpOiB2b2lkIHtcbiAgICBpZiAodHJhY2suYWN0aXZlS2V5ICE9PSB0ZXhLZXkgJiYgdGhpcy5zY2VuZS50ZXh0dXJlcy5leGlzdHModGV4S2V5KSkge1xuICAgICAgdHJhY2suc3ByaXRlLnNldFRleHR1cmUodGV4S2V5KTtcbiAgICAgIHRyYWNrLmFjdGl2ZUtleSA9IHRleEtleTtcbiAgICB9XG4gIH1cblxuICByZW5kZXIoXG4gICAgZmlnaHRlcnM6IFtGaWdodGVyRW50aXR5LCBGaWdodGVyRW50aXR5XSxcbiAgICBfYWZ0ZXJpbWFnZXM6IEFmdGVyaW1hZ2VbXSxcbiAgICB0aW1lOiBudW1iZXIsXG4gICAgaGl0c3RvcEZyYW1lczogbnVtYmVyXG4gICk6IHZvaWQge1xuICAgIHRoaXMudW5kZXJHZnguY2xlYXIoKTtcbiAgICB0aGlzLm92ZXJHZnguY2xlYXIoKTtcblxuICAgIGZvciAobGV0IGkgPSAwOyBpIDwgMjsgaSsrKSB7XG4gICAgICB0aGlzLnVwZGF0ZUZpZ2h0ZXJWaXN1YWwoZmlnaHRlcnNbaV0sIHRoaXMudHJhY2tzW2ldLCB0aW1lLCBoaXRzdG9wRnJhbWVzKTtcbiAgICB9XG4gIH1cblxuICBwcml2YXRlIHVwZGF0ZUZpZ2h0ZXJWaXN1YWwoXG4gICAgZjogRmlnaHRlckVudGl0eSxcbiAgICB0cmFjazogRmlnaHRlclZpc3VhbFRyYWNrLFxuICAgIHRpbWU6IG51bWJlcixcbiAgICBoaXRzdG9wRnJhbWVzOiBudW1iZXJcbiAgKTogdm9pZCB7XG4gICAgY29uc3Qgc3ByID0gdHJhY2suc3ByaXRlO1xuICAgIGNvbnN0IHdlYXBvbiA9IHRyYWNrLndlYXBvblNwcml0ZTtcbiAgICBjb25zdCBzcGVjUHJvcCA9IHRyYWNrLnNwZWNpYWxQcm9wO1xuICAgIGNvbnN0IHZpY3RvcnlIZWFkID0gdHJhY2sudmljdG9yeUhlYWQ7XG4gICAgY29uc3QgcCA9IGYuaWQ7XG4gICAgY29uc3QgZGlyID0gZi5mYWNpbmc7XG5cbiAgICB3ZWFwb24uc2V0VmlzaWJsZShmYWxzZSk7XG4gICAgc3BlY1Byb3Auc2V0VmlzaWJsZShmYWxzZSk7XG4gICAgdmljdG9yeUhlYWQuc2V0VmlzaWJsZShmYWxzZSk7XG5cbiAgICAvLyAxLiBXYXJtIGFmdGVybm9vbiBncm91bmQgY29udGFjdCBzaGFkb3dcbiAgICBjb25zdCBncm91bmREaXN0ID0gTWF0aC5tYXgoMCwgR1JPVU5EX1kgLSBmLnkpO1xuICAgIGNvbnN0IHNoYWRvd1NjYWxlID0gTWF0aC5tYXgoMC40MiwgMSAtIGdyb3VuZERpc3QgLyAzODApO1xuICAgIHRoaXMudW5kZXJHZnguZmlsbFN0eWxlKDB4M2EyNDEwLCAwLjM0ICogc2hhZG93U2NhbGUpO1xuICAgIHRoaXMudW5kZXJHZnguZmlsbEVsbGlwc2UoXG4gICAgICBmLngsXG4gICAgICBHUk9VTkRfWSAtIDIsXG4gICAgICAxNDggKiBzaGFkb3dTY2FsZSxcbiAgICAgIDIwICogc2hhZG93U2NhbGVcbiAgICApO1xuXG4gICAgLy8gMi4gU2VsZWN0IHBvc2UgKyBjb21pYyBwcm9jZWR1cmFsIHBvbGlzaCFcbiAgICBsZXQgb2Zmc2V0WCA9IDA7XG4gICAgbGV0IG9mZnNldFkgPSAwO1xuICAgIGxldCBzY2FsZVggPSAxLjA7XG4gICAgbGV0IHNjYWxlWSA9IDEuMDtcbiAgICBsZXQgYW5nbGVEZWcgPSAwO1xuXG4gICAgaWYgKGYuc3RhdGUgPT09ICdpZGxlJykge1xuICAgICAgLy8gUmVhZHkgc3RhbmNlIGhvbGRpbmcgdGhpbiBiYW1ib28gc3RpY2sgKFByYWRoYW4pIG9yIGJyb29tIChCYW5yYWthcylcbiAgICAgIHRoaXMuc2V0UG9zZSh0cmFjaywgYCR7cH1fd2Fsa18wYCk7XG4gICAgICBjb25zdCBicmVhdGggPSBNYXRoLnNpbih0aW1lICogMC4wMDU1ICsgZi5pbmRleCAqIDEuNCk7XG4gICAgICBzY2FsZVkgPSAxLjAgKyBicmVhdGggKiAwLjAyNDtcbiAgICAgIHNjYWxlWCA9IDEuMCAtIGJyZWF0aCAqIDAuMDE0O1xuICAgICAgb2Zmc2V0WSA9IC1NYXRoLm1heCgwLCBicmVhdGgpICogMi4yO1xuICAgIH0gZWxzZSBpZiAoZi5zdGF0ZSA9PT0gJ3ZpY3RvcnknKSB7XG4gICAgICAvLyBSZXBsYWNlIHRoZSB3aW5uaW5nIGZpZ2h0ZXIncyBmYWNlIG9uIHRoZWlyIHN0YW5kaW5nIHNwcml0ZSB3aXRoIHRoZSBzbWlsZXkgd29iYmx5IGhlYWQhXG4gICAgICB0aGlzLnNldFBvc2UodHJhY2ssIGAke3B9X3ZpY3RvcnlfYm9keWApO1xuICAgICAgY29uc3QgYm91bmNlID0gTWF0aC5hYnMoTWF0aC5zaW4odGltZSAqIDAuMDA5KSk7XG4gICAgICBvZmZzZXRZID0gLWJvdW5jZSAqIDEyO1xuICAgICAgc2NhbGVZID0gMS4wICsgYm91bmNlICogMC4wMztcbiAgICAgIGNvbnN0IGdsb3cgPSAwLjI1ICsgMC4xNCAqIE1hdGguc2luKHRpbWUgKiAwLjAxKTtcbiAgICAgIHRoaXMudW5kZXJHZnguZmlsbFN0eWxlKEZJR0hURVJfU1BFQ1NbZi5pZF0uYWNjZW50Q29sb3IsIGdsb3cpO1xuICAgICAgdGhpcy51bmRlckdmeC5maWxsRWxsaXBzZShmLngsIEdST1VORF9ZICsgMiwgMTc1LCAzMik7XG5cbiAgICAgIGNvbnN0IHdvYkFuZ2xlID0gTWF0aC5zaW4odGltZSAqIDAuMDE0KSAqIDE2O1xuICAgICAgY29uc3Qgc3F1YXNoID0gTWF0aC5zaW4odGltZSAqIDAuMDIyKSAqIDAuMTtcbiAgICAgIGNvbnN0IGhlYWRTaXplID0gNzY7XG4gICAgICBjb25zdCBuZWNrWCA9IGYueCArIG9mZnNldFggKyAocCA9PT0gJ3ByYWRoYW4nID8gMTEgOiA2KSAqIGRpcjtcbiAgICAgIGNvbnN0IG5lY2tZID0gZi55ICsgb2Zmc2V0WSAtIChwID09PSAncHJhZGhhbicgPyAxOTIgOiAxOTApICogc2NhbGVZO1xuICAgICAgdmljdG9yeUhlYWRcbiAgICAgICAgLnNldFZpc2libGUodHJ1ZSlcbiAgICAgICAgLnNldFBvc2l0aW9uKG5lY2tYLCBuZWNrWSlcbiAgICAgICAgLnNldEZsaXBYKGRpciA9PT0gLTEpXG4gICAgICAgIC5zZXREaXNwbGF5U2l6ZShoZWFkU2l6ZSAqICgxICsgc3F1YXNoKSwgaGVhZFNpemUgKiAoMSAtIHNxdWFzaCkpXG4gICAgICAgIC5zZXRBbmdsZSh3b2JBbmdsZSk7XG4gICAgfSBlbHNlIGlmIChmLnN0YXRlID09PSAnd2FsaycpIHtcbiAgICAgIC8vIE5vcm1hbCA2LWZyYW1lIHN0cmlkZSB3YWxrIGN5Y2xlIHdpdGggYSBmdW5ueS9qYXVudHkgY29taWMgYm91bmNlICYgc3dheSFcbiAgICAgIGNvbnN0IHdhbGtpbmdCYWNrd2FyZCA9IGYudnggKiBkaXIgPCAtNTtcbiAgICAgIGNvbnN0IHJhd0lkeCA9IE1hdGguZmxvb3IoZi5zdGF0ZUZyYW1lIC8gNSkgJSA2O1xuICAgICAgY29uc3QgZnJhbWVJZHggPSB3YWxraW5nQmFja3dhcmQgPyA2IC0gcmF3SWR4IDogcmF3SWR4ICsgMTtcbiAgICAgIHRoaXMuc2V0UG9zZSh0cmFjaywgYCR7cH1fd2Fsa18ke2ZyYW1lSWR4fWApO1xuXG4gICAgICBjb25zdCBwaGFzZSA9IChmLnN0YXRlRnJhbWUgLyA1KSAqIChNYXRoLlBJIC8gMyk7XG4gICAgICBjb25zdCBzdGVwQm9iID0gTWF0aC5hYnMoTWF0aC5zaW4ocGhhc2UpKTtcbiAgICAgIGNvbnN0IGNvbWljU3dheSA9IE1hdGguc2luKHBoYXNlKTtcbiAgICAgIG9mZnNldFkgPSAtc3RlcEJvYiAqIDUuNTtcbiAgICAgIGFuZ2xlRGVnID0gY29taWNTd2F5ICogMi44ICsgKHdhbGtpbmdCYWNrd2FyZCA/IC0xLjUgOiAxLjUpICogZGlyO1xuICAgICAgc2NhbGVYID0gMS4wICsgKDEgLSBzdGVwQm9iKSAqIDAuMDI7XG4gICAgICBzY2FsZVkgPSAxLjAgLSAoMSAtIHN0ZXBCb2IpICogMC4wMjtcbiAgICB9IGVsc2UgaWYgKGYuc3RhdGUgPT09ICdqdW1wJykge1xuICAgICAgdGhpcy5zZXRQb3NlKHRyYWNrLCBgJHtwfV9raWNrYCk7XG4gICAgICBhbmdsZURlZyA9IChmLnZ5IDwgMCA/IC03IDogOCkgKiBkaXI7XG4gICAgICBzY2FsZVkgPSBmLnZ5IDwgMCA/IDEuMDQgOiAwLjk2O1xuICAgIH0gZWxzZSBpZiAoZi5zdGF0ZSA9PT0gJ2Jsb2NrJyB8fCBmLnN0YXRlID09PSAnYmxvY2tzdHVuJykge1xuICAgICAgdGhpcy5zZXRQb3NlKHRyYWNrLCBgJHtwfV9ibG9ja2ApO1xuICAgICAgaWYgKGYuc3RhdGUgPT09ICdibG9ja3N0dW4nKSB7XG4gICAgICAgIG9mZnNldFggPSAtOSAqIGRpciArIChmLnN0YXRlRnJhbWUgJSAyID09PSAwID8gMyA6IC0zKTtcbiAgICAgICAgYW5nbGVEZWcgPSAtNyAqIGRpcjtcbiAgICAgICAgc2NhbGVYID0gMC45NTtcbiAgICAgICAgc2NhbGVZID0gMS4wNDtcbiAgICAgIH1cbiAgICB9IGVsc2UgaWYgKGYuc3RhdGUgPT09ICdoaXRzdHVuJyB8fCBmLnN0YXRlID09PSAnc3R1bm5lZCcpIHtcbiAgICAgIC8vIFRpbHQgYmFjayAmIGZsYWlsIGNvbWljYWxseSB3aGVuIGhpdCFcbiAgICAgIHRoaXMuc2V0UG9zZSh0cmFjaywgYCR7cH1faHVydGApO1xuICAgICAgY29uc3QgZmxhaWwgPSBNYXRoLnNpbih0aW1lICogMC4wNDUpICogNjtcbiAgICAgIGFuZ2xlRGVnID0gLTEzICogZGlyICsgZmxhaWw7XG4gICAgICBvZmZzZXRYID0gLTEwICogZGlyICsgKGhpdHN0b3BGcmFtZXMgPiAwID8gKGhpdHN0b3BGcmFtZXMgJSAyID09PSAwID8gNSA6IC01KSA6IDApO1xuICAgICAgb2Zmc2V0WSA9IC1NYXRoLmFicyhNYXRoLnNpbih0aW1lICogMC4wMzUpKSAqIDU7XG5cbiAgICAgIC8vIFNwaW5uaW5nIGNvbWljIGRpenp5IHN0YXJzIHdoZW4gc3R1bm5lZCBieSBDb29rZXIgVGFudHJ1bSFcbiAgICAgIGlmIChmLnN0YXRlID09PSAnc3R1bm5lZCcpIHtcbiAgICAgICAgdGhpcy5kcmF3RGl6enlTdGFycyhmLngsIGYueSAtIDIxNiwgdGltZSk7XG4gICAgICB9XG4gICAgfSBlbHNlIGlmIChmLnN0YXRlID09PSAna25vY2tkb3duJyB8fCBmLnN0YXRlID09PSAnZGVmZWF0Jykge1xuICAgICAgdGhpcy5zZXRQb3NlKHRyYWNrLCBgJHtwfV9rb2ApO1xuICAgICAgaWYgKCFmLmdyb3VuZGVkKSB7XG4gICAgICAgIGFuZ2xlRGVnID0gLTE4ICogZGlyO1xuICAgICAgfVxuICAgIH0gZWxzZSBpZiAoZi5zdGF0ZSA9PT0gJ3dha2V1cCcpIHtcbiAgICAgIHRoaXMuc2V0UG9zZSh0cmFjaywgYCR7cH1fd2Fsa18wYCk7XG4gICAgICBjb25zdCBwcm9nID0gTWF0aC5taW4oMSwgZi5zdGF0ZUZyYW1lIC8gMTYpO1xuICAgICAgc2NhbGVZID0gMC43MiArIDAuMjggKiBwcm9nO1xuICAgICAgYW5nbGVEZWcgPSAoMSAtIHByb2cpICogLTE0ICogZGlyO1xuICAgIH0gZWxzZSBpZiAoZi5zdGF0ZSA9PT0gJ2F0dGFjaycgJiYgZi5jdXJyZW50TW92ZSkge1xuICAgICAgY29uc3QgbW92ZSA9IEZJR0hURVJfU1BFQ1NbZi5pZF0ubW92ZXNbZi5jdXJyZW50TW92ZV07XG4gICAgICBjb25zdCBzZiA9IGYuc3RhdGVGcmFtZTtcblxuICAgICAgaWYgKGYuY3VycmVudE1vdmUgPT09ICdoaXQnIHx8IGYuY3VycmVudE1vdmUgPT09ICdhaXJBdHRhY2snKSB7XG4gICAgICAgIC8vIE5vcm1hbCBoYW5kIHdlYXBvbiBhdHRhY2s6IFRoaW4gYmFtYm9vIHN0aWNrIGZvciBQcmFkaGFuIEppLCBCcm9vbSBmb3IgQmFucmFrYXMhXG4gICAgICAgIHdlYXBvbi5zZXRWaXNpYmxlKHRydWUpLnNldEZsaXBYKGRpciA9PT0gLTEpO1xuICAgICAgICBpZiAocCA9PT0gJ3ByYWRoYW4nKSB7XG4gICAgICAgICAgLy8gVGhpbiBiYW1ib28gc3RpY2sgcHJvcG9ydGlvblxuICAgICAgICAgIHdlYXBvbi5zZXRTY2FsZSgwLjYyLCAwLjQyKTtcbiAgICAgICAgfSBlbHNlIHtcbiAgICAgICAgICAvLyBWaWxsYWdlIGJyb29tIHByb3BvcnRpb25cbiAgICAgICAgICB3ZWFwb24uc2V0U2NhbGUoMC41NiwgMC41Nik7XG4gICAgICAgIH1cblxuICAgICAgICBpZiAoc2YgPCBtb3ZlLnN0YXJ0dXApIHtcbiAgICAgICAgICAvLyBMb25nIGNvbWljIHdpbmQtdXAgY29pbCBiYWNrIVxuICAgICAgICAgIGNvbnN0IHByb2cgPSBzZiAvIE1hdGgubWF4KDEsIG1vdmUuc3RhcnR1cCk7XG4gICAgICAgICAgdGhpcy5zZXRQb3NlKHRyYWNrLCBgJHtwfV93aW5kdXBgKTtcbiAgICAgICAgICBjb25zdCBzaGFrZSA9IE1hdGguc2luKHNmICogMS45KSAqIDIuNTtcbiAgICAgICAgICBvZmZzZXRYID0gLWRpciAqIDE2ICogcHJvZyArIHNoYWtlO1xuICAgICAgICAgIGFuZ2xlRGVnID0gLWRpciAqIDEwICogcHJvZztcbiAgICAgICAgICBzY2FsZVggPSAxIC0gMC4wNSAqIHByb2c7XG4gICAgICAgICAgc2NhbGVZID0gMSArIDAuMDUgKiBwcm9nO1xuXG4gICAgICAgICAgLy8gUG9zaXRpb24gdGhpbiBiYW1ib28gc3RpY2sgLyBicm9vbSByYWlzZWQgcmlnaHQgaW4gZmlnaHRlcidzIGhhbmRzXG4gICAgICAgICAgY29uc3QgaGFuZFggPSBwID09PSAncHJhZGhhbicgPyBmLnggKyBvZmZzZXRYIC0gZGlyICogMjAgOiBmLnggKyBvZmZzZXRYIC0gZGlyICogMjY7XG4gICAgICAgICAgY29uc3QgaGFuZFkgPSBwID09PSAncHJhZGhhbicgPyBmLnkgLSAxOTQgOiBmLnkgLSAxNzA7XG4gICAgICAgICAgY29uc3Qgd2luZEFuZyA9IHAgPT09ICdwcmFkaGFuJyA/IC0xMTUgLSBwcm9nICogMjIgOiAtMjYgLSBwcm9nICogMTg7XG4gICAgICAgICAgd2VhcG9uXG4gICAgICAgICAgICAuc2V0UG9zaXRpb24oaGFuZFgsIGhhbmRZKVxuICAgICAgICAgICAgLnNldE9yaWdpbihkaXIgPT09IDEgPyAwLjE0IDogMC44NiwgMC41KVxuICAgICAgICAgICAgLnNldEFuZ2xlKGRpciA9PT0gMSA/IHdpbmRBbmcgOiAtd2luZEFuZyk7XG4gICAgICAgIH0gZWxzZSBpZiAoc2YgPCBtb3ZlLnN0YXJ0dXAgKyBtb3ZlLmFjdGl2ZSkge1xuICAgICAgICAgIC8vIEZvcndhcmQgbHVuZ2UgKyBvdmVyc2hvb3RpbmcgY29taWMgc3dpbmchXG4gICAgICAgICAgY29uc3QgcHJvZyA9IChzZiAtIG1vdmUuc3RhcnR1cCkgLyBNYXRoLm1heCgxLCBtb3ZlLmFjdGl2ZSk7XG4gICAgICAgICAgdGhpcy5zZXRQb3NlKHRyYWNrLCBgJHtwfV9zd2luZ2ApO1xuICAgICAgICAgIG9mZnNldFggPSBkaXIgKiAoMjQgKyBwcm9nICogOCk7XG4gICAgICAgICAgYW5nbGVEZWcgPSBkaXIgKiAoOCArIHByb2cgKiA4KTtcbiAgICAgICAgICBzY2FsZVggPSAxLjA3O1xuICAgICAgICAgIHNjYWxlWSA9IDAuOTQ7XG5cbiAgICAgICAgICAvLyBTd2luZyB3ZWFwb24gZGlyZWN0bHkgZnJvbSBleHRlbmRlZCBoYW5kc1xuICAgICAgICAgIGNvbnN0IGhhbmRYID0gcCA9PT0gJ3ByYWRoYW4nID8gZi54ICsgb2Zmc2V0WCArIGRpciAqIDI4IDogZi54ICsgb2Zmc2V0WCArIGRpciAqIDMyO1xuICAgICAgICAgIGNvbnN0IGhhbmRZID0gcCA9PT0gJ3ByYWRoYW4nID8gZi55IC0gMTU4ICsgcHJvZyAqIDE0IDogZi55IC0gMTQ4ICsgcHJvZyAqIDE0O1xuICAgICAgICAgIGNvbnN0IHN3aW5nQW5nID0gcCA9PT0gJ3ByYWRoYW4nID8gLTQwICsgcHJvZyAqIDkyIDogLTI4ICsgcHJvZyAqIDUyO1xuICAgICAgICAgIHdlYXBvblxuICAgICAgICAgICAgLnNldFBvc2l0aW9uKGhhbmRYLCBoYW5kWSlcbiAgICAgICAgICAgIC5zZXRPcmlnaW4oZGlyID09PSAxID8gMC4xNCA6IDAuODYsIDAuNSlcbiAgICAgICAgICAgIC5zZXRBbmdsZShkaXIgPT09IDEgPyBzd2luZ0FuZyA6IC1zd2luZ0FuZyk7XG5cbiAgICAgICAgICB0aGlzLmRyYXdXZWFwb25TbWVhcihmLCAxIC0gcHJvZyAqIDAuNSk7XG4gICAgICAgIH0gZWxzZSB7XG4gICAgICAgICAgLy8gUmVjb3Zlcnk6IGlmIG1pc3NlZCwgc3R1bWJsZSBjbHVtc2lseSBmb3J3YXJkIVxuICAgICAgICAgIGNvbnN0IHByb2cgPSAoc2YgLSBtb3ZlLnN0YXJ0dXAgLSBtb3ZlLmFjdGl2ZSkgLyBNYXRoLm1heCgxLCBtb3ZlLnJlY292ZXJ5KTtcbiAgICAgICAgICBpZiAoIWYubW92ZUhpdENvbm5lY3RlZCkge1xuICAgICAgICAgICAgdGhpcy5zZXRQb3NlKHRyYWNrLCBwID09PSAncHJhZGhhbicgPyAncHJhZGhhbl9zdHVtYmxlJyA6ICdiYW5yYWthc19zd2luZycpO1xuICAgICAgICAgICAgY29uc3Qgd29iYmxlID0gTWF0aC5zaW4ocHJvZyAqIE1hdGguUEkgKiAzKSAqIDg7XG4gICAgICAgICAgICBvZmZzZXRYID0gZGlyICogKDI2ICogKDEgLSBwcm9nICogMC41KSk7XG4gICAgICAgICAgICBhbmdsZURlZyA9IGRpciAqICgxNiAqICgxIC0gcHJvZyAqIDAuNCkpICsgd29iYmxlO1xuICAgICAgICAgICAgb2Zmc2V0WSA9IE1hdGguYWJzKE1hdGguc2luKHByb2cgKiBNYXRoLlBJICogMikpICogLTc7XG4gICAgICAgICAgfSBlbHNlIHtcbiAgICAgICAgICAgIHRoaXMuc2V0UG9zZSh0cmFjaywgYCR7cH1fc3dpbmdgKTtcbiAgICAgICAgICAgIG9mZnNldFggPSBkaXIgKiAxNiAqICgxIC0gcHJvZyk7XG4gICAgICAgICAgICBhbmdsZURlZyA9IGRpciAqIDggKiAoMSAtIHByb2cpO1xuICAgICAgICAgIH1cbiAgICAgICAgICAvLyBPdmVyc2hvdCB3ZWFwb24gaGVsZCBmb3J3YXJkIGluIGhhbmRzXG4gICAgICAgICAgY29uc3QgaGFuZFggPSBwID09PSAncHJhZGhhbicgPyBmLnggKyBvZmZzZXRYICsgZGlyICogMzQgOiBmLnggKyBvZmZzZXRYICsgZGlyICogMzQ7XG4gICAgICAgICAgY29uc3QgaGFuZFkgPSBwID09PSAncHJhZGhhbicgPyBmLnkgLSAxNTAgOiBmLnkgLSAxMzg7XG4gICAgICAgICAgY29uc3QgZHJvb3BBbmcgPSAyMiAtIHByb2cgKiAxMjtcbiAgICAgICAgICB3ZWFwb25cbiAgICAgICAgICAgIC5zZXRQb3NpdGlvbihoYW5kWCwgaGFuZFkpXG4gICAgICAgICAgICAuc2V0T3JpZ2luKGRpciA9PT0gMSA/IDAuMTQgOiAwLjg2LCAwLjUpXG4gICAgICAgICAgICAuc2V0QW5nbGUoZGlyID09PSAxID8gZHJvb3BBbmcgOiAtZHJvb3BBbmcpO1xuICAgICAgICB9XG4gICAgICB9IGVsc2UgaWYgKGYuY3VycmVudE1vdmUgPT09ICdraWNrJykge1xuICAgICAgICAvLyBIaWdoIGNvbWljIHNsaXBwZXItZmx5aW5nIGtpY2shXG4gICAgICAgIGlmIChzZiA8IG1vdmUuc3RhcnR1cCkge1xuICAgICAgICAgIGNvbnN0IHByb2cgPSBzZiAvIE1hdGgubWF4KDEsIG1vdmUuc3RhcnR1cCk7XG4gICAgICAgICAgdGhpcy5zZXRQb3NlKHRyYWNrLCBgJHtwfV93aW5kdXBgKTtcbiAgICAgICAgICBvZmZzZXRYID0gLWRpciAqIDEyICogcHJvZztcbiAgICAgICAgICBhbmdsZURlZyA9IC1kaXIgKiA4ICogcHJvZztcbiAgICAgICAgICBzY2FsZVkgPSAwLjk0O1xuICAgICAgICB9IGVsc2UgaWYgKHNmIDwgbW92ZS5zdGFydHVwICsgbW92ZS5hY3RpdmUpIHtcbiAgICAgICAgICBjb25zdCBwcm9nID0gKHNmIC0gbW92ZS5zdGFydHVwKSAvIE1hdGgubWF4KDEsIG1vdmUuYWN0aXZlKTtcbiAgICAgICAgICB0aGlzLnNldFBvc2UodHJhY2ssIGAke3B9X2tpY2tgKTtcbiAgICAgICAgICBvZmZzZXRYID0gZGlyICogMjI7XG4gICAgICAgICAgYW5nbGVEZWcgPSAtZGlyICogNjtcbiAgICAgICAgICBzY2FsZVggPSAxLjA1O1xuICAgICAgICAgIHRoaXMuZHJhd1dlYXBvblNtZWFyKGYsIDEgLSBwcm9nICogMC41KTtcbiAgICAgICAgfSBlbHNlIHtcbiAgICAgICAgICBjb25zdCBwcm9nID0gKHNmIC0gbW92ZS5zdGFydHVwIC0gbW92ZS5hY3RpdmUpIC8gTWF0aC5tYXgoMSwgbW92ZS5yZWNvdmVyeSk7XG4gICAgICAgICAgaWYgKCFmLm1vdmVIaXRDb25uZWN0ZWQpIHtcbiAgICAgICAgICAgIHRoaXMuc2V0UG9zZSh0cmFjaywgcCA9PT0gJ3ByYWRoYW4nID8gJ3ByYWRoYW5fc3R1bWJsZScgOiAnYmFucmFrYXNfc3dpbmcnKTtcbiAgICAgICAgICAgIG9mZnNldFggPSBkaXIgKiAyMiAqICgxIC0gcHJvZyAqIDAuNSk7XG4gICAgICAgICAgICBhbmdsZURlZyA9IGRpciAqIDE1ICogKDEgLSBwcm9nICogMC40KSArIE1hdGguc2luKHByb2cgKiBNYXRoLlBJICogMykgKiA3O1xuICAgICAgICAgIH0gZWxzZSB7XG4gICAgICAgICAgICB0aGlzLnNldFBvc2UodHJhY2ssIGAke3B9X2tpY2tgKTtcbiAgICAgICAgICAgIG9mZnNldFggPSBkaXIgKiAxNCAqICgxIC0gcHJvZyk7XG4gICAgICAgICAgfVxuICAgICAgICB9XG4gICAgICB9IGVsc2UgaWYgKGYuY3VycmVudE1vdmUgPT09ICdzcGVjaWFsJykge1xuICAgICAgICBpZiAocCA9PT0gJ3ByYWRoYW4nKSB7XG4gICAgICAgICAgLy8gTEFVS0kgRkVOSzogcmFpc2VzIGJvdHRsZSBnb3VyZCBvdmVyaGVhZCwgdGhlbiBodXJscyBpdCBpbiBhbiBhcmMhXG4gICAgICAgICAgaWYgKHNmIDwgbW92ZS5zdGFydHVwKSB7XG4gICAgICAgICAgICBjb25zdCBwcm9nID0gc2YgLyBNYXRoLm1heCgxLCBtb3ZlLnN0YXJ0dXApO1xuICAgICAgICAgICAgdGhpcy5zZXRQb3NlKHRyYWNrLCAncHJhZGhhbl93aW5kdXAnKTtcbiAgICAgICAgICAgIG9mZnNldFggPSAtZGlyICogMTAgKiBwcm9nO1xuICAgICAgICAgICAgYW5nbGVEZWcgPSAtZGlyICogOCAqIHByb2cgKyBNYXRoLnNpbihzZiAqIDEuNikgKiAyO1xuICAgICAgICAgICAgc3BlY1Byb3BcbiAgICAgICAgICAgICAgLnNldFZpc2libGUodHJ1ZSlcbiAgICAgICAgICAgICAgLnNldFNjYWxlKDAuMzIpXG4gICAgICAgICAgICAgIC5zZXRQb3NpdGlvbihmLnggKyBvZmZzZXRYICsgZGlyICogMTAsIGYueSAtIDIxMCAtIHByb2cgKiAxOClcbiAgICAgICAgICAgICAgLnNldEFuZ2xlKC0yNSAqIGRpciArIE1hdGguc2luKHNmICogMS40KSAqIDgpO1xuICAgICAgICAgIH0gZWxzZSB7XG4gICAgICAgICAgICBjb25zdCBwcm9nID0gKHNmIC0gbW92ZS5zdGFydHVwKSAvIE1hdGgubWF4KDEsIG1vdmUuYWN0aXZlICsgbW92ZS5yZWNvdmVyeSk7XG4gICAgICAgICAgICB0aGlzLnNldFBvc2UodHJhY2ssICdwcmFkaGFuX3N0dW1ibGUnKTtcbiAgICAgICAgICAgIG9mZnNldFggPSBkaXIgKiAyNCAqICgxIC0gcHJvZyAqIDAuNik7XG4gICAgICAgICAgICBhbmdsZURlZyA9IGRpciAqIDEyICogKDEgLSBwcm9nKTtcbiAgICAgICAgICB9XG4gICAgICAgIH0gZWxzZSB7XG4gICAgICAgICAgLy8gQ09PS0VSIFRBTlRSVU06IHN0YW1wcyAmIHBvaW50cyBmdXJpb3VzbHksIHRoZW4gaHVybHMgcHJlc3N1cmUgY29va2VyIVxuICAgICAgICAgIGlmIChzZiA8IG1vdmUuc3RhcnR1cCkge1xuICAgICAgICAgICAgY29uc3Qgc3RvbXAgPSBNYXRoLmFicyhNYXRoLnNpbihzZiAqIDAuNjUpKTtcbiAgICAgICAgICAgIHRoaXMuc2V0UG9zZSh0cmFjaywgJ2JhbnJha2FzX3RhbnRydW0nKTtcbiAgICAgICAgICAgIG9mZnNldFkgPSAtc3RvbXAgKiAxNDtcbiAgICAgICAgICAgIGFuZ2xlRGVnID0gTWF0aC5zaW4oc2YgKiAwLjkpICogNztcbiAgICAgICAgICAgIHNwZWNQcm9wXG4gICAgICAgICAgICAgIC5zZXRWaXNpYmxlKHRydWUpXG4gICAgICAgICAgICAgIC5zZXRTY2FsZSgwLjMyKVxuICAgICAgICAgICAgICAuc2V0RmxpcFgoZGlyID09PSAtMSlcbiAgICAgICAgICAgICAgLnNldFBvc2l0aW9uKGYueCAtIGRpciAqIDE2LCBmLnkgLSAxOTYgKyBvZmZzZXRZKVxuICAgICAgICAgICAgICAuc2V0QW5nbGUoTWF0aC5zaW4oc2YgKiAxLjMpICogMTQpO1xuICAgICAgICAgIH0gZWxzZSB7XG4gICAgICAgICAgICBjb25zdCBwcm9nID0gKHNmIC0gbW92ZS5zdGFydHVwKSAvIE1hdGgubWF4KDEsIG1vdmUuYWN0aXZlICsgbW92ZS5yZWNvdmVyeSk7XG4gICAgICAgICAgICB0aGlzLnNldFBvc2UodHJhY2ssICdiYW5yYWthc19zd2luZycpO1xuICAgICAgICAgICAgb2Zmc2V0WCA9IGRpciAqIDIyICogKDEgLSBwcm9nICogMC42KTtcbiAgICAgICAgICAgIGFuZ2xlRGVnID0gZGlyICogMTAgKiAoMSAtIHByb2cpO1xuICAgICAgICAgIH1cbiAgICAgICAgfVxuICAgICAgfVxuICAgIH1cblxuICAgIC8vIDMuIEFwcGx5IHRyYW5zZm9ybSB0byBmaWdodGVyIHNwcml0ZVxuICAgIHNwclxuICAgICAgLnNldFBvc2l0aW9uKGYueCArIG9mZnNldFgsIGYueSArIG9mZnNldFkpXG4gICAgICAuc2V0RmxpcFgoZGlyID09PSAtMSlcbiAgICAgIC5zZXRTY2FsZShzY2FsZVgsIHNjYWxlWSlcbiAgICAgIC5zZXRBbmdsZShhbmdsZURlZyk7XG5cbiAgICAvLyA0LiBIaXQgZmxhc2ggKFBoYXNlciA0IHNhZmUgVGludE1vZGVzLkZJTEwpXG4gICAgY29uc3QgZmxhc2ggPSBmLmZsYXNoRnJhbWVzID4gMCAmJiBmLmZsYXNoRnJhbWVzICUgMiA9PT0gMDtcbiAgICBpZiAoZmxhc2gpIHtcbiAgICAgIHNwci5zZXRUaW50KDB4ZmZmZmZmKS5zZXRUaW50TW9kZShQaGFzZXIuVGludE1vZGVzLkZJTEwpO1xuICAgIH0gZWxzZSBpZiAoZi5zdGF0ZSA9PT0gJ3N0dW5uZWQnKSB7XG4gICAgICBzcHIuc2V0VGludCgweGZmZjBiMykuc2V0VGludE1vZGUoUGhhc2VyLlRpbnRNb2Rlcy5NVUxUSVBMWSk7XG4gICAgfSBlbHNlIHtcbiAgICAgIHNwci5jbGVhclRpbnQoKS5zZXRUaW50TW9kZShQaGFzZXIuVGludE1vZGVzLk1VTFRJUExZKTtcbiAgICB9XG4gIH1cblxuICBwcml2YXRlIGRyYXdXZWFwb25TbWVhcihmOiBGaWdodGVyRW50aXR5LCBhbHBoYTogbnVtYmVyKTogdm9pZCB7XG4gICAgY29uc3QgZyA9IHRoaXMub3ZlckdmeDtcbiAgICBjb25zdCBkaXIgPSBmLmZhY2luZztcbiAgICBjb25zdCBjb2xvciA9IEZJR0hURVJfU1BFQ1NbZi5pZF0uYWNjZW50Q29sb3I7XG4gICAgY29uc3QgY3ggPSBmLnggKyAyNiAqIGRpcjtcbiAgICBjb25zdCBjeSA9IGYueSAtIDEyMjtcbiAgICBjb25zdCByYWRpdXMgPSAxMTI7XG5cbiAgICBjb25zdCBzdGFydEEgPSBkaXIgPT09IDEgPyAtMS4xIDogTWF0aC5QSSArIDEuMTtcbiAgICBjb25zdCBlbmRBID0gZGlyID09PSAxID8gMC41IDogTWF0aC5QSSAtIDAuNTtcbiAgICBjb25zdCBhbnRpY2xvY2t3aXNlID0gZGlyID09PSAtMTtcblxuICAgIGcubGluZVN0eWxlKDE4LCBjb2xvciwgYWxwaGEgKiAwLjQyKTtcbiAgICBnLmJlZ2luUGF0aCgpO1xuICAgIGcuYXJjKGN4LCBjeSwgcmFkaXVzLCBzdGFydEEsIGVuZEEsIGFudGljbG9ja3dpc2UpO1xuICAgIGcuc3Ryb2tlUGF0aCgpO1xuXG4gICAgZy5saW5lU3R5bGUoNywgMHhmZmZmZmYsIGFscGhhICogMC43Mik7XG4gICAgZy5iZWdpblBhdGgoKTtcbiAgICBnLmFyYyhjeCwgY3ksIHJhZGl1cyArIDUsIHN0YXJ0QSAqIDAuOCwgZW5kQSAqIDAuOSwgYW50aWNsb2Nrd2lzZSk7XG4gICAgZy5zdHJva2VQYXRoKCk7XG4gIH1cblxuICBwcml2YXRlIGRyYXdEaXp6eVN0YXJzKGN4OiBudW1iZXIsIGN5OiBudW1iZXIsIHRpbWU6IG51bWJlcik6IHZvaWQge1xuICAgIGNvbnN0IGcgPSB0aGlzLm92ZXJHZng7XG4gICAgZm9yIChsZXQgaSA9IDA7IGkgPCAzOyBpKyspIHtcbiAgICAgIGNvbnN0IGFuZyA9IHRpbWUgKiAwLjAwOCArIChpICogTWF0aC5QSSAqIDIpIC8gMztcbiAgICAgIGNvbnN0IHN4ID0gY3ggKyBNYXRoLmNvcyhhbmcpICogMzQ7XG4gICAgICBjb25zdCBzeSA9IGN5ICsgTWF0aC5zaW4oYW5nKSAqIDEwO1xuICAgICAgZy5maWxsU3R5bGUoMHhmZmUxNGQsIDAuOTYpO1xuICAgICAgZy5saW5lU3R5bGUoMiwgMHgxYTEyMGEsIDEpO1xuICAgICAgZy5maWxsQ2lyY2xlKHN4LCBzeSwgNi41KTtcbiAgICAgIGcuc3Ryb2tlQ2lyY2xlKHN4LCBzeSwgNi41KTtcbiAgICB9XG4gIH1cbn1cbiIsICJpbXBvcnQgUGhhc2VyIGZyb20gJ3BoYXNlcic7XG5pbXBvcnQgeyBTb3VuZEJhbmsgfSBmcm9tICcuLi9hdWRpby9zZngnO1xuXG5pbnRlcmZhY2UgQnJlYXRoaW5nUGF0Y2gge1xuICBzcHJpdGU6IFBoYXNlci5HYW1lT2JqZWN0cy5JbWFnZTtcbiAgYmFzZVNjYWxlWDogbnVtYmVyO1xuICBiYXNlU2NhbGVZOiBudW1iZXI7XG4gIHBoYXNlOiBudW1iZXI7XG4gIHNwZWVkOiBudW1iZXI7XG4gIGFtcDogbnVtYmVyO1xuICBjaGV3UGF0dGVybj86IGJvb2xlYW47XG4gIG1vb0Jvb3N0OiBudW1iZXI7XG59XG5cbmludGVyZmFjZSBDb3dUYWlsIHtcbiAgcm9vdFg6IG51bWJlcjtcbiAgcm9vdFk6IG51bWJlcjtcbiAgbGVuZ3RoOiBudW1iZXI7XG4gIHJlc3RBbmdsZTogbnVtYmVyOyAvLyByYWRpYW5zIGZyb20gK1kgKDAgPSBzdHJhaWdodCBkb3duLCBwb3NpdGl2ZSA9IHJpZ2h0LCBuZWdhdGl2ZSA9IGxlZnQpXG4gIHN3aXNoRGlyOiBudW1iZXI7IC8vIC0xIG9yICsxXG4gIHN3YXlQaGFzZTogbnVtYmVyO1xuICBzd2lzaFRpbWVyOiBudW1iZXI7XG4gIHN3aXNoRHVyYXRpb246IG51bWJlcjtcbiAgc3dpc2hTdHJlbmd0aDogbnVtYmVyO1xuICBhbmdsZTogbnVtYmVyO1xuICB0aXBMYWc6IG51bWJlcjtcbiAgaXNTaXR0aW5nOiBib29sZWFuO1xuICBzaG9vVHJpZ2dlcmVkOiBib29sZWFuO1xufVxuXG5pbnRlcmZhY2UgQW1iaWVudEZseSB7XG4gIGNvd0luZGV4OiBudW1iZXI7IC8vIDAgPSB3aGl0ZSBjb3csIDEgPSBzaXR0aW5nIGNvdywgMiA9IGJyb3duIGNvd1xuICBob21lWDogbnVtYmVyO1xuICBob21lWTogbnVtYmVyO1xuICB4OiBudW1iZXI7XG4gIHk6IG51bWJlcjtcbiAgdng6IG51bWJlcjtcbiAgdnk6IG51bWJlcjtcbiAgd2FuZGVyUGhhc2U6IG51bWJlcjtcbiAgd2FuZGVyU3BlZWQ6IG51bWJlcjtcbiAgd2luZ1BoYXNlOiBudW1iZXI7XG4gIGhvdmVyVGltZTogbnVtYmVyO1xuICBzaG9vQ29vbGRvd246IG51bWJlcjtcbiAgZmxlZVRpbWVyOiBudW1iZXI7XG59XG5cbmV4cG9ydCBjbGFzcyBUYWJlbGFBbWJpZW5jZSB7XG4gIHByaXZhdGUgc2NlbmU6IFBoYXNlci5TY2VuZTtcbiAgcHJpdmF0ZSBjb250YWluZXI6IFBoYXNlci5HYW1lT2JqZWN0cy5Db250YWluZXI7XG4gIHByaXZhdGUgZ2Z4OiBQaGFzZXIuR2FtZU9iamVjdHMuR3JhcGhpY3M7XG4gIHByaXZhdGUgcGF0Y2hlczogQnJlYXRoaW5nUGF0Y2hbXSA9IFtdO1xuICBwcml2YXRlIHRhaWxzOiBDb3dUYWlsW10gPSBbXTtcbiAgcHJpdmF0ZSBmbGllczogQW1iaWVudEZseVtdID0gW107XG5cbiAgcHJpdmF0ZSBlbGFwc2VkID0gMDtcbiAgcHJpdmF0ZSBiZWxsU3dheVRpbWVyID0gMDtcbiAgcHJpdmF0ZSBiZWxsU3dheVBoYXNlID0gMDtcblxuICAvLyBBbWJpZW50IGF1ZGlvIHRpbWVycyAoc2Vjb25kcylcbiAgcHJpdmF0ZSBuZXh0QmVsbFRpbWVyID0gNC41O1xuICBwcml2YXRlIG5leHRNb29UaW1lciA9IDkuMDtcblxuICBjb25zdHJ1Y3RvcihcbiAgICBzY2VuZTogUGhhc2VyLlNjZW5lLFxuICAgIHdvcmxkQ29udGFpbmVyOiBQaGFzZXIuR2FtZU9iamVjdHMuQ29udGFpbmVyLFxuICAgIHN0YWdlVzogbnVtYmVyLFxuICAgIHN0YWdlSDogbnVtYmVyXG4gICkge1xuICAgIHRoaXMuc2NlbmUgPSBzY2VuZTtcbiAgICB0aGlzLmNvbnRhaW5lciA9IHNjZW5lLmFkZC5jb250YWluZXIoMCwgMCkuc2V0RGVwdGgoMik7XG4gICAgd29ybGRDb250YWluZXIuYWRkKHRoaXMuY29udGFpbmVyKTtcblxuICAgIHRoaXMuYnVpbGRCcmVhdGhpbmdQYXRjaGVzKHN0YWdlVywgc3RhZ2VIKTtcblxuICAgIHRoaXMuZ2Z4ID0gc2NlbmUuYWRkLmdyYXBoaWNzKCk7XG4gICAgdGhpcy5jb250YWluZXIuYWRkKHRoaXMuZ2Z4KTtcblxuICAgIC8vIFN0YW5kaW5nIHdoaXRlIGNvdyB0YWlsIChsZWZ0bW9zdCwgaGFuZ2luZyBmcm9tIGhpcCBhdCB3b3JsZCB+MzMuMiwgNDYyKVxuICAgIHRoaXMudGFpbHMucHVzaCh7XG4gICAgICByb290WDogMzMuMixcbiAgICAgIHJvb3RZOiA0NjIsXG4gICAgICBsZW5ndGg6IDU2LFxuICAgICAgcmVzdEFuZ2xlOiAtMC4wNSxcbiAgICAgIHN3aXNoRGlyOiAtMSxcbiAgICAgIHN3YXlQaGFzZTogMC40LFxuICAgICAgc3dpc2hUaW1lcjogMCxcbiAgICAgIHN3aXNoRHVyYXRpb246IDAuNzIsXG4gICAgICBzd2lzaFN0cmVuZ3RoOiAwLFxuICAgICAgYW5nbGU6IC0wLjA1LFxuICAgICAgdGlwTGFnOiAwLFxuICAgICAgaXNTaXR0aW5nOiBmYWxzZSxcbiAgICAgIHNob29UcmlnZ2VyZWQ6IGZhbHNlLFxuICAgIH0pO1xuXG4gICAgLy8gU2l0dGluZyBzcG90dGVkIGNvdyB0YWlsIChmcm9udC1yaWdodCwgY3VybGluZyBvZmYgcnVtcCBhdCB3b3JsZCB+NDU0LCA1NzYpXG4gICAgdGhpcy50YWlscy5wdXNoKHtcbiAgICAgIHJvb3RYOiA0NTQsXG4gICAgICByb290WTogNTc2LFxuICAgICAgbGVuZ3RoOiAyMSxcbiAgICAgIHJlc3RBbmdsZTogLTAuMzUsXG4gICAgICBzd2lzaERpcjogLTEsIC8vIHdoaXBzIHVwd2FyZC9sZWZ0IGFjcm9zcyBmbGFuayB0byBzaG9vIGZsaWVzXG4gICAgICBzd2F5UGhhc2U6IDIuMSxcbiAgICAgIHN3aXNoVGltZXI6IDAsXG4gICAgICBzd2lzaER1cmF0aW9uOiAwLjYyLFxuICAgICAgc3dpc2hTdHJlbmd0aDogMCxcbiAgICAgIGFuZ2xlOiAtMC4zNSxcbiAgICAgIHRpcExhZzogMCxcbiAgICAgIGlzU2l0dGluZzogdHJ1ZSxcbiAgICAgIHNob29UcmlnZ2VyZWQ6IGZhbHNlLFxuICAgIH0pO1xuXG4gICAgLy8gMyB0aW55IGZsaWVzIGJ1enppbmcgc29mdGx5IGFyb3VuZCB0aGUgY293cyBpbiB0aGUgdGFiZWxhXG4gICAgdGhpcy5mbGllcyA9IFtcbiAgICAgIHtcbiAgICAgICAgY293SW5kZXg6IDAsXG4gICAgICAgIGhvbWVYOiAzNixcbiAgICAgICAgaG9tZVk6IDQ5MixcbiAgICAgICAgeDogMzQsXG4gICAgICAgIHk6IDQ4OCxcbiAgICAgICAgdng6IDAsXG4gICAgICAgIHZ5OiAwLFxuICAgICAgICB3YW5kZXJQaGFzZTogMC41LFxuICAgICAgICB3YW5kZXJTcGVlZDogMi44LFxuICAgICAgICB3aW5nUGhhc2U6IDAsXG4gICAgICAgIGhvdmVyVGltZTogMS41LFxuICAgICAgICBzaG9vQ29vbGRvd246IDAsXG4gICAgICAgIGZsZWVUaW1lcjogMCxcbiAgICAgIH0sXG4gICAgICB7XG4gICAgICAgIGNvd0luZGV4OiAxLFxuICAgICAgICBob21lWDogNDM4LFxuICAgICAgICBob21lWTogNTUyLFxuICAgICAgICB4OiA0NDQsXG4gICAgICAgIHk6IDU0OCxcbiAgICAgICAgdng6IDAsXG4gICAgICAgIHZ5OiAwLFxuICAgICAgICB3YW5kZXJQaGFzZTogMi4zLFxuICAgICAgICB3YW5kZXJTcGVlZDogMy4xLFxuICAgICAgICB3aW5nUGhhc2U6IDEuMixcbiAgICAgICAgaG92ZXJUaW1lOiAwLjYsXG4gICAgICAgIHNob29Db29sZG93bjogMCxcbiAgICAgICAgZmxlZVRpbWVyOiAwLFxuICAgICAgfSxcbiAgICAgIHtcbiAgICAgICAgY293SW5kZXg6IDIsXG4gICAgICAgIGhvbWVYOiAyNTYsXG4gICAgICAgIGhvbWVZOiA0NzIsXG4gICAgICAgIHg6IDI2MCxcbiAgICAgICAgeTogNDcwLFxuICAgICAgICB2eDogMCxcbiAgICAgICAgdnk6IDAsXG4gICAgICAgIHdhbmRlclBoYXNlOiA0LjEsXG4gICAgICAgIHdhbmRlclNwZWVkOiAyLjUsXG4gICAgICAgIHdpbmdQaGFzZTogMi40LFxuICAgICAgICBob3ZlclRpbWU6IDAsXG4gICAgICAgIHNob29Db29sZG93bjogMCxcbiAgICAgICAgZmxlZVRpbWVyOiAwLFxuICAgICAgfSxcbiAgICBdO1xuXG4gICAgdGhpcy5uZXh0QmVsbFRpbWVyID0gMy44ICsgTWF0aC5yYW5kb20oKSAqIDMuMDtcbiAgICB0aGlzLm5leHRNb29UaW1lciA9IDcuNSArIE1hdGgucmFuZG9tKCkgKiA0LjU7XG4gIH1cblxuICBwcml2YXRlIGJ1aWxkQnJlYXRoaW5nUGF0Y2hlcyhzdGFnZVc6IG51bWJlciwgc3RhZ2VIOiBudW1iZXIpOiB2b2lkIHtcbiAgICBjb25zdCBiZ1RleCA9IHRoaXMuc2NlbmUudGV4dHVyZXMuZ2V0KCdiZ19wYW5jaGF5YXQnKTtcbiAgICBjb25zdCBzcmNJbWcgPSBiZ1RleD8uZ2V0U291cmNlSW1hZ2UoKSBhcyBIVE1MSW1hZ2VFbGVtZW50IHwgSFRNTENhbnZhc0VsZW1lbnQgfCB1bmRlZmluZWQ7XG4gICAgaWYgKCFzcmNJbWcpIHJldHVybjtcblxuICAgIGNvbnN0IHNyY1cgPSBzcmNJbWcud2lkdGg7XG4gICAgY29uc3Qgc3JjSCA9IHNyY0ltZy5oZWlnaHQ7XG4gICAgaWYgKCFzcmNXIHx8ICFzcmNIKSByZXR1cm47XG5cbiAgICBjb25zdCBzeCA9IHNyY1cgLyBzdGFnZVc7XG4gICAgY29uc3Qgc3kgPSBzcmNIIC8gc3RhZ2VIO1xuXG4gICAgLy8gRGVmaW5lIGZlYXRoZXJlZCBjdXRvdXRzIGluIDEyODB4NzIwIHdvcmxkIGNvb3JkcyBzbyBlYWNoIGNvdyBicmVhdGhlcyBzb2Z0bHlcbiAgICAvLyB3aXRob3V0IHRvdWNoaW5nIHRoZSB3b29kZW4gc2hlZCBwb3N0IGluIGZyb250IG9mIHRoZSB3aGl0ZSBjb3cuXG4gICAgY29uc3QgZGVmczogQXJyYXk8e1xuICAgICAga2V5OiBzdHJpbmc7XG4gICAgICB3eDogbnVtYmVyO1xuICAgICAgd3k6IG51bWJlcjtcbiAgICAgIHd3OiBudW1iZXI7XG4gICAgICB3aDogbnVtYmVyO1xuICAgICAgb3JpZ2luWDogbnVtYmVyO1xuICAgICAgb3JpZ2luWTogbnVtYmVyO1xuICAgICAgcGhhc2U6IG51bWJlcjtcbiAgICAgIHNwZWVkOiBudW1iZXI7XG4gICAgICBhbXA6IG51bWJlcjtcbiAgICAgIGNoZXdQYXR0ZXJuPzogYm9vbGVhbjtcbiAgICB9PiA9IFtcbiAgICAgIC8vIDA6IFdoaXRlIGNvdyB0b3JzbyAobGVmdCBvZiB3b29kZW4gcG9zdClcbiAgICAgIHtcbiAgICAgICAga2V5OiAnY293X3BhdGNoX3doaXRlX2JvZHknLFxuICAgICAgICB3eDogMzQsXG4gICAgICAgIHd5OiA0MjAsXG4gICAgICAgIHd3OiA2OCxcbiAgICAgICAgd2g6IDk0LFxuICAgICAgICBvcmlnaW5YOiAwLjUsXG4gICAgICAgIG9yaWdpblk6IDEuMCxcbiAgICAgICAgcGhhc2U6IDAuMCxcbiAgICAgICAgc3BlZWQ6IDEuNDUsXG4gICAgICAgIGFtcDogMC4wMjIsXG4gICAgICB9LFxuICAgICAgLy8gMTogV2hpdGUgY293IGhlYWQgJiBuZWNrIChyaWdodCBvZiB3b29kZW4gcG9zdClcbiAgICAgIHtcbiAgICAgICAga2V5OiAnY293X3BhdGNoX3doaXRlX2hlYWQnLFxuICAgICAgICB3eDogMTI0LFxuICAgICAgICB3eTogMzk4LFxuICAgICAgICB3dzogOTAsXG4gICAgICAgIHdoOiA4MixcbiAgICAgICAgb3JpZ2luWDogMC4zNSxcbiAgICAgICAgb3JpZ2luWTogMS4wLFxuICAgICAgICBwaGFzZTogMC4yNSxcbiAgICAgICAgc3BlZWQ6IDEuNDUsXG4gICAgICAgIGFtcDogMC4wMjQsXG4gICAgICB9LFxuICAgICAgLy8gMjogQnJvd24gY293IGhlYWQgbXVuY2hpbmcgaGF5XG4gICAgICB7XG4gICAgICAgIGtleTogJ2Nvd19wYXRjaF9icm93bl9oZWFkJyxcbiAgICAgICAgd3g6IDIyNixcbiAgICAgICAgd3k6IDQ0NixcbiAgICAgICAgd3c6IDY4LFxuICAgICAgICB3aDogNzIsXG4gICAgICAgIG9yaWdpblg6IDAuNSxcbiAgICAgICAgb3JpZ2luWTogMS4wLFxuICAgICAgICBwaGFzZTogMS43LFxuICAgICAgICBzcGVlZDogMi4zNSxcbiAgICAgICAgYW1wOiAwLjAzLFxuICAgICAgICBjaGV3UGF0dGVybjogdHJ1ZSxcbiAgICAgIH0sXG4gICAgICAvLyAzOiBTaXR0aW5nIHNwb3R0ZWQgY293IGJvZHkgJiBoZWFkXG4gICAgICB7XG4gICAgICAgIGtleTogJ2Nvd19wYXRjaF9zaXR0aW5nJyxcbiAgICAgICAgd3g6IDI3MCxcbiAgICAgICAgd3k6IDQ4NCxcbiAgICAgICAgd3c6IDE4NixcbiAgICAgICAgd2g6IDExMixcbiAgICAgICAgb3JpZ2luWDogMC41LFxuICAgICAgICBvcmlnaW5ZOiAxLjAsXG4gICAgICAgIHBoYXNlOiAzLjEsXG4gICAgICAgIHNwZWVkOiAxLjI1LFxuICAgICAgICBhbXA6IDAuMDIyLFxuICAgICAgfSxcbiAgICBdO1xuXG4gICAgZm9yIChjb25zdCBkIG9mIGRlZnMpIHtcbiAgICAgIGNvbnN0IHB4ID0gTWF0aC5tYXgoMCwgTWF0aC5yb3VuZChkLnd4ICogc3gpKTtcbiAgICAgIGNvbnN0IHB5ID0gTWF0aC5tYXgoMCwgTWF0aC5yb3VuZChkLnd5ICogc3kpKTtcbiAgICAgIGNvbnN0IHB3ID0gTWF0aC5tYXgoMiwgTWF0aC5taW4oc3JjVyAtIHB4LCBNYXRoLnJvdW5kKGQud3cgKiBzeCkpKTtcbiAgICAgIGNvbnN0IHBoID0gTWF0aC5tYXgoMiwgTWF0aC5taW4oc3JjSCAtIHB5LCBNYXRoLnJvdW5kKGQud2ggKiBzeSkpKTtcblxuICAgICAgaWYgKCF0aGlzLnNjZW5lLnRleHR1cmVzLmV4aXN0cyhkLmtleSkpIHtcbiAgICAgICAgY29uc3QgY2FudmFzVGV4ID0gdGhpcy5zY2VuZS50ZXh0dXJlcy5jcmVhdGVDYW52YXMoZC5rZXksIHB3LCBwaCk7XG4gICAgICAgIGlmIChjYW52YXNUZXgpIHtcbiAgICAgICAgICBjb25zdCBjdHggPSBjYW52YXNUZXguZ2V0Q29udGV4dCgpO1xuICAgICAgICAgIGN0eC5jbGVhclJlY3QoMCwgMCwgcHcsIHBoKTtcbiAgICAgICAgICBjdHguZHJhd0ltYWdlKHNyY0ltZywgcHgsIHB5LCBwdywgcGgsIDAsIDAsIHB3LCBwaCk7XG5cbiAgICAgICAgICAvLyBTb2Z0IGVsbGlwdGljYWwgZmVhdGhlciBhdCBib3JkZXJzIHNvIHRoZSBwYXRjaCBibGVuZHMgaW52aXNpYmx5IGludG8gYmdfcGFuY2hheWF0XG4gICAgICAgICAgY3R4Lmdsb2JhbENvbXBvc2l0ZU9wZXJhdGlvbiA9ICdkZXN0aW5hdGlvbi1pbic7XG4gICAgICAgICAgY29uc3QgY3ggPSBwdyAqIDAuNTtcbiAgICAgICAgICBjb25zdCBjeSA9IHBoICogMC41MjtcbiAgICAgICAgICBjdHguc2F2ZSgpO1xuICAgICAgICAgIGN0eC50cmFuc2xhdGUoY3gsIGN5KTtcbiAgICAgICAgICBjdHguc2NhbGUocHcgKiAwLjUsIHBoICogMC41KTtcbiAgICAgICAgICBjb25zdCBncmFkID0gY3R4LmNyZWF0ZVJhZGlhbEdyYWRpZW50KDAsIDAsIDAuNTIsIDAsIDAsIDEuMCk7XG4gICAgICAgICAgZ3JhZC5hZGRDb2xvclN0b3AoMCwgJ3JnYmEoMjU1LDI1NSwyNTUsMSknKTtcbiAgICAgICAgICBncmFkLmFkZENvbG9yU3RvcCgwLjc4LCAncmdiYSgyNTUsMjU1LDI1NSwwLjkyKScpO1xuICAgICAgICAgIGdyYWQuYWRkQ29sb3JTdG9wKDEsICdyZ2JhKDI1NSwyNTUsMjU1LDApJyk7XG4gICAgICAgICAgY3R4LmZpbGxTdHlsZSA9IGdyYWQ7XG4gICAgICAgICAgY3R4LmJlZ2luUGF0aCgpO1xuICAgICAgICAgIGN0eC5hcmMoMCwgMCwgMS4wLCAwLCBNYXRoLlBJICogMik7XG4gICAgICAgICAgY3R4LmZpbGwoKTtcbiAgICAgICAgICBjdHgucmVzdG9yZSgpO1xuICAgICAgICAgIGN0eC5nbG9iYWxDb21wb3NpdGVPcGVyYXRpb24gPSAnc291cmNlLW92ZXInO1xuICAgICAgICAgIGNhbnZhc1RleC5yZWZyZXNoKCk7XG4gICAgICAgIH1cbiAgICAgIH1cblxuICAgICAgY29uc3QgaW1nID0gdGhpcy5zY2VuZS5hZGRcbiAgICAgICAgLmltYWdlKGQud3ggKyBkLnd3ICogZC5vcmlnaW5YLCBkLnd5ICsgZC53aCAqIGQub3JpZ2luWSwgZC5rZXkpXG4gICAgICAgIC5zZXRPcmlnaW4oZC5vcmlnaW5YLCBkLm9yaWdpblkpXG4gICAgICAgIC5zZXREaXNwbGF5U2l6ZShkLnd3LCBkLndoKTtcblxuICAgICAgdGhpcy5jb250YWluZXIuYWRkKGltZyk7XG4gICAgICB0aGlzLnBhdGNoZXMucHVzaCh7XG4gICAgICAgIHNwcml0ZTogaW1nLFxuICAgICAgICBiYXNlU2NhbGVYOiBpbWcuc2NhbGVYLFxuICAgICAgICBiYXNlU2NhbGVZOiBpbWcuc2NhbGVZLFxuICAgICAgICBwaGFzZTogZC5waGFzZSxcbiAgICAgICAgc3BlZWQ6IGQuc3BlZWQsXG4gICAgICAgIGFtcDogZC5hbXAsXG4gICAgICAgIGNoZXdQYXR0ZXJuOiBkLmNoZXdQYXR0ZXJuLFxuICAgICAgICBtb29Cb29zdDogMCxcbiAgICAgIH0pO1xuICAgIH1cbiAgfVxuXG4gIHB1YmxpYyB1cGRhdGUoXG4gICAgZHQ6IG51bWJlcixcbiAgICBzb3VuZEJhbms6IFNvdW5kQmFuayxcbiAgICBhbGxvd0FtYmllbnRBdWRpbzogYm9vbGVhblxuICApOiB2b2lkIHtcbiAgICB0aGlzLmVsYXBzZWQgKz0gZHQ7XG5cbiAgICAvLyAxLiBVcGRhdGUgc3VidGxlIGJyZWF0aGluZyAvIGNoZXdpbmcgLyBtb28gaGVhZCBsaWZ0XG4gICAgZm9yIChjb25zdCBwIG9mIHRoaXMucGF0Y2hlcykge1xuICAgICAgcC5waGFzZSArPSBkdCAqIHAuc3BlZWQ7XG4gICAgICBpZiAocC5tb29Cb29zdCA+IDApIHtcbiAgICAgICAgcC5tb29Cb29zdCA9IE1hdGgubWF4KDAsIHAubW9vQm9vc3QgLSBkdCAqIDAuODUpO1xuICAgICAgfVxuICAgICAgbGV0IGJyZWF0aCA9IDAuNSArIDAuNSAqIE1hdGguc2luKHAucGhhc2UpO1xuICAgICAgaWYgKHAuY2hld1BhdHRlcm4pIHtcbiAgICAgICAgLy8gR2VudGxlIGNoZXdpbmcgY2FkZW5jZTogdHdvIHNvZnQgbm9kcyArIGJyaWVmIHBhdXNlXG4gICAgICAgIGJyZWF0aCA9IE1hdGgucG93KDAuNSArIDAuNSAqIE1hdGguc2luKHAucGhhc2UpLCAxLjYpICogKDAuNjUgKyAwLjM1ICogTWF0aC5zaW4ocC5waGFzZSAqIDAuMzcpKTtcbiAgICAgIH1cbiAgICAgIGNvbnN0IGJvb3N0ID0gTWF0aC5zaW4oTWF0aC5taW4oMSwgcC5tb29Cb29zdCkgKiBNYXRoLlBJKSAqIDAuMDIyO1xuICAgICAgY29uc3Qgc2NhbGVZTXVsdCA9IDEuMCArIGJyZWF0aCAqIHAuYW1wICsgYm9vc3Q7XG4gICAgICBjb25zdCBzY2FsZVhNdWx0ID0gMS4wICsgYnJlYXRoICogKHAuYW1wICogMC4yNSk7XG4gICAgICBwLnNwcml0ZS5zZXRTY2FsZShwLmJhc2VTY2FsZVggKiBzY2FsZVhNdWx0LCBwLmJhc2VTY2FsZVkgKiBzY2FsZVlNdWx0KTtcbiAgICB9XG5cbiAgICAvLyAyLiBVcGRhdGUgY293YmVsbCBzd2F5IHRpbWVyXG4gICAgaWYgKHRoaXMuYmVsbFN3YXlUaW1lciA+IDApIHtcbiAgICAgIHRoaXMuYmVsbFN3YXlUaW1lciA9IE1hdGgubWF4KDAsIHRoaXMuYmVsbFN3YXlUaW1lciAtIGR0KTtcbiAgICAgIHRoaXMuYmVsbFN3YXlQaGFzZSArPSBkdCAqIDEzLjU7XG4gICAgfVxuXG4gICAgLy8gMy4gVXBkYXRlIGZsaWVzICYgdHJpZ2dlciB0YWlsIHN3aXNoZXMgdG8gc2hvbyB0aGVtIGF3YXlcbiAgICBmb3IgKGNvbnN0IGYgb2YgdGhpcy5mbGllcykge1xuICAgICAgZi53YW5kZXJQaGFzZSArPSBkdCAqIGYud2FuZGVyU3BlZWQ7XG4gICAgICBmLndpbmdQaGFzZSArPSBkdCAqIDQ0O1xuXG4gICAgICBpZiAoZi5zaG9vQ29vbGRvd24gPiAwKSB7XG4gICAgICAgIGYuc2hvb0Nvb2xkb3duID0gTWF0aC5tYXgoMCwgZi5zaG9vQ29vbGRvd24gLSBkdCk7XG4gICAgICB9XG5cbiAgICAgIGlmIChmLmZsZWVUaW1lciA+IDApIHtcbiAgICAgICAgZi5mbGVlVGltZXIgPSBNYXRoLm1heCgwLCBmLmZsZWVUaW1lciAtIGR0KTtcbiAgICAgICAgZi54ICs9IGYudnggKiBkdDtcbiAgICAgICAgZi55ICs9IGYudnkgKiBkdDtcbiAgICAgICAgZi52eCAqPSAwLjk0O1xuICAgICAgICBmLnZ5ICo9IDAuOTQ7XG4gICAgICAgIC8vIFNsaWdodCBlcnJhdGljIGJ1enogd2hpbGUgZmxlZWluZ1xuICAgICAgICBmLnggKz0gTWF0aC5zaW4oZi53YW5kZXJQaGFzZSAqIDQuNSkgKiAxNCAqIGR0O1xuICAgICAgICBmLnkgKz0gTWF0aC5jb3MoZi53YW5kZXJQaGFzZSAqIDUuMikgKiAxMiAqIGR0O1xuICAgICAgfSBlbHNlIHtcbiAgICAgICAgLy8gTGF6eSBmaWd1cmUtOCBob3ZlcmluZyBhcm91bmQgdGhlIGNvdydzIGZsYW5rL2hlYWRcbiAgICAgICAgY29uc3QgdGFyZ2V0WCA9IGYuaG9tZVggKyBNYXRoLnNpbihmLndhbmRlclBoYXNlKSAqIDE4ICsgTWF0aC5jb3MoZi53YW5kZXJQaGFzZSAqIDAuNDMpICogOTtcbiAgICAgICAgY29uc3QgdGFyZ2V0WSA9IGYuaG9tZVkgKyBNYXRoLnNpbihmLndhbmRlclBoYXNlICogMS43KSAqIDExO1xuICAgICAgICBmLnggKz0gKHRhcmdldFggLSBmLngpICogTWF0aC5taW4oMSwgZHQgKiAzLjIpO1xuICAgICAgICBmLnkgKz0gKHRhcmdldFkgLSBmLnkpICogTWF0aC5taW4oMSwgZHQgKiAzLjIpO1xuXG4gICAgICAgIGNvbnN0IGRpc3QgPSBNYXRoLmh5cG90KGYueCAtIGYuaG9tZVgsIGYueSAtIGYuaG9tZVkpO1xuICAgICAgICBpZiAoZGlzdCA8IDI0ICYmIGYuc2hvb0Nvb2xkb3duIDw9IDAgJiYgZi5jb3dJbmRleCA8IHRoaXMudGFpbHMubGVuZ3RoKSB7XG4gICAgICAgICAgZi5ob3ZlclRpbWUgKz0gZHQ7XG4gICAgICAgICAgLy8gQWZ0ZXIgaG92ZXJpbmcgbmVhciB0aGUgY293IGZvciB+Mi4yLTRzLCB0aGUgY293IHN3aXNoZXMgaXRzIHRhaWwhXG4gICAgICAgICAgaWYgKGYuaG92ZXJUaW1lID4gMi40ICsgKGYuY293SW5kZXggKiAwLjcpKSB7XG4gICAgICAgICAgICBjb25zdCB0YWlsID0gdGhpcy50YWlsc1tmLmNvd0luZGV4XTtcbiAgICAgICAgICAgIGlmICh0YWlsICYmIHRhaWwuc3dpc2hUaW1lciA8PSAwKSB7XG4gICAgICAgICAgICAgIHRoaXMudHJpZ2dlclRhaWxTd2lzaCh0YWlsLCAwLjg1ICsgTWF0aC5yYW5kb20oKSAqIDAuMyk7XG4gICAgICAgICAgICAgIGYuaG92ZXJUaW1lID0gMDtcbiAgICAgICAgICAgICAgZi5zaG9vQ29vbGRvd24gPSA0LjIgKyBNYXRoLnJhbmRvbSgpICogMy4yO1xuICAgICAgICAgICAgfVxuICAgICAgICAgIH1cbiAgICAgICAgfVxuICAgICAgfVxuICAgIH1cblxuICAgIC8vIDQuIFVwZGF0ZSB0YWlscyAobGF6eSBzd2F5ICsgb2NjYXNpb25hbCBmbHktc2hvb2luZyBzd2lzaClcbiAgICBmb3IgKGxldCBpID0gMDsgaSA8IHRoaXMudGFpbHMubGVuZ3RoOyBpKyspIHtcbiAgICAgIGNvbnN0IHRhaWwgPSB0aGlzLnRhaWxzW2ldO1xuICAgICAgdGFpbC5zd2F5UGhhc2UgKz0gZHQgKiAodGFpbC5pc1NpdHRpbmcgPyAxLjMgOiAxLjcpO1xuXG4gICAgICBsZXQgdGFyZ2V0QW5nbGUgPSB0YWlsLnJlc3RBbmdsZSArIE1hdGguc2luKHRhaWwuc3dheVBoYXNlKSAqICh0YWlsLmlzU2l0dGluZyA/IDAuMDQ1IDogMC4wNjUpO1xuICAgICAgbGV0IGxhZyA9IE1hdGguY29zKHRhaWwuc3dheVBoYXNlKSAqIDAuMDU7XG5cbiAgICAgIGlmICh0YWlsLnN3aXNoVGltZXIgPiAwKSB7XG4gICAgICAgIHRhaWwuc3dpc2hUaW1lciA9IE1hdGgubWF4KDAsIHRhaWwuc3dpc2hUaW1lciAtIGR0KTtcbiAgICAgICAgY29uc3QgcHJvZ3Jlc3MgPSAxIC0gdGFpbC5zd2lzaFRpbWVyIC8gdGFpbC5zd2lzaER1cmF0aW9uO1xuXG4gICAgICAgIC8vIE5hdHVyYWwgd2hpcCBjdXJ2ZTogcXVpY2sgZmxpY2sgb3V0LCBzbGlnaHQgZG91YmxlLWJlYXQsIHNtb290aCBzZXR0bGUgYmFja1xuICAgICAgICBjb25zdCB3aGlwID1cbiAgICAgICAgICBNYXRoLnNpbihwcm9ncmVzcyAqIE1hdGguUEkpICogTWF0aC5wb3coMSAtIHByb2dyZXNzICogMC4zNSwgMS4yKSArXG4gICAgICAgICAgTWF0aC5zaW4ocHJvZ3Jlc3MgKiBNYXRoLlBJICogMi4yKSAqIDAuMjIgKiAoMSAtIHByb2dyZXNzKTtcblxuICAgICAgICBjb25zdCBtYXhTd2luZyA9IHRhaWwuaXNTaXR0aW5nID8gMC45MiA6IDAuNjg7XG4gICAgICAgIHRhcmdldEFuZ2xlID0gdGFpbC5yZXN0QW5nbGUgKyB0YWlsLnN3aXNoRGlyICogbWF4U3dpbmcgKiB0YWlsLnN3aXNoU3RyZW5ndGggKiB3aGlwO1xuICAgICAgICBsYWcgPSAtdGFpbC5zd2lzaERpciAqIE1hdGguY29zKHByb2dyZXNzICogTWF0aC5QSSkgKiAwLjQ1ICogdGFpbC5zd2lzaFN0cmVuZ3RoO1xuXG4gICAgICAgIC8vIFNob28gdGhlIGZseSByaWdodCBhcyB0aGUgdGFpbCByZWFjaGVzIHBlYWsgd2hpcCFcbiAgICAgICAgaWYgKCF0YWlsLnNob29UcmlnZ2VyZWQgJiYgcHJvZ3Jlc3MgPj0gMC4zNikge1xuICAgICAgICAgIHRhaWwuc2hvb1RyaWdnZXJlZCA9IHRydWU7XG4gICAgICAgICAgdGhpcy5zaG9vRmxpZXNOZWFyQ293KGkpO1xuICAgICAgICB9XG4gICAgICB9XG5cbiAgICAgIHRhaWwuYW5nbGUgKz0gKHRhcmdldEFuZ2xlIC0gdGFpbC5hbmdsZSkgKiBNYXRoLm1pbigxLCBkdCAqIDE2KTtcbiAgICAgIHRhaWwudGlwTGFnICs9IChsYWcgLSB0YWlsLnRpcExhZykgKiBNYXRoLm1pbigxLCBkdCAqIDEyKTtcbiAgICB9XG5cbiAgICAvLyA1LiBBbWJpZW50IGNvd2JlbGwgY2hpbWVzICYgZ2VudGxlIGNvdyBtb29zIGR1cmluZyBnYW1lcGxheVxuICAgIGlmIChhbGxvd0FtYmllbnRBdWRpbykge1xuICAgICAgdGhpcy5uZXh0QmVsbFRpbWVyIC09IGR0O1xuICAgICAgdGhpcy5uZXh0TW9vVGltZXIgLT0gZHQ7XG5cbiAgICAgIGlmICh0aGlzLm5leHRCZWxsVGltZXIgPD0gMCkge1xuICAgICAgICBzb3VuZEJhbmsucGxheUNvd2JlbGwoKTtcbiAgICAgICAgdGhpcy5iZWxsU3dheVRpbWVyID0gMS4zNTtcbiAgICAgICAgdGhpcy5iZWxsU3dheVBoYXNlID0gMDtcbiAgICAgICAgLy8gU3VidGxlIGdlbnRsZSBoZWFkIHNoaWZ0IG9uIHNpdHRpbmcgY293IHdoZW4gYmVsbCBjaGltZXNcbiAgICAgICAgaWYgKHRoaXMucGF0Y2hlc1szXSkge1xuICAgICAgICAgIHRoaXMucGF0Y2hlc1szXS5tb29Cb29zdCA9IE1hdGgubWF4KHRoaXMucGF0Y2hlc1szXS5tb29Cb29zdCwgMC40NSk7XG4gICAgICAgIH1cbiAgICAgICAgdGhpcy5uZXh0QmVsbFRpbWVyID0gNy4wICsgTWF0aC5yYW5kb20oKSAqIDYuNTtcbiAgICAgICAgLy8gQXZvaWQgbW9vIGZpcmluZyByaWdodCBvbiB0b3Agb2YgdGhlIGJlbGxcbiAgICAgICAgaWYgKHRoaXMubmV4dE1vb1RpbWVyIDwgMi40KSB0aGlzLm5leHRNb29UaW1lciA9IDIuNCArIE1hdGgucmFuZG9tKCkgKiAyLjA7XG4gICAgICB9XG5cbiAgICAgIGlmICh0aGlzLm5leHRNb29UaW1lciA8PSAwKSB7XG4gICAgICAgIHNvdW5kQmFuay5wbGF5Q293TW9vKCk7XG4gICAgICAgIC8vIEdlbnRseSBsaWZ0IGVpdGhlciB0aGUgd2hpdGUgY293J3Mgb3Igc2l0dGluZyBjb3cncyBoZWFkIG9uIG1vb1xuICAgICAgICBjb25zdCBwYXRjaElkeCA9IE1hdGgucmFuZG9tKCkgPCAwLjU1ID8gMSA6IDM7XG4gICAgICAgIGlmICh0aGlzLnBhdGNoZXNbcGF0Y2hJZHhdKSB7XG4gICAgICAgICAgdGhpcy5wYXRjaGVzW3BhdGNoSWR4XS5tb29Cb29zdCA9IDEuMDtcbiAgICAgICAgfVxuICAgICAgICB0aGlzLm5leHRNb29UaW1lciA9IDExLjUgKyBNYXRoLnJhbmRvbSgpICogOC41O1xuICAgICAgICBpZiAodGhpcy5uZXh0QmVsbFRpbWVyIDwgMi44KSB0aGlzLm5leHRCZWxsVGltZXIgPSAyLjggKyBNYXRoLnJhbmRvbSgpICogMi4wO1xuICAgICAgfVxuICAgIH1cblxuICAgIHRoaXMucmVuZGVyKCk7XG4gIH1cblxuICBwcml2YXRlIHRyaWdnZXJUYWlsU3dpc2godGFpbDogQ293VGFpbCwgc3RyZW5ndGg6IG51bWJlcik6IHZvaWQge1xuICAgIHRhaWwuc3dpc2hEdXJhdGlvbiA9IHRhaWwuaXNTaXR0aW5nID8gMC42MiA6IDAuNzY7XG4gICAgdGFpbC5zd2lzaFRpbWVyID0gdGFpbC5zd2lzaER1cmF0aW9uO1xuICAgIHRhaWwuc3dpc2hTdHJlbmd0aCA9IHN0cmVuZ3RoO1xuICAgIHRhaWwuc2hvb1RyaWdnZXJlZCA9IGZhbHNlO1xuICAgIC8vIFN0YW5kaW5nIGNvdyBjYW4gc3dpc2ggZWl0aGVyIHNsaWdodGx5IGxlZnQvb3V0d2FyZCBvciBzbGlnaHRseSBhY3Jvc3MgZmxhbmtcbiAgICBpZiAoIXRhaWwuaXNTaXR0aW5nKSB7XG4gICAgICB0YWlsLnN3aXNoRGlyID0gTWF0aC5yYW5kb20oKSA8IDAuNyA/IC0xIDogMC42NTtcbiAgICB9IGVsc2Uge1xuICAgICAgdGFpbC5zd2lzaERpciA9IE1hdGgucmFuZG9tKCkgPCAwLjc4ID8gLTEgOiAwLjU1O1xuICAgIH1cbiAgfVxuXG4gIHByaXZhdGUgc2hvb0ZsaWVzTmVhckNvdyhjb3dJbmRleDogbnVtYmVyKTogdm9pZCB7XG4gICAgZm9yIChjb25zdCBmIG9mIHRoaXMuZmxpZXMpIHtcbiAgICAgIGlmIChmLmNvd0luZGV4ICE9PSBjb3dJbmRleCkgY29udGludWU7XG4gICAgICBmLmZsZWVUaW1lciA9IDEuMiArIE1hdGgucmFuZG9tKCkgKiAwLjc7XG4gICAgICAvLyBEYXJ0IHVwd2FyZCBhbmQgYXdheSBmcm9tIHRoZSBzd2lzaGluZyB0YWlsXG4gICAgICBjb25zdCBkaXJYID0gY293SW5kZXggPT09IDAgPyAtMC42IC0gTWF0aC5yYW5kb20oKSAqIDAuNSA6IDAuNSArIE1hdGgucmFuZG9tKCkgKiAwLjY7XG4gICAgICBmLnZ4ID0gZGlyWCAqIDcyO1xuICAgICAgZi52eSA9IC01MiAtIE1hdGgucmFuZG9tKCkgKiAzNjtcbiAgICB9XG4gIH1cblxuICBwcml2YXRlIHJlbmRlcigpOiB2b2lkIHtcbiAgICBjb25zdCBnID0gdGhpcy5nZng7XG4gICAgZy5jbGVhcigpO1xuXG4gICAgLy8gMS4gUmVuZGVyIGFuaW1hdGVkIHdhdGVyY29sb3IvaW5rIGNvdyB0YWlsc1xuICAgIGZvciAoY29uc3QgdGFpbCBvZiB0aGlzLnRhaWxzKSB7XG4gICAgICB0aGlzLmRyYXdUYWlsKGcsIHRhaWwpO1xuICAgIH1cblxuICAgIC8vIDIuIFJlbmRlciBzdWJ0bGUgc3dheWluZyBicmFzcyBjb3diZWxsIG9uIHNpdHRpbmcgY293J3MgbmVjayAod29ybGQgfjMwNiwgNTYyKVxuICAgIGlmICh0aGlzLmJlbGxTd2F5VGltZXIgPiAwLjAyKSB7XG4gICAgICB0aGlzLmRyYXdTd2F5aW5nQ293YmVsbChnKTtcbiAgICB9XG5cbiAgICAvLyAzLiBSZW5kZXIgdGlueSBidXp6aW5nIGZsaWVzXG4gICAgZm9yIChjb25zdCBmIG9mIHRoaXMuZmxpZXMpIHtcbiAgICAgIHRoaXMuZHJhd0ZseShnLCBmKTtcbiAgICB9XG4gIH1cblxuICBwcml2YXRlIGRyYXdUYWlsKGc6IFBoYXNlci5HYW1lT2JqZWN0cy5HcmFwaGljcywgdGFpbDogQ293VGFpbCk6IHZvaWQge1xuICAgIGNvbnN0IHN0ZXBzID0gNjtcbiAgICBjb25zdCBwdHM6IEFycmF5PHsgeDogbnVtYmVyOyB5OiBudW1iZXIgfT4gPSBbXTtcblxuICAgIGZvciAobGV0IGkgPSAwOyBpIDw9IHN0ZXBzOyBpKyspIHtcbiAgICAgIGNvbnN0IHQgPSBpIC8gc3RlcHM7XG4gICAgICBjb25zdCBkaXN0ID0gdGFpbC5sZW5ndGggKiB0O1xuICAgICAgLy8gUHJvZ3Jlc3NpdmUgY3VydmUgKyB0aXAgd2hpcCBsYWdcbiAgICAgIGNvbnN0IHNlZ0FuZ2xlID0gdGFpbC5hbmdsZSAqICgwLjU1ICsgMC40NSAqIHQpICsgdGFpbC50aXBMYWcgKiB0ICogdDtcbiAgICAgIGNvbnN0IHggPSB0YWlsLnJvb3RYICsgTWF0aC5zaW4oc2VnQW5nbGUpICogZGlzdDtcbiAgICAgIGNvbnN0IHkgPSB0YWlsLnJvb3RZICsgTWF0aC5jb3Moc2VnQW5nbGUpICogZGlzdDtcbiAgICAgIHB0cy5wdXNoKHsgeCwgeSB9KTtcbiAgICB9XG5cbiAgICAvLyBTb2Z0IGdyb3VuZCBzaGFkb3cgdW5kZXIgc2l0dGluZyBjb3cncyB0YWlsXG4gICAgaWYgKHRhaWwuaXNTaXR0aW5nKSB7XG4gICAgICBnLmxpbmVTdHlsZSg1LjUsIDB4N2M1NTJkLCAwLjI0KTtcbiAgICAgIGcuYmVnaW5QYXRoKCk7XG4gICAgICBnLm1vdmVUbyhwdHNbMF0ueCwgcHRzWzBdLnkgKyA0KTtcbiAgICAgIGZvciAobGV0IGkgPSAxOyBpIDwgcHRzLmxlbmd0aDsgaSsrKSB7XG4gICAgICAgIGcubGluZVRvKHB0c1tpXS54LCBwdHNbaV0ueSArIDQpO1xuICAgICAgfVxuICAgICAgZy5zdHJva2VQYXRoKCk7XG4gICAgfVxuXG4gICAgLy8gRGFyayBzZXBpYSBpbmsgb3V0bGluZSBvZiB0YWlsIHNoYWZ0ICh0YXBlcnMgc2xpZ2h0bHkgdG93YXJkIHRpcClcbiAgICBmb3IgKGxldCBpID0gMDsgaSA8IHB0cy5sZW5ndGggLSAxOyBpKyspIHtcbiAgICAgIGNvbnN0IHQgPSBpIC8gKHB0cy5sZW5ndGggLSAxKTtcbiAgICAgIGNvbnN0IG91dGxpbmVXID0gKHRhaWwuaXNTaXR0aW5nID8gNC44IDogNS4yKSAqICgxIC0gdCAqIDAuMzQpO1xuICAgICAgZy5saW5lU3R5bGUob3V0bGluZVcsIDB4MjQxODBmLCAwLjkyKTtcbiAgICAgIGcuYmVnaW5QYXRoKCk7XG4gICAgICBnLm1vdmVUbyhwdHNbaV0ueCwgcHRzW2ldLnkpO1xuICAgICAgZy5saW5lVG8ocHRzW2kgKyAxXS54LCBwdHNbaSArIDFdLnkpO1xuICAgICAgZy5zdHJva2VQYXRoKCk7XG4gICAgfVxuXG4gICAgLy8gV2FybSBjcmVhbS9vZmYtd2hpdGUgd2F0ZXJjb2xvciBpbm5lciB0YWlsIHNoYWZ0XG4gICAgY29uc3Qgc2hhZnRDb2xvciA9IHRhaWwuaXNTaXR0aW5nID8gMHhlZmUzY2IgOiAweGUzZGFjODtcbiAgICBmb3IgKGxldCBpID0gMDsgaSA8IHB0cy5sZW5ndGggLSAxOyBpKyspIHtcbiAgICAgIGNvbnN0IHQgPSBpIC8gKHB0cy5sZW5ndGggLSAxKTtcbiAgICAgIGNvbnN0IGZpbGxXID0gKHRhaWwuaXNTaXR0aW5nID8gMi40IDogMi42KSAqICgxIC0gdCAqIDAuMzgpO1xuICAgICAgZy5saW5lU3R5bGUoZmlsbFcsIHNoYWZ0Q29sb3IsIDAuOTYpO1xuICAgICAgZy5iZWdpblBhdGgoKTtcbiAgICAgIGcubW92ZVRvKHB0c1tpXS54LCBwdHNbaV0ueSk7XG4gICAgICBnLmxpbmVUbyhwdHNbaSArIDFdLngsIHB0c1tpICsgMV0ueSk7XG4gICAgICBnLnN0cm9rZVBhdGgoKTtcbiAgICB9XG5cbiAgICAvLyBEYXJrIHR1ZnRlZCB0YWlsIGJydXNoIGF0IHRoZSBlbmQgKHRlYXJkcm9wICsgd2lzcHMgbWF0Y2hpbmcgdGhlIGluayBpbGx1c3RyYXRpb24pXG4gICAgY29uc3QgdGlwID0gcHRzW3B0cy5sZW5ndGggLSAxXTtcbiAgICBjb25zdCBwcmV2ID0gcHRzW3B0cy5sZW5ndGggLSAyXTtcbiAgICBjb25zdCBkaXJBbmcgPSBNYXRoLmF0YW4yKHRpcC55IC0gcHJldi55LCB0aXAueCAtIHByZXYueCk7XG4gICAgY29uc3QgY29zID0gTWF0aC5jb3MoZGlyQW5nKTtcbiAgICBjb25zdCBzaW4gPSBNYXRoLnNpbihkaXJBbmcpO1xuICAgIGNvbnN0IHR1ZnRMZW4gPSB0YWlsLmlzU2l0dGluZyA/IDE1IDogMTk7XG4gICAgY29uc3QgdHVmdFcgPSB0YWlsLmlzU2l0dGluZyA/IDUuMiA6IDUuNjtcblxuICAgIGNvbnN0IHAweCA9IHRpcC54IC0gY29zICogMztcbiAgICBjb25zdCBwMHkgPSB0aXAueSAtIHNpbiAqIDM7XG4gICAgY29uc3QgbWlkWCA9IHRpcC54ICsgY29zICogKHR1ZnRMZW4gKiAwLjQ1KTtcbiAgICBjb25zdCBtaWRZID0gdGlwLnkgKyBzaW4gKiAodHVmdExlbiAqIDAuNDUpO1xuICAgIGNvbnN0IGVuZFggPSB0aXAueCArIGNvcyAqIHR1ZnRMZW47XG4gICAgY29uc3QgZW5kWSA9IHRpcC55ICsgc2luICogdHVmdExlbjtcbiAgICBjb25zdCBwZXJwWCA9IC1zaW47XG4gICAgY29uc3QgcGVycFkgPSBjb3M7XG5cbiAgICBnLmZpbGxTdHlsZSgweDJhMjExYSwgMC45NCk7XG4gICAgZy5iZWdpblBhdGgoKTtcbiAgICBnLm1vdmVUbyhwMHgsIHAweSk7XG4gICAgZy5saW5lVG8obWlkWCArIHBlcnBYICogdHVmdFcsIG1pZFkgKyBwZXJwWSAqIHR1ZnRXKTtcbiAgICBnLmxpbmVUbyhlbmRYLCBlbmRZKTtcbiAgICBnLmxpbmVUbyhtaWRYIC0gcGVycFggKiB0dWZ0VywgbWlkWSAtIHBlcnBZICogdHVmdFcpO1xuICAgIGcuY2xvc2VQYXRoKCk7XG4gICAgZy5maWxsUGF0aCgpO1xuXG4gICAgLy8gU3VidGxlIHdhcm1lciBzZXBpYSBoYWlyIGhpZ2hsaWdodCBpbnNpZGUgdGhlIGRhcmsgdHVmdFxuICAgIGcubGluZVN0eWxlKDEuNCwgMHg1YzRhMzgsIDAuNjUpO1xuICAgIGcuYmVnaW5QYXRoKCk7XG4gICAgZy5tb3ZlVG8odGlwLngsIHRpcC55KTtcbiAgICBnLmxpbmVUbyhlbmRYIC0gY29zICogMywgZW5kWSAtIHNpbiAqIDMpO1xuICAgIGcuc3Ryb2tlUGF0aCgpO1xuXG4gICAgLy8gVGlueSB3aXNweSBoYWlycyBhdCB0aGUgdGlwXG4gICAgZy5saW5lU3R5bGUoMS4yLCAweDI0MTgwZiwgMC44NSk7XG4gICAgZy5iZWdpblBhdGgoKTtcbiAgICBnLm1vdmVUbyhlbmRYIC0gY29zICogNCArIHBlcnBYICogMiwgZW5kWSAtIHNpbiAqIDQgKyBwZXJwWSAqIDIpO1xuICAgIGcubGluZVRvKGVuZFggKyBjb3MgKiAzICsgcGVycFggKiAzLjUsIGVuZFkgKyBzaW4gKiAzICsgcGVycFkgKiAzLjUpO1xuICAgIGcubW92ZVRvKGVuZFggLSBjb3MgKiA0IC0gcGVycFggKiAyLCBlbmRZIC0gc2luICogNCAtIHBlcnBZICogMik7XG4gICAgZy5saW5lVG8oZW5kWCArIGNvcyAqIDIgLSBwZXJwWCAqIDIuNSwgZW5kWSArIHNpbiAqIDIgLSBwZXJwWSAqIDIuNSk7XG4gICAgZy5zdHJva2VQYXRoKCk7XG4gIH1cblxuICBwcml2YXRlIGRyYXdTd2F5aW5nQ293YmVsbChnOiBQaGFzZXIuR2FtZU9iamVjdHMuR3JhcGhpY3MpOiB2b2lkIHtcbiAgICAvLyBTaXR0aW5nIGNvdydzIGJyYXNzIGJlbGwgc2l0cyBhcm91bmQgd29ybGQgKDMwNiwgNTYwKVxuICAgIGNvbnN0IHBpdm90WCA9IDMwNjtcbiAgICBjb25zdCBwaXZvdFkgPSA1NTk7XG4gICAgY29uc3QgZGFtcCA9IE1hdGgubWluKDEsIHRoaXMuYmVsbFN3YXlUaW1lciAvIDEuMzUpO1xuICAgIGNvbnN0IHN3aW5nID0gTWF0aC5zaW4odGhpcy5iZWxsU3dheVBoYXNlKSAqIDAuMzggKiBkYW1wO1xuICAgIGNvbnN0IGJ4ID0gcGl2b3RYICsgTWF0aC5zaW4oc3dpbmcpICogNy41O1xuICAgIGNvbnN0IGJ5ID0gcGl2b3RZICsgTWF0aC5jb3Moc3dpbmcpICogNy41O1xuXG4gICAgLy8gU3VidGxlIHdhcm0gYnJhc3MgYmVsbCB0cmFwZXpvaWQvY2lyY2xlIHN3aW5naW5nIG9uIGl0cyByb3BlXG4gICAgZy5maWxsU3R5bGUoMHhjNDhiM2IsIDAuOSAqIGRhbXApO1xuICAgIGcubGluZVN0eWxlKDEuNiwgMHgyNjE4MGQsIDAuODUgKiBkYW1wKTtcbiAgICBnLmZpbGxDaXJjbGUoYngsIGJ5LCA0LjQpO1xuICAgIGcuc3Ryb2tlQ2lyY2xlKGJ4LCBieSwgNC40KTtcblxuICAgIC8vIFRpbnkgZ29sZGVuIGdsZWFtICsgc29mdCBjb25jZW50cmljIGNoaW1lIGFyYyB3aGlsZSByaW5naW5nXG4gICAgZy5maWxsU3R5bGUoMHhmZmU3OWMsIDAuOCAqIGRhbXApO1xuICAgIGcuZmlsbENpcmNsZShieCAtIDEuMiwgYnkgLSAxLjIsIDEuMyk7XG5cbiAgICBpZiAoZGFtcCA+IDAuMzUpIHtcbiAgICAgIGNvbnN0IHJpbmdSID0gOCArICgxIC0gZGFtcCkgKiAxNDtcbiAgICAgIGcubGluZVN0eWxlKDEuMywgMHhmZmYwYzIsIChkYW1wIC0gMC4zNSkgKiAwLjU1KTtcbiAgICAgIGcuc3Ryb2tlQ2lyY2xlKGJ4LCBieSwgcmluZ1IpO1xuICAgIH1cbiAgfVxuXG4gIHByaXZhdGUgZHJhd0ZseShnOiBQaGFzZXIuR2FtZU9iamVjdHMuR3JhcGhpY3MsIGY6IEFtYmllbnRGbHkpOiB2b2lkIHtcbiAgICBjb25zdCBmbHV0dGVyID0gTWF0aC5zaW4oZi53aW5nUGhhc2UpICogMS40O1xuICAgIC8vIEZhaW50IHRyYW5zbHVjZW50IHdpbmdzXG4gICAgZy5maWxsU3R5bGUoMHhmNWYwZTIsIDAuNDgpO1xuICAgIGcuZmlsbEVsbGlwc2UoZi54IC0gMS41LCBmLnkgLSAxLjQgKyBmbHV0dGVyICogMC4zNSwgMy4yLCAxLjgpO1xuICAgIGcuZmlsbEVsbGlwc2UoZi54ICsgMS41LCBmLnkgLSAxLjQgLSBmbHV0dGVyICogMC4zNSwgMy4yLCAxLjgpO1xuICAgIC8vIFRpbnkgZGFyayBmbHkgYm9keVxuICAgIGcuZmlsbFN0eWxlKDB4MWYxODEyLCAwLjg4KTtcbiAgICBnLmZpbGxDaXJjbGUoZi54LCBmLnksIDEuNjUpO1xuICB9XG5cbiAgcHVibGljIGRlc3Ryb3koKTogdm9pZCB7XG4gICAgdGhpcy5wYXRjaGVzID0gW107XG4gICAgdGhpcy50YWlscyA9IFtdO1xuICAgIHRoaXMuZmxpZXMgPSBbXTtcbiAgICB0aGlzLmNvbnRhaW5lci5kZXN0cm95KHRydWUpO1xuICB9XG59XG4iXSwKICAibWFwcGluZ3MiOiAiOzs7Ozs7Ozs7Ozs7Ozs7Ozs7Ozs7Ozs7Ozs7Ozs7OztBQUFBO0FBQUE7QUFBQSxhQUFPLFVBQVUsV0FBVztBQUFBO0FBQUE7OztBQ0E1QixNQUFBQSxpQkFBbUI7OztBQ0FuQixzQkFBbUI7OztBQzREbkIsTUFBTSwwQkFBMEI7QUFHaEMsTUFBTSxtQkFBbUIsb0JBQUksUUFBMkI7QUFFeEQsV0FBUyxnQkFBOEM7QUFDckQsV0FBUSxXQUErQztBQUFBLEVBQ3pEO0FBRUEsV0FBUyxnQkFDUCxTQUNBLElBQ1k7QUFDWixRQUFJLGlCQUFpQixJQUFJLE9BQU8sR0FBRztBQUNqQyxhQUFPLFFBQVEsT0FBTyxJQUFJLE1BQU0sd0JBQXdCLENBQUM7QUFBQSxJQUMzRDtBQUNBLFdBQU8sSUFBSSxRQUFXLENBQUMsU0FBUyxXQUFXO0FBQ3pDLFVBQUksVUFBVTtBQUNkLFlBQU0sUUFBUSxXQUFXLE1BQU07QUFDN0IsWUFBSSxRQUFTO0FBQ2Isa0JBQVU7QUFDVix5QkFBaUIsSUFBSSxPQUFPO0FBQzVCLGdCQUFRO0FBQUEsVUFDTjtBQUFBLFFBQ0Y7QUFDQSxlQUFPLElBQUksTUFBTSx3QkFBd0IsQ0FBQztBQUFBLE1BQzVDLEdBQUcsdUJBQXVCO0FBRTFCLGNBQVEsUUFBUSxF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Q0EsU0FBUztBQUNQLGdCQUFNLE1BQU0sT0FBTztBQUFBLFFBQ3JCO0FBQUEsUUFDQSxXQUFXLE1BQWlCO0FBQzFCLGdCQUFNLFdBQVcsUUFBUSxJQUFJO0FBQUEsUUFDL0I7QUFBQSxRQUNBLGlCQUFpQjtBQUNmLGdCQUFNLGVBQWU7QUFBQSxRQUN2QjtBQUFBLE1BQ0Y7QUFBQSxJQUNGO0FBQUEsRUFDRjs7O0FMN2hEQSxNQUFNLFNBQXVDO0FBQUEsSUFDM0MsTUFBTSxlQUFBQyxRQUFPO0FBQUEsSUFDYixRQUFRO0FBQUEsSUFDUixpQkFBaUI7QUFBQSxJQUNqQixPQUFPO0FBQUEsTUFDTCxNQUFNLGVBQUFBLFFBQU8sTUFBTTtBQUFBLE1BQ25CLE9BQU8sT0FBTztBQUFBLE1BQ2QsUUFBUSxPQUFPO0FBQUEsSUFDakI7QUFBQSxJQUNBLFFBQVE7QUFBQSxNQUNOLFdBQVc7QUFBQSxNQUNYLGNBQWM7QUFBQSxJQUNoQjtBQUFBLElBQ0EsT0FBTyxDQUFDLFdBQVcsVUFBVTtBQUFBLEVBQy9CO0FBRUEsTUFBTSxPQUFPLElBQUksZUFBQUEsUUFBTyxLQUFLLE1BQU07QUFFbkMsU0FBTyxpQkFBaUIsb0JBQW9CLENBQUMsT0FBTztBQUNsRCxPQUFHLGVBQWU7QUFBQSxFQUNwQixDQUFDO0FBRUQsU0FBTyxpQkFBaUIsd0JBQXdCLE1BQU07QUFDcEQsUUFBSSxLQUFLLFVBQVU7QUFDakIsV0FBSyxNQUFNLFFBQVE7QUFBQSxJQUNyQjtBQUFBLEVBQ0YsQ0FBQzsiLAogICJuYW1lcyI6IFsiaW1wb3J0X3BoYXNlciIsICJQaGFzZXIiLCAiaW1wb3J0X3BoYXNlciIsICJpbXBvcnRfcGhhc2VyIiwgIlBoYXNlciIsICJQaGFzZXIiLCAiUGhhc2VyIl0KfQo=
