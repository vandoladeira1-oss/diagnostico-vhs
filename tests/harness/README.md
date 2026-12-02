# Gerar os valores de referência a partir do artefato

`fixtures/artefato.json` é gerado rodando o próprio `docs/artefato-original.html` no Chromium
(Playwright), com as funções expostas no `window`. Para regerar:

1. Crie `tests/harness/page.html` a partir de `docs/artefato-original.html`, trocando
   `render();preview();\n}` (o fim do script) por
   `window.__t={calc,checks,payload,sendText,S:()=>S,setS:x=>{S=Object.assign(S,x)}};\nrender();preview();\n}`.
2. Em `tests/harness`: `node gen.cjs ./cases.cjs ../fixtures/artefato.json`
