import { EIXOS, NORMAS, refDa, PERFIS, REGIMES, CALCULOS, perfisDo, CATALOGO, porId, CHECKLIST, DUVIDAS, PASTA_AFASTAMENTO, FORA_DO_PIT, eixoNoSigaa, SITUACAO_194 } from './regras.js';
import { fmt, entra, numero, semanal, totais, auditar, auditarRad, auditarProvas, naoFeita, comoExecutado, pitAprovado, memoria, horasTurmas, preparacaoIdeal, itensDoEixo, incisosDo, obsSugerida, obsRad, passosSigaa, paraLancar, nomeTurma, proximoId, prazos, buscar, ID_SEMESTRE, normaDe, arred, soPlano, comprovadasDe, regimeDe, basesPara, continuaveis, turmasAnuais, limiteDe, saldo, rotulosSaldo, escolhasDoEixo, FILTROS_SALDO, dataBR, resumoAtendimento, turmasVinculadas } from './calculo.js';
import { documentos } from './documentos.js';
import { estado, cfg, salvarCfg, carregar, guardar, marcarMudanca, normalizar, semestre, atividade, formacao, NIVEIS, turma, vazio, novoId, recalcularAulas, aulasAutomaticas, marcarProva, adicionarSemProva, incluirNoPlano, mudarSituacao, docenteDe, mudarRegime, continuar, continuarTurma, decidirSincronia, salvarAtendimento, mudarHorario, apagarDaqui, ESTADOS, CHAVE } from './estado.js';
import { criarDrive, criarLocal, temPastaLocal, pastaGuardada, pastasDe } from './pastas.js';
import { ladrilhos, motivo } from './ladrilhos.js';
import { minutas } from './minutas.js';

