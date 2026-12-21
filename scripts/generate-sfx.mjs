#!/usr/bin/env node
/**
 * Generates clean, audible, studio-normalized 16-bit PCM WAV sound effects
 * in public/sfx/ for MatrixFolio (zero external licensing dependencies).
 */
import fs from "node:fs";
import path from "node:path";

const SAMPLE_RATE = 44100;
const OUT_DIR = path.join(process.cwd(), "public", "sfx");

function writeWav(filename, samples) {
  const numSamples = samples.length;
  const buffer = Buffer.alloc(44 + numSamples * 2);

  buffer.write("RIFF", 0);
  buffer.writeUInt32LE(36 + numSamples * 2, 4);
  buffer.write("WAVE", 8);
  buffer.write("fmt ", 12);
  buffer.writeUInt32LE(16, 16); // PCM
  buffer.writeUInt16LE(1, 20); // Linear PCM
  buffer.writeUInt16LE(1, 22); // Mono
  buffer.writeUInt32LE(SAMPLE_RATE, 24);
  buffer.writeUInt32LE(SAMPLE_RATE * 2, 28);
  buffer.writeUInt16LE(2, 32);
  buffer.writeUInt16LE(16, 34);
  buffer.write("data", 36);
  buffer.writeUInt32LE(numSamples * 2, 40);

  // Soft limiter + 16-bit encode
  let peak = 0;
  for (let i = 0; i < numSamples; i++) {
    const a = Math.abs(samples[i]);
    if (a > peak) peak = a;
  }
  const norm = peak > 0.88 ? 0.88 / peak : 1.0;

  for (let i = 0; i < numSamples; i++) {
    const s = Math.max(-1, Math.min(1, samples[i] * norm));
    buffer.writeInt16LE(Math.round(s * 32767), 44 + i * 2);
  }

  fs.mkdirSync(OUT_DIR, { recursive: true });
  const outPath = path.join(OUT_DIR, filename);
  fs.writeFileSync(outPath, buffer);
  return { filename, bytes: buffer.length, peak: Number((peak * norm).toFixed(2)) };
}

function makeNoise() {
  let seed = 133791;
  return () => {
    seed = (seed * 1664525 + 1013904223) >>> 0;
    return (seed / 4294967296) * 2 - 1;
  };
}

function createBuffer(seconds) {
  return new Float32Array(Math.floor(SAMPLE_RATE * seconds));
}

function addTone(buf, startSec, durSec, freqStart, freqEnd, amp, shape = "sine") {
  const start = Math.floor(startSec * SAMPLE_RATE);
  const len = Math.floor(durSec * SAMPLE_RATE);
  let phase = 0;
  for (let i = 0; i < len; i++) {
    const idx = start + i;
    if (idx < 0 || idx >= buf.length) continue;
    const u = i / Math.max(1, len - 1);
    const freq = freqStart * Math.pow(freqEnd / Math.max(1, freqStart), u);
    phase += (2 * Math.PI * freq) / SAMPLE_RATE;

    // Fast attack, smooth exponential decay
    const attack = Math.min(1, i / (SAMPLE_RATE * 0.005));
    const decay = Math.pow(1 - u, 1.5);
    const env = attack * decay;

    let wave = Math.sin(phase);
    if (shape === "triangle") {
      wave = (2 / Math.PI) * Math.asin(Math.sin(phase));
    } else if (shape === "bell") {
      wave = 0.65 * Math.sin(phase) + 0.25 * Math.sin(phase * 2) + 0.1 * Math.sin(phase * 3);
    }
    buf[idx] += wave * amp * env;
  }
}

function addFilteredNoiseBurst(buf, startSec, durSec, amp, cutoffAlpha, rand) {
  const start = Math.floor(startSec * SAMPLE_RATE);
  const len = Math.floor(durSec * SAMPLE_RATE);
  let lp = 0;
  let hp = 0;
  let prev = 0;
  for (let i = 0; i < len; i++) {
    const idx = start + i;
    if (idx < 0 || idx >= buf.length) continue;
    const u = i / Math.max(1, len - 1);
    const n = rand();
    lp += cutoffAlpha * (n - lp);
    hp = 0.92 * (hp + lp - prev);
    prev = lp;
    const attack = Math.min(1, i / (SAMPLE_RATE * 0.004));
    const decay = Math.pow(1 - u, 2.2);
    buf[idx] += (0.65 * lp + 0.35 * hp) * amp * attack * decay;
  }
}

function addFireworkExplosion(buf, startSec, amp, rand) {
  // Low punchy thump + crisp sparkling crackle tail
  addTone(buf, startSec, 0.24, 155, 38, amp * 0.72, "sine");
  addFilteredNoiseBurst(buf, startSec, 0.58, amp * 0.68, 0.22, rand);
  // Individual glitter crackle pops
  for (let k = 0; k < 14; k++) {
    const dt = 0.04 + (k / 14) * 0.42 + Math.abs(rand()) * 0.04;
    addFilteredNoiseBurst(buf, startSec + dt, 0.035, amp * 0.28, 0.55, rand);
  }
}

