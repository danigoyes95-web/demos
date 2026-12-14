# Citas estoicas: qué hay y qué falta revisar
**Hay 23 citas** en `src/data/quotes.json` (10 Marco Aurelio, 7 Séneca, 6 Epicteto). Todas son de obras en dominio público y llevan autor, obra y referencia de libro/carta/sección.

**Honestidad sobre la fuente:**
- El texto en español es una **versión libre mía** (Chandal), no una traducción publicada palabra por palabra. Por eso la tarjeta dice "Versión libre al español".
- Las referencias (p. ej. *Meditaciones* V.20, *Carta* 13.4, *Enquiridión* 5) las conozco con seguridad, pero **no pude cotejarlas contra el texto** desde esta sesión (Gutenberg está bloqueado).
- Los enlaces apuntan a la obra, no al párrafo, y no los pude abrir. Si alguno no abre, la cita sigue siendo válida; solo hay que corregir el enlace.
- Dejé fuera citas famosas pero dudosas (p. ej. "Tienes poder sobre tu mente, no sobre los acontecimientos", que no aparece en las *Meditaciones*).

Quedan 23 de las 60 pedidas: bastan para ~3 semanas sin repetir. Para llegar a 60 con fuente cotejada: permitir `www.gutenberg.org` o pasarme las traducciones que prefieras.

Agregar más: añade objetos a `quotes.json` con `{id, author, work, ref, text, translation, source_url}`; se cargan solos al abrir y se rechaza cualquier cita incompleta.
