// Página privada de inscritos da catequese (comdei.org/inscritos).
// Função pura: recebe a lista já filtrada pelo banco e devolve o HTML. Sem JavaScript no navegador,
// sem imagem, fonte ou script de fora: a CSP da resposta fecha tudo.

const FUSO = 'America/Sao_Paulo';
const SEMANA_MS = 7 * 24 * 3600 * 1000;

export const SITUACOES = {
  nova: 'Nova',
  contatada: 'Contatada',
  em_turma: 'Em turma',
};

export function esc(s) {
  return String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
}

// só dígitos; aceita o formato +55DDNNNNNNNNN que o banco guarda. Qualquer outra coisa não vira link.
export function linkWhatsapp(tel) {
  const d = String(tel ?? '').replace(/\D/g, '');
  if (!/^55[1-9][1-9]\d{8,9}$/.test(d)) return null;
  return 'https://wa.me/' + d;
}

const fmtData = new Intl.DateTimeFormat('pt-BR', { timeZone: FUSO, day: '2-digit', month: '2-digit', year: 'numeric' });
function dataBr(iso) {
  const d = new Date(iso);
  return Number.isNaN(d.getTime()) ? '' : fmtData.format(d);
}
function diaDe(iso) {
  return dataBr(iso);
}

export function resumo(inscritos, agora = new Date()) {
  const lim = agora.getTime() - SEMANA_MS;
  const por = { nova: 0, contatada: 0, em_turma: 0 };
  let semana = 0;
  for (const i of inscritos) {
    if (por[i.situacao] !== undefined) por[i.situacao] += 1;
    if (new Date(i.inscrita_em).getTime() >= lim) semana += 1;
  }
  return { total: inscritos.length, semana, por };
}

export function ordenar(inscritos) {
  return [...inscritos].sort((a, b) => new Date(b.inscrita_em) - new Date(a.inscrita_em));
}

const CSS = `
*{box-sizing:border-box}
body{margin:0;background:#f4efe4;color:#241f1a;font:17px/1.45 "Iowan Old Style","Palatino Linotype",Palatino,Georgia,serif;-webkit-text-size-adjust:100%}
main{max-width:560px;margin:0 auto;padding:20px 16px 40px}
h1{font-size:1.35rem;margin:0 0 4px;color:#1a2744}
.sub{margin:0 0 16px;color:#5a5247;font-size:.95rem}
.resumo{display:grid;grid-template-columns:1fr 1fr;gap:10px;margin-bottom:10px}
.num{background:#fff;border:1px solid #e6dcc8;border-radius:12px;padding:12px 14px}
.num b{display:block;font-size:2rem;line-height:1.1;color:#1a2744}
.num span{font-size:.9rem;color:#5a5247}
.situ{margin:0 0 20px;font-size:.95rem;color:#5a5247}
.lista{list-style:none;margin:0;padding:0;display:grid;gap:10px}
.pessoa{background:#fff;border:1px solid #e6dcc8;border-radius:12px;padding:14px;display:grid;gap:8px}
.topo{display:flex;justify-content:space-between;align-items:baseline;gap:8px}
.nome{font-weight:700;font-size:1.1rem;overflow-wrap:anywhere}
.data{font-size:.9rem;color:#5a5247;white-space:nowrap}
.linha{display:flex;justify-content:space-between;align-items:center;gap:8px}
.chip{font-size:.85rem;border-radius:999px;padding:3px 10px;border:1px solid #d4cbb6;background:#f6e7c4;color:#6e5724}
.chip.contatada{background:#e8eef7;color:#1a2744}
.chip.em_turma{background:#e3f1e5;color:#1f5a2c}
.zap{display:inline-block;min-height:44px;line-height:44px;padding:0 18px;border-radius:10px;background:#1a2744;color:#fff;text-decoration:none;font-weight:700;font-size:1rem}
.zap:focus-visible{outline:3px solid #c8962e;outline-offset:2px}
.sem{color:#8a2b2b;font-size:.9rem}
.vazio{background:#fff;border:1px dashed #d4cbb6;border-radius:12px;padding:20px;text-align:center;color:#5a5247}
.rodape{margin-top:24px;font-size:.85rem;color:#5a5247}
`;

function plural(n, um, varios) {
  return n === 1 ? um : varios;
}

export function renderPagina(inscritos, agora = new Date(), opts = {}) {
  const lista = ordenar(inscritos);
  const r = resumo(lista, agora);
  const hora = new Intl.DateTimeFormat('pt-BR', { timeZone: FUSO, dateStyle: 'short', timeStyle: 'short' }).format(agora);

  const situacaoLinha = [
    r.por.nova ? `${r.por.nova} ${plural(r.por.nova, 'nova', 'novas')}` : '',
    r.por.contatada ? `${r.por.contatada} ${plural(r.por.contatada, 'contatada', 'contatadas')}` : '',
    r.por.em_turma ? `${r.por.em_turma} em turma` : '',
  ].filter(Boolean).join(', ');

  const blocos = lista.map((i) => {
    const link = linkWhatsapp(i.whatsapp);
    const sit = SITUACOES[i.situacao] ? i.situacao : 'nova';
    return `<li class="pessoa">
<div class="topo"><span class="nome">${esc(i.nome)}</span><span class="data">${esc(diaDe(i.inscrita_em))}</span></div>
<div class="linha"><span class="chip ${sit}">${SITUACOES[sit]}</span>${link
      ? `<a class="zap" href="${esc(link)}" rel="noopener noreferrer">WhatsApp</a>`
      : '<span class="sem">Sem WhatsApp válido</span>'}</div>
</li>`;
  }).join('\n');

  const corpo = lista.length
    ? `<ul class="lista">\n${blocos}\n</ul>`
    : '<p class="vazio">Nenhuma inscrição no momento.</p>';

  return `<!doctype html>
<html lang="pt-BR">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<meta name="robots" content="noindex,nofollow,noarchive,nosnippet">
<meta name="referrer" content="no-referrer">
<title>Inscritos da catequese</title>
<style>${CSS}</style>
</head>
<body>
<main>
<h1>Inscritos na catequese de adultos</h1>
<p class="sub">Do mais recente ao mais antigo.${opts.previa ? ' <strong>PRÉVIA com nomes e telefones inventados.</strong>' : ''}</p>
<section class="resumo" aria-label="Resumo">
<div class="num"><b>${r.total}</b><span>${plural(r.total, 'inscrito', 'inscritos')} no total</span></div>
<div class="num"><b>${r.semana}</b><span>${plural(r.semana, 'novo', 'novos')} nos últimos 7 dias</span></div>
</section>
${situacaoLinha ? `<p class="situ">${esc(situacaoLinha)}.</p>` : ''}
${corpo}
<p class="rodape">Atualizado em ${esc(hora)}. Página só para o Pe. Vítor e a equipe da Comdei. Não repasse esta tela.</p>
</main>
</body>
</html>`;
}
