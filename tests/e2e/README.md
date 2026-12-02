# Teste de ponta a ponta (conversa completa no celular)

Percorre o chat inteiro num iPhone simulado (Playwright), com os mesmos números do exemplo do
artefato, e confere que o score na tela é 30. **Grava um lead de verdade** se apontar para a
produção: depois, marque a linha como `TESTE` na planilha ou apague.

```bash
node tests/e2e/conversa.cjs http://localhost:3000 /tmp/vhs-e2e
```
