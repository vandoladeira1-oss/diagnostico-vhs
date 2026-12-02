# Diagnóstico Financeiro VHS — do artefato para um site no ar (Vercel + planilha de leads + IA + ICP)

> **Para quem vai usar este arquivo (feito para o Claude Code):**
>
> 1. Antes, pegue o **código do artefato atual**: no claude.ai, abra a conversa onde o artefato foi feito e peça "me dá o HTML completo desse artefato num bloco de código". Deixe copiado. (O Claude Code não consegue abrir o link do artefato, porque precisa do seu login.)
> 2. Abra o terminal em qualquer lugar (ex.: na pasta Documentos), rode `claude` e mande:
>    **"Siga a seção 0 deste arquivo para montar o projeto: [arraste ou cole o caminho do diagnostico-vhs-vercel.md]"**
> 3. O Claude Code cria a pasta do projeto sozinho e vai pedir para você colar o HTML do artefato.
> 4. Deixe o Chrome aberto com a extensão **Claude in Chrome** conectada e você logado no **GitHub** e na **Vercel**. O Claude Code cria o repositório e o projeto na Vercel pelo navegador; você só cola as chaves secretas quando ele pedir e aprova o deploy.
> 5. Antes de começar, revise a seção **5. ICP**: os números ali são uma proposta e precisam bater com o cliente que a VHS realmente quer atender.

---

## 0. Instruções para o Claude Code

**Primeiro passo — preparar a pasta:**

1. Crie a pasta `diagnostico-vhs` no diretório atual (se já existir, pergunte antes de usar) e trabalhe sempre dentro dela.
2. Copie este documento para `diagnostico-vhs/docs/diagnostico-vhs-vercel.md`.
3. Peça ao dono para colar o HTML completo do artefato atual e salve como `diagnostico-vhs/docs/artefato-original.html`. Confira se o arquivo contém a função `calc()` e o objeto `EX`; se faltar algo, peça de novo antes de seguir.
4. Rode `git init`, crie o `.gitignore` (com `.env*.local`, `node_modules`, `.vercel`) e faça o primeiro commit só com a pasta `docs/`.
5. Crie o projeto Next.js dentro dessa mesma pasta (`npx create-next-app@latest . --ts --app --eslint --no-src-dir`, aceitando manter a pasta `docs/`).

**Depois:**

- **Fonte da verdade da lógica:** `docs/artefato-original.html`. Extraia `calc()`, `checks()`, `payload()`, `RULES`, `STEPS`, `PPS` e `EX` dele **sem alterar fórmulas**. Se algo no artefato contradizer este documento em cálculo, vale o artefato; em fluxo, layout, armazenamento e ICP, vale este documento.
- **Comece pela seção 12** (perguntas ao dono). Não invente números de prova social nem limites de ICP diferentes da seção 5 sem confirmação.
- **Monte o plano em tarefas** e siga a ordem: (1) port da lógica para `lib/diagnostico.ts` + teste automatizado comparando com os valores de `EX`; (2) API e ICP com testes; (3) front em formato de conversa; (4) integração com a planilha; (5) deploy.
- **Testes:** crie testes (Vitest) para `calc()`, para o ICP (casos da seção 11) e para o parse da resposta da IA. Rode `npm run build` e os testes antes de cada commit.
- **Rodar local:** use `.env.local` (nunca commitado; inclua `.env.example` sem valores). Sem `ANTHROPIC_API_KEY`, a rota deve funcionar em modo "sem IA" para dar para testar o resto.
- **Passos que só o dono faz** (pare e peça, com instruções curtas de onde clicar): criar a chave da Anthropic, criar a planilha e publicar o Apps Script (autorização do Google), estar logado no GitHub e na Vercel no Chrome, e **colar os valores secretos** (chave da API, token, URL do webhook) nos campos quando você indicar. Gere o `Code.gs` pronto para ele colar.
- **GitHub e Vercel pelo navegador (Claude in Chrome):** use a integração do Claude Code com o Chrome (extensão Claude in Chrome instalada e conectada; no Claude Code, comando `/chrome`). O dono precisa estar logado no GitHub e na Vercel no Chrome dele.
  1. **GitHub:** abra github.com/new e crie o repositório **privado** `diagnostico-vhs` (sem README, sem .gitignore, sem licença). Confirme o nome com o dono antes de clicar em "Create repository".
  2. **Enviar o código:** no terminal, `git remote add origin <url do repo>` e `git push -u origin main`. Se o git pedir autenticação, use `gh auth login --web` (o dono aprova no navegador) ou o login do Git Credential Manager. Nunca peça nem digite senha.
  3. **Vercel:** abra vercel.com/new, clique em importar o repositório `diagnostico-vhs` (se o GitHub não aparecer, siga o fluxo "Install GitHub App" e peça ao dono para aprovar o acesso só a esse repositório).
  4. **Variáveis de ambiente:** antes do primeiro deploy, na tela de import (ou em Settings → Environment Variables), crie os **nomes** das variáveis da seção 2. **Os valores secretos o dono cola**; você só aponta o campo. `VHS_WHATSAPP` você pode preencher.
  5. Clique em **Deploy** só depois de o dono confirmar. Espere terminar, abra a URL gerada e siga para a lista da seção 11.
  6. Daqui em diante, cada `git push` na `main` publica sozinho.
