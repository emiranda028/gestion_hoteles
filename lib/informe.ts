// Cálculos del informe de gestión: funciones puras sobre los datos ya filtrados por usuario.
import type { CorpMes, DiaForecast, PaisMes } from './datos'
import { type Agregado, type Dia, agregar, anioAnterior, diasDelMes, sumarMeses } from './kpi'

export type Periodo = { mes: string; desde: string; hasta: string; completo: boolean }

/** Período del informe: el mes elegido, hasta el último día con datos si todavía no terminó. */
export function periodo(mes: string, ultimoDia: string): Periodo {
  const desde = `${mes}-01`
  const fin = `${mes}-${String(diasDelMes(mes)).padStart(2, '0')}`
  const hasta = ultimoDia && ultimoDia < fin ? ultimoDia : fin
  return { mes, desde, hasta, completo: hasta === fin }
}

const entre = (dias: Dia[], desde: string, hasta: string) => dias.filter((d) => d.f >= desde && d.f <= hasta)

export type Comparado = { act: Agregado; ant: Agregado }

/** Mes y acumulado del año contra la misma ventana del año anterior. */
export function mesYAnio(dias: Dia[], p: Periodo): { mes: Comparado; anio: Comparado } {
  const ini = `${p.mes.slice(0, 4)}-01-01`
  return {
    mes: { act: agregar(entre(dias, p.desde, p.hasta)), ant: agregar(entre(dias, anioAnterior(p.desde), anioAnterior(p.hasta))) },
    anio: { act: agregar(entre(dias, ini, p.hasta)), ant: agregar(entre(dias, anioAnterior(ini), anioAnterior(p.hasta))) },
  }
}

/** Los 13 meses que terminan en el del informe, cada uno contra el mismo mes del año anterior. */
export function evolucion(dias: Dia[], p: Periodo) {
  return Array.from({ length: 13 }, (_, i) => {
    const mes = sumarMeses(p.mes, i - 12)
    const ultimo = mes === p.mes ? p.hasta : `${mes}-${String(diasDelMes(mes)).padStart(2, '0')}`
    const act = agregar(entre(dias, `${mes}-01`, ultimo))
    const ant = agregar(entre(dias, anioAnterior(`${mes}-01`), anioAnterior(ultimo)))
    return { mes, act, ant }
  }).filter((x) => x.act.dias > 0)
}

/** Reservas confirmadas (on the books) de los próximos meses, contra lo real del mismo mes del año anterior. */
export function proximos(forecast: DiaForecast[], dias: Dia[], p: Periodo, cantidad = 3) {
  const hoy = forecast.reduce((m, d) => (m && m < d.f ? m : d.f), '')
  return Array.from({ length: cantidad }, (_, i) => sumarMeses(p.mes, i + 1)).map((mes) => {
    const fs = forecast.filter((d) => d.f.startsWith(mes))
    const disp = fs.reduce((s, d) => s + d.disp, 0), ocup = fs.reduce((s, d) => s + d.ocup, 0)
    const ing = fs.reduce((s, d) => s + d.ingHab, 0), grp = fs.reduce((s, d) => s + d.grp, 0)
    const fin = `${mes}-${String(diasDelMes(mes)).padStart(2, '0')}`
    const ant = agregar(entre(dias, anioAnterior(`${mes}-01`), anioAnterior(fin)))
    return { mes, hay: fs.length > 0, ocup, occ: disp ? (100 * ocup) / disp : 0, adr: ocup ? ing / ocup : 0, ing, grupos: ocup ? grp / ocup : 0, ant, desde: hoy }
  })
}

type Suma = { n: number; ant: number }

/** Países de origen del año hasta el mes del informe, contra el mismo período del año anterior. */
export function paisesDelAnio(paises: PaisMes[], p: Periodo, top = 10) {
  const anio = p.mes.slice(0, 4), anioAnt = String(Number(anio) - 1), m = p.mes.slice(5, 7)
  // la planilla de países puede estar menos actualizada que los reportes diarios
  const ultimo = paises.filter((x) => x.mes.startsWith(anio) && x.mes <= p.mes).reduce((s, x) => (x.mes > s ? x.mes : s), '')
  if (!ultimo) return null
  const hastaMes = ultimo.slice(5, 7) < m ? ultimo.slice(5, 7) : m
  const t = new Map<string, Suma & { continente: string }>()
  for (const x of paises) {
    const [a, mm] = [x.mes.slice(0, 4), x.mes.slice(5, 7)]
    if (mm > hastaMes || (a !== anio && a !== anioAnt)) continue
    const r = t.get(x.pais) ?? { n: 0, ant: 0, continente: x.continente }
    if (a === anio) r.n += x.n
    else r.ant += x.n
    t.set(x.pais, r)
  }
  const filas = [...t.entries()].map(([pais, r]) => ({ pais, ...r })).filter((x) => x.n > 0).sort((a, b) => b.n - a.n)
  const total = filas.reduce((s, x) => s + x.n, 0), totalAnt = [...t.values()].reduce((s, x) => s + x.ant, 0)
  return { filas: filas.slice(0, top), total, totalAnt, hastaMes: `${anio}-${hastaMes}` }
}

/** Cuentas corporativas del año hasta el mes del informe, contra el mismo período del año anterior. */
export function corporativasDelAnio(filas: CorpMes[], p: Periodo, top = 10) {
  const anio = p.mes.slice(0, 4), anioAnt = String(Number(anio) - 1)
  const ultimo = filas.filter((x) => x.mes.startsWith(anio) && x.mes <= p.mes).reduce((s, x) => (x.mes > s ? x.mes : s), '')
  if (!ultimo) return null
  const hastaMes = ultimo.slice(5, 7)
  const t = new Map<string, { rn: number; rev: number; rnAnt: number; revAnt: number }>()
  for (const x of filas) {
    const [a, mm] = [x.mes.slice(0, 4), x.mes.slice(5, 7)]
    if (mm > hastaMes || (a !== anio && a !== anioAnt)) continue
    const r = t.get(x.cuenta) ?? { rn: 0, rev: 0, rnAnt: 0, revAnt: 0 }
    if (a === anio) { r.rn += x.rn; r.rev += x.rev } else { r.rnAnt += x.rn; r.revAnt += x.rev }
    t.set(x.cuenta, r)
  }
  const todas = [...t.entries()].map(([cuenta, r]) => ({ cuenta, ...r }))
  const activas = todas.filter((x) => x.rn > 0).sort((a, b) => b.rev - a.rev)
  const suma = (k: 'rn' | 'rev' | 'rnAnt' | 'revAnt') => todas.reduce((s, x) => s + x[k], 0)
  return { filas: activas.slice(0, top), cuentas: activas.length, rn: suma('rn'), rev: suma('rev'), rnAnt: suma('rnAnt'), revAnt: suma('revAnt'), hastaMes: `${anio}-${hastaMes}` }
}
