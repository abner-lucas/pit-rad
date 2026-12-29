// Dados do docente: ficam neste navegador e na pasta PIT RAD. Nunca no código do site.
import { ID_SEMESTRE, normaDe, horasTurmas, numero, pitAprovado, arred } from './calculo.js';
import { EIXOS, PERFIS, REGIMES, porId } from './regras.js';

const CHAVE = 'pitrad:dados'; const CFG = 'pitrad:cfg';
export const novoId = () => Math.random().toString(36).slice(2, 9);
const txt = (v, max = 4000) => (typeof v === 'string' ? v.slice(0, max) : '');
const lista = (v) => (Array.isArray(v) ? v : []);
const um = (v, opcoes, padrao) => (opcoes.includes(v) ? v : padrao);
const link = (v) => (/^https:\/\//.test(v || '') ? txt(v, 500) : '');
const data = (v) => (/^\d{4}-\d{2}-\d{2}$/.test(v || '') ? v : '');
export const NIVEIS = ['Graduação', 'Especialização', 'Mestrado', 'Doutorado', 'Pós-doutorado'];
export const formacao = (f = {}) => ({ id: txt(f.id, 20).replace(/\W/g, '') || novoId(), nivel: um(f.nivel, NIVEIS, NIVEIS[0]), subtipo: txt(f.subtipo, 60), curso: txt(f.curso, 200) });
export const ESTADOS = ['rascunho', 'enviado', 'aprovado', 'homologado'];

export function atividade(a = {}) {
  const tipo = porId[a.tipo] ? a.tipo : 'outra';
  return {
    id: txt(a.id, 20).replace(/\W/g, '') || novoId(), tipo, eixo: um(a.eixo, Object.keys(EIXOS), porId[tipo]?.eixo || 'ensino'), titulo: txt(a.titulo, 300) || porId[tipo]?.nome || 'Atividade',
    horas: a.extra === true ? null : numero(a.horas), extra: a.extra === true, certeza: um(a.certeza, ['proposta', 'confirmar'], 'proposta'), base: txt(a.base), inciso: Number.isInteger(a.inciso) && a.inciso > 0 && a.inciso < 18 ? a.inciso : null, remunerada: a.remunerada === true, fora: a.fora === true,
    executado: numero(a.executado), comprovadas: numero(a.comprovadas), prova: um(a.prova, ['falta', 'parcial', 'ok'], 'falta'), provaNota: txt(a.provaNota), justificativa: txt(a.justificativa),
    arquivos: [...new Set(lista(a.arquivos).filter((c) => typeof c === 'string').map((c) => c.normalize('NFC')))],
  };
}
export const turma = (t = {}) => ({ id: txt(t.id, 20).replace(/\W/g, '') || novoId(), codigo: txt(t.codigo, 40), disciplina: txt(t.disciplina, 200), turma: txt(t.turma, 40), chTotal: txt(String(t.chTotal ?? ''), 40), chSemestre: numero(t.chSemestre) ?? 0, conta: t.conta !== false, obs: txt(t.obs) });

export function semestre(s = {}) {
  if (!ID_SEMESTRE.test(s.id)) throw new Error('Semestre inválido. Use o formato 2027.1.');
  return {
    id: s.id, norma: um(s.norma, ['779', '194'], normaDe(s.id)), situacao: um(s.situacao, ['atividade', 'afastamento'], 'atividade'), perfil: um(s.perfil, Object.keys(PERFIS), 'geral'),
    pit: um(s.pit, ESTADOS, 'rascunho'), rad: um(s.rad, ESTADOS, 'rascunho'), inicio: data(s.inicio), portaria: txt(s.portaria), textoAfastamento: txt(s.textoAfastamento), arquivosAfastamento: lista(s.arquivosAfastamento).filter((c) => typeof c === 'string'),
    notas: txt(s.notas, 20000), mudancaFormacao: s.mudancaFormacao === true, parecerPit: txt(s.parecerPit), parecerRad: txt(s.parecerRad),
    obs: Object.fromEntries(Object.keys(EIXOS).flatMap((x) => [`pit-${x}`, `rad-${x}`]).map((k) => [k, txt(s.obs?.[k])]).filter(([, v]) => v)), turmas: lista(s.turmas).map(turma), atividades: lista(s.atividades).map(atividade),
    pendencias: lista(s.pendencias).map((p) => ({ id: novoId(), texto: txt(p.texto, 2000), feito: p.feito === true, atividade: txt(p.atividade, 20).replace(/\W/g, '') })).filter((p) => p.texto),
    checklist: Object.fromEntries(Object.entries(s.checklist || {}).filter(([, v]) => v === true)), driveId: /^[\w-]{10,80}$/.test(s.driveId || '') ? s.driveId : '',
  };
}
export function normalizar(d) {
  if (!d || typeof d !== 'object' || !Array.isArray(d.semestres)) throw new Error('Este arquivo não é um backup da plataforma.');
  const vistos = new Set(); const dc = d.docente || {}; const tipo = um(String(dc.tipoRegime || ''), Object.keys(REGIMES), dc.regime === 20 ? '20' : 'DE');
  return {
    versao: 1, revisao: txt(d.revisao, 60), docente: { nome: txt(dc.nome, 200), siape: txt(dc.siape, 20), campus: txt(dc.campus, 100), cargo: txt(dc.cargo, 120), formacoes: lista(dc.formacoes).map(formacao), tipoRegime: tipo, regime: REGIMES[tipo].horas },
    links: { drivePasta: /^[\w-]{10,80}$/.test(d.links?.drivePasta || '') ? d.links.drivePasta : '', normas: link(d.links?.normas) },
    semestres: d.semestres.map(semestre).filter((s) => !vistos.has(s.id) && vistos.add(s.id)).sort((a, b) => a.id.localeCompare(b.id)),
  };
}
export const vazio = () => normalizar({ semestres: [] });

const ler = (k) => { try { return JSON.parse(localStorage.getItem(k)); } catch { return null; } };
export const cfg = { clientId: '', tema: '', base: '', ...ler(CFG) };
export const salvarCfg = () => localStorage.setItem(CFG, JSON.stringify(cfg));
export const estado = { d: null };
export function carregar() { const g = ler(CHAVE); try { estado.d = g ? normalizar(g) : null; } catch { estado.d = null; } }
export function guardar() { localStorage.setItem(CHAVE, JSON.stringify(estado.d)); }
export function apagarDaqui() { localStorage.removeItem(CHAVE); localStorage.removeItem(CFG); }
export function marcarMudanca() { estado.d.revisao = `${new Date().toISOString()}-${novoId()}`; guardar(); }
export { CHAVE };

// As horas de aula saem das turmas. Sem turmas o campo fica livre; com o PIT aprovado, nada muda.
export const aulasAutomaticas = (s) => s.turmas.length > 0 && !pitAprovado(s);
export function recalcularAulas(s) {
  if (!aulasAutomaticas(s)) return;
  let a = s.atividades.find((i) => i.tipo === 'aulas' && !i.extra);
  if (!a) { a = atividade({ tipo: 'aulas' }); s.atividades.unshift(a); }
  a.horas = horasTurmas(s);
}

// Trocar a situação refaz a sugestão de horas. Completo resolve a pendência ligada; sair de Completo a reabre.
export function marcarProva(s, a, prova) {
  const antes = a.prova; a.prova = prova; a.comprovadas = null;
  if (prova === 'ok' || antes === 'ok') s.pendencias.filter((p) => p.atividade === a.id).forEach((p) => { p.feito = prova === 'ok'; });
}
// Com o PIT aprovado, o item entra só com horas executadas e não mexe no total planejado.
export function adicionarSemProva(s, { tipo, eixo, inciso, titulo, horas, falta }) {
  const extra = pitAprovado(s); const n = arred(horas);
  const a = atividade({ tipo, eixo, inciso: tipo === 'outra' ? inciso : null, titulo, extra, horas: n, executado: extra ? n : null });
  s.atividades.push(a); s.pendencias.push({ id: novoId(), texto: `${a.titulo}: ${falta}`, feito: false, atividade: a.id });
  return a;
}
// PIT reaberto: o item de fora passa a fazer parte do plano.
export function incluirNoPlano(a) { a.extra = false; a.fora = false; a.horas = a.executado; }

// Decide o que fazer ao ligar uma pasta. base = revisão que os dois lados tinham na última vez.
export function decidirSincronia({ aqui, pasta, base }) {
  if (!pasta) return aqui ? 'gravar' : 'nada';
  if (!aqui) return 'usar-pasta';
  if (aqui === pasta) return 'nada';
  if (pasta === base) return 'gravar';
  if (aqui === base) return 'usar-pasta';
  return 'perguntar';
}
