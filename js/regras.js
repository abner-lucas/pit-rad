// Regras do PIT/RAD transcritas das normas. Para corrigir um limite, mude só este arquivo.
// Páginas = páginas do PDF da pasta de normas da Direção de Ensino.
const IN = (item, pagina) => `IN 01/2022, ${item}, p. ${pagina}`;
const RES = (item, pagina) => `Res. 779/2022, ${item}, p. ${pagina}`;

export const SEMANAS = 20; // IN 01/2022, art. 4º

// Norma nova: incluir aqui com o semestre em que começa a valer, e completar INCISOS, ITEM_DO_TIPO e FORA_DO_PIT.
export const NORMAS = {
  194: { desde: '2019.1', resolucao: 'Res. 194/2018', instrucao: 'IN 01/2018', extensao: { apendice: 'G', base: 'Art. 18 da Resolução 194/2018' }, pesquisa: { apendice: 'I', base: 'Art. 15 da Resolução 194/2018' } },
  779: { desde: '2023.1', resolucao: 'Res. 779/2022', instrucao: 'IN 01/2022', extensao: { apendice: 'E', base: 'Art. 16 da Resolução 779/2022' }, pesquisa: { apendice: 'G', base: 'Art. 13 da Resolução 779/2022' } },
};
export const CONFERIDA_ATE = '2026.2'; // último semestre em que a vigência das normas foi conferida
// Nos semestres da norma de 2018, a referência é a do artigo equivalente da IN 01/2018.
const REF_2018 = {
  'IN 01/2022, art. 4º, p. 3': 'IN 01/2018, art. 4º, p. 3', 'IN 01/2022, art. 6º, p. 4': 'IN 01/2018, art. 6º, p. 4', 'IN 01/2022, art. 6º, §1º, p. 4': 'IN 01/2018, arts. 3º, §9º, e 6º, §1º, p. 3 e 4',
  'IN 01/2022, art. 2º, §5º, p. 2': 'IN 01/2018, art. 4º, §2º, p. 3', 'IN 01/2022, art. 34': 'IN 01/2018, art. 33', 'IN 01/2022, art. 28': 'IN 01/2018, art. 27', 'Res. 779/2022, art. 34, p. 14': 'Res. 194/2018, art. 34, p. 15',
};
export const refDa = (norma, ref) => (norma !== '194' || !ref ? ref : REF_2018[ref] ?? (/^(IN 01\/2022|Res\. 779)/.test(ref) && !ref.includes('art. 55') ? `${ref} (norma atual)` : ref));

export const EIXOS = {
  ensino: { nome: 'Ensino', pasta: '1 - Ensino' },
  pesquisa: { nome: 'Pesquisa', pasta: '2 - Pesquisa' },
  extensao: { nome: 'Extensão', pasta: '3 - Extensão' },
  gestao: { nome: 'Gestão', pasta: '4 - Gestão' },
};
// Nomes dos eixos e itens que a tela do SIGAA mostra de outro jeito (telas vistas em 31/12/2026).
const EIXOS_779 = { pesquisa: 'Pesquisa e/ou Inovação', gestao: 'Gestão e representação institucional' };
export const eixoNoSigaa = (norma, x) => (norma === '779' && EIXOS_779[x]) || EIXOS[x].nome;
export const ITEM_NO_SIGAA = {
  779: { 'ensino-8': 'No SIGAA, este item vem dividido de a) a e).', 'gestao-2': 'No SIGAA, escolha a linha: a) CD, b) FG ou c) FCC.', 'gestao-4': 'A tela do SIGAA não mostra este item. Confirme com a Direção de Ensino onde lançar.' },
  194: { 'ensino-7': 'No SIGAA, este item vem dividido em b), c) e d).', 'pesquisa-3': 'No SIGAA, escolha a linha: a) periódico indexado Qualis ou b) eventos científicos.', 'pesquisa-12': 'No SIGAA, escolha a linha: CEUA e Humanos, presidente ou membro do Comitê Científico.', 'gestao-4': 'No SIGAA, este item vem dividido nos incisos I a V do art. 22.' },
};
export const SITUACAO_194 = '40h ou DE - Em atividades de ensino e/ou pesquisa e/ou inovação e/ou extensão';
export const PASTA_AFASTAMENTO = '0 - Afastamento';

