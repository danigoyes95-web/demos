import * as Haptics from 'expo-haptics';
/** Nativo: vibración. (El sonido de campana en nativo llega con un asset en el pulido.) */
export async function ringBell(vibrate = true): Promise<void> { if (vibrate) await Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success); }
export function unlockAudio(): void {}
