import { Platform } from "react-native";
import * as Speech from "expo-speech";
import * as Haptics from "expo-haptics";
import { AudioPlayer, createAudioPlayer, setAudioModeAsync } from "expo-audio";
import { File, Paths } from "expo-file-system";

export type AmbientKind = "rain" | "zen";

let webAudioCtx: AudioContext | null = null;
let webSources: AudioScheduledSourceNode[] = [];
let nativeAmbientPlayer: AudioPlayer | null = null;
let nativeChimePlayer: AudioPlayer | null = null;
let cachedVoiceId: string | null = null;
let voiceLookupDone = false;

const PREFERRED_VOICE_PATTERNS = [
  "samantha",
  "serena",
  "ava",
  "allison",
  "karen",
  "moira",
  "tessa",
  "aria",
  "jenny",
  "natural",
  "google us english",
  "google uk english female",
  "en-us-x-sfg",
  "en-us-x-tpf",
  "en-us-x-iob",
  "en-gb-x-gba",
  "zira",
];

async function pickSweetCalmNativeVoice(): Promise<string | undefined> {
  if (voiceLookupDone) return cachedVoiceId ?? undefined;
  voiceLookupDone = true;
  try {
    const voices = await Speech.getAvailableVoicesAsync();
    const english = voices.filter((v) =>
      (v.language || "").toLowerCase().startsWith("en"),
    );
    const pool = english.length > 0 ? english : voices;

    let bestScore = -1;
    let bestId: string | undefined;

    for (const v of pool) {
      const hay = `${v.name || ""} ${v.identifier || ""}`.toLowerCase();
      let score = 0;
      if ((v.quality || "").toLowerCase().includes("enhanced")) score += 40;
      if ((v.quality || "").toLowerCase().includes("premium")) score += 45;
      for (let i = 0; i < PREFERRED_VOICE_PATTERNS.length; i += 1) {
        if (hay.includes(PREFERRED_VOICE_PATTERNS[i])) {
          score += 60 - i;
          break;
        }
      }
      if (hay.includes("female")) score += 18;
      if (hay.includes("en-us") || hay.includes("en_us")) score += 8;
      if (score > bestScore) {
        bestScore = score;
        bestId = v.identifier;
      }
    }
    cachedVoiceId = bestId ?? null;
    return bestId;
  } catch {
    return undefined;
  }
}

function pickSweetCalmWebVoice(): SpeechSynthesisVoice | undefined {
  if (Platform.OS !== "web" || typeof window === "undefined" || !("speechSynthesis" in window)) {
    return undefined;
  }
  const voices = window.speechSynthesis.getVoices();
  if (!voices.length) return undefined;
  const english = voices.filter((v) => v.lang.toLowerCase().startsWith("en"));
  const pool = english.length > 0 ? english : voices;

  for (const pat of PREFERRED_VOICE_PATTERNS) {
    const match = pool.find((v) => `${v.name} ${v.voiceURI}`.toLowerCase().includes(pat));
    if (match) return match;
  }
  return pool[0];
}

function encodePcm16Wav(samples: Int16Array, sampleRate: number): Uint8Array {
  const dataSize = samples.length * 2;
  const buffer = new ArrayBuffer(44 + dataSize);
  const view = new DataView(buffer);

  const writeStr = (offset: number, str: string) => {
    for (let i = 0; i < str.length; i += 1) {
      view.setUint8(offset + i, str.charCodeAt(i));
    }
  };

  writeStr(0, "RIFF");
  view.setUint32(4, 36 + dataSize, true);
  writeStr(8, "WAVE");
  writeStr(12, "fmt ");
  view.setUint32(16, 16, true);
  view.setUint16(20, 1, true);
  view.setUint16(22, 1, true);
  view.setUint32(24, sampleRate, true);
  view.setUint32(28, sampleRate * 2, true);
  view.setUint16(32, 2, true);
  view.setUint16(34, 16, true);
  writeStr(36, "data");
  view.setUint32(40, dataSize, true);

  for (let i = 0; i < samples.length; i += 1) {
    view.setInt16(44 + i * 2, samples[i], true);
  }
  return new Uint8Array(buffer);
}

