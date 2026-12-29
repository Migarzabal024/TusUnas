# Etapa 1 — Base: acceso, negocios y aislamiento

## Objetivo

Dejar el cimiento sobre el que se construye todo lo demás: un profesional puede
ingresar con un código enviado por email, crear su negocio, y ningún otro
profesional puede ver ni modificar esos datos.

## Alcance

Incluido:

- Proyecto base (Supabase + aplicación web React).
- Ingreso y registro con código de 6 dígitos por email (sin contraseña).
- Tabla `negocios` y tabla `miembros_negocio`.
- Creación atómica del negocio mediante la función `crear_negocio`.
- Seguridad por filas (RLS) y permisos mínimos por rol.
- Pruebas automáticas de aislamiento y permisos.
- Integración continua que aplica migraciones y corre las pruebas.

Fuera de esta etapa (etapa 2 en adelante): asistente de configuración,
servicios, horarios, página pública, reservas, agenda, clientes, emails de
negocio, PWA instalable.

## Reglas definidas para esta etapa

| N.º | Regla |
| --- | --- |
| R1 | Cada tabla de negocio lleva `negocio_id`. Nadie accede a filas de un negocio del que no es miembro. |
| R2 | El rol `anon` no tiene permisos sobre ninguna tabla ni función de negocio. |
| R3 | Un negocio solo se crea con `crear_negocio`, que lo crea junto con su miembro administrador en una sola transacción. |
| R4 | En el MVP 1 un usuario administra un solo negocio (índice único sobre `user_id`). Se puede levantar más adelante sin migrar datos. |
| R5 | El `slug` es único, en minúsculas, de 3 a 40 caracteres (letras, números y guiones, sin guion al inicio ni al final) y no puede ser una palabra reservada. No se puede cambiar después de creado. |
| R6 | El profesional no puede cambiar por su cuenta el `slug`, el estado de publicación ni el estado operativo. Esos cambios llegan en etapas posteriores mediante funciones que validan las reglas. |
| R7 | La zona horaria del negocio es un identificador IANA válido. Por defecto `America/Argentina/Buenos_Aires`. |
| R8 | Ningún secreto vive en el repositorio ni en el navegador. El navegador solo usa la clave pública (anon). |

## Requisitos verificables

| N.º | Requisito | Cómo se verifica |
| --- | --- | --- |
| V1 | `anon` no puede leer `negocios` ni `miembros_negocio` | Prueba SQL con rol `anon` |
| V2 | `anon` no puede ejecutar `crear_negocio` | Prueba SQL |
| V3 | Un usuario crea su negocio y lo ve | Prueba SQL |
| V4 | Un segundo usuario no ve el negocio ni la membresía del primero | Prueba SQL |
| V5 | Un segundo usuario no puede modificar el negocio ajeno (0 filas afectadas) | Prueba SQL |
| V6 | Un usuario no puede insertar directamente en `negocios` ni en `miembros_negocio` | Prueba SQL |
| V7 | Un usuario no puede crear un segundo negocio | Prueba SQL |
| V8 | Slugs inválidos, reservados o repetidos se rechazan | Prueba SQL |
| V9 | El profesional no puede cambiar `slug`, `estado_publicacion` ni `estado_operativo` | Prueba SQL |
| V10 | Zona horaria inválida se rechaza | Prueba SQL |
| V11 | `actualizado_en` se actualiza al modificar | Prueba SQL |
| V12 | La aplicación compila, pasa el análisis de tipos, el linter y sus pruebas | Integración continua |
| V13 | El ingreso por código funciona de punta a punta | Prueba manual con checklist del README |

## Criterio de terminado

V1 a V12 pasan en integración continua y V13 se probó a mano en un proyecto
real de Supabase.
