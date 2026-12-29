# Hito 1.2 — Servicios y página pública

Parte del [plan de alcance](plan-mvp.md). Cubre E2 (servicios) y E3 (página pública) del MVP 1.
Requisito de entrada: hito 1.1 aprobado (aprobado el 29/12/2026).

## Objetivo

Que la profesional cargue lo que ofrece, con su duración y su precio, y publique una página que
cualquier persona, sin cuenta, pueda abrir para ver esos servicios. Todavía no se piden turnos
desde la página: eso llega en el hito 1.4.

## Reglas

| N.º | Regla |
| --- | --- |
| S1 | Cada profesional ve y modifica solo los servicios de su negocio (seguridad por filas). Nadie puede mover un servicio a otro negocio. |
| S2 | `anon` no tiene permisos sobre ninguna tabla. Lo único que puede ejecutar es `pagina_publica`. |
| S3 | Un servicio tiene nombre (2 a 80 caracteres), duración (de 15 minutos a 8 horas, de a 15) y precio (de 0 a 99.999.999). Un negocio tiene hasta 100 servicios. |
| S4 | No puede haber dos servicios activos con el mismo nombre (sin importar mayúsculas ni espacios). |
| S5 | Los servicios no se borran: "quitar" los desactiva y se pueden restaurar. Si al restaurar ya hay uno activo con ese nombre, se avisa. |
| S6 | Una página nueva está en borrador. Para publicarla hace falta al menos un servicio activo. Solo `publicar_negocio` y `despublicar_negocio` cambian el estado. |
| S7 | Mientras la página está publicada no se puede quitar su último servicio activo. |
| S8 | La página pública solo muestra, de un negocio publicado, su nombre y los servicios activos (nombre, duración, precio). Nunca ids de negocio o de usuario, ni emails, ni servicios quitados. El enlace se busca sin importar mayúsculas. |
| S9 | Las direcciones del panel (`servicios`, `pagina`, `inicio`, `configurar`) y las de los próximos MVP (`agenda`, `turnos`, `clientas`, `stock`, `insumos`, `ingresos`, `gastos`, `balance`, `estadisticas`, `rentabilidad`, `whatsapp`) son palabras reservadas: ningún negocio puede usarlas como enlace. |

## Qué se entrega

- Solapas del panel: Inicio, Servicios y Mi página.
- Servicios: agregar (con ejemplos para empezar), editar, quitar con confirmación, restaurar.
- Mi página: estado, enlace, copiar enlace, publicar, despublicar y vista previa de lo que ve una clienta.
- Página pública en `/tu-enlace`, sin necesidad de cuenta.
- Mensajes de error claros para cada regla.

## Fuera de este hito (no se hizo a propósito)

Descripción del negocio, WhatsApp de contacto, modalidad (local o domicilio), tiempo de preparación
por servicio y fotos. No están en el plan aprobado; si se quieren, se discuten antes de sumarlos.

## Puerta de calidad

| Prueba | Cómo se verifica | Estado |
| --- | --- | --- |
| Reglas S1 a S9 en la base | 79 comprobaciones nuevas más las 49 del hito 1.1 (`supabase/tests/run_local.sh`) | Pasan |
| Aplicación: tipos, linter, pruebas y build | `npm run typecheck && npm run lint && npm test && npm run build` | Pasan |
| Flujo en el navegador (28 pasos) | Prueba con servidor simulado, con una clienta sin sesión en otra ventana | Pasa |
| Funciona desplegado de verdad | Lista de verificación del README, con Vercel y Supabase reales | **Pendiente: la hace la profesional** |
| Aprobación | Mensaje de la profesional en el chat | **Pendiente** |

No se empieza el hito 1.3 (agenda) hasta que las dos últimas filas estén aprobadas.
