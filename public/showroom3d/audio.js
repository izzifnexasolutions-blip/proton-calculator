// Synthesised sounds (Web Audio oscillators + noise). No recordings are used: these are NOT the real e.MAS 7 sounds.
//  horn: two detuned saw tones (~415/500 Hz) through a soft clipper;  motor: whine that rises with speed + low-speed pedestrian tone;
//  engine: 4-cylinder firing tone (rpm/30 Hz) + intake noise, with a starter crank;  indicator: short click.
export function createAudio() {
  const A = { ctx: null, on: true, vol: 0.7, st: { horn: 0, motor: 0, motorHz: 0, avas: 0, engine: 0, fireHz: 0 } };
  let C, master, an, buf, ev, avas, en, horn;
  const curve = (k) => { const n = 1024, c = new Float32Array(n); for (let i = 0; i < n; i++) { const x = i / (n - 1) * 2 - 1; c[i] = Math.tanh(k * x) / Math.tanh(k); } return c; };
  const osc = (type, f, to) => { const o = C.createOscillator(); o.type = type; o.frequency.value = f; o.connect(to); o.start(); return o; };
  const gain = (v, to) => { const g = C.createGain(); g.gain.value = v; if (to) g.connect(to); return g; };
  const filt = (type, f, q, to) => { const b = C.createBiquadFilter(); b.type = type; b.frequency.value = f; b.Q.value = q; if (to) b.connect(to); return b; };
  A.init = () => {
    if (C) { if (C.state !== 'running') C.resume().catch(()=>{}); return; }
    const AC = window.AudioContext || window.webkitAudioContext; if (!AC) return;
    C = A.ctx = new AC();
    const comp = C.createDynamicsCompressor(); an = C.createAnalyser(); an.fftSize = 1024;
    master = gain(A.on ? A.vol : 0, comp); comp.connect(an); an.connect(C.destination);
    buf = C.createBuffer(1, C.sampleRate * 2, C.sampleRate); const d = buf.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    const noise = (to) => { const s = C.createBufferSource(); s.buffer = buf; s.loop = true; s.connect(to); s.start(); return s; };
    // electric motor
    ev = { g: gain(0, master) }; ev.f = filt('bandpass', 900, 0.8, ev.g);
    ev.o1 = osc('sine', 90, ev.f); ev.o2g = gain(0.5, ev.f); ev.o2 = osc('sine', 180, ev.o2g); ev.o3g = gain(0.18, ev.g); ev.o3 = osc('triangle', 430, ev.o3g);
    // low-speed pedestrian warning tone (soft two-note pad with tremolo)
    avas = { g: gain(0, master) }; avas.t = gain(0.6, avas.g); avas.a = osc('sine', 330, avas.t); avas.b = osc('sine', 495, avas.t);
    avas.lfo = osc('sine', 3.2, gain(0.35, avas.t.gain));
    // engine
    en = { g: gain(0, master) }; en.sh = C.createWaveShaper(); en.sh.curve = curve(2.2); en.sh.connect(en.g);
    en.lp = filt('lowpass', 600, 0.9, en.sh);
    en.saw = osc('sawtooth', 30, en.lp); en.subg = gain(0.7, en.lp); en.sub = osc('sine', 15, en.subg); en.sqg = gain(0.25, en.lp); en.sq = osc('square', 15, en.sqg);
    en.ng = gain(0.3, en.lp); en.bp = filt('bandpass', 200, 1.4, en.ng); noise(en.bp);
    // horn
    horn = { g: gain(0, master) }; horn.sh = C.createWaveShaper(); horn.sh.curve = curve(3); horn.sh.connect(horn.g);
    horn.f = filt('lowpass', 2600, 1.2, horn.sh); horn.a = osc('sawtooth', 415, horn.f); horn.b = osc('sawtooth', 502, horn.f);
  };
  const targets=new WeakMap();
  const set=(p,v,tc=.05)=>{if(targets.has(p)&&Math.abs(targets.get(p)-v)<Math.max(.0001,Math.abs(v)*.001))return;targets.set(p,v);p.setTargetAtTime(v,C.currentTime,tc);};
  A.suspend=()=>{if(C?.state==='running')C.suspend().catch(()=>{});};
  // s: { ready, v (m/s), thr, engine, rpm, horn }
  A.update = (s) => {
    if (!C) return; const sp = Math.abs(s.v);
    const mHz = 70 + sp * 40, mg = s.ready ? 0.012 + Math.min(0.16, sp * 0.0035 + s.thr * (sp > 0.5 ? 0.05 : 0.015)) : 0;
    set(ev.o1.frequency, mHz); set(ev.o2.frequency, mHz * 2.01); set(ev.o3.frequency, 420 + sp * 95); set(ev.f.frequency, 500 + sp * 60); set(ev.g.gain, mg, 0.08);
    const ag = s.ready && sp > 0.15 && sp < 8.3 ? 0.05 * (1 - sp / 8.3) : 0; set(avas.g.gain, ag, 0.1);
    const fire = Math.max(1, s.rpm / 30), load = Math.min(1, s.thr * 0.7 + s.rpm / 9000), eg = s.engine && s.rpm > 200 ? 0.11 + load * 0.2 : 0;
    set(en.saw.frequency, fire); set(en.sub.frequency, fire / 2); set(en.sq.frequency, fire / 2); set(en.bp.frequency, fire * 3.2); set(en.lp.frequency, 260 + s.rpm * 0.32); set(en.ng.gain, 0.2 + load * 0.5);
    set(en.g.gain, eg, s.engine ? 0.08 : 0.35);
    set(horn.g.gain, s.horn ? 0.3 : 0, 0.012);
    Object.assign(A.st, { horn: s.horn ? 0.3 : 0, motor: mg, motorHz: mHz, avas: ag, engine: eg, fireHz: fire });
  };
  A.crank = () => {   // starter motor: noise chopped at ~11 Hz for 0.7 s
    if (!C) return; const t = C.currentTime, g = gain(0, master), b = filt('bandpass', 320, 1.5, g), s = C.createBufferSource(); s.buffer = buf; s.connect(b);
    for (let i = 0; i < 8; i++) { g.gain.setValueAtTime(0.35, t + i * 0.09); g.gain.setValueAtTime(0.08, t + i * 0.09 + 0.05); }
    g.gain.setValueAtTime(0, t + 0.72); s.start(t); s.stop(t + 0.75);
  };
  A.tick = () => {
    if (!C) return; const t = C.currentTime, g = gain(0, master), h = filt('highpass', 1800, 0.7, g), s = C.createBufferSource(); s.buffer = buf; s.connect(h);
    g.gain.setValueAtTime(0.28, t); g.gain.exponentialRampToValueAtTime(0.001, t + 0.03); s.start(t); s.stop(t + 0.04);
  };
  A.setOn = (on) => { A.on = !!on; if (master) set(master.gain, A.on ? A.vol : 0, 0.05); };
  A.setVol = (v) => { A.vol = +v; if (master && A.on) set(master.gain, A.vol, 0.05); };
  A.level = () => { if (!an) return 0; const a = new Float32Array(an.fftSize); an.getFloatTimeDomainData(a); let s = 0; for (const x of a) s += x * x; return Math.sqrt(s / a.length); };
  A.state = () => ({ ctx: C ? C.state : 'none', on: A.on, vol: A.vol, level: +A.level().toFixed(4), ...A.st });
  return A;
}

