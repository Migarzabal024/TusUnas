-- Pruebas del hito 1.4: pedido de turnos y aceptar o rechazar (T1 a T14 de docs/hito-1-4.md).
-- Se ejecutan con psql dentro de una transacción que termina en ROLLBACK:
-- no dejan datos. Cualquier fallo corta la ejecución con un error.
--
--   psql "$DATABASE_URL" -v ON_ERROR_STOP=1 -f supabase/tests/turnos.sql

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
-- Preparación: A tiene su negocio publicado, con agenda y servicios
-- ---------------------------------------------------------------------------
select tests.como(:'uid_a');
select public.crear_negocio('Uñas de Carito', 'carito');
select set_config('tests.negocio_a', (select id::text from public.negocios), false);
insert into public.servicios (negocio_id, nombre, duracion_min, precio) values
  (current_setting('tests.negocio_a')::uuid, 'Semipermanente', 60, 18000),
  (current_setting('tests.negocio_a')::uuid, 'Esmaltado', 30, 9000),
  (current_setting('tests.negocio_a')::uuid, 'Esculpidas', 150, 25000);
select set_config('tests.srv60', (select id::text from public.servicios where nombre = 'Semipermanente'), false);
select set_config('tests.srv30', (select id::text from public.servicios where nombre = 'Esmaltado'), false);
select set_config('tests.srv150', (select id::text from public.servicios where nombre = 'Esculpidas'), false);
insert into public.horarios_atencion (negocio_id, dia_semana, desde_min, hasta_min)
select current_setting('tests.negocio_a')::uuid, d, a, b
from (values
  (current_setting('tests.dow3')::int, 540, 720), (current_setting('tests.dow3')::int, 900, 1020),
  (current_setting('tests.dow5')::int, 540, 720), (current_setting('tests.dow5')::int, 720, 900)
) v(d, a, b);
select public.publicar_negocio();
select public.habilitar_agenda();
reset role;

-- Otro negocio (B), para el aislamiento
select tests.como(:'uid_b');
select public.crear_negocio('Barbería Norte', 'barberia-norte');
reset role;

-- ---------------------------------------------------------------------------
-- Permisos generales (T1, T2)
-- ---------------------------------------------------------------------------
select tests.ok(
  not exists (select 1 from information_schema.role_table_grants
              where table_schema = 'public' and grantee in ('anon', 'PUBLIC')),
  'T1 anon y PUBLIC no tienen permisos sobre ninguna tabla');
select tests.ok(
  (select array_agg(routine_name::text order by routine_name)
     from information_schema.routine_privileges
    where routine_schema = 'public' and grantee in ('anon', 'PUBLIC') and privilege_type = 'EXECUTE')
  = array['horarios_disponibles', 'pagina_publica'],
  'T2 anon sigue pudiendo ejecutar solo la página pública y sus horarios (pedir_turno exige sesión)');
select tests.ok(
  not has_table_privilege('authenticated', 'public.turnos', 'insert')
  and not has_table_privilege('authenticated', 'public.turnos', 'update')
  and not has_table_privilege('authenticated', 'public.turnos', 'delete'),
  'T1 nadie escribe en turnos directamente: solo las funciones');
select tests.ok(
  not has_column_privilege('authenticated', 'public.turnos', 'solicitante', 'select')
  and not has_column_privilege('authenticated', 'public.turnos', 'huella_ip', 'select')
  and has_column_privilege('authenticated', 'public.turnos', 'cliente_telefono', 'select'),
  'T1 la profesional no ve las columnas internas (solicitante, huella_ip)');
select tests.ok(
  (select bool_and(c.relrowsecurity)
   from pg_class c join pg_namespace n on n.oid = c.relnamespace
   where n.nspname = 'public' and c.relkind = 'r'),
  'todas las tablas de public tienen RLS activada');

set local role anon;
select set_config('request.jwt.claims', '', true);
select tests.lanza('select * from public.turnos', 'permission denied', 'T1 anon no lee turnos');
select tests.lanza(format($$select public.pedir_turno('carito', %L, %L, '09:00', 'Ana Pérez', '1155551111')$$,
  current_setting('tests.srv60'), current_setting('tests.d3')),
  'permission denied', 'T2 sin ninguna sesión (rol anon) no se puede pedir un turno');
