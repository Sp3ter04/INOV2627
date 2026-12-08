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
