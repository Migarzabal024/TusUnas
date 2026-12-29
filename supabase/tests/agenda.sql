-- Pruebas del hito 1.3: agenda, bloqueos y horarios disponibles (A1 a A10 de docs/hito-1-3.md).
-- Se ejecutan con psql dentro de una transacción que termina en ROLLBACK:
-- no dejan datos. Cualquier fallo corta la ejecución con un error.
--
--   psql "$DATABASE_URL" -v ON_ERROR_STOP=1 -f supabase/tests/agenda.sql

\set ON_ERROR_STOP on
\set uid_a '11111111-1111-1111-1111-111111111111'
\set uid_b '22222222-2222-2222-2222-222222222222'
\set uid_c '33333333-3333-3333-3333-333333333333'

begin;

create schema tests;
grant usage on schema tests to anon, authenticated;

create function tests.ok(p_cond boolean, p_msg text) returns void
language plpgsql as $$
begin
  if p_cond is not true then
    raise exception 'FALLO: %', p_msg;
  end if;
  raise notice 'ok - %', p_msg;
end $$;

create function tests.lanza(p_sql text, p_esperado text, p_msg text) returns void
language plpgsql as $$
declare v_err text;
begin
  begin
    execute p_sql;
  exception when others then
    v_err := sqlerrm;
  end;
  if v_err is null then
    raise exception 'FALLO (no lanzó error): %', p_msg;
  end if;
  if position(p_esperado in v_err) = 0 then
    raise exception 'FALLO (error distinto: "%"): %', v_err, p_msg;
  end if;
  raise notice 'ok - %', p_msg;
end $$;

create function tests.cuenta(p_sql text) returns bigint
language plpgsql as $$
declare n bigint;
begin
  execute 'select count(*) from (' || p_sql || ') t' into n;
  return n;
end $$;

create function tests.filas(p_sql text) returns bigint
language plpgsql as $$
declare n bigint;
begin
  execute p_sql;
  get diagnostics n = row_count;
  return n;
end $$;

grant execute on all functions in schema tests to anon, authenticated;

create function tests.como(p_user uuid) returns void
language plpgsql as $$
begin
  perform set_config('request.jwt.claims',
    json_build_object('sub', p_user, 'role', 'authenticated')::text, true);
  perform set_config('role', 'authenticated', true);
end $$;

insert into auth.users (id, email) values
  (:'uid_a', 'a@example.com'),
  (:'uid_b', 'b@example.com'),
  (:'uid_c', 'c@example.com');


-- Fechas de referencia, en la hora del negocio (Buenos Aires)
select set_config('tests.hoy', ((now() at time zone 'America/Argentina/Buenos_Aires')::date)::text, false);
select set_config('tests.d3', (current_setting('tests.hoy')::date + 3)::text, false);
select set_config('tests.dow3', extract(isodow from current_setting('tests.d3')::date)::text, false);
select set_config('tests.dow4', extract(isodow from current_setting('tests.d3')::date + 1)::text, false);
select set_config('tests.dow5', extract(isodow from current_setting('tests.d3')::date + 2)::text, false);
select set_config('tests.dow6', extract(isodow from current_setting('tests.d3')::date + 3)::text, false);
select set_config('tests.dowhoy', extract(isodow from current_setting('tests.hoy')::date)::text, false);

-- ---------------------------------------------------------------------------
-- Permisos generales (A1, A2)
-- ---------------------------------------------------------------------------
select tests.ok(
  not exists (
    select 1 from information_schema.role_table_grants
    where table_schema = 'public' and grantee in ('anon', 'PUBLIC')
  ),
  'A2 anon y PUBLIC no tienen permisos sobre ninguna tabla');
select tests.ok(
  (select array_agg(routine_name::text order by routine_name)
     from information_schema.routine_privileges
    where routine_schema = 'public' and grantee in ('anon', 'PUBLIC')
      and privilege_type = 'EXECUTE')
  = array['horarios_disponibles', 'pagina_publica'],
  'A2 anon solo puede ejecutar la página pública y sus horarios');
select tests.ok(
  not has_table_privilege('authenticated', 'public.bloqueos', 'insert')
  and not has_table_privilege('authenticated', 'public.bloqueos', 'update'),
  'A5 los bloqueos no se crean ni se editan a mano: solo con crear_bloqueo');
