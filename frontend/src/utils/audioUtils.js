/**
 * Web Audio & Speech utilities for Fake Call Escape and Guardian Audio Evidence playback.
 * Note: Silent SOS trigger itself NEVER calls any sound or vibration API.
 */

let ringInterval = null;
let ringAudioCtx = null;

export function startFakeRingtone() {
  stopFakeRingtone();
  const AudioCtx = window.AudioContext || window.webkitAudioContext;
  if (!AudioCtx) return;

  try {
    ringAudioCtx = new AudioCtx();
    const playChime = () => {
      if (!ringAudioCtx || ringAudioCtx.state === 'closed') return;
      if (ringAudioCtx.state === 'suspended') {
        ringAudioCtx.resume().catch(() => {});
      }
      const now = ringAudioCtx.currentTime;
      const notes = [587.33, 783.99, 987.77]; // D5 - G5 - B5 gentle chime
      notes.forEach((freq, idx) => {
        const osc = ringAudioCtx.createOscillator();
        const gain = ringAudioCtx.createGain();
        osc.type = 'sine';
        osc.frequency.setValueAtTime(freq, now + idx * 0.14);
        gain.gain.setValueAtTime(0.001, now + idx * 0.14);
        gain.gain.exponentialRampToValueAtTime(0.14, now + idx * 0.14 + 0.04);
        gain.gain.exponentialRampToValueAtTime(0.001, now + idx * 0.14 + 0.45);
        osc.connect(gain);
        gain.connect(ringAudioCtx.destination);
        osc.start(now + idx * 0.14);
        osc.stop(now + idx * 0.14 + 0.48);
      });
    };

    playChime();
    ringInterval = window.setInterval(playChime, 2200);
  } catch {
    // Ignore audio context restrictions
  }
}

export function stopFakeRingtone() {
  if (ringInterval) {
    clearInterval(ringInterval);
    ringInterval = null;
  }
  if (ringAudioCtx) {
    try {
      ringAudioCtx.close();
    } catch {
      // ignore
    }
    ringAudioCtx = null;
  }
}

export function playFakeVoicePrompt(text = 'Hello Sahana, I am waiting outside the gate, come fast') {
  if (typeof window === 'undefined' || !('speechSynthesis' in window)) {
    return () => {};
  }
  try {
    window.speechSynthesis.cancel();
    const utterance = new SpeechSynthesisUtterance(text);
    utterance.rate = 0.96;
    utterance.pitch = 1.08;
    const voices = window.speechSynthesis.getVoices();
    const preferred =
      voices.find((v) => /en-IN/i.test(v.lang)) ||
      voices.find((v) => /female|zira|heera|samantha|google/i.test(v.name)) ||
      voices[0];
    if (preferred) utterance.voice = preferred;
    window.speechSynthesis.speak(utterance);

    return () => {
      try {
        window.speechSynthesis.cancel();
      } catch {
        // ignore
      }
    };
  } catch {
    return () => {};
  }
}

/**
 * Play a simulated ambient evidence clip when Guardian clicks Play and no mic blob was recorded.
 */
export function playSimulatedEvidenceClip(onEnded) {
  const AudioCtx = window.AudioContext || window.webkitAudioContext;
  if (!AudioCtx) {
    const timer = setTimeout(() => onEnded?.(), 4000);
    return () => clearTimeout(timer);
  }

  const ctx = new AudioCtx();
  const bufferSize = ctx.sampleRate * 4;
  const buffer = ctx.createBuffer(1, bufferSize, ctx.sampleRate);
  const data = buffer.getChannelData(0);

  // Subtle low-frequency transit hum + soft ambient noise (non-startling)
  for (let i = 0; i < bufferSize; i++) {
    const t = i / ctx.sampleRate;
    const hum = Math.sin(2 * Math.PI * 110 * t) * 0.03 + Math.sin(2 * Math.PI * 220 * t) * 0.015;
    const noise = (Math.random() * 2 - 1) * 0.018;
    data[i] = hum + noise;
  }

  const source = ctx.createBufferSource();
  source.buffer = buffer;
  const gain = ctx.createGain();
  gain.gain.value = 0.7;
  source.connect(gain);
  gain.connect(ctx.destination);
  source.onended = () => {
    ctx.close().catch(() => {});
    onEnded?.();
  };
  source.start();

  return () => {
    try {
      source.stop();
      ctx.close().catch(() => {});
    } catch {
      // ignore
    }
  };
}
