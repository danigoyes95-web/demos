# Citas estoicas: estado y regla
**Regla:** una cita entra solo con autor, obra, referencia (libro/carta/sección), traducción de dominio público y URL de la fuente. `importQuotes()` rechaza cualquier cita incompleta; sin colección, la app muestra un aviso y **nunca inventa**.

**Estado:** la colección de 60 está **vacía a propósito**. Desde esta sesión no se puede abrir Project Gutenberg (bloqueado por la red), y no voy a escribir de memoria textos "exactos" de traducciones que no puedo verificar.

**Para cerrarlo (dos caminos):**
1. Permitir `www.gutenberg.org` en la red de la sesión y yo extraigo y verifico las citas contra el texto.
2. Tú pegas los enlaces/textos de las traducciones que prefieras y yo las cargo con su referencia exacta.

Formato de `src/data/quotes.json` (se importa al iniciar): `{id, author, work, ref, text, translation, source_url}`.