select tests.ok(
  not has_table_privilege('authenticated', 'public.horarios_atencion', 'update'),
  'A3 los rangos no se editan: se quitan y se cargan de nuevo');
select tests.ok(
  not has_column_privilege('authenticated', 'public.negocios', 'agenda_estado', 'update'),
  'A4 agenda_estado solo cambia con habilitar_agenda y pausar_agenda');
select tests.ok(
  not has_column_privilege('authenticated', 'public.horarios_atencion', 'id', 'insert'),
  'no se elige el id de un rango');
select tests.ok(
  (select bool_and(c.relrowsecurity)
   from pg_class c join pg_namespace n on n.oid = c.relnamespace
   where n.nspname = 'public' and c.relkind = 'r'),
  'todas las tablas de public tienen RLS activada');

set local role anon;
select set_config('request.jwt.claims', '', true);
select tests.lanza('select * from public.horarios_atencion', 'permission denied', 'A2 anon no lee horarios_atencion');
select tests.lanza('select * from public.bloqueos', 'permission denied', 'A2 anon no lee bloqueos');
select tests.lanza($$select public.habilitar_agenda()$$, 'permission denied', 'A2 anon no habilita la agenda');
select tests.lanza($$select public.pausar_agenda()$$, 'permission denied', 'A2 anon no pausa la agenda');
select tests.lanza($$select public.crear_bloqueo(current_date, 540, current_date, 600)$$, 'permission denied',
  'A2 anon no crea bloqueos');
select tests.ok(public.horarios_disponibles('nada', gen_random_uuid(), current_date) = '[]'::jsonb,
  'anon puede pedir horarios (lista vacía si no hay nada)');
reset role;

-- ---------------------------------------------------------------------------
-- Profesional A: rangos de atención (A3, A4)
-- ---------------------------------------------------------------------------
select tests.como(:'uid_a');
select public.crear_negocio('Uñas de Carito', 'carito');
select set_config('tests.negocio_a', (select id::text from public.negocios), false);

select tests.ok((select agenda_estado from public.negocios) = 'pausada', 'A4 la agenda empieza pausada');
select tests.lanza($$select public.habilitar_agenda()$$, 'falta_horario',
  'A4 no se habilita la agenda sin ningún rango de atención');

select tests.lanza(format($$insert into public.horarios_atencion (negocio_id, dia_semana, desde_min, hasta_min) values (%L, 0, 540, 600)$$, current_setting('tests.negocio_a')), 'check', 'A3 día 0 inválido');
select tests.lanza(format($$insert into public.horarios_atencion (negocio_id, dia_semana, desde_min, hasta_min) values (%L, 8, 540, 600)$$, current_setting('tests.negocio_a')), 'check', 'A3 día 8 inválido');
select tests.lanza(format($$insert into public.horarios_atencion (negocio_id, dia_semana, desde_min, hasta_min) values (%L, 1, 545, 600)$$, current_setting('tests.negocio_a')), 'check', 'A3 el inicio debe ser múltiplo de 15');
select tests.lanza(format($$insert into public.horarios_atencion (negocio_id, dia_semana, desde_min, hasta_min) values (%L, 1, 540, 605)$$, current_setting('tests.negocio_a')), 'check', 'A3 el fin debe ser múltiplo de 15');
select tests.lanza(format($$insert into public.horarios_atencion (negocio_id, dia_semana, desde_min, hasta_min) values (%L, 1, 600, 600)$$, current_setting('tests.negocio_a')), 'check', 'A3 el fin debe ser posterior al inicio');
select tests.lanza(format($$insert into public.horarios_atencion (negocio_id, dia_semana, desde_min, hasta_min) values (%L, 1, 660, 600)$$, current_setting('tests.negocio_a')), 'check', 'A3 un rango al revés se rechaza');
select tests.lanza(format($$insert into public.horarios_atencion (negocio_id, dia_semana, desde_min, hasta_min) values (%L, 1, 540, 1455)$$, current_setting('tests.negocio_a')), 'check', 'A3 no pasa de las 24 h');
select tests.lanza(format($$insert into public.horarios_atencion (negocio_id, dia_semana, desde_min, hasta_min) values (%L, 1, 1440, 1440)$$, current_setting('tests.negocio_a')), 'check', 'A3 no empieza a las 24 h');

