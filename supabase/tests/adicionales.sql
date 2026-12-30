-- Pruebas del hito 1.5: adicionales y carga rápida de la semana (D1 a D10 de docs/hito-1-5.md).
-- Se ejecutan con psql dentro de una transacción que termina en ROLLBACK:
-- no dejan datos. Cualquier fallo corta la ejecución con un error.
--
--   psql "$DATABASE_URL" -v ON_ERROR_STOP=1 -f supabase/tests/adicionales.sql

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

-- Sesión anónima (la que usa una clienta): rol authenticated con is_anonymous = true.
-- p_ip simula la cabecera x-forwarded-for que agrega Supabase (vacío = sin dato).
create function tests.como_anonima(p_user uuid, p_ip text default '') returns void
language plpgsql as $$
begin
  perform set_config('request.jwt.claims',
    json_build_object('sub', p_user, 'role', 'authenticated', 'is_anonymous', true)::text, true);
  perform set_config('request.headers',
    case when p_ip = '' then '{}' else json_build_object('x-forwarded-for', p_ip)::text end, true);
  perform set_config('role', 'authenticated', true);
end $$;

grant execute on function tests.como_anonima(uuid, text) to anon, authenticated;

insert into auth.users (id, email) values
  (:'uid_a', 'a@example.com'),
  (:'uid_b', 'b@example.com'),
  (:'uid_c', 'c@example.com');



\set c1 '00000000-0000-0000-0000-000000000001'
\set c2 '00000000-0000-0000-0000-000000000002'
\set c3 '00000000-0000-0000-0000-000000000003'
\set c4 '00000000-0000-0000-0000-000000000004'
\set c5 '00000000-0000-0000-0000-000000000005'
\set c6 '00000000-0000-0000-0000-000000000006'
\set c7 '00000000-0000-0000-0000-000000000007'
\set c8 '00000000-0000-0000-0000-000000000008'
\set c9 '00000000-0000-0000-0000-000000000009'

-- Fechas de referencia, en la hora del negocio (Buenos Aires)
select set_config('tests.hoy', ((now() at time zone 'America/Argentina/Buenos_Aires')::date)::text, false);
select set_config('tests.d3', (current_setting('tests.hoy')::date + 3)::text, false);
select set_config('tests.d5', (current_setting('tests.hoy')::date + 5)::text, false);
select set_config('tests.dow3', extract(isodow from current_setting('tests.d3')::date)::text, false);
select set_config('tests.dow5', extract(isodow from current_setting('tests.d5')::date)::text, false);
select set_config('tests.dowhoy', extract(isodow from current_setting('tests.hoy')::date)::text, false);

-- ---------------------------------------------------------------------------
-- Preparación: A (carito) con agenda y servicios; B y C son otros negocios
-- ---------------------------------------------------------------------------
select tests.como(:'uid_a');
select public.crear_negocio('Uñas de Carito', 'carito');
select set_config('tests.negocio_a', (select id::text from public.negocios), false);
insert into public.servicios (negocio_id, nombre, duracion_min, precio) values
  (current_setting('tests.negocio_a')::uuid, 'Semipermanente', 60, 18000),
  (current_setting('tests.negocio_a')::uuid, 'Esmaltado', 30, 9000),
  (current_setting('tests.negocio_a')::uuid, 'Larga', 480, 50000);
select set_config('tests.srv60', (select id::text from public.servicios where nombre = 'Semipermanente'), false);
select set_config('tests.srv30', (select id::text from public.servicios where nombre = 'Esmaltado'), false);
select set_config('tests.srv480', (select id::text from public.servicios where nombre = 'Larga'), false);
insert into public.horarios_atencion (negocio_id, dia_semana, desde_min, hasta_min)
select current_setting('tests.negocio_a')::uuid, d, a, b
from (values
  (current_setting('tests.dow3')::int, 540, 720), (current_setting('tests.dow3')::int, 900, 1020),
  (current_setting('tests.dow5')::int, 540, 720)
) v(d, a, b);
select public.publicar_negocio();
select public.habilitar_agenda();
reset role;

select tests.como(:'uid_b');
select public.crear_negocio('Barbería Norte', 'barberia-norte');
select set_config('tests.negocio_b', (select id::text from public.negocios), false);
reset role;

-- ---------------------------------------------------------------------------
-- D1: permisos y aislamiento
-- ---------------------------------------------------------------------------
select tests.ok(
  not exists (select 1 from information_schema.role_table_grants
              where table_schema = 'public' and grantee in ('anon', 'PUBLIC')),
  'D1 anon y PUBLIC no tienen permisos sobre ninguna tabla');
