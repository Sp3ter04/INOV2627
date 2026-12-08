/* INOV2627 · separadores partilhados do acompanhamento das startups (/startup e /coordenador/startups).
   Cada página define o objeto global `st` (com as listas def, orc, com, ev, kpi) e preenche `W`. Tudo guarda sozinho (sem botão),
   com um único pedido ao Supabase por alteração (e só depois de parares de escrever). Sem servidor, sem tempo real. */
"use strict";
const W = { coord: false, sid: () => "", cfg: () => ({}), me: () => "", email: () => "", gp: () => false, re() { }, ext: () => ({}), loadExt() { }, gOk: () => false };
/* O GP (gestor de projeto) decide os itens gerais (nome, site, pitch deck); o coordenador pode tudo. */
const podeGeral = () => W.coord || W.gp();
const papelN = p => p === "Gestor de produto" ? "Gestor de projeto" : (p || "");

/* ---------- calendário do programa (igual ao da app principal) ---------- */
const EV = [
  { id: "sd", nome: "Selection Day", data: "2026-11-27" },
  { id: "cp1", nome: "Checkpoint I", data: "2027-01-06", cp: 1 },
  { id: "mvp", nome: "MVP Day", data: "2027-02-25" },
  { id: "cp2", nome: "Checkpoint II", data: "2027-03-19", cp: 2 },
  { id: "launch", nome: "Launch Day", data: "2027-04-29" },
  { id: "cp3", nome: "Checkpoint III", data: "2027-05-11", cp: 3 },
  { id: "ud", nome: "Unicorn Day", data: "2027-05-26" }];
const PROTO = ["Só ideia", "Protótipo inicial (mockups)", "MVP funcional", "Protótipo real em teste", "Usado por clientes", "Uso em grande escala"];
const CRIT_EV = [["problema", "Problema"], ["validacao", "Validação"], ["solucao", "Solução"], ["escalabilidade", "Escalabilidade"], ["viabilidade", "Viabilidade"], ["negocio", "Business model"]];
const DEC = { continuar: ["Continuar", "ok"], pivotar: ["Pivotar", "warn"], terminar: ["Terminar", "bad"] };
const nextCp = () => EV.find(e => e.cp && e.data >= HOJE) || EV.filter(e => e.cp).slice(-1)[0];
const diasAte = d => Math.round((dOf(d) - dOf(HOJE)) / 864e5);
const eur = n => new Intl.NumberFormat("pt-PT", { style: "currency", currency: "EUR", maximumFractionDigits: 0 }).format(Number(n) || 0);
const num = v => { const t = String(v == null ? "" : v).trim().replace(/\s/g, "").replace(",", "."); return t === "" || isNaN(Number(t)) ? null : Number(t); };
const clone = o => JSON.parse(JSON.stringify(o));

/* ---------- dados da startup aberta ---------- */
const LISTA = { st_kpi: "kpi", st_def: "def", st_orc: "orc", st_com: "com", st_eval: "ev", st_cal: "cal" };
const L = col => st[LISTA[col]].filter(x => x.startupId === W.sid());
const setL = (col, d) => { const k = LISTA[col]; st[k] = st[k].filter(x => x.id !== d.id).concat(d); };
const delL = (col, id) => { const k = LISTA[col]; st[k] = st[k].filter(x => x.id !== id); };
const defDe = id => st.def.find(x => x.startupId === id) || null;
const kpisDe = id => (defDe(id) || {}).kpis || [];
const defDoc = () => { const d = defDe(W.sid()); return d ? clone(d) : { id: W.sid(), startupId: W.sid(), kpis: [], funcoes: {}, github: {}, links: [], mvp: [], proto: 0, protoLog: [], site: "", deck: "", deckData: "" }; };
const TMR = {};
function salvar(col, d, ms) {
  d.em = new Date().toISOString(); d.autor = W.me(); setL(col, d);
  clearTimeout(TMR[col + d.id]);
  TMR[col + d.id] = setTimeout(async () => { try { await gravar(col, d); toast("Guardado."); } catch (x) { toast("Não foi possível guardar: " + x.message, true); } }, ms == null ? 600 : ms);
}
const saveDef = d => salvar("st_def", d);
const encDe = (D, e) => { const l = (D.encarregue || {})[e]; if (Array.isArray(l)) return l; const f = (D.funcoes || {})[e]; return f ? [{ id: "legacy", t: f }] : []; };
const podeEnc = e => W.coord || W.gp() || lc(e) === lc(W.email());
function encHtml(D, e, can) {
  const l = encDe(D, e);
  return `<div class="enc" data-e="${esc(e)}">${l.map(x => `<div class="row" data-i="${esc(x.id)}" style="margin:0 0 4px">${can ? inp('data-w="en" placeholder="Ex.: protótipo da app, entrevistas, contactos"', x.t, "wd") + `<button type="button" class="lnk" data-wc="endel" aria-label="Tirar">✕</button>` : `<span>• ${esc(x.t)}</span>`}</div>`).join("")}${can ? `<button type="button" data-wc="enadd">+ Adicionar</button>` : l.length ? "" : `<span class="note">·</span>`}</div>`;
}
const encSave = (D, e, l) => { D.encarregue = Object.assign({}, D.encarregue || {}, { [e]: l }); D.funcoes = Object.assign({}, D.funcoes || {}, { [e]: l.map(x => x.t).filter(Boolean).join("; ") }); saveDef(D); };
const nomes = () => (W.cfg().equipa || []).map(m => m.nome);
const inp = (attrs, v, cls) => `<input class="c ${cls || ""}" ${attrs} value="${esc(v == null ? "" : v)}">`;
const sel = (attrs, opts, cur, cls) => `<select class="c ${cls || ""}" ${attrs}>${opts.map(o => { const [v, l] = Array.isArray(o) ? o : [o, o]; return `<option value="${esc(v)}" ${String(v) === String(cur == null ? "" : cur) ? "selected" : ""}>${esc(l)}</option>`; }).join("")}</select>`;
const tile = (big, l, sub) => `<div class="tl"><div class="tv">${big}</div><div class="tn">${esc(l)}</div>${sub ? `<div class="note">${sub}</div>` : ""}</div>`;

