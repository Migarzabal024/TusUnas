-- =============================================================================
-- Etapa 1: negocios, miembros, seguridad por filas y funciones base
-- Reglas: ver docs/etapa-1.md (R1 a R8)
-- =============================================================================

-- -----------------------------------------------------------------------------
-- 1. Utilidades
-- -----------------------------------------------------------------------------

create or replace function public.tocar_actualizado_en()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  new.actualizado_en = clock_timestamp();
  return new;
end;
$$;

-- Palabras que no pueden usarse como identificador de un negocio (R5).
create or replace function public.slug_reservado(p_slug text)
returns boolean
language sql
immutable
set search_path = ''
as $$
  select p_slug = any (array[
    'admin', 'api', 'app', 'auth', 'ayuda', 'assets', 'cancelar', 'crear-negocio',
    'health', 'ingresar', 'login', 'logout', 'n', 'negocio', 'negocios', 'panel',
    'privacidad', 'r', 'registro', 'reservas', 'soporte', 'static', 'status',
    'terminos', 'www'
  ]);
$$;

-- -----------------------------------------------------------------------------
-- 2. Tablas
-- -----------------------------------------------------------------------------

create table public.negocios (
  id                   uuid primary key default gen_random_uuid(),
  slug                 text not null unique
                         check (slug ~ '^[a-z0-9][a-z0-9-]{1,38}[a-z0-9]$'),
  nombre               text not null
                         check (char_length(btrim(nombre)) between 2 and 80),
  zona_horaria         text not null default 'America/Argentina/Buenos_Aires',
  estado_publicacion   text not null default 'borrador'
                         check (estado_publicacion in ('borrador', 'publicada')),
  estado_operativo     text not null default 'activo'
                         check (estado_operativo in ('activo', 'pausado')),
  paso_configuracion   integer not null default 0
                         check (paso_configuracion between 0 and 20),
  creado_en            timestamptz not null default now(),
  actualizado_en       timestamptz not null default now(),
  constraint negocios_slug_no_reservado check (not public.slug_reservado(slug))
);

comment on table public.negocios is
  'Un negocio por profesional. Todas las demás tablas de negocio llevan negocio_id.';

create table public.miembros_negocio (
  negocio_id  uuid not null references public.negocios (id) on delete cascade,
  user_id     uuid not null references auth.users (id) on delete cascade,
  rol         text not null default 'admin' check (rol in ('admin')),
  creado_en   timestamptz not null default now(),
  primary key (negocio_id, user_id)
);

-- R4: en el MVP 1 un usuario administra un solo negocio.
create unique index miembros_negocio_un_negocio_por_usuario
  on public.miembros_negocio (user_id);

-- -----------------------------------------------------------------------------
-- 3. Triggers
-- -----------------------------------------------------------------------------

create trigger negocios_tocar_actualizado_en
  before update on public.negocios
  for each row execute function public.tocar_actualizado_en();

-- R7: la zona horaria debe ser un identificador IANA conocido por la base.
create or replace function public.validar_zona_horaria_negocio()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if not exists (
    select 1 from pg_catalog.pg_timezone_names where name = new.zona_horaria
  ) then
    raise exception 'zona_horaria_invalida' using errcode = '22023';
  end if;
  return new;
end;
$$;

create trigger negocios_validar_zona_horaria
  before insert or update of zona_horaria on public.negocios
  for each row execute function public.validar_zona_horaria_negocio();

-- -----------------------------------------------------------------------------
-- 4. Funciones de acceso
-- -----------------------------------------------------------------------------

-- Base de todas las políticas RLS. Es SECURITY DEFINER para que consultar
-- miembros_negocio dentro de una política no vuelva a disparar la RLS.
create or replace function public.es_miembro(p_negocio_id uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1
    from public.miembros_negocio m
    where m.negocio_id = p_negocio_id
      and m.user_id = (select auth.uid())
  );
$$;