function buildZenSoundscapeWav(): Uint8Array {
  const sampleRate = 22050;
  const seconds = 8;
  const count = sampleRate * seconds;
  const samples = new Int16Array(count);

  let brown = 0;
  let smooth = 0;
  for (let i = 0; i < count; i += 1) {
    const t = i / sampleRate;
    const swell = 0.62 + 0.38 * Math.sin((2 * Math.PI * t) / seconds - Math.PI / 2);

    const f1 = Math.sin(2 * Math.PI * 216 * t) * 0.42;
    const f2 = Math.sin(2 * Math.PI * 324 * t) * 0.22;
    const f3 = Math.sin(2 * Math.PI * 432 * t) * 0.14;
    const bowl = (f1 + f2 + f3) * swell;

    const white = Math.random() * 2 - 1;
    brown = (brown + 0.018 * white) / 1.018;
    smooth = smooth * 0.85 + brown * 0.15;

    const edgeSamples = Math.floor(sampleRate * 0.15);
    let edgeGain = 1;
    if (i < edgeSamples) edgeGain = i / edgeSamples;
    else if (i > count - edgeSamples) edgeGain = (count - i) / edgeSamples;

    const mixed = (bowl * 0.38 + smooth * 0.45) * edgeGain;
    const clamped = Math.max(-0.95, Math.min(0.95, mixed));
    samples[i] = Math.round(clamped * 32767);
  }
  return encodePcm16Wav(samples, sampleRate);
}

function buildSoftRainWav(): Uint8Array {
  const sampleRate = 22050;
  const seconds = 6;
  const count = sampleRate * seconds;
  const samples = new Int16Array(count);

  let brown = 0;
  let lp = 0;
  for (let i = 0; i < count; i += 1) {
    const white = Math.random() * 2 - 1;
    brown = (brown + 0.022 * white) / 1.022;
    lp = lp * 0.72 + brown * 0.28;

    const edgeSamples = Math.floor(sampleRate * 0.15);
    let edgeGain = 1;
    if (i < edgeSamples) edgeGain = i / edgeSamples;
    else if (i > count - edgeSamples) edgeGain = (count - i) / edgeSamples;

    const val = Math.max(-0.9, Math.min(0.9, lp * 2.1 * edgeGain));
    samples[i] = Math.round(val * 32767);
  }
  return encodePcm16Wav(samples, sampleRate);
}

function buildChimeWav(freq: number): Uint8Array {
  const sampleRate = 22050;
  const seconds = 1.2;
  const count = Math.floor(sampleRate * seconds);
  const samples = new Int16Array(count);

  for (let i = 0; i < count; i += 1) {
    const t = i / sampleRate;
    const attack = Math.min(1, t / 0.025);
    const decay = Math.exp(-3.4 * t);
    const tone =
      Math.sin(2 * Math.PI * freq * t) * 0.65 +
      Math.sin(2 * Math.PI * freq * 2 * t) * 0.18 +
      Math.sin(2 * Math.PI * freq * 0.5 * t) * 0.15;
    const val = Math.max(-0.95, Math.min(0.95, tone * attack * decay * 0.48));
    samples[i] = Math.round(val * 32767);
  }
  return encodePcm16Wav(samples, sampleRate);
}

function ensureNativeWavUri(filename: string, builder: () => Uint8Array): string | null {
  try {
    const file = new File(Paths.cache, filename);
    if (!file.exists) {
      file.create({ overwrite: true });
      file.write(builder());
    }
    return file.uri;
  } catch {
    return null;
  }
}

async function ensureNativeAudioMode(): Promise<void> {
  if (Platform.OS === "web") return;
  try {
    await setAudioModeAsync({
      playsInSilentMode: true,
      shouldPlayInBackground: false,
      interruptionMode: "mixWithOthers",
    });
  } catch {
    // Ignore
  }
}

