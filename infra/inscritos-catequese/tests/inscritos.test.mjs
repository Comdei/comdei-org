// node --test infra/inscritos-catequese/tests/
import test from 'node:test';
import assert from 'node:assert/strict';
import { generateKeyPairSync, sign } from 'node:crypto';
import { tratar } from '../src/index.js';
import { renderPagina, linkWhatsapp, resumo } from '../src/pagina.js';
import { limparCache } from '../src/acesso.js';
import { FICTICIOS, AGORA } from './dados-ficticios.mjs';

const TIME = 'comdei-teste.cloudflareaccess.com';
const AUD = 'aud-de-teste-0123456789';
const PADRE = 'padre.ficticio@example.org';
const LUCAS = 'dono.ficticio@example.org';
const ENV = {
  ACCESS_TEAM_DOMAIN: TIME, ACCESS_AUD: AUD, EMAILS_PERMITIDOS: `${PADRE}, ${LUCAS}`,
  SUPABASE_URL: 'https://banco.invalido', SUPABASE_SERVICE_ROLE_KEY: 'chave-de-teste',
};

const { privateKey, publicKey } = generateKeyPairSync('rsa', { modulusLength: 2048 });
const outra = generateKeyPairSync('rsa', { modulusLength: 2048 });
const jwk = { ...publicKey.export({ format: 'jwk' }), kid: 'k1', alg: 'RS256', use: 'sig' };
const b64 = (o) => Buffer.from(typeof o === 'string' ? o : JSON.stringify(o)).toString('base64url');
const AGORA_MS = Date.parse(AGORA);

function crachá({ chave = privateKey, kid = 'k1', alg = 'RS256', ...extra } = {}) {
  const corpo = { aud: [AUD], iss: `https://${TIME}`, email: PADRE, exp: AGORA_MS / 1000 + 3600, ...extra };
  const h = b64({ alg, kid, typ: 'JWT' });
  const p = b64(corpo);
  const s = sign('RSA-SHA256', Buffer.from(`${h}.${p}`), chave).toString('base64url');
  return `${h}.${p}.${s}`;
}

let chamadasBanco = 0;
const deps = {
  agora: AGORA_MS,
  acesso: { agora: AGORA_MS, buscar: async () => ({ ok: true, json: async () => ({ keys: [jwk] }) }) },
  buscar: async (url, init) => {
    chamadasBanco += 1;
    assert.equal(url, 'https://banco.invalido/rest/v1/rpc/catequese_inscritos_painel');
    assert.equal(init.method, 'POST');
    return { ok: true, json: async () => FICTICIOS };
  },
};

const pedir = (caminho, { metodo = 'GET', token, env = ENV, d = deps } = {}) => {
  limparCache();
  chamadasBanco = 0;
  return tratar(new Request('https://comdei.org' + caminho, { method: metodo, headers: token ? { 'Cf-Access-Jwt-Assertion': token } : {} }), env, d);
};

test('sem código (sem crachá): 403 e o banco nem é consultado', async () => {
  const r = await pedir('/inscritos');
  assert.equal(r.status, 403);
  assert.equal(chamadasBanco, 0);
  const txt = await r.text();
  assert.ok(!txt.includes('Helena') && !txt.includes('900000'));
});

test('crachá inválido: assinatura de outra chave, expirado, outro app, outro e-mail, alg none/HS256, lixo', async () => {
  const casos = {
    assinatura: crachá({ chave: outra.privateKey }),
    expirado: crachá({ exp: AGORA_MS / 1000 - 10 }),
    outroApp: crachá({ aud: ['outro-app'] }),
    outroEmail: crachá({ email: 'intruso@example.org' }),
    semEmail: crachá({ email: undefined }),
    outroEmissor: crachá({ iss: 'https://evil.cloudflareaccess.com' }),
    kidDesconhecido: crachá({ kid: 'zzz' }),
    algNone: crachá({ alg: 'none' }),
    algHS: crachá({ alg: 'HS256' }),
    lixo: 'a.b.c',
    vazio: '..',
  };
  for (const [nome, t] of Object.entries(casos)) {
    const r = await pedir('/inscritos', { token: t });
    assert.equal(r.status, 403, nome);
    assert.equal(chamadasBanco, 0, nome);
  }
});

