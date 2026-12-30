import BotonImprimir from '@/components/gestion/BotonImprimir'
import LogoHotel from '@/components/LogoHotel'
import { IconoLtelc } from '@/components/LogoLtelc'
import { datosDelUsuario } from '@/lib/acceso'
import { corporativasDelAnio, evolucion, mesYAnio, paisesDelAnio, periodo, proximos, type Comparado } from '@/lib/informe'
import { type Agregado, variacion } from '@/lib/kpi'
import { dinero, entero, pct, variacionTexto } from '@/lib/formato'
import { infoPais, nombrePais } from '@/lib/paises'

export const metadata = { title: 'Informe de gestión · Gestión Hotelera' }

const MESES = ['enero', 'febrero', 'marzo', 'abril', 'mayo', 'junio', 'julio', 'agosto', 'septiembre', 'octubre', 'noviembre', 'diciembre']
const CORTO = ['Ene', 'Feb', 'Mar', 'Abr', 'May', 'Jun', 'Jul', 'Ago', 'Sep', 'Oct', 'Nov', 'Dic']
const mesLargo = (m: string) => `${MESES[Number(m.slice(5, 7)) - 1]} ${m.slice(0, 4)}`
const mesCorto = (m: string) => `${CORTO[Number(m.slice(5, 7)) - 1]} ${m.slice(2, 4)}`
const fecha = (f: string) => `${f.slice(8, 10)}/${f.slice(5, 7)}/${f.slice(0, 4)}`
const usd = (v: number, c = false) => dinero(v, 'USD', c)

