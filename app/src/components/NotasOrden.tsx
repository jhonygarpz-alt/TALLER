import { useCallback, useEffect, useState, type FormEvent } from 'react'
import { MessageSquareText, Send, Trash2 } from 'lucide-react'
import { supabase } from '../lib/supabase'
import { useAuth } from '../lib/auth'
import { errorTexto, fechaHora } from '../lib/format'
import { Card, ErrorMsg } from './ui'

interface Nota { id: number; texto: string; autor_id: string; created_at: string; perfiles: { nombre: string } | null }

/** Notas y observaciones libres de la orden: quién la escribió y cuándo, la más reciente arriba */
export default function NotasOrden({ ordenId, cerrada }: { ordenId: number; cerrada?: boolean }) {
  const { perfil, puede } = useAuth()
  const [notas, setNotas] = useState<Nota[] | null>(null)
  const [texto, setTexto] = useState('')
  const [error, setError] = useState<string | null>(null)
  const [guardando, setGuardando] = useState(false)
  const puedeEscribir = !cerrada && (puede('ordenes.gestionar') || puede('presupuestos.gestionar') || puede('actividades.asignar'))

  const cargar = useCallback(() => {
    supabase.from('orden_notas').select('id,texto,autor_id,created_at,perfiles(nombre)').eq('orden_id', ordenId).order('created_at', { ascending: false })
      .then(({ data, error }) => { if (error) setError(errorTexto(error)); setNotas((data ?? []) as unknown as Nota[]) })
  }, [ordenId])
  useEffect(() => { cargar() }, [cargar])

  async function agregar(e: FormEvent) {
    e.preventDefault(); if (!texto.trim()) return
    setGuardando(true); setError(null)
    const { error } = await supabase.from('orden_notas').insert({ orden_id: ordenId, texto: texto.trim() })
    setGuardando(false)
    if (error) return setError(errorTexto(error))
    setTexto(''); cargar()
  }
  async function borrar(n: Nota) {
    if (!confirm('¿Borrar esta nota?')) return
    const { error } = await supabase.from('orden_notas').delete().eq('id', n.id)
    if (error) return setError(errorTexto(error))
    cargar()
  }

  return (
    <Card title={<span className="flex items-center gap-2"><MessageSquareText className="h-5 w-5 text-brand-600" /> Notas y observaciones{notas?.length ? <span className="text-sm font-normal text-slate-400">({notas.length})</span> : null}</span>}>
      <ErrorMsg error={error} />
      {puedeEscribir && (
        <form onSubmit={agregar} className="mb-3 flex flex-col gap-2 sm:flex-row sm:items-end">
          <textarea className="input min-h-[70px] flex-1" maxLength={2000} value={texto} onChange={e => setTexto(e.target.value)}
            placeholder="Escribe un comentario u observación de este vehículo…" />
          <button className="btn btn-primary" disabled={guardando || !texto.trim()}><Send className="h-4 w-4" /> {guardando ? 'Guardando…' : 'Agregar nota'}</button>
        </form>
      )}
      {notas === null ? <div className="esqueleto h-16" /> : notas.length === 0 ? (
        <p className="rounded-lg border border-dashed border-slate-200 px-3 py-2 text-sm text-slate-400">Sin notas todavía.</p>
      ) : (
        <ul className="space-y-2">
          {notas.map(n => (
            <li key={n.id} className="rounded-xl bg-slate-50 px-3 py-2 ring-1 ring-slate-200">
              <div className="flex items-start gap-2">
                <p className="flex-1 text-sm whitespace-pre-wrap text-slate-800">{n.texto}</p>
                {(n.autor_id === perfil?.id || puede('excepciones.autorizar')) && (
                  <button className="rounded p-1 text-slate-400 hover:bg-red-50 hover:text-red-600" title="Borrar nota" aria-label="Borrar nota" onClick={() => borrar(n)}><Trash2 className="h-4 w-4" /></button>
                )}
              </div>
              <div className="mt-1 text-[11px] text-slate-500">{n.perfiles?.nombre ?? 'Usuario'} · {fechaHora(n.created_at)}</div>
            </li>
          ))}
        </ul>
      )}
    </Card>
  )
}
