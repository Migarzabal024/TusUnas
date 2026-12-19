# Etapa 2 — Configuración inicial, servicios y publicación de la página

## Objetivo

Que un negocio nuevo complete un asistente de tres pasos (datos, servicios y
publicación) y que sus clientas puedan ver su página pública en `/{slug}`.

## Alcance

Incluido:

- Datos del negocio que ve la clienta: descripción, WhatsApp y modalidades (local, domicilio).
- Servicios: alta, edición, baja (desactivación) y restauración.
- Publicar y despublicar la página, con datos mínimos exigidos.
- Página pública `/{slug}` sin sesión, que muestra servicios, duraciones y precios y un botón para escribir por WhatsApp.
- Asistente de tres pasos y panel con las secciones Inicio, Servicios y Mi página.
- Identidad visual TusUñas (logo, degradado fucsia a violeta, Poppins).

Fuera de esta etapa: horarios, disponibilidad y reservas (etapas 3 a 5). La página
publicada avisa que las reservas llegan pronto y ofrece consultar por WhatsApp.

## Reglas definidas para esta etapa

| N.º | Regla |
| --- | --- |
| S1 | `servicios` lleva `negocio_id` y tiene RLS: solo los miembros del negocio la leen y la modifican. |
| S2 | El número de WhatsApp se guarda normalizado (solo dígitos, formato internacional, de 10 a 15). Por defecto Argentina móvil: `549` + área + número. |
| S3 | Duración de 15 minutos a 8 horas y tiempo extra de 0 a 2 horas, ambos de a 15 minutos. Máximo 100 servicios por negocio. Precio de 0 a 99.999.999. |
| S4 | No puede haber dos servicios activos con el mismo nombre (sin distinguir mayúsculas). Un nombre quitado se puede reutilizar. |
| S5 | Los servicios no se borran: "quitar" los desactiva y se pueden restaurar. Nadie tiene permiso `DELETE` sobre la tabla. |
| S6 | Publicar exige WhatsApp cargado y al menos un servicio activo. Solo se publica con `publicar_negocio()`. |
| S7 | El profesional puede despublicar con `despublicar_negocio()`. No puede cambiar `estado_publicacion` con un `update` directo (R6 sigue vigente). |
| S8 | Una página publicada nunca se queda sin servicios activos: la base rechaza quitar el último. |
| S9 | `anon` no tiene permisos sobre ninguna tabla. Lo único que puede ejecutar es `pagina_publica(slug)`. |
| S10 | `pagina_publica` devuelve `null` si el negocio no está publicado, y solo campos públicos: sin ids de usuarios ni miembros, y sin servicios desactivados. |

## Requisitos verificables

| N.º | Requisito | Cómo se verifica |
| --- | --- | --- |
| V14 | `servicios` tiene RLS, nadie borra y `anon` no la toca; `negocio_id` no se puede cambiar | Prueba SQL |
| V15 | Descripción, WhatsApp y modalidades se validan en la base | Prueba SQL |
| V16 | Nombre, duración, tiempo extra y precio inválidos se rechazan | Prueba SQL |
| V17 a V20 | Alta de servicios propios; nombre repetido, alta en negocio ajeno y borrado se rechazan | Prueba SQL |
| V21 a V23 | No se publica sin contacto ni servicio; `anon` no publica; publicar con datos completos funciona | Prueba SQL |
| V24 y V25 | No se quita el último servicio de una página publicada; quitar conserva el servicio y permite restaurarlo | Prueba SQL |
| V26 y V27 | Editar servicios propios; otro negocio no ve ni modifica nada | Prueba SQL |
| V28 a V30 | `anon` ve solo páginas publicadas y solo campos públicos | Prueba SQL |
| V31 y V32 | Despublicar oculta la página; en borrador se puede quitar todo pero no volver a publicar | Prueba SQL |
| V33 | La aplicación compila, pasa tipos, linter y pruebas (WhatsApp, precios, validación, errores) | Integración continua |
| V34 | Flujo completo en el navegador: crear negocio, asistente, publicar, página pública, editar, quitar, restaurar y despublicar | Prueba de punta a punta con servidor simulado |
| V35 | El flujo funciona contra un proyecto real de Supabase | Prueba manual (checklist del README) |

## Criterio de terminado

V14 a V33 pasan en integración continua, V34 pasó y V35 se probó a mano en un
proyecto real de Supabase.

## Decisiones tomadas en esta etapa

- Los datos mínimos para publicar son WhatsApp y un servicio. Los horarios se
  suman como requisito en la etapa 3, cuando existan.
- La página pública vive en `/{slug}`. Las palabras reservadas de la etapa 1
  evitan choques con las rutas de la aplicación.
- Cambiar un servicio no toca reservas existentes: cuando haya reservas (etapa 5)
  copian nombre, duración y precio al crearse.
