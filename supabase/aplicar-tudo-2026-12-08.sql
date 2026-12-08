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
-- Equipas das 3 startups (cartões de equipa de 6 dez 2026). Corre uma vez depois de 003_startups.sql.
insert into public.docs(col,id,data) values
('st_cfg','2hz9akvqyjlz', jsonb_build_object('id','2hz9akvqyjlz','marca','Forja','repo','','drive','','kpis','[]'::jsonb,'equipa', jsonb_build_array(
  jsonb_build_object('email','guilherme.delgado@junitec.pt','nome','Guilherme D.','papel','Ambos','gp',true),
  jsonb_build_object('email','afonso.mendes@junitec.pt','nome','Afonso M.','papel','Gestor de produto','gp',false),
  jsonb_build_object('email','francisca.oliveira@junitec.pt','nome','Francisca O.','papel','Ambos','gp',false),
  jsonb_build_object('email','bernardo.figueira@junitec.pt','nome','Bernardo F.','papel','Gestor de produto','gp',false)))),
('st_cfg','u925cd2cyqfr', jsonb_build_object('id','u925cd2cyqfr','marca','Cognify','repo','','drive','','kpis','[]'::jsonb,'equipa', jsonb_build_array(
  jsonb_build_object('email','ines.pereira@junitec.pt','nome','Inês P.','papel','Ambos','gp',true),
  jsonb_build_object('email','rita.martins@junitec.pt','nome','Rita M.','papel','Gestor de produto','gp',false),
  jsonb_build_object('email','joao.ferreira@junitec.pt','nome','João F.','papel','Ambos','gp',false),
  jsonb_build_object('email','maria.pedro@junitec.pt','nome','Maria P.','papel','Developer','gp',false)))),
('st_cfg','gn5dpya4yuc0', jsonb_build_object('id','gn5dpya4yuc0','marca','MONZAI','repo','','drive','','kpis','[]'::jsonb,'equipa', jsonb_build_array(
  jsonb_build_object('email','matilde.salgado@junitec.pt','nome','Matilde S.','papel','Gestor de produto','gp',true),
  jsonb_build_object('email','lourenco.sequeira@junitec.pt','nome','Lourenço S.','papel','Gestor de produto','gp',false),
  jsonb_build_object('email','ines.fazenda@junitec.pt','nome','Inês F.','papel','Ambos','gp',false),
  jsonb_build_object('email','xavier.silva@junitec.pt','nome','Xavier S.','papel','Gestor de produto','gp',false))))
on conflict (col,id) do nothing;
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
-- Dados iniciais da área das startups (8 dez 2026). Corre depois de 003, equipas e 004. Idempotente.
-- Mapeamento: startup -> ideia -> marca
drop table if exists pg_temp._m;
create temp table _m(sid text, ideia text, marca text);
insert into _m values ('2hz9akvqyjlz','mlvo1t7vddgl','Forja'),('gn5dpya4yuc0','5aiiw5h9qgna','MONZAI'),('u925cd2cyqfr','b209vuw25iyn','Cognify');

-- 1. Nome da startup passa a ser a marca; o título da ideia fica em ideiaTitulo (só se ainda não existir)
update public.docs d set data = d.data
    || jsonb_build_object('ideiaTitulo', coalesce(d.data->>'ideiaTitulo', d.data->>'nome'))
    || jsonb_build_object('nome', m.marca,
         'gestor', coalesce((select e->>'nome' from public.docs c, jsonb_array_elements(c.data->'equipa') e where c.col='st_cfg' and c.id=m.sid and (e->>'gp')::boolean limit 1), d.data->>'gestor'),
         'membrosTxt', coalesce((select string_agg(e->>'nome', ', ') from public.docs c, jsonb_array_elements(c.data->'equipa') e where c.col='st_cfg' and c.id=m.sid), d.data->>'membrosTxt'),
         'updatedAt', to_char(now() at time zone 'utc','YYYY-MM-DD"T"HH24:MI:SS.MS"Z"'))
  from _m m where d.col='startups' and d.id=m.sid and d.data->>'nome' <> m.marca;

-- 2. Definições por startup, com KPIs-base (editáveis na plataforma)
insert into public.docs(col,id,data)
select 'st_def', sid, jsonb_build_object('id',sid,'startupId',sid,'funcoes','{}'::jsonb,'github','{}'::jsonb,'links','[]'::jsonb,'mvp','[]'::jsonb,'proto',0,'protoLog','[]'::jsonb,'site','','deck','',
  'kpis', jsonb_build_array(
    jsonb_build_object('id','k1','nome','Entrevistas a clientes','meta','','cp1','','cp2','','cp3',''),
    jsonb_build_object('id','k2','nome','Utilizadores ou pilotos ativos','meta','','cp1','','cp2','','cp3',''),
    jsonb_build_object('id','k3','nome','Leads','meta','','cp1','','cp2','','cp3',''),
    jsonb_build_object('id','k4','nome','Receita (€)','meta','','cp1','','cp2','','cp3','')))
from _m on conflict (col,id) do nothing;

-- 3. Selection Day (27 nov 2026): médias por critério, pitch por apresentador, comentários sem nomes de jurados
with av as (
  select m.sid, f.data from _m m join public.docs f on f.col='feedback' and f.data->>'tipo'='sdaval' and f.data->>'fase'='sd' and f.data->>'ideiaId'=m.ideia
  where f.data->'notas' is not null and f.data->'notas' <> '{}'::jsonb),
crit as (
  select sid, k, round(avg(v::numeric),2) media, count(*) n from av, jsonb_each_text(av.data->'notas') as t(k,v) where v ~ '^[0-9.]+$' group by sid, k),
pit as (
  select sid, k, round(avg(v::numeric),2) media from av, jsonb_each_text(coalesce(av.data->'pitch','{}'::jsonb)) as t(k,v) where v ~ '^[0-9.]+$' group by sid, k),
com as (
  select sid, jsonb_agg(txt) c from (select sid, trim(data->>'feedback') txt from av) x where txt <> '' group by sid),
nj as (select sid, count(*) n from av group by sid)
insert into public.docs(col,id,data)
select 'st_eval', nj.sid||'_sd', jsonb_build_object('id',nj.sid||'_sd','startupId',nj.sid,'evento','sd','nome','Selection Day','data','2026-11-27',
  'n', nj.n,
  'media', (select round(avg(media),2) from crit where crit.sid=nj.sid),
  'criterios', coalesce((select jsonb_object_agg(k, jsonb_build_object('media',media,'n',n)) from crit where crit.sid=nj.sid),'{}'::jsonb),
  'pitch', coalesce((select jsonb_object_agg(k, media) from pit where pit.sid=nj.sid),'{}'::jsonb),
  'comentarios', coalesce((select c from com where com.sid=nj.sid),'[]'::jsonb),
  'decisao','', 'budget', null, 'resultado','')
from nj on conflict (col,id) do nothing;
