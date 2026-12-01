---
name: lucy-web
description: Crear o modificar pantallas en apps/web (Next.js 15 + Tailwind 4) en español, accesibles y mobile-first. Úsalo para trabajo de interfaz.
---

# Skill: Web Lucy Tejada

## Cuándo usar

- Nueva pantalla o componente.
- Conectar un formulario a la API.
- Mejorar accesibilidad o mensajes.

## Reglas

1. Textos en **español**; código en inglés.
2. Server Components por defecto; `'use client'` solo si hay estado/eventos.
3. Toda pantalla cubre carga, vacío, error y éxito.
4. Etiquetas visibles, `autocomplete`, foco visible, contraste AA.
5. No guardes tokens en `localStorage`; usa cookies vía API.
6. No muestres datos de otros usuarios.

## Estructura

```
apps/web/src/app/(public)/...    catálogo, inscripción, legales
apps/web/src/app/(auth)/...      login, mfa, recuperar
apps/web/src/app/(student)/...   mi cuenta
apps/web/src/app/(educator)/...  docente
apps/web/src/app/(admin)/...     administración
```

## Pasos

1. Identifica el grupo de rutas.
2. Crea `page.tsx` y componentes en `src/components/`.
3. Usa `apiFetch` de `src/lib/api.ts` para llamar la API.
4. Define estados de carga/error/success.
5. Verifica teclado y lector de pantalla.
6. Prueba en móvil (ancho 360 px).

## Convenciones visuales

- Acento: `lucy-accent` (ámbar).
- Tarjetas: borde `stone-200`, fondo blanco, `rounded-xl`.
- Botón primario: fondo ámbar, texto blanco.
- Enlace: subrayado.

## Errores comunes

- Placeholder como única etiqueta.
- Mezclar inglés en la UI.
- Mostrar stack traces al usuario.
- Romper el layout en móvil.
