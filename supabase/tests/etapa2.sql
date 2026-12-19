-- Pruebas de la etapa 2: servicios, publicación y página pública (V14 a V30 de docs/etapa-2.md).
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
-- Datos de partida
-- ---------------------------------------------------------------------------
insert into auth.users (id, email) values
  (:'uid_a', 'a@example.com'),
  (:'uid_b', 'b@example.com');

select tests.como(:'uid_a');
select public.crear_negocio('Uñas de Carito', 'carito');
select set_config('tests.neg_a', (select id::text from public.negocios), false);
reset role;
select tests.como(:'uid_b');
select public.crear_negocio('Pestañas de Ana', 'ana');
select set_config('tests.neg_b', (select id::text from public.negocios), false);
reset role;

-- ---------------------------------------------------------------------------
-- Permisos generales (S1, S2)
-- ---------------------------------------------------------------------------
select tests.ok(
  not has_table_privilege('authenticated', 'public.servicios', 'delete')
  and not has_table_privilege('anon', 'public.servicios', 'select')
  and not has_table_privilege('anon', 'public.servicios', 'insert'),
  'V14 nadie borra servicios y anon no toca la tabla');
select tests.ok(
  not has_column_privilege('authenticated', 'public.servicios', 'negocio_id', 'update'),
  'V14 un servicio no se puede pasar a otro negocio');
select tests.ok(
  (select relrowsecurity from pg_class where oid = 'public.servicios'::regclass),
  'V14 servicios tiene RLS activada');

-- ---------------------------------------------------------------------------
-- Datos del negocio
-- ---------------------------------------------------------------------------
select tests.como(:'uid_a');

select tests.ok(
  tests.filas($$update public.negocios set descripcion = 'Manicuría y nail art', contacto_whatsapp = '5491155551111', modalidades = array['local','domicilio']$$) = 1,
  'V15 A completa descripción, contacto y modalidades');
select tests.lanza($$update public.negocios set contacto_whatsapp = '11-5555'$$, 'contacto_whatsapp',
  'V15 contacto con formato inválido se rechaza');
select tests.lanza($$update public.negocios set modalidades = array[]::text[]$$, 'modalidades',
  'V15 modalidades vacías se rechazan');
select tests.lanza($$update public.negocios set modalidades = array['local','volando']$$, 'modalidades',
  'V15 modalidad desconocida se rechaza');
select tests.lanza($$update public.negocios set descripcion = repeat('x', 301)$$, 'descripcion',
  'V15 descripción de más de 300 caracteres se rechaza');

-- ---------------------------------------------------------------------------
-- Alta de servicios (S3, S4)
-- ---------------------------------------------------------------------------
select tests.lanza(
  format($$insert into public.servicios (negocio_id, nombre, duracion_min, precio) values (%L, 'x', 60, 100)$$, current_setting('tests.neg_a')),
  'nombre', 'V16 nombre de un caracter se rechaza');
select tests.lanza(
  format($$insert into public.servicios (negocio_id, nombre, duracion_min, precio) values (%L, 'Semi', 50, 100)$$, current_setting('tests.neg_a')),
  'duracion_min', 'V16 duración que no es múltiplo de 15 se rechaza');
select tests.lanza(
  format($$insert into public.servicios (negocio_id, nombre, duracion_min, precio) values (%L, 'Semi', 0, 100)$$, current_setting('tests.neg_a')),
  'duracion_min', 'V16 duración cero se rechaza');
select tests.lanza(
  format($$insert into public.servicios (negocio_id, nombre, duracion_min, precio) values (%L, 'Semi', 600, 100)$$, current_setting('tests.neg_a')),
  'duracion_min', 'V16 duración mayor a 8 horas se rechaza');
select tests.lanza(
  format($$insert into public.servicios (negocio_id, nombre, duracion_min, tiempo_adicional_min, precio) values (%L, 'Semi', 60, 10, 100)$$, current_setting('tests.neg_a')),
  'tiempo_adicional_min', 'V16 tiempo adicional que no es múltiplo de 15 se rechaza');
