-- 005 · Vista de cada membro: PDS individual, propostas ao GP e horas.
-- Depende de 003 e 004 (inov_na_startup). Idempotente.
--
-- Coleções novas (col):
--   st_pdsm  PDS individual (id = <startup>_<segunda-feira>_<email antes do @>). Cada membro escreve só o seu; a equipa lê.
--   st_prop  propostas de alteração a itens gerais (nome, site, pitch deck). A equipa propõe; só o GP decide.
--   st_horas horas da semana por startup, copiadas da horas-junitec pelo coordenador. A equipa só lê.
-- Muda: o PDS da startup (st_pds) passa a ser escrito só pelo GP (a junção dos PDS individuais).

-- Verdadeiro quando quem pede é o GP (gestor de projeto) da startup sid.
create or replace function public.inov_gp_startup(sid text) returns boolean
language sql stable security definer set search_path = '' as $$
  select coalesce(auth.jwt()->>'email','') <> '' and exists(
    select 1 from public.docs d
    where d.col = 'st_cfg' and d.id = sid
      and d.data->'equipa' @> jsonb_build_array(jsonb_build_object('email', lower(auth.jwt()->>'email'), 'gp', true)));
$$;
revoke all on function public.inov_gp_startup(text) from public;
grant execute on function public.inov_gp_startup(text) to anon, authenticated;

-- st_pds: a equipa lê; só o GP escreve. Atas e KPIs continuam abertos a toda a equipa.
drop policy if exists st_team_sel on public.docs;
drop policy if exists st_team_ins on public.docs;
drop policy if exists st_team_upd on public.docs;
drop policy if exists st_team_del on public.docs;
create policy st_team_sel on public.docs for select to authenticated
  using (col = any (array['st_pds','st_atas','st_kpi']) and public.inov_na_startup(data->>'startupId'));
create policy st_team_ins on public.docs for insert to authenticated
  with check (col = any (array['st_atas','st_kpi']) and public.inov_na_startup(data->>'startupId'));
create policy st_team_upd on public.docs for update to authenticated
  using (col = any (array['st_atas','st_kpi']) and public.inov_na_startup(data->>'startupId'))
  with check (col = any (array['st_atas','st_kpi']) and public.inov_na_startup(data->>'startupId'));
create policy st_team_del on public.docs for delete to authenticated
  using (col = any (array['st_atas','st_kpi']) and public.inov_na_startup(data->>'startupId'));
drop policy if exists st_pds_gp_ins on public.docs;
drop policy if exists st_pds_gp_upd on public.docs;
drop policy if exists st_pds_gp_del on public.docs;
create policy st_pds_gp_ins on public.docs for insert to authenticated
  with check (col = 'st_pds' and public.inov_gp_startup(data->>'startupId'));
create policy st_pds_gp_upd on public.docs for update to authenticated
  using (col = 'st_pds' and public.inov_gp_startup(data->>'startupId'))
  with check (col = 'st_pds' and public.inov_gp_startup(data->>'startupId'));
create policy st_pds_gp_del on public.docs for delete to authenticated
  using (col = 'st_pds' and public.inov_gp_startup(data->>'startupId'));

-- st_pdsm: a equipa lê todos; cada membro escreve só o seu.
drop policy if exists st_pdsm_sel on public.docs;
drop policy if exists st_pdsm_ins on public.docs;
drop policy if exists st_pdsm_upd on public.docs;
drop policy if exists st_pdsm_del on public.docs;
create policy st_pdsm_sel on public.docs for select to authenticated
  using (col = 'st_pdsm' and public.inov_na_startup(data->>'startupId'));
create policy st_pdsm_ins on public.docs for insert to authenticated
  with check (col = 'st_pdsm' and lower(data->>'email') = lower(auth.jwt()->>'email')
              and public.inov_na_startup(data->>'startupId'));
create policy st_pdsm_upd on public.docs for update to authenticated
  using (col = 'st_pdsm' and lower(data->>'email') = lower(auth.jwt()->>'email'))
  with check (col = 'st_pdsm' and lower(data->>'email') = lower(auth.jwt()->>'email')
              and public.inov_na_startup(data->>'startupId'));
create policy st_pdsm_del on public.docs for delete to authenticated
  using (col = 'st_pdsm' and lower(data->>'email') = lower(auth.jwt()->>'email'));

-- st_prop: qualquer membro propõe (sempre como pendente); só o GP decide ou apaga.
drop policy if exists st_prop_sel on public.docs;
drop policy if exists st_prop_ins on public.docs;
drop policy if exists st_prop_upd on public.docs;
drop policy if exists st_prop_del on public.docs;
create policy st_prop_sel on public.docs for select to authenticated
  using (col = 'st_prop' and public.inov_na_startup(data->>'startupId'));
create policy st_prop_ins on public.docs for insert to authenticated
  with check (col = 'st_prop' and public.inov_na_startup(data->>'startupId')
              and lower(data->>'email') = lower(auth.jwt()->>'email') and data->>'estado' = 'pendente');
create policy st_prop_upd on public.docs for update to authenticated
  using (col = 'st_prop' and public.inov_gp_startup(data->>'startupId'))
  with check (col = 'st_prop' and public.inov_gp_startup(data->>'startupId'));
create policy st_prop_del on public.docs for delete to authenticated
  using (col = 'st_prop' and public.inov_gp_startup(data->>'startupId'));

-- st_horas: a equipa só lê (o coordenador escreve com o código).
drop policy if exists st_horas_sel on public.docs;
create policy st_horas_sel on public.docs for select to authenticated
  using (col = 'st_horas' and public.inov_na_startup(data->>'startupId'));

-- Dados: o papel passa a chamar-se «Gestor de projeto» (antes «Gestor de produto»).
update public.docs
   set data = replace(data::text, 'Gestor de produto', 'Gestor de projeto')::jsonb
 where col = 'st_cfg' and data::text like '%Gestor de produto%';
