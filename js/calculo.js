// Contas do PIT/RAD. Sem tela e sem rede, para poder testar.
import { SEMANAS, NORMAS, CONFERIDA_ATE, REGIMES, refDa, PERFIS, EIXOS, CATALOGO, porId, TIPOS_AMPLIADO, TIPOS_INOVACAO, INCISOS, ITEM_DO_TIPO, ITEM_NO_SIGAA, SITUACAO_194, FORA_DO_PIT } from './regras.js';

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
// Vale a norma mais recente que já estava em vigor no semestre.
export const normaDe = (id) => { const l = Object.entries(NORMAS).sort(([, a], [, b]) => a.desde.localeCompare(b.desde)); return (l.filter(([, n]) => n.desde <= id).at(-1) || l[0])[0]; };
export const regimeDe = (s) => REGIMES[s.tipoRegime]?.horas ?? 40;
// Sem a data informada, conta de janeiro ou de julho.
export const inicioDe = (id, inicio) => inicio || `${id.slice(0, 4)}-${id.endsWith('1') ? '01' : '07'}-01`;
const refs = (s, l) => l.map((i) => ({ ...i, ref: refDa(s.norma, i.ref) }));

// O RAD só existe para o PIT aprovado (IN 01/2022, art. 6º, §1º). A partir daí o PIT fica travado.
export const pitAprovado = (s) => ['aprovado', 'homologado'].includes(s.pit);

const doTipo = (s, tipo) => s.atividades.filter((a) => a.tipo === tipo);
// Paga (art. 47) ou deixada fora do plano: aparece na lista, mas não soma nem precisa de comprovante.
export const entra = (a) => !a.remunerada && !a.fora;
const horasDe = (a) => (entra(a) ? Number(a.horas) || 0 : 0);
const soma = (l, f) => arred(l.reduce((t, i) => t + (f(i) || 0), 0));

// extra: lançada depois da aprovação do PIT. Não tem horas planejadas, só executadas.
export const soPlano = (s) => ({ ...s, atividades: s.atividades.filter((a) => !a.extra) });
// O que vai para o PIT no SIGAA: atividade a confirmar espera a decisão do docente. PIT aprovado fica como foi aprovado.
export const paraLancar = (s) => (pitAprovado(s) ? soPlano(s) : { ...s, atividades: s.atividades.filter((a) => !a.extra && a.certeza !== 'confirmar') });
// Completo sugere as horas da atividade, Falta vale 0 e Incompleto fica null até o docente informar.
export function comprovadasDe(a) {
  if (a.prova === 'falta') return 0;
  return a.comprovadas ?? (a.prova === 'ok' ? a.executado ?? a.horas ?? null : null);
}

// Como o SIGAA calcula: horas inteiras por turma, soma ÷ 20, arredondada para cima.
const chTurmas = (s) => soma(s.turmas.filter((t) => t.conta), (t) => Math.floor(t.chSemestre));
export const horasTurmas = (s) => Math.ceil(chTurmas(s) / SEMANAS);

export function totais(s) {
  const todas = s.atividades;
  const firmes = todas.filter((a) => a.certeza !== 'confirmar');
  const porEixo = Object.fromEntries(Object.keys(EIXOS).map((x) => [x, soma(todas.filter((a) => a.eixo === x), horasDe)]));
  const planejado = soma(todas, horasDe);
  const firme = soma(firmes, horasDe);
  const comprovado = soma(todas, (a) => (entra(a) ? comprovadasDe(a) : 0));
  const executado = soma(todas, (a) => (entra(a) ? a.executado : 0));
  const tipo = (t) => soma(doTipo(s, t), horasDe);
  return { planejado, firme, aConfirmar: arred(planejado - firme), comprovado, executado, porEixo, aulas: tipo('aulas'), preparacao: tipo('preparacao'), reunioes: tipo('reunioes') };
}