select tests.ok(
  (select array_agg(routine_name::text order by routine_name)
     from information_schema.routine_privileges
    where routine_schema = 'public' and grantee in ('anon', 'PUBLIC') and privilege_type = 'EXECUTE')
  = array['horarios_disponibles', 'pagina_publica'],
  'D1 anon sigue pudiendo ejecutar solo la página pública y sus horarios');
select tests.ok(
  (select bool_and(c.relrowsecurity)
   from pg_class c join pg_namespace n on n.oid = c.relnamespace
   where n.nspname = 'public' and c.relkind = 'r'),
  'D1 todas las tablas de public tienen RLS activada (incluida adicionales)');
select tests.ok(
  not has_table_privilege('authenticated', 'public.adicionales', 'delete')
  and has_table_privilege('authenticated', 'public.adicionales', 'select'),
  'D3 nadie puede borrar adicionales; solo se desactivan');
select tests.ok(
  has_column_privilege('authenticated', 'public.turnos', 'adicionales', 'select')
  and not has_column_privilege('authenticated', 'public.turnos', 'solicitante', 'select')
  and not has_table_privilege('authenticated', 'public.turnos', 'insert'),
  'D6 la profesional lee los adicionales de cada turno; sigue sin ver datos internos ni escribir turnos');

set local role anon;
select set_config('request.jwt.claims', '', true);
select tests.lanza('select * from public.adicionales', 'permission denied', 'D1 anon no lee adicionales');
select tests.lanza('insert into public.adicionales (negocio_id, nombre, precio_extra) values (gen_random_uuid(), ''X'', 1)',
  'permission denied', 'D1 anon no crea adicionales');
reset role;

-- ---------------------------------------------------------------------------
-- D2: validaciones al crear
-- ---------------------------------------------------------------------------
select tests.como(:'uid_a');
insert into public.adicionales (negocio_id, nombre, precio_extra, duracion_extra_min) values
  (current_setting('tests.negocio_a')::uuid, '  Diseño de uñas ', 3000, 30),
  (current_setting('tests.negocio_a')::uuid, 'Retiro de esmalte', 2000, 15),
  (current_setting('tests.negocio_a')::uuid, 'Decoración con piedras', 1500, 0),
  (current_setting('tests.negocio_a')::uuid, 'Largo extra', 0, 60);
select set_config('tests.diseno', (select id::text from public.adicionales where nombre = 'Diseño de uñas'), false);
select set_config('tests.retiro', (select id::text from public.adicionales where nombre = 'Retiro de esmalte'), false);
select set_config('tests.piedras', (select id::text from public.adicionales where nombre = 'Decoración con piedras'), false);
select set_config('tests.largo', (select id::text from public.adicionales where nombre = 'Largo extra'), false);

select tests.ok((select count(*) from public.adicionales) = 4, 'D2 la profesional crea adicionales (con precio, con tiempo o con ambos)');
select tests.ok((select nombre from public.adicionales where id = current_setting('tests.diseno')::uuid) = 'Diseño de uñas',
  'D2 el nombre se guarda sin espacios sobrantes');
select tests.ok(
  (select precio_extra from public.adicionales where nombre = 'Largo extra') = 0
  and (select duracion_extra_min from public.adicionales where nombre = 'Decoración con piedras') = 0,
  'D2 puede ser solo tiempo (precio 0) o solo precio (tiempo 0)');

select tests.lanza(format($$insert into public.adicionales (negocio_id, nombre, precio_extra, duracion_extra_min) values (%L, 'A', 100, 0)$$, current_setting('tests.negocio_a')),
  'violates check constraint', 'D2 nombre de 1 letra se rechaza');
select tests.lanza(format($$insert into public.adicionales (negocio_id, nombre, precio_extra, duracion_extra_min) values (%L, %L, 100, 0)$$, current_setting('tests.negocio_a'), repeat('x', 81)),
  'violates check constraint', 'D2 nombre de más de 80 caracteres se rechaza');
select tests.lanza(format($$insert into public.adicionales (negocio_id, nombre, precio_extra, duracion_extra_min) values (%L, 'Negativo', -1, 15)$$, current_setting('tests.negocio_a')),
  'violates check constraint', 'D2 precio negativo se rechaza');
