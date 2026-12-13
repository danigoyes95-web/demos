# Chandal
App personal (Expo + TypeScript, SQLite). Se despliega como web instalable (PWA) en Vercel. Ver `docs/PLAN.md`.

```
npm install
npm test            # lógica con SQLite real
npm run typecheck
npm run build:web   # genera dist/ (web instalable)
```
- `src/db/schema.ts` esquema completo (todas las tablas de los 4 pilares) · `src/domain/` lógica pura · `src/app/` pantallas · `src/widget/android/` widget.
- Hito actual: **S1** (checklist + widget Android).