- **Ao final:** rode a lista da seção 11 na URL de produção com um envio de teste, mostre a linha gravada na planilha, e apague (ou marque como `TESTE`) as linhas de teste.

---

## 1. Contexto e objetivo

O artefato atual é um formulário de diagnóstico econômico-financeiro em 9 etapas (Perfil → Receitas → Custos variáveis → Despesas fixas → Capital de giro → Dívidas → Retiradas → Gestão PPS → Resultado). Ele calcula score 0–100, classificação (Crítico / Risco / Atenção / Saudável), indicadores, DRE gerencial, alertas, e pede para a IA redigir um relatório.

**Por que o artefato sozinho não serve para captar clientes:**

| Limitação do artefato | Consequência |
|---|---|
| Dados ficam só no `localStorage` do navegador de quem preenche | A VHS não tem uma base com os leads |
| A IA (`window.claude.use('sample')`) só funciona para quem abre logado numa conta Claude | O lead comum não recebe o relatório |
| O lead só chega se a pessoa clicar em "Enviar pelo WhatsApp" | Quem não clica é perdido |
| Não existe triagem | Todo mundo chega igual, sem saber quem vale a ligação |

**Objetivo do projeto:** colocar o diagnóstico num site próprio na Vercel que:

1. Mantém a mesma experiência e os mesmos cálculos do artefato.
2. Gera o relatório da IA para **qualquer** visitante (chamada feita pelo servidor).
3. Salva **todo** diagnóstico concluído numa planilha (Google Sheets, que abre e exporta como Excel).
4. Classifica cada lead contra o **ICP** da VHS e escreve na planilha **se e quando** a equipe deve entrar em contato.

---

## 2. Arquitetura

```
Visitante ──► Site (Next.js na Vercel)
                 │  formulário 9 etapas (cálculo ao vivo no navegador, igual ao artefato)
                 │
                 └─► POST /api/diagnostico
                        1. valida dados + anti-spam
                        2. RECALCULA score/indicadores no servidor (mesmo código)
                        3. calcula ICP (tier A/B/C + ação)
                        4. chama a API da Anthropic → relatório em JSON
                        5. grava 1 linha na planilha (Google Apps Script webhook)
                        6. devolve relatório para a tela
```

**Stack:**

- **Next.js (App Router) + TypeScript**, deploy na **Vercel** (plano gratuito resolve).
- **API da Anthropic** (`@anthropic-ai/sdk`), chamada **só no servidor**. Modelo: um Sonnet atual (ex.: `claude-sonnet-5-5`; confira o nome vigente em docs.claude.com).
- **Google Sheets** como base de leads, gravado via **Google Apps Script publicado como Web App** (é o caminho mais simples: sem service account, sem OAuth). Planilha pode ser baixada como `.xlsx` a qualquer momento.
- Sem banco de dados neste primeiro momento. Se o volume crescer, migrar para Supabase sem mudar o front.

