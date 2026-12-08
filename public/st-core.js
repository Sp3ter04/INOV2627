/* INOV2627 · núcleo partilhado do acompanhamento das startups (/startup e /coordenador/startups).
   Sem servidor: o browser fala diretamente com o Supabase (regras de acesso na base de dados),
   com o GitHub (token só no browser do coordenador) e com a Google Drive (login Google do coordenador). */
"use strict";
const U = "https://hggrgaktnacmmgmaoeib.supabase.co", K = "sb_publishable_em1gUMD7EQjI8n1hCE18tQ_DSy-eAsR", DOM = "@junitec.pt";
const $ = s => document.querySelector(s), $$ = s => [...document.querySelectorAll(s)];
const esc = s => String(s == null ? "" : s).replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
const lc = s => String(s || "").trim().toLowerCase();
const nid = p => (p || "x") + Date.now().toString(36) + Math.random().toString(36).slice(2, 6);
const brl = s => esc(s).replace(/\n/g, "<br>");

/* ---------- datas e semanas (segunda a domingo, hora local) ---------- */
const pad = n => String(n).padStart(2, "0");
const ymd = d => d.getFullYear() + "-" + pad(d.getMonth() + 1) + "-" + pad(d.getDate());
const dOf = s => new Date(s + "T12:00:00");
const addD = (s, n) => { const d = dOf(s); d.setDate(d.getDate() + n); return ymd(d); };
const seg = d => { d = new Date(d); d.setHours(12, 0, 0, 0); d.setDate(d.getDate() - (d.getDay() + 6) % 7); return ymd(d); };
const HOJE = ymd(new Date()), SEM_ATUAL = seg(new Date());
const MESES = ["jan", "fev", "mar", "abr", "mai", "jun", "jul", "ago", "set", "out", "nov", "dez"];
const MESES_L = ["janeiro", "fevereiro", "março", "abril", "maio", "junho", "julho", "agosto", "setembro", "outubro", "novembro", "dezembro"];
const fD = s => { if (!s) return ""; const d = dOf(String(s).slice(0, 10)); return d.getDate() + " " + MESES[d.getMonth()]; };
const fDH = iso => { if (!iso) return ""; const d = new Date(iso); return d.getDate() + " " + MESES[d.getMonth()] + ", " + pad(d.getHours()) + ":" + pad(d.getMinutes()); };
const semLbl = s => { const a = dOf(s), b = dOf(addD(s, 6)); return a.getMonth() === b.getMonth() ? a.getDate() + "–" + b.getDate() + " " + MESES[b.getMonth()] : fD(s) + " – " + fD(addD(s, 6)); };
const semFechada = s => addD(s, 6) < HOJE;               // domingo já passou
/* prazo do PDS: dia da semana por startup (st_cfg.pdsDia, 0=domingo … 6=sábado). Por defeito, domingo. */
const DIAS_ATE = ["domingo", "segunda", "terça", "quarta", "quinta", "sexta", "sábado"];
const pdsDia = c => { const d = c && c.pdsDia; return d === undefined || d === null || d === "" ? 0 : Number(d); };
const pdsPrazo = (c, s) => addD(s, (pdsDia(c) + 6) % 7);
const pdsFechado = (c, s) => pdsPrazo(c, s) < HOJE;      // o dia do prazo ainda conta
const pdsAte = c => "até " + DIAS_ATE[pdsDia(c)];
const MESES_PROG = ["2026-11", "2026-12", "2027-01", "2027-02", "2027-03", "2027-04", "2027-05", "2027-06"];   // nov a jun (Innovation Hub)
const mesProg = m => MESES_PROG.includes(m) ? m : (m < MESES_PROG[0] ? MESES_PROG[0] : MESES_PROG[MESES_PROG.length - 1]);
const mesDe = s => String(s).slice(0, 7);
const mesLbl = m => MESES_L[Number(m.slice(5, 7)) - 1] + " " + m.slice(0, 4);
const mesAnt = m => { const d = dOf(m + "-15"); d.setMonth(d.getMonth() - 1); return ymd(d).slice(0, 7); };

