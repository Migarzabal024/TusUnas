# Documento técnico MVP 1 - TusUñas, plataforma de turnos

Dec 17, 2026

Actualizado el 19/12/2026: nombre TusUñas, cuenta de la clienta, paneles nuevos y capturas de la demo (sección 9).

## 1. Objetivo, alcance y principios

El MVP 1 entrega el núcleo confiable de la plataforma: un profesional publica su página, recibe reservas sin superposiciones y gestiona su agenda y sus clientes. La clienta ve servicios, precios y horarios sin cuenta, y pide turno con una cuenta verificada con su número de WhatsApp (decisiones D10 y D11). WhatsApp para avisos, ingresos y gastos y estadísticas pasan al MVP 2. El control de stock es una propuesta nueva que no figura en el documento maestro (D12).

| Etapa | Incluye | Referencia en el documento maestro |
| --- | --- | --- |
| MVP 1 | Acceso por código de email, configuración inicial, página pública, servicios, horarios y excepciones, disponibilidad, reserva automática o con aprobación, vencimiento, agenda diaria y semanal, reservas manuales, clientes, cuenta de la clienta y Mis turnos, cancelación por enlace, ausencias, bloqueos, pausa, emails al profesional, atención a domicilio con traslados | Secciones 3 a 14, 16 y 19 |
| MVP 2 | WhatsApp Business (avisos y mensajes automáticos), ingresos y gastos, estadísticas. Propuesta aún sin decidir: stock e insumos (D12) | Secciones 15, 17 y 18 |

### Principios de fiabilidad

1. Las reglas críticas se validan en la base de datos y no solo en la interfaz (regla 14 del documento maestro).
2. La disponibilidad se calcula en un único lugar, una función SQL. El panel, la página pública, las reservas manuales y las aprobaciones usan esa misma función.
3. Ninguna superposición es posible aunque dos personas reserven al mismo tiempo: bloqueo por negocio más restricción de exclusión en la tabla (sección 6).
4. El aislamiento entre negocios se prueba con pruebas automáticas y no se da por supuesto (sección 3).
5. Cada cambio de estado de una reserva queda registrado y no se puede borrar.
6. Las duraciones y precios se copian a la reserva en el momento de crearla (regla 4).
7. Ningún secreto vive en el repositorio ni en el navegador.

## 2. Stack tecnológico

Se mantiene Supabase como base y backend, porque cubre acceso por código de email, aislamiento por filas (RLS), restricciones de exclusión, funciones transaccionales y tareas programadas. Lo que se decide aparte es el framework del frontend.

| Capa | Elección propuesta | Motivo |
| --- | --- | --- |
| Base de datos | Supabase (Postgres) | Restricción `EXCLUDE` con rangos de tiempo, RLS, funciones SQL transaccionales |
| Acceso profesional | Supabase Auth con código de email (OTP) | Cumple la sección 4 del documento maestro sin contraseñas |
| Acceso clienta | Cuenta con número de WhatsApp y código de verificación (ver D10) | Ver servicios, precios y horarios no pide cuenta; pedir turno sí (D11) |
| Lógica crítica | Funciones SQL (RPC) | Una sola fuente de verdad, atómicas, probables con pgTAP |
| Código de servidor | Supabase Edge Functions | Verificación de captcha, límites de uso, envío de emails |
| Tareas programadas | `pg_cron` | Vencimiento de solicitudes aunque nadie esté conectado |
| Frontend | React con TypeScript, Vite y Tailwind, alojado en Cloudflare Pages (ver D1) | Hosting gratuito; una función de Cloudflare agrega la vista previa al compartir el enlace por WhatsApp o Instagram |
| PWA | Manifest y service worker sobre el mismo proyecto | Panel responsive e instalable |
| Email | Resend por SMTP, plan gratuito (ver D2) | El plan gratuito permite 100 emails por día y 3.000 por mes; los códigos de ingreso también cuentan |
| WhatsApp | WhatsApp Business Platform, API oficial de Meta (MVP 2) | Avisos y códigos de verificación. Se paga por mensaje entregado: no es gratuito (ver costos y D10) |
| Captcha | Cloudflare Turnstile (a confirmar, ver D3) | Protege el acceso y la reserva pública |
| Pruebas | pgTAP, Vitest, Playwright | Base de datos, lógica y recorrido completo |
| Entornos | Local, staging y producción, proyectos de Supabase separados | Migraciones probadas antes de llegar a producción |

