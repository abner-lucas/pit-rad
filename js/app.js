import { EIXOS, PERFIS, CATALOGO, porId, CHECKLIST, DUVIDAS, PASTA_AFASTAMENTO } from './regras.js';
import { fmt, entra, numero, semanal, totais, auditar, auditarRad, preparacaoIdeal, proximoId, prazos, buscar, ID_SEMESTRE, normaDe, arred } from './calculo.js';
import { estado, cfg, salvarCfg, carregar, guardar, marcarMudanca, normalizar, semestre, atividade, turma, vazio, novoId, recalcularAulas, aulasAutomaticas, decidirSincronia, apagarDaqui, ESTADOS, CHAVE } from './estado.js';
import { criarDrive, criarLocal, temPastaLocal, pastaGuardada, pastasDe } from './pastas.js';
import { ladrilhos, motivo } from './ladrilhos.js';
import { minutas } from './minutas.js';

/* ---------- HTML seguro: todo texto passa por escape ---------- */
class Cru { constructor(t) { this.t = t; } toString() { return this.t; } }
const cru = (t) => new Cru(t);
const esc = (v) => (v == null || v === false ? '' : v instanceof Cru ? v.t : Array.isArray(v) ? v.map(esc).join('') : String(v).replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`));
const html = (p, ...v) => new Cru(p.reduce((s, t, i) => s + t + (i < v.length ? esc(v[i]) : ''), ''));
const $ = (q, r = document) => r.querySelector(q);

const ui = { arquivos: {}, extras: [], sinc: '', salvando: false, animou: new Set(), simPerfil: 'geral', simAulas: 14, busca: '', eixo: '', folha: 'pit' };
const pastas = { drive: null, local: null };
const ligadas = () => [pastas.drive, pastas.local].filter((p) => p?.ativo);
const sem = (id) => estado.d?.semestres.find((s) => s.id === id);
const regime = () => estado.d?.docente.regime ?? 40;
const rota = () => { const p = decodeURIComponent(location.hash.slice(2)).split('/'); return p[0] === 's' ? { tela: 'semestre', s: sem(p[1]), id: p[1], aba: p[2] || 'pit' } : { tela: p[0] || 'painel' }; };
const noPlano = (s, x) => s.atividades.filter((a) => a.eixo === x && entra(a));
const h = (v) => (v == null ? 'a definir' : `${fmt(v)}h`);
const dataBR = (iso) => (iso ? iso.split('-').reverse().join('/') : '');
const plural = (n, um, varios) => `${n} ${n === 1 ? um : varios}`;
const RAMO = { rascunho: 'em preparo', enviado: 'enviado', homologado: 'homologado' };

/* ---------- avisos e diálogo ---------- */
function avisar(texto, { erro = false, desfazer } = {}) {
  const el = document.createElement('div'); el.className = `aviso${erro ? ' erro' : ''}`; el.append(texto);
  const fechar = () => el.remove();
  if (desfazer) { const b = document.createElement('button'); b.type = 'button'; b.textContent = 'Desfazer'; b.onclick = () => { desfazer(); fechar(); }; el.append(b); }
  $('#avisos').append(el); setTimeout(fechar, erro || desfazer ? 9000 : 4500);
}
const dlg = $('#dialogo');
function abrirDialogo(titulo, corpo, classe = '') {
  dlg.className = classe;
  dlg.innerHTML = esc(html`<div class="dlg-topo"><h2 id="dialogo-titulo">${titulo}</h2><button type="button" class="so-icone" data-acao="fechar" aria-label="Fechar">✕</button></div>${corpo}`);
  if (!dlg.open) dlg.showModal();
}
function perguntar(titulo, texto, sim, nao = 'Cancelar') {
  return new Promise((ok) => {
    abrirDialogo(titulo, html`<p>${texto}</p><div class="acoes"><button type="button" class="botao" value="sim">${sim}</button><button type="button" class="botao leve" value="nao">${nao}</button></div>`);
    dlg.querySelectorAll('.acoes button').forEach((b) => { b.onclick = () => { dlg.returnValue = b.value; dlg.close(b.value); }; });
    dlg.returnValue = ''; dlg.addEventListener('close', () => ok(dlg.returnValue), { once: true });
  });
}

/* ---------- gravação ---------- */
let relogio;
function mudou({ refazer = true } = {}) { marcarMudanca(); clearTimeout(relogio); if (ligadas().length) relogio = setTimeout(sincronizar, 2000); if (refazer) agendar(); else pintarLigacao(); }
let fila = Promise.resolve();
const sincronizar = () => { clearTimeout(relogio); fila = fila.then(sincronizarAgora).catch(falhou); return fila; };
async function sincronizarAgora() {
  if (!ligadas().length) return;
  ui.salvando = true; pintarLigacao();
  try {
    for (const p of ligadas()) {
      const texto = await p.lerDados(); let remoto = null;
      if (texto) { try { remoto = normalizar(JSON.parse(texto)); } catch { throw new Error(`O arquivo de dados em "${p.nome}" está com defeito. Nada foi alterado nele.`); } }
      const base = cfg[`base-${p.tipo}`] || '';
      let decisao = decidirSincronia({ aqui: estado.d?.revisao || '', pasta: remoto?.revisao || (remoto ? '?' : ''), base });
      if (decisao === 'perguntar') {
        const r = await perguntar('Duas versões dos seus dados', `Os dados deste navegador e os de "${p.nome}" mudaram separadamente. Qual versão deve valer? A outra será baixada como backup.`, `Usar a de "${p.nome}"`, 'Usar a deste navegador');
        if (!r) { ui.sinc = 'Há duas versões dos dados. Conecte de novo para escolher.'; return; }
        decisao = r === 'sim' ? 'usar-pasta' : 'gravar';
        baixarTexto(`backup-pit-rad-${p.tipo}.json`, r === 'sim' ? JSON.stringify(estado.d, null, 1) : texto);
      }
      if (decisao === 'usar-pasta') { estado.d = remoto; guardar(); agendar(); }
      if (p.tipo === 'drive' && estado.d && estado.d.links.drivePasta !== p.raizId) { estado.d.links.drivePasta = p.raizId; marcarMudanca(); decisao = 'gravar'; }
      const revisao = estado.d?.revisao || '';
      if (decisao === 'gravar') await p.gravarDados(JSON.stringify(estado.d, null, 1));
      cfg[`base-${p.tipo}`] = revisao; salvarCfg();
    }
    ui.sinc = '';
  } finally { ui.salvando = false; pintarLigacao(); }
}
function falhou(e) { if (e?.name === 'AbortError') return; ui.sinc = e.message; pintarLigacao(); avisar(e.message || 'Algo deu errado. Tente de novo.', { erro: true }); if (e.sessao) agendar(); }
const tentar = (f) => (...a) => Promise.resolve().then(() => f(...a)).catch(falhou);

async function conectar(tipo, op) {
  if (tipo === 'drive') pastas.drive ??= criarDrive({ clientId: cfg.clientId, raizId: estado.d?.links.drivePasta });
  else pastas.local ??= criarLocal(op?.raiz);
  const p = pastas[tipo]; try { await p.conectar(op); } catch (e) { pastas[tipo] = null; throw e; }
  if (!p.ativo) return;
  await sincronizar(); await olharPastas(); agendar();
  if (!op?.silencioso) avisar(p.criou ? 'Não achei a pasta PIT RAD nesta conta, então criei uma nova.' : `${p.nome}: conectado.`);
}
async function olharPastas() {
  const nomes = new Set(); for (const p of ligadas()) (await p.semestres()).forEach((n) => nomes.add(n));
  const primeiro = estado.d?.semestres[0]?.id || ''; // anteriores ao primeiro controlado já foram resolvidos
  ui.extras = [...nomes].filter((n) => !sem(n) && n > primeiro).sort(); ui.arquivos = {};
  const r = rota(); if (r.s) await listar(r.id);
}
async function listar(id) {
  if (!ligadas().length) return;
  const mapa = new Map();
  for (const p of ligadas()) for (const i of await p.listar(id)) { const m = mapa.get(i.caminho) || { caminho: i.caminho }; m[p.tipo] = i; mapa.set(i.caminho, m); }
  ui.arquivos[id] = [...mapa.values()].sort((a, b) => a.caminho.localeCompare(b.caminho, 'pt-BR'));
  agendar();
}

/* ---------- peças de interface ---------- */
const opcoes = (lista, atual) => lista.map(([v, t]) => html`<option value="${v}" ${v === atual ? cru('selected') : ''}>${t}</option>`);
const situacaoRad = (s) => {
  if (s.situacao === 'afastamento') return s.arquivosAfastamento.length ? 'portaria vinculada' : 'falta vincular a portaria';
  const conta = (p) => s.atividades.filter((a) => entra(a) && a.prova === p).length; const [f, i] = [conta('falta'), conta('parcial')];
  if (!s.atividades.length) return 'plano ainda vazio';
  return [f && plural(f, 'comprovante falta', 'comprovantes faltam'), i && plural(i, 'incompleto', 'incompletos')].filter(Boolean).join(', ') || 'comprovantes completos';
};
const legenda = () => html`<ul class="legenda">${Object.entries(EIXOS).map(([x, e]) => html`<li>${cru(motivo(x))}${e.nome}</li>`)}</ul>`;
const listaAuditoria = (itens) => (itens.length ? html`<ul class="auditoria">${itens.map((i) => html`<li class="${i.nivel}"><span class="so-leitor">${{ erro: 'Corrigir', alerta: 'Conferir', dica: 'Saiba' }[i.nivel]}: </span>${i.ativ ? html`<a href="#" data-ir="${i.ativ}">${i.texto}</a>` : i.texto}${i.ref ? html`<small>${i.ref}</small>` : ''}</li>`)}</ul>` : html`<p class="tudo-certo">Nada a corrigir aqui.</p>`);
const faixaPerfil = (f) => html`<dl class="faixas"><div><dt>Aulas</dt><dd>${f.aulas[0]} a ${f.aulas[1]}h</dd></div><div><dt>Preparação e atendimento</dt><dd>${f.preparacao[0]} a ${f.preparacao[1]}h</dd></div><div><dt>Reuniões</dt><dd>${f.reunioes == null ? 'na preparação' : `até ${f.reunioes}h`}</dd></div><div><dt>Outras atividades</dt><dd>${f.restante[0]} a ${f.restante[1]}h</dd></div></dl>`;

/* ---------- simulador de perfil ---------- */
function planoSimulado() {
  const f = PERFIS[ui.simPerfil]; const aulas = Math.min(f.aulas[1], Math.max(f.aulas[0], ui.simAulas)); const reun = f.reunioes ? Math.min(2, aulas) : 0;
  const prep = Math.min(aulas - reun, f.regime - aulas - reun);
  const mk = (tipo, eixo, titulo, horas) => atividade({ id: tipo, tipo, eixo, titulo, horas });
  return { f, aulas, prep, reun, resto: arred(f.regime - aulas - prep - reun), s: { atividades: [mk('aulas', 'ensino', 'Aulas', aulas), mk('preparacao', 'ensino', 'Preparação e atendimento', prep), mk('reunioes', 'ensino', 'Reuniões', reun)].filter((a) => a.horas).map((a) => ({ ...a, prova: 'ok' })), turmas: [] } };
}
const PERFIS_SIM = Object.entries(PERFIS).filter(([k]) => k !== 'cd12');
function resultadoSimulador() {
  const x = planoSimulado();
  return html`${cru(ladrilhos(x.s, { cols: 10, regime: x.f.regime }))}<p class="conta" aria-live="polite"><b>${x.aulas}</b> aulas + <b>${x.prep}</b> preparação + <b>${x.reun}</b> reuniões + <b>${x.resto}</b> ${x.f.regime === 20 ? 'outras' : 'para projetos, pesquisa, extensão e gestão'} = <b>${x.f.regime}h</b></p>`;
}
const simulador = () => { const f = PERFIS[ui.simPerfil]; const v = Math.min(f.aulas[1], Math.max(f.aulas[0], ui.simAulas)); return html`<div class="simulador"><div class="sim-campos"><label>Perfil<select id="sim-perfil" data-campo="sim:perfil">${opcoes(PERFIS_SIM.map(([k, i]) => [k, i.nome]), ui.simPerfil)}</select></label><label for="sim-aulas">Horas de aula por semana <output id="sim-valor">${v}h</output><input id="sim-aulas" type="range" min="${f.aulas[0]}" max="${f.aulas[1]}" step="1" value="${v}"></label><p>${f.quando}</p><p class="fonte">${f.ref}</p></div><div id="sim-saida">${resultadoSimulador()}</div></div>`; };

/* ---------- telas ---------- */
function telaBoasVindas() {
  return html`<section class="palco abertura"><div class="abertura-texto"><h1>Quarenta horas, uma peça por vez.</h1>
<p>Monte o PIT, guarde cada comprovante no lugar certo e chegue ao RAD com a soma fechada. As regras vêm da Resolução 779/2022 e da IN 01/2022.</p>
<div class="acoes"><button type="button" class="botao claro" data-acao="comecar">Começar um plano</button><button type="button" class="botao contorno" data-acao="abrir-backup">Abrir meus dados</button></div></div>
<div class="abertura-peca" aria-hidden="true">${cru(ladrilhos(EXEMPLO, { cols: 8, animar: true }))}</div></section>
<section class="bloco"><h2>Já uso a pasta PIT RAD</h2><p>Conecte a pasta e os semestres aparecem prontos, com os comprovantes ao lado de cada atividade.</p>${blocoConexoes()}</section>
<section class="bloco"><h2>Experimente uma divisão de horas</h2>${simulador()}</section>`;
}
const EXEMPLO = { turmas: [], atividades: [['aulas', 14, 'ok'], ['preparacao', 12, 'ok'], ['reunioes', 2, 'falta'], ['proj-execucao', 4, 'ok'], ['part-evento', 1, 'falta'], ['ext-participacao', 4, 'ok'], ['comissao', 3, 'falta']].map(([tipo, horas, prova]) => atividade({ tipo, horas, prova })) };

function telaPainel() {
  const { d } = estado; if (!d) return telaBoasVindas();
  const abertos = d.semestres.filter((s) => s.rad !== 'homologado');
  const provas = abertos.flatMap((s) => s.atividades.filter((a) => entra(a) && a.prova !== 'ok')).length; const pend = abertos.flatMap((s) => s.pendencias.filter((p) => !p.feito)).length;
  const horas = abertos.filter((s) => s.situacao === 'atividade' && s.pit !== 'homologado' && totais(s).planejado !== regime()).length;
  return html`<section class="palco painel-topo"><div><h1>${d.docente.nome ? `Semestres de ${d.docente.nome.split(' ')[0]}` : 'Meus semestres'}</h1>
<p>${abertos.length ? `${plural(abertos.length, 'RAD ainda não foi homologado', 'RADs ainda não foram homologados')}.` : 'Todos os RADs estão homologados.'}</p></div>
<dl class="numeros"><div><dt>planos sem fechar ${regime()}h</dt><dd>${horas}</dd></div><div><dt>comprovantes por completar</dt><dd>${provas}</dd></div><div><dt>pendências abertas</dt><dd>${pend}</dd></div></dl></section>
<div class="barra"><h2>Linha do tempo</h2><button type="button" class="botao" data-acao="novo-semestre">Novo semestre</button></div>
${ui.extras.length ? html`<div class="faixa-aviso"><p>A pasta tem semestres que ainda não estão aqui: ${ui.extras.join(', ')}.</p><button type="button" class="botao leve" data-acao="trazer-extras">Escolher quais trazer</button></div>` : ''}
${d.semestres.length ? html`<ol class="linha">${[...d.semestres].reverse().map(linhaSemestre)}</ol>${legenda()}<p class="nota-legenda">Contorno: hora planejada. Peça decorada: hora comprovada. Tracejado: falta confirmar.</p>` : html`<p class="vazio">Nenhum semestre ainda. Crie o primeiro para começar o plano.</p>`}`;
}
function linhaSemestre(s) {
  const t = totais(s); const af = s.situacao === 'afastamento'; const pend = s.pendencias.filter((p) => !p.feito).length;
  const pz = prazos(s, sem(proximoId(s.id)));
  return html`<li><a class="semestre" href="#/s/${s.id}/${s.pit === 'homologado' ? 'rad' : 'pit'}"><span class="num">${s.id}</span>
<span class="sem-pecas">${af ? html`<span class="afastado">Afastamento${s.portaria ? `: ${s.portaria}` : ''}</span>` : cru(ladrilhos(s, { cols: 20, regime: regime(), mini: true }))}</span>
<span class="sem-info"><b>${af ? 'Só a portaria' : `${fmt(t.planejado)}h de ${regime()}h`}</b><span>PIT ${RAMO[s.pit]}${pz.pit && s.pit !== 'homologado' ? `, homologar até ${dataBR(pz.pit)}` : ''}</span><span>RAD ${RAMO[s.rad]}${pz.rad && s.rad !== 'homologado' ? `, homologar até ${dataBR(pz.rad)}` : ''}</span><span>${situacaoRad(s)}${pend ? `, ${plural(pend, 'pendência', 'pendências')}` : ''}</span></span></a></li>`;
}

const ABAS = [['pit', 'PIT'], ['rad', 'RAD'], ['arquivos', 'Arquivos'], ['pendencias', 'Pendências'], ['folha', 'Folha para o SIGAA']];
function telaSemestre({ s, id, aba }) {
  if (!s) return html`<section class="bloco"><h1>Semestre ${id} não encontrado</h1><p><a href="#/">Voltar aos semestres</a></p></section>`;
  const corpo = { pit: abaPit, rad: abaRad, arquivos: abaArquivos, pendencias: abaPendencias, folha: abaFolha }[aba] || abaPit; const i = estado.d.semestres.indexOf(s);
  const [ant, seg] = [estado.d.semestres[i - 1], estado.d.semestres[i + 1]];
  return html`<header class="cabeca"><h1><span class="num">${s.id}</span></h1><div class="cabeca-info"><p>${s.norma === '779' ? 'Res. 779/2022 e IN 01/2022' : 'Res. 194/2018 e IN 01/2018'}</p>
<div class="estados"><label>PIT<select id="est-pit" data-campo="sem:pit">${opcoes(ESTADOS.map((e) => [e, RAMO[e]]), s.pit)}</select></label><label>RAD<select id="est-rad" data-campo="sem:rad">${opcoes(ESTADOS.map((e) => [e, RAMO[e]]), s.rad)}</select></label></div></div>
<nav class="vizinhos" aria-label="Outros semestres">${ant ? html`<a href="#/s/${ant.id}/${aba}" aria-label="Semestre anterior, ${ant.id}">← ${ant.id}</a>` : ''}${seg ? html`<a href="#/s/${seg.id}/${aba}" aria-label="Próximo semestre, ${seg.id}">${seg.id} →</a>` : ''}</nav></header>
<nav class="abas" aria-label="Partes do semestre">${ABAS.map(([k, n]) => html`<a href="#/s/${s.id}/${k}" ${k === aba ? cru('aria-current="page"') : ''}>${n}</a>`)}</nav>${corpo(s)}`;
}
function lateral(s, itens, titulo) {
  const t = totais(s); const primeira = !ui.animou.has(s.id); ui.animou.add(s.id);
  return html`<aside class="lateral"><p class="soma"><strong>${fmt(t.planejado)}</strong><span>de ${regime()}h<br>${fmt(t.comprovado)}h comprovadas</span></p>
${cru(ladrilhos(s, { cols: 8, regime: regime(), animar: primeira }))}${legenda()}<h2>${titulo}</h2>${listaAuditoria(itens)}</aside>`;
}
function blocoAfastamento(s, rad) {
  const arqs = s.arquivosAfastamento;
  return html`<section class="bloco"><h2>Semestre de afastamento</h2><p>Preencha o PIT informando a condição e a portaria. Basta anexar a portaria de afastamento.</p><p class="fonte">IN 01/2022, art. 2º, §5º, p. 2</p>
<div class="campos"><label>Portaria<input id="af-portaria" data-campo="sem:portaria" value="${s.portaria}"></label><label class="largo">Texto para o campo de observações<textarea id="af-texto" rows="4" data-campo="sem:textoAfastamento">${s.textoAfastamento}</textarea></label></div>
<div class="acoes"><button type="button" class="botao leve" data-acao="copiar" data-texto="${s.textoAfastamento}">Copiar texto</button>${rad ? html`<button type="button" class="botao" data-acao="vincular" data-id="afastamento">Vincular a portaria</button>` : html`<button type="button" class="botao leve" data-acao="situacao" data-valor="atividade">Não estou afastado neste semestre</button>`}</div>
${arqs.length ? chips(s, arqs, 'afastamento') : ''}${listaAuditoria([...auditar(s), ...(rad ? auditarRad(s) : [])])}</section>`;
}

function abaPit(s) {
  if (s.situacao === 'afastamento') return blocoAfastamento(s, false);
  const f = PERFIS[s.perfil]; const ideal = preparacaoIdeal(s); const t = totais(s); const falta = arred(regime() - t.planejado);
  return html`<div class="duas"><div class="principal">
<section class="bloco"><h2>Perfil e datas</h2><div class="campos">${s.norma === '779' ? html`<label class="largo">Perfil de atuação<select id="perfil" data-campo="sem:perfil">${opcoes(Object.entries(PERFIS).map(([k, p]) => [k, p.nome]), s.perfil)}</select></label>` : ''}<label>Início do semestre letivo<input id="inicio" type="date" data-campo="sem:inicio" value="${s.inicio}"></label></div>
${s.norma === '779' ? html`${faixaPerfil(f)}<p>${f.quando} <span class="fonte">${f.ref}</span></p>` : html`<p>Neste semestre valem a Res. 194/2018 e a IN 01/2018. Confirme os limites com a Direção de Ensino.</p>`}
<p><button type="button" class="link" data-acao="situacao" data-valor="afastamento">Estou afastado neste semestre inteiro</button></p></section>
<section class="bloco"><div class="barra"><h2>Turmas</h2><button type="button" class="botao leve" data-acao="nova-turma">Adicionar turma</button></div>
${s.turmas.length ? html`<div class="rolar" tabindex="0" role="region" aria-label="Tabela de turmas"><table class="tabela"><thead><tr><th>Soma</th><th>Disciplina e turma</th><th>CH no semestre</th><th>Por semana</th><th><span class="so-leitor">Ações</span></th></tr></thead><tbody>${s.turmas.map((x) => html`<tr class="${x.conta ? '' : 'fora'}"><td><input type="checkbox" id="tc-${x.id}" data-campo="turma:${x.id}:conta" ${x.conta ? cru('checked') : ''} aria-label="Somar ${x.disciplina} ${x.turma}"></td><td><b>${x.disciplina}</b> ${x.turma}<small>${[x.codigo, x.chTotal && `CH total ${x.chTotal}`, x.obs].filter(Boolean).join('. ')}</small></td><td>${fmt(x.chSemestre)}h</td><td>${fmt(semanal(x.chSemestre))}h</td><td><button type="button" class="link" data-acao="editar-turma" data-id="${x.id}">Editar</button></td></tr>`)}</tbody></table></div><p class="nota">Turma anual entra com metade da carga horária em cada semestre. A soma das turmas marcadas vira a linha "Aulas".</p>` : html`<p class="vazio">Sem turmas cadastradas. Você também pode lançar as horas de aula direto nas atividades.</p>`}</section>
<section class="bloco"><div class="barra"><h2>Atividades</h2><button type="button" class="botao" data-acao="nova-atividade">Adicionar atividade</button></div>
${falta < 0 ? html`<p>Desmarque o que não vai lançar. A atividade continua aqui, mas sai da soma e do RAD.</p>` : ''}
${s.norma === '779' && s.pit !== 'homologado' && ideal !== t.preparacao && t.aulas ? html`<div class="faixa-aviso"><p>Para igualar as aulas, a preparação deve ter ${fmt(ideal)}h.</p><button type="button" class="botao leve" data-acao="ajustar-preparacao">Ajustar preparação</button></div>` : ''}
${Object.entries(EIXOS).map(([x, e]) => { const l = s.atividades.filter((a) => a.eixo === x); return html`<div class="eixo ${x}"><h3>${cru(motivo(x))}${e.nome}<span>${fmt(t.porEixo[x])}h</span></h3>${l.map((a) => linhaPit(s, a))}${l.length ? '' : html`<p class="vazio">Nenhuma atividade.</p>`}</div>`; })}
${falta > 0 ? html`<p class="nota">Faltam ${fmt(falta)}h. Lance só o que você realmente vai fazer ou fez: cada linha precisará de comprovante no RAD.</p>` : ''}</section>
<section class="bloco"><h2>Anotações do planejamento</h2><label class="so-leitor" for="notas">Anotações</label><textarea id="notas" rows="5" data-campo="sem:notas" placeholder="O que planejou, combinou ou quer lembrar">${s.notas}</textarea></section></div>
${lateral(s, auditar(s, regime()), 'Conferência do plano')}</div>`;
}
function linhaPit(s, a) {
  const c = porId[a.tipo]; const auto = a.tipo === 'aulas' && aulasAutomaticas(s);
  return html`<div class="ativ${entra(a) ? '' : ' fora'}" id="a-${a.id}"><input type="checkbox" id="f-${a.id}" data-campo="ativ:${a.id}:usar" aria-label="Incluir no plano: ${a.titulo}" ${a.fora ? '' : cru('checked')}><div class="ativ-nome"><b>${a.titulo}</b>${a.remunerada ? html`<span class="marca-texto">paga, não soma</span>` : ''}${a.fora ? html`<span class="marca-texto">fora do plano</span>` : a.certeza === 'confirmar' ? html`<span class="marca-texto">a confirmar</span>` : ''}<small>${[c && c.nome !== a.titulo ? c.nome : '', c?.max != null && s.norma === '779' ? `até ${fmt(c.max)}h` : '', a.base].filter(Boolean).join('. ')}</small></div>
<label class="horas"><span class="so-leitor">Horas por semana de ${a.titulo}</span><input id="h-${a.id}" inputmode="decimal" data-campo="ativ:${a.id}:horas" value="${a.horas == null ? '' : fmt(a.horas)}" placeholder="?" ${auto ? cru('readonly title="Calculado pelas turmas"') : ''}><span aria-hidden="true">h</span></label><button type="button" class="link" data-acao="editar-atividade" data-id="${a.id}" aria-label="Editar ${a.titulo}">Editar</button></div>`;
}

const nomeArq = (c) => c.split('/').slice(1).join('/') || c;
function chips(s, arqs, id, todos) {
  const lista = ui.arquivos[s.id];
  if (arqs.length > 4 && !todos) return html`<details id="arqs-${id}"><summary>${arqs.length} arquivos vinculados</summary>${chips(s, arqs, id, true)}</details>`;
  return html`<ul class="chips">${arqs.map((c) => { const sumiu = lista && !lista.some((f) => f.caminho === c); return html`<li class="${sumiu ? 'sumiu' : ''}"><button type="button" class="chip" data-acao="abrir-arquivo" data-caminho="${c}">${nomeArq(c)}${sumiu ? ' (não está na pasta)' : ''}</button><button type="button" class="so-icone" data-acao="desvincular" data-id="${id}" data-caminho="${c}" aria-label="Desvincular ${nomeArq(c)}">✕</button></li>`; })}</ul>`;
}
function abaRad(s) {
  if (s.situacao === 'afastamento') return blocoAfastamento(s, true);
  return html`<div class="duas"><div class="principal">${s.pit !== 'homologado' ? html`<div class="faixa-aviso"><p>O SIGAA só abre o RAD com o PIT aprovado. Você já pode juntar os comprovantes aqui.</p></div>` : ''}
${Object.entries(EIXOS).map(([x, e]) => { const l = noPlano(s, x); return l.length ? html`<section class="bloco"><h2 class="titulo-eixo">${cru(motivo(x))}${e.nome}</h2>${l.map((a) => linhaRad(s, a))}</section>` : ''; })}
${s.atividades.length ? '' : html`<p class="vazio">O plano ainda não tem atividades. <a href="#/s/${s.id}/pit">Montar o PIT</a></p>`}</div>${lateral(s, auditarRad(s), 'O que falta para o RAD')}</div>`;
}
const PROVAS = [['falta', 'Falta'], ['parcial', 'Incompleto'], ['ok', 'Completo']];
function linhaRad(s, a) {
  const c = porId[a.tipo]; const menos = a.executado != null && a.horas != null && a.executado < a.horas;
  return html`<article class="rad ${a.prova}" id="a-${a.id}"><div class="rad-topo"><h3>${a.titulo}</h3><p>Planejado: ${h(a.horas)}</p></div>
<div class="rad-campos"><label>Feito (h por semana)<input id="e-${a.id}" inputmode="decimal" data-campo="ativ:${a.id}:executado" value="${a.executado == null ? '' : fmt(a.executado)}"></label>
<fieldset class="provas"><legend>Comprovante</legend>${PROVAS.map(([v, n]) => html`<label><input type="radio" id="p-${a.id}-${v}" name="p-${a.id}" value="${v}" data-campo="ativ:${a.id}:prova" ${a.prova === v ? cru('checked') : ''}><span>${n}</span></label>`)}</fieldset></div>
${c ? html`<p class="exige"><b>A norma pede:</b> ${c.provas.join(', ou ').replace(/, ou Atendimentos/, '. Atendimentos')}. <span class="fonte">${s.norma === '779' ? c.ref : 'Referência da norma atual; este semestre segue a de 2018.'}</span></p>` : ''}
${a.arquivos.length ? chips(s, a.arquivos, a.id) : ''}<div class="acoes"><button type="button" class="botao leve" data-acao="vincular" data-id="${a.id}">Vincular ou enviar arquivo</button></div>
<label>Situação do comprovante<input id="n-${a.id}" data-campo="ativ:${a.id}:provaNota" value="${a.provaNota}" placeholder="Ex.: pedir declaração com as horas"></label>
${menos || a.justificativa ? html`<label>Justificativa por ter feito menos<textarea id="j-${a.id}" rows="2" data-campo="ativ:${a.id}:justificativa">${a.justificativa}</textarea></label>` : ''}</article>`;
}

function abaArquivos(s) {
  const lista = ui.arquivos[s.id]; const link = pastas.drive?.ativo ? pastas.drive.linkSemestre(s.id) : s.driveId && `https://drive.google.com/drive/folders/${s.driveId}`;
  const usos = new Map(); s.atividades.forEach((a) => a.arquivos.forEach((c) => usos.set(c, [...(usos.get(c) || []), a.titulo]))); s.arquivosAfastamento.forEach((c) => usos.set(c, ['Afastamento']));
  const mostrar = lista || [...usos.keys()].sort().map((caminho) => ({ caminho })); const dois = ligadas().length === 2;
  const soPc = dois ? (lista || []).filter((f) => f.local && !f.drive) : []; const soDrive = dois ? (lista || []).filter((f) => f.drive && !f.local) : [];
  return html`<section class="bloco"><div class="barra"><h2>Arquivos do semestre</h2><div class="acoes">${link ? html`<a class="botao leve" href="${link}" target="_blank" rel="noopener">Abrir no Drive</a>` : ''}${ligadas().length ? html`<button type="button" class="botao" data-acao="enviar-solto">Enviar arquivos</button>` : ''}</div></div>
${ligadas().length ? '' : html`<div class="faixa-aviso"><p>Sem pasta conectada, aparecem só os arquivos já vinculados a uma atividade.</p><a class="botao leve" href="#/ajustes">Conectar pasta</a></div>`}
${soPc.length || soDrive.length ? html`<div class="faixa-aviso"><p>As pastas estão diferentes: ${plural(soPc.length, 'arquivo só no computador', 'arquivos só no computador')} e ${soDrive.length} só no Drive.</p><button type="button" class="botao leve" data-acao="igualar">Copiar o que falta</button></div>` : ''}
${pastasDe(s.situacao).concat(PASTA_AFASTAMENTO).filter((p, i, l) => l.indexOf(p) === i).map((p) => { const l = mostrar.filter((f) => f.caminho.startsWith(`${p}/`)); return l.length || p !== PASTA_AFASTAMENTO ? html`<h3>${p}</h3>${l.length ? html`<ul class="arquivos">${l.map((f) => html`<li><button type="button" class="chip" data-acao="abrir-arquivo" data-caminho="${f.caminho}">${nomeArq(f.caminho)}</button><span class="${usos.has(f.caminho) ? '' : 'solto'}">${usos.get(f.caminho)?.join('; ') || 'sem atividade'}</span></li>`)}</ul>` : html`<p class="vazio">Pasta vazia.</p>`}` : ''; })}</section>`;
}
function abaPendencias(s) {
  const abertas = s.pendencias.filter((p) => !p.feito); const feitas = s.pendencias.filter((p) => p.feito);
  const item = (p) => html`<li><label class="caixa"><input type="checkbox" id="pd-${p.id}" data-campo="pend:${p.id}" ${p.feito ? cru('checked') : ''}><span>${p.texto}</span></label><button type="button" class="so-icone" data-acao="tirar-pendencia" data-id="${p.id}" aria-label="Remover pendência">✕</button></li>`;
  return html`<div class="duas iguais"><section class="bloco"><h2>Pendências</h2><form class="nova-linha" data-envio="pendencia"><label class="so-leitor" for="nova-pend">Nova pendência</label><input id="nova-pend" name="texto" required maxlength="2000" placeholder="Ex.: pedir declaração do NDE com as horas"><button class="botao">Adicionar</button></form>
<ul class="tarefas">${abertas.map(item)}</ul>${abertas.length ? '' : html`<p class="tudo-certo">Nenhuma pendência aberta.</p>`}${feitas.length ? html`<details id="feitas"><summary>${plural(feitas.length, 'resolvida', 'resolvidas')}</summary><ul class="tarefas">${feitas.map(item)}</ul></details>` : ''}</section>
<section class="bloco"><h2>Lista de conferência</h2>${Object.entries(CHECKLIST).map(([g, l]) => html`<h3>${g}</h3><ul class="tarefas">${l.map(([k, t]) => html`<li><label class="caixa"><input type="checkbox" id="ck-${k}" data-campo="check:${k}" ${s.checklist[k] ? cru('checked') : ''}><span>${t}</span></label></li>`)}</ul>`)}</section></div>`;
}
function abaFolha(s) {
  const rad = ui.folha === 'rad'; const d = estado.d.docente; const t = totais(s);
  const linhas = Object.entries(EIXOS).map(([x, e]) => [e, noPlano(s, x)]).filter(([, l]) => l.length);
  return html`<section class="bloco folha"><div class="barra sem-impressao"><div class="escolha" role="group" aria-label="Documento">${[['pit', 'PIT'], ['rad', 'RAD']].map(([k, n]) => html`<button type="button" data-acao="folha" data-valor="${k}" aria-pressed="${k === ui.folha}">${n}</button>`)}</div><div class="acoes"><button type="button" class="botao leve" data-acao="copiar-folha">Copiar texto</button><button type="button" class="botao leve" data-acao="minutas">Minutas de declaração</button><button type="button" class="botao" data-acao="imprimir">Imprimir ou salvar em PDF</button></div></div>
<h2>${rad ? 'Relatório de Atividades Desenvolvidas' : 'Plano Individual de Trabalho'} ${s.id}</h2><p>${[d.nome, d.siape && `SIAPE ${d.siape}`, d.campus && `Campus ${d.campus}`, `${d.regime}h semanais`].filter(Boolean).join(', ')}</p>
${s.situacao === 'afastamento' ? html`<p><b>Afastamento.</b> ${s.textoAfastamento || s.portaria}</p>` : html`${s.norma === '779' ? html`<p>Perfil: ${PERFIS[s.perfil].nome} (${PERFIS[s.perfil].ref.replace(/, p\. \d+$/, '')})</p>` : ''}
${linhas.map(([e, l]) => html`<h3>${e.nome}</h3><div class="rolar" tabindex="0" role="region" aria-label="Atividades de ${e.nome}"><table class="tabela"><thead><tr><th>Atividade</th><th>${rad ? 'Planejado' : 'Horas por semana'}</th>${rad ? html`<th>Feito</th><th>Comprovante</th>` : html`<th>Horas no semestre</th>`}</tr></thead><tbody>${l.map((a) => html`<tr><td>${a.titulo}${rad && a.justificativa ? html`<small>Justificativa: ${a.justificativa}</small>` : ''}</td><td>${h(a.horas)}</td>${rad ? html`<td>${a.executado == null ? '' : h(a.executado)}</td><td>${a.arquivos.map(nomeArq).join('; ') || a.provaNota || 'falta'}</td>` : html`<td>${a.horas == null ? '' : `${fmt(a.horas * 20)}h`}</td>`}</tr>`)}</tbody></table></div>`)}
<p class="total"><b>Total: ${fmt(rad ? t.executado : t.planejado)}h de ${d.regime}h</b></p>`}<p class="sem-impressao nota">Use esta folha como guia para digitar no SIGAA. A plataforma não envia nada.</p></section>`;
}