/* ---------- GitHub (partilhado: o token só existe no browser do coordenador) ---------- */
const GH_KEY = "inov-gh-token";
const repoDe = s => { s = String(s || "").trim().replace(/\.git$/, ""); const m = s.match(/github\.com\/([^/\s]+\/[^/\s#?]+)/); return m ? m[1] : (/^[\w.-]+\/[\w.-]+$/.test(s) ? s : ""); };
async function gh(path) {
  const t = lsGet(GH_KEY), r = await fetch("https://api.github.com" + path, { headers: Object.assign({ Accept: "application/vnd.github+json" }, t ? { Authorization: "Bearer " + t } : {}) });
  if (r.status === 404 || r.status === 403) throw new Error(W.coord ? (t ? "Sem acesso ao repositório (confirma o token e se foste adicionado como colaborador)." : "Repositório privado: põe o teu token GitHub em Definições.") : (t ? "Sem acesso ao repositório com o teu token (precisas de ser colaborador)." : "Repositório privado: junta o teu token GitHub em «Eu» para veres a atividade."));
  if (r.status === 401) throw new Error("Token GitHub inválido ou expirado.");
  if (!r.ok) throw new Error("GitHub respondeu " + r.status);
  return r.json();
}
const resumoTxt = (s, n) => { const t = String(s || "").replace(/<!--[\s\S]*?-->/g, " ").replace(/```[\s\S]*?```/g, " ").replace(/!?\[([^\]]*)\]\([^)]*\)/g, "$1").replace(/https?:\/\/\S+/g, "").replace(/^\s*[-*] \[[ xX]\].*$/gm, "").replace(/[#>*_`~|]/g, "").replace(/\s+/g, " ").trim(); return t.length > (n || 240) ? t.slice(0, n || 240).replace(/\s+\S*$/, "") + "…" : t; };
async function ghPeriodo(repo, de, ate) {
  const na = x => x && new Date(x) >= de && new Date(x) < ate;
  const [pulls, commits] = await Promise.all([gh(`/repos/${repo}/pulls?state=all&sort=updated&direction=desc&per_page=50`), gh(`/repos/${repo}/commits?since=${de.toISOString()}&until=${ate.toISOString()}&per_page=100`)]);
  const prs = pulls.filter(p => na(p.created_at) || na(p.merged_at) || na(p.closed_at) || na(p.updated_at))
    .map(p => ({ n: p.number, t: p.title, u: p.html_url, by: p.user ? p.user.login : "", estado: p.merged_at ? "merged" : p.draft ? "draft" : p.state, criado: na(p.created_at), merged: na(p.merged_at), corpo: resumoTxt(p.body), em: p.merged_at || p.created_at }));
  const porAutor = {}; commits.forEach(c => { const a = c.author ? c.author.login : (c.commit.author || {}).name || "?"; porAutor[a] = (porAutor[a] || 0) + 1; });
  const ult = commits[0] && commits[0].commit && commits[0].commit.author ? commits[0].commit.author.date : "";
  return { prs, commits: commits.length, porAutor, ultimo: ult };
}
const ghSemana = (repo, s) => ghPeriodo(repo, new Date(s + "T00:00:00"), new Date(addD(s, 7) + "T00:00:00"));
/* Bloco "GitHub" com resumo curto. */
function ghHtml(e, repo) {
  if (!repo) return `<div class="empty">Ainda não há repositório.${W.coord ? " Junta-o em Definições." : " O coordenador junta-o."}</div>`;
  const x = e && e.g;
  if (!x) return `<p class="note">Carrega no botão para ver PRs e commits.</p>`;
  if (x.carregar) return `<p class="note">A carregar…</p>`;
  if (x.erro) return `<p class="note" style="color:var(--bad)">${esc(x.erro)}</p>`;
  const g = x.v, merged = g.prs.filter(p => p.estado === "merged").length;
  return `<p><span class="big">${g.prs.length}</span> PRs <span class="note">(${merged} com merge)</span> · <span class="big">${g.commits}</span> commits${g.ultimo ? ` <span class="note">· último ${fDH(g.ultimo)}</span>` : ""}</p>
   ${g.prs.length ? `<ul class="acl">${g.prs.slice(0, 8).map(p => `<li><a href="${esc(p.u)}" target="_blank" rel="noopener">#${p.n} ${esc(p.t)}</a> <span class="pill ${p.estado === "merged" ? "ok" : p.estado === "open" ? "" : "mut"}">${esc(p.estado)}</span> <span class="note">${esc(p.by)}</span></li>`).join("")}</ul>${g.prs.length > 8 ? `<p class="note">+${g.prs.length - 8} PRs</p>` : ""}` : `<p class="note">Sem PRs neste período.</p>`}
   ${Object.keys(g.porAutor).length ? `<p class="note">Commits: ${Object.entries(g.porAutor).map(([a, n]) => esc(a) + " " + n).join(" · ")}</p>` : ""}`;
}

/* ====================== KPIs (folha de cálculo) ====================== */
const COMPS = ["Marca e comunicação", "Product-market fit", "Comercial", "MVP", "Organização e Hub"];
const PRIOS = ["Obrigatório", "Importante", "Mais Valia", "Objetivo Específico"];
const kGeral = k => k.tipo === "Geral";
const kEdit = k => !kGeral(k) || W.coord;
const kRow = (k, sems, val) => { const ed = kEdit(k), n = f => ed ? `<td>${inp(`data-w="kdef" data-f="${f}" inputmode="decimal" aria-label="${f}"`, k[f], "n")}</td>` : `<td class="n">${esc(k[f] == null ? "" : k[f])}</td>`;
  return `<tr data-k="${esc(k.id)}"><th class="s1">${kGeral(k) ? `<span class="pill mut">Geral</span> ${W.coord ? inp('data-w="kdef" data-f="nome" placeholder="Nome do KPI"', k.nome, "nm") : esc(k.nome)}${k.nota ? `<div class="note">${esc(k.nota)}</div>` : ""}` : `<span class="pill warn">Específico</span> ${inp('data-w="kdef" data-f="nome" placeholder="Escrevam o indicador"', k.nome, "nm")}`}</th>
  <td>${kGeral(k) ? `<span class="pill ${k.prio === "Obrigatório" ? "bad" : "mut"}">${esc(k.prio || "")}</span>` : sel('data-w="kdef" data-f="comp" aria-label="Competência"', COMPS, k.comp)}</td>
  ${["meta", "cp1", "cp2", "cp3"].map(n).join("")}${sems.map(s => `<td>${inp(`data-w="kval" data-s="${s}" inputmode="decimal" aria-label="${esc(fD(s))}"`, val(s, k.id), "n")}</td>`).join("")}<td class="kc">${kCalc(k)}</td><td>${kEdit(k) ? `<button type="button" class="lnk" data-wc="kdel" aria-label="Apagar KPI">✕</button>` : ""}</td></tr>`; };
const kAtual = k => { const ds = L("st_kpi").slice().sort((a, b) => String(b.semana).localeCompare(String(a.semana))); for (const d of ds) { const v = num((d.valores || {})[k.id]); if (v !== null) return v; } return null; };
function kCalc(k) {
  const u = kAtual(k), cp = nextCp(), m = num(k["cp" + cp.cp]) !== null ? num(k["cp" + cp.cp]) : num(k.meta);
  const p = m && u !== null ? Math.max(0, Math.min(100, Math.round(u / m * 100))) : null;
  return `<b>${u === null ? "·" : esc(u)}</b>${p === null ? "" : ` <span class="pg"><i style="width:${p}%"></i></span> ${p}%`}`;
}
function pKpis() {
  const D = defDoc(), kp = D.kpis || [], off = W.kOff || 0, sems = [], cp = nextCp();
  for (let i = 7; i >= 0; i--) sems.push(addD(SEM_ATUAL, -7 * (i + off)));
  const docs = L("st_kpi"), val = (s, k) => { const d = docs.find(x => x.semana === s); const v = d && d.valores ? d.valores[k] : ""; return v == null ? "" : v; };
  return `<div class="card"><h2>KPIs</h2><p class="note">Folha de cálculo: escreve nos quadrados e guarda sozinho. Próximo checkpoint: <b>${esc(cp.nome)} · ${fD(cp.data)}</b>. A barra compara o valor atual com a meta desse checkpoint (ou com a meta final, se não houver). Os KPIs <b>gerais</b> são iguais para todas as startups (só o coordenador muda as metas). Nos <b>específicos</b> a equipa escolhe o indicador e a meta. Entregáveis: 0 a 100 (%). Contagens: o número.</p>
  <div class="row" style="margin:6px 0"><button type="button" data-wc="kold">‹ Semanas anteriores</button>${off ? `<button type="button" data-wc="know">Voltar ao atual</button>` : ""}<span class="sp"></span><button type="button" class="pri" data-wc="kadd">+ KPI específico</button></div>
  ${kp.length ? `<div class="tw"><table class="sheet"><thead><tr><th class="s1">KPI</th><th>Prioridade / competência</th><th>Meta final</th><th>CP I</th><th>CP II</th><th>CP III</th>${sems.map(s => `<th class="${s === SEM_ATUAL ? "cur" : ""}">${esc(fD(s))}</th>`).join("")}<th>Atual</th><th></th></tr></thead><tbody>
   ${[...COMPS, ""].map(c => { const g = kp.filter(k => (COMPS.includes(k.comp) ? k.comp : "") === c).sort((x, y) => (kGeral(y) ? 1 : 0) - (kGeral(x) ? 1 : 0)); return g.length ? `<tr class="ban"><th colspan="17">${esc(c || "Outros")}</th></tr>` + g.map(k => kRow(k, sems, val)).join("") : ""; }).join("")}</tbody></table></div>` : `<div class="empty">Ainda não há KPIs. Carrega em «+ KPI» (ex.: Entrevistas de validação, Utilizadores, Pilotos).</div>`}</div>`;
}

/* ====================== Comercial (semanal, antes da reunião) ====================== */
const COM = [["abordagens", "Abordagens"], ["reunioes", "Reuniões"], ["leads", "Leads"], ["respostas", "Responderam"], ["vendas", "Vendas"], ["valor", "Valor vendas (€)"]];
const pct = (a, b) => b ? Math.round(a / b * 100) + "%" : "·";
function comTot() {
  const T = {}; COM.forEach(([k]) => T[k] = 0); L("st_com").forEach(d => COM.forEach(([k]) => T[k] += num(d[k]) || 0));
  return `<div id="comtot" class="tiles">${tile(T.abordagens, "Abordagens")}${tile(T.respostas, "Responderam", pct(T.respostas, T.abordagens) + " das abordagens")}${tile(T.reunioes, "Reuniões", pct(T.reunioes, T.abordagens) + " das abordagens")}${tile(T.leads, "Leads", pct(T.leads, T.reunioes) + " das reuniões")}${tile(T.vendas, "Vendas", pct(T.vendas, T.leads) + " das leads")}${tile(eur(T.valor), "Valor vendido")}</div>`;
}
function pCom() {
  const docs = L("st_com"), sems = []; for (let i = 0; i < 12; i++) sems.push(addD(SEM_ATUAL, -7 * i));
  const por = s => docs.find(x => x.semana === s) || {}, vazio = s => !COM.some(([k]) => por(s)[k] !== undefined && por(s)[k] !== "" && por(s)[k] !== null);
  return `<div class="card"><h2>Comercial</h2><p class="note">Preenchem antes da reunião semanal, uma linha por semana. Os totais e as taxas atualizam sozinhos.</p>
  ${vazio(SEM_ATUAL) ? `<p><span class="pill warn">A semana atual ainda está por preencher</span></p>` : ""}${comTot()}
  <div class="tw"><table class="sheet"><thead><tr><th class="s1">Semana</th>${COM.map(([, l]) => `<th>${l}</th>`).join("")}<th>Notas</th></tr></thead><tbody>
  ${sems.map(s => { const d = por(s); return `<tr data-s="${s}" class="${s === SEM_ATUAL ? "cur" : ""}"><th class="s1">${esc(semLbl(s))}${s === SEM_ATUAL ? ` <span class="pill">esta</span>` : ""}</th>${COM.map(([k]) => `<td>${inp(`data-w="com" data-f="${k}" inputmode="decimal" aria-label="${k}"`, d[k], "n")}</td>`).join("")}<td>${inp('data-w="com" data-f="notas" aria-label="Notas"', d.notas, "wd")}</td></tr>`; }).join("")}</tbody></table></div></div>`;
}

/* ====================== Orçamento ====================== */
const TOM = ["", "Startup (conta)", "JUNITEC"];
const PACOTES = [["Fundo Maneio", 200], ["Eventos e Hackathons", 200], ["Merchandising", 150], ["Subscrições e Software", 140], ["Jantar de Projeto", 60]];
const CATS_ORC = PACOTES.map(p => p[0]), limPac = c => (PACOTES.find(p => p[0] === c) || [0, null])[1];
const planoDe = c => L("st_orc").filter(o => o.tipo === "plano" && o.cat === c);
function orcPacotes() {
  const tot = PACOTES.reduce((a, p) => a + p[1], 0), sem = L("st_orc").filter(o => o.tipo === "plano" && !CATS_ORC.includes(o.cat) && (num(o.valor) || num(o.real)));
  return `<div id="orcpac" class="card"><h2>Pacotes do orçamento · ${eur(tot)}</h2><p class="note">O plano de gastos tem de caber nestes 5 pacotes. Se tentares planear mais do que o pacote tem, o valor fica no que sobra.</p>
   <div class="tw"><table class="sheet"><thead><tr><th>Pacote</th><th>Limite</th><th>Planeado</th><th>Gasto real</th><th>Por planear</th><th></th></tr></thead><tbody>${PACOTES.map(([c, l]) => { const R = planoDe(c), pl = R.reduce((a, o) => a + (num(o.valor) || 0), 0), re = R.reduce((a, o) => a + (num(o.real) || 0), 0), ex = re > l;
     return `<tr><th class="s1">${esc(c)}</th><td class="kc">${eur(l)}</td><td class="kc">${eur(pl)}</td><td class="kc"${ex ? ' style="color:var(--bad);font-weight:800"' : ""}>${eur(re)}</td><td class="kc">${eur(l - pl)}</td><td><span class="pg"><i style="width:${Math.min(100, Math.round(Math.max(pl, re) / l * 100))}%${ex ? ";background:var(--bad)" : ""}"></i></span>${ex ? ` <span class="pill bad">passa ${eur(re - l)}</span>` : ""}</td></tr>`; }).join("")}</tbody></table></div>
   ${sem.length ? `<p class="note" style="color:var(--bad)">${sem.length} linha(s) do plano sem pacote válido: escolhe um dos 5 pacotes.</p>` : ""}</div>`;
}
function limitaPlano(d) {
  const l = limPac(d.cat), v = num(d.valor); if (l === null || v === null) return false;
  const livre = Math.max(0, l - planoDe(d.cat).filter(o => o.id !== d.id).reduce((a, o) => a + (num(o.valor) || 0), 0));
  if (v > livre) { d.valor = livre; toast(`O pacote «${d.cat}» só tem mais ${eur(livre)} por planear (limite ${eur(l)}).`, true); return true; } return false;
}
const PARCS = ["1ª parcela", "2ª parcela", "3ª parcela"], PLANO_EST = ["Planeado", "Pedido ao coordenador", "Aprovado", "Gasto"];
const ORC = {
  plano: { t: "Plano de gastos por pacote (750 € em 3 parcelas de 250 €)", ph: "O que vão gastar", novo: { cat: "", parcela: "1ª parcela", resp: "", estado: "Planeado", real: null } },
  parcela: { t: "Parcelas da JUNITEC", ph: "Ex.: Parcela 1 (Checkpoint I)", est: ["prevista", "desbloqueada", "recebida"], novo: { estado: "prevista" } },
  despesa: { t: "Despesas", ph: "O que se pagou", novo: { reemb: true } },
  premio: { t: "Prémios e grants", ph: "Prémio ou grant", est: ["candidatura", "ganho", "recebido"], novo: { estado: "candidatura" } },
  cliente: { t: "Clientes (receitas)", ph: "Cliente", est: ["proposta", "faturado", "pago"], novo: { estado: "proposta" } },
  invest: { t: "Investimento externo", ph: "Investidor", est: ["em conversa", "prometido", "recebido"], novo: { estado: "em conversa" } }
};
function orcCalc() {
  const O = L("st_orc"), T = { parc: 0, parcRec: 0, parcDes: 0, desp: 0, naoReemb: 0, porReemb: 0, jaReemb: 0, premios: 0, premRec: 0, cli: 0, cliPago: 0, inv: 0, invRec: 0, saidas: 0, entradas: 0 }, dev = {};
  O.forEach(o => { const v = num(o.valor) || 0;
    if (o.tipo === "parcela") { T.parc += v; if (o.estado === "recebida") T.parcRec += v; if (o.estado === "desbloqueada") T.parcDes += v; }
    else if (o.tipo === "despesa") { T.desp += v; if (!o.reemb) T.naoReemb += v; else if (o.feito) T.jaReemb += v; else { T.porReemb += v; const a = o.a || o.pagoPor || "sem nome"; dev[a] = (dev[a] || 0) + v; }
      if (!o.pagoPor || /^Startup/.test(o.pagoPor) || (o.reemb && o.feito)) T.saidas += v; }
    else if (o.tipo === "premio") { if (o.estado !== "candidatura") T.premios += v; if (o.estado === "recebido") T.premRec += v; }
    else if (o.tipo === "cliente") { if (o.estado !== "proposta") T.cli += v; if (o.estado === "pago") T.cliPago += v; }
    else if (o.tipo === "invest") { if (o.estado !== "em conversa") T.inv += v; if (o.estado === "recebido") T.invRec += v; } });
  T.plan = 0; T.planReal = 0; T.porParc = {}; PARCS.forEach(p => T.porParc[p] = 0);
  O.filter(o => o.tipo === "plano").forEach(o => { const v = num(o.valor) || 0; T.plan += v; T.planReal += num(o.real) || 0; if (T.porParc[o.parcela] !== undefined) T.porParc[o.parcela] += v; });
  T.entradas = T.parcRec + T.premRec + T.cliPago + T.invRec; T.dev = dev; return T;
}
function orcTiles() {
  const T = orcCalc(), dv = Object.entries(T.dev);
  const base = Math.max(T.parc, 750), pp = PARCS.map(p => `${p.slice(0, 2)} ${eur(T.porParc[p])}/250`).join(" · "), exc = PARCS.some(p => T.porParc[p] > 250);
  return `<div id="orctiles" class="tiles">${tile(eur(T.plan), "Plano de gastos", `${exc ? "⚠ uma parcela passa os 250 € · " : ""}${pp}`)}${tile(eur(base - T.plan), "Por atribuir", `de ${eur(base)} · gasto real do plano ${eur(T.planReal)}`)}${tile(eur(T.parcRec), "Recebido da JUNITEC", `de ${eur(T.parc)} previstos${T.parcDes ? ` · ${eur(T.parcDes)} desbloqueados` : ""}`)}${tile(eur(T.desp), "Despesas", `${eur(T.naoReemb)} não reembolsáveis`)}${tile(eur(T.porReemb), "Por reembolsar", dv.length ? dv.map(([a, v]) => esc(a) + " " + eur(v)).join(" · ") : "nada em falta")}${tile(eur(T.jaReemb), "Já reembolsado")}${tile(eur(T.premios), "Prémios e grants", `${eur(T.premRec)} já recebidos`)}${tile(eur(T.cli), "Clientes", `${eur(T.cliPago)} já pagos`)}${tile(eur(T.inv), "Investimento externo", `${eur(T.invRec)} já recebido`)}${tile(eur(T.entradas - T.saidas), "Saldo de caixa (estimado)", "recebido − pago pela startup e reembolsos feitos")}</div>`;
}
function orcLinha(o) {
  const c = ORC[o.tipo], pes = [...TOM, ...nomes()];
  if (o.tipo === "plano") return `<tr data-id="${esc(o.id)}"><td>${sel('data-w="oc" data-f="cat" aria-label="Pacote"', ["", ...CATS_ORC, ...(o.cat && !CATS_ORC.includes(o.cat) ? [[o.cat, "(sem pacote) " + o.cat]] : [])], o.cat)}</td><td>${inp(`data-w="oc" data-f="desc" placeholder="${esc(c.ph)}"`, o.desc, "wd")}</td><td>${sel('data-w="oc" data-f="resp" aria-label="Responsável"', ["", ...nomes(), "Todos"], o.resp)}</td><td>${sel('data-w="oc" data-f="parcela" aria-label="Parcela"', PARCS, o.parcela)}</td><td>${inp('data-w="oc" data-f="valor" inputmode="decimal" aria-label="Valor planeado em euros"', o.valor, "n")}</td><td>${inp('data-w="oc" data-f="real" inputmode="decimal" aria-label="Gasto real em euros"', o.real, "n")}</td><td>${sel('data-w="oc" data-f="estado" aria-label="Estado"', PLANO_EST, o.estado)}</td><td><button type="button" class="lnk" data-wc="odel" aria-label="Apagar linha">✕</button></td></tr>`;
  const base = `<td>${inp('data-w="oc" data-f="data" type="date"', o.data)}</td><td>${inp(`data-w="oc" data-f="desc" placeholder="${esc(c.ph)}"`, o.desc, "wd")}</td><td>${inp('data-w="oc" data-f="valor" inputmode="decimal" aria-label="Valor em euros"', o.valor, "n")}</td>`;
  const extra = o.tipo === "despesa"
    ? `<td>${sel('data-w="oc" data-f="pagoPor" aria-label="Pago por"', pes, o.pagoPor)}</td><td class="ctr"><input type="checkbox" data-w="oc" data-f="reemb" ${o.reemb ? "checked" : ""} aria-label="Reembolsável"></td><td class="ctr"><input type="checkbox" data-w="oc" data-f="feito" ${o.feito ? "checked" : ""} aria-label="Já reembolsada"></td><td>${sel('data-w="oc" data-f="a" aria-label="Reembolsar a"', pes, o.a)}</td>`
    : `<td>${sel('data-w="oc" data-f="estado" aria-label="Estado"', c.est, o.estado)}</td>`;
  return `<tr data-id="${esc(o.id)}">${base}${extra}<td><button type="button" class="lnk" data-wc="odel" aria-label="Apagar linha">✕</button></td></tr>`;
}
function pOrc() {
  const O = L("st_orc");
  return `<div class="card"><h2>Orçamento</h2><p class="note">Investimento da JUNITEC por parcelas, despesas (reembolsadas ou não, e a quem), prémios, clientes e investimento externo. Guarda sozinho.</p>${orcTiles()}</div>` + orcPacotes() +
    Object.entries(ORC).map(([tp, c]) => { const rows = O.filter(o => o.tipo === tp).sort((a, b) => tp === "plano" ? PARCS.indexOf(a.parcela) - PARCS.indexOf(b.parcela) || String(a.cat).localeCompare(String(b.cat)) : String(a.data).localeCompare(String(b.data)));
      return `<div class="card"><div class="row" style="margin:0 0 6px"><h2 style="margin:0">${c.t}</h2><span class="sp"></span><button type="button" data-wc="oadd" data-t="${tp}">+ Linha</button></div>
      ${rows.length ? `<div class="tw"><table class="sheet"><thead><tr>${tp === "plano" ? "<th>Pacote</th><th>Descrição</th><th>Responsável</th><th>Parcela</th><th>Planeado €</th><th>Gasto real €</th><th>Estado</th>" : `<th>Data</th><th>${tp === "despesa" ? "Descrição" : "Descrição / origem"}</th><th>€</th>${tp === "despesa" ? "<th>Pago por</th><th>Reembolsável</th><th>Já reembolsada</th><th>Reembolsar a</th>" : "<th>Estado</th>"}`}<th></th></tr></thead><tbody>${rows.map(orcLinha).join("")}</tbody></table></div>` : `<p class="note">Sem linhas.</p>`}</div>`; }).join("");
}

/* ====================== Checkpoints e eventos ====================== */
function evBloco(e) {
  const ev = L("st_eval").find(x => x.evento === e.id), d = diasAte(e.data), passou = d < 0;
  const kp = kpisDe(W.sid());
  const crit = ev && ev.criterios ? CRIT_EV.filter(([k]) => ev.criterios[k]) : [];
  const pitch = ev && ev.pitch ? Object.entries(ev.pitch) : [];
  const pill = passou ? `<span class="pill mut">há ${-d} dias</span>` : d === 0 ? `<span class="pill ok">hoje</span>` : `<span class="pill ${d <= 14 ? "warn" : ""}">daqui a ${d} dias</span>`;
  const cpTab = e.cp && kp.length ? `<h3>KPIs: meta e valor atual</h3><div class="tw"><table><thead><tr><th>KPI</th><th>Meta</th><th>Atual</th><th></th></tr></thead><tbody>${kp.map(k => { const m = num(k["cp" + e.cp]), u = kAtual(k), p = m && u !== null ? Math.round(u / m * 100) : null; return `<tr><th>${esc(k.nome)}</th><td>${m === null ? "·" : esc(m)}</td><td>${u === null ? "·" : esc(u)}</td><td>${p === null ? "" : `<span class="pill ${p >= 100 ? "ok" : p >= 60 ? "warn" : "bad"}">${p}%</span>`}</td></tr>`; }).join("")}</tbody></table></div>` : "";
  const coordF = W.coord ? `<h3>Decisão do coordenador <span class="note">(visível à equipa)</span></h3>
    <div class="row2"><div><label>Decisão</label>${sel(`data-w="ev" data-e="${e.id}" data-f="decisao"`, [["", "—"], ...Object.entries(DEC).map(([k, v]) => [k, v[0]])], ev && ev.decisao)}</div><div><label>Budget desbloqueado (€)</label>${inp(`data-w="ev" data-e="${e.id}" data-f="budget" inputmode="decimal"`, ev && ev.budget)}</div></div>
    <label>Resultado ou prémio</label>${inp(`data-w="ev" data-e="${e.id}" data-f="resultado"`, ev && ev.resultado)}
    <label>Feedback para a equipa</label><textarea data-w="ev" data-e="${e.id}" data-f="feedback" placeholder="O que correu bem, o que melhorar, o que esperar até ao próximo checkpoint">${esc((ev && ev.feedback) || "")}</textarea>`
    : (ev && (ev.decisao || ev.budget || ev.resultado || ev.feedback) ? `<h3>Decisão</h3><p>${ev.decisao ? `<span class="pill ${DEC[ev.decisao][1]}">${DEC[ev.decisao][0]}</span> ` : ""}${ev.budget ? `Budget desbloqueado: <b>${eur(ev.budget)}</b> ` : ""}${ev.resultado ? `· ${esc(ev.resultado)}` : ""}</p>${ev.feedback ? `<p>${brl(ev.feedback)}</p>` : ""}` : "");
  return `<div class="card ev"><div class="row" style="margin:0 0 6px"><h2 style="margin:0">${esc(e.nome)}</h2><span class="note">${fD(e.data)}</span>${pill}${ev && ev.media != null ? `<span class="sp"></span><span class="big">${String(ev.media).replace(".", ",")}</span><span class="note">/5 · ${ev.n} avaliações</span>` : ""}</div>
   ${ev && crit.length ? `<h3>Pontuação por critério</h3>${crit.map(([k, l]) => { const c = ev.criterios[k]; return `<div class="hb"><span>${l}</span><span class="t"><i class="${c.media >= 3.5 ? "ok" : c.media >= 2.5 ? "warn" : "bad"}" style="width:${Math.round(c.media / 5 * 100)}%"></i></span><b>${String(c.media).replace(".", ",")}</b></div>`; }).join("")}` : ""}
   ${pitch.length ? `<h3>Pitch por pessoa <span class="note">(média do júri)</span></h3><p>${pitch.map(([n, v]) => esc(n) + " <b>" + String(v).replace(".", ",") + "</b>").join(" · ")}</p>` : ""}
   ${ev && (ev.comentarios || []).length ? `<h3>Feedback do júri <span class="note">(anónimo)</span></h3><ul class="fb">${ev.comentarios.map(c => `<li>${brl(c)}</li>`).join("")}</ul>` : ""}
   ${!ev && !W.coord ? `<p class="note">${passou ? "Ainda sem avaliação registada." : "A avaliação aparece aqui depois do evento."}</p>` : ""}${cpTab}${coordF}</div>`;
}
const pEventos = () => `<div class="card"><h2>Checkpoints e eventos</h2><p class="note">Pontuações e feedback de cada checkpoint e evento. Só a vossa equipa e o coordenador veem isto.</p></div>` + [...EV].reverse().filter(e => diasAte(e.data) < 0).concat(EV.filter(e => diasAte(e.data) >= 0)).map(evBloco).join("");

/* ====================== MVP ====================== */
function pPRs() {
  const repo = repoDe(W.cfg().repo), e = W.ext(), x = e && e.g, g = x && x.v;
  const topo = `<div class="row" style="margin:0 0 6px"><h2 style="margin:0">Pull requests</h2>${repo ? `<a href="https://github.com/${esc(repo)}" target="_blank" rel="noopener">${esc(repo)}</a>` : ""}<span class="sp"></span>${repo ? `<button type="button" class="pri" data-wc="ext">Ver PRs</button>` : ""}</div>${semNav(st.sem)}`;
  if (!repo) return `<div class="card">${topo}<div class="empty">Ainda não há repositório. Junta-o em Definições.</div></div>`;
  if (!x) return `<div class="card">${topo}<p class="note">Carrega em «Ver PRs» para ver as PRs desta semana.</p></div>`;
  if (x.carregar) return `<div class="card">${topo}<p class="note">A carregar…</p></div>`;
  if (x.erro) return `<div class="card">${topo}<p class="note" style="color:var(--bad)">${esc(x.erro)}</p></div>`;
  const merged = g.prs.filter(p => p.estado === "merged").length, abertas = g.prs.filter(p => p.estado === "open" || p.estado === "draft").length;
  return `<div class="card">${topo}<p style="margin-top:8px"><span class="big">${g.prs.length}</span> PRs <span class="note">· ${merged} com merge · ${abertas} abertas</span></p>
   ${g.prs.length ? `<ul class="acl prs">${g.prs.map(p => `<li><a href="${esc(p.u)}" target="_blank" rel="noopener">#${p.n} ${esc(p.t)}</a> <span class="pill ${p.estado === "merged" ? "ok" : p.estado === "open" ? "" : "mut"}">${esc(p.estado)}</span> <span class="note">${esc(p.by)}${p.em ? " · " + fDH(p.em) : ""}</span><div class="prx">${p.corpo ? esc(p.corpo) : `<span class="note">Sem descrição.</span>`}</div></li>`).join("")}</ul>` : `<p class="note">Sem PRs nesta semana.</p>`}</div>`;
}
function pMvp() {
  if (W.coord) return pPRs();
  const D = defDoc(), lvl = D.proto || 0, mvp = EV.find(e => e.id === "mvp"), repo = repoDe(W.cfg().repo), e = W.ext(), ml = D.mvp || [];
  return `<div class="card"><h2>Evolução do protótipo</h2><p class="note">Carrega na fase em que a startup está. MVP Day: <b>${fD(mvp.data)}</b> (${diasAte(mvp.data) < 0 ? "já passou" : "daqui a " + diasAte(mvp.data) + " dias"}).</p>
   <div class="steps">${PROTO.map((p, i) => `<button type="button" class="${i < lvl ? "done" : i === lvl ? "cur" : ""}" data-wc="proto" data-v="${i}">${i + 1}. ${esc(p)}</button>`).join("")}</div>
   ${(D.protoLog || []).length ? `<p class="note">${D.protoLog.slice(-3).reverse().map(l => fD(l.d) + ": " + esc(PROTO[l.nivel])).join(" · ")}</p>` : ""}</div>
  <div class="card"><div class="row" style="margin:0 0 6px"><h2 style="margin:0">GitHub</h2>${repo ? `<a href="https://github.com/${esc(repo)}" target="_blank" rel="noopener">${esc(repo)}</a>` : ""}<span class="sp"></span>${repo ? `<button type="button" class="pri" data-wc="ext">Ver o que mudou</button>` : ""}</div>
   ${semNav(st.sem)}<div style="margin-top:8px">${ghHtml(e, repo)}</div></div>
  <div class="card"><h2>Lista do MVP</h2><p class="note">O que falta para o MVP estar pronto. Marca o que já está feito.</p>
   ${ml.length ? `<ul class="acl">${ml.map(m => `<li data-m="${esc(m.id)}"><label class="ck"><input type="checkbox" data-w="mv" data-f="feito" ${m.feito ? "checked" : ""}></label> ${inp('data-w="mv" data-f="t" placeholder="Funcionalidade ou tarefa"', m.t, "wd")} <button type="button" class="lnk" data-wc="mdel" aria-label="Apagar">✕</button></li>`).join("")}</ul>` : `<p class="note">Sem itens.</p>`}
   <div class="row"><button type="button" data-wc="madd">+ Item</button><span class="note">${ml.filter(m => m.feito).length}/${ml.length} feitos</span></div></div>`;
}

/* ====================== Organização interna (Drive e links) ====================== */
function driveHtml(e, pasta) {
  if (!pasta) return `<div class="empty">Ainda não há pasta da Drive.${W.coord ? " Junta o link em Definições." : " O coordenador junta-a."}</div>`;
  if (!W.gOk()) return `<button type="button" class="pri" data-a="google">Entrar com Google para ver alterações</button>`;
  const x = e && e.d; if (!x) return `<p class="note">Carrega em «Ver o que mudou».</p>`;
  if (x.carregar) return `<p class="note">A carregar…</p>`;
  if (x.erro) return `<p class="note" style="color:var(--bad)">${esc(x.erro)}</p>`;
  const Lx = x.v, novos = Lx.filter(f => f.novo).length;
  return Lx.length ? `<p><span class="big">${Lx.length}</span> ficheiros alterados <span class="note">(${novos} novos)</span></p><ul class="acl">${Lx.slice(0, 8).map(f => `<li><a href="${esc(f.u)}" target="_blank" rel="noopener">${esc(f.nome)}</a> ${f.novo ? `<span class="pill ok">novo</span>` : ""} <span class="note">${esc(f.quem)} · ${fDH(f.em)}</span></li>`).join("")}</ul>${Lx.length > 8 ? `<details><summary class="note">+${Lx.length - 8} ficheiros</summary><ul class="acl">${Lx.slice(8, 60).map(f => `<li><a href="${esc(f.u)}" target="_blank" rel="noopener">${esc(f.nome)}</a> <span class="note">${esc(f.quem)} · ${fDH(f.em)}</span></li>`).join("")}</ul></details>` : ""}` : `<p class="note">Nada alterado neste período.</p>`;
}
function pOrg() {
  const D = defDoc(), c = W.cfg(), links = D.links || [], pasta = c.drive;
  return `<div class="card"><div class="row" style="margin:0 0 6px"><h2 style="margin:0">Drive</h2>${c.drive ? `<a href="${esc(c.drive)}" target="_blank" rel="noopener">Abrir pasta</a>` : ""}<span class="sp"></span>${c.drive && W.gOk() ? `<button type="button" class="pri" data-wc="ext">Ver o que mudou</button>` : ""}</div>
   ${semNav(st.sem)}<div style="margin-top:8px">${driveHtml(W.ext(), pasta)}</div></div>
  <div class="card"><h2>Links úteis</h2><p class="note">Tudo o que a equipa precisa de encontrar depressa: Figma, Notion, contratos, calendário, contactos.</p>
   ${links.length ? `<div class="tw"><table class="sheet"><thead><tr><th>Nome</th><th>Link</th><th></th></tr></thead><tbody>${links.map(l => `<tr data-l="${esc(l.id)}"><td>${inp('data-w="lk" data-f="nome" placeholder="Ex.: Figma"', l.nome)}</td><td>${inp('data-w="lk" data-f="url" placeholder="https://…"', l.url, "wd")}</td><td>${/^https?:\/\//.test(l.url || "") ? `<a href="${esc(l.url)}" target="_blank" rel="noopener">abrir</a>` : ""} <button type="button" class="lnk" data-wc="ldel" aria-label="Apagar">✕</button></td></tr>`).join("")}</tbody></table></div>` : `<p class="note">Sem links.</p>`}
   <div class="row"><button type="button" data-wc="ladd">+ Link</button></div></div>`;
}

/* ====================== Equipa (definições da startup) ====================== */
function pEquipa() {
  const D = defDoc(), c = W.cfg(), eq = c.equipa || [], f = D.funcoes || {}, g = D.github || {}, geral = podeGeral(), ro = geral ? "" : "readonly";
  const lk = u => /^https?:\/\//.test(u || "") ? ` <a href="${esc(u)}" target="_blank" rel="noopener">abrir</a>` : "";
  const ed = m => W.coord || W.gp() || lc(m.email) === lc(W.email()) ? "" : "readonly";
  return `<div class="card"><h2>Equipa e responsabilidades</h2><p class="note">Quem é o GP (gestor de projeto) e no que cada pessoa está a trabalhar agora. Cada um edita a sua linha; o GP e o coordenador editam todas.</p>
   <div class="tw"><table class="sheet"><thead><tr><th>Membro</th><th>Papel</th><th>Está encarregue de (agora)</th><th>GitHub</th></tr></thead><tbody>
   ${eq.map(m => `<tr data-e="${esc(m.email)}"><th>${esc(m.nome)}${m.gp ? ` <span class="pill">GP</span>` : ""}</th><td>${esc(m.gp ? "Gestor de projeto" : papelN(m.papel))}</td><td>${encHtml(D, m.email, podeEnc(m.email))}</td><td>${inp(`data-w="fn" data-f="g" placeholder="utilizador" ${ed(m)}`, g[m.email] || m.github)}</td></tr>`).join("")}</tbody></table></div></div>
  <div class="card"><h2>Site e pitch deck</h2>${geral ? "" : `<p class="note">Só o GP altera estes campos. Podes vê-los aqui; é o GP que os atualiza.</p>`}
   <div class="row2"><div><label>Site</label>${inp(`data-w="sd" data-f="site" placeholder="https://…" ${ro}`, D.site)}${lk(D.site)}</div>
   <div><label>Pitch deck (link)</label>${inp(`data-w="sd" data-f="deck" placeholder="https://…" ${ro}`, D.deck)}${lk(D.deck)}</div></div>
   <div class="row2"><div><label>Pitch deck atualizado em</label>${inp(`data-w="sd" data-f="deckData" type="date" ${ro}`, D.deckData)}</div><div></div></div></div>`;
}

/* ====================== Calendário ====================== */
const CAL_K = [["reuniao", "Reunião de departamento"], ["deadline", "Deadline"], ["evento", "Evento"], ["outro", "Outro"]];
const calK = k => (CAL_K.find(x => x[0] === k) || CAL_K[3])[1];
const CAL = { mes: mesDe(HOJE), ed: null, dia: null };
const calItens = () => EV.map(e => ({ id: "ev_" + e.id, data: e.data, titulo: e.nome, inov: true })).concat(L("st_cal").map(x => Object.assign({ eq: true }, x)));
function pCal() {
  const m = CAL.mes, p = dOf(m + "-01"), ini = addD(m + "-01", -((p.getDay() + 6) % 7)), todos = calItens(), doMes = todos.filter(x => mesDe(x.data) === m).sort((a, b) => a.data.localeCompare(b.data) || (a.inov ? -1 : 1));
  const ed = CAL.ed && L("st_cal").find(x => x.id === CAL.ed), f = ed || { data: CAL.dia || HOJE, titulo: "", tipo: "reuniao", nota: "" };
  let g = ["Seg", "Ter", "Qua", "Qui", "Sex", "Sáb", "Dom"].map(x => `<div class="h">${x}</div>`).join("");
  for (let i = 0; i < 42; i++) {
    const d = addD(ini, i); if (i >= 35 && mesDe(d) !== m) break;
    const it = todos.filter(x => x.data === d);
    g += `<div class="d${mesDe(d) !== m ? " o" : ""}${d === HOJE ? " t" : ""}"><button type="button" class="n" data-wc="caldia" data-d="${d}" aria-label="Adicionar em ${d}">${Number(d.slice(8))}</button>${it.map(x => x.inov ? `<span class="cv inov" title="Inovação">${esc(x.titulo)}</span>` : `<button type="button" class="cv eq" data-wc="caled" data-id="${esc(x.id)}" title="${esc(calK(x.tipo))}">${esc(x.titulo)}</button>`).join("")}</div>`;
  }
  return `<div class="card"><div class="row" style="margin:0 0 10px"><h2 style="margin:0">${esc(mesLbl(m))}</h2><span class="sp"></span><button type="button" data-wc="calm" data-d="-1" aria-label="Mês anterior">←</button><button type="button" data-wc="calm" data-d="0">Hoje</button><button type="button" data-wc="calm" data-d="1" aria-label="Mês seguinte">→</button></div>
   <p class="note" style="margin:0 0 8px"><span class="pill inov">Inovação</span> datas do programa · <span class="pill">Equipa</span> o que a equipa acrescenta (clica para editar)</p><div class="cal">${g}</div></div>
   <div class="card" id="calf"><h2>${ed ? "Editar" : "Adicionar à agenda"}</h2><p class="note">Reuniões de departamento, prazos para enviar coisas para eventos, o que quiserem. Toda a equipa vê e pode editar.</p>
    <div class="row2"><div><label for="cal-d">Data</label><input id="cal-d" type="date" value="${esc(f.data)}"></div><div><label for="cal-k">Tipo</label><select id="cal-k">${CAL_K.map(([v, l]) => `<option value="${v}" ${v === f.tipo ? "selected" : ""}>${l}</option>`).join("")}</select></div></div>
    <label for="cal-t">Título</label><input id="cal-t" value="${esc(f.titulo)}" placeholder="Ex.: Reunião de departamento, enviar pitch deck ao Unicorn Day">
    <label for="cal-n">Notas</label><textarea id="cal-n" style="min-height:70px" placeholder="Detalhes, links, quem faz o quê">${esc(f.nota || "")}</textarea>
    <div class="row end">${ed ? `<button type="button" class="danger" data-wc="caldel">Apagar</button><button type="button" data-wc="calcan">Cancelar</button>` : ""}<button type="button" class="pri" data-wc="calsave">${ed ? "Guardar alterações" : "Adicionar"}</button></div></div>
   <div class="card"><h2>${esc(mesLbl(m))} em lista</h2>${doMes.length ? `<ul class="acl">${doMes.map(x => `<li><b>${fD(x.data)}</b> · ${x.inov ? `<span class="pill inov">Inovação</span>` : `<span class="pill">${esc(calK(x.tipo))}</span>`} ${esc(x.titulo)}${x.eq ? ` <button type="button" class="lnk" data-wc="caled" data-id="${esc(x.id)}">editar</button>` : ""}${x.nota ? `<div class="prx">${brl(x.nota)}</div>` : ""}${x.eq && x.autorNome ? `<div class="note">${esc(x.autorNome)}</div>` : ""}</li>`).join("")}</ul>` : `<div class="empty">Nada marcado neste mês.</div>`}</div>`;
}
const sideNav = (grupos, cur) => `<nav class="side" aria-label="Secções">${grupos.map(([g, it]) => `<div class="sg"><div class="sgt">${esc(g)}</div>${it.map(([k, l]) => `<button type="button" data-a="tab" data-t="${k}" ${cur === k ? 'aria-current="page"' : ""}>${esc(l)}</button>`).join("")}</div>`).join("")}</nav>`;

/* ====================== painéis e eventos ====================== */
const PAINEL = { cal: pCal, eventos: pEventos, kpis: pKpis, comercial: pCom, orcamento: pOrc, mvp: pMvp, org: pOrg, equipa: pEquipa };
const TABS_W = [["eventos", "Checkpoints e eventos"], ["kpis", "KPIs"], ["comercial", "Comercial"], ["orcamento", "Orçamento"], ["mvp", "MVP"], ["org", "Organização"], ["equipa", "Equipa"]];
const eDoc = (e, old) => old || { id: W.sid() + "_" + e.id, startupId: W.sid(), evento: e.id, nome: e.nome, data: e.data };
const rowDoc = (col, id) => { const d = L(col).find(x => x.id === id); return d ? clone(d) : null; };
const H = {
  kdef(t) { const tr = t.closest("tr"), D = defDoc(), k = D.kpis.find(x => x.id === tr.dataset.k); if (!k || !kEdit(k)) return; k[t.dataset.f] = t.value.trim(); saveDef(D); if (t.dataset.f === "comp") return W.re(); tr.querySelector(".kc").innerHTML = kCalc(k); },
  kval(t) {
    const tr = t.closest("tr"), s = t.dataset.s, id = pdsId(W.sid(), s), d = rowDoc("st_kpi", id) || { id, startupId: W.sid(), semana: s, valores: {} };
    const v = t.value.trim().replace(",", "."); d.valores = d.valores || {}; if (v === "") delete d.valores[tr.dataset.k]; else d.valores[tr.dataset.k] = isNaN(Number(v)) ? v : Number(v);
    salvar("st_kpi", d); const k = kpisDe(W.sid()).find(x => x.id === tr.dataset.k); if (k) tr.querySelector(".kc").innerHTML = kCalc(k);
  },
  com(t) {
    const tr = t.closest("tr"), s = tr.dataset.s, id = pdsId(W.sid(), s), d = rowDoc("st_com", id) || { id, startupId: W.sid(), semana: s };
    d[t.dataset.f] = t.dataset.f === "notas" ? t.value.trim() : num(t.value); salvar("st_com", d); $("#comtot").outerHTML = comTot();
  },
  oc(t) {
    const tr = t.closest("tr"), d = rowDoc("st_orc", tr.dataset.id); if (!d) return; const f = t.dataset.f;
    d[f] = t.type === "checkbox" ? t.checked : (f === "valor" || f === "real") ? num(t.value) : t.value;
    if (f === "pagoPor" && !d.a && d.reemb && t.value && !/^(Startup|JUNITEC)/.test(t.value)) { d.a = t.value; const s2 = tr.querySelector('[data-f="a"]'); if (s2) s2.value = t.value; }
    if (d.tipo === "plano" && (f === "valor" || f === "cat") && limitaPlano(d)) { const iv = tr.querySelector('[data-f="valor"]'); if (iv) iv.value = d.valor; }
    salvar("st_orc", d); $("#orctiles").outerHTML = orcTiles(); if ($("#orcpac")) $("#orcpac").outerHTML = orcPacotes();
  },
  ev(t) { const e = EV.find(x => x.id === t.dataset.e), d = clone(eDoc(e, L("st_eval").find(x => x.evento === e.id))); d[t.dataset.f] = t.dataset.f === "budget" ? num(t.value) : t.value; salvar("st_eval", d); },
  mv(t) { const li = t.closest("li"), D = defDoc(), m = (D.mvp || []).find(x => x.id === li.dataset.m); if (!m) return; m[t.dataset.f] = t.type === "checkbox" ? t.checked : t.value.trim(); saveDef(D); if (t.type === "checkbox") W.re(); },
  lk(t) { const tr = t.closest("tr"), D = defDoc(), l = (D.links || []).find(x => x.id === tr.dataset.l); if (!l) return; l[t.dataset.f] = t.value.trim(); saveDef(D); },
  en(t) { const w = t.closest(".enc"), e = w.dataset.e; if (!podeEnc(e)) return; const D = defDoc(), l = clone(encDe(D, e)), x = l.find(y => y.id === t.closest("[data-i]").dataset.i); if (!x) return; x.t = t.value.trim(); encSave(D, e, l); },
  fn(t) { const tr = t.closest("[data-e]"), D = defDoc(), e = tr.dataset.e; if (!(W.coord || W.gp() || lc(e) === lc(W.email()))) return; D[t.dataset.f === "f" ? "funcoes" : "github"] = Object.assign({}, D[t.dataset.f === "f" ? "funcoes" : "github"] || {}, { [e]: t.value.trim() }); saveDef(D); },
  sd(t) { if (!podeGeral()) return; const D = defDoc(); D[t.dataset.f] = t.value.trim(); if (t.dataset.f === "deck" && D.deck && !D.deckData) D.deckData = HOJE; saveDef(D); if (t.dataset.f === "deck" || t.dataset.f === "nome") W.re(); }
};
const HC = {
  enadd(b) { const e = b.closest(".enc").dataset.e; if (!podeEnc(e)) return; const D = defDoc(), l = clone(encDe(D, e)); l.push({ id: nid("en"), t: "" }); encSave(D, e, l); W.re(); },
  endel(b) { const e = b.closest(".enc").dataset.e; if (!podeEnc(e)) return; const D = defDoc(), id = b.closest("[data-i]").dataset.i; encSave(D, e, clone(encDe(D, e)).filter(x => x.id !== id)); W.re(); },
  kadd() { const D = defDoc(); D.kpis = (D.kpis || []).concat({ id: nid("k"), tipo: "Específico", comp: "Comercial", prio: "Objetivo Específico", nome: "", meta: "", cp1: "", cp2: "", cp3: "" }); saveDef(D); W.re(); },
  kdel(b) { if (b.dataset.ok !== "1") { b.dataset.ok = "1"; b.textContent = "Apagar?"; return; } const D = defDoc(), id = b.closest("tr").dataset.k, k0 = D.kpis.find(x => x.id === id); if (k0 && !kEdit(k0)) return; D.kpis = D.kpis.filter(x => x.id !== id); saveDef(D); W.re(); },
  kold() { W.kOff = (W.kOff || 0) + 4; W.re(); }, know() { W.kOff = 0; W.re(); },
  oadd(b) { const tp = b.dataset.t, d = Object.assign({ id: nid("o"), startupId: W.sid(), tipo: tp, data: HOJE, desc: "", valor: null }, clone(ORC[tp].novo)); salvar("st_orc", d, 0); W.re(); },
  odel(b) { if (b.dataset.ok !== "1") { b.dataset.ok = "1"; b.textContent = "Apagar?"; return; } const id = b.closest("tr").dataset.id; delL("st_orc", id); apagar("st_orc", id).then(() => toast("Linha apagada.")).catch(x => toast("Não foi possível apagar: " + x.message, true)); W.re(); },
  proto(b) { const D = defDoc(), v = Number(b.dataset.v); if (v === D.proto) return; D.proto = v; D.protoLog = (D.protoLog || []).concat({ d: HOJE, nivel: v }); saveDef(D); W.re(); },
  madd() { const D = defDoc(); D.mvp = (D.mvp || []).concat({ id: nid("m"), t: "", feito: false }); saveDef(D); W.re(); },
  mdel(b) { const D = defDoc(), id = b.closest("li").dataset.m; D.mvp = D.mvp.filter(x => x.id !== id); saveDef(D); W.re(); },
  ladd() { const D = defDoc(); D.links = (D.links || []).concat({ id: nid("l"), nome: "", url: "" }); saveDef(D); W.re(); },
  ldel(b) { const D = defDoc(), id = b.closest("tr").dataset.l; D.links = D.links.filter(x => x.id !== id); saveDef(D); W.re(); },
  caldia(b) { CAL.dia = b.dataset.d; CAL.ed = null; W.re(); setTimeout(() => { const t = $("#cal-t"); if (t) { t.scrollIntoView({ block: "center" }); t.focus(); } }, 30); },
  caled(b) { CAL.ed = b.dataset.id; W.re(); setTimeout(() => { const t = $("#calf"); if (t) t.scrollIntoView({ block: "center" }); }, 30); },
  calcan() { CAL.ed = null; CAL.dia = null; W.re(); },
  calm(b) { const d = Number(b.dataset.d); if (!d) CAL.mes = mesDe(HOJE); else { const x = dOf(CAL.mes + "-15"); x.setMonth(x.getMonth() + d); CAL.mes = mesDe(ymd(x)); } W.re(); },
  calsave() {
    const dt = $("#cal-d").value, t = $("#cal-t").value.trim(); if (!dt || !t) { toast("Põe a data e o título.", true); return; }
    const old = CAL.ed && L("st_cal").find(x => x.id === CAL.ed), eu = (W.cfg().equipa || []).find(m => lc(m.email) === lc(W.email()));
    const d = Object.assign(old ? clone(old) : { id: nid("c"), startupId: W.sid(), autorNome: W.coord ? "Coordenador" : (eu ? eu.nome : "") }, { data: dt, titulo: t, tipo: $("#cal-k").value, nota: $("#cal-n").value.trim() });
    salvar("st_cal", d, 0); CAL.ed = null; CAL.dia = null; CAL.mes = mesDe(dt); W.re();
  },
  caldel(b) { if (b.dataset.ok !== "1") { b.dataset.ok = "1"; b.textContent = "Apagar mesmo?"; return; } const id = CAL.ed; if (!id) return; delL("st_cal", id); apagar("st_cal", id).then(() => toast("Apagado.")).catch(x => toast("Não foi possível apagar: " + x.message, true)); CAL.ed = null; W.re(); },
  ext() { W.loadExt(true); }
};
document.addEventListener("change", e => { const t = e.target, w = t.dataset && t.dataset.w; if (w && H[w]) H[w](t, e); });
document.addEventListener("click", e => { const b = e.target.closest("[data-wc]"); if (b && HC[b.dataset.wc]) HC[b.dataset.wc](b, e); });