select tests.lanza(format($$insert into public.adicionales (negocio_id, nombre, precio_extra, duracion_extra_min) values (%L, 'Carísimo', 99999999.5, 15)$$, current_setting('tests.negocio_a')),
  'violates check constraint', 'D2 precio mayor a 99.999.999 se rechaza');
select tests.lanza(format($$insert into public.adicionales (negocio_id, nombre, precio_extra, duracion_extra_min) values (%L, 'Raro', 100, 10)$$, current_setting('tests.negocio_a')),
  'violates check constraint', 'D2 el tiempo extra va de a 15 minutos');
select tests.lanza(format($$insert into public.adicionales (negocio_id, nombre, precio_extra, duracion_extra_min) values (%L, 'Eterno', 100, 255)$$, current_setting('tests.negocio_a')),
  'violates check constraint', 'D2 el tiempo extra no pasa de 240 minutos');
select tests.lanza(format($$insert into public.adicionales (negocio_id, nombre, precio_extra, duracion_extra_min) values (%L, 'Negativo2', 100, -15)$$, current_setting('tests.negocio_a')),
  'violates check constraint', 'D2 el tiempo extra no puede ser negativo');
select tests.lanza(format($$insert into public.adicionales (negocio_id, nombre, precio_extra, duracion_extra_min) values (%L, 'Nada', 0, 0)$$, current_setting('tests.negocio_a')),
  'violates check constraint', 'D2 un adicional que no suma ni precio ni tiempo se rechaza');

-- D3: nombres únicos entre activos; desactivar en vez de borrar
select tests.lanza(format($$insert into public.adicionales (negocio_id, nombre, precio_extra, duracion_extra_min) values (%L, ' diseño DE uñas', 500, 15)$$, current_setting('tests.negocio_a')),
  'adicionales_nombre_activo_unico', 'D3 no puede haber dos adicionales activos con el mismo nombre (sin importar mayúsculas)');
select tests.lanza('delete from public.adicionales', 'permission denied', 'D3 no se puede borrar un adicional');
update public.adicionales set activo = false where nombre = 'Largo extra';
select tests.ok((select count(*) from public.adicionales where not activo) = 1, 'D3 se desactiva un adicional');
insert into public.adicionales (negocio_id, nombre, precio_extra, duracion_extra_min)
  values (current_setting('tests.negocio_a')::uuid, 'Largo extra', 4000, 60);
select set_config('tests.largo2', (select id::text from public.adicionales where nombre = 'Largo extra' and activo), false);
select tests.ok((select count(*) from public.adicionales where nombre = 'Largo extra') = 2,
  'D3 un nombre desactivado se puede volver a usar, y el viejo queda guardado');
select tests.lanza(format($$update public.adicionales set nombre = 'x' where id = %L$$, current_setting('tests.diseno')),
  'violates check constraint', 'D2 al editar también se validan las reglas');
select tests.lanza(format($$update public.adicionales set negocio_id = %L where id = %L$$, current_setting('tests.negocio_b'), current_setting('tests.diseno')),
  'permission denied', 'D1 no se puede mover un adicional a otro negocio');
reset role;

-- D1: aislamiento. B no ve ni toca lo de A; una sesión anónima tampoco.
select tests.como(:'uid_b');
select tests.ok((select count(*) from public.adicionales) = 0, 'D1 otro negocio no ve adicionales ajenos');
select tests.lanza(format($$insert into public.adicionales (negocio_id, nombre, precio_extra, duracion_extra_min) values (%L, 'Intruso', 100, 15)$$, current_setting('tests.negocio_a')),
  'row-level security', 'D1 otro negocio no puede crear adicionales en el negocio ajeno');
select tests.ok(tests.filas(format($$update public.adicionales set precio_extra = 1 where id = %L$$, current_setting('tests.diseno'))) = 0,
  'D1 otro negocio no puede editar adicionales ajenos');
insert into public.adicionales (negocio_id, nombre, precio_extra, duracion_extra_min)
  values (current_setting('tests.negocio_b')::uuid, 'Barba', 2500, 15);
select set_config('tests.barba', (select id::text from public.adicionales), false);
reset role;
select tests.como_anonima(:'c9', '');
select tests.ok((select count(*) from public.adicionales) = 0, 'D1 una sesión anónima (clienta) no lee la tabla de adicionales');
reset role;