-- dos rangos el mismo día, separados
select tests.ok(tests.filas(format($$insert into public.horarios_atencion (negocio_id, dia_semana, desde_min, hasta_min) values (%L, %s, 540, 720), (%L, %s, 900, 1020)$$,
  current_setting('tests.negocio_a'), current_setting('tests.dow3'), current_setting('tests.negocio_a'), current_setting('tests.dow3'))) = 2,
  'A3 A carga mañana (9 a 12) y tarde (15 a 17) en el mismo día');
select tests.lanza(format($$insert into public.horarios_atencion (negocio_id, dia_semana, desde_min, hasta_min) values (%L, %s, 600, 660)$$, current_setting('tests.negocio_a'), current_setting('tests.dow3')),
  'rango_superpuesto', 'A3 un rango dentro de otro se rechaza');
select tests.lanza(format($$insert into public.horarios_atencion (negocio_id, dia_semana, desde_min, hasta_min) values (%L, %s, 480, 560)$$, current_setting('tests.negocio_a'), current_setting('tests.dow3')),
  'rango_superpuesto', 'A3 un rango que pisa el comienzo de otro se rechaza');
select tests.lanza(format($$insert into public.horarios_atencion (negocio_id, dia_semana, desde_min, hasta_min) values (%L, %s, 700, 960)$$, current_setting('tests.negocio_a'), current_setting('tests.dow3')),
  'rango_superpuesto', 'A3 un rango que cubre dos rangos se rechaza');

-- rangos pegados en otro día
select tests.ok(tests.filas(format($$insert into public.horarios_atencion (negocio_id, dia_semana, desde_min, hasta_min) values (%L, %s, 540, 720), (%L, %s, 720, 900)$$,
  current_setting('tests.negocio_a'), current_setting('tests.dow5'), current_setting('tests.negocio_a'), current_setting('tests.dow5'))) = 2,
  'A3 se admiten rangos pegados (9 a 12 y 12 a 15)');

-- máximo de 5 por día
select tests.ok(tests.filas(format($$insert into public.horarios_atencion (negocio_id, dia_semana, desde_min, hasta_min)
  select %L, %s, d, d + 60 from unnest(array[0, 120, 240, 360, 480]) d$$,
  current_setting('tests.negocio_a'), current_setting('tests.dow6'))) = 5,
  'A3 se cargan 5 rangos en un día');
select tests.lanza(format($$insert into public.horarios_atencion (negocio_id, dia_semana, desde_min, hasta_min) values (%L, %s, 600, 660)$$, current_setting('tests.negocio_a'), current_setting('tests.dow6')),
  'demasiados_rangos', 'A3 no más de 5 rangos por día');

-- Sin publicar ni habilitar no hay horarios
select tests.ok(tests.filas(format($$insert into public.servicios (negocio_id, nombre, duracion_min, precio) values (%L, 'Semipermanente', 60, 18000), (%L, 'Esmaltado', 30, 9000)$$,
  current_setting('tests.negocio_a'), current_setting('tests.negocio_a'))) = 2, 'A carga dos servicios (60 y 30 min)');
select set_config('tests.srv60', (select id::text from public.servicios where nombre = 'Semipermanente'), false);
select set_config('tests.srv30', (select id::text from public.servicios where nombre = 'Esmaltado'), false);
reset role;

select tests.ok(public.horarios_disponibles('carito', current_setting('tests.srv60')::uuid, current_setting('tests.d3')::date) = '[]'::jsonb,
  'A7 con la página sin publicar no hay horarios');

select tests.como(:'uid_a');
select public.publicar_negocio();
reset role;
select tests.ok(public.horarios_disponibles('carito', current_setting('tests.srv60')::uuid, current_setting('tests.d3')::date) = '[]'::jsonb,
  'A7 con la agenda pausada no hay horarios');