// Anexo I da Res. 779/2022 (tabela final) e arts. 21 a 27.
export const PERFIS = {
  geral: {
    nome: 'Perfil 2, 40h (art. 23)', sigaa: 'Perfil 2: 40h/DE inclusive em Lato Sensu (Res. 779/2022, Art. 23)', regime: 40, aulas: [14, 16], preparacao: [12, 14], reunioes: 2, restante: [8, 12],
    quando: 'Ensino com pesquisa básica, gestão e até 2 atividades extensionistas sem coordenação.',
    ref: RES('art. 23', 10),
  },
  ampliado: {
    nome: 'Perfil 3, 40h (art. 23, §1º)', sigaa: 'Perfil 3: 40h/DE com até 2 atividades extensionistas (Res. 779/2022, Art. 23, § 1º)', regime: 40, aulas: [10, 12], preparacao: [8, 10], reunioes: 2, restante: [16, 20],
    quando: 'Até 2 atividades extensionistas, podendo ser só 1 se for coordenação. Ou pesquisa com orientação de alunos em projetos, captação de parceiros financeiros ou stricto sensu em outra instituição.',
    ref: RES('art. 23, §1º', 11),
  },
  inovacao: {
    nome: 'Perfil 4, 40h (art. 23, §2º)', sigaa: 'Perfil 4: 40h/DE com 3 ou mais atividades extensionistas (Res. 779/2022, Art. 23, § 2º)', regime: 40, aulas: [8, 10], preparacao: [6, 8], reunioes: 2, restante: [20, 24],
    quando: '3 ou mais atividades extensionistas, com coordenação em pelo menos uma. Ou pesquisa aplicada e inovação em parceria, propriedade intelectual e gestão de Polo ou Maker.',
    ref: RES('art. 23, §2º', 11),
  },
  stricto: {
    nome: 'Perfil 5, 40h, atuação no stricto sensu (art. 24)', sigaa: 'Perfil 5: 40h/DE atuando no Stricto Sensu (Res. 779/2022, Art. 24)', regime: 40, aulas: [10, 12], preparacao: [8, 10], reunioes: 2, restante: [16, 20],
    quando: 'Participa de programa de pós-graduação stricto sensu do IFPA reconhecido pela CAPES.',
    ref: RES('art. 24', 11),
  },
  coordenacao: {
    nome: 'Perfil 6, 40h, coordenador de curso (art. 25)', sigaa: 'Perfil 6: 40h/DE atuando em coordenação de curso (Res. 779/2022, Art. 25)', regime: 40, aulas: [8, 10], preparacao: [6, 8], reunioes: 2, restante: [20, 24],
    quando: 'Coordena curso ou exerce gestão acadêmica ou administrativa, com ou sem função gratificada. O texto do art. 25 aceita preparação de até 10h; a tabela do anexo, até 8h.',
    ref: RES('art. 25', 12),
  },
  cd34: {
    nome: 'Perfil 7, 40h, CD3/CD4 (art. 26)', sigaa: 'Perfil 7: 40h/DE com CD3/CD4 (Res. 779/2022, Art. 26)', regime: 40, aulas: [4, 6], preparacao: [2, 4], reunioes: 2, restante: [28, 32],
    quando: 'Ocupa cargo de direção CD3 ou CD4.', ref: RES('art. 26', 12),
  },
  cd12: {
    nome: 'Perfil 8, 40h, reitor, pró-reitor e diretor-geral (art. 27)', sigaa: 'Perfil 8: 40h/DE atuando com Reitor/Pró-reitor/Diretor Geral (Res. 779/2022, Art. 26)', regime: 40, aulas: [0, 40], preparacao: [0, 40], reunioes: 40, restante: [0, 40],
    quando: 'Pode dedicar as 40h à gestão. Aula, pesquisa e extensão são opcionais.', ref: RES('art. 27', 13),
  },
  parcial: {
    nome: 'Perfil 1, 20h (art. 21)', sigaa: 'Perfil 1: 20h (Res. 779/2022, Art. 21)', regime: 20, aulas: [10, 12], preparacao: [8, 10], reunioes: null, restante: [0, 0],
    quando: 'Regime de 20h semanais. As 8 a 10h de preparação já incluem as reuniões.', ref: RES('art. 21', 10),
  },
};

const DEXT = ['Declaração da Coordenação de Extensão (Apêndice E)'];
const DPESQ = 'Declaração da Coordenação de Pesquisa';
const INPI = ['Comprovante com número de submissão no INPI, cópia do pedido ou publicação na revista do INPI'];
const e = (id, nome, max, provas, ref, nota) => ({ id, eixo: 'ensino', nome, max, provas, ref, nota });
const x = (id, nome, max, nota) => ({ id, eixo: 'extensao', nome, max, provas: DEXT, ref: IN('Apêndice D', 22), nota });
const p = (id, nome, max, provas, pag, nota) => ({ id, eixo: 'pesquisa', nome, max, provas, ref: IN('Apêndice F', pag), nota });
const g = (id, nome, max, provas, ref, nota) => ({ id, eixo: 'gestao', nome, max, provas, ref, nota });

export const REGIMES = {
  DE: { nome: '40h com dedicação exclusiva', horas: 40 },
  40: { nome: '40h sem dedicação exclusiva', horas: 40 },
  20: { nome: '20h, tempo parcial', horas: 20 },
};
export const perfisDo = (horas) => Object.entries(PERFIS).filter(([, f]) => f.regime === horas);
// Atividades que a resolução liga a um grupo com menos aulas (art. 13, III, XI a XVI, e art. 23, §§1º e 2º).
export const TIPOS_AMPLIADO = ['orient-alunos', 'orient-externo', 'orient-intercambio', 'captacao', 'stricto-externo', 'ext-coordenacao'];
export const TIPOS_INOVACAO = ['transferencia', 'patente', 'desenho', 'software', 'maker'];

