# TusUñas — turnos para profesionales independientes

**Estado:** MVP 1. Hitos 1.1 (cuenta y negocio), 1.2 (servicios y página pública) y 1.3 (agenda) aprobados. Hito 1.4 (pedido de turnos y calendario) aprobado. Hito 1.5 (adicionales y carga rápida de la semana) construido, en prueba. Próximo (después de aprobar el 1.5): hito 1.6, la clienta ve su turno con un enlace privado y lo agrega a Google Calendar, y puede dejar un comentario.
El producto se construye en 3 MVP y no se avanza al siguiente hito hasta que el anterior
esté funcionando, probado y aprobado. Ver [`docs/plan-mvp.md`](docs/plan-mvp.md) y
Detalle de cada hito: [`1.1`](docs/hito-1-1.md), [`1.2`](docs/hito-1-2.md), [`1.3`](docs/hito-1-3.md), [`1.4`](docs/hito-1-4.md), [`1.5`](docs/hito-1-5.md).

**¿Te sumás al proyecto?** Leé la [guía para colaboradores](docs/GUIA-COLABORADORES.md): cómo ejecutarlo y cómo probarlo.

```
e2e/                 Pruebas de navegador (con Supabase simulado)
apps/web/            Aplicación web (React + Vite + TypeScript + Tailwind)
supabase/migrations/ Esquema de la base (única fuente de verdad)
supabase/templates/  Correo con el código de ingreso
supabase/tests/      Pruebas de seguridad y reglas (SQL)
supabase/reiniciar_prueba.sql   Borra el prototipo anterior de un Supabase de pruebas
docs/                Plan, hitos y material de referencia
```

El prototipo anterior (etapas 1 y 2) quedó en la rama `prototipo-etapas-1-2`. En
`docs/referencia/` están su documentación, la demo interactiva y las capturas de diseño.

## Qué necesitás para usar, probar o trabajar en el proyecto

Todo es gratuito para probar. Hay tres niveles: elegí hasta dónde querés llegar.

### Programas que tenés que tener instalados

| Programa | Para qué | Obligatorio | Dónde |
| --- | --- | --- | --- |
| **Git** | Bajar y subir el código | Sí | https://git-scm.com |
| **Node.js 20 o más** (versión LTS, trae `npm`) | Ejecutar y probar la aplicación | Sí | https://nodejs.org |
| Un editor de código (por ejemplo **VS Code**) | Ver y editar archivos | Recomendado | https://code.visualstudio.com |
| **PostgreSQL 16** (con `psql`) | Correr las pruebas de la base de datos en tu computadora | Solo para trabajar en la base | https://www.postgresql.org/download |
| **Python 3.11 o más** + Playwright (`pip install playwright` y `playwright install chromium`) | Pruebas de navegador (`e2e/`) | Solo para esas pruebas | https://www.python.org |

### Cuentas que tenés que crear (todas gratis)

| Cuenta | Para qué | Cuándo hace falta | Dónde |
| --- | --- | --- | --- |
| **GitHub** | Acceder al repositorio. El dueño te tiene que dar acceso (invitación como colaborador) o podés hacer un fork | Siempre para trabajar en el código | https://github.com |
| **Supabase** | Base de datos, ingreso por código y reglas de seguridad. **Cada persona crea su propio proyecto de pruebas**; no se comparten cuentas ni claves | Para usar y probar la app de verdad | https://supabase.com |
| **Vercel** | Publicar la app en internet con una dirección propia | Solo si querés publicarla; para probar en tu computadora no hace falta | https://vercel.com |
| **Resend** (o un Gmail propio) | Enviar el correo con el código de ingreso (SMTP). Resend gratis solo entrega al email de la cuenta que lo creó | Solo si otras personas se van a registrar como profesionales | https://resend.com |
| **Cloudflare** (Turnstile) | Captcha contra abuso | Solo antes de abrir la app al público (hito 1.8) | https://cloudflare.com |

### Qué necesitás según lo que quieras hacer