reset role;

set local role authenticated;
select set_config('request.jwt.claims', '', true);
select tests.lanza(format($$select public.pedir_turno('carito', %L, %L, '09:00', 'Ana Pérez', '1155551111')$$,
  current_setting('tests.srv60'), current_setting('tests.d3')),
  'no_autenticado', 'T2 una sesión sin identidad tampoco');
reset role;

-- Una sesión anónima es de una clienta: no administra nada
select tests.como_anonima(:'c1');
select tests.lanza($$select public.crear_negocio('Intrusa', 'intrusa')$$, 'no_autenticado',
  'T2 una sesión anónima no puede crear un negocio');
select tests.lanza($$select public.publicar_negocio()$$, 'sin_negocio', 'T2 una sesión anónima no publica');
select tests.lanza($$select public.habilitar_agenda()$$, 'sin_negocio', 'T2 una sesión anónima no maneja la agenda');
select tests.lanza($$select public.aceptar_turno(gen_random_uuid())$$, 'sin_negocio', 'T2 una sesión anónima no acepta turnos');
select tests.lanza($$select public.actualizar_turnos()$$, 'sin_negocio', 'T2 una sesión anónima no actualiza turnos');
select tests.ok(tests.cuenta('select 1 from public.turnos') = 0, 'T1 una clienta no lee ningún turno');
select tests.ok(tests.cuenta('select 1 from public.servicios') = 0, 'una clienta no lee la tabla de servicios');
reset role;

-- ---------------------------------------------------------------------------
-- Teléfonos: la misma regla que la aplicación (T7)
-- ---------------------------------------------------------------------------
select tests.ok(public.normalizar_telefono(e) = esperado, 'T7 normaliza ' || e || ' → ' || esperado)
from (values
  ('1155551111', '5491155551111'),
  ('11 5555-1111', '5491155551111'),
  ('011 5555 1111', '5491155551111'),
  ('011 15 5555 1111', '5491155551111'),
  ('+54 9 11 5555 1111', '5491155551111'),
  ('+54 11 5555 1111', '5491155551111'),
  ('5491155551111', '5491155551111'),
  ('0054 9 351 555 1234', '5493515551234'),
  ('0351 15 555 1234', '5493515551234'),
  ('(0341) 15-555-1234', '5493415551234'),
  ('+598 99 123 456', '59899123456')
) v(e, esperado);
select tests.ok(public.normalizar_telefono(e) is null, 'T7 rechaza "' || e || '"')
from (values (''), ('   '), ('abc'), ('12345'), ('55551111'), ('123456789012345678'), ('+1 2')) v(e);
select tests.ok(public.normalizar_telefono(null) is null, 'T7 rechaza un teléfono nulo');

-- ---------------------------------------------------------------------------
-- Pedir un turno: validaciones (T5, T7)
-- ---------------------------------------------------------------------------
select tests.como_anonima(:'c1');
select tests.lanza(format($$select public.pedir_turno('carito', %L, %L, '09:00', 'A', '1155551111')$$, current_setting('tests.srv60'), current_setting('tests.d3')),
  'datos_invalidos', 'T7 un nombre de un caracter se rechaza');
select tests.lanza(format($$select public.pedir_turno('carito', %L, %L, '09:00', %L, '1155551111')$$, current_setting('tests.srv60'), current_setting('tests.d3'), repeat('x', 81)),
  'datos_invalidos', 'T7 un nombre de más de 80 caracteres se rechaza');
select tests.lanza(format($$select public.pedir_turno('carito', %L, %L, '09:00', 'Ana Pérez', '12345')$$, current_setting('tests.srv60'), current_setting('tests.d3')),
  'datos_invalidos', 'T7 un teléfono corto se rechaza');
select tests.lanza(format($$select public.pedir_turno('carito', %L, %L, '09:00', 'Ana Pérez', 'abc')$$, current_setting('tests.srv60'), current_setting('tests.d3')),
  'datos_invalidos', 'T7 un teléfono sin números se rechaza');
