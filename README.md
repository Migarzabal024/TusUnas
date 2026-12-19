# TusUñas — plataforma de gestión de turnos para profesionales

Estado: **Etapa 1 — Base: acceso, negocios y aislamiento**.
Alcance, reglas y requisitos: [`docs/etapa-1.md`](docs/etapa-1.md).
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

## Qué incluye esta etapa

- Ingreso y registro con código de 6 dígitos por email (sin contraseña).
- Crear el negocio (nombre y enlace único) en una sola operación segura.
- Cada profesional ve y modifica **solo** su negocio (seguridad por filas).
- Pruebas automáticas que lo demuestran (51 comprobaciones en SQL, 11 en la app).

## Puesta en marcha (todo gratis)

### 1. Requisitos

- Node.js 22 o superior y Git.
- Una cuenta gratuita en [Supabase](https://supabase.com).

### 2. Crear el proyecto en Supabase y cargar la base

1. En Supabase: **New project** (plan Free). Guardá la contraseña de la base.
2. Abrí **SQL Editor → New query**, pegá el contenido completo de
   `supabase/migrations/20261217000000_base_negocios.sql` y ejecutalo (**Run**).
   Debe terminar con "Success".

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

## Pruebas

```bash
# Aplicación (tipos, linter, pruebas y compilación)
cd apps/web
npm run typecheck && npm run lint && npm test && npm run build

# Base de datos: necesita un Postgres local (psql y createdb disponibles)
PGUSER=postgres supabase/tests/run_local.sh
```

El script crea una base temporal, simula lo mínimo de Supabase, aplica las
migraciones y corre `supabase/tests/aislamiento.sql`. Imprime `ok - …` por cada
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

## Convenciones para las próximas etapas

- Toda tabla nueva lleva `negocio_id`, activa RLS y **revoca todo** a `anon` y
  `authenticated` antes de conceder lo mínimo. Las pruebas genéricas del
  principio de `aislamiento.sql` fallan si algo queda abierto.
- Las escrituras críticas se hacen con funciones `SECURITY DEFINER` que validan
  las reglas; el navegador no escribe directo en tablas de reservas.
- Los cambios de estructura se hacen **solo** con migraciones en el repositorio.
