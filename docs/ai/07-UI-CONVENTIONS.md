# 07 — Convenciones de UI

## Principios

- **Español** para todo texto visible; `es-CO` para fechas y números.
- **Accesibilidad WCAG 2.1 AA**: contraste, foco visible, etiquetas, navegación por teclado.
- **Claridad antes que adornos**: formularios largos divididos en pasos lógicos.
- **Mobile first**: la mayoría de estudiantes y acudientes usan teléfono.
- **Mensajes humanos**: explicar qué pasó y qué hacer, sin códigos técnicos.

## Stack

- Next.js 15 App Router, React 19, Tailwind CSS 4.
- Server Components por defecto; `'use client'` solo para interactividad.
- Componentes propios en `apps/web/src/components/`.

## Estructura de rutas

```
app/
├── (public)/        Inicio, programas, inscripción, legales
├── (auth)/          login, recuperar, mfa
├── (student)/       mi-cuenta
├── (educator)/      docente
└── (admin)/         admin
```

## Formularios

- Etiqueta visible por campo (no solo placeholder).
- `autocomplete` correcto.
- Validación en cliente y servidor; mostrar errores junto al campo.
- Estado de envío deshabilitado + texto "Enviando…".
- Confirmación clara tras el éxito.
- No perder datos del formulario ante error.

## Estados

Toda pantalla con datos debe cubrir:

- **Carga**: skeleton o texto "Cargando…".
- **Vacío**: explicación y acción siguiente.
- **Error**: mensaje + reintento.
- **Éxito**: confirmación.

## Lenguaje

- Tuteo institucional: "Inscríbete", "Consulta tu matrícula".
- Evitar tecnicismos: "cupos disponibles", no "capacity".
- Fechas: "sábado 8 de marzo de 2027".
- Dinero: formato COP cuando aplique.

## Componentes base

- Botón primario: fondo `lucy-accent`, texto blanco.
- Botón secundario: borde, fondo blanco.
- Enlace: subrayado.
- Alerta: success (verde), error (rojo), info (ámbar).
- Tarjeta: borde `stone-200`, fondo blanco, radio `xl`.

## Accesibilidad

- Un solo `h1` por página.
- `main` con `id="contenido"` y enlace "Saltar al contenido".
- Foco visible con outline ámbar.
- Contraste mínimo 4.5:1 en texto.
- Formularios con `fieldset`/`legend` cuando hay grupos.
- Errores anunciados con `role="status"` o `aria-live`.

## Privacidad en la UI

- Aviso de privacidad y términos enlazados antes del registro.
- Checkbox de autorización para menores.
- No mostrar datos de otros estudiantes.
- Confirmar antes de acciones destructivas (retiro, cancelación).

## Rendimiento

- Imágenes optimizadas (`next/image`).
- Evitar JS innecesario en páginas públicas.
- Carga diferida de paneles privados.
