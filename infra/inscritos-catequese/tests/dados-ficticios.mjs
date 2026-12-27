// Dados 100% inventados para prévia e testes. Telefones fora de qualquer faixa em uso (90000-xxxx). Nada vem do banco.
export const AGORA = '2026-12-28T15:00:00Z';

const d = (dias, hora = 14) => new Date(Date.parse(AGORA) - dias * 86400000 - (15 - hora) * 3600000).toISOString();

export const FICTICIOS = [
  { nome: 'Helena Exemplo Prévia', whatsapp: '+5511900000001', inscrita_em: d(0, 9), situacao: 'nova' },
  { nome: 'Joaquim Modelo Teixeira', whatsapp: '+5511900000002', inscrita_em: d(2), situacao: 'nova' },
  { nome: 'Lúcia Ficção Amaral', whatsapp: '+5511900000003', inscrita_em: d(5), situacao: 'contatada' },
  { nome: 'Rafael Inventado Duarte', whatsapp: '+5511900000004', inscrita_em: d(9), situacao: 'em_turma' },
  { nome: 'Teresa Sem Existir Lopes', whatsapp: '+5511900000005', inscrita_em: d(14), situacao: 'contatada' },
  { nome: 'Otávio Exemplo Nascimento', whatsapp: '+5511900000006', inscrita_em: d(21), situacao: 'em_turma' },
  { nome: 'Beatriz Teste de Layout Ramos', whatsapp: '+5511900000007', inscrita_em: d(34), situacao: 'nova' },
];
