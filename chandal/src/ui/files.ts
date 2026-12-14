import { Alert } from 'react-native';
export function saveFile(_name: string, _text: string, _mime: string) { Alert.alert('Disponible en la versión web instalada.'); }
export async function pickText(): Promise<string | null> { Alert.alert('Disponible en la versión web instalada.'); return null; }
