/**
 * Planilha de leads do Diagnóstico VHS — Google Apps Script.
 *
 * COMO INSTALAR (uma vez):
 * 1. Crie uma planilha Google nova. Menu Extensões → Apps Script.
 * 2. Apague o que estiver lá, cole este arquivo inteiro e troque o valor de TOKEN abaixo
 *    (use o mesmo valor que vai em SHEETS_WEBHOOK_TOKEN na Vercel). NÃO salve o token no GitHub.
 * 3. Salve. No seletor de funções, escolha "configurarPlanilha" e clique em Executar
 *    (o Google vai pedir autorização: aceite). Isso cria as abas "Leads" e "Contatar hoje".
 * 4. Implantar → Nova implantação → tipo "App da Web" → Executar como: Eu →
 *    Quem pode acessar: Qualquer pessoa → Implantar. Copie a URL (termina em /exec)
 *    para SHEETS_WEBHOOK_URL na Vercel.
 * 5. Se alterar este código depois: Implantar → Gerenciar implantações → editar → Nova versão
 *    (assim a URL continua a mesma).
 */

const TOKEN = 'COLE_AQUI_O_MESMO_VALOR_DE_SHEETS_WEBHOOK_TOKEN';
const ABA = 'Leads';
/** Quem recebe o e-mail quando entra um lead Tier A. Deixe '' para desligar. */
const AVISO_EMAIL = 'vandoladeira1@gmail.com';

// Mesma ordem de lib/sheets.ts (COLUNAS). Há um teste no projeto que confere.
const CABECALHO = [
  'ID', 'Status do funil', 'Data/hora', 'Tier ICP', 'Pontos ICP', 'Ação', 'Prazo de contato', 'Status',
  'Dono do contato', 'Motivo do ICP', 'Responsável', 'Empresa', 'CNPJ', 'WhatsApp', 'Link WhatsApp', 'E-mail',
  'Cidade/UF', 'Segmento', 'Atividade', 'Regime tributário', 'Anos de operação', 'Funcionários',
  'Faturamento médio/mês', 'Resultado operacional/mês', 'Score', 'Classificação', 'Travas de segurança',
  'Nota Gestão PPS', 'Alertas', 'Confiança dos dados', 'Resumo da IA', 'Prioridades da IA',
  'Consentimento LGPD', 'Origem (UTM)', 'JSON completo',
];
// Colunas que a equipe edita à mão: não são sobrescritas quando o lead parcial vira completo.
const PRESERVAR = ['Status', 'Dono do contato'];

const col = (nome) => CABECALHO.indexOf(nome);

function doPost(e) {
  const lock = LockService.getScriptLock();
  try {
    const body = JSON.parse(e.postData.contents);
    if (body.token !== TOKEN) return out({ ok: false, erro: 'token' });
    const linha = body.linha;
    if (!Array.isArray(linha) || linha.length !== CABECALHO.length) {
      return out({ ok: false, erro: 'linha com ' + (linha && linha.length) + ' colunas; esperado ' + CABECALHO.length });
    }
    lock.waitLock(20000);
    const sh = SpreadsheetApp.getActiveSpreadsheet().getSheetByName(ABA);
    if (!sh) return out({ ok: false, erro: 'aba ' + ABA + ' não existe; rode configurarPlanilha()' });

    const id = linha[0];
    const ultima = sh.getLastRow();
    const ids = ultima > 1 ? sh.getRange(2, 1, ultima - 1, 1).getValues().flat() : [];
    const i = ids.indexOf(id);
    let tierAnterior = '';

    if (i >= 0) {
      const r = i + 2;
      const atual = sh.getRange(r, 1, 1, CABECALHO.length).getValues()[0];
      // um envio parcial atrasado nunca rebaixa um lead que já está completo
      if (atual[col('Status do funil')] === 'Completo' && linha[col('Status do funil')] === 'Parcial') {
        return out({ ok: true, ignorado: 'já completo' });
      }
      tierAnterior = atual[col('Tier ICP')];
      PRESERVAR.forEach((nome) => { const c = col(nome); if (atual[c] !== '') linha[c] = atual[c]; });
      sh.getRange(r, 1, 1, linha.length).setValues([linha]); // lead parcial vira completo
    } else {
      sh.appendRow(linha);
    }
    SpreadsheetApp.flush();

    if (AVISO_EMAIL && linha[col('Tier ICP')] === 'A' && tierAnterior !== 'A') avisarTierA(linha);
    return out({ ok: true });
  } catch (err) {
    return out({ ok: false, erro: String(err) });
  } finally {
    try { lock.releaseLock(); } catch (_) { /* sem lock */ }
  }
}