export const CALCULOS = [
  ['Horas por semana', 'carga horária no semestre ÷ 20 semanas', 'Exemplo: 40h ÷ 20 = 2h por semana.', IN('art. 4º', 3)],
  ['Aulas', 'soma da carga horária das turmas no semestre ÷ 20', 'Conta feita como no SIGAA: a turma anual entra com metade da carga horária, sem a fração, e o resultado sobe para a hora inteira. O SIGAA soma todas as turmas do semestre, inclusive FIC, especialização e PLE.', IN('arts. 4º e 15, I', 3)],
  ['Preparação e atendimento', 'horas de aula − horas de reunião', 'Preparação e reuniões, juntas, são iguais às aulas. De 1 a 2h são de atendimento ao aluno.', IN('art. 15, §§1º e 2º', 10)],
  ['Reuniões', 'até 2h por semana', 'No regime de 20h, as reuniões já estão dentro da preparação.', RES('arts. 21 e 23 a 26', 10)],
  ['Demais atividades', 'regime − aulas − preparação − reuniões', 'Orientação, projetos de ensino, pesquisa, extensão, gestão e representação.', RES('Anexo', 17)],
  ['RAD', 'horas executadas − horas aprovadas no PIT', 'Serve de comparação. O que o RAD precisa cumprir são as horas do regime e os limites da norma.', IN('art. 6º, §1º', 4)],
];

// Lido na IN 01/2022 inteira e nos arts. 33 a 38 da Res. 779/2022: nenhum trata de atividade incluída depois da aprovação do PIT.
export const FORA_DO_PIT = {
  779: { texto: 'A IN 01/2022 não diz como o RAD trata atividade feita fora do PIT aprovado. Casos omissos são resolvidos pelas pró-reitorias. Confirme com a Direção de Ensino antes de lançar.', ref: IN('arts. 6º e 35', '4 e 15') },
  194: { texto: 'A IN 01/2018 não diz como o RAD trata atividade feita fora do PIT aprovado: ela só define o PIT como base do RAD e deixa os casos omissos para as pró-reitorias. Confirme com a Direção de Ensino.', ref: 'IN 01/2018, arts. 3º, §9º, 6º e 34, p. 3, 4 e 15' },
};

