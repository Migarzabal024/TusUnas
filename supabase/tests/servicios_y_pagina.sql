-- Pruebas del hito 1.2: servicios, publicación y página pública (S1 a S9 de docs/hito-1-2.md).
-- Se ejecutan con psql dentro de una transacción que termina en ROLLBACK:
-- no dejan datos. Cualquier fallo corta la ejecución con un error.
--
--   psql "$DATABASE_URL" -v ON_ERROR_STOP=1 -f supabase/tests/servicios_y_pagina.sql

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

-- ---------------------------------------------------------------------------
-- Permisos generales (S1, S2)
-- ---------------------------------------------------------------------------
select tests.ok(
  not exists (
    select 1 from information_schema.role_table_grants
    where table_schema = 'public' and grantee in ('anon', 'PUBLIC')
  ),
  'S2 anon y PUBLIC no tienen permisos sobre ninguna tabla');

select tests.ok(
  (select array_agg(routine_name::text order by routine_name)
     from information_schema.routine_privileges
    where routine_schema = 'public' and grantee in ('anon', 'PUBLIC')
      and privilege_type = 'EXECUTE')
  = array['horarios_disponibles', 'pagina_publica'],
  'S2 anon solo puede ejecutar la página pública y sus horarios');

select tests.ok(
  not has_table_privilege('authenticated', 'public.servicios', 'delete'),
  'S5 nadie puede borrar servicios');
select tests.ok(
  not has_column_privilege('authenticated', 'public.servicios', 'negocio_id', 'update')
  and not has_column_privilege('authenticated', 'public.servicios', 'id', 'update'),
  'S1 no se puede mover un servicio a otro negocio ni cambiar su id');
select tests.ok(
  not has_column_privilege('authenticated', 'public.negocios', 'estado_publicacion', 'update'),
  'S6 estado_publicacion solo cambia con publicar_negocio y despublicar_negocio');
select tests.ok(
  (select bool_and(c.relrowsecurity)
   from pg_class c join pg_namespace n on n.oid = c.relnamespace
   where n.nspname = 'public' and c.relkind = 'r'),
  'todas las tablas de public tienen RLS activada');

-- ---------------------------------------------------------------------------
-- anon
-- ---------------------------------------------------------------------------
set local role anon;
select set_config('request.jwt.claims', '', true);
select tests.lanza('select * from public.servicios', 'permission denied',
  'S2 anon no lee servicios');
select tests.lanza($$select public.publicar_negocio()$$, 'permission denied',
  'S2 anon no ejecuta publicar_negocio');
select tests.lanza($$select public.despublicar_negocio()$$, 'permission denied',
  'S2 anon no ejecuta despublicar_negocio');
select tests.lanza($$select public.negocio_del_usuario()$$, 'permission denied',
  'S2 anon no ejecuta negocio_del_usuario');
select tests.ok(public.pagina_publica('nada') is null,
  'anon puede llamar pagina_publica (devuelve null si no existe)');
reset role;

-- Sesión autenticada pero sin identidad
set local role authenticated;
select set_config('request.jwt.claims', '', true);
select tests.lanza($$select public.publicar_negocio()$$, 'no_autenticado',
  'sin identidad no se puede publicar');
reset role;

-- ---------------------------------------------------------------------------
-- Palabras reservadas nuevas (S9)
-- ---------------------------------------------------------------------------
select tests.como(:'uid_c');
select tests.lanza($$select public.publicar_negocio()$$, 'sin_negocio',
  'una cuenta sin negocio no puede publicar');
select tests.ok(public.slug_disponible('servicios') = 'reservado', 'S9 "servicios" es reservado');
select tests.ok(public.slug_disponible('pagina') = 'reservado', 'S9 "pagina" es reservado');
select tests.ok(public.slug_disponible('agenda') = 'reservado', 'S9 "agenda" es reservado');
select tests.lanza($$select public.crear_negocio('Prueba', 'clientas')$$, 'slug_reservado',
  'S9 no se crea un negocio con un slug reservado nuevo');
reset role;

-- ---------------------------------------------------------------------------
-- Usuario A: servicios
-- ---------------------------------------------------------------------------
select tests.como(:'uid_a');
select public.crear_negocio('Uñas de Carito', 'carito');
select set_config('tests.negocio_a', (select id::text from public.negocios), false);