select tests.lanza(format($$select public.pedir_turno('carito', %L, %L, '9:00', 'Ana Pérez', '1155551111')$$, current_setting('tests.srv60'), current_setting('tests.d3')),
  'datos_invalidos', 'T7 una hora mal escrita se rechaza');
select tests.lanza(format($$select public.pedir_turno('carito', %L, %L, '09:10', 'Ana Pérez', '1155551111')$$, current_setting('tests.srv60'), current_setting('tests.d3')),
  'datos_invalidos', 'T7 una hora que no es de a 15 minutos se rechaza');
select tests.lanza(format($$select public.pedir_turno('carito', %L, null, '09:00', 'Ana Pérez', '1155551111')$$, current_setting('tests.srv60')),
  'datos_invalidos', 'T7 la fecha es obligatoria');

select tests.lanza(format($$select public.pedir_turno('carito', %L, %L, '12:00', 'Ana Pérez', '1155551111')$$, current_setting('tests.srv60'), current_setting('tests.d3')),
  'horario_no_disponible', 'T5 una hora fuera de los horarios de atención se rechaza');
select tests.lanza(format($$select public.pedir_turno('carito', %L, %L, '11:15', 'Ana Pérez', '1155551111')$$, current_setting('tests.srv60'), current_setting('tests.d3')),
  'horario_no_disponible', 'T5 un turno que se pasaría del horario de atención se rechaza');
select tests.lanza(format($$select public.pedir_turno('carito', %L, %L, '09:00', 'Ana Pérez', '1155551111')$$, current_setting('tests.srv60'), (current_setting('tests.hoy')::date - 1)),
  'horario_no_disponible', 'T5 una fecha pasada se rechaza');
select tests.lanza(format($$select public.pedir_turno('carito', gen_random_uuid(), %L, '09:00', 'Ana Pérez', '1155551111')$$, current_setting('tests.d3')),
  'horario_no_disponible', 'T5 un servicio inexistente se rechaza');
select tests.lanza(format($$select public.pedir_turno('no-existe', %L, %L, '09:00', 'Ana Pérez', '1155551111')$$, current_setting('tests.srv60'), current_setting('tests.d3')),
  'horario_no_disponible', 'T5 un negocio inexistente se rechaza');
select tests.lanza(format($$select public.pedir_turno('barberia-norte', %L, %L, '09:00', 'Ana Pérez', '1155551111')$$, current_setting('tests.srv60'), current_setting('tests.d3')),
  'horario_no_disponible', 'T5 un servicio de otro negocio no se puede pedir');
reset role;

-- ---------------------------------------------------------------------------
-- Pedir un turno: el caso feliz (T1, T3, T4, T6, T7)
-- ---------------------------------------------------------------------------
select tests.como_anonima(:'c1');
select set_config('tests.r1', public.pedir_turno('carito', current_setting('tests.srv60')::uuid,
  current_setting('tests.d3')::date, '09:00', '  Ana Pérez ', '+54 9 11 5555-1111')::text, false);
reset role;

select tests.ok(
  (select array_agg(k order by k) from jsonb_object_keys(current_setting('tests.r1')::jsonb) k)
  = array['adicionales', 'duracion_min', 'id', 'inicio', 'negocio', 'precio', 'servicio', 'vence_en'],
  'T1 la clienta recibe solo id, negocio, servicio, adicionales, duración, precio, inicio y vencimiento');
select tests.ok(current_setting('tests.r1')::jsonb ->> 'negocio' = 'Uñas de Carito'
  and current_setting('tests.r1')::jsonb ->> 'servicio' = 'Semipermanente', 'la respuesta trae el nombre del negocio y del servicio');
select tests.ok(
  (select estado from public.turnos where id = (current_setting('tests.r1')::jsonb ->> 'id')::uuid) = 'pendiente',
  'T4 el pedido queda pendiente');
select tests.ok(
  (select cliente_nombre || '|' || cliente_telefono from public.turnos where id = (current_setting('tests.r1')::jsonb ->> 'id')::uuid)
  = 'Ana Pérez|5491155551111',
  'T7 el nombre se guarda sin espacios y el teléfono solo con dígitos');
select tests.ok(
  (select inicio at time zone 'UTC' from public.turnos where id = (current_setting('tests.r1')::jsonb ->> 'id')::uuid)
  = (current_setting('tests.d3')::date::timestamp + interval '12 hours'),
  'T9 las 09:00 de Buenos Aires se guardan como 12:00 UTC');