-- ---------------------------------------------------------------------------
-- Habilitar la agenda (A4)
-- ---------------------------------------------------------------------------
select tests.como(:'uid_a');
select tests.ok((public.habilitar_agenda()).agenda_estado = 'habilitada', 'A4 A habilita su agenda con rangos cargados');
select tests.ok((public.habilitar_agenda()).agenda_estado = 'habilitada', 'habilitar dos veces no rompe nada');
select tests.lanza($$update public.negocios set agenda_estado = 'pausada'$$, 'permission denied',
  'A4 A no cambia el estado de la agenda con un UPDATE');
select tests.lanza($$delete from public.horarios_atencion$$, 'agenda_sin_horarios',
  'A4 no se quitan todos los rangos con la agenda habilitada');
select tests.ok(tests.cuenta('select 1 from public.horarios_atencion') = 9, 'tras el intento siguen los 9 rangos');
select tests.ok(
  tests.filas(format($$delete from public.horarios_atencion where dia_semana = %s$$, current_setting('tests.dow6'))) = 5,
  'A4 se pueden quitar rangos mientras queden otros');
reset role;

-- ---------------------------------------------------------------------------
-- Horarios disponibles (A7, A8, A9, A10)
-- ---------------------------------------------------------------------------
set local role anon;
select set_config('request.jwt.claims', '', true);

select tests.ok((public.pagina_publica('carito') ->> 'agenda_habilitada')::boolean, 'A10 la página pública informa que la agenda está habilitada');

select tests.ok(
  jsonb_array_length(public.horarios_disponibles('carito', current_setting('tests.srv60')::uuid, current_setting('tests.d3')::date)) = 14,
  'un servicio de 60 min tiene 14 inicios posibles (9 de mañana y 5 de tarde)');
select tests.ok(
  public.horarios_disponibles('carito', current_setting('tests.srv60')::uuid, current_setting('tests.d3')::date) ->> 0 = '09:00'
  and public.horarios_disponibles('carito', current_setting('tests.srv60')::uuid, current_setting('tests.d3')::date) ->> 8 = '11:00'
  and public.horarios_disponibles('carito', current_setting('tests.srv60')::uuid, current_setting('tests.d3')::date) ->> 9 = '15:00'
  and public.horarios_disponibles('carito', current_setting('tests.srv60')::uuid, current_setting('tests.d3')::date) ->> 13 = '16:00',
  'el último inicio de cada rango deja entrar el servicio completo (11:00 y 16:00)');
select tests.ok(
  jsonb_array_length(public.horarios_disponibles('carito', current_setting('tests.srv30')::uuid, current_setting('tests.d3')::date)) = 18,
  'un servicio de 30 min tiene 18 inicios posibles');
select tests.ok(
  public.horarios_disponibles('carito', current_setting('tests.srv60')::uuid, (current_setting('tests.d3')::date + 1)) = '[]'::jsonb,
  'un día sin rangos no tiene horarios');
select tests.ok(
  jsonb_array_length(public.horarios_disponibles('carito', current_setting('tests.srv60')::uuid, (current_setting('tests.d3')::date + 2))) = 18
  and public.horarios_disponibles('carito', current_setting('tests.srv60')::uuid, (current_setting('tests.d3')::date + 2)) ? '11:00'
  and public.horarios_disponibles('carito', current_setting('tests.srv60')::uuid, (current_setting('tests.d3')::date + 2)) ? '12:00',
  'rangos pegados: 18 inicios, sin repetidos');
select tests.ok(
  public.horarios_disponibles('  CARITO ', current_setting('tests.srv60')::uuid, current_setting('tests.d3')::date) <> '[]'::jsonb,
  'el slug se busca sin importar mayúsculas');

-- Fechas fuera de rango (A9)
select tests.ok(public.horarios_disponibles('carito', current_setting('tests.srv60')::uuid, current_setting('tests.hoy')::date - 1) = '[]'::jsonb,
  'A9 una fecha pasada no tiene horarios');
select tests.ok(public.horarios_disponibles('carito', current_setting('tests.srv60')::uuid, current_setting('tests.hoy')::date + 61) = '[]'::jsonb,
  'A9 más allá de 60 días no hay horarios');
select tests.ok(public.horarios_disponibles('carito', current_setting('tests.srv60')::uuid, null) = '[]'::jsonb,
  'una fecha nula no tiene horarios');
select tests.ok(public.horarios_disponibles('carito', null, current_setting('tests.d3')::date) = '[]'::jsonb,
  'un servicio nulo no tiene horarios');
