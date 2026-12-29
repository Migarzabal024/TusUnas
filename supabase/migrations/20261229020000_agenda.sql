-- =============================================================================
-- Hito 1.3: agenda (habilitar o pausar, rangos de atención y bloqueos) y
-- horarios disponibles que ve la clienta
-- Reglas: ver docs/hito-1-3.md (A1 a A10)
-- Se aplica sobre los hitos 1.1 y 1.2 sin borrar nada.
-- =============================================================================

-- -----------------------------------------------------------------------------
-- 1. Estado de la agenda (A4)
-- -----------------------------------------------------------------------------

alter table public.negocios
  add column agenda_estado text not null default 'pausada'
    check (agenda_estado in ('habilitada', 'pausada'));

-- Nadie cambia agenda_estado directamente: solo habilitar_agenda y pausar_agenda
-- (no se concede UPDATE sobre esa columna).

-- -----------------------------------------------------------------------------
-- 2. Rangos de atención por día de la semana (A3)
--    dia_semana: 1 = lunes ... 7 = domingo. Los horarios se guardan en minutos
--    desde la medianoche, en la zona horaria del negocio.
-- -----------------------------------------------------------------------------

create table public.horarios_atencion (
  id          uuid primary key default gen_random_uuid(),
  negocio_id  uuid not null references public.negocios (id) on delete cascade,
  dia_semana  smallint not null check (dia_semana between 1 and 7),
  desde_min   smallint not null check (desde_min between 0 and 1425 and desde_min % 15 = 0),
  hasta_min   smallint not null check (hasta_min between 15 and 1440 and hasta_min % 15 = 0),
  creado_en   timestamptz not null default clock_timestamp(),
  check (hasta_min > desde_min)
);

comment on table public.horarios_atencion is
  'Rangos de atención semanales de un negocio, en minutos desde la medianoche (A3).';

create index horarios_atencion_por_negocio on public.horarios_atencion (negocio_id, dia_semana, desde_min);

-- A3: hasta 5 rangos por día y sin superposición (pueden quedar pegados: 9 a 13 y 13 a 17).
create or replace function public.validar_horario_atencion()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  -- Serializa las altas del mismo negocio para que dos pedidos a la vez no se superpongan.
  perform pg_advisory_xact_lock(hashtextextended(new.negocio_id::text, 0));

  if exists (
    select 1 from public.horarios_atencion h
    where h.negocio_id = new.negocio_id
      and h.dia_semana = new.dia_semana
      and h.desde_min < new.hasta_min
      and h.hasta_min > new.desde_min
  ) then
    raise exception 'rango_superpuesto';
  end if;

  if (select count(*) from public.horarios_atencion h
      where h.negocio_id = new.negocio_id and h.dia_semana = new.dia_semana) >= 5 then
    raise exception 'demasiados_rangos';
  end if;
  return new;
end;
$$;

create trigger horarios_atencion_validar
  before insert on public.horarios_atencion
  for each row execute function public.validar_horario_atencion();

-- A4: una agenda habilitada nunca se queda sin rangos de atención.
create or replace function public.proteger_agenda_habilitada()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if exists (
       select 1 from public.negocios n
       where n.id = old.negocio_id and n.agenda_estado = 'habilitada'
     )
     and not exists (
       select 1 from public.horarios_atencion h where h.negocio_id = old.negocio_id
     ) then
    raise exception 'agenda_sin_horarios';
  end if;
  return null;
end;
$$;

create trigger horarios_atencion_proteger_agenda
  after delete on public.horarios_atencion
  for each row execute function public.proteger_agenda_habilitada();

-- -----------------------------------------------------------------------------
-- 3. Bloqueos (vacaciones, trámites, descansos) (A5)
-- -----------------------------------------------------------------------------

create table public.bloqueos (
  id          uuid primary key default gen_random_uuid(),
  negocio_id  uuid not null references public.negocios (id) on delete cascade,
  desde       timestamptz not null,
  hasta       timestamptz not null,
  motivo      text check (motivo is null or char_length(motivo) <= 100),
  creado_en   timestamptz not null default clock_timestamp(),
  check (hasta > desde),
  check (hasta - desde <= interval '366 days')
);

comment on table public.bloqueos is
  'Períodos en los que el negocio no atiende. Se cargan con crear_bloqueo (A5).';

create index bloqueos_por_negocio on public.bloqueos (negocio_id, hasta);

-- -----------------------------------------------------------------------------
-- 4. Funciones de la profesional
-- -----------------------------------------------------------------------------

-- A4: para habilitar la agenda hace falta al menos un rango de atención.
create or replace function public.habilitar_agenda()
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

  if not exists (select 1 from public.horarios_atencion h where h.negocio_id = v_id) then
    raise exception 'falta_horario';
  end if;

  update public.negocios
     set agenda_estado = 'habilitada'
   where id = v_id
   returning * into v_negocio;
  return v_negocio;
end;
$$;

create or replace function public.pausar_agenda()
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
     set agenda_estado = 'pausada'
   where id = v_id
   returning * into v_negocio;
  return v_negocio;
end;
$$;

-- A5, A6: crea un bloqueo con fechas y horas de pared del negocio (minutos desde la
-- medianoche, de a 15) y las convierte a un instante con la zona horaria del negocio.
create or replace function public.crear_bloqueo(
  p_fecha_desde date,
  p_min_desde   integer,
  p_fecha_hasta date,
  p_min_hasta   integer,
  p_motivo      text default null
)
returns public.bloqueos
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_id      uuid := public.negocio_del_usuario();
  v_zona    text;
  v_desde   timestamptz;
  v_hasta   timestamptz;
  v_motivo  text := nullif(btrim(coalesce(p_motivo, '')), '');
  v_bloqueo public.bloqueos;
