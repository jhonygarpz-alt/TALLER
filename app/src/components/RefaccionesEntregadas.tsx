import { useCallback, useEffect, useState, type FormEvent } from 'react'
import { Plus } from 'lucide-react'
import { supabase } from '../lib/supabase'
import { useAuth } from '../lib/auth'
import { errorTexto, fecha, hoyISO, money2 } from '../lib/format'
import { Empty, ErrorMsg, Field } from './ui'

interface Fila { id: number; concepto: string; proveedor: string | null; monto: number; fecha: string; tecnico_id: number | null; tecnicos?: { nombre: string } | null }
interface Tec { id: number; nombre: string; area: string | null }

/**
 * Refacciones entregadas al operario: se guardan como gasto directo de tipo «refacción» de la orden,
 * por lo que suman en el renglón Refacciones del desglose de costos (sin cambiar ningún cálculo).
 */
export default function RefaccionesEntregadas({ ordenId, cerrada, onCambio }: { ordenId: number; cerrada: boolean; onCambio: () => void }) {
  const { puede } = useAuth()
  const gestionar = puede('finanzas.gestionar')
  const [filas, setFilas] = useState<Fila[] | null>(null)
  const [tecs, setTecs] = useState<Tec[]>([])
  const [sugerido, setSugerido] = useState<string>('')
  const [f, setF] = useState({ concepto: '', monto: '', tecnico_id: '', proveedor: '', fecha: hoyISO() })
  const [error, setError] = useState<string | null>(null)
  const [guardando, setGuardando] = useState(false)

  const cargar = useCallback(async () => {
    const [c, t, a] = await Promise.all([
      supabase.from('orden_costos').select('id,concepto,proveedor,monto,fecha,tecnico_id,tecnicos(nombre)').eq('orden_id', ordenId).eq('tipo', 'refaccion').order('fecha').order('id'),
      supabase.from('tecnicos').select('id,nombre,area').eq('activo', true).order('nombre'),
      supabase.from('actividades').select('tecnico_id,area,estado').eq('orden_id', ordenId).not('tecnico_id', 'is', null).neq('estado', 'cancelada'),
    ])
    setFilas((c.data ?? []) as unknown as Fila[])
    setTecs((t.data ?? []) as Tec[])
    // Sugerencia: el hojalatero (o armador) asignado a esta orden
    const act = (a.data ?? []) as { tecnico_id: number; area: string | null }[]
    const h = act.find(x => x.area === 'hojalateria') ?? act.find(x => x.area === 'armado')
    const sug = h ? String(h.tecnico_id) : ''
    setSugerido(sug)
    setF(p => p.tecnico_id ? p : { ...p, tecnico_id: sug })
  }, [ordenId])
  useEffect(() => { cargar() }, [cargar])

  async function agregar(e: FormEvent) {
    e.preventDefault()
    const monto = Number(f.monto)
    if (!(monto > 0)) return setError('Captura el precio de la pieza')
    setGuardando(true)
    const { error } = await supabase.from('orden_costos').insert({
      orden_id: ordenId, tipo: 'refaccion', concepto: f.concepto.trim(), monto, fecha: f.fecha,
      proveedor: f.proveedor.trim() || null, tecnico_id: f.tecnico_id ? Number(f.tecnico_id) : null,
    })
    setGuardando(false)
    if (error) return setError(errorTexto(error))
    setError(null); setF({ concepto: '', monto: '', tecnico_id: sugerido, proveedor: '', fecha: hoyISO() }); cargar(); onCambio()
  }
  async function borrar(x: Fila) {
    if (!confirm(`¿Eliminar ${x.concepto} por ${money2(x.monto)}? Quedará registrado en auditoría.`)) return
    const { error } = await supabase.from('orden_costos').delete().eq('id', x.id)
    setError(error ? errorTexto(error) : null); cargar(); onCambio()
  }

  if (!filas) return <div className="esqueleto h-24" />
  const total = filas.reduce((t, x) => t + Number(x.monto), 0)
  const hoja = tecs.filter(t => t.area === 'hojalateria' || t.area === 'armado'), otros = tecs.filter(t => t.area !== 'hojalateria' && t.area !== 'armado')
  return (
    <div>
      <ErrorMsg error={error} />
      {filas.length === 0 ? <Empty>Sin refacciones entregadas registradas</Empty> : (
        <div className="overflow-x-auto"><table className="tbl">
          <thead><tr><th>Fecha</th><th>Pieza</th><th>Entregada a</th><th>Proveedor</th><th className="text-right">Precio (sin IVA)</th></tr></thead>
          <tbody>{filas.map(x => (
            <tr key={x.id}>
              <td className="text-xs">{fecha(x.fecha)}</td><td className="font-medium">{x.concepto}</td>
              <td>{x.tecnicos?.nombre ?? '—'}</td><td className="text-xs">{x.proveedor ?? '—'}</td>
              <td className="text-right font-semibold">{money2(x.monto)}{gestionar && !cerrada && <button className="ml-2 text-xs font-normal text-red-600 hover:underline" onClick={() => borrar(x)}>Eliminar</button>}</td>
            </tr>))}</tbody>
          <tfoot><tr><td colSpan={4} className="text-right font-semibold">Total refacciones entregadas</td><td className="text-right font-bold">{money2(total)}</td></tr></tfoot>
        </table></div>
      )}
      {!cerrada && gestionar && (
        <form onSubmit={agregar} className="mt-3 grid gap-2 rounded-xl bg-slate-50 p-3 sm:grid-cols-[1fr_14rem_9rem_1fr_9rem_auto]">
          <Field label="Pieza *"><input className="input" required value={f.concepto} onChange={e => setF({ ...f, concepto: e.target.value })} placeholder="Ej. Calavera derecha" /></Field>
          <Field label="Entregada a (hojalatero)">
            <select className="input" value={f.tecnico_id} onChange={e => setF({ ...f, tecnico_id: e.target.value })}>
              <option value="">Sin indicar</option>
              {hoja.length > 0 && <optgroup label="Hojalatería / armado">{hoja.map(t => <option key={t.id} value={t.id}>{t.nombre}{String(t.id) === sugerido ? ' (asignado)' : ''}</option>)}</optgroup>}
              {otros.length > 0 && <optgroup label="Otros operarios">{otros.map(t => <option key={t.id} value={t.id}>{t.nombre}{String(t.id) === sugerido ? ' (asignado)' : ''}</option>)}</optgroup>}
            </select>
          </Field>
          <Field label="Precio sin IVA *"><input className="input" type="number" step="0.01" min="0.01" required value={f.monto} onChange={e => setF({ ...f, monto: e.target.value })} /></Field>
          <Field label="Proveedor"><input className="input" value={f.proveedor} onChange={e => setF({ ...f, proveedor: e.target.value })} /></Field>
          <Field label="Fecha"><input className="input" type="date" max={hoyISO()} value={f.fecha} onChange={e => setF({ ...f, fecha: e.target.value })} /></Field>
          <button className="btn btn-primary self-end" disabled={guardando}><Plus className="h-4 w-4" /> Registrar</button>
        </form>
      )}
      <p className="mt-2 text-xs text-slate-400">Se suman en Costos y destajos → Refacciones. No registres aquí piezas que ya salieron de almacén o de una compra ligada a la orden, porque se contarían dos veces.</p>
    </div>
  )
}
