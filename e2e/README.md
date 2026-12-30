# Pruebas de navegador (e2e)

Abren la aplicación en un Chrome real, hacen clic, escriben y miran lo que aparece, igual que una persona.
Corren contra un **servidor Supabase simulado** (`servidor_simulado.py`): no usan ninguna cuenta real ni
mandan correos, así que se pueden correr todas las veces que haga falta.

## Qué necesitás

- Node 20 o más y haber hecho `npm install` en `apps/web`.
- Python 3.11 o más y Playwright: `pip install playwright` y después `playwright install chromium`.
  (Si ya tenés Chrome, podés usarlo: `CHROME_PATH="/ruta/a/chrome" e2e/ejecutar.sh`.)

## Cómo correrlas

Desde la raíz del repositorio:

```bash
e2e/ejecutar.sh                # todas
e2e/ejecutar.sh hito_1_5       # solo una
```

El script crea un `apps/web/.env.local` temporal apuntando al servidor simulado, levanta todo, corre las pruebas
y lo borra al terminar. Si ya tenías un `.env.local` propio, te avisa y no lo pisa: renombralo antes.
Las capturas de pantalla quedan en `e2e/capturas/` (no se suben al repositorio).

| Archivo | Qué cubre |
| --- | --- |
| `hito_1_2.py` | Servicios y página pública |
| `hito_1_3.py` | Agenda, horarios, bloqueos y horarios libres |
| `hito_1_4.py` | Pedido de turnos, aceptar y rechazar, choques de horario |
| `calendario.py` | Calendario semanal: arrastrar, tocar, turnos y bloqueos (mouse y celular) |
| `hito_1_5.py` | Adicionales, carga rápida de lunes a viernes, bloqueos desde el calendario |

## Ojo

El servidor simulado imita lo justo de Supabase para estas pantallas. **Las reglas de verdad están en la base**
y se prueban aparte (`supabase/tests/run_local.sh`). Estas pruebas sirven para ver que las pantallas hacen lo que
dicen, no para confirmar la seguridad. Antes de dar un hito por terminado, también se prueba en el sitio real con
la lista del README.