El panel anterior (Vite) no se reutiliza como base. Su diseño visual sí puede servir de referencia, pero el modelo de datos y las reglas son nuevos.

### Costos: qué es gratis y qué límites tiene

Todo el MVP 1 puede construirse y probarse a costo cero. Hay límites que importan antes de abrir el producto a clientas reales.

| Servicio | Plan gratuito | Límite que importa | Qué hacemos |
| --- | --- | --- | --- |
| Supabase | 2 proyectos, 500 MB de base, 50.000 usuarios activos por mes, SMTP propio | Pausa el proyecto tras una semana sin actividad; no incluye copias automáticas ni restauración a un punto en el tiempo | Desarrollo y piloto en el plan gratuito, con volcado diario fuera de Supabase. Pasar al plan Pro (desde 25 USD por mes) antes de cobrar o de tener negocios con clientas reales |
| Cloudflare Pages | Estáticos ilimitados, 500 compilaciones por mes, funciones con 100.000 invocaciones por día | Revisar sus términos antes de cobrar | Aloja el frontend y la vista previa de enlaces |
| Resend | 100 emails por día y 3.000 por mes, 1 dominio | Al llegar al tope el envío se pausa | Controlar el consumo; los códigos de ingreso también cuentan |
| WhatsApp Business Platform | Sin cuota fija; se paga por mensaje entregado | Los mensajes de autenticación y de utilidad se cobran. Como referencia, la tarifa de un proveedor para Argentina desde octubre de 2026 indica unos 0,03 USD por mensaje de cada tipo | Decidir D10 y presupuestar antes de usar WhatsApp |
| Vercel Hobby | Gratis | Solo uso personal y no comercial | Descartado |
| Turnstile, GitHub y Actions | Gratis | Verificar los límites vigentes antes de lanzar | Captcha, código y pruebas automáticas |

A verificar antes de la etapa 5: que la extensión `pg_cron` esté disponible en el plan gratuito de Supabase. Si no lo estuviera, el vencimiento se ejecutaría desde una tarea programada de GitHub Actions o de Cloudflare, sin cambiar las reglas.

