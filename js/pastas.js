// Ligação com a pasta "PIT RAD": no Google Drive e/ou no computador. As duas têm os mesmos métodos.
import { EIXOS, PASTA_AFASTAMENTO } from './regras.js';
import { ID_SEMESTRE } from './calculo.js';
import { podeGravar } from './documentos.js';

export const ARQ_DADOS = 'pit-rad-dados.json';
export const NOME_RAIZ = 'PIT RAD';
const IGNORAR = /^não anexar$/i;
const visivel = (nome) => !nome.startsWith('.') && !/\.md$/i.test(nome) && !/^(desktop\.ini|thumbs\.db)$/i.test(nome);
export const pastasDe = (situacao) => (situacao === 'afastamento' ? [PASTA_AFASTAMENTO] : Object.values(EIXOS).map((e) => e.pasta));

// "certificado.pdf" vira "certificado (2).pdf" se já existir. Nada é sobrescrito.
export function nomeLivre(nome, existentes) {
  const usados = new Set(existentes.map((n) => n.normalize('NFC').toLowerCase()));
  const limpo = nome.normalize('NFC').replace(/[\\/:*?"<>|]/g, '-').trim() || 'arquivo';
  const ponto = limpo.lastIndexOf('.'); const base = ponto > 0 ? limpo.slice(0, ponto) : limpo; const ext = ponto > 0 ? limpo.slice(ponto) : '';
  let n = limpo; for (let i = 2; usados.has(n.toLowerCase()); i++) n = `${base} (${i})${ext}`;
  return n;
}

/* ---------- Google Drive ---------- */
const API = 'https://www.googleapis.com/drive/v3/files';
const ENVIO = 'https://www.googleapis.com/upload/drive/v3/files';
const TIPO_PASTA = 'application/vnd.google-apps.folder';
const aspas = (t) => t.replace(/\\/g, '\\\\').replace(/'/g, "\\'");

let gsi; let trocarConta = false;
function carregarGoogle() {
  gsi ??= new Promise((ok, erro) => {
    const s = document.createElement('script'); s.src = 'https://accounts.google.com/gsi/client'; s.onload = ok;
    s.onerror = () => { gsi = null; erro(new Error('Não consegui carregar o login do Google. Verifique a internet.')); };
    document.head.append(s);
  });
  return gsi;
}

export function criarDrive({ clientId, raizId }) {
  let token = null; let vence = 0; let raiz = raizId || null; const ids = new Map(); // caminho da pasta -> id

  async function entrar() {
    if (token && Date.now() < vence) return;
    await carregarGoogle();
    await new Promise((ok, erro) => {
      google.accounts.oauth2.initTokenClient({
        client_id: clientId, scope: 'https://www.googleapis.com/auth/drive',
        callback: (r) => {
          if (r.error) return erro(new Error('O Google não liberou o acesso ao Drive.'));
          if (!google.accounts.oauth2.hasGrantedAllScopes(r, 'https://www.googleapis.com/auth/drive')) return erro(new Error('Marque a permissão do Drive na tela do Google.'));
          token = r.access_token; vence = Date.now() + (Number(r.expires_in) - 60) * 1000; ok();
        },
        error_callback: (e) => erro(new Error(e.type === 'popup_failed_to_open' ? 'O navegador bloqueou a janela do Google. Libere os pop-ups deste site.' : 'O login do Google foi fechado antes de terminar.')),
      }).requestAccessToken({ prompt: trocarConta ? 'select_account' : '' });
    });
  }
  async function pedir(url, op = {}) {
    // Sem token não abrimos janela sozinhos: o navegador bloquearia fora de um clique.
    if (!token || Date.now() >= vence) { const e = new Error('A sessão do Drive terminou. Conecte de novo.'); e.sessao = true; throw e; }
    const r = await fetch(url, { ...op, headers: { ...op.headers, Authorization: `Bearer ${token}` } });
    if (r.status === 401) { token = null; const e = new Error('A sessão do Drive terminou. Conecte de novo.'); e.sessao = true; throw e; }
    if (!r.ok) throw Object.assign(new Error(r.status === 403 ? 'O Drive recusou a ação. Confira a conta usada e se a API do Drive está ativada.' : `O Drive respondeu com erro ${r.status}.`), { status: r.status });
    return r;
  }
  async function filhos(id) {
    const tudo = []; let pagina = '';
    do {
      const q = new URLSearchParams({ q: `'${aspas(id)}' in parents and trashed=false`, fields: 'nextPageToken,files(id,name,mimeType,webViewLink,size)', pageSize: '1000', orderBy: 'name' });
      if (pagina) q.set('pageToken', pagina);
      const j = await (await pedir(`${API}?${q}`)).json(); tudo.push(...j.files); pagina = j.nextPageToken;
    } while (pagina);
    return tudo;
  }
  async function criarPasta(nome, pai) {
    const r = await pedir(`${API}?fields=id`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ name: nome, mimeType: TIPO_PASTA, ...(pai && { parents: [pai] }) }) });
    return (await r.json()).id;
  }
  async function idDaPasta(caminho, criar = false) {
    if (ids.has(caminho)) return ids.get(caminho);
    let id = raiz; let atual = '';
    for (const parte of caminho.split('/')) {
      atual = atual ? `${atual}/${parte}` : parte;
      if (!ids.has(atual)) {
        const f = (await filhos(id)).find((i) => i.mimeType === TIPO_PASTA && i.name.normalize('NFC') === parte);
        if (f) ids.set(atual, f.id); else if (criar) ids.set(atual, await criarPasta(parte, id)); else return null;
      }
      id = ids.get(atual);
    }
    return id;
  }
  async function enviarCorpo(meta, corpo, id) {
    const ini = await pedir(`${ENVIO}${id ? `/${id}` : ''}?uploadType=resumable&fields=id,webViewLink`, { method: id ? 'PATCH' : 'POST', headers: { 'Content-Type': 'application/json; charset=UTF-8', 'X-Upload-Content-Type': corpo.type || 'application/octet-stream' }, body: JSON.stringify(meta) });
    return (await pedir(ini.headers.get('Location'), { method: 'PUT', body: corpo })).json();
  }
  const arqDados = async () => (await filhos(raiz)).find((f) => f.name === ARQ_DADOS);

  return {
    tipo: 'drive', nome: 'Google Drive',
    get raizId() { return raiz; },
    get ativo() { return !!token && Date.now() < vence; },
    async conectar() {
      await entrar();
      // Pasta conhecida e inacessível quase sempre é conta errada: avisar, nunca criar outra.
      if (raiz) {
        const f = await pedir(`${API}/${raiz}?fields=id,trashed`).then((r) => r.json()).catch((e) => { if (e.status === 404) return null; throw e; });
        trocarConta = !f; if (!f) throw new Error('Esta conta do Google não tem acesso à sua pasta PIT RAD. Conecte de novo e escolha a conta do IFPA.');
        if (f.trashed) throw new Error('A pasta PIT RAD está na lixeira do Drive. Restaure a pasta e conecte de novo.');
      }
      if (!raiz) {
        const q = new URLSearchParams({ q: `name='${NOME_RAIZ}' and mimeType='${TIPO_PASTA}' and 'me' in owners and trashed=false`, fields: 'files(id)' });
        const achadas = (await (await pedir(`${API}?${q}`)).json()).files;
        for (const f of achadas) if ((await filhos(f.id)).some((i) => ID_SEMESTRE.test(i.name) || i.name === ARQ_DADOS)) { raiz = f.id; break; }
        raiz ??= achadas[0]?.id; if (!raiz) { raiz = await criarPasta(NOME_RAIZ); this.criou = true; }
      }
      ids.clear();
    },
    async semestres() { return (await filhos(raiz)).filter((f) => f.mimeType === TIPO_PASTA && ID_SEMESTRE.test(f.name)).map((f) => { ids.set(f.name, f.id); return f.name; }).sort(); },
    async garantir(sem, situacao) { for (const p of pastasDe(situacao)) await idDaPasta(`${sem}/${p}`, true); },
    async listar(sem) {
      const saida = []; const base = await idDaPasta(sem); if (!base) return saida;
      const andar = async (id, pref) => {
        const itens = await filhos(id);
        for (const f of itens) {
          if (f.mimeType === TIPO_PASTA) { if (!IGNORAR.test(f.name)) await andar(f.id, `${pref}${f.name.normalize('NFC')}/`); } else if (visivel(f.name)) saida.push({ caminho: (pref + f.name).normalize('NFC'), link: f.webViewLink, id: f.id });
        }
      };
      await andar(base, ''); return saida;
    },
    async enviar(sem, pasta, arquivo, nome = arquivo.name) {
      const pai = await idDaPasta(`${sem}/${pasta}`, true);
      const livre = nomeLivre(nome, (await filhos(pai)).map((f) => f.name));
      const r = await enviarCorpo({ name: livre, parents: [pai] }, arquivo);
      return { caminho: `${pasta}/${livre}`, link: r.webViewLink, id: r.id };
    },
    async baixar(sem, item) { return (await pedir(`${API}/${item.id}?alt=media`)).blob(); },
    linkSemestre(sem) { return ids.has(sem) ? `https://drive.google.com/drive/folders/${ids.get(sem)}` : null; },
    async lerDados() { const f = await arqDados(); return f ? (await pedir(`${API}/${f.id}?alt=media`)).text() : null; },
    async gravarDados(texto) { const f = await arqDados(); await enviarCorpo(f ? {} : { name: ARQ_DADOS, parents: [raiz] }, new Blob([texto], { type: 'application/json' }), f?.id); },
    async gravarDocumento(sem, nome, texto) {
      const pai = await idDaPasta(sem, true); const f = (await filhos(pai)).find((i) => i.name.normalize('NFC') === nome);
      if (podeGravar(f ? await (await pedir(`${API}/${f.id}?alt=media`)).text() : null, texto)) await enviarCorpo(f ? {} : { name: nome, parents: [pai] }, new Blob([texto], { type: 'text/markdown' }), f?.id);
    },
    sair() { if (token) google.accounts.oauth2.revoke(token); token = null; },
  };
}