-- ---------------------------------------------------------------------------
-- D5: la página pública muestra los adicionales activos
-- ---------------------------------------------------------------------------
set local role anon;
select set_config('request.jwt.claims', '', true);
select set_config('tests.pagina', public.pagina_publica('carito')::text, false);
select set_config('tests.slots60', public.horarios_disponibles('carito', current_setting('tests.srv60')::uuid, current_setting('tests.d3')::date)::text, false);
reset role;

select tests.ok(jsonb_array_length(current_setting('tests.pagina')::jsonb -> 'adicionales') = 4,
  'D5 la página pública lista solo los adicionales activos (4, sin el desactivado)');
select tests.ok(
  (select array_agg(k order by k) from jsonb_object_keys((current_setting('tests.pagina')::jsonb -> 'adicionales') -> 0) k)
  = array['duracion_extra_min', 'id', 'nombre', 'precio_extra'],
  'D5 de cada adicional se muestra solo id, nombre, precio y tiempo extra');
select tests.ok(
  (current_setting('tests.pagina')::jsonb -> 'adicionales') @> jsonb_build_array(jsonb_build_object(
    'id', current_setting('tests.largo2'), 'nombre', 'Largo extra', 'precio_extra', 4000.00, 'duracion_extra_min', 60))
  and not (current_setting('tests.pagina')::jsonb -> 'adicionales') @> jsonb_build_array(jsonb_build_object('id', current_setting('tests.largo'))),
  'D5 aparece el activo y no el desactivado con el mismo nombre');
select tests.ok(not (current_setting('tests.pagina')::jsonb::text like '%Barba%'),
  'D5 los adicionales de otro negocio no aparecen');
select tests.ok(jsonb_array_length(current_setting('tests.pagina')::jsonb -> 'servicios') = 3,
  'D5 la lista de servicios sigue igual');

-- ---------------------------------------------------------------------------
-- D7: los horarios libres cuentan la duración total
-- ---------------------------------------------------------------------------
set local role anon;
select set_config('request.jwt.claims', '', true);
select set_config('tests.s90', public.horarios_disponibles('carito', current_setting('tests.srv60')::uuid, current_setting('tests.d3')::date,
  array[current_setting('tests.diseno')::uuid])::text, false);
select set_config('tests.s120', public.horarios_disponibles('carito', current_setting('tests.srv60')::uuid, current_setting('tests.d3')::date,
  array[current_setting('tests.diseno')::uuid, current_setting('tests.largo2')::uuid]::uuid[])::text, false);
select set_config('tests.s60b', public.horarios_disponibles('carito', current_setting('tests.srv60')::uuid, current_setting('tests.d3')::date, '{}')::text, false);
select set_config('tests.invalido', public.horarios_disponibles('carito', current_setting('tests.srv60')::uuid, current_setting('tests.d3')::date,
  array[gen_random_uuid()])::text, false);
select set_config('tests.ajeno', public.horarios_disponibles('carito', current_setting('tests.srv60')::uuid, current_setting('tests.d3')::date,
  array[current_setting('tests.barba')::uuid])::text, false);
select set_config('tests.inactivo', public.horarios_disponibles('carito', current_setting('tests.srv60')::uuid, current_setting('tests.d3')::date,
  array[current_setting('tests.largo')::uuid])::text, false);
select set_config('tests.largo480', public.horarios_disponibles('carito', current_setting('tests.srv480')::uuid, current_setting('tests.d3')::date,
  array[current_setting('tests.diseno')::uuid])::text, false);
select set_config('tests.sin_adic', public.horarios_disponibles('carito', current_setting('tests.srv60')::uuid, current_setting('tests.d3')::date)::text, false);
reset role;

select tests.ok(jsonb_array_length(current_setting('tests.slots60')::jsonb) = 14 and current_setting('tests.slots60') = current_setting('tests.sin_adic')
  and current_setting('tests.s60b') = current_setting('tests.sin_adic'),
  'D7 sin adicionales todo funciona como antes (14 horarios), también con lista vacía');
select tests.ok(jsonb_array_length(current_setting('tests.s90')::jsonb) = 10
  and current_setting('tests.s90')::jsonb ? '10:30' and not current_setting('tests.s90')::jsonb ? '10:45'
  and current_setting('tests.s90')::jsonb ? '15:30' and not current_setting('tests.s90')::jsonb ? '15:45',
  'D7 con un adicional de 30 min el servicio de 60 pasa a 90: quedan 10 horarios y el último de cada rango se corre');
