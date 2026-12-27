// ============================================
// audio.js — SFX สังเคราะห์ด้วย WebAudio (ยังไม่ต้องมีไฟล์เสียง)
// AudioContext สร้างหลัง user gesture แรกเท่านั้น (autoplay policy)
// ============================================

const STORAGE_KEY = 'resume-game-muted';

// ---- BGM ambient loop (สังเคราะห์ทั้งเพลง ไม่มีไฟล์เสียง) ----
// คอร์ดโทนฝันแฟนตาซี (A minor): Am9 → Fmaj7 → Cmaj7 → Gsus2 วนไปเรื่อยๆ
const BGM_BAR = 4.8; // วินาทีต่อคอร์ด — ช้าๆ ล่องลอยแบบ ambient
const BGM_CHORDS = [
  [110.0, 164.81, 246.94, 261.63],  // Am9  (A2 E3 B3 C4)
  [87.31, 130.81, 220.0, 329.63],   // Fmaj7 (F2 C3 A3 E4)
  [130.81, 196.0, 246.94, 329.63],  // Cmaj7 (C3 G3 B3 E4)
  [98.0, 146.83, 220.0, 293.66],    // Gsus2 (G2 D3 A3 D4)
];
const BGM_VOL = 0.9; // gain รวมของ BGM สังเคราะห์ (คุมผ่าน bgmGain — mute แล้ว ramp เหลือ 0)

// ---- BGM ไฟล์จริง ----
// ★ 2026-07-20: เจ้าของเปลี่ยนเพลงเป็น "3:03 PM" — しゃろう (Sharou)
//   ไฟล์เป็นเวอร์ชัน 1 loop ทางการจาก dl.tracks.co.jp (ที่ศิลปินแจกเอง) → ต่อวนเนียน
//   License: ศิลปินอนุญาตใช้เป็น BGM ในเว็บ/แอป ทั้งเชิงพาณิชย์ ฟรี ไม่บังคับเครดิต
//   (แต่เจ้าของสั่งให้ใส่เครดิต — อยู่ใน STRINGS[*].resume.credit)
//   ห้ามเอาไฟล์ไปแจกต่อ/ทำเป็นคอนเทนต์ที่มีเพลงเป็นตัวเอก (ตามข้อห้ามของศิลปิน)
const BGM_FILE = 'assets/audio/303pm-sharou.mp3';
const BGM_FILE_VOL = 0.025;

// ★ 2026-07-20: เจ้าของสั่งลดเสียงเอฟเฟกต์ลง 1/3 (เหลือ 2/3 ของเดิม)
//   คูณรวมที่ tone()/noise() ที่เดียว — ไม่ต้องไล่แก้ gain ทีละเสียงใน play()
const SFX_GAIN = 0.67; // ★ ประวัติที่เจ้าของสั่ง: 0.35 → 0.175 → 0.05 → 0.025

class AudioSys {
  constructor() {
    this.ctx = null;
    this.muted = localStorage.getItem(STORAGE_KEY) === '1';
    this.bgmGain = null;   // master gain ของ BGM (แยกจาก SFX เพื่อ ramp ตอน mute)
    this._bgmTimer = null; // setInterval ของ scheduler
    this._bgmNext = 0;     // เวลา (ctx.currentTime) ของ bar ถัดไปที่ยังไม่จอง
    this._bgmBar = 0;

    this._sting = null; // เสียงเปิดตัวที่กำลังเล่น { out, t0, end } — ระหว่างนี้เสียงอื่นเงียบ (ห้ามซ้อนกัน)
    this._bgmEl = null; // <audio> ของ BGM ไฟล์จริง (null = ยังไม่เริ่ม/ใช้ซินธ์)

    // แท็บ hidden → หยุดเสียงทั้งระบบ (BGM เงียบ + ประหยัดแบต) กลับมาแล้วเล่นต่อ
    document.addEventListener('visibilitychange', () => {
      if (this._bgmEl) {
        if (document.hidden) this._bgmEl.pause();
        else if (!this.muted || this._bgmEl.volume === 0) this._bgmEl.play().catch(() => {});
      }
      if (!this.ctx || this._bgmTimer === null) return;
      if (document.hidden) this.ctx.suspend();
      else this.ctx.resume();
    });
  }

