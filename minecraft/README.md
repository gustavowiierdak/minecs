# MiniCraft

MiniCraft is a local multiplayer browser game served by a small Node.js server. One player starts the server, then anyone on the same network can join from a browser.

## Dependencias

- Node.js 18+ recommended
- npm

## Variaveis de ambiente

- `PORT`: optional HTTP/WebSocket port. Default is `8642`.

## Como instalar

```bash
npm install
```

## Como rodar

```bash
npm start
```

The server serves the game and the WebSocket endpoint on the same port.

- Local access: `http://localhost:8642`
- LAN access: open the `http://<IP-DA-MAQUINA>:8642` address printed by the server

If you set `PORT`, use that port in the browser instead.

## Audio

- The server now serves `.mp3` files with `audio/mpeg`.
- Weapon audio files live in `sounds/`.
- `sounds/Tiro ak47.mp3` is used for AK-47 shots.
- `sounds/Arma carregando.mp3` is used for reload audio.
- The AWP now uses a real weapon sound from `sounds/`.
- Footstep audio is synthesized in the client while walking, with cadence changing based on movement speed and sprint.
- Killing sprees and multikills now trigger Unreal-style announcer voice lines during gameplay.
- To add or replace sounds, put the audio file in `sounds/` and wire it in the client. A future custom footstep file can follow the same pattern.

## Como jogar

- Enter a nickname and click `Jogar`
- You start with only the `AK-47` unlocked
- `W`, `A`, `S`, `D`: move
- `Shift`: sprint
- `Space`: jump
- Mouse: look around
- Left click: break block or fire with the selected weapon
- Right click: place block, or hold scope with the AWP
- Middle click: pick the looked-at block into the hotbar
- `1` to `4`: select weapons (`AK-47`, `M4 (Silenced)`, `Desert Eagle`, `AWP`)
- `5` to `9` or mouse wheel: change remaining hotbar slots
- `R`: reload the selected weapon
- `B`: open or close the shop
- `Tab`: hold to show the kill scoreboard
- `Esc`: release pointer lock / pause
- Touch the green heal drop after a kill to restore HP to `100`
- Touch the gold money drop after a kill to increase your balance
- Recoil now moves the camera aim differently for each weapon
- Kill-streak and multikill announcer voices now play during combat

## Loja e economia

- Initial money: `$800`
- Kill reward: `$300` as a gold money drop
- Shop key: `B`
- Weapon purchases:
  - `M4 (Silenced)`: `$500`
  - `Desert Eagle`: `$650`
  - `AWP`: `$1200`
- `Colete`: `$400`, consumable armor that absorbs damage
- Purchases are validated by the server, but weapon selection and switching still happen in the client

## Como testar com 2 abas

1. Start the server with `npm start`.
2. Open `http://localhost:8642` in two browser tabs.
3. Pick a different nickname in each tab and click `Jogar`.
4. Move in one tab and confirm the other tab sees the remote player update.
5. Switch between `1` to `4` and confirm each weapon can fire and reload correctly.
6. Hold right click with the AWP and confirm scoped aim engages while pressed.
7. Hold `Shift` while moving and confirm sprint speed is higher than normal movement.
8. Fire several shots and confirm recoil affects the camera aim.
9. Eliminate a player, collect the green heal drop, and confirm HP returns to `100`.
10. Confirm the defeated player respawns at a different random location.
11. Press `B`, confirm the shop opens, and buy an item if enough money is available.
12. Collect the gold drop after a kill and confirm the money HUD increases by `$300`.
13. Buy `Colete`, take damage, and confirm armor is consumed before health.
14. Hold `Tab` and confirm the scoreboard shows player kills and nicknames in-game.

## Observacoes operacionais

- The app has no production build step.
- `npm test` is currently a placeholder script that exits with error and does not validate the game.
- The browser loads `three.js` from a CDN, so internet access is still required for rendering unless that dependency is vendored locally.
- Audio assets are expected under `sounds/`, and the server must keep serving `.mp3` correctly.
- Damage is applied server-side, but the client still declares which weapon fired.
- Economy and purchases are only partially client-authoritative: buying is validated on the server, but active weapon selection is client-side.
- LAN play has no authentication or access control.
