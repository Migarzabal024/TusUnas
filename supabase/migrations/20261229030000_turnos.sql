-- =============================================================================
-- Hito 1.4: pedido de turnos por la clienta (sin cuenta) y aceptar o rechazar
-- Reglas: ver docs/hito-1-4.md (T1 a T14)
-- Se aplica sobre los hitos 1.1 a 1.3 sin borrar nada.
-- =============================================================================

-- -----------------------------------------------------------------------------
-- 1. Las sesiones anónimas (clientas) no pueden crear negocios (T2)
--    Supabase les da el rol "authenticated" con is_anonymous = true. Se vuelve a
--    definir crear_negocio igual que en el hito 1.1, sumando ese control.
-- -----------------------------------------------------------------------------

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
  if v_user is null or coalesce((select auth.jwt()) ->> 'is_anonymous', 'false') = 'true' then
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

revoke all on function public.crear_negocio(text, text) from public, anon, authenticated;
grant execute on function public.crear_negocio(text, text) to authenticated;

-- -----------------------------------------------------------------------------
-- 2. Turnos
-- -----------------------------------------------------------------------------

create table public.turnos (
  id                uuid primary key default gen_random_uuid(),
  negocio_id        uuid not null references public.negocios (id) on delete cascade,
  servicio_id       uuid not null,
  -- El servicio tiene que ser del mismo negocio.
  foreign key (negocio_id, servicio_id) references public.servicios (negocio_id, id),
  -- Copia de lo que valía el servicio al pedir el turno (T6): editar o quitar el
  -- servicio después no cambia turnos ya pedidos.
  servicio_nombre   text not null,
  duracion_min      integer not null check (duracion_min between 15 and 480 and duracion_min % 15 = 0),
  precio            numeric(10, 2) not null check (precio >= 0),
  inicio            timestamptz not null,
  fin               timestamptz not null,
  estado            text not null default 'pendiente'
                      check (estado in ('pendiente', 'confirmada', 'rechazada', 'vencida',
                                        'cancelada', 'finalizada', 'ausente')),
  cliente_nombre    text not null check (char_length(btrim(cliente_nombre)) between 2 and 80),
  -- Solo dígitos, con código de país (T7).
  cliente_telefono  text not null check (cliente_telefono ~ '^[0-9]{10,15}$'),
  -- Un pedido pendiente vence a la menor de: 12 horas desde que se pidió o la hora del turno (T4).
  vence_en          timestamptz not null,
  -- Datos para los límites contra abuso (T10). No los ve la profesional.
  solicitante       uuid,
  huella_ip         text,
  creado_en         timestamptz not null default clock_timestamp(),
  actualizado_en    timestamptz not null default clock_timestamp(),
  resuelto_en       timestamptz,
  check (fin > inicio),
  check (vence_en <= inicio)
);

comment on table public.turnos is
  'Turnos pedidos por clientas sin cuenta. Solo se crean con pedir_turno (T1).';

create index turnos_por_negocio       on public.turnos (negocio_id, inicio);
create index turnos_por_telefono      on public.turnos (negocio_id, cliente_telefono);
create index turnos_por_solicitante   on public.turnos (solicitante, creado_en);
create index turnos_por_huella        on public.turnos (huella_ip, creado_en);

create trigger turnos_tocar_actualizado_en
  before update on public.turnos
  for each row execute function public.tocar_actualizado_en();

-- Un turno ocupa su horario si está confirmado o si está pendiente y todavía no venció (T3).
create or replace function public.turno_ocupa(p_estado text, p_vence_en timestamptz)
returns boolean
language sql
stable
set search_path = ''
as $$
  select p_estado = 'confirmada' or (p_estado = 'pendiente' and p_vence_en > now());
$$;