select tests.ok(public.horarios_disponibles(null, current_setting('tests.srv60')::uuid, current_setting('tests.d3')::date) = '[]'::jsonb,
  'un slug nulo no tiene horarios');
select tests.ok(public.horarios_disponibles('otro-negocio', current_setting('tests.srv60')::uuid, current_setting('tests.d3')::date) = '[]'::jsonb,
  'un negocio inexistente no tiene horarios');
reset role;

-- Horarios del día de hoy: ninguno pasado (A8)
select tests.como(:'uid_a');
select tests.ok(tests.filas(format($$insert into public.horarios_atencion (negocio_id, dia_semana, desde_min, hasta_min) values (%L, %s, 0, 1440)$$,
  current_setting('tests.negocio_a'), current_setting('tests.dowhoy'))) = 1, 'A3 un rango de todo el día (0 a 24 h) es válido');
reset role;
select tests.ok(
  (select coalesce(bool_and(
      ((current_setting('tests.hoy')::date::timestamp + e::time) at time zone 'America/Argentina/Buenos_Aires') > now()), true)
   from jsonb_array_elements_text(
     public.horarios_disponibles('carito', current_setting('tests.srv30')::uuid, current_setting('tests.hoy')::date)) e),
  'A8 hoy no se ofrece ningún horario que ya pasó');
select tests.ok(
  jsonb_array_length(public.horarios_disponibles('carito', current_setting('tests.srv30')::uuid, current_setting('tests.hoy')::date)) < 96,
  'A8 hoy hay menos inicios que en un día completo (ya pasó parte del día)' ) where (now() at time zone 'America/Argentina/Buenos_Aires')::time > '00:30';

-- ---------------------------------------------------------------------------
-- Bloqueos (A5, A6, A7)
-- ---------------------------------------------------------------------------
select tests.como(:'uid_a');

select tests.lanza(format($$insert into public.bloqueos (negocio_id, desde, hasta) values (%L, now(), now() + interval '1 hour')$$, current_setting('tests.negocio_a')),
  'permission denied', 'A5 no se inserta un bloqueo a mano');
select tests.lanza(format($$select public.crear_bloqueo(%L, 545, %L, 600)$$, current_setting('tests.d3'), current_setting('tests.d3')),
  'bloqueo_invalido', 'A5 la hora de inicio debe ser múltiplo de 15');
select tests.lanza(format($$select public.crear_bloqueo(%L, 540, %L, 610)$$, current_setting('tests.d3'), current_setting('tests.d3')),
  'bloqueo_invalido', 'A5 la hora de fin debe ser múltiplo de 15');
select tests.lanza(format($$select public.crear_bloqueo(%L, 1440, %L, 1440)$$, current_setting('tests.d3'), current_setting('tests.d3')),
  'bloqueo_invalido', 'A5 el inicio no puede ser a las 24 h');
select tests.lanza(format($$select public.crear_bloqueo(%L, 600, %L, 600)$$, current_setting('tests.d3'), current_setting('tests.d3')),
  'bloqueo_invalido', 'A5 el fin debe ser posterior al inicio');
select tests.lanza(format($$select public.crear_bloqueo(%L, 600, %L, 540)$$, current_setting('tests.d3'), current_setting('tests.d3')),
  'bloqueo_invalido', 'A5 un bloqueo al revés se rechaza');
select tests.lanza(format($$select public.crear_bloqueo(%L, 600, %L, 660)$$, (current_setting('tests.d3')::date + 1), current_setting('tests.d3')),
  'bloqueo_invalido', 'A5 un bloqueo que termina antes de empezar (por fechas) se rechaza');
select tests.lanza(format($$select public.crear_bloqueo(null, 540, %L, 600)$$, current_setting('tests.d3')),
  'bloqueo_invalido', 'A5 la fecha es obligatoria');
select tests.lanza(format($$select public.crear_bloqueo(%L, 540, %L, 600)$$, (current_setting('tests.hoy')::date - 1), (current_setting('tests.hoy')::date - 1)),
  'bloqueo_pasado', 'A5 no se carga un bloqueo que ya terminó');
