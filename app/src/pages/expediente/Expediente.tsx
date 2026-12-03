import { useCallback, useEffect, useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import { AlertTriangle, CalendarClock, Camera, ClipboardList, DollarSign, FileText, Package, Pencil, Printer, Trash2, Truck, Wrench, Smartphone } from 'lucide-react'
import { useAuth } from '../../lib/auth'
import EliminarOrden from './EliminarOrden'
import EditarOrden from './EditarOrden'
import CorregirFechas from './CorregirFechas'
import VincularAsignacion from './VincularAsignacion'
import { ligaInvitacion } from '../../lib/invitacion'
import { supabase } from '../../lib/supabase'
import { useAlertas } from '../../lib/alertas'
import { fecha } from '../../lib/format'
import type { VOrden } from '../../lib/tipos'
import { Badge, Tabs, useTab } from '../../components/ui'
import { Miniatura } from '../../components/Fotos'
import { EtapaBadge } from '../Inicio'
import General from './General'
import Relacion from './Relacion'
import Diagnostico from './Diagnostico'
import Presupuesto from './Presupuesto'
import Trabajos from './Trabajos'
import Materiales from './Materiales'
import Costos from './Costos'
import Entrega from './Entrega'

export interface TabProps { o: VOrden; recargar: () => void }

export default function Expediente() {
  const id = Number(useParams().id)
  const tab = useTab('general')
  const al = useAlertas()
  const [o, setO] = useState<VOrden | null>(null)
  const [noExiste, setNoExiste] = useState(false)
  const [eliminar, setEliminar] = useState(false)
  const [editar, setEditar] = useState(false)
  const [fechas, setFechas] = useState(false)
  const { puede } = useAuth()

  const recargar = useCallback(async () => {
    const { data } = await supabase.from('v_ordenes').select('*').eq('id', id).maybeSingle()
    if (!data) setNoExiste(true)
    setO(data as VOrden)
    al.recargar()
  }, [id]) // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => { recargar() }, [recargar])

  if (noExiste) return <div className="text-slate-500">La orden no existe o no tienes acceso.</div>
  if (!o) return <div className="text-slate-400">Cargando expediente…</div>
  const props = { o, recargar }

  return (
    <div>
      <div className="no-print"><Link to="/ordenes" className="text-sm font-medium text-brand-700 hover:underline">← Órdenes de trabajo</Link></div>
      <div className="card mt-2 mb-5 flex flex-col gap-4 md:flex-row md:items-center">
        <Miniatura auto={o} path={o.foto_portada} className="h-24 w-full md:w-36" />
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-2">
            <h1 className="text-2xl font-extrabold">{o.folio}</h1>
            <EtapaBadge o={o} />
            <Badge cls={o.tipo === 'aseguradora' ? 'bg-brand-600 text-white' : 'bg-violet-600 text-white'}>{o.aseguradora_nombre ?? 'Particular'}</Badge>
            <Relacion o={o} recargar={recargar} />
            {o.detenido_material && <Badge cls="bg-orange-100 text-orange-700"><AlertTriangle className="h-3 w-3" /> Detenido por material</Badge>}
          </div>
          <div className="mt-1 text-lg font-semibold text-slate-800">{o.marca} {o.modelo} {o.anio} <span className="font-mono text-base text-slate-500">{o.placas}</span></div>
          <div className="text-sm text-slate-500">{o.cliente_nombre}{o.os_bitacora && ` · OS ${o.os_bitacora}`}{o.siniestro && ` · Siniestro ${o.siniestro}`}{o.cliente_telefono && ` · ${o.cliente_telefono}`}</div>
        </div>
        <div className="grid grid-cols-3 gap-3 text-center md:w-80">
          <div className="rounded-xl bg-slate-50 p-2"><div className="text-[11px] text-slate-500">Ingreso</div><div className="text-sm font-bold">{fecha(o.fecha_ingreso)}</div></div>
          <div className={`rounded-xl p-2 ${o.retrasado ? 'bg-red-50' : 'bg-slate-50'}`}><div className="text-[11px] text-slate-500">Compromiso</div><div className={`text-sm font-bold ${o.retrasado ? 'text-red-600' : ''}`}>{fecha(o.fecha_compromiso)}</div></div>
          <div className="rounded-xl bg-slate-50 p-2"><div className="text-[11px] text-slate-500">Días</div><div className="text-sm font-bold">{o.dias_en_taller}</div></div>
        </div>
        <div className="no-print flex gap-2 self-start md:flex-col">
          {puede('ordenes.gestionar') && o.etapa !== 'cancelado' && (o.etapa !== 'entregado' || puede('ordenes.editar_entregada')) && <button className="btn btn-primary btn-sm" onClick={() => setEditar(true)} title="Editar orden"><Pencil className="h-4 w-4" /> Editar</button>}
          {puede('ordenes.editar_entregada') && o.etapa !== 'cancelado' && <button className="btn btn-secondary btn-sm" onClick={() => setFechas(true)} title="Corregir fechas de ingreso, entrega y autorización"><CalendarClock className="h-4 w-4" /> Fechas</button>}
          <button className="btn btn-secondary btn-sm" onClick={() => window.print()} title="Imprimir o guardar como PDF"><Printer className="h-4 w-4" /> Imprimir</button>
          {ligaInvitacion(o) && o.etapa !== 'cancelado' && <a className="btn btn-secondary btn-sm" href={ligaInvitacion(o)!} target="_blank" rel="noreferrer" data-ayuda="Envía al cliente por WhatsApp la liga de la app «Mi Auto» para seguir su reparación, recibir aviso cuando esté listo y contestar la encuesta."><Smartphone className="h-4 w-4" /> Invitar al cliente</a>}
          {puede('excepciones.autorizar') && <button className="btn btn-sm border border-red-200 bg-white text-red-600 hover:bg-red-50" onClick={() => setEliminar(true)} title="Eliminar orden"><Trash2 className="h-4 w-4" /> Eliminar</button>}
        </div>
      </div>

      <VincularAsignacion o={o} recargar={recargar} />
      {o.etapa === 'entregado' && puede('ordenes.editar_entregada') && (
        <div className="no-print mb-4 rounded-xl bg-amber-50 px-4 py-2.5 text-sm text-amber-800 ring-1 ring-amber-200">Orden ya entregada: puedes seguir capturando diagnóstico, presupuesto, trabajos, materiales y costos. La fecha de entrega no cambia y todo queda en auditoría.</div>
      )}
      <Tabs tabs={[
        { id: 'general', label: 'Información general', icon: ClipboardList },
        { id: 'diagnostico', label: 'Diagnóstico y fotos', icon: Camera },
        { id: 'presupuesto', label: 'Presupuesto y autorizaciones', icon: FileText },
        { id: 'trabajos', label: 'Trabajos y avance', icon: Wrench, count: Number(o.actividades_pendientes) || undefined },
        { id: 'materiales', label: 'Materiales y compras', icon: Package },
        { id: 'costos', label: 'Costos y destajos', icon: DollarSign },
        { id: 'entrega', label: 'Entrega y cierre', icon: Truck },
      ]} />
      {tab === 'general' && <General {...props} />}
      {tab === 'diagnostico' && <Diagnostico {...props} />}
      {tab === 'presupuesto' && <Presupuesto {...props} />}
      {tab === 'trabajos' && <Trabajos {...props} />}
      {tab === 'materiales' && <Materiales {...props} />}
      {tab === 'costos' && <Costos {...props} />}
      {tab === 'entrega' && <Entrega {...props} />}
      {eliminar && <EliminarOrden o={o} onClose={() => setEliminar(false)} />}
      {fechas && <CorregirFechas o={o} onClose={() => setFechas(false)} onGuardado={() => { setFechas(false); recargar() }} />}
      {editar && <EditarOrden o={o} onClose={() => setEditar(false)} onGuardado={() => { setEditar(false); recargar() }} />}
    </div>
  )
}