export default async function Page({ searchParams }: { searchParams: Promise<{ alcance?: string; mes?: string }> }) {
  const d = await datosDelUsuario('/informe')
  const q = await searchParams
  const hoteles = d.hoteles.filter((h) => h.activo)
  const grupos = d.grupos.length ? d.grupos : [...new Set(hoteles.map((h) => h.grupo))].map((id) => ({ id, nombre: id }))
  // alcance: todos los hoteles del usuario, un grupo o un hotel
  const opciones = [
    ...(hoteles.length > 1 ? [{ valor: 'todos', texto: 'Todos los hoteles' }] : []),
    ...grupos.filter((g) => hoteles.filter((h) => h.grupo === g.id).length > 1).map((g) => ({ valor: `g:${g.id}`, texto: `Grupo ${g.nombre}` })),
    ...hoteles.map((h) => ({ valor: h.id, texto: h.nombre })),
  ]
  const alcance = opciones.some((o) => o.valor === q.alcance) ? q.alcance! : opciones[0]?.valor ?? ''
  const delAlcance = alcance === 'todos' ? hoteles : alcance.startsWith('g:') ? hoteles.filter((h) => h.grupo === alcance.slice(2)) : hoteles.filter((h) => h.id === alcance)
  const ids = new Set(delAlcance.map((h) => h.id))
  const dias = d.dias.filter((x) => ids.has(x.h))
  const ultimoDia = dias.reduce((m, x) => (x.f > m ? x.f : m), '')
  const meses = [...new Set(dias.map((x) => x.f.slice(0, 7)))].sort().reverse()
  const mes = meses.includes(q.mes ?? '') ? q.mes! : meses[0] ?? ''
  const nombreAlcance = opciones.find((o) => o.valor === alcance)?.texto ?? ''

  if (!mes || !delAlcance.length) {
    return <p className="text-sm text-neutral-500">Todavía no hay datos para armar el informe.</p>
  }

  const p = periodo(mes, ultimoDia)
  const tituloPeriodo = p.completo ? mesLargo(mes) : `${mesLargo(mes)} (al ${fecha(p.hasta)})`
  const total = mesYAnio(dias, p)
  const porHotel = delAlcance.map((h) => ({ h, ...mesYAnio(dias.filter((x) => x.h === h.id), p) })).filter((x) => x.mes.act.dias > 0)
  const evo = evolucion(dias, p)
  const prox = proximos(d.forecast.filter((x) => ids.has(x.h)), dias, p)
  const conMarriott = ids.has('marriott')
  const paises = conMarriott ? paisesDelAnio(d.paises.filter((x) => x.h === 'marriott'), p) : null
  const corp = conMarriott ? corporativasDelAnio(d.corporativas.filter((x) => x.h === 'marriott'), p) : null
  const gruposAlcance = [...new Set(delAlcance.map((h) => h.grupo))]
  const disp = d.verDisponibilidades
    ? gruposAlcance.map((g) => {
      const ult = d.disponibles.filter((x) => x.g === g).sort((a, b) => b.f.localeCompare(a.f))[0]
      return ult ? { g, nombre: d.grupos.find((x) => x.id === g)?.nombre ?? g, x: ult } : null
    }).filter((x) => x !== null)
    : []
  const emitido = new Date().toLocaleDateString('es-AR', { timeZone: 'America/Argentina/Buenos_Aires', day: '2-digit', month: 'long', year: 'numeric' })
  let n = 1
  const numero = () => n++

  return (
    <div className="informe space-y-6">
      {/* barra para elegir el informe: no se imprime */}
      <form className="no-imprimir tarjeta flex flex-wrap items-end gap-3 rounded-xl bg-white p-4 shadow-[0_1px_4px_rgba(0,0,0,0.08)]">
        <div className="mr-auto">
          <h1 className="titulo">Informe de gestión</h1>
          <p className="text-sm text-neutral-500">Elegí los hoteles y el mes, y descargalo en PDF para compartirlo.</p>
        </div>
        <label className="flex flex-col gap-1 text-xs text-neutral-500">Hoteles
          <select name="alcance" defaultValue={alcance} className="rounded-full border border-neutral-300 bg-white px-3 py-1.5 text-sm text-neutral-900">
            {opciones.map((o) => <option key={o.valor} value={o.valor}>{o.texto}</option>)}
          </select>
        </label>
        <label className="flex flex-col gap-1 text-xs text-neutral-500">Mes
          <select name="mes" defaultValue={mes} className="rounded-full border border-neutral-300 bg-white px-3 py-1.5 text-sm capitalize text-neutral-900">
            {meses.map((m) => <option key={m} value={m}>{mesLargo(m)}</option>)}
          </select>
        </label>
        <button type="submit" className="rounded-full border border-neutral-300 bg-white px-4 py-1.5 text-sm font-semibold">Ver informe</button>
        <BotonImprimir texto="Descargar PDF" />
        <p className="w-full text-[11px] text-neutral-500">Al tocar «Descargar PDF», en el cuadro de impresión elegí <b>Guardar como PDF</b> como destino (en el iPhone: Compartir → Imprimir → Guardar en Archivos).</p>
      </form>

      {/* ---------------------------------------------------------------- portada */}
      <section className="hoja portada-informe flex flex-col justify-between rounded-xl bg-marca p-10 text-white print:rounded-none">
        <div className="flex items-center gap-3">
          <IconoLtelc className="h-12 w-12 text-white" />
          <div>
            <div className="font-[family-name:var(--font-marca)] text-xl font-extrabold leading-none">LTELC <span className="text-sm text-acento">BI</span></div>
            <div className="mt-1 text-[10px] uppercase tracking-[0.25em] text-neutral-400">Lo tengo en la cabeza</div>
          </div>
        </div>
        <div className="my-16">
          <div className="mb-6 h-1 w-16 bg-acento" />
          <h2 className="text-4xl font-extrabold leading-tight sm:text-5xl">Informe de gestión</h2>
          <p className="mt-3 text-2xl font-semibold capitalize text-neutral-200">{tituloPeriodo}</p>
          <p className="mt-2 text-lg text-neutral-400">{nombreAlcance}</p>
        </div>
        <div>
          <div className="flex flex-wrap items-center gap-3">
            {delAlcance.map((h) => (
              <div key={h.id} className="flex h-20 w-40 items-center justify-center rounded-lg bg-white p-3">
                <LogoHotel id={h.id} nombre={h.nombre} alto="h-12" className="max-w-full" />
              </div>
            ))}
          </div>
          <p className="mt-6 text-xs text-neutral-400">Emitido el {emitido} · Montos en dólares al tipo de cambio BNA vendedor de cada día · Elaborado por LTELC</p>
        </div>
      </section>

      {/* ---------------------------------------------------------------- resumen */}
      <section className="hoja space-y-4">
        <Titulo n={numero()} titulo="Resumen del período" sub={`${tituloPeriodo} y acumulado del año, contra el mismo período del año anterior`} />
        <div className="grid grid-cols-2 gap-3 lg:grid-cols-4 print:grid-cols-4">
          <Indicador t="Ocupación" v={pct(total.mes.act.occ)} dif={total.mes.ant.dias ? variacionTexto(total.mes.act.occ - total.mes.ant.occ, true) : null} bueno={total.mes.act.occ >= total.mes.ant.occ} />
          <Indicador t="Tarifa promedio (ADR)" v={usd(total.mes.act.adr)} dif={pctVar(total.mes.act.adr, total.mes.ant.adr)} bueno={total.mes.act.adr >= total.mes.ant.adr} />
          <Indicador t="RevPAR" v={usd(total.mes.act.revpar)} dif={pctVar(total.mes.act.revpar, total.mes.ant.revpar)} bueno={total.mes.act.revpar >= total.mes.ant.revpar} />
          <Indicador t="Ingresos totales" v={usd(total.mes.act.ingTot, true)} dif={pctVar(total.mes.act.ingTot, total.mes.ant.ingTot)} bueno={total.mes.act.ingTot >= total.mes.ant.ingTot} />
        </div>
        <Lectura c={total.mes} anio={total.anio} periodo={tituloPeriodo} />
        <TablaHoteles titulo={`Mes · ${tituloPeriodo}`} filas={porHotel.map((x) => ({ nombre: x.h.nombre, c: x.mes }))} total={porHotel.length > 1 ? total.mes : null} />
        <TablaHoteles titulo={`Acumulado del año · enero a ${MESES[Number(mes.slice(5, 7)) - 1]} ${mes.slice(0, 4)}`} filas={porHotel.map((x) => ({ nombre: x.h.nombre, c: x.anio }))} total={porHotel.length > 1 ? total.anio : null} />
      </section>

      {/* ---------------------------------------------------------------- evolución */}
      <section className="hoja space-y-4">
        <Titulo n={numero()} titulo="Evolución de los últimos 13 meses" sub={`${nombreAlcance} · ocupación y tarifa promedio mes a mes`} />
        <div className="tarjeta rounded-xl border border-neutral-200 bg-white p-4"><Grafico evo={evo} /></div>
        <div className="overflow-x-auto">
          <table className="w-full text-xs tabular-nums sm:text-sm">
            <thead className="border-b-2 border-marca text-right text-[10px] uppercase tracking-wide text-neutral-500">
              <tr><th className="py-1.5 text-left">Mes</th><th>Ocupación</th><th>vs año ant.</th><th>ADR</th><th className="hidden sm:table-cell">vs año ant.</th><th className="hidden sm:table-cell">RevPAR</th><th>Ingresos<span className="hidden sm:inline"> totales</span></th><th>vs año ant.</th></tr>
            </thead>
            <tbody>
              {evo.map((x) => (
                <tr key={x.mes} className="border-b border-neutral-100 text-right">
                  <td className="py-1 text-left capitalize">{mesCorto(x.mes)}</td>
                  <td>{pct(x.act.occ)}</td><td><Var v={x.ant.dias ? x.act.occ - x.ant.occ : null} pts /></td>
                  <td>{usd(x.act.adr)}</td><td className="hidden sm:table-cell"><Var v={variacion(x.act.adr, x.ant.adr)} /></td>
                  <td className="hidden sm:table-cell">{usd(x.act.revpar)}</td>
                  <td>{usd(x.act.ingTot, true)}</td><td><Var v={variacion(x.act.ingTot, x.ant.ingTot)} /></td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      {/* ---------------------------------------------------------------- próximos meses */}
      {prox.some((x) => x.hay) && (
        <section className="hoja space-y-4">
          <Titulo n={numero()} titulo="Próximos meses" sub="Reservas confirmadas a la fecha (on the books), comparadas con lo que efectivamente ocurrió en el mismo mes del año anterior" />
          <div className="grid gap-3 sm:grid-cols-3">
            {prox.filter((x) => x.hay).map((x) => (
              <div key={x.mes} className="tarjeta rounded-xl border border-neutral-200 bg-white p-4">
                <div className="text-sm font-bold capitalize">{mesLargo(x.mes)}</div>
                <div className="mt-2 text-3xl font-extrabold tabular-nums">{pct(x.occ)}</div>
                <div className="text-xs text-neutral-500">ocupación confirmada · {entero(x.ocup)} noches</div>
                <dl className="mt-3 space-y-1 border-t border-neutral-100 pt-2 text-xs">
                  <div className="flex justify-between"><dt className="text-neutral-500">ADR confirmado</dt><dd className="tabular-nums">{usd(x.adr)}</dd></div>
                  <div className="flex justify-between"><dt className="text-neutral-500">Ingresos de habitaciones</dt><dd className="tabular-nums">{usd(x.ing, true)}</dd></div>
                  <div className="flex justify-between"><dt className="text-neutral-500">Peso de los grupos</dt><dd className="tabular-nums">{pct(100 * x.grupos, 0)}</dd></div>
                  {x.ant.dias > 0 && <div className="flex justify-between"><dt className="text-neutral-500">Año anterior (final)</dt><dd className="tabular-nums">{pct(x.ant.occ)} · {usd(x.ant.adr)}</dd></div>}
                </dl>
              </div>
            ))}
          </div>
          <p className="text-xs text-neutral-500">Las reservas confirmadas siguen creciendo hasta la fecha de llegada: la comparación con el año anterior muestra cuánto falta para igualar ese resultado.</p>
        </section>
      )}

      {/* ---------------------------------------------------------------- mercados y cuentas (Marriott) */}
      {(paises || corp) && (
        <section className="hoja space-y-5">
          <Titulo n={numero()} titulo="Mercados y cuentas · Marriott Buenos Aires" sub="Acumulado del año, contra el mismo período del año anterior" />
          {paises && (
            <div>
              <h3 className="mb-2 text-sm font-bold">Huéspedes por país de origen <span className="font-normal capitalize text-neutral-500">· enero a {MESES[Number(paises.hastaMes.slice(5, 7)) - 1]}</span></h3>
              <table className="w-full text-xs tabular-nums sm:text-sm">
                <thead className="border-b-2 border-marca text-right text-[10px] uppercase tracking-wide text-neutral-500">
                  <tr><th className="py-1.5 text-left">País</th><th>Huéspedes</th><th>Participación</th><th>vs año ant.</th></tr>
                </thead>
                <tbody>
                  {paises.filas.map((x) => {
                    const i = infoPais(x.pais)
                    return (
                      <tr key={x.pais} className="border-b border-neutral-100 text-right">
                        <td className="py-1 text-left">{i && <span className={`fi fi-${i.iso2} mr-2 rounded-[2px]`} />}{nombrePais(x.pais)}</td>
                        <td>{entero(x.n)}</td><td>{pct((100 * x.n) / paises.total)}</td><td><Var v={variacion(x.n, x.ant)} /></td>
                      </tr>
                    )
                  })}
                </tbody>
                <tfoot className="border-t-2 border-marca text-right font-semibold">
                  <tr><td className="py-1.5 text-left">Total huéspedes</td><td>{entero(paises.total)}</td><td /><td><Var v={variacion(paises.total, paises.totalAnt)} /></td></tr>
                </tfoot>
              </table>
            </div>
          )}
          {corp && (
            <div>
              <h3 className="mb-2 text-sm font-bold">Cuentas corporativas <span className="font-normal text-neutral-500">· enero a {MESES[Number(corp.hastaMes.slice(5, 7)) - 1]} · {entero(corp.cuentas)} cuentas activas · {entero(corp.rn)} noches ({variacionTexto(variacion(corp.rn, corp.rnAnt))}) · {usd(corp.rev, true)} ({variacionTexto(variacion(corp.rev, corp.revAnt))})</span></h3>
              <table className="w-full text-xs tabular-nums sm:text-sm">
                <thead className="border-b-2 border-marca text-right text-[10px] uppercase tracking-wide text-neutral-500">
                  <tr><th className="py-1.5 text-left">Cuenta</th><th>Noches</th><th>vs año ant.</th><th className="hidden sm:table-cell">ADR</th><th>Ingresos</th></tr>
                </thead>
                <tbody>
                  {corp.filas.map((x) => (
                    <tr key={x.cuenta} className="border-b border-neutral-100 text-right">
                      <td className="py-1 text-left [overflow-wrap:anywhere]">{x.cuenta}</td><td>{entero(x.rn)}</td><td><Var v={x.rnAnt ? variacion(x.rn, x.rnAnt) : null} /></td>
                      <td className="hidden sm:table-cell">{usd(x.rn ? x.rev / x.rn : 0)}</td><td>{usd(x.rev, true)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </section>
      )}

      {/* ---------------------------------------------------------------- disponibilidades */}
      {disp.length > 0 && (
        <section className="hoja space-y-4">
          <Titulo n={numero()} titulo="Disponibilidades" sub="Último informe recibido de cada grupo, tal como lo envía" />
          <div className="grid gap-3 sm:grid-cols-2">
            {disp.map(({ g, nombre, x }) => (
              <div key={g} className="tarjeta rounded-xl border border-neutral-200 bg-white p-4">
                <div className="text-sm font-bold">Grupo {nombre} <span className="font-normal text-neutral-500">· al {fecha(x.f)}</span></div>
                <div className="mt-2 text-2xl font-extrabold tabular-nums">{dinero(x.total, 'ARS')}</div>
                <dl className="mt-2 space-y-1 border-t border-neutral-100 pt-2 text-xs">
                  <div className="flex justify-between"><dt className="text-neutral-500">Moneda local</dt><dd className="tabular-nums">{dinero(x.monedaLocal, 'ARS')}</dd></div>
                  <div className="flex justify-between"><dt className="text-neutral-500">Moneda extranjera (valuada)</dt><dd className="tabular-nums">{dinero(x.monedaExtranjera, 'ARS')}</dd></div>
                  <div className="flex justify-between"><dt className="text-neutral-500">Dólares</dt><dd className="tabular-nums">US$ {entero(x.usd)}</dd></div>
                  {x.eur > 0 && <div className="flex justify-between"><dt className="text-neutral-500">Euros</dt><dd className="tabular-nums">€ {entero(x.eur)}</dd></div>}
                </dl>
              </div>
            ))}
          </div>
        </section>
      )}

      <section className="space-y-2 border-t border-neutral-200 pt-4 text-[11px] leading-relaxed text-neutral-500">
        <p><b>Notas.</b> Ocupación: habitaciones ocupadas sobre habitaciones disponibles. ADR: ingresos de habitaciones por noche vendida. RevPAR: ingresos de habitaciones por habitación disponible.
          Las variaciones comparan con la misma ventana de fechas del año anterior; en ocupación se expresan en puntos porcentuales.
          Los montos están en dólares al tipo de cambio BNA vendedor de cada día; las disponibilidades, en la moneda en que las informa cada grupo.</p>
        <p>Informe elaborado por LTELC · Gestión Hotelera · {emitido}.{porHotel.length > 1 ? ' A continuación, un anexo con el detalle de cada hotel.' : ''}</p>
      </section>

      {/* ---------------------------------------------------------------- anexos: un capítulo por hotel */}
      {porHotel.length > 1 && porHotel.map((x, i) => (
        <Anexo key={x.h.id} letra={String.fromCharCode(65 + i)} nombre={x.h.nombre} id={x.h.id} periodo={tituloPeriodo} mes={x.mes} anio={x.anio}
          evo={evolucion(dias.filter((y) => y.h === x.h.id), p)}
          prox={proximos(d.forecast.filter((y) => y.h === x.h.id), dias.filter((y) => y.h === x.h.id), p)} />
      ))}

    </div>
  )
}

/** Anexo de un hotel: sus indicadores del mes, la lectura, la evolución y las reservas de los próximos meses. */
function Anexo({ letra, nombre, id, periodo, mes, anio, evo, prox }: {
  letra: string; nombre: string; id: string; periodo: string; mes: Comparado; anio: Comparado
  evo: ReturnType<typeof evolucion>; prox: ReturnType<typeof proximos>
}) {
  const a = mes.act, b = mes.ant
  return (
    <section className="hoja space-y-4 print:space-y-3">
      <header className="flex items-end justify-between gap-4 border-b-4 border-acento pb-2">
        <div>
          <div className="text-xs font-bold uppercase tracking-[0.2em] text-acento">Anexo {letra}</div>
          <h2 className="text-2xl font-extrabold">{nombre}</h2>
          <p className="text-sm text-neutral-500 first-letter:uppercase">{periodo} · contra el mismo período del año anterior</p>
        </div>
        <div className="flex h-16 w-32 shrink-0 items-center justify-center"><LogoHotel id={id} nombre={nombre} alto="h-12" className="max-w-full" /></div>
      </header>
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4 print:grid-cols-4">
        <Indicador t="Ocupación" v={pct(a.occ)} dif={b.dias ? variacionTexto(a.occ - b.occ, true) : null} bueno={a.occ >= b.occ} />
        <Indicador t="Tarifa promedio (ADR)" v={usd(a.adr)} dif={pctVar(a.adr, b.adr)} bueno={a.adr >= b.adr} />
        <Indicador t="RevPAR" v={usd(a.revpar)} dif={pctVar(a.revpar, b.revpar)} bueno={a.revpar >= b.revpar} />
        <Indicador t="Ingresos totales" v={usd(a.ingTot, true)} dif={pctVar(a.ingTot, b.ingTot)} bueno={a.ingTot >= b.ingTot} />
      </div>
      <Lectura c={mes} anio={anio} periodo={periodo} />
      <div className="tarjeta rounded-xl border border-neutral-200 bg-white p-3"><Grafico evo={evo} alto={190} /></div>
      <table className="w-full text-xs tabular-nums sm:text-sm print:text-[11px]">
        <thead className="border-b-2 border-marca text-right text-[10px] uppercase tracking-wide text-neutral-500">
          <tr><th className="py-1.5 text-left">Mes</th><th>Ocupación</th><th>ADR</th><th className="hidden sm:table-cell">RevPAR</th><th>Ingresos</th><th>vs año ant.</th></tr>
        </thead>
        <tbody>
          {evo.map((x) => (
            <tr key={x.mes} className="border-b border-neutral-100 text-right">
              <td className="py-1 text-left print:py-0.5">{mesCorto(x.mes)}</td><td>{pct(x.act.occ)}</td><td>{usd(x.act.adr)}</td>
              <td className="hidden sm:table-cell">{usd(x.act.revpar)}</td><td>{usd(x.act.ingTot, true)}</td><td><Var v={variacion(x.act.ingTot, x.ant.ingTot)} /></td>
            </tr>
          ))}
        </tbody>
      </table>
      {prox.some((x) => x.hay) && (
        <div>
          <h3 className="mb-1 text-sm font-bold">Próximos meses <span className="font-normal text-neutral-500">· reservas confirmadas a la fecha</span></h3>
          <table className="w-full text-xs tabular-nums sm:text-sm">
            <thead className="border-b-2 border-marca text-right text-[10px] uppercase tracking-wide text-neutral-500">
              <tr><th className="py-1.5 text-left">Mes</th><th>Ocupación</th><th>Noches</th><th>ADR</th><th>Año ant. (final)</th></tr>
            </thead>
            <tbody>
              {prox.filter((x) => x.hay).map((x) => (
                <tr key={x.mes} className="border-b border-neutral-100 text-right">
                  <td className="py-1 text-left capitalize">{mesLargo(x.mes)}</td><td>{pct(x.occ)}</td><td>{entero(x.ocup)}</td><td>{usd(x.adr)}</td>
                  <td className="text-neutral-500">{x.ant.dias ? `${pct(x.ant.occ)} · ${usd(x.ant.adr)}` : '—'}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </section>
  )
}

function pctVar(a: number, b: number) {
  const v = variacion(a, b)
  return v === null ? null : variacionTexto(v)
}

function Titulo({ n, titulo, sub }: { n: number; titulo: string; sub: string }) {
  return (
    <header className="border-b-4 border-acento pb-2">
      <div className="text-xs font-bold uppercase tracking-[0.2em] text-acento">{String(n).padStart(2, '0')}</div>
      <h2 className="text-2xl font-extrabold">{titulo}</h2>
      <p className="text-sm text-neutral-500">{sub}</p>
    </header>
  )
}

function Indicador({ t, v, dif, bueno }: { t: string; v: string; dif: string | null; bueno: boolean }) {
  return (
    <div className="tarjeta rounded-xl border border-neutral-200 bg-white p-4">
      <div className="text-[10px] font-semibold uppercase tracking-widest text-neutral-500">{t}</div>
      <div className="mt-1 text-2xl font-extrabold tabular-nums">{v}</div>
      <div className={`text-xs font-semibold ${dif === null ? 'text-neutral-400' : bueno ? 'text-emerald-700' : 'text-acento'}`}>{dif === null ? 'sin año anterior' : `${dif} vs año anterior`}</div>
    </div>
  )
}

function Var({ v, pts = false }: { v: number | null; pts?: boolean }) {
  if (v === null || !Number.isFinite(v)) return <span className="text-neutral-400">—</span>
  return <span className={v >= 0 ? 'text-emerald-700' : 'text-acento'}>{variacionTexto(v, pts)}</span>
}

/** Un párrafo con la lectura del período, para quien no mira las tablas. */
function Lectura({ c, anio, periodo }: { c: Comparado; anio: Comparado; periodo: string }) {
  if (!c.ant.dias) return null
  const dOcc = c.act.occ - c.ant.occ, vAdr = variacion(c.act.adr, c.ant.adr) ?? 0, vIng = variacion(c.act.ingTot, c.ant.ingTot) ?? 0
  const vIngA = variacion(anio.act.ingTot, anio.ant.ingTot)
  const sube = (x: number) => (x >= 0 ? 'subió' : 'bajó')
  const suben = (x: number) => (x >= 0 ? 'subieron' : 'bajaron')
  return (
    <p className="rounded-lg bg-neutral-50 p-3 text-sm leading-relaxed text-neutral-700">
      En {periodo} la ocupación fue de <b>{pct(c.act.occ)}</b> ({variacionTexto(dOcc, true)} contra el año anterior) y la tarifa promedio {sube(vAdr)} un <b>{pct(Math.abs(vAdr) * 100)}</b>,
      a {usd(c.act.adr)}. Los ingresos totales {suben(vIng)} un <b>{pct(Math.abs(vIng) * 100)}</b>, a {usd(c.act.ingTot, true)}
      {vIngA !== null && <>; en lo que va del año acumulan {usd(anio.act.ingTot, true)} ({variacionTexto(vIngA)})</>}.
    </p>
  )
}

function TablaHoteles({ titulo, filas, total }: { titulo: string; filas: { nombre: string; c: Comparado }[]; total: Comparado | null }) {
  const Fila = ({ nombre, c, fuerte }: { nombre: string; c: Comparado; fuerte?: boolean }) => {
    const a = c.act, b = c.ant
    return (
      <tr className={`border-b border-neutral-100 text-right align-top ${fuerte ? 'font-semibold' : ''}`}>
        <td className="py-1.5 text-left">{nombre}</td>
        <Celda v={pct(a.occ)} d={b.dias ? a.occ - b.occ : null} pts />
        <Celda v={usd(a.adr)} d={variacion(a.adr, b.adr)} />
        <Celda v={usd(a.revpar)} d={variacion(a.revpar, b.revpar)} clase="hidden sm:table-cell" />
        <Celda v={usd(a.ingHab, true)} d={variacion(a.ingHab, b.ingHab)} clase="hidden sm:table-cell" />
        <Celda v={usd(a.ingTot, true)} d={variacion(a.ingTot, b.ingTot)} />
      </tr>
    )
  }
  return (
    <div>
      <h3 className="mb-1 text-sm font-bold first-letter:uppercase">{titulo}</h3>
      <table className="w-full text-xs tabular-nums sm:text-sm">
        <thead className="border-b-2 border-marca text-right text-[10px] uppercase tracking-wide text-neutral-500">
          <tr><th className="py-1.5 text-left">Hotel</th><th>Ocupación</th><th>ADR</th><th className="hidden sm:table-cell">RevPAR</th><th className="hidden sm:table-cell">Ing. habitaciones</th><th>Ing. totales</th></tr>
        </thead>
        <tbody>
          {filas.map((f) => <Fila key={f.nombre} nombre={f.nombre} c={f.c} />)}
          {total && <Fila nombre="Total" c={total} fuerte />}
        </tbody>
      </table>
    </div>
  )
}

function Celda({ v, d, pts = false, clase = '' }: { v: string; d: number | null; pts?: boolean; clase?: string }) {
  return <td className={`py-1.5 pl-2 ${clase}`}>{v}<div className="text-[10px] font-normal"><Var v={d} pts={pts} /></div></td>
}

/** Ocupación (barras: año actual en negro, año anterior en gris) y ADR (línea roja), en SVG para que se imprima nítido. */
function Grafico({ evo, alto = 260 }: { evo: { mes: string; act: Agregado; ant: Agregado }[]; alto?: number }) {
  const W = 720, H = alto, izq = 36, der = 56, arriba = 14, abajo = 30
  const ancho = (W - izq - der) / Math.max(1, evo.length)
  const y = (occ: number) => arriba + (H - arriba - abajo) * (1 - Math.min(100, occ) / 100)
  const maxAdr = Math.max(1, ...evo.map((x) => Math.max(x.act.adr, x.ant.adr))) * 1.15
  const yA = (adr: number) => arriba + (H - arriba - abajo) * (1 - adr / maxAdr)
  const linea = evo.map((x, i) => `${i ? 'L' : 'M'}${izq + ancho * i + ancho / 2},${yA(x.act.adr)}`).join(' ')
  return (
    <svg viewBox={`0 0 ${W} ${H + 18}`} className="h-auto w-full" role="img" aria-label="Ocupación y ADR por mes">
      {[0, 25, 50, 75, 100].map((t) => (
        <g key={t}>
          <line x1={izq} x2={W - der} y1={y(t)} y2={y(t)} stroke="#ececec" />
          <text x={izq - 6} y={y(t) + 3} fontSize="10" textAnchor="end" fill="#737373">{t}%</text>
          <text x={W - der + 6} y={yA((maxAdr * t) / 100) + 3} fontSize="10" fill="#b5121b">US$ {Math.round((maxAdr * t) / 100)}</text>
        </g>
      ))}
      {evo.map((x, i) => {
        const x0 = izq + ancho * i
        return (
          <g key={x.mes}>
            {x.ant.dias > 0 && <rect x={x0 + ancho * 0.12} y={y(x.ant.occ)} width={ancho * 0.34} height={y(0) - y(x.ant.occ)} fill="#d4d4d4" rx="2" />}
            <rect x={x0 + ancho * 0.5} y={y(x.act.occ)} width={ancho * 0.38} height={y(0) - y(x.act.occ)} fill="#1c1c1c" rx="2" />
            <text x={x0 + ancho / 2} y={H - abajo + 14} fontSize="10" textAnchor="middle" fill="#525252">{mesCorto(x.mes)}</text>
          </g>
        )
      })}
      <path d={linea} fill="none" stroke="#b5121b" strokeWidth="2.5" />
      {evo.map((x, i) => <circle key={x.mes} cx={izq + ancho * i + ancho / 2} cy={yA(x.act.adr)} r="3" fill="#b5121b" />)}
      <g fontSize="11" fill="#404040">
        <rect x={izq} y={H + 4} width="10" height="10" fill="#1c1c1c" /><text x={izq + 14} y={H + 13}>Ocupación</text>
        <rect x={izq + 90} y={H + 4} width="10" height="10" fill="#d4d4d4" /><text x={izq + 104} y={H + 13}>Ocupación año anterior</text>
        <line x1={izq + 250} x2={izq + 266} y1={H + 9} y2={H + 9} stroke="#b5121b" strokeWidth="2.5" /><text x={izq + 272} y={H + 13}>Tarifa promedio (ADR)</text>
      </g>
    </svg>
  )
}
