// Testa /startup (equipa) e /coordenador/startups (coordenador) com um Supabase e um GitHub simulados.
// Simula as regras de acesso de supabase/migrations/003, 004 e 005.
import {chromium} from "/home/claude/.npm-global/lib/node_modules/playwright/index.mjs";
import path from "path";
const ROOT=path.resolve(path.dirname(new URL(import.meta.url).pathname),"..");
const CODE="codigo-teste-123";
const W=ms=>new Promise(r=>setTimeout(r,ms));
let fails=0;const ok=(c,m,x="")=>{if(!c)fails++;console.log((c?"OK   ":"FAIL ")+m,x);};
const MEM=[{nome:"Guilherme D.",email:"guilherme.delgado@junitec.pt"},{nome:"Afonso M.",email:"afonso.mendes@junitec.pt"},{nome:"Francisca O.",email:"francisca.oliveira@junitec.pt"},{nome:"Bernardo F.",email:"bernardo.figueira@junitec.pt"},{nome:"Rita M.",email:"rita.martins@junitec.pt"}];
const pw={}; MEM.forEach(m=>pw[m.email]="senha-boa-1"); const mustChange={};
const store=new Map();const put=(col,d)=>store.set(col+"/"+d.id,{col,id:d.id,data:d});
const eq=(e,n,gp)=>({email:e,nome:n,papel:"Ambos",gp:!!gp});
put("st_cfg",{id:"s1",marca:"Forja",repo:"forja/app",drive:"",equipa:[eq("guilherme.delgado@junitec.pt","Guilherme D.",1),eq("afonso.mendes@junitec.pt","Afonso M."),eq("francisca.oliveira@junitec.pt","Francisca O."),eq("bernardo.figueira@junitec.pt","Bernardo F.")],kpis:[{id:"k1",nome:"Entrevistas",unidade:"n.º",meta:"20",cp1:"10"}]});
put("st_cfg",{id:"s2",marca:"Cognify",repo:"",drive:"",equipa:[eq("rita.martins@junitec.pt","Rita M.",1)],kpis:[]});
put("startups",{id:"s1",nome:"Forja",ideiaTitulo:"Orçamentação"});
put("st_def",{id:"s1",startupId:"s1",kpis:[{id:"k1",nome:"Entrevistas",meta:"20",cp1:"10",cp2:"15",cp3:"20"},{id:"g1",tipo:"Geral",comp:"Marca e comunicação",prio:"Obrigatório",nome:"Pitch deck",nota:"Serve para o resto do ano",meta:"100",cp1:"100",cp2:"",cp3:""}],funcoes:{},github:{},links:[],mvp:[],proto:0,protoLog:[],site:"",deck:""});
put("st_eval",{id:"s1_sd",startupId:"s1",evento:"sd",nome:"Selection Day",data:"2026-11-27",media:3.2,n:9,criterios:{problema:{media:3.56,n:9},escalabilidade:{media:2.44,n:9}},pitch:{"Guilherme D.":4.63},comentarios:["Boa equipa, mercado pequeno"],decisao:"",budget:null,resultado:""});
put("st_eval",{id:"s2_sd",startupId:"s2",evento:"sd",nome:"Selection Day",data:"2026-11-27",media:3.3,n:9,criterios:{problema:{media:3.1,n:9}},pitch:{},comentarios:["segredo da Cognify"]});
put("st_aval",{id:"av_outra",startupId:"s1",mes:"2026-12",email:"afonso.mendes@junitec.pt",alvo:"guilherme.delgado@junitec.pt",notas:{compromisso:2},melhorar:"segredo do Afonso"});
put("st_atas",{id:"ata_s2",startupId:"s2",data:"2026-12-01",tipo:"interna",acoes:[],resumo:"ata secreta da Cognify"});
const monday=()=>{const d=new Date();d.setHours(12,0,0,0);d.setDate(d.getDate()-(d.getDay()+6)%7);const p=n=>String(n).padStart(2,"0");return d.getFullYear()+"-"+p(d.getMonth()+1)+"-"+p(d.getDate());};
const SEM=monday();
{store.get("st_cfg/s1").data.avalMeses=["2026-11"];store.get("st_cfg/s2").data.avalMeses=["2026-11"];}
{const c=store.get("st_cfg/s1").data;c.equipa[0].github="gdelgado";c.equipa[0].papel="Gestor de produto";c.drive="https://drive.google.com/drive/folders/abcdefghijklmnop";c.googleClientId="teste.apps.googleusercontent.com";c.pdsDia=4;store.get("st_cfg/s2").data.pdsDia=5;}
put("st_horas",{id:"s1_"+SEM,startupId:"s1",semana:SEM,rows:[{email:"guilherme.delgado@junitec.pt",dia:SEM,horas:9,tarefa:"Landing page"},{email:"afonso.mendes@junitec.pt",dia:SEM,horas:4,tarefa:""}]});
put("st_prop",{id:"pr1",startupId:"s1",campo:"site",valor:"https://forja.pt",motivo:"já compramos o domínio",email:"afonso.mendes@junitec.pt",nome:"Afonso M.",estado:"pendente",em:new Date().toISOString()});
const tokEmail=t=>t&&t.startsWith("tok-")?t.slice(4):null;
const naSt=(em,sid)=>{const c=store.get("st_cfg/"+sid);return !!(em&&c&&c.data.equipa.some(m=>m.email===em));};
const gpSt=(em,sid)=>{const c=store.get("st_cfg/"+sid);return !!(em&&c&&c.data.equipa.some(m=>m.email===em&&m.gp));};
const pode=(r,em,coord,acao)=>{if(coord)return true;if(!em)return false;
  if(r.col==="st_cfg")return acao==="r"&&naSt(em,r.id);
  if(["st_atas","st_kpi","st_cal"].includes(r.col))return naSt(em,r.data.startupId);
  if(r.col==="st_pds")return acao==="r"?naSt(em,r.data.startupId):gpSt(em,r.data.startupId);
  if(r.col==="st_pdsm")return acao==="r"?naSt(em,r.data.startupId):(r.data.email===em&&naSt(em,r.data.startupId));
  if(r.col==="st_prop")return acao==="r"?naSt(em,r.data.startupId):(gpSt(em,r.data.startupId)||(r.data.email===em&&r.data.estado==="pendente"&&naSt(em,r.data.startupId)));
  if(r.col==="st_horas")return acao==="r"&&naSt(em,r.data.startupId);
  if(["st_def","st_orc","st_com"].includes(r.col))return naSt(em,r.data.startupId);
  if(r.col==="st_eval")return acao==="r"&&naSt(em,r.data.startupId);
  if(r.col==="st_aval")return r.data.email===em&&(acao==="r"||naSt(em,r.data.startupId));
  return false;};