function telaNormas() {
  return html`<section class="palco normas-topo"><h1>O que a norma diz</h1><div class="busca"><label for="busca">Procure por atividade, comprovante ou dúvida</label><input id="busca" type="search" value="${ui.busca}" placeholder="Ex.: evento, bolsa, prazo, declaração" autocomplete="off"></div>
${estado.d?.links.normas ? html`<p><a href="${estado.d.links.normas}" target="_blank" rel="noopener">Abrir a pasta com as normas completas</a></p>` : ''}</section><div id="achados">${achados()}</div>
<section class="bloco"><h2>Perfis e divisão das 40 horas</h2>${simulador()}<div class="rolar" tabindex="0" role="region" aria-label="Tabela de perfis"><table class="tabela"><thead><tr><th>Perfil</th><th>Aulas</th><th>Preparação</th><th>Reuniões</th><th>Outras</th></tr></thead><tbody>${PERFIS_SIM.map(([, f]) => html`<tr><td><b>${f.nome}</b><small>${f.ref}</small></td><td>${f.aulas.join(' a ')}h</td><td>${f.preparacao.join(' a ')}h</td><td>${f.reunioes == null ? 'na preparação' : `até ${f.reunioes}h`}</td><td>${f.restante[1] ? `${f.restante.join(' a ')}h` : 'nenhuma'}</td></tr>`)}</tbody></table></div></section>`;
}
function achados() {
  const d = buscar(DUVIDAS, ui.busca, (x) => x.join(' ')); const c = buscar(CATALOGO, ui.busca, (x) => [x.nome, EIXOS[x.eixo].nome, x.nota, ...x.provas].join(' ')).filter((x) => !ui.eixo || x.eixo === ui.eixo);
  return html`<p class="so-leitor" role="status">${d.length} dúvidas e ${c.length} atividades encontradas</p>
${d.length ? html`<section class="bloco"><h2>Dúvidas</h2>${d.map(([q, r, f]) => html`<details class="duvida" id="d-${DUVIDAS.findIndex((x) => x[0] === q)}" ${ui.busca && d.length < 4 ? cru('open') : ''}><summary>${q}</summary><p>${r}</p><p class="fonte">${f}</p></details>`)}</section>` : ''}
<section class="bloco"><div class="barra"><h2>Limites e comprovantes</h2><label class="em-linha">Eixo<select id="filtro-eixo" data-campo="norma:eixo">${opcoes([['', 'Todos'], ...Object.entries(EIXOS).map(([k, e]) => [k, e.nome])], ui.eixo)}</select></label></div>
${c.length ? html`<ul class="catalogo">${c.map((x) => html`<li>${cru(motivo(x.eixo))}<div><h3>${x.nome}</h3><p>${x.provas.join('. ')}.</p>${x.nota ? html`<p class="nota">${x.nota}</p>` : ''}<p class="fonte">${x.ref}</p></div><strong>${x.max == null ? 'sem limite fixo' : html`até ${fmt(x.max)}h`}</strong></li>`)}</ul>` : html`<p class="vazio">Nenhuma atividade com esse termo. Tente uma palavra mais curta.</p>`}</section>`;
}

