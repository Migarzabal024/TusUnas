# TusUñas — plataforma de gestión de turnos para profesionales

Estado: **Etapa 2 — Configuración inicial, servicios y publicación de la página**.
Alcance, reglas y requisitos: [`docs/etapa-1.md`](docs/etapa-1.md) y [`docs/etapa-2.md`](docs/etapa-2.md).
Diseño general: [`docs/documento-tecnico.md`](docs/documento-tecnico.md) (con capturas en `docs/capturas/`).
Demo interactiva con datos de ejemplo (no usa la base real): abrir [`demo/index.html`](demo/index.html) en el navegador.

## Estructura

```
demo/                     Demo interactiva de todo el MVP (un solo HTML, datos de ejemplo)
apps/web/                 Aplicación web (React + Vite + TypeScript + Tailwind)
supabase/migrations/      Esquema de la base (única fuente de verdad)
supabase/templates/       Correo con el código de ingreso
supabase/tests/           Pruebas de aislamiento y permisos (SQL)
docs/                     Especificación de cada etapa
.github/workflows/ci.yml  Integración continua
```

## Qué incluye

**Etapa 2** (servicios y página pública):

- Asistente de 3 pasos: datos del negocio (descripción, WhatsApp, modalidades), servicios y publicación.
- Servicios con duración, tiempo extra y precio: se agregan, editan, quitan (se desactivan) y restauran.
- Publicar y despublicar la página. La clienta la ve sin sesión en `/{enlace}`.
- Marca TusUñas en toda la aplicación.
- Pruebas: 104 comprobaciones en SQL (etapas 1 y 2) y 53 en la app.

**Etapa 1** (base):

- Ingreso y registro con código de 6 dígitos por email (sin contraseña).
- Crear el negocio (nombre y enlace único) en una sola operación segura.
- Cada profesional ve y modifica **solo** su negocio (seguridad por filas).
- Pruebas automáticas que lo demuestran.

## Puesta en marcha (todo gratis)

### 1. Requisitos

