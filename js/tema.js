// Aplica o tema antes da primeira pintura, para a tela não piscar.
try { const t = JSON.parse(localStorage.getItem('pitrad:cfg') || '{}').tema; if (t === 'claro' || t === 'escuro') document.documentElement.dataset.tema = t; } catch { /* segue o tema do sistema */ }
