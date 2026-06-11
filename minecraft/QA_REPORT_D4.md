# QA Report - MiniCraft mc-26

## Resumo da revisao
- `Observacao`: a validacao principal de compra esta no servidor e cobre os casos esperados. O jogador comeca com `AK`, saldo inicial `800`, nao compra arma repetida, nao compra sem saldo, e so compra colete se `armor < 100`, em `server.js:16`, `server.js:82`, `server.js:177` e `server.js:186`.
- `Observacao`: o placar esta bem encaminhado. O servidor mantem `kills` por jogador e rebroadcasta `{type:'score'}` em join, leave, kill e nickname, em `server.js:67`, `server.js:102`, `server.js:112`, `server.js:154` e `server.js:196`.
- `Observacao`: o cliente escapa corretamente os nomes no placar com `escapeHtml(sanitizeName(...))` antes de montar `innerHTML`, em `index.html:635` e `index.html:642`, entao nao vi vetor real de XSS nessa tela.
- `Observacao`: o nickname agora e reenviado ao clicar `Jogar` com socket aberto, o que corrige a atualizacao in-game, em `index.html:678`.
- `Importante`: os drops continuam first-come contra dupla coleta, mas o servidor ainda aceita `pickup` so por `dropId` sem validar proximidade, em `server.js:159`. Isso preserva a regra "sem dupla", mas ainda permite coleta remota por cliente malicioso.
- `Sugestao`: o fluxo inicial de nickname envia `hello` duas vezes quando a conexao abre, porque `socket.onopen` chama `commitNickname()` e logo depois envia `hello` de novo, em `index.html:1163` e `index.html:1164`. Nao quebra a feature, mas gera trafego redundante.

## Cenarios de teste
- Entrar no jogo e confirmar saldo inicial `800`, apenas `AK` desbloqueada e outras armas bloqueadas na hotbar.
- Tentar comprar `M4`, `Deagle` e `AWP` com saldo suficiente e insuficiente.
- Tentar comprar a mesma arma duas vezes.
- Comprar colete com `armor = 0`, depois tentar comprar de novo com `armor = 100`.
- Matar um jogador e verificar drop de cura e drop de dinheiro.
- Dois jogadores tentarem pegar o mesmo drop ao mesmo tempo e validar que apenas um recebe o efeito.
- Sofrer dano com colete e confirmar absorcao antes da vida; morrer e confirmar reset do armor.
- Segurar `TAB` para mostrar o placar e soltar para esconder.
- Alterar nickname e clicar `Jogar`; confirmar atualizacao no nome exibido e no placar.
- Revalidar armas, recoil, scope, sons e respawn apos compras, kills e armor.

## Casos de erro
- Cliente enviar `buy` com arma inexistente.
- Cliente enviar `buy` sem saldo suficiente.
- Cliente enviar `buy` para arma ja possuida.
- Cliente enviar `pickup` de `dropId` valido sem estar perto do drop.
- Cliente alterar nickname com caracteres HTML ou controle.

## Casos de borda
- Morrer com colete parcial e confirmar reset para `0`.
- Receber dano exatamente igual ao armor restante.
- Abrir loja com `B`, fechar com `B` e `Escape`, mantendo controle consistente.
- Jogador comprar arma e imediatamente tentar seleciona-la.
- Varios jogadores com a mesma contagem de kills no placar.

## Riscos de seguranca
- `Observacao`: XSS no placar esta bem mitigado no cliente com `escapeHtml` + `sanitizeName`, em `index.html:635` e `index.html:642`.
- `Importante`: os drops de cura e dinheiro continuam vulneraveis a coleta remota, porque o servidor nao valida distancia no `pickup` em `server.js:159`. O humano aceitou o tradeoff geral de client-authoritative para LAN, mas este ainda e um bug real de integridade do recurso.
- `Observacao`: a validacao de compra server-side esta correta para saldo, duplicidade de arma e limite do colete em `server.js:177` e `server.js:186`.

## Problemas encontrados
- `Importante`: `pickup` ainda e aceito apenas por `dropId`, sem validacao de proximidade, em `server.js:159`. Isso nao causa dupla coleta, mas permite que um cliente malicioso pegue heal ou dinheiro a distancia.
- `Sugestao`: o fluxo inicial envia `hello` em duplicidade ao conectar, em `index.html:1163` e `index.html:1164`. Funciona, mas e ruido desnecessario.
- `Observacao`: a regra first-come esta correta contra dupla coleta legitima. O `drops.get()` seguido de `drops.delete()` em `server.js:161` garante que o segundo pedido nao recebe o mesmo drop.
- `Observacao`: o colete absorve dano antes da vida e zera na morte, em `server.js:130`, `server.js:152`, `index.html:1221` e `index.html:1717`.
- `Observacao`: o placar ordena por kills decrescentes no cliente, em `index.html:637`.

## Testes faltantes
- Nao consegui executar teste manual em navegador nesta sessao.
- Nao consegui subir o servidor localmente aqui por restricao de bind de porta do sandbox em rodadas anteriores.
- Falta validar manualmente o fluxo completo de loja, armor e placar com dois clientes reais.

## Sugestoes de melhoria
- Validar no servidor a distancia entre jogador e drop antes de aceitar `pickup`.
- Remover o envio duplicado de `hello` no `socket.onopen`, mantendo apenas um caminho claro de inicializacao.
- Se quiser desempate estavel no placar, ordenar tambem por nome ou id quando as kills empatarem.

## Veredito final
- `Observacao`: funcionalmente, economia, loja, armor e placar parecem corretos na leitura estatica e preservam a maior parte das regressões anteriores.
- `Importante`: pode entregar para LAN amigavel se o time aceitar explicitamente o bug remanescente de `pickup` remoto como parte do tradeoff de confianca no cliente.
- Se o criterio exigir integridade minima de coleta de drops, precisa corrigir antes de seguir.
