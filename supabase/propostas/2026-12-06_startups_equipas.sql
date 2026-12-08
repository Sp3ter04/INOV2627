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
