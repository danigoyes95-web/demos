import type { Kind, Line } from '../domain/sistema3';

/** Contenido estático del día a día del Sistema 3: qué se hace, a qué hora y cuánto. */
export interface Auto { kind: Kind; n: number; line?: Line }
export interface Def { id: string; title: string; auto?: Auto }
export interface BlockDef { id: string; when: string; minutes: number; items: Def[] }

export const CONTROL: BlockDef = { id: 'pm', when: '16:45 · Control', minutes: 30, items: [
  { id: 'cobro', title: 'Cobrar o pedir pago pendiente' }, { id: 'reg', title: 'Anotar en la app los contactos, demos, cierres e ingresos de hoy' },
  { id: 'man', title: 'Escribir los 3 pendientes más importantes de mañana' }] };

/* ───────── Semana 1: montar la presencia. Hoy solo existen las webs. ───────── */
const B = (id: string, when: string, minutes: number, items: Def[]): BlockDef => ({ id, when, minutes, items });
export const SETUP_DAYS: BlockDef[][] = [
  [ // día 1
    B('am', '07:30 · 33r, la base', 120, [
      { id: 'd33', title: 'Comprar el dominio de 33r y crear el correo del dominio (hola@…)' },
      { id: 'cook', title: 'Poner el aviso de cookies en la web; GA4 y Clarity solo cargan tras aceptar' },
      { id: 'cas', title: 'Escribir los 3 casos de tus clientes de Ambato: problema, qué se hizo y resultado en números' }]),
    B('md', '10:00 · Nutribites, identidad', 90, [
      { id: 'inut', title: 'Crear Instagram y TikTok de Nutribites con el mismo nombre; foto, bio y enlace a WhatsApp' },
      { id: 'gnut', title: 'Crear el perfil de Google Business de Nutribites (Ambato)' }]),
    B('tr', '13:00 · Dogo, identidad', 90, [
      { id: 'idog', title: 'Crear Instagram y TikTok de Dogo con el mismo nombre; foto, bio y enlace a WhatsApp' },
      { id: 'gdog', title: 'Crear el perfil de Google Business de Dogo (Ambato y Quito)' }]),
  ],
  [ // día 2
    B('am', '07:30 · Catálogos en WhatsApp', 90, [
      { id: 'wanut', title: 'WhatsApp Business de Nutribites: catálogo de 2 productos con precio, saludo y respuestas rápidas' },
      { id: 'wadog', title: 'WhatsApp Business de Dogo: catálogo de 6 productos, combos por tamaño y respuestas rápidas' }]),
    B('md', '09:30 · 33r, oferta visible', 120, [
      { id: 'web33', title: 'Publicar en la web de 33r los paquetes con precio «desde» y un botón para agendar 15 min' },
      { id: 'li', title: 'Optimizar tu LinkedIn (titular con el resultado que entregas) y crear la página de 33r' }]),
    B('tr', '13:00 · Catálogo mayorista', 90, [
      { id: 'catn', title: 'Catálogo en PDF de Nutribites: precio por display, ganancia de la tienda y pedido mínimo' }]),
  ],
  [ // día 3
    B('am', '07:30 · 33r, prospectos y mensajes', 120, [
      { id: 'l33r', title: 'Cazapin: lista de 25 prospectos calificados en España, cada uno con su enlace de evidencia' },
      { id: 'plant', title: 'Redactín: primer mensaje en español y en inglés, con seguimientos a los días 2, 5 y 9' }]),
    B('md', '10:00 · Lista local', 90, [
      { id: 'lpv', title: 'Lista de 25 puntos de venta: 10 gimnasios y oficinas, 10 veterinarias y tiendas, 5 en Quito' },
      { id: 'catd', title: 'Catálogo en PDF de Dogo con nivel de entrada (15%) y cliente fijo (25%)' }]),
    B('tr', '13:00 · Muestras', 90, [
      { id: 'caja', title: 'Armar la caja de muestras: 12 bolsitas de Nutribites y 12 de Dogo' }]),
  ],
  [ // día 4
    B('am', '07:30 · Grabar Nutribites', 90, [
      { id: 'g1', title: '6 clips: empaque, ingredientes, mano abriendo la bolsita, oficina, gimnasio y «lo que gana tu tienda»' }]),
    B('md', '09:30 · Grabar Dogo', 90, [
      { id: 'g2', title: '6 clips: perros probando cada snack (un solo ingrediente), un paseo y el empaque' }]),
    B('tr', '13:00 · Demo de 33r y edición', 150, [
      { id: 'g3', title: 'Grabar 1 demo de 60 s de la web de un cliente de 33r (pantalla del celular y del panel)' },
      { id: 'ed', title: 'Editar 3 videos con subtítulos (CapCut)' }]),
  ],
  [ // día 5
    B('am', '07:30 · Publicar', 60, [
      { id: 'pub', title: 'Publicar 1 reel de Nutribites y 1 de Dogo, con 3 stories de cada una' },
      { id: 'was', title: 'Subir al estado de WhatsApp un producto de cada marca, con precio' }]),
    B('md', '09:00 · 33r sale a vender', 120, [
      { id: 'c33r', title: '8 mensajes a los prospectos más calificados de 33r', auto: { kind: 'contacto', n: 8, line: '33r' } }]),
    B('tr', '13:00 · Primeras visitas', 120, [
      { id: 'vis', title: 'Visitar 5 puntos de venta con muestra y catálogo', auto: { kind: 'muestra', n: 5 } }]),
  ],
  [ // día 6
    B('am', '07:30 · 33r', 90, [
      { id: 'c33r', title: '10 contactos para 33r', auto: { kind: 'contacto', n: 10, line: '33r' } },
      { id: 'seg33', title: 'Seguimiento a lo enviado ayer' }]),
    B('md', '10:00 · Ruta local', 150, [
      { id: 'cnut', title: '3 contactos para Nutribites', auto: { kind: 'contacto', n: 3, line: 'nutribites' } },
      { id: 'cdog', title: '3 contactos para Dogo', auto: { kind: 'contacto', n: 3, line: 'dogo' } },
      { id: 'comp', title: 'Anotar marca, tamaño y precio de 5 snacks de la competencia' }]),
  ],
  [ // día 7
    B('rev', '09:00 · Revisión y siguiente semana', 120, [
      { id: 'rmes', title: 'Contar lo hecho: contactos, respuestas, visitas y publicaciones' },
      { id: 'cal', title: 'Lucho: calendario de contenido de 2 semanas, 3 piezas por marca por semana' },
      { id: 'exp', title: 'Elegir 1 experimento por negocio en la pantalla Experimentos y empezarlos' },
      { id: 'rplan', title: 'Plan de la semana: demos, visitas y ruta de Quito' }]),
  ],
];

