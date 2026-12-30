"""Servidor simulado de Supabase (REST + rpc) en memoria, para la prueba e2e de la etapa 2.
Replica las reglas de la base que la interfaz necesita (las reales se prueban en SQL)."""
import json, re, uuid, time
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from urllib.parse import urlparse, parse_qs

S = {"negocio": None, "servicios": [], "horarios": [], "bloqueos": [], "turnos": [], "adicionales": []}
from datetime import datetime, timedelta, timezone, date
from zoneinfo import ZoneInfo
import base64
def _b64(d): return base64.urlsafe_b64encode(json.dumps(d).encode()).decode().rstrip("=")
def SESION(email):
    exp = int(time.time()) + 86400
    jwt = f"{_b64({'alg':'HS256','typ':'JWT'})}.{_b64({'sub':'11111111-1111-1111-1111-111111111111','role':'authenticated','aud':'authenticated','exp':exp})}.firma"
    return {"access_token": jwt, "refresh_token": "r", "expires_at": exp, "expires_in": 86400, "token_type": "bearer",
            "user": {"id": "11111111-1111-1111-1111-111111111111", "aud": "authenticated", "role": "authenticated", "email": email,
                     "app_metadata": {}, "user_metadata": {}, "created_at": "2026-12-29T00:00:00Z"}}
RESERVADOS = {"admin","api","app","auth","ayuda","assets","cancelar","crear-negocio","health","ingresar","login","logout","n","negocio","negocios","panel","privacidad","r","registro","reservas","soporte","static","status","terminos","www","configurar","servicios","pagina","inicio","agenda","turnos","clientas"}
SLUG = re.compile(r"^[a-z0-9][a-z0-9-]{1,38}[a-z0-9]$")

def pagina(slug):
    n = S["negocio"]
    if not n or n["slug"] != slug.strip().lower() or n["estado_publicacion"] != "publicada":
        return None
    return {"slug": n["slug"], "nombre": n["nombre"], "zona_horaria": n["zona_horaria"], "agenda_habilitada": n["agenda_estado"] == "habilitada",
            "servicios": [{k: s[k] for k in ("id","nombre","duracion_min","precio")} for s in S["servicios"] if s["activo"]],
            "adicionales": [{k: a[k] for k in ("id","nombre","precio_extra","duracion_extra_min")} for a in S["adicionales"] if a["activo"]]}

def ocupa(x):
    return x["estado"] == "confirmada" or (x["estado"] == "pendiente" and datetime.fromisoformat(x["vence_en"]) > datetime.now(timezone.utc))

def extra_min(ids):
    ids = list(dict.fromkeys(ids or []))
    act = {a["id"]: a for a in S["adicionales"] if a["activo"]}
    if len(ids) > 10 or any(i not in act for i in ids): return None
    return sum(act[i]["duracion_extra_min"] for i in ids)

def libres(slug, servicio_id, fecha, adicionales=None):
    n = S["negocio"]
    if not n or n["slug"] != (slug or "").strip().lower() or n["estado_publicacion"] != "publicada" or n["agenda_estado"] != "habilitada": return []
    s = next((x for x in S["servicios"] if x["id"] == servicio_id and x["activo"]), None)
    if not s or not fecha: return []
    ex = extra_min(adicionales)
    if ex is None or s["duracion_min"] + ex > 480: return []
    dur = s["duracion_min"] + ex
    z = ZoneInfo(n["zona_horaria"]); ahora = datetime.now(timezone.utc)
    hoy = ahora.astimezone(z).date(); f = date.fromisoformat(fecha)
    if f < hoy or f > hoy + timedelta(days=60): return []
    def inst(m): return (datetime.combine(f, datetime.min.time()) + timedelta(minutes=m)).replace(tzinfo=z).astimezone(timezone.utc)
    horas = set()
    for h in S["horarios"]:
        if h["dia_semana"] != f.isoweekday(): continue
        for m in range(h["desde_min"], h["hasta_min"] - dur + 1, 15):
            ini, fin = inst(m), inst(m + dur)
            if ini <= ahora: continue
            if any(datetime.fromisoformat(x["desde"]) < fin and datetime.fromisoformat(x["hasta"]) > ini for x in S["bloqueos"]): continue
            if any(ocupa(x) and datetime.fromisoformat(x["inicio"]) < fin and datetime.fromisoformat(x["fin"]) > ini for x in S["turnos"]): continue
            horas.add(m)
    return [f"{m//60:02d}:{m%60:02d}" for m in sorted(horas)]