select tests.ok(jsonb_array_length(current_setting('tests.s120')::jsonb) = 3
  and current_setting('tests.s120')::jsonb ? '09:30' and not current_setting('tests.s120')::jsonb ? '09:45'
  and not current_setting('tests.s120')::jsonb ? '15:00',
  'D7 con dos adicionales (+90 min) el turno dura 150: solo entra a la mañana (3 horarios) y la tarde de 2 horas ya no alcanza');
select tests.ok(current_setting('tests.invalido') = '[]', 'D7 un adicional inexistente no ofrece horarios');
select tests.ok(current_setting('tests.ajeno') = '[]', 'D7 un adicional de otro negocio no ofrece horarios');
select tests.ok(current_setting('tests.inactivo') = '[]', 'D7 un adicional desactivado no ofrece horarios');
select tests.ok(current_setting('tests.largo480') = '[]', 'D7 un turno que pasaría de 8 horas no ofrece horarios');

-- ---------------------------------------------------------------------------
-- D8: pedir turno con adicionales
-- ---------------------------------------------------------------------------
select tests.como_anonima(:'c1', '10.0.0.1');
select set_config('tests.r1', public.pedir_turno('carito', current_setting('tests.srv60')::uuid, current_setting('tests.d3')::date,
  '09:00', 'Ana Pérez', '1155550001',
  array[current_setting('tests.diseno')::uuid, current_setting('tests.retiro')::uuid])::text, false);
reset role;
select tests.ok((current_setting('tests.r1')::jsonb ->> 'duracion_min')::int = 105
  and (current_setting('tests.r1')::jsonb ->> 'precio')::numeric = 23000,
  'D6 el turno guarda los totales: 60+30+15 = 105 min y 18000+3000+2000 = $23.000');
select tests.ok(jsonb_array_length(current_setting('tests.r1')::jsonb -> 'adicionales') = 2
  and (select array_agg(e ->> 'nombre' order by e ->> 'nombre') from jsonb_array_elements(current_setting('tests.r1')::jsonb -> 'adicionales') e)
      = array['Diseño de uñas', 'Retiro de esmalte'],
  'D6 la clienta recibe el detalle de los adicionales elegidos');
select set_config('tests.t1', current_setting('tests.r1')::jsonb ->> 'id', false);

select tests.como(:'uid_a');
select tests.ok(
  (select (fin - inicio) = interval '105 minutes' and duracion_min = 105 and precio = 23000
     and servicio_nombre = 'Semipermanente' and jsonb_array_length(adicionales) = 2
     from public.turnos where id = current_setting('tests.t1')::uuid),
  'D6 el turno termina 105 minutos después de empezar y la profesional ve los adicionales');
select tests.ok(
  (select bool_and((e ->> 'precio') is not null and (e ->> 'duracion_min') is not null and (e ->> 'id') is not null)
     from public.turnos t, jsonb_array_elements(t.adicionales) e where t.id = current_setting('tests.t1')::uuid),
  'D6 cada adicional del turno guarda id, nombre, precio y tiempo');
reset role;

-- El turno ocupa su duración total (D7)
set local role anon;
select set_config('request.jwt.claims', '', true);
select set_config('tests.lib60', public.horarios_disponibles('carito', current_setting('tests.srv60')::uuid, current_setting('tests.d3')::date)::text, false);
select set_config('tests.lib30', public.horarios_disponibles('carito', current_setting('tests.srv30')::uuid, current_setting('tests.d3')::date)::text, false);
reset role;
select tests.ok(not current_setting('tests.lib60')::jsonb ? '10:00' and not current_setting('tests.lib60')::jsonb ? '10:30'
  and current_setting('tests.lib60')::jsonb ? '10:45',
  'D7 el turno con adicionales bloquea las 09:00 a 10:45 completas (no solo la hora del servicio)');
select tests.ok(not current_setting('tests.lib30')::jsonb ? '10:30' and current_setting('tests.lib30')::jsonb ? '10:45',
  'D7 una clienta que pide otro servicio ve libre recién desde las 10:45');

select tests.como_anonima(:'c2', '10.0.0.2');
select tests.lanza(format($$select public.pedir_turno('carito', %L, %L, '10:30', 'Beto Gómez', '1155550002')$$,
  current_setting('tests.srv30'), current_setting('tests.d3')),
  'horario_no_disponible', 'D8 no se puede pedir un horario que pisa el tiempo extra de otro turno');
select set_config('tests.r2', public.pedir_turno('carito', current_setting('tests.srv30')::uuid, current_setting('tests.d3')::date,
  '10:45', 'Beto Gómez', '1155550002')::text, false);
