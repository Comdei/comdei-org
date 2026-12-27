// Worker "comdei-inscritos": serve SÓ GET/HEAD comdei.org/inscritos, atrás do Cloudflare Access.
// Não existe rota de dados: a lista é montada no servidor a cada pedido e vai dentro do HTML.
// Qualquer outro caminho ou método devolve 404 sem corpo útil; sem crachá válido devolve 403.
import { verificarAcesso } from './acesso.js';
import { renderPagina } from './pagina.js';

const CABECALHOS = {
  'Cache-Control': 'private, no-store, max-age=0',
  'Pragma': 'no-cache',
  'X-Robots-Tag': 'noindex, nofollow, noarchive, nosnippet',
  'Referrer-Policy': 'no-referrer',
  'X-Content-Type-Options': 'nosniff',
  'X-Frame-Options': 'DENY',
  'Content-Security-Policy': "default-src 'none'; style-src 'unsafe-inline'; base-uri 'none'; form-action 'none'; frame-ancestors 'none'",
};

function resposta(corpo, status, extra = {}) {
  return new Response(corpo, { status, headers: { ...CABECALHOS, 'Content-Type': 'text/html; charset=utf-8', ...extra } });
}
const naoAchei = () => resposta('Não encontrado', 404);
const recusa = () => resposta('Acesso negado', 403);

// lê só pela função estreita do banco (nome, whatsapp, data, situação); nunca a tabela inteira
export async function lerInscritos(env, buscar = fetch) {
  const r = await buscar(`${env.SUPABASE_URL}/rest/v1/rpc/catequese_inscritos_painel`, {
    method: 'POST',
    headers: {
      apikey: env.SUPABASE_SERVICE_ROLE_KEY,
      Authorization: `Bearer ${env.SUPABASE_SERVICE_ROLE_KEY}`,
      'Content-Type': 'application/json',
    },
    body: '{}',
  });
  if (!r.ok) throw new Error('banco');
  const linhas = await r.json();
  if (!Array.isArray(linhas)) throw new Error('banco');
  return linhas;
}

export async function tratar(request, env, deps = {}) {
  const url = new URL(request.url);
  const caminho = url.pathname.replace(/\/+$/, '');
  if (caminho !== '/inscritos') return naoAchei();
  if (request.method !== 'GET' && request.method !== 'HEAD') return naoAchei();

  const acesso = await verificarAcesso(request, env, deps.acesso);
  if (!acesso.ok) return recusa();

  let inscritos;
  try {
    inscritos = await lerInscritos(env, deps.buscar);
  } catch {
    return resposta('Não foi possível ler a lista agora. Tente de novo em alguns minutos.', 503);
  }
  const html = renderPagina(inscritos, deps.agora ? new Date(deps.agora) : new Date());
  return resposta(request.method === 'HEAD' ? null : html, 200);
}

export default {
  async fetch(request, env) {
    return tratar(request, env);
  },
};