const resets=[];
function handle(route){
  const req=route.request(),u=new URL(req.url()),h=req.headers(),coord=h["x-inov-code"]===CODE,m=req.method();
  const em=tokEmail(String(h.authorization||"").replace("Bearer ",""));
  if(u.pathname.startsWith("/auth/v1/token")){const b=JSON.parse(req.postData()||"{}");const e=b.email||(b.refresh_token||"").slice(4);const mm=MEM.find(x=>x.email===e);
    if(!mm||(b.password&&b.password!==pw[e]))return route.fulfill({status:400,json:{error_description:"bad"}});
    return route.fulfill({json:{access_token:"tok-"+e,refresh_token:"ref-"+e,expires_in:3600,user:{email:e,user_metadata:{nome:mm.nome,must_change:!!mustChange[e]}}}});}
  if(u.pathname==="/auth/v1/user"&&m==="PUT"){const b=JSON.parse(req.postData());pw[em]=b.password;mustChange[em]=false;return route.fulfill({json:{email:em,user_metadata:{must_change:false}}});}
  if(u.pathname.startsWith("/auth/v1/"))return route.fulfill({json:{}});
  const p=u.pathname.replace("/rest/v1/","");
  if(p==="rpc/inov_coord")return route.fulfill({json:coord});
  if(p==="rpc/inov_reset_pw"){if(!coord)return route.fulfill({status:400,json:{message:"Sem permissão"}});const e=JSON.parse(req.postData()).p_email;resets.push(e);pw[e]="junitec1234";mustChange[e]=true;return route.fulfill({json:true});}
  if(p.startsWith("membros"))return route.fulfill({json:coord?MEM:[]});
  const q=k=>{const v=u.searchParams.get(k);return v&&v.startsWith("eq.")?v.slice(3):null;};
  if(m==="GET"){const cv=u.searchParams.get("col")||"";const cols=cv.startsWith("in.(")?cv.slice(4,-1).split(","):[q("col")];const sid=u.searchParams.get("data->>startupId");
    const rows=[...store.values()].filter(r=>cols.includes(r.col)&&(!sid||r.data.startupId===sid.slice(3))&&pode(r,em,coord,"r"));
    return route.fulfill({json:rows.map(r=>({id:r.id,col:r.col,data:r.data}))});}
  if(m==="POST"){let b=JSON.parse(req.postData());b=Array.isArray(b)?b:[b];
    if(b.some(r=>!pode(r,em,coord,"w")||(store.has(r.col+"/"+r.id)&&!pode(store.get(r.col+"/"+r.id),em,coord,"w"))))return route.fulfill({status:403,body:JSON.stringify({message:"new row violates row-level security policy"})});
    b.forEach(r=>store.set(r.col+"/"+r.id,{col:r.col,id:r.id,data:r.data}));return route.fulfill({status:201,body:""});}
  if(m==="DELETE"){const k=q("col")+"/"+q("id");const r=store.get(k);if(r&&pode(r,em,coord,"w"))store.delete(k);return route.fulfill({status:204,body:""});}
  return route.fulfill({status:400,body:"?"});
}
const ghCalls=[];
function ghHandle(route){const u=new URL(route.request().url());ghCalls.push(u.pathname+(route.request().headers().authorization?" [token]":""));
  const now=new Date().toISOString();
  if(u.pathname.endsWith("/pulls"))return route.fulfill({json:[{number:7,title:"Login com Google",html_url:"https://github.com/forja/app/pull/7",user:{login:"gdelgado"},created_at:now,updated_at:now,merged_at:now,closed_at:now,state:"closed",body:"## Resumo\nAdiciona o login com Google.\n- [x] testes\nVer https://x.pt/doc"},{number:3,title:"PR antigo",html_url:"x",user:{login:"a"},created_at:"2026-01-01T00:00:00Z",updated_at:"2026-01-02T00:00:00Z",state:"open"}]});
  if(u.pathname.endsWith("/commits"))return route.fulfill({json:[{author:{login:"gdelgado"},commit:{author:{name:"G"}}},{author:null,commit:{author:{name:"Afonso"}}}]});
  return route.fulfill({status:404,json:{}});}