-- T3: red de seguridad de la base: dos turnos que ocupan horario no se superponen
-- nunca, aunque dos pedidos lleguen exactamente a la vez.
create or replace function public.validar_turno_nuevo()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  perform pg_advisory_xact_lock(hashtextextended('turno:' || new.negocio_id::text, 0));
  if public.turno_ocupa(new.estado, new.vence_en) and exists (
    select 1 from public.turnos t
    where t.negocio_id = new.negocio_id
      and public.turno_ocupa(t.estado, t.vence_en)
      and t.inicio < new.fin
      and t.fin > new.inicio
  ) then
    raise exception 'horario_ocupado';
  end if;
  return new;
end;
$$;

create trigger turnos_validar_nuevo
  before insert on public.turnos
  for each row execute function public.validar_turno_nuevo();

-- Pasa a "vencida" lo pendiente que ya no se puede responder (T4). Interna: la
-- llaman las funciones de abajo, nadie desde la aplicación.
create or replace function public.vencer_pendientes(p_negocio_id uuid default null)
returns integer
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_n integer;
begin
  update public.turnos
     set estado = 'vencida', resuelto_en = vence_en
   where estado = 'pendiente'
     and vence_en <= now()
     and (p_negocio_id is null or negocio_id = p_negocio_id);
  get diagnostics v_n = row_count;
  return v_n;
end;
$$;

-- -----------------------------------------------------------------------------
-- 3. Horarios disponibles: ahora también descuentan los turnos ocupados (T3)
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
-- 4. Pedir un turno (clienta, sin cuenta) (T1, T2, T5, T7, T9, T10)
-- -----------------------------------------------------------------------------

-- T7: el teléfono se guarda siempre igual (solo dígitos, con código de país), sin
-- importar cómo lo escriba la clienta. Es la misma regla que la de la aplicación
-- (apps/web/src/lib/telefono.ts): por defecto Argentina móvil, 549 + área + número.
-- Devuelve null si no parece un número válido.
create or replace function public.normalizar_telefono(p_entrada text)
returns text
language plpgsql
immutable
set search_path = ''
as $$
declare
  v_crudo text := btrim(coalesce(p_entrada, ''));
  d       text := regexp_replace(btrim(coalesce(p_entrada, '')), '\D', '', 'g');
  v_area  integer;
begin
  if d = '' then
    return null;
  end if;

  -- Otro país, escrito con "+": se respeta tal cual.
  if left(v_crudo, 1) = '+' and left(d, 2) <> '54' then
    return case when length(d) between 10 and 15 then d end;
  end if;

  if left(d, 2) = '00' then d := substr(d, 3); end if;
  if left(d, 2) = '54' then
    d := substr(d, 3);
    if left(d, 1) = '9' then d := substr(d, 2); end if;
  end if;
  if left(d, 1) = '0' then d := substr(d, 2); end if;  -- prefijo de discado nacional

  -- Quita el "15" de celular que se escribe después del código de área.
  if length(d) = 12 then
    foreach v_area in array array[2, 3, 4] loop
      if substr(d, v_area + 1, 2) = '15' then
        d := substr(d, 1, v_area) || substr(d, v_area + 3);
        exit;
      end if;
    end loop;
  end if;

  return case when length(d) = 10 then '549' || d end;
end;
$$;

create or replace function public.pedir_turno(
  p_slug        text,
  p_servicio_id uuid,
  p_fecha       date,
  p_hora        text,
  p_nombre      text,
  p_telefono    text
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

  -- T5: el horario tiene que figurar entre los libres (rangos, bloqueos, turnos, hora actual).
  if not (public.horarios_disponibles(p_slug, p_servicio_id, p_fecha) ? p_hora) then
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
    negocio_id, servicio_id, servicio_nombre, duracion_min, precio,
    inicio, fin, cliente_nombre, cliente_telefono, vence_en, solicitante, huella_ip
  ) values (
    v_negocio.id, v_serv.id, v_serv.nombre, v_serv.duracion_min, v_serv.precio,
    v_inicio, v_inicio + make_interval(mins => v_serv.duracion_min),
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
    'inicio', v_turno.inicio,
    'vence_en', v_turno.vence_en
  );