reset role;
select tests.ok(current_setting('tests.r2')::jsonb -> 'adicionales' = '[]'::jsonb
  and (current_setting('tests.r2')::jsonb ->> 'duracion_min')::int = 30,
  'D8 un pedido sin adicionales sigue funcionando igual (lista vacía)');

-- adicionales inválidos
select tests.como_anonima(:'c3', '10.0.0.3');
select tests.lanza(format($$select public.pedir_turno('carito', %L, %L, '15:00', 'Carla Díaz', '1155550003', %L::uuid[])$$,
  current_setting('tests.srv30'), current_setting('tests.d3'), format('{%s}', gen_random_uuid())),
  'adicional_no_disponible', 'D8 un adicional inexistente se rechaza');
select tests.lanza(format($$select public.pedir_turno('carito', %L, %L, '15:00', 'Carla Díaz', '1155550003', %L::uuid[])$$,
  current_setting('tests.srv30'), current_setting('tests.d3'), format('{%s}', current_setting('tests.barba'))),
  'adicional_no_disponible', 'D8 un adicional de otro negocio se rechaza');
select tests.lanza(format($$select public.pedir_turno('carito', %L, %L, '15:00', 'Carla Díaz', '1155550003', %L::uuid[])$$,
  current_setting('tests.srv30'), current_setting('tests.d3'), format('{%s}', current_setting('tests.largo'))),
  'adicional_no_disponible', 'D8 un adicional desactivado se rechaza');
select tests.lanza(format($$select public.pedir_turno('carito', %L, %L, '15:00', 'Carla Díaz', '1155550003', %L::uuid[])$$,
  current_setting('tests.srv480'), current_setting('tests.d3'), format('{%s}', current_setting('tests.diseno'))),
  'turno_demasiado_largo', 'D8 un turno de más de 8 horas se rechaza');
select tests.lanza(format($$select public.pedir_turno('carito', %L, %L, '15:00', 'Carla Díaz', '1155550003', (select array_agg(gen_random_uuid()) from generate_series(1, 11)))$$,
  current_setting('tests.srv30'), current_setting('tests.d3')),
  'datos_invalidos', 'D8 no se pueden elegir más de 10 adicionales');
select tests.lanza(format($$select public.pedir_turno('carito', %L, %L, '16:30', 'Carla Díaz', '1155550003', %L::uuid[])$$,
  current_setting('tests.srv60'), current_setting('tests.d3'), format('{%s}', current_setting('tests.diseno'))),
  'horario_no_disponible', 'D8 si con el tiempo extra el turno no entra en el horario de atención, se rechaza (16:30 + 90 min pasa de las 17:00)');
-- repetido: se cuenta una sola vez
select set_config('tests.r3', public.pedir_turno('carito', current_setting('tests.srv30')::uuid, current_setting('tests.d3')::date,
  '15:00', 'Carla Díaz', '1155550003',
  array[current_setting('tests.diseno')::uuid, current_setting('tests.diseno')::uuid])::text, false);
reset role;
select tests.ok(jsonb_array_length(current_setting('tests.r3')::jsonb -> 'adicionales') = 1
  and (current_setting('tests.r3')::jsonb ->> 'duracion_min')::int = 60
  and (current_setting('tests.r3')::jsonb ->> 'precio')::numeric = 12000,
  'D8 un adicional repetido se cuenta una sola vez (30+30 min, 9000+3000)');

select tests.como_anonima(:'c4', '10.0.0.4');
select set_config('tests.r4', public.pedir_turno('carito', current_setting('tests.srv30')::uuid, current_setting('tests.d5')::date,
  '09:00', 'Dora Ruiz', '1155550004', null)::text, false);
reset role;
select tests.ok(current_setting('tests.r4')::jsonb -> 'adicionales' = '[]'::jsonb,
  'D8 una lista nula de adicionales equivale a ninguno');

-- Aceptar y rechazar siguen igual; rechazar libera todo el tiempo
select tests.como(:'uid_a');
select public.aceptar_turno(current_setting('tests.t1')::uuid);
select tests.ok((select estado from public.turnos where id = current_setting('tests.t1')::uuid) = 'confirmada',
  'D8 la profesional acepta un turno con adicionales');