/* ───────── Operación (semana 2 en adelante) ───────── */
const post = (id: string, title: string): Def => ({ id, title });
/** 09:00 · Contenido: una marca por día, siempre algo publicado. */
export const CONTENT: Record<number, Def[]> = {
  1: [post('ct1', 'LinkedIn: publicar 1 post de 33r, un caso con números o un aprendizaje (ES; EN si apuntas a EE. UU.)'),
      post('ct2', 'Grabar 1 demo de 60 s de un nicho (restaurante, clínica o tienda) para compartir y enviar a prospectos')],
  2: [post('ct1', 'Publicar 1 reel de Nutribites: empaque, ingredientes o «snack de oficina»'), post('ct2', 'Editar y programar el reel de mañana')],
  3: [post('ct1', 'Publicar 1 reel de Dogo: el perro probando el snack, un solo ingrediente'), post('ct2', 'Editar y programar el reel del viernes')],
  4: [post('ct1', 'Publicar 1 carrusel de caso de 33r en LinkedIn e Instagram: antes, después y número'), post('ct2', 'Filmar 3 clips en la ruta de Quito para la semana')],
  5: [post('ct1', 'Publicar el carrusel «cuánto gana tu tienda por display» de Nutribites (para negocios)'), post('ct2', 'Publicar 1 reel de Dogo')],
  6: [post('ct1', 'Sesión de grabación: 6 clips de producto (3 Nutribites, 3 Dogo) con luz natural'), post('ct2', 'Editar 2 videos con subtítulos')],
};
const redes = (who: string, where: string, hist: string): Def[] => [
  post('dm', 'Responder todos los mensajes y comentarios, en menos de 1 hora'),
  post('com', `10 comentarios útiles en ${where}`), post('hist', `3 stories de ${who}: ${hist}, y un producto en el estado de WhatsApp`)];
