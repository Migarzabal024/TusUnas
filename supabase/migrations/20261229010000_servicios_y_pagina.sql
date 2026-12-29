-- =============================================================================
-- Hito 1.2: servicios y página pública
-- Reglas: ver docs/hito-1-2.md (S1 a S9)
-- Se aplica sobre el hito 1.1 sin borrar nada: los negocios existentes siguen igual.
-- =============================================================================

-- -----------------------------------------------------------------------------
-- 1. Palabras reservadas: se suman las rutas del panel (y las de los próximos MVP)
--    para que ningún negocio pueda quedarse con una dirección que la app usa.
-- -----------------------------------------------------------------------------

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
    'terminos', 'www',
    -- hito 1.2 en adelante
    'servicios', 'pagina', 'inicio', 'configurar', 'agenda', 'turnos', 'clientas',
    'stock', 'insumos', 'ingresos', 'gastos', 'balance', 'estadisticas',
    'rentabilidad', 'whatsapp'
  ]);
$$;

-- -----------------------------------------------------------------------------
-- 2. Estado de publicación del negocio (S6)
-- -----------------------------------------------------------------------------

alter table public.negocios
  add column estado_publicacion text not null default 'borrador'
    check (estado_publicacion in ('borrador', 'publicada'));

-- Nadie cambia estado_publicacion directamente: solo publicar_negocio y
-- despublicar_negocio (no se concede UPDATE sobre esa columna).

-- -----------------------------------------------------------------------------
-- 3. Servicios
-- -----------------------------------------------------------------------------

create table public.servicios (
  id              uuid primary key default gen_random_uuid(),
  negocio_id      uuid not null references public.negocios (id) on delete cascade,
  nombre          text not null
                    check (char_length(btrim(nombre)) between 2 and 80),
  -- Los turnos van de a 15 minutos (S3).
  duracion_min    integer not null
                    check (duracion_min between 15 and 480 and duracion_min % 15 = 0),
  precio          numeric(10, 2) not null
                    check (precio >= 0 and precio <= 99999999),
  -- "Quitar" un servicio lo desactiva: nunca se borra (S5).
  activo          boolean not null default true,
  creado_en       timestamptz not null default clock_timestamp(),
  actualizado_en  timestamptz not null default clock_timestamp(),
  -- Clave para que un turno futuro apunte a un servicio del mismo negocio.
  unique (negocio_id, id)
);

comment on table public.servicios is
  'Servicios de un negocio. Se desactivan, nunca se borran (S5).';

-- No pueden convivir dos servicios activos con el mismo nombre (S4).
create unique index servicios_nombre_activo_unico
  on public.servicios (negocio_id, lower(btrim(nombre)))
  where activo;

create index servicios_por_negocio on public.servicios (negocio_id, activo);

create trigger servicios_tocar_actualizado_en
  before update on public.servicios
  for each row execute function public.tocar_actualizado_en();

-- El nombre se guarda sin espacios sobrantes.
create or replace function public.normalizar_servicio()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  new.nombre := btrim(new.nombre);
  return new;
end;
$$;

create trigger servicios_normalizar
  before insert or update on public.servicios
  for each row execute function public.normalizar_servicio();

-- S3: tope de servicios por negocio, para evitar abuso.
create or replace function public.limitar_servicios()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if (select count(*) from public.servicios where negocio_id = new.negocio_id) >= 100 then
    raise exception 'demasiados_servicios';
  end if;
  return new;
end;
$$;

create trigger servicios_limitar
  before insert on public.servicios
  for each row execute function public.limitar_servicios();

-- S7: una página publicada nunca se queda sin servicios activos.
create or replace function public.proteger_publicada_con_servicios()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if exists (
       select 1 from public.negocios n
       where n.id = old.negocio_id and n.estado_publicacion = 'publicada'
     )
     and not exists (
       select 1 from public.servicios s
       where s.negocio_id = old.negocio_id and s.activo
     ) then
    raise exception 'publicada_sin_servicios';
  end if;
  return null;
end;
$$;

create trigger servicios_proteger_publicada
  after update of activo on public.servicios
  for each row
  when (old.activo and not new.activo)
  execute function public.proteger_publicada_con_servicios();

-- -----------------------------------------------------------------------------
-- 4. Publicar y despublicar la página (S6, S7)
-- -----------------------------------------------------------------------------

