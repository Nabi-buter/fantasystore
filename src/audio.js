// ============================================================
//  Audio — procedural chiptune SFX + sequenced music (WebAudio)
// ============================================================
'use strict';
G.audio = (function () {
  let ctx = null, master, musicBus, sfxBus, noiseBuf;
  const vol = { music: 0.5, sfx: 0.7 };
  try {
    const s = JSON.parse(localStorage.getItem('fantasystore_audio') || 'null');
    if (s) Object.assign(vol, s);
  } catch (e) {}

  function init() {
    if (ctx) { if (ctx.state === 'suspended') ctx.resume(); return; }
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return;
    ctx = new AC();
    master = ctx.createGain(); master.gain.value = 0.8; master.connect(ctx.destination);
    const comp = ctx.createDynamicsCompressor(); comp.connect(master);
    musicBus = ctx.createGain(); musicBus.gain.value = vol.music * 0.55; musicBus.connect(comp);
    sfxBus = ctx.createGain(); sfxBus.gain.value = vol.sfx; sfxBus.connect(comp);
    noiseBuf = ctx.createBuffer(1, ctx.sampleRate * 1, ctx.sampleRate);
    const d = noiseBuf.getChannelData(0);
    for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    if (pendingTrack) { const t = pendingTrack; pendingTrack = null; playMusic(t); }
  }

  const mtof = (m) => 440 * Math.pow(2, (m - 69) / 12);

  function tone(o) {
    // o: {f, f2, type, t, dur, vol, a, bus, det}
    if (!ctx) return;
    const t0 = o.t || ctx.currentTime;
    const osc = ctx.createOscillator();
    const g = ctx.createGain();
    osc.type = o.type || 'square';
    osc.frequency.setValueAtTime(o.f, t0);
    if (o.f2) osc.frequency.exponentialRampToValueAtTime(Math.max(20, o.f2), t0 + o.dur);
    if (o.det) osc.detune.value = o.det;
    const v = o.vol == null ? 0.2 : o.vol;
    const a = o.a || 0.005;
    g.gain.setValueAtTime(0.0001, t0);
    g.gain.linearRampToValueAtTime(v, t0 + a);
    g.gain.exponentialRampToValueAtTime(0.0001, t0 + o.dur);
    osc.connect(g); g.connect(o.bus || sfxBus);
    osc.start(t0); osc.stop(t0 + o.dur + 0.05);
  }
  function noise(o) {
    if (!ctx) return;
    const t0 = o.t || ctx.currentTime;
    const src = ctx.createBufferSource(); src.buffer = noiseBuf;
    const f = ctx.createBiquadFilter(); f.type = o.ftype || 'lowpass';
    f.frequency.setValueAtTime(o.freq || 2000, t0);
    if (o.freq2) f.frequency.exponentialRampToValueAtTime(o.freq2, t0 + o.dur);
    const g = ctx.createGain();
    g.gain.setValueAtTime(o.vol == null ? 0.3 : o.vol, t0);
    g.gain.exponentialRampToValueAtTime(0.0001, t0 + o.dur);
    src.connect(f); f.connect(g); g.connect(o.bus || sfxBus);
    src.start(t0); src.stop(t0 + o.dur + 0.05);
  }

  const SFX = {
    ui: () => tone({ f: 880, dur: 0.05, vol: 0.08, type: 'square' }),
    uiOpen: () => { tone({ f: 660, dur: 0.06, vol: 0.08 }); tone({ f: 990, dur: 0.08, vol: 0.08, t: ctx.currentTime + 0.05 }); },
    uiClose: () => { tone({ f: 990, dur: 0.05, vol: 0.07 }); tone({ f: 660, dur: 0.07, vol: 0.07, t: ctx.currentTime + 0.04 }); },
    blip: () => tone({ f: 520 + Math.random() * 60, dur: 0.03, vol: 0.05, type: 'square' }),
    swing: () => noise({ dur: 0.12, freq: 3000, freq2: 600, vol: 0.18, ftype: 'bandpass' }),
    hit: () => { tone({ f: 220, f2: 80, dur: 0.12, vol: 0.25, type: 'square' }); noise({ dur: 0.08, freq: 1500, vol: 0.2 }); },
    chop: () => { tone({ f: 180, f2: 120, dur: 0.08, vol: 0.25, type: 'triangle' }); noise({ dur: 0.06, freq: 900, vol: 0.25 }); },
    mine: () => { tone({ f: 1400, f2: 900, dur: 0.06, vol: 0.12, type: 'square' }); noise({ dur: 0.1, freq: 4000, freq2: 1200, vol: 0.2, ftype: 'highpass' }); },
    rustle: () => noise({ dur: 0.15, freq: 5000, freq2: 2000, vol: 0.12, ftype: 'highpass' }),
    break: () => { noise({ dur: 0.3, freq: 1200, freq2: 200, vol: 0.35 }); tone({ f: 120, f2: 50, dur: 0.25, vol: 0.25, type: 'triangle' }); },
    pickup: () => { tone({ f: 784, dur: 0.05, vol: 0.1 }); tone({ f: 1175, dur: 0.08, vol: 0.1, t: ctx.currentTime + 0.05 }); },
    coin: () => { tone({ f: 988, dur: 0.06, vol: 0.12 }); tone({ f: 1319, dur: 0.18, vol: 0.12, t: ctx.currentTime + 0.06 }); },
    buy: () => { [1047, 1319, 1568, 2093].forEach((f, i) => tone({ f, dur: 0.12, vol: 0.1, t: ctx.currentTime + i * 0.05 })); },
    craft: () => { [523, 659, 784].forEach((f, i) => tone({ f, dur: 0.1, vol: 0.1, type: 'triangle', t: ctx.currentTime + i * 0.06 })); },
    perfect: () => { [784, 988, 1175, 1568].forEach((f, i) => tone({ f, dur: 0.15, vol: 0.11, type: 'square', t: ctx.currentTime + i * 0.06 })); },
    good: () => { [659, 880].forEach((f, i) => tone({ f, dur: 0.12, vol: 0.1, type: 'square', t: ctx.currentTime + i * 0.07 })); },
    fail: () => { tone({ f: 300, f2: 150, dur: 0.3, vol: 0.12, type: 'sawtooth' }); },
    door: () => { tone({ f: 200, f2: 140, dur: 0.15, vol: 0.15, type: 'triangle' }); noise({ dur: 0.1, freq: 600, vol: 0.12 }); },
    hurt: () => { tone({ f: 440, f2: 110, dur: 0.25, vol: 0.22, type: 'sawtooth' }); },
    enemyDie: () => { tone({ f: 600, f2: 60, dur: 0.35, vol: 0.18, type: 'square' }); noise({ dur: 0.25, freq: 2000, freq2: 300, vol: 0.2 }); },
    tink: () => { tone({ f: 1760, dur: 0.06, vol: 0.09, type: 'square' }); tone({ f: 2350, dur: 0.1, vol: 0.05, type: 'triangle', t: ctx.currentTime + 0.03 }); },
    tell: () => { tone({ f: 880, dur: 0.05, vol: 0.07, type: 'square' }); tone({ f: 1175, dur: 0.07, vol: 0.07, type: 'square', t: ctx.currentTime + 0.06 }); },
    dodge: () => noise({ dur: 0.15, freq: 1200, freq2: 3500, vol: 0.12, ftype: 'bandpass' }),
    bell: () => { tone({ f: 1568, dur: 0.6, vol: 0.12, type: 'sine' }); tone({ f: 2093, dur: 0.5, vol: 0.06, type: 'sine', t: ctx.currentTime + 0.01 }); },
    levelup: () => { [523, 659, 784, 1047, 784, 1047, 1319].forEach((f, i) => tone({ f, dur: 0.16, vol: 0.1, type: 'square', t: ctx.currentTime + i * 0.08 })); },
    magic: () => { for (let i = 0; i < 6; i++) tone({ f: 800 + i * 220, dur: 0.12, vol: 0.06, type: 'sine', t: ctx.currentTime + i * 0.04 }); },
    angry: () => { tone({ f: 160, dur: 0.12, vol: 0.12, type: 'sawtooth' }); tone({ f: 140, dur: 0.15, vol: 0.12, type: 'sawtooth', t: ctx.currentTime + 0.12 }); },
    heart: () => { tone({ f: 1047, dur: 0.08, vol: 0.08, type: 'sine' }); tone({ f: 1397, dur: 0.14, vol: 0.08, type: 'sine', t: ctx.currentTime + 0.08 }); },
    splash: () => noise({ dur: 0.3, freq: 3000, freq2: 500, vol: 0.2, ftype: 'bandpass' }),
    sleep: () => { [784, 659, 523, 392].forEach((f, i) => tone({ f, dur: 0.4, vol: 0.08, type: 'sine', t: ctx.currentTime + i * 0.25 })); },
    quake: () => { noise({ dur: 1.4, freq: 180, freq2: 60, vol: 0.5 }); tone({ f: 50, f2: 30, dur: 1.4, vol: 0.3, type: 'sine' }); },
    eat: () => { noise({ dur: 0.05, freq: 1500, vol: 0.15 }); noise({ dur: 0.05, freq: 1200, vol: 0.15, t: ctx.currentTime + 0.1 }); tone({ f: 600, f2: 900, dur: 0.15, vol: 0.08, t: ctx.currentTime + 0.2 }); },
    boss: () => { tone({ f: 80, f2: 40, dur: 1.2, vol: 0.35, type: 'sawtooth' }); noise({ dur: 1, freq: 400, vol: 0.3 }); },
  };

  function sfx(name) {
    if (!ctx || !SFX[name]) return;
    try { SFX[name](); } catch (e) {}
  }

  // ------------------- music -------------------
  const NOTE = { C: 0, 'C#': 1, Db: 1, D: 2, 'D#': 3, Eb: 3, E: 4, F: 5, 'F#': 6, Gb: 6, G: 7, 'G#': 8, Ab: 8, A: 9, 'A#': 10, Bb: 10, B: 11 };
  function parse(str) {
    // tokens: note+octave, '.' rest, '-' hold
    return str.replace(/\|/g, ' ').trim().split(/\s+/).map((t) => {
      if (t === '.' || t === '-') return t;
      const m = t.match(/^([A-G][#b]?)(-?\d)$/);
      if (!m) return '.';
      return 12 * (parseInt(m[2]) + 1) + NOTE[m[1]];
    });
  }
  const TRACKS = {
    day: {
      bpm: 104, voices: [
        { type: 'square', vol: 0.05, rel: 0.9, notes: parse('E5 . G5 . A5 G5 E5 . | D5 . E5 . C5 - - . | E5 . G5 . A5 C6 A5 G5 | E5 - D5 . - - - . | F5 . A5 . C6 . A5 . | G5 . E5 . C5 . D5 . | E5 . E5 D5 C5 . A4 . | C5 - - - . . . .') },
        { type: 'triangle', vol: 0.16, rel: 0.8, notes: parse('C3 . G3 . C3 . G3 . | G2 . D3 . G2 . D3 . | A2 . E3 . A2 . E3 . | G2 . D3 . G2 . B2 . | F2 . C3 . F2 . C3 . | C3 . G3 . C3 . G3 . | F2 . C3 . G2 . D3 . | C3 . G3 . C3 - - .') },
        { type: 'sine', vol: 0.035, rel: 0.5, notes: parse('C5 E5 G5 E5 C5 E5 G5 E5 | B4 D5 G5 D5 B4 D5 G5 D5 | A4 C5 E5 C5 A4 C5 E5 C5 | B4 D5 G5 D5 B4 D5 G5 D5 | A4 C5 F5 C5 A4 C5 F5 C5 | G4 C5 E5 C5 G4 C5 E5 C5 | A4 C5 F5 C5 B4 D5 G5 D5 | C5 E5 G5 C6 G5 E5 C5 .') },
      ],
    },
    night: {
      bpm: 72, voices: [
        { type: 'sine', vol: 0.09, rel: 1.4, notes: parse('A5 . C6 . E6 . D6 C6 | B5 . G5 . E5 - - . | F5 . A5 . C6 . B5 A5 | G#5 - - . E5 - - . | A5 . C6 . E6 . G6 F6 | E6 . D6 . C6 . B5 . | C6 . A5 . F5 . G#5 . | A5 - - - - - - .') },
        { type: 'triangle', vol: 0.13, rel: 1.6, notes: parse('A2 - - - E3 - - - | G2 - - - D3 - - - | F2 - - - C3 - - - | E2 - - - B2 - - - | A2 - - - E3 - - - | G2 - - - D3 - - - | F2 - - - E2 - - - | A2 - - - - - - .') },
        { type: 'sine', vol: 0.03, rel: 2.0, notes: parse('A3 - - - - - - - | G3 - - - - - - - | F3 - - - - - - - | E3 - - - - - - - | A3 - - - - - - - | G3 - - - - - - - | F3 - - - E3 - - - | A3 - - - - - - -') },
      ],
    },
    dungeon: {
      bpm: 88, voices: [
        { type: 'triangle', vol: 0.18, rel: 0.5, notes: parse('D2 . . D2 . . F2 . | D2 . . D2 . . C2 . | A#1 . . A#1 . . A1 . | D2 . . D2 . . A1 . | D2 . . D2 . . F2 . | D2 . . D2 . . G2 . | A#1 . . A1 . . C#2 . | D2 . . . . . . .') },
        { type: 'square', vol: 0.03, rel: 1.4, notes: parse('D4 - - - . . . . | F4 - E4 - . . . . | D4 - - - . . A3 - | - - . . . . . . | A4 - - - G4 - F4 - | E4 - - - . . . . | F4 - E4 - C#4 - - - | D4 - - - . . . .') },
        { type: 'sine', vol: 0.025, rel: 0.3, notes: parse('. . . . . . . D6 | . . . . . . . . | . . . . . . . A5 | . . . . . . . . | . . . . . . . D6 | . . . . . . . . | . . . . . . . C#6 | . . . . . . . .') },
      ],
    },
    title: {
      bpm: 84, voices: [
        { type: 'square', vol: 0.045, rel: 1.2, notes: parse('E5 - G5 - A5 - - . | G5 - E5 - D5 - - . | C5 - E5 - G5 - C6 - | B5 - - - - - - . | A5 - C6 - B5 - G5 - | E5 - G5 - A5 - - . | G5 - E5 - D5 - E5 - | C5 - - - - - - .') },
        { type: 'triangle', vol: 0.14, rel: 1.4, notes: parse('A2 - - - E3 - - - | F2 - - - C3 - - - | C3 - - - G2 - - - | G2 - - - D3 - - - | F2 - - - C3 - - - | A2 - - - E3 - - - | F2 - - - G2 - - - | C3 - - - - - - .') },
        { type: 'sine', vol: 0.03, rel: 0.6, notes: parse('A4 C5 E5 C5 A4 C5 E5 C5 | F4 A4 C5 A4 F4 A4 C5 A4 | E4 G4 C5 G4 E4 G4 C5 G4 | D4 G4 B4 G4 D4 G4 B4 G4 | F4 A4 C5 A4 F4 A4 C5 A4 | A4 C5 E5 C5 A4 C5 E5 C5 | F4 A4 C5 A4 G4 B4 D5 B4 | C5 E5 G5 E5 C5 . . .') },
      ],
    },
    boss: {
      bpm: 132, voices: [
        { type: 'sawtooth', vol: 0.05, rel: 0.25, notes: parse('D3 D3 F3 D3 G3 D3 G#3 G3 | D3 D3 F3 D3 C4 A#3 A3 F3 | D3 D3 F3 D3 G3 D3 G#3 G3 | A#3 A3 G3 F3 E3 F3 E3 C#3') },
        { type: 'triangle', vol: 0.2, rel: 0.2, notes: parse('D2 . D2 . D2 . D2 . | A#1 . A#1 . A#1 . A#1 . | D2 . D2 . D2 . D2 . | A1 . A1 . C#2 . A1 .') },
        { type: 'square', vol: 0.03, rel: 0.6, notes: parse('A4 - - - G4 - F4 - | A4 - - - A#4 - A4 - | D5 - - - C5 - A#4 - | A4 - G4 - E4 - C#4 -') },
      ],
    },
    festival: {
      bpm: 120, voices: [
        { type: 'square', vol: 0.05, rel: 0.6, notes: parse('G5 . E5 G5 A5 . G5 . | E5 . C5 E5 D5 . . . | G5 . E5 G5 A5 . C6 . | B5 . A5 . G5 . . . | A5 . F5 A5 C6 . A5 . | G5 . E5 G5 C6 . G5 . | F5 . D5 F5 E5 . D5 . | C5 . E5 . C5 . . .') },
        { type: 'triangle', vol: 0.15, rel: 0.4, notes: parse('C3 G3 C3 G3 C3 G3 C3 G3 | A2 E3 A2 E3 G2 D3 G2 D3 | C3 G3 C3 G3 F2 C3 F2 C3 | G2 D3 G2 D3 G2 D3 G2 D3 | F2 C3 F2 C3 F2 C3 F2 C3 | C3 G3 C3 G3 C3 G3 C3 G3 | D3 A3 D3 A3 G2 D3 G2 D3 | C3 G3 E3 G3 C3 . . .') },
      ],
    },
  };

  let current = null, pendingTrack = null, step = 0, nextTime = 0, timer = null, trackGain = null;
  function playMusic(name) {
    if (!ctx) { pendingTrack = name; return; }
    if (current === name) return;
    // fade old
    if (trackGain) {
      const old = trackGain;
      old.gain.setTargetAtTime(0.0001, ctx.currentTime, 0.4);
      setTimeout(() => old.disconnect(), 2500);
    }
    current = name;
    clearInterval(timer);
    if (!name || !TRACKS[name]) { trackGain = null; return; }
    trackGain = ctx.createGain();
    trackGain.gain.setValueAtTime(0.0001, ctx.currentTime);
    trackGain.gain.setTargetAtTime(1, ctx.currentTime, 0.6);
    trackGain.connect(musicBus);
    step = 0; nextTime = ctx.currentTime + 0.1;
    const tr = TRACKS[name];
    const stepDur = 60 / tr.bpm / 2;
    const len = Math.max(...tr.voices.map((v) => v.notes.length));
    const myGain = trackGain;
    timer = setInterval(() => {
      if (!ctx || myGain !== trackGain) return;
      while (nextTime < ctx.currentTime + 0.25) {
        for (const v of tr.voices) {
          const n = v.notes[step % v.notes.length];
          if (typeof n === 'number') {
            // count holds
            let holds = 1;
            while (v.notes[(step + holds) % v.notes.length] === '-' && holds < 16) holds++;
            tone({ f: mtof(n), type: v.type, t: nextTime, dur: stepDur * holds * v.rel + 0.05, vol: v.vol, a: 0.01, bus: myGain });
          }
        }
        step = (step + 1) % len;
        nextTime += stepDur;
      }
    }, 50);
  }

  function setVol(kind, v) {
    vol[kind] = v;
    try { localStorage.setItem('fantasystore_audio', JSON.stringify(vol)); } catch (e) {}
    if (!ctx) return;
    if (kind === 'music') musicBus.gain.value = v * 0.55;
    else sfxBus.gain.value = v;
  }

  return { init, sfx, playMusic, setVol, vol, get track() { return current; } };
})();