/* ---------- Supabase ---------- */
const S0 = { ses: null, code: "", sim: false };            // sessão do membro ou código do coordenador
const hdr = x => {
  const h = { apikey: K, Authorization: "Bearer " + (S0.ses ? S0.ses.access_token : K) };
  if (S0.code) h["x-inov-code"] = S0.code;
  return Object.assign(h, x || {});
};
async function auth(path, body, method) {
  const r = await fetch(U + "/auth/v1/" + path, { method: method || "POST", headers: hdr({ "Content-Type": "application/json" }), body: body ? JSON.stringify(body) : undefined });
  const j = await r.json().catch(() => ({}));
  if (!r.ok) throw new Error(j.error_description || j.msg || j.message || "Erro de autenticação");
  return j;
}
const lsGet = k => { try { return localStorage.getItem(k) || ""; } catch (e) { return ""; } };
const lsSet = (k, v) => { try { v ? localStorage.setItem(k, v) : localStorage.removeItem(k); } catch (e) { } };
function setSes(j) { S0.ses = { access_token: j.access_token, refresh_token: j.refresh_token, user: j.user, exp: Date.now() + (j.expires_in || 3600) * 1000 - 60000 }; lsSet("inov-membro", JSON.stringify({ r: j.refresh_token })); }
async function fresh() { if (S0.ses && Date.now() > S0.ses.exp) setSes(await auth("token?grant_type=refresh_token", { refresh_token: S0.ses.refresh_token })); }
async function rest(path, opt) {
  await fresh(); opt = opt || {};
  const r = await fetch(U + "/rest/v1/" + path, Object.assign({}, opt, { headers: hdr(Object.assign({ "Content-Type": "application/json" }, opt.headers || {})) }));
  if (!r.ok) { const t = await r.text(); let m = t; try { m = JSON.parse(t).message || t; } catch (e) { } throw new Error(String(m).slice(0, 200)); }
  const t = await r.text(); return t ? JSON.parse(t) : null;
}
/* Lê documentos de várias coleções numa só chamada. */
const lerDocs = (cols, extra) => rest("docs?select=col,id,data&col=in.(" + cols.join(",") + ")" + (extra || "") + "&limit=5000");
const gravar = (col, d) => S0.sim ? Promise.resolve(d) : rest("docs?on_conflict=col,id", { method: "POST", headers: { Prefer: "resolution=merge-duplicates,return=minimal" }, body: JSON.stringify({ col, id: d.id, data: d }) }).then(() => d);
const apagar = (col, id) => S0.sim ? Promise.resolve() : rest("docs?col=eq." + col + "&id=eq." + encodeURIComponent(id), { method: "DELETE", headers: { Prefer: "return=minimal" } });

/* ---------- modelo ---------- */
const TIPOS_ATA = { coord: "Reunião com o coordenador", interna: "Reunião interna", cliente: "Cliente ou utilizador", mentor: "Mentor ou parceiro" };
const ESTADOS = { bem: ["Bem", "ok"], atencao: ["Atenção", "warn"], risco: ["Em risco", "bad"] };
const CRIT = [["compromisso", "Compromisso e prazos"], ["qualidade", "Qualidade do trabalho"], ["comunicacao", "Comunicação"], ["equipa", "Espírito de equipa"]];
const COORD = "Coordenador";
const nomeDe = (cfg, email) => { const m = (cfg.equipa || []).find(x => lc(x.email) === lc(email)); return m ? m.nome : (email || ""); };
const pdsId = (sid, s) => sid + "_" + s;
/* Todas as ações das atas, com referência à ata. */
const acoesDe = atas => atas.flatMap(a => (a.acoes || []).map((x, i) => Object.assign({ ataId: a.id, idx: i, ataData: a.data }, x)));
const atrasada = x => !x.feito && x.prazo && x.prazo < HOJE;