- **Ver cómo es la app, sin cuentas:** Git + Node, y correr `e2e/ejecutar.sh` (necesita Python y Playwright). Usa un Supabase simulado.
- **Usar y probar la app real:** Git + Node + tu proyecto de Supabase (+ Vercel si querés publicarla). Seguí "Puesta en marcha" más abajo.
- **Trabajar en el código:** lo anterior + cuenta de GitHub con acceso al repositorio + PostgreSQL si tocás la base. Leé la [guía para colaboradores](docs/GUIA-COLABORADORES.md).

### Qué se comparte y qué NO

- Se comparte el **repositorio** (código y migraciones). Quien lo recibe arma su propio Supabase corriendo las migraciones.
- **Nunca** se comparten ni se suben al repositorio: el archivo `.env.local`, la clave `service_role` o `secret` de Supabase, las claves de Resend/SMTP ni la secreta de Turnstile. En la aplicación solo va la clave pública (*publishable* / *anon*).
- Para que una clienta pida un turno **no necesita cuenta ni instalar nada**: solo el enlace público de la profesional.

## Puesta en marcha (todo gratis)

### 1. Supabase

1. Creá un proyecto en [supabase.com](https://supabase.com) (plan Free).
2. **Solo si ya cargaste el prototipo anterior:** en **SQL Editor → New query** pegá el
   **contenido** de `supabase/reiniciar_prueba.sql` y ejecutalo. Borra los negocios y servicios
   de prueba (no los usuarios). Úsalo solo en un proyecto de pruebas.
3. Pegá y ejecutá el **contenido** de cada archivo de `supabase/migrations/`, **en orden y de a uno**
   (cada uno debe terminar con "Success"). Se pega el texto del archivo, no su nombre.
   - `20261229000000_negocios_y_acceso.sql` (hito 1.1)
   - `20261229010000_servicios_y_pagina.sql` (hito 1.2)
   - `20261229020000_agenda.sql` (hito 1.3)
   - `20261229030000_turnos.sql` (hito 1.4)
   - `20261229040000_adicionales.sql` (hito 1.5)

   Si ya tenías cargados los primeros, ejecutá **solo los que falten**: ninguno borra nada.
4. **Authentication → Sign In / Providers → Email**: activado, *Email OTP Length* en `6` y
   *Email OTP Expiration* en `600`.
5. **Authentication → Emails → Templates**: en **Confirm signup** y en **Magic Link**, asunto
   `Tu código para ingresar a TusUñas` y como contenido el de `supabase/templates/codigo.html`.
   Tiene que aparecer `{{ .Token }}`, que es el código; sin eso el correo trae un enlace.
6. **Authentication → Sign In / Providers → Allow anonymous sign-ins**: **activado** (desde el hito 1.4).
   Las clientas no tienen cuenta: al pedir un turno la aplicación abre una sesión anónima de un solo uso
   (no guarda nombre ni correo) y la cierra enseguida. Sin esto, pedir turno falla.
7. **Authentication → URL Configuration**: *Site URL* = la dirección de tu app (primero
   `http://localhost:5173`, después la de Vercel) y agregala también en *Redirect URLs*.

**Envío de correos.** El correo que trae Supabase solo envía a los miembros de tu organización
y con muy poco volumen. Para probar con tu propio email alcanza. Para abrir el registro a otras
personas hay que configurar un SMTP propio en **Authentication → Emails → SMTP Settings**
(por ejemplo, un Gmail personal con una contraseña de aplicación: `smtp.gmail.com`, puerto `465`).
Las claves del SMTP se cargan solo en Supabase, nunca en el repositorio ni en el chat.

### 2. Variables de la aplicación

En Supabase: **Project Settings → Data API** (la URL) y **API Keys** (la clave).

```bash
cd apps/web
cp .env.example .env.local     # en Windows: copy .env.example .env.local
```

- `VITE_SUPABASE_URL`: solo `https://TU-PROYECTO.supabase.co` (sin `/rest/v1`).
- `VITE_SUPABASE_ANON_KEY`: la *publishable key* (`sb_publishable_…`) o la `anon`.
  **Nunca** la `secret` ni la `service_role`.

### 3. Ejecutar en tu computadora

```bash
cd apps/web
npm install
npm run dev
```

Abrí http://localhost:5173.

### 4. Publicar en internet (Vercel)

1. En [vercel.com](https://vercel.com): **Add New → Project** e importá este repositorio.
2. **Root Directory** = `apps/web`. Vercel detecta Vite solo.
3. **Environment Variables**: cargá `VITE_SUPABASE_URL` y `VITE_SUPABASE_ANON_KEY`.
4. **Deploy**. Cada vez que cambies variables hay que hacer **Redeploy**.
5. Volvé a Supabase y poné la dirección de Vercel en *Site URL* y *Redirect URLs*.

Vercel Hobby es gratis pero solo para uso no comercial: sirve para probar. Para cobrar a
clientas hay que pasar a otro plan o a otro hosting.

## Pruebas

```bash
# Aplicación
cd apps/web && npm run typecheck && npm run lint && npm test && npm run build

# Base de datos (necesita un Postgres local con psql y createdb)
PGUSER=postgres supabase/tests/run_local.sh

# Navegador (ver e2e/README.md; necesita Python y Playwright)
e2e/ejecutar.sh
```

## Lista de verificación del hito 1.1 (la hacés vos en el sitio real)

Con Supabase y Vercel configurados:

- [ ] La dirección de Vercel abre la pantalla "Ingresá a tu cuenta" con el logo de TusUñas.
- [ ] Con tu email, tocás "Enviarme el código" y **llega un correo con 6 números**.
- [ ] Un código incorrecto dice "El código es incorrecto o ya venció".
- [ ] El código correcto te lleva a "Creá tu negocio".
- [ ] El enlace sugerido aparece como "Disponible"; `admin` figura como no disponible.
- [ ] Al crear el negocio ves tu panel con el nombre, tu email y tu enlace.
- [ ] Recargar la página mantiene la sesión.
- [ ] **Cerrar sesión** vuelve a "Ingresá a tu cuenta".
- [ ] Con otro email (que también reciba correos) ese usuario no ve el negocio del primero.

## Lista de verificación del hito 1.2 (la hacés vos en el sitio real)

Antes: en Supabase ejecutá `supabase/migrations/20261229010000_servicios_y_pagina.sql`
(Success) y en Vercel esperá a que el último despliegue diga **Ready**.

- [ ] Entrás con tu código y aparecen las solapas **Inicio, Servicios y Mi página**.
- [ ] En **Mi página** el botón "Publicar mi página" está apagado y dice que primero cargues un servicio.
- [ ] En **Servicios** agregás uno (por ejemplo Semipermanente, 1 h 15 min, $ 18.000) y aparece en la lista.
- [ ] Agregás un segundo servicio con el precio escrito `25000,50`: se muestra `$ 25.000,50`.
- [ ] Intentás repetir un nombre ya cargado: avisa "Ya tenés un servicio activo con ese nombre."
- [ ] Editás un precio y queda guardado al recargar la página.
- [ ] **Quitás** un servicio (pide confirmación), aparece en "Servicios que ya no ofrezco" y lo **restaurás**.
- [ ] En **Mi página** tocás **Publicar** y el estado pasa a "Publicada".
- [ ] Abrís tu enlace (`https://tus-unas.vercel.app/tu-enlace`) en una **ventana privada**, sin sesión:
      ves tu nombre y tus servicios con duración y precio, y **no** ves tu email ni los servicios quitados.
- [ ] Con la página publicada, intentás quitar tu único servicio activo: no te deja y explica por qué.
- [ ] **Despublicás** y el mismo enlace, en la ventana privada, dice "No encontramos esta página".

## Lista de verificación del hito 1.3 (la hacés vos en el sitio real)

Antes: en Supabase ejecutá `supabase/migrations/20261229020000_agenda.sql` (Success) y en Vercel
esperá a que el último despliegue diga **Ready**. Tené publicada tu página y al menos un servicio cargado.

- [ ] Aparece la solapa **Agenda** y dice "Pausada". "Habilitar agenda" está apagado y explica que falta un horario.
- [ ] En un día (por ejemplo el próximo jueves) agregás **09:00 a 12:00** y **15:00 a 17:00**.
- [ ] Intentás agregar **10:00 a 11:00** el mismo día: avisa que se superpone.
- [ ] Tocás **Habilitar agenda** y pasa a "Habilitada".
- [ ] Con la agenda habilitada, quitás el horario de la tarde (se puede) y después intentás quitar el último: no te deja y explica por qué. Volvé a cargar la tarde.
- [ ] En una **ventana privada**, abrís tu enlace: aparece "Horarios disponibles". Elegís ese jueves: ves las horas libres
      (con un servicio de 1 hora, la última de la mañana es 11:00 y la última de la tarde 16:00). Un día sin horarios dice que no hay.
- [ ] Cargás un **bloqueo** de 10:00 a 11:00 de ese jueves, con motivo "Prueba". En la ventana privada, recargá y volvé a elegir
      el jueves: ya no aparecen 9:15 a 10:45 (sí 9:00 y 11:00). El bloqueo se ve en tu lista con las horas que cargaste.
- [ ] Cargás un bloqueo de **todo el día** para ese jueves: la clienta ya no ve ningún horario ese día.
- [ ] Quitás los bloqueos de prueba y los horarios vuelven.
- [ ] Tocás **Pausar agenda**: la ventana privada, al recargar, dice "Por ahora no recibe turnos por acá".

## Lista de verificación del hito 1.4 (la hacés vos en el sitio real)

Antes: en Supabase ejecutá `supabase/migrations/20261229030000_turnos.sql` (Success), activá
**Authentication → Sign In / Providers → Allow anonymous sign-ins**, y esperá a que Vercel diga **Ready**.
Tené la página publicada, la agenda habilitada y algún horario cargado. Para el rol de clienta usá una **ventana privada**.

**Calendario semanal (nuevo en este hito)**

- [ ] En **Agenda** aparece "Tu semana": una grilla de lunes a domingo con horas. Las flechas ‹ › cambian de semana y "Hoy" vuelve a la actual.
- [ ] **En la compu:** arrastrá con el mouse sobre un día, por ejemplo de 09:00 a 12:00. Abajo aparece "Atender los jueves, todas las semanas" con Desde y Hasta ya completos (podés cambiarlos). Tocás **Agregar horario** y queda pintado en rosa.
- [ ] **En el celular:** tocá una hora de un día: propone una hora de duración desde ahí. Ajustás "Hasta" y guardás.
- [ ] Tocás un horario rosa y **Quitar este horario** lo borra. Pasás a la semana siguiente: el horario se repite.
- [ ] Intentás marcar un horario que pisa otro: avisa que se superpone.
- [ ] Los turnos aparecen en su día y hora: los **pendientes con borde punteado**, los **aceptados con relleno de color**. Tocás uno y ves nombre, teléfono y, si es pendiente, podés **Aceptar** o **Rechazar** desde ahí.
- [ ] Un bloqueo se ve rayado en gris; tocándolo podés quitarlo.
- [ ] Debajo del calendario queda "Cargar horarios por lista" como alternativa.

- [ ] En el panel aparece la solapa **Turnos**, vacía ("No tenés pedidos esperando respuesta").
- [ ] Ventana privada, tu enlace: elegís un servicio de 1 hora, un día con horarios y tocás **09:00**: aparece el formulario. Sin completar nada, "Pedir turno" avisa qué falta. Con un teléfono inválido (por ejemplo `123`) también.
- [ ] Cargás nombre y un teléfono tuyo (`11 5555-1111`) y enviás: dice **¡Pedido enviado!**, que queda pendiente, hasta cuándo vence y que el precio se paga en el turno.
- [ ] Recargás la página pública y elegís el mismo día: **ya no aparecen 9:00 a 9:45** (sí 10:00 y 8:00 si hay).
- [ ] En el panel, **Inicio** dice "Tenés 1 pedido de turno para responder". En **Turnos** ves nombre, teléfono, servicio, fecha y hora, y cuánto falta para que venza.
- [ ] Hacés **dos pedidos con el mismo teléfono** (escrito distinto: `11 5555-1111` y `+54 9 11 5555 1111`): el tercero es rechazado por límite de pedidos.
- [ ] **Aceptar** un pedido: pasa a "Próximos turnos" y el horario sigue ocupado para otras clientas.
- [ ] **Rechazar** otro (pide confirmación): el horario vuelve a aparecer en la ventana privada.
- [ ] Doble pedido: abrí la página en **dos ventanas privadas** con el mismo horario libre; pedí en una y después en la otra: la segunda avisa "Ese horario ya no está disponible".
- [ ] Un pedido que no respondés **vence solo** (a las 12 horas o al llegar la hora del turno) y su horario se libera. Para no esperar, tomá nota y revisalo mañana; no es obligatorio hoy.
- [ ] Pausás la agenda: ya no se puede pedir turno.

Pendiente antes de abrir al público (hito 1.8): captcha de Cloudflare Turnstile (clave pública `VITE_TURNSTILE_SITE_KEY` en Vercel;
el secreto va en Supabase → Authentication → Attack Protection) y un SMTP propio. Ambos están fuera de este hito.

## Lista de verificación del hito 1.5 (la hacés vos en el sitio real)

Antes: en Supabase ejecutá `supabase/migrations/20261229040000_adicionales.sql` (Success) y esperá a que Vercel diga **Ready**.
No hay nada nuevo para activar en Supabase.

**Adicionales**
- [ ] En **Servicios**, más abajo, aparece la sección **Adicionales**. Agregás "Diseño de uñas" con **$3000** y **+30 min**, y "Retiro de esmalte" con **$2000** y **+15 min**.
- [ ] Probás uno sin monto ni tiempo: no te deja. Uno con el mismo nombre: no te deja. Uno solo con tiempo (monto vacío): sí.
- [ ] Editás un monto y se guarda. **Quitás** uno, aparece en "Adicionales que ya no ofrezco" y lo **restaurás**.
- [ ] En ventana privada, tu enlace: ves **Adicionales (opcional)** con casillas. Tildás uno y abajo dice el **total** (por ejemplo $ 21.000 · 1 h 30 min). Los horarios cambian: el último de cada rango se corre.
- [ ] Pedís un turno con dos adicionales: la confirmación los nombra y dice el precio total y la duración.
- [ ] En el panel (**Turnos** y el calendario) el turno dice "Semipermanente + Diseño de uñas + …" con duración y precio totales.
- [ ] Otra clienta, en otra ventana privada, ve ocupado todo el rato del turno (servicio + adicionales).
- [ ] Quitás un adicional del panel: la clienta deja de verlo, pero el turno ya pedido no cambia.

**Carga rápida y bloqueos**
- [ ] En **Agenda**, "Carga rápida de la semana" viene con **lunes a viernes** y **00:00 a 24:00**. Tocás **Cargar en los días elegidos**: los 5 días quedan cargados (si ya tenías horarios en alguno, te avisa y no carga ninguno: sacalos antes o destildá ese día).
- [ ] En el calendario, tocás (celular) o arrastrás (compu) sobre un rato de un día de atención. Elegís **No atender (bloquear)**, ajustás las horas y **Bloquear este horario**: aparece rayado. Probás también **Todo el día**.
- [ ] En ventana privada, ese día no ofrece los horarios bloqueados. Quitás el bloqueo tocándolo y vuelven.
- [ ] Tocás la etiqueta de un horario rosa (arriba de su bloque) y **Quitar este horario** lo borra.

## Si algo falla

| Lo que ves | Causa probable |
| --- | --- |
| "La aplicación no está bien configurada… VITE_SUPABASE_ANON_KEY" | La clave está mal pegada o es la `secret`. Corregila en Vercel y hacé Redeploy. |
| "No se pudo enviar el correo… SMTP" | El correo de Supabase no puede enviar a ese email, o el SMTP propio tiene un dato mal. Mirá **Logs → Auth** en Supabase. |
| "Hiciste demasiados intentos" | Límite de envío: esperá una hora y probá una sola vez. |
| Error 404 en `…/rest/v1/auth/v1/otp` (consola del navegador) | `VITE_SUPABASE_URL` tiene `/rest/v1` al final. La app ya lo ignora, pero conviene dejarla sin eso. |
| El correo trae un enlace y no un código | Falta pegar la plantilla de `supabase/templates/codigo.html`. |

## Convenciones

- Toda tabla nueva lleva `negocio_id`, activa RLS y revoca todo a `anon` y `authenticated`
  antes de conceder lo mínimo. Las pruebas genéricas de `aislamiento.sql` fallan si algo queda abierto.
- Las escrituras críticas se hacen con funciones `SECURITY DEFINER` que validan las reglas.
- Los cambios de estructura se hacen **solo** con migraciones nuevas en el repositorio.
- No se agregan funciones fuera del alcance aprobado sin discutirlo antes.