select tests.ok(
  (select fin - inicio from public.turnos where id = (current_setting('tests.r1')::jsonb ->> 'id')::uuid) = interval '1 hour',
  'el turno dura lo que dura el servicio');
select tests.ok(
  (select vence_en from public.turnos where id = (current_setting('tests.r1')::jsonb ->> 'id')::uuid)
   between now() + interval '11 hours 59 minutes' and now() + interval '12 hours 1 minute',
  'T4 un pedido para dentro de días vence a las 12 horas');
select tests.ok(
  (select precio || '|' || servicio_nombre || '|' || duracion_min from public.turnos where id = (current_setting('tests.r1')::jsonb ->> 'id')::uuid)
  = '18000.00|Semipermanente|60',
  'T6 el turno guarda una copia del precio, nombre y duración del servicio');

-- El horario ya no se ofrece (T3)
select tests.ok(
  jsonb_array_length(public.horarios_disponibles('carito', current_setting('tests.srv60')::uuid, current_setting('tests.d3')::date)) = 10,
  'T3 con un pedido pendiente a las 9, el servicio de 1 hora pierde 4 inicios (quedan 10)');
select tests.ok(
  not (public.horarios_disponibles('carito', current_setting('tests.srv60')::uuid, current_setting('tests.d3')::date) ?| array['09:00', '09:15', '09:30', '09:45'])
  and public.horarios_disponibles('carito', current_setting('tests.srv60')::uuid, current_setting('tests.d3')::date) ? '10:00',
  'T3 no se ofrece nada que pise 9 a 10; las 10:00 (justo cuando termina) sí');
select tests.ok(
  jsonb_array_length(public.horarios_disponibles('carito', current_setting('tests.srv30')::uuid, current_setting('tests.d3')::date)) = 14,
  'T3 el servicio de 30 minutos pierde los 4 inicios que pisan el turno (quedan 14)');
select tests.ok(
  jsonb_array_length(public.horarios_disponibles('carito', current_setting('tests.srv60')::uuid, current_setting('tests.d5')::date)) = 18,
  'T3 el turno no afecta a otros días');

-- Dos clientas no toman el mismo horario (T3)
select tests.como_anonima(:'c2');
select tests.lanza(format($$select public.pedir_turno('carito', %L, %L, '09:00', 'Beto Gómez', '1144443333')$$, current_setting('tests.srv60'), current_setting('tests.d3')),
  'horario_no_disponible', 'T3 otra clienta no puede pedir el mismo horario');
select tests.lanza(format($$select public.pedir_turno('carito', %L, %L, '09:30', 'Beto Gómez', '1144443333')$$, current_setting('tests.srv60'), current_setting('tests.d3')),
  'horario_no_disponible', 'T3 ni uno que se superponga a medias');
select tests.lanza(format($$select public.pedir_turno('carito', %L, %L, '08:45', 'Beto Gómez', '1144443333')$$, current_setting('tests.srv60'), current_setting('tests.d3')),
  'horario_no_disponible', 'T3 ni uno que empiece antes y termine adentro');
select tests.lanza(format($$select public.pedir_turno('carito', %L, %L, '09:15', 'Beto Gómez', '1144443333')$$, current_setting('tests.srv30'), current_setting('tests.d3')),
  'horario_no_disponible', 'T3 ni un servicio corto que quede adentro');
select tests.ok(
  (public.pedir_turno('carito', current_setting('tests.srv60')::uuid, current_setting('tests.d3')::date, '10:00', 'Beto Gómez', '1144443333') ->> 'servicio') = 'Semipermanente',
  'T3 en cambio sí puede pedir el que empieza justo cuando termina el otro (10:00)');
reset role;

-- La red de seguridad de la base: aunque se salteara la función, no se superponen (T3)
select tests.lanza(format(
  $$insert into public.turnos (negocio_id, servicio_id, servicio_nombre, duracion_min, precio, inicio, fin, cliente_nombre, cliente_telefono, vence_en)
    select negocio_id, servicio_id, servicio_nombre, duracion_min, precio, inicio + interval '30 minutes', fin + interval '30 minutes', 'Duplicada', '5491100000000', vence_en
    from public.turnos where id = %L$$, current_setting('tests.r1')::jsonb ->> 'id'),
  'horario_ocupado', 'T3 la base rechaza un turno superpuesto aunque no pase por pedir_turno');

