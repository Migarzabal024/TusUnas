function extraerMensaje(error: unknown): string {
  if (error instanceof Error) return error.message
  if (typeof error === 'object' && error !== null && 'message' in error) {
    const mensaje = (error as { message: unknown }).message
    if (typeof mensaje === 'string') return mensaje
  }
  return typeof error === 'string' ? error : ''
}

/** Convierte errores de Supabase y de la base en mensajes para la persona. */
export function traducirError(error: unknown): string {
  const mensaje = extraerMensaje(error)
  const m = mensaje.toLowerCase()

  // Funciones de la base (supabase/migrations)
  if (m.includes('ya_tiene_negocio')) return 'Tu cuenta ya tiene un negocio creado.'
  if (m.includes('slug_en_uso')) return 'Ese enlace ya está en uso. Probá con otro.'
  if (m.includes('slug_reservado')) return 'Ese enlace no está disponible. Probá con otro.'
  if (m.includes('slug_invalido')) return 'El enlace solo puede tener letras, números y guiones (de 3 a 40 caracteres).'
  if (m.includes('nombre_invalido')) return 'El nombre debe tener entre 2 y 80 caracteres.'
  if (m.includes('sin_negocio')) return 'Tu cuenta todavía no tiene un negocio.'
  if (m.includes('servicios_nombre_activo_unico')) return 'Ya tenés un servicio activo con ese nombre.'
  if (m.includes('adicionales_nombre_activo_unico')) return 'Ya tenés un adicional activo con ese nombre.'
  if (m.includes('demasiados_adicionales'))
    return 'Llegaste al máximo de 50 adicionales. Quitá alguno para agregar otro.'
  if (m.includes('adicional_no_disponible')) {
    return 'Alguno de los adicionales que elegiste ya no está disponible. Recargá la página y elegí de nuevo.'
  }
  if (m.includes('turno_demasiado_largo')) return 'Con esos adicionales el turno duraría más de 8 horas. Sacá alguno.'
  if (m.includes('adicionales_') && m.includes('check')) {
    return 'Revisá los datos del adicional: el nombre, el monto o el tiempo extra no son válidos.'
  }
  if (m.includes('demasiados_servicios')) return 'Llegaste al máximo de 100 servicios. Quitá alguno para agregar otro.'
  if (m.includes('falta_servicio')) return 'Para publicar tu página cargá al menos un servicio.'
  if (m.includes('publicada_sin_servicios')) {
    return 'No podés quitar tu último servicio mientras la página está publicada. Despublicala primero o agregá otro servicio.'
  }
  if (m.includes('horario_no_disponible')) return 'Ese horario ya no está disponible. Elegí otro.'
  if (m.includes('datos_invalidos')) return 'Revisá tu nombre y tu teléfono.'
  if (m.includes('demasiados_pendientes')) {
    return 'Esta profesional tiene muchos pedidos sin responder. Probá de nuevo más tarde.'
  }
  if (m.includes('demasiados_pedidos')) {
    return 'Hiciste demasiados pedidos de turno. Esperá a que te respondan o probá más tarde.'
  }
  if (m.includes('turno_vencido')) return 'Ese pedido ya venció: pasó el tiempo para responderlo.'
  if (m.includes('turno_no_pendiente')) return 'Ese pedido ya fue respondido.'
  if (m.includes('turno_no_existe')) return 'No encontramos ese turno.'
  if (m.includes('horario_ocupado')) return 'Ese horario acaba de ser tomado. Elegí otro.'
  if (m.includes('falta_horario')) return 'Para habilitar tu agenda cargá al menos un horario de atención.'
  if (m.includes('agenda_sin_horarios')) {
    return 'No podés quitar tu último horario con la agenda habilitada. Agregá otro primero o pausá la agenda.'
  }
  if (m.includes('rango_superpuesto')) return 'Ese horario se superpone con otro del mismo día.'
  if (m.includes('demasiados_rangos')) return 'Cada día admite hasta 5 horarios de atención.'
  if (m.includes('bloqueo_pasado')) return 'Ese bloqueo ya terminó. Elegí una fecha y hora futuras.'
  if (m.includes('bloqueo_invalido')) {
    return 'Revisá el bloqueo: el final tiene que ser posterior al inicio y no durar más de un año.'
  }
  if (m.includes('demasiados_bloqueos')) return 'Llegaste al máximo de 200 bloqueos. Quitá alguno para agregar otro.'
  if (m.includes('horarios_atencion_') && m.includes('check')) {
    return 'Revisá el horario: el final tiene que ser posterior al inicio.'
  }
  if (m.includes('servicios_') && m.includes('check')) {
    return 'Revisá los datos del servicio: el nombre, la duración o el precio no son válidos.'
  }
  if (m.includes('row-level security') || m.includes('permission denied')) {
    return 'No tenés permiso para hacer eso.'
  }
  if (m.includes('no_autenticado')) return 'Tu sesión venció. Ingresá de nuevo.'

  // Configuración de la aplicación o de Supabase (no es culpa de quien ingresa)
  if (m.includes('api key') || m.includes('apikey') || m.includes('invalid jwt') || m.includes('secret api key')) {
    return 'La aplicación no está bien configurada: la clave de Supabase (VITE_SUPABASE_ANON_KEY) es incorrecta o no es la pública. Revisala en Vercel y volvé a desplegar.'
  }
  if (m.includes('error sending') || m.includes('smtp')) {
    return 'No se pudo enviar el correo. Revisá la configuración de correo (SMTP) en Supabase.'
  }
  if (m.includes('anonymous sign-ins are disabled') || m.includes('anonymous_provider_disabled')) {
    return 'Todavía no se pueden pedir turnos: falta activar los ingresos anónimos en Supabase (Authentication → Sign In / Providers).'
  }
  if (m.includes('signups not allowed') || m.includes('signup is disabled')) {
    return 'En este proyecto de Supabase está desactivado el registro de usuarios nuevos.'
  }

  // Supabase Auth
  if (m.includes('email address') && (m.includes('invalid') || m.includes('format'))) return 'El email no es válido.'
  if (m.includes('token has expired') || m.includes('otp_expired') || (m.includes('token') && m.includes('invalid'))) {
    return 'El código es incorrecto o ya venció. Pedí uno nuevo.'
  }
  if (m.includes('rate limit') || m.includes('you can only request this after') || m.includes('too many')) {
    return 'Hiciste demasiados intentos. Esperá un momento y probá de nuevo.'
  }
  if (m.includes('captcha')) return 'No se pudo verificar que no sos un robot. Probá de nuevo.'
  if (m.includes('unable to validate email')) return 'El email no es válido.'

  // Red
  if (m.includes('failed to fetch') || m.includes('networkerror') || m.includes('load failed')) {
    return 'No hay conexión con el servidor. Revisá tu internet.'
  }

  // Error que no reconocemos: se muestra el detalle técnico para poder diagnosticarlo.
  return mensaje
    ? `Ocurrió un error inesperado. Probá de nuevo. (Detalle técnico: ${mensaje.slice(0, 200)})`
    : 'Ocurrió un error inesperado. Probá de nuevo.'
}
