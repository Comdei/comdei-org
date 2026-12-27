-- Página privada de inscritos (cartão t_75873694). NÃO APLICADA. Só rodar com o GO do Lucas para publicar.
-- Aditiva: 1 coluna com valor padrão e 1 função de leitura. Nenhuma linha é apagada ou reescrita.
--
-- 1. situacao: nova, contatada ou em_turma. Todas as linhas atuais viram 'nova' (valor padrão).
-- 2. public.catequese_inscritos_painel(): devolve SÓ nome, whatsapp, data da inscrição e situação.
--    Sem e-mail, bairro, sacramentos, origem, IP. Ignora inscrição vencida (expires_at) e o registro de teste.
--    Uma pessoa que se inscreveu duas vezes aparece uma vez (mesmo WhatsApp): nome mais recente,
--    data da primeira inscrição, situação mais avançada.
--    EXECUTE só para service_role; a chave nunca sai do Worker.

alter table interno.catequese_adultos_espera
  add column if not exists situacao text not null default 'nova';

alter table interno.catequese_adultos_espera
  drop constraint if exists cae_situacao_ck;
alter table interno.catequese_adultos_espera
  add constraint cae_situacao_ck check (situacao in ('nova', 'contatada', 'em_turma'));

create or replace function public.catequese_inscritos_painel()
returns table (nome text, whatsapp text, inscrita_em timestamptz, situacao text)
language sql
stable
security definer
set search_path = ''
as $$
  select
    (array_agg(e.nome order by e.created_at desc))[1]                                   as nome,
    e.whatsapp                                                                           as whatsapp,
    min(e.created_at)                                                                    as inscrita_em,
    (array_agg(e.situacao order by case e.situacao when 'em_turma' then 3 when 'contatada' then 2 else 1 end desc))[1] as situacao
  from interno.catequese_adultos_espera e
  where e.expires_at > now()
    and e.nome !~* '^\s*teste'
  group by e.whatsapp
  order by min(e.created_at) desc
$$;

revoke all on function public.catequese_inscritos_painel() from public, anon, authenticated;
grant execute on function public.catequese_inscritos_painel() to service_role;

-- ROLLBACK:
--   drop function if exists public.catequese_inscritos_painel();
--   alter table interno.catequese_adultos_espera drop constraint if exists cae_situacao_ck;
--   alter table interno.catequese_adultos_espera drop column if exists situacao;
--
-- Mudar a situação de uma pessoa (a página só lê): por id, com o GO de quem está acompanhando.
--   update interno.catequese_adultos_espera set situacao = 'contatada' where id = '<id>';
