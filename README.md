# Diagnóstico Financeiro VHS

Site do diagnóstico econômico-financeiro da VHS Soluções Contábeis e Empresariais, em formato de
conversa. Cada diagnóstico vira uma linha numa planilha Google, já classificada pelo ICP
(Tier A/B/C), com o que fazer e até quando.

Especificação completa: [`docs/diagnostico-vhs-vercel.md`](docs/diagnostico-vhs-vercel.md).
Artefato original (fonte da verdade dos cálculos): [`docs/artefato-original.html`](docs/artefato-original.html).

## Como funciona

```
Visitante → conversa (app/chat) ──► POST /api/lead-parcial   (ao terminar o bloco "Empresa")
                               └──► POST /api/diagnostico    (ao final)
                                      1. valida + anti-spam (honeypot, 5 envios/hora por IP)
                                      2. recalcula score/indicadores no servidor (lib/diagnostico.ts)
                                      3. ICP (lib/icp.ts)
                                      4. relatório da IA (lib/ia.ts) — se falhar, o lead é salvo mesmo assim
                                      5. grava na planilha (lib/sheets.ts → apps-script/Code.gs)
```

| Arquivo | O que é |
|---|---|
| `lib/diagnostico.ts` | `calc()`, `checks()`, `sendText()` portados do artefato **sem mudar fórmulas** |
| `lib/prompt.ts` | `RULES` e `payload()` da IA (não envia nome, CNPJ, e-mail, WhatsApp) + leitura da resposta |
| `lib/icp.ts` | Regras do ICP. **Todos os números ficam no objeto `ICP` no topo do arquivo.** |
| `lib/config.ts` | Nome e foto do consultor, prova social, logo, WhatsApp |
| `app/chat/roteiro.ts` | Ordem das perguntas e o que o consultor fala em cada uma |
| `apps-script/Code.gs` | Script da planilha (grava/atualiza pelo ID, avisa Tier A por e-mail) |

### ICP (definido com o dono, dez/2026)

- Desqualifica (Tier C): MEI, faturamento < R$ 10 mil/mês, WhatsApp e e-mail inválidos, dados de teste/lixo.
- Faturamento: R$ 10–30 mil = 10 pts; **acima de R$ 30 mil = 30 pts** (faixa ideal).
- Regime conhecido 10 · "Não sei" 15 · 1–4 func. 5 · 5+ func. 10 · Risco/Atenção 20 · Crítico 12 · Saudável 5 ·
  PPS < 50 = 15 · PPS 50–74 = 8 · mistura PF/PJ 5 · cidade (Brasil todo) 10 · confiança baixa −5.
- **A ≥ 70** (contatar em 24h) · **B 45–69** (3 dias) · **C < 45**.

## Rodar no computador

```bash
npm install
cp .env.example .env.local   # preencha o que tiver; sem chave da Anthropic roda em modo "sem IA"
npm run dev                  # http://localhost:3000
npm test                     # testes (cálculo = artefato, ICP, IA, API, Apps Script)
npm run build
```

## Colocar no ar (passos do dono)

### 1. Planilha + Apps Script (≈ 5 min)
1. Crie uma planilha nova no Google Sheets com a conta que vai ser dona dos leads.
2. **Extensões → Apps Script**. Apague o que tiver e cole o conteúdo de `apps-script/Code.gs`.
3. Na linha `const TOKEN = '...'`, troque pelo valor gerado para `SHEETS_WEBHOOK_TOKEN` (uma senha longa e aleatória).
4. Salve. Escolha a função **configurarPlanilha** e clique em **Executar** (autorize quando o Google pedir).
   Isso cria as abas **Leads** e **Contatar hoje** (Tier A + Status Novo).
5. **Implantar → Nova implantação → App da Web** · Executar como: **Eu** · Quem pode acessar: **Qualquer pessoa** → Implantar.
6. Copie a URL que termina em `/exec`: ela vai em `SHEETS_WEBHOOK_URL`.
7. Não compartilhe a planilha por link público; só com a equipe.

### 2. Chave da Anthropic
console.anthropic.com → **API Keys → Create Key**. É paga por uso (centavos por diagnóstico).
O site usa o modelo `claude-sonnet-5-5` com esforço baixo (resposta rápida).

### 3. Vercel
1. vercel.com/new → importe o repositório `diagnostico-vhs` (se o GitHub não aparecer, clique em
   "Install GitHub App" e libere só esse repositório).
2. Antes do Deploy, em **Environment Variables**, crie:

| Nome | Valor |
|---|---|
| `ANTHROPIC_API_KEY` | a chave do passo 2 |
| `SHEETS_WEBHOOK_URL` | a URL `/exec` do passo 1 |
| `SHEETS_WEBHOOK_TOKEN` | o mesmo valor colado no `Code.gs` |
| `VHS_WHATSAPP` | `5599985051553` |

3. **Deploy**. Depois disso, cada `git push` na `main` publica sozinho.

### 4. Conferir em produção (seção 11 da especificação)
Faça um diagnóstico de teste pelo celular, confira a linha na planilha e depois mude o Status dela para
`TESTE` (ou apague). Script automático: `tests/e2e/README.md`.

## Pendências (dados que a VHS ainda vai mandar)
- Nome e foto do consultor do chat → `lib/config.ts` (`consultor`) + foto em `public/`.
- Números reais para a prova social do balão de abertura → `lib/config.ts` (`provaSocial`).
- Logo → `public/` + `lib/config.ts` (`logo`).
- Domínio próprio (hoje: `*.vercel.app`).