// max = horas por semana; null = a norma não fixa um número.
export const CATALOGO = [
  e('aulas', 'Aulas', null, ['Extrato Online de cada turma, depois de consolidada'], IN('art. 15, I', 8), 'Inclui PLE, projeto integrador e estágio com turma no SIGAA. A faixa depende do seu perfil.'),
  e('preparacao', 'Preparação de aulas e atendimento ao aluno', null, ['Diário de Classe de cada componente', 'Atendimentos anotados no diário, com alunos e metodologia'], IN('art. 15, II', 9), 'De 1 a 2h por semana devem ser de atendimento ao aluno (art. 15, §2º).'),
  e('reunioes', 'Reuniões, NDE, colegiado e conselho de classe', 2, ['Ata eletrônica do Módulo Ata', 'Declaração da coordenação ou da presidência do NDE ou colegiado (Apêndice A)'], IN('art. 15, III', 9), 'O limite de 2h está nos arts. 23 a 26 da Res. 779/2022.'),
  e('projeto-ensino', 'Projeto de ensino', null, ['Declaração ou certificado gerado pelo SIGAA'], IN('art. 15, IV', 9), 'A IN 01/2024 trabalha com 40 a 80h por semestre (2 a 4h por semana) ou 80 a 160h por ano. O projeto precisa estar cadastrado antes de começar.'),
  e('tcc', 'Orientação de TCC (técnico ou graduação)', 3, ['Declaração emitida no portal docente do SIGAA'], IN('art. 15, V e §4º', 10), '1h por TCC, até 3h por turma. A Res. 528/2021 limita a 4 TCCs por orientador no semestre.'),
  e('estagio', 'Supervisão de estágio', 2, ['Declaração emitida no portal docente do SIGAA'], IN('art. 15, §3º', 10), 'Até 5 alunos: 1h. De 6 a 10 alunos: 2h.'),
  e('banca-tcc', 'Banca de TCC de graduação', null, ['Declaração do módulo de graduação do SIGAA'], IN('art. 15, VI', 10), 'O Apêndice F também traz bancas, com limite: duas por 1h, quatro por 2h.'),
  e('formacao', 'Formação continuada ministrada a servidores', null, ['Declaração do proponente da capacitação'], IN('art. 15, VII', 10)),
  e('ead-material', 'EaD: elaboração de material didático', 2, ['Declaração do CTEAD (Apêndice B)'], IN('art. 9º, I', 6), '40h no semestre anterior à oferta.'),
  e('ead-projeto', 'EaD: projeto instrucional', 2, ['Plano da Disciplina EaD', 'Guia de Estudos EaD'], IN('art. 9º, II', 6), '40h no semestre anterior à oferta.'),
  e('ead-tutoria', 'EaD: tutoria', null, ['Declaração de Tutoria EaD, do portal docente'], IN('art. 9º, III', 7), 'Mesma carga horária da disciplina, a partir do 51º estudante.'),
  e('ead-outras', 'EaD: outras atividades de planejamento', null, ['Declaração da unidade onde a atividade foi feita (Apêndice C)'], IN('art. 9º, IV', 7), 'A chefia define a carga horária com base em plano de trabalho.'),

  p('proj-execucao', 'Elaboração e execução de projeto', 4, ['Cadastro no Lattes', DPESQ, 'Parecer do Comitê de Pesquisa do campus', 'Comprovante de submissão, se houver fomento externo'], 24),
  p('proj-coordenacao', 'Coordenação de projeto', 2, ['Currículo Lattes', DPESQ], 24),
  p('orient-alunos', 'Orientação de alunos em projetos', 4, [DPESQ + ' ou da PROPPG'], 24),
  p('orient-externo', 'Orientação de colaborador externo em projetos', 2, [DPESQ], 24),
  p('orient-intercambio', 'Orientação de intercambista em projetos', 1, [DPESQ], 24),
  p('colaborador', 'Pesquisador colaborador em projeto', 2, [DPESQ + ' ou da PROPPG'], 25),
  p('suporte', 'Suporte técnico-científico em projeto', 1, ['Declaração do coordenador do projeto'], 24),
  p('relatorio', 'Elaboração de relatório', 2, [DPESQ + ' ou da PROPPG', 'Relatório final entregue (modelo no Apêndice I)'], 24),
  p('captacao', 'Captação de parceiros financeiros', 1, ['Currículo Lattes', 'Declaração ou carta de anuência da empresa', 'Ata de reunião'], 24),
  p('org-evento', 'Organização de evento científico', 4, ['Declaração da comissão organizadora', 'Portaria de nomeação'], 24, 'O documento precisa trazer evento, papel, carga horária, data e assinatura (art. 29, §5º).'),
  p('part-evento', 'Participação em evento', 1, ['Certificado ou declaração da comissão organizadora'], 24),
  p('artigo-submissao', 'Elaboração e submissão de artigo', 8, ['Artigo e ficha de submissão', 'Declaração de submissão da revista'], 25),
  p('artigo-publicacao', 'Publicação de artigo', 2, ['Carta de aceite ou artigo publicado'], 25),
  p('capitulo', 'Publicação de capítulo de livro', 2, ['Capítulo com ficha catalográfica e ISBN', 'Carta de aceite'], 25),
  p('livro', 'Livro ou e-book em editora com ISBN', 4, ['Ficha catalográfica ou carta de aceite'], 25),
  p('livro-ifpa', 'Livro ou e-book na Editora do IFPA', 6, ['Ficha catalográfica ou carta de aceite'], 25),
  p('traducao', 'Tradução ou organização de livro', 4, ['Ficha catalográfica ou declaração da editora'], 25),
  p('resumos', 'Dois resumos publicados em anais', 1, ['Resumo publicado ou ficha catalográfica dos anais'], 25),
  p('parecerista', 'Parecerista em periódico', 2, ['Declaração do periódico'], 24),
  p('adhoc', 'Avaliador ad hoc de projetos, artigos e títulos', 2, ['Certificado do órgão que pediu a avaliação'], 24, 'Sem carga horária no documento, a Coordenação de Pesquisa define (art. 29, §6º).'),
  p('comite-editorial', 'Comitê editorial', 2, ['Declaração da presidência do comitê'], 24),
  p('comite-membro', 'Comitê científico, membro', 4, [DPESQ + ' ou da PROPPG'], 24),
  p('comite-presidente', 'Comitê científico, presidência', 10, [DPESQ + ' ou da PROPPG'], 24, 'Coordenação de comitê é registrada como gestão (Res. 779/2022, art. 13, parágrafo único).'),
  p('bancas', 'Participação em bancas', 2, ['Ata assinada ou declaração da coordenação do curso'], 25, 'Duas bancas: 1h. Quatro bancas: 2h.'),
  p('orient-pos', 'Orientação de monografia, dissertação ou tese', 2, ['Declaração da coordenação do curso'], 25),
  p('coorient-pos', 'Coorientação de monografia, dissertação ou tese', 1, ['Declaração da coordenação do curso'], 25),
  p('stricto-externo', 'Stricto sensu em outra instituição', 10, ['Declaração da coordenação do programa'], 24, 'A declaração traz programa, disciplina, carga horária e semestre (art. 29, §8º).'),
  p('patente', 'Submissão de patente', 8, INPI, 25),
  p('desenho', 'Desenho industrial', 4, INPI, 25),
  p('software', 'Registro de software', 2, INPI, 25),
  p('transferencia', 'Parceria para transferência de tecnologia', 2, ['Declaração da empresa ou do órgão parceiro'], 25),
  p('maker', 'Gestão de Polo de Inovação ou espaço Maker', 6, ['Declaração do Setor de Pesquisa do campus', 'Portaria de designação'], 25, 'O art. 13 da IN diz até 6h; o Apêndice F, até 8h. A plataforma usa 6h, o valor mais seguro. A Res. 779/2022 (art. 13) manda registrar a gestão desse ambiente como gestão.'),
  p('lider', 'Liderança de grupo de pesquisa', 2, ['Declaração emitida pelo SIGAA'], 25),
  p('produtividade', 'Bolsista de produtividade', 4, ['Declaração do CNPq'], 25, 'É a única atividade com bolsa que entra nas 40h (Res. 779/2022, art. 47).'),
  p('manutencao-lab', 'Manutenção de equipamentos de laboratório', 1, ['Declaração da coordenação do laboratório'], 25),

  x('ext-coordenacao', 'Coordenação de projeto de extensão', 8),
  x('ext-participacao', 'Participação em projeto de extensão', 5),
  x('ext-empreendedorismo', 'Empreendedorismo (empresa júnior, incubadora, parque)', 5),
  x('ext-consultoria', 'Consultoria, assessoria ou laudo técnico', 3),
  x('ext-servico', 'Prestação de serviço à comunidade', 3),
  x('ext-evento', 'Organização de evento extensionista', 3),
  x('ext-material', 'Material didático para extensão', 3),
  x('ext-egressos', 'Acompanhamento de egressos', 4),
  x('ext-omt', 'Observatório do Mundo do Trabalho', 4),
  x('ext-comite', 'Comitê ou unidade extensionista, membro', 4, 'Coordenação de unidade extensionista vai na aba Gestão, até 10h (art. 26).'),
  x('ext-grupo', 'Grupo com foco em extensão', 2),

  g('coord-extensionista', 'Coordenação de comitê ou unidade extensionista', 10, ['Portaria de designação'], IN('art. 26', 13)),
  g('comissao', 'Comissão, comitê ou banca de progressão', null, ['Portaria com carga horária e duração', 'Declaração da presidência ou do setor'], RES('arts. 19 e 28', 13), 'A portaria deve dizer a carga horária e a duração.'),
  g('funcao', 'Cargo ou função (CD, FG ou FCC)', null, ['Portaria de designação'], RES('art. 19, II', 9)),
  g('gestao-sem-fg', 'Gestão sem gratificação', null, ['Portaria com carga horária e duração'], RES('arts. 19 e 28', 13)),
  g('representacao', 'Representação institucional externa', null, ['Portaria ou ato de designação'], RES('art. 20', 9), 'Conselhos, fóruns, grupos externos e representação sindical.'),
  g('permanencia', 'Comissão de Permanência e Êxito', 6, ['Portaria de designação'], 'Res. 846/2022', 'Membro: 4h. Presidência: 6h.'),
  g('editais-ensino', 'Comissão de editais de ensino', 4, ['Portaria de designação'], 'IN 01/2024', 'Membro: 2h. Presidência: até 4h.'),
];
export const porId = Object.fromEntries(CATALOGO.map((c) => [c.id, c]));

