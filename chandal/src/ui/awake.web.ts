/** Wake Lock API: la pantalla no se apaga durante la sesión. Se reanuda al volver a la pestaña. */
let lock: WakeLockSentinel | null = null; let want = false;
async function acquire() { try { lock = await navigator.wakeLock?.request('screen'); } catch { /* sin soporte */ } }
if (typeof document !== 'undefined') document.addEventListener('visibilitychange', () => { if (want && document.visibilityState === 'visible') void acquire(); });
export async function keepAwake(): Promise<void> { want = true; await acquire(); }
export function release(): void { want = false; void lock?.release(); lock = null; }
