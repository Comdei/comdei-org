# Página privada de inscritos da catequese (comdei.org/inscritos)

Cartão t_75873694. **Nada publicado.** Publicar só com GO escrito do Lucas.

Para quem: Pe. Vítor e Lucas, no celular. Resumo no topo (total, novos nos últimos 7 dias, contagem por situação) e um bloco por pessoa, do mais recente ao mais antigo: nome, data, situação (nova, contatada, em turma) e botão de WhatsApp. Só lê; não grava.

## Como o acesso é fechado (três camadas)
1. **Cloudflare Access** (código de uso único por e-mail) na frente de `comdei.org/inscritos*`, política "permitir" só para os e-mails do Pe. Vítor e do Lucas. É o que pede o código.
2. **O próprio Worker confere o crachá** (`Cf-Access-Jwt-Assertion`: assinatura RS256 contra as chaves do time, `aud`, emissor, validade e e-mail na lista). Sem crachá válido: 403, e o banco nem é consultado. Configuração incompleta: 403 (fecha por padrão). Vale também se alguém chegar ao Worker sem passar pelo Access.
3. **Nenhuma rota de dados.** A lista é montada no servidor e vai dentro do HTML. Só existe `GET/HEAD /inscritos`; qualquer outro caminho ou método devolve 404. O Worker não tem `workers.dev` nem URL de prévia (`workers_dev` e `preview_urls` desligados).

Resposta sempre com `Cache-Control: private, no-store`, `X-Robots-Tag: noindex, nofollow, noarchive, nosnippet`, `Referrer-Policy: no-referrer` e CSP `default-src 'none'` (sem script, sem recurso de fora).

## Dado mínimo
O Worker só chama `public.catequese_inscritos_painel()`, que devolve nome, WhatsApp, data da primeira inscrição e situação. Sem e-mail, bairro, sacramentos, origem ou IP. Ignora inscrição vencida (`expires_at`), o registro de teste e repetição (mesmo WhatsApp aparece uma vez). EXECUTE só para `service_role`.

## Arquivos
- `src/index.js` rota e cabeçalhos · `src/acesso.js` conferência do crachá · `src/pagina.js` HTML
- `migrations/20261228_inscritos_painel.sql` coluna `situacao` + função. **Não aplicada em produção**; testada numa transação desfeita com dados inventados.
- `tests/` 9 testes (`npm test`), dados 100% inventados, `gerar-previa.mjs` gera a prévia

## Publicação (só com GO), nesta ordem
1. Reconectar a Cloudflare no Nous Portal; ter o e-mail do Pe. Vítor.
2. Aplicar `migrations/20261228_inscritos_painel.sql`.
3. Criar o app do Access (self-hosted, `comdei.org/inscritos`, sessão de 7 dias, política permitir os 2 e-mails, login por código no e-mail); anotar o `aud` e o domínio do time.
4. `wrangler secret put` (ou conector): `SUPABASE_URL`, `SUPABASE_SERVICE_ROLE_KEY`, `ACCESS_TEAM_DOMAIN`, `ACCESS_AUD`, `EMAILS_PERMITIDOS`. Deploy: `npx wrangler deploy -c wrangler.jsonc`.
5. Provas no domínio real: sem código = tela de login do Access; `/inscritos/dados` = 404 ou login; URL do Worker inexistente; com o código = lista.

Desfazer: apagar o app do Access e as rotas do Worker (a página some em segundos), `wrangler delete comdei-inscritos`, e o rollback no fim da migração.
