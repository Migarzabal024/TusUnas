# Guía para quien se suma al proyecto

Cómo levantar TusUñas en tu computadora y cómo probarlo. Si algo de esta guía no funciona, avisá: arreglarla es parte del trabajo.

## Paso a paso rápido (de cero a la app funcionando)

1. **Instalá** Git y Node 20+ (https://git-scm.com y https://nodejs.org, versión LTS). Comprobá en una terminal: `git --version` y `node --version`.
2. **Pedí acceso** al repositorio https://github.com/Migarzabal024/TusUnas (o hacé un fork).
3. **Clonalo** y entrá a la app:
   ```bash
   git clone https://github.com/Migarzabal024/TusUnas.git
   cd TusUnas/apps/web
   npm install
   ```
4. **Armá tu Supabase de pruebas** (gratis, en https://supabase.com): creá un proyecto, abrí **SQL Editor** y pegá y ejecutá, **uno por uno y en orden**, todos los archivos de `supabase/migrations/` (el orden es el del nombre). Activá en **Authentication** el ingreso por email con código y los **ingresos anónimos**.
5. **Conectá la app**: `cp .env.example .env.local` (en Windows: `copy .env.example .env.local`) y completá `VITE_SUPABASE_URL` y `VITE_SUPABASE_ANON_KEY` con la URL y la clave pública de tu proyecto (Project Settings → Data API / API Keys). Nunca la `service_role` ni la `secret`.
6. **Ejecutala**: `npm run dev` y abrí http://localhost:5173.
7. **Probala**: corré `npm run typecheck && npm run lint && npm test && npm run build`. Si querés también la base y el navegador, mirá la sección 5.
8. **Antes de subir cambios**: rama nueva, pruebas en verde, Pull Request a `main`.

Nota: el correo con el código de ingreso depende del SMTP configurado en tu Supabase. Para probar rápido, en Supabase podés ver y usar el código desde el usuario creado, o configurar tu propio SMTP (ver README, "Puesta en marcha").

## 1. Qué es

TusUñas es una aplicación de turnos para profesionales independientes (arrancamos con manicuras). La profesional se registra con un código que le llega por email, arma sus servicios y su agenda, y comparte un enlace. Sus clientas piden turno desde ese enlace **sin crear cuenta** (solo nombre y teléfono). El precio se paga en el turno.

El producto se arma en 3 MVP, dividido en hitos. **No se empieza un hito hasta que el anterior funciona, está probado y fue aprobado por escrito.** Mirá [`plan-mvp.md`](plan-mvp.md) para ver en qué punto estamos.

## 2. Qué hay en el repositorio

| Carpeta | Contenido |
| --- | --- |
| `apps/web/` | La aplicación (React + Vite + TypeScript + Tailwind). Pantallas en `src/pages`, piezas en `src/components`, lógica en `src/lib` |
| `supabase/migrations/` | El esquema de la base de datos. Es la única fuente de verdad: nada se cambia a mano en Supabase |
| `supabase/tests/` | Pruebas de las reglas y de la seguridad de la base (SQL) |
| `e2e/` | Pruebas de navegador (ver [`e2e/README.md`](../e2e/README.md)) |
| `docs/` | Plan, documentación de cada hito y capturas de referencia |

## 3. Qué tenés que instalar

- **Git** y **Node 20 o más** (obligatorios).
- **PostgreSQL 16 con `psql`** (solo para las pruebas de la base).
- **Python 3.11 o más** y `pip install playwright && playwright install chromium` (solo para las pruebas de navegador).

## 4. Levantar la aplicación

```bash
git clone https://github.com/Migarzabal024/TusUnas.git
cd TusUnas/apps/web
npm install
cp .env.example .env.local      # en Windows: copy .env.example .env.local
npm run dev
```

Abrí http://localhost:5173. Para que ande de verdad necesita un Supabase propio y gratuito: seguí **"Puesta en marcha"** del [README](../README.md) (crear el proyecto, correr las migraciones **en orden**, activar el ingreso por código y los ingresos anónimos) y completá `.env.local` con la URL y la clave pública.

Reglas sobre claves:

- `.env.local` **no se sube nunca** (ya está en `.gitignore`).
- En la aplicación solo va la clave pública (*publishable* o *anon*). La `service_role`, la `secret`, claves de SMTP o de Resend **no van en el código, ni en el repositorio, ni en el chat**.
- Cada persona usa su propio proyecto de Supabase para probar; no se comparten cuentas.

## 5. Cómo se prueba

Hay tres niveles. Antes de subir cambios corré los dos primeros.

**a) Aplicación** (rápido, sin cuentas):

```bash
cd apps/web
npm run typecheck && npm run lint && npm test && npm run build
```

**b) Base de datos** (las reglas y el aislamiento entre negocios): necesita Postgres local.

```bash
PGUSER=postgres supabase/tests/run_local.sh
```

Debe terminar con "TODAS LAS PRUEBAS … PASARON". Si agregás una migración, agregá también sus pruebas en `supabase/tests/`.

**c) Navegador** (las pantallas hacen lo que dicen, contra un Supabase simulado):

```bash
e2e/ejecutar.sh
```

**d) Prueba real en el sitio**: cada hito tiene una lista en el README (por ejemplo "Lista de verificación del hito 1.5") que se hace a mano sobre Supabase y Vercel reales. Es la que cuenta para aprobar un hito.

## 6. Cómo trabajamos

1. Trabajá en una rama (`git checkout -b mi-cambio`) y abrí un Pull Request a `main`. La integración continua (`.github/workflows/ci.yml`) corre las pruebas.
2. Cada cambio de esquema es una migración **nueva** en `supabase/migrations/` (nombre con fecha y hora, orden creciente). No se edita una migración ya aplicada.
3. Toda tabla lleva `negocio_id` y reglas de seguridad por fila (RLS): una profesional nunca ve datos de otra.
4. Los servicios y adicionales no se borran, se desactivan (`activo`). Los turnos se guardan en UTC y se muestran en la zona horaria del negocio. La grilla es de 15 minutos. Los teléfonos se guardan normalizados.
5. No se agregan funciones fuera del hito aprobado sin hablarlo antes.
6. Estilo de código: sin punto y coma, comillas simples, comas finales, ancho 120. Para formatear:
   `npx prettier --no-semi --single-quote --trailing-comma all --print-width 120 --write <archivos>`.
7. Textos de la aplicación en español rioplatense (voseo), sin tecnicismos.

## 7. Dónde estamos y qué sigue

Ver el estado en el encabezado del [README](../README.md) y en [`plan-mvp.md`](plan-mvp.md). Cada hito tiene su archivo (`hito-1-1.md` … `hito-1-5.md`) con las reglas, lo entregado y lo que quedó afuera.
