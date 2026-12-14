import { activateKeepAwakeAsync, deactivateKeepAwake } from 'expo-keep-awake';
export async function keepAwake(): Promise<void> { await activateKeepAwakeAsync('meditacion').catch(() => {}); }
export function release(): void { deactivateKeepAwake('meditacion'); }
