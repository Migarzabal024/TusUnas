import os, sys, re
from datetime import datetime, timedelta
from zoneinfo import ZoneInfo
from playwright.sync_api import sync_playwright, expect
BASE = "http://localhost:5173"
SHOTS = os.environ.get("CAPTURAS", "capturas"); os.makedirs(SHOTS, exist_ok=True)
hoy = datetime.now(ZoneInfo("America/Argentina/Buenos_Aires")).date()
D3 = hoy + timedelta(days=3); AYER = hoy - timedelta(days=1)
DIAS = ["Lunes", "Martes", "Miércoles", "Jueves", "Viernes", "Sábado", "Domingo"]
dia3 = DIAS[D3.isoweekday() - 1]; n3 = D3.isoweekday()
errores = []; n = 0
def ok(m):
    global n; n += 1; print(f"  {n:02d} ok - {m}")
def vigilar(pg):
    pg.on("console", lambda m: errores.append(m.text) if m.type == "error" and "Failed to load resource" not in m.text and "fonts.g" not in m.text and "ERR_" not in m.text else None)
    pg.on("pageerror", lambda e: errores.append(str(e)))
    pg.route("**/fonts.g*/**", lambda r: r.abort())

with sync_playwright() as p:
    br = p.chromium.launch(executable_path=os.environ.get("CHROME_PATH") or None, args=["--no-sandbox"])
    pg = br.new_context(viewport={"width": 420, "height": 900}).new_page(); vigilar(pg)
    cl = br.new_context(viewport={"width": 420, "height": 900}).new_page(); vigilar(cl)
    nav = lambda nombre: pg.get_by_role("navigation", name="Secciones").get_by_role("link", name=nombre, exact=True)

    def horas_clienta(fecha=D3, servicio=None):
        cl.goto(BASE + "/unas-de-carito")
        expect(cl.get_by_role("heading", name="Horarios disponibles")).to_be_visible()
        if servicio: cl.locator("#hd-servicio").select_option(label=servicio)
        cl.fill("#hd-fecha", fecha.isoformat())
        cl.wait_for_timeout(600)
        return [t.strip() for t in cl.get_by_label("Horas libres").locator("li").all_inner_texts()]

    pg.goto(BASE + "/"); pg.wait_for_url("**/ingresar")
    pg.fill("#email", "carito@example.com"); pg.get_by_role("button", name="Enviarme el código").click()
    pg.fill("#codigo", "123456"); pg.get_by_role("button", name="Ingresar").click()
    pg.wait_for_url("**/crear-negocio")
    pg.fill("#nombre", "Uñas de Carito"); pg.fill("#slug", "unas-de-carito")
    pg.get_by_role("button", name="Crear mi negocio").click(); pg.wait_for_url(BASE + "/")
    expect(pg.get_by_text("Tu agenda")).to_be_visible(); expect(pg.get_by_text("Pausada").first).to_be_visible(); ok("el inicio muestra la agenda pausada")
    expect(nav("Agenda")).to_be_visible(); ok("el panel tiene la solapa Agenda")

    nav("Servicios").click()
    pg.get_by_role("button", name="+ Semipermanente").click(); pg.fill("#srv-precio", "18000")
    pg.get_by_role("button", name="Agregar servicio").click(); expect(pg.get_by_text("Agregaste")).to_be_visible()
    pg.locator("#srv-duracion").select_option("60") if False else None
    nav("Mi página").click(); pg.get_by_role("button", name="Publicar mi página").click(); expect(pg.get_by_text("Tu página ya está publicada")).to_be_visible()

    # el servicio sugerido dura 75 min: se edita a 60 para los números de la prueba
    nav("Servicios").click(); pg.get_by_role("button", name="Editar").click(); pg.locator("#srv-duracion").select_option("60")
    pg.get_by_role("button", name="Guardar cambios").click(); expect(pg.get_by_text("Cambios guardados.")).to_be_visible()

    # ---- Agenda
    nav("Agenda").click(); pg.locator('details > summary').first.evaluate('s => { s.parentElement.open = true }')
    expect(pg.get_by_role("button", name="Habilitar agenda")).to_be_disabled()
    expect(pg.get_by_text("primero cargá al menos un horario de atención")).to_be_visible(); ok("sin horarios no se puede habilitar y dice por qué")
    expect(pg.get_by_text("No atendés este día.")).to_have_count(7); ok("los 7 días aparecen sin atención")

    cl.goto(BASE + "/unas-de-carito"); expect(cl.get_by_text("Por ahora no recibe turnos por acá.")).to_be_visible(); ok("con la agenda pausada, la clienta lo ve")

    pg.get_by_role("button", name=f"Agregar horario el {dia3.lower()}").click()
    expect(pg.locator(f"#desde-{n3}")).to_have_value("540"); expect(pg.locator(f"#hasta-{n3}")).to_have_value("780"); ok("el primer horario sugerido es 09:00 a 13:00")
    pg.locator(f"#hasta-{n3}").select_option("720")
    pg.get_by_role("button", name="Agregar horario", exact=True).click()
    expect(pg.get_by_text("09:00 a 12:00")).to_be_visible(); ok("agrega un horario de atención")

    pg.get_by_role("button", name=f"Agregar horario el {dia3.lower()}").click()
    expect(pg.locator(f"#desde-{n3}")).to_have_value("720"); ok("el siguiente se sugiere desde donde termina el anterior")
    pg.locator(f"#desde-{n3}").select_option("600"); pg.locator(f"#hasta-{n3}").select_option("660")
    pg.get_by_role("button", name="Agregar horario", exact=True).click()
    expect(pg.get_by_text("Ese horario se superpone con otro del mismo día.")).to_be_visible(); ok("un horario superpuesto se rechaza")
    pg.locator(f"#desde-{n3}").select_option("900"); pg.locator(f"#hasta-{n3}").select_option("840")
    pg.get_by_role("button", name="Agregar horario", exact=True).click()
    expect(pg.get_by_text("La hora de fin tiene que ser posterior")).to_be_visible(); ok("un fin anterior al inicio se rechaza")
    pg.locator(f"#hasta-{n3}").select_option("1020")
    pg.get_by_role("button", name="Agregar horario", exact=True).click()
    pg.locator("details > summary").first.evaluate("s => { s.parentElement.open = true }"); expect(pg.get_by_text("15:00 a 17:00")).to_be_visible(); ok("agrega la tarde (15:00 a 17:00)")

    pg.get_by_role("button", name="Habilitar agenda").click()
    expect(pg.get_by_text("Agenda habilitada.")).to_be_visible(); expect(pg.get_by_text("Habilitada", exact=True)).to_be_visible(); ok("habilita la agenda")
    pg.screenshot(path=os.path.join(SHOTS, "agenda13.png"), full_page=True)

    pg.get_by_role("button", name=re.compile("Quitar horario de 15:00 a 17:00")).click()
    expect(pg.get_by_text("15:00 a 17:00")).to_have_count(0)
    pg.get_by_role("button", name=re.compile("Quitar horario de 09:00 a 12:00")).click()
    expect(pg.get_by_text("No podés quitar tu último horario")).to_be_visible(); expect(pg.get_by_text("09:00 a 12:00")).to_be_visible(); ok("no deja quitar el último horario con la agenda habilitada")
    pg.get_by_role("button", name=f"Agregar horario el {dia3.lower()}").click()
    pg.locator(f"#desde-{n3}").select_option("900"); pg.locator(f"#hasta-{n3}").select_option("1020")
    pg.get_by_role("button", name="Agregar horario", exact=True).click(); expect(pg.get_by_text("15:00 a 17:00")).to_be_visible(); ok("vuelve a cargar la tarde")

    # ---- La clienta ve horarios
    h = horas_clienta()
    assert len(h) == 14, h; ok("la clienta ve 14 horarios libres para el servicio de 1 hora")
    assert h[0] == "09:00" and "11:00" in h and "12:00" not in h and h[-1] == "16:00", h; ok("el último inicio de cada rango deja entrar el servicio completo (11:00 y 16:00)")
    assert horas_clienta(D3 + timedelta(days=1)) == []
    expect(cl.get_by_text("No hay horarios libres el")).to_be_visible(); ok("un día sin atención dice que no hay horarios")
    cl.screenshot(path=os.path.join(SHOTS, "publica13.png"), full_page=True)

    # ---- Bloqueos
    nav("Agenda").click(); pg.locator('details > summary').first.evaluate('s => { s.parentElement.open = true }')
    expect(pg.get_by_text("No tenés bloqueos cargados.")).to_be_visible()
    pg.fill("#blq-fdesde", D3.isoformat()); pg.fill("#blq-fhasta", D3.isoformat())
    pg.locator("#blq-hdesde").select_option("600"); pg.locator("#blq-hhasta").select_option("660"); pg.fill("#blq-motivo", "Trámite")
    pg.get_by_role("button", name="Bloquear").click()
    expect(pg.get_by_text("Bloqueo cargado.")).to_be_visible(); expect(pg.get_by_text("Trámite", exact=True).first).to_be_visible()
    expect(pg.get_by_text(re.compile("10:00 → .*11:00"))).to_be_visible(); ok("carga un bloqueo y lo muestra en la hora del negocio (10:00 a 11:00)")
    h = horas_clienta()
    assert len(h) == 7 and "10:00" not in h and "09:15" not in h and "09:00" in h and "11:00" in h, h; ok("la clienta ya no ve los horarios que pisan el bloqueo (quedan 7)")

    nav("Agenda").click(); pg.locator('details > summary').first.evaluate('s => { s.parentElement.open = true }')
    pg.fill("#blq-fdesde", D3.isoformat()); pg.fill("#blq-fhasta", D3.isoformat())
    pg.get_by_label("Todo el día").check(); expect(pg.locator("#blq-hdesde")).to_have_count(0); ok("'Todo el día' oculta las horas")
    pg.get_by_role("button", name="Bloquear").click(); expect(pg.get_by_text("Bloqueo cargado.")).to_be_visible()
    assert horas_clienta() == []; expect(cl.get_by_text("No hay horarios libres el")).to_be_visible(); ok("con el día entero bloqueado no hay horarios")

    nav("Agenda").click(); pg.locator('details > summary').first.evaluate('s => { s.parentElement.open = true }')
    pg.fill("#blq-fdesde", AYER.isoformat()); pg.fill("#blq-fhasta", AYER.isoformat())
    pg.get_by_role("button", name="Bloquear").click()
    expect(pg.get_by_text("Ese bloqueo ya terminó.")).to_be_visible(); ok("un bloqueo pasado se rechaza")
    pg.fill("#blq-fdesde", D3.isoformat()); pg.fill("#blq-fhasta", D3.isoformat())
    pg.get_by_label("Todo el día").uncheck()
    pg.locator("#blq-hdesde").select_option("600"); pg.locator("#blq-hhasta").select_option("540")
    pg.get_by_role("button", name="Bloquear").click(); expect(pg.get_by_text("La hora de fin tiene que ser posterior")).to_be_visible(); ok("una hora de fin anterior se rechaza")

    for _ in range(2):
        pg.get_by_role("button", name=re.compile("^Quitar bloqueo")).first.click(); pg.wait_for_timeout(300)
    expect(pg.get_by_text("No tenés bloqueos cargados.")).to_be_visible(); ok("quita los bloqueos")
    assert len(horas_clienta()) == 14; ok("quitados los bloqueos, la clienta vuelve a ver los 14 horarios")

    # ---- servicio más corto
    nav("Servicios").click(); pg.get_by_role("button", name="+ Agregar servicio").click()
    pg.fill("#srv-nombre", "Esmaltado"); pg.locator("#srv-duracion").select_option("30"); pg.fill("#srv-precio", "9000")
    pg.get_by_role("button", name="Agregar servicio").click(); expect(pg.get_by_text("Agregaste “Esmaltado”.")).to_be_visible()
    assert len(horas_clienta(servicio="Esmaltado")) == 18; ok("un servicio de 30 minutos tiene 18 horarios libres")

    # ---- pausar
    nav("Agenda").click(); pg.locator('details > summary').first.evaluate('s => { s.parentElement.open = true }'); pg.get_by_role("button", name="Pausar agenda").click()
    expect(pg.get_by_text("Agenda pausada.")).to_be_visible(); ok("pausa la agenda")
    cl.goto(BASE + "/unas-de-carito"); expect(cl.get_by_text("Por ahora no recibe turnos por acá.")).to_be_visible()
    expect(cl.get_by_role("heading", name="Horarios disponibles")).to_have_count(0); ok("pausada, la clienta no ve horarios")
    pg.reload(); expect(pg.get_by_text("Pausada (tus clientas no ven horarios)")).to_be_visible(); ok("recargar mantiene el estado y los horarios")
    pg.locator("details > summary").first.evaluate("s => { s.parentElement.open = true }"); expect(pg.get_by_text("15:00 a 17:00")).to_be_visible()
    br.close()
print("\nERRORES INESPERADOS DE CONSOLA:", errores or "ninguno")
sys.exit(1 if errores else 0)
