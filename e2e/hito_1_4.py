import os, sys, re, json
from datetime import datetime, timedelta
from zoneinfo import ZoneInfo
from urllib import request as rq
from playwright.sync_api import sync_playwright, expect
BASE = "http://localhost:5173"
SHOTS = os.environ.get("CAPTURAS", "capturas"); os.makedirs(SHOTS, exist_ok=True); MOCK = "http://127.0.0.1:54321"
hoy = datetime.now(ZoneInfo("America/Argentina/Buenos_Aires")).date()
D3 = hoy + timedelta(days=3)
DIAS = ["Lunes", "Martes", "Miércoles", "Jueves", "Viernes", "Sábado", "Domingo"]
dia3 = DIAS[D3.isoweekday() - 1]; n3 = D3.isoweekday()
errores = []; n = 0
def ok(m):
    global n; n += 1; print(f"  {n:02d} ok - {m}")
def vigilar(pg):
    pg.on("console", lambda m: errores.append(m.text) if m.type == "error" and "Failed to load resource" not in m.text and "fonts.g" not in m.text and "ERR_" not in m.text else None)
    pg.on("pageerror", lambda e: errores.append(str(e)))
    pg.route("**/fonts.g*/**", lambda r: r.abort())
def mock(path): rq.urlopen(rq.Request(MOCK + path, data=b"{}", method="POST", headers={"Content-Type": "application/json"})).read()