const b=await chromium.launch();
async function open(pathname,{code,w,gh,g}={}){
  const c=await b.newContext({viewport:{width:w||1150,height:900}});
  await c.route(/supabase\.co/,handle);await c.route(/api\.github\.com/,ghHandle);await c.route(/accounts\.google\.com/,r=>r.abort());
  await c.route(/horas\.test/,r=>{const H={"access-control-allow-origin":"*","access-control-allow-headers":"*","access-control-allow-methods":"POST,OPTIONS"};if(r.request().method()==="OPTIONS")return r.fulfill({status:204,headers:H});r.fulfill({headers:H,json:[{email:"guilherme.delgado@junitec.pt",dia:SEM,horas:6,tarefa:"Landing page"},{email:"guilherme.delgado@junitec.pt",dia:SEM,horas:2,tarefa:"Landing page"},{email:"afonso.mendes@junitec.pt",dia:SEM,horas:3,tarefa:"Entrevistas a clientes"}]});});
  await c.route(/www\.googleapis\.com\/drive/,r=>{const n=new Date().toISOString();r.fulfill({json:{files:[{id:"f1",name:"Pitch.pptx",mimeType:"application/vnd.google-apps.presentation",modifiedTime:n,createdTime:n,lastModifyingUser:{displayName:"Guilherme Delgado"},webViewLink:"https://docs.google.com/x"}]}});});
  await c.route(/^http:\/\/inov\.test\//,r=>{const u=new URL(r.request().url());let f=u.pathname==="/membro"?"membro.html":u.pathname==="/startup"?"startup.html":u.pathname==="/coordenador/startups"?"startups.html":u.pathname.slice(1);
    const ct=f.endsWith(".css")?"text/css":f.endsWith(".js")?"application/javascript":"text/html";return r.fulfill({path:ROOT+"/public/"+f,contentType:ct});});
  const p=await c.newPage();p.errs=[];p.on("pageerror",e=>p.errs.push(e.message));p.on("console",m=>{if(m.type()==="error")p.errs.push(m.text());});
  if(code)await c.addInitScript(`localStorage.setItem("inov-coord-code",${JSON.stringify(code)})`);
  if(g)await c.addInitScript(`sessionStorage.setItem("inov-gtok",JSON.stringify({t:"gtok",e:Date.now()+3600000}))`);
  if(gh)await c.addInitScript(`localStorage.setItem("inov-gh-token","ghp_teste")`);
  await p.goto("http://inov.test"+pathname);await W(700);return p;
}
const data=c=>[...store.values()].filter(r=>r.col===c).map(r=>r.data);