function blocoConexoes() {
  const dr = pastas.drive?.ativo; const lo = pastas.local?.ativo;
  return html`<div class="conexoes"><div><h3>Google Drive</h3><p>${dr ? 'Conectado. Arquivos e dados são gravados na pasta PIT RAD.' : 'Lê a pasta PIT RAD, cria os semestres novos e envia os comprovantes.'}</p>
${dr ? html`<div class="acoes">${pastas.drive.raizId ? html`<a class="botao leve" href="https://drive.google.com/drive/folders/${pastas.drive.raizId}" target="_blank" rel="noopener">Abrir pasta</a>` : ''}<button type="button" class="botao leve" data-acao="desligar" data-valor="drive">Desconectar</button></div>` : cfg.clientId ? html`<button type="button" class="botao" data-acao="conectar" data-valor="drive">Conectar o Drive</button>` : html`<button type="button" class="botao" data-acao="preparar-drive">Preparar o acesso ao Drive</button><p class="nota">Só na primeira vez, cerca de 10 minutos.</p>`}</div>
<div><h3>Pasta do computador</h3><p>${lo ? 'Conectada. Arquivos e dados são gravados nela.' : temPastaLocal() ? 'Funciona agora, sem configurar nada. Escolha a pasta PIT_RAD.' : 'Este navegador não permite. Use o Chrome ou o Edge no computador.'}</p>
${lo ? html`<button type="button" class="botao leve" data-acao="desligar" data-valor="local">Desconectar</button>` : temPastaLocal() ? html`<button type="button" class="botao" data-acao="conectar" data-valor="local">${ui.temGuardada ? 'Reconectar a pasta' : 'Escolher a pasta'}</button>` : ''}</div></div>`;
}
function telaAjustes() {
  const d = estado.d?.docente ?? { nome: '', siape: '', campus: '', regime: 40 };
  return html`<h1>Ajustes</h1><section class="bloco"><h2>Pastas</h2>${blocoConexoes()}${ligadas().length === 2 ? html`<p class="nota">Com as duas conectadas, cada arquivo enviado vai para ambas.</p>` : ''}${cfg.clientId ? html`<p><button type="button" class="link" data-acao="preparar-drive">Trocar o código do Google</button></p>` : ''}</section>
<section class="bloco"><h2>Seus dados na folha</h2><div class="campos"><label>Nome<input id="dc-nome" data-campo="doc:nome" value="${d.nome}" autocomplete="name"></label><label>SIAPE<input id="dc-siape" inputmode="numeric" data-campo="doc:siape" value="${d.siape}"></label><label>Campus<input id="dc-campus" data-campo="doc:campus" value="${d.campus}"></label><label>Regime<select id="dc-regime" data-campo="doc:regime">${opcoes([['40', '40h ou dedicação exclusiva'], ['20', '20h']], String(d.regime))}</select></label><label class="largo">Endereço da pasta com as normas<input id="dc-normas" type="url" data-campo="link:normas" value="${estado.d?.links.normas || ''}" placeholder="https://drive.google.com/..."></label></div></section>
<section class="bloco"><h2>Backup</h2><p>Os dados ficam neste navegador e nas pastas que você conectar. Nada é enviado para outro lugar.</p><div class="acoes"><button type="button" class="botao leve" data-acao="baixar-backup" ${estado.d ? '' : cru('disabled')}>Baixar backup</button><button type="button" class="botao leve" data-acao="abrir-backup">Abrir backup</button><button type="button" class="botao perigo" data-acao="limpar" ${estado.d ? '' : cru('disabled')}>Apagar deste navegador</button></div></section>`;
}

