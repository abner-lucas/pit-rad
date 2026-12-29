// Regras do PIT/RAD transcritas das normas. Para corrigir um limite, mude só este arquivo.
// Páginas = páginas do PDF da pasta de normas da Direção de Ensino.
const IN = (item, pagina) => `IN 01/2022, ${item}, p. ${pagina}`;
const RES = (item, pagina) => `Res. 779/2022, ${item}, p. ${pagina}`;

export const SEMANAS = 20; // IN 01/2022, art. 4º

export const EIXOS = {
  ensino: { nome: 'Ensino', pasta: '1 - Ensino' },
  pesquisa: { nome: 'Pesquisa', pasta: '2 - Pesquisa' },
  extensao: { nome: 'Extensão', pasta: '3 - Extensão' },
  gestao: { nome: 'Gestão', pasta: '4 - Gestão' },
};
export const PASTA_AFASTAMENTO = '0 - Afastamento';

// Anexo I da Res. 779/2022 (tabela final) e arts. 21 a 27.
export const PERFIS = {
  geral: {
    nome: 'Geral', regime: 40, aulas: [14, 16], preparacao: [12, 14], reunioes: 2, restante: [8, 12],
    quando: 'TCC, estágio, projeto de ensino, pesquisa básica, gestão e até 2 ações de extensão sem coordenar.',
    ref: RES('art. 23', 10),
  },
  ampliado: {
    nome: 'Extensão coordenada ou pesquisa com orientação', regime: 40, aulas: [10, 12], preparacao: [8, 10], reunioes: 2, restante: [16, 20],
    quando: 'Até 2 ações de extensão, ou só 1 se você coordena. Ou pesquisa com orientação de alunos em projeto, captação de parceiros ou stricto sensu em outra instituição.',
    ref: RES('art. 23, §1º', 11),
  },
  inovacao: {
    nome: 'Extensão intensa ou pesquisa aplicada', regime: 40, aulas: [8, 10], preparacao: [6, 8], reunioes: 2, restante: [20, 24],
    quando: '3 ou mais ações de extensão, coordenando ao menos uma, ou pesquisa aplicada e inovação em parceria (inclui gestão de Polo ou Maker).',
    ref: RES('art. 23, §2º', 11),
  },
  stricto: {
    nome: 'Stricto sensu no IFPA', regime: 40, aulas: [10, 12], preparacao: [8, 10], reunioes: 2, restante: [16, 20],
    quando: 'Participa de programa de pós-graduação stricto sensu do IFPA reconhecido pela CAPES.',
    ref: RES('art. 24', 11),
  },
  coordenacao: {
    nome: 'Coordenação de curso ou gestão acadêmica', regime: 40, aulas: [8, 10], preparacao: [6, 8], reunioes: 2, restante: [20, 24],
    quando: 'Coordena curso ou exerce gestão acadêmica ou administrativa, com ou sem função gratificada. O texto do art. 25 aceita preparação de até 10h; a tabela do anexo, até 8h.',
    ref: RES('art. 25', 12),
  },
  cd34: {
    nome: 'Cargo de direção CD3 ou CD4', regime: 40, aulas: [4, 6], preparacao: [2, 4], reunioes: 2, restante: [28, 32],
    quando: 'Ocupa cargo de direção CD3 ou CD4.', ref: RES('art. 26', 12),
  },
  cd12: {
    nome: 'Reitoria ou direção-geral', regime: 40, aulas: [0, 40], preparacao: [0, 40], reunioes: 40, restante: [0, 40],
    quando: 'Pode dedicar as 40h à gestão. Aula, pesquisa e extensão são opcionais.', ref: RES('art. 27', 13),
  },
  parcial: {
    nome: 'Tempo parcial, 20 horas', regime: 20, aulas: [10, 12], preparacao: [8, 10], reunioes: null, restante: [0, 0],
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
  ['Quantas aulas preciso ter?', 'No perfil geral, de 14 a 16h por semana. Outros perfis aceitam menos, se a atividade que justifica o perfil estiver registrada e comprovada.', RES('art. 23 e Anexo I', 10)],
  ['Quanto lanço de preparação e de reuniões?', 'As duas juntas devem ser iguais às horas de aula. Com 14h de aula, por exemplo, são 12h de preparação e 2h de reuniões.', IN('art. 15, §1º', 10)],
  ['Não atingi o mínimo de aulas. E agora?', 'A coordenação devolve o PIT para replanejar com você. As saídas são curso FIC, componente isolado ou projeto de ensino com aulas (horário fixo, no mínimo 20h no semestre, com diário). Se nada disso for possível, peça à Direção de Ensino a declaração de que não há aulas.', RES('art. 32', 13)],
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
  ['O RAD não aparece no SIGAA. Por quê?', 'O formulário só abre para quem tem o PIT aprovado.', IN('art. 6º, §1º', 4)],
  ['Estou afastado. Preciso preencher?', 'Sim. No afastamento por todo o semestre, preencha o PIT informando a condição e a portaria ou o processo. Se o afastamento começou no meio, o RAD cobre o período trabalhado.', IN('art. 2º, §5º e art. 6º, §3º', 2)],
  ['Posso lançar aula em stricto sensu de outra instituição?', 'Sim, com documento assinado pela coordenação do programa, informando a disciplina, a carga horária e o semestre.', IN('art. 32', 15)],
  ['Projeto de extensão dentro da disciplina é ensino ou extensão?', 'Se faz parte da carga de uma disciplina obrigatória, é ensino. Se é um componente específico de extensão, é extensão.', IN('art. 11', 7)],
  ['Cancelei uma aula. Como registro?', 'Não apague a aula original do plano de disciplina: indique a nova data. A turma deve ser avisada com antecedência.', IN('art. 17', 11)],
  ['Faltei. Qual o prazo para justificar?', 'Atestado de saúde: até 5 dias úteis. Outros motivos: até 3 dias úteis, com plano de compensação até o mês seguinte.', RES('arts. 41 e 42', 14)],
  ['A atividade parou antes do fim. O que faço?', 'Comunique o setor por escrito, com justificativa e relatório parcial. A carga horária pode ser ajustada.', IN('arts. 25 e 30', 13)],
  ['Quais normas valem para os semestres até 2022?', 'A Res. 779/2022 e a IN 01/2022 passaram a valer no ano letivo de 2023. Antes disso, valiam a Res. 194/2018 e a IN 01/2018. A plataforma não aplica os limites novos a esses semestres.', RES('art. 55', 16)],
];
