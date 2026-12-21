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

# Hito 3 · Finanzas (USD base)
Automatizadas (`npm test`, 89 pasan): parseo de montos (12,50 / 1.234,56 / 1,234.56) sin flotantes, guardar solo con monto, categorías aprendidas, multimoneda con tasa congelada por movimiento, redondeo, transferencias y saldos, hoy/semana/mes, presupuesto 80%/100% una vez, pausa de 24 h (espera → pregunta → comprar/descartar), comparación con el mes anterior en el mismo tramo, suscripciones (equivalente mensual, aviso previo, cobro avanza fecha, fin de mes), detección de recurrentes, deudas, metas, búsqueda natural ("lo que gasté en gasolina en octubre"), CSV a prueba de fórmulas, respaldo/restauración JSON atómico.
Navegador: $ → 1,2,5 → Comida → monto cuenta hacia arriba → vuelve a Hoy; Deseo + pausa → "En pausa" → a las 24 h "¿Sigues queriéndolo?" → "Ya no lo quiero" → "Decidiste no gastar $80.00"; búsqueda natural.
En tu teléfono: (1) botón $ de Hoy → registrar un gasto en < 4 s. (2) Dinero → Presupuesto → total → registrar hasta pasar 80%: aviso suave. (3) Dinero → Respaldo (JSON) descarga archivo; Restaurar lo recupera. (4) Hoy → ⋯ en "Pagar luz" → "Al marcar, registrar gasto" → al marcarla abre el gasto con la nota.

## Sistema 3 (tres ingresos → $2,000/mes)
- [ ] Dinero → "Sistema 3": muestra ganancia neta del mes contra $2,000, con las metas por línea (33r $1,000, Nutribites $600, Dogo $400).
- [ ] Registrar ingreso por línea con nota; "Quitar" lo borra.
- [ ] Contactos/muestras/reuniones/pedidos del día suman y se pueden deshacer; progreso 10 contactos diarios.
- [ ] Muestra día del plan (de 90), fase, cuenta atrás al cumpleaños (21 dic), capital $200 y reglas de riesgo.
- [ ] Sistema 3 es una checklist diaria por bloques (mañana, mediodía, tarde); las tareas de contactos/muestras/reuniones se completan solas con la actividad anotada.
- [ ] La checklist se reinicia cada día; los hitos de la fase se mantienen.

## Constelaciones y Carta del día
- [ ] Práctica → Constelaciones: unir las estrellas en orden dibuja la figura; al completar aparece el mito; las completadas quedan con ✓. Unir dos estrellas que no van juntas no castiga.
- [ ] Práctica → Carta del día: una sola carta por día (no cambia al reabrir); al voltearla se ve la invitación y la pregunta; "Guardar en el Diario" crea la entrada y se encuentra al buscar.

## Sistema 3 · plan real (Prado, rampa y fichas)
Automatizadas (`npm test`, 111 pasan): rampa de 12 meses creciente y 70% en 33r, mes del plan según la fecha de inicio, brecha contra la Prado, checklist distinta por día de la semana (lunes pedidos, martes Nutribites, miércoles Dogo, jueves ruta a Quito, viernes repetición, sábado entregas, domingo revisión), sin ids repetidos en un día, domingo solo revisión, cálculos de fichas (margen, granel al 33%, mayorista 15%/25%, lote de $200, bola de nieve, embudo de 33r).
En tu teléfono:
- [ ] Sistema 3 → "Plan de 12 meses": muestra el mes actual resaltado, la meta del mes por línea y la brecha contra los $132,000.
- [ ] Ficha Nutribites: cambiar el precio por display actualiza los displays necesarios; el capital cambia la bola de nieve.
- [ ] Ficha Dogo: cambiar el descuento muestra cuánto ganas tú y cuánto la veterinaria.
- [ ] Ficha 33r: cambiar clientes nuevos al mes muestra demos, conversaciones y contactos por día.
- [ ] La checklist del día cambia según el día de la semana; el domingo es solo revisión de 45 min.

## Sistema 3 · horario completo, redes y experimentos
Automatizadas (`npm test`, 118 pasan): semana 1 con tareas propias por día (sin ids repetidos), horario de operación con 7 bloques (495 min de lunes a viernes, sábado sin demo, domingo solo revisión de 90 min), contenido distinto por marca cada día, el ítem del experimento pide medir el experimento activo, un solo experimento activo por negocio, conteo de días y aviso "toca decidir", reinicio del plan al 21 dic.
En tu teléfono:
- [ ] Sistema 3 muestra cada bloque con su hora (08:30, 10:00, 11:00, 14:00, 16:30, 17:15, 17:45) y las tareas con cantidades concretas.
- [ ] "Anotar actividad" queda arriba, fuera de los bloques.
- [ ] Experimentos: empezar uno, ver "Día N de M" y cerrarlo con "Ganó" o "No funcionó" con una nota.
- [ ] Cada Ficha tiene la sección Redes con canales, ritmo, qué publicar y la bio sugerida.
