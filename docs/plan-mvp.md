# TusUñas - Plan de alcance en 3 MVP

29/12/2026 · Versión 1, aprobada por la profesional el 29/12/2026

## 1. Cómo vamos a trabajar

- El producto se entrega en **3 MVP**. Cada uno sirve por sí solo y se usa de verdad.
- **No se empieza un MVP hasta que el anterior esté funcionando, probado y aprobado por vos.** Esa es la regla principal.
- Dentro de cada MVP hay **hitos** chicos (1.1, 1.2…). Cada hito termina con la misma puerta de calidad.
- Se reescribe el código desde cero con esta estructura. Se conservan la marca TusUñas, el diseño de la demo y las reglas ya definidas (sección 6). El código de las etapas 1 y 2 queda como referencia, sin usarse como base.

### Puerta de calidad de cada hito

Un hito está terminado solo cuando se cumplen las cuatro:

1. **Pruebas automáticas** pasan: reglas de la base de datos (seguridad entre negocios incluida) y pruebas de la aplicación.
2. **Funciona desplegado de verdad**, en Vercel y en un proyecto real de Supabase, no solo en la computadora.
3. **Lista de verificación manual** hecha por vos en el sitio real, punto por punto.
4. **Aprobación tuya** por escrito en el chat. Sin ese visto bueno no se avanza.

Si algo falla en la puerta, se corrige antes de seguir. Nada de pasar al siguiente hito con pendientes.

## 2. MVP 1 - Agenda y turnos

**Meta:** una manicurista maneja su agenda, decide qué turnos acepta, conoce a sus clientas y publica lo que ofrece. Cualquier profesional puede registrarse.

### Entregables

| N.º | Entregable | Qué puede hacer la profesional |
| --- | --- | --- |
| E1 | Registro e ingreso | Crear su cuenta y su negocio, e ingresar con un código por email |
| E2 | Servicios | Agregar un servicio, quitar el que deja de hacer y restaurarlo. Cada uno con duración y precio |
| E3 | Página pública | Publicar su página para que las clientas vean qué servicios ofrece, cuánto duran y cuánto cuestan |
| E4 | Agenda | Habilitar o pausar su agenda, definir los rangos de atención de cada día y cargar bloqueos (vacaciones, trámites, descansos) |
| E5 | Pedido de turno | La clienta elige servicio, día y horario libre y deja nombre y teléfono |
| E6 | Aceptar o rechazar | La profesional ve cada pedido y lo acepta o lo rechaza. El pedido no respondido vence solo |
| E7 | Datos de clientas | Ver y buscar a sus clientas con nombre, teléfono e historial de turnos, y abrir WhatsApp con un toque para comunicarse |

WhatsApp en este MVP es solo un enlace que abre el chat. No hay mensajes automáticos.

### Hitos

| Hito | Contenido | Puerta de salida especial |
| --- | --- | --- |
| 1.1 | Cimientos: proyecto nuevo, registro e ingreso, creación del negocio, aislamiento entre negocios, despliegue real | **El código por email llega y entrás a la app desplegada** |
| 1.2 | Servicios y página pública (E2, E3) | Una persona sin cuenta ve la página publicada |
| 1.3 | Agenda: habilitar o pausar, rangos y bloqueos (E4) | Los horarios que ve la clienta respetan rangos y bloqueos |
| 1.4 | Pedidos de turno y aceptar o rechazar (E5, E6) | Dos clientas no pueden tomar el mismo horario |
| 1.5 | Adicionales con precio y tiempo extra, y carga rápida de lunes a viernes en la agenda (agregado el 29/12/2026 a pedido de la profesional) | Los horarios ofrecidos respetan la duración total con adicionales |
| 1.6 | La clienta ve y guarda su turno, y puede comentar qué quiere hacerse (agregado el 29/12/2026 a pedido de la profesional): enlace privado por turno con su estado, botón "Agregar a Google Calendar" (y archivo de calendario para otras apps), lista de sus turnos en su celular, y un comentario opcional por turno que ve la profesional en Turnos y en el calendario | Quien tiene el enlace ve solo ese turno; nadie más ve turnos ajenos; el comentario llega a la profesional |
| 1.7 | Clientas y contacto (E7) | Cada profesional ve solo sus clientas |
| 1.8 | Prueba real con una manicurista usando la app una semana | Sin errores graves abiertos |

### Fuera del MVP 1

Stock, ingresos y gastos, estadísticas, mensajes automáticos de WhatsApp, cobros en línea y cuentas para las clientas.

## 3. MVP 2 - Stock, insumos, ingresos y gastos

**Meta:** la manicurista sabe qué insumos tiene, cuáles necesita para cada servicio y cuánto gana y gasta.

| N.º | Entregable | Qué puede hacer la profesional |
| --- | --- | --- |
| E8 | Stock de insumos | Cargar insumos con cantidad, unidad, costo y mínimo. Recibir aviso de stock bajo |
| E9 | Insumos por servicio | Indicar qué insumos y cuánto gasta cada servicio. Al finalizar un turno, el stock se descuenta solo |
| E10 | Compras y ajustes | Registrar compras y correcciones de stock, con historial de movimientos |
| E11 | Ingresos | Los turnos finalizados suman ingresos. También puede cargar otros ingresos a mano |
| E12 | Gastos | Cargar gastos con categoría y fecha |
| E13 | Balance | Ver ingresos, gastos y resultado de un período |

