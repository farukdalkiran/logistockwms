/**
 * Yeni sipariş anonsu: dört notalı melodi, ardından hoparlörden gelir gibi sipariş anonsu.
 * Melodi ve hoparlör etkisi tarayıcıda üretilir; cümle ElevenLabs "Ruzgar Deep TR" sesiyle hazırlandı.
 */
const SOUND_KEY = "wms:marketplaces:sound";
const VOICE_URL = "/marketplaces/siparis-anonsu.mp3";
const VOICE_AT = 2.5;
export const CHIME_SECONDS = 7;

const NOTES: [hz: number, at: number][] = [[523.25, 0], [659.26, 0.5], [783.99, 1], [1046.5, 1.5]];
const PARTIALS: [ratio: number, level: number, decay: number][] = [[1, 1, 2.6], [2, 0.5, 1.8], [3, 0.22, 1.1], [4.2, 0.1, 0.6]];

function scheduleMelody(ctx: BaseAudioContext, start: number, output: AudioNode) {
  const melody = ctx.createGain();
  melody.gain.value = 0.22;
  melody.connect(output);
  for (const [hz, at] of NOTES) {
    for (const [ratio, level, decay] of PARTIALS) {
      const tone = ctx.createOscillator();
      const gain = ctx.createGain();
      const from = start + at;
      tone.frequency.value = hz * ratio;
      gain.gain.setValueAtTime(0.0001, from);
      gain.gain.exponentialRampToValueAtTime(level, from + 0.01);
      gain.gain.exponentialRampToValueAtTime(0.0001, from + decay);
      tone.connect(gain).connect(melody);
      tone.start(from);
      tone.stop(from + decay + 0.05);
    }
  }
}

/** Geniş ve boş bir salonun yankısı: sönümlenen gürültü. */
function hall(ctx: BaseAudioContext) {
  const buffer = ctx.createBuffer(1, Math.floor(ctx.sampleRate * 1.8), ctx.sampleRate);
  const data = buffer.getChannelData(0);
  for (let i = 0; i < data.length; i += 1) data[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / data.length, 3);
  const reverb = ctx.createConvolver();
  reverb.buffer = buffer;
  return reverb;
}

/** Sesi hoparlöre benzetir: dar bant, hafif bozulma ve sesin önüne geçmeyen yankı. */
function scheduleVoice(ctx: BaseAudioContext, start: number, voice: AudioBuffer, output: AudioNode) {
  const source = ctx.createBufferSource();
  source.buffer = voice;
  const low = ctx.createBiquadFilter();
  low.type = "highpass"; low.frequency.value = 480;
  const horn = ctx.createBiquadFilter();
  horn.type = "peaking"; horn.frequency.value = 1300; horn.Q.value = 1.1; horn.gain.value = 7;
  const high = ctx.createBiquadFilter();
  high.type = "lowpass"; high.frequency.value = 2500;
  const drive = ctx.createWaveShaper();
  drive.curve = Float32Array.from({ length: 257 }, (_, i) => Math.tanh((i / 128 - 1) * 3.2));
  const dry = ctx.createGain();
  dry.gain.value = 0.34;
  const wet = ctx.createGain();
  wet.gain.value = 0.42;
  const slap = ctx.createDelay(1);
  slap.delayTime.value = 0.17;
  const slapGain = ctx.createGain();
  slapGain.gain.value = 0.16;
  source.connect(low).connect(horn).connect(high).connect(drive);
  drive.connect(dry).connect(output);
  drive.connect(slap).connect(slapGain).connect(output);
  drive.connect(hall(ctx)).connect(wet).connect(output);
  source.start(start);
}

let context: AudioContext | null = null;
let voice: Promise<AudioBuffer | null> | null = null;

/** Ses dosyası alınamazsa melodi tek başına çalar, sonraki denemede yeniden istenir. */
function loadVoice(ctx: AudioContext) {
  voice ??= fetch(VOICE_URL)
    .then(response => response.ok ? response.arrayBuffer() : Promise.reject(new Error("Anons alınamadı.")))
    .then(data => ctx.decodeAudioData(data))
    .catch(() => { voice = null; return null; });
  return voice;
}

/** Tarayıcı, sayfaya bir kez dokunulmadan ses çıkarmaya izin vermez. */
export async function unlockChime(): Promise<boolean> {
  try {
    context ??= new AudioContext();
    // İzin yoksa resume() hiç sonuçlanmayabilir; beklenip kilitlenilmez.
    if (context.state !== "running") await Promise.race([context.resume(), new Promise(resolve => setTimeout(resolve, 300))]);
    return context.state === "running";
  } catch {
    return false;
  }
}

/** Ses çıkabildiyse true döner. */
export async function playChime(): Promise<boolean> {
  if (!await unlockChime() || !context) return false;
  const start = context.currentTime + 0.05;
  const output = context.createDynamicsCompressor();
  output.connect(context.destination);
  scheduleMelody(context, start, output);
  // Melodi sürerken dosya iner; geç kalırsa anons hemen ardından gelir.
  const ctx = context;
  void loadVoice(ctx).then(buffer => {
    if (buffer) scheduleVoice(ctx, Math.max(start + VOICE_AT, ctx.currentTime + 0.05), buffer, output);
  });
  return true;
}

export function isSoundOn(): boolean {
  try { return localStorage.getItem(SOUND_KEY) !== "off"; } catch { return true; }
}

const listeners = new Set<() => void>();
export function setSoundOn(on: boolean) {
  try { localStorage.setItem(SOUND_KEY, on ? "on" : "off"); } catch { /* Depolama kapalıysa ses açık kalır. */ }
  listeners.forEach(listener => listener());
}
export function onSoundChange(listener: () => void) {
  listeners.add(listener);
  window.addEventListener("storage", listener);
  return () => { listeners.delete(listener); window.removeEventListener("storage", listener); };
}