select tests.ok(tests.cuenta('select 1 from public.servicios') = 0, 'A empieza sin servicios');
select tests.ok(
  (select estado_publicacion from public.negocios) = 'borrador',
  'S6 un negocio nuevo empieza en borrador');

select tests.ok(
  tests.filas(format(
    $$insert into public.servicios (negocio_id, nombre, duracion_min, precio)
      values (%L, '  Semipermanente  ', 60, 18000)$$, current_setting('tests.negocio_a'))) = 1,
  'S1 A crea un servicio');
select tests.ok(
  (select nombre from public.servicios) = 'Semipermanente',
  'el nombre se guarda sin espacios sobrantes');
select tests.ok((select activo from public.servicios), 'un servicio nuevo está activo');
select set_config('tests.srv_a1', (select id::text from public.servicios), false);

select tests.lanza(format(
  $$insert into public.servicios (negocio_id, nombre, duracion_min, precio)
    values (%L, 'Otro', 50, 1000)$$, current_setting('tests.negocio_a')),
  'check', 'S3 duración que no es múltiplo de 15 se rechaza');
select tests.lanza(format(
  $$insert into public.servicios (negocio_id, nombre, duracion_min, precio)
    values (%L, 'Otro', 0, 1000)$$, current_setting('tests.negocio_a')),
  'check', 'S3 duración 0 se rechaza');
select tests.lanza(format(
  $$insert into public.servicios (negocio_id, nombre, duracion_min, precio)
    values (%L, 'Otro', 495, 1000)$$, current_setting('tests.negocio_a')),
  'check', 'S3 duración de más de 8 horas se rechaza');
select tests.lanza(format(
  $$insert into public.servicios (negocio_id, nombre, duracion_min, precio)
    values (%L, 'Otro', 60, -1)$$, current_setting('tests.negocio_a')),
  'check', 'S3 precio negativo se rechaza');
select tests.lanza(format(
  $$insert into public.servicios (negocio_id, nombre, duracion_min, precio)
    values (%L, 'Otro', 60, 99999999.5)$$, current_setting('tests.negocio_a')),
  'check', 'S3 precio demasiado alto se rechaza');
select tests.lanza(format(
  $$insert into public.servicios (negocio_id, nombre, duracion_min, precio)
    values (%L, 'x', 60, 1000)$$, current_setting('tests.negocio_a')),
  'check', 'S3 nombre de un caracter se rechaza');
select tests.lanza(format(
  $$insert into public.servicios (negocio_id, nombre, duracion_min, precio)
    values (%L, 'Gratis', 15, null)$$, current_setting('tests.negocio_a')),
  'null value', 'el precio es obligatorio');
select tests.ok(
  tests.filas(format(
    $$insert into public.servicios (negocio_id, nombre, duracion_min, precio)
      values (%L, 'Consulta', 15, 0)$$, current_setting('tests.negocio_a'))) = 1,
  'S3 un servicio de precio 0 es válido');

-- S4: nombres repetidos entre activos
select tests.lanza(format(
  $$insert into public.servicios (negocio_id, nombre, duracion_min, precio)
    values (%L, 'SEMIPERMANENTE', 45, 9000)$$, current_setting('tests.negocio_a')),
  'servicios_nombre_activo_unico', 'S4 no se repite un nombre activo (sin importar mayúsculas)');
select tests.lanza(format(
  $$insert into public.servicios (negocio_id, nombre, duracion_min, precio)
    values (%L, '  semipermanente ', 45, 9000)$$, current_setting('tests.negocio_a')),
  'servicios_nombre_activo_unico', 'S4 tampoco con espacios alrededor');

-- Editar
select tests.ok(
  tests.filas(format($$update public.servicios set precio = 20000, duracion_min = 75 where id = %L$$,
    current_setting('tests.srv_a1'))) = 1,
  'A edita precio y duración de su servicio');
select tests.ok(
  (select precio from public.servicios where id = current_setting('tests.srv_a1')::uuid) = 20000,
  'el cambio de precio quedó guardado');
select tests.ok(
  (select actualizado_en > creado_en from public.servicios where id = current_setting('tests.srv_a1')::uuid),
  'actualizado_en se renueva al editar un servicio');

-- Quitar / restaurar (S5)
select tests.ok(
  tests.filas(format($$update public.servicios set activo = false where id = %L$$,
    current_setting('tests.srv_a1'))) = 1,
  'S5 A quita un servicio (se desactiva)');