Hitos: 2.1 stock e insumos, 2.2 insumos por servicio y descuento automático, 2.3 ingresos y gastos, 2.4 balance y prueba real. Cada uno con la misma puerta de calidad.

## 4. MVP 3 - Rentabilidad, estadísticas y WhatsApp

**Meta:** entender el negocio con números y atender turnos por WhatsApp.

| N.º | Entregable | Qué puede hacer la profesional |
| --- | --- | --- |
| E14 | Rentabilidad | Ver cuánto deja cada servicio: precio menos costo de insumos |
| E15 | Estadísticas | Ver semanal, mensual y anual: turnos, ingresos, ticket promedio, cancelaciones y ausencias, servicios más pedidos |
| E16 | WhatsApp: avisos | Mensajes automáticos de solicitud recibida, turno confirmado, recordatorio y cancelación |
| E17 | WhatsApp: toma y control de turnos | Pedir, confirmar o cancelar turnos conversando por WhatsApp |

Hitos: 3.1 rentabilidad y estadísticas (no depende de ningún servicio externo), 3.2 avisos por WhatsApp, 3.3 toma de turnos por WhatsApp.

El hito 3.1 va primero a propósito: da valor sin costos de terceros. WhatsApp se decide cuando lleguemos, por su costo (ver sección 5).

## 5. Riesgos y costos que hay que decidir

| Tema | Situación | Cómo lo tratamos |
| --- | --- | --- |
| Código por email | El correo gratis de Supabase solo envía a miembros de tu organización. Para que **cualquier profesional se registre** hace falta un **correo propio (SMTP). Un Gmail personal lo permite sin costo y sin dominio, con un tope de unos 500 envíos por día y el riesgo de que Google lo limite** | Es la puerta del hito 1.1: sin correo funcionando no seguimos. Se prueba solo con emails propios; el Gmail personal se configura antes de abrir el registro |
| Hosting | Vercel Hobby es gratis pero solo para uso no comercial | Sirve para probar. Antes de cobrar a clientas hay que pasar a otro plan o a Cloudflare Pages |
| WhatsApp automático | Meta cobra por mensaje enviado, también los de autenticación y de servicio | Queda para el MVP 3. Se decide con números reales de uso |
| Plan gratis de Supabase | Tiene límites de uso y pausa proyectos inactivos | Alcanza para probar. Se revisa antes del lanzamiento |
| Abuso en el pedido de turno | Cualquiera puede pedir turnos sin cuenta | Captcha gratuito y límites por teléfono y por IP, desde el hito 1.4 |

## 6. Reglas que se conservan

- Cada negocio ve **solo** sus datos. Toda tabla lleva `negocio_id` y seguridad por filas.
- Los turnos empiezan cada 15 minutos. La duración incluye un tiempo extra de preparación que bloquea la agenda.
- Un pedido pendiente **bloquea el horario** y vence a las 12 horas o a la hora del turno, lo que ocurra primero.
- Estados del turno: Pendiente, Confirmada, Rechazada, Vencida, Cancelada, Finalizada y Ausente.
- Los servicios no se borran: se desactivan y se pueden restaurar.
- Las fechas se guardan en UTC y se muestran en la zona horaria del negocio.
- Teléfonos normalizados al formato internacional.
- La clave `service_role` nunca va en la aplicación.
- No se agregan funciones fuera del alcance aprobado sin discutirlo antes.

## 7. Decisiones pendientes

| N.º | Pregunta | Propuesta |
| --- | --- | --- |
| P1 | ¿Cómo resolvemos el correo del hito 1.1? | Decidido: en el hito 1.1 se prueba solo con emails propios. Más adelante el envío sale desde un correo personal de Gmail, sin dominio propio ni nada institucional |
| P2 | ¿La clienta pide turno sin cuenta, solo con nombre y teléfono? | Decidido: las clientas nunca tienen cuenta. Piden turno sin cuenta, solo con nombre y teléfono, con captcha y límites |
| P3 | ¿El precio se paga en el turno? | Decidido: se paga en el turno. El precio se muestra como informativo y no hay cobro en línea en ningún MVP |
| P4 | ¿Dónde vive el código nuevo? | Decidido: en este mismo repositorio. Lo anterior queda en la rama prototipo-etapas-1-2 y el código nuevo es la versión principal |

## 8. Estado

- Plan aprobado el 29/12/2026. Decisiones P1 a P4 tomadas
- Hito 1.1 aprobado el 29/12/2026. Hito 1.2 aprobado el 29/12/2026. Hito 1.3 aprobado el 29/12/2026. Hito 1.4 aprobado el 29/12/2026. Hito 1.5 construido y en prueba (adicionales y carga rápida de la semana): no se pasa al 1.6 hasta su aprobación escrita. Hito 1.6 definido (enlace privado del turno + Google Calendar + comentario), sin construir; clientas pasa a 1.7 y la prueba real a 1.8.
