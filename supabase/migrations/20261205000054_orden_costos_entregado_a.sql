-- Operario que recibe una refacción registrada como gasto directo (apartado «Refacciones entregadas al operario»)
alter table public.orden_costos add column if not exists tecnico_id bigint references public.tecnicos(id);
create index if not exists orden_costos_tecnico_idx on public.orden_costos(tecnico_id);
comment on column public.orden_costos.tecnico_id is 'Operario que recibió la refacción (opcional)';
