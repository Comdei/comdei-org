// Confere o crachá do Cloudflare Access DENTRO do Worker (segunda trava; a primeira é a política do Access).
// Fecha por padrão: sem configuração completa, sem crachá, crachá vencido, de outro app, com assinatura errada
// ou de e-mail fora da lista, a resposta é recusa. Nunca devolve o motivo ao navegador.

const b64u = (s) => Uint8Array.from(atob(s.replace(/-/g, '+').replace(/_/g, '/').padEnd(Math.ceil(s.length / 4) * 4, '=')), (c) => c.charCodeAt(0));
const json = (s) => JSON.parse(new TextDecoder().decode(b64u(s)));

let cacheChaves = { em: 0, chaves: null };

export function configuracaoCompleta(env) {
  return Boolean(env && env.ACCESS_TEAM_DOMAIN && env.ACCESS_AUD && env.EMAILS_PERMITIDOS &&
    String(env.EMAILS_PERMITIDOS).split(',').some((e) => e.trim().includes('@')));
}

async function chavesDoTime(env, buscar) {
  const agora = Date.now();
  if (cacheChaves.chaves && agora - cacheChaves.em < 10 * 60 * 1000) return cacheChaves.chaves;
  const r = await buscar(`https://${env.ACCESS_TEAM_DOMAIN}/cdn-cgi/access/certs`);
  if (!r.ok) throw new Error('certs');
  const { keys } = await r.json();
  cacheChaves = { em: agora, chaves: keys };
  return keys;
}

export function limparCache() {
  cacheChaves = { em: 0, chaves: null };
}

// devolve { ok:true, email } ou { ok:false }
export async function verificarAcesso(request, env, { buscar = fetch, agora = Date.now() } = {}) {
  try {
    if (!configuracaoCompleta(env)) return { ok: false };
    const token = request.headers.get('Cf-Access-Jwt-Assertion');
    if (!token) return { ok: false };
    const partes = token.split('.');
    if (partes.length !== 3) return { ok: false };
    const cab = json(partes[0]);
    if (cab.alg !== 'RS256' || !cab.kid) return { ok: false };
    const chave = (await chavesDoTime(env, buscar)).find((k) => k.kid === cab.kid);
    if (!chave) return { ok: false };
    const pub = await crypto.subtle.importKey('jwk', chave, { name: 'RSASSA-PKCS1-v1_5', hash: 'SHA-256' }, false, ['verify']);
    const valido = await crypto.subtle.verify('RSASSA-PKCS1-v1_5', pub, b64u(partes[2]), new TextEncoder().encode(partes[0] + '.' + partes[1]));
    if (!valido) return { ok: false };
    const c = json(partes[1]);
    const aud = Array.isArray(c.aud) ? c.aud : [c.aud];
    if (!aud.includes(env.ACCESS_AUD)) return { ok: false };
    if (c.iss !== `https://${env.ACCESS_TEAM_DOMAIN}`) return { ok: false };
    if (typeof c.exp !== 'number' || c.exp * 1000 <= agora) return { ok: false };
    if (typeof c.nbf === 'number' && c.nbf * 1000 > agora + 60000) return { ok: false };
    const email = String(c.email || '').trim().toLowerCase();
    const permitidos = String(env.EMAILS_PERMITIDOS).split(',').map((e) => e.trim().toLowerCase()).filter(Boolean);
    if (!email || !permitidos.includes(email)) return { ok: false };
    return { ok: true, email };
  } catch {
    return { ok: false };
  }
}