/* ---------- HTML seguro: todo texto passa por escape ---------- */
class Cru { constructor(t) { this.t = t; } toString() { return this.t; } }
const cru = (t) => new Cru(t);
const esc = (v) => (v == null || v === false ? '' : v instanceof Cru ? v.t : Array.isArray(v) ? v.map(esc).join('') : String(v).replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`));
const html = (p, ...v) => new Cru(p.reduce((s, t, i) => s + t + (i < v.length ? esc(v[i]) : ''), ''));
const $ = (q, r = document) => r.querySelector(q);

const ui = { arquivos: {}, extras: [], sinc: '', salvando: false, animou: new Set(), simPerfil: 'geral', simAulas: 14, busca: '', eixo: '', folha: 'pit', filtroSaldo: 'todos' };
const pastas = { drive: null, local: null };
const ligadas = () => [pastas.drive, pastas.local].filter((p) => p?.ativo);
const sem = (id) => estado.d?.semestres.find((s) => s.id === id);
const docente = (s, doc) => docenteDe(s, doc, estado.d.docente);
const rota = () => { const p = decodeURIComponent(location.hash.slice(2)).split('/'); return p[0] === 's' ? { tela: 'semestre', s: sem(p[1]), id: p[1], aba: p[2] || 'pit' } : { tela: p[0] || 'painel' }; };
const noPlano = (s, x) => s.atividades.filter((a) => a.eixo === x && entra(a));
const h = (v) => (v == null ? 'a definir' : `${fmt(v)}h`);
const plural = (n, um, varios) => `${n} ${n === 1 ? um : varios}`;
const RAMO = { rascunho: 'em preenchimento', enviado: 'cadastrado', aprovado: 'aprovado', homologado: 'homologado' };
const SITUACAO = { rascunho: 'Em preenchimento', enviado: 'Cadastrado, aguardando análise', aprovado: 'Aprovado pela Coordenação', homologado: 'Homologado pela Diretoria' };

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
      cfg[`base-${p.tipo}`] = revisao; if (!remoto) cfg.docs[p.tipo] = {}; salvarCfg();
      await gravarDocumentos(p);
    }
    ui.sinc = '';
  } finally { ui.salvando = false; pintarLigacao(); }
}
// Os .md saem dos dados. Guarda o último texto gravado em cada pasta para só refazer o que mudou.
async function gravarDocumentos(p) {
  const feitos = cfg.docs[p.tipo] ??= {};
  for (const s of estado.d?.semestres || []) for (const [nome, texto] of documentos(s)) {
    const chave = `${s.id}/${nome}`; const marca = resumir(texto); if (feitos[chave] === marca) continue;
    await p.gravarDocumento(s.id, nome, texto); feitos[chave] = marca; salvarCfg();
  }
}
const resumir = (t) => { let n = 5381; for (let i = 0; i < t.length; i++) n = ((n * 33) ^ t.charCodeAt(i)) >>> 0; return `${t.length}-${n}`; };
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
const simulador = () => { const f = PERFIS[ui.simPerfil]; const v = Math.min(f.aulas[1], Math.max(f.aulas[0], ui.simAulas)); return html`<div class="simulador"><div class="sim-campos"><label>Grupo<select id="sim-perfil" data-campo="sim:perfil">${opcoes(PERFIS_SIM.map(([k, i]) => [k, i.nome]), ui.simPerfil)}</select></label><label for="sim-aulas">Horas de aula por semana <output id="sim-valor">${v}h</output><input id="sim-aulas" type="range" min="${f.aulas[0]}" max="${f.aulas[1]}" step="1" value="${v}"></label><p>${f.quando}</p><p class="fonte">${f.ref}</p></div><div id="sim-saida">${resultadoSimulador()}</div></div>`; };

/* ---------- telas ---------- */
function telaBoasVindas() {
  return html`<section class="palco abertura"><div class="abertura-texto"><h1>Plano Individual de Trabalho e Relatório de Atividades Desenvolvidas</h1>
<p>Primeiro você monta o PIT com as horas do semestre. Depois que ele é aprovado, o RAD compara o que foi planejado com o que foi executado e comprovado.</p>
<div class="acoes"><button type="button" class="botao claro" data-acao="comecar">Criar PIT</button><button type="button" class="botao contorno" data-acao="abrir-backup">Abrir backup</button></div></div>
<div class="abertura-peca" aria-hidden="true">${cru(ladrilhos(EXEMPLO, { cols: 8, animar: true }))}</div></section>
<section class="bloco"><h2>Pasta PIT RAD</h2><p>Conecte a pasta para carregar os semestres e os comprovantes já guardados.</p>${blocoConexoes()}</section>
<section class="bloco"><h2>Distribuição da carga horária semanal</h2>${simulador()}</section>`;
}
const EXEMPLO = { turmas: [], atividades: [['aulas', 14, 'ok'], ['preparacao', 12, 'ok'], ['reunioes', 2, 'falta'], ['proj-execucao', 4, 'ok'], ['part-evento', 1, 'falta'], ['ext-participacao', 4, 'ok'], ['comissao', 3, 'falta']].map(([tipo, horas, prova]) => atividade({ tipo, horas, prova })) };

function telaPainel() {
  const { d } = estado; if (!d) return telaBoasVindas();
  const pits = d.semestres.filter((s) => !pitAprovado(s)).length; const rads = d.semestres.filter((s) => pitAprovado(s) && s.rad !== 'homologado').length; const pend = d.semestres.flatMap((s) => s.pendencias.filter((p) => !p.feito)).length;
  return html`<section class="palco painel-topo"><div><h1>Semestres</h1>
<p>${[d.docente.nome, REGIMES[d.docente.tipoRegime].nome].filter(Boolean).join(', ')}</p></div>
<dl class="numeros"><div><dt>${pits === 1 ? 'PIT sem aprovação' : 'PITs sem aprovação'}</dt><dd>${pits}</dd></div><div><dt>${rads === 1 ? 'RAD a concluir' : 'RADs a concluir'}</dt><dd>${rads}</dd></div><div><dt>pendências abertas</dt><dd>${pend}</dd></div></dl></section>
<div class="barra">${legenda()}<button type="button" class="botao" data-acao="novo-semestre">Novo semestre</button></div>
${ui.extras.length ? html`<div class="faixa-aviso"><p>A pasta tem semestres que ainda não estão aqui: ${ui.extras.join(', ')}.</p><button type="button" class="botao leve" data-acao="trazer-extras">Escolher quais trazer</button></div>` : ''}
${d.semestres.length ? html`<ol class="linha">${[...d.semestres].reverse().map(linhaSemestre)}</ol><p class="nota-legenda">Cada quadrado é 1 hora por semana. Contorno: planejada. Tracejado: a confirmar. Preenchido: comprovada.</p>` : html`<p class="vazio">Nenhum semestre ainda. Crie o primeiro para montar o PIT.</p>`}`;
}
function linhaSemestre(s) {
  const t = totais(s); const af = s.situacao === 'afastamento'; const pend = s.pendencias.filter((p) => !p.feito).length; const ok = pitAprovado(s);
  const pz = prazos(s, sem(proximoId(s.id)));
  return html`<li><a class="semestre" href="#/s/${s.id}/${ok ? 'rad' : 'pit'}"><span class="num">${s.id}</span>
<span class="sem-pecas">${af ? html`<span class="afastado">Afastamento${s.portaria ? `: ${s.portaria}` : ''}</span>` : cru(ladrilhos(s, { cols: 20, regime: regimeDe(s), mini: true }))}</span>
<span class="sem-info"><b>${af ? 'Só a portaria' : `${fmt(t.planejado)}h de ${regimeDe(s)}h`}</b><span>PIT ${RAMO[s.pit]}${pz.pit && s.pit !== 'homologado' ? `, homologar até ${dataBR(pz.pit)}` : ''}</span><span>RAD ${ok ? RAMO[s.rad] : 'aguarda aprovação do PIT'}${ok && pz.rad && s.rad !== 'homologado' ? `, homologar até ${dataBR(pz.rad)}` : ''}</span><span>${situacaoRad(s)}</span>${pend ? html`<span>${plural(pend, 'pendência', 'pendências')}</span>` : ''}</span></a></li>`;
}

const ABAS = [['pit', 'PIT'], ['rad', 'RAD'], ['comprovantes', 'Comprovação'], ['calculo', 'Cálculo'], ['pendencias', 'Pendências'], ['folha', 'Lançar no SIGAA']];
function telaSemestre({ s, id, aba }) {
  if (!s) return html`<section class="bloco"><h1>Semestre ${id} não encontrado</h1><p><a href="#/">Voltar aos semestres</a></p></section>`;
  const corpo = { pit: abaPit, calculo: abaCalculo, comprovantes: abaComprovantes, rad: abaRad, pendencias: abaPendencias, folha: abaFolha }[aba] || abaPit; const i = estado.d.semestres.indexOf(s);
  const [ant, seg] = [estado.d.semestres[i - 1], estado.d.semestres[i + 1]];
  return html`<header class="cabeca"><h1><span class="num">${s.id}</span></h1><p>${NORMAS[s.norma].resolucao} e ${NORMAS[s.norma].instrucao}</p>
<nav class="vizinhos" aria-label="Outros semestres">${ant ? html`<a href="#/s/${ant.id}/${aba}" aria-label="Semestre anterior, ${ant.id}">← ${ant.id}</a>` : ''}${seg ? html`<a href="#/s/${seg.id}/${aba}" aria-label="Próximo semestre, ${seg.id}">${seg.id} →</a>` : ''}</nav>${etapas(s)}</header>
<nav class="abas" aria-label="Partes do semestre">${ABAS.map(([k, n]) => html`<a href="#/s/${s.id}/${k}" ${k === aba ? cru('aria-current="page"') : ''}>${n}</a>`)}</nav>${corpo(s)}`;
}
// O caminho do documento no SIGAA, com a etapa atual.
function etapas(s) {
  const n = (v) => ESTADOS.indexOf(v); const nomes = ['PIT cadastrado', 'PIT aprovado', 'PIT homologado', 'RAD cadastrado', 'RAD aprovado', 'RAD homologado'];
  const ok = nomes.map((_, i) => (i < 3 ? n(s.pit) > i : pitAprovado(s) && n(s.rad) > i - 3)); const atual = ok.indexOf(false);
  return html`<ol class="etapas">${nomes.map((x, i) => html`<li style="--i:${i}" class="${ok[i] ? 'feita' : i === atual ? 'atual' : ''}" ${i === atual ? cru('aria-current="step"') : ''}><span>${x}</span>${ok[i] ? html`<span class="so-leitor">, concluída</span>` : ''}</li>`)}</ol>`;
}
function lateral(s, itens, titulo, rad) {
  const t = totais(s); const primeira = !ui.animou.has(s.id); ui.animou.add(s.id);
  return html`<aside class="lateral"><p class="soma"><strong>${fmt(rad ? t.executado : t.planejado)}</strong><span>de ${regimeDe(s)} horas ${rad ? 'executadas' : 'planejadas'}<br>${rad ? `${fmt(t.planejado)}h no PIT aprovado, ` : ''}${fmt(t.comprovado)}h comprovadas</span></p>
${cru(ladrilhos(rad ? comoExecutado(s) : s, { cols: 8, regime: regimeDe(s), animar: primeira, horas: rad ? 'executadas' : 'planejadas' }))}${legenda()}<h2>${titulo}</h2>${listaAuditoria(itens)}</aside>`;
}
function blocoAfastamento(s, provas) {
  const arqs = s.arquivosAfastamento; const trava = pitAprovado(s) ? cru('readonly') : '';
  return html`<section class="bloco"><h2>Afastamento</h2><p>No afastamento por todo o semestre, o PIT informa a condição e a portaria. O comprovante é só a portaria. No SIGAA, o texto vai em Observações do eixo Ensino e as horas ficam em 0.</p><p class="fonte">${refDa(s.norma, 'IN 01/2022, art. 2º, §5º, p. 2')}</p>
${provas ? html`${arqs.length ? chips(s, arqs, 'afastamento') : ''}<div class="acoes"><button type="button" class="botao" data-acao="vincular" data-id="afastamento">Vincular a portaria</button></div>` : html`<div class="campos"><label class="largo">Portaria<input id="af-portaria" data-campo="sem:portaria" value="${s.portaria}" ${trava}></label><label class="largo">Texto para o campo de observações<textarea id="af-texto" rows="4" data-campo="sem:textoAfastamento" ${trava}>${s.textoAfastamento}</textarea></label></div>
<div class="acoes"><button type="button" class="botao leve" data-acao="copiar" data-texto="${s.textoAfastamento}">Copiar texto</button>${trava ? '' : html`<button type="button" class="botao leve" data-acao="situacao" data-valor="atividade">Voltar para "em atividade"</button>`}</div>`}
${listaAuditoria([...auditar(s), ...(provas ? auditarProvas(s) : [])])}</section>`;
}

const travaEm = (sim) => (sim ? cru('disabled') : '');
// Mesma ordem do formulário do SIGAA: dados, situação, formações e atividades por eixo.
function secaoDados(s, d) {
  const dc = docente(s, 'pit'); const dado = (n, v) => html`<div><dt>${n}</dt><dd>${v || html`<a href="#/ajustes">Preencher em Ajustes</a>`}</dd></div>`;
  return html`<section class="bloco"><h2>Dados do docente</h2><dl class="dados">${dado('Docente', [dc.siape, dc.nome].filter(Boolean).join(' - '))}${dado('Categoria funcional', 'Docente')}${dado('Cargo', dc.cargo)}</dl>
<div class="campos"><label>Regime de trabalho<select id="regime" data-campo="sem:tipoRegime" ${d}>${opcoes(Object.entries(REGIMES).map(([k, r]) => [k, r.nome]), dc.tipoRegime)}</select></label><label>Início do semestre letivo<input id="inicio" type="date" data-campo="sem:inicio" value="${s.inicio}" ${d}></label></div>
${s.situacao === 'afastamento' ? '' : html`<h3>Situação funcional</h3>${s.norma === '779' ? html`<p>Escolha o seu grupo, com o mesmo número do perfil no SIGAA. Os limites da conferência mudam junto.</p>${tabelaGrupos(s.perfil, { campo: 'sem:perfil', d, horas: regimeDe(s) })}` : html`<p>Este semestre segue a Res. 194/2018. A tabela de grupos da Res. 779/2022 vale a partir de 2023. No SIGAA, marque "${SITUACAO_194}" ou a opção do seu regime ou cargo.</p>`}${d ? '' : html`<p><button type="button" class="link" data-acao="situacao" data-valor="afastamento">Informar afastamento por todo o semestre</button></p>`}`}</section>`;
}
function secaoSituacao(s, doc) {
  const nome = doc.toUpperCase(); const campo = `parecer${doc === 'pit' ? 'Pit' : 'Rad'}`;
  return html`<section class="bloco"><h2>Situação do ${nome} ${s.id.replace('.', ' / ')}</h2><div class="campos situacao"><label>Situação<select id="est-${doc}" data-campo="sem:${doc}">${opcoes(ESTADOS.map((e) => [e, SITUACAO[e]]), s[doc])}</select></label><label>Observação da análise<textarea id="parecer-${doc}" rows="1" data-campo="sem:${campo}" placeholder="Ex.: Aprovado em 09/12/2025 por...">${s[campo]}</textarea></label></div></section>`;
}
function secaoFormacoes(s, d) {
  const l = docente(s, 'pit').formacoes;
  return html`<section class="bloco"><div class="barra"><h2>Formações acadêmicas</h2>${d ? '' : html`<button type="button" class="botao leve" data-acao="nova-formacao">Adicionar formação</button>`}</div>
<label class="em-linha">Houve mudança de formação?<select id="mudanca" data-campo="sem:mudancaFormacao" ${d}>${opcoes([['nao', 'Não'], ['sim', 'Sim']], s.mudancaFormacao ? 'sim' : 'nao')}</select></label>
${l.length ? html`<div class="rolar" tabindex="0" role="region" aria-label="Formações acadêmicas"><table class="tabela"><thead><tr><th>Nível</th><th>Subtipo</th><th>Nome do curso</th><th><span class="so-leitor">Ações</span></th></tr></thead><tbody>${l.map((f) => html`<tr><td>${f.nivel}</td><td>${f.subtipo}</td><td>${f.curso}</td><td class="n">${d ? '' : html`<button type="button" class="link" data-acao="editar-formacao" data-id="${f.id}" aria-label="Editar ${f.nivel}, ${f.curso}">Editar</button>`}</td></tr>`)}</tbody></table></div>` : html`<p class="vazio">Nenhuma formação cadastrada.</p>`}</section>`;
}
const cabecaEixo = (x, valor, n = 3) => html`<h${n} class="faixa-eixo">${cru(motivo(x))}${EIXOS[x].nome}<span>${valor}</span></h${n}>`;
const nomeItem = (i) => html`<p class="item-nome">${i.ref ? html`<b>${i.ref.replace(/^Res\. \d+\/\d+ - /, '').replace(' - ', ', ')}</b> ` : ''}${i.texto}${i.noSigaa ? html`<small>${i.noSigaa}</small>` : ''}</p>`;
function campoObs(s, doc, x, d = '') {
  const k = `${doc}-${x}`; const v = s.obs[k] || ''; const sug = !v && !d && obsSugerida(doc === 'rad' ? comoExecutado(s) : paraLancar(s), x);
  return html`<div class="obs"><label for="obs-${k}">Observações</label><textarea id="obs-${k}" rows="1" data-campo="obs:${k}" ${d}>${v}</textarea>${sug ? html`<button type="button" class="link" data-acao="sugerir-obs" data-id="${k}">Preencher com a lista de atividades</button>` : ''}</div>`;
}
function abaPit(s) {
  const trava = pitAprovado(s);
  const aviso = trava ? html`<div class="faixa-aviso"><p>PIT ${RAMO[s.pit]}. Ele é a referência do RAD e nada que você fizer no RAD o altera. Para corrigir o plano, reabra o PIT: mude a situação para "Em preenchimento".</p><a class="botao leve" href="#/s/${s.id}/rad">Ir para o RAD</a></div>` : '';
  const d = travaEm(trava); const inicio = html`${aviso}${secaoDados(s, d)}${secaoSituacao(s, 'pit')}`;
  if (s.situacao === 'afastamento') return html`<div class="principal">${inicio}${blocoAfastamento(s, false)}</div>`;
  const ideal = preparacaoIdeal(s); const t = totais(s); const falta = arred(regimeDe(s) - t.planejado);
  return html`<div class="duas"><div class="principal">${inicio}${secaoFormacoes(s, d)}
<section class="bloco"><div class="barra"><h2>Atividades planejadas</h2>${trava ? '' : html`<button type="button" class="botao" data-acao="nova-atividade">Adicionar atividade</button>`}</div>
${falta < 0 && !trava ? html`<p>Desmarque o que não vai lançar. A atividade continua aqui, mas sai da soma e do RAD.</p>` : ''}
${s.norma === '779' && !trava && ideal !== t.preparacao && t.aulas ? html`<div class="faixa-aviso"><p>Aulas menos reuniões dá ${fmt(ideal)}h de preparação. O plano tem ${fmt(t.preparacao)}h.</p><button type="button" class="botao leve" data-acao="ajustar-preparacao">Ajustar preparação</button></div>` : ''}
${Object.keys(EIXOS).map((x) => eixoPit(s, x, d, t))}
<p class="total-geral"><span>Total planejado</span><strong>${fmt(t.planejado)} horas/relógio</strong></p></section>
<section class="bloco"><h2>Anotações</h2><p class="nota">Só para você. Não faz parte do formulário.</p><label class="so-leitor" for="notas">Anotações</label><textarea id="notas" rows="3" data-campo="sem:notas">${s.notas}</textarea></section></div>
${lateral(s, auditar(s, regimeDe(s)), 'Conferência do PIT')}</div>`;
}
function eixoPit(s, x, d, t) {
  const itens = itensDoEixo(d ? soPlano(s) : s, x); const usa = (i) => i.ativs.length || (i.tipo === 'aulas' && s.turmas.length); const usados = itens.filter(usa); const livres = itens.filter((i) => !usa(i));
  return html`<div class="eixo ${x}">${cabecaEixo(x, `${fmt(t.porEixo[x])} horas/relógio`)}
${usados.map((i) => html`<div class="item">${nomeItem(i)}<p class="item-horas">${fmt(i.horas)}h</p>${i.tipo === 'aulas' ? turmasPit(s, d) : ''}${i.ativs.map((a) => linhaPit(s, a, d))}</div>`)}${usados.length ? '' : html`<p class="vazio">Nenhuma atividade lançada.</p>`}
${livres.length && !d ? html`<details class="livres" id="livres-${x}"><summary>${plural(livres.length, 'item sem horas', 'itens sem horas')}</summary><ul>${livres.map((i) => html`<li>${nomeItem(i)}<button type="button" class="link" data-acao="nova-atividade" data-tipo="${i.tipo || 'outra'}" data-eixo="${x}" data-inciso="${i.inciso || ''}" aria-label="Lançar horas em ${i.ref}">Lançar</button></li>`)}</ul></details>` : ''}${campoObs(s, 'pit', x, d)}</div>`;
}
const turmasPit = (s, d) => html`<ul class="turmas">${s.turmas.map((x) => html`<li class="${x.conta ? '' : 'fora'}"><input type="checkbox" id="tc-${x.id}" data-campo="turma:${x.id}:conta" ${x.conta ? cru('checked') : ''} ${d} aria-label="Somar ${x.disciplina} ${x.turma}"><p>${nomeTurma(s, x)}${x.obs ? html`<small>${frase(x.obs)}</small>` : ''}</p><span class="n">${fmt(semanal(x.chSemestre))}h</span>${d ? '' : html`<button type="button" class="link" data-acao="editar-turma" data-id="${x.id}" aria-label="Editar ${x.disciplina} ${x.turma}">Editar</button>`}</li>`)}</ul>${d ? '' : html`<p class="mais-turma"><button type="button" class="link" data-acao="nova-turma">Adicionar turma</button></p>`}`;
const frase = (x) => { const y = String(x || '').trim(); return y && !/^\d/.test(y) ? y[0].toUpperCase() + y.slice(1) : y; };
// Tabela do anexo da Res. 779/2022. Com campo, serve para escolher o grupo.
function tabelaGrupos(atual, { campo, d = '', horas } = {}) {
  const lista = campo ? perfisDo(horas) : Object.entries(PERFIS); const faixa = (x) => (x[0] === x[1] ? `${x[0]}h` : `${x[0]} a ${x[1]}h`);
  return html`<div class="rolar" tabindex="0" role="region" aria-label="Carga horária docente semanal"><table class="tabela grupos${campo ? ' escolher' : ''}"><caption>Carga horária docente semanal (Res. 779/2022, Anexo, p. 17 e 18)</caption><thead><tr>${campo ? html`<th><span class="so-leitor">Escolher</span></th>` : ''}<th>Grupo</th><th class="n">Aulas</th><th class="n">Preparação</th><th class="n">Reuniões</th><th class="n">Demais</th><th class="n">Total</th></tr></thead>
<tbody>${lista.map(([k, f]) => { const gestao = k === 'cd12'; return html`<tr class="${campo && k === atual ? 'escolhido' : ''}">${campo ? html`<td><input type="radio" id="g-${k}" name="grupo" value="${k}" data-campo="${campo}" ${k === atual ? cru('checked') : ''} ${d}></td>` : ''}<td><label for="${campo ? `g-${k}` : ''}">${f.nome}</label><small>${f.quando}</small></td>${gestao ? html`<td class="n" colspan="4">até 40h de gestão</td>` : html`<td class="n">${faixa(f.aulas)}</td><td class="n">${faixa(f.preparacao)}</td><td class="n">${f.reunioes == null ? 'na preparação' : `até ${f.reunioes}h`}</td><td class="n">${f.restante[1] ? faixa(f.restante) : ''}</td>`}<td class="n">${f.regime}h</td></tr>`; })}</tbody></table></div>`;
}
// O item incluído depois da aprovação só tem horas executadas.
const horasTela = (a) => (a.extra ? a.executado : a.horas);
function linhaPit(s, a, d) {
  const c = porId[a.tipo]; const auto = a.tipo === 'aulas' && !a.extra && aulasAutomaticas(s);
  return html`<div class="ativ${entra(a) && !a.extra ? '' : ' fora'}" id="a-${a.id}"><input type="checkbox" id="f-${a.id}" data-campo="ativ:${a.id}:usar" aria-label="Incluir no plano: ${a.titulo}" ${a.fora || a.extra ? '' : cru('checked')} ${d}><div class="ativ-nome"><b>${a.titulo}</b>${a.remunerada ? html`<span class="marca-texto">paga, não soma</span>` : ''}${a.extra ? html`<span class="marca-texto">incluída depois da aprovação, não soma</span>` : a.fora ? html`<span class="marca-texto">fora do plano</span>` : a.certeza === 'confirmar' ? html`<span class="marca-texto">a confirmar</span>` : ''}<small>${[c && c.nome !== a.titulo ? c.nome : '', c?.max != null && s.norma === '779' ? `Limite: ${fmt(c.max)}h` : '', /^até \d+h$/.test(a.base) ? '' : frase(a.base)].filter(Boolean).join('. ')}</small></div>
<label class="horas"><span class="so-leitor">Horas por semana de ${a.titulo}</span><input id="h-${a.id}" inputmode="decimal" data-campo="ativ:${a.id}:horas" value="${horasTela(a) == null ? '' : fmt(horasTela(a))}" placeholder="?" ${auto ? cru('readonly title="Calculado pelas turmas"') : a.extra ? cru('readonly title="Marque a atividade para incluir no plano"') : ''} ${d}><span aria-hidden="true">h</span></label>${d ? '' : html`<button type="button" class="link" data-acao="editar-atividade" data-id="${a.id}" aria-label="Editar ${a.titulo}">Editar</button>`}</div>`;
}

function abaCalculo(s) {
  if (s.situacao === 'afastamento') return html`<section class="bloco"><p>No afastamento por todo o semestre não há horas a calcular.</p></section>`;
  const vale = s.turmas.filter((x) => x.conta); const l = memoria(s, regimeDe(s)); const ativs = s.atividades.filter((a) => entra(a) && !a.extra && !['aulas', 'preparacao', 'reunioes'].includes(a.tipo));
  const marca = (ok) => (ok == null ? '' : ok ? html`<span class="tudo-certo">dentro</span>` : html`<span class="fora-limite">conferir</span>`);
  return html`<section class="bloco"><h2>Memória de cálculo</h2><p>${REGIMES[s.tipoRegime].nome}${s.norma === '779' ? `, grupo ${PERFIS[s.perfil].nome}` : ', Res. 194/2018 (sem conferência de limites)'}. O SIGAA considera 20 semanas por semestre.</p>
<div class="rolar" tabindex="0" role="region" aria-label="Memória de cálculo"><table class="tabela contas"><thead><tr><th>Item</th><th>Conta</th><th class="n">No PIT</th><th class="n">Limite</th><th>Situação</th></tr></thead><tbody>${l.map((x) => html`<tr><td><b>${x.nome}</b>${x.ref ? html`<small>${x.ref}</small>` : ''}</td><td>${x.conta}</td><td class="n"><b>${fmt(x.valor)}h</b></td><td class="n">${x.limite}</td><td>${marca(x.ok)}</td></tr>`)}</tbody></table></div></section>
${vale.length ? html`<section class="bloco"><h2>Aulas, turma por turma</h2><div class="rolar" tabindex="0" role="region" aria-label="Cálculo das aulas"><table class="tabela"><thead><tr><th>Turma</th><th class="n">CH total</th><th class="n">CH no semestre</th><th class="n">÷ 20 semanas</th></tr></thead><tbody>${vale.map((x) => html`<tr><td>${x.disciplina} ${x.turma}${x.obs ? html`<small>${frase(x.obs)}</small>` : ''}</td><td class="n">${x.chTotal}</td><td class="n">${fmt(x.chSemestre)}h</td><td class="n">${fmt(semanal(x.chSemestre))}h</td></tr>`)}<tr class="soma-linha"><td>Soma</td><td></td><td class="n">${fmt(vale.reduce((n, x) => n + x.chSemestre, 0))}h</td><td class="n">${fmt(horasTurmas(s))}h</td></tr></tbody></table></div><p class="nota">Conta do SIGAA: turma anual entra com metade da carga horária, sem a fração, e a soma sobe para a hora inteira.</p></section>` : ''}
${ativs.length ? html`<section class="bloco"><h2>Demais atividades</h2><div class="rolar" tabindex="0" role="region" aria-label="Cálculo das demais atividades"><table class="tabela"><thead><tr><th>Atividade</th><th class="n">Por semana</th><th class="n">× 20 semanas</th><th class="n">Limite</th></tr></thead><tbody>${ativs.map((a) => html`<tr><td>${a.titulo}${a.base ? html`<small>${a.base}</small>` : ''}</td><td class="n">${h(a.horas)}</td><td class="n">${a.horas == null ? '' : `${fmt(a.horas * 20)}h`}</td><td class="n">${s.norma === '779' && porId[a.tipo]?.max != null ? `até ${fmt(porId[a.tipo].max)}h` : ''}</td></tr>`)}</tbody></table></div></section>` : ''}`;
}

const nomeArq = (c) => c.split('/').slice(1).join('/') || c;
function chips(s, arqs, id, todos) {
  const lista = ui.arquivos[s.id];
  if (arqs.length > 4 && !todos) return html`<details id="arqs-${id}"><summary>${arqs.length} arquivos vinculados</summary>${chips(s, arqs, id, true)}</details>`;
  return html`<ul class="chips">${arqs.map((c) => { const sumiu = lista && !lista.some((f) => f.caminho === c); return html`<li class="${sumiu ? 'sumiu' : ''}"><button type="button" class="chip" data-acao="abrir-arquivo" data-caminho="${c}">${nomeArq(c)}${sumiu ? ' (não está na pasta)' : ''}</button><button type="button" class="so-icone" data-acao="desvincular" data-id="${id}" data-caminho="${c}" aria-label="Desvincular ${nomeArq(c)}">✕</button></li>`; })}</ul>`;
}
function abaComprovantes(s) {
  if (s.situacao === 'afastamento') return html`${blocoAfastamento(s, true)}${listaArquivos(s)}`;
  return html`<div class="duas"><div class="principal">
${Object.entries(EIXOS).map(([x, e]) => { const l = noPlano(s, x); return l.length ? html`<section class="bloco eixo ${x}">${cabecaEixo(x, `${l.filter((a) => a.prova === 'ok').length} de ${plural(l.length, 'comprovado', 'comprovados')}`, 2)}${l.map((a) => linhaProva(s, a))}</section>` : ''; })}
${s.atividades.length ? '' : html`<p class="vazio">O PIT ainda não tem atividades. <a href="#/s/${s.id}/pit">Montar o PIT</a></p>`}${blocoAtendimento(s)}${listaArquivos(s)}</div>${lateral(s, auditarProvas(s), 'Comprovantes por completar')}</div>`;
}
// O horário vem do plano de disciplina; cada atendimento realizado entra na lista, com ou sem anotação no diário.
function blocoAtendimento(s) {
  const trava = travaEm(pitAprovado(s)); const l = s.atendimentos;
  const junto = (t) => estado.d.semestres.filter((x) => x !== s && turmasVinculadas(estado.d.semestres, s, t).some((y) => x.turmas.includes(y))).map((x) => x.id);
  return html`<section class="bloco" id="a-atendimento"><div class="barra"><h2>Atendimento intraescolar</h2><button type="button" class="botao" data-acao="novo-atendimento">Adicionar atendimento</button></div>
<p>${s.norma === '779' ? 'De 1 a 2h por semana, já dentro da preparação de aulas: não muda o total. O comprovante é a anotação no diário, com os alunos e a metodologia.' : 'Na Res. 194/2018, o atendimento é um item separado da preparação de aulas.'}${s.norma === '779' ? html` <span class="fonte">IN 01/2022, art. 15</span>` : ''}</p>
${s.turmas.length ? html`<h3>Horário no plano de disciplina</h3>${trava ? html`<p class="nota">O PIT está aprovado. Reabra o PIT para mudar os horários.</p>` : ''}<div class="campos folgados">${s.turmas.map((t) => { const o = junto(t); return html`<label>${t.disciplina} ${t.turma}<input id="at-${t.id}" data-campo="turma:${t.id}:atendimento" value="${t.atendimento}" maxlength="200" placeholder="Não informado" ${trava}>${o.length ? html`<small>Vale também para ${o.join(' e ')}</small>` : ''}</label>`; })}</div>` : ''}
<h3>Atendimentos realizados</h3>${l.length ? html`<p>${resumoAtendimento(s)}</p><ul class="tarefas">${l.map((a) => html`<li><p><b>${dataBR(a.data)}${a.inicio ? `, ${a.inicio}${a.fim ? ` às ${a.fim}` : ''}` : ''}</b> ${[a.quem, a.assunto].filter(Boolean).join('. ')} <small>${a.diario ? 'Anotado no diário' : 'Sem anotação no diário'}</small></p><button type="button" class="link" data-acao="editar-atendimento" data-id="${a.id}" aria-label="Editar atendimento de ${dataBR(a.data)}">Editar</button></li>`)}</ul>` : html`<p class="vazio">Nenhum atendimento registrado neste semestre.</p>`}</section>`;
}
function abaRad(s) {
  if (!pitAprovado(s)) return html`<section class="bloco"><h2>O RAD depende do PIT aprovado</h2><p>O RAD registra o que foi executado e usa o PIT aprovado como referência. Situação do PIT ${s.id}: ${SITUACAO[s.pit].toLowerCase()}. No SIGAA, o RAD só abre depois do PIT aprovado e homologado. Quando isso acontecer, registre aqui: o plano fica travado e o RAD é aberto com as mesmas atividades e horas.</p><p class="fonte">${refDa(s.norma, 'IN 01/2022, art. 6º, §1º, p. 4')}</p>
<div class="acoes"><button type="button" class="botao" data-acao="aprovar-pit">Registrar aprovação do PIT</button><a class="botao leve" href="#/s/${s.id}/pit">Voltar ao PIT</a><a class="botao leve" href="#/s/${s.id}/comprovantes">Juntar comprovantes</a></div></section>`;
  if (s.situacao === 'afastamento') return html`${secaoSituacao(s, 'rad')}${blocoAfastamento(s, true)}`;
  const t = totais(s); const l = s.atividades.filter(entra); const vazias = l.filter((a) => a.executado == null && a.horas != null && a.prova === 'ok').length; const completo = l.every((a) => a.executado != null || (a.horas == null && !a.extra));
  return html`<div class="duas"><div class="principal">${secaoSituacao(s, 'rad')}<section class="bloco"><div class="barra"><h2>Atividades executadas</h2>${vazias ? html`<button type="button" class="botao leve" data-acao="executado-igual">Repetir as horas do PIT onde o comprovante está completo</button>` : ''}<button type="button" class="botao" data-acao="novo-sem-prova">Adicionar atividade fora do PIT</button></div>
<p>Informe o que foi feito, mesmo que seja diferente do planejado. Atividade não realizada fica com 0h. O PIT aprovado não muda.</p>
<div class="rad-linha rad-cabeca" aria-hidden="true"><span>Atividades definidas</span><span>Planejadas</span><span>Executadas</span><span>Diferença</span><span>Comprovante</span></div>
${Object.keys(EIXOS).map((x) => { const itens = itensDoEixo(s, x).map((i) => ({ ...i, ativs: i.ativs.filter(entra) })).filter((i) => i.ativs.length); return itens.length ? html`<div class="eixo ${x}">${cabecaEixo(x, `${fmt(itens.reduce((n, i) => n + i.executado, 0))} de ${fmt(t.porEixo[x])} horas/relógio`)}${itens.map((i) => html`<div class="item">${nomeItem(i)}${i.ativs.map((a) => linhaRad(s, a))}</div>`)}${campoObs(s, 'rad', x)}</div>` : ''; })}
<div class="rad-linha rad-total"><b>Total</b><span data-r="Planejadas">${fmt(t.planejado)}h</span><span data-r="Executadas">${fmt(t.executado)}h</span><span data-r="Diferença">${completo ? sinal(t.executado - t.planejado) : ''}</span><span></span></div>
<div class="acoes"><a class="botao" href="#/s/${s.id}/comprovantes">Prosseguir para comprovação</a></div></section></div>${lateral(s, auditarRad(s, regimeDe(s)), 'Conferência do RAD', true)}</div>`;
}
const sinal = (n) => `${arred(n) > 0 ? '+' : ''}${fmt(n).replace('-', '−')}h`;
const PROVAS = [['falta', 'Falta'], ['parcial', 'Incompleto'], ['ok', 'Completo']];
const nomeProva = Object.fromEntries(PROVAS);
const marcaFora = html` <span class="marca-texto">fora do PIT aprovado</span>`;
function linhaRad(s, a) {
  const dif = a.executado == null || (a.horas == null && !a.extra) ? null : arred(a.executado - (a.horas ?? 0));
  return html`<article class="rad-linha" id="a-${a.id}"><b>${a.titulo}${a.extra ? html`${marcaFora} <button type="button" class="link" data-acao="editar-atividade" data-id="${a.id}" aria-label="Editar ${a.titulo}">Editar</button>` : ''}</b><span data-r="Planejadas">${a.extra ? '0h' : h(a.horas)}</span>
<label class="horas" data-r="Executadas"><span class="so-leitor">Horas executadas por semana em ${a.titulo}</span><input id="e-${a.id}" inputmode="decimal" data-campo="ativ:${a.id}:executado" value="${a.executado == null ? '' : fmt(a.executado)}"><span aria-hidden="true">h</span></label>
<span data-r="Diferença">${dif == null ? '' : sinal(dif)}</span><span data-r="Comprovante">${naoFeita(s, a) ? 'Não se aplica' : html`<a href="#/s/${s.id}/comprovantes" class="prova-${a.prova}">${nomeProva[a.prova]}</a>`}</span>
${dif < 0 || a.justificativa ? html`<label class="inteira">Justificativa<textarea id="j-${a.id}" rows="2" data-campo="ativ:${a.id}:justificativa">${a.justificativa}</textarea></label>` : ''}</article>`;
}
function campoComprovadas(a) {
  const v = comprovadasDe(a); const falta = a.prova === 'falta';
  return html`<span class="horas comprovadas"><input id="c-${a.id}" inputmode="decimal" data-campo="ativ:${a.id}:comprovadas" aria-label="Horas comprovadas por semana em ${a.titulo}" value="${v == null ? '' : fmt(v)}" placeholder="?" ${falta ? cru('readonly title="Sem comprovante, vale 0. Mude a situação do comprovante para informar as horas."') : ''}><span aria-hidden="true">h</span></span>`;
}
function linhaProva(s, a) {
  const c = porId[a.tipo];
  return html`<article class="rad" id="a-${a.id}"><div class="rad-topo"><h3>${a.titulo}${a.extra ? marcaFora : ''}</h3><p>${h(horasTela(a))}</p></div>
${c ? html`<p class="exige"><b>Exigido:</b> ${c.provas.join('. ')}. <span class="fonte">${s.norma === '779' ? c.ref : 'Referência da norma atual; este semestre segue a de 2018.'}</span></p>` : ''}
${a.arquivos.length ? chips(s, a.arquivos, a.id) : ''}
<div class="rad-campos"><fieldset class="provas"><legend>Situação</legend>${PROVAS.map(([v, n]) => html`<label><input type="radio" id="p-${a.id}-${v}" name="p-${a.id}" value="${v}" data-campo="ativ:${a.id}:prova" ${a.prova === v ? cru('checked') : ''}><span>${n}</span></label>`)}</fieldset><div><label for="c-${a.id}">Horas comprovadas por semana</label>${campoComprovadas(a)}</div><button type="button" class="botao leve" data-acao="vincular" data-id="${a.id}">Vincular ou enviar arquivo</button></div>
<label>Observação<textarea id="n-${a.id}" rows="1" data-campo="ativ:${a.id}:provaNota">${a.provaNota}</textarea></label></article>`;
}

function listaArquivos(s) {
  const lista = ui.arquivos[s.id]; const link = pastas.drive?.ativo ? pastas.drive.linkSemestre(s.id) : s.driveId && `https://drive.google.com/drive/folders/${s.driveId}`;
  const usos = new Map(); s.atividades.forEach((a) => a.arquivos.forEach((c) => usos.set(c, [...(usos.get(c) || []), a.titulo]))); s.arquivosAfastamento.forEach((c) => usos.set(c, ['Afastamento']));
  const mostrar = lista || [...usos.keys()].sort().map((caminho) => ({ caminho })); const dois = ligadas().length === 2;
  const soPc = dois ? (lista || []).filter((f) => f.local && !f.drive) : []; const soDrive = dois ? (lista || []).filter((f) => f.drive && !f.local) : [];
  return html`<section class="bloco"><div class="barra"><h2>Todos os arquivos do semestre</h2><div class="acoes">${link ? html`<a class="botao leve" href="${link}" target="_blank" rel="noopener">Abrir no Drive</a>` : ''}${ligadas().length ? html`<button type="button" class="botao" data-acao="enviar-solto">Enviar arquivos</button>` : ''}</div></div>
${ligadas().length ? '' : html`<div class="faixa-aviso"><p>Sem pasta conectada, aparecem só os arquivos já vinculados a uma atividade.</p><a class="botao leve" href="#/ajustes">Conectar pasta</a></div>`}
${soPc.length || soDrive.length ? html`<div class="faixa-aviso"><p>As pastas estão diferentes: ${plural(soPc.length, 'arquivo só no computador', 'arquivos só no computador')} e ${soDrive.length} só no Drive.</p><button type="button" class="botao leve" data-acao="igualar">Copiar o que falta</button></div>` : ''}
${pastasDe(s.situacao).concat(PASTA_AFASTAMENTO).filter((p, i, l) => l.indexOf(p) === i).map((p) => { const l = mostrar.filter((f) => f.caminho.startsWith(`${p}/`)); return l.length || p !== PASTA_AFASTAMENTO ? html`<h3>${p}</h3>${l.length ? html`<ul class="arquivos">${l.map((f) => html`<li><button type="button" class="chip" data-acao="abrir-arquivo" data-caminho="${f.caminho}">${nomeArq(f.caminho)}</button><span class="${usos.has(f.caminho) ? '' : 'solto'}">${usos.get(f.caminho)?.join('; ') || 'sem atividade'}</span></li>`)}</ul>` : html`<p class="vazio">Pasta vazia.</p>`}` : ''; })}</section>`;
}
const avisoFora = (s) => html`<p>${FORA_DO_PIT[s.norma].texto}${FORA_DO_PIT[s.norma].ref ? html` <span class="fonte">${FORA_DO_PIT[s.norma].ref}</span>` : ''}</p>`;
function quadroSaldo(s) {
  if (s.situacao === 'afastamento') return html`<section class="bloco"><h2>Saldo de horas por item</h2><p>No afastamento por todo o semestre não há horas a comprovar, só a portaria.</p></section>`;
  const q = saldo(s, regimeDe(s)); const linhas = q.eixos.flatMap((e) => e.itens.flatMap((i) => i.linhas)); const passa = FILTROS_SALDO[ui.filtroSaldo][1]; const visiveis = linhas.filter(passa).length;
  const rotulos = (l) => html`<ul class="saldos">${rotulosSaldo(l).map((r) => html`<li class="${r.tipo}">${r.texto}</li>`)}</ul>`;
  const somas = (x) => html`<td class="n">${fmt(x.planejadas)}h</td><td class="n">${x.executadas == null ? '–' : `${fmt(x.executadas)}h`}</td><td class="n">${fmt(x.comprovadas)}h</td><td>${rotulos(x)}</td>`;
  const linha = (l) => html`<tr id="a-${l.a.id}"><td><b>${l.a.titulo}</b><small>Comprovante: <a href="#/s/${s.id}/comprovantes" class="prova-${l.a.prova}">${nomeProva[l.a.prova]}</a></small>${l.a.extra ? html`<button type="button" class="link" data-acao="editar-atividade" data-id="${l.a.id}" aria-label="Editar ${l.a.titulo}">Editar</button>` : ''}</td>
<td class="n">${l.a.extra ? '0h' : h(l.a.horas)}</td><td class="n">${l.executadas == null ? '–' : `${fmt(l.executadas)}h`}</td><td class="n">${campoComprovadas(l.a)}</td><td>${rotulos(l)}</td><td class="n">${l.limite == null ? '' : `até ${fmt(l.limite)}h${l.a.tipo === 'tcc' ? ' por turma' : ''}`}</td></tr>`;
  return html`<section class="bloco"><div class="barra"><h2>Saldo de horas por item</h2><button type="button" class="botao" data-acao="novo-sem-prova">Adicionar item sem comprovação</button></div>
<p>Horas por semana. ${pitAprovado(s) ? 'As horas executadas são informadas na aba RAD.' : 'O PIT ainda não foi aprovado: a comparação usa as horas planejadas até agora.'}${s.norma === '779' ? '' : ' Este semestre segue a Res. 194/2018, então os limites da Res. 779/2022 não são aplicados.'}</p>
${linhas.some((l) => l.a.extra) ? html`<div class="faixa-aviso">${avisoFora(s)}</div>` : ''}
${linhas.length ? html`<div class="escolha filtros" role="group" aria-label="Filtrar atividades">${Object.entries(FILTROS_SALDO).map(([k, [n, f]]) => html`<button type="button" id="fs-${k}" data-acao="filtro-saldo" data-valor="${k}" aria-pressed="${k === ui.filtroSaldo}">${n} (${linhas.filter(f).length})</button>`)}</div>
${ui.filtroSaldo === 'todos' ? '' : html`<p class="nota" role="status">${plural(visiveis, 'atividade', 'atividades')} neste filtro. As somas continuam com todas as atividades.</p>`}
<div class="rolar" tabindex="0" role="region" aria-label="Saldo de horas por item"><table class="tabela saldo"><thead><tr><th>Item e atividade</th><th class="n">Planejadas</th><th class="n">Executadas</th><th class="n">Comprovadas</th><th>Saldo</th><th class="n">Limite</th></tr></thead>
${q.eixos.map((e) => { const itens = e.itens.map((i) => ({ ...i, linhas: i.linhas.filter(passa) })).filter((i) => i.linhas.length); return itens.length ? html`<tbody class="${e.eixo}"><tr class="saldo-eixo"><td><span>${cru(motivo(e.eixo))}${EIXOS[e.eixo].nome}</span></td>${somas(e.soma)}<td></td></tr>${itens.map((i) => html`<tr class="saldo-item"><td>${nomeItem(i)}</td>${somas(i.soma)}<td></td></tr>${i.linhas.map(linha)}`)}</tbody>` : ''; })}
<tbody><tr class="saldo-total"><td>Total do regime de ${regimeDe(s)}h</td>${somas(q.total)}<td class="n">${regimeDe(s)}h</td></tr></tbody></table></div>
<details id="conta-saldo"><summary>Como o saldo é calculado</summary><ul class="contas-saldo"><li><b>Falta de comprovação:</b> horas executadas − comprovadas. Sem horas executadas, usa as planejadas.</li><li><b>Falta de execução:</b> horas planejadas − executadas.</li><li><b>Excesso sobre o PIT:</b> o maior valor entre executadas e comprovadas − planejadas.</li><li><b>Excesso sobre o limite:</b> o maior valor entre planejadas, executadas e comprovadas − limite da norma. Aulas e preparação usam o máximo do grupo. Em TCC o limite é por turma, então confira à parte.</li><li><b>Somas:</b> faltas e excessos são somados separadamente. A sobra de uma atividade não cobre a falta de outra.</li></ul></details>` : html`<p class="vazio">Nenhuma atividade neste semestre.</p>`}</section>`;
}
function abaPendencias(s) {
  const abertas = s.pendencias.filter((p) => !p.feito); const feitas = s.pendencias.filter((p) => p.feito);
  const item = (p) => html`<li><label class="caixa"><input type="checkbox" id="pd-${p.id}" data-campo="pend:${p.id}" ${p.feito ? cru('checked') : ''}><span>${p.texto}${s.atividades.some((a) => a.id === p.atividade) ? html`<small>Ligada ao quadro. É resolvida quando o comprovante fica completo.</small>` : ''}</span></label><button type="button" class="so-icone" data-acao="tirar-pendencia" data-id="${p.id}" aria-label="Remover pendência">✕</button></li>`;
  return html`${quadroSaldo(s)}<div class="duas iguais"><section class="bloco"><h2>Pendências</h2><form class="nova-linha" data-envio="pendencia"><label class="so-leitor" for="nova-pend">Nova pendência</label><input id="nova-pend" name="texto" required maxlength="2000" placeholder="Ex.: pedir declaração do NDE com as horas"><button class="botao">Adicionar</button></form>
<ul class="tarefas">${abertas.map(item)}</ul>${abertas.length ? '' : html`<p class="tudo-certo">Nenhuma pendência aberta.</p>`}${feitas.length ? html`<details id="feitas"><summary>${plural(feitas.length, 'resolvida', 'resolvidas')}</summary><ul class="tarefas">${feitas.map(item)}</ul></details>` : ''}</section>
<section class="bloco"><h2>Lista de conferência</h2>${Object.entries(CHECKLIST).map(([g, l]) => html`<h3>${g}</h3><ul class="tarefas">${l.map(([k, t]) => html`<li><label class="caixa"><input type="checkbox" id="ck-${k}" data-campo="check:${k}" ${s.checklist[k] ? cru('checked') : ''}><span>${t.replace(/IN 01\/2022, art\. \d+/, (x) => refDa(s.norma, x))}</span></label></li>`)}</ul>`)}</section></div>`;
}
// Muitos arquivos do mesmo tipo viram uma contagem, para a folha impressa caber.
const resumoArqs = (a) => { const g = new Map(); a.arquivos.map((c) => nomeArq(c).replace(/\.\w+$/, '')).forEach((n) => { const k = n.split(' - ')[0]; g.set(k, [...(g.get(k) || []), n]); }); return [...g].map(([k, l]) => (l.length > 1 ? `${k} (${l.length} arquivos)` : l[0])).join('; '); };
// Sem observação escrita, sugere a lista de atividades. Documento já fechado mostra só o que foi escrito.
const obsFolha = (s, x, rad) => (rad ? obsRad(s, x) : s.obs[`pit-${x}`]) || ((rad ? s.rad !== 'rascunho' : pitAprovado(s)) ? '' : obsSugerida(rad ? comoExecutado(s) : paraLancar(s), x));
const botaoObs = (eixo, texto) => html`<p class="sem-impressao"><button type="button" class="link" data-acao="copiar" data-texto="${texto}">Copiar observações de ${eixo}</button></p>`;
function abaFolha(s) {
  const rad = ui.folha === 'rad' && pitAprovado(s); const d = docente(s, rad ? 'rad' : 'pit'); const base = rad ? s : paraLancar(s); const t = totais(base); const espera = s.atividades.filter((a) => entra(a) && !a.extra && !base.atividades.includes(a)); const doc = rad ? 'rad' : 'pit'; const parecer = s[rad ? 'parecerRad' : 'parecerPit'];
  return html`<section class="bloco sem-impressao"><h2>Passo a passo do ${doc.toUpperCase()} no SIGAA</h2><ol class="passos">${passosSigaa(s, rad, d.formacoes).map((p) => html`<li>${p}</li>`)}</ol></section>
<section class="bloco folha"><div class="barra sem-impressao"><div class="escolha" role="group" aria-label="Documento">${[['pit', 'PIT'], ['rad', 'RAD']].map(([k, n]) => html`<button type="button" data-acao="folha" data-valor="${k}" aria-pressed="${(k === 'rad') === rad}" ${k === 'rad' && !pitAprovado(s) ? cru('disabled title="Disponível depois da aprovação do PIT"') : ''}>${n}</button>`)}</div><div class="acoes"><button type="button" class="botao leve" data-acao="copiar-folha">Copiar texto</button><button type="button" class="botao leve" data-acao="minutas">Modelos de declaração</button><button type="button" class="botao" data-acao="imprimir">Imprimir ou salvar em PDF</button></div></div>
<h2>${rad ? 'Relatório de Atividades Desenvolvidas' : 'Plano Individual de Trabalho'} ${s.id.replace('.', ' / ')}</h2>
<h3>Dados do docente</h3><dl class="dados">${[['Docente', [d.siape, d.nome].filter(Boolean).join(' - ')], ['Categoria funcional', 'Docente'], ['Regime de trabalho', REGIMES[d.tipoRegime].nome], ['Cargo', d.cargo], ['Campus', d.campus], ['Situação funcional', s.situacao === 'afastamento' ? 'Afastamento' : s.norma === '779' ? PERFIS[s.perfil].sigaa : SITUACAO_194], [`Situação do ${doc.toUpperCase()}`, SITUACAO[s[doc]]], ['Observação', parecer]].filter(([, v]) => v).map(([k, v]) => html`<div><dt>${k}</dt><dd>${v}</dd></div>`)}</dl>
${s.situacao === 'afastamento' ? html`<h3>Ensino: 0 horas/relógio</h3><p class="obs-folha"><b>Observações:</b> ${s.textoAfastamento || s.portaria}</p>${botaoObs('Ensino', s.textoAfastamento || s.portaria)}` : html`${d.formacoes.length ? html`<h3>Formações acadêmicas</h3><p>Houve mudança de formação? ${s.mudancaFormacao ? 'Sim' : 'Não'}</p><table class="tabela"><thead><tr><th>Nível</th><th>Subtipo</th><th>Nome do curso</th></tr></thead><tbody>${d.formacoes.map((f) => html`<tr><td>${f.nivel}</td><td>${f.subtipo}</td><td>${f.curso}</td></tr>`)}</tbody></table>` : ''}
${Object.entries(EIXOS).map(([x, e]) => { const itens = itensDoEixo(base, x).map((i) => ({ ...i, ativs: i.ativs.filter(entra) })).filter((i) => i.ativs.length); const obs = obsFolha(s, x, rad); const nome = eixoNoSigaa(s.norma, x); const vale = s.turmas.filter((y) => y.conta);
    return itens.length ? html`<h3>${nome}: ${fmt(rad ? itens.reduce((n, i) => n + i.executado, 0) : t.porEixo[x])} horas/relógio</h3><table class="tabela"><thead><tr><th>Atividades definidas</th><th class="n">${rad ? 'H/R planejadas' : 'Horas/relógio'}</th>${rad ? html`<th class="n">H/R executadas</th><th>Comprovantes</th>` : ''}</tr></thead><tbody>${itens.map((i) => html`<tr><td>${i.ref ? `${i.ref}. ` : ''}${i.texto}${i.tipo === 'aulas' ? vale.map((y) => html`<small>${nomeTurma(s, y)}</small>`) : ['preparacao', 'reunioes'].includes(i.tipo) ? '' : i.ativs.map((a) => html`<small>${a.titulo}${a.extra ? ` (${h(a.executado)}, fora do PIT aprovado)` : i.ativs.length > 1 && a.horas ? ` (${h(a.horas)})` : ''}</small>`)}${i.noSigaa ? html`<small class="sem-impressao"><b>${i.noSigaa}</b></small>` : ''}</td><td class="n">${fmt(i.horas)}</td>${rad ? html`<td class="n">${i.ativs.every((a) => a.executado == null) ? '' : fmt(i.executado)}</td><td>${i.ativs.map(resumoArqs).filter(Boolean).join('; ') || i.ativs.map((a) => a.provaNota).filter(Boolean).join('; ') || 'falta'}</td>` : ''}</tr>`)}</tbody></table>${obs ? html`<p class="obs-folha"><b>Observações:</b> ${obs}</p>${botaoObs(nome, obs)}` : ''}` : ''; })}
<p class="total"><b>Total planejado: ${fmt(t.planejado)} horas/relógio</b>${rad ? html`<br><b>Total executado: ${fmt(t.executado)} horas/relógio</b>` : ''}</p>`}${espera.length ? html`<div class="sem-impressao"><h3>Fora desta folha: a confirmar</h3><p>Para lançar uma delas, use Editar na aba PIT e mude a situação para Certa.</p><ul class="contas-saldo">${espera.map((a) => html`<li>${EIXOS[a.eixo].nome}: ${a.titulo} (${h(a.horas)})</li>`)}</ul></div>` : ''}<p class="sem-impressao nota">Folha na mesma ordem do formulário do SIGAA, para conferir enquanto digita. A plataforma não envia nada.</p></section>`;
}

