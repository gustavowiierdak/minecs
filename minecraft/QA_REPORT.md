# QA Report - MiniCraft mc-5

## Resumo da revisao
- `Observacao`: F1 atende ao criterio. A `AK-47` esta no primeiro slot da hotbar em `index.html:653`.
- `Observacao`: F2 atende na leitura estatica. O pente inicia em `30`, `R` aciona reload, zerar o pente aciona auto-reload, o disparo nao fica travado permanentemente, e o HUD de municao so aparece com a arma em `index.html:667`, `index.html:678`, `index.html:1020` e `index.html:1171`.
- `Observacao`: F4 atende ao requisito de sanitizacao nos dois lados. Cliente em `index.html:554` e servidor em `server.js:33`. O fallback para vazio continua `Jogador <id>`.
- `Importante`: F3 tem um gap no fallback de respawn. Se as `80` tentativas falharem, o codigo reutiliza a posicao atual sem revalidar seguranca em `index.html:1151`, entao a garantia de nunca renascer dentro de bloco, fora de area segura ou sem headroom nao e estrita.

## Cenarios de teste
- Entrar no jogo e confirmar `AK-47` no slot `1`.
- Disparar `30` tiros e validar contador `30 -> 0` sem valores negativos.
- Segurar clique ao zerar o pente e confirmar auto-reload seguido de retomada do disparo.
- Pressionar `R` com pente parcial e confirmar recarga.
- Pressionar `R` com pente cheio e confirmar que nao entra em recarga.
- Trocar para bloco e voltar para arma durante ou apos reload; o HUD deve sumir fora da arma e voltar consistente ao retornar.
- Morrer varias vezes e confirmar respawn dentro do mapa, com chao e dois blocos livres.
- Testar nickname vazio, com espacos, com mais de `16` caracteres e com caracteres de controle.
- Conectar dois clientes e confirmar propagacao correta do nickname.

## Casos de erro
- Cliente malicioso enviar evento `shoot` arbitrario com `hit` e `part` falsos.
- Cliente enviar `hello` com nome vazio ou contendo caracteres de controle.
- Mundo muito modificado ou coberto reduzir drasticamente os pontos validos de respawn.

## Casos de borda
- Ultimo tiro do pente com clique segurado durante a recarga.
- Troca de slot no meio da recarga.
- Respawn com muitas construcoes altas ou coberturas no mapa.
- Nickname com exatamente `16` caracteres.
- Nickname composto apenas por espacos.

## Riscos de seguranca
- `Importante`: combate e municao continuam client-authoritative. O servidor confia no evento `shoot` para `hit`, `part` e cadencia em `server.js:80`, enquanto a validacao real esta apenas no cliente em `index.html:1020`. Para um jogo interno de LAN confiavel, isso e aceitavel como simplificacao consciente. Fora desse contexto, nao e aceitavel.
- `Sugestao`: mitigacao minima sem complicar muito seria aplicar rate limit por jogador no servidor e sanity checks de alvo valido, estado recente e distancia maxima aproximada.
- `Observacao`: nao encontrei vetor real de XSS no nickname. A renderizacao usa canvas e `textContent`, nao `innerHTML`, em `index.html:750` e `index.html:1116`.

## Problemas encontrados
- `Importante`: fallback de respawn inseguro em `index.html:1151`. Se as tentativas aleatorias falharem, o jogador pode renascer num ponto nao revalidado, o que viola o criterio literal de nunca nascer preso ou sem headroom.
- `Observacao`: F1 esta correta em `index.html:653`.
- `Observacao`: F2 esta coerente em `index.html:667`, `index.html:678`, `index.html:1020` e `index.html:1171`.
- `Observacao`: F4 esta coerente em `index.html:554`, `index.html:566`, `index.html:858`, `server.js:33` e `server.js:68`.

## Testes faltantes
- Nao consegui executar teste manual em navegador nesta sessao.
- `npm start` nao subiu aqui porque o sandbox bloqueia bind de porta e falha com `EPERM` em `0.0.0.0:8642`.
- Falta validacao manual multi-cliente em runtime para fechar os cenarios de respawn e nickname.

## Sugestoes de melhoria
- Corrigir o fallback de respawn para buscar um ponto seguro deterministico adicional antes de reutilizar a posicao atual.
- Se o jogo for alem de uma LAN totalmente confiavel, mover pelo menos cooldown, municao e validacoes basicas de alvo para o servidor.

## Veredito final
- `Importante`: nao pode entregar como `100%` aderente aos criterios por causa do problema no fallback de respawn.
- Se o criterio de respawn for literal em "nunca", a correcao precisa acontecer antes de seguir.