select public.rechazar_turno((current_setting('tests.r2')::jsonb ->> 'id')::uuid);
reset role;
set local role anon;
select set_config('request.jwt.claims', '', true);
select set_config('tests.lib30b', public.horarios_disponibles('carito', current_setting('tests.srv30')::uuid, current_setting('tests.d3')::date)::text, false);
reset role;
select tests.ok(current_setting('tests.lib30b')::jsonb ? '10:45' and not current_setting('tests.lib30b')::jsonb ? '10:30',
  'D8 rechazar un pedido libera su horario; el aceptado con adicionales sigue ocupando hasta las 10:45');

-- D6: lo ya pedido no cambia si después se edita o se desactiva el adicional
select tests.como(:'uid_a');
update public.adicionales set nombre = 'Diseño premium', precio_extra = 9999, duracion_extra_min = 60
  where id = current_setting('tests.diseno')::uuid;
update public.adicionales set activo = false where id = current_setting('tests.retiro')::uuid;
select tests.ok(
  (select duracion_min = 105 and precio = 23000
     and (adicionales -> 0 ->> 'nombre') = 'Diseño de uñas' and (adicionales -> 0 ->> 'precio')::numeric = 3000
     from public.turnos where id = current_setting('tests.t1')::uuid),
  'D6 editar o desactivar un adicional no cambia los turnos ya pedidos (copia al pedir)');
reset role;
set local role anon;
select set_config('request.jwt.claims', '', true);
select set_config('tests.tras_edicion', public.horarios_disponibles('carito', current_setting('tests.srv60')::uuid, current_setting('tests.d5')::date,
  array[current_setting('tests.diseno')::uuid])::text, false);
select set_config('tests.tras_baja', public.horarios_disponibles('carito', current_setting('tests.srv60')::uuid, current_setting('tests.d5')::date,
  array[current_setting('tests.retiro')::uuid])::text, false);
reset role;
select tests.ok(jsonb_array_length(current_setting('tests.tras_edicion')::jsonb) = 3 and current_setting('tests.tras_baja') = '[]',
  'D7 los pedidos nuevos usan el valor actual: el adicional editado dura 60 (120 en total; con otro turno de 09:00 a 09:30 ese día quedan 3 horarios) y el desactivado ya no se ofrece');

-- Aislamiento de turnos con adicionales (T11 sigue valiendo)
select tests.como(:'uid_b');
select tests.ok((select count(*) from public.turnos) = 0, 'D1 el otro negocio no ve turnos ni adicionales de turnos ajenos');
reset role;

-- ---------------------------------------------------------------------------
-- D4: tope de adicionales por negocio (en el negocio B)
-- ---------------------------------------------------------------------------
select tests.como(:'uid_b');
insert into public.adicionales (negocio_id, nombre, precio_extra, duracion_extra_min)
select current_setting('tests.negocio_b')::uuid, 'Extra ' || g, 100, 0 from generate_series(1, 49) g;
select tests.ok((select count(*) from public.adicionales) = 50, 'D4 un negocio puede tener hasta 50 adicionales');
select tests.lanza(format($$insert into public.adicionales (negocio_id, nombre, precio_extra, duracion_extra_min) values (%L, 'Uno más', 100, 0)$$, current_setting('tests.negocio_b')),
  'demasiados_adicionales', 'D4 el adicional número 51 se rechaza');
reset role;

-- ---------------------------------------------------------------------------
-- D9, D10: carga rápida de lunes a viernes (varias filas en un solo pedido, todo o nada)
-- ---------------------------------------------------------------------------
select set_config('tests.dlv', (select d::text from generate_series(current_setting('tests.hoy')::date + 7, current_setting('tests.hoy')::date + 13, interval '1 day') d
  where extract(isodow from d) = 2 limit 1), false);  -- un martes, entre 7 y 13 días adelante
select set_config('tests.dsab', (select d::text from generate_series(current_setting('tests.hoy')::date + 7, current_setting('tests.hoy')::date + 13, interval '1 day') d
  where extract(isodow from d) = 6 limit 1), false);
select set_config('tests.dmie', (select d::text from generate_series(current_setting('tests.hoy')::date + 7, current_setting('tests.hoy')::date + 13, interval '1 day') d
  where extract(isodow from d) = 3 limit 1), false);

select tests.como(:'uid_c');
select public.crear_negocio('Nails Sur', 'nails-sur');
select set_config('tests.negocio_c', (select id::text from public.negocios), false);
insert into public.servicios (negocio_id, nombre, duracion_min, precio)
  values (current_setting('tests.negocio_c')::uuid, 'Manicuría', 60, 10000);
select set_config('tests.srv_c', (select id::text from public.servicios), false);