select tests.lanza(
  format($$insert into public.servicios (negocio_id, nombre, duracion_min, precio) values (%L, 'Semi', 60, -1)$$, current_setting('tests.neg_a')),
  'precio', 'V16 precio negativo se rechaza');

select tests.ok(
  tests.filas(format($$insert into public.servicios (negocio_id, nombre, descripcion, duracion_min, tiempo_adicional_min, precio)
    values (%L, '  Semipermanente  ', 'Esmalte de larga duración', 60, 15, 18000)$$, current_setting('tests.neg_a'))) = 1,
  'V17 A crea un servicio en su negocio');
select tests.ok(tests.cuenta('select 1 from public.servicios') = 1, 'V17 A ve su servicio');
select tests.lanza(
  format($$insert into public.servicios (negocio_id, nombre, duracion_min, precio) values (%L, 'semipermanente', 30, 1)$$, current_setting('tests.neg_a')),
  'servicios_nombre_activo_unico', 'V18 dos servicios activos con el mismo nombre se rechazan');
select tests.lanza(
  format($$insert into public.servicios (negocio_id, nombre, duracion_min, precio) values (%L, 'Intruso', 30, 1)$$, current_setting('tests.neg_b')),
  'row-level security', 'V19 A no crea servicios en el negocio de B');
select tests.lanza($$delete from public.servicios$$, 'permission denied',
  'V20 A no borra servicios');

-- ---------------------------------------------------------------------------
-- Publicar (S6, S7, S8)
-- ---------------------------------------------------------------------------
reset role;
select tests.como(:'uid_b');
select tests.lanza($$select public.publicar_negocio()$$, 'falta_contacto',
  'V21 B no publica sin contacto');
select tests.ok(
  tests.filas($$update public.negocios set contacto_whatsapp = '5491166662222'$$) = 1, 'B carga su contacto');
select tests.lanza($$select public.publicar_negocio()$$, 'falta_servicio',
  'V21 B no publica sin ningún servicio activo');
reset role;

-- anon sin sesión no puede publicar
set local role anon;
select set_config('request.jwt.claims', '', true);
select tests.lanza($$select public.publicar_negocio()$$, 'permission denied', 'V22 anon no publica');
select tests.lanza($$select public.despublicar_negocio()$$, 'permission denied', 'V22 anon no despublica');
reset role;

select tests.como(:'uid_a');
select tests.lanza($$update public.negocios set estado_publicacion = 'publicada'$$, 'permission denied',
  'V22 A no se publica con un update directo');
select tests.ok((public.publicar_negocio()).estado_publicacion = 'publicada', 'V23 A publica con datos completos');
select tests.ok((select estado_publicacion from public.negocios) = 'publicada', 'V23 queda publicada');

select tests.lanza(
  $$update public.servicios set activo = false$$, 'publicada_sin_servicios',
  'V24 no se puede quitar el último servicio de una página publicada');
select tests.ok(
  tests.filas(format($$insert into public.servicios (negocio_id, nombre, duracion_min, precio)
    values (%L, 'Esmaltado tradicional', 30, 8000)$$, current_setting('tests.neg_a'))) = 1,
  'A agrega un segundo servicio');
select tests.ok(
  tests.filas($$update public.servicios set activo = false where nombre = 'Semipermanente'$$) = 1,
  'V24 con otro servicio activo sí se puede quitar uno');
select tests.ok(
  tests.cuenta($$select 1 from public.servicios where not activo$$) = 1,
  'V25 el servicio quitado se conserva desactivado');
-- Un nombre desactivado se puede volver a usar y también restaurar.
select tests.ok(
  tests.filas(format($$insert into public.servicios (negocio_id, nombre, duracion_min, precio)
    values (%L, 'Semipermanente', 75, 19000)$$, current_setting('tests.neg_a'))) = 1,
  'V25 el nombre de un servicio quitado puede reutilizarse');