-- ---------------------------------------------------------------------------
-- Límites contra abuso (T10)
-- ---------------------------------------------------------------------------
-- Mismo teléfono (escrito distinto): hasta 2 turnos activos por negocio
select tests.como_anonima(:'c1');
select tests.ok(
  (public.pedir_turno('carito', current_setting('tests.srv60')::uuid, current_setting('tests.d3')::date, '15:00', 'Ana', '011 5555 1111') ->> 'servicio') = 'Semipermanente',
  'T10 el segundo turno del mismo teléfono entra');
reset role;
select tests.como_anonima(:'c3');
select tests.lanza(format($$select public.pedir_turno('carito', %L, %L, '16:00', 'Ana', '(11) 5555-1111')$$, current_setting('tests.srv60'), current_setting('tests.d3')),
  'demasiados_pedidos', 'T10 el tercer turno activo del mismo teléfono se rechaza (aunque venga de otra sesión)');
select tests.ok(
  (public.pedir_turno('carito', current_setting('tests.srv60')::uuid, current_setting('tests.d3')::date, '16:00', 'Otra', '1166667777') ->> 'servicio') = 'Semipermanente',
  'T10 otro teléfono sí puede pedir ese horario');
reset role;

-- Una misma sesión: hasta 3 pedidos pendientes
select tests.como_anonima(:'c4');
select tests.ok((public.pedir_turno('carito', current_setting('tests.srv30')::uuid, current_setting('tests.d5')::date, '09:00', 'Cuatro Uno', '1170000001') ->> 'id') is not null, 'c4 pide el 1.º');
select tests.ok((public.pedir_turno('carito', current_setting('tests.srv30')::uuid, current_setting('tests.d5')::date, '09:30', 'Cuatro Dos', '1170000002') ->> 'id') is not null, 'c4 pide el 2.º');
select tests.ok((public.pedir_turno('carito', current_setting('tests.srv30')::uuid, current_setting('tests.d5')::date, '10:00', 'Cuatro Tres', '1170000003') ->> 'id') is not null, 'c4 pide el 3.º');
select tests.lanza(format($$select public.pedir_turno('carito', %L, %L, '10:30', 'Cuatro Cuatro', '1170000004')$$, current_setting('tests.srv30'), current_setting('tests.d5')),
  'demasiados_pedidos', 'T10 una sesión no puede tener más de 3 pedidos pendientes');
reset role;

-- Una misma IP: hasta 5 pedidos pendientes
select tests.como_anonima(:'c5', '203.0.113.9');
select tests.ok((public.pedir_turno('carito', current_setting('tests.srv30')::uuid, current_setting('tests.d5')::date, '11:00', 'Ip Uno', '1180000001') ->> 'id') is not null, 'IP: 1.º');
select tests.ok((public.pedir_turno('carito', current_setting('tests.srv30')::uuid, current_setting('tests.d5')::date, '11:30', 'Ip Dos', '1180000002') ->> 'id') is not null, 'IP: 2.º');
select tests.ok((public.pedir_turno('carito', current_setting('tests.srv30')::uuid, current_setting('tests.d5')::date, '12:00', 'Ip Tres', '1180000003') ->> 'id') is not null, 'IP: 3.º');
reset role;
select tests.como_anonima(:'c6', '203.0.113.9');
select tests.ok((public.pedir_turno('carito', current_setting('tests.srv30')::uuid, current_setting('tests.d5')::date, '12:30', 'Ip Cuatro', '1180000004') ->> 'id') is not null, 'IP: 4.º (otra sesión)');
select tests.ok((public.pedir_turno('carito', current_setting('tests.srv30')::uuid, current_setting('tests.d5')::date, '13:00', 'Ip Cinco', '1180000005') ->> 'id') is not null, 'IP: 5.º');
reset role;
select tests.como_anonima(:'c7', '203.0.113.9');
select tests.lanza(format($$select public.pedir_turno('carito', %L, %L, '13:30', 'Ip Seis', '1180000006')$$, current_setting('tests.srv30'), current_setting('tests.d5')),
  'demasiados_pedidos', 'T10 desde la misma IP no se pasan 5 pedidos pendientes, cambie la sesión que cambie');
