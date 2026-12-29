// Contas do PIT/RAD. Sem tela e sem rede, para poder testar.
import { SEMANAS, PERFIS, EIXOS, porId } from './regras.js';

export const arred = (n) => Math.round((Number(n) || 0) * 100) / 100;
export const fmt = (n) => arred(n).toLocaleString('pt-BR', { maximumFractionDigits: 2 });

// Aceita "3,5", "3.5" e "1.234,5". Vazio ou texto inválido vira null.
export function numero(txt) {
  if (typeof txt === 'number') return Number.isFinite(txt) && txt >= 0 ? txt : null;
  let t = String(txt ?? '').trim();
  if (!t) return null;
  if (t.includes(',')) t = t.replace(/\./g, '').replace(',', '.');
  const n = Number(t);
  return Number.isFinite(n) && n >= 0 ? n : null;
}
export const semanal = (horasNoSemestre) => arred(horasNoSemestre / SEMANAS);
export const ID_SEMESTRE = /^20\d{2}\.[12]$/;
export const proximoId = (id) => { const [a, s] = id.split('.').map(Number); return s === 1 ? `${a}.2` : `${a + 1}.1`; };
export const normaDe = (id) => (Number(id.slice(0, 4)) >= 2023 ? '779' : '194');

const doTipo = (s, tipo) => s.atividades.filter((a) => a.tipo === tipo);
// Paga (art. 47) ou deixada fora do plano: aparece na lista, mas não soma nem precisa de comprovante.
export const entra = (a) => !a.remunerada && !a.fora;
const horasDe = (a) => (entra(a) ? Number(a.horas) || 0 : 0);
const soma = (l, f) => arred(l.reduce((t, i) => t + (f(i) || 0), 0));

export const horasTurmas = (s) => Math.round(soma(s.turmas.filter((t) => t.conta), (t) => t.chSemestre / SEMANAS) * 10) / 10;

export function totais(s) {
  const todas = s.atividades;
  const firmes = todas.filter((a) => a.certeza !== 'confirmar');
  const porEixo = Object.fromEntries(Object.keys(EIXOS).map((x) => [x, soma(todas.filter((a) => a.eixo === x), horasDe)]));
  const planejado = soma(todas, horasDe);
  const firme = soma(firmes, horasDe);
  const comprovado = soma(todas.filter((a) => a.prova === 'ok'), (a) => (entra(a) ? (a.executado ?? a.horas) : 0));
  const executado = soma(todas, (a) => (entra(a) ? a.executado : 0));
  const tipo = (t) => soma(doTipo(s, t), horasDe);
  return { planejado, firme, aConfirmar: arred(planejado - firme), comprovado, executado, porEixo, aulas: tipo('aulas'), preparacao: tipo('preparacao'), reunioes: tipo('reunioes') };
}

// Só o que precisa de decisão. nivel: erro (a DE devolve), alerta (confira), dica.
export function auditar(s, regime = 40) {
  if (s.situacao === 'afastamento') return s.portaria?.trim() ? [] : [{ nivel: 'erro', texto: 'Informe a portaria de afastamento.', ref: 'IN 01/2022, art. 2º, §5º, p. 2' }];
  const r = []; const t = totais(s); const add = (nivel, texto, ref, ativ) => r.push({ nivel, texto, ref, ativ });
  if (t.planejado > regime) add('erro', `Passa de ${regime}h em ${fmt(t.planejado - regime)}h. Escolha o que tirar ou reduzir.`, 'IN 01/2022, art. 4º, p. 3');
  if (t.planejado < regime) add('erro', `Faltam ${fmt(regime - t.planejado)}h para fechar ${regime}h.`, 'IN 01/2022, art. 4º, p. 3');
  if (s.norma !== '779') {
    add('dica', 'Este semestre segue a Res. 194/2018. Aqui a plataforma só confere a soma e os comprovantes; confira os limites com a DE.', 'Res. 779/2022, art. 55, p. 16');
  } else {
    const pf = PERFIS[s.perfil] || PERFIS.geral;
    if (pf.regime !== regime) add('erro', `O perfil escolhido é de ${pf.regime}h, e o seu regime é de ${regime}h.`, pf.ref);
    const faixa = (nome, v, [min, max]) => {
      if (v < min) add('alerta', `${nome}: ${fmt(v)}h, abaixo do mínimo de ${min}h do perfil.`, pf.ref);
      if (v > max) add('alerta', `${nome}: ${fmt(v)}h, acima do máximo de ${max}h do perfil.`, pf.ref);
    };
    faixa('Aulas', t.aulas, pf.aulas);
    faixa('Preparação', t.preparacao, pf.preparacao);
    if (s.perfil !== 'cd12' && arred(t.preparacao + t.reunioes) !== t.aulas) add('alerta', `Preparação e reuniões somam ${fmt(t.preparacao + t.reunioes)}h, mas devem ser iguais às aulas (${fmt(t.aulas)}h).`, 'IN 01/2022, art. 15, §1º, p. 10');
    const usados = new Map();
    for (const a of s.atividades) {
      const c = porId[a.tipo]; if (!c || !entra(a)) continue;
      if (c.max != null && a.tipo !== 'tcc' && horasDe(a) > c.max && !(c.id === 'reunioes' && s.perfil === 'cd12')) add('erro', `${a.titulo}: ${fmt(a.horas)}h passa do limite de ${fmt(c.max)}h.`, c.ref, a.id);
      if (a.tipo === 'tcc' && horasDe(a) > 3) add('alerta', `${a.titulo}: o limite é 3h por turma. Acima disso, confira se são turmas diferentes.`, c.ref, a.id);
      if (c.max != null) usados.set(c.id, [...(usados.get(c.id) || []), horasDe(a)]);
    }
    for (const [id, hs] of usados) {
      const total = soma(hs, (h) => h);
      if (hs.length > 1 && total > porId[id].max && hs.every((h) => h <= porId[id].max)) add('alerta', `${porId[id].nome}: ${hs.length} lançamentos somam ${fmt(total)}h e o limite é ${fmt(porId[id].max)}h. Confirme com a DE se o limite vale por atividade.`, porId[id].ref);
    }
    const ext = s.atividades.filter((a) => a.eixo === 'extensao' && entra(a));
    if (s.perfil === 'geral' && (ext.length > 2 || ext.some((a) => a.tipo === 'ext-coordenacao'))) add('dica', 'Sua extensão pode dar direito a um perfil com menos aulas. Veja os perfis.', 'Res. 779/2022, art. 23, §§1º e 2º, p. 11');
  }
  for (const a of s.atividades.filter((i) => !i.fora)) {
    if (a.remunerada && a.tipo !== 'produtividade') add('dica', `${a.titulo}: atividade paga, fora da soma.`, 'Res. 779/2022, art. 47, p. 15', a.id);
    else if (a.horas == null) add('alerta', `${a.titulo}: falta definir as horas.`, porId[a.tipo]?.ref, a.id);
  }
  const conf = s.atividades.filter((a) => a.certeza === 'confirmar' && a.horas != null && entra(a)).length;
  if (conf) add('dica', `${conf} ${conf > 1 ? 'atividades ainda dependem' : 'atividade ainda depende'} de confirmação (${fmt(t.aConfirmar)}h).`);
  const ordem = { erro: 0, alerta: 1, dica: 2 };
  return r.sort((a, b) => ordem[a.nivel] - ordem[b.nivel]);
}