Fuentes consultadas el 17/12/2026: [precios de Supabase](https://supabase.com/pricing), [pausa de proyectos gratuitos](https://supabase.com/docs/guides/platform/free-project-pausing), [uso justo de Vercel](https://vercel.com/docs/v2/platform/fair-use-policy), [límites de Resend](https://resend.com/docs/knowledge-base/account-quotas-and-limits), [límites de Cloudflare Pages](https://developers.cloudflare.com/pages/platform/limits). Fuentes del 19/12/2026: documentación de precios de WhatsApp Business Platform de Meta (developers.facebook.com/documentation/business-messaging/whatsapp/pricing) y la tarifa por mercado que publica SleekFlow (help.sleekflow.io/en\_US/pricing).

## 3. Arquitectura y seguridad multi-negocio

El navegador nunca escribe directamente en las tablas de reservas. Todo cambio crítico pasa por funciones SQL que validan las reglas, y cada negocio queda aislado de los demás por RLS.

### Quién accede a qué

| Actor | Cómo entra | Qué puede hacer |
| --- | --- | --- |
| Profesional | Sesión de Supabase Auth, rol `authenticated` | Leer y modificar solo datos de sus negocios (RLS); acciones críticas por funciones RPC |
| Clienta | Sin cuenta para mirar (rol `anon`); con cuenta verificada para pedir turno | Sin cuenta: ver página, servicios, precios y disponibilidad mediante funciones públicas acotadas. Con cuenta: pedir turno, ver Mis turnos y cancelar dentro del plazo. El enlace secreto sigue sirviendo para ver o cancelar una reserva |
| Reserva pública | Edge Function con captcha y límites | Crea la reserva con clave de servicio; la función SQL no es ejecutable por `anon` |
| Tareas del sistema | `pg_cron` y Edge Functions | Vencer solicitudes y enviar emails |

### Reglas de aislamiento

1. Todas las tablas de negocio tienen `negocio_id`.
2. La tabla `miembros_negocio` une usuario y negocio. En el MVP 1 hay un solo miembro con rol administrador, pero el modelo ya admite varios.
3. Las políticas RLS usan una función `es_miembro(negocio_id)` y se aplican a las cuatro operaciones (lectura, alta, modificación y baja).
4. Las claves foráneas incluyen el negocio (`negocio_id, cliente_id`), de modo que una reserva no puede apuntar a un cliente de otro negocio aunque se intente.
5. Las vistas se crean con `security_invoker = true`, para que respeten la RLS del usuario que consulta.
6. El rol `anon` no tiene permisos sobre ninguna tabla. La página pública se sirve con una función que devuelve solo campos públicos de negocios publicados.
7. La clave de servicio (`service_role`) solo existe en el servidor, nunca en el navegador ni en el repositorio.
8. Cada política tiene una prueba pgTAP que demuestra que el usuario A no ve ni modifica nada del negocio B.

## 4. Modelo de datos

Identificadores `uuid`, fechas en `timestamptz` (UTC), nombres de tablas en español y `snake_case`. Todo cambio de estructura se hace con migraciones versionadas en el repositorio.

| Tabla | Campos clave | Reglas |
| --- | --- | --- |
| `negocios` | `slug` único, nombre, descripción, contacto, `zona_horaria` (IANA), `estado_publicacion` (borrador o publicada), `estado_operativo` (activo o pausado), `modo_reserva` (automática o aprobación), anticipación mínima, días máximos hacia adelante, límite de cancelación en horas, modalidades, traslados por defecto, período sin reservas (desde y hasta), paso de configuración | Publicar exige datos mínimos completos |
| `miembros_negocio` | `negocio_id`, `user_id`, rol | Base de la RLS |
| `servicios` | `negocio_id`, nombre, descripción, `duracion_min`, `tiempo_adicional_min`, precio, activo | Se desactivan, nunca se borran con historial |
| `horarios_semanales` | `negocio_id`, día de la semana, hora de inicio y fin | Varios intervalos por día; un descanso es el hueco entre dos intervalos; sin superposición (`EXCLUDE`) |
| `excepciones_horario` | `negocio_id`, fecha, tipo (cerrado u horario especial), hora de inicio y fin, motivo | Reemplaza al horario semanal ese día |
| `bloqueos_agenda` | `negocio_id`, rango de tiempo, motivo | Bloqueo puntual; no puede superponerse con reservas que ocupan |
| `clientes` | `negocio_id`, nombre, apellido, `telefono_normalizado` (E.164), teléfono original, email, observaciones privadas, cuenta\_cliente\_id (opcional) | Único por `(negocio_id, telefono_normalizado)`; primera y última visita y cantidad de turnos se calculan, no se guardan |
| cuentas\_cliente | id, usuario de Auth, telefono\_normalizado (E.164, único), nombre, verificado\_en, consentimiento\_en | Cuenta de la clienta a nivel plataforma: no pertenece a un negocio ni lleva negocio\_id. Cada negocio la vincula a su propia ficha en clientes |
| `reservas` | `negocio_id`, `cliente_id`, estado, origen (pública o manual), modalidad, dirección, inicio y fin del servicio, `bloque` (rango completo con adicional y traslados), traslados, `duracion_total` y `precio_total` copiados, `expira_en`, `token_hash`, `clave_idempotencia` | `EXCLUDE` sobre `(negocio_id, bloque)` para estados que ocupan |
| `reserva_servicios` | `reserva_id`, `servicio_id`, nombre, duración, adicional y precio copiados, orden | Conserva el historial aunque el servicio cambie |
| `reserva_eventos` | `reserva_id`, `negocio_id`, tipo (estado o modificación), estado anterior y nuevo, actor (profesional, clienta o sistema), motivo, fecha | Solo inserción; sin modificar ni borrar |
| `emails_pendientes` | `negocio_id`, tipo, destino, contenido, estado, intentos, `clave_unica` | Bandeja de salida con reintentos y sin duplicados |
| `intentos_reserva_publica` | `negocio_id`, huella de IP, huella de teléfono, fecha | Base para los límites contra abuso |
| productos\_stock (propuesta) | negocio\_id, nombre, categoría (productos, insumos o herramientas), cantidad, aviso\_desde | No figura en el documento maestro (D12). La alerta de stock bajo se calcula, no se guarda |
| movimientos\_financieros (MVP 2) | negocio\_id, fecha, tipo (ingreso o gasto), concepto, monto | Los ingresos por turnos finalizados se calculan desde reservas; aquí solo van los movimientos cargados a mano |
| config\_whatsapp y mensajes\_whatsapp (MVP 2) | negocio\_id, número, reglas activas, plantillas; registro con destino, tipo, texto, estado y fecha | Bandeja de salida con reintentos y sin duplicados, como emails\_pendientes |

El acceso del profesional lo resuelve Supabase Auth, por lo que no hace falta una tabla propia de códigos.

## 5. Estados de la reserva

Una reserva solo cambia de estado mediante la función SQL `cambiar_estado_reserva`, que valida quién la pide y en qué momento. Nadie escribe el estado directamente.

*Diagram: Rechazada, vencida y cancelada liberan el horario (estados de la reserva · 7 estados, 6 transiciones principales)*

- **Entrada.** Reserva pública en modo automático: confirmada. Reserva pública con aprobación: pendiente. Reserva manual: confirmada.
- **Pendiente.** El profesional la aprueba (si no venció) o la rechaza. La clienta o el profesional también pueden cancelarla. Vence sola en `expira_en`.
- **Confirmada.** La clienta puede cancelar hasta el límite de horas del negocio; el profesional, siempre. Desde la hora de inicio se puede marcar como finalizada o ausente.
- **Rechazada, vencida y cancelada** no cambian más. Finalizada y ausente pueden corregirse entre sí (decisión D7).
- **Modificar** una reserva confirmada ejecuta una función que vuelve a validar la disponibilidad. El estado no cambia, pero queda un evento de modificación.
- Cada cambio guarda un evento en `reserva_eventos` con actor, motivo y fecha.

## 6. Disponibilidad, concurrencia y vencimiento

La disponibilidad la calcula una sola función SQL, `calcular_disponibilidad(negocio, desde, hasta, servicios, modalidad)`. La creación de reservas usa la misma validación interna, de modo que lo que la página ofrece es exactamente lo que la base acepta.

### Cálculo

1. **Bloque necesario** = suma de duración y tiempo adicional de cada servicio elegido. En domicilio se suman además los traslados de ida y de regreso.
2. **Ventanas abiertas de cada día**: horarios semanales del negocio, reemplazados por las excepciones de esa fecha, siempre en la zona horaria del negocio.
3. **Se restan** las reservas que ocupan, las solicitudes pendientes que no vencieron y los bloqueos puntuales.
4. **Candidatos**: inicios alineados a los minutos 00, 15, 30 y 45 de la hora local.
5. **Filtros finales**: anticipación mínima, máximo de días hacia adelante, negocio publicado y activo, y fuera del período sin reservas.

Solo se ofrece un inicio si el bloque completo cabe sin superponerse con nada (regla 1 del documento maestro).

### Concurrencia

- Toda función que escribe en la agenda toma primero un bloqueo de transacción por negocio (`pg_advisory_xact_lock`). Dos reservas simultáneas del mismo negocio se procesan una detrás de otra.
- La restricción `EXCLUDE` sobre `(negocio_id, bloque)` queda como última defensa: si algo fallara en la lógica, la base igual rechaza la superposición.
- Cada creación lleva una `clave_idempotencia`: un doble clic o un reintento devuelve la misma reserva y no crea otra.
- Los estados que ocupan agenda son pendiente, confirmada, finalizada y ausente. Rechazada, vencida y cancelada liberan el horario.

### Vencimiento

- Al quedar pendiente, `expira_en = el menor entre (creación + 12 horas) y el inicio del turno`.
- `pg_cron` ejecuta `vencer_solicitudes()` cada minuto, con o sin profesional conectado.
- Antes de cualquier cálculo o alta en un negocio, esa función se ejecuta para ese negocio dentro del bloqueo. Así, un retraso de la tarea programada no deja horarios ocupados por solicitudes ya vencidas.
- Al vencer, la solicitud pasa a vencida, libera el horario, conserva su historial y genera el aviso por email al profesional.

### Casos de prueba mínimos del motor

| Caso | Resultado esperado |
| --- | --- |
| Servicio de 90 min con 15 min adicionales | Bloque de 105 min |
| Domicilio: 30 de ida, 90 de servicio, 30 de regreso | Bloque de 150 min |
| Solicitud pendiente sin vencer | El horario no se ofrece |
| Solicitud vencida | El horario vuelve a ofrecerse |
| Dos reservas simultáneas para el mismo horario | Una se acepta y la otra se rechaza |
| Reintento con la misma clave de idempotencia | Devuelve la reserva original |
| Día con excepción de cierre | Sin horarios |
| Dentro de la anticipación mínima | Sin horarios |
| Servicio que no entra antes del fin de la jornada | No se ofrece |

## 7. Acceso, reserva pública y protección contra abuso

Como las solicitudes pendientes bloquean horarios, la reserva pública es el punto más expuesto del sistema y lleva defensas desde el inicio. Desde el 19/12 la clienta pide turno con una cuenta (D10 y D11): eso suma identidad, pero no reemplaza los límites de abajo.

### Acceso del profesional

- Ingreso y registro con código de 6 dígitos enviado por email, mediante Supabase Auth.
- Vencimiento del código corto (propuesta: 10 minutos), con límites de envío y de intentos configurados y verificados en el proyecto.
- Captcha en el formulario de ingreso.
- Envío por SMTP propio, no por el servicio integrado de pruebas.
- Cierre de sesión en todos los dispositivos disponible desde el panel.

### Cuenta de la clienta

- La clienta puede ver servicios, precios y horarios sin cuenta. Para pedir turno crea una cuenta o ingresa.
- Se identifica con su número de WhatsApp, sin contraseña. Un código de 6 dígitos llega por WhatsApp y vence en 10 minutos. El costo por mensaje está en D10.
- La cuenta vive a nivel plataforma (tabla cuentas\_cliente): la misma clienta usa su cuenta en cualquier negocio, y cada negocio ve solo su propia ficha en clientes.
- Mis turnos muestra solo los turnos de esa clienta en el negocio que está mirando. Ninguna política le da acceso a datos de otras clientas.
- Siguen los límites contra abuso: captcha, máximo de pendientes por teléfono y por IP, y límite de códigos enviados por número.
- Al crear la cuenta acepta los términos y la política de privacidad (D9).

### Flujo de reserva pública

1. La página del negocio se carga con una función que devuelve solo datos públicos de negocios publicados.
2. La clienta elige servicios, modalidad y un horario ofrecido por `calcular_disponibilidad`.
3. Si no tiene sesión, ingresa o crea su cuenta con su número de WhatsApp. Con sesión, confirma el turno con el nombre y el teléfono de su cuenta; en visitas a domicilio indica la dirección. El teléfono se normaliza a formato internacional (por defecto Argentina).
4. Una Edge Function valida el captcha, aplica los límites y llama a la función SQL que crea la reserva.
5. Según el modo del negocio, la reserva queda confirmada o pendiente.
6. La clienta recibe un enlace secreto de seguimiento en pantalla. Con él puede ver el estado y cancelar dentro del plazo.

### Límites contra abuso

| Control | Propuesta inicial |
| --- | --- |
| Solicitudes pendientes por teléfono y negocio | Máximo 2 |
| Solicitudes por IP | Máximo 5 por hora |
| Captcha | Obligatorio en la reserva pública |
| Campo trampa (honeypot) | Rechazo silencioso |
| Consulta de disponibilidad | Con caché corto y límite por IP |
| Verificación del teléfono de la clienta | Sí: código por WhatsApp al crear la cuenta y al ingresar. Tiene costo por mensaje (ver D10) |

Las IP y los teléfonos de control se guardan como huella (hash), no en texto claro.

### Enlace seguro de la clienta

- Token aleatorio de 32 bytes; en la base se guarda solo su hash.
- Permite ver el estado de la reserva y cancelarla si falta más que el límite configurado.
- Fuera de plazo muestra los datos de contacto del profesional.
- No expone datos de otras reservas ni de otros clientes.
- Resuelve el hueco del documento maestro: una clienta sin WhatsApp igual puede seguir y cancelar su reserva.

## 8. Fechas, calidad, etapas y decisiones pendientes

### Fechas y zonas horarias

- Todo se guarda en UTC (`timestamptz`). Cada negocio tiene su zona horaria IANA, por ejemplo `America/Argentina/Buenos_Aires`.
- Las conversiones se hacen en SQL con `AT TIME ZONE`. Nunca se usan desfasajes fijos como `-03:00` escritos a mano.
- La grilla de 15 minutos se alinea a la hora local del negocio.
- La interfaz muestra las horas con la zona del negocio, no la del dispositivo.

### Calidad

- **pgTAP**: aislamiento entre negocios, permisos del rol `anon`, estados y transiciones, motor de disponibilidad, vencimiento y concurrencia.
- **Vitest**: lógica del frontend, como normalización de teléfonos y formateo de fechas.
- **Playwright**: recorrido completo de la reserva pública, aprobación del profesional y cancelación por enlace.
- **Integración continua**: en cada cambio se arma una base vacía, se aplican todas las migraciones y se ejecutan las pruebas. Un cambio con pruebas rotas no se une.
- **Migraciones**: solo desde el repositorio, nunca editando a mano en el panel de Supabase.
- **Secretos**: variables de entorno del hosting, un `.env.example` sin valores y un escáner de secretos en la integración continua.
- **Copias de seguridad**: el plan gratuito de Supabase no incluye copias automáticas: volcado diario con GitHub Actions guardado fuera de Supabase y prueba de restauración antes de lanzar.

### Etapas del MVP 1

| Etapa | Objetivo | Se considera terminada cuando |
| --- | --- | --- |
| 0 | Aprobar este documento y cerrar las decisiones | Las decisiones D1 a D13 están resueltas |
| 1 | Base: proyecto, acceso por código, negocios, miembros y RLS | Las pruebas de aislamiento pasan y el ingreso funciona de punta a punta |
| 2 | Configuración inicial, servicios y publicación de la página | Un negocio nuevo completa el asistente y publica |
| 3 | Horarios, descansos, excepciones y bloqueos | Los intervalos no se superponen y las excepciones reemplazan al horario semanal |
| 4 | Motor de disponibilidad | Pasan todos los casos de la sección 6 |
| 5 | Reserva pública, pendientes, aprobación, rechazo y vencimiento | Dos reservas simultáneas nunca se superponen y las solicitudes vencen solas |
| 6 | Agenda diaria y semanal, reservas manuales y clientes | El profesional gestiona un día completo sin salir del panel |
| 7 | Cancelación por enlace, ausencias, finalización y pausa del negocio | Cada transición de estado deja su evento en el historial |
| 8 | Emails al profesional y endurecimiento final | Los emails no se duplican y se aprueba una revisión de seguridad |
| 9 | Cuenta de la clienta, Mis turnos y verificación del número | La clienta se registra, ingresa, pide y cancela turnos, y las pruebas demuestran que solo ve los suyos |

### Decisiones pendientes

| N.º | Decisión | Recomendación |
| --- | --- | --- |
| D1 | Framework del frontend | React con Vite en Cloudflare Pages, gratis. Next.js solo si se acepta alojarlo en Cloudflare con OpenNext |
| D2 | Proveedor de email | Resend, plan gratuito; definir antes de la etapa 1 |
| D3 | Captcha | Cloudflare Turnstile |
| D4 | Hosting del frontend | Cloudflare Pages. Vercel Hobby se descarta: sus términos limitan el plan gratuito a uso no comercial |
| D5 | Si el tiempo adicional y los traslados deben caber dentro del horario de atención | Solo el tramo de atención debe caber en el horario; el adicional y los traslados no pueden superponerse con otras reservas, pero pueden pasar el cierre |
| D6 | Si una reserva manual puede ignorar la anticipación mínima y el horario laboral | Nunca puede superponerse; lo demás se advierte y el profesional lo confirma |
| D7 | Si una reserva finalizada o ausente puede corregirse | Permitir corregir entre ambos estados, con registro en el historial |
| D8 | Textos neutros o con género (“clienta” o “cliente”) | Neutro en la interfaz, para admitir otros rubros |
| D9 | Consentimiento y tratamiento de datos de clientes, y eliminación de cuentas | Revisar la normativa argentina de protección de datos personales antes de lanzar |
| D10 | Cómo se verifica el número de la clienta | El código por WhatsApp (como muestra la demo) usa la API oficial y se cobra por mensaje. Opciones: pagarlo desde el MVP 1, usar código por email hasta el MVP 2, o no verificar el número en el MVP 1. Decidir con el costo a la vista |
| D11 | Si la cuenta de la clienta es obligatoria para pedir turno | Ver servicios, precios y horarios sin cuenta; exigir cuenta solo al pedir turno. El enlace secreto queda para ver o cancelar sin iniciar sesión. Cambia lo que dice el documento maestro: allí la clienta no tenía cuenta |
| D12 | Control de stock e insumos | No figura en el documento maestro. Decidir si entra y en qué MVP. Mientras no se decida, no se implementa |
| D13 | Qué pasa con el pago del turno | Los precios son informativos y el pago se hace en el turno, como supone la demo. Un cobro o una seña en línea no existe en el documento maestro |

## 9. Pantallas de la aplicación (demo)

Las capturas son de la demo interactiva de TusUñas del 19/12/2026 (https://claude.ai/artifact/4GLDXPUHinm8hkeUuj3zUb), con datos de ejemplo. Muestran lo acordado hasta ahora. No es la aplicación real: nada se guarda ni se envía. Cada pantalla indica la etapa del plan en la que se construye.

### Identidad visual

- Marca: el logo de la mano con el pincel dentro de un cuadrado con degradado, y el nombre TusUñas (Tus en oscuro, Uñas en fucsia).
- Colores: degradado de fucsia (#e5169f) a violeta (#5a1a9e), fondo lavanda claro (#f6ecfb), texto violeta casi negro (#1b0a2e) y barra superior oscura.
- Tipografía Poppins, botones y selectores en forma de píldora y tarjetas redondeadas.
- Estados: pendiente en ámbar, confirmada en rosa, finalizada en lavanda y alertas en rojo suave.

### 9.1 Reserva de la clienta (etapa 5)

La clienta ve cada servicio con su duración y precio, elige modalidad (local o domicilio), día y horario, y confirma. Antes de elegir el horario ve el detalle de precios, el total a abonar y el próximo horario libre. Los horarios salen cada 15 minutos y solo si entra el bloque completo.

Figura 1. Servicios y precio, día y horario con total, confirmación y solicitud enviada.

![Reserva de la clienta: servicios, horario, confirmación y solicitud enviada](capturas/01_A_reserva_clienta.jpg)

### 9.2 Cuenta de la clienta (etapa 9)

Sin cuenta se puede mirar todo. Al confirmar, la pantalla pide ingresar o crear la cuenta con el número de WhatsApp, y el código llega por WhatsApp. Después aparece Mis turnos: el historial de la clienta en ese negocio, la cancelación de turnos pendientes o confirmados y los avisos recibidos por WhatsApp. Pendientes de decidir: D10 (verificación del número) y D11 (cuenta obligatoria).

Figura 2. Pedido de ingreso, creación de cuenta, código por WhatsApp y Mis turnos.

![Cuenta de la clienta: ingreso, creación, código por WhatsApp y Mis turnos](capturas/02_B_cuenta_clienta.jpg)

### 9.3 Acceso de la profesional (etapa 1)

Ingreso y registro con un código de 6 dígitos enviado por email, sin contraseña. El registro pide nombre, email, nombre del negocio, enlace de la página con control de disponibilidad, zona horaria y la aceptación de los términos.

Figura 3. Ingreso, creación de cuenta y código por email.

![Acceso de la profesional: ingreso, creación de cuenta y código](capturas/03_C_acceso_profesional.jpg)

### 9.4 Primeros pasos (etapa 2)

Asistente de tres pasos: servicios (de ejemplo o propios), días y horarios de atención, y revisión con la opción de publicar la página. Si no la publica, solo ella la ve como vista previa.

Figura 4. Servicios, horarios y publicación.

![Primeros pasos: servicios, horarios y publicación](capturas/04_D_primeros_pasos.jpg)

### 9.5 Panel de la profesional

Las pestañas marcadas MVP 2 o Nuevo todavía no están en el alcance de la primera versión.

**Inicio (etapa 6).** Turnos de hoy y valor de los confirmados, próximo turno, solicitudes pendientes con aprobar y rechazar directos, alertas de stock y los turnos del día.

Figura 5. Inicio.

![Panel: Inicio](capturas/05_s01_inicio.jpg)

**Agenda del día (etapa 6).** Grilla de 15 minutos. El horario de atención va en blanco y los descansos en gris. La preparación y los traslados van rayados. Las solicitudes pendientes van en ámbar y bloquean el horario. Una línea marca la hora actual.

Figura 6. Agenda del día.

![Panel: agenda del día](capturas/06_s02_agenda_dia.jpg)

**Agenda de la semana (etapa 6).** La misma grilla para siete días, con cierres y excepciones visibles.

Figura 7. Agenda de la semana.

![Panel: agenda de la semana](capturas/07_s03_agenda_semana.jpg)

**Solicitudes (etapa 5).** Cada pendiente muestra cuánto falta para que venza (12 horas o la hora del turno, lo primero), con Aprobar, Rechazar y Ver detalle. Las rechazadas y vencidas quedan listadas sin turno.

Figura 8. Solicitudes.

![Panel: solicitudes](capturas/08_s04_solicitudes.jpg)

**Clientes (etapa 6).** Búsqueda por nombre o teléfono, visitas, cancelaciones y ausencias. La ficha guarda observaciones privadas y el historial de reservas.

Figura 9. Clientes.

![Panel: clientes](capturas/09_s05_clientes.jpg)

**Servicios (etapa 2).** La profesional agrega servicios nuevos y quita los que deja de ofrecer. Un servicio que nunca se reservó se elimina. Uno con reservas se archiva y conserva el historial, y puede volver a ofrecerse. Los cambios de duración o precio afectan solo a las reservas nuevas.

Figura 10. Servicios.

![Panel: servicios, con alta y baja](capturas/10_s06_servicios.jpg)

**Stock e insumos (propuesta, D12).** Productos, insumos y herramientas con cantidades, aviso de stock bajo y alta y baja de ítems.

Figura 11. Stock.

![Panel: stock e insumos](capturas/11_s07_stock.jpg)

**Ingresos y gastos (MVP 2).** Los turnos finalizados suman ingresos solos. Los gastos y otros ingresos se cargan a mano, con balance por período.

Figura 12. Ingresos y gastos.

![Panel: ingresos y gastos](capturas/12_s08_ingresos.jpg)

**Estadísticas (MVP 2).** Turnos realizados, ventas, ticket promedio, cancelaciones y ausencias, con comparación contra el período anterior, turnos por semana y servicios más pedidos.

Figura 13. Estadísticas.

![Panel: estadísticas](capturas/13_s09_estadisticas.jpg)

**WhatsApp (MVP 2).** Conexión del número, mensajes automáticos que se activan uno por uno, textos editables con vista previa y registro de los mensajes enviados. Su costo está en D10.

Figura 14. WhatsApp.

![Panel: WhatsApp](capturas/14_s10_whatsapp.jpg)

**Configuración (etapas 2, 3 y 7).** Reserva automática o con aprobación, anticipación mínima, días máximos, límite de cancelación, traslados, pausa del negocio, período sin reservas, bloqueos puntuales, publicación de la página, horarios y excepciones.

Figura 15. Configuración.

![Panel: configuración](capturas/15_s11_configuracion.jpg)

### 9.6 Detalle de una reserva y reserva manual (etapa 6)

El detalle muestra datos, bloque ocupado, historial de estados y las acciones que corresponden. La reserva manual nace confirmada, reutiliza la ficha si el teléfono ya existe y respeta las mismas reglas de disponibilidad.

Figura 16. Detalle de una reserva y nueva reserva manual.

![Detalle de una reserva y nueva reserva manual](capturas/16_E_ventanas.jpg)
