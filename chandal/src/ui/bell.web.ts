/** Campana suave sintetizada (sin archivos): parciales inarmónicos con decaimiento largo. */
let ctx: AudioContext | null = null;
export async function ringBell(vibrate = true): Promise<void> {
  try {
    ctx = ctx ?? new (window.AudioContext || (window as never as { webkitAudioContext: typeof AudioContext }).webkitAudioContext)();
    if (ctx.state === 'suspended') await ctx.resume();
    const now = ctx.currentTime;
    [[220, 0.5], [440, 0.25], [596, 0.12], [880, 0.06]].forEach(([f, g]) => {
      const o = ctx!.createOscillator(), a = ctx!.createGain();
      o.type = 'sine'; o.frequency.value = f; a.gain.setValueAtTime(0, now);
      a.gain.linearRampToValueAtTime(g * 0.5, now + 0.02); a.gain.exponentialRampToValueAtTime(0.0001, now + 5);
      o.connect(a).connect(ctx!.destination); o.start(now); o.stop(now + 5.2);
    });
  } catch { /* sin audio: la vibración y la pantalla avisan */ }
  if (vibrate && navigator.vibrate) navigator.vibrate([200, 100, 200]);
}
/** Debe llamarse dentro de un toque del usuario para desbloquear el audio antes del final. */
export function unlockAudio(): void { try { ctx = ctx ?? new AudioContext(); void ctx.resume(); } catch { /* */ } }
