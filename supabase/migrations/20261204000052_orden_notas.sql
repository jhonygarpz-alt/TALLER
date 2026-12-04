-- Tabla orden_notas: notas y observaciones libres por orden (texto, autor, fecha). RLS: lectura usuarios activos;
-- alta con ordenes.gestionar / presupuestos.gestionar / actividades.asignar (autor = usuario); baja el autor o
-- excepciones.autorizar. Auditada con fn_auditar. Aplicado vía MCP (migración orden_notas).
create table if not exists public.orden_notas (
  id bigint generated always as identity primary key,
  orden_id bigint not null references public.ordenes(id) on delete cascade,
  texto text not null check (length(trim(texto)) between 1 and 2000),
  autor_id uuid not null default auth.uid() references public.perfiles(id),
  created_at timestamptz not null default now()
);