export const CHECKLIST = {
  'Antes do PIT': [
    ['turmas', 'Turmas e carga horária do semestre conferidas no SIGAA'],
    ['projetos', 'Projetos de ensino, pesquisa e extensão cadastrados e aprovados'],
    ['portarias', 'Portarias vigentes, com carga horária e duração'],
    ['negativa', 'Declaração negativa de pendências da PROPPG ou da PROEX (IN 01/2022, art. 34)'],
    ['grupo', 'Vínculo com grupo de pesquisa do IFPA, se houver horas de pesquisa (IN 01/2022, art. 28)'],
    ['planejamento', 'Planejamento de pesquisa e extensão enviado ao setor do campus'],
    ['lattes', 'Lattes atualizado no semestre'],
  ],
  'Durante o semestre': [
    ['frequencia', 'Frequência lançada todo dia e materiais na Turma Virtual'],
    ['atendimentos', 'Atendimentos anotados no diário, com alunos e metodologia'],
    ['guardar', 'Comprovantes guardados assim que emitidos'],
  ],
  'Antes do RAD': [
    ['consolidar', 'Turmas consolidadas'],
    ['extratos', 'Extrato Online e Diário de Classe de cada turma'],
    ['conferir', 'Nome, SIAPE, período e carga horária conferidos em cada documento'],
    ['justificar', 'Justificativa escrita para o que foi planejado e não foi feito'],
  ],
};