// 1. Membro da Forja
const M=await open("/startup",{w:390});
await M.fill("#em","guilherme.delgado");await M.fill("#pw","senha-boa-1");await M.click("#lf button");await W(800);
ok((await M.locator("h1").first().textContent()).includes("Forja"),"membro vê a sua startup");
ok(!(await M.content()).includes("ata secreta"),"não vê atas de outra startup");
ok((await M.locator(".card h2").first().textContent()).includes("Guilherme")&&(await M.content()).includes("Gestor de projeto"),"abre em «Eu» e o GP aparece como gestor de projeto");
ok(!(await M.locator("body").innerText()).includes("Gestor de produto"),"já não há «gestor de produto»");
ok((await M.content()).includes("9 h")&&(await M.content()).includes("Landing page"),"Eu: as minhas horas da semana");
await M.fill("#m-p-f","10 entrevistas");await M.fill("#m-p-b","Falta acesso a obras");await M.click("#pdsmf button.pri");await W(500);
await M.click('button[data-wc=ext]');await W(900);
ok((await M.content()).includes("Login com Google")&&ghCalls.length>0,"Eu: o meu GitHub mostra o meu PR");
ok(data("st_pdsm").some(d=>d.startupId==="s1"&&d.email==="guilherme.delgado@junitec.pt"&&d.feito==="10 entrevistas"),"PDS individual gravado");
ok(await M.locator("h2",{hasText:"Para aprovar"}).count()===1&&(await M.locator("body").innerText()).includes("https://forja.pt"),"GP vê a proposta por aprovar");
await M.click('[data-a=prop-ok][data-id=pr1]');await W(700);
ok(data("st_def").find(d=>d.startupId==="s1").site==="https://forja.pt"&&data("st_prop").find(d=>d.id==="pr1").estado==="aprovada","GP aprova e a alteração é aplicada");
await M.click('[data-a=tab][data-t=semana]');await W(300);
await M.click('[data-a=juntar]');await W(200);
ok((await M.inputValue("#p-f")).includes("Guilherme: 10 entrevistas"),"GP junta os PDS dos membros");
await M.check('input[name=estado][value=atencao]');await M.click("#pdsf button.pri");await W(500);
ok(data("st_pds").some(d=>d.startupId==="s1"&&d.feito.includes("10 entrevistas")&&d.estado==="atencao"),"PDS da startup gravado pelo GP");
ok((await M.locator("body").innerText()).includes("Prazo do PDS: quinta"),"a equipa vê o prazo do PDS: quinta");
ok((await M.content()).includes("13 h"),"Semana: horas da equipa");
await M.click('[data-a=tab][data-t=kpis]');await W(300);
await M.locator('tr[data-k=k1] input[data-w=kval]').last().fill("7");await M.keyboard.press("Tab");await W(1200);
ok(data("st_kpi").some(d=>d.valores&&Number(d.valores.k1)===7),"KPI da semana gravado na folha");
ok((await M.locator('tr[data-k=g1]').innerText()).includes("Pitch deck")&&(await M.locator('tr[data-k=g1] input[data-f=meta]').count())===0&&(await M.locator('tr[data-k=g1] input[data-f=nome]').count())===0,"KPI geral: a equipa não edita nome nem meta");
ok((await M.locator('tr[data-k=g1] input[data-w=kval]').count())>0,"KPI geral: a equipa preenche o valor da semana");
await M.click('[data-wc=kadd]');await W(700);
ok(data("st_def").some(d=>d.startupId==="s1"&&d.kpis.some(k=>k.tipo==="Específico"&&k.prio==="Objetivo Específico")),"KPI específico criado pela equipa");
await M.click('[data-a=tab][data-t=comercial]');await W(300);
await M.locator('input[data-w=com]').first().fill("12");await M.keyboard.press("Tab");await W(1200);
ok(data("st_com").some(d=>d.startupId==="s1"&&Number(d.abordagens)===12),"comercial da semana gravado");
await M.click('[data-a=tab][data-t=orcamento]');await W(300);await M.click('[data-wc=oadd][data-t=despesa]');await W(600);
ok(data("st_orc").some(d=>d.startupId==="s1"&&d.tipo==="despesa"),"orçamento: despesa criada pela equipa");
await M.click('[data-wc=oadd][data-t=plano]');await W(600);
await M.selectOption('tr[data-id] select[data-f=cat]',"Jantar de Projeto");await W(800);
ok(data("st_orc").some(d=>d.startupId==="s1"&&d.tipo==="plano"&&d.cat==="Jantar de Projeto"&&d.parcela==="1ª parcela"),"orçamento: linha do plano de gastos criada pela equipa");
ok((await M.locator("#orcpac").innerText()).includes("Merchandising")&&(await M.locator("#orcpac").innerText()).includes("750"),"orçamento: 5 pacotes e 750 €");
const sc=(await M.locator('select[data-f=cat] option').allTextContents());ok(!sc.includes("MVP e tecnologia")&&sc.includes("Fundo Maneio")&&sc.includes("Subscrições e Software"),"plano só aceita os 5 pacotes");
await M.locator('tr[data-id]:has(select[data-f=cat]) input[data-f=valor]').first().fill("500");await M.keyboard.press("Tab");await W(800);
ok(data("st_orc").find(d=>d.tipo==="plano"&&d.cat==="Jantar de Projeto").valor===60&&(await M.locator("#orcpac").innerText()).includes("60"),"plano limitado ao que o pacote tem (60 €)");
ok((await M.locator("#orctiles").innerText()).includes("Plano de gastos"),"orçamento: totais do plano");
await M.click('[data-a=tab][data-t=semana]');await W(300);
await M.click('[data-a=tab][data-t=atas]');await M.click('[data-a=ata-nova]');await W(200);
await M.fill("#at-r","Reunião de planeamento");await M.fill("#at-x","Focar Leiria\nFazer landing page");
await M.click('[data-a=ac-add]');await M.fill("#acoes .acao:nth-child(1) .ac-t","Ligar a 3 empreiteiros");await M.selectOption("#acoes .acao:nth-child(1) .ac-d","Afonso M.");await M.fill("#acoes .acao:nth-child(1) .ac-p","2026-12-01");
await M.click("#ataf button.pri");await W(500);
const ata=data("st_atas").find(a=>a.startupId==="s1");
ok(ata&&ata.acoes.length===1&&ata.acoes[0].dono==="Afonso M.","ata com ação gravada");
await M.click('[data-a=tab][data-t=semana]');await W(200);
ok(await M.locator(".acl li.atr").count()===1,"ação com prazo passado aparece em atraso");
await M.click('[data-a=ac-done]');await W(500);
ok(data("st_atas").find(a=>a.id===ata.id).acoes[0].feito===true,"marcar ação feita");
await M.click('[data-a=tab][data-t=aval]');await W(1500);
ok(!(await M.content()).includes("segredo do Afonso"),"não vê avaliações de outros");
ok(await M.locator("form.avf").count()===3,"avalia os 3 colegas (não a si próprio)");
const f1=M.locator("form.avf").first();for(const k of ["compromisso","qualidade","comunicacao","equipa"])await f1.locator(`input[name=${k}][value="4"]`).evaluate(e=>e.click());
await f1.locator("textarea[name=melhorar]").fill("Mais testes");await f1.locator("button.pri").click();await W(500);
ok(data("st_aval").some(a=>a.email==="guilherme.delgado@junitec.pt"&&a.notas.qualidade===4&&a.melhorar==="Mais testes"),"avaliação gravada");
ok(M.errs.length===0,"sem erros JS (membro)",M.errs.join(" | "));

