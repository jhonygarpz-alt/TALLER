import { useEffect, useState, type FormEvent } from 'react'
import { supabase } from '../../lib/supabase'
import { errorTexto } from '../../lib/format'
import type { VOrden } from '../../lib/tipos'
import { ErrorMsg, Field, Modal } from '../../components/ui'

/** ISO (UTC) → valor de <input type="datetime-local"> en hora local */
const aLocal = (iso: string | null | undefined) => { if (!iso) return ''; const d = new Date(iso); return new Date(d.getTime() - d.getTimezoneOffset() * 60000).toISOString().slice(0, 16) }
const aISO = (v: string) => (v ? new Date(v).toISOString() : null)

interface Pres { id: number; numero: number; particular: boolean; es_ampliacion: boolean; fecha_autorizacion: string | null }

/**
 * Corrección de fechas de la orden (para cuadrar con la bitácora): ingreso, compromiso, terminación,
 * entrega y autorización de presupuestos. Solo Dirección; pide motivo y queda en Auditoría.
 */
export default function CorregirFechas({ o, onClose, onGuardado }: { o: VOrden & { fecha_terminacion?: string | null }; onClose: () => void; onGuardado: () => void }) {
  const [f, setF] = useState({ ingreso: aLocal(o.fecha_ingreso), compromiso: o.fecha_compromiso ?? '', terminacion: aLocal(o.fecha_terminacion), entrega: aLocal(o.fecha_entrega), motivo: 'Actualización con la bitácora' })
  const [pres, setPres] = useState<Pres[]>([])
  const [aut, setAut] = useState<Record<number, string>>({})
  const [error, setError] = useState<string | null>(null)
  const [guardando, setGuardando] = useState(false)
  const entregada = o.etapa === 'entregado'
  const max = aLocal(new Date().toISOString())

  useEffect(() => {
    supabase.from('presupuestos').select('id,numero,particular,es_ampliacion,fecha_autorizacion').eq('orden_id', o.id).eq('estado', 'autorizado').order('numero').then(({ data }) => {
      const ps = (data ?? []) as Pres[]
      setPres(ps); setAut(Object.fromEntries(ps.map(p => [p.id, aLocal(p.fecha_autorizacion)])))
    })
  }, [o.id])

  const set = (k: keyof typeof f) => (e: { target: { value: string } }) => setF(p => ({ ...p, [k]: e.target.value }))

  async function guardar(e: FormEvent) {
    e.preventDefault(); setError(null)
    if (!f.motivo.trim()) return setError('Indica el motivo de la corrección')
    setGuardando(true)
    const { error } = await supabase.rpc('orden_corregir_fechas', {
      p_orden: o.id, p_ingreso: aISO(f.ingreso), p_compromiso: f.compromiso || null, p_terminacion: aISO(f.terminacion),
      p_entrega: entregada ? aISO(f.entrega) : null, p_autorizaciones: pres.map(p => ({ id: p.id, fecha: aISO(aut[p.id] ?? '') })), p_motivo: f.motivo,
    })
    setGuardando(false)
    if (error) return setError(errorTexto(error))
    onGuardado()
  }

  return (
    <Modal title={`Corregir fechas · ${o.folio}`} onClose={onClose}>
      <form onSubmit={guardar} className="space-y-4">
        <p className="rounded-xl bg-amber-50 px-3 py-2 text-sm text-amber-800 ring-1 ring-amber-200">Usa esto para dejar las fechas reales de la bitácora. Cambia los KPIs del mes en que cae cada fecha y queda registrado en Auditoría.</p>
        <ErrorMsg error={error} />
        <div className="grid gap-3 sm:grid-cols-2">
          <Field label="Ingreso al taller *"><input className="input" type="datetime-local" required max={max} value={f.ingreso} onChange={set('ingreso')} /></Field>
          <Field label="Fecha compromiso"><input className="input" type="date" value={f.compromiso} onChange={set('compromiso')} /></Field>
          <Field label="Terminación (listo para entrega)" hint="Déjala vacía si no aplica."><input className="input" type="datetime-local" max={max} value={f.terminacion} onChange={set('terminacion')} /></Field>
          {entregada
            ? <Field label="Entrega al cliente *"><input className="input" type="datetime-local" required max={max} value={f.entrega} onChange={set('entrega')} /></Field>
            : <Field label="Entrega al cliente" hint="Se registra al entregar el vehículo."><input className="input" disabled value="Aún no entregada" /></Field>}
        </div>
        {pres.length > 0 && (
          <div>
            <div className="mb-1 text-xs font-bold tracking-wide text-slate-500 uppercase">Autorización de presupuestos</div>
            <div className="grid gap-3 sm:grid-cols-2">
              {pres.map(p => (
                <Field key={p.id} label={`${p.particular ? 'Particular' : p.es_ampliacion ? 'Ampliación' : 'Presupuesto'} #${p.numero}`}>
                  <input className="input" type="datetime-local" max={max} value={aut[p.id] ?? ''} onChange={e => setAut(a => ({ ...a, [p.id]: e.target.value }))} />
                </Field>
              ))}
            </div>
          </div>
        )}
        <Field label="Motivo *"><input className="input" required value={f.motivo} onChange={set('motivo')} /></Field>
        <div className="flex justify-end gap-2 border-t pt-3">
          <button type="button" className="btn btn-secondary" onClick={onClose}>Cancelar</button>
          <button className="btn btn-primary" disabled={guardando}>{guardando ? 'Guardando…' : 'Guardar fechas'}</button>
        </div>
      </form>
    </Modal>
  )
}
