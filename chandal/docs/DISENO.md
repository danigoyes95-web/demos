# Diseño — sistema "Acero"

Dirección: masculino, fuerza, sobrio. Negros profundos, plateados/cromados, textura de acero cepillado. Sin dorados ni naranjas.

- **Paleta (oscuro, por defecto):** fondo `#07080A`, superficie `#0F1115`, elevado `#171A1F`, líneas `#1E2228`/`#2B3038`, texto `#F3F5F7`, secundario `#8B94A0`, acento plata `#D7DDE4`, peligro `#E5484D`. Degradado cromo `#FAFBFC → #C3CBD4 → #8E98A4` para botones y chips activos.
- **Tema claro:** fondo `#E9ECEF`, superficie blanca, acento `#14181D`.
- **Tipografía:** Barlow Condensed (títulos, mayúsculas, peso 600/700) + Inter (cuerpo).
- **Textura:** trama diagonal tipo acero cepillado + resplandor radial frío (`Texture` en `src/ui/kit.tsx`).
- **Navegación:** barra inferior (Hoy, Dinero, Práctica, Diario) con botón central cromado "+" que abre acciones rápidas (tarea, gasto, captura, meditar).
- **Interacción:** resorte + háptico al pulsar, entradas escalonadas, anillo de progreso animado, deslizar para completar, mantener para reordenar, deshacer 5 s.
- **Criterio estoico:** voz calmada, sin rachas punitivas, "Retoma hoy".
