-- NÃO APLICAR daqui. Sem CI, sem wrangler.
-- Rodar à mão no SQL editor (aica-prod) ANTES do deploy do Worker. Ordem: 20261102 (conferir) → 20261122 → este arquivo → deploy do Worker (GO) → desativar v1/v2 (comentado, no fim).
-- Aditivo (tudo aditivo): só ativa lgpd-v3 em interno.consent_versions. lgpd-v2 continua ativa até o deploy; nenhum UPDATE/DELETE em inscrição.
-- Muda uma frase do consentimento: acrescenta o consentimento específico para transferência internacional (LGPD art. 33, VIII).
-- Texto lgpd-v3 (UTF-8, exatamente como no index.html, sem o rótulo "Versão do texto"):
--   Autorizo a Comdei (associação em constituição) a guardar estes dados, inclusive a informação sobre sacramentos, o que procuro na catequese e o horário que prefiro para os encontros, e a falar comigo por WhatsApp e e-mail sobre a catequese de adultos: confirmação da inscrição, formação da turma e avisos dos encontros. Os dados não são compartilhados nem usados para outro fim. Sei que alguns serviços que guardam estes dados ficam fora do Brasil, como explicado na política de privacidade. Posso pedir para ver, corrigir ou apagar meus dados, ou para parar de receber mensagens, a qualquer momento: respondendo SAIR ou escrevendo para lucas@comdei.org.
-- sha256 = bcaf792d7d235aef7e2e6271407d455180727d0ea11b624c682caab6cd8b6278
begin;

insert into interno.consent_versions (finalidade, versao, texto, texto_sha256, ativo, vigente_desde)
select 'catequese_adultos', 'lgpd-v3', 'Autorizo a Comdei (associação em constituição) a guardar estes dados, inclusive a informação sobre sacramentos, o que procuro na catequese e o horário que prefiro para os encontros, e a falar comigo por WhatsApp e e-mail sobre a catequese de adultos: confirmação da inscrição, formação da turma e avisos dos encontros. Os dados não são compartilhados nem usados para outro fim. Sei que alguns serviços que guardam estes dados ficam fora do Brasil, como explicado na política de privacidade. Posso pedir para ver, corrigir ou apagar meus dados, ou para parar de receber mensagens, a qualquer momento: respondendo SAIR ou escrevendo para lucas@comdei.org.', 'bcaf792d7d235aef7e2e6271407d455180727d0ea11b624c682caab6cd8b6278', true, now()
where not exists (select 1 from interno.consent_versions where finalidade='catequese_adultos' and versao='lgpd-v3');

commit;

-- Depois do deploy do Worker novo, à mão, quando não houver mais aba antiga enviando lgpd-v2:
-- update interno.consent_versions set ativo = false where finalidade = 'catequese_adultos' and versao = 'lgpd-v2';
--
-- Rollback do banco (voltar ao Worker anterior, que manda lgpd-v1): a lgpd-v1 segue ativa; basta desativar a v3 (update ... set ativo = false where versao = 'lgpd-v3'). Se a v1 já tiver sido desativada, reativá-la com ativo = true.
