# Hito 1.5 — Adicionales y carga rápida de la semana

Estado: **construido, en prueba del usuario** (no se pasa al 1.6 hasta su aprobación escrita).
Pedido por la profesional el 29/12/2026, durante la prueba del 1.4.

## Reglas (D1 a D10)

| # | Regla |
| --- | --- |
| D1 | Cada profesional ve y administra solo los adicionales de su negocio (RLS). La clienta y las sesiones anónimas no leen la tabla: solo reciben los activos por la página pública. |
| D2 | Un adicional tiene nombre (2 a 80 caracteres), monto extra (0 a 99.999.999) y tiempo extra (0 a 4 horas, de a 15 minutos). Tiene que sumar algo: monto, tiempo o ambos. |
| D3 | Los adicionales no se borran, se quitan (desactivan) y se pueden restaurar. No puede haber dos activos con el mismo nombre (sin importar mayúsculas); uno quitado libera su nombre. |
| D4 | Máximo 50 adicionales por negocio. |
| D5 | La página pública muestra solo los adicionales activos, con nombre, monto y tiempo. |
| D6 | Un turno guarda una copia de los adicionales elegidos (nombre, monto, tiempo). `duracion_min` y `precio` del turno son los **totales** (servicio + adicionales). Editar o quitar un adicional después no cambia los turnos ya pedidos. |
| D7 | Los horarios libres usan la duración total: un adicional de 30 minutos sobre un servicio de 60 busca lugar para 90. Un adicional inexistente, quitado o de otro negocio no ofrece ningún horario, ni uno que pase de 8 horas en total. El turno ocupa su duración total (otra clienta no puede pedir encima). |
| D8 | Al pedir un turno se eligen hasta 10 adicionales, sin repetir (uno repetido cuenta una vez). Todos tienen que estar activos y ser del negocio; el horario tiene que estar libre para la duración total. |
| D9 | Carga rápida: se eligen días y un horario (por defecto lunes a viernes, 00:00 a 24:00) y se carga igual en todos. Para sacar un día o un rato se usan los bloqueos. |
| D10 | La carga rápida es todo o nada: si en algún día se superpone con un horario existente o ya hay 5, no se carga ninguno. Una agenda habilitada sigue sin poder quedarse sin horarios. |

## Qué se entrega

- **Servicios → Adicionales:** alta, edición, quitar y restaurar, con monto y tiempo extra.
- **Página de la clienta:** "Adicionales (opcional)" con casillas; al tildar se ve el total de precio y duración, y los horarios se recalculan.
- **Turnos y calendario:** cada turno muestra servicio + adicionales, duración y precio total.
- **Agenda → Carga rápida de la semana:** días y horario, un solo clic.
- **Calendario:** al tocar o arrastrar sobre un horario de atención se puede elegir "No atender (bloquear)" solo ese día, con "Todo el día" y motivo. Los horarios de atención ahora son un fondo: se puede arrastrar encima; la etiqueta de arriba abre el detalle para quitarlo.

## Decisiones

- Los adicionales valen para **cualquier servicio** del negocio (una lista única). Si más adelante hace falta que algunos apliquen solo a ciertos servicios, se agrega y se discute antes.
- El precio de un adicional puede ser 0 si suma tiempo (por ejemplo "Largo extra").
- Un turno no puede durar más de 8 horas en total.

## Fuera de este hito (a propósito)

Adicionales limitados a ciertos servicios, cantidades (por ejemplo "3 uñas decoradas"), descuentos, cobros en línea y cambiar los adicionales de un turno ya pedido.

## Puerta de calidad

| Prueba | Cómo se verifica | Estado |
| --- | --- | --- |
| Reglas D1 a D10 en la base | 75 comprobaciones nuevas (419 en total, `supabase/tests/run_local.sh`) y 5 pruebas con fallas inyectadas, todas detectadas | Pasan |
| Aplicación: tipos, linter, pruebas y build | 129 pruebas | Pasan |
| Flujo en el navegador | 31 pasos del hito 1.5 y las pruebas de los hitos 1.3 y 1.4, con servidor simulado | Pasan |
| Funciona desplegado de verdad | Lista de verificación del README | Pendiente (usuario) |
| Aprobación | Mensaje escrito de la profesional | Pendiente |
