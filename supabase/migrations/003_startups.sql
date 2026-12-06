-- INOV2627 · Acompanhamento das startups do Innovation Hub (dez 2026)
-- Só acrescenta: coleções novas na tabela docs, regras de acesso para elas e a reposição de palavra-passe.
--
-- Coleções (col):
--   st_cfg   uma por startup (id = id da startup): marca, equipa [{email,nome,papel,gp}], repo, drive, kpis.
--            Equipa lê a sua; só o coordenador escreve.
--   st_pds   ponto de situação semanal (id = <startup>_<segunda-feira>). Equipa lê e escreve.
--   st_atas  atas de reunião, com decisões e ações. Equipa lê e escreve.
--   st_kpi   valores semanais dos KPIs (id = <startup>_<segunda-feira>). Equipa lê e escreve.
--   st_aval  avaliação de pares mensal. Cada membro só lê e escreve as que ele próprio fez.
--   st_coord notas privadas do coordenador e definições (OAuth Google, fonte de horas). Só coordenador.
-- O coordenador (código no cabeçalho x-inov-code) já lê e escreve tudo pelas regras existentes.

-- Verdadeiro quando quem pede (sessão de membro) faz parte da equipa da startup sid.
create or replace function public.inov_na_startup(sid text) returns boolean
language sql stable security definer set search_path = '' as $$
  select coalesce(auth.jwt()->>'email','') <> '' and exists(
    select 1 from public.docs d
    where d.col = 'st_cfg' and d.id = sid
      and d.data->'equipa' @> jsonb_build_array(jsonb_build_object('email', lower(auth.jwt()->>'email'))));
$$;
revoke all on function public.inov_na_startup(text) from public;
grant execute on function public.inov_na_startup(text) to anon, authenticated;

-- Equipa: lê a configuração da sua startup.
create policy st_cfg_sel on public.docs for select to authenticated
  using (col = 'st_cfg' and public.inov_na_startup(id));

-- Equipa: PDS, atas e KPIs da sua startup.
create policy st_team_sel on public.docs for select to authenticated
  using (col = any (array['st_pds','st_atas','st_kpi']) and public.inov_na_startup(data->>'startupId'));
create policy st_team_ins on public.docs for insert to authenticated
  with check (col = any (array['st_pds','st_atas','st_kpi']) and public.inov_na_startup(data->>'startupId'));
create policy st_team_upd on public.docs for update to authenticated
  using (col = any (array['st_pds','st_atas','st_kpi']) and public.inov_na_startup(data->>'startupId'))
  with check (col = any (array['st_pds','st_atas','st_kpi']) and public.inov_na_startup(data->>'startupId'));
create policy st_team_del on public.docs for delete to authenticated
  using (col = any (array['st_pds','st_atas','st_kpi']) and public.inov_na_startup(data->>'startupId'));

-- Avaliação de pares: cada membro só vê e altera as avaliações que escreveu. Ninguém vê as dos outros.
create policy st_aval_sel on public.docs for select to authenticated
  using (col = 'st_aval' and lower(data->>'email') = lower(auth.jwt()->>'email'));
create policy st_aval_ins on public.docs for insert to authenticated
  with check (col = 'st_aval' and lower(data->>'email') = lower(auth.jwt()->>'email')
              and public.inov_na_startup(data->>'startupId'));
create policy st_aval_upd on public.docs for update to authenticated
  using (col = 'st_aval' and lower(data->>'email') = lower(auth.jwt()->>'email'))
  with check (col = 'st_aval' and lower(data->>'email') = lower(auth.jwt()->>'email')
              and public.inov_na_startup(data->>'startupId'));

-- Coordenador: repor a palavra-passe de um membro (fica junitec1234 e tem de a mudar ao entrar).
create or replace function public.inov_reset_pw(p_email text) returns boolean
language plpgsql security definer set search_path = '' as $$
declare n int;
begin
  if not public.inov_coord() then raise exception 'Sem permissão'; end if;
  if not exists (select 1 from public.membros m where lower(m.email) = lower(p_email)) then
    raise exception 'Este email não é de um membro';
  end if;
  update auth.users
     set encrypted_password = extensions.crypt('junitec1234', extensions.gen_salt('bf', 10)),
         raw_user_meta_data = coalesce(raw_user_meta_data, '{}'::jsonb) || '{"must_change":true}'::jsonb,
         updated_at = now()
   where lower(email) = lower(p_email);
  get diagnostics n = row_count;
  -- termina as sessões abertas desse membro
  delete from auth.sessions where user_id in (select id from auth.users where lower(email) = lower(p_email));
  return n > 0;
end $$;
revoke all on function public.inov_reset_pw(text) from public;
grant execute on function public.inov_reset_pw(text) to anon, authenticated;
