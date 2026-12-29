# Hito 1.1 — Cimientos: cuenta, negocio y despliegue real

Parte del [plan de alcance](plan-mvp.md). Es el primer hito del MVP 1.

## Objetivo

Que una profesional pueda registrarse e ingresar con un código por email, crear su
negocio y ver su panel, con la aplicación publicada en internet (Vercel) y una base
de datos real (Supabase). Nada más: servicios, agenda y turnos llegan en los hitos siguientes.

## Reglas

| N.º | Regla |
| --- | --- |
| R1 | Cada profesional ve y modifica solo su negocio (seguridad por filas en la base). |
| R2 | `anon` no tiene permisos sobre ninguna tabla ni función. |
| R3 | El negocio y su administrador se crean juntos en una sola operación (`crear_negocio`). |
| R4 | Cada usuario administra un solo negocio en el MVP 1. |
| R5 | El enlace del negocio (`slug`) es único, va en minúsculas, de 3 a 40 caracteres, y no puede ser una palabra reservada. |
| R6 | La profesional solo puede cambiar el nombre y la zona horaria. El enlace y el id no se modifican. |
| R7 | La zona horaria es un identificador conocido (por defecto `America/Argentina/Buenos_Aires`). |
| R8 | La clave `service_role` nunca se usa en la aplicación. |

## Qué se entrega

- Ingreso y registro con código de 6 dígitos por email, sin contraseña.
- Creación del negocio (nombre y enlace único, con control de disponibilidad).
- Panel con los datos del negocio y cierre de sesión.
- Mensajes de error que dicen la causa real (clave mal cargada, correo que no sale, código incorrecto).
- Marca TusUñas.

## Puerta de calidad

| Prueba | Cómo se verifica | Estado |
| --- | --- | --- |
| Reglas R1 a R7 en la base | 49 comprobaciones en Postgres (`supabase/tests/run_local.sh`) | Pasan |
| Aplicación: tipos, linter, pruebas y build | `npm run typecheck && npm run lint && npm test && npm run build` | Pasan |
| Flujo en el navegador (14 pasos) | Prueba con servidor simulado | Pasa |
| Funciona desplegado de verdad | Checklist del README, con Vercel y Supabase reales | Pasó el 29/12/2026 (ingreso, negocio, recarga, cierre de sesión, código incorrecto) |
| Aprobación | Mensaje de la profesional en el chat | **Aprobado el 29/12/2026** |

Estado: **hito terminado**. La verificación de que un usuario no ve el negocio de otro en el sitio real queda para cuando el correo permita un segundo email. La cubren las pruebas de la base.