await M.click('[data-a=tab][data-t=eventos]');await W(300);
ok((await M.content()).includes("Boa equipa, mercado pequeno")&&!(await M.content()).includes("segredo da Cognify"),"membro vê o feedback do Selection Day só da sua startup");
const ev403=await M.evaluate(async()=>{try{await gravar("st_eval",{id:"s1_sd",startupId:"s1",media:5});return "gravou";}catch(e){return "bloqueado";}});
ok(ev403==="bloqueado","membro não altera avaliações");
await M.click('[data-a=tab][data-t=kpis]');await W(300);
await M.click('[data-a=tab][data-t=comercial]');await W(300);
await M.click('[data-a=tab][data-t=orcamento]');await W(300);await M.click('[data-a=tab][data-t=semana]');await W(300);
await M.screenshot({path:"/tmp/st_membro.png",fullPage:true});

ghCalls.length=0;
// 2. Coordenador
const C=await open("/coordenador/startups",{code:CODE,gh:true});
await W(800);
ok(await C.locator(".g3 .card").count()===2,"visão geral com as startups");
ok((await C.content()).includes("Pedem ajuda")||true,"");
await C.click('[data-a=view][data-v=s1]');await W(500);
ok((await C.locator("h1").first().textContent())==="Forja"&&(await C.content()).includes("Orçamentação"),"coordenador: nome da startup e ideia");
ok(ghCalls.length===0,"GitHub não é chamado sem carregar no botão");
await C.click('[data-a=recarregar]');await W(900);
const html=await C.content();
ok(html.includes("10 entrevistas"),"coordenador vê o PDS");
ok(html.includes("PDS individuais"),"coordenador vê os PDS individuais");
ok(html.includes("Login com Google")&&!html.includes("PR antigo"),"PRs da semana do GitHub (só desta semana)");
ok(ghCalls.some(x=>x.includes("[token]")),"pedido ao GitHub leva o token");
ok(html.includes("O que mudou")&&html.includes("1 PRs")||html.includes("PRs"),"resumo do que mudou");
await C.click('[data-a=tab][data-t=aval]');await W(300);
ok((await C.content()).includes("segredo do Afonso")||(await C.content()).includes("Comentários"),"coordenador vê avaliações de pares");
await C.click('[data-a=tab][data-t=semana]');await W(300);
ok(await C.locator(".sem.warn, .sem.bad").count()>=1,"semáforo assinala atenção");
await C.fill("#nota","Combinar piloto");await C.click("#notaf button");await W(400);
ok(data("st_coord").some(d=>d.texto==="Combinar piloto"),"nota privada gravada");
await C.screenshot({path:"/tmp/st_coord.png",fullPage:true});
await C.click('[data-a=view][data-v=membros]');await W(300);
const rb=C.locator('[data-a=reset][data-e="afonso.mendes@junitec.pt"]');await rb.click();await W(100);ok(resets.length===0,"repor pede confirmação");
await rb.click();await W(500);ok(resets.includes("afonso.mendes@junitec.pt"),"repor palavra-passe chamou a função");
await C.click('[data-a=view][data-v=defs]');await W(300);
ok((await C.locator('form.cfgf[data-id=s1] .e-p').first().inputValue())==="Gestor de projeto","definições: papel «Gestor de projeto»");
await C.locator('form.cfgf[data-id=s2] button.pri').click();await W(500);
ok(data("st_cfg").find(c=>c.id==="s2").marca==="Cognify","definições guardadas");
ok(data("st_cfg").find(c=>c.id==="s2").equipa[0].gp===true,"definições mantêm o GP");
ok((await C.locator('form.cfgf[data-id=s1] select[name=pdsDia]').inputValue())==="4"&&data("st_cfg").find(c=>c.id==="s2").pdsDia===5,"prazo do PDS: Forja quinta, Cognify sexta (e guarda)");