with sync_playwright() as p:
    br = p.chromium.launch(executable_path=os.environ.get("CHROME_PATH") or None, args=["--no-sandbox"])
    pg = br.new_context(viewport={"width": 420, "height": 900}).new_page(); vigilar(pg)
    nav = lambda nombre: pg.get_by_role("navigation", name="Secciones").get_by_role("link", name=nombre, exact=True)
    def clienta():
        c = br.new_context(viewport={"width": 420, "height": 900}).new_page(); vigilar(c); return c
    def abrir(c, fecha=D3, servicio=None):
        c.goto(BASE + "/unas-de-carito")
        expect(c.get_by_role("heading", name="Horarios disponibles")).to_be_visible()
        if servicio: c.locator("#hd-servicio").select_option(label=servicio)
        c.fill("#hd-fecha", fecha.isoformat()); c.wait_for_timeout(500)
    def horas(c): return [t.strip() for t in c.get_by_label("Horas libres").locator("li").all_inner_texts()]
    def pedir(c, hora, nombre, tel):
        c.get_by_role("button", name=hora, exact=True).click()
        c.fill("#pt-nombre", nombre); c.fill("#pt-telefono", tel)
        c.get_by_role("button", name="Pedir turno", exact=True).click()

    # ---- Preparación: negocio, servicio, horarios, agenda habilitada, página publicada
    pg.goto(BASE + "/"); pg.wait_for_url("**/ingresar")
    pg.fill("#email", "carito@example.com"); pg.get_by_role("button", name="Enviarme el código").click()
    pg.fill("#codigo", "123456"); pg.get_by_role("button", name="Ingresar").click(); pg.wait_for_url("**/crear-negocio")
    pg.fill("#nombre", "Uñas de Carito"); pg.fill("#slug", "unas-de-carito")
    pg.get_by_role("button", name="Crear mi negocio").click(); pg.wait_for_url(BASE + "/")
    expect(nav("Turnos")).to_be_visible(); ok("el panel tiene la solapa Turnos")
    nav("Servicios").click(); pg.get_by_role("button", name="+ Semipermanente").click(); pg.fill("#srv-precio", "18000")
    pg.locator("#srv-duracion").select_option("60"); pg.get_by_role("button", name="Agregar servicio").click(); expect(pg.get_by_text("Agregaste")).to_be_visible()
    nav("Agenda").click(); pg.locator('details > summary').first.evaluate('s => { s.parentElement.open = true }')
    for d, a, b in [(n3, "540", "720"), (n3, "900", "1020")]:
        pg.get_by_role("button", name=f"Agregar horario el {dia3.lower()}").click()
        pg.locator(f"#desde-{d}").select_option(a); pg.locator(f"#hasta-{d}").select_option(b)
        pg.get_by_role("button", name="Agregar horario", exact=True).click(); expect(pg.get_by_text(f"{int(a)//60:02d}:{int(a)%60:02d} a")).to_be_visible()
    pg.get_by_role("button", name="Habilitar agenda").click(); expect(pg.get_by_text("Agenda habilitada.")).to_be_visible()
    nav("Mi página").click(); pg.get_by_role("button", name="Publicar mi página").click(); expect(pg.get_by_text("Tu página ya está publicada")).to_be_visible()
    expect(pg.get_by_text("Todavía no tenés pedidos") if False else pg.get_by_text("Estado:")).to_be_visible()

    # ---- La clienta pide un turno
    c1 = clienta(); abrir(c1)
    assert len(horas(c1)) == 14; ok("la clienta ve los 14 horarios libres")
    c1.get_by_role("button", name="09:00", exact=True).click()
    expect(c1.get_by_role("button", name="09:00", exact=True)).to_have_attribute("aria-pressed", "true")
    expect(c1.get_by_role("form", name="Pedir turno")).to_be_visible(); ok("al tocar una hora aparece el formulario con nombre y teléfono")
    c1.get_by_role("button", name="Pedir turno", exact=True).click()
    expect(c1.get_by_text("Escribí tu nombre")).to_be_visible(); expect(c1.get_by_text("Escribí un teléfono válido")).to_be_visible(); ok("sin datos, avisa qué falta")
    c1.fill("#pt-nombre", "Ana Pérez"); c1.fill("#pt-telefono", "123")
    c1.get_by_role("button", name="Pedir turno", exact=True).click()
    expect(c1.get_by_text("Escribí un teléfono válido")).to_be_visible(); ok("un teléfono inválido se rechaza")
    # otra clienta carga la página antes de que Ana termine (para probar el choque)
    c2 = clienta(); abrir(c2)
    assert "09:00" in horas(c2)
    c1.fill("#pt-telefono", "11 5555-1111")
    c1.get_by_role("button", name="Pedir turno", exact=True).click()
    expect(c1.get_by_text("¡Pedido enviado!")).to_be_visible()
    expect(c1.get_by_text("pendiente").first).to_be_visible(); expect(c1.get_by_text("Precio total: $ 18.000, se paga en el turno.")).to_be_visible(); ok("el pedido se envía y se explica que queda pendiente")
    c1.screenshot(path=os.path.join(SHOTS, "pedido14.png"), full_page=True)
    claves = c1.evaluate("Object.keys(localStorage).filter(k => k.includes('auth-token'))")
    assert claves == [], claves; ok("no queda ninguna sesión guardada en el teléfono de la clienta")

    # ---- Dos clientas no toman el mismo horario
    c2.get_by_role("button", name="09:00", exact=True).click()
    c2.fill("#pt-nombre", "Beto Gómez"); c2.fill("#pt-telefono", "11 4444 3333")
    c2.get_by_role("button", name="Pedir turno", exact=True).click()
    expect(c2.get_by_text("Ese horario ya no está disponible")).to_be_visible(); ok("la segunda clienta recibe 'ese horario ya no está disponible'")
    c2.wait_for_timeout(600)
    assert "09:00" not in horas(c2) and "09:15" not in horas(c2) and "10:00" in horas(c2) and len(horas(c2)) == 10; ok("y su lista se actualiza sin 9:00 a 9:45 (quedan 10 horarios)")
    pedir(c2, "10:00", "Beto Gómez", "11 4444 3333"); expect(c2.get_by_text("¡Pedido enviado!")).to_be_visible(); ok("puede pedir el que empieza justo cuando termina el otro (10:00)")

    # ---- Límite por teléfono
    c3 = clienta(); abrir(c3)
    pedir(c3, "15:00", "Ana Pérez", "+54 9 11 5555 1111"); expect(c3.get_by_text("¡Pedido enviado!")).to_be_visible()
    abrir(c3); pedir(c3, "16:00", "Ana Pérez", "011 15 5555 1111")
    expect(c3.get_by_text("Hiciste demasiados pedidos de turno")).to_be_visible(); ok("el mismo teléfono no puede tener más de 2 turnos activos")

    # ---- La profesional responde
    pg.get_by_role("link", name="Inicio", exact=True).click() if False else nav("Inicio").click()
    expect(pg.get_by_text("Tenés 3 pedidos de turno para responder")).to_be_visible(); ok("el inicio avisa cuántos pedidos esperan respuesta")
    nav("Turnos").click()
    expect(pg.get_by_role("heading", name="Para responder (3)")).to_be_visible()
    expect(pg.get_by_text("Ana Pérez").first).to_be_visible(); expect(pg.get_by_text("+54 9 11 5555-1111").first).to_be_visible()
    expect(pg.get_by_text("Beto Gómez")).to_be_visible(); ok("la lista muestra nombre y teléfono de cada clienta")
    pg.screenshot(path=os.path.join(SHOTS, "turnos14.png"), full_page=True)
    pg.get_by_role("button", name="Aceptar").first.click()
    expect(pg.get_by_text("Aceptaste el turno de Ana Pérez")).to_be_visible()
    expect(pg.get_by_role("heading", name="Para responder (2)")).to_be_visible(); expect(pg.get_by_role("heading", name="Próximos turnos (1)")).to_be_visible(); ok("aceptar mueve el pedido a Próximos turnos")
    pg.get_by_role("button", name="Rechazar").first.click()
    expect(pg.get_by_text("¿Rechazar el pedido de")).to_be_visible()
    pg.get_by_role("button", name="No, volver").click(); expect(pg.get_by_role("heading", name="Para responder (2)")).to_be_visible(); ok("rechazar pide confirmación y se puede volver atrás")
    pg.get_by_role("button", name="Rechazar").first.click(); pg.get_by_role("button", name="Sí, rechazar").click()
    expect(pg.get_by_text("Rechazaste el pedido de")).to_be_visible(); expect(pg.get_by_role("heading", name="Para responder (1)")).to_be_visible(); ok("rechaza un pedido")

    abrir(c1); h = horas(c1)
    assert "09:00" not in h; ok("el turno aceptado sigue bloqueando el horario")
    assert "10:00" in h; ok("el pedido rechazado libera el horario para otras clientas")

    # ---- Vencimiento
    mock("/__expirar")
    pg.get_by_role("button", name="Actualizar").click()
    expect(pg.get_by_role("heading", name="Para responder (0)")).to_be_visible()
    pg.get_by_text("Anteriores (").click(); expect(pg.get_by_text("Vencido").first).to_be_visible(); ok("un pedido que no se respondió figura como vencido")
    abrir(c1); assert "15:00" in horas(c1); ok("y su horario volvió a quedar libre")

    # ---- La clienta no ve datos de otras
    html = c1.content()
    assert "Beto" not in html and "4444" not in html and "5555" not in html; ok("la página pública no muestra nombres ni teléfonos de otras clientas")
    pg.reload(); expect(pg.get_by_role("heading", name="Próximos turnos (1)")).to_be_visible(); ok("recargar mantiene los turnos")
    br.close()
print("\nERRORES INESPERADOS DE CONSOLA:", errores or "ninguno")
sys.exit(1 if errores else 0)