  // เรียกได้เฉพาะหลัง user gesture (เช่น กด PRESS START)
  ensure() {
    if (!this.ctx) {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return false;
      this.ctx = new AC();
    }
    if (this.ctx.state === 'suspended') this.ctx.resume();
    return true;
  }

  setMuted(m) {
    this.muted = m;
    if (m) this._endSting(0.08);
    clearInterval(this._fade);
    try { localStorage.setItem(STORAGE_KEY, m ? '1' : '0'); } catch { /* private mode */ }
    // BGM ไม่ใช่ one-shot — ต้องหรี่/คืนเสียงตอนกด mute (เพลงเล่นต่อเงียบๆ
    // พอเปิดเสียงกลับมาจะต่อจากจุดเดิมพอดี ไม่เริ่มเพลงใหม่)
    if (this._bgmEl) this._bgmEl.volume = m ? 0 : BGM_FILE_VOL;
    if (this.bgmGain && this.ctx) {
      const t = this.ctx.currentTime;
      this.bgmGain.gain.cancelScheduledValues(t);
      this.bgmGain.gain.setTargetAtTime(m ? 0 : BGM_VOL, t, 0.25);
    }
  }

  // ---- BGM ----
  // เรียกหลัง user gesture แรก (กด PRESS START) — เล่นวนไปตลอดจนปิดแท็บ
  // ใช้ไฟล์เพลงจริงก่อน ("3:03 PM") — โหลด/เล่นไม่ได้ค่อย fallback เป็นซินธ์เดิม
  get bgmOn() { return !!this._bgmEl || this._bgmTimer !== null; }
  startBgm() {
    if (this._bgmEl || this._bgmTimer !== null || this._bgmTry) return;
    this._bgmTry = true;
    const el = new Audio(BGM_FILE);
    el.loop = true;
    el.volume = 0;                                   // ต้องเริ่มเล่นในจังหวะที่ผู้ใช้แตะ แต่ค่อยๆ ดังขึ้นหลังเสียงเปิดตัวจบ (ไม่ตีกัน)
    el.addEventListener('error', () => {
      this._bgmEl = null; this._bgmTry = false;
      this._startSynthBgm();
    });
    el.play().then(() => {
      this._bgmEl = el; this._fadeIn(el);
      if (document.hidden) el.pause();
    }).catch((e) => {
      this._bgmTry = false;                          // เบราว์เซอร์ยังไม่ยอมให้มีเสียง → main.js ลองใหม่ตอนแตะครั้งถัดไป
      if (e?.name !== 'NotAllowedError' && e?.name !== 'AbortError') this._startSynthBgm();
    });
  }

  _fadeIn(el) {
    clearInterval(this._fade);
    this._fade = setInterval(() => {
      if (this.muted) { clearInterval(this._fade); return; }
      if (this._busy() || this.holdMusic?.()) return;      // แตะตอนฉากยังโหลดอยู่ = เสียงเปิดตัวยังไม่มา เพลงต้องรอ
      el.volume = Math.min(BGM_FILE_VOL, el.volume + BGM_FILE_VOL / 20);
      if (el.volume >= BGM_FILE_VOL) clearInterval(this._fade);
    }, 100);
  }

  // เสียงเปิดตัวกำลังเล่นอยู่ไหม · จบก่อนเวลา = หรี่ลงนุ่มๆ
  _busy() { return !!this._sting && !!this.ctx && this.ctx.currentTime < this._sting.end; }
  _endSting(sec) {
    if (!this._busy()) return;
    const { out } = this._sting, t = this.ctx.currentTime;
    out.gain.cancelScheduledValues(t); out.gain.setValueAtTime(out.gain.value, t); out.gain.linearRampToValueAtTime(0.0001, t + sec);
    this._sting = null;
  }