/* ---------- desenho da tela ---------- */
const MENU = [['', 'Semestres'], ['normas', 'Normas'], ['ajustes', 'Ajustes']];
function pintarLigacao() {
  const b = $('#ligacao'); const n = ligadas().length; const sessao = pastas.drive && !pastas.drive.ativo;
  const [cl, t] = ui.salvando ? ['ocupado', 'Salvando'] : ui.sinc ? ['erro', 'Ver problema'] : sessao ? ['erro', 'Reconectar o Drive'] : n ? ['ok', n === 2 ? 'Drive e computador' : ligadas()[0].tipo === 'drive' ? 'Drive conectado' : 'Pasta conectada'] : ['', 'Conectar pasta'];
  b.className = `ligacao ${cl}`; b.textContent = t; b.title = ui.sinc || '';
}
function pintar({ nova = false } = {}) {
  const r = rota(); const main = $('#conteudo'); const foco = document.activeElement?.id; const abertos = [...main.querySelectorAll('details[open]')].map((d) => d.id); const y = scrollY;
  $('#menu').innerHTML = esc(MENU.map(([k, n]) => html`<a href="#/${k}" ${(r.tela === 'painel' || r.tela === 'semestre' ? '' : r.tela) === k ? cru('aria-current="page"') : ''}>${n}</a>`));
  main.innerHTML = esc({ painel: telaPainel, semestre: telaSemestre, normas: telaNormas, ajustes: telaAjustes }[r.tela]?.(r) ?? html`<section class="bloco"><h1>Página não encontrada</h1><p><a href="#/">Ir para os semestres</a></p></section>`);
  document.title = `${{ semestre: `${r.id}: ${ABAS.find((a) => a[0] === r.aba)?.[1] || 'PIT'}`, normas: 'Normas e dúvidas', ajustes: 'Ajustes' }[r.tela] || 'Semestres'} | Ladrilho`;
  if (!nova) { abertos.forEach((i) => i && document.getElementById(i)?.setAttribute('open', '')); if (foco && !dlg.open) document.getElementById(foco)?.focus({ preventScroll: true }); scrollTo({ top: y, behavior: 'instant' }); }
  pintarLigacao();
}
// Redesenhar com o botão do mouse apertado engoliria o clique; por isso espera soltar.
let apertado = false; let devendo = false; let marcado = 0;
addEventListener('pointerdown', () => { apertado = true; }, true);
const soltar = () => setTimeout(() => { apertado = false; if (devendo) { devendo = false; agendar(); } });
addEventListener('pointerup', soltar, true); addEventListener('pointercancel', soltar, true); addEventListener('dragend', soltar, true);
function agendar() { if (apertado) { devendo = true; return; } clearTimeout(marcado); marcado = setTimeout(() => pintar()); }

