-- =============================================================================
-- Etapa 2: datos del negocio, servicios y publicación de la página
-- Reglas: ver docs/etapa-2.md (S1 a S10)
-- =============================================================================

-- -----------------------------------------------------------------------------
-- 1. Datos del negocio que ve la clienta
-- -----------------------------------------------------------------------------

alter table public.negocios
  add column descripcion text
    check (descripcion is null or char_length(descripcion) <= 300),
  -- Número de WhatsApp en formato internacional, solo dígitos (ej. 5491155551111).
  add column contacto_whatsapp text
    check (contacto_whatsapp is null or contacto_whatsapp ~ '^[0-9]{10,15}$'),
  -- Dónde atiende: en el local, a domicilio o ambas. Nunca vacío.
  add column modalidades text[] not null default array['local'],
  add constraint negocios_modalidades_validas
    check (
      cardinality(modalidades) between 1 and 2
      and modalidades <@ array['local', 'domicilio']
    );

grant update (descripcion, contacto_whatsapp, modalidades)
  on public.negocios to authenticated;

-- -----------------------------------------------------------------------------
-- 2. Servicios
-- -----------------------------------------------------------------------------

create table public.servicios (
  id                    uuid primary key default gen_random_uuid(),
  negocio_id            uuid not null references public.negocios (id) on delete cascade,
  nombre                text not null
                          check (char_length(btrim(nombre)) between 2 and 80),
  descripcion           text
                          check (descripcion is null or char_length(descripcion) <= 300),
  -- Los inicios de turno van de a 15 minutos (regla 7 del documento maestro).
  duracion_min          integer not null
                          check (duracion_min between 15 and 480 and duracion_min % 15 = 0),
  tiempo_adicional_min  integer not null default 0
                          check (tiempo_adicional_min between 0 and 120 and tiempo_adicional_min % 15 = 0),
  precio                numeric(10, 2) not null
                          check (precio >= 0 and precio <= 99999999),
  -- "Quitar" un servicio lo desactiva: nunca se borra (el historial lo necesita).
  activo                boolean not null default true,
  creado_en             timestamptz not null default now(),
  actualizado_en        timestamptz not null default now(),
  -- Clave para que una reserva futura apunte a un servicio del mismo negocio.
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

-- Se guarda sin espacios sobrantes (como el nombre del negocio en la etapa 1).
create or replace function public.normalizar_servicio()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  new.nombre := btrim(new.nombre);
  new.descripcion := nullif(btrim(coalesce(new.descripcion, '')), '');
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

-- S8: una página publicada nunca se queda sin servicios activos.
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
-- 3. Publicar y despublicar la página (S6, S7)
-- -----------------------------------------------------------------------------

-- Devuelve el negocio del usuario autenticado, o corta si no hay sesión.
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

-- S6: publicar exige los datos mínimos: contacto, una modalidad y un servicio activo.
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
  select * into v_negocio from public.negocios where id = v_id for update;

  if v_negocio.contacto_whatsapp is null then
    raise exception 'falta_contacto';
  end if;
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
-- 4. Página pública (S9): única puerta de entrada para anon
-- -----------------------------------------------------------------------------

-- Devuelve solo campos públicos de un negocio publicado, o null. Nunca expone
-- ids de usuarios, miembros ni servicios desactivados.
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
    'descripcion', n.descripcion,
    'contacto_whatsapp', n.contacto_whatsapp,
    'modalidades', to_jsonb(n.modalidades),
    'zona_horaria', n.zona_horaria,
    'pausado', n.estado_operativo = 'pausado',
    'servicios', coalesce((
      select jsonb_agg(
        jsonb_build_object(
          'id', s.id,
          'nombre', s.nombre,
          'descripcion', s.descripcion,
          'duracion_min', s.duracion_min,
          'tiempo_adicional_min', s.tiempo_adicional_min,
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
-- 5. Permisos y seguridad por filas (S1, S2)
-- -----------------------------------------------------------------------------

revoke all on table public.servicios from public, anon, authenticated;

grant select on public.servicios to authenticated;
grant insert (negocio_id, nombre, descripcion, duracion_min, tiempo_adicional_min, precio)
  on public.servicios to authenticated;
grant update (nombre, descripcion, duracion_min, tiempo_adicional_min, precio, activo)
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

revoke all on function public.limitar_servicios()                 from public, anon, authenticated;
revoke all on function public.normalizar_servicio()               from public, anon, authenticated;
revoke all on function public.proteger_publicada_con_servicios()  from public, anon, authenticated;
revoke all on function public.negocio_del_usuario()               from public, anon, authenticated;
revoke all on function public.publicar_negocio()                  from public, anon, authenticated;
revoke all on function public.despublicar_negocio()               from public, anon, authenticated;
revoke all on function public.pagina_publica(text)                from public, anon, authenticated;

grant execute on function public.publicar_negocio()     to authenticated;
grant execute on function public.despublicar_negocio() to authenticated;
-- La página pública es lo único que anon puede ejecutar (S9).
grant execute on function public.pagina_publica(text)   to anon, authenticated;