export function auditarRad(s) {
  if (s.situacao === 'afastamento') return s.arquivosAfastamento?.length ? [] : [{ nivel: 'erro', texto: 'Falta vincular o arquivo da portaria de afastamento.' }];
  const r = [];
  for (const a of s.atividades) {
    if (!entra(a)) continue;
    if (a.prova !== 'ok') r.push({ nivel: a.prova === 'parcial' ? 'alerta' : 'erro', texto: `${a.titulo}: ${a.prova === 'parcial' ? 'comprovante incompleto' : 'sem comprovante'}.`, ref: porId[a.tipo]?.ref, ativ: a.id });
    if (a.executado != null && a.horas != null && a.executado < a.horas && !a.justificativa?.trim()) r.push({ nivel: 'alerta', texto: `${a.titulo}: você fez menos do que planejou. Escreva a justificativa.`, ref: 'Res. 779/2022, art. 38, p. 14', ativ: a.id });
  }
  return r;
}

// "Fechar a conta": preparação = aulas - reuniões (IN, art. 15, §1º).
export function preparacaoIdeal(s) {
  const t = totais(s); return Math.max(0, arred(t.aulas - t.reunioes));
}

// Uma peça por hora. Cada peça lista as frações que a ocupam, na ordem dos eixos.
export function pecas(s, regime = 40) {
  const fila = Object.keys(EIXOS).flatMap((x) => s.atividades.filter((a) => a.eixo === x && horasDe(a) > 0));
  const n = Math.max(regime, Math.ceil(totais(s).planejado - 0.001));
  const lista = Array.from({ length: n }, () => []);
  let pos = 0;
  for (const a of fila) {
    let resta = horasDe(a);
    while (resta > 0.001) {
      const i = Math.floor(pos + 0.0001); const ini = Math.max(0, pos - i); const parte = Math.min(resta, 1 - ini);
      if (!lista[i]) break;
      lista[i].push({ id: a.id, eixo: a.eixo, titulo: a.titulo, ini: arred(ini), parte: arred(parte), pronta: a.prova === 'ok', certa: a.certeza !== 'confirmar' });
      pos += parte; resta -= parte;
    }
  }
  return lista;
}

export function prazos(s, seguinte) {
  const mais = (iso, d) => { if (!iso) return null; const x = new Date(iso + 'T12:00:00Z'); x.setUTCDate(x.getUTCDate() + d); return x.toISOString().slice(0, 10); };
  return { pit: mais(s.inicio, 30), rad: mais(seguinte?.inicio, 30) };
}

export const semAcento = (t) => String(t).normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
export function buscar(lista, termo, campos) {
  const ps = semAcento(termo).split(/\s+/).filter(Boolean);
  return lista.filter((i) => { const alvo = semAcento(campos(i)); return ps.every((q) => alvo.includes(q)); });
}