  // BGM สังเคราะห์เดิม (fallback ตอนไฟล์เพลงหาย/เล่นไม่ได้)
  _startSynthBgm() {
    if (this._bgmTimer !== null || !this.ensure()) return;
    if (!this.bgmGain) {
      this.bgmGain = this.ctx.createGain();
      this.bgmGain.connect(this.ctx.destination);
    }
    this.bgmGain.gain.value = this.muted ? 0 : BGM_VOL;
    this._bgmBar = 0;
    this._bgmNext = this.ctx.currentTime + 0.15;
    this._scheduleBgm();
    // scheduler แบบ lookahead: จองโน้ตล่วงหน้า 2 วิ — ต่อให้ timer โดน throttle
    // เพลงก็ไม่สะดุด (ctx.suspend ตอนแท็บ hidden ทำให้ currentTime หยุดไปด้วย)
    this._bgmTimer = setInterval(() => this._scheduleBgm(), 1000);
  }

  _scheduleBgm() {
    while (this._bgmNext < this.ctx.currentTime + 2) {
      this._scheduleBar(this._bgmNext, this._bgmBar);
      this._bgmNext += BGM_BAR;
      this._bgmBar++;
    }
  }

  // จองเสียง 1 bar: แพด 4 โน้ต (เหลื่อมเข้า bar ถัดไปให้ crossfade เนียน) + ระฆังสุ่ม
  _scheduleBar(t0, barIdx) {
    const chord = BGM_CHORDS[barIdx % BGM_CHORDS.length];
    for (const f of chord) this._padNote(f, t0, BGM_BAR * 1.25, 0.05);
    const nBells = Math.random() < 0.7 ? (Math.random() < 0.35 ? 2 : 1) : 0;
    for (let i = 0; i < nBells; i++) {
      // เลือกโน้ตในคอร์ดเดียวกันขึ้นไป 2 octave = กลมกลืนเสมอ ไม่มีเสียงหลุดคีย์
      const f = chord[1 + Math.floor(Math.random() * (chord.length - 1))] * 4;
      this._bell(f, t0 + 0.4 + Math.random() * (BGM_BAR - 1.4));
    }
  }

  // โน้ตแพด: sine + triangle detune นิดๆ ให้เสียงหนานุ่ม, envelope ขึ้น-ลงช้า
  _padNote(freq, t0, dur, gain) {
    const g = this.ctx.createGain();
    g.gain.setValueAtTime(0.0001, t0);
    g.gain.linearRampToValueAtTime(gain, t0 + dur * 0.35);
    g.gain.setValueAtTime(gain, t0 + dur * 0.6);
    g.gain.linearRampToValueAtTime(0.0001, t0 + dur);
    g.connect(this.bgmGain);
    for (const [type, mul, mix] of [['sine', 1, 1], ['triangle', 1.005, 0.4]]) {
      const o = this.ctx.createOscillator();
      o.type = type;
      o.frequency.value = freq * mul;
      const og = this.ctx.createGain();
      og.gain.value = mix;
      o.connect(og).connect(g);
      o.start(t0);
      o.stop(t0 + dur + 0.1);
    }
  }

  // ระฆังใสๆ ประปราย — เสียง "หยดแสง" ให้ฉากรู้สึกมีชีวิต
  _bell(freq, t0, gain = 0.035) {
    const o = this.ctx.createOscillator();
    o.type = 'triangle';
    o.frequency.value = freq;
    const g = this.ctx.createGain();
    g.gain.setValueAtTime(0.0001, t0);
    g.gain.exponentialRampToValueAtTime(gain, t0 + 0.02);
    g.gain.exponentialRampToValueAtTime(0.0001, t0 + 1.4);
    o.connect(g).connect(this.bgmGain);
    o.start(t0);
    o.stop(t0 + 1.5);
  }