end;
$$;

-- -----------------------------------------------------------------------------
-- 5. Responder pedidos (profesional) (T4, T8)
-- -----------------------------------------------------------------------------

-- La profesional la llama al abrir su lista: marca como vencido lo que ya no se puede responder.
create or replace function public.actualizar_turnos()
returns integer
language plpgsql
security definer
set search_path = ''
as $$
begin
  return public.vencer_pendientes(public.negocio_del_usuario());
end;
$$;

create or replace function public.responder_turno(p_id uuid, p_nuevo_estado text)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_neg   uuid := public.negocio_del_usuario();
  v_turno public.turnos;
begin
  perform public.vencer_pendientes(v_neg);

  select * into v_turno from public.turnos t
  where t.id = p_id and t.negocio_id = v_neg
  for update;
  if not found then
    raise exception 'turno_no_existe';
  end if;
  if v_turno.estado = 'vencida' then
    raise exception 'turno_vencido';
  end if;
  if v_turno.estado <> 'pendiente' then
    raise exception 'turno_no_pendiente';
  end if;

  update public.turnos
     set estado = p_nuevo_estado, resuelto_en = now()
   where id = p_id;
end;
$$;

create or replace function public.aceptar_turno(p_id uuid)
returns void
language sql
security definer
set search_path = ''
as $$
  select public.responder_turno(p_id, 'confirmada');
$$;

create or replace function public.rechazar_turno(p_id uuid)
returns void
language sql
security definer
set search_path = ''
as $$
  select public.responder_turno(p_id, 'rechazada');
$$;

-- -----------------------------------------------------------------------------
-- 6. Permisos y seguridad por filas (T1, T8)
-- -----------------------------------------------------------------------------

revoke all on table public.turnos from public, anon, authenticated;

-- La profesional lee los turnos de su negocio, sin las columnas internas (solicitante, huella_ip).
grant select (id, negocio_id, servicio_id, servicio_nombre, duracion_min, precio, inicio, fin,
              estado, cliente_nombre, cliente_telefono, vence_en, creado_en, resuelto_en)
  on public.turnos to authenticated;
-- Sin INSERT, UPDATE ni DELETE para nadie: solo las funciones escriben.

alter table public.turnos enable row level security;

create policy turnos_leer_propios
  on public.turnos for select to authenticated
  using (public.es_miembro(negocio_id));

revoke all on function public.turno_ocupa(text, timestamptz)         from public, anon, authenticated;
revoke all on function public.normalizar_telefono(text)              from public, anon, authenticated;
revoke all on function public.validar_turno_nuevo()                  from public, anon, authenticated;
revoke all on function public.vencer_pendientes(uuid)                from public, anon, authenticated;
revoke all on function public.horarios_disponibles(text, uuid, date) from public, anon, authenticated;
revoke all on function public.pedir_turno(text, uuid, date, text, text, text) from public, anon, authenticated;
revoke all on function public.actualizar_turnos()                    from public, anon, authenticated;
revoke all on function public.responder_turno(uuid, text)            from public, anon, authenticated;
revoke all on function public.aceptar_turno(uuid)                    from public, anon, authenticated;
revoke all on function public.rechazar_turno(uuid)                   from public, anon, authenticated;

-- Los horarios libres los ve cualquiera (anon). Pedir un turno exige una sesión,
-- aunque sea anónima: así el captcha de Supabase Auth protege el pedido (T2).
grant execute on function public.horarios_disponibles(text, uuid, date) to anon, authenticated;
grant execute on function public.pedir_turno(text, uuid, date, text, text, text) to authenticated;
grant execute on function public.actualizar_turnos()                    to authenticated;
grant execute on function public.aceptar_turno(uuid)                    to authenticated;
grant execute on function public.rechazar_turno(uuid)                   to authenticated;