**Variáveis de ambiente (Vercel → Settings → Environment Variables):**

| Nome | Para quê |
|---|---|
| `ANTHROPIC_API_KEY` | Chave da API da Anthropic (console.anthropic.com). É paga por uso. |
| `SHEETS_WEBHOOK_URL` | URL do Web App do Apps Script |
| `SHEETS_WEBHOOK_TOKEN` | Segredo compartilhado entre o site e o Apps Script |
| `VHS_WHATSAPP` | Número da VHS para o botão de WhatsApp (o mesmo que já está no artefato) |

Nenhuma chave pode ir para o código do navegador.

---

## 3. Estrutura de pastas sugerida

```
/app
  page.tsx                 → formulário (port do artefato)
  obrigado/page.tsx        → (opcional) tela de resultado com link compartilhável
  api/diagnostico/route.ts → endpoint descrito na seção 2
/lib
  diagnostico.ts           → calc(), checks(), constantes STEPS/PPS (extraídos do artefato, SEM mudar a lógica)
  icp.ts                   → regras do ICP (seção 5), tudo configurável no topo do arquivo
  prompt.ts                → RULES + payload() da IA (seção 6)
  sheets.ts                → envio para o Apps Script
/apps-script
  Code.gs                  → script da planilha (seção 4)
```

**Regra importante:** `lib/diagnostico.ts` é **um só código** usado no navegador (prévia ao vivo) e no servidor (valor oficial). O servidor nunca confia no score que veio do navegador.

---

## 4. Planilha de leads

### 4.1 Aba `Leads` — colunas (nesta ordem)

> Somar duas colunas no início, antes de "Data/hora": **ID** (UUID do lead) e **Status do funil** (`Parcial` / `Completo`). Ver seção 7.3.

| # | Coluna | Origem |
|---|---|---|
| 1 | Data/hora | servidor |
| 2 | Tier ICP | `A`, `B` ou `C` |
| 3 | Pontos ICP | 0–100 |
| 4 | **Ação** | texto do que fazer (ver 5.3) |
| 5 | **Prazo de contato** | data limite calculada |
| 6 | Status | começa em `Novo` (equipe muda para `Contatado`, `Reunião marcada`, `Cliente`, `Perdido`) |
| 7 | Motivo do ICP | resumo dos critérios que pontuaram/desqualificaram |
| 8 | Responsável | nome de quem preencheu |
| 9 | Empresa | |
| 10 | CNPJ | |
| 11 | WhatsApp | normalizado (só dígitos, com 55) |
| 12 | Link WhatsApp | `https://wa.me/55...` pronto para clicar |
| 13 | E-mail | |
| 14 | Cidade/UF | |
| 15 | Segmento | |
| 16 | Atividade | |
| 17 | Regime tributário | |
| 18 | Anos de operação | |
| 19 | Funcionários | |
| 20 | Faturamento médio/mês | número |
| 21 | Resultado operacional/mês | número |
| 22 | Score | 0–100 |
| 23 | Classificação | Crítico / Risco / Atenção / Saudável |
| 24 | Travas de segurança | |
| 25 | Nota Gestão PPS | |
| 26 | Alertas | separados por `; ` |
| 27 | Confiança dos dados | Alta / Média / Baixa |
| 28 | Resumo da IA | `resumo` do relatório |
| 29 | Prioridades da IA | as 3 prioridades em uma célula |
| 30 | Consentimento LGPD | `Sim` + data/hora |
| 31 | Origem (UTM) | `utm_source/utm_campaign` da URL, se houver |
| 32 | JSON completo | todos os dados brutos (para auditoria/reprocessar) |

