/** Yeni sipariş sesi: tarayıcıda üretilen yankılı, yumuşak bir akor. Ses dosyası ve konuşma yoktur. */
const SOUND_KEY = "wms:marketplaces:sound";

/** İki dalga: yumuşak akor, ardından daha yükseği. Her nota Hz, başlangıç ve süre (sn). */
const NOTES: [hz: number, at: number, length: number][] = [
  [392, 0, 1.8], [493.88, 0.12, 1.8], [587.33, 0.24, 1.8],
  [523.25, 1.1, 2.8], [659.26, 1.22, 2.8], [783.99, 1.34, 2.9],
];
/** Her notanın üst sesleri: oran, şiddet, süre payı. */
const PARTIALS: [ratio: number, level: number, decay: number][] = [[1, 1, 1], [2, 0.2, 0.8], [1.004, 0.6, 1]];
const ATTACK = 0.05;
const ROOM_LEVEL = 0.4;
const ROOM_SECONDS = 2.2;
/** Gecikmeli tekrar: aralık (sn) ve her tekrarda kalan şiddet. */
const ECHO_DELAY = 0.36;
const ECHO_FEEDBACK = 0.3;

/** Sönümlenen gürültüyle oda yankısı. */
function room(ctx: AudioContext) {
  const buffer = ctx.createBuffer(2, Math.floor(ctx.sampleRate * ROOM_SECONDS), ctx.sampleRate);
  for (let channel = 0; channel < 2; channel += 1) {
    const data = buffer.getChannelData(channel);
    for (let i = 0; i < data.length; i += 1) data[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / data.length, 3.5);
  }
  const reverb = ctx.createConvolver();
  reverb.buffer = buffer;
  return reverb;
}

let context: AudioContext | null = null;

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
  const ctx = context;
  const output = ctx.createDynamicsCompressor();
  const bus = ctx.createGain();
  const wet = ctx.createGain();
  bus.gain.value = 0.24;
  wet.gain.value = ROOM_LEVEL;
  output.connect(ctx.destination);
  bus.connect(output);
  bus.connect(room(ctx)).connect(wet).connect(output);
  const delay = ctx.createDelay(1);
  const soften = ctx.createBiquadFilter();
  const feedback = ctx.createGain();
  delay.delayTime.value = ECHO_DELAY;
  soften.type = "lowpass";
  soften.frequency.value = 2200;
  feedback.gain.value = ECHO_FEEDBACK;
  bus.connect(delay).connect(soften).connect(feedback).connect(delay);
  feedback.connect(output);
  for (const [hz, at, length] of NOTES) {
    for (const [ratio, level, decay] of PARTIALS) {
      const from = ctx.currentTime + 0.05 + at;
      const tone = ctx.createOscillator();
      const gain = ctx.createGain();
      tone.frequency.value = hz * ratio;
      gain.gain.setValueAtTime(0.0001, from);
      gain.gain.exponentialRampToValueAtTime(level, from + ATTACK);
      gain.gain.exponentialRampToValueAtTime(0.0001, from + length * decay);
      tone.connect(gain).connect(bus);
      tone.start(from);
      tone.stop(from + length * decay + 0.05);
    }
  }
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