test('configuração incompleta fecha: sem aud, sem time, sem lista de e-mails', async () => {
  const t = crachá();
  for (const k of ['ACCESS_AUD', 'ACCESS_TEAM_DOMAIN', 'EMAILS_PERMITIDOS']) {
    const env = { ...ENV, [k]: '' };
    assert.equal((await pedir('/inscritos', { token: t, env })).status, 403, k);
  }
});

test('só GET e HEAD; rota de dados e qualquer outro caminho: 404, mesmo com crachá válido', async () => {
  const t = crachá();
  for (const c of ['/inscritos/dados', '/inscritos/dados.json', '/inscritos/api', '/inscritos.json', '/inscritos/x/y', '/', '/api/inscritos', '/inscritos-novo']) {
    const r = await pedir(c, { token: t });
    assert.equal(r.status, 404, c);
    assert.equal(chamadasBanco, 0, c);
    assert.ok(!(await r.text()).includes('Helena'));
  }
  for (const m of ['POST', 'PUT', 'DELETE', 'PATCH']) {
    const r = await tratar(new Request('https://comdei.org/inscritos', { method: m, body: '{}', headers: { 'Cf-Access-Jwt-Assertion': t } }), ENV, deps);
    assert.equal(r.status, 404, m);
  }
});

test('com crachá de e-mail da lista: 200, HTML, sem cache e sem indexação', async () => {
  for (const email of [PADRE, LUCAS.toUpperCase()]) {
    const r = await pedir('/inscritos', { token: crachá({ email }) });
    assert.equal(r.status, 200);
    assert.match(r.headers.get('content-type'), /text\/html/);
    assert.match(r.headers.get('cache-control'), /no-store/);
    assert.match(r.headers.get('cache-control'), /private/);
    assert.match(r.headers.get('x-robots-tag'), /noindex/);
    assert.equal(r.headers.get('referrer-policy'), 'no-referrer');
    assert.match(r.headers.get('content-security-policy'), /default-src 'none'/);
    assert.ok(!/script/i.test(await r.text().then((t) => t.replace(/<style>[\s\S]*<\/style>/, ''))));
  }
  const r2 = await pedir('/inscritos/', { token: crachá() });
  assert.equal(r2.status, 200);
});

test('banco fora do ar: 503 sem vazar detalhe', async () => {
  const r = await pedir('/inscritos', { token: crachá(), d: { ...deps, buscar: async () => { throw new Error('segredo-do-banco'); } } });
  assert.equal(r.status, 503);
  assert.ok(!(await r.text()).includes('segredo'));
});

test('página: ordem do mais recente, resumo, sem repetir "sem turma", link de WhatsApp', async () => {
  const html = renderPagina([...FICTICIOS].reverse(), new Date(AGORA_MS));
  const nomes = [...html.matchAll(/class="nome">([^<]+)</g)].map((m) => m[1]);
  assert.deepEqual(nomes, FICTICIOS.map((f) => f.nome));
  assert.ok(!/sem turma/i.test(html));
  assert.equal([...html.matchAll(/class="zap"/g)].length, FICTICIOS.length);
  assert.ok(html.includes('https://wa.me/5511900000001'));
  const r = resumo(FICTICIOS, new Date(AGORA_MS));
  assert.equal(r.total, 7);
  assert.equal(r.semana, 3);
  assert.deepEqual(r.por, { nova: 3, contatada: 2, em_turma: 2 });
});

test('página: escapa HTML do nome e recusa telefone estranho como link', () => {
  const html = renderPagina([{ nome: '<img src=x onerror=alert(1)>', whatsapp: 'javascript:alert(1)', inscrita_em: AGORA, situacao: 'qualquer' }], new Date(AGORA_MS));
  assert.ok(!html.includes('<img'));
  assert.ok(html.includes('&lt;img'));
  assert.ok(!html.includes('javascript:'));
  assert.equal(linkWhatsapp('+5511900000001'), 'https://wa.me/5511900000001');
  assert.equal(linkWhatsapp('11 9 0000-0001'), null);
  assert.equal(linkWhatsapp(null), null);
});

test('página vazia', () => {
  assert.match(renderPagina([], new Date(AGORA_MS)), /Nenhuma inscrição/);
});
