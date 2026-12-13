# Capta · instalación, hitos y límites reales

## Camino más corto para instalar (sin tiendas, sin cuentas de pago)

**Android (recomendado: widgets más completos, APK directo, sin cuenta de desarrollador)**
1. En una PC: `npm install` dentro de `capta/`.
2. `npx eas-cli build -p android --profile preview` (cuenta gratuita de Expo) genera un **APK** → lo abres en el teléfono y aceptas "instalar apps desconocidas".
   Alternativa 100 % local: Android Studio + `npx expo run:android --variant release` con el teléfono por USB.
3. Mantén pulsada la pantalla de inicio → Widgets → Capta.

**iOS (más fricción)**
- Sin Apple Developer de pago (99 USD/año) la app instalada desde Xcode con Apple ID gratis **caduca a los 7 días** y los widgets con App Group pueden no funcionar con cuenta gratuita. Realista: necesitas una Mac + cuenta de pago, o aceptar reinstalar cada semana.
- Camino: `npx expo run:ios --device` desde una Mac.

**Decisión pendiente tuya: ¿Android o iPhone?** Todo el código de S1 que corre hoy es Android; el widget iOS (App Intents) se escribe cuando confirmes iPhone.

## Hitos (5 semanas)
| Semana | Entrega | Estado |
|---|---|---|
| S1 | Esquema completo + checklist + widget Android que marca sin abrir la app | **Código hecho; falta probarlo en tu teléfono** |
| S2 | Práctica estoica: temporizador, intención, revisión, diario, citas verificadas | pendiente |
| S3 | Finanzas + widget de finanzas + pausa de 24 h | pendiente |
| S4 | Captura con foto + Edge Function de IA | pendiente |
| S5 | Bóveda cifrada, pulido visual, respaldo/restauración | pendiente |

Regla: no se pasa de hito hasta que el anterior cumpla sus pruebas de aceptación **en tu teléfono** (ver ACEPTACION.md).

## Limitaciones reales de plataforma
| Tema | Android | iOS |
|---|---|---|
| Casillas interactivas en widget | Sí, cualquier versión (JS headless escribe en la misma SQLite) | Solo iOS 17+, con App Intents en Swift; el intent debe escribir en SQLite en un App Group |
| Cámara desde widget | Abre la app directo a la cámara (no hay cámara dentro del widget) | Igual |
| Teclado/campo de texto dentro del widget | **No existe** en ninguna plataforma: "+" abre la app con el campo enfocado | Igual |
| Widget en pantalla de bloqueo | Android 16 QPR2+ (ya declarado `home_screen|keyguard`); el resto, no | Widgets de bloqueo iOS 16+, accesos del Centro de Control iOS 18+ |
| Refresco | Inmediato al tocar; periódico mínimo 30 min | Presupuesto de refresco limitado por el sistema |
| Modo privado en "recientes" | `FLAG_SECURE` | Cubierta al pasar a segundo plano |
| Temporizador en segundo plano | Servicio en primer plano + alarma exacta (hito 2) | Sin ejecución libre en segundo plano: se programa la campana final con notificación local y se calcula por hora de fin, no por conteo |
| Accesos del ícono (mantener pulsado) | App Shortcuts (expo-quick-actions) | Home Screen Quick Actions |

## Riesgos conocidos de S1 (honestidad)
- `react-native-draggable-flatlist` + Reanimated 4 + Gesture Handler 3: compilan, pero **no probé el arrastre en un dispositivo**. Si falla, el plan B es reordenar con "subir/bajar" en el menú del ítem.
- Notificaciones de recordatorio: programadas al fijar fecha; el selector de fecha completo llega con pulido (hoy hay "mañana 9:00").
- Dictado por voz del campo de agregar: usa el micrófono del teclado del sistema; dictado propio queda para S2.
