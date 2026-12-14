# Chandal · instalación, hitos y límites reales

## Instalación: web instalable (PWA) en Vercel
1. En vercel.com → **Add New → Project** → importa el repositorio `demos`.
2. **Root Directory:** `chandal`. El resto lo toma de `vercel.json` (build `expo export` + `postbuild-web.js`, salida `dist`).
3. Deploy. Abre el enlace en Chrome del teléfono → menú ⋮ → **Instalar app** / "Agregar a la pantalla de inicio". Queda con ícono propio y a pantalla completa.
4. Mantén pulsado el ícono: aparecen "Nueva tarea", "Nuevo gasto", "Capturar", "Meditar" (accesos del manifiesto).

Los datos viven en el navegador del teléfono (SQLite en IndexedDB). Por eso el hito 5 incluye **respaldo JSON**: hasta entonces, no borres los datos del sitio.

> Se conserva el código nativo Android (widgets reales) por si más adelante quieres un APK; no hace falta para nada de lo anterior.

## Hitos (5 semanas)
| Semana | Entrega | Estado |
|---|---|---|
| S1 | Esquema completo + checklist (web instalable) | **Hecho y probado en navegador; falta probarlo en tu teléfono** |
| S2 | Práctica estoica: temporizador, intención, revisión, diario, progreso | **Hecho y probado en navegador.** Citas: pendientes de fuente (ver CITAS.md) |
| S3 | Finanzas: gasto rápido, presupuesto, pausa de 24 h, suscripciones, deudas, metas, búsqueda, CSV/respaldo | **Hecho y probado en navegador** (el widget de finanzas no existe en web) |
| S4 | Captura con foto + Edge Function de IA | pendiente |
| S5 | Bóveda cifrada, pulido visual, respaldo/restauración | pendiente |

Regla: no se pasa de hito hasta que el anterior cumpla sus pruebas de aceptación **en tu teléfono** (ver ACEPTACION.md).

## Limitaciones reales de la versión web (PWA)
| Tema | Realidad | Cómo se resuelve |
|---|---|---|
| **Widgets en la pantalla de inicio** | **No existen para PWAs en Android ni iOS.** Se pierde la casilla que marca sin abrir la app | Acceso rápido al mantener pulsado el ícono; app abre directo en "Hoy" con el campo listo. Widgets reales solo con APK nativo (ya está el código) |
| Recordatorios con la app cerrada | Requieren push con servidor | Se evaluará en S2 (Web Push con tu Supabase) o se usa APK |
| Temporizador de meditación en segundo plano | El navegador pausa pestañas | Se calcula por hora de fin (no por conteo), `Wake Lock` para pantalla encendida, campana al volver; garantía parcial |
| Biometría / bóveda | WebAuthn (huella/Face ID) disponible; cifrado con WebCrypto | S5 |
| Compartir hacia Chandal | Android Chrome: `share_target` del manifiesto sí | S4 |
| Cámara | `<input capture>` / getUserMedia: sí | S4 |
| Datos | Sujetos al navegador; instalada como PWA el sistema los protege más (`persist()`), pero no es inmune | Respaldo JSON en S5, antes de usar datos reales |
