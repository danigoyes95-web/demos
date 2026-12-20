/** Arquetipos como espejo para reflexionar. Basados en la psicología de Jung (Persona, Sombra, Sí-mismo, Niño…) y en los
 *  doce arquetipos de Margaret Mark y Carol Pearson. No es un test ni una predicción: cada carta trae una invitación y una pregunta. */
export interface Card { id: string; name: string; essence: string; invite: string; ask: string; excess: string }
export const DECK: Card[] = [
  { id: 'persona', name: 'La Máscara', essence: 'El papel que muestras a los demás.', invite: 'Nota cuándo actúas un papel y cuándo eres tú.', ask: '¿Qué parte de mí escondo hoy detrás de mi papel?', excess: 'Vivir solo de la imagen.' },
  { id: 'sombra', name: 'La Sombra', essence: 'Lo que niegas de ti y ves en los demás.', invite: 'Si algo te irrita de otra persona, pregúntate qué te muestra de ti.', ask: '¿Qué rasgo me molesta en otros y quizá también tengo?', excess: 'Proyectar en otros lo propio.' },
  { id: 'sabio', name: 'El Sabio', essence: 'Busca la verdad y entiende antes de actuar.', invite: 'Antes de opinar, averigua un dato más.', ask: '¿Qué estoy dando por cierto sin comprobarlo?', excess: 'Pensar tanto que no se actúa.' },
  { id: 'heroe', name: 'El Héroe', essence: 'Demuestra su valor enfrentando lo difícil.', invite: 'Haz primero lo más difícil del día.', ask: '¿Qué reto estoy esquivando?', excess: 'Querer probarlo todo y no pedir ayuda.' },
  { id: 'cuidador', name: 'El Cuidador', essence: 'Protege y sirve a los demás.', invite: 'Haz algo por alguien sin esperar nada.', ask: '¿A quién cuido y quién me cuida a mí?', excess: 'Descuidarse a sí mismo.' },
  { id: 'creador', name: 'El Creador', essence: 'Da forma a algo que no existía.', invite: 'Termina algo imperfecto en lugar de pulir algo eterno.', ask: '¿Qué quiero crear y sigo postergando?', excess: 'El perfeccionismo que paraliza.' },
  { id: 'explorador', name: 'El Explorador', essence: 'Necesita libertad y territorio nuevo.', invite: 'Cambia una ruta o un hábito pequeño hoy.', ask: '¿Qué territorio nuevo me llama?', excess: 'Huir de todo compromiso.' },
  { id: 'gobernante', name: 'El Gobernante', essence: 'Pone orden y asume la responsabilidad.', invite: 'Ordena un pendiente y toma la decisión que falta.', ask: '¿Qué área de mi vida espera una decisión mía?', excess: 'Querer controlarlo todo.' },
  { id: 'mago', name: 'El Mago', essence: 'Transforma la realidad cambiando la manera de verla.', invite: 'Cuenta un problema de otra forma y mira qué cambia.', ask: '¿Qué puedo transformar hoy con mi atención?', excess: 'Prometer lo que no se puede cumplir.' },
  { id: 'inocente', name: 'El Inocente', essence: 'Confía, es simple y ve lo bueno.', invite: 'Disfruta algo sencillo sin analizarlo.', ask: '¿Qué confianza necesito recuperar?', excess: 'Negar los problemas.' },
  { id: 'rebelde', name: 'El Rebelde', essence: 'Rompe lo que ya no sirve.', invite: 'Cuestiona una regla que sigues solo por costumbre.', ask: '¿Qué debería soltar ya?', excess: 'Romper por romper.' },
  { id: 'amante', name: 'El Amante', essence: 'Busca conexión, pasión y presencia.', invite: 'Dale atención completa a una persona o a una tarea.', ask: '¿Qué me apasiona y estoy descuidando?', excess: 'Perderse en lo que otros quieren.' },
  { id: 'bufon', name: 'El Bufón', essence: 'Vive con ligereza y humor.', invite: 'Ríete de algo que te toma demasiado en serio.', ask: '¿Dónde me tomo demasiado en serio?', excess: 'Usar el humor para evitar lo importante.' },
  { id: 'companero', name: 'El Compañero', essence: 'Pertenece, es humilde y cercano.', invite: 'Pide ayuda hoy, o acepta la que te ofrezcan.', ask: '¿A qué grupo quiero pertenecer y qué aporto yo?', excess: 'Diluirse en la multitud.' },
  { id: 'nino', name: 'El Niño', essence: 'Curiosidad y asombro.', invite: 'Haz algo que disfrutabas de niño.', ask: '¿Qué me hacía feliz de pequeño y dejé de hacer?', excess: 'Evitar las responsabilidades.' },
  { id: 'si-mismo', name: 'El Sí-mismo', essence: 'La integración de todas tus partes.', invite: 'Pasa cinco minutos contigo, sin pantallas.', ask: '¿Qué parte de mí quiero integrar y no rechazar?', excess: 'Perseguir la perfección espiritual y descuidar lo cotidiano.' },
];
