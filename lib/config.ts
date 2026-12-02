/*
 * Dados da VHS exibidos no site. Ajuste aqui.
 * PROVA_SOCIAL: só preencha com números verdadeiros confirmados pela VHS.
 * Enquanto estiver vazio, o balão de abertura não mostra número nenhum.
 */
export const VHS = {
  nome: 'VHS Soluções Contábeis e Empresariais',
  nomeCurto: 'VHS',
  /** WhatsApp da VHS (só dígitos, com 55). Pode ser sobrescrito pela variável VHS_WHATSAPP. */
  whatsapp: '5599985051553',
  whatsappExibicao: '(99) 98505-1553',
  /** PROVISÓRIO: nome e foto do consultor que aparece no chat. Foto em /public (ex.: '/consultor.jpg'). */
  consultor: { nome: 'Equipe VHS', foto: '' as string },
  /** PROVISÓRIO: ex.: 'Já ajudamos mais de 300 empresas em 12 anos.' (só número real). */
  provaSocial: '' as string,
  /** Arquivo da logo em /public (ex.: '/logo-vhs.svg'). Vazio = mostra o texto "VHS". */
  logo: '' as string,
};
