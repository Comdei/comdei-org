# Worker comdei-catequese (comdei.org/catequese-adultos)

Fonte do Worker Cloudflare que atende `comdei.org/catequese-adultos*` e `POST /api/catequese-adultos-espera`.
Fica em `infra/` e por isso **não** é publicado pelo Firebase (ver `firebase.json` → `ignore`).

- Merge neste repo **não** publica o Worker. Deploy só com GO escrito do Lucas, e só depois do SQL manual, nesta ordem:
  1. `migrations/20261102_aviso_privacidade.sql` (se ainda não aplicada), `migrations/20261122_lgpd_v2_busca_horario.sql` e `migrations/20261202_lgpd_v3_art33.sql` (não aplicar pelo CI; não mexe em inscrição já gravada; ativa `lgpd-v3` e mantém `lgpd-v2` ativa);
  2. deploy do Worker, com GO escrito;
  3. desativar `lgpd-v1` e `lgpd-v2` (comandos comentados no fim das migrações v2 e v3), só quando não houver mais aba antiga. Em 02/12 o banco de produção só tinha lgpd-v1 (ativa): a 20261122 nunca foi aplicada, então ela é pré-requisito do Worker v3 (colunas `busca`/`horario` e RPC nova). Ver o RUNBOOK do pacote B.
  Os textos `lgpd-v2` e `lgpd-v3` prometem parar as mensagens com SAIR: não fazer o deploy antes de o atendimento de SAIR existir (vale para lgpd-v2 e lgpd-v3).
  `cd infra/catequese-adultos/worker && npx wrangler deploy -c wrangler.jsonc`
- **Ordem de publicação do /privacidade (Firebase):** o deploy do Firebase (`/privacidade`, com o art. 33 por consentimento) só sai junto com ou depois de (1) a migração `20261202_lgpd_v3_art33.sql` e (2) o deploy do Worker `lgpd-v3`. Nunca antes: a página passaria a afirmar um consentimento que o formulário em produção ainda não coleta.
- **GO do deploy do v3:** o deploy do Worker `lgpd-v3` precisa de GO próprio do Lucas. O G-261201-2 cobre só a minimização sobre c6d9a1c, não o v3.
- Rollback: `cd infra/catequese-adultos/worker && npx wrangler rollback -c wrangler.jsonc`
- Segredos ficam só no Worker (wrangler secret); nada de segredo neste repo.
- WhatsApp de confirmação: flag `WHATSAPP_BOAS_VINDAS` desligada no código. Transporte WuzAPI pelas envs `WUZAPI_BASE_URL` e `WUZAPI_TOKEN` (sem valores aqui). Só inscrição nova criada depois do deploy. Teste de uma mensagem: `node enviar-teste-whatsapp.mjs` nesta pasta `worker/`.
- `site/catequese-adultos/regra.js`: regra única da conversa, do formulário e do servidor (funções puras, módulo ES; o Worker e os testes importam o mesmo arquivo). O batismo é a porta dos outros sacramentos: batizado = não implica primeira comunhão = não.
- `site/catequese-adultos/triagem.js`: conversa rápida. As respostas ficam só na memória da página (sem rede, sem armazenamento, sem PostHog). No fim ela preenche o formulário (maioridade, batizado, primeira comunhão, o que procura, horário); a pessoa confere e corrige. O consentimento nunca é marcado por ela. Só é guardado o que a pessoa enviar na inscrição.
- **Prazo de guarda por versão (GO do Lucas, 27/12/2026, opção B):** inscrições novas, com o texto `lgpd-v4`, ficam 2 anos; as já gravadas (lgpd-v1 a v3) ficam 12 meses desde a inscrição. Quem decide o prazo gravado é o banco: gatilho `catequese_adultos_prazo` calcula `expires_at` pelo `prazo_meses` da versão (`migrations/20261227_prazo_por_versao_lgpd_v4.sql`, já aplicada, com cópia dos prazos antigos e desfazer no fim do arquivo). O Worker só aceita `lgpd-v4`: aba antiga com v3 recebe 422 "recarregue". **Ordem do deploy:** (1) `update ... set ativo = true where versao = 'lgpd-v4'`; (2) deploy do Worker; (3) merge deste PR (publica o /privacidade); (4) conferir "Versão do texto: lgpd-v4" na página. Nunca o merge antes do Worker.
- Aviso por e-mail: neutro (assunto "Comdei: nova inscrição recebida", só data e destino, nenhum dado do inscrito). O endereço do Formspree tem padrão no código; `FORMSPREE_ENDPOINT` ainda o substitui.
- Consentimento: uma caixa só (`lgpd-v4`; a v3 valia até 27/12), que cobre também o contato por WhatsApp e e-mail. A caixa opcional `msg_optin` foi removida; o Worker ignora `msg_optin` do cliente e manda sempre `false`. Colunas `msg_optin*` ficam como registro dos inscritos antigos.
- O catálogo `interno.consent_versions` guarda o sha256 do texto (`texto_sha256`, ao lado do `texto`); o teste confere que bate com o `index.html`.