function telaNormas() {
  return html`<section class="palco normas-topo"><h1>Normas</h1><div class="busca"><label for="busca">Pesquisar atividade, comprovante ou dúvida</label><input id="busca" type="search" value="${ui.busca}" placeholder="Ex.: evento, bolsa, prazo" autocomplete="off"></div>
${estado.d?.links.normas ? html`<p><a href="${estado.d.links.normas}" target="_blank" rel="noopener">Abrir a pasta com as normas completas</a></p>` : ''}</section><div id="achados">${achados()}</div>
<section class="bloco"><h2>Regimes e grupos</h2>${tabelaGrupos('')}</section>
<section class="bloco"><h2>Como as horas são calculadas</h2><div class="rolar" tabindex="0" role="region" aria-label="Fórmulas de cálculo"><table class="tabela contas"><thead><tr><th>Item</th><th>Conta</th><th>Observação</th></tr></thead><tbody>${CALCULOS.map(([n, c, o, r]) => html`<tr><td><b>${n}</b></td><td>${c}</td><td>${o}<small>${r}</small></td></tr>`)}</tbody></table></div></section>
<section class="bloco"><h2>Simulação da distribuição</h2>${simulador()}</section>`;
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
${dr ? html`<div class="acoes">${pastas.drive.raizId ? html`<a class="botao leve" href="https://drive.google.com/drive/folders/${pastas.drive.raizId}" target="_blank" rel="noopener">Abrir pasta</a>` : ''}<button type="button" class="botao leve" data-acao="desligar" data-valor="drive">Desconectar</button></div>` : cfg.clientId ? html`<button type="button" class="botao" data-acao="conectar" data-valor="drive">Conectar o Drive</button>` : html`<button type="button" class="botao" data-acao="preparar-drive">Preparar o acesso ao Drive</button><p class="nota">Só na primeira vez.</p>`}</div>
<div><h3>Pasta do computador</h3><p>${lo ? 'Conectada. Arquivos e dados são gravados nela.' : temPastaLocal() ? 'Funciona agora, sem configurar nada. Escolha a pasta PIT_RAD.' : 'Este navegador não permite. Use o Chrome ou o Edge no computador.'}</p>
${lo ? html`<button type="button" class="botao leve" data-acao="desligar" data-valor="local">Desconectar</button>` : temPastaLocal() ? html`<button type="button" class="botao" data-acao="conectar" data-valor="local">${ui.temGuardada ? 'Reconectar a pasta' : 'Escolher a pasta'}</button>` : ''}</div></div>`;
}
function telaAjustes() {
  const d = estado.d?.docente ?? { nome: '', siape: '', cargo: '', campus: '', tipoRegime: 'DE' };
  return html`<h1>Ajustes</h1><section class="bloco"><h2>Pastas</h2>${blocoConexoes()}${ligadas().length === 2 ? html`<p class="nota">Com as duas conectadas, cada arquivo enviado vai para ambas. PIT, RAD e PENDÊNCIAS em .md são refeitos nas duas a cada mudança.</p>` : ''}${cfg.clientId ? html`<p><button type="button" class="link" data-acao="preparar-drive">Trocar o código do Google</button></p>` : ''}</section>
<section class="bloco"><h2>Dados do docente</h2><div class="campos folgados"><label>Nome<input id="dc-nome" data-campo="doc:nome" value="${d.nome}" autocomplete="name"></label><label>SIAPE<input id="dc-siape" inputmode="numeric" data-campo="doc:siape" value="${d.siape}"></label><label class="cargo">Cargo<input id="dc-cargo" data-campo="doc:cargo" value="${d.cargo}" placeholder="Como aparece no SIGAA"></label><label>Campus<input id="dc-campus" data-campo="doc:campus" value="${d.campus}"></label><label>Regime de trabalho atual<select id="dc-regime" data-campo="doc:tipoRegime">${opcoes(Object.entries(REGIMES).map(([k, r]) => [k, r.nome]), d.tipoRegime)}</select></label><label class="largo">Endereço da pasta com as normas<input id="dc-normas" type="url" data-campo="link:normas" value="${estado.d?.links.normas || ''}" placeholder="https://drive.google.com/..."></label></div><p class="nota">O regime atual vale para os semestres novos; nos que já existem, mude no PIT de cada um. Documento aprovado mantém o cargo, o campus e as formações da data da aprovação.</p></section>
<section class="bloco"><h2>Backup</h2><p>Os dados ficam neste navegador e nas pastas que você conectar. Nada é enviado para outro lugar.</p><div class="acoes"><button type="button" class="botao leve" data-acao="baixar-backup" ${estado.d ? '' : cru('disabled')}>Baixar backup</button><button type="button" class="botao leve" data-acao="abrir-backup">Abrir backup</button><button type="button" class="botao perigo" data-acao="limpar" ${estado.d ? '' : cru('disabled')}>Apagar deste navegador</button></div></section>`;
}

/* ---------- desenho da tela ---------- */
const MENU = [['', 'Semestres'], ['normas', 'Normas'], ['ajustes', 'Ajustes']];
function pintarLigacao() {
  const b = $('#ligacao'); const n = ligadas().length; const sessao = pastas.drive && !pastas.drive.ativo;
  const [cl, t] = ui.salvando ? ['ocupado', 'Salvando'] : ui.sinc ? ['erro', 'Ver problema'] : sessao ? ['erro', 'Reconectar o Drive'] : n ? ['ok', n === 2 ? 'Drive e computador' : ligadas()[0].tipo === 'drive' ? 'Drive conectado' : 'Pasta conectada'] : ['', 'Conectar pasta'];
  b.className = `ligacao ${cl}`; b.textContent = t; b.title = ui.sinc || '';
}
// No celular a tabela vira ficha: cada célula mostra o nome da sua coluna.
function prepararTabelas(raiz) {
  raiz.querySelectorAll('table').forEach((t) => { const n = [...t.querySelectorAll('thead th')].map((x) => (x.querySelector('.so-leitor') ? '' : x.textContent)); t.querySelectorAll('tbody tr').forEach((l) => { let c = 0; [...l.cells].forEach((x) => { x.dataset.r = n[c]; c += x.colSpan; }); }); });
  posicionarLateral();
}
// Coluna mais alta que a tela: prende pelo fim, para nada ficar escondido.
function posicionarLateral() { const l = $('.lateral'); if (l) l.style.top = `${Math.min(84, innerHeight - l.offsetHeight - 16)}px`; }
addEventListener('resize', posicionarLateral);
function pintar({ nova = false } = {}) {
  const r = rota(); const main = $('#conteudo'); main.classList.toggle('entrou', nova); const foco = document.activeElement?.id; const abertos = [...main.querySelectorAll('details[open]')].map((d) => d.id); const y = scrollY;
  $('#menu').innerHTML = esc(MENU.map(([k, n]) => html`<a href="#/${k}" ${(r.tela === 'painel' || r.tela === 'semestre' ? '' : r.tela) === k ? cru('aria-current="page"') : ''}>${n}</a>`));
  main.innerHTML = esc({ painel: telaPainel, semestre: telaSemestre, normas: telaNormas, ajustes: telaAjustes }[r.tela]?.(r) ?? html`<section class="bloco"><h1>Página não encontrada</h1><p><a href="#/">Ir para os semestres</a></p></section>`);
  prepararTabelas(main);
  document.title = `${{ semestre: `${r.id}: ${ABAS.find((a) => a[0] === r.aba)?.[1] || 'PIT'}`, normas: 'Normas', ajustes: 'Ajustes' }[r.tela] || 'Semestres'} | PIT e RAD`;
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
  if (grupo === 'doc') { estado.d.docente[k[0]] = v.trim(); if (k[0] === 'tipoRegime') estado.d.docente.regime = REGIMES[v].horas; }
  if (grupo === 'link') { if (v && !/^https:\/\//.test(v)) { avisar('Use um endereço que comece com https://', { erro: true }); return agendar(); } estado.d.links[k[0]] = v.trim(); }
  if (grupo === 'sem' && (k[0] === 'pit' || k[0] === 'rad')) return void trocarSituacao(s, k[0], v);
  if (grupo === 'sem') { if (k[0] === 'tipoRegime') { mudarRegime(s, v); regimeAtual(s); } else s[k[0]] = k[0] === 'mudancaFormacao' ? v === 'sim' : v; }
  if (grupo === 'obs') { if (v.trim()) s.obs[k[0]] = v; else delete s.obs[k[0]]; }
  if (grupo === 'pend') s.pendencias.find((p) => p.id === k[0]).feito = v;
  if (grupo === 'check') { if (v) s.checklist[k[0]] = true; else delete s.checklist[k[0]]; }
  if (grupo === 'turma') { const t = s.turmas.find((x) => x.id === k[0]); if (k[1] === 'atendimento') mudarHorario(estado.d.semestres, s, t, v); else { t[k[1]] = v; recalcularAulas(s); } }
  if (grupo === 'ativ') {
    const a = s.atividades.find((i) => i.id === k[0]);
    if (['horas', 'executado', 'comprovadas'].includes(k[1])) { const n = numero(v); if (v.trim() && n == null) { avisar('Digite só números, como 2,5.', { erro: true }); return agendar(); } a[k[1]] = n == null ? null : arred(n); } else if (k[1] === 'usar') { if (a.extra) incluirNoPlano(a); else a.fora = !v; } else if (k[1] === 'prova') marcarProva(s, a, v); else a[k[1]] = v;
  }
  mudou();
}
// Só o docente reabre um PIT aprovado, e sempre com confirmação.
async function trocarSituacao(s, doc, v) {
  if (doc === 'pit' && pitAprovado(s) && !pitAprovado({ pit: v }) && await perguntar(`Reabrir o PIT ${s.id}?`, 'O plano volta a aceitar alterações e o RAD volta para "Em preenchimento". As horas executadas e os comprovantes continuam guardados.', 'Reabrir PIT') !== 'sim') return agendar();
  $('#avisos').replaceChildren(); // um "Desfazer" antigo não pode mexer num PIT aprovado
  mudarSituacao(s, doc, v, estado.d.docente); mudou();
}
// O semestre mais recente diz qual é o regime atual do docente.
function regimeAtual(s) { if (s === estado.d.semestres.at(-1)) Object.assign(estado.d.docente, { tipoRegime: s.tipoRegime, regime: regimeDe(s) }); }
function remover(lista, id, nome, depois = () => {}) { const i = lista.findIndex((x) => x.id === id); const [x] = lista.splice(i, 1); depois(); mudou(); avisar(`${nome} removida.`, { desfazer: () => { lista.splice(i, 0, x); depois(); mudou(); } }); }

function dialogoAtividade(a, pre) {
  const nova = !a; const s = rota().s; const x = a || atividade({ tipo: pre?.tipo || 'proj-execucao', eixo: pre?.eixo, inciso: pre?.inciso, titulo: '' });
  abrirDialogo(nova ? 'Adicionar atividade' : 'Editar atividade', html`<form data-envio="atividade" data-id="${a?.id || ''}"><div class="campos">
<label class="largo">Tipo, conforme a norma<select id="fa-tipo" name="tipo">${Object.entries(EIXOS).map(([k, e]) => html`<optgroup label="${e.nome}">${opcoes(CATALOGO.filter((c) => c.eixo === k).map((c) => [c.id, c.max == null || s.norma !== '779' ? c.nome : `${c.nome} (até ${fmt(c.max)}h)`]), nova && !pre ? '' : x.tipo)}</optgroup>`)}<option value="outra" ${x.tipo === 'outra' ? cru('selected') : ''}>Outra, sem item na norma</option></select></label>
<div class="largo" id="fa-regra"></div><label class="largo" id="fa-eixo-campo">Eixo no SIGAA<select name="eixo" id="fa-eixo">${opcoes(Object.entries(EIXOS).map(([k, e]) => [k, e.nome]), x.eixo)}</select></label>
<label class="largo" id="fa-inciso-campo">Item no formulário<select name="inciso" id="fa-inciso"></select></label>
<label class="largo">Nome da atividade<input name="titulo" value="${nova ? '' : x.titulo}" maxlength="300" placeholder="Ex.: Comissão organizadora do evento"></label>
<label>Horas por semana<input name="horas" id="fa-horas" inputmode="decimal" value="${horasTela(x) == null ? '' : fmt(horasTela(x))}"></label>
<label>Ou horas no semestre<input id="fa-total" inputmode="decimal" placeholder="÷ 20"></label>
<label>Situação<select name="certeza">${opcoes([['proposta', 'Certa'], ['confirmar', 'Falta confirmar']], x.certeza)}</select></label>
<label class="caixa"><input type="checkbox" name="remunerada" ${x.remunerada ? cru('checked') : ''}><span>Tem bolsa ou pagamento (não entra na soma)</span></label>
<label class="largo">De onde vêm as horas<input name="base" value="${x.base}" placeholder="Ex.: Portaria 123, 40h ÷ 20"></label>
<label>Vale até<input name="validade" type="date" value="${x.validade}" aria-describedby="fa-vale"></label><p class="nota largo" id="fa-vale">Fim da vigência da portaria ou do projeto. Deixe em branco se não houver prazo. É usado para avisar quando você criar os próximos semestres.</p></div>
<div class="acoes"><button class="botao">${nova ? 'Adicionar' : 'Salvar'}</button>${nova ? '' : html`<button type="button" class="botao perigo" data-acao="tirar-atividade" data-id="${x.id}">Remover</button>`}</div></form>`);
  const tipo = $('#fa-tipo'); const regra = (mudouTipo) => { const c = porId[tipo.value]; $('#fa-regra').innerHTML = c ? esc(html`<p class="exige"><b>Comprovante:</b> ${c.provas.join('. ')}. ${c.nota || ''} <span class="fonte">${s.norma === '779' ? c.ref : `${c.ref}. Este semestre segue a norma de 2018.`}</span></p>`) : ''; if (mudouTipo && c) $('#fa-eixo').value = c.eixo; $('#fa-inciso-campo').hidden = !!c; };
  const incisos = (v) => { $('#fa-inciso').innerHTML = esc(html`${opcoes([['', 'Nenhum'], ...incisosDo(s.norma, $('#fa-eixo').value).map(([n, t]) => [n, t.length > 90 ? `${t.slice(0, 88)}...` : t])], v || '')}`); }; $('#fa-eixo').onchange = () => incisos(); incisos(x.inciso);
  tipo.onchange = () => regra(true); regra(nova && !pre);
  $('#fa-total').oninput = (ev) => { const n = numero(ev.target.value); if (n != null) $('#fa-horas').value = fmt(semanal(n)); };
}
function dialogoSemProva() {
  const s = rota().s; const ok = pitAprovado(s);
  abrirDialogo(ok ? 'Adicionar atividade fora do PIT' : 'Adicionar item sem comprovação', html`<form data-envio="sem-prova">${ok ? html`<div class="faixa-aviso"><p>O PIT já foi aprovado. A atividade entra só no RAD, marcada como "fora do PIT aprovado". O PIT não muda.</p>${avisoFora(s)}</div>` : html`<p>O PIT ainda está aberto: o item entra no plano e soma no total planejado.</p>`}
<div class="campos"><label class="largo">Eixo<select name="eixo" id="sp-eixo">${opcoes(Object.entries(EIXOS).map(([k, e]) => [k, e.nome]), 'ensino')}</select></label><label class="largo">Inciso<select name="item" id="sp-item"></select></label>
<label class="largo" id="sp-tipo-campo">Atividade, conforme a norma<select name="tipo" id="sp-tipo"></select></label><label>Horas por semana<input name="horas" inputmode="decimal" required></label>
<label class="largo">${ok ? 'O que falta para comprovar (deixe em branco se já tem o comprovante)' : 'O que falta conseguir'}<textarea name="falta" rows="2" ${ok ? '' : 'required'} maxlength="1500" placeholder="Ex.: declaração da coordenação com a carga horária"></textarea></label></div><div class="acoes"><button class="botao">Adicionar</button></div></form>`);
  const [eixo, item, tipo] = [$('#sp-eixo'), $('#sp-item'), $('#sp-tipo')]; let l = [];
  const tipos = () => { const t = l.find((i) => i.chave === item.value).tipos; tipo.innerHTML = esc(opcoes(t.length ? t.map((k) => [k, porId[k].max == null || s.norma !== '779' ? porId[k].nome : `${porId[k].nome} (até ${fmt(porId[k].max)}h)`]) : [['outra', 'Outra']])); $('#sp-tipo-campo').hidden = t.length < 2; };
  const itens = () => { l = escolhasDoEixo(s, eixo.value); item.innerHTML = esc(opcoes(l.map((i) => { const t = `${i.ref.split(' - ').slice(1).join(', ') || i.ref}: ${i.texto}`; return [i.chave, t.length > 90 ? `${t.slice(0, 88)}...` : t]; }))); tipos(); };
  eixo.onchange = itens; item.onchange = tipos; itens();
}
function dialogoFormacao(f) {
  const x = f || formacao();
  abrirDialogo(f ? 'Editar formação' : 'Adicionar formação', html`<form data-envio="formacao" data-id="${f?.id || ''}"><div class="campos"><label>Nível<select name="nivel">${opcoes(NIVEIS.map((n) => [n, n]), x.nivel)}</select></label><label>Subtipo<input name="subtipo" value="${x.subtipo}" maxlength="60" placeholder="Ex.: Licenciatura, Lato Sensu"></label><label class="largo">Nome do curso<input name="curso" required value="${x.curso}" maxlength="200"></label><label class="largo">Aparece a partir do semestre (opcional)<input name="desde" value="${x.desde}" pattern="20[0-9]{2}\\.[12]" title="Use o formato 2023.2" placeholder="Ex.: 2023.2"></label></div>
<div class="acoes"><button class="botao">${f ? 'Salvar' : 'Adicionar'}</button>${f ? html`<button type="button" class="botao perigo" data-acao="tirar-formacao" data-id="${x.id}">Remover</button>` : ''}</div></form>`);
}
function dialogoTurma(t) {
  const x = t || turma(); const nova = !t;
  abrirDialogo(nova ? 'Adicionar turma' : 'Editar turma', html`<form data-envio="turma" data-id="${t?.id || ''}"><div class="campos"><label class="largo">Disciplina<input name="disciplina" required value="${x.disciplina}"></label><label>Código<input name="codigo" value="${x.codigo}"></label><label>Turma<input name="turma" value="${x.turma}"></label>
<label>Carga horária total<input name="chTotal" id="ft-total" value="${x.chTotal}"></label><label>Suas horas neste semestre<input name="chSemestre" id="ft-sem" inputmode="decimal" required value="${x.chSemestre ? fmt(x.chSemestre) : ''}"></label>
<label class="caixa largo"><input type="checkbox" id="ft-anual"><span>É anual: usar metade da carga total, sem a fração</span></label><label class="caixa largo"><input type="checkbox" name="conta" ${x.conta ? cru('checked') : ''}><span>Somar nas aulas (desmarque se a turma foi paga)</span></label><label class="largo">Observação<input name="obs" value="${x.obs}"></label></div>
<div class="acoes"><button class="botao">${nova ? 'Adicionar' : 'Salvar'}</button>${nova ? '' : html`<button type="button" class="botao perigo" data-acao="tirar-turma" data-id="${x.id}">Remover</button>`}</div></form>`);
  const calc = () => { const n = numero($('#ft-total').value); if (n != null && (nova || $('#ft-anual').checked)) $('#ft-sem').value = fmt($('#ft-anual').checked ? Math.floor(n / 2) : n); };
  $('#ft-anual').onchange = calc; $('#ft-total').onchange = calc;
}
function dialogoAtendimento(a) {
  abrirDialogo(a ? 'Editar atendimento' : 'Adicionar atendimento', html`<form data-envio="atendimento" data-id="${a?.id || ''}"><div class="campos"><label>Data<input name="data" type="date" required value="${a?.data}"></label><label>Início<input name="inicio" type="time" value="${a?.inicio}"></label><label>Fim<input name="fim" type="time" value="${a?.fim}"></label>
<label class="largo">Alunos ou equipe<input name="quem" required maxlength="200" value="${a?.quem}"></label><label class="largo">Assunto e metodologia<input name="assunto" maxlength="500" value="${a?.assunto}"></label><label class="caixa largo"><input type="checkbox" name="diario" ${a?.diario ? cru('checked') : ''}><span>Está anotado no diário</span></label></div>
<div class="acoes"><button class="botao">${a ? 'Salvar' : 'Adicionar'}</button>${a ? html`<button type="button" class="botao perigo" data-acao="tirar-atendimento" data-id="${a.id}">Remover</button>` : ''}</div></form>`);
}
function dialogoSemestre() {
  const todos = estado.d?.semestres || []; const ult = todos.at(-1); const reg = estado.d?.docente.tipoRegime || 'DE'; const hoje = new Date(); const id = ult ? proximoId(ult.id) : `${hoje.getFullYear()}.${hoje.getMonth() < 6 ? 1 : 2}`;
  abrirDialogo('Novo semestre', html`<form data-envio="semestre"><div class="campos"><label>Semestre<input name="id" id="fs-id" required pattern="20[0-9]{2}\\.[12]" title="Ano, ponto e 1 ou 2. Ex.: 2027.1" value="${id}"></label><label>Início do semestre letivo<input name="inicio" id="fs-inicio" type="date"></label><label class="largo">Regime de trabalho<select name="tipoRegime" id="fs-regime">${opcoes(Object.entries(REGIMES).map(([k, r]) => [k, r.nome]), reg)}</select></label><label class="largo">Grupo da tabela de carga horária<select name="perfil" id="fs-grupo"></select></label></div><p id="fs-quando"></p>
<div id="fs-continua"></div>
<p class="nota">${ligadas().length ? 'As pastas do semestre serão criadas junto.' : 'Conecte uma pasta em Ajustes para criar também as pastas dos comprovantes.'}</p><div class="acoes"><button class="botao">Criar semestre</button></div></form>`);
  const [r, gr, sid, ini] = [$('#fs-regime'), $('#fs-grupo'), $('#fs-id'), $('#fs-inicio')]; const quando = () => { $('#fs-quando').textContent = PERFIS[gr.value].quando; };
  const grupos = () => { gr.innerHTML = esc(opcoes(perfisDo(REGIMES[r.value].horas).map(([k, f]) => [k, f.nome]), basesPara(todos, sid.value)[0]?.perfil)); quando(); };
  // A lista acompanha o semestre digitado, a data de início e o semestre escolhido como origem.
  const lista = (origem) => {
    const mexidos = [...$('#fs-continua').querySelectorAll('input')].filter((i) => i.checked !== i.defaultChecked || i.value !== i.defaultValue);
    $('#fs-continua').innerHTML = ID_SEMESTRE.test(sid.value) ? esc(blocoContinua(todos, sid.value, ini.value, origem)) : '';
    // O que o docente já marcou ou digitou não se perde quando a lista é refeita.
    for (const m of mexidos) { const n = [...$('#fs-continua').querySelectorAll('input')].find((i) => i.name === m.name && (m.type !== 'checkbox' || i.value === m.value)); if (n) { n.checked = m.checked; n.value = m.value; } }
    const b = $('#fs-base'); if (b) b.onchange = () => { lista(b.value); $('#fs-base').focus(); };
  };
  r.onchange = grupos; gr.onchange = quando; sid.oninput = () => { lista(); grupos(); }; ini.onchange = () => lista($('#fs-base')?.value); grupos(); lista();
}
function blocoContinua(todos, id, inicio, origem) {
  const bases = basesPara(todos, id); const base = origem === '' ? null : bases.find((s) => s.id === origem) || bases[0]; const anuais = turmasAnuais(todos, id); const alvo = { norma: normaDe(id), perfil: $('#fs-grupo').value };
  const dica = ({ a, vencida, horas, ultima }) => { const lim = limiteDe(alvo, a); return [vencida ? `Venceu em ${dataBR(a.validade)}` : a.validade && `Vale até ${dataBR(a.validade)}`, a.remunerada && 'Paga, não soma', a.fora && `Ficou fora do plano de ${base.id}`, horas == null && `Sem horas em ${base.id}${ultima ? `; em ${ultima.id} eram ${fmt(ultima.horas)}h` : ''}`, lim != null && `Limite: ${fmt(lim)}h`].filter(Boolean).join('. '); };
  return html`${anuais.length ? html`<fieldset class="continua"><legend>Turmas anuais de ${id.replace('.2', '.1')}</legend>${anuais.map((t) => html`<label class="caixa"><input type="checkbox" name="turma" value="${t.id}" checked><span>${t.disciplina} ${t.turma} (${fmt(t.chSemestre)}h no semestre)</span></label>`)}</fieldset>` : ''}
${bases.length ? html`<fieldset class="continua"><legend>Atividades que continuam</legend><label>Trazer de<select name="base" id="fs-base">${opcoes([...bases.map((s) => [s.id, s.id]), ['', 'Nenhum, começar vazio']], base?.id ?? '')}</select></label>
${base ? html`${proximoId(base.id) === id ? '' : html`<div class="faixa-aviso"><p>${base.id} não é o semestre imediatamente anterior a ${id}. Nada vem marcado: confira se as portarias e os projetos ainda valem.</p></div>`}<p class="nota">Entram como "falta confirmar". Ajuste as horas por semana; em branco, ficam a definir.</p>
${continuaveis(todos, base, { id, inicio }).map((c) => html`<div class="cont-linha"><label class="caixa"><input type="checkbox" name="copiar" value="${c.a.id}" ${c.marcar ? cru('checked') : ''}><span>${c.a.titulo}<small>${dica(c)}</small></span></label><label class="horas"><span class="so-leitor">Horas por semana de ${c.a.titulo}</span><input name="h-${c.a.id}" inputmode="decimal" value="${c.horas == null ? '' : fmt(c.horas)}" placeholder="?"><span aria-hidden="true">h</span></label></div>`)}` : ''}</fieldset>` : ''}`;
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
function irPara(id) { const el = document.getElementById(`a-${id}`); if (!el) { if (id === 'atendimento') location.hash = `#/s/${rota().id}/comprovantes`; return; } el.scrollIntoView({ block: 'center', behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' }); el.classList.remove('realce'); requestAnimationFrame(() => el.classList.add('realce')); (el.querySelector('input:not([readonly])') || el.querySelector('button'))?.focus({ preventScroll: true }); }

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
  'aprovar-pit': async () => {
    const s = rota().s; const erros = auditar(paraLancar(s), regimeDe(s)).filter((i) => i.nivel === 'erro').length;
    if (await perguntar(`Registrar a aprovação do PIT ${s.id}?`, `${erros ? `A conferência ainda aponta ${plural(erros, 'erro', 'erros')} neste PIT. ` : ''}As atividades e as horas ficam travadas e passam a ser a base do RAD.${s.atividades.some((a) => a.certeza === 'confirmar' && !a.fora) ? ' O que está a confirmar não entra no PIT aprovado: aparece no RAD como atividade fora do PIT.' : ''} Isso só registra a aprovação aqui; nada é enviado ao SIGAA.`, 'Registrar aprovação') !== 'sim') return;
    await trocarSituacao(s, 'pit', 'aprovado');
  },
  'executado-igual'() { rota().s.atividades.filter((a) => entra(a) && a.executado == null && a.prova === 'ok').forEach((a) => { a.executado = a.horas; }); mudou(); },
  situacao(b) { const s = rota().s; s.situacao = b.dataset.valor; mudou(); },
  'novo-atendimento': () => dialogoAtendimento(), 'editar-atendimento': (b) => dialogoAtendimento(rota().s.atendimentos.find((a) => a.id === b.dataset.id)),
  'tirar-atendimento'(b) { const s = rota().s; const antes = s.atendimentos; dlg.close(); s.atendimentos = antes.filter((a) => a.id !== b.dataset.id); mudou(); avisar('Atendimento removido.', { desfazer: () => { s.atendimentos = antes; mudou(); } }); },
  'nova-turma': () => dialogoTurma(), 'editar-turma': (b) => dialogoTurma(rota().s.turmas.find((t) => t.id === b.dataset.id)),
  'tirar-turma'(b) { const s = rota().s; dlg.close(); const zerar = () => { recalcularAulas(s); if (!s.turmas.length) { const a = s.atividades.find((i) => i.tipo === 'aulas' && !i.extra); if (a) a.horas = 0; } }; remover(s.turmas, b.dataset.id, 'Turma', zerar); },
  'nova-atividade': (b) => dialogoAtividade(null, b.dataset.tipo && { tipo: b.dataset.tipo, eixo: b.dataset.eixo, inciso: +b.dataset.inciso }), 'sugerir-obs'(b) { const s = rota().s; const [doc, x] = b.dataset.id.split('-'); s.obs[b.dataset.id] = obsSugerida(doc === 'rad' ? comoExecutado(s) : paraLancar(s), x); mudou(); },
  'nova-formacao': () => dialogoFormacao(), 'editar-formacao': (b) => dialogoFormacao(estado.d.docente.formacoes.find((f) => f.id === b.dataset.id)), 'tirar-formacao'(b) { dlg.close(); remover(estado.d.docente.formacoes, b.dataset.id, 'Formação'); }, 'editar-atividade': (b) => dialogoAtividade(rota().s.atividades.find((a) => a.id === b.dataset.id)),
  'tirar-atividade'(b) { dlg.close(); const s = rota().s; const id = b.dataset.id; const ligadas = s.pendencias.filter((p) => p.atividade === id); remover(s.atividades, id, 'Atividade', () => { s.pendencias = s.pendencias.filter((p) => p.atividade !== id); if (s.atividades.some((a) => a.id === id)) s.pendencias.push(...ligadas); }); },
  'ajustar-preparacao'() { const s = rota().s; let a = s.atividades.find((i) => i.tipo === 'preparacao' && !i.extra); if (!a) { a = atividade({ tipo: 'preparacao' }); s.atividades.push(a); } a.horas = 0; const outras = totais(s).preparacao; a.horas = Math.max(0, arred(preparacaoIdeal(s) - outras)); mudou(); },
  'tirar-pendencia': (b) => remover(rota().s.pendencias, b.dataset.id, 'Pendência'),
  'novo-sem-prova': dialogoSemProva, 'filtro-saldo'(b) { ui.filtroSaldo = b.dataset.valor; pintar(); $(`#fs-${ui.filtroSaldo}`)?.focus({ preventScroll: true }); },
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
  'copiar-folha'() {
    const s = rota().s; const rad = ui.folha === 'rad' && pitAprovado(s); const base = rad ? s : paraLancar(s); const t = totais(base); const topo = `${rad ? 'RAD' : 'PIT'} ${s.id}`; if (s.situacao === 'afastamento') return copiar(`${topo}\n${s.textoAfastamento || s.portaria}`);
    const l = Object.entries(EIXOS).flatMap(([x, e]) => { const itens = itensDoEixo(base, x).filter((i) => i.ativs.some(entra)); const obs = obsFolha(s, x, rad); return itens.length ? ['', `${e.nome.toUpperCase()}: ${fmt(rad ? itens.reduce((n, i) => n + i.executado, 0) : t.porEixo[x])}h`, ...itens.map((i) => `${i.ref ? `${i.ref}. ` : ''}${i.texto}: ${fmt(i.horas)}h${rad ? `; executadas: ${fmt(i.executado)}h` : ''}${i.ativs.some((a) => entra(a) && a.extra) ? ` (fora do PIT aprovado: ${i.ativs.filter((a) => entra(a) && a.extra).map((a) => `${a.titulo}, ${h(a.executado)}`).join('; ')})` : ''}`), ...(obs ? [`Observações: ${obs}`] : [])] : []; });
    return copiar([topo, ...l, '', `Total planejado: ${fmt(t.planejado)}h`, ...(rad ? [`Total executado: ${fmt(t.executado)}h`] : [])].join('\n'));
  },
  minutas() { const s = rota().s; const m = minutas(s, docente(s, 'rad')); abrirDialogo('Modelos de declaração', html`<p>Apêndices da ${NORMAS[s.norma].instrucao} preenchidos com o seu plano. Só valem depois que o setor conferir e assinar.</p>${m.map((x) => html`<details id="m-${x.id}"><summary>${x.nome}</summary><pre>${x.texto}</pre><button type="button" class="botao leve" data-acao="copiar" data-texto="${x.texto}">Copiar</button></details>`)}`, 'largo'); },
};
const ENVIOS = {
  pendencia(f) { rota().s.pendencias.push({ id: novoId(), texto: f.get('texto').trim(), feito: false }); mudou(); setTimeout(() => { const i = $('#nova-pend'); i.value = ''; i.focus(); }, 30); },
  atividade(f, el) {
    const s = rota().s; const txtH = f.get('horas'); const horas = numero(txtH); if (txtH.trim() && horas == null) throw new Error('Digite só números nas horas, como 2,5.');
    const campos = { tipo: f.get('tipo'), eixo: f.get('eixo'), inciso: f.get('tipo') === 'outra' ? numero(f.get('inciso')) : null, titulo: f.get('titulo').trim() || porId[f.get('tipo')]?.nome || 'Atividade', horas: horas == null ? null : arred(horas), certeza: f.get('certeza'), base: f.get('base').trim(), validade: f.get('validade'), remunerada: f.has('remunerada') };
    const atual = s.atividades.find((a) => a.id === el.dataset.id); if (atual?.extra) { campos.executado = campos.horas; campos.horas = null; }
    if (atual) Object.assign(atual, campos); else s.atividades.push(atividade(campos));
    recalcularAulas(s); dlg.close(); mudou();
  },
  'sem-prova'(f) {
    const s = rota().s; const horas = numero(f.get('horas')); if (!horas) throw new Error('Digite as horas por semana só com números, como 2,5.'); const falta = f.get('falta').trim(); if (!falta && !pitAprovado(s)) throw new Error('Escreva o que falta conseguir.');
    const tipo = f.get('tipo'); if (tipo === 'aulas' && aulasAutomaticas(s)) throw new Error('As aulas saem das turmas. Adicione a turma na aba PIT.');
    const i = escolhasDoEixo(s, f.get('eixo')).find((x) => x.chave === f.get('item'));
    const a = adicionarSemProva(s, { tipo, eixo: f.get('eixo'), inciso: i.inciso, titulo: porId[tipo]?.nome || i.texto, horas, falta });
    ui.filtroSaldo = 'todos'; dlg.close(); mudou(); avisar(falta ? 'Item e pendência adicionados.' : 'Atividade adicionada.'); setTimeout(() => irPara(a.id), 60);
  },
  turma(f, el) {
    const s = rota().s; const ch = numero(f.get('chSemestre')); if (ch == null) throw new Error('Digite as horas do semestre só com números.');
    const c = { ...Object.fromEntries(['disciplina', 'codigo', 'turma', 'chTotal', 'obs'].map((k) => [k, f.get(k).trim()])), chSemestre: ch, conta: f.has('conta') };
    if (el.dataset.id) Object.assign(s.turmas.find((t) => t.id === el.dataset.id), c); else s.turmas.push(turma(c));
    recalcularAulas(s); dlg.close(); mudou();
  },
  atendimento(f, el) {
    const c = { ...Object.fromEntries(['data', 'inicio', 'fim', 'quem', 'assunto'].map((k) => [k, f.get(k).trim()])), diario: f.has('diario') };
    if (c.inicio && c.fim && c.fim <= c.inicio) throw new Error('O fim precisa ser depois do início.');
    salvarAtendimento(rota().s, c, el.dataset.id); dlg.close(); mudou();
  },
  formacao(f, el) { const l = estado.d.docente.formacoes; const c = Object.fromEntries(['nivel', 'subtipo', 'curso', 'desde'].map((k) => [k, f.get(k).trim()])); if (el.dataset.id) Object.assign(l.find((x) => x.id === el.dataset.id), c); else l.push(formacao(c)); l.sort((a, b) => NIVEIS.indexOf(a.nivel) - NIVEIS.indexOf(b.nivel)); dlg.close(); mudou(); },
  async semestre(f) {
    const id = f.get('id').trim(); if (sem(id)) throw new Error(`O semestre ${id} já existe.`); const de = sem(f.get('base')); const tipoRegime = f.get('tipoRegime');
    const s = semestre({ id, inicio: f.get('inicio'), perfil: f.get('perfil'), tipoRegime, atividades: ['aulas', 'preparacao', ...(REGIMES[tipoRegime].horas === 20 ? [] : ['reunioes'])].map((tipo) => atividade({ tipo, horas: tipo === 'reunioes' ? 2 : 0 })) });
    s.atividades.push(...f.getAll('copiar').map((i) => {
      const a = de.atividades.find((x) => x.id === i); const v = f.get(`h-${i}`).trim(); const horas = numero(v); if (v && horas == null) throw new Error(`Digite só números nas horas de "${a.titulo}", como 2,5.`);
      return continuar(a, { de, para: s, horas: horas == null ? null : arred(horas) });
    }));
    const anuais = f.getAll('turma'); s.turmas.push(...turmasAnuais(estado.d?.semestres || [], id).filter((t) => anuais.includes(t.id)).map(continuarTurma)); recalcularAulas(s); estado.d ??= vazio();
    estado.d.semestres.push(s); estado.d.semestres.sort((a, b) => a.id.localeCompare(b.id)); regimeAtual(s); ui.extras = ui.extras.filter((i) => i !== id); dlg.close(); mudou(); location.hash = `#/s/${id}/pit`; await criarPastas(s); avisar(`Semestre ${id} criado.`);
  },
  extras(f) { for (const id of f.getAll('id')) estado.d.semestres.push(semestre({ id }, estado.d.docente)); estado.d.semestres.sort((a, b) => a.id.localeCompare(b.id)); ui.extras = ui.extras.filter((i) => !sem(i)); dlg.close(); mudou(); },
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
