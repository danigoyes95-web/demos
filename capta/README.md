# Capta
App personal (Expo + TypeScript, SQLite local). Ver `docs/PLAN.md` para instalar y los hitos.

```
npm install
npm test            # lógica con SQLite real
npm run typecheck
npx expo prebuild   # genera android/ (no se versiona)
```
- `src/db/schema.ts` esquema completo (todas las tablas de los 4 pilares) · `src/domain/` lógica pura · `src/app/` pantallas · `src/widget/android/` widget.
- Hito actual: **S1** (checklist + widget Android).