select tests.lanza(format($$select public.crear_bloqueo(%L, 0, %L, 15)$$, current_setting('tests.hoy'), (current_setting('tests.hoy')::date + 400)),
  'bloqueo_invalido', 'A5 un bloqueo no puede durar más de 366 días');
select tests.lanza(format($$select public.crear_bloqueo(%L, 540, %L, 600, %L)$$, current_setting('tests.d3'), current_setting('tests.d3'), repeat('x', 101)),
  'bloqueo_invalido', 'A5 el motivo no pasa de 100 caracteres');

-- Un bloqueo de 10:00 a 11:00 de pared (A6: zona horaria del negocio)
select set_config('tests.bloq1', (public.crear_bloqueo(current_setting('tests.d3')::date, 600, current_setting('tests.d3')::date, 660, '  Trámite ')).id::text, false);
select tests.ok((select motivo from public.bloqueos where id = current_setting('tests.bloq1')::uuid) = 'Trámite', 'el motivo se guarda sin espacios sobrantes');
select tests.ok(
  (select desde at time zone 'UTC' from public.bloqueos where id = current_setting('tests.bloq1')::uuid)
    = (current_setting('tests.d3')::date::timestamp + interval '13 hours'),
  'A6 las 10:00 de Buenos Aires se guardan como 13:00 UTC');
select tests.ok(
  (select hasta - desde from public.bloqueos where id = current_setting('tests.bloq1')::uuid) = interval '1 hour',
  'el bloqueo dura una hora');
select tests.ok(
  (public.crear_bloqueo(current_setting('tests.d3')::date, 0, current_setting('tests.d3')::date, 1440, '')).motivo is null,
  'un motivo vacío se guarda como nulo; y 24:00 como fin es válido');
reset role;

set local role anon;
select tests.ok(
  public.horarios_disponibles('carito', current_setting('tests.srv60')::uuid, current_setting('tests.d3')::date) = '[]'::jsonb,
  'A7 con el día entero bloqueado no hay horarios');
reset role;

select tests.como(:'uid_a');
select tests.ok(tests.filas(format($$delete from public.bloqueos where id <> %L$$, current_setting('tests.bloq1'))) = 1,
  'A borra el bloqueo del día entero');
reset role;

set local role anon;
select tests.ok(
  jsonb_array_length(public.horarios_disponibles('carito', current_setting('tests.srv60')::uuid, current_setting('tests.d3')::date)) = 7,
  'A7 con 10 a 11 bloqueado quedan 7 inicios (9:00, 11:00 y 5 de la tarde)');
select tests.ok(
  public.horarios_disponibles('carito', current_setting('tests.srv60')::uuid, current_setting('tests.d3')::date) ?& array['09:00', '11:00', '15:00']
  and not (public.horarios_disponibles('carito', current_setting('tests.srv60')::uuid, current_setting('tests.d3')::date) ?| array['09:15', '10:00', '10:45']),
  'A7 9:00 (termina justo a las 10:00) y 11:00 (empieza justo cuando termina el bloqueo) se ofrecen; 9:15 y 10:00 no');
select tests.ok(
  jsonb_array_length(public.horarios_disponibles('carito', current_setting('tests.srv30')::uuid, current_setting('tests.d3')::date)) = 13,
  'A7 el servicio de 30 min pierde solo los 5 inicios que se pisan con el bloqueo');
select tests.ok(
  jsonb_array_length(public.horarios_disponibles('carito', current_setting('tests.srv60')::uuid, (current_setting('tests.d3')::date + 2))) = 18,
  'el bloqueo de un día no afecta a otros días');
reset role;

-- Servicio quitado y servicio de otro negocio
select tests.como(:'uid_a');
select tests.ok(tests.filas(format($$update public.servicios set activo = false where id = %L$$, current_setting('tests.srv30'))) = 1, 'A quita el servicio de 30 min');
reset role;
select tests.ok(public.horarios_disponibles('carito', current_setting('tests.srv30')::uuid, current_setting('tests.d3')::date) = '[]'::jsonb,
  'un servicio quitado no tiene horarios');