/* ---------- formulário de ata (igual para equipa e coordenador) ---------- */
function ataForm(cfg, a) {
  a = a || { id: "", data: HOJE, tipo: "coord", presentes: [], resumo: "", decisoes: "", acoes: [] };
  const pessoas = [...(cfg.equipa || []).map(m => m.nome), COORD];
  const opt = (v, cur) => `<option ${v === cur ? "selected" : ""}>${esc(v)}</option>`;
  const linha = (x, i) => `<div class="acao" data-i="${i}"><input class="ac-t" placeholder="O que fazer" value="${esc(x.texto || "")}" aria-label="Ação">
    <select class="ac-d" aria-label="Responsável"><option value="">Quem</option>${pessoas.map(p => opt(p, x.dono)).join("")}</select>
    <input class="ac-p" type="date" value="${esc(x.prazo || "")}" aria-label="Prazo">
    <label class="ck"><input class="ac-f" type="checkbox" ${x.feito ? "checked" : ""}> Feita</label>
    <button type="button" class="lnk" data-a="ac-del" aria-label="Remover ação">✕</button></div>`;
  return `<form id="ataf" class="card" data-id="${esc(a.id)}">
    <h2>${a.id ? "Editar ata" : "Nova ata"}</h2>
    <div class="row2"><div><label for="at-d">Data</label><input id="at-d" type="date" required value="${esc(a.data)}"></div>
    <div><label for="at-t">Tipo</label><select id="at-t">${Object.entries(TIPOS_ATA).map(([k, v]) => `<option value="${k}" ${k === a.tipo ? "selected" : ""}>${v}</option>`).join("")}</select></div></div>
    <label>Presentes</label><div class="chips">${pessoas.map(p => `<label class="ck chip"><input type="checkbox" class="at-p" value="${esc(p)}" ${(a.presentes || []).includes(p) ? "checked" : ""}> ${esc(p)}</label>`).join("")}</div>
    <label for="at-r">Resumo</label><textarea id="at-r" placeholder="O que se falou, em poucas linhas">${esc(a.resumo)}</textarea>
    <label for="at-x">Decisões <span class="note">(uma por linha)</span></label><textarea id="at-x" placeholder="Ex.: Focar o piloto em 2 fábricas de Leiria">${esc(a.decisoes)}</textarea>
    <label>Próximas ações</label><div id="acoes">${(a.acoes || []).map(linha).join("")}</div>
    <button type="button" data-a="ac-add">+ Ação</button>
    <div class="row end"><span class="sp"></span>${a.id ? `<button type="button" class="danger" data-a="ata-del">Apagar</button>` : ""}<button type="button" data-a="ata-x">Cancelar</button><button class="pri">Guardar ata</button></div>
  </form>`;
}
function ataNovaLinha(cfg) {
  const pessoas = [...(cfg.equipa || []).map(m => m.nome), COORD];
  const d = document.createElement("div"); d.className = "acao";
  d.innerHTML = `<input class="ac-t" placeholder="O que fazer" aria-label="Ação"><select class="ac-d" aria-label="Responsável"><option value="">Quem</option>${pessoas.map(p => `<option>${esc(p)}</option>`).join("")}</select><input class="ac-p" type="date" aria-label="Prazo"><label class="ck"><input class="ac-f" type="checkbox"> Feita</label><button type="button" class="lnk" data-a="ac-del" aria-label="Remover ação">✕</button>`;
  $("#acoes").appendChild(d); d.querySelector(".ac-t").focus();
}
function ataLer(sid, autor) {
  const f = $("#ataf");
  return {
    id: f.dataset.id || nid("ata_" + sid + "_"), startupId: sid, data: $("#at-d").value, tipo: $("#at-t").value,
    presentes: $$(".at-p:checked").map(x => x.value), resumo: $("#at-r").value.trim(), decisoes: $("#at-x").value.trim(),
    acoes: $$("#acoes .acao").map(r => ({ texto: r.querySelector(".ac-t").value.trim(), dono: r.querySelector(".ac-d").value, prazo: r.querySelector(".ac-p").value, feito: r.querySelector(".ac-f").checked })).filter(x => x.texto),
    autor, em: new Date().toISOString()
  };
}
function ataCard(a, aberta) {
  const dec = String(a.decisoes || "").split("\n").map(s => s.trim()).filter(Boolean), ac = a.acoes || [];
  return `<details class="card ata" ${aberta ? "open" : ""}><summary><b>${fD(a.data)}</b> · ${esc(TIPOS_ATA[a.tipo] || a.tipo)} <span class="note">${dec.length} decisões · ${ac.filter(x => !x.feito).length}/${ac.length} ações em aberto</span></summary>
   ${a.presentes && a.presentes.length ? `<p class="note">Presentes: ${esc(a.presentes.join(", "))}</p>` : ""}
   ${a.resumo ? `<p>${brl(a.resumo)}</p>` : ""}
   ${dec.length ? `<h3>Decisões</h3><ul>${dec.map(d => `<li>${esc(d)}</li>`).join("")}</ul>` : ""}
   ${ac.length ? `<h3>Ações</h3><ul class="acl">${ac.map(x => `<li class="${x.feito ? "feita" : atrasada(x) ? "atr" : ""}">${x.feito ? "✓" : "○"} ${esc(x.texto)} <span class="note">${esc(x.dono || "")}${x.prazo ? " · até " + fD(x.prazo) : ""}${atrasada(x) ? " · em atraso" : ""}</span></li>`).join("")}</ul>` : ""}
   <p class="note">Escrita por ${esc(a.autor || "")}${a.em ? " · " + fDH(a.em) : ""}</p>
   <button type="button" data-a="ata-edit" data-id="${esc(a.id)}">Editar</button></details>`;
}
/* Lista de ações em aberto com caixa para marcar como feita. */
function acoesAbertas(atas) {
  const L = acoesDe(atas).filter(x => !x.feito).sort((a, b) => String(a.prazo || "9").localeCompare(String(b.prazo || "9")));
  if (!L.length) return `<p class="note">Sem ações em aberto.</p>`;
  return `<ul class="acl">${L.map(x => `<li class="${atrasada(x) ? "atr" : ""}"><label class="ck"><input type="checkbox" data-a="ac-done" data-ata="${esc(x.ataId)}" data-i="${x.idx}"> ${esc(x.texto)}</label> <span class="note">${esc(x.dono || "sem dono")}${x.prazo ? " · até " + fD(x.prazo) : ""}${atrasada(x) ? " · <b>em atraso</b>" : ""}</span></li>`).join("")}</ul>`;
}