function avisarTierA(linha) {
  const v = (nome) => linha[col(nome)];
  const limpa = (s) => String(s).replace(/^'/, '');
  const assunto = 'Lead Tier A: ' + limpa(v('Empresa')) + ' — contatar até ' + v('Prazo de contato');
  const corpo = [
    'Entrou um lead Tier A no Diagnóstico VHS.',
    '',
    'Empresa: ' + limpa(v('Empresa')),
    'Responsável: ' + limpa(v('Responsável')),
    'WhatsApp: ' + v('Link WhatsApp'),
    'E-mail: ' + limpa(v('E-mail')),
    'Cidade: ' + limpa(v('Cidade/UF')),
    'Score: ' + v('Score') + ' (' + v('Classificação') + ')',
    'ICP: ' + limpa(v('Motivo do ICP')),
    '',
    'Ação: ' + v('Ação'),
    'Prazo: ' + v('Prazo de contato'),
    '',
    'Prioridades da IA: ' + limpa(v('Prioridades da IA')),
    '',
    'Planilha: ' + SpreadsheetApp.getActiveSpreadsheet().getUrl(),
  ].join('\n');
  try { MailApp.sendEmail(AVISO_EMAIL, assunto, corpo); } catch (err) { console.error('aviso Tier A falhou', err); }
}

function out(o) {
  return ContentService.createTextOutput(JSON.stringify(o)).setMimeType(ContentService.MimeType.JSON);
}

/** Rode uma vez pelo editor: cria/ajusta as abas, cabeçalho, filtro e cores. */
function configurarPlanilha() {
  const ss = SpreadsheetApp.getActiveSpreadsheet();
  let sh = ss.getSheetByName(ABA);
  if (!sh) sh = ss.insertSheet(ABA, 0);
  sh.getRange(1, 1, 1, CABECALHO.length).setValues([CABECALHO]).setFontWeight('bold').setBackground('#111214').setFontColor('#ffffff');
  sh.setFrozenRows(1);
  sh.setFrozenColumns(0);
  if (sh.getMaxColumns() < CABECALHO.length) sh.insertColumnsAfter(sh.getMaxColumns(), CABECALHO.length - sh.getMaxColumns());
  if (sh.getFilter()) sh.getFilter().remove();
  sh.getRange(1, 1, sh.getMaxRows(), CABECALHO.length).createFilter();

  // Tier: A verde, B amarelo, C cinza
  const tier = sh.getRange(2, col('Tier ICP') + 1, sh.getMaxRows() - 1, 1);
  const regra = (txt, cor) => SpreadsheetApp.newConditionalFormatRule().whenTextEqualTo(txt).setBackground(cor).setRanges([tier]).build();
  sh.setConditionalFormatRules([regra('A', '#b7e1cd'), regra('B', '#fce8b2'), regra('C', '#e0e0e0')]);

  // Status: lista suspensa
  const status = sh.getRange(2, col('Status') + 1, sh.getMaxRows() - 1, 1);
  status.setDataValidation(SpreadsheetApp.newDataValidation()
    .requireValueInList(['Novo', 'Contatado', 'Reunião marcada', 'Cliente', 'Perdido', 'TESTE'], true).build());

  sh.setColumnWidth(col('ID') + 1, 90);
  sh.setColumnWidth(col('Ação') + 1, 320);
  sh.setColumnWidth(col('Motivo do ICP') + 1, 360);
  sh.hideColumns(col('JSON completo') + 1);

  // Aba "Contatar hoje": Tier A + Status Novo, atualiza sozinha
  let hoje = ss.getSheetByName('Contatar hoje');
  if (!hoje) hoje = ss.insertSheet('Contatar hoje', 1);
  hoje.clear();
  const L = (nome) => columnLetter(col(nome) + 1);
  const fim = L('JSON completo'), t = L('Tier ICP'), st = L('Status');
  hoje.getRange(1, 1, 1, CABECALHO.length).setValues([CABECALHO]).setFontWeight('bold');
  hoje.setFrozenRows(1);
  // setFormula usa a sintaxe em inglês (vírgula como separador), qualquer que seja o idioma da planilha
  hoje.getRange('A2').setFormula(
    '=IFERROR(FILTER(' + ABA + '!A2:' + fim + ', ' + ABA + '!' + t + '2:' + t + '="A", ' + ABA + '!' + st + '2:' + st + '="Novo"), "Nenhum Tier A novo")'
  );
  hoje.hideColumns(col('JSON completo') + 1);
}

function columnLetter(n) {
  let s = '';
  while (n > 0) { const m = (n - 1) % 26; s = String.fromCharCode(65 + m) + s; n = Math.floor((n - 1) / 26); }
  return s;
}