-- Estado de un slug para la interfaz: ok, invalido, reservado o en_uso.
create or replace function public.slug_disponible(p_slug text)
returns text
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  v_slug text := lower(btrim(coalesce(p_slug, '')));
begin
  if (select auth.uid()) is null then
    raise exception 'no_autenticado' using errcode = '28000';
  end if;
  if v_slug !~ '^[a-z0-9][a-z0-9-]{1,38}[a-z0-9]$' then
    return 'invalido';
  end if;
  if public.slug_reservado(v_slug) then
    return 'reservado';
  end if;
  if exists (select 1 from public.negocios where slug = v_slug) then
    return 'en_uso';
  end if;
  return 'ok';
end;
$$;

-- R3: crea el negocio y su miembro administrador en una sola transacción.
create or replace function public.crear_negocio(p_nombre text, p_slug text)
returns public.negocios
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_user   uuid := (select auth.uid());
  v_nombre text := btrim(coalesce(p_nombre, ''));
  v_slug   text := lower(btrim(coalesce(p_slug, '')));
  v_negocio public.negocios;
begin
  if v_user is null then
    raise exception 'no_autenticado' using errcode = '28000';
  end if;

  if char_length(v_nombre) not between 2 and 80 then
    raise exception 'nombre_invalido';
  end if;
  if v_slug !~ '^[a-z0-9][a-z0-9-]{1,38}[a-z0-9]$' then
    raise exception 'slug_invalido';
  end if;
  if public.slug_reservado(v_slug) then
    raise exception 'slug_reservado';
  end if;

  if exists (select 1 from public.miembros_negocio where user_id = v_user) then
    raise exception 'ya_tiene_negocio';
  end if;

  begin
    insert into public.negocios (slug, nombre)
    values (v_slug, v_nombre)
    returning * into v_negocio;
  exception when unique_violation then
    raise exception 'slug_en_uso';
  end;

  insert into public.miembros_negocio (negocio_id, user_id, rol)
  values (v_negocio.id, v_user, 'admin');

  return v_negocio;
end;
$$;

-- -----------------------------------------------------------------------------
-- 5. Permisos (R2, R6): se parte de cero y se concede solo lo necesario
-- -----------------------------------------------------------------------------

revoke all on table public.negocios         from public, anon, authenticated;
revoke all on table public.miembros_negocio from public, anon, authenticated;

-- El profesional lee su negocio y cambia solo estos campos (R6).
grant select on public.negocios to authenticated;
grant update (nombre, zona_horaria, paso_configuracion)
  on public.negocios to authenticated;

grant select on public.miembros_negocio to authenticated;

revoke all on function public.tocar_actualizado_en()          from public, anon, authenticated;
revoke all on function public.validar_zona_horaria_negocio()  from public, anon, authenticated;
revoke all on function public.slug_reservado(text)            from public, anon, authenticated;
revoke all on function public.es_miembro(uuid)                from public, anon, authenticated;
revoke all on function public.slug_disponible(text)           from public, anon, authenticated;
revoke all on function public.crear_negocio(text, text)       from public, anon, authenticated;

-- slug_reservado es pura (sin acceso a datos) y la restricción CHECK de
-- negocios la evalúa con los permisos de quien actualiza, por eso se concede.
grant execute on function public.slug_reservado(text)       to authenticated;
grant execute on function public.es_miembro(uuid)           to authenticated;
grant execute on function public.slug_disponible(text)      to authenticated;
grant execute on function public.crear_negocio(text, text)  to authenticated;

-- -----------------------------------------------------------------------------
-- 6. Seguridad por filas (R1)
-- -----------------------------------------------------------------------------

alter table public.negocios         enable row level security;
alter table public.miembros_negocio enable row level security;

create policy negocios_leer_propio
  on public.negocios for select to authenticated
  using (public.es_miembro(id));

create policy negocios_actualizar_propio
  on public.negocios for update to authenticated
  using (public.es_miembro(id))
  with check (public.es_miembro(id));

create policy miembros_leer_propios
  on public.miembros_negocio for select to authenticated
  using (user_id = (select auth.uid()));

-- Sin políticas de alta ni de baja: solo las funciones SECURITY DEFINER escriben.
