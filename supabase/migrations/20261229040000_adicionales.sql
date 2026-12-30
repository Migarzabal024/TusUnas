-- =============================================================================
-- Hito 1.5: adicionales con precio y tiempo extra
-- Reglas D1 a D8 (ver docs/hito-1-5.md). Se ejecuta después de 20261229030000_turnos.sql.
-- La carga rápida de lunes a viernes no necesita cambios en la base: se hace con
-- un alta de varias filas en un solo pedido, que es todo o nada.
-- =============================================================================

-- -----------------------------------------------------------------------------
-- 1. Adicionales (D1, D2)
-- -----------------------------------------------------------------------------

create table public.adicionales (
  id                  uuid primary key default gen_random_uuid(),
  negocio_id          uuid not null references public.negocios (id) on delete cascade,
  nombre              text not null
                        check (char_length(btrim(nombre)) between 2 and 80),
  -- Lo que se suma al precio del servicio.
  precio_extra        numeric(10, 2) not null
                        check (precio_extra >= 0 and precio_extra <= 99999999),
  -- Lo que alarga el turno, de a 15 minutos (puede ser 0).
  duracion_extra_min  integer not null default 0
                        check (duracion_extra_min between 0 and 240 and duracion_extra_min % 15 = 0),
  -- "Quitar" un adicional lo desactiva: nunca se borra (D3).
  activo              boolean not null default true,
  creado_en           timestamptz not null default clock_timestamp(),
  actualizado_en      timestamptz not null default clock_timestamp(),
  unique (negocio_id, id),
  -- Un adicional tiene que sumar algo: precio, tiempo o ambos.
  check (precio_extra > 0 or duracion_extra_min > 0)
);

comment on table public.adicionales is
  'Extras que la clienta puede sumar a un servicio, con precio y tiempo extra. Se desactivan, nunca se borran (D3).';

create unique index adicionales_nombre_activo_unico
  on public.adicionales (negocio_id, lower(btrim(nombre)))
  where activo;

create index adicionales_por_negocio on public.adicionales (negocio_id, activo);

create trigger adicionales_tocar_actualizado_en
  before update on public.adicionales
  for each row execute function public.tocar_actualizado_en();

create or replace function public.normalizar_adicional()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  new.nombre := btrim(new.nombre);
  return new;
end;
$$;

create trigger adicionales_normalizar
  before insert or update on public.adicionales
  for each row execute function public.normalizar_adicional();

-- D4: tope de adicionales por negocio.
create or replace function public.limitar_adicionales()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if (select count(*) from public.adicionales where negocio_id = new.negocio_id) >= 50 then
    raise exception 'demasiados_adicionales';
  end if;
  return new;
end;
$$;

create trigger adicionales_limitar
  before insert on public.adicionales
  for each row execute function public.limitar_adicionales();

-- Suma de minutos de una lista de adicionales activos del negocio.
-- Devuelve null si alguno no existe, no está activo o es de otro negocio.
create or replace function public.duracion_de_adicionales(p_negocio_id uuid, p_ids uuid[])
returns integer
language sql
stable
set search_path = ''
as $$
  select case
    when coalesce(array_length(p_ids, 1), 0) = 0 then 0
    when coalesce(array_length(p_ids, 1), 0) > 10 then null
    when (select count(*) from public.adicionales a
          where a.negocio_id = p_negocio_id and a.activo and a.id = any (p_ids))
         <> (select count(distinct x) from unnest(p_ids) as x) then null
    else (select coalesce(sum(a.duracion_extra_min), 0)::integer from public.adicionales a
          where a.negocio_id = p_negocio_id and a.activo and a.id = any (p_ids))
  end;
$$;

-- -----------------------------------------------------------------------------
-- 2. Los turnos guardan una copia de sus adicionales (D6)
--    duracion_min y precio pasan a ser los TOTALES (servicio + adicionales).
-- -----------------------------------------------------------------------------

alter table public.turnos
  add column adicionales jsonb not null default '[]'::jsonb
    check (jsonb_typeof(adicionales) = 'array');