Na planilha: congelar a linha 1, filtro ativo, e **formatação condicional** na coluna Tier (A = verde, B = amarelo, C = cinza). Criar um modo de exibição filtrado "Contatar hoje" (Tier A + Status Novo).

### 4.2 Apps Script (`apps-script/Code.gs`)

```javascript
const TOKEN = 'COLE_AQUI_O_MESMO_VALOR_DE_SHEETS_WEBHOOK_TOKEN';
const ABA = 'Leads';

function doPost(e) {
  try {
    const body = JSON.parse(e.postData.contents);
    if (body.token !== TOKEN) return out({ ok: false, erro: 'token' });
    const sh = SpreadsheetApp.getActiveSpreadsheet().getSheetByName(ABA);
    // body.linha: array na ordem das colunas; coluna 1 = ID (ver seção 7.3)
    const id = body.linha[0];
    const ids = sh.getRange(1, 1, sh.getLastRow(), 1).getValues().flat();
    const i = ids.indexOf(id);
    if (i > 0) {
      sh.getRange(i + 1, 1, 1, body.linha.length).setValues([body.linha]); // lead parcial vira completo
    } else {
      sh.appendRow(body.linha);
    }
    return out({ ok: true });
  } catch (err) {
    return out({ ok: false, erro: String(err) });
  }
}

function out(o) {
  return ContentService.createTextOutput(JSON.stringify(o))
    .setMimeType(ContentService.MimeType.JSON);
}
```

**Publicar:** na planilha → Extensões → Apps Script → colar o código → Implantar → Nova implantação → tipo "App da Web" → Executar como: **eu** → Quem tem acesso: **Qualquer pessoa** → copiar a URL para `SHEETS_WEBHOOK_URL`. (O token é o que impede terceiros de gravar.)

No `lib/sheets.ts`, fazer `fetch(URL, { method: 'POST', body: JSON.stringify({ token, linha }), redirect: 'follow' })` e tratar `ok: false`.

---

## 5. ICP — quem vale a ligação

> ⚠️ **Proposta inicial.** Os limites abaixo são um ponto de partida para um escritório contábil/consultoria que vende devolutiva, BPO financeiro e consultoria. **Confirme com a VHS antes de publicar.** Todos os números ficam em constantes no topo de `lib/icp.ts` para ajustar sem mexer na lógica.

### 5.1 Desqualificadores (vão direto para Tier C)

- Regime **MEI**.
- Faturamento médio mensal **abaixo de R$ 10.000**.
- WhatsApp e e-mail inválidos ao mesmo tempo (não tem como contatar).
- Campos preenchidos com lixo (ex.: "teste", "asdf", faturamento absurdo como R$ 999.999.999).

### 5.2 Pontuação (0–100)

| Critério | Regra | Pontos |
|---|---|---|
| **Porte (faturamento médio/mês)** | R$ 10–30 mil | 10 |
| | R$ 30–80 mil | 25 |
| | R$ 80 mil–1 milhão | 30 |
| | acima de R$ 1 milhão | 20 (pode já ter estrutura própria) |
| **Regime** | Simples, Presumido ou Real | 10 |
| | "Não sei" | 15 (sinal forte de dor de gestão) |
| **Equipe** | 1–4 funcionários | 5 |
| | 5 ou mais | 10 |
| **Dor financeira (classificação)** | Risco ou Atenção | 20 (tem problema e ainda tem fôlego para contratar) |
| | Crítico | 12 (dor alta, mas pode não ter caixa) |
| | Saudável | 5 |
| **Gestão PPS** | nota abaixo de 50 | 15 (precisa de processo, rotina, sistema) |
| | 50–74 | 8 |
| **Alertas de mistura PF/PJ** | conta não separada **ou** empresa paga contas pessoais | 5 |
| **Região** | cidade na lista `CIDADES_ATENDIDAS` (ex.: Imperatriz/MA e região) | 10 |
| | fora da lista | 0 (atendimento remoto continua possível) |
| **Confiança dos dados** | Baixa | −5 |

Limitar o total entre 0 e 100.

