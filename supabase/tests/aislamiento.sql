-- Pruebas de aislamiento y permisos de la etapa 1 (V1 a V11 de docs/etapa-1.md).
-- Se ejecutan con psql dentro de una transacción que termina en ROLLBACK:
-- no dejan datos. Cualquier fallo corta la ejecución con un error.
--
--   psql "$DATABASE_URL" -v ON_ERROR_STOP=1 -f supabase/tests/aislamiento.sql

\set ON_ERROR_STOP on
\set uid_a '11111111-1111-1111-1111-111111111111'
\set uid_b '22222222-2222-2222-2222-222222222222'

begin;

-- ---------------------------------------------------------------------------
-- Ayudas de prueba (solo existen dentro de esta transacción)
-- ---------------------------------------------------------------------------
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

-- Espera que p_sql lance un error cuyo mensaje contenga p_esperado.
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

-- Cantidad de filas que devuelve una consulta con el rol actual.
create function tests.cuenta(p_sql text) returns bigint
language plpgsql as $$
declare n bigint;
begin
  execute 'select count(*) from (' || p_sql || ') t' into n;
  return n;
end $$;

-- Filas afectadas por una instrucción con el rol actual.
create function tests.filas(p_sql text) returns bigint
language plpgsql as $$
declare n bigint;
begin
  execute p_sql;
  get diagnostics n = row_count;
  return n;
end $$;

grant execute on all functions in schema tests to anon, authenticated;

-- Actuar como un usuario autenticado (llamar con el rol original).
create function tests.como(p_user uuid) returns void
language plpgsql as $$
begin
  perform set_config('request.jwt.claims',
    json_build_object('sub', p_user, 'role', 'authenticated')::text, true);
  perform set_config('role', 'authenticated', true);
end $$;

-- ---------------------------------------------------------------------------
-- Datos de partida (como administrador de la base)
-- ---------------------------------------------------------------------------
insert into auth.users (id, email) values
  (:'uid_a', 'a@example.com'),
  (:'uid_b', 'b@example.com');

-- ---------------------------------------------------------------------------
-- Permisos generales: nada abierto para anon ni para PUBLIC (V1, V2, R2)
-- ---------------------------------------------------------------------------
select tests.ok(
  not exists (
    select 1 from information_schema.role_table_grants
    where table_schema = 'public' and grantee in ('anon', 'PUBLIC')
  ),
  'anon y PUBLIC no tienen permisos sobre ninguna tabla de public');

-- Etapa 2 (S9): la única función que anon puede ejecutar es pagina_publica.
select tests.ok(
  not exists (
    select 1 from information_schema.routine_privileges
    where routine_schema = 'public' and grantee in ('anon', 'PUBLIC')
      and routine_name <> 'pagina_publica'
  ),
  'anon y PUBLIC no pueden ejecutar ninguna función de public salvo pagina_publica');

select tests.ok(
  not has_table_privilege('authenticated', 'public.negocios', 'insert')
  and not has_table_privilege('authenticated', 'public.negocios', 'delete')
  and not has_table_privilege('authenticated', 'public.miembros_negocio', 'insert')
  and not has_table_privilege('authenticated', 'public.miembros_negocio', 'update')
  and not has_table_privilege('authenticated', 'public.miembros_negocio', 'delete'),
  'authenticated no puede insertar ni borrar directamente');

select tests.ok(
  not has_column_privilege('authenticated', 'public.negocios', 'slug', 'update')
  and not has_column_privilege('authenticated', 'public.negocios', 'estado_publicacion', 'update')
  and not has_column_privilege('authenticated', 'public.negocios', 'estado_operativo', 'update'),
  'authenticated no puede cambiar slug ni estados (R6)');

select tests.ok(
  (select bool_and(c.relrowsecurity)
   from pg_class c join pg_namespace n on n.oid = c.relnamespace
   where n.nspname = 'public' and c.relkind = 'r'),
  'todas las tablas de public tienen RLS activada');