insert into public.horarios_atencion (negocio_id, dia_semana, desde_min, hasta_min)
select current_setting('tests.negocio_c')::uuid, d, 0, 1440 from generate_series(1, 5) d;
select tests.ok((select count(*) from public.horarios_atencion) = 5
  and (select count(distinct dia_semana) from public.horarios_atencion where desde_min = 0 and hasta_min = 1440) = 5,
  'D9 un solo alta carga lunes a viernes de 00:00 a 24:00 (5 filas)');

-- todo o nada
select tests.lanza(format($$insert into public.horarios_atencion (negocio_id, dia_semana, desde_min, hasta_min)
  select %L::uuid, d, 540, 720 from generate_series(5, 6) d$$, current_setting('tests.negocio_c')),
  'rango_superpuesto', 'D10 si un día de la carga ya tiene un horario que se superpone, la carga se rechaza');
select tests.ok((select count(*) from public.horarios_atencion where dia_semana = 6) = 0,
  'D10 y no se carga ninguno de los demás días (todo o nada)');
select tests.lanza(format($$insert into public.horarios_atencion (negocio_id, dia_semana, desde_min, hasta_min)
  select %L::uuid, 6, 480 + g * 15, 495 + g * 15 from generate_series(0, 5) g$$, current_setting('tests.negocio_c')),
  'demasiados_rangos', 'D10 más de 5 horarios en un día en la misma carga se rechaza');
select tests.ok((select count(*) from public.horarios_atencion) = 5, 'D10 la base queda como estaba');

select public.publicar_negocio();
select public.habilitar_agenda();
-- bloqueo de un horario puntual y de un día entero
select public.crear_bloqueo(current_setting('tests.dlv')::date, 720, current_setting('tests.dlv')::date, 840, 'Almuerzo');
select public.crear_bloqueo(current_setting('tests.dmie')::date, 0, current_setting('tests.dmie')::date, 1440, 'Día libre');
reset role;

set local role anon;
select set_config('request.jwt.claims', '', true);
select set_config('tests.c_libre', public.horarios_disponibles('nails-sur', current_setting('tests.srv_c')::uuid, (current_setting('tests.dlv')::date + 7))::text, false);
select set_config('tests.c_almuerzo', public.horarios_disponibles('nails-sur', current_setting('tests.srv_c')::uuid, current_setting('tests.dlv')::date)::text, false);
select set_config('tests.c_dialibre', public.horarios_disponibles('nails-sur', current_setting('tests.srv_c')::uuid, current_setting('tests.dmie')::date)::text, false);
select set_config('tests.c_sab', public.horarios_disponibles('nails-sur', current_setting('tests.srv_c')::uuid, current_setting('tests.dsab')::date)::text, false);
reset role;
select tests.ok(
  case when (current_setting('tests.dlv')::date + 7) <= current_setting('tests.hoy')::date + 60
       then jsonb_array_length(current_setting('tests.c_libre')::jsonb) = 93 else true end,
  'D9 un martes cualquiera con todo el día habilitado ofrece 93 horarios (00:00 a 23:00 de a 15)');
select tests.ok(jsonb_array_length(current_setting('tests.c_almuerzo')::jsonb) = 82
  and not current_setting('tests.c_almuerzo')::jsonb ? '11:15'
  and current_setting('tests.c_almuerzo')::jsonb ? '11:00' and current_setting('tests.c_almuerzo')::jsonb ? '14:00'
  and not current_setting('tests.c_almuerzo')::jsonb ? '13:45',
  'D9 bloquear de 12:00 a 14:00 saca solo los horarios que pisan ese rato (quedan 82)');
select tests.ok(current_setting('tests.c_dialibre') = '[]', 'D9 bloquear un día entero lo deja sin horarios');
select tests.ok(current_setting('tests.c_sab') = '[]', 'D9 un día que no se cargó (sábado) no tiene horarios');

-- Una agenda habilitada sigue sin poder quedarse vacía
select tests.como(:'uid_c');
select tests.lanza('delete from public.horarios_atencion', 'agenda_sin_horarios',
  'D10 borrar todos los horarios con la agenda habilitada se sigue rechazando');
select tests.ok((select count(*) from public.horarios_atencion) = 5, 'D10 ningún horario se perdió');
reset role;

select tests.ok(true, 'FIN: todas las reglas del hito 1.5 verificadas');
rollback;

\echo
\echo 'TODAS LAS PRUEBAS DEL HITO 1.5 PASARON'
