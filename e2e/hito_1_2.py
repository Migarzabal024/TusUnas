import os, sys, re
from playwright.sync_api import sync_playwright, expect
BASE = "http://localhost:5173"
SHOTS = os.environ.get("CAPTURAS", "capturas"); os.makedirs(SHOTS, exist_ok=True)
errores = []; n = 0
def ok(m):
    global n; n += 1; print(f"  {n:02d} ok - {m}")
def vigilar(pg):
    pg.on("console", lambda m: errores.append(m.text) if m.type == "error" and "Failed to load resource" not in m.text and "fonts.g" not in m.text and "ERR_" not in m.text else None)
    pg.on("pageerror", lambda e: errores.append(str(e)))
    pg.route("**/fonts.g*/**", lambda r: r.abort())

with sync_playwright() as p:
    br = p.chromium.launch(executable_path=os.environ.get("CHROME_PATH") or None, args=["--no-sandbox"])
    ctx = br.new_context(viewport={"width": 420, "height": 900}); pg = ctx.new_page(); vigilar(pg)
    # clienta: contexto aparte, sin sesión
    clienta_ctx = br.new_context(viewport={"width": 420, "height": 900}); cl = clienta_ctx.new_page(); vigilar(cl)

    pg.goto(BASE + "/"); pg.wait_for_url("**/ingresar")
    pg.fill("#email", "carito@example.com"); pg.get_by_role("button", name="Enviarme el código").click()
    pg.fill("#codigo", "123456"); pg.get_by_role("button", name="Ingresar").click()
    pg.wait_for_url("**/crear-negocio")
    pg.fill("#nombre", "Uñas de Carito"); pg.fill("#slug", "unas-de-carito")
    pg.get_by_role("button", name="Crear mi negocio").click(); pg.wait_for_url(BASE + "/")
    expect(pg.get_by_text("Borrador (no la ve nadie)")).to_be_visible(); ok("entra, crea el negocio y el panel dice Borrador")
    expect(pg.get_by_role("navigation", name="Secciones").get_by_role("link", name="Servicios", exact=True)).to_be_visible()
    expect(pg.get_by_role("navigation", name="Secciones").get_by_role("link", name="Mi página", exact=True)).to_be_visible(); ok("el panel tiene Inicio, Servicios y Mi página")

    # ---- Mi página sin servicios
    pg.get_by_role("navigation", name="Secciones").get_by_role("link", name="Mi página", exact=True).click()
    expect(pg.get_by_role("button", name="Publicar mi página")).to_be_disabled()
    expect(pg.get_by_text("primero cargá al menos un servicio")).to_be_visible(); ok("sin servicios no se puede publicar y dice por qué")

    # ---- Servicios
    pg.get_by_role("navigation", name="Secciones").get_by_role("link", name="Servicios", exact=True).click()
    expect(pg.get_by_text("Todavía no cargaste servicios")).to_be_visible(); ok("sin servicios muestra la ayuda con ejemplos")
    pg.get_by_role("button", name="+ Semipermanente").click()
    expect(pg.locator("#srv-nombre")).to_have_value("Semipermanente"); ok("un ejemplo precarga el formulario")
    pg.get_by_role("button", name="Agregar servicio").click()
    expect(pg.get_by_text("Escribí el precio en pesos")).to_be_visible(); ok("el precio vacío se rechaza")
    pg.fill("#srv-precio", "abc"); pg.get_by_role("button", name="Agregar servicio").click()
    expect(pg.get_by_text("Escribí el precio en pesos")).to_be_visible(); ok("un precio con letras se rechaza")
    pg.fill("#srv-nombre", "x"); pg.fill("#srv-precio", "18.000")
    pg.get_by_role("button", name="Agregar servicio").click()
    expect(pg.get_by_text("El nombre debe tener entre 2 y 80")).to_be_visible(); ok("un nombre de 1 letra se rechaza")
    pg.fill("#srv-nombre", "Semipermanente")
    pg.locator("#srv-duracion").select_option("75")
    pg.get_by_role("button", name="Agregar servicio").click()
    expect(pg.get_by_text("Agregaste “Semipermanente”.")).to_be_visible()
    expect(pg.get_by_text("$ 18.000")).to_be_visible(); expect(pg.get_by_text("1 h 15 min")).to_be_visible(); ok("agrega un servicio con duración y precio")

    pg.get_by_role("button", name="+ Agregar servicio").click()
    pg.fill("#srv-nombre", "semipermanente"); pg.fill("#srv-precio", "5000")
    pg.get_by_role("button", name="Agregar servicio").click()
    expect(pg.get_by_text("Ya tenés un servicio activo con ese nombre.")).to_be_visible(); ok("no deja repetir un nombre activo")
    pg.get_by_role("button", name="Cancelar").click()

    pg.get_by_role("button", name="+ Agregar servicio").click()
    pg.fill("#srv-nombre", "Esculpidas"); pg.locator("#srv-duracion").select_option("150"); pg.fill("#srv-precio", "25000,50")
    pg.get_by_role("button", name="Agregar servicio").click()
    expect(pg.get_by_text("$ 25.000,50")).to_be_visible(); ok("acepta precios con coma y centavos")

    pg.get_by_role("button", name="Editar").first.click()
    pg.fill("#srv-precio", "20000"); pg.get_by_role("button", name="Guardar cambios").click()
    expect(pg.get_by_text("Cambios guardados.")).to_be_visible(); expect(pg.get_by_text("$ 20.000", exact=True)).to_be_visible(); ok("edita el precio de un servicio")
    pg.screenshot(path=os.path.join(SHOTS, "servicios12.png"), full_page=True)

    pg.get_by_role("button", name="Quitar", exact=True).nth(1).click()
    expect(pg.get_by_text("Tus clientas dejan de verlo")).to_be_visible()
    pg.get_by_role("button", name="No, dejarlo").click()
    expect(pg.get_by_text("Esculpidas")).to_be_visible(); ok("cancelar al quitar deja el servicio")
    pg.get_by_role("button", name="Quitar", exact=True).nth(1).click()
    pg.get_by_role("button", name="Sí, quitar").click()
    expect(pg.get_by_text("Quitaste “Esculpidas”")).to_be_visible()
    pg.get_by_text("Servicios que ya no ofrezco (1)").click()
    expect(pg.get_by_role("button", name="Restaurar")).to_be_visible(); ok("quitar lo mueve a 'ya no ofrezco'")
    pg.get_by_role("button", name="Restaurar").click()
    expect(pg.get_by_text("Volviste a ofrecer “Esculpidas”.")).to_be_visible(); ok("restaura un servicio quitado")
    pg.get_by_role("button", name="Quitar", exact=True).nth(1).click(); pg.get_by_role("button", name="Sí, quitar").click()
    expect(pg.get_by_text("Quitaste “Esculpidas”")).to_be_visible()

    # ---- Antes de publicar, la clienta no ve nada
    cl.goto(BASE + "/unas-de-carito")
    expect(cl.get_by_text("No encontramos esta página")).to_be_visible(); ok("un borrador no se ve desde afuera")

    # ---- Publicar
    pg.get_by_role("navigation", name="Secciones").get_by_role("link", name="Mi página", exact=True).click()
    expect(pg.get_by_text("Así la ve una clienta")).to_be_visible()
    expect(pg.get_by_role("heading", name="Uñas de Carito").last).to_be_visible()
    pg.get_by_role("button", name="Publicar mi página").click()
    expect(pg.get_by_text("Tu página ya está publicada")).to_be_visible()
    expect(pg.get_by_text("Publicada", exact=True)).to_be_visible(); ok("publica la página")
    pg.screenshot(path=os.path.join(SHOTS, "mipagina12.png"), full_page=True)

    cl.goto(BASE + "/unas-de-carito")
    expect(cl.get_by_role("heading", name="Uñas de Carito")).to_be_visible()
    expect(cl.get_by_text("Semipermanente")).to_be_visible()
    expect(cl.get_by_text("1 h 15 min")).to_be_visible(); expect(cl.get_by_text("$ 20.000")).to_be_visible(); ok("una persona sin cuenta ve la página con servicios, duración y precio")
    expect(cl.get_by_text("Esculpidas")).to_have_count(0); ok("la clienta no ve el servicio quitado")
    expect(cl.get_by_text("carito@example.com")).to_have_count(0); ok("la página pública no muestra el email de la profesional")
    cl.screenshot(path=os.path.join(SHOTS, "publica12.png"), full_page=True)
    cl.goto(BASE + "/UNAS-de-carito"); expect(cl.get_by_role("heading", name="Uñas de Carito")).to_be_visible(); ok("el enlace funciona aunque se escriba con mayúsculas")
    cl.goto(BASE + "/no-existe"); expect(cl.get_by_text("No encontramos esta página")).to_be_visible(); ok("un enlace inexistente muestra 'No encontramos esta página'")
    cl.goto(BASE + "/servicios"); cl.wait_for_url("**/ingresar"); ok("/servicios es del panel (pide ingresar), no una página pública")

    # ---- Última servicio con la página publicada
    pg.get_by_role("navigation", name="Secciones").get_by_role("link", name="Servicios", exact=True).click()
    pg.get_by_role("button", name="Quitar", exact=True).click(); pg.get_by_role("button", name="Sí, quitar").click()
    expect(pg.get_by_text("No podés quitar tu último servicio mientras la página está publicada")).to_be_visible(); ok("no deja quitar el último servicio de una página publicada")
    expect(pg.get_by_text("Semipermanente")).to_be_visible()

    # ---- Despublicar
    pg.get_by_role("navigation", name="Secciones").get_by_role("link", name="Mi página", exact=True).click()
    pg.get_by_role("button", name="Despublicar").click()
    expect(pg.get_by_text("Despublicaste tu página")).to_be_visible(); ok("despublica la página")
    cl.goto(BASE + "/unas-de-carito"); expect(cl.get_by_text("No encontramos esta página")).to_be_visible(); ok("despublicada, deja de verse")

    pg.reload(); expect(pg.get_by_text("Borrador (no la ve nadie)")).to_be_visible(); ok("recargar mantiene el estado")
    pg.get_by_role("navigation", name="Secciones").get_by_role("link", name="Inicio", exact=True).click()
    pg.get_by_role("button", name="Cerrar sesión").click(); pg.wait_for_url("**/ingresar"); ok("cerrar sesión")
    br.close()
print("\nERRORES INESPERADOS DE CONSOLA:", errores or "ninguno")
sys.exit(1 if errores else 0)
