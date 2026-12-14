# Pruebas de aceptación · S1 (checklist + widget)
Automatizadas (`npm test`, 18 pasan): migración, parseo de líneas pegadas, orden al agregar, completar/deshacer, repetición (diaria, días elegidos, mensual fin de mes, sin acumular atrasadas), dicotomía del control, estrella/reordenar/mover, limpieza a 7 días, plantilla estoica idempotente, widget (alternar se refleja en otras instancias, límite por tamaño).

En tu teléfono (manuales, no verificadas aún):
1. Abrir la app: cursor en el campo en < 0,5 s; escribir "a" Enter "b" Enter → dos tareas, el campo sigue activo.
2. Pegar 3 líneas con viñetas → 3 tareas limpias.
3. Tocar una tarea: vibración suave, tachado fluye, aparece "Deshacer" 5 s; deshacer la restaura.
4. Mantener pulsada una tarea ≈ arrastrar; ⋯ → "No depende de mí" → pasa a su sección con el recordatorio.
5. Widget M: tocar una casilla **sin abrir la app** → se marca; abrir la app → está hecha; el widget S también.
6. "+" del widget abre la app con el campo enfocado; Meditar/Cámara/$ abren sus pantallas.
7. Rutina estoica: lista "Práctica estoica" → activar → 5 ítems repetidos; completar uno diario lo oculta hasta mañana.
8. Modo avión: todo lo anterior funciona igual.

# Hito 2 · Práctica estoica
Automatizadas (`npm test`, 37 pasan): temporizador por hora de fin (3 min en segundo plano, teléfono dormido), respiración 4-4-6, sesión completa marca sola el ítem, sesión interrumpida no cuenta, preguntas sin autocastigo, búsqueda sin acentos, días practicados totales, saludo "Retoma hoy." sin la palabra racha/perdiste, virtudes, memento mori apagado por defecto, retos, validación de citas, no repetir cita hasta agotar.
Navegador (Chromium): rutina → temporizador → fin → "Bien hecho" → ítem marcado solo → progreso 1 día / 10 min → intención → diario encuentra la entrada.

En tu teléfono (manuales):
1. Práctica → "Activar rutina estoica completa" → en Hoy/Práctica estoica tocar "Meditación" abre el temporizador.
2. Comenzar 5 min; bloquear el teléfono 1 min; al desbloquear el tiempo es correcto.
3. Al terminar suena la campana y vibra; el ítem queda hecho.
4. Si cierras la pestaña con la sesión en curso y la reabres, retoma.
5. Pantalla encendida durante la sesión (Wake Lock). Con el teléfono bloqueado el navegador puede no sonar: el aviso llega al volver.

# No negociables (flexiones y lectura)
Automatizadas: 30 flexiones y 30 min sembrados; 10+20 flexiones cumplen; deshacer última ronda; lectura activar/pausar suma tiempo real; dos rondas de 15 min cumplen; el cronómetro cuenta con la app cerrada (se calcula desde la hora de inicio); mañana empieza de cero; meta editable.
En tu teléfono: en **Hoy**, sección NO NEGOCIABLES: toca "+10" por la mañana y "+20" por la tarde → "hecho". Lectura: ▶ Activar, cierra la app 2 min, vuelve: sigue contando; ⏸ Pausar suma la ronda.
