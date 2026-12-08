-- Prazo semanal do PDS por startup (st_cfg.pdsDia: 0 = domingo, 1 = segunda … 6 = sábado).
-- Forja e MONZAI até quinta (4), Cognify até sexta (5). Idempotente. Mudar depois em Definições.
update public.docs set data = jsonb_set(data, '{pdsDia}', '4'::jsonb) where col = 'st_cfg' and data->>'marca' in ('Forja', 'MONZAI');
update public.docs set data = jsonb_set(data, '{pdsDia}', '5'::jsonb) where col = 'st_cfg' and data->>'marca' = 'Cognify';
select data->>'marca' as startup, data->>'pdsDia' as pds_dia from public.docs where col = 'st_cfg' order by 1;