reset role;
select tests.como_anonima(:'c8', '198.51.100.7');
select tests.ok((public.pedir_turno('carito', current_setting('tests.srv30')::uuid, current_setting('tests.d5')::date, '13:30', 'Otra Ip', '1180000007') ->> 'id') is not null,
  'T10 otra IP no tiene el límite de la primera');
reset role;
select tests.ok(
  (select count(*) from public.turnos where huella_ip = md5('203.0.113.9')) = 5
  and not exists (select 1 from public.turnos where huella_ip = '203.0.113.9'),
  'T10 de la IP se guarda solo una huella, no el número');

-- Tope de pedidos pendientes por negocio
select tests.ok(
  tests.filas(format($$insert into public.turnos (negocio_id, servicio_id, servicio_nombre, duracion_min, precio, inicio, fin, cliente_nombre, cliente_telefono, vence_en)
    select %L, %L, 'Esmaltado', 30, 9000, x.i, x.i + interval '30 minutes', 'Relleno', '5491100000001', x.i - interval '1 hour'
    from (select (date_trunc('day', now()) + interval '30 days' + (g * interval '1 hour')) as i
          from generate_series(1, 30 - (select count(*) from public.turnos where estado = 'pendiente' and vence_en > now())::int) g) x$$,
    current_setting('tests.negocio_a'), current_setting('tests.srv30'))) > 0,
  'se llena el negocio con pedidos pendientes hasta el tope de 30');
select tests.como_anonima(:'c9');
select tests.lanza(format($$select public.pedir_turno('carito', %L, %L, '14:00', 'Ultima', '1190000001')$$, current_setting('tests.srv30'), current_setting('tests.d5')),
  'demasiados_pendientes', 'T10 un negocio no acumula más de 30 pedidos pendientes');
reset role;
delete from public.turnos where cliente_nombre = 'Relleno';

-- ---------------------------------------------------------------------------
-- Vencimiento (T4)
-- ---------------------------------------------------------------------------
select tests.como_anonima(:'c9');
select set_config('tests.r_venc', (public.pedir_turno('carito', current_setting('tests.srv60')::uuid, current_setting('tests.d3')::date, '11:00', 'Vence Pronto', '1190000002') ->> 'id'), false);
reset role;
select tests.ok(not (public.horarios_disponibles('carito', current_setting('tests.srv60')::uuid, current_setting('tests.d3')::date) ? '11:00'),
  'T4 un pedido pendiente bloquea el horario');
-- Se simula que pasaron 12 horas
update public.turnos set vence_en = now() - interval '1 minute' where id = current_setting('tests.r_venc')::uuid;
select tests.ok(public.horarios_disponibles('carito', current_setting('tests.srv60')::uuid, current_setting('tests.d3')::date) ? '11:00',
  'T4 un pedido vencido libera el horario enseguida, aunque nadie lo haya marcado todavía');
select tests.como(:'uid_a');
select tests.ok(public.actualizar_turnos() >= 1, 'T4 al abrir su lista, la profesional marca lo vencido');
select tests.ok((select estado from public.turnos where id = current_setting('tests.r_venc')::uuid) = 'vencida', 'T4 el pedido figura como vencido');
select tests.lanza(format($$select public.aceptar_turno(%L)$$, current_setting('tests.r_venc')), 'turno_vencido', 'T4 un pedido vencido no se puede aceptar');
select tests.lanza(format($$select public.rechazar_turno(%L)$$, current_setting('tests.r_venc')), 'turno_vencido', 'T4 ni rechazar');
reset role;
select tests.como_anonima(:'c9');
select tests.ok((public.pedir_turno('carito', current_setting('tests.srv60')::uuid, current_setting('tests.d3')::date, '11:00', 'Nueva Clienta', '1190000003') ->> 'id') is not null,
  'T4 otra clienta puede tomar el horario que quedó libre');
reset role;