let telaAnterior = '';
function navegar() {
  if (dlg.open) dlg.close();
  const r = rota(); const chave = r.tela + (r.id || ''); const troca = () => { pintar({ nova: true }); if (chave !== telaAnterior) scrollTo({ top: 0, behavior: 'instant' }); telaAnterior = chave; };
  if (document.startViewTransition && telaAnterior && !matchMedia('(prefers-reduced-motion: reduce)').matches) document.startViewTransition(troca); else troca();
  if (r.s && !ui.arquivos[r.id]) tentar(listar)(r.id);
}

/* ---------- edição ---------- */
function editarCampo(el) {
  const [grupo, ...k] = el.dataset.campo.split(':'); const v = el.type === 'checkbox' ? el.checked : el.value; const s = rota().s;
  if (grupo === 'sim') { ui.simPerfil = v; ui.simAulas = PERFIS[v].aulas[0]; return agendar(); }
  if (grupo === 'norma') { ui.eixo = v; $('#achados').innerHTML = esc(achados()); $('#filtro-eixo').focus(); return; }
  estado.d ??= vazio();
  if (grupo === 'doc') estado.d.docente[k[0]] = k[0] === 'regime' ? Number(v) : v.trim();
  if (grupo === 'link') { if (v && !/^https:\/\//.test(v)) { avisar('Use um endereço que comece com https://', { erro: true }); return agendar(); } estado.d.links[k[0]] = v.trim(); }
  if (grupo === 'sem') s[k[0]] = v;
  if (grupo === 'pend') s.pendencias.find((p) => p.id === k[0]).feito = v;
  if (grupo === 'check') { if (v) s.checklist[k[0]] = true; else delete s.checklist[k[0]]; }
  if (grupo === 'turma') { s.turmas.find((t) => t.id === k[0])[k[1]] = v; recalcularAulas(s); }
  if (grupo === 'ativ') {
    const a = s.atividades.find((i) => i.id === k[0]);
    if (k[1] === 'horas' || k[1] === 'executado') { const n = numero(v); if (v.trim() && n == null) { avisar('Digite só números, como 2,5.', { erro: true }); return agendar(); } a[k[1]] = n == null ? null : arred(n); } else if (k[1] === 'usar') a.fora = !v; else a[k[1]] = v;
    if (k[1] === 'prova' && v === 'ok' && a.executado == null) a.executado = a.horas;
  }
  mudou();
}
function remover(lista, id, nome, depois = () => {}) { const i = lista.findIndex((x) => x.id === id); const [x] = lista.splice(i, 1); depois(); mudou(); avisar(`${nome} removida.`, { desfazer: () => { lista.splice(i, 0, x); depois(); mudou(); } }); }

function dialogoAtividade(a) {
  const nova = !a; const s = rota().s; const x = a || atividade({ tipo: 'proj-execucao', titulo: '' });
  abrirDialogo(nova ? 'Adicionar atividade' : 'Editar atividade', html`<form data-envio="atividade" data-id="${a?.id || ''}"><div class="campos">
<label class="largo">Tipo, conforme a norma<select id="fa-tipo" name="tipo">${Object.entries(EIXOS).map(([k, e]) => html`<optgroup label="${e.nome}">${opcoes(CATALOGO.filter((c) => c.eixo === k).map((c) => [c.id, c.max == null ? c.nome : `${c.nome} (até ${fmt(c.max)}h)`]), nova ? '' : x.tipo)}</optgroup>`)}<option value="outra" ${x.tipo === 'outra' ? cru('selected') : ''}>Outra, sem item na norma</option></select></label>
<div class="largo" id="fa-regra"></div><label class="largo" id="fa-eixo-campo">Eixo no SIGAA<select name="eixo" id="fa-eixo">${opcoes(Object.entries(EIXOS).map(([k, e]) => [k, e.nome]), x.eixo)}</select></label>
<label class="largo">Nome da atividade<input name="titulo" value="${nova ? '' : x.titulo}" maxlength="300" placeholder="Ex.: Comissão organizadora do evento"></label>
<label>Horas por semana<input name="horas" id="fa-horas" inputmode="decimal" value="${x.horas == null ? '' : fmt(x.horas)}"></label>
<label>Ou horas no semestre<input id="fa-total" inputmode="decimal" placeholder="÷ 20"></label>
<label>Situação<select name="certeza">${opcoes([['proposta', 'Certa'], ['confirmar', 'Falta confirmar']], x.certeza)}</select></label>
<label class="caixa"><input type="checkbox" name="remunerada" ${x.remunerada ? cru('checked') : ''}><span>Tem bolsa ou pagamento (não entra na soma)</span></label>
<label class="largo">De onde vêm as horas<input name="base" value="${x.base}" placeholder="Ex.: Portaria 123, 40h ÷ 20"></label></div>
<div class="acoes"><button class="botao">${nova ? 'Adicionar' : 'Salvar'}</button>${nova ? '' : html`<button type="button" class="botao perigo" data-acao="tirar-atividade" data-id="${x.id}">Remover</button>`}</div></form>`);
  const tipo = $('#fa-tipo'); const regra = (mudouTipo) => { const c = porId[tipo.value]; $('#fa-regra').innerHTML = c ? esc(html`<p class="exige"><b>Comprovante:</b> ${c.provas.join('. ')}. ${c.nota || ''} <span class="fonte">${s.norma === '779' ? c.ref : `${c.ref}. Este semestre segue a norma de 2018.`}</span></p>`) : ''; if (mudouTipo && c) $('#fa-eixo').value = c.eixo; };
  tipo.onchange = () => regra(true); regra(nova);
  $('#fa-total').oninput = (ev) => { const n = numero(ev.target.value); if (n != null) $('#fa-horas').value = fmt(semanal(n)); };
}
function dialogoTurma(t) {
  const x = t || turma(); const nova = !t;
  abrirDialogo(nova ? 'Adicionar turma' : 'Editar turma', html`<form data-envio="turma" data-id="${t?.id || ''}"><div class="campos"><label class="largo">Disciplina<input name="disciplina" required value="${x.disciplina}"></label><label>Código<input name="codigo" value="${x.codigo}"></label><label>Turma<input name="turma" value="${x.turma}"></label>
<label>Carga horária total<input name="chTotal" id="ft-total" value="${x.chTotal}"></label><label>Suas horas neste semestre<input name="chSemestre" id="ft-sem" inputmode="decimal" required value="${x.chSemestre ? fmt(x.chSemestre) : ''}"></label>
<label class="caixa largo"><input type="checkbox" id="ft-anual"><span>É anual: usar metade da carga total</span></label><label class="caixa largo"><input type="checkbox" name="conta" ${x.conta ? cru('checked') : ''}><span>Somar nas aulas (desmarque se a turma foi paga)</span></label><label class="largo">Observação<input name="obs" value="${x.obs}"></label></div>
<div class="acoes"><button class="botao">${nova ? 'Adicionar' : 'Salvar'}</button>${nova ? '' : html`<button type="button" class="botao perigo" data-acao="tirar-turma" data-id="${x.id}">Remover</button>`}</div></form>`);
  const calc = () => { const n = numero($('#ft-total').value); if (n != null && (nova || $('#ft-anual').checked)) $('#ft-sem').value = fmt($('#ft-anual').checked ? n / 2 : n); };
  $('#ft-anual').onchange = calc; $('#ft-total').onchange = calc;
}
function dialogoSemestre() {
  const ult = estado.d?.semestres.at(-1); const hoje = new Date(); const id = ult ? proximoId(ult.id) : `${hoje.getFullYear()}.${hoje.getMonth() < 6 ? 1 : 2}`;
  const cont = ult?.atividades.filter((a) => !['aulas', 'preparacao', 'reunioes'].includes(a.tipo)) || [];
  abrirDialogo('Novo semestre', html`<form data-envio="semestre"><div class="campos"><label>Semestre<input name="id" required pattern="20[0-9]{2}\\.[12]" title="Ano, ponto e 1 ou 2. Ex.: 2027.1" value="${id}"></label><label>Início do semestre letivo<input name="inicio" type="date"></label></div>
${cont.length ? html`<fieldset class="continua"><legend>O que continua de ${ult.id}? Entra como "falta confirmar".</legend>${cont.map((a) => html`<label class="caixa"><input type="checkbox" name="copiar" value="${a.id}" ${a.eixo === 'gestao' || /comite|grupo|maker|lider/.test(a.tipo) ? cru('checked') : ''}><span>${a.titulo} (${h(a.horas)})</span></label>`)}</fieldset>` : ''}
<p class="nota">${ligadas().length ? 'As pastas do semestre serão criadas junto.' : 'Conecte uma pasta em Ajustes para criar também as pastas dos comprovantes.'}</p><div class="acoes"><button class="botao">Criar semestre</button></div></form>`);
}
async function criarPastas(s) { for (const p of ligadas()) await p.garantir(s.id, s.situacao); }

const alvo = (id) => { const s = rota().s; return id === 'afastamento' ? { lista: s.arquivosAfastamento, pasta: PASTA_AFASTAMENTO, titulo: 'Portaria de afastamento' } : (() => { const a = s.atividades.find((i) => i.id === id); return { a, lista: a.arquivos, pasta: EIXOS[a.eixo].pasta, titulo: a.titulo }; })(); };
function dialogoVincular(id) {
  const s = rota().s; const al = alvo(id); const todos = ui.arquivos[s.id] || []; const ordem = [...todos].sort((a, b) => b.caminho.startsWith(al.pasta) - a.caminho.startsWith(al.pasta));
  abrirDialogo(`Comprovantes: ${al.titulo}`, ligadas().length ? html`<form data-envio="vincular" data-id="${id}"><div class="acoes"><button type="button" class="botao" data-acao="enviar-para" data-id="${id}">Enviar arquivo novo</button></div>
${ordem.length ? html`<label>Ou marque os que já estão na pasta<input id="fv-busca" type="search" placeholder="Filtrar pelo nome" autocomplete="off"></label><div class="lista-arq">${ordem.map((f) => html`<label class="caixa"><input type="checkbox" name="arq" value="${f.caminho}" ${al.lista.includes(f.caminho) ? cru('checked') : ''}><span>${f.caminho}</span></label>`)}</div><div class="acoes"><button class="botao">Salvar vínculos</button></div>` : html`<p class="vazio">Ainda não há arquivos na pasta deste semestre.</p>`}</form>` : html`<p>Conecte a pasta PIT RAD para escolher ou enviar o arquivo.</p>${blocoConexoes()}`, 'largo');
  const b = $('#fv-busca'); if (b) b.oninput = () => { dlg.querySelectorAll('.lista-arq label').forEach((l) => { l.hidden = !buscar([l.textContent], b.value, (t) => t).length; }); };
}
function escolherArquivos(varios = true, aceitar = '') { return new Promise((ok) => { const i = document.createElement('input'); i.type = 'file'; i.multiple = varios; i.accept = aceitar; i.onchange = () => ok([...i.files]); i.oncancel = () => ok([]); i.click(); }); }
async function enviarArquivos(s, pasta, arquivos) {
  const nomes = [];
  for (const f of arquivos) {
    avisar(`Enviando ${f.name}`); let nome = f.name;
    // O mesmo nome vale nas duas pastas; por isso o segundo envio reaproveita o nome aceito no primeiro.
    for (const p of ligadas()) nome = (await p.enviar(s.id, pasta, f, nome)).caminho.slice(pasta.length + 1);
    nomes.push(`${pasta}/${nome}`.normalize('NFC'));
  }
  await listar(s.id); return nomes;
}
function baixarTexto(nome, texto) { const u = URL.createObjectURL(new Blob([texto], { type: 'application/json' })); const a = Object.assign(document.createElement('a'), { href: u, download: nome }); a.click(); setTimeout(() => URL.revokeObjectURL(u), 5000); }
const copiar = async (t, msg = 'Texto copiado.') => { await navigator.clipboard.writeText(t); avisar(msg); };
function irPara(id) { const el = document.getElementById(`a-${id}`); if (!el) return; el.scrollIntoView({ block: 'center', behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' }); el.classList.remove('realce'); requestAnimationFrame(() => el.classList.add('realce')); el.querySelector('input:not([readonly]),button')?.focus({ preventScroll: true }); }

const ACOES = {
  fechar: () => dlg.close(), 'ir-ajustes': () => { if (ui.sinc && ligadas().length) { avisar(ui.sinc, { erro: true }); return sincronizar(); } if (pastas.drive && !pastas.drive.ativo) return conectar('drive'); location.hash = '#/ajustes'; },
  tema() { const r = document.documentElement; const escuro = r.dataset.tema ? r.dataset.tema === 'escuro' : matchMedia('(prefers-color-scheme: dark)').matches; cfg.tema = r.dataset.tema = escuro ? 'claro' : 'escuro'; salvarCfg(); },
  comecar() { estado.d ??= vazio(); guardar(); pintar(); dialogoSemestre(); }, 'novo-semestre': dialogoSemestre,
  async 'abrir-backup'() {
    const [f] = await escolherArquivos(false, '.json,application/json'); if (!f) return; let d; try { d = normalizar(JSON.parse(await f.text())); } catch (e) { throw new Error(e instanceof SyntaxError ? 'Não consegui ler este arquivo. Escolha o backup em .json.' : e.message); }
    if (estado.d?.semestres.length && await perguntar('Trocar os dados atuais?', `O backup tem ${plural(d.semestres.length, 'semestre', 'semestres')} e vai substituir os dados deste navegador. Uma cópia dos atuais será baixada antes.`, 'Trocar') !== 'sim') return;
    if (estado.d?.semestres.length) baixarTexto('pit-rad-antes-da-troca.json', JSON.stringify(estado.d, null, 1));
    estado.d = d; mudou(); location.hash = '#/'; avisar('Dados abertos.');
  },
  'baixar-backup': () => baixarTexto(`pit-rad-${new Date().toISOString().slice(0, 10)}.json`, JSON.stringify(estado.d, null, 1)),
  async limpar() { if (await perguntar('Apagar deste navegador?', 'Os semestres somem daqui. O que está nas pastas conectadas continua lá. Baixe um backup antes, se não tiver pasta conectada.', 'Apagar') !== 'sim') return; clearTimeout(relogio); await pastas.local?.sair(); pastas.drive?.sair(); pastas.drive = pastas.local = null; apagarDaqui(); estado.d = null; location.hash = '#/'; pintar(); },
  async 'trazer-extras'() {
    abrirDialogo('Semestres encontrados na pasta', html`<form data-envio="extras">${ui.extras.map((i) => html`<label class="caixa"><input type="checkbox" name="id" value="${i}" ${normaDe(i) === '779' ? cru('checked') : ''}><span>${i}</span></label>`)}<div class="acoes"><button class="botao">Trazer marcados</button></div></form>`);
  },
  conectar: (b) => { dlg.open && dlg.close(); return b.dataset.valor === 'local' ? conectar('local', { raiz: ui.temGuardada }) : conectar('drive'); },
  async desligar(b) { const v = b.dataset.valor; await sincronizar(); await pastas[v].sair(); pastas[v] = null; if (v === 'local') ui.temGuardada = null; ui.arquivos = {}; agendar(); },
  'preparar-drive': () => abrirDialogo('Preparar o acesso ao Drive', html`<p>O Google exige que cada site tenha um código próprio para pedir acesso ao Drive. Você cria o seu uma vez, de graça, com a conta do IFPA.</p><ol class="passos">
<li>Abra o <a href="https://console.cloud.google.com/projectcreate" target="_blank" rel="noopener">Google Cloud</a> e crie um projeto chamado "PIT RAD".</li><li>Ative a <a href="https://console.cloud.google.com/apis/library/drive.googleapis.com" target="_blank" rel="noopener">Google Drive API</a> nesse projeto.</li>
<li>Em <a href="https://console.cloud.google.com/auth/overview" target="_blank" rel="noopener">Google Auth Platform</a>, informe o nome e o e-mail. Em público, escolha "Interno". Se essa opção não aparecer, escolha "Externo" e inclua seu e-mail em usuários de teste.</li>
<li>Em <a href="https://console.cloud.google.com/auth/clients" target="_blank" rel="noopener">Clientes</a>, crie um do tipo "Aplicativo da Web" e coloque esta origem JavaScript: <code>${location.origin}</code> <button type="button" class="link" data-acao="copiar" data-texto="${location.origin}">Copiar</button></li><li>Copie o ID do cliente e cole abaixo.</li></ol>
<form data-envio="cliente"><label>ID do cliente<input name="id" required value="${cfg.clientId}" pattern="[0-9]+-[a-z0-9]+\\.apps\\.googleusercontent\\.com" title="Termina em .apps.googleusercontent.com" autocomplete="off"></label><p class="nota">Não cole a chave secreta. Ela não é usada aqui.</p><div class="acoes"><button class="botao">Salvar e conectar</button></div></form>`, 'largo'),
  situacao(b) { const s = rota().s; s.situacao = b.dataset.valor; mudou(); },
  'nova-turma': () => dialogoTurma(), 'editar-turma': (b) => dialogoTurma(rota().s.turmas.find((t) => t.id === b.dataset.id)),
  'tirar-turma'(b) { const s = rota().s; dlg.close(); const zerar = () => { recalcularAulas(s); if (!s.turmas.length) { const a = s.atividades.find((i) => i.tipo === 'aulas'); if (a) a.horas = 0; } }; remover(s.turmas, b.dataset.id, 'Turma', zerar); },
  'nova-atividade': () => dialogoAtividade(), 'editar-atividade': (b) => dialogoAtividade(rota().s.atividades.find((a) => a.id === b.dataset.id)),
  'tirar-atividade'(b) { dlg.close(); remover(rota().s.atividades, b.dataset.id, 'Atividade'); },
  'ajustar-preparacao'() { const s = rota().s; let a = s.atividades.find((i) => i.tipo === 'preparacao'); if (!a) { a = atividade({ tipo: 'preparacao' }); s.atividades.push(a); } a.horas = 0; const outras = totais(s).preparacao; a.horas = Math.max(0, arred(preparacaoIdeal(s) - outras)); mudou(); },
  'tirar-pendencia': (b) => remover(rota().s.pendencias, b.dataset.id, 'Pendência'),
  vincular: (b) => dialogoVincular(b.dataset.id),
  desvincular(b) { const l = alvo(b.dataset.id).lista; const i = l.indexOf(b.dataset.caminho); l.splice(i, 1); mudou(); avisar('Vínculo desfeito. O arquivo continua na pasta.', { desfazer: () => { l.splice(i, 0, b.dataset.caminho); mudou(); } }); },
  async 'enviar-para'(b) { const s = rota().s; const al = alvo(b.dataset.id); const fs = await escolherArquivos(); if (!fs.length) return; dlg.close(); const novos = await enviarArquivos(s, al.pasta, fs); al.lista.push(...novos); if (al.a?.prova === 'falta') al.a.prova = 'parcial'; mudou(); avisar('Arquivo enviado e vinculado. Marque "Completo" depois de conferir.'); },
  'enviar-solto'() { const s = rota().s; abrirDialogo('Para qual pasta?', html`<div class="acoes empilhar">${pastasDe(s.situacao).map((p) => html`<button type="button" class="botao leve" data-acao="enviar-pasta" data-valor="${p}">${p}</button>`)}</div>`); },
  async 'enviar-pasta'(b) { const s = rota().s; const fs = await escolherArquivos(); dlg.close(); if (fs.length) { await enviarArquivos(s, b.dataset.valor, fs); avisar(`${plural(fs.length, 'arquivo enviado', 'arquivos enviados')}.`); } },
  async igualar() { const s = rota().s; for (const f of ui.arquivos[s.id].filter((i) => !i.local || !i.drive)) { const [de, para] = f.local ? ['local', 'drive'] : ['drive', 'local']; const c = f.caminho.split('/'); const nome = c.pop(); avisar(`Copiando ${nome}`); await pastas[para].enviar(s.id, c.join('/'), await pastas[de].baixar(s.id, f[de]), nome); } await listar(s.id); avisar('As duas pastas estão iguais.'); },
  async 'abrir-arquivo'(b) {
    const s = rota().s; const f = ui.arquivos[s.id]?.find((i) => i.caminho === b.dataset.caminho);
    if (f?.drive) return void window.open(f.drive.link, '_blank', 'noopener');
    if (f?.local) { const arq = await pastas.local.baixar(s.id, f.local); const pdf = /\.(pdf|png|jpe?g)$/i.test(arq.name); const u = URL.createObjectURL(arq); if (pdf) window.open(u, '_blank'); else Object.assign(document.createElement('a'), { href: u, download: arq.name }).click(); setTimeout(() => URL.revokeObjectURL(u), 60000); return; }
    avisar(ligadas().length ? 'Este arquivo não está na pasta. Pode ter mudado de nome.' : 'Conecte a pasta PIT RAD para abrir o arquivo.', { erro: true });
  },
  folha(b) { ui.folha = b.dataset.valor; pintar(); $(`[data-acao=folha][data-valor=${ui.folha}]`).focus(); }, imprimir: () => print(), copiar: (b) => copiar(b.dataset.texto),
  'copiar-folha'() { const s = rota().s; const rad = ui.folha === 'rad'; const l = s.situacao === 'afastamento' ? [s.textoAfastamento || s.portaria] : Object.entries(EIXOS).flatMap(([x, e]) => { const as = noPlano(s, x); return as.length ? ['', e.nome.toUpperCase(), ...as.map((a) => `- ${a.titulo}: ${h(a.horas)} por semana${rad ? `; feito: ${a.executado == null ? 'a preencher' : h(a.executado)}${a.justificativa ? `; justificativa: ${a.justificativa}` : ''}` : ''}`)] : []; }); return copiar([`${ui.folha.toUpperCase()} ${s.id}`, ...l, ...(s.situacao === 'afastamento' ? [] : ['', `Total: ${fmt(rad ? totais(s).executado : totais(s).planejado)}h`])].join('\n')); },
  minutas() { const s = rota().s; const m = minutas(s, estado.d.docente); abrirDialogo('Minutas de declaração', html`<p>Textos nos modelos da IN 01/2022, já preenchidos com o seu plano. Só valem depois que o setor conferir e assinar.</p>${m.map((x) => html`<details id="m-${x.id}"><summary>${x.nome}</summary><pre>${x.texto}</pre><button type="button" class="botao leve" data-acao="copiar" data-texto="${x.texto}">Copiar</button></details>`)}`, 'largo'); },
};
const ENVIOS = {
  pendencia(f) { rota().s.pendencias.push({ id: novoId(), texto: f.get('texto').trim(), feito: false }); mudou(); setTimeout(() => { const i = $('#nova-pend'); i.value = ''; i.focus(); }, 30); },
  atividade(f, el) {
    const s = rota().s; const txtH = f.get('horas'); const horas = numero(txtH); if (txtH.trim() && horas == null) throw new Error('Digite só números nas horas, como 2,5.');
    const campos = { tipo: f.get('tipo'), eixo: f.get('eixo'), titulo: f.get('titulo').trim() || porId[f.get('tipo')]?.nome || 'Atividade', horas: horas == null ? null : arred(horas), certeza: f.get('certeza'), base: f.get('base').trim(), remunerada: f.has('remunerada') };
    if (el.dataset.id) Object.assign(s.atividades.find((a) => a.id === el.dataset.id), campos); else s.atividades.push(atividade(campos));
    recalcularAulas(s); dlg.close(); mudou();
  },
  turma(f, el) {
    const s = rota().s; const ch = numero(f.get('chSemestre')); if (ch == null) throw new Error('Digite as horas do semestre só com números.');
    const c = { ...Object.fromEntries(['disciplina', 'codigo', 'turma', 'chTotal', 'obs'].map((k) => [k, f.get(k).trim()])), chSemestre: ch, conta: f.has('conta') };
    if (el.dataset.id) Object.assign(s.turmas.find((t) => t.id === el.dataset.id), c); else s.turmas.push(turma(c));
    recalcularAulas(s); dlg.close(); mudou();
  },
  async semestre(f) {
    const id = f.get('id').trim(); if (sem(id)) throw new Error(`O semestre ${id} já existe.`); const ult = estado.d?.semestres.at(-1); estado.d ??= vazio();
    const ativs = f.getAll('copiar').map((i) => ult.atividades.find((a) => a.id === i)).map((a) => atividade({ tipo: a.tipo, eixo: a.eixo, titulo: a.titulo, horas: a.horas, base: a.base, remunerada: a.remunerada, certeza: 'confirmar' }));
    const s = semestre({ id, inicio: f.get('inicio'), perfil: ult?.perfil, atividades: [...['aulas', 'preparacao', 'reunioes'].map((tipo) => atividade({ tipo, horas: tipo === 'reunioes' ? 2 : 0 })), ...ativs] });
    estado.d.semestres.push(s); estado.d.semestres.sort((a, b) => a.id.localeCompare(b.id)); ui.extras = ui.extras.filter((i) => i !== id); dlg.close(); mudou(); location.hash = `#/s/${id}/pit`; await criarPastas(s); avisar(`Semestre ${id} criado.`);
  },
  extras(f) { for (const id of f.getAll('id')) estado.d.semestres.push(semestre({ id })); estado.d.semestres.sort((a, b) => a.id.localeCompare(b.id)); ui.extras = ui.extras.filter((i) => !sem(i)); dlg.close(); mudou(); },
  vincular(f, el) { const l = alvo(el.dataset.id).lista; const todos = new Set(ui.arquivos[rota().id].map((x) => x.caminho)); const ficam = l.filter((c) => !todos.has(c)); l.splice(0, l.length, ...ficam, ...f.getAll('arq')); const a = alvo(el.dataset.id).a; if (a?.prova === 'falta' && l.length) a.prova = 'parcial'; dlg.close(); mudou(); },
  async cliente(f) { cfg.clientId = f.get('id').trim(); salvarCfg(); pastas.drive = null; dlg.close(); await conectar('drive'); },
};

document.addEventListener('click', (ev) => {
  const ir = ev.target.closest('[data-ir]'); if (ir) { ev.preventDefault(); return irPara(ir.dataset.ir); }
  const b = ev.target.closest('[data-acao]'); if (b) { ev.preventDefault(); tentar(ACOES[b.dataset.acao])(b); } else if (ev.target === dlg) dlg.close();
});
document.addEventListener('change', (ev) => { if (ev.target.dataset?.campo) editarCampo(ev.target); });
document.addEventListener('input', (ev) => {
  if (ev.target.id === 'busca') { ui.busca = ev.target.value; $('#achados').innerHTML = esc(achados()); }
  if (ev.target.id === 'sim-aulas') { ui.simAulas = Number(ev.target.value); $('#sim-valor').textContent = `${ui.simAulas}h`; $('#sim-saida').innerHTML = esc(resultadoSimulador()); }
});
document.addEventListener('submit', (ev) => { const t = ev.target.dataset.envio; if (t) { ev.preventDefault(); tentar(ENVIOS[t])(new FormData(ev.target), ev.target); } });
addEventListener('hashchange', navegar);
addEventListener('storage', (ev) => { if (ev.key === CHAVE) { carregar(); agendar(); } });
addEventListener('beforeunload', (ev) => { if (ui.salvando) ev.preventDefault(); });

carregar(); navegar();
if (temPastaLocal()) pastaGuardada().then(async (raiz) => { if (raiz) { ui.temGuardada = raiz; await conectar('local', { raiz, silencioso: true }); if (!pastas.local?.ativo) { pastas.local = null; agendar(); } } }).catch(falhou);