### 5.3 Tier → o que gravar em **Ação** e **Prazo de contato**

| Tier | Pontos | Ação (texto na planilha) | Prazo |
|---|---|---|---|
| **A — Contatar já** | ≥ 70 | "LIGAR/WHATSAPP EM ATÉ 24H — oferecer reunião de devolutiva gratuita. Abrir pela prioridade nº 1 da IA." | data/hora + 24h |
| **B — Nutrir** | 45–69 | "Enviar devolutiva por WhatsApp em até 3 dias e convidar para a reunião. Se não responder, follow-up em 7 dias." | + 3 dias |
| **C — Fora do ICP** | < 45 ou desqualificado | "Não priorizar. Só mensagem de agradecimento com o relatório; entra em lista de conteúdo." | — |

A coluna **Motivo do ICP** deve explicar em uma linha, por exemplo:
`Fat. R$ 85 mil (+30) · Simples (+10) · 5 func. (+10) · Risco (+20) · PPS 33 (+15) · Imperatriz (+10) = 95`

### 5.4 Aviso imediato para Tier A (opcional, fase 2)

Quando cair um Tier A, mandar aviso para a equipe: o jeito mais simples é o próprio Apps Script enviar um e-mail com `MailApp.sendEmail(...)` quando a linha tiver Tier `A`. WhatsApp automático exige API oficial (Z-API, Evolution, Meta Cloud API) e fica para depois.

---

## 6. Relatório da IA

- **Reaproveitar o prompt `RULES` do artefato sem mudar a essência** (consultor sênior da VHS, só usar números do JSON, não citar leis/alíquotas, no máximo 3 prioridades, sem passo a passo, não prometer resultados, responder só em JSON no formato `{resumo, achados, dimensoes, riscos, prioridades}`).
- Reaproveitar a função `payload()` como está: ela **não envia nome, CNPJ, e-mail nem WhatsApp** para a IA. Manter assim.
- Chamada no servidor com `@anthropic-ai/sdk`, `max_tokens` ~2000, temperatura baixa. Fazer `JSON.parse` com tratamento de erro; se vier texto em volta, extrair o primeiro bloco `{...}`.
- **Se a IA falhar ou demorar mais de ~25 s:** salvar o lead mesmo assim (colunas da IA ficam "falhou — gerar manualmente") e mostrar ao visitante o painel completo com a mensagem "Seu relatório será enviado pela equipe da VHS". **Nunca perder o lead por causa da IA.**
- Ordem no endpoint: calcular → ICP → IA → **gravar planilha** → responder. Se a planilha falhar, logar o JSON completo no log da Vercel (`console.error`) para não perder o dado.
- Configurar `export const maxDuration = 60` na rota (limite de tempo da função na Vercel).

---

## 7. Experiência: formulário em formato de conversa

**Referência visual e de fluxo:** https://aplicacao.destraveescale.com.br/ (abra no navegador para ver ao vivo). Em vez de páginas com muitos campos, o formulário vira uma **conversa**: um consultor (foto + balão) faz uma pergunta de cada vez e a resposta da pessoa aparece como balão do lado direito.

### 7.1 Elementos a copiar

- **Barra superior escura** com a logo da VHS à esquerda, um **stepper de bolinhas** no centro (uma por bloco) e o contador **"X de N"** à direita. Linha fina na cor de destaque embaixo da barra.
- **Área central estreita** (~560 px), fundo claro, balões cinza-claro para o consultor e balões na cor de destaque para as respostas.
- **Avatar** redondo do consultor da VHS ao lado das mensagens dele.
- **Indicador "digitando…"** (três pontinhos) por ~600–900 ms antes de cada mensagem nova.
- **Abertura com gancho + prova:** 1º balão com o benefício e um número real da VHS (ex.: quantas empresas já atendeu, há quantos anos atua — **só usar números verdadeiros que a VHS fornecer**). 2º balão com o tempo estimado e o aviso de uso dos dados + link da Política de Privacidade. Botão **"Bora começar"**.
- **Campo de resposta** aparece logo abaixo da pergunta, com rótulo pequeno em caixa alta (ex.: `NOME COMPLETO`), placeholder, e botão redondo de enviar (↑). Enter envia.
- Perguntas de opção (segmento, regime, escala PPS) viram **botões/chips** clicáveis, sem digitar.
- Rodapé fixo: "Ao continuar, você concorda com a Política de Privacidade".
- Respostas já dadas podem ser **editadas** clicando no balão.
- No celular: tela cheia, campo de resposta fixo perto do teclado, stepper mais compacto.

