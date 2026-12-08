-- 004 · Módulos da área das startups: definições, orçamento, comercial e avaliações.
-- Depende de 003 (inov_na_startup). Idempotente.
-- st_def, st_orc, st_com: a equipa lê e escreve os da sua startup.
-- st_eval: a equipa só lê (as avaliações são escritas pelo coordenador).

drop policy if exists st_mod_sel on public.docs;
drop policy if exists st_mod_ins on public.docs;
drop policy if exists st_mod_upd on public.docs;
drop policy if exists st_mod_del on public.docs;
drop policy if exists st_eval_sel on public.docs;

create policy st_mod_sel on public.docs for select to authenticated
  using (col = any (array['st_def','st_orc','st_com']) and public.inov_na_startup(data->>'startupId'));
create policy st_mod_ins on public.docs for insert to authenticated
  with check (col = any (array['st_def','st_orc','st_com']) and public.inov_na_startup(data->>'startupId'));
create policy st_mod_upd on public.docs for update to authenticated
  using (col = any (array['st_def','st_orc','st_com']) and public.inov_na_startup(data->>'startupId'))
  with check (col = any (array['st_def','st_orc','st_com']) and public.inov_na_startup(data->>'startupId'));
create policy st_mod_del on public.docs for delete to authenticated
  using (col = any (array['st_def','st_orc','st_com']) and public.inov_na_startup(data->>'startupId'));

create policy st_eval_sel on public.docs for select to authenticated
  using (col = 'st_eval' and public.inov_na_startup(data->>'startupId'));