- Node.js 22 o superior y Git.
- Una cuenta gratuita en [Supabase](https://supabase.com).

### 2. Crear el proyecto en Supabase y cargar la base

1. En Supabase: **New project** (plan Free). Guardá la contraseña de la base.
2. Abrí **SQL Editor → New query**, pegá el contenido completo de
   `supabase/migrations/20261217000000_base_negocios.sql` y ejecutalo (**Run**).
   Debe terminar con "Success". Después hacé lo mismo, **en este orden**, con
   `supabase/migrations/20261219000000_servicios_y_publicacion.sql` (etapa 2).

   (Alternativa con la CLI: `supabase link --project-ref TU_REF` y `supabase db push`.)

### 3. Configurar el ingreso por código

En **Authentication** del proyecto:

1. **Providers → Email**: activado. Poné **Email OTP Expiration** en `600`
   (10 minutos) y **Email OTP Length** en `6`.
2. **Emails → Templates**: en **Confirm signup** y en **Magic Link**, poné como
   asunto `Tu código para ingresar a Turnos` y pegá como contenido
   `supabase/templates/codigo.html`. Lo importante es que aparezca `{{ .Token }}`,
   que es el código; sin eso el correo trae un enlace y no un código.
3. **URL Configuration**: en *Site URL* poné `http://localhost:5173`.
4. **Rate Limits**: dejá los valores por defecto y no los subas.

**Sobre el envío de correos (importante):** el servicio de correo que trae
Supabase tiene un límite muy bajo y solo envía a los miembros de tu organización.
Sirve para probar con tu propio email. Para que cualquier profesional pueda
registrarse necesitás un SMTP propio (**Authentication → Emails → SMTP Settings**).
Resend tiene plan gratuito (100 por día, 3.000 por mes), pero para enviar a
cualquier destinatario hay que verificar un dominio propio, que no es gratuito
(un dominio cuesta unos pocos dólares por año). Esto es lo único de la etapa que
no se resuelve a costo cero; no hace falta hasta que se prueben cuentas de
terceros.

### 4. Variables de la aplicación

En el panel de Supabase: **Project Settings → API**. Copiá la URL y la clave
`anon` (o *publishable*).

```bash
cd apps/web
cp .env.example .env.local     # en Windows: copy .env.example .env.local
```

Completá `VITE_SUPABASE_URL` y `VITE_SUPABASE_ANON_KEY` en `.env.local`.
**Nunca** uses la clave `service_role` en este archivo.

### 5. Ejecutar

```bash
cd apps/web
npm install
npm run dev
```

Abrí http://localhost:5173.

### 6. Captcha (opcional en desarrollo, obligatorio antes de lanzar)

1. En Cloudflare, creá un widget **Turnstile** y copiá la *site key* y la *secret key*.
2. *Site key* → `VITE_TURNSTILE_SITE_KEY` en `.env.local`.
3. *Secret key* → Supabase **Authentication → Attack Protection → CAPTCHA**
   (proveedor Cloudflare Turnstile). La secret key va **solo** en Supabase.

Si activás el captcha en Supabase sin poner la *site key* en la app, el ingreso falla.

## Publicar en internet para probar (Vercel + Supabase)

1. Supabase: proyecto creado, las dos migraciones ejecutadas y el ingreso por código configurado (pasos 2 y 3 de arriba).
2. En [Vercel](https://vercel.com): **Add New → Project**, importá este repositorio de GitHub.
3. En la configuración del proyecto poné **Root Directory** = `apps/web` (Vercel detecta Vite solo; `vercel.json` ya incluye la redirección que necesitan las rutas como `/tu-enlace`).
4. En **Environment Variables** cargá `VITE_SUPABASE_URL` y `VITE_SUPABASE_ANON_KEY` (las mismas dos del `.env.local`). Nunca la clave `service_role`.
5. **Deploy**. Vercel te da una dirección como `https://tusunas-xxxx.vercel.app`.
6. Volvé a Supabase → **Authentication → URL Configuration**: poné esa dirección en *Site URL* y agregala también en *Redirect URLs*.

El plan Hobby de Vercel es gratis pero solo para uso personal o no comercial: sirve para probar. Para cobrar a clientes hace falta otro plan o otro hosting (por ejemplo Cloudflare Pages, que ya tiene lista la redirección en `public/_redirects`).

## Pruebas

```bash
# Aplicación (tipos, linter, pruebas y compilación)
cd apps/web
npm run typecheck && npm run lint && npm test && npm run build

# Base de datos: necesita un Postgres local (psql y createdb disponibles)
PGUSER=postgres supabase/tests/run_local.sh
```

El script crea una base temporal, simula lo mínimo de Supabase, aplica las
migraciones y corre `supabase/tests/aislamiento.sql` y `supabase/tests/etapa2.sql`. Imprime `ok - …` por cada
comprobación y termina con `TODAS LAS PRUEBAS PASARON`.

Para correr las mismas pruebas contra un proyecto real de Supabase (recomendado
una vez, en un proyecto de pruebas, no en producción):

```bash
psql "postgresql://postgres:TU_CONTRASEÑA@db.TU_REF.supabase.co:5432/postgres" \
  -v ON_ERROR_STOP=1 -f supabase/tests/aislamiento.sql
```

Las pruebas insertan usuarios de prueba y terminan en `ROLLBACK`: no dejan datos.

## Lista de verificación manual (requisito V13)

Con el proyecto real configurado:

- [ ] Ingreso con tu email: llega un correo con un código de 6 dígitos.
- [ ] Un código incorrecto muestra "El código es incorrecto o ya venció".
- [ ] El código correcto lleva a "Creá tu negocio".
- [ ] El enlace sugerido aparece como "Disponible"; uno repetido, "ya está en uso".
- [ ] Al crear el negocio se ve el panel con su nombre.
- [ ] Recargar la página mantiene la sesión.
- [ ] **Salir** vuelve a la pantalla de ingreso.
- [ ] Con otro email, ese usuario no ve el negocio del primero.

## Lista de verificación manual de la etapa 2 (requisito V35)

Con el proyecto real y las dos migraciones aplicadas:

- [ ] Con un negocio nuevo, la aplicación lleva al asistente ("Paso 1 de 3").
- [ ] Paso 1: un WhatsApp inválido muestra un aviso; uno válido se muestra como `+54 9 11 5555-1111`.
- [ ] Paso 2: no se puede seguir sin servicios. Agregás uno con duración y precio.
- [ ] Un segundo servicio con el mismo nombre se rechaza.
- [ ] Paso 3: la vista previa muestra tu negocio y el botón "Consultar por WhatsApp" abre tu chat.
- [ ] "Publicar mi página" lleva al panel, que dice "Publicada".
- [ ] En una ventana de incógnito, `http://localhost:5173/TU-ENLACE` muestra la página sin pedir ingreso.
- [ ] Servicios → Editar cambia el precio; Quitar lo mueve a "Servicios que ya no ofrezco"; Restaurar lo devuelve.
- [ ] Con la página publicada, quitar el último servicio muestra un aviso y no lo permite.
- [ ] Mi página → Despublicar: el enlace de incógnito muestra "No encontramos esta página".
- [ ] Con otro email, ese usuario no ve los servicios del primero.

## Convenciones para las próximas etapas

- Toda tabla nueva lleva `negocio_id`, activa RLS y **revoca todo** a `anon` y
  `authenticated` antes de conceder lo mínimo. Las pruebas genéricas del
  principio de `aislamiento.sql` fallan si algo queda abierto.
- Las escrituras críticas se hacen con funciones `SECURITY DEFINER` que validan
  las reglas; el navegador no escribe directo en tablas de reservas.
- Los cambios de estructura se hacen **solo** con migraciones en el repositorio.
