// Desenho da semana: uma peça por hora. Contorno = planejada. Peça decorada = comprovada.
import { EIXOS } from './regras.js';
import { pecas, totais, fmt } from './calculo.js';

// Motivos geométricos inspirados na cerâmica marajoara, um por eixo.
const MOTIVO = {
  ensino: 'M4 20V4h16v16H8V8h8v8h-4',
  pesquisa: 'M12 3l9 9-9 9-9-9zM12 8.5l3.5 3.5-3.5 3.5L8.5 12z',
  extensao: 'M3 14h5V9h5V4h5M6 21h5v-5h5v-5h5',
  gestao: 'M12 3v18M3 12h18M6 9V6h3M15 6h3v3M18 15v3h-3M9 18H6v-3',
};
const esc = (t) => String(t).replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);

export function ladrilhos(s, { cols = 8, regime = 40, animar = false, mini = false } = {}) {
  const ps = pecas(s, regime); const p = 26; const extra = Math.max(0, ps.length - regime);
  const linhasBase = Math.ceil(regime / cols); const linhas = linhasBase + Math.ceil(extra / cols); const vao = extra ? 12 : 0;
  let o = '';
  ps.forEach((fr, i) => {
    const alem = i >= regime; const k = alem ? i - regime : i; const lin = Math.floor(k / cols) + (alem ? linhasBase : 0);
    const X = (k % cols) * p + 1; const Y = lin * p + 1 + (alem ? vao : 0);
    o += `<g class="peca${alem ? ' alem' : ''}" transform="translate(${X} ${Y})"${animar ? ` style="--i:${i}"` : ''}><rect class="vaga" width="24" height="24" rx="2.5"/>`;
    for (const f of fr) {
      const larg = Math.max(0.8, f.parte * 24); const cheia = f.parte > 0.6;
      o += `<g class="${f.eixo}${f.pronta ? ' pronta' : ''}${f.certa ? '' : ' incerta'}"${mini ? '' : ` data-ir="${esc(f.id)}"`} transform="translate(${f.ini * 24} 0)"><rect class="fundo" width="${larg}" height="24" rx="${Math.min(2.5, larg / 2)}"/>`;
      if (cheia) o += `<path d="${MOTIVO[f.eixo]}" transform="translate(${larg / 2 - 12 * Math.min(1, f.parte)} ${12 - 12 * Math.min(1, f.parte)}) scale(${Math.min(1, f.parte)})"/>`;
      if (!mini) o += `<title>${esc(f.titulo)}</title>`;
      o += '</g>';
    }
    o += '</g>';
  });
  const t = totais(s);
  const fala = `${fmt(t.planejado)} de ${regime} horas planejadas, ${fmt(t.comprovado)} comprovadas. ${Object.entries(EIXOS).map(([x, e]) => `${e.nome}: ${fmt(t.porEixo[x])}h`).join('; ')}.`;
  return `<svg class="ladrilhos${animar ? ' animar' : ''}${mini ? ' mini' : ''}" viewBox="0 0 ${cols * p} ${linhas * p + vao}" role="img" aria-label="${esc(fala)}">${o}</svg>`;
}
export const motivo = (eixo) => `<svg class="motivo ${eixo}" viewBox="0 0 24 24" aria-hidden="true"><rect class="fundo" width="24" height="24" rx="2.5"/><path d="${MOTIVO[eixo]}"/></svg>`;
