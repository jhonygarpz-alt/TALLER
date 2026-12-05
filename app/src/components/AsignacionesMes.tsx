import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { ClipboardList } from 'lucide-react'
import { supabase } from '../lib/supabase'
import { Card } from './ui'

interface Fila { mes: string; total: number; ingresaron: number; seguimiento: number; canceladas: number }
const MESES = ['Ene', 'Feb', 'Mar', 'Abr', 'May', 'Jun', 'Jul', 'Ago', 'Sep', 'Oct', 'Nov', 'Dic']

/** Asignaciones recibidas por mes (por fecha de asignación) y cuántas de ellas ya ingresaron al taller (tienen orden). */
export default function AsignacionesMes({ meses = 6 }: { meses?: number }) {
  const [filas, setFilas] = useState<Fila[] | null>(null)
  useEffect(() => {
    const d = new Date(); d.setDate(1); d.setMonth(d.getMonth() - (meses - 1))
    const desde = d.toLocaleDateString('en-CA')
    supabase.from('asignaciones').select('id,fecha_asignacion,estatus,ordenes!ordenes_asignacion_id_fkey(id)').gte('fecha_asignacion', desde).range(0, 9999)
      .then(({ data, error }) => {
        if (error) { setFilas([]); return }
        const mapa = new Map<string, Fila>()
        for (let i = 0; i < meses; i++) { const m = new Date(d); m.setMonth(d.getMonth() + i); const k = m.toLocaleDateString('en-CA').slice(0, 7); mapa.set(k, { mes: k, total: 0, ingresaron: 0, seguimiento: 0, canceladas: 0 }) }
        for (const a of (data ?? []) as unknown as { fecha_asignacion: string; estatus: string; ordenes: { id: number }[] | null }[]) {
          const f = mapa.get(a.fecha_asignacion.slice(0, 7)); if (!f) continue
          f.total++
          if ((a.ordenes?.length ?? 0) > 0 || a.estatus === 'ingresado') f.ingresaron++
          else if (a.estatus === 'cancelada') f.canceladas++
          else f.seguimiento++
        }
        setFilas([...mapa.values()].reverse())
      })
  }, [meses])

  if (filas && filas.length === 0) return null
  const etiqueta = (k: string) => `${MESES[Number(k.slice(5, 7)) - 1]} ${k.slice(0, 4)}`
  return (
    <Card title={<span className="flex items-center gap-2"><ClipboardList className="h-4 w-4 text-brand-600" /> Asignaciones por mes vs vehículos ingresados</span>}
      action={<Link to="/ordenes?tab=asignaciones" className="text-xs font-semibold text-brand-700 hover:underline">Ver asignaciones</Link>}>
      {!filas ? <div className="esqueleto h-32" /> : (
        <div className="overflow-x-auto"><table className="tbl">
          <thead><tr><th>Mes</th><th className="text-right">Asignaciones</th><th className="text-right">Ingresaron</th><th className="w-1/3">% de ingreso</th><th className="text-right">En seguimiento</th><th className="text-right">Canceladas</th></tr></thead>
          <tbody>{filas.map(f => {
            const pct = f.total ? Math.round((f.ingresaron / f.total) * 100) : 0
            return (
              <tr key={f.mes}>
                <td className="font-semibold">{etiqueta(f.mes)}</td>
                <td className="text-right font-bold">{f.total}</td>
                <td className="text-right font-bold text-green-700">{f.ingresaron}</td>
                <td><div className="flex items-center gap-2"><div className="h-2 flex-1 overflow-hidden rounded-full bg-slate-100"><div className="h-full rounded-full bg-brand-500" style={{ width: `${pct}%` }} /></div><span className="w-10 text-right text-xs font-semibold">{f.total ? `${pct}%` : '—'}</span></div></td>
                <td className="text-right text-amber-700">{f.seguimiento}</td>
                <td className="text-right text-slate-500">{f.canceladas}</td>
              </tr>)
          })}</tbody>
        </table></div>
      )}
      <p className="mt-2 text-[11px] text-slate-400">Cada asignación se cuenta en el mes de su fecha de asignación. «Ingresaron»: ya tienen orden de trabajo. «En seguimiento»: sin contactar, contactadas o con cita.</p>
    </Card>
  )
}
