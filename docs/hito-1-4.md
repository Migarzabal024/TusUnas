# Hito 1.4 — Pedidos de turno y aceptar/rechazar

Estado: **hito terminado**. Aprobado por la profesional el 29/12/2026.

## Reglas (T1 a T14)

| # | Regla |
| --- | --- |
| T1 | Los turnos solo se crean y cambian mediante funciones. Nadie escribe la tabla directamente. La profesional no ve la sesión de origen ni la huella de red de la clienta. |
| T2 | Pedir turno exige una sesión (anónima o no) y no una clave pública suelta. Una sesión anónima no puede crear negocios ni administrar nada. |
| T3 | Dos clientas no pueden tomar el mismo horario: lo garantizan `pedir_turno` y un seguro en la base. Un turno que empieza justo cuando termina otro es válido. |
| T4 | Un pedido pendiente ocupa el horario y vence solo a las 12 horas o al llegar la hora del turno (lo que ocurra antes); al vencer el horario se libera. |
| T5 | Solo se puede pedir un horario que esté entre los libres (agenda habilitada, página publicada, servicio activo, sin bloqueos). |
| T6 | El turno guarda copia del nombre, la duración y el precio del servicio: si después se cambian, el turno no cambia. |
| T7 | Nombre de 2 a 80 caracteres; teléfono normalizado (celular argentino con 549…), 10 a 15 dígitos. |
| T8 | Solo se acepta o rechaza un pedido pendiente y no vencido. |
| T9 | Fecha y hora se interpretan en la hora del negocio y se guardan en UTC. |
| T10 | Límites: un teléfono, máximo 2 turnos activos por negocio; una sesión, 3 pendientes y 10 por día; una red, 5 pendientes y 10 por hora; un negocio, 30 pendientes. |
| T11 | Aislamiento: cada profesional ve y responde solo los turnos de su negocio. |
| T12 | Pausar la agenda, despublicar la página o bloquear el horario impide nuevos pedidos. |

## Qué se entrega

- En la página pública: tocar una hora abre un formulario (nombre y teléfono, sin cuenta) y confirma "¡Pedido enviado!".
- Solapa **Turnos** en el panel: pedidos para responder (Aceptar / Rechazar con confirmación), próximos turnos y anteriores.
- Aviso en **Inicio** con la cantidad de pedidos esperando.
- **Calendario semanal** en la solapa Agenda (pedido del usuario durante la prueba): grilla de lunes a domingo, de a 15 minutos.
  Se marcan los horarios de atención arrastrando con el mouse o tocando con el dedo; se ven los turnos aceptados, los pedidos
  pendientes (borde punteado) y los bloqueos (rayados), y se puede aceptar, rechazar o quitar desde ahí. Es una vista y edición
  de lo mismo que ya existía: no cambia la base ni las reglas A1 a A10. La lista por días queda como alternativa plegada.

## Decisión de diseño

La clienta no tiene cuenta, pero para que el captcha y los límites se hagan en el servidor, la aplicación abre una **sesión anónima de Supabase**
(sin datos personales) solo para enviar el pedido y la cierra enseguida. Requiere activar *Allow anonymous sign-ins* en Supabase.

## Fuera de este hito (a propósito)

Cancelar, marcar finalizado o ausente, botón de WhatsApp, editar un turno, cancelación por la clienta, y que un bloqueo nuevo cancele turnos ya
tomados. Se proponen para el hito 1.6 (clientas y contacto) y se discuten antes.

## Puerta de calidad

| Prueba | Cómo se verifica | Estado |
| --- | --- | --- |
| Reglas T1 a T12 en la base | 117 comprobaciones nuevas (344 en total, `supabase/tests/run_local.sh`) y 4 pruebas con fallas inyectadas, todas detectadas | Pasan |
| Aplicación: tipos, linter, pruebas y build | 112 pruebas | Pasan |
| Flujo en el navegador (22 pasos del pedido de turnos + 20 del calendario) | Servidor simulado, clientas en ventanas separadas, mouse y toque | Pasa |
| Funciona desplegado de verdad | Lista de verificación del README | Pasó el 29/12/2026 (probado por la profesional y una clienta) |
| Aprobación | Respuesta escrita de la profesional | **Aprobado el 29/12/2026** |