-- ---------------------------------------------------------------------------
-- anon (V1, V2)
-- ---------------------------------------------------------------------------
set local role anon;
select set_config('request.jwt.claims', '', true);

select tests.lanza('select * from public.negocios', 'permission denied',
  'V1 anon no lee negocios');
select tests.lanza('select * from public.miembros_negocio', 'permission denied',
  'V1 anon no lee miembros_negocio');
select tests.lanza($$select public.crear_negocio('Hola', 'hola-mundo')$$, 'permission denied',
  'V2 anon no ejecuta crear_negocio');
select tests.lanza($$select public.es_miembro(gen_random_uuid())$$, 'permission denied',
  'anon no ejecuta es_miembro');
select tests.lanza($$select public.slug_disponible('hola')$$, 'permission denied',
  'anon no ejecuta slug_disponible');
reset role;

-- ---------------------------------------------------------------------------
-- Sesión sin identidad (rol authenticated pero sin sub)
-- ---------------------------------------------------------------------------
set local role authenticated;
select set_config('request.jwt.claims', '', true);
select tests.lanza($$select public.crear_negocio('Hola', 'hola-mundo')$$, 'no_autenticado',
  'sin identidad no se puede crear un negocio');
reset role;

-- ---------------------------------------------------------------------------
-- Usuario A
-- ---------------------------------------------------------------------------
select tests.como(:'uid_a');

select tests.ok(public.slug_disponible('carito') = 'ok', 'slug libre figura como ok');
select tests.ok(public.slug_disponible('A') = 'invalido', 'slug demasiado corto es invalido');
select tests.ok(public.slug_disponible('-carito') = 'invalido', 'slug que empieza con guion es invalido');
select tests.ok(public.slug_disponible('con espacio') = 'invalido', 'slug con espacio es invalido');
select tests.ok(public.slug_disponible('admin') = 'reservado', 'admin es reservado');

select tests.lanza($$select public.crear_negocio('x', 'carito')$$, 'nombre_invalido',
  'V8 nombre de un caracter se rechaza');
select tests.lanza($$select public.crear_negocio('Carito', 'ab')$$, 'slug_invalido',
  'V8 slug de 2 caracteres se rechaza');
select tests.lanza($$select public.crear_negocio('Carito', 'login')$$, 'slug_reservado',
  'V8 slug reservado se rechaza');

select tests.ok(
  (public.crear_negocio('  Uñas de Carito  ', 'Carito')).slug = 'carito',
  'V3 A crea su negocio (nombre sin espacios, slug en minúsculas)');

select tests.ok(tests.cuenta('select 1 from public.negocios') = 1, 'V3 A ve su negocio');
select tests.ok(tests.cuenta('select 1 from public.miembros_negocio') = 1, 'V3 A ve su membresía');
select tests.ok(
  (select nombre from public.negocios) = 'Uñas de Carito', 'el nombre se guardó sin espacios sobrantes');
select tests.ok(
  public.es_miembro((select id from public.negocios)), 'A es miembro de su negocio');
select tests.ok(
  (select zona_horaria from public.negocios) = 'America/Argentina/Buenos_Aires',
  'zona horaria por defecto de Argentina');
select tests.ok(
  (select estado_publicacion from public.negocios) = 'borrador'
  and (select estado_operativo from public.negocios) = 'activo',
  'el negocio nace en borrador y activo');

select tests.lanza($$select public.crear_negocio('Otro', 'otro-negocio')$$, 'ya_tiene_negocio',
  'V7 A no puede crear un segundo negocio');

select tests.lanza($$insert into public.negocios (slug, nombre) values ('hack', 'Hack')$$,
  'permission denied', 'V6 A no inserta directo en negocios');
select tests.lanza(
  format($$insert into public.miembros_negocio (negocio_id, user_id) values (%L, %L)$$,
    (select id from public.negocios), :'uid_b'),
  'permission denied', 'V6 A no inserta directo en miembros_negocio');