function getWebAudioContext(): AudioContext | null {
  if (Platform.OS !== "web" || typeof window === "undefined") return null;
  const Ctor =
    window.AudioContext ||
    (window as typeof window & { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
  if (!Ctor) return null;
  if (!webAudioCtx || webAudioCtx.state === "closed") {
    webAudioCtx = new Ctor();
  }
  if (webAudioCtx.state === "suspended") {
    void webAudioCtx.resume();
  }
  return webAudioCtx;
}

export function stopAmbientAudio(): void {
  for (const src of webSources) {
    try {
      src.stop();
    } catch {
      // Ignore
    }
  }
  webSources = [];

  if (nativeAmbientPlayer) {
    try {
      nativeAmbientPlayer.pause();
      nativeAmbientPlayer.remove();
    } catch {
      // Ignore
    }
    nativeAmbientPlayer = null;
  }
}

export async function startAmbientAudio(kind: AmbientKind): Promise<void> {
  stopAmbientAudio();

  if (Platform.OS !== "web") {
    await ensureNativeAudioMode();
    const filename = kind === "rain" ? "calmicu_rain_v2.wav" : "calmicu_zen_v2.wav";
    const uri = ensureNativeWavUri(
      filename,
      kind === "rain" ? buildSoftRainWav : buildZenSoundscapeWav,
    );
    if (!uri) return;
    try {
      const player = createAudioPlayer(uri);
      player.loop = true;
      player.volume = kind === "rain" ? 0.55 : 0.72;
      player.play();
      nativeAmbientPlayer = player;
    } catch {
      // Safe fallback
    }
    return;
  }

  const ctx = getWebAudioContext();
  if (!ctx) return;

  if (kind === "rain") {
    const buffer = ctx.createBuffer(1, ctx.sampleRate * 3, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    let brown = 0;
    for (let i = 0; i < data.length; i += 1) {
      const white = Math.random() * 2 - 1;
      brown = (brown + 0.022 * white) / 1.022;
      data[i] = brown * 2.8;
    }
    const source = ctx.createBufferSource();
    const filter = ctx.createBiquadFilter();
    const gain = ctx.createGain();
    source.buffer = buffer;
    source.loop = true;
    filter.type = "lowpass";
    filter.frequency.value = 1350;
    filter.Q.value = 0.5;
    gain.gain.value = 0.12;
    source.connect(filter).connect(gain).connect(ctx.destination);
    source.start();
    webSources.push(source);
    return;
  }

  const master = ctx.createGain();
  master.gain.value = 0.075;
  master.connect(ctx.destination);

  [216, 324, 432].forEach((freq, idx) => {
    const osc = ctx.createOscillator();
    const oscGain = ctx.createGain();
    osc.type = "sine";
    osc.frequency.value = freq;
    oscGain.gain.value = idx === 0 ? 0.55 : idx === 1 ? 0.28 : 0.16;
    osc.connect(oscGain).connect(master);
    osc.start();
    webSources.push(osc);
  });

  const noiseBuf = ctx.createBuffer(1, ctx.sampleRate * 4, ctx.sampleRate);
  const noiseData = noiseBuf.getChannelData(0);
  let smooth = 0;
  for (let i = 0; i < noiseData.length; i += 1) {
    smooth = smooth * 0.985 + (Math.random() * 2 - 1) * 0.015;
    noiseData[i] = smooth;
  }
  const nature = ctx.createBufferSource();
  const filter = ctx.createBiquadFilter();
  const natureGain = ctx.createGain();
  nature.buffer = noiseBuf;
  nature.loop = true;
  filter.type = "lowpass";
  filter.frequency.value = 780;
  natureGain.gain.value = 0.55;
  nature.connect(filter).connect(natureGain).connect(master);
  nature.start();
  webSources.push(nature);
}

export async function playPhaseChime(phaseIndex: number): Promise<void> {
  const frequencies = [261.63, 329.63, 392.0, 293.66];
  const freq = frequencies[phaseIndex % frequencies.length];

  if (Platform.OS !== "web") {
    void Haptics.impactAsync(
      phaseIndex === 0 || phaseIndex === 2
        ? Haptics.ImpactFeedbackStyle.Medium
        : Haptics.ImpactFeedbackStyle.Light,
    );
    await ensureNativeAudioMode();
    const uri = ensureNativeWavUri(`calmicu_chime_${phaseIndex % 4}_v2.wav`, () =>
      buildChimeWav(freq),
    );
    if (!uri) return;
    try {
      if (nativeChimePlayer) {
        nativeChimePlayer.remove();
        nativeChimePlayer = null;
      }
      const player = createAudioPlayer(uri);
      player.volume = 0.65;
      player.play();
      nativeChimePlayer = player;
    } catch {
      // Safe fallback
    }
    return;
  }

  const ctx = getWebAudioContext();
  if (!ctx) return;

  const osc = ctx.createOscillator();
  const osc2 = ctx.createOscillator();
  const gain = ctx.createGain();
  osc.type = "sine";
  osc2.type = "sine";
  osc.frequency.setValueAtTime(freq, ctx.currentTime);
  osc2.frequency.setValueAtTime(freq * 2, ctx.currentTime);

  gain.gain.setValueAtTime(0.0001, ctx.currentTime);
  gain.gain.exponentialRampToValueAtTime(0.075, ctx.currentTime + 0.05);
  gain.gain.exponentialRampToValueAtTime(0.0001, ctx.currentTime + 1.0);

  const g2 = ctx.createGain();
  g2.gain.value = 0.25;
  osc.connect(gain);
  osc2.connect(g2).connect(gain);
  gain.connect(ctx.destination);
  osc.start();
  osc2.start();
  osc.stop(ctx.currentTime + 1.05);
  osc2.stop(ctx.currentTime + 1.05);
}

let activeSpeechGen = 0;

export async function stopVoiceGuidance(): Promise<void> {
  activeSpeechGen += 1;
  try {
    await Speech.stop();
  } catch {
    // Ignore
  }
  if (Platform.OS === "web" && typeof window !== "undefined" && "speechSynthesis" in window) {
    try {
      window.speechSynthesis.cancel();
    } catch {
      // Ignore
    }
  }
}

export async function speakGuidedCue(
  text: string,
  options?: { rate?: number; onDone?: () => void },
): Promise<void> {
  await stopVoiceGuidance();
  const gen = activeSpeechGen;
  const rate = options?.rate ?? 0.86;
  let finished = false;

  const notifyDone = () => {
    if (finished || gen !== activeSpeechGen) return;
    finished = true;
    options?.onDone?.();
  };

  // Safety fallback in case a TTS engine fails to emit onDone/onend
  const estMs = Math.max(2500, text.length * 95 + 1500);
  const safetyTimer = setTimeout(notifyDone, estMs);

  const finishOnce = () => {
    clearTimeout(safetyTimer);
    notifyDone();
  };

  if (Platform.OS === "web" && typeof window !== "undefined" && "speechSynthesis" in window) {
    try {
      const utterance = new SpeechSynthesisUtterance(text);
      const selected = pickSweetCalmWebVoice();
      if (selected) utterance.voice = selected;
      utterance.rate = rate;
      utterance.pitch = 1.04;
      utterance.volume = 0.82;
      utterance.lang = "en-US";
      utterance.onend = finishOnce;
      utterance.onerror = finishOnce;
      window.speechSynthesis.speak(utterance);
      return;
    } catch {
      // Fall through
    }
  }

  try {
    const voiceId = await pickSweetCalmNativeVoice();
    if (gen !== activeSpeechGen) {
      clearTimeout(safetyTimer);
      return;
    }
    Speech.speak(text, {
      language: "en-US",
      voice: voiceId,
      rate,
      pitch: 1.04,
      volume: 0.85,
      onDone: finishOnce,
      onStopped: () => clearTimeout(safetyTimer),
      onError: finishOnce,
    });
  } catch {
    finishOnce();
  }
}

export function triggerGentleHaptic(): void {
  if (Platform.OS !== "web") {
    void Haptics.selectionAsync();
  }
}

export function triggerSuccessHaptic(): void {
  if (Platform.OS !== "web") {
    void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
  }
}
