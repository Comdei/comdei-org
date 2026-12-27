-- Prazo de guarda por versão do consentimento (GO do Lucas, 27/12/2026, opção B: 2 anos só para inscrições novas).
-- JÁ APLICADA em aica-prod em 27/12/2026 (tracked migration). Este arquivo é o registro; não rodar de novo.
--
-- O que muda:
--  1. interno.consent_versions ganha prazo_meses. lgpd-v1, v2 e v3 = 12 (o que o site sempre prometeu). lgpd-v4 = 24.
--  2. Um gatilho BEFORE INSERT em interno.catequese_adultos_espera calcula expires_at = consent_at + prazo da versão
--     gravada. Nenhuma inscrição nova pode ficar com prazo diferente do texto que a pessoa viu, qualquer que seja o caminho de gravação.
--  3. As 16 inscrições existentes passam de 731 dias para 12 meses contados da inscrição (created_at). Nenhuma linha é apagada.
--     Cópia dos prazos antigos em interno.catequese_adultos_prazo_bak_t42297f14 (desfazer: ver ROLLBACK no fim).
--  4. lgpd-v4 entra INATIVA. Só se ativa no mesmo dia do deploy do Worker que exibe o texto novo (ver fim).
--
-- Texto lgpd-v4 (UTF-8, exatamente como no index.html, sem o rótulo "Versão do texto"):
--   Autorizo a Comdei (associação em constituição) a guardar estes dados, inclusive a informação sobre sacramentos, o que procuro na catequese e o horário que prefiro para os encontros, e a falar comigo por WhatsApp e e-mail sobre a catequese de adultos: confirmação da inscrição, formação da turma e avisos dos encontros. Os dados não são compartilhados nem usados para outro fim. Ficam guardados por até 2 anos depois da inscrição ou, se eu entrar na turma, até o fim da preparação, e depois são apagados. Sei que alguns serviços que guardam estes dados ficam fora do Brasil, como explicado na política de privacidade. Posso pedir para ver, corrigir ou apagar meus dados, ou para parar de receber mensagens, a qualquer momento: respondendo SAIR ou escrevendo para lucas@comdei.org.
-- sha256 = 21b5b1814dda0ae5170eb9f1853f42719d81fa58c4448cc77aec3ae0edea8cd9

-- 1. cópia de segurança dos prazos atuais
create table if not exists interno.catequese_adultos_prazo_bak_t42297f14 as
  select id, created_at, consent_at, expires_at as expires_at_antes, consent_version, now() as copiado_em
  from interno.catequese_adultos_espera;

-- 2. prazo por versão
alter table interno.consent_versions add column if not exists prazo_meses integer check (prazo_meses between 1 and 60);
update interno.consent_versions set prazo_meses = 12 where finalidade = 'catequese_adultos' and prazo_meses is null;

-- 3. gatilho: o prazo gravado sai da versão do texto
create or replace function interno.catequese_adultos_prazo()
returns trigger language plpgsql security definer set search_path = '' as $$
declare m integer;
begin
  select prazo_meses into m from interno.consent_versions
   where finalidade = 'catequese_adultos' and versao = new.consent_version;
  new.expires_at := coalesce(new.consent_at, now()) + make_interval(months => coalesce(m, 12));
  return new;
end $$;
drop trigger if exists catequese_adultos_prazo on interno.catequese_adultos_espera;
create trigger catequese_adultos_prazo before insert on interno.catequese_adultos_espera
  for each row execute function interno.catequese_adultos_prazo();
alter table interno.catequese_adultos_espera alter column expires_at set default (now() + interval '12 months');

-- 4. inscrições existentes: 12 meses da inscrição, sem apagar linha
update interno.catequese_adultos_espera set expires_at = created_at + interval '12 months';

-- 5. lgpd-v4 (2 anos), inativa até o deploy do Worker novo
insert into interno.consent_versions (finalidade, versao, texto, texto_sha256, ativo, vigente_desde, prazo_meses)
select 'catequese_adultos', 'lgpd-v4',
  'Autorizo a Comdei (associação em constituição) a guardar estes dados, inclusive a informação sobre sacramentos, o que procuro na catequese e o horário que prefiro para os encontros, e a falar comigo por WhatsApp e e-mail sobre a catequese de adultos: confirmação da inscrição, formação da turma e avisos dos encontros. Os dados não são compartilhados nem usados para outro fim. Ficam guardados por até 2 anos depois da inscrição ou, se eu entrar na turma, até o fim da preparação, e depois são apagados. Sei que alguns serviços que guardam estes dados ficam fora do Brasil, como explicado na política de privacidade. Posso pedir para ver, corrigir ou apagar meus dados, ou para parar de receber mensagens, a qualquer momento: respondendo SAIR ou escrevendo para lucas@comdei.org.',
  '21b5b1814dda0ae5170eb9f1853f42719d81fa58c4448cc77aec3ae0edea8cd9', false, now(), 24
where not exists (select 1 from interno.consent_versions where finalidade = 'catequese_adultos' and versao = 'lgpd-v4');

-- NO DIA DO DEPLOY do Worker com o texto lgpd-v4 (nesta ordem):
--   update interno.consent_versions set ativo = true  where finalidade = 'catequese_adultos' and versao = 'lgpd-v4';
--   deploy do Worker; conferir "Versão do texto: lgpd-v4" na página;
--   depois, sem aba antiga: update interno.consent_versions set ativo = false where finalidade = 'catequese_adultos' and versao in ('lgpd-v1','lgpd-v2','lgpd-v3');
--
-- ROLLBACK (desfazer tudo, em 1 bloco; consent_versions não aceita DELETE, então a v4 só é desativada):
--   update interno.consent_versions set ativo = false where finalidade = 'catequese_adultos' and versao = 'lgpd-v4';
--   drop trigger if exists catequese_adultos_prazo on interno.catequese_adultos_espera;
--   drop function if exists interno.catequese_adultos_prazo();
--   alter table interno.catequese_adultos_espera alter column expires_at set default (now() + interval '2 years');
--   update interno.catequese_adultos_espera e set expires_at = b.expires_at_antes
--     from interno.catequese_adultos_prazo_bak_t42297f14 b where b.id = e.id;
--   (a tabela de cópia e a coluna prazo_meses podem ficar; não atrapalham)