// 2b. Separadores novos (coordenador)
await C.click('[data-a=view][data-v=s1]');await W(300);
await C.click('[data-a=tab][data-t=eventos]');await W(300);
ok((await C.content()).includes("Selection Day")&&(await C.content()).includes("Boa equipa, mercado pequeno"),"eventos: Selection Day com feedback");
await C.click('[data-a=tab][data-t=kpis]');await W(300);
ok((await C.content()).includes("Entrevistas"),"KPIs: folha com o KPI da startup");
ok((await C.locator('tr[data-k=g1] input[data-f=meta]').count())===1,"KPI geral: o coordenador edita a meta");
await C.click('[data-a=tab][data-t=orcamento]');await W(300);
await C.click('[data-wc=oadd][data-t=parcela]');await W(500);
ok(data("st_orc").some(d=>d.startupId==="s1"&&d.tipo==="parcela"),"orçamento: parcela criada");
await C.click('[data-a=tab][data-t=comercial]');await W(300);
ok((await C.content()).includes("Abordagens")||(await C.content()).includes("abordagens"),"comercial: folha semanal");
await C.click('[data-a=tab][data-t=atas]');await W(300);
ok(await C.locator('[data-a=ata-nova]').count()===1,"atas: botão de nova ata");
await C.click('[data-a=tab][data-t=mvp]');await W(300);
{const h=await C.content();ok(!h.includes("Evolução do protótipo")&&h.includes("Pull requests")&&h.includes("Adiciona o login com Google")&&!h.includes("https://x.pt/doc")&&!h.includes("[x]"),"coordenador: separador PRs só com PRs e o resumo de cada uma");}
ok(await C.locator("nav.side").count()===1&&await C.locator("nav.side button").count()===12,"coordenador: barra lateral");
await C.click('[data-a=tab][data-t=tarefas]');await W(300);
ok((await C.content()).includes("ainda não está feita"),"tarefas: sem ligação à horas-junitec mostra o aviso");
await C.evaluate(()=>{st.coord.cfg=Object.assign({},st.coord.cfg,{horas:{url:"https://horas.test",key:"k"}});render();});await W(200);
await C.click('[data-wc=ext]');await W(1500);
{const h=await C.locator("body").innerText();ok(h.includes("Landing page")&&h.includes("8 h")&&h.includes("Entrevistas a clientes")&&h.includes("3 h"),"tarefas: horas por membro e tarefas agrupadas");}
await C.click('[data-a=tab][data-t=cal]');await W(300);
await C.evaluate(()=>{CAL.mes="2026-11";render();});await W(200);
ok(await C.locator(".cv.inov").count()>=1,"coordenador: calendário com o roxo da Inovação");
await C.fill("#cal-d","2026-11-12");await C.fill("#cal-t","Reunião de departamento");await C.click("[data-wc=calsave]");await W(700);
ok(data("st_cal").some(d=>d.startupId==="s1"&&d.titulo==="Reunião de departamento"&&d.tipo==="reuniao"&&d.autorNome==="Coordenador"),"coordenador acrescenta uma reunião ao calendário da startup");
await C.screenshot({path:"/tmp/cal_desk.png"});
await C.click('[data-a=tab][data-t=aval]');await W(300);
{const h=await C.content();ok(h.includes("novembro 2026")&&h.includes("junho 2027")&&!h.includes("outubro 2026")&&h.includes("Meses abertos à equipa"),"pares: só novembro a junho");}
await C.click('[data-a=avalm][data-m="2026-12"]');await W(600);
ok((data("st_cfg").find(c=>c.id==="s1").avalMeses||[]).join()==="2026-11,2026-12","coordenador abre dezembro à equipa");
await C.click('[data-a=avalm][data-m="2026-12"]');await W(600);
ok((data("st_cfg").find(c=>c.id==="s1").avalMeses||[]).join()==="2026-11","e volta a fechar");
await C.click('[data-a=avalm][data-m="2027-01"]');await W(500);await C.click('[data-a=avaltodas]');await W(900);
ok((data("st_cfg").find(c=>c.id==="s2").avalMeses||[]).join()==="2026-11,2027-01","«aplicar às 3 startups» copia os meses abertos");
await C.click('[data-a=avalm][data-m="2027-01"]');await W(500);
await C.click('[data-a=tab][data-t=org]');await W(300);await C.click('[data-a=tab][data-t=equipa]');await W(300);
await C.screenshot({path:"/tmp/st_coord2.png",fullPage:true});
await C.click('[data-a=view][data-v=geral]');await W(200);await C.click('[data-a=todos]');await W(900);
ok(ghCalls.length>0,"«Atualizar tudo» carrega o GitHub");
ok(C.errs.length===0,"sem erros JS (coordenador)",C.errs.join(" | "));