/* ---------- tabela de KPIs ---------- */
function kpiTabela(cfg, kpiDocs, nSem) {
  const kp = cfg.kpis || [];
  if (!kp.length) return `<p class="note">Ainda não há KPIs definidos para esta startup.</p>`;
  const sems = []; for (let i = (nSem || 8) - 1; i >= 0; i--) sems.push(addD(SEM_ATUAL, -7 * i));
  const val = (s, k) => { const d = kpiDocs.find(x => x.semana === s); return d && d.valores && d.valores[k] !== undefined && d.valores[k] !== "" ? d.valores[k] : null; };
  const ult = k => { for (const s of [...sems].reverse()) { const v = val(s, k); if (v !== null) return Number(v); } return null; };
  return `<div class="tw"><table class="kt"><thead><tr><th>KPI</th>${sems.map(s => `<th>${esc(fD(s))}</th>`).join("")}<th>Meta</th><th>Progresso</th></tr></thead><tbody>
   ${kp.map(k => { const u = ult(k.id), m = Number(k.meta) || 0, p = m && u !== null ? Math.max(0, Math.min(100, Math.round(u / m * 100))) : null;
    return `<tr><th>${esc(k.nome)}${k.unidade ? ` <span class="note">(${esc(k.unidade)})</span>` : ""}</th>${sems.map(s => { const v = val(s, k.id); return `<td>${v === null ? "·" : esc(v)}</td>`; }).join("")}<td>${esc(k.meta || "")}</td><td>${p === null ? "" : `<span class="pg"><i style="width:${p}%"></i></span> ${p}%`}</td></tr>`; }).join("")}
  </tbody></table></div>`;
}

/* ---------- interface ---------- */
let toastT = 0;
function toast(m, bad) { let t = $("#toast"); if (!t) { t = document.createElement("div"); t.id = "toast"; t.setAttribute("role", "status"); document.body.appendChild(t); } t.textContent = m; t.className = bad ? "bad" : ""; t.hidden = false; clearTimeout(toastT); toastT = setTimeout(() => t.hidden = true, 3500); }
function semNav(s) {
  return `<div class="semnav" role="group" aria-label="Semana"><button type="button" data-a="sem" data-d="-7" aria-label="Semana anterior">‹</button><b>Semana ${esc(semLbl(s))}</b>${s < SEM_ATUAL ? `<button type="button" data-a="sem" data-d="7" aria-label="Semana seguinte">›</button><button type="button" class="lnk" data-a="sem" data-d="0">Esta semana</button>` : `<span class="pill">Esta semana</span>`}</div>`;
}