select tests.ok(tests.cuenta('select 1 from public.servicios') = 2,
  'S5 el servicio quitado sigue en la tabla');
select tests.lanza($$delete from public.servicios$$, 'permission denied',
  'S5 A no borra servicios');

select tests.ok(
  tests.filas(format(
    $$insert into public.servicios (negocio_id, nombre, duracion_min, precio)
      values (%L, 'Semipermanente', 60, 21000)$$, current_setting('tests.negocio_a'))) = 1,
  'S4 con el original quitado se puede crear otro con el mismo nombre');
select tests.lanza(format($$update public.servicios set activo = true where id = %L$$,
    current_setting('tests.srv_a1')),
  'servicios_nombre_activo_unico', 'S4 no se restaura un servicio si ya hay uno activo con su nombre');
select tests.ok(
  tests.filas(format($$update public.servicios set nombre = 'Semipermanente clásico' where id = %L$$,
    current_setting('tests.srv_a1'))) = 1,
  'se puede renombrar el servicio quitado');
select tests.ok(
  tests.filas(format($$update public.servicios set activo = true where id = %L$$,
    current_setting('tests.srv_a1'))) = 1,
  'S5 A restaura el servicio quitado');

-- S3: tope de servicios
select tests.ok(
  tests.filas(format(
    $$insert into public.servicios (negocio_id, nombre, duracion_min, precio)
      select %L, 'Relleno ' || g, 15, 1 from generate_series(1, 97) g$$,
    current_setting('tests.negocio_a'))) = 97,
  'A llega a 100 servicios');
select tests.lanza(format(
  $$insert into public.servicios (negocio_id, nombre, duracion_min, precio)
    values (%L, 'Uno más', 15, 1)$$, current_setting('tests.negocio_a')),
  'demasiados_servicios', 'S3 no se pasan los 100 servicios por negocio');

-- Dejar solo tres servicios activos para lo que sigue
select tests.ok(
  tests.filas($$update public.servicios set activo = false where nombre like 'Relleno %'$$) = 97,
  'se quitan los de relleno');

reset role;

-- ---------------------------------------------------------------------------
-- Antes de publicar: la página no existe para nadie (S6, S8)
-- ---------------------------------------------------------------------------
select tests.ok(public.pagina_publica('carito') is null, 'S8 un borrador no se ve en la página pública');
set local role anon;
select tests.ok(public.pagina_publica('carito') is null, 'S8 anon no ve un borrador');
reset role;

-- ---------------------------------------------------------------------------
-- Usuario B: aislamiento (S1)
-- ---------------------------------------------------------------------------
select tests.como(:'uid_b');
select tests.ok(tests.cuenta('select 1 from public.servicios') = 0, 'S1 B no ve ningún servicio ajeno');
select tests.lanza(format(
  $$insert into public.servicios (negocio_id, nombre, duracion_min, precio)
    values (%L, 'Intruso', 60, 1)$$, current_setting('tests.negocio_a')),
  'row-level security', 'S1 B no crea servicios en el negocio de A');
select tests.ok(
  tests.filas(format($$update public.servicios set precio = 1 where id = %L$$,
    current_setting('tests.srv_a1'))) = 0,
  'S1 B no modifica servicios de A (0 filas)');
select tests.ok(
  tests.filas(format($$update public.servicios set activo = false where negocio_id = %L$$,
    current_setting('tests.negocio_a'))) = 0,
  'S1 B no quita servicios de A (0 filas)');
select tests.lanza($$select public.publicar_negocio()$$, 'sin_negocio',
  'B sin negocio no puede publicar');

select public.crear_negocio('Barbería Norte', 'barberia-norte');
select set_config('tests.negocio_b', (select id::text from public.negocios), false);
select tests.lanza($$select public.publicar_negocio()$$, 'falta_servicio',
  'S6 no se publica sin servicios activos');
select tests.lanza(
  $$update public.negocios set estado_publicacion = 'publicada'$$, 'permission denied',
  'S6 B no se publica a mano con un UPDATE');

select tests.ok(
  tests.filas(format(
    $$insert into public.servicios (negocio_id, nombre, duracion_min, precio)
      values (%L, 'Corte', 30, 8000)$$, current_setting('tests.negocio_b'))) = 1,
  'B crea su servicio (puede llamarse igual que uno de otro negocio)');