function generateAll() {
  const rand = makeNoise();
  const results = [];

  // 1. Crisp mechanical key switch click (click.wav)
  {
    const buf = createBuffer(0.065);
    addFilteredNoiseBurst(buf, 0, 0.014, 0.62, 0.48, rand);
    addTone(buf, 0, 0.032, 1650, 480, 0.42, "triangle");
    addTone(buf, 0.004, 0.04, 720, 240, 0.28, "sine");
    results.push(writeWav("click.wav", buf));
  }

  // 2. Toggle ON (toggle-on.wav)
  {
    const buf = createBuffer(0.14);
    addTone(buf, 0, 0.065, 520, 880, 0.46, "bell");
    addTone(buf, 0.045, 0.085, 880, 1175, 0.4, "sine");
    results.push(writeWav("toggle-on.wav", buf));
  }

  // 3. Toggle OFF (toggle-off.wav)
  {
    const buf = createBuffer(0.14);
    addTone(buf, 0, 0.075, 780, 440, 0.44, "bell");
    addTone(buf, 0.04, 0.08, 440, 310, 0.34, "sine");
    results.push(writeWav("toggle-off.wav", buf));
  }

  // 4. Patch Bay lock-in (patch.wav)
  {
    const buf = createBuffer(0.18);
    addFilteredNoiseBurst(buf, 0, 0.018, 0.45, 0.35, rand);
    addTone(buf, 0.005, 0.08, 460, 740, 0.48, "triangle");
    addTone(buf, 0.055, 0.11, 987.77, 1318.5, 0.38, "bell");
    results.push(writeWav("patch.wav", buf));
  }

  // 5. Single Firework Rocket + Pop (firework-pop.wav)
  {
    const buf = createBuffer(0.85);
    addTone(buf, 0, 0.22, 420, 1420, 0.24, "sine");
    addFilteredNoiseBurst(buf, 0, 0.2, 0.25, 0.35, rand);
    addFireworkExplosion(buf, 0.2, 0.78, rand);
    results.push(writeWav("firework-pop.wav", buf));
  }

  // 6. Full 5-Rocket 2027 Overdrive Salvo + Ascending Arpeggio (firework-salvo.wav)
  {
    const buf = createBuffer(2.75);
    // Ascending bright warm winter synth arpeggio (C5 E5 G5 B5 C6 E6 G6)
    const arp = [523.25, 659.25, 783.99, 987.77, 1046.5, 1318.5, 1567.98];
    arp.forEach((f, idx) => {
      addTone(buf, idx * 0.095, 0.42, f, f * 1.005, 0.34, "bell");
    });

    // 5 choreographed rocket ascents & firework detonations matching ScreenFireworksOverlay!
    const launches = [0.05, 0.28, 0.54, 0.84, 1.16];
    launches.forEach((t, idx) => {
      addTone(buf, t, 0.26, 360 + idx * 45, 1380 + idx * 70, 0.16, "sine");
      addFilteredNoiseBurst(buf, t, 0.24, 0.2, 0.32, rand);
      addFireworkExplosion(buf, t + 0.26, 0.72, rand);
    });
    results.push(writeWav("firework-salvo.wav", buf));
  }

  // 7. Morse Code SOS (... --- ...) (morse-sos.wav)
  {
    const buf = createBuffer(2.15);
    const unit = 0.082;
    const freq = 780;
    let t = 0.04;
    const writeBeep = (dur) => {
      const start = Math.floor(t * SAMPLE_RATE);
      const len = Math.floor(dur * SAMPLE_RATE);
      for (let i = 0; i < len; i++) {
        const idx = start + i;
        if (idx >= buf.length) break;
        const ramp = Math.min(1, i / (SAMPLE_RATE * 0.008), (len - i) / (SAMPLE_RATE * 0.008));
        buf[idx] += Math.sin((2 * Math.PI * freq * i) / SAMPLE_RATE) * 0.52 * ramp;
      }
      t += dur;
    };
    // S (. . .)
    for (let i = 0; i < 3; i++) {
      writeBeep(unit);
      t += unit;
    }
    t += unit * 2;
    // O (- - -)
    for (let i = 0; i < 3; i++) {
      writeBeep(unit * 2.8);
      t += unit;
    }
    t += unit * 2;
    // S (. . .)
    for (let i = 0; i < 3; i++) {
      writeBeep(unit);
      t += unit;
    }
    results.push(writeWav("morse-sos.wav", buf));
  }

  // 8. Alpine Winter Wind Gust + Crystalline Chime (wind-gust.wav)
  {
    const buf = createBuffer(0.95);
    let lp = 0;
    for (let i = 0; i < buf.length; i++) {
      const u = i / buf.length;
      const env = Math.sin(u * Math.PI) * Math.pow(1 - u * 0.45, 1.2);
      const cutoff = 0.04 + 0.14 * Math.sin(u * Math.PI);
      lp += cutoff * (rand() - lp);
      buf[i] += lp * 0.65 * env;
    }
    addTone(buf, 0.08, 0.55, 1567.98, 2093.0, 0.22, "bell");
    results.push(writeWav("wind-gust.wav", buf));
  }

  // 9. Lamp Test Diagnostic Sweep (lamp-test.wav)
  {
    const buf = createBuffer(0.65);
    addTone(buf, 0, 0.28, 340, 1480, 0.44, "sine");
    addTone(buf, 0.26, 0.34, 1480, 620, 0.38, "triangle");
    results.push(writeWav("lamp-test.wav", buf));
  }

  // 10. Success Telemetry Chime (success.wav)
  {
    const buf = createBuffer(0.55);
    addTone(buf, 0, 0.22, 523.25, 523.25, 0.4, "bell");
    addTone(buf, 0.085, 0.26, 659.25, 659.25, 0.42, "bell");
    addTone(buf, 0.17, 0.34, 783.99, 1046.5, 0.46, "bell");
    results.push(writeWav("success.wav", buf));
  }

  console.table(results);
}

generateAll();