-- -----------------------------------------------------------------------------
-- 3. La página pública incluye los adicionales activos (D5)
-- -----------------------------------------------------------------------------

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
    'agenda_habilitada', n.agenda_estado = 'habilitada',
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
    ), '[]'::jsonb),
    'adicionales', coalesce((
      select jsonb_agg(
        jsonb_build_object(
          'id', a.id,
          'nombre', a.nombre,
          'precio_extra', a.precio_extra,
          'duracion_extra_min', a.duracion_extra_min
        )
        order by a.creado_en, a.id
      )
      from public.adicionales a
      where a.negocio_id = n.id and a.activo
    ), '[]'::jsonb)
  )
  from public.negocios n
  where n.slug = lower(btrim(coalesce(p_slug, '')))
    and n.estado_publicacion = 'publicada';
$$;

-- -----------------------------------------------------------------------------
-- 4. Horarios disponibles según la duración total (D7)
-- -----------------------------------------------------------------------------

drop function public.horarios_disponibles(text, uuid, date);

create or replace function public.horarios_disponibles(
  p_slug        text,
  p_servicio_id uuid,
  p_fecha       date,
  p_adicionales uuid[] default '{}'
)
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  v_negocio public.negocios;
  v_dur     integer;
  v_extra   integer;
  v_hoy     date;
  v_dia     integer;
begin
  select * into v_negocio
  from public.negocios n
  where n.slug = lower(btrim(coalesce(p_slug, '')))
    and n.estado_publicacion = 'publicada'
    and n.agenda_estado = 'habilitada';
  if not found then
    return '[]'::jsonb;
  end if;

  select s.duracion_min into v_dur
  from public.servicios s
  where s.id = p_servicio_id and s.negocio_id = v_negocio.id and s.activo;
  if not found then
    return '[]'::jsonb;
  end if;

  -- D2/D3: los adicionales elegidos alargan el turno. Si alguno no existe, no está
  -- activo o es de otro negocio, no se ofrece ningún horario.
  v_extra := public.duracion_de_adicionales(v_negocio.id, p_adicionales);
  if v_extra is null or v_dur + v_extra > 480 then
    return '[]'::jsonb;
  end if;
  v_dur := v_dur + v_extra;

  v_hoy := (now() at time zone v_negocio.zona_horaria)::date;
  if p_fecha is null or p_fecha < v_hoy or p_fecha > v_hoy + 60 then
    return '[]'::jsonb;
  end if;
  v_dia := extract(isodow from p_fecha)::integer;

  return coalesce((
    select jsonb_agg(
             lpad((t.m / 60)::text, 2, '0') || ':' || lpad((t.m % 60)::text, 2, '0')
             order by t.m)
    from (
      select distinct m
      from public.horarios_atencion h
      cross join lateral generate_series(h.desde_min, h.hasta_min - v_dur, 15) as g(m)
      where h.negocio_id = v_negocio.id
        and h.dia_semana = v_dia
        and ((p_fecha::timestamp + make_interval(mins => g.m)) at time zone v_negocio.zona_horaria) > now()
        and not exists (
          select 1 from public.bloqueos b
          where b.negocio_id = v_negocio.id
            and b.desde < ((p_fecha::timestamp + make_interval(mins => g.m + v_dur)) at time zone v_negocio.zona_horaria)
            and b.hasta > ((p_fecha::timestamp + make_interval(mins => g.m)) at time zone v_negocio.zona_horaria)
        )
        and not exists (
          select 1 from public.turnos u
          where u.negocio_id = v_negocio.id
            and public.turno_ocupa(u.estado, u.vence_en)
            and u.inicio < ((p_fecha::timestamp + make_interval(mins => g.m + v_dur)) at time zone v_negocio.zona_horaria)
            and u.fin > ((p_fecha::timestamp + make_interval(mins => g.m)) at time zone v_negocio.zona_horaria)
        )
    ) t
  ), '[]'::jsonb);
end;
$$;

-- -----------------------------------------------------------------------------
-- 5. Pedir un turno con adicionales (D7, D8)
-- -----------------------------------------------------------------------------

drop function public.pedir_turno(text, uuid, date, text, text, text);

