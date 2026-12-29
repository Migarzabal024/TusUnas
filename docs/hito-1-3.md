# Hito 1.3 — Agenda: habilitar o pausar, horarios de atención y bloqueos

Parte del [plan de alcance](plan-mvp.md). Cubre E4 del MVP 1. Requisito de entrada: hito 1.2 aprobado (29/12/2026).

## Objetivo

Que la profesional controle cuándo atiende (habilitar o pausar su agenda, cargar los horarios de cada día y
bloquear fechas) y que la clienta, sin cuenta, vea solo los horarios que de verdad están libres según eso.
Todavía no se piden turnos: eso llega en el hito 1.4, que además descontará los turnos ya tomados.

## Reglas

| N.º | Regla |
| --- | --- |
| A1 | Cada profesional ve y modifica solo los horarios y bloqueos de su negocio (seguridad por filas). |
| A2 | `anon` no tiene permisos sobre ninguna tabla. Solo puede ejecutar `pagina_publica` y `horarios_disponibles`. |
| A3 | Un horario de atención es de un día de la semana (1 = lunes a 7 = domingo), de 00:00 a 24:00, de a 15 minutos, con el fin posterior al inicio. Hasta 5 por día. No se superponen, pero pueden quedar pegados (9 a 12 y 12 a 15). Se agregan y se quitan; no se editan. |
| A4 | La agenda empieza **pausada**. Para habilitarla hace falta al menos un horario. Con la agenda habilitada no se puede quitar el último horario. Solo `habilitar_agenda` y `pausar_agenda` cambian el estado. |
| A5 | Un bloqueo va de una fecha y hora a otra fecha y hora (de a 15 minutos, o todo el día), con motivo opcional de hasta 100 caracteres. No puede haber terminado ya, ni durar más de 366 días. Hasta 200 por negocio. Se crea con `crear_bloqueo` y se quita cuando quiera. |
| A6 | Los horarios y los bloqueos se interpretan en la hora del negocio (por defecto Buenos Aires). Los bloqueos se guardan como instantes en UTC. |
| A7 | `horarios_disponibles` ofrece solo horas de inicio donde entra el servicio completo dentro de un horario de atención y sin pisar un bloqueo. Un horario que termina justo cuando empieza un bloqueo (o al revés) sí se ofrece. |
| A8 | No se ofrece ningún horario que ya pasó. |
| A9 | Se puede consultar desde hoy hasta 60 días adelante, y solo para un servicio activo de un negocio publicado con la agenda habilitada. Si algo de eso falla, la lista viene vacía. |
| A10 | La página pública informa si la agenda está habilitada. Si está pausada, la clienta ve "Por ahora no recibe turnos por acá". |

## Qué se entrega

- Solapa **Agenda** en el panel: estado con botón Habilitar / Pausar, los siete días con sus horarios (agregar y quitar) y los bloqueos.
- Bloqueos con fechas y horas, o "todo el día", para vacaciones, trámites y descansos.
- En la página pública: "Horarios disponibles", donde la clienta elige servicio y día y ve las horas libres (solo mira).
- Mensajes claros para cada regla.

## Fuera de este hito (a propósito)

Pedir el turno y descontar los ya tomados (hito 1.4). Copiar un horario a otros días, feriados automáticos y
horarios distintos por servicio no están en el plan; si se quieren, se discuten antes.

## Puerta de calidad

| Prueba | Cómo se verifica | Estado |
| --- | --- | --- |
| Reglas A1 a A10 en la base | 99 comprobaciones nuevas, más las 128 de los hitos anteriores (`supabase/tests/run_local.sh`) | Pasan |
| Aplicación: tipos, linter, pruebas y build | `npm run typecheck && npm run lint && npm test && npm run build` | Pasan |
| Flujo en el navegador (29 pasos) | Prueba con servidor simulado, con una clienta sin sesión en otra ventana | Pasa |
| Funciona desplegado de verdad | Lista de verificación del README, con Vercel y Supabase reales | **Pendiente: la hace la profesional** |
| Aprobación | Mensaje de la profesional en el chat | **Pendiente** |

No se empieza el hito 1.4 (pedido de turnos) hasta que las dos últimas filas estén aprobadas.
