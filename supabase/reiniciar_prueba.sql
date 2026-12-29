-- =============================================================================
-- REINICIO DEL PROYECTO DE PRUEBA DE SUPABASE
-- Borra las tablas y funciones del prototipo anterior (etapas 1 y 2) para poder
-- cargar la migración nueva desde cero.
--
-- ATENCIÓN: borra TODOS los negocios, servicios y miembros que hayas creado
-- probando. NO borra los usuarios (Authentication → Users). Úsalo solo en un
-- proyecto de pruebas, nunca con datos reales.
-- =============================================================================

drop table if exists public.servicios        cascade;
drop table if exists public.miembros_negocio cascade;
drop table if exists public.negocios         cascade;

drop function if exists public.pagina_publica(text);
drop function if exists public.despublicar_negocio();
drop function if exists public.publicar_negocio();
drop function if exists public.negocio_del_usuario();
drop function if exists public.proteger_publicada_con_servicios();
drop function if exists public.limitar_servicios();
drop function if exists public.normalizar_servicio();
drop function if exists public.crear_negocio(text, text);
drop function if exists public.slug_disponible(text);
drop function if exists public.es_miembro(uuid);
drop function if exists public.validar_zona_horaria_negocio();
drop function if exists public.slug_reservado(text);
drop function if exists public.tocar_actualizado_en();
