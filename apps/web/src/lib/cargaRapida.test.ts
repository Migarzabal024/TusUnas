import { describe, expect, it } from 'vitest'
import type { HorarioAtencion } from './agenda'
import { DIAS_LABORALES, listaDeDias, planificarCarga } from './cargaRapida'

const h = (dia: number, desde: number, hasta: number): HorarioAtencion => ({
  id: `${dia}-${desde}`,
  dia_semana: dia,
  desde_min: desde,
  hasta_min: hasta,
})

describe('planificarCarga', () => {
  it('carga lunes a viernes todo el día', () => {
    const r = planificarCarga(DIAS_LABORALES, 0, 1440, [])
    expect(r.ok).toBe(true)
    if (r.ok) {
      expect(r.filas).toHaveLength(5)
      expect(r.filas.every((f) => f.desde_min === 0 && f.hasta_min === 1440)).toBe(true)
      expect(r.filas.map((f) => f.dia_semana)).toEqual([1, 2, 3, 4, 5])
    }
  })
  it('no repite días y los ordena', () => {
    const r = planificarCarga([5, 1, 1], 540, 720, [])
    expect(r.ok && r.filas.map((f) => f.dia_semana)).toEqual([1, 5])
  })
  it('exige elegir un día y un rango válido', () => {
    expect(planificarCarga([], 0, 1440, [])).toEqual({ ok: false, error: 'Elegí al menos un día.' })
    expect(planificarCarga([1], 600, 600, []).ok).toBe(false)
    expect(planificarCarga([1], 700, 600, []).ok).toBe(false)
  })
  it('todo o nada: si un día se superpone, avisa cuál y no carga ninguno', () => {
    const r = planificarCarga([1, 2, 3], 540, 720, [h(2, 600, 660)])
    expect(r.ok).toBe(false)
    if (!r.ok) expect(r.error).toMatch(/martes.*superpone.*10:00 a 11:00/)
  })
  it('un horario pegado al existente no se superpone', () => {
    expect(planificarCarga([1], 720, 900, [h(1, 540, 720)]).ok).toBe(true)
    expect(planificarCarga([1], 360, 540, [h(1, 540, 720)]).ok).toBe(true)
  })
  it('respeta el máximo de 5 horarios por día', () => {
    const cinco = [0, 1, 2, 3, 4].map((i) => h(3, i * 60, i * 60 + 30))
    const r = planificarCarga([3], 600, 630, cinco)
    expect(r.ok).toBe(false)
    if (!r.ok) expect(r.error).toMatch(/miércoles.*5 horarios/)
  })
})

describe('listaDeDias', () => {
  it('arma la lista en palabras', () => {
    expect(listaDeDias([1, 2, 3, 4, 5])).toBe('lunes, martes, miércoles, jueves y viernes')
    expect(listaDeDias([6])).toBe('sábado')
    expect(listaDeDias([3, 1])).toBe('lunes y miércoles')
  })
})
