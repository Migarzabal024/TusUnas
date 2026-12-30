import os, sys, re
from datetime import datetime, timedelta
from zoneinfo import ZoneInfo
from playwright.sync_api import sync_playwright, expect
BASE = "http://localhost:5173"
SHOTS = os.environ.get("CAPTURAS", "capturas"); os.makedirs(SHOTS, exist_ok=True)
hoy = datetime.now(ZoneInfo("America/Argentina/Buenos_Aires")).date()
D = hoy + timedelta(days=3)
while D.isoweekday() > 5: D += timedelta(days=1)   # un día de lunes a viernes
lunes = lambda d: d - timedelta(days=d.isoweekday() - 1)
semanas = (lunes(D) - lunes(hoy)).days // 7
fD = D.isoformat()
errores = []; n = 0
def ok(m):
    global n; n += 1; print(f"  {n:02d} ok - {m}")
def vigilar(pg):
    pg.on("console", lambda m: errores.append(m.text) if m.type == "error" and "Failed to load resource" not in m.text and "fonts.g" not in m.text and "ERR_" not in m.text else None)
    pg.on("pageerror", lambda e: errores.append(str(e)))
    pg.route("**/fonts.g*/**", lambda r: r.abort())
CAL = '[aria-label="Calendario semanal"]'
with sync_playwright() as p:
    br = p.chromium.launch(executable_path=os.environ.get("CHROME_PATH") or None, args=["--no-sandbox"])
    pg = br.new_context(viewport={"width": 1100, "height": 1500}).new_page(); vigilar(pg)
    nav = lambda nombre: pg.get_by_role("navigation", name="Secciones").get_by_role("link", name=nombre, exact=True)
    def ir_a_semana():
        nav("Agenda").click(); expect(pg.locator(CAL)).to_be_visible()
        for _ in range(semanas): pg.get_by_role("button", name="Semana siguiente").click()
        pg.evaluate(f"document.querySelector('{CAL}').scrollTop = 448")
    def pos(celda):
        pg.locator(CAL).scroll_into_view_if_needed()
        b = pg.locator(f'[data-fecha="{fD}"]').bounding_box()
        return b["x"] + b["width"] / 2, b["y"] + celda * 14 + 7

    # ---- Preparación
    pg.goto(BASE + "/"); pg.wait_for_url("**/ingresar")
    pg.fill("#email", "carito@example.com"); pg.get_by_role("button", name="Enviarme el código").click()
    pg.fill("#codigo", "123456"); pg.get_by_role("button", name="Ingresar").click(); pg.wait_for_url("**/crear-negocio")
    pg.fill("#nombre", "Uñas de Carito"); pg.fill("#slug", "unas-de-carito")
    pg.get_by_role("button", name="Crear mi negocio").click(); pg.wait_for_url(BASE + "/")
    nav("Servicios").click()
    pg.get_by_role("button", name="+ Semipermanente").click(); pg.fill("#srv-precio", "18000"); pg.locator("#srv-duracion").select_option("60")
    pg.get_by_role("button", name="Agregar servicio").click(); expect(pg.get_by_text("Agregaste “Semipermanente”")).to_be_visible()
    pg.get_by_role("button", name="+ Agregar servicio").click(); pg.fill("#srv-nombre", "Esmaltado"); pg.fill("#srv-precio", "9000"); pg.locator("#srv-duracion").select_option("30")
    pg.get_by_role("button", name="Agregar servicio").click(); expect(pg.get_by_text("Agregaste “Esmaltado”")).to_be_visible()

    # ---- Adicionales (profesional)
    expect(pg.get_by_role("heading", name="Adicionales")).to_be_visible(); expect(pg.get_by_text("Todavía no cargaste adicionales")).to_be_visible(); ok("Servicios tiene la sección Adicionales, vacía al principio")
    pg.get_by_role("button", name="+ Diseño de uñas").click()
    expect(pg.locator("#adi-nombre")).to_have_value("Diseño de uñas"); expect(pg.locator("#adi-duracion")).to_have_value("30"); ok("un adicional de ejemplo viene con nombre y tiempo, falta el monto")
    pg.locator("#adi-duracion").select_option("0"); pg.get_by_role("button", name="Agregar adicional", exact=True).click()
    expect(pg.get_by_text("Sumá un monto, un tiempo extra o ambos.")).to_be_visible(); ok("un adicional sin monto ni tiempo se rechaza")
    pg.locator("#adi-duracion").select_option("30"); pg.fill("#adi-precio", "3000")
    pg.get_by_role("button", name="Agregar adicional", exact=True).click()
    expect(pg.get_by_text("Agregaste el adicional “Diseño de uñas”.")).to_be_visible(); expect(pg.get_by_text("+ $ 3.000 · + 30 min")).to_be_visible(); ok("agrega un adicional con monto y tiempo")
    pg.get_by_role("button", name="+ Agregar adicional", exact=True).click(); pg.fill("#adi-nombre", "Retiro de esmalte"); pg.fill("#adi-precio", "2000"); pg.locator("#adi-duracion").select_option("15")
    pg.get_by_role("button", name="Agregar adicional", exact=True).click(); expect(pg.get_by_text("Agregaste el adicional “Retiro de esmalte”.")).to_be_visible()
    pg.get_by_role("button", name="+ Agregar adicional", exact=True).click(); pg.fill("#adi-nombre", "Largo extra"); pg.locator("#adi-duracion").select_option("60")
    pg.get_by_role("button", name="Agregar adicional", exact=True).click(); expect(pg.get_by_text("+ 1 h", exact=True)).to_be_visible(); ok("puede ser solo tiempo (sin monto)")
    pg.get_by_role("button", name="+ Agregar adicional", exact=True).click(); pg.fill("#adi-nombre", "diseño DE uñas"); pg.fill("#adi-precio", "500")
    pg.get_by_role("button", name="Agregar adicional", exact=True).click(); expect(pg.get_by_text("Ya tenés un adicional activo con ese nombre.")).to_be_visible(); ok("no permite dos adicionales activos con el mismo nombre")
    pg.get_by_role("button", name="Cancelar").click()
    pg.get_by_role("button", name="Editar adicional Retiro de esmalte").click(); pg.fill("#adi-precio", "2500")
    pg.get_by_role("button", name="Guardar cambios del adicional").click(); expect(pg.get_by_text("Cambios guardados. Los turnos ya pedidos no cambian.")).to_be_visible(); expect(pg.get_by_text("+ $ 2.500 · + 15 min")).to_be_visible(); ok("edita el monto de un adicional")
    pg.get_by_role("button", name="Quitar adicional Largo extra").click(); expect(pg.get_by_role("alertdialog", name="Quitar Largo extra")).to_be_visible()
    pg.get_by_role("button", name="Sí, quitar").click(); expect(pg.get_by_text("Quitaste “Largo extra”.")).to_be_visible()
    pg.get_by_text("Adicionales que ya no ofrezco (1)").click(); expect(pg.get_by_role("button", name="Restaurar adicional Largo extra")).to_be_visible(); ok("quitar un adicional lo guarda aparte, sin borrarlo")
    pg.get_by_role("button", name="Restaurar adicional Largo extra").click(); expect(pg.get_by_role("button", name="Editar adicional Largo extra")).to_be_visible(); ok("se puede restaurar")
    pg.get_by_role("button", name="Quitar adicional Largo extra").click(); pg.get_by_role("button", name="Sí, quitar").click(); expect(pg.get_by_text("Quitaste “Largo extra”.")).to_be_visible()
    pg.screenshot(path=os.path.join(SHOTS, "adicionales_gestor.png"), full_page=True)

    # ---- Carga rápida
    ir_a_semana()
    expect(pg.get_by_role("heading", name="Carga rápida de la semana")).to_be_visible()
    for d in ["Lunes", "Martes", "Miércoles", "Jueves", "Viernes"]: expect(pg.get_by_role("button", name=d, exact=True)).to_have_attribute("aria-pressed", "true")
    for d in ["Sábado", "Domingo"]: expect(pg.get_by_role("button", name=d, exact=True)).to_have_attribute("aria-pressed", "false")
    expect(pg.locator("#rap-desde")).to_have_value("0"); expect(pg.locator("#rap-hasta")).to_have_value("1440"); ok("la carga rápida viene con lunes a viernes y todo el día")
    pg.get_by_role("button", name="Cargar en los días elegidos").click()
    expect(pg.get_by_text("Listo: cargaste lunes, martes, miércoles, jueves y viernes de 00:00 a 24:00.")).to_be_visible()
    expect(pg.get_by_role("button", name="Horario de atención de 00:00 a 24:00")).to_have_count(5); ok("un clic carga los 5 días de lunes a viernes, todo el día")
    pg.screenshot(path=os.path.join(SHOTS, "carga_rapida.png"), full_page=True)
    pg.get_by_role("button", name="Cargar en los días elegidos").click()
    expect(pg.get_by_text(re.compile("ya tiene un horario que se superpone"))).to_be_visible(); ok("repetir la carga avisa que se superpone")
    for d in ["Lunes", "Miércoles", "Jueves", "Viernes"]: pg.get_by_role("button", name=d, exact=True).click()
    pg.get_by_role("button", name="Sábado", exact=True).click(); pg.locator("#rap-desde").select_option("540"); pg.locator("#rap-hasta").select_option("780")
    pg.get_by_role("button", name="Cargar en los días elegidos").click()
    expect(pg.get_by_text(re.compile("El martes ya tiene un horario que se superpone"))).to_be_visible()
    expect(pg.get_by_role("button", name="Horario de atención de 09:00 a 13:00")).to_have_count(0); ok("si un día no entra, no se carga ninguno (ni el sábado)")
    pg.get_by_role("button", name="Martes", exact=True).click()
    pg.get_by_role("button", name="Cargar en los días elegidos").click()
    expect(pg.get_by_text("Listo: cargaste sábado de 09:00 a 13:00.")).to_be_visible()
    expect(pg.get_by_role("button", name="Horario de atención de 09:00 a 13:00")).to_have_count(1); ok("destildando el martes se carga solo el sábado, de 09:00 a 13:00")

    pg.get_by_role("button", name="Habilitar agenda").click(); expect(pg.get_by_text("Agenda habilitada.")).to_be_visible()
    nav("Mi página").click(); pg.get_by_role("button", name="Publicar mi página").click(); expect(pg.get_by_text("Tu página ya está publicada")).to_be_visible()
    expect(pg.get_by_role("heading", name="Adicionales")).to_be_visible(); expect(pg.get_by_text("Diseño de uñas").first).to_be_visible(); ok("la vista previa de Mi página incluye los adicionales")

    # ---- Bloquear desde el calendario
    ir_a_semana()
    x, y = pos(48); pg.mouse.click(x, y)   # 12:00
    expect(pg.get_by_role("region", name="Detalle")).to_be_visible()
    pg.get_by_role("button", name="No atender (bloquear)").click()
    expect(pg.get_by_text(re.compile("Bloquear solo el"))).to_be_visible()
    pg.locator("#cal-hasta").select_option("840"); pg.fill("#cal-motivo", "Almuerzo")
    expect(pg.locator("#cal-desde")).to_have_value("720"); ok("tocar el calendario y elegir 'No atender' propone bloquear solo ese día")
    pg.get_by_role("button", name="Bloquear este horario").click()
    expect(pg.get_by_role("button", name="Bloqueo: Almuerzo")).to_be_visible(); ok("el bloqueo de 12:00 a 14:00 aparece rayado en el calendario")
    cands = [lunes(D) + timedelta(days=k) for k in range(7)]
    cands = [d for d in cands if d >= hoy and d != D]
    d2 = cands[0]
    pg.locator(CAL).scroll_into_view_if_needed()
    b = pg.locator(f'[data-fecha="{d2.isoformat()}"]').bounding_box(); pg.mouse.click(b["x"] + b["width"] / 2, b["y"] + 40 * 14 + 7)
    pg.get_by_role("button", name="No atender (bloquear)").click(); pg.get_by_role("button", name="Todo el día").click()
    expect(pg.locator("#cal-desde")).to_have_value("0"); expect(pg.locator("#cal-hasta")).to_have_value("1440")
    pg.fill("#cal-motivo", "Día libre"); pg.get_by_role("button", name="Bloquear este horario").click()
    expect(pg.get_by_role("button", name="Bloqueo: Día libre")).to_be_visible(); ok("'Todo el día' bloquea el día entero")
    pg.get_by_role("button", name="Bloqueo: Día libre").click(); pg.get_by_role("button", name="Quitar bloqueo", exact=True).click()
    expect(pg.get_by_role("button", name="Bloqueo: Día libre")).to_have_count(0); ok("y el bloqueo se quita tocándolo")

    # ---- La clienta pide con adicionales (celular)
    cl = br.new_context(viewport={"width": 420, "height": 900}).new_page(); vigilar(cl)
    def horas(): return [t.strip() for t in cl.get_by_label("Horas libres").locator("li").all_inner_texts()]
    cl.goto(BASE + "/unas-de-carito"); expect(cl.get_by_role("heading", name="Horarios disponibles")).to_be_visible()
    expect(cl.get_by_text("Adicionales (opcional)")).to_be_visible(); expect(cl.get_by_text("+ $ 3.000 · + 30 min")).to_be_visible(); ok("la clienta ve los adicionales con su monto y tiempo")
    expect(cl.get_by_text("Largo extra")).to_have_count(0); ok("los adicionales quitados no se ven")
    cl.fill("#hd-fecha", fD); cl.wait_for_timeout(500)
    h0 = horas(); assert len(h0) == 82 and "11:00" in h0 and "11:15" not in h0 and "14:00" in h0, len(h0); ok("sin adicionales: 82 horarios (todo el día menos el almuerzo bloqueado)")
    cl.get_by_label("Diseño de uñas").check(); cl.wait_for_timeout(500)
    expect(cl.get_by_text("Total: $ 21.000 · 1 h 30 min")).to_be_visible(); ok("elegir un adicional muestra el total: $ 21.000 y 1 h 30 min")
    h1 = horas(); assert len(h1) == 78 and "10:30" in h1 and "10:45" not in h1, len(h1); ok("con 30 minutos más cambian los horarios que entran (78)")
    cl.get_by_label("Retiro de esmalte").check(); cl.wait_for_timeout(500)
    expect(cl.get_by_text("Total: $ 23.500 · 1 h 45 min")).to_be_visible()
    h2 = horas(); assert len(h2) == 76, len(h2); ok("con los dos adicionales el total es $ 23.500 y 1 h 45 min (76 horarios)")
    cl.get_by_role("button", name="09:00", exact=True).click(); cl.fill("#pt-nombre", "Ana Pérez"); cl.fill("#pt-telefono", "11 5555-1111")
    cl.screenshot(path=os.path.join(SHOTS, "pedido_adicionales.png"), full_page=True)
    cl.get_by_role("button", name="Pedir turno", exact=True).click()
    expect(cl.get_by_text("¡Pedido enviado!")).to_be_visible(); expect(cl.get_by_text("Diseño de uñas, Retiro de esmalte")).to_be_visible()
    expect(cl.get_by_text("Precio total: $ 23.500, se paga en el turno.")).to_be_visible(); expect(cl.get_by_text("(1 h 45 min)")).to_be_visible(); ok("el pedido confirma adicionales, duración y precio total")

    c2 = br.new_context(viewport={"width": 420, "height": 900}).new_page(); vigilar(c2)
    c2.goto(BASE + "/unas-de-carito"); expect(c2.get_by_role("heading", name="Horarios disponibles")).to_be_visible()
    c2.locator("#hd-servicio").select_option(label="Esmaltado"); c2.fill("#hd-fecha", fD); c2.wait_for_timeout(500)
    h = [t.strip() for t in c2.get_by_label("Horas libres").locator("li").all_inner_texts()]
    assert "08:30" in h and "08:45" not in h and "10:30" not in h and "10:45" in h, h; ok("otra clienta ve ocupado de 09:00 a 10:45 (el turno ocupa servicio + adicionales)")

    # ---- La profesional lo ve
    nav("Turnos").click()
    expect(pg.get_by_text("Semipermanente + Diseño de uñas + Retiro de esmalte · 1 h 45 min · $ 23.500")).to_be_visible(); ok("Turnos muestra el servicio con sus adicionales, la duración y el precio total")
    pg.screenshot(path=os.path.join(SHOTS, "turnos_adicionales.png"), full_page=True)
    ir_a_semana()
    pg.get_by_role("button", name=re.compile("Pedido pendiente de Ana")).click()
    det = pg.get_by_role("region", name="Detalle")
    expect(det.get_by_text("Semipermanente + Diseño de uñas + Retiro de esmalte · 1 h 45 min · $ 23.500")).to_be_visible(); ok("el calendario muestra el detalle con adicionales")
    det.get_by_role("button", name="Aceptar").click(); expect(pg.get_by_role("button", name=re.compile("Turno confirmado de Ana"))).to_be_visible()

    # ---- Quitar un adicional no cambia turnos ya pedidos
    nav("Servicios").click(); pg.get_by_role("button", name="Quitar adicional Retiro de esmalte").click(); pg.get_by_role("button", name="Sí, quitar").click()
    expect(pg.get_by_text("Quitaste “Retiro de esmalte”.")).to_be_visible()
    nav("Turnos").click(); expect(pg.get_by_text("Semipermanente + Diseño de uñas + Retiro de esmalte · 1 h 45 min · $ 23.500")).to_be_visible(); ok("quitar un adicional no cambia los turnos ya pedidos")
    cl.reload(); expect(cl.get_by_text("Retiro de esmalte")).to_have_count(0); expect(cl.get_by_text("Diseño de uñas").first).to_be_visible(); ok("y la clienta deja de verlo")
    br.close()
print("\nERRORES INESPERADOS DE CONSOLA:", errores or "ninguno")
sys.exit(1 if errores else 0)