select tests.lanza(
  $$update public.servicios set activo = true where precio = 18000$$, 'servicios_nombre_activo_unico',
  'V25 no se restaura un servicio si su nombre ya está en uso');
select tests.ok(
  tests.filas($$update public.servicios set precio = 20000, duracion_min = 90 where precio = 19000$$) = 1,
  'V26 A edita precio y duración');

-- ---------------------------------------------------------------------------
-- Aislamiento entre negocios (V27)
-- ---------------------------------------------------------------------------
reset role;
select tests.como(:'uid_b');
select tests.ok(tests.cuenta('select 1 from public.servicios') = 0, 'V27 B no ve los servicios de A');
select tests.ok(
  tests.filas($$update public.servicios set precio = 1$$) = 0, 'V27 B no modifica servicios de A (0 filas)');
select tests.ok(
  tests.filas($$update public.servicios set activo = false$$) = 0, 'V27 B no desactiva servicios de A (0 filas)');
select tests.lanza($$update public.servicios set negocio_id = gen_random_uuid()$$, 'permission denied',
  'V27 B no mueve servicios entre negocios');
reset role;
select tests.como(:'uid_a');
select tests.ok(
  (select precio from public.servicios where nombre = 'Semipermanente' and activo) = 20000,
  'V27 los servicios de A siguen intactos');
reset role;

-- ---------------------------------------------------------------------------
-- Página pública (S9)
-- ---------------------------------------------------------------------------
set local role anon;
select set_config('request.jwt.claims', '', true);

select tests.ok(public.pagina_publica('carito') is not null, 'V28 anon ve la página publicada de A');
select tests.ok(public.pagina_publica('  CARITO ') is not null, 'V28 el slug se normaliza');
select tests.ok(public.pagina_publica('ana') is null, 'V28 anon no ve un negocio en borrador');
select tests.ok(public.pagina_publica('no-existe') is null, 'V28 slug inexistente devuelve null');
select tests.ok(public.pagina_publica(null) is null, 'V28 slug nulo devuelve null');
select tests.ok(
  jsonb_array_length(public.pagina_publica('carito') -> 'servicios') = 2,
  'V29 la página lista solo los servicios activos');
select tests.ok(
  not (public.pagina_publica('carito') -> 'servicios')::text like '%18000%',
  'V29 la página no muestra el servicio desactivado');
select tests.ok(
  (select array_agg(k order by k) from jsonb_object_keys(public.pagina_publica('carito')) k)
    = array['contacto_whatsapp','descripcion','modalidades','nombre','pausado','servicios','slug','zona_horaria'],
  'V30 la página expone solo campos públicos (sin ids ni usuarios)');
select tests.ok(
  (select array_agg(k order by k) from jsonb_object_keys((public.pagina_publica('carito') -> 'servicios') -> 0) k)
    = array['descripcion','duracion_min','id','nombre','precio','tiempo_adicional_min'],
  'V30 cada servicio expone solo campos públicos');
select tests.lanza($$select * from public.servicios$$, 'permission denied', 'V30 anon sigue sin leer la tabla servicios');
reset role;

-- Despublicar oculta la página; pausar también la marca.
select tests.como(:'uid_a');
select tests.ok((public.despublicar_negocio()).estado_publicacion = 'borrador', 'V31 A despublica');
reset role;
set local role anon;
select set_config('request.jwt.claims', '', true);
select tests.ok(public.pagina_publica('carito') is null, 'V31 despublicada deja de verse');
reset role;

-- Con la página en borrador sí se puede quitar el último servicio.
select tests.como(:'uid_a');
select tests.ok(
  tests.filas($$update public.servicios set activo = false$$) >= 1,
  'V32 en borrador se pueden quitar todos los servicios');
select tests.lanza($$select public.publicar_negocio()$$, 'falta_servicio',
  'V32 y entonces no se puede volver a publicar');
reset role;

rollback;

\echo
\echo 'PRUEBAS DE LA ETAPA 2: TODAS PASARON'
