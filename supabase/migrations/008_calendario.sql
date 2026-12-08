-- 008 · Calendário da startup e avaliação de pares aberta mês a mês.
-- Idempotente. Depende de 003 (inov_na_startup).
--   st_cal  entradas do calendário da equipa (data, titulo, tipo, nota). A equipa lê, cria, edita e apaga; o coordenador faz tudo.
--   st_cfg.avalMeses  meses de avaliação de pares abertos pelo coordenador (só ele escreve st_cfg).

drop policy if exists st_cal_sel on public.docs;
drop policy if exists st_cal_ins on public.docs;
drop policy if exists st_cal_upd on public.docs;
drop policy if exists st_cal_del on public.docs;
create policy st_cal_sel on public.docs for select to authenticated
  using (col = 'st_cal' and public.inov_na_startup(data->>'startupId'));
create policy st_cal_ins on public.docs for insert to authenticated
  with check (col = 'st_cal' and public.inov_na_startup(data->>'startupId'));
create policy st_cal_upd on public.docs for update to authenticated
  using (col = 'st_cal' and public.inov_na_startup(data->>'startupId'))
  with check (col = 'st_cal' and public.inov_na_startup(data->>'startupId'));
create policy st_cal_del on public.docs for delete to authenticated
  using (col = 'st_cal' and public.inov_na_startup(data->>'startupId'));

-- Novembro de 2026 aberto por agora; o coordenador abre os seguintes.
update public.docs set data = jsonb_set(data, '{avalMeses}', '["2026-11"]'::jsonb), updated_at = now()
 where col = 'st_cfg' and not (data ? 'avalMeses');