select tests.lanza($$delete from public.negocios$$, 'permission denied',
  'A no borra negocios');

select tests.lanza($$update public.negocios set slug = 'otro'$$, 'permission denied',
  'V9 A no cambia el slug');
select tests.lanza($$update public.negocios set estado_publicacion = 'publicada'$$, 'permission denied',
  'V9 A no se publica por su cuenta');
select tests.lanza($$update public.negocios set estado_operativo = 'pausado'$$, 'permission denied',
  'V9 A no cambia el estado operativo');

select tests.lanza($$update public.negocios set zona_horaria = 'Marte/Olimpo'$$, 'zona_horaria_invalida',
  'V10 zona horaria inválida se rechaza');
select tests.ok(
  tests.filas($$update public.negocios set zona_horaria = 'America/Argentina/Cordoba'$$) = 1,
  'V10 zona horaria válida se acepta');

select tests.ok(
  tests.filas($$update public.negocios set nombre = 'Uñas Carito Studio', paso_configuracion = 2$$) = 1,
  'A actualiza nombre y paso de configuración');
select tests.ok(
  (select actualizado_en > creado_en from public.negocios),
  'V11 actualizado_en se renueva al modificar');
select tests.lanza($$update public.negocios set paso_configuracion = 99$$, 'check',
  'paso de configuración fuera de rango se rechaza');

-- Guardar el id de A para usarlo desde la sesión de B (como administrador).
reset role;
select set_config('tests.negocio_a', (select id::text from public.negocios), false);

-- ---------------------------------------------------------------------------
-- Usuario B (otro profesional)
-- ---------------------------------------------------------------------------
select tests.como(:'uid_b');

select tests.ok(tests.cuenta('select 1 from public.negocios') = 0,
  'V4 B no ve ningún negocio antes de crear el suyo');
select tests.ok(tests.cuenta('select 1 from public.miembros_negocio') = 0,
  'V4 B no ve ninguna membresía ajena');
select tests.ok(
  not public.es_miembro(current_setting('tests.negocio_a')::uuid),
  'B no es miembro del negocio de A');

select tests.ok(
  tests.filas(format($$update public.negocios set nombre = 'Hackeado' where id = %L$$,
    current_setting('tests.negocio_a'))) = 0,
  'V5 B no modifica el negocio de A (0 filas afectadas)');

select tests.lanza(
  format($$insert into public.miembros_negocio (negocio_id, user_id) values (%L, %L)$$,
    current_setting('tests.negocio_a'), :'uid_b'),
  'permission denied', 'V6 B no puede agregarse como miembro del negocio de A');

select tests.ok(public.slug_disponible('carito') = 'en_uso', 'slug de A figura como en_uso para B');
select tests.lanza($$select public.crear_negocio('Copia', 'carito')$$, 'slug_en_uso',
  'V8 B no puede repetir el slug de A');

select tests.ok(
  (public.crear_negocio('Barbería Norte', 'barberia-norte')).slug = 'barberia-norte',
  'B crea su propio negocio');
select tests.ok(tests.cuenta('select 1 from public.negocios') = 1, 'V4 B ve solo su negocio');
select tests.ok(
  tests.cuenta(format('select 1 from public.negocios where id = %L',
    current_setting('tests.negocio_a'))) = 0,
  'V4 B sigue sin ver el negocio de A');
select tests.ok(tests.cuenta('select 1 from public.miembros_negocio') = 1,
  'V4 B ve solo su propia membresía');

-- A sigue viendo solo lo suyo y sin cambios de B.
reset role;
select tests.como(:'uid_a');
select tests.ok(tests.cuenta('select 1 from public.negocios') = 1, 'A sigue viendo solo su negocio');
select tests.ok(
  (select nombre from public.negocios) = 'Uñas Carito Studio',
  'el negocio de A conserva su nombre tras los intentos de B');
reset role;

rollback;

\echo
\echo 'TODAS LAS PRUEBAS PASARON'