-- ---------------------------------------------------------------------------
-- Profesional B: aislamiento (A1)
-- ---------------------------------------------------------------------------
select tests.como(:'uid_b');
select tests.ok(tests.cuenta('select 1 from public.horarios_atencion') = 0, 'A1 B no ve rangos ajenos');
select tests.ok(tests.cuenta('select 1 from public.bloqueos') = 0, 'A1 B no ve bloqueos ajenos');
select tests.lanza($$select public.habilitar_agenda()$$, 'sin_negocio', 'B sin negocio no habilita agenda');
select tests.lanza($$select public.crear_bloqueo(current_date + 3, 540, current_date + 3, 600)$$, 'sin_negocio', 'B sin negocio no crea bloqueos');
select tests.lanza(format($$insert into public.horarios_atencion (negocio_id, dia_semana, desde_min, hasta_min) values (%L, 2, 540, 600)$$, current_setting('tests.negocio_a')),
  'row-level security', 'A1 B no carga rangos en el negocio de A');
select tests.ok(tests.filas(format($$delete from public.horarios_atencion where negocio_id = %L$$, current_setting('tests.negocio_a'))) = 0,
  'A1 B no borra rangos de A (0 filas)');
select tests.ok(tests.filas(format($$delete from public.bloqueos where negocio_id = %L$$, current_setting('tests.negocio_a'))) = 0,
  'A1 B no borra bloqueos de A (0 filas)');

select public.crear_negocio('Barbería Norte', 'barberia-norte');
select tests.lanza($$select public.habilitar_agenda()$$, 'falta_horario', 'B no habilita sin rangos');
select tests.ok(tests.filas(format($$insert into public.horarios_atencion (negocio_id, dia_semana, desde_min, hasta_min) values ((select id from public.negocios), %s, 540, 600)$$, current_setting('tests.dow3'))) = 1,
  'B carga su rango (puede coincidir con los de A)');
select tests.ok((public.habilitar_agenda()).agenda_estado = 'habilitada', 'B habilita su agenda');
select tests.ok((public.crear_bloqueo(current_setting('tests.d3')::date, 540, current_setting('tests.d3')::date, 570)).negocio_id = (select id from public.negocios),
  'B crea un bloqueo propio');
select tests.ok(tests.cuenta('select 1 from public.bloqueos') = 1 and tests.cuenta('select 1 from public.horarios_atencion') = 1,
  'A1 B ve solo lo suyo');
reset role;

select tests.como(:'uid_a');
select tests.ok(tests.cuenta('select 1 from public.bloqueos') = 1, 'A1 A sigue viendo solo su bloqueo');
select tests.ok(tests.cuenta('select 1 from public.horarios_atencion') = 5, 'A1 A sigue viendo solo sus 5 rangos');

-- Límite de bloqueos (A5)
select tests.ok(
  (select count(public.crear_bloqueo(current_setting('tests.hoy')::date + 30, 540, current_setting('tests.hoy')::date + 30, 555))
     from generate_series(1, 199)) = 199,
  'A llega a 200 bloqueos');
select tests.lanza(format($$select public.crear_bloqueo(%L, 540, %L, 555)$$, (current_setting('tests.hoy')::date + 31), (current_setting('tests.hoy')::date + 31)),
  'demasiados_bloqueos', 'A5 no más de 200 bloqueos por negocio');
reset role;

-- ---------------------------------------------------------------------------
-- Pausar y despublicar (A4, A7, A10)
-- ---------------------------------------------------------------------------
select tests.como(:'uid_a');
select tests.ok((public.pausar_agenda()).agenda_estado = 'pausada', 'A4 A pausa su agenda');
reset role;
set local role anon;
select tests.ok(not (public.pagina_publica('carito') ->> 'agenda_habilitada')::boolean, 'A10 la página pública informa que la agenda está pausada');
select tests.ok(
  public.horarios_disponibles('carito', current_setting('tests.srv60')::uuid, current_setting('tests.d3')::date) = '[]'::jsonb,
  'A7 con la agenda pausada no hay horarios');
reset role;

select tests.como(:'uid_a');
select tests.ok(tests.filas('delete from public.horarios_atencion') = 5, 'con la agenda pausada se pueden quitar todos los rangos');
select tests.lanza($$select public.habilitar_agenda()$$, 'falta_horario', 'y ya no se puede volver a habilitar sin rangos');
reset role;

rollback;

\echo
\echo 'TODAS LAS PRUEBAS DEL HITO 1.3 PASARON'