-- Un pedido para hoy vence, como mucho, a la hora del turno
select tests.como(:'uid_a');
select tests.ok(tests.filas(format($$insert into public.horarios_atencion (negocio_id, dia_semana, desde_min, hasta_min) values (%L, %s, 0, 1440)$$,
  current_setting('tests.negocio_a'), current_setting('tests.dowhoy'))) = 1, 'A carga un horario de todo el día para hoy');
reset role;
select tests.como_anonima(:'c9');
select set_config('tests.r_hoy',
  (public.pedir_turno('carito', current_setting('tests.srv30')::uuid, current_setting('tests.hoy')::date, '23:45', 'Para Hoy', '1190000004')
   ->> 'id'), false)
where public.horarios_disponibles('carito', current_setting('tests.srv30')::uuid, current_setting('tests.hoy')::date) ? '23:45';
reset role;
select tests.ok(
  (select vence_en <= inicio and (vence_en = inicio or vence_en > now() + interval '11 hours 59 minutes')
     from public.turnos where id = current_setting('tests.r_hoy', true)::uuid),
  'T4 el pedido vence a la menor de: 12 horas o la hora del turno')
where nullif(current_setting('tests.r_hoy', true), '') is not null;

-- ---------------------------------------------------------------------------
-- La profesional responde (T8)
-- ---------------------------------------------------------------------------
select tests.como(:'uid_a');
select tests.ok(tests.cuenta(format('select 1 from public.turnos where id = %L', current_setting('tests.r1')::jsonb ->> 'id')) = 1, 'A ve los turnos de su negocio');
select tests.ok(
  (select cliente_nombre || '|' || cliente_telefono || '|' || servicio_nombre from public.turnos where id = (current_setting('tests.r1')::jsonb ->> 'id')::uuid)
  = 'Ana Pérez|5491155551111|Semipermanente',
  'A ve el nombre, el teléfono y el servicio de la clienta');
select tests.lanza($$select solicitante from public.turnos$$, 'permission denied', 'T1 A no puede leer la columna solicitante');
select tests.lanza($$select huella_ip from public.turnos$$, 'permission denied', 'T1 A no puede leer la columna huella_ip');
select tests.lanza($$update public.turnos set estado = 'confirmada'$$, 'permission denied', 'T8 A no cambia un turno a mano');
select tests.lanza($$delete from public.turnos$$, 'permission denied', 'T8 A no borra turnos');
select tests.lanza($$select public.aceptar_turno(gen_random_uuid())$$, 'turno_no_existe', 'aceptar un turno inexistente avisa');

select public.aceptar_turno((current_setting('tests.r1')::jsonb ->> 'id')::uuid);
select tests.ok(
  (select estado from public.turnos where id = (current_setting('tests.r1')::jsonb ->> 'id')::uuid) = 'confirmada'
  and (select resuelto_en from public.turnos where id = (current_setting('tests.r1')::jsonb ->> 'id')::uuid) is not null,
  'T8 A acepta un pedido: queda confirmado');
select tests.lanza(format($$select public.aceptar_turno(%L)$$, current_setting('tests.r1')::jsonb ->> 'id'), 'turno_no_pendiente', 'T8 no se acepta dos veces');
select tests.lanza(format($$select public.rechazar_turno(%L)$$, current_setting('tests.r1')::jsonb ->> 'id'), 'turno_no_pendiente', 'T8 un turno confirmado no se rechaza');
reset role;

select tests.ok(not (public.horarios_disponibles('carito', current_setting('tests.srv60')::uuid, current_setting('tests.d3')::date) ? '09:00'),
  'T3 un turno confirmado sigue bloqueando el horario');
select tests.ok(public.horarios_disponibles('carito', current_setting('tests.srv60')::uuid, current_setting('tests.d3')::date) ? '10:00' = false,
  'las 10:00 siguen tomadas por el pedido pendiente de Beto');

select tests.como(:'uid_a');
select public.rechazar_turno((select id from public.turnos where cliente_telefono = '5491144443333'));
select tests.ok((select estado from public.turnos where cliente_telefono = '5491144443333') = 'rechazada', 'T8 A rechaza un pedido');
reset role;
select tests.ok(public.horarios_disponibles('carito', current_setting('tests.srv60')::uuid, current_setting('tests.d3')::date) ? '10:00',
  'T3 un pedido rechazado libera el horario');
