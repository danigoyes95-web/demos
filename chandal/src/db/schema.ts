/**
 * Esquema de Chandal. SQLite es la única fuente de verdad.
 * Reglas: dinero en enteros (centavos); fechas en epoch ms (UTC) y "día local" en texto YYYY-MM-DD
 * cuando importa el día calendario; ids como texto (uuid) para poder respaldar/restaurar sin colisiones.
 * Las migraciones son aditivas: nunca se editan, se agrega una nueva al final.
 */
export const MIGRATIONS: string[] = [
  /* ───────── v1: núcleo (checklist + ajustes + práctica + todo el modelo) ───────── */
  `
CREATE TABLE settings (key TEXT PRIMARY KEY, value TEXT NOT NULL);

-- PILAR 1 · CHECKLIST
CREATE TABLE lists (
  id TEXT PRIMARY KEY,
  name TEXT NOT NULL,
  kind TEXT NOT NULL DEFAULT 'custom' CHECK (kind IN ('today','pending','practice','custom')),
  sort INTEGER NOT NULL DEFAULT 0,
  created_at INTEGER NOT NULL,
  archived INTEGER NOT NULL DEFAULT 0
);

CREATE TABLE items (
  id TEXT PRIMARY KEY,
  list_id TEXT NOT NULL REFERENCES lists(id) ON DELETE CASCADE,
  title TEXT NOT NULL,
  note TEXT,
  sort REAL NOT NULL DEFAULT 0,               -- REAL: reordenar insertando entre vecinos sin renumerar
  starred INTEGER NOT NULL DEFAULT 0,
  control TEXT NOT NULL DEFAULT 'mine' CHECK (control IN ('mine','not_mine')), -- dicotomía del control
  due_at INTEGER,                              -- fecha/hora con recordatorio
  remind INTEGER NOT NULL DEFAULT 1,
  done_at INTEGER,                             -- NULL = pendiente
  recur_id TEXT REFERENCES recurrences(id) ON DELETE SET NULL,
  spawned_from TEXT,                           -- item que generó este por repetición (para deshacer)
  action TEXT,                                 -- 'meditate' | 'morning_intention' | 'evening_review' | NULL
  linked_tx_id TEXT,                           -- gasto enlazado ("Pagar luz")
  created_at INTEGER NOT NULL,
  updated_at INTEGER NOT NULL
);
CREATE INDEX idx_items_list ON items(list_id, done_at, sort);
CREATE INDEX idx_items_due ON items(due_at) WHERE done_at IS NULL;

CREATE TABLE subtasks (
  id TEXT PRIMARY KEY,
  item_id TEXT NOT NULL REFERENCES items(id) ON DELETE CASCADE,
  title TEXT NOT NULL,
  done_at INTEGER,
  sort REAL NOT NULL DEFAULT 0
);

CREATE TABLE recurrences (
  id TEXT PRIMARY KEY,
  freq TEXT NOT NULL CHECK (freq IN ('daily','weekly','days','monthly')),
  interval_n INTEGER NOT NULL DEFAULT 1,
  days_mask INTEGER NOT NULL DEFAULT 0         -- bit0=lunes … bit6=domingo (freq='days')
);

-- PILAR 4 · PRÁCTICA ESTOICA
CREATE TABLE virtues (id TEXT PRIMARY KEY, name TEXT NOT NULL, greek TEXT NOT NULL, sort INTEGER NOT NULL);
INSERT INTO virtues VALUES ('sabiduria','Sabiduría','Phrónesis',1),('justicia','Justicia','Dikaiosýnē',2),
  ('coraje','Coraje','Andreía',3),('templanza','Templanza','Sōphrosýnē',4);

CREATE TABLE meditation_sessions (
  id TEXT PRIMARY KEY,
  started_at INTEGER NOT NULL,
  planned_sec INTEGER NOT NULL,
  actual_sec INTEGER NOT NULL,
  mode TEXT NOT NULL DEFAULT 'silence' CHECK (mode IN ('silence','breath')),
  completed INTEGER NOT NULL DEFAULT 0,
  day TEXT NOT NULL                            -- YYYY-MM-DD local
);
CREATE INDEX idx_med_day ON meditation_sessions(day);

CREATE TABLE journal_entries (
  id TEXT PRIMARY KEY,
  kind TEXT NOT NULL CHECK (kind IN ('free','morning','evening','capture')),
  day TEXT NOT NULL,
  body TEXT NOT NULL,                          -- respuestas de intención/revisión como JSON si kind≠free
  virtue_id TEXT REFERENCES virtues(id),
  item_id TEXT REFERENCES items(id) ON DELETE SET NULL,
  tx_id TEXT,
  source_quote_id TEXT,
  created_at INTEGER NOT NULL
);
CREATE INDEX idx_journal_day ON journal_entries(day);

CREATE TABLE quotes (
  id TEXT PRIMARY KEY, author TEXT NOT NULL, work TEXT NOT NULL, ref TEXT NOT NULL,
  text TEXT NOT NULL, translation TEXT NOT NULL, source_url TEXT NOT NULL,
  shown_on TEXT, saved INTEGER NOT NULL DEFAULT 0
);

CREATE TABLE challenges (        -- incomodidad voluntaria
  id TEXT PRIMARY KEY, title TEXT NOT NULL, active INTEGER NOT NULL DEFAULT 0
);

-- PILAR 2 · FINANZAS
CREATE TABLE accounts (
  id TEXT PRIMARY KEY, name TEXT NOT NULL,
  kind TEXT NOT NULL CHECK (kind IN ('cash','bank','card')),
  currency TEXT NOT NULL DEFAULT 'USD', opening_cents INTEGER NOT NULL DEFAULT 0, archived INTEGER NOT NULL DEFAULT 0
);
CREATE TABLE categories (
  id TEXT PRIMARY KEY, name TEXT NOT NULL, icon TEXT, kind TEXT NOT NULL DEFAULT 'expense' CHECK (kind IN ('expense','income')),
  use_count INTEGER NOT NULL DEFAULT 0
);
CREATE TABLE transactions (
  id TEXT PRIMARY KEY,
  kind TEXT NOT NULL CHECK (kind IN ('expense','income','transfer')),
  amount_cents INTEGER NOT NULL CHECK (amount_cents >= 0),
  currency TEXT NOT NULL DEFAULT 'USD',
  fx_rate REAL NOT NULL DEFAULT 1,             -- a moneda base al momento del registro
  account_id TEXT REFERENCES accounts(id),
  to_account_id TEXT REFERENCES accounts(id), -- solo transferencias
  category_id TEXT REFERENCES categories(id),
  nature TEXT CHECK (nature IN ('need','want','invest')),
  merchant TEXT, note TEXT,
  occurred_at INTEGER NOT NULL, day TEXT NOT NULL,
  item_id TEXT, capture_id TEXT, subscription_id TEXT,
  created_at INTEGER NOT NULL
);
CREATE INDEX idx_tx_day ON transactions(day);
CREATE INDEX idx_tx_cat ON transactions(category_id, day);

CREATE TABLE wishlist_24h (        -- pausa de 24 horas para deseos
  id TEXT PRIMARY KEY, amount_cents INTEGER NOT NULL, currency TEXT NOT NULL DEFAULT 'USD',
  category_id TEXT, merchant TEXT, note TEXT,
  created_at INTEGER NOT NULL, ask_at INTEGER NOT NULL,
  status TEXT NOT NULL DEFAULT 'waiting' CHECK (status IN ('waiting','asked','bought','dropped')),
  tx_id TEXT
);
CREATE TABLE budgets (
  id TEXT PRIMARY KEY, month TEXT NOT NULL,   -- YYYY-MM
  category_id TEXT,                           -- NULL = presupuesto total
  limit_cents INTEGER NOT NULL, warned80 INTEGER NOT NULL DEFAULT 0, warned100 INTEGER NOT NULL DEFAULT 0,
  UNIQUE(month, category_id)
);
CREATE TABLE subscriptions (
  id TEXT PRIMARY KEY, name TEXT NOT NULL, amount_cents INTEGER NOT NULL, currency TEXT NOT NULL DEFAULT 'USD',
  every_n INTEGER NOT NULL DEFAULT 1, unit TEXT NOT NULL DEFAULT 'month' CHECK (unit IN ('week','month','year')),
  next_due TEXT NOT NULL, category_id TEXT, account_id TEXT, active INTEGER NOT NULL DEFAULT 1, remind_days INTEGER NOT NULL DEFAULT 2
);
CREATE TABLE debts (
  id TEXT PRIMARY KEY, direction TEXT NOT NULL CHECK (direction IN ('i_owe','owed_to_me')),
  who TEXT NOT NULL, amount_cents INTEGER NOT NULL, currency TEXT NOT NULL DEFAULT 'USD',
  due_day TEXT, note TEXT, paid_at INTEGER, created_at INTEGER NOT NULL
);
CREATE TABLE goals (
  id TEXT PRIMARY KEY, name TEXT NOT NULL, target_cents INTEGER NOT NULL, saved_cents INTEGER NOT NULL DEFAULT 0,
  currency TEXT NOT NULL DEFAULT 'USD', target_day TEXT, created_at INTEGER NOT NULL
);

-- COSAS IMPORTANTES (bóveda). Campos sensibles se guardan CIFRADOS (AES-GCM, clave en Keystore/Keychain).
CREATE TABLE vault_items (
  id TEXT PRIMARY KEY,
  kind TEXT NOT NULL CHECK (kind IN ('id','vehicle','policy','contract','warranty','contact','secret','other')),
  title TEXT NOT NULL,
  payload_enc TEXT NOT NULL,                   -- JSON cifrado (texto, notas, claves)
  photo_path_enc TEXT,                         -- ruta de imagen cifrada en disco
  expires_day TEXT, remind_days INTEGER NOT NULL DEFAULT 30,
  created_at INTEGER NOT NULL, updated_at INTEGER NOT NULL
);
CREATE INDEX idx_vault_exp ON vault_items(expires_day);

-- PILAR 3 · CAPTURA
CREATE TABLE captures (
  id TEXT PRIMARY KEY,
  source TEXT NOT NULL CHECK (source IN ('camera','share','paste','voice')),
  status TEXT NOT NULL DEFAULT 'queued' CHECK (status IN ('queued','proposed','confirmed','discarded','failed')),
  tipo TEXT, confidence REAL,
  proposal_json TEXT,                          -- respuesta validada de la IA
  result_ref TEXT,                             -- id del objeto creado (para deshacer)
  image_path TEXT,                             -- solo si el usuario eligió guardar el original
  raw_text TEXT, created_at INTEGER NOT NULL, processed_at INTEGER
);
CREATE TABLE saved_places (id TEXT PRIMARY KEY, kind TEXT NOT NULL CHECK (kind IN ('place','link')), title TEXT, value TEXT NOT NULL, created_at INTEGER NOT NULL);
CREATE TABLE contacts_saved (id TEXT PRIMARY KEY, name TEXT NOT NULL, phone TEXT, email TEXT, org TEXT, created_at INTEGER NOT NULL);

-- Semillas
INSERT INTO lists (id,name,kind,sort,created_at) VALUES
 ('hoy','Hoy','today',0,0),('pendientes','Pendientes','pending',1,0),('practica','Práctica estoica','practice',2,0);
INSERT INTO accounts (id,name,kind) VALUES ('efectivo','Efectivo','cash'),('banco','Banco','bank'),('tarjeta','Tarjeta','card');
INSERT INTO categories (id,name,kind) VALUES
 ('comida','Comida','expense'),('transporte','Transporte','expense'),('hogar','Hogar','expense'),
 ('salud','Salud','expense'),('ocio','Ocio','expense'),('compras','Compras','expense'),
 ('servicios','Servicios','expense'),('educacion','Educación','expense'),('otros','Otros','expense'),
 ('sueldo','Sueldo','income'),('otros_ing','Otros ingresos','income');
INSERT INTO settings VALUES ('completed_ttl_days','7'),('base_currency','USD'),('memento_mori','0'),
 ('private_mode','0'),('meditation_min','10'),('default_list','hoy');
`,
  /* ───────── v2: práctica estoica (preguntas editables, retos de incomodidad voluntaria) ───────── */
  `
INSERT INTO settings VALUES
 ('morning_questions','["¿Qué depende de mí hoy?","¿Qué obstáculo puedo esperar y cómo lo recibiré?","¿Qué virtud quiero practicar?"]'),
 ('evening_questions','["¿Qué hice bien?","¿Dónde fallé?","¿Qué haré distinto mañana?"]'),
 ('birth_date',''),('life_years','80'),('bell','1'),('vibrate','1');
INSERT INTO challenges (id,title) VALUES
 ('ducha_fria','Ducha fría'),('ayuno_corto','Ayuno corto'),('caminar_sin_audifonos','Caminar sin audífonos'),
 ('sin_azucar','Un día sin azúcar'),('dormir_en_suelo','Dormir sin almohada una noche'),('sin_pantallas','Una hora sin pantallas');
`,
  /* ───────── v3: no negociables diarios (metas con progreso por rondas) ───────── */
  `
CREATE TABLE habits (
  id TEXT PRIMARY KEY, title TEXT NOT NULL,
  unit TEXT NOT NULL CHECK (unit IN ('reps','seconds')),
  target INTEGER NOT NULL,                       -- repeticiones o segundos por día
  steps TEXT NOT NULL DEFAULT '[]',              -- atajos de suma, JSON
  running_since INTEGER,                         -- cronómetro activo (epoch ms) o NULL
  active INTEGER NOT NULL DEFAULT 1, sort INTEGER NOT NULL DEFAULT 0
);
CREATE TABLE habit_logs (
  id TEXT PRIMARY KEY, habit_id TEXT NOT NULL REFERENCES habits(id) ON DELETE CASCADE,
  day TEXT NOT NULL, amount INTEGER NOT NULL, at INTEGER NOT NULL
);
CREATE INDEX idx_habit_logs ON habit_logs(habit_id, day);
INSERT INTO habits (id,title,unit,target,steps,sort) VALUES
 ('flexiones','Flexiones de pecho','reps',30,'[5,10,20]',0),
 ('lectura','Lectura','seconds',1800,'[300,600,900]',1);
`,
  /* ───────── v4: Sistema 3 (tres ingresos hacia una meta mensual) ───────── */
  `
CREATE TABLE s3_income (
  id TEXT PRIMARY KEY,
  line TEXT NOT NULL CHECK (line IN ('33r','nutribites','dogo')),
  amount_cents INTEGER NOT NULL CHECK (amount_cents > 0),   -- ganancia neta, no venta bruta
  day TEXT NOT NULL, note TEXT NOT NULL DEFAULT '', at INTEGER NOT NULL
);
CREATE INDEX idx_s3_income ON s3_income(day);
CREATE TABLE s3_activity (
  id TEXT PRIMARY KEY,
  line TEXT NOT NULL CHECK (line IN ('33r','nutribites','dogo')),
  kind TEXT NOT NULL CHECK (kind IN ('contacto','muestra','reunion','pedido')),
  day TEXT NOT NULL, at INTEGER NOT NULL
);
CREATE INDEX idx_s3_activity ON s3_activity(day);
INSERT INTO settings VALUES ('s3_goal_cents','200000'),('s3_start','2026-12-14'),('s3_birthday','12-21'),('s3_daily_contacts','10');
`,
  /* ───────── v5: checklist diaria y hitos de fase del Sistema 3 ───────── */
  `
CREATE TABLE s3_check (
  key TEXT NOT NULL,            -- día (YYYY-MM-DD) para la checklist diaria, 'fase:N' para los hitos
  item TEXT NOT NULL, at INTEGER NOT NULL,
  PRIMARY KEY (key, item)
);
`,
  /* ───────── v6: constelaciones completadas y carta del día ───────── */
  `
CREATE TABLE constellation_done (id TEXT PRIMARY KEY, at INTEGER NOT NULL);
CREATE TABLE daily_card (
  day TEXT PRIMARY KEY, card_id TEXT NOT NULL,
  saved INTEGER NOT NULL DEFAULT 0,             -- 1 = la reflexión ya está en el Diario
  at INTEGER NOT NULL
);
`,
  /* ───────── v7: experimentos del Sistema 3 y reinicio del plan con presencia en redes ───────── */
  `
CREATE TABLE s3_experiment (
  id TEXT PRIMARY KEY,
  state TEXT NOT NULL CHECK (state IN ('activo','gano','perdio')),
  started TEXT NOT NULL, ended TEXT, note TEXT NOT NULL DEFAULT '', at INTEGER NOT NULL
);
UPDATE settings SET value='2026-12-21' WHERE key='s3_start' AND value='2026-12-14';
`,
];