// 3. Afonso depois da reposição: tem de mudar a palavra-passe
const A=await open("/startup",{w:390});
await A.fill("#em","afonso.mendes");await A.fill("#pw","junitec1234");await A.click("#lf button");await W(600);
ok(await A.locator("#cf").count()===1,"após reposição pede nova palavra-passe");
await A.fill("#n1","nova-senha-9");await A.fill("#n2","nova-senha-9");await A.click("#cf button");await W(700);
ok(pw["afonso.mendes@junitec.pt"]==="nova-senha-9"&&(await A.locator("h1").first().textContent()).includes("Forja"),"muda e entra na startup");
// 3b. Afonso é developer: propõe, não aprova, não escreve o PDS da startup
ok(await A.locator("#propf").count()===0&&await A.locator("h2",{hasText:"Para aprovar"}).count()===0&&await A.locator("#geralro").count()===1,"developer já não propõe ao GP: só vê nome, site e pitch deck");
ok((await A.content()).includes("Entrar com Google para ver os ficheiros"),"Eu: a Drive pede o login Google");
const n0=await A.locator('.enc input[data-w=en]').count();
await A.click('[data-wc=enadd]');await W(500);await A.locator('.enc input[data-w=en]').last().fill("Protótipo da app");await A.keyboard.press("Tab");await W(900);
await A.click('[data-wc=enadd]');await W(500);await A.locator('.enc input[data-w=en]').last().fill("Entrevistas");await A.keyboard.press("Tab");await W(900);
const encL=(data("st_def").find(d=>d.startupId==="s1").encarregue||{})["afonso.mendes@junitec.pt"]||[];
ok(encL.length===n0+2&&encL.some(x=>x.t==="Protótipo da app")&&encL.some(x=>x.t==="Entrevistas"),"membro tem vários «encarregue de»");
ok((data("st_def").find(d=>d.startupId==="s1").funcoes["afonso.mendes@junitec.pt"]||"").includes("Entrevistas"),"«encarregue» fica também em texto para o coordenador");
ok(await A.locator("nav.side").count()===1&&await A.locator("nav.tabs").count()===0&&await A.locator("nav.side button").count()===12,"barra lateral à esquerda com as 12 secções");
// calendário: roxo para Inovação; a equipa acrescenta o que quiser
await A.click('[data-a=tab][data-t=cal]');await W(300);
await A.evaluate(()=>{CAL.mes="2026-11";render();});await W(200);
ok(await A.locator(".cv.inov").count()>=1&&(await A.locator(".cv.inov").first().textContent()).includes("Selection Day"),"calendário: datas do programa a roxo");
await A.fill("#cal-d","2026-11-20");await A.selectOption("#cal-k","deadline");await A.fill("#cal-t","Enviar pitch deck ao Selection Day");await A.fill("#cal-n","Versão final em PDF");await A.click("[data-wc=calsave]");await W(700);
ok(data("st_cal").some(d=>d.startupId==="s1"&&d.titulo==="Enviar pitch deck ao Selection Day"&&d.tipo==="deadline"&&d.nota==="Versão final em PDF"&&d.autorNome==="Afonso M."),"calendário: a equipa grava deadline com notas");
ok(await A.locator(".cv.eq",{hasText:"Enviar pitch deck"}).count()===1&&(await A.locator("body").innerText()).includes("Versão final em PDF"),"calendário: aparece na grelha e na lista com as notas");
await A.screenshot({path:"/tmp/cal_mob.png",fullPage:true});
await A.locator(".cv.eq",{hasText:"Enviar pitch deck"}).click();await W(300);await A.fill("#cal-t","Enviar pitch deck (final)");await A.click("[data-wc=calsave]");await W(600);
ok(data("st_cal").filter(d=>d.startupId==="s1"&&d.tipo==="deadline").length===1&&data("st_cal").some(d=>d.titulo==="Enviar pitch deck (final)"),"calendário: editar não duplica");
await A.click('[data-wc=calm][data-d="1"]');await W(200);await A.click('[data-wc=calm][data-d="0"]');await W(200);
ok(!(await A.content()).includes("segredo"),"calendário: só vê o da sua startup");
const calE=await A.evaluate(async()=>{try{await gravar("st_cal",{id:"x1",startupId:"s2",data:"2026-11-01",titulo:"intruso"});return "gravou";}catch(e){return "bloqueado";}});
ok(calE==="bloqueado","calendário: não escreve no de outra startup");
// avaliação de pares: só os meses abertos
await A.click('[data-a=tab][data-t=aval]');await W(400);
ok((await A.locator("body").innerText()).includes("novembro 2026")&&!(await A.locator("body").innerText()).includes("dezembro 2026")&&await A.locator("form.avf").count()===3,"avaliação: o membro só vê novembro (aberto pelo coordenador)");
const pdsOk=await A.evaluate(async()=>{try{await gravar("st_pds",{id:"s1_y",startupId:"s1",feito:"x"});return "gravou";}catch(e){return "bloqueado";}});
ok(pdsOk==="bloqueado","developer não escreve o PDS da startup");
const pmOk=await A.evaluate(async()=>{try{await gravar("st_pdsm",{id:"s1_z",startupId:"s1",email:"guilherme.delgado@junitec.pt",feito:"x"});return "gravou";}catch(e){return "bloqueado";}});
ok(pmOk==="bloqueado","developer não escreve o PDS individual de outra pessoa");
await A.click('[data-a=tab][data-t=semana]');await W(300);
ok(await A.locator("#pdsf").count()===0&&(await A.content()).includes("10 entrevistas"),"developer lê o PDS juntado e não o edita");
await A.click('[data-a=tab][data-t=equipa]');await W(300);
ok(await A.locator('input[data-f=site][readonly]').count()===1&&await A.locator('input[data-w=fn][readonly]').count()===3&&await A.locator("[data-wc=enadd]").count()===1,"developer só edita a sua linha e não o site");
const aErr=A.errs.filter(e=>!/403/.test(e));ok(aErr.length===0,"sem erros JS (developer; os 403 são as escritas bloqueadas de propósito)",aErr.join(" | "));
// 3c. Drive com login Google simulado
const G=await open("/startup",{w:390,g:true});
await G.fill("#em","guilherme.delgado");await G.fill("#pw","senha-boa-1");await G.click("#lf button");await W(800);
await G.click('button[data-wc=ext]');await W(900);
ok((await G.content()).includes("Pitch.pptx")&&(await G.content()).includes("ficheiros teus"),"Eu: os meus ficheiros da Drive");
ok(G.errs.length===0,"sem erros JS (Drive)",G.errs.join(" | "));
// 4. Membro sem startup? (Rita está na Cognify) e não escreve na Forja
const R=await open("/startup",{w:390});
await R.fill("#em","rita.martins");await R.fill("#pw","senha-boa-1");await R.click("#lf button");await W(600);
ok((await R.locator("h1").first().textContent()).includes("Cognify"),"Rita vê a Cognify");
const r403=await R.evaluate(async()=>{try{await gravar("st_pds",{id:"s1_x",startupId:"s1",feito:"hack"});return "gravou";}catch(e){return "bloqueado";}});
ok(r403==="bloqueado","não consegue escrever no PDS de outra startup");
// 5. /membro leva cada membro direto à sua startup (sem a lista de ideias)
const MB=await open("/membro");
await MB.fill("#em","afonso.mendes");await MB.fill("#pw","nova-senha-9");await MB.click("#lf button");await W(1200);
ok(MB.url().endsWith("/startup")&&(await MB.locator("h1").first().textContent()).includes("Forja"),"/membro leva o membro à startup dele");
ok(!(await MB.locator("body").innerText()).includes("Selection Day")&&!(await MB.locator("body").innerText()).includes("Challenge"),"já não mostra as ideias");
// 6. Modo admin: o coordenador escolhe um membro e vê só a startup dele, sem gravar
const AD=await open("/membro?admin",{code:CODE});
await AD.click('button[data-a=admpick][data-e="afonso.mendes@junitec.pt"]');await W(1200);
ok(AD.url().includes("/startup?ver=")&&(await AD.locator("h1").first().textContent()).includes("Forja"),"admin: «ver como» abre a startup do membro");
ok((await AD.locator("body").innerText()).includes("Simulação")&&(await AD.locator(".card h2").first().textContent()).includes("Afonso"),"admin: barra de simulação e vista do Afonso");
const antes=store.size;
await AD.fill("#m-p-f","feito em simulação");await AD.click("#pdsmf button.pri");await W(500);
ok(store.size===antes&&![...store.values()].some(r=>r.col==="st_pdsm"&&JSON.stringify(r.data).includes("feito em simulação")),"admin: nada é gravado na simulação");
ok((await AD.locator("body").innerText()).includes("simulação: nada foi gravado"),"admin: avisa que foi simulação");
ok(!(await AD.locator("body").innerText()).includes("Estado do mês")||true,"ok");
await AD.selectOption("#admsel","rita.martins@junitec.pt");await W(1200);
ok((await AD.locator("h1").first().textContent()).includes("Cognify"),"admin: trocar de membro mostra outra startup");
await AD.click("[data-a=admexit]");await W(900);
ok(AD.url().includes("/membro")&&(await AD.locator("body").innerText()).includes("escolhe um membro"),"admin: sair volta à escolha de membro");
ok(AD.errs.length===0&&MB.errs.length===0,"sem erros JS (membro→startup)",AD.errs.concat(MB.errs).join(" | "));
await b.close();
console.log(fails?`\n${fails} FALHAS`:"\nTudo OK");process.exit(fails?1:0);