### 7.2 Como encaixar ~40 campos numa conversa sem cansar

1. **Contato e perfil primeiro** (nome, empresa, WhatsApp, cidade, segmento, regime, faturamento médio). Assim que essas respostas chegam, o servidor **grava um lead parcial** na planilha (ver 7.3). Quem desiste no meio continua sendo um lead.
2. **Números agrupados em "cartões" dentro do chat**: em vez de 1 pergunta por campo de dinheiro, o consultor manda um balão ("Agora os custos que sobem e descem com as vendas, média por mês 👇") e logo abaixo aparece um cartão compacto com os 4–6 campos daquele bloco + botão "Pronto". Cada bloco = 1 bolinha do stepper.
3. **Dívidas como conversa:** "Sua empresa tem alguma dívida hoje?" → Não / Sim. Se sim, cartão de dívida + "Tem mais alguma?".
4. **Gestão PPS:** uma afirmação por balão com 4 chips (Não existe · Raramente · Com falhas · Sempre). Rápido de tocar no celular.
5. **Microfeedback** entre blocos, usando o cálculo ao vivo: "Boa! Já dá pra ver sua margem de contribuição: 47%. Faltam 3 blocos." Isso mantém a pessoa engajada.
6. **Final:** balão "Gerando seu diagnóstico…", depois o **score com a régua de 4 zonas** (o mesmo visual do artefato) dentro do chat, e em seguida o relatório da IA, o painel e o botão de agendar a devolutiva/WhatsApp.
7. Stepper sugerido (8 bolinhas): Você → Empresa → Receitas → Custos variáveis → Despesas fixas → Caixa → Dívidas e retiradas → Gestão.

### 7.3 Lead parcial

- Rota extra `POST /api/lead-parcial`, chamada uma vez quando o bloco de contato/perfil termina. Grava a linha com **Status do funil = `Parcial`** e um `id` (UUID) que o front guarda.
- Ao concluir, `/api/diagnostico` recebe o mesmo `id` e o Apps Script **atualiza a mesma linha** (procura o id na coluna) para `Completo`, em vez de criar outra.
- Lead parcial também passa pelo ICP com o que já se sabe (porte, regime, região), e recebe a ação "Parcial — mandar WhatsApp perguntando se quer ajuda para terminar o diagnóstico".
- Acrescentar na planilha (seção 4.1) as colunas **ID** (primeira coluna) e **Status do funil** (`Parcial` / `Completo`). No Apps Script, `doPost` deve: se já existir linha com aquele ID → `getRange(...).setValues(...)`; senão → `appendRow`.

---

## 8. Outras mudanças em relação ao artefato

1. **Começar em branco.** Tirar o carregamento automático dos dados de exemplo (manter o botão "ver um exemplo" se quiser, mas exemplo **nunca** é enviado para a planilha).
2. O fim da conversa tem o botão principal **"Gerar meu diagnóstico completo"**, que chama `/api/diagnostico`. O cálculo ao vivo continua rodando por trás (para o microfeedback da seção 7.2).
3. Antes desse botão, **checkbox obrigatório de consentimento** (LGPD):
   "Autorizo a VHS Soluções Contábeis e Empresariais a usar os dados informados para gerar meu diagnóstico e entrar em contato comigo sobre ele." + link para uma página curta de privacidade.