begin
  if p_fecha_desde is null or p_fecha_hasta is null
     or p_min_desde is null or p_min_hasta is null
     or p_min_desde not between 0 and 1425 or p_min_desde % 15 <> 0
     or p_min_hasta not between 15 and 1440 or p_min_hasta % 15 <> 0 then
    raise exception 'bloqueo_invalido';
  end if;
  if v_motivo is not null and char_length(v_motivo) > 100 then
    raise exception 'bloqueo_invalido';
  end if;

  perform 1 from public.negocios where id = v_id for update;
  select n.zona_horaria into v_zona from public.negocios n where n.id = v_id;

  v_desde := (p_fecha_desde::timestamp + make_interval(mins => p_min_desde)) at time zone v_zona;
  v_hasta := (p_fecha_hasta::timestamp + make_interval(mins => p_min_hasta)) at time zone v_zona;

  if v_hasta <= v_desde or v_hasta - v_desde > interval '366 days' then
    raise exception 'bloqueo_invalido';
  end if;
  if v_hasta <= now() then
    raise exception 'bloqueo_pasado';
  end if;
  if (select count(*) from public.bloqueos b where b.negocio_id = v_id) >= 200 then
    raise exception 'demasiados_bloqueos';
  end if;

  insert into public.bloqueos (negocio_id, desde, hasta, motivo)
  values (v_id, v_desde, v_hasta, v_motivo)
  returning * into v_bloqueo;
  return v_bloqueo;
end;
$$;

-- -----------------------------------------------------------------------------
-- 5. La página pública informa si la agenda está habilitada (A10)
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
    ), '[]'::jsonb)
  )
  from public.negocios n
  where n.slug = lower(btrim(coalesce(p_slug, '')))
    and n.estado_publicacion = 'publicada';
$$;

-- -----------------------------------------------------------------------------
-- 6. Horarios disponibles para una clienta (A7, A8, A9)
--    Devuelve una lista ordenada de horas de inicio ("09:00", "09:15"...) en la hora
--    del negocio. Respeta: página publicada, agenda habilitada, rangos del día de la
--    semana, la duración del servicio, los bloqueos y que el horario no haya pasado.
--    Más adelante (hito 1.4) también descontará los turnos ya tomados.
-- -----------------------------------------------------------------------------

create or replace function public.horarios_disponibles(
  p_slug        text,
  p_servicio_id uuid,
  p_fecha       date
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

  v_hoy := (now() at time zone v_negocio.zona_horaria)::date;
  -- A9: se puede mirar desde hoy hasta 60 días adelante.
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
        -- A8: el inicio todavía no pasó
        and ((p_fecha::timestamp + make_interval(mins => g.m)) at time zone v_negocio.zona_horaria) > now()
        -- A7: no se superpone con ningún bloqueo
        and not exists (
          select 1 from public.bloqueos b
          where b.negocio_id = v_negocio.id
            and b.desde < ((p_fecha::timestamp + make_interval(mins => g.m + v_dur)) at time zone v_negocio.zona_horaria)
            and b.hasta > ((p_fecha::timestamp + make_interval(mins => g.m)) at time zone v_negocio.zona_horaria)
        )
    ) t
  ), '[]'::jsonb);
end;
$$;

-- -----------------------------------------------------------------------------
-- 7. Permisos y seguridad por filas (A1, A2)
-- -----------------------------------------------------------------------------

revoke all on table public.horarios_atencion from public, anon, authenticated;
revoke all on table public.bloqueos          from public, anon, authenticated;

grant select on public.horarios_atencion to authenticated;
grant insert (negocio_id, dia_semana, desde_min, hasta_min) on public.horarios_atencion to authenticated;
grant delete on public.horarios_atencion to authenticated;
-- Los rangos no se editan: se quitan y se vuelven a cargar.

grant select, delete on public.bloqueos to authenticated;
-- Los bloqueos se crean solo con crear_bloqueo.

alter table public.horarios_atencion enable row level security;
alter table public.bloqueos          enable row level security;

create policy horarios_leer_propios
  on public.horarios_atencion for select to authenticated
  using (public.es_miembro(negocio_id));
create policy horarios_crear_propios
  on public.horarios_atencion for insert to authenticated
  with check (public.es_miembro(negocio_id));
create policy horarios_borrar_propios
  on public.horarios_atencion for delete to authenticated
  using (public.es_miembro(negocio_id));

create policy bloqueos_leer_propios
  on public.bloqueos for select to authenticated
  using (public.es_miembro(negocio_id));
create policy bloqueos_borrar_propios
  on public.bloqueos for delete to authenticated
  using (public.es_miembro(negocio_id));

revoke all on function public.validar_horario_atencion()           from public, anon, authenticated;
revoke all on function public.proteger_agenda_habilitada()         from public, anon, authenticated;
revoke all on function public.habilitar_agenda()                   from public, anon, authenticated;
revoke all on function public.pausar_agenda()                      from public, anon, authenticated;
revoke all on function public.crear_bloqueo(date, integer, date, integer, text) from public, anon, authenticated;
revoke all on function public.pagina_publica(text)                 from public, anon, authenticated;
revoke all on function public.horarios_disponibles(text, uuid, date) from public, anon, authenticated;

grant execute on function public.habilitar_agenda()                to authenticated;
grant execute on function public.pausar_agenda()                   to authenticated;
grant execute on function public.crear_bloqueo(date, integer, date, integer, text) to authenticated;
-- Lo único que anon puede ejecutar (A2): la página pública y sus horarios.
grant execute on function public.pagina_publica(text)              to anon, authenticated;
grant execute on function public.horarios_disponibles(text, uuid, date) to anon, authenticated;