create or replace function public.pedir_turno(
  p_slug        text,
  p_servicio_id uuid,
  p_fecha       date,
  p_hora        text,
  p_nombre      text,
  p_telefono    text,
  p_adicionales uuid[] default '{}'
)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_user    uuid := (select auth.uid());
  v_nombre  text := btrim(coalesce(p_nombre, ''));
  v_tel     text := public.normalizar_telefono(p_telefono);
  v_negocio public.negocios;
  v_serv    public.servicios;
  v_min     integer;
  v_ids     uuid[];
  v_extra   integer;
  v_precio  numeric;
  v_lista   jsonb;
  v_total   integer;
  v_inicio  timestamptz;
  v_ip      text;
  v_huella  text;
  v_turno   public.turnos;
begin
  -- T2: hace falta una sesión (la de la clienta es anónima, protegida por captcha).
  if v_user is null then
    raise exception 'no_autenticado' using errcode = '28000';
  end if;

  -- T7: datos de la clienta.
  if char_length(v_nombre) not between 2 and 80
     or v_tel is null
     or p_hora is null or p_hora !~ '^([01][0-9]|2[0-3]):[0-5][0-9]$'
     or (substr(p_hora, 4, 2))::integer % 15 <> 0
     or p_fecha is null then
    raise exception 'datos_invalidos';
  end if;

  -- Se trabaja de a un pedido por negocio: bloquea la fila del negocio.
  select * into v_negocio
  from public.negocios n
  where n.slug = lower(btrim(coalesce(p_slug, '')))
    and n.estado_publicacion = 'publicada'
    and n.agenda_estado = 'habilitada'
  for update;
  if not found then
    raise exception 'horario_no_disponible';
  end if;

  perform public.vencer_pendientes(v_negocio.id);

  select * into v_serv
  from public.servicios s
  where s.id = p_servicio_id and s.negocio_id = v_negocio.id and s.activo;
  if not found then
    raise exception 'horario_no_disponible';
  end if;

  -- D2: adicionales elegidos (sin repetir, hasta 10), todos activos y de este negocio.
  v_ids := coalesce((select array_agg(distinct x) from unnest(coalesce(p_adicionales, '{}'::uuid[])) as x), '{}'::uuid[]);
  if coalesce(array_length(v_ids, 1), 0) > 10 then
    raise exception 'datos_invalidos';
  end if;
  v_extra := public.duracion_de_adicionales(v_negocio.id, v_ids);
  if v_extra is null then
    raise exception 'adicional_no_disponible';
  end if;
  v_total := v_serv.duracion_min + v_extra;
  if v_total > 480 then
    raise exception 'turno_demasiado_largo';
  end if;
  select coalesce(sum(a.precio_extra), 0),
         coalesce(jsonb_agg(jsonb_build_object(
           'id', a.id, 'nombre', a.nombre,
           'precio', a.precio_extra, 'duracion_min', a.duracion_extra_min)
           order by a.creado_en, a.id), '[]'::jsonb)
    into v_precio, v_lista
  from public.adicionales a
  where a.negocio_id = v_negocio.id and a.activo and a.id = any (v_ids);
  v_precio := v_precio + v_serv.precio;
  if v_precio > 99999999 then
    raise exception 'datos_invalidos';
  end if;

  -- T5: el horario tiene que figurar entre los libres para la duración total.
  if not (public.horarios_disponibles(p_slug, p_servicio_id, p_fecha, v_ids) ? p_hora) then
    raise exception 'horario_no_disponible';
  end if;

  -- T10: límites contra abuso.
  v_ip := nullif(btrim(split_part(
            coalesce(nullif(current_setting('request.headers', true), '')::json ->> 'x-forwarded-for', ''),
            ',', 1)), '');
  v_huella := case when v_ip is null then null else md5(v_ip) end;

  if (select count(*) from public.turnos t
      where t.negocio_id = v_negocio.id and t.cliente_telefono = v_tel
        and public.turno_ocupa(t.estado, t.vence_en) and t.fin > now()) >= 2 then
    raise exception 'demasiados_pedidos';
  end if;
  if (select count(*) from public.turnos t
      where t.solicitante = v_user and t.estado = 'pendiente' and t.vence_en > now()) >= 3
     or (select count(*) from public.turnos t
         where t.solicitante = v_user and t.creado_en > now() - interval '24 hours') >= 10 then
    raise exception 'demasiados_pedidos';
  end if;
  if v_huella is not null and (
       (select count(*) from public.turnos t
        where t.huella_ip = v_huella and t.creado_en > now() - interval '1 hour') >= 10
    or (select count(*) from public.turnos t
        where t.huella_ip = v_huella and t.estado = 'pendiente' and t.vence_en > now()) >= 5) then
    raise exception 'demasiados_pedidos';
  end if;
  if (select count(*) from public.turnos t
      where t.negocio_id = v_negocio.id and t.estado = 'pendiente' and t.vence_en > now()) >= 30 then
    raise exception 'demasiados_pendientes';
  end if;

  v_min := (substr(p_hora, 1, 2))::integer * 60 + (substr(p_hora, 4, 2))::integer;
  v_inicio := (p_fecha::timestamp + make_interval(mins => v_min)) at time zone v_negocio.zona_horaria;

  insert into public.turnos (
    negocio_id, servicio_id, servicio_nombre, duracion_min, precio, adicionales,
    inicio, fin, cliente_nombre, cliente_telefono, vence_en, solicitante, huella_ip
  ) values (
    v_negocio.id, v_serv.id, v_serv.nombre, v_total, v_precio, v_lista,
    v_inicio, v_inicio + make_interval(mins => v_total),
    v_nombre, v_tel,
    least(now() + interval '12 hours', v_inicio),
    v_user, v_huella
  )
  returning * into v_turno;

  -- La clienta recibe solo lo suyo: nunca ids de negocio ni datos internos.
  return jsonb_build_object(
    'id', v_turno.id,
    'negocio', v_negocio.nombre,
    'servicio', v_turno.servicio_nombre,
    'duracion_min', v_turno.duracion_min,
    'precio', v_turno.precio,
    'adicionales', v_turno.adicionales,
    'inicio', v_turno.inicio,
    'vence_en', v_turno.vence_en
  );
