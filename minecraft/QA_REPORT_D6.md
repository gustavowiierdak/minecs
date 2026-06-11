# QA Report - MiniCraft mc-35

## Status
REPROVADO

## Resumo da revisao
- `Observacao`: o servidor implementa corretamente o estado por jogador para `spree`, `multiKill` e `lastKillTs`, em `server.js:87`.
- `Observacao`: na morte, o matador recebe os incrementos e mapeamentos esperados de spree e multikill, e os sons sao enviados apenas para o `ws` do matador em `server.js:142`, `server.js:157` e `server.js:162`.
- `Observacao`: a vitima tem `spree`, `multiKill` e `lastKillTs` resetados corretamente em `server.js:182`.
- `Observacao`: o cliente possui o mapa `ANNOUNCE_SOUNDS` com as 7 chaves exigidas e URLs corretas, incluindo `ut-dominating_7waIDNZ.mp3` e `Monsterkill.mp3`, em `index.html:1391`.
- `Observacao`: `playAnnouncements()` encadeia a fila sem sobreposicao via `src.onended`, em `index.html:1490` e `index.html:1508`.
- `Observacao`: o handler `m.type === 'announce'` existe no `onmessage`, em `index.html:1208`.
- `Observacao`: a AWP tenta tocar `awp_02.mp3` em `gunSound()`, em `index.html:1439` e `index.html:1533`.
- `Bloqueante`: os sons de announce nao sao preloaded no `init`. Eles so sao carregados sob demanda em `playNextAnnouncement()`, o que falha o criterio explicito de preload no init.

## Cenarios de teste
- Validar kill spree nas contagens `3`, `4`, `5` e `8`.
- Validar multi-kill dentro da janela de `4000ms` para `double-kill`, `triple-kill` e `rampage`.
- Confirmar que apenas o matador recebe `announce`.
- Confirmar que a vitima reseta spree e multikill na morte seguinte.
- Confirmar que `AWP` usa `awp_02.mp3`.
- Confirmar que `announce` nao sobrepoe audios quando chegam duas chaves na mesma mensagem.
- Confirmar preload dos audios de announce logo no init.

## Casos de erro
- Audio de announce ainda nao carregado quando chega o primeiro evento `announce`.
- Arquivo MP3 de announce ausente ou com erro de fetch.
- Sequencia de duas ou mais announces no mesmo payload.

## Casos de borda
- Matar varios jogadores em sequencia curta no primeiro momento apos entrar.
- Receber `killing-spree` e `double-kill` no mesmo evento.
- Receber announce enquanto outro announce ainda toca.

## Riscos de seguranca
- `Observacao`: nao identifiquei risco novo de seguranca relevante nesta demanda. O fluxo trata apenas estado de announcer e audio local.

## Problemas encontrados
- `Bloqueante`: preload de announce no init nao foi implementado. O criterio pedia preload dos sons de announce no init, mas o codigo apenas inicializa `soundBuffers/soundLoads` em `index.html:1400`; a carga real dos arquivos acontece sob demanda em `index.html:1497`, quando um announce ja chegou.
- `Observacao`: a sintaxe de `server.js` esta valida. `node --check server.js` passou sem erro.
- `Observacao`: nao encontrei erro JS obvio nas secoes inspecionadas de `index.html`, mas nao houve execucao no navegador nesta sessao.

## Testes faltantes
- Nao executei o cliente no navegador.
- Nao validei auditivamente o encadeamento real dos announces.
- Nao validei em runtime se a primeira announce sofre atraso perceptivel por falta de preload.

## Sugestoes de melhoria
- Preloadar todos os `ANNOUNCE_SOUNDS` no caminho de `init` ou no primeiro gesto do usuario, assim como ja acontece com sons de arma.
- Se quiser reduzir latencia da primeira announce, aquecer explicitamente os buffers antes do primeiro kill.

## Veredito final
- REPROVADO.
- Motivo: um criterio de aceite explicito nao foi cumprido. Os sons de announce nao sao preloaded no `init`; sao carregados apenas sob demanda quando `playAnnouncements()` ja foi acionado.
