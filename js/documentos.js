// PIT, RAD e PENDÊNCIAS em .md, escritos a partir dos dados. Sem tela e sem rede.
import { EIXOS, NORMAS, PASTA_AFASTAMENTO } from './regras.js';
import { fmt, semanal, entra, totais, auditar, auditarProvas, pitAprovado, soPlano, regimeDe, comprovadasDe, dataBR, resumoAtendimento } from './calculo.js';

// Só arquivo com esta frase pode ser regravado. O que foi escrito à mão fica intocado.
export const MARCA = 'Gerado pela plataforma PIT e RAD';
const cel = (v) => String(v ?? '').replace(/\s+/g, ' ').replace(/\|/g, '\\|').trim();
const tabela = (cab, linhas) => (linhas.length ? [`| ${cab.join(' | ')} |`, `|${cab.map(() => '---').join('|')}|`, ...linhas.map((l) => `| ${l.map(cel).join(' | ')} |`)].join('\n') : '');
const secao = (titulo, ...partes) => { const c = partes.filter(Boolean); return c.length ? `## ${titulo}\n\n${c.join('\n\n')}` : ''; };
const itens = (l) => l.map((x) => `- ${cel(x)}`).join('\n');
const h = (v) => (v == null ? 'a definir' : fmt(v));
const PROVA = { falta: 'falta', parcial: 'incompleto', ok: 'completo' };
const porEixo = (s) => Object.keys(EIXOS).flatMap((x) => s.atividades.filter((a) => a.eixo === x && entra(a)));

const topo = (s, doc) => `# ${doc} ${s.id}\n\n> ${MARCA}. Não edite aqui: mude na plataforma e este arquivo é refeito, no computador e no Drive.\n\nNorma: ${NORMAS[s.norma].resolucao} e ${NORMAS[s.norma].instrucao}. ${regimeDe(s)}h por semana.`;
const turmas = (s) => [
  secao('Turmas que somam', tabela(['Código', 'Disciplina', 'Turma', 'CH total', 'CH no semestre', 'h/semana', 'Período'], s.turmas.filter((t) => t.conta).map((t) => [t.codigo, t.disciplina, t.turma, t.chTotal, fmt(t.chSemestre), fmt(semanal(t.chSemestre)), t.obs]))),
  secao('Turmas fora da soma', tabela(['Código', 'Disciplina', 'Turma', 'CH', 'Observação'], s.turmas.filter((t) => !t.conta).map((t) => [t.codigo, t.disciplina, t.turma, t.chTotal, t.obs]))),
];
const horarios = (s) => tabela(['Turma', 'Horário no plano de disciplina (SIGAA)'], s.turmas.some((t) => t.atendimento) ? s.turmas.map((t) => [`${t.codigo} ${t.disciplina} ${t.turma}`, t.atendimento || 'não informado']) : []);
const afastado = (s) => secao('Afastamento', s.portaria, s.textoAfastamento && `Texto para o campo de observações:\n\n> ${cel(s.textoAfastamento)}`);

function pit(s) {
  if (s.situacao === 'afastamento') return [topo(s, 'PIT'), afastado(s)];
  const p = soPlano(s); const t = totais(p); const aberto = !pitAprovado(s);
  return [topo(s, 'PIT'), ...turmas(p),
    secao('Atividades planejadas', tabela(['Eixo', 'Atividade', 'h/semana', 'Situação', 'Base'], porEixo(p).map((a) => [EIXOS[a.eixo].nome, a.titulo, h(a.horas), a.certeza === 'confirmar' ? 'a confirmar' : 'proposta', a.base])), `**Total: ${fmt(t.planejado)}h de ${regimeDe(s)}h por semana**${t.aConfirmar ? `, das quais ${fmt(t.aConfirmar)}h dependem de confirmação` : ''}.`),
    secao('Atendimento intraescolar', horarios(p)),
    aberto && secao('Conferência', itens(auditar(s, regimeDe(s)).map((i) => i.texto)))];
}
function rad(s) {
  if (s.situacao === 'afastamento') return [topo(s, 'RAD'), afastado(s), secao('Comprovante', itens(s.arquivosAfastamento.length ? s.arquivosAfastamento : ['Falta vincular a portaria.']), `Anexar somente a portaria. O que está em \`${PASTA_AFASTAMENTO}/Não anexar\` fica só guardado.`)];
  const l = s.atendimentos;
  return [topo(s, 'RAD'), ...turmas(s),
    secao('Atividades', tabela(['Eixo', 'Atividade', 'Planejado', 'Executado', 'Comprovado', 'Comprovante'], porEixo(s).map((a) => [EIXOS[a.eixo].nome, a.titulo + (a.extra ? ' (fora do PIT aprovado)' : ''), a.extra ? 0 : h(a.horas), a.executado == null ? '' : fmt(a.executado), comprovadasDe(a) == null ? '?' : fmt(comprovadasDe(a)), `${PROVA[a.prova]}${a.provaNota ? `: ${a.provaNota}` : ''}`]))),
    secao('Atendimento intraescolar', horarios(s), tabela(['Data', 'Horário', 'Quem', 'Assunto', 'No diário'], l.map((a) => [dataBR(a.data), [a.inicio, a.fim].filter(Boolean).join(' às '), a.quem, a.assunto, a.diario ? 'sim' : 'não'])), l.length && `**${resumoAtendimento(s)}**`)];
}
function pendencias(s) {
  const lista = (feito) => s.pendencias.filter((p) => p.feito === feito).map((p) => `- [${feito ? 'x' : ' '}] ${cel(p.texto)}`).join('\n');
  return [topo(s, 'Pendências'), secao('Resolver', lista(false) || 'Nada pendente.'),
    secao('Comprovantes por completar', itens(auditarProvas(s).map((i) => { const a = s.atividades.find((x) => x.id === i.ativ); return a?.provaNota ? `${a.titulo}: ${a.provaNota}` : i.texto; }))),
    secao('Resolvidas', lista(true)), secao('Anotações', s.notas.trim())];
}
export const documentos = (s) => [[`PIT ${s.id}.md`, pit(s)], [`RAD ${s.id}.md`, rad(s)], ['PENDÊNCIAS.md', pendencias(s)]].map(([nome, p]) => [nome, `${p.filter(Boolean).join('\n\n')}\n`]);
// Decide se o arquivo pode ser gravado. atual = null quando ainda não existe.
export const podeGravar = (atual, novo) => atual !== novo && (atual == null || atual.includes(MARCA));