end;
$$;

-- -----------------------------------------------------------------------------
-- 6. Permisos y seguridad por filas (D1)
-- -----------------------------------------------------------------------------

revoke all on table public.adicionales from public, anon, authenticated;

grant select on public.adicionales to authenticated;
grant insert (negocio_id, nombre, precio_extra, duracion_extra_min)
  on public.adicionales to authenticated;
grant update (nombre, precio_extra, duracion_extra_min, activo)
  on public.adicionales to authenticated;
-- Sin DELETE para nadie: los adicionales se desactivan.

alter table public.adicionales enable row level security;

create policy adicionales_leer_propios
  on public.adicionales for select to authenticated
  using (public.es_miembro(negocio_id));

create policy adicionales_crear_propios
  on public.adicionales for insert to authenticated
  with check (public.es_miembro(negocio_id));

create policy adicionales_actualizar_propios
  on public.adicionales for update to authenticated
  using (public.es_miembro(negocio_id))
  with check (public.es_miembro(negocio_id));

-- La profesional también lee los adicionales de cada turno.
grant select (adicionales) on public.turnos to authenticated;

revoke all on function public.normalizar_adicional()                  from public, anon, authenticated;
revoke all on function public.limitar_adicionales()                   from public, anon, authenticated;
revoke all on function public.duracion_de_adicionales(uuid, uuid[])   from public, anon, authenticated;
revoke all on function public.pagina_publica(text)                    from public, anon, authenticated;
revoke all on function public.horarios_disponibles(text, uuid, date, uuid[]) from public, anon, authenticated;
revoke all on function public.pedir_turno(text, uuid, date, text, text, text, uuid[]) from public, anon, authenticated;

grant execute on function public.pagina_publica(text)                 to anon, authenticated;
grant execute on function public.horarios_disponibles(text, uuid, date, uuid[]) to anon, authenticated;
grant execute on function public.pedir_turno(text, uuid, date, text, text, text, uuid[]) to authenticated;