class H(BaseHTTPRequestHandler):
    def log_message(self, *a): pass
    def _cors(self):
        self.send_header("Access-Control-Allow-Origin", "*")
        self.send_header("Access-Control-Allow-Headers", "*")
        self.send_header("Access-Control-Allow-Methods", "GET,POST,PATCH,DELETE,OPTIONS")
        self.send_header("Access-Control-Expose-Headers", "*")
    def _send(self, code, body=None):
        raw = b"" if body is None else json.dumps(body).encode()
        self.send_response(code); self._cors()
        self.send_header("Content-Type", "application/json"); self.send_header("Content-Length", str(len(raw)))
        self.end_headers(); self.wfile.write(raw)
    def _err(self, code, msg): self._send(code, {"code": "P0001", "message": msg, "details": None, "hint": None})
    def _body(self):
        n = int(self.headers.get("Content-Length") or 0)
        return json.loads(self.rfile.read(n) or b"null") if n else None
    def do_OPTIONS(self):
        self.send_response(204); self._cors(); self.end_headers()
    def _ret(self, rows):
        if "vnd.pgrst.object" in (self.headers.get("Accept") or ""):
            return self._send(200, rows[0]) if rows else self._err(406, "no rows")
        return self._send(200, rows)
    def do_GET(self):
        p = urlparse(self.path)
        if p.path.endswith("/negocios"): return self._ret([S["negocio"]] if S["negocio"] else [])
        if p.path.endswith("/servicios"): return self._ret(list(S["servicios"]))
        if p.path.endswith("/adicionales"): return self._ret(list(S["adicionales"]))
        if p.path.endswith("/horarios_atencion"): return self._ret(list(S["horarios"]))
        if p.path.endswith("/turnos"): return self._ret(sorted(S["turnos"], key=lambda x: x["inicio"]))
        if p.path.endswith("/bloqueos"):
            q = parse_qs(p.query); lim = (q.get("hasta") or ["gt.0"])[0].replace("gt.", "")
            lim_dt = datetime.fromisoformat(lim.replace("Z", "+00:00"))
            filas = [b for b in S["bloqueos"] if datetime.fromisoformat(b["hasta"]) > lim_dt]
            return self._ret(sorted(filas, key=lambda b: b["desde"]))
        self._err(404, "no existe " + p.path)
    def do_DELETE(self):
        p = urlparse(self.path); q = parse_qs(p.query)
        idv = (q.get("id") or [""])[0].replace("eq.", "")
        if p.path.endswith("/horarios_atencion"):
            h = next((x for x in S["horarios"] if x["id"] == idv), None)
            if h and S["negocio"]["agenda_estado"] == "habilitada" and len(S["horarios"]) == 1:
                return self._err(400, "agenda_sin_horarios")
            S["horarios"] = [x for x in S["horarios"] if x["id"] != idv]; return self._send(204)
        if p.path.endswith("/bloqueos"):
            S["bloqueos"] = [x for x in S["bloqueos"] if x["id"] != idv]; return self._send(204)
        self._err(404, "no existe")
    def do_PATCH(self):
        p = urlparse(self.path); b = self._body(); q = parse_qs(p.query)
        idv = (q.get("id") or [""])[0].replace("eq.", "")
        if p.path.endswith("/negocios"):
            n = S["negocio"]
            if not n or n["id"] != idv: return self._send(204)
            if "contacto_whatsapp" in b and b["contacto_whatsapp"] and not re.fullmatch(r"[0-9]{10,15}", b["contacto_whatsapp"]):
                return self._err(400, 'violates check constraint "negocios_contacto_whatsapp_check"')
            n.update(b); return self._send(204)
        if p.path.endswith("/servicios"):
            s = next((x for x in S["servicios"] if x["id"] == idv), None)
            if not s: return self._send(204)
            nuevo = {**s, **b}
            if nuevo["activo"] and any(o["id"] != s["id"] and o["activo"] and o["nombre"].lower() == nuevo["nombre"].strip().lower() for o in S["servicios"]):
                return self._err(409, 'duplicate key value violates unique constraint "servicios_nombre_activo_unico"')
            if s["activo"] and not nuevo["activo"] and S["negocio"]["estado_publicacion"] == "publicada" \
               and not any(o["activo"] for o in S["servicios"] if o["id"] != s["id"]):
                return self._err(400, "publicada_sin_servicios")
            nuevo["nombre"] = nuevo["nombre"].strip(); s.update(nuevo); return self._send(204)
        if p.path.endswith("/adicionales"):
            a = next((x for x in S["adicionales"] if x["id"] == idv), None)
            if not a: return self._send(204)
            nuevo = {**a, **b}
            if nuevo["activo"] and any(o["id"] != a["id"] and o["activo"] and o["nombre"].lower() == nuevo["nombre"].strip().lower() for o in S["adicionales"]):
                return self._err(409, 'duplicate key value violates unique constraint "adicionales_nombre_activo_unico"')
            nuevo["nombre"] = nuevo["nombre"].strip(); a.update(nuevo); return self._send(204)
        self._err(404, "no existe")
    def do_POST(self):
        p = urlparse(self.path); b = self._body()
        if p.path == "/__reset":
            S["negocio"] = None; S["servicios"] = []; S["horarios"] = []; S["bloqueos"] = []; S["turnos"] = []; S["adicionales"] = []; return self._send(200, {})
        if p.path.endswith("/horarios_atencion") and isinstance(b, list):
            copia = [dict(h) for h in S["horarios"]]; nuevos = []
            for f in b:
                d = [h for h in copia if h["dia_semana"] == f["dia_semana"]]
                if f["hasta_min"] <= f["desde_min"]: return self._err(400, 'violates check constraint "horarios_atencion_check"')
                if any(h["desde_min"] < f["hasta_min"] and h["hasta_min"] > f["desde_min"] for h in d): return self._err(400, "rango_superpuesto")
                if len(d) >= 5: return self._err(400, "demasiados_rangos")
                fila = {"id": str(uuid.uuid4()), "negocio_id": f["negocio_id"], "dia_semana": f["dia_semana"], "desde_min": f["desde_min"], "hasta_min": f["hasta_min"]}
                copia.append(fila); nuevos.append(fila)
            S["horarios"].extend(nuevos); S["lotes"] = S.get("lotes", 0) + 1
            return self._send(201)
        if p.path.endswith("/adicionales"):
            if any(o["activo"] and o["nombre"].lower() == b["nombre"].strip().lower() for o in S["adicionales"]):
                return self._err(409, 'duplicate key value violates unique constraint "adicionales_nombre_activo_unico"')
            if b["precio_extra"] <= 0 and b["duracion_extra_min"] <= 0: return self._err(400, 'violates check constraint "adicionales_check"')
            S["adicionales"].append({"id": str(uuid.uuid4()), "negocio_id": b["negocio_id"], "nombre": b["nombre"].strip(),
                "precio_extra": b["precio_extra"], "duracion_extra_min": b["duracion_extra_min"], "activo": True,
                "creado_en": time.strftime("%Y-%m-%dT%H:%M:%S+00:00")})
            return self._send(201)
        if p.path.endswith("/horarios_atencion"):
            d = [h for h in S["horarios"] if h["dia_semana"] == b["dia_semana"]]
            if b["hasta_min"] <= b["desde_min"]: return self._err(400, 'violates check constraint "horarios_atencion_check"')
            if any(h["desde_min"] < b["hasta_min"] and h["hasta_min"] > b["desde_min"] for h in d): return self._err(400, "rango_superpuesto")
            if len(d) >= 5: return self._err(400, "demasiados_rangos")
            S["horarios"].append({"id": str(uuid.uuid4()), "negocio_id": b["negocio_id"], "dia_semana": b["dia_semana"],
                                  "desde_min": b["desde_min"], "hasta_min": b["hasta_min"]})
            return self._send(201)
        if p.path.endswith("/servicios"):
            if any(o["activo"] and o["nombre"].lower() == b["nombre"].strip().lower() for o in S["servicios"]):
                return self._err(409, 'duplicate key value violates unique constraint "servicios_nombre_activo_unico"')
            S["servicios"].append({"id": str(uuid.uuid4()), "negocio_id": b["negocio_id"], "nombre": b["nombre"].strip(),
                "duracion_min": b["duracion_min"], "precio": b["precio"], "activo": True,
                "creado_en": time.strftime("%Y-%m-%dT%H:%M:%S+00:00")})
            return self._send(201)
        if p.path == "/__expirar":
            for x in S["turnos"]:
                if x["estado"] == "pendiente": x["vence_en"] = (datetime.now(timezone.utc) - timedelta(minutes=1)).isoformat()
            return self._send(200, {})
        if p.path.endswith("/auth/v1/signup"):
            ses = SESION("anon@anon"); ses["user"].update({"id": "22222222-2222-2222-2222-222222222222", "email": "", "is_anonymous": True}); S["anonimos"] = S.get("anonimos", 0) + 1
            return self._send(200, ses)
        if p.path.endswith("/auth/v1/logout"):
            return self._send(204)
        if p.path.endswith("/auth/v1/otp"):
            if (b.get("email") or "").startswith("falla"):
                return self._send(500, {"code": 500, "error_code": "unexpected_failure", "msg": "Error sending confirmation email"})
            S["otp_pedidos"] = S.get("otp_pedidos", 0) + 1
            return self._send(200, {})
        if p.path.endswith("/auth/v1/verify"):
            if b.get("token") != "123456":
                return self._send(403, {"code": 403, "error_code": "otp_expired", "msg": "Token has expired or is invalid"})
            return self._send(200, SESION(b["email"]))
        fn = p.path.rsplit("/", 1)[-1]
        if fn == "slug_disponible":
            s = (b.get("p_slug") or "").strip().lower()
            if not SLUG.match(s): return self._send(200, "invalido")
            if s in RESERVADOS: return self._send(200, "reservado")
            return self._send(200, "en_uso" if S["negocio"] and S["negocio"]["slug"] == s else "ok")
        if fn == "crear_negocio":
            if S["negocio"]: return self._err(400, "ya_tiene_negocio")
            S["negocio"] = {"id": str(uuid.uuid4()), "slug": b["p_slug"].lower(), "nombre": b["p_nombre"].strip(),
                "zona_horaria": "America/Argentina/Buenos_Aires", "estado_publicacion": "borrador", "agenda_estado": "pausada"}
            return self._send(200, S["negocio"])
        if fn == "publicar_negocio":
            n = S["negocio"]
            if not any(s["activo"] for s in S["servicios"]): return self._err(400, "falta_servicio")
            n["estado_publicacion"] = "publicada"; return self._send(200, n)
        if fn == "despublicar_negocio":
            S["negocio"]["estado_publicacion"] = "borrador"; return self._send(200, S["negocio"])
        if fn == "habilitar_agenda":
            if not S["horarios"]: return self._err(400, "falta_horario")
            S["negocio"]["agenda_estado"] = "habilitada"; return self._send(200, S["negocio"])
        if fn == "pausar_agenda":
            S["negocio"]["agenda_estado"] = "pausada"; return self._send(200, S["negocio"])
        if fn == "crear_bloqueo":
            z = ZoneInfo(S["negocio"]["zona_horaria"])
            def inst(f, m): return (datetime.fromisoformat(f) + timedelta(minutes=m)).replace(tzinfo=z).astimezone(timezone.utc)
            md, mh = b["p_min_desde"], b["p_min_hasta"]
            if md % 15 or mh % 15 or not (0 <= md <= 1425) or not (15 <= mh <= 1440): return self._err(400, "bloqueo_invalido")
            d, h = inst(b["p_fecha_desde"], md), inst(b["p_fecha_hasta"], mh)
            if h <= d or h - d > timedelta(days=366): return self._err(400, "bloqueo_invalido")
            if h <= datetime.now(timezone.utc): return self._err(400, "bloqueo_pasado")
            fila = {"id": str(uuid.uuid4()), "desde": d.isoformat(), "hasta": h.isoformat(), "motivo": (b.get("p_motivo") or "").strip() or None}
            S["bloqueos"].append(fila); return self._send(200, fila)
        if fn == "horarios_disponibles":
            return self._send(200, libres(b.get("p_slug"), b.get("p_servicio_id"), b.get("p_fecha"), b.get("p_adicionales")))
        if fn == "pedir_turno":
            if (self.headers.get("Authorization") or "").split()[-1:] in ([], ["anon-de-prueba"]): return self._err(401, "permission denied for function pedir_turno")
            nom = (b.get("p_nombre") or "").strip(); tel = re.sub(r"\D", "", b.get("p_telefono") or "")
            if not (2 <= len(nom) <= 80) or not re.fullmatch(r"[0-9]{10,15}", tel) or not re.fullmatch(r"([01][0-9]|2[0-3]):[0-5][0-9]", b.get("p_hora") or ""):
                return self._err(400, "datos_invalidos")
            ids = list(dict.fromkeys(b.get("p_adicionales") or []))
            if extra_min(ids) is None: return self._err(400, "adicional_no_disponible")
            if b.get("p_hora") not in libres(b["p_slug"], b["p_servicio_id"], b["p_fecha"], ids): return self._err(400, "horario_no_disponible")
            if sum(1 for x in S["turnos"] if x["cliente_telefono"] == tel and ocupa(x)) >= 2: return self._err(400, "demasiados_pedidos")
            n = S["negocio"]; s = next(x for x in S["servicios"] if x["id"] == b["p_servicio_id"]); z = ZoneInfo(n["zona_horaria"])
            hh, mm = map(int, b["p_hora"].split(":"))
            ini = (datetime.combine(date.fromisoformat(b["p_fecha"]), datetime.min.time()) + timedelta(minutes=hh*60+mm)).replace(tzinfo=z).astimezone(timezone.utc)
            ahora = datetime.now(timezone.utc)
            lista = [{"id": a["id"], "nombre": a["nombre"], "precio": a["precio_extra"], "duracion_min": a["duracion_extra_min"]} for a in S["adicionales"] if a["id"] in ids]
            dur = s["duracion_min"] + sum(a["duracion_min"] for a in lista); precio = s["precio"] + sum(a["precio"] for a in lista)
            tn = {"id": str(uuid.uuid4()), "servicio_nombre": s["nombre"], "duracion_min": dur, "precio": precio, "adicionales": lista,
                  "inicio": ini.isoformat(), "fin": (ini + timedelta(minutes=dur)).isoformat(), "estado": "pendiente",
                  "cliente_nombre": nom, "cliente_telefono": tel, "vence_en": min(ahora + timedelta(hours=12), ini).isoformat(),
                  "creado_en": ahora.isoformat()}
            S["turnos"].append(tn)
            return self._send(200, {"id": tn["id"], "negocio": n["nombre"], "servicio": s["nombre"], "duracion_min": dur,
                                    "precio": precio, "adicionales": lista, "inicio": tn["inicio"], "vence_en": tn["vence_en"]})
        if fn == "actualizar_turnos":
            k = 0
            for x in S["turnos"]:
                if x["estado"] == "pendiente" and datetime.fromisoformat(x["vence_en"]) <= datetime.now(timezone.utc): x["estado"] = "vencida"; k += 1
            return self._send(200, k)
        if fn in ("aceptar_turno", "rechazar_turno"):
            x = next((y for y in S["turnos"] if y["id"] == b.get("p_id")), None)
            if not x: return self._err(400, "turno_no_existe")
            if x["estado"] == "pendiente" and datetime.fromisoformat(x["vence_en"]) <= datetime.now(timezone.utc): x["estado"] = "vencida"
            if x["estado"] == "vencida": return self._err(400, "turno_vencido")
            if x["estado"] != "pendiente": return self._err(400, "turno_no_pendiente")
            x["estado"] = "confirmada" if fn == "aceptar_turno" else "rechazada"; return self._send(200, None)
        if fn == "pagina_publica": return self._send(200, pagina(b.get("p_slug") or ""))
        self._err(404, "no existe " + p.path)

if __name__ == "__main__":
    ThreadingHTTPServer(("127.0.0.1", 54321), H).serve_forever()