export const DUVIDAS = [
  ['Como transformo horas do certificado em horas por semana?', 'Divida por 20. O SIGAA considera 20 semanas por semestre: um certificado de 40h vale 2h por semana.', IN('art. 4º', 3)],
  ['Quantas aulas preciso ter?', 'No regime de 40h, com ou sem dedicação exclusiva, de 14 a 16h por semana. No de 20h, de 10 a 12h. Os outros grupos da tabela aceitam menos, se a atividade que justifica o grupo estiver registrada e comprovada.', RES('art. 23 e Anexo I', 10)],
  ['Quanto lanço de preparação e de reuniões?', 'As duas juntas devem ser iguais às horas de aula. Com 14h de aula, por exemplo, são 12h de preparação e 2h de reuniões.', IN('art. 15, §1º', 10)],
  ['Não atingi o mínimo de aulas. E agora?', 'A coordenação devolve o PIT para replanejar com você. As saídas são curso FIC, componente isolado ou projeto de ensino com aulas (horário fixo, no mínimo 20h no semestre, com diário). Se nada disso for possível, peça à Direção de Ensino a declaração de que não há aulas.', RES('art. 32', 13)],
  ['O SIGAA aceita hora quebrada?', 'Não. Cada item é uma lista de horas inteiras. As aulas são calculadas pelo sistema, que arredonda para cima. Nos demais itens, escolha a hora inteira que o comprovante sustenta.', 'Formulário do PIT no SIGAA, visto em 31/12/2026'],
  ['Atividade com bolsa conta nas 40 horas?', 'Não. Atividade paga fica fora da jornada. A exceção é a bolsa de produtividade do CNPq.', RES('art. 47', 15)],
  ['O que comprova as aulas?', 'O Extrato Online do SIGAA, emitido depois de consolidar a turma.', IN('art. 15, I', 8)],
  ['O que comprova a preparação de aulas?', 'O Diário de Classe de cada componente. O atendimento ao aluno é anotado no próprio diário, com os alunos e a metodologia.', IN('art. 15, II', 9)],
  ['O que comprova as reuniões?', 'A ata eletrônica do Módulo Ata ou a declaração do presidente do NDE, do colegiado ou da coordenação.', IN('art. 15, III e Apêndice A', 9)],
  ['Quem assina a declaração de extensão?', 'A Coordenação de Extensão do campus, no modelo do Apêndice E. Vale para todas as atividades do quadro de extensão.', IN('Apêndices D e E', 22)],
  ['Preciso de grupo de pesquisa?', 'Sim. Para lançar horas de pesquisa ou inovação, você precisa estar vinculado a um grupo de pesquisa do IFPA.', IN('art. 28', 14)],
  ['Meu certificado não traz carga horária. Posso usar?', 'Para parecer, avaliação e comitê editorial, a Coordenação de Pesquisa do campus define a carga, dentro do limite. Nos demais casos, peça um documento corrigido.', IN('art. 29, §6º', 14)],
  ['Qual o prazo do PIT?', 'O calendário do campus define o período, que nunca é menor que 10 dias. O PIT deve estar homologado até 30 dias depois do início do semestre.', IN('arts. 2º e 3º', 2)],
  ['Qual o prazo do RAD?', 'O RAD deve estar homologado até 30 dias depois do início do semestre seguinte.', IN('art. 8º, §3º', 5)],
  ['Perdi o prazo. O que acontece?', 'Você é notificado e tem 5 dias para justificar por processo. Com a justificativa aceita, o prazo reabre por até 48 horas. Sem ela, há desconto das horas de apoio ao ensino de 30 dias, e o preenchimento continua obrigatório.', IN('arts. 3º e 8º', 3)],
  ['Quando posso preencher o RAD?', 'Depois que o PIT for aprovado e homologado. Antes disso, o SIGAA mostra um aviso e não abre o formulário do RAD.', IN('art. 6º, §1º', 4)],
  ['O RAD precisa ser igual ao PIT?', 'As normas não exigem as mesmas horas. O PIT é um instrumento de planejamento e o RAD relata o que foi executado, com comprovantes. A IN diz que cabe ao docente executar o que planejou, então vale justificar o que ficou de fora. Ela não trata de atividade feita fora do PIT: confirme com a Direção de Ensino.', `${RES('arts. 34 e 37', 14)}. ${IN('arts. 5º a 7º', '4 e 5')}`],
  ['Estou afastado. Preciso preencher?', 'Sim. No afastamento por todo o semestre, preencha o PIT informando a condição e a portaria ou o processo. Se o afastamento começou no meio, o RAD cobre o período trabalhado.', IN('art. 2º, §5º e art. 6º, §3º', 2)],
  ['Posso lançar aula em stricto sensu de outra instituição?', 'Sim, com documento assinado pela coordenação do programa, informando a disciplina, a carga horária e o semestre.', IN('art. 32', 15)],
  ['Projeto de extensão dentro da disciplina é ensino ou extensão?', 'Se faz parte da carga de uma disciplina obrigatória, é ensino. Se é um componente específico de extensão, é extensão.', IN('art. 11', 7)],
  ['Cancelei uma aula. Como registro?', 'Não apague a aula original do plano de disciplina: indique a nova data. A turma deve ser avisada com antecedência.', IN('art. 17', 11)],
  ['Faltei. Qual o prazo para justificar?', 'Atestado de saúde: até 5 dias úteis. Outros motivos: até 3 dias úteis, com plano de compensação até o mês seguinte.', RES('arts. 41 e 42', 14)],
  ['A atividade parou antes do fim. O que faço?', 'Comunique o setor por escrito, com justificativa e relatório parcial. A carga horária pode ser ajustada.', IN('arts. 25 e 30', 13)],
  ['Quais normas valem para os semestres até 2022?', 'A Res. 779/2022 e a IN 01/2022 passaram a valer no ano letivo de 2023. Antes disso, valiam a Res. 194/2018 e a IN 01/2018. A plataforma não aplica os limites novos a esses semestres.', RES('art. 55', 16)],
];