/** 15:30 · Redes y mensajes. */
export const REDES: Record<number, Def[]> = {
  1: redes('33r', 'LinkedIn a dueños de negocios de tu lista de España', 'la demo en construcción'),
  2: redes('Nutribites', 'cuentas de gimnasios, oficinas y tiendas saludables de Ambato', 'un cliente o una entrega'),
  3: redes('Dogo', 'cuentas de veterinarias, tiendas de mascotas y dueños de perros de Ambato', 'un perro y su snack'),
  4: redes('33r', 'LinkedIn e Instagram a negocios de EE. UU. hispano', 'un caso de cliente'),
  5: redes('Dogo y Nutribites', 'cuentas de tus puntos de venta y clientes', 'la ruta de la semana'),
  6: redes('Nutribites', 'cuentas de gimnasios y universidades', 'el detrás de cámaras del empaque'),
};

export const LOCAL: Record<number, Def[]> = {
  1: [{ id: 'pedn', title: 'Nutribites: pedir al proveedor lo que se vendió (entrega en 2 días)' },
      { id: 'pedd', title: 'Dogo: pedir al proveedor solo lo ya vendido (entrega en 3 días)' },
      { id: 'cnut', title: '3 contactos para Nutribites por visita o llamada', auto: { kind: 'contacto', n: 3, line: 'nutribites' } }],
  2: [{ id: 'cnut', title: '5 contactos para Nutribites: gimnasios, universidades y oficinas', auto: { kind: 'contacto', n: 5, line: 'nutribites' } },
      { id: 'comp', title: 'Anotar marca, tamaño y precio de 3 snacks de la competencia' }],
  3: [{ id: 'cdog', title: '5 contactos para Dogo: veterinarias y tiendas de mascotas', auto: { kind: 'contacto', n: 5, line: 'dogo' } },
      { id: 'muestra', title: 'Dejar 1 muestra en un punto de venta', auto: { kind: 'muestra', n: 1 } },
      { id: 'comp', title: 'Anotar marca, tamaño y precio de 3 snacks de mascotas de la competencia' }],
  4: [{ id: 'ruta', title: 'Ruta Quito: entregar los pedidos reunidos de la semana' },
      { id: 'cdog', title: '3 contactos para Dogo en Quito', auto: { kind: 'contacto', n: 3, line: 'dogo' } },
      { id: 'cnut', title: '3 contactos para Nutribites en Quito', auto: { kind: 'contacto', n: 3, line: 'nutribites' } }],
  5: [{ id: 'rep', title: 'Pedir repetición o un referido a 3 clientes que ya compraron' },
      { id: 'reunion', title: '1 reunión o visita', auto: { kind: 'reunion', n: 1 } },
      { id: 'paseos', title: 'Dogo: confirmar los paseos de la semana siguiente en Ambato' }],
  6: [{ id: 'entr', title: 'Entregas pendientes en Ambato y reponer lo vendido' }, { id: 'paseos', title: 'Dogo: paseos en Ambato' }],
};

export const REVIEW: BlockDef = { id: 'rev', when: '09:00 · Domingo, revisión y plan', minutes: 90, items: [
  { id: 'rmes', title: 'Mirar el mes: dinero y actividad contra la meta del plan' },
  { id: 'rfun', title: 'Embudo de 33r de la semana: contactos, respuestas, demos y cierres' },
  { id: 'rven', title: 'Una conclusión por negocio: qué se vendió y qué no' },
  { id: 'rexp', title: 'Cerrar el experimento que terminó (ganó o no) y empezar el siguiente' },
  { id: 'rcont', title: 'Programar el contenido de la semana (Lucho)' },
  { id: 'rplan', title: 'Plan de la semana: demos, visitas y ruta de Quito' }] };