4. Validação de WhatsApp (DDD + 8/9 dígitos) e e-mail no front e no servidor.
5. Manter o botão **"Enviar pelo WhatsApp para a VHS"** como opção secundária depois do resultado.
6. Capturar `utm_source`, `utm_medium`, `utm_campaign` da URL e mandar junto (para saber qual anúncio/post trouxe o lead).
7. Manter o `localStorage` só como rascunho, para a pessoa não perder o que digitou se fechar a aba.
8. Do visual do artefato, manter a fonte Geist e a régua de score de 4 zonas com ponteiro laranja; o resto segue o layout de conversa da seção 7.

---

## 9. Segurança, anti-spam e LGPD

- **Anti-spam:** campo honeypot escondido (se vier preenchido, responder 200 e não gravar) + limite simples por IP (ex.: 5 envios por hora). Se aparecer abuso, adicionar Cloudflare Turnstile.
- **Validação no servidor** de todos os campos numéricos (não negativos, limites razoáveis) antes de chamar a IA. Cada chamada da IA custa dinheiro.
- Chaves só em variáveis de ambiente. Nada de chave no repositório.
- A planilha deve ficar **restrita à equipe da VHS** (não compartilhar por link público).
- Página `/privacidade` curta: quais dados são coletados, para quê, quem acessa, como pedir exclusão (e-mail/WhatsApp da VHS).
- Manter no resultado o aviso já existente: diagnóstico gerencial com dados informados, não é auditoria, laudo contábil nem parecer tributário.

---

## 10. Passo a passo de entrega

1. Criar a planilha com a aba `Leads` e os cabeçalhos da seção 4.1.
2. Colar e publicar o Apps Script; anotar a URL e o token.
3. Criar o projeto Next.js, portar o artefato para `app/page.tsx` e extrair a lógica para `lib/diagnostico.ts` **sem alterar fórmulas**.
4. Implementar `lib/icp.ts`, `lib/prompt.ts`, `lib/sheets.ts` e a rota `/api/diagnostico`.
5. Criar o repositório no GitHub e importar na Vercel **pelo Chrome**, seguindo a seção 0 → dono cola os secrets → deploy.
6. (Opcional) Apontar um domínio, ex.: `diagnostico.vhs...com.br`.
7. Rodar os testes da seção 11.

---

## 11. Critérios de aceite (testar antes de divulgar)

- [ ] Preencher com os **dados de exemplo do artefato** dá **o mesmo score e a mesma classificação** que o artefato original.
- [ ] Um envio gera **exatamente 1 linha** na planilha, com todas as colunas preenchidas.
- [ ] Empresa de R$ 85 mil/mês, Simples, 5 funcionários, classificação Risco, PPS baixo, Imperatriz → **Tier A**, prazo 24h.
- [ ] MEI com R$ 6 mil/mês → **Tier C** com motivo "Desqualificado: MEI".
- [ ] Com `ANTHROPIC_API_KEY` inválida de propósito, o lead **continua sendo salvo** e o visitante vê o painel.
- [ ] Sem marcar o consentimento, não envia.
- [ ] Honeypot preenchido não grava nada.
- [ ] Funciona bem no celular (a maioria dos leads virá do Instagram/WhatsApp).
- [ ] Quem para depois do bloco de contato aparece na planilha como `Parcial`; quem termina atualiza a **mesma linha** para `Completo`.
- [ ] O fluxo em conversa tem a mesma sensação da referência (digitando…, balões, stepper, "X de N").
- [ ] Nenhuma chave aparece no código-fonte do navegador.

---

## 12. Antes de começar, o Claude deve confirmar com o dono do projeto

1. Os limites do ICP (seção 5): faixa de faturamento ideal, se aceita MEI, quais cidades contam como "região".
2. Quem recebe o aviso de Tier A (e-mail) e quem é o responsável padrão pelos contatos.
3. Nome do domínio/subdomínio, se houver.
4. Foto e nome do consultor da VHS que vai aparecer no chat, e os números reais para o balão de abertura.
5. Se já existe conta na Anthropic (API) e no Google Workspace/Gmail que vai ser dono da planilha.