select tests.ok(tests.cuenta('select 1 from public.servicios') = 1, 'S1 B ve solo su servicio');
select tests.lanza(format(
  $$update public.servicios set negocio_id = %L$$, current_setting('tests.negocio_a')),
  'permission denied', 'S1 B no mueve su servicio al negocio de A');
reset role;

-- ---------------------------------------------------------------------------
-- A publica (S6, S7, S8)
-- ---------------------------------------------------------------------------
select tests.como(:'uid_a');
select tests.ok(
  (public.publicar_negocio()).estado_publicacion = 'publicada', 'S6 A publica con servicios activos');
select tests.ok(
  (public.publicar_negocio()).estado_publicacion = 'publicada', 'publicar dos veces no rompe nada');
reset role;

set local role anon;
select set_config('request.jwt.claims', '', true);
select tests.ok(public.pagina_publica('carito') is not null, 'S8 anon ve la página publicada');
select tests.ok(public.pagina_publica('  CARITO ') is not null, 'S8 el slug se busca sin importar mayúsculas');
select tests.ok(public.pagina_publica('barberia-norte') is null, 'S8 el negocio de B sigue siendo borrador');
select tests.ok(public.pagina_publica('') is null, 'S8 slug vacío devuelve null');
select tests.ok(public.pagina_publica(null) is null, 'S8 slug nulo devuelve null');
select tests.ok(
  public.pagina_publica('carito') ->> 'nombre' = 'Uñas de Carito', 'la página trae el nombre del negocio');
select tests.ok(
  jsonb_array_length(public.pagina_publica('carito') -> 'servicios') = 3,
  'la página muestra solo los 3 servicios activos (no los 97 quitados)');
select tests.ok(
  (select array_agg(s ->> 'nombre' order by s ->> 'nombre')
     from jsonb_array_elements(public.pagina_publica('carito') -> 'servicios') s)
  = array['Consulta', 'Semipermanente', 'Semipermanente clásico'],
  'los servicios que muestra son los activos');
select tests.ok(
  (select bool_and(s ?& array['id', 'nombre', 'duracion_min', 'precio'] and not (s ? 'activo'))
     from jsonb_array_elements(public.pagina_publica('carito') -> 'servicios') s),
  'S8 cada servicio trae solo id, nombre, duración y precio');
select tests.ok(
  not (public.pagina_publica('carito') ?| array['id', 'negocio_id', 'user_id', 'email', 'estado_publicacion']),
  'S8 la página no expone ids de negocio ni de usuarios');
reset role;

-- S7: no se quita el último servicio de una página publicada
select tests.como(:'uid_b');
select public.publicar_negocio();
select tests.lanza(format($$update public.servicios set activo = false where negocio_id = %L$$,
    current_setting('tests.negocio_b')),
  'publicada_sin_servicios', 'S7 no se quita el último servicio activo de una página publicada');
select tests.ok(
  (select activo from public.servicios), 'el servicio sigue activo tras el intento');
select tests.ok(
  (public.despublicar_negocio()).estado_publicacion = 'borrador', 'B despublica su página');
select tests.ok(
  tests.filas(format($$update public.servicios set activo = false where negocio_id = %L$$,
    current_setting('tests.negocio_b'))) = 1,
  'S7 despublicada, sí se puede quitar el último servicio');
reset role;

set local role anon;
select tests.ok(public.pagina_publica('barberia-norte') is null, 'S8 una página despublicada deja de verse');
reset role;

-- A puede quitar un servicio si le quedan otros activos
select tests.como(:'uid_a');
select tests.ok(
  tests.filas($$update public.servicios set activo = false where nombre = 'Consulta'$$) = 1,
  'S7 A quita un servicio si le quedan otros activos');
reset role;
set local role anon;
select tests.ok(
  jsonb_array_length(public.pagina_publica('carito') -> 'servicios') = 2,
  'S8 la página pública ya no muestra el servicio quitado');
reset role;

-- A despublica y el negocio sigue intacto
select tests.como(:'uid_a');
select tests.ok(
  (public.despublicar_negocio()).estado_publicacion = 'borrador', 'A despublica su página');
select tests.ok(tests.cuenta('select 1 from public.servicios') = 100,
  'despublicar no borra ningún servicio');
reset role;
set local role anon;
select tests.ok(public.pagina_publica('carito') is null, 'S8 despublicada, anon deja de verla');
reset role;

rollback;

\echo
\echo 'TODAS LAS PRUEBAS DEL HITO 1.2 PASARON'
