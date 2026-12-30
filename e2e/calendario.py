import os, sys, re
from datetime import datetime, timedelta
from zoneinfo import ZoneInfo
from urllib import request as rq
from playwright.sync_api import sync_playwright, expect
BASE = "http://localhost:5173"
SHOTS = os.environ.get("CAPTURAS", "capturas"); os.makedirs(SHOTS, exist_ok=True); MOCK = "http://127.0.0.1:54321"
hoy = datetime.now(ZoneInfo("America/Argentina/Buenos_Aires")).date()
D3 = hoy + timedelta(days=3)
lunes = lambda d: d - timedelta(days=d.isoweekday() - 1)
semanas = (lunes(D3) - lunes(hoy)).days // 7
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
    ctx = br.new_context(viewport={"width": 1100, "height": 1500}); pg = ctx.new_page(); vigilar(pg)
    nav = lambda nombre: pg.get_by_role("navigation", name="Secciones").get_by_role("link", name=nombre, exact=True)
    def ir_a_semana():
        nav("Agenda").click(); expect(pg.locator(CAL)).to_be_visible()
        for _ in range(semanas): pg.get_by_role("button", name="Semana siguiente").click()
        pg.evaluate(f"document.querySelector('{CAL}').scrollTop = 448")  # 08:00 arriba
    def y_de(fecha, celda):
        pg.locator(CAL).scroll_into_view_if_needed()
        b = pg.locator(f'[data-fecha="{fecha}"]').bounding_box()
        return b["x"] + b["width"] / 2, b["y"] + celda * 14 + 7
    def arrastrar(fecha, c1, c2):
        x, y1 = y_de(fecha, c1); _, y2 = y_de(fecha, c2)
        pg.mouse.move(x, y1); pg.mouse.down(); pg.mouse.move(x, (y1 + y2) / 2, steps=3); pg.mouse.move(x, y2, steps=3); pg.mouse.up()
    def clic(fecha, celda):
        x, y = y_de(fecha, celda); pg.mouse.click(x, y)
    f3 = D3.isoformat()

    pg.goto(BASE + "/"); pg.wait_for_url("**/ingresar")
    pg.fill("#email", "carito@example.com"); pg.get_by_role("button", name="Enviarme el código").click()
    pg.fill("#codigo", "123456"); pg.get_by_role("button", name="Ingresar").click(); pg.wait_for_url("**/crear-negocio")
    pg.fill("#nombre", "Uñas de Carito"); pg.fill("#slug", "unas-de-carito")
    pg.get_by_role("button", name="Crear mi negocio").click(); pg.wait_for_url(BASE + "/")
    nav("Servicios").click(); pg.get_by_role("button", name="+ Semipermanente").click(); pg.fill("#srv-precio", "18000")
    pg.locator("#srv-duracion").select_option("60"); pg.get_by_role("button", name="Agregar servicio").click(); expect(pg.get_by_text("Agregaste")).to_be_visible()

    ir_a_semana()
    expect(pg.locator(CAL)).to_be_visible(); expect(pg.get_by_role("heading", name=re.compile(r"–"))).to_be_visible(); ok("la agenda muestra un calendario semanal con el título de la semana")
    assert pg.locator(CAL + " [data-fecha]").count() == 7; ok("tiene los 7 días de la semana")

    # ---- Marcar horarios con el mouse
    arrastrar(f3, 36, 47)  # 09:00 a 11:45
    det = pg.get_by_role("region", name="Detalle"); expect(det).to_be_visible()
    expect(pg.locator("#cal-desde")).to_have_value("540"); expect(pg.locator("#cal-hasta")).to_have_value("720"); ok("arrastrar de 09:00 a 11:45 propone atender de 09:00 a 12:00")
    pg.screenshot(path=os.path.join(SHOTS, "cal_arrastre.png"))
    det.get_by_role("button", name="Agregar horario").click()
    expect(pg.get_by_role("button", name="Horario de atención de 09:00 a 12:00")).to_be_visible(); expect(det).to_have_count(0); ok("se agrega y aparece pintado en el calendario")
    arrastrar(f3, 62, 67)  # 15:30 a 16:45 (arrastre hacia abajo)
    expect(pg.locator("#cal-desde")).to_have_value("930"); expect(pg.locator("#cal-hasta")).to_have_value("1020"); ok("arrastrar de 15:30 a 16:45 propone 15:30 a 17:00")
    pg.locator("#cal-desde").select_option("900")
    pg.get_by_role("button", name="Agregar horario").click()
    expect(pg.get_by_role("button", name="Horario de atención de 15:00 a 17:00")).to_be_visible(); ok("se puede ajustar la hora antes de guardar")
    clic(f3, 56)  # toque suelto a las 14:00
    expect(pg.locator("#cal-desde")).to_have_value("840"); expect(pg.locator("#cal-hasta")).to_have_value("900"); ok("un clic suelto a las 14:00 propone una hora (14:00 a 15:00)")
    pg.get_by_role("button", name="Cancelar").click(); expect(pg.get_by_role("region", name="Detalle")).to_have_count(0); ok("cancelar cierra sin guardar")
    arrastrar(f3, 32, 39)  # 08:00 a 09:45, pisa el de 09:00
    pg.get_by_role("button", name="Agregar horario").click()
    expect(pg.get_by_text(re.compile("superpon"))).to_be_visible(); ok("un horario que pisa otro se rechaza con un aviso claro")
    pg.get_by_role("button", name="Cancelar").click()
    pg.get_by_text("Cargar horarios por lista").click()
    expect(pg.get_by_text("09:00 a 12:00").first).to_be_visible(); ok("la lista alternativa muestra los mismos horarios")

    pg.get_by_role("button", name="Horario de atención de 15:00 a 17:00").click()
    expect(pg.get_by_text("todas las semanas.", exact=False).first).to_be_visible()
    pg.get_by_role("button", name="Quitar este horario").click()
    expect(pg.get_by_role("button", name="Horario de atención de 15:00 a 17:00")).to_have_count(0); ok("tocar un horario y quitarlo lo borra")

    # los otros días no se ven afectados
    otros = [f for f in pg.locator(CAL + " [data-fecha]").evaluate_all("els => els.map(e => e.dataset.fecha)") if f != f3]
    cant = sum(pg.locator(f'[data-fecha="{f}"] button').count() for f in otros)
    # el mismo día de la semana sigue: sólo hay un día de esa semana con horario
    assert cant == 0, cant; ok("solo aparece en el día elegido de la semana")

    pg.get_by_role("button", name="Semana siguiente").click()
    expect(pg.get_by_role("button", name="Horario de atención de 09:00 a 12:00")).to_be_visible(); ok("el horario se repite todas las semanas")
    pg.get_by_role("button", name="Semana anterior").click()

    # ---- Habilitar y publicar
    pg.get_by_role("button", name="Habilitar agenda").click(); expect(pg.get_by_text("Agenda habilitada.")).to_be_visible()
    nav("Mi página").click(); pg.get_by_role("button", name="Publicar mi página").click(); expect(pg.get_by_text("Tu página ya está publicada")).to_be_visible()

    # ---- Turnos en el calendario
    cl = br.new_context(viewport={"width": 420, "height": 900}).new_page(); vigilar(cl)
    def pedir(hora, nombre, tel):
        cl.goto(BASE + "/unas-de-carito"); expect(cl.get_by_role("heading", name="Horarios disponibles")).to_be_visible()
        cl.fill("#hd-fecha", f3); cl.wait_for_timeout(400)
        cl.get_by_role("button", name=hora, exact=True).click(); cl.fill("#pt-nombre", nombre); cl.fill("#pt-telefono", tel)
        cl.get_by_role("button", name="Pedir turno", exact=True).click(); expect(cl.get_by_text("¡Pedido enviado!")).to_be_visible()
    pedir("09:00", "Ana Pérez", "11 5555-1111"); pedir("10:00", "Beto Gómez", "11 4444-3333")
    ir_a_semana()
    ana = pg.get_by_role("button", name=re.compile("Pedido pendiente de Ana"))
    expect(ana).to_be_visible(); expect(pg.get_by_role("button", name=re.compile("Pedido pendiente de Beto"))).to_be_visible(); ok("los pedidos pendientes aparecen en su hora, con borde punteado")
    pg.screenshot(path=os.path.join(SHOTS, "cal_turnos.png"))
    ana.click()
    det = pg.get_by_role("region", name="Detalle")
    expect(det.get_by_text("Ana Pérez")).to_be_visible(); expect(det.get_by_text("+54 9 11 5555-1111")).to_be_visible(); expect(det.get_by_text("Pendiente: respondé dentro de")).to_be_visible(); ok("tocar un turno muestra nombre, teléfono y cuánto falta para responder")
    det.get_by_role("button", name="Aceptar").click()
    expect(pg.get_by_role("button", name=re.compile("Turno confirmado de Ana"))).to_be_visible(); expect(ana).to_have_count(0); ok("aceptar desde el calendario lo deja confirmado (relleno sólido)")
    pg.get_by_role("button", name=re.compile("Pedido pendiente de Beto")).click()
    pg.get_by_role("button", name="Rechazar").click(); expect(pg.get_by_text("¿Rechazar el pedido de")).to_be_visible()
    pg.get_by_role("button", name="Sí, rechazar").click()
    expect(pg.get_by_role("button", name=re.compile("de Beto"))).to_have_count(0); ok("rechazar desde el calendario (con confirmación) lo saca de la grilla")

    # ---- Bloqueos
    pg.fill("#blq-fdesde", f3); pg.fill("#blq-fhasta", f3)
    pg.locator("#blq-hdesde").select_option("660"); pg.locator("#blq-hhasta").select_option("720"); pg.fill("#blq-motivo", "Trámite")
    pg.get_by_role("button", name="Bloquear").click(); expect(pg.get_by_text("Bloqueo cargado.")).to_be_visible()
    blq = pg.get_by_role("button", name="Bloqueo: Trámite"); expect(blq).to_be_visible(); ok("un bloqueo se ve rayado en el calendario")
    blq.click(); pg.get_by_role("button", name="Quitar bloqueo", exact=True).click()
    expect(pg.get_by_role("button", name="Bloqueo: Trámite")).to_have_count(0); ok("y se quita tocándolo")

    # ---- Celular (táctil)
    st = ctx.storage_state()
    m = br.new_context(viewport={"width": 420, "height": 900}, has_touch=True, is_mobile=True, storage_state=st); mp = m.new_page(); vigilar(mp)
    mp.goto(BASE + "/agenda")
    for _ in range(semanas): mp.get_by_role("button", name="Semana siguiente").click()
    expect(mp.locator(CAL)).to_be_visible()
    mp.evaluate(f"document.querySelector('{CAL}').scrollTop = 448")
    # el día más a la derecha que no sea el del horario: viernes siguiente al jueves, o el lunes
    col = mp.locator(f'[data-fecha="{f3}"]')
    mp.locator(CAL).evaluate("el => el.scrollLeft = 0")
    colb = [e for e in mp.locator(CAL + " [data-fecha]").evaluate_all("els => els.map(e => e.dataset.fecha)") if e != f3][0]
    mp.locator(f'[data-fecha="{colb}"]').tap(position={"x": 40, "y": 56 * 14 + 7})
    det = mp.get_by_role("region", name="Detalle"); expect(det).to_be_visible()
    expect(mp.locator("#cal-desde")).to_have_value("840"); ok("en el celular, un toque en la hora (14:00) abre el formulario")
    mp.screenshot(path=os.path.join(SHOTS, "cal_celular.png"))
    br.close()
print("\nERRORES INESPERADOS DE CONSOLA:", errores or "ninguno")
sys.exit(1 if errores else 0)