const ORDEM = { erro: 0, alerta: 1, dica: 2 };
// Só o que precisa de decisão. nivel: erro (a DE devolve), alerta (confira), dica.
export function auditar(s, regime = 40) {
  if (s.situacao === 'afastamento') return s.portaria?.trim() ? [] : refs(s, [{ nivel: 'erro', texto: 'Informe a portaria de afastamento.', ref: 'IN 01/2022, art. 2º, §5º, p. 2' }]);
  s = soPlano(s); const r = []; const t = totais(s); const add = (nivel, texto, ref, ativ) => r.push({ nivel, texto, ref, ativ });
  if (t.planejado > regime) add('erro', `Passa de ${regime}h em ${fmt(t.planejado - regime)}h. Escolha o que tirar ou reduzir.`, 'IN 01/2022, art. 4º, p. 3');
  if (t.planejado < regime) add('erro', `Faltam ${fmt(regime - t.planejado)}h para fechar ${regime}h.`, 'IN 01/2022, art. 4º, p. 3');
  if (s.norma !== '779') {
    add('dica', 'Este semestre segue a Res. 194/2018. Aqui a plataforma só confere a soma e os comprovantes; confira os limites com a DE.', 'Res. 779/2022, art. 55, p. 16');
  } else {
    const pf = PERFIS[s.perfil] || PERFIS.geral;
    if (pf.regime !== regime) add('erro', `O grupo escolhido é de ${pf.regime}h, e o seu regime é de ${regime}h.`, pf.ref);
    const faixa = (nome, v, [min, max]) => {
      if (v < min) add('alerta', `${nome}: ${fmt(v)}h, abaixo do mínimo de ${min}h do grupo.`, pf.ref);
      if (v > max) add('alerta', `${nome}: ${fmt(v)}h, acima do máximo de ${max}h do grupo.`, pf.ref);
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
    const cabe = grupoIndicado(s); const ordemGrupo = ['geral', 'ampliado', 'inovacao']; const [atual, ideal] = [ordemGrupo.indexOf(s.perfil), ordemGrupo.indexOf(cabe)];
    if (atual >= 0 && ideal > atual) add('dica', `Pelas atividades lançadas, você pode se enquadrar no grupo ${PERFIS[cabe].nome}.`, PERFIS[cabe].ref);
    if (atual > ideal && s.atividades.length > 3) add('alerta', `Nenhuma atividade lançada justifica o grupo ${pf.nome}.`, pf.ref);
  }
  for (const a of s.atividades.filter(entra)) {
    const c = porId[a.tipo]; if (incisoDe(s, a) != null || (s.norma === '779' && c?.eixo === a.eixo)) { if (s.norma === '779' && a.eixo === 'pesquisa' && GESTAO_DE_PESQUISA.includes(a.tipo)) add('alerta', `${a.titulo}: a resolução manda registrar em Gestão, mas a IN lista em Pesquisa. Confirme o eixo com a DE.`, 'Res. 779/2022, art. 13, parágrafo único, p. 7', a.id); continue; }
    add('alerta', c && c.eixo !== a.eixo ? `${a.titulo}: no formulário, este tipo fica em ${EIXOS[c.eixo].nome}. Troque o eixo ou o tipo.` : `${a.titulo}: não tem item no formulário. Escolha o inciso em Editar ou confirme com a DE onde lançar.`, 'Res. 779/2022, art. 34, p. 14', a.id);
  }
  const quebradas = s.atividades.filter((a) => entra(a) && a.horas % 1).length;
  if (quebradas) add('alerta', `${quebradas > 1 ? `${quebradas} atividades têm` : '1 atividade tem'} fração de hora. O SIGAA só aceita horas inteiras.`);
  for (const a of s.atividades.filter((i) => !i.fora)) {
    if (a.remunerada && a.tipo !== 'produtividade') add('dica', `${a.titulo}: atividade paga, fora da soma.`, 'Res. 779/2022, art. 47, p. 15', a.id);
    else if (a.horas == null) add('alerta', `${a.titulo}: falta definir as horas.`, porId[a.tipo]?.ref, a.id);
  }
  for (const a of s.atividades) if (entra(a) && a.validade && s.id && a.validade < inicioDe(s.id, s.inicio)) add('alerta', `${a.titulo}: valia até ${a.validade.split('-').reverse().join('/')}, antes do início do semestre. Confirme se foi renovada.`, '', a.id);
  if (s.id > CONFERIDA_ATE) add('dica', `As normas foram conferidas até ${CONFERIDA_ATE}. Confirme com a DE se a ${NORMAS[s.norma].resolucao} e a ${NORMAS[s.norma].instrucao} ainda valem em ${s.id}.`);
  const conf = s.atividades.filter((a) => a.certeza === 'confirmar' && a.horas != null && entra(a)).length;
  if (conf) add('dica', `${conf} ${conf > 1 ? 'atividades ainda dependem' : 'atividade ainda depende'} de confirmação (${fmt(t.aConfirmar)}h).`);
  return refs(s, r.sort((a, b) => ORDEM[a.nivel] - ORDEM[b.nivel]));
}

// Planejada e não realizada (0h no RAD): não há o que comprovar.
export const naoFeita = (s, a) => pitAprovado(s) && a.executado === 0;
// O semestre visto pelo que foi executado, para conferir o RAD com as mesmas regras do PIT.
export const comoExecutado = (s) => ({ ...s, atividades: s.atividades.filter((a) => a.executado !== 0).map((a) => ({ ...a, horas: a.executado, extra: false, certeza: 'proposta' })) });

export const dataBR = (iso) => (iso ? iso.split('-').reverse().join('/') : '');
const minutos = (t) => { const [h, m] = t.split(':').map(Number); return h * 60 + m; };
export const horasAtendimento = (l) => arred(soma(l.filter((a) => a.inicio && a.fim), (a) => Math.max(0, minutos(a.fim) - minutos(a.inicio)) / 60));
export const resumoAtendimento = (s) => { const l = s.atendimentos; const n = l.filter((a) => a.diario).length; return `${l.length} ${l.length === 1 ? 'atendimento' : 'atendimentos'}, ${fmt(horasAtendimento(l))}h no semestre; ${n} no diário.`; };
// O plano de disciplina é um só no ano: a mesma turma nos dois semestres tem o mesmo horário. PIT aprovado não muda.
export const turmasVinculadas = (semestres, s, t) => semestres.filter((x) => x === s || (x.id.slice(0, 4) === s.id.slice(0, 4) && !pitAprovado(x))).flatMap((x) => x.turmas.filter((y) => y === t || (t.codigo && y.codigo === t.codigo && y.turma === t.turma)));

export function auditarProvas(s) {
  if (s.situacao === 'afastamento') return s.arquivosAfastamento?.length ? [] : [{ nivel: 'erro', texto: 'Falta vincular o arquivo da portaria de afastamento.' }];
  const r = [];
  for (const a of s.atividades) {
    if (!entra(a) || naoFeita(s, a)) continue;
    if (a.prova !== 'ok') r.push({ nivel: a.prova === 'parcial' ? 'alerta' : 'erro', texto: `${a.titulo}: ${a.prova === 'parcial' ? 'comprovante incompleto' : 'sem comprovante'}.`, ref: porId[a.tipo]?.ref, ativ: a.id });
  }
  const fora = (s.atendimentos || []).filter((a) => !a.diario).length;
  if (fora) r.push({ nivel: 'alerta', texto: `Atendimento intraescolar: ${fora} de ${s.atendimentos.length} sem anotação no diário. Pergunte à DE se ainda dá para anotar ou que documento ela aceita.`, ref: 'IN 01/2022, art. 15, II', ativ: 'atendimento' });
  return refs(s, r);
}
// O RAD precisa cumprir a norma, não repetir o PIT. A diferença para o PIT é só informação.
export function auditarRad(s, regime = 40) {
  const r = auditarProvas(s); if (s.situacao === 'afastamento') return r;
  const semHoras = s.atividades.filter((i) => entra(i) && i.horas != null && i.executado == null);
  if (semHoras.length > 1) r.unshift({ nivel: 'erro', texto: `Informe as horas executadas em ${semHoras.length} atividades.`, ref: 'IN 01/2022, art. 6º, p. 4', ativ: semHoras[0].id });
  for (const a of s.atividades.filter((i) => entra(i) && i.horas != null)) {
    const p = (texto, nivel = 'alerta') => r.push({ nivel, texto: `${a.titulo}: ${texto}`, ref: 'IN 01/2022, art. 6º, p. 4', ativ: a.id });
    if (a.executado == null) { if (semHoras.length === 1) p('informe as horas executadas.', 'erro'); }
    else if (a.executado > a.horas) p(`${fmt(a.executado - a.horas)}h acima do PIT aprovado.`, 'dica');
    else if (a.executado < a.horas && !a.justificativa?.trim()) p(`${fmt(a.horas - a.executado)}h abaixo do PIT aprovado. Uma justificativa ajuda na análise da coordenação.`, 'dica');
  }
  if (s.mudancaFormacao) r.push({ nivel: 'dica', texto: 'Houve mudança de formação: o RAD também pede o diploma ou certificado do curso novo.' });
  const extras = s.atividades.filter((a) => entra(a) && a.extra);
  if (extras.length) r.push({ nivel: 'alerta', texto: `Fora do PIT aprovado: ${extras.map((a) => a.titulo).join('; ')}. ${FORA_DO_PIT[s.norma].texto}`, ref: FORA_DO_PIT[s.norma].ref, ativ: extras[0].id });
  // Com horas ainda por informar, a soma e as faixas do grupo dariam erro falso.
  const norma = semHoras.length ? [] : auditar(comoExecutado(s), regime);
  return [...norma, ...refs(s, r)].sort((a, b) => ORDEM[a.nivel] - ORDEM[b.nivel]);
}

export function grupoIndicado(s) {
  const l = s.atividades.filter(entra); const ext = l.filter((a) => a.eixo === 'extensao'); const coordena = ext.some((a) => a.tipo === 'ext-coordenacao');
  if ((ext.length > 2 && coordena) || l.some((a) => TIPOS_INOVACAO.includes(a.tipo))) return 'inovacao';
  return l.some((a) => TIPOS_AMPLIADO.includes(a.tipo)) ? 'ampliado' : 'geral';
}

// Memória de cálculo: cada linha mostra a conta com os números do semestre. ok: null quando não há limite a conferir.
export function memoria(s, regime = 40) {
  const t = totais(s); const f = s.norma === '779' ? PERFIS[s.perfil] : null; const vale = s.turmas.filter((x) => x.conta);
  const dentro = (v, [a, b]) => v >= a && v <= b; const faixa = (x) => (f ? `${x[0]} a ${x[1]}h` : ''); const ref = f?.ref || '';
  const demais = s.atividades.filter((a) => entra(a) && !['aulas', 'preparacao', 'reunioes'].includes(a.tipo) && a.horas); const resto = soma(demais, horasDe); const ch = chTurmas(s);
  const livre = f?.reunioes == null || s.perfil === 'cd12';
  return [
    { nome: 'Aulas', conta: vale.length && horasTurmas(s) === t.aulas ? `${fmt(ch)}h das turmas ÷ ${SEMANAS} semanas = ${fmt(ch / SEMANAS)}h${arred(ch / SEMANAS) === t.aulas ? '' : `, arredondado para cima: ${fmt(t.aulas)}h`}` : 'horas informadas no PIT', valor: t.aulas, limite: f ? faixa(f.aulas) : '', ok: f ? dentro(t.aulas, f.aulas) : null, ref },
    { nome: 'Preparação e atendimento', conta: `aulas − reuniões = ${fmt(t.aulas)}h − ${fmt(t.reunioes)}h = ${fmt(preparacaoIdeal(s))}h`, valor: t.preparacao, limite: f ? faixa(f.preparacao) : '', ok: f ? dentro(t.preparacao, f.preparacao) && preparacaoIdeal(s) === t.preparacao : null, ref: f ? 'IN 01/2022, art. 15, §1º, p. 10' : '' },
    { nome: 'Reuniões', conta: 'horas informadas no PIT', valor: t.reunioes, limite: livre ? '' : `até ${f.reunioes}h`, ok: livre ? null : t.reunioes <= f.reunioes, ref },
    { nome: 'Demais atividades', conta: demais.length ? `${demais.map((a) => fmt(a.horas)).join(' + ')} = ${fmt(resto)}h` : 'nenhuma lançada', valor: resto, limite: f ? faixa(f.restante) : '', ok: f ? dentro(resto, f.restante) : null, ref },
    { nome: 'Total semanal', conta: `${[t.aulas, t.preparacao, t.reunioes, resto].map(fmt).join(' + ')} = ${fmt(t.planejado)}h`, valor: t.planejado, limite: `${regime}h`, ok: t.planejado === regime, ref: refDa(s.norma, 'IN 01/2022, art. 4º, p. 3') },
  ];
}

// "Fechar a conta": preparação = aulas - reuniões (IN, art. 15, §1º).
export function preparacaoIdeal(s) {
  const t = totais(s); return Math.max(0, arred(t.aulas - t.reunioes));
}

// Uma peça por hora: vale a atividade que ocupa o meio daquela hora. Sem atividade, null.
export function pecas(s, regime = 40) {
  const fila = Object.keys(EIXOS).flatMap((x) => s.atividades.filter((a) => a.eixo === x && horasDe(a) > 0));
  let fim = 0; const ate = fila.map((a) => (fim += horasDe(a)));
  return Array.from({ length: Math.max(regime, Math.round(fim)) }, (_, i) => fila[ate.findIndex((f) => i + 0.5 < f + 0.001)] || null);
}

const ROMANO = ['', 'I', 'II', 'III', 'IV', 'V', 'VI', 'VII', 'VIII', 'IX', 'X', 'XI', 'XII', 'XIII', 'XIV', 'XV', 'XVI', 'XVII'];
const GESTAO_DE_PESQUISA = ['maker', 'comite-presidente']; // Res. 779/2022, art. 13, parágrafo único
// Número do inciso em que a atividade entra no SIGAA. null: não há inciso para ela neste eixo.
function incisoDe(s, a) {
  if (a.tipo === 'outra') return a.inciso && a.inciso <= INCISOS[s.norma][a.eixo][1].length ? a.inciso : null;
  if (s.norma === '194' && a.tipo === 'preparacao' && /^atendimento/i.test(a.titulo)) return 6;
  if (a.eixo === 'gestao' && GESTAO_DE_PESQUISA.includes(a.tipo)) return s.norma === '194' ? 2 : 3;
  return porId[a.tipo]?.eixo === a.eixo ? ITEM_DO_TIPO[s.norma][a.tipo] ?? null : null;
}
// "Atividades Definidas" de um eixo, na ordem do formulário, com as atividades e turmas dentro de cada item.
export function itensDoEixo(s, eixo) {
  const [art, textos] = INCISOS[s.norma][eixo]; const ativs = s.atividades.filter((a) => a.eixo === eixo); const res = NORMAS[s.norma].resolucao;
  const mk = (chave, ref, texto, l, tipo, inciso) => ({ chave, ref, texto, tipo, inciso, noSigaa: ITEM_NO_SIGAA[s.norma][chave] || '', ativs: l, horas: soma(l, horasDe), executado: soma(l.filter(entra), (a) => a.executado) });
  const itens = textos.map((t, i) => { const [texto, ref] = Array.isArray(t) ? t : [t, `${art} - ${ROMANO[i + 1]}`]; return mk(`${eixo}-${i + 1}`, `${res} - ${ref}`, texto, ativs.filter((a) => incisoDe(s, a) === i + 1), CATALOGO.find((c) => c.eixo === eixo && ITEM_DO_TIPO[s.norma][c.id] === i + 1)?.id, i + 1); });
  const soltos = ativs.filter((a) => incisoDe(s, a) == null); const naIN = (a) => s.norma === '779' && porId[a.tipo]?.eixo === eixo;
  for (const c of new Set(soltos.filter(naIN).map((a) => a.tipo))) itens.push(mk(`${eixo}-${c}`, porId[c].ref, porId[c].nome, soltos.filter((a) => a.tipo === c), c));
  const resto = soltos.filter((a) => !naIN(a)); if (resto.length) itens.push(mk(`${eixo}-sem`, '', 'Sem item correspondente no formulário', resto));
  return itens;
}
// Itens do formulário para escolher, com os tipos da norma que cabem em cada um.
export function escolhasDoEixo(s, eixo) {
  const tipos = CATALOGO.map((c) => [c, incisoDe(s, { tipo: c.id, eixo, titulo: '' })]);
  const l = itensDoEixo({ ...s, atividades: [] }, eixo).map((i) => ({ chave: i.chave, ref: i.ref, texto: i.texto, inciso: i.inciso, tipos: tipos.filter(([, n]) => n === i.inciso).map(([c]) => c.id) }));
  if (s.norma === '779') for (const [c, n] of tipos) if (c.eixo === eixo && n == null) l.push({ chave: `${eixo}-${c.id}`, ref: c.ref, texto: c.nome, inciso: null, tipos: [c.id] });
  return l;
}
export const incisosDo = (norma, eixo) => { const [art, l] = INCISOS[norma][eixo]; return l.map((t, i) => [i + 1, Array.isArray(t) ? `${t[1]}, ${t[0]}` : `${art}, ${ROMANO[i + 1]}: ${t}`]); };
export const nomeTurma = (s, t) => `[SIGAA] ${t.turma} (${s.id.replace('.', '/')}) ${[t.codigo, t.disciplina].filter(Boolean).join(' - ')} (${fmt(t.chSemestre)} H/R dedicadas no período)`.replace(/ +/g, ' ');
// O SIGAA só mostra a hora por item. O que foi feito em cada item vai no campo Observações.
export const obsSugerida = (s, eixo) => itensDoEixo(s, eixo).map((i) => [i, i.ativs.filter((a) => entra(a) && a.horas && !['aulas', 'preparacao', 'reunioes'].includes(a.tipo))]).filter(([, l]) => l.length)
  .map(([i, l]) => `${i.ref.split(' - ').slice(1).join(', ') || 'Outras'}: ${l.map((a) => `${a.titulo} (${fmt(a.horas)}h)`).join('; ')}.`).join('\n');
export const obsRad = (s, eixo) => [s.obs?.[`rad-${eixo}`], ...s.atividades.filter((a) => a.eixo === eixo && entra(a) && a.justificativa?.trim()).map((a) => `${a.titulo}: ${a.justificativa.trim()}`)].filter(Boolean).join('\n');

// O que fazer em cada tela do SIGAA, com os valores do semestre. Telas vistas em 31/12/2026.
export function passosSigaa(s, rad, formacoes = []) {
  const linha = `na linha ${s.id.replace('.', '/')}`; const af = s.situacao === 'afastamento'; const t = totais(paraLancar(s)); const novas = formacoes.filter((f) => f.desde === s.id).map((f) => [f.nivel, f.curso].filter(Boolean).join(', '));
  if (rad) return [`No Portal do Docente, abra o menu PIT/RAD, entre em RAD e, ${linha}, clique em Cadastrar RAD. O SIGAA só abre com o PIT aprovado e homologado.`,
    ...(af ? ['Mantenha as horas em 0 e cole o texto do afastamento em Observações do eixo Ensino.'] : ['Confira as horas executadas de cada item: elas já vêm preenchidas. Troque as que forem diferentes desta folha.', 'Cole as observações de cada eixo.']),
    'Clique em Salvar e Prosseguir para Comprovação só depois de revisar. Essa tela não tem botão de rascunho.',
    af ? 'Anexe a portaria.' : `Anexe os comprovantes de cada atividade${s.mudancaFormacao ? ' e o diploma ou certificado da formação nova' : ''}.`];
  return [`No Portal do Docente, abra o menu PIT/RAD, entre em PIT e, ${linha}, clique em Cadastrar PIT. Se já houver rascunho, clique em Alterar/Retificar PIT.`,
    `Em Situação Funcional, marque "${s.norma === '779' ? PERFIS[s.perfil].sigaa : SITUACAO_194}"${s.norma === '779' ? '' : ' ou a opção do seu regime ou cargo'}. Sem isso, o SIGAA não abre os eixos.`,
    `Em "Houve mudança de formação?", marque ${s.mudancaFormacao ? `Sim${novas.length ? ` e inclua: ${novas.join('; ')}` : ''}` : 'Não'}.`,
    ...(af ? ['Abra o eixo Ensino, cole o texto do afastamento em Observações e clique em Ok. As horas ficam em 0.'] : [
      `Abra o eixo Ensino. As aulas já vêm somadas pelas turmas: devem dar ${fmt(t.aulas)}h. ${s.norma === '779' ? 'A preparação também vem preenchida' : 'A preparação é você que escolhe'}: ${fmt(t.preparacao)}h.`,
      'Em cada eixo, escolha as horas dos itens desta folha, cole as observações e clique em Ok.', `Confira o total planejado: ${fmt(t.planejado)}h.`]),
    'Salvar e Continuar Depois guarda o rascunho. Salvar e Finalizar envia para análise: use só depois de revisar.'];
}

// Limite semanal da atividade. Aulas e preparação usam o máximo do grupo; o de TCC é por turma e não gera excesso aqui.
export function limiteDe(s, a) {
  if (s.norma !== '779' || (s.perfil === 'cd12' && DO_GRUPO.includes(a.tipo))) return null;
  return ['aulas', 'preparacao'].includes(a.tipo) ? PERFIS[s.perfil][a.tipo][1] : porId[a.tipo]?.max ?? null;
}
const DO_GRUPO = ['aulas', 'preparacao', 'reunioes']; // o limite vale para a soma dos lançamentos
const PARCELAS = ['planejadas', 'executadas', 'comprovadas', 'falta', 'faltaPit', 'excessoPit', 'excessoLimite', 'foraPit'];
const acima = (a, b) => Math.max(0, arred(a - b));

// Saldo de horas por atividade, item, eixo e total. Faltas e excessos são somados à parte: um não compensa o outro.
export function saldo(s, regime = 40) {
  const usado = {};
  const linha = (a) => {
    const planejadas = horasDe(a); const executadas = a.executado ?? null; const comprovadas = comprovadasDe(a); const alvo = executadas ?? a.horas ?? null;
    const feito = Math.max(executadas ?? 0, comprovadas ?? 0); const limite = limiteDe(s, a); const maior = Math.max(planejadas, feito);
    let excessoLimite = 0;
    if (limite != null && a.tipo !== 'tcc') { const antes = DO_GRUPO.includes(a.tipo) ? usado[a.tipo] || 0 : 0; excessoLimite = arred(acima(antes + maior, limite) - acima(antes, limite)); usado[a.tipo] = antes + maior; }
    return { a, planejadas, executadas, comprovadas, limite, alvo, informar: a.prova === 'parcial' && comprovadas == null, falta: acima(alvo ?? 0, comprovadas ?? 0), faltaPit: a.extra || executadas == null ? 0 : acima(planejadas, executadas),
      excessoPit: a.extra || a.horas == null ? 0 : acima(feito, planejadas), excessoLimite, foraPit: a.extra ? feito : 0 };
  };
  const somar = (l) => Object.fromEntries(PARCELAS.map((k) => [k, k === 'executadas' && l.every((i) => i[k] == null) ? null : soma(l, (i) => i[k])]));
  const eixos = Object.keys(EIXOS).map((eixo) => {
    const itens = itensDoEixo(s, eixo).map((i) => ({ ref: i.ref, texto: i.texto, chave: i.chave, linhas: i.ativs.filter(entra).map(linha) })).filter((i) => i.linhas.length).map((i) => ({ ...i, soma: somar(i.linhas) }));
    return { eixo, itens, soma: somar(itens.map((i) => i.soma)) };
  }).filter((e) => e.itens.length);
  const total = somar(eixos.map((e) => e.soma));
  return { eixos, total: { ...total, regime, faltaRegime: acima(regime, total.planejadas), excessoRegime: acima(total.planejadas, regime) } };
}
// Texto do saldo. A cor só repete o que o texto diz.
export function rotulosSaldo(l) {
  const f = (n) => `${n < 2 ? 'falta' : 'faltam'} ${fmt(n)}h`;
  const r = [l.falta && ['falta', `${f(l.falta)} de comprovação`], l.faltaPit && ['falta', `${f(l.faltaPit)} de execução`], l.faltaRegime && ['falta', `${f(l.faltaRegime)} no PIT para ${l.regime}h`],
    l.excessoPit && ['excesso-pit', `${fmt(l.excessoPit)}h em excesso sobre o PIT`], l.excessoLimite && ['excesso-limite', `${fmt(l.excessoLimite)}h em excesso sobre o limite`], l.excessoRegime && ['excesso-limite', `${fmt(l.excessoRegime)}h em excesso sobre as ${l.regime}h`]].filter(Boolean);
  if (l.a && l.alvo == null) r.push(['falta', 'horas a definir']); else if (l.a && !r.length && l.alvo === 0) r.push(['neutro', 'sem horas']);
  if (l.informar) r.push(['falta', 'informe as horas comprovadas']);
  if (!r.length) r.push(['completo', 'completo']);
  if (l.foraPit) r.push(['excesso-pit', `${fmt(l.foraPit)}h fora do PIT aprovado`]);
  return r.map(([tipo, texto]) => ({ tipo, texto }));
}
export const FILTROS_SALDO = {
  todos: ['Todos', () => true],
  'sem-prova': ['Sem comprovação', (l) => l.a.prova === 'falta'],
  faltando: ['Faltando horas', (l) => l.falta > 0 || l.faltaPit > 0],
  excesso: ['Em excesso', (l) => l.excessoPit > 0 || l.excessoLimite > 0],
};

// Novo semestre: parte do anterior mais próximo que teve atividades, e não do último da lista.
export const basesPara = (semestres, id) => semestres.filter((s) => s.id < id && s.situacao === 'atividade' && s.atividades.some((a) => !DO_GRUPO.includes(a.tipo))).sort((a, b) => b.id.localeCompare(a.id));
const COSTUMA_CONTINUAR = /comite|grupo|maker|lider/;
export function continuaveis(semestres, base, { id, inicio }) {
  const seguido = proximoId(base.id) === id; const comeca = inicioDe(id, inicio); const antes = basesPara(semestres, base.id);
  return base.atividades.filter((a) => !DO_GRUPO.includes(a.tipo)).map((a) => {
    const horas = a.horas ?? a.executado ?? null; const vencida = !!a.validade && a.validade < comeca; let ultima = null;
    if (horas == null) for (const s of antes) { const x = s.atividades.find((i) => i.tipo === a.tipo && i.titulo === a.titulo && i.horas != null); if (x) { ultima = { id: s.id, horas: x.horas }; break; } }
    return { a, horas, vencida, ultima, marcar: seguido && !vencida && entra(a) && (a.eixo === 'gestao' || COSTUMA_CONTINUAR.test(a.tipo)) };
  });
}
// Turma anual do primeiro semestre segue no segundo do mesmo ano.
export const turmasAnuais = (semestres, id) => (id.endsWith('.2') ? (semestres.find((s) => s.id === id.replace('.2', '.1'))?.turmas || []).filter((t) => /\banual\b/i.test(t.obs) || (t.chSemestre > 0 && Math.floor(numero(t.chTotal) / 2) === Math.floor(t.chSemestre))) : []);

export function prazos(s, seguinte) {
  const mais = (iso, d) => { if (!iso) return null; const x = new Date(iso + 'T12:00:00Z'); x.setUTCDate(x.getUTCDate() + d); return x.toISOString().slice(0, 10); };
  return { pit: mais(s.inicio, 30), rad: mais(seguinte?.inicio, 30) };
}

export const semAcento = (t) => String(t).normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
export function buscar(lista, termo, campos) {
  const ps = semAcento(termo).split(/\s+/).filter(Boolean);
  return lista.filter((i) => { const alvo = semAcento(campos(i)); return ps.every((q) => alvo.includes(q)); });
}
