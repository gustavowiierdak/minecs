# QA Report - MiniCraft mc-19

## Resumo da revisao
- `Observacao`: o servidor esta configurado corretamente para servir audio. O MIME inclui `.mp3` e `.ogg` em `server.js:11`.
- `Observacao`: o cliente carrega os buffers de AK e reload por `fetch + decodeAudioData`, com fallback sintetizado quando `playBuffer` nao recebe buffer valido ou falha em tocar, em `index.html:1156`, `index.html:1183`, `index.html:1204` e `index.html:1225`.
- `Observacao`: a AK usa o arquivo de audio quando disponivel; M4, Deagle e AWP continuam no synth porque apenas `weapon?.id === 'ak'` tenta o buffer dedicado em `index.html:1204`.
- `Observacao`: o som de reload toca uma vez por recarga. `startReload()` retorna cedo se `state.reloading` ja estiver ativo e so chama `reloadSound()` na transicao para recarregando em `index.html:721`.
- `Importante`: o primeiro audio antes do primeiro gesto do usuario nao quebra o jogo, mas tambem nao e garantido tocar. `ensureAudioCtx()` chama `resume()` sem `await`, entao eventos remotos ou tentativas precoces podem ficar silenciosos e cair no catch, o que e aceitavel para autoplay mas merece entendimento claro em `index.html:1151`.
- `Sugestao`: se os arquivos de audio faltarem, o fallback sintetizado evita ficar mudo, mas o preload volta a tentar `fetch` em chamadas futuras porque o erro nao e memoizado. Isso pode gerar tentativas repetidas de rede em `index.html:1159` e `index.html:1203`.

## Cenarios de teste
- Entrar no jogo e confirmar que nenhum erro de audio aparece antes do primeiro clique.
- Disparar com AK e confirmar uso do arquivo MP3.
- Disparar com M4, Deagle e AWP e confirmar que continuam com som sintetizado, sem usar o arquivo da AK.
- Recarregar uma arma com `R` e confirmar um unico som por recarga.
- Segurar disparo automatico com AK e confirmar que o som nao some nem trava o gameplay.
- Caminhar, parar, pular e sprintar para validar passos so no chao, pausa parado/no ar e ritmo mais rapido no sprint.
- Revalidar HUD, reload, scope, recoil e demais features de D1/D2 enquanto os sons tocam.

## Casos de erro
- Arquivo MP3 ausente ou `fetch` com erro de rede.
- Audio bloqueado pelo navegador antes do primeiro gesto do usuario.
- Disparo remoto recebido antes do jogador local interagir com a pagina.
- Reload iniciado com contexto de audio ainda suspenso.

## Casos de borda
- Primeiro tiro logo apos entrar no jogo, antes de o preload terminar.
- Varias recargas consecutivas em armas diferentes.
- Sprint alternando rapidamente com caminhada para verificar ritmo dos passos.
- Rajadas longas de AK enquanto passos tocam.
- Perda de pointer lock no meio de sons de tiro ou reload.

## Riscos de seguranca
- `Observacao`: nao identifiquei risco novo de seguranca relevante nesta demanda. O audio e carregado de caminhos locais fixos (`/sounds/...`) e nao usa entrada do usuario.
- `Observacao`: os riscos de rede das demandas anteriores permanecem fora deste escopo, mas nao foram agravados pelo sistema de audio.

## Problemas encontrados
- `Importante`: o comportamento antes do primeiro gesto depende do autoplay policy do navegador. `ensureAudioCtx()` tenta `resume()` sem aguardar sucesso em `index.html:1153`, entao sons disparados cedo podem ser silenciosos sem feedback visivel. Isso nao quebra a pagina, mas significa que o requisito "sons so apos entrar" depende do fluxo real de gesto do usuario.
- `Sugestao`: falha de `fetch/decode` nao fica memoizada como falha definitiva. Como `soundLoads[key]` volta para `null` no `finally`, futuros tiros/reloads podem repetir `fetch` desnecessariamente se o arquivo estiver faltando em `index.html:1171`.
- `Observacao`: nao vi vazamento claro de nos de audio. `createBufferSource()` e os buffers sintetizados sao one-shot e ficam elegiveis para GC apos `start()`, o que e o padrao normal da Web Audio API.
- `Observacao`: os passos parecem bem protegidos contra spam. O gate exige `player.onGround && horizSpeed > 0.45`, zera o clock fora dessas condicoes e usa intervalo dinamico por velocidade em `index.html:1543`.

## Testes faltantes
- Nao consegui executar teste manual em navegador nesta sessao.
- Nao consegui subir o servidor localmente aqui por restricao de bind de porta do sandbox em rodadas anteriores.
- Falta validar auditivamente se o MP3 da AK realmente toca no lugar do synth e se a mixagem dos passos nao incomoda durante rajadas.

## Sugestoes de melhoria
- Se quiser eliminar ambiguidade de autoplay, disparar o preload explicitamente no mesmo gesto do botao `Jogar` e registrar um estado de audio pronto.
- Memoizar falha de carga dos buffers com um sentinel para evitar `fetch` repetido quando o arquivo estiver ausente.
- Se os passos ficarem presentes demais em playtest, reduzir um pouco o ganho em `stepSound()` ou elevar o threshold de `horizSpeed`.

## Veredito final
- `Observacao`: funcionalmente, a demanda esta bem encaminhada e nao vi regressao obvia de gameplay no codigo.
- `Importante`: pode entregar para playtest interno se o time aceitar a limitacao normal de autoplay e o comportamento silencioso antes do primeiro gesto.
- Se o criterio exigir garantia forte de audio imediato e sem tentativas repetidas quando o arquivo falha, vale ajustar antes de considerar fechado.
