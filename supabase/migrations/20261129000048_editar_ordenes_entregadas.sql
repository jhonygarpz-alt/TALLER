-- Permiso ordenes.editar_entregada (Dirección lo tiene por rol): captura en órdenes entregadas sin reabrirlas.
-- Se ajustaron fn_actividad_guard, fn_presupuesto_guard y fn_ordenes_guard: la condición "etapa entregado"
-- ahora excluye a quien tenga public.puede('ordenes.editar_entregada'). Canceladas siguen cerradas;
-- etapa, fechas de cierre y tipo siguen protegidos. Aplicado vía MCP (migración editar_ordenes_entregadas).
-- Permiso agregado al catálogo y otorgado a asesor, administracion y supervisor (direccion lo tiene por rol).
insert into public.permisos(clave, modulo, descripcion)
select 'ordenes.editar_entregada', modulo, 'Capturar y editar información en órdenes ya entregadas (sin reabrirlas)' from public.permisos where clave='ordenes.gestionar'
on conflict (clave) do nothing;
insert into public.rol_permisos(rol, permiso) values ('asesor','ordenes.editar_entregada'),('administracion','ordenes.editar_entregada'),('supervisor','ordenes.editar_entregada') on conflict do nothing;