select tests.como_anonima(:'c2');
select tests.ok((public.pedir_turno('carito', current_setting('tests.srv60')::uuid, current_setting('tests.d3')::date, '10:00', 'Beto Gómez', '1144443333') ->> 'id') is not null,
  'T3 y otra clienta (o la misma) puede pedirlo de nuevo');
reset role;

-- Los turnos guardan una copia del servicio (T6)
select tests.como(:'uid_a');
select tests.ok(tests.filas(format($$update public.servicios set precio = 99999, nombre = 'Semi renovado' where id = %L$$, current_setting('tests.srv60'))) = 1,
  'A cambia el precio y el nombre del servicio');
select tests.ok(
  (select precio || '|' || servicio_nombre from public.turnos where id = (current_setting('tests.r1')::jsonb ->> 'id')::uuid) = '18000.00|Semipermanente',
  'T6 el turno ya pedido conserva el precio y el nombre que tenía');
select tests.ok(tests.filas(format($$update public.servicios set activo = false where id = %L$$, current_setting('tests.srv60'))) = 1,
  'A quita el servicio (le quedan otros)');
select tests.ok(tests.cuenta(format('select 1 from public.turnos where servicio_id = %L', current_setting('tests.srv60'))) > 0,
  'T6 quitar un servicio no borra sus turnos');
reset role;
select tests.como_anonima(:'c2');
select tests.lanza(format($$select public.pedir_turno('carito', %L, %L, '16:00', 'Beto', '1144443333')$$, current_setting('tests.srv60'), current_setting('tests.d3')),
  'horario_no_disponible', 'T5 un servicio quitado ya no se puede pedir');
reset role;

-- ---------------------------------------------------------------------------
-- Aislamiento entre negocios (T11)
-- ---------------------------------------------------------------------------
select tests.como(:'uid_b');
select tests.ok(tests.cuenta('select 1 from public.turnos') = 0, 'T11 B no ve ningún turno de A');
select tests.lanza(format($$select public.aceptar_turno(%L)$$, current_setting('tests.r1')::jsonb ->> 'id'), 'turno_no_existe', 'T11 B no acepta turnos de A');
select tests.lanza(format($$select public.rechazar_turno(%L)$$, (select id from public.turnos limit 1)), 'turno_no_existe', 'B no rechaza nada (no ve nada)');
select tests.ok(public.actualizar_turnos() = 0, 'actualizar_turnos de B no toca los turnos de A');
reset role;

-- ---------------------------------------------------------------------------
-- Pausar, despublicar y bloquear (T12)
-- ---------------------------------------------------------------------------
select tests.como(:'uid_a');
select public.crear_bloqueo(current_setting('tests.d5')::date, 780, current_setting('tests.d5')::date, 840, 'Prueba');
select public.pausar_agenda();
reset role;
select tests.como_anonima(:'c2');
select tests.lanza(format($$select public.pedir_turno('carito', %L, %L, '09:00', 'Beto', '1144443333')$$, current_setting('tests.srv30'), current_setting('tests.d5')),
  'horario_no_disponible', 'T12 con la agenda pausada no se piden turnos');
reset role;
select tests.como(:'uid_a');
select public.habilitar_agenda();
reset role;
select tests.como_anonima(:'c2');
select tests.lanza(format($$select public.pedir_turno('carito', %L, %L, '13:00', 'Beto', '1144443333')$$, current_setting('tests.srv30'), current_setting('tests.d5')),
  'horario_no_disponible', 'T12 un horario bloqueado no se puede pedir');
reset role;
select tests.como(:'uid_a');
select public.despublicar_negocio();
reset role;
select tests.como_anonima(:'c2');
select tests.lanza(format($$select public.pedir_turno('carito', %L, %L, '14:00', 'Beto', '1144443333')$$, current_setting('tests.srv30'), current_setting('tests.d5')),
  'horario_no_disponible', 'T12 con la página despublicada no se piden turnos');
reset role;

rollback;

\echo
\echo 'TODAS LAS PRUEBAS DEL HITO 1.4 PASARON'
