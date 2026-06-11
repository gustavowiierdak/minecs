# QA Report - MiniCraft mc-14

## Resumo da revisao
- `Observacao`: o sistema de armas atende funcionalmente na leitura estatica. Ha 4 armas nos slots `1-4`, cada uma com `mag`, `fireInterval` e `mode` proprios em `index.html:678` e `index.html:685`.
- `Observacao`: scope da AWP tem saidas de estado suficientes no cliente. Soltar botao direito, perder pointer lock ou trocar de arma limpam `aiming`, e o FOV/sensibilidade retornam pelo loop em `index.html:757`, `index.html:603`, `index.html:1127` e `index.html:1378`.
- `Observacao`: movimento parece consistente no codigo. Continua usando colisao por AABB e resposta por eixo em `index.html:1391`, com aceleracao/atrito distintos para chao e ar em `index.html:1387` e `index.html:1419`.
- `Importante`: o servidor aceita `pickup` apenas pelo `dropId`, sem validar proximidade do jogador com o drop em `server.js:109`. Isso impede cura dupla no mesmo drop, mas permite roubo de drop e cura remota via cliente malicioso.
- `Importante`: o dano agora e server-side por arma, mas o servidor ainda confia cegamente no `weapon` declarado no evento `shoot` em `server.js:90`. Como o `state` broadcastado nao persiste a arma equipada no servidor, um cliente pode declarar `awp` mesmo sem estar com ela.
- `Sugestao`: a regressao da Demanda 1 esta quase toda preservada. AK/reload/nickname continuam coerentes; respawn melhorou muito com busca exaustiva, mas ainda termina em fallback fixo nao validado se o mapa inteiro estiver inviavel em `index.html:1331`.

## Cenarios de teste
- Selecionar slots `1-4` e confirmar armas distintas com municao e cadencia coerentes.
- Segurar clique com `AK` e `M4` para validar modo automatico.
- Clicar repetidamente com `Deagle` e `AWP` para validar semi e bolt via `fireInterval`.
- Zerar cada arma e confirmar reload por `R`, auto-reload e HUD por arma.
- Mirar com AWP via botao direito, soltar botao e confirmar retorno de FOV e sensibilidade.
- Entrar em scope e trocar de arma; scope deve sair imediatamente.
- Correr, soltar movimento, pular e sprintar para validar aceleracao, atrito e ausencia de deslizamento excessivo.
- Matar um jogador, verificar spawn do drop de cura e pickup por proximidade.
- Dois jogadores encostarem no mesmo drop ao mesmo tempo e validar que apenas um recebe a cura.
- Revalidar features da Demanda 1: AK no slot inicial, reload, nickname sanitizado e respawn seguro.

## Casos de erro
- Cliente enviar `shoot` com `weapon: "awp"` enquanto outra arma esta equipada.
- Cliente enviar `pickup` de um `dropId` existente estando longe do item.
- Scope ativo durante perda de pointer lock.
- Mapa muito alterado a ponto de nao existir spawn valido.

## Casos de borda
- Soltar botao direito exatamente ao trocar da AWP para outra arma.
- Segurar sprint e pular repetidamente em bordas e cantos de bloco.
- Disparar com AWP no exato frame em que sai do scope.
- Dois clientes enviarem `pickup` no mesmo tick para o mesmo `dropId`.
- Morrer com inventario de armas parcialmente descarregado e validar reset de municao no respawn.

## Riscos de seguranca
- `Importante`: o servidor confia no `weapon` recebido no `shoot` em `server.js:90` e aplica dano a partir disso em `server.js:94`, sem reconciliar com arma equipada ou ultimo estado do jogador. Para LAN interna e amigavel, isso e um risco toleravel como simplificacao. Fora desse contexto, nao e aceitavel.
- `Importante`: o servidor aceita `pickup` so por `dropId` em `server.js:109` e cura o jogador para `100` em `server.js:116`, sem checar distancia ao drop nem linha de posse. Isso permite cura remota e roubo de drop por cliente malicioso.
- `Observacao`: a regra FIRST-COME do drop esta correta contra dupla cura legitima. O `if (!drops.has(dropId)) return` em `server.js:111` garante que o segundo pedido nao consome nem cura de novo.
- `Observacao`: nickname continua sanitizado em cliente e servidor, sem uso de `innerHTML`, em `index.html:569`, `index.html:801` e `server.js:41`.

## Problemas encontrados
- `Importante`: pickup remoto confiado ao cliente em `server.js:109`. O servidor deveria ao menos validar que o jogador esta suficientemente perto do drop antes de remover e curar.
- `Importante`: spoof de arma no `shoot` em `server.js:90`. O servidor hoje aceita qualquer `weapon` string e usa esse valor para dano, o que permite declarar AWP mesmo sem estar com ela.
- `Sugestao`: a AWP esta configurada para `100` no corpo e `150` na cabeca em `server.js:38`, logo e one-shot garantido. Isso nao quebra tecnicamente o jogo, mas tende a dominar partidas curtas de LAN.
- `Sugestao`: o ultimo fallback de respawn em `index.html:1331` ainda nao e validado. E bem menos problemático que antes porque ha busca exaustiva primeiro, mas segue como ultimo recurso inseguro se o mapa inteiro ficar invalido.
- `Observacao`: nao encontrei evidencias estaticas de scope travando ou recoil irreversivel; `aiming`, `recoilPitch` e `recoilYaw` sempre convergem de volta em `index.html:1362` e `index.html:1364`.

## Testes faltantes
- Nao consegui executar teste manual em navegador nesta sessao.
- `npm start` nao foi testavel aqui porque o sandbox desta sessao bloqueia bind de porta; em rodada anterior, subir o servidor falhou com `EPERM` em `0.0.0.0:8642`.
- Falta validacao manual multi-cliente para confirmar sensacao de recoil, ausencia de "gelo" na movimentacao e disputa real de pickup.

## Sugestoes de melhoria
- Validar `pickup` no servidor por distancia maxima ao drop antes de curar e remover.
- Persistir no servidor a ultima arma equipada por jogador e rejeitar `shoot` com arma divergente; como mitigacao minima, aceitar so ids conhecidos e comparar com ultimo `state.weapon`.
- Se a AWP estiver forte demais em playtest, reduzir dano de corpo para algo abaixo de `100` mantendo headshot letal.
- Se quiser fechar a regressao de respawn de vez, validar tambem o fallback final ou abortar para um ponto conhecido seguro.

## Veredito final
- `Importante`: nao pode entregar como implementacao robusta de rede por causa dos dois trust gaps server-side em `pickup` e `weapon`.
- Para um jogo interno de LAN amigavel, a entrega pode ser aceitavel apenas se o time assumir conscientemente esses riscos como tradeoff temporario.
- Se o criterio de aceite exigir integridade minima contra cliente malicioso, precisa corrigir antes de seguir.