/* ---------- Google Drive (login Google de quem consulta, só leitura de metadados) ---------- */
const G = { cid: () => "" };      // cada página diz onde está o Client ID
let gTok = null; try { const g = JSON.parse(sessionStorage.getItem("inov-gtok") || "null"); if (g && g.e > Date.now()) gTok = g.t; } catch (x) { }
const pastaDe = s => { s = String(s || ""); const m = s.match(/folders\/([\w-]{10,})/) || s.match(/[?&]id=([\w-]{10,})/); return m ? m[1] : (/^[\w-]{10,}$/.test(s.trim()) ? s.trim() : ""); };
function gLoad() { return new Promise((ok, ko) => { if (window.google && google.accounts) return ok(); const s = document.createElement("script"); s.src = "https://accounts.google.com/gsi/client"; s.onload = ok; s.onerror = () => ko(new Error("Não foi possível carregar o login Google.")); document.head.appendChild(s); }); }
async function gLogin() {
  const cid = G.cid(); if (!cid) throw new Error("O coordenador ainda não ligou o login Google (Client ID em Definições).");
  await gLoad();
  return new Promise((ok, ko) => google.accounts.oauth2.initTokenClient({ client_id: cid, scope: "https://www.googleapis.com/auth/drive.metadata.readonly", callback: r => { if (r.error) return ko(new Error(r.error)); gTok = r.access_token; try { sessionStorage.setItem("inov-gtok", JSON.stringify({ t: gTok, e: Date.now() + (Number(r.expires_in) - 60) * 1000 })); } catch (x) { } ok(); } }).requestAccessToken());
}
async function gd(q, tok) {
  const p = new URLSearchParams({ q, pageSize: "1000", supportsAllDrives: "true", includeItemsFromAllDrives: "true", fields: "nextPageToken,files(id,name,mimeType,modifiedTime,createdTime,lastModifyingUser(displayName),webViewLink)" });
  if (tok) p.set("pageToken", tok);
  const r = await fetch("https://www.googleapis.com/drive/v3/files?" + p, { headers: { Authorization: "Bearer " + gTok } });
  if (r.status === 401) { gTok = null; sessionStorage.removeItem("inov-gtok"); throw new Error("A sessão Google expirou. Entra outra vez."); }
  if (r.status === 404) throw new Error("Pasta não encontrada ou sem acesso. Pede à equipa para partilhar a pasta contigo.");
  if (!r.ok) throw new Error("Drive respondeu " + r.status);
  return r.json();
}
async function driveSemana(folder, s) {
  const de = new Date(s + "T00:00:00"), ate = new Date(addD(s, 7) + "T00:00:00"), out = [], fila = [folder], vistos = new Set();
  while (fila.length && vistos.size < 60) {          // percorre subpastas (até 60 pastas)
    const id = fila.shift(); if (vistos.has(id)) continue; vistos.add(id);
    let tok = ""; do { const j = await gd(`'${id}' in parents and trashed=false`, tok); tok = j.nextPageToken;
      (j.files || []).forEach(f => { if (f.mimeType === "application/vnd.google-apps.folder") fila.push(f.id); else { const m = new Date(f.modifiedTime); if (m >= de && m < ate) out.push({ nome: f.name, u: f.webViewLink, quem: (f.lastModifyingUser || {}).displayName || "", em: f.modifiedTime, novo: new Date(f.createdTime) >= de }); } });
    } while (tok);
  }
  return out.sort((a, b) => b.em.localeCompare(a.em));
}

/* Horas: soma por pessoa de uma lista [{email, dia, horas, tarefa}] e compara com a meta semanal. */
const fmtH = n => (Math.round(n * 10) / 10).toString().replace(".", ",");
function horasPor(c, rows, meta) {
  const por = {}; (c.equipa || []).forEach(m => por[lc(m.email)] = { nome: m.nome, h: 0, tarefas: [] });
  (rows || []).forEach(r => { const p = por[lc(r.email)]; if (!p) return; p.h += Number(r.horas) || 0; if (r.tarefa) p.tarefas.push(r); });
  const tot = Object.values(por).reduce((a, p) => a + p.h, 0), m2 = (c.equipa || []).length * meta;
  return { por, tot, meta: m2, pct: m2 ? Math.round(tot / m2 * 100) : 0 };
}