-- Devuelve el negocio del usuario autenticado, o corta si no hay sesión o negocio.
create or replace function public.negocio_del_usuario()
returns uuid
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  v_user uuid := (select auth.uid());
  v_id   uuid;
begin
  if v_user is null then
    raise exception 'no_autenticado' using errcode = '28000';
  end if;
  select m.negocio_id into v_id
  from public.miembros_negocio m
  where m.user_id = v_user;
  if v_id is null then
    raise exception 'sin_negocio';
  end if;
  return v_id;
end;
$$;

-- S6: para publicar hace falta al menos un servicio activo.
create or replace function public.publicar_negocio()
returns public.negocios
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_id      uuid := public.negocio_del_usuario();
  v_negocio public.negocios;
begin
  perform 1 from public.negocios where id = v_id for update;

  if not exists (
    select 1 from public.servicios s where s.negocio_id = v_id and s.activo
  ) then
    raise exception 'falta_servicio';
  end if;

  update public.negocios
     set estado_publicacion = 'publicada'
   where id = v_id
   returning * into v_negocio;
  return v_negocio;
end;
$$;

create or replace function public.despublicar_negocio()
returns public.negocios
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_id      uuid := public.negocio_del_usuario();
  v_negocio public.negocios;
begin
  update public.negocios
     set estado_publicacion = 'borrador'
   where id = v_id
   returning * into v_negocio;
  return v_negocio;
end;
$$;

-- -----------------------------------------------------------------------------
-- 5. Página pública (S8): única puerta de entrada para anon
-- -----------------------------------------------------------------------------

-- Devuelve solo campos públicos de un negocio publicado, o null. Nunca expone
-- ids de negocio ni de usuarios, ni servicios quitados.
create or replace function public.pagina_publica(p_slug text)
returns jsonb
language sql
stable
security definer
set search_path = ''
as $$
  select jsonb_build_object(
    'slug', n.slug,
    'nombre', n.nombre,
    'zona_horaria', n.zona_horaria,
    'servicios', coalesce((
      select jsonb_agg(
        jsonb_build_object(
          'id', s.id,
          'nombre', s.nombre,
          'duracion_min', s.duracion_min,
          'precio', s.precio
        )
        order by s.creado_en, s.id
      )
      from public.servicios s
      where s.negocio_id = n.id and s.activo
    ), '[]'::jsonb)
  )
  from public.negocios n
  where n.slug = lower(btrim(coalesce(p_slug, '')))
    and n.estado_publicacion = 'publicada';
$$;

-- -----------------------------------------------------------------------------
-- 6. Permisos y seguridad por filas (S1, S2)
-- -----------------------------------------------------------------------------

revoke all on table public.servicios from public, anon, authenticated;

grant select on public.servicios to authenticated;
grant insert (negocio_id, nombre, duracion_min, precio)
  on public.servicios to authenticated;
grant update (nombre, duracion_min, precio, activo)
  on public.servicios to authenticated;
-- Sin DELETE para nadie: los servicios se desactivan.

alter table public.servicios enable row level security;

create policy servicios_leer_propios
  on public.servicios for select to authenticated
  using (public.es_miembro(negocio_id));

create policy servicios_crear_propios
  on public.servicios for insert to authenticated
  with check (public.es_miembro(negocio_id));

create policy servicios_actualizar_propios
  on public.servicios for update to authenticated
  using (public.es_miembro(negocio_id))
  with check (public.es_miembro(negocio_id));

revoke all on function public.normalizar_servicio()               from public, anon, authenticated;
revoke all on function public.limitar_servicios()                 from public, anon, authenticated;
revoke all on function public.proteger_publicada_con_servicios()  from public, anon, authenticated;
revoke all on function public.negocio_del_usuario()               from public, anon, authenticated;
revoke all on function public.publicar_negocio()                  from public, anon, authenticated;
revoke all on function public.despublicar_negocio()               from public, anon, authenticated;
revoke all on function public.pagina_publica(text)                from public, anon, authenticated;
-- create or replace conserva los permisos de slug_reservado, pero se reafirman.
revoke all on function public.slug_reservado(text)                from public, anon, authenticated;
grant execute on function public.slug_reservado(text)             to authenticated;

grant execute on function public.publicar_negocio()      to authenticated;
grant execute on function public.despublicar_negocio()   to authenticated;
-- La página pública es lo único que anon puede ejecutar (S2, S8).
grant execute on function public.pagina_publica(text)    to anon, authenticated;