/* ---------- Pasta do computador (Chrome e Edge) ---------- */
const BANCO = 'pit-rad';
function banco(modo, f) {
  return new Promise((ok, erro) => {
    const a = indexedDB.open(BANCO, 1); a.onupgradeneeded = () => a.result.createObjectStore('pastas'); a.onerror = () => erro(a.error);
    a.onsuccess = () => { const t = a.result.transaction('pastas', modo); const p = f(t.objectStore('pastas')); t.oncomplete = () => { a.result.close(); ok(p.result); }; t.onerror = () => erro(t.error); };
  });
}
export const temPastaLocal = () => 'showDirectoryPicker' in window;
export const pastaGuardada = () => banco('readonly', (s) => s.get('raiz')).catch(() => null);
export const esquecerPasta = () => banco('readwrite', (s) => s.delete('raiz'));

export function criarLocal(raiz) {
  const opc = { mode: 'readwrite' }; let ligada = false;
  const abrir = async (partes, criar) => { let d = raiz; for (const p of partes) d = await d.getDirectoryHandle(p, { create: criar }); return d; };
  const itens = async (d) => { const l = []; for await (const h of d.values()) l.push(h); return l.sort((a, b) => a.name.localeCompare(b.name, 'pt-BR')); };
  return {
    tipo: 'local', nome: 'Pasta do computador',
    get ativo() { return ligada; },
    // silencioso: só religa se a permissão já existir, sem perguntar nada.
    async conectar({ silencioso } = {}) {
      raiz ??= await window.showDirectoryPicker({ id: 'pit-rad', mode: 'readwrite' });
      if (await raiz.queryPermission(opc) !== 'granted') {
        if (silencioso) return;
        if (await raiz.requestPermission(opc) !== 'granted') throw new Error('O navegador não recebeu permissão para usar a pasta.');
      }
      await banco('readwrite', (s) => s.put(raiz, 'raiz')); ligada = true;
    },
    async semestres() { return (await itens(raiz)).filter((h) => h.kind === 'directory' && ID_SEMESTRE.test(h.name)).map((h) => h.name); },
    async garantir(sem, situacao) { for (const p of pastasDe(situacao)) await abrir([sem, p], true); },
    async listar(sem) {
      const saida = []; let base; try { base = await abrir([sem]); } catch (e) { if (e.name === 'NotFoundError') return saida; throw e; }
      const andar = async (d, pref) => { for (const h of await itens(d)) { if (h.kind === 'directory') { if (!IGNORAR.test(h.name)) await andar(h, `${pref}${h.name}/`); } else if (visivel(h.name)) saida.push({ caminho: (pref + h.name).normalize('NFC'), handle: h }); } };
      await andar(base, ''); return saida;
    },
    async enviar(sem, pasta, arquivo, nome = arquivo.name) {
      const d = await abrir([sem, ...pasta.split('/')], true); const livre = nomeLivre(nome, (await itens(d)).map((h) => h.name));
      const h = await d.getFileHandle(livre, { create: true }); const w = await h.createWritable(); await w.write(arquivo); await w.close();
      return { caminho: `${pasta}/${livre}`, handle: h };
    },
    async baixar(sem, item) { return item.handle.getFile(); },
    linkSemestre() { return null; },
    async lerDados() { try { return await (await (await raiz.getFileHandle(ARQ_DADOS)).getFile()).text(); } catch (e) { if (e.name === 'NotFoundError') return null; throw e; } },
    async gravarDados(texto) { const w = await (await raiz.getFileHandle(ARQ_DADOS, { create: true })).createWritable(); await w.write(texto); await w.close(); },
    async gravarDocumento(sem, nome, texto) {
      const d = await abrir([sem], true); let atual = null;
      try { atual = await (await (await d.getFileHandle(nome)).getFile()).text(); } catch (e) { if (e.name !== 'NotFoundError') throw e; }
      if (podeGravar(atual, texto)) { const w = await (await d.getFileHandle(nome, { create: true })).createWritable(); await w.write(texto); await w.close(); }
    },
    sair() { ligada = false; return esquecerPasta(); },
  };
}