  // โน้ตเดียว: ไล่ความถี่ freq → freqEnd พร้อม envelope เสียงนุ่ม
  tone({ freq, freqEnd = null, type = 'sine', dur = 0.15, gain = 0.15, delay = 0 }) {
    if (this.muted || !this.ensure()) return;
    gain *= SFX_GAIN;
    const t0 = this.ctx.currentTime + delay;
    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, t0);
    if (freqEnd) osc.frequency.exponentialRampToValueAtTime(freqEnd, t0 + dur);
    g.gain.setValueAtTime(0.0001, t0);
    g.gain.exponentialRampToValueAtTime(gain, t0 + 0.015);
    g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
    osc.connect(g).connect(this.ctx.destination);
    osc.start(t0);
    osc.stop(t0 + dur + 0.05);
  }

  // เสียง noise ผ่าน filter — ใช้ทำ riser / impact
  noise({ dur = 0.3, gain = 0.2, filter = 'bandpass', freq = 800, freqEnd = null, delay = 0 }) {
    if (this.muted || !this.ensure()) return;
    gain *= SFX_GAIN;
    const t0 = this.ctx.currentTime + delay;
    const len = Math.ceil(this.ctx.sampleRate * dur);
    const buf = this.ctx.createBuffer(1, len, this.ctx.sampleRate);
    const data = buf.getChannelData(0);
    for (let i = 0; i < len; i++) data[i] = Math.random() * 2 - 1;
    const src = this.ctx.createBufferSource();
    src.buffer = buf;
    const f = this.ctx.createBiquadFilter();
    f.type = filter;
    f.frequency.setValueAtTime(freq, t0);
    if (freqEnd) f.frequency.exponentialRampToValueAtTime(freqEnd, t0 + dur);
    const g = this.ctx.createGain();
    g.gain.setValueAtTime(0.0001, t0);
    g.gain.exponentialRampToValueAtTime(gain, t0 + 0.02);
    g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
    src.connect(f).connect(g).connect(this.ctx.destination);
    src.start(t0);
    src.stop(t0 + dur + 0.05);
  }

  // ฟองแตก "ป๊อก" แบบ ASMR: หัวเสียงคมสั้น + ตัวฟองพุ่งขึ้นเร็ว + เนื้อต่ำนุ่ม + เงาสะท้อนเบาๆ อีกหูหนึ่ง
  bubble({ f = 520, gain = 0.2, dur = 0.07, delay = 0, up = 2.1, body = 1 }) {
    if (this.muted || !this.ensure()) return;
    gain *= SFX_GAIN;
    const c = this.ctx, side = Math.random() * 0.5 - 0.25;
    for (const [d, k, pan] of [[0, 1, side], [0.055, 0.2, -side * 3]]) {
      const t = c.currentTime + delay + d, o = c.createOscillator(), g = c.createGain(), p = c.createStereoPanner?.();
      o.frequency.setValueAtTime(f, t); o.frequency.exponentialRampToValueAtTime(f * up, t + dur * 0.8);
      g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(gain * k, t + 0.003); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
      o.connect(g);
      if (p) { p.pan.value = pan; g.connect(p).connect(c.destination); } else g.connect(c.destination);
      o.start(t); o.stop(t + dur + 0.02);
    }
    if (body) this.tone({ freq: f * 0.42, freqEnd: f * 0.2, dur: 0.09, gain: gain * 0.9 * body, delay });
    this.noise({ dur: 0.022, gain: gain * 0.35, filter: 'highpass', freq: 3800, delay });
  }

  // กดต่อเนื่องเร็วๆ = ไล่โน้ตเพนทาโทนิกขึ้นไปเรื่อยๆ (หยุด 0.9 วิ = เริ่มใหม่)
  combo() {
    const now = performance.now();
    this._n = this._at && now - this._at < 900 ? Math.min(this._n + 1, 9) : 0; this._at = now;
    return 2 ** ([0, 2, 4, 7, 9, 12, 14, 16, 19, 21][this._n] / 12);
  }

  // ★ เสียงเปิดตัว: ตูม → กลองไทโกะตามจังหวะ → แตร D → C → D เมเจอร์ · ~3.4 วิ
  //   รอบ 10 (เจ้าของ: "เสียงตีกันมั่ว"): ทุกเสียงลงจังหวะเดียวกัน (ช่องละ .3 วิ) · แตรเล่นแค่โน้ตราก+คู่ห้า ไม่ซ้อนคอร์ด · เสียงสะท้อนน้อยลง · ไม่มีเสียงโลหะนอกคีย์
  //   c = AudioContext อื่น (OfflineAudioContext) สำหรับวัดระดับเสียงตอนเทส
  opening(c = null) {
    if (!c) { if (this.muted || !this.ensure()) return; c = this.ctx; }
    const T = c.currentTime + 0.02, out = c.createGain(), comp = c.createDynamicsCompressor(), wet = c.createGain(), rev = c.createConvolver();
    const noise = (sec, decay) => { const b = c.createBuffer(2, Math.ceil(c.sampleRate * sec), c.sampleRate); for (let k = 0; k < 2; k++) { const d = b.getChannelData(k); for (let i = 0; i < d.length; i++) d[i] = (Math.random() * 2 - 1) * (decay ? (1 - i / d.length) ** decay : 1); } return b; };
    if (c === this.ctx) this._sting = { out, t0: T, end: T + 3.5 };
    out.gain.value = 0.36; comp.threshold.value = -16; comp.ratio.value = 5; rev.buffer = noise(1.3, 3); wet.gain.value = 0.13;
    comp.connect(out).connect(c.destination); comp.connect(rev).connect(wet).connect(out);
    const env = (t, peak, dur, atk = 0.006) => { const g = c.createGain(); g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(peak, t + atk); g.gain.exponentialRampToValueAtTime(0.0001, t + dur); g.connect(comp); return g; };
    const osc = (t, f, f2, dur, peak, type = 'sine', atk) => { const o = c.createOscillator(); o.type = type; o.frequency.setValueAtTime(f, t); if (f2) o.frequency.exponentialRampToValueAtTime(f2, t + dur * 0.7); o.connect(env(t, peak, dur, atk)); o.start(t); o.stop(t + dur + 0.05); };
    const hiss = noise(1.4, 0), puff = (t, dur, peak, type, f, f2, atk) => { const n = c.createBufferSource(), q = c.createBiquadFilter(); n.buffer = hiss; q.type = type; q.frequency.setValueAtTime(f, t); if (f2) q.frequency.exponentialRampToValueAtTime(f2, t + dur); n.connect(q).connect(env(t, peak, dur, atk)); n.start(t); n.stop(t + dur + 0.05); };
    const taiko = (t, k = 1, f = 105) => { osc(t, f * 1.7, f * 0.48, 0.55, 0.95 * k); puff(t, 0.12, 0.5 * k, 'lowpass', 1500, 220); };
    const brass = (t, notes, dur, k = 1) => { const q = c.createBiquadFilter(), g = env(t, 0.17 * k, dur, 0.035); q.type = 'lowpass'; q.Q.value = 1.2; q.frequency.setValueAtTime(320, t); q.frequency.exponentialRampToValueAtTime(3000, t + 0.09); q.frequency.exponentialRampToValueAtTime(750, t + dur); q.connect(g);
      for (const f of notes) for (const d of [-6, 5]) { const o = c.createOscillator(); o.type = 'sawtooth'; o.frequency.value = f; o.detune.value = d; o.connect(q); o.start(t); o.stop(t + dur + 0.05); } };
    osc(T, 147, 36.7, 1.1, 1.15); puff(T, 0.6, 0.4, 'lowpass', 2000, 90);                                      // 0.0 ตูม (D)
    [[0.6, 0.7], [0.9, 0.5], [1.2, 0.8], [1.5, 0.6], [1.65, 0.6], [1.8, 0.95]].forEach(([t, k]) => taiko(T + t, k * 0.8, k > 0.65 ? 96 : 132));
    brass(T + 0.6, [73.4, 146.8, 220, 293.7], 0.52); brass(T + 1.2, [65.4, 130.8, 196, 261.6], 0.52);          // D5 → C5
    puff(T + 1.1, 0.7, 0.14, 'bandpass', 500, 4200, 0.6);                                                      // ลมไต่ขึ้นหาจังหวะจบ
    osc(T + 1.8, 147, 36.7, 1.3, 1.0); brass(T + 1.8, [73.4, 146.8, 220, 293.7, 370, 440], 1.6, 1.15);         // D เมเจอร์
    [587.3, 740, 880, 1174.7].forEach((f, i) => osc(T + 2.1 + i * 0.15, f, null, 0.8, 0.055, 'triangle'));
  }

  thud() {
    this.tone({ freq: 190, freqEnd: 55, dur: 0.2, gain: 0.26 });
    this.noise({ dur: 0.16, gain: 0.12, filter: 'lowpass', freq: 800, freqEnd: 160 });
  }

  // ★ เสียงเปิดตัวเล่นอยู่ → เสียงอัตโนมัติ (กระโดด/ลงพื้น/ชี้/ค้นพบ/พูด) เงียบหมด · ผู้ชมกดปุ่มจริงหลังผ่านไป 1.2 วิ = หรี่เสียงเปิดตัวแล้วเล่นเสียงปุ่มแทน
  play(name) {
    if (this.muted) return;
    if (name !== 'opening' && this._busy()) {
      if (!['blip', 'click', 'pop'].includes(name) || this.ctx.currentTime - this._sting.t0 < 1.2) return;
      this._endSting(0.3);
    }
    switch (name) {
      case 'opening': this.opening(); break;
      case 'riser': // เกร็งก่อนพุ่ง — เสียงไต่ขึ้นสร้างความคาดหวัง
        this.noise({ dur: 0.6, gain: 0.14, freq: 300, freqEnd: 2600 });
        this.tone({ freq: 90, freqEnd: 720, type: 'sawtooth', dur: 0.6, gain: 0.06 });
        break;
      case 'impact': // ตูม! ตอนถึงจุดสูงสุด
        this.tone({ freq: 170, freqEnd: 42, type: 'sine', dur: 0.42, gain: 0.34 });
        this.noise({ dur: 0.28, gain: 0.24, filter: 'lowpass', freq: 1000, freqEnd: 120 });
        break;
      case 'boing': // กระติ๊บพุ่งขึ้น — เสียงเด้งน่ารัก
        this.tone({ freq: 170, freqEnd: 640, type: 'sine', dur: 0.16, gain: 0.22 });
        this.tone({ freq: 640, freqEnd: 420, type: 'sine', dur: 0.22, gain: 0.18, delay: 0.16 });
        break;
      case 'sparkle': // ประกายตอนลอยถึงจุดสูงสุด
        for (let i = 0; i < 5; i++) {
          this.tone({
            freq: 1300 + Math.random() * 1300,
            type: 'triangle', dur: 0.09, gain: 0.09, delay: i * 0.045,
          });
        }
        break;
      case 'jump': // กระติ๊บพุ่งข้ามเกาะ: ย่อ → เด้ง → ลมวูบ
        this.tone({ freq: 210, freqEnd: 760, type: 'sine', dur: 0.2, gain: 0.2 });
        this.tone({ freq: 420, freqEnd: 1240, type: 'triangle', dur: 0.26, gain: 0.06, delay: 0.04 });
        this.noise({ dur: 0.75, gain: 0.09, freq: 420, freqEnd: 2400, delay: 0.05 });
        for (let i = 0; i < 6; i++) this.tone({ freq: [784, 988, 1175, 1568, 1976, 2349][i], type: 'triangle', dur: 0.12, gain: 0.035, delay: 0.12 + i * 0.07 });
        break;
      case 'whoosh': // หมุนฉาก
        this.noise({ dur: 0.3, gain: 0.05, freq: 500, freqEnd: 1500 });
        break;
      // ลงพื้น: ตุ้บ + เสียงประจำเกาะ
      case 'land-arcade': this.thud(); [988, 1319, 1976].forEach((f, i) => this.tone({ freq: f, type: 'square', dur: 0.1, gain: 0.035, delay: 0.06 + i * 0.07 })); break;
      case 'land-market': this.thud(); [880, 1319, 1760, 2637].forEach((f, i) => this.tone({ freq: f, type: 'triangle', dur: 0.6, gain: 0.04, delay: 0.06 + i * 0.11 })); break;
      case 'land-festival': this.thud(); [0.1, 0.24].forEach((d) => { this.tone({ freq: 150, freqEnd: 62, dur: 0.24, gain: 0.26, delay: d }); this.noise({ dur: 0.06, gain: 0.08, filter: 'lowpass', freq: 900, delay: d }); }); break;
      case 'land-library': this.thud(); [1047, 1319, 1568, 2093].forEach((f, i) => this.tone({ freq: f, dur: 0.5, gain: 0.05, delay: 0.06 + i * 0.09 })); break;
      case 'land-studio': this.thud(); [523, 659, 784, 1047].forEach((f) => this.tone({ freq: f, type: 'triangle', dur: 0.4, gain: 0.05, delay: 0.08 })); break;
      case 'land-home': this.thud(); this.tone({ freq: 1319, dur: 0.45, gain: 0.09, delay: 0.06 }); this.tone({ freq: 1047, dur: 0.6, gain: 0.09, delay: 0.28 }); break;
      case 'pop': // การ์ด/เมนูเด้งออก: ฟองใหญ่ + ฟองเล็กไล่ตาม
        this.bubble({ f: 300, gain: 0.26, dur: 0.1, up: 2.4 });
        this.bubble({ f: 640, gain: 0.1, delay: 0.07, body: 0 }); this.bubble({ f: 860, gain: 0.07, delay: 0.125, body: 0 });
        break;
      case 'click': // กดปุ่ม UI / ปิด: ป๊อกทุ้ม
        this.bubble({ f: 400 * (0.97 + Math.random() * 0.06), gain: 0.2, up: 1.7 });
        break;
      case 'blip': // เลือก/เลื่อน: ป๊อกใส ไล่โน้ตขึ้นเมื่อกดต่อเนื่อง
        this.bubble({ f: 523 * this.combo(), gain: 0.19, dur: 0.065 });
        break;
      case 'blip2': // ชาวบ้านพูด: ปุ๊กเบาๆ สุ่มโน้ต
        this.bubble({ f: 620 + Math.random() * 260, gain: 0.016, dur: 0.05 });
        break;
      case 'tick': // ชี้: เบามากๆ
        if (performance.now() - (this._tick || 0) < 70) break;
        this._tick = performance.now();
        this.bubble({ f: 980, gain: 0.045, dur: 0.035, up: 1.5, body: 0 });
        break;
      case 'found': // ค้นพบโซนใหม่
        [784, 1047, 1319, 1568].forEach((x, i) => this.tone({ freq: x, dur: 0.38, gain: 0.05, delay: 0.16 + i * 0.075 }));
        break;
      case 'step': // ฝีเท้านุ่มบนพื้นหินจันทร์ — สุ่ม pitch เล็กน้อยกันฟังซ้ำเป็นหุ่นยนต์
        this.noise({
          dur: 0.07, gain: 0.05, filter: 'lowpass',
          freq: 340 + Math.random() * 140, freqEnd: 110,
        });
        break;
    }
  }
}

export const audio = new AudioSys();