// Itens do formulário do SIGAA: os incisos da resolução que vale no semestre, na ordem dela.
// Item em lista [texto, referência] é de outro artigo.
export const INCISOS = {
  779: {
    ensino: ['Art. 8º', [
      'Aulas em disciplinas de cursos dos diversos níveis e modalidades da educação profissional, científica e tecnológica, presenciais ou a distância, ou em período letivo especial (PLE), regularmente ofertados pela instituição com efetiva participação de alunos matriculados, incluindo o atendimento domiciliar ao aluno, conforme previsto em Legislação, atendimento educacional especializado no NAPNE',
      'Atividade de preparação, manutenção e apoio ao ensino (planejamento, preparação de aula e/ou confecção de material didático, preparação e correção de avaliações, lançamento de frequências, notas e/ou conceitos dos alunos no sistema de registro acadêmico adotado pela instituição), atendimento e acompanhamento ao aluno',
      'Participação em reuniões de gestão, didático, pedagógicos, de formação do servidor, de compartilhamento de informações de interesse do IFPA ou do campus em que estiver lotado, colegiado, coordenação e núcleo docente estruturante (NDE)',
      'Participação em programas e projetos de ensino do IFPA em cursos de graduação e pós-graduação',
      'Orientação de alunos, incluindo atividades de orientação de projetos finais e estágios de cursos técnicos, de graduação e de pós-graduação, bem como orientação profissional nas dependências de empresas que promovam o regime dual de curso, em parceria com a instituição de ensino',
      'Participação em bancas avaliativas de qualificação, de Trabalho de Conclusão de Curso (TCC), Monografia, Dissertação e/ou Tese',
      'Aulas em cursos/atividades de formação continuada',
      'Atividades de mediação pedagógica de componentes curriculares à distância']],
    pesquisa: ['Art. 13', [
      'Elaboração e execução de projeto interno e/ou externo', 'Coordenação de projeto interno e/ou externo', 'Orientação de alunos em projetos interno e/ou externo', 'Suporte técnico-científico em projeto',
      'Participação como avaliador ad hoc de projetos', 'Participação como parecerista em periódicos e/ou artigos científicos', 'Elaboração e submissão de artigo científico em periódico indexado',
      'Publicação de livros e capítulos de livros acadêmicos, didáticos e literários pela Editora do IFPA e outras com ISBN', 'Organização e/ou participação de eventos científicos', 'Participação em comitês científicos e de ética científica',
      'Captação de parceiros financeiros em projetos interno e/ou externo', 'Participação como colaborador ou membro efetivo em pós-graduação stricto sensu de outras instituições', 'Desenvolvimento de Tecnologias Inovadoras',
      'Captação de parcerias para transferência de tecnologia', 'Elaboração e submissão de registro de propriedade intelectual', 'Gestão de ambientes de Inovação (Polo ou Maker)', 'Elaboração de relatório final e parcial']],
    extensao: ['Art. 16', [
      'Coordenação de projetos de Extensão interno e/ou externo', 'Participação de projetos de Extensão interno e/ou externo', 'Realização de consultoria, assessoria ou laudo técnico com agregado tecnológico para o mundo produtivo',
      'Participação em atividade de empreendedorismo (empresas juniores, incubadoras de empreendimentos solidários, incubadoras tecnológicas, parques e polos tecnológicos)', 'Prestação de serviços à comunidade interna e externa em caráter eventual',
      'Organização de evento extensionista', 'Produção e publicação de material didático para atividades extensionistas', 'Participação em ações relacionadas ao acompanhamento de egressos', 'Participação em Observatório do Mundo do Trabalho (OMT)',
      'Participação em comitê e/ou unidade extensionista', 'Participação em grupos de trabalho com foco em atividades de Extensão']],
    gestao: ['Art. 19', [
      'Participação em comissões, comitês e bancas de progressão', 'Participação em funções designadas para Cargo de Direção (CD), Função Gratificada (FG) ou Função de Coordenação de Curso (FCC)', 'Participação em atividades de gestão não gratificadas',
      ['Representação institucional em grupos de trabalho, conselhos e fóruns externos, representação sindical e órgãos de classe', 'Art. 20']]],
  },
  194: {
    ensino: ['Art. 13', [
      'Aulas em disciplinas de cursos dos diversos níveis e modalidades da educação profissional, científica e tecnológica, presenciais ou a distância, ou em período letivo especial (PLE), regularmente ofertados pela instituição com efetiva participação de alunos matriculados, incluindo o atendimento domiciliar ao aluno, conforme previsto em Legislação, atendimento educacional especializado no NAPNE e todas as unidades curriculares presentes nos Planos Pedagógicos dos Cursos',
      'Atividade de preparação, manutenção e apoio ao ensino (planejamento, preparação de aula e/ou confecção de material didático, preparação e correção de avaliações, lançamento de frequências, notas e/ou conceitos dos alunos no sistema de registro acadêmico adotado pela instituição)',
      'Elaboração e participação em programas e projetos de Ensino', 'Orientação de alunos, incluindo atividades de orientação de projetos finais de cursos técnicos, de graduação e de pós-graduação, bem como orientação profissional nas dependências de empresas que promovam o regime dual de curso em parceria com a instituição de ensino',
      'Participação em reuniões gestão, didático, pedagógicos, de formação do servidor, de compartilhamento de informações de interesse da instituição IFPA ou do campus do IFPA em que estiver lotado, colegiado, coordenação e núcleo docente estruturante (NDE)',
      'Atendimento intraescolar ao aluno (atendimento de acompanhamento e avaliação de alunos)', 'Atividades de mediação pedagógica de componentes curriculares à distância']],
    pesquisa: ['Art. 15', [
      'Elaboração e execução de projeto interno e externo', 'Captação de parceiros financeiros em projetos interno e externo', 'Elaboração e submissão de artigo científico', 'Organização de eventos', 'Participação em eventos', 'Coordenação de projeto interno e externo',
      'Suporte técnico-científico em projeto', 'Orientação de colaborador externo, brasileiro ou estrangeiro, em projetos', 'Orientação de alunos em projetos interno e externo', 'Orientação de intercambista brasileiro ou estrangeiro em projetos interno e externo',
      'Elaboração de relatório', 'Participação em comitê e associação científica', 'Participação em comitê e associação editorial', 'Participação como parecerista em periódicos',
      'Participação como avaliador ad hoc de projetos, artigos, currículos, validação de títulos em nível de mestrado e doutorado, dentre outras ações inerentes às atividades de pesquisa, pós-graduação e inovação', 'Participação como colaborador ou membro efetivo em pós-graduação stricto sensu de outras instituições']],
    extensao: ['Art. 18', [
      'Coordenação de projetos de extensão interno e/ou externo', 'Participação de projetos de extensão interno e/ou externo', 'Realização de consultoria, assessoria ou laudo técnico com agregado tecnológico para o mundo produtivo',
      'Participação em atividade de empreendedorismo (empresas juniores, incubadoras de empreendimentos solidários, incubadoras tecnológicas, parques e polos tecnológicos)', 'Prestação de serviços à comunidade interna e externa em caráter eventual',
      'Organização de evento extensionista', 'Produção e publicação de material didático para atividades extensionistas', 'Participação em ações relacionadas ao acompanhamento de egressos', 'Participação em Observatório do Mundo do Trabalho',
      'Participação em comitê e/ou sociedade extensionista', 'Participação em grupos com foco em atividades de extensão']],
    gestao: ['Art. 21', [
      'Participação em comissões', 'Participação em funções não gratificadas', 'Participação em funções designadas para Cargo de Direção (CD), Função Gratificada (FG) ou Função de Coordenação de Curso (FCC)',
      ['Representação institucional em grupos de trabalho externos e semelhantes', 'Art. 22']]],
  },
};
const EXT_ITENS = { 'ext-coordenacao': 1, 'ext-participacao': 2, 'ext-consultoria': 3, 'ext-empreendedorismo': 4, 'ext-servico': 5, 'ext-evento': 6, 'ext-material': 7, 'ext-egressos': 8, 'ext-omt': 9, 'ext-comite': 10, 'ext-grupo': 11 };
// Tipo do catálogo -> número do inciso no eixo do tipo. Sem número: a resolução não tem inciso próprio.
export const ITEM_DO_TIPO = {
  779: { aulas: 1, preparacao: 2, reunioes: 3, 'projeto-ensino': 4, tcc: 5, estagio: 5, 'banca-tcc': 6, formacao: 7, 'ead-material': 8, 'ead-projeto': 8, 'ead-tutoria': 8, 'ead-outras': 8,
    'proj-execucao': 1, colaborador: 1, 'proj-coordenacao': 2, 'orient-alunos': 3, 'orient-externo': 3, 'orient-intercambio': 3, suporte: 4, adhoc: 5, parecerista: 6, 'artigo-submissao': 7, 'artigo-publicacao': 7, capitulo: 8, livro: 8, 'livro-ifpa': 8, traducao: 8, 'org-evento': 9, 'part-evento': 9, 'comite-membro': 10, 'comite-presidente': 10, captacao: 11, 'stricto-externo': 12, transferencia: 14, patente: 15, desenho: 15, software: 15, maker: 16, relatorio: 17,
    ...EXT_ITENS, comissao: 1, permanencia: 1, 'editais-ensino': 1, funcao: 2, 'gestao-sem-fg': 3, 'coord-extensionista': 3, representacao: 4 },
  194: { aulas: 1, preparacao: 2, 'projeto-ensino': 3, tcc: 4, estagio: 4, reunioes: 5, 'ead-material': 7, 'ead-projeto': 7, 'ead-tutoria': 7, 'ead-outras': 7,
    'proj-execucao': 1, colaborador: 1, captacao: 2, 'artigo-submissao': 3, 'artigo-publicacao': 3, 'org-evento': 4, 'part-evento': 5, 'proj-coordenacao': 6, suporte: 7, 'orient-externo': 8, 'orient-alunos': 9, 'orient-intercambio': 10, relatorio: 11, 'comite-membro': 12, 'comite-presidente': 12, 'comite-editorial': 13, parecerista: 14, adhoc: 15, 'stricto-externo': 16,
    ...EXT_ITENS, comissao: 1, permanencia: 1, 'editais-ensino': 1, 'gestao-sem-fg': 2, 'coord-extensionista': 2, funcao: 3, representacao: 4 },
};
