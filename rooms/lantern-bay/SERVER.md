# Running a shared table

From `rooms/lantern-bay`, start the demonstration server once. Each player opens the same Godot game. Use [the main guide](TABLETOP.md) for setup and controls.

```sh
node tabletop/server.cjs
```

For a generated game, pass `tabletop/games/ID/rules.cjs` as the first argument. The standalone process listens on loopback port 3459 unless HOST and PORT override it. Each game uses one process. A hosted installation needs a private persistent volume, TLS, WebSocket upgrades and an explicit client endpoint. Keep saves outside every served directory. The existing voice-only studio still has a separate four-seat service.

## Try a complete round

1. Set two seats. In host settings choose sequential, seat 1 first, points, target 3, Tide and Cargo. Enable spectators if someone will watch. Create the room in Friends.
2. Invite a second player using the room code. A third person can join as a spectator with the same code. They take no seat, hear no voice, see only public state and cannot issue actions.
3. Draw from the center deck. The owner sees a cargo card. Everyone else sees a back. Draw, roll and reveal resolve on the server. Each is a turn. Safe undo is disabled after any of these actions.
4. The other player can sail to an open berth. Each trip earns a point. Tide doubles the reward at even numbered ports, counting the first as 1. A safe sail can be undone by its owner until another board action or membership change.
5. Reveal cargo to score one point, plus another if the card matches your die. Each player has one cargo slot. Drawing again after a reveal replaces that card. Draws sample six cargo types with replacement. Short trips limit moves to three rings in either direction. If all nearby berths are full, the nearest free ones open.
6. Pause to study the table, inspect the public timeline, or save a checkpoint. Resume to continue. The first player or team to the target wins. In sandbox mode scores accumulate without ending play.

## Room rules

The host selects the defaults from `table.json` before room creation. The server accepts only settings supported by the active rules adapter. Room size and rules are locked once hosted.

| Choice | Behavior |
| --- | --- |
| Realtime | Any active seat can act. The server resolves conflicting commands in arrival order. |
| Sequential | Only the current seat can act. A successful move ends that seat's turn. Clockwise, counterclockwise or shuffled order is fixed at creation. Set the initial seat or use random. |
| Simultaneous | Each seat may act once in a round. Moves commit as they arrive. The server checks moves against current state and accepts a prior revision only in the same phase. For secret simultaneous choices, keep submissions in the adapter and reveal them together. |
| Teams | 0 means individual, 1 means cooperative, higher counts assign seats to teams in rotation. The demo sums scores per team and reports the first matching member as winner. A sender who selects team voice reaches only that team. |
| Clock | No limit, seconds per turn, seconds per round, or a separate chess clock per seat. A sequential turn timeout skips one seat. Round timeouts advance the round. In modes without a single active seat, turn timeout also advances the round. Active chess clocks run concurrently. Running out removes that seat, with the last remaining seat winning. |
| Disconnect | Skip the absent seat, pause pending return or host resume, or temporarily hand over to a bot. A valid seat key reclaims a stand-in bot. The host can add or remove a bot on any vacant chair. For a replacement guest remove the bot first. |
| Bots | Easy chooses a random legal trip. Normal prefers short trips. Hard prioritizes points. Bold prefers longer trips and acts sooner. Calm pauses longer. Each bot acts on a player view and uses the same rule checks as a human. |
| Late arrivals | After the first move, open permits available seats, closed admits only returning key holders, and replace permits vacated player or bot seats. Only public, replaceable seats can change owners. |
| Undo | Off blocks undo. Safe requires explicit approval from the rules. Free permits even revealing actions and should be reserved for consensual practice. Undo reverts the latest board action and its turn only. |

## Return to a game

Keep the room invite and your private 43-character recovery key. The invite is shared. The key is a bearer credential for one seat, including host privileges on seat 1. Anyone holding both can reclaim the disconnected seat. Never share the key in screenshots or room messages. The client can match your saved key locally, or you can transfer it privately to another device and use the recovery field. The server keeps a digest of each key. Active seats cannot be claimed twice. A display name authenticates nobody.

When all players leave, observers disconnect. After a restart or an empty room, a player with a valid invite and key must return first. The server restores its latest committed save and leaves clocks frozen for offline time. The host can also restore a manual checkpoint. With safe or disabled undo, a checkpoint cannot cross an intervening information reveal. Restoring a position keeps the public history and the current players, teams and keys. Public guest replacement invalidates that seat's previous key. Cargo protects every occupied seat, even if a guest disconnects.

The standalone server writes versioned saves under `LANTERN_SAVE_DIR` or `~/.lantern-table/saves`, in game and room subfolders. Each room keeps the latest autosave, the previous successful write, an optional manual checkpoint inside the save, and one public file per history event. A damaged current file falls back to the previous valid write when available. A key issued only in the damaged file cannot authenticate against the previous one. Clock time is recorded at commit boundaries. Audio, network sockets and raw recovery credentials are excluded. The server operator can read private game state. Protect the volume, keep backups, monitor disk space, and remove completed saves in line with your retention policy. History grows with each event. The JSON implementation targets small, single-process tabletop sessions.

For embedding, use `require('./tabletop/server.cjs')(httpServer, rules, { saveDir })`. Omitting the directory uses memory for testing and drops the room on final disconnect. The host sees whether persistence is available. Use one writer for each save directory.

## Build a rules adapter

Use [Harbor](tabletop/harbor.cjs) as a complete example. Keep rules synchronous and save state as plain JSON. Use zero-based seat numbers internally. The UI labels the first seat 1.

- Supply `id`, `settings`, `start(n, options, teams)`, `act(board, seat, move, options, teams)` and `view(board, seat, context)`. Return false for illegal actions, true for committed actions or `{ok:true, safe:true}` for an explicitly reversible action. The server applies accepted changes from a copy. Optional `undoSafe(before, seat, move, after)` may whitelist known-safe moves. Draws, random outcomes and information reveals should stay irreversible.
- Set `privateSeats:true` for games with private data. This is the server default. The public Harbor example opts out only when Cargo is absent. For expansion-dependent privacy use `hasSecrets(options)`. Never return an entire authoritative board as a view. Whitelist allowed fields for each seat and use explicit `publicView(board, context)` for observers and history. Leaving out publicView disables both. Actor metadata is public by default. For hidden roles, supply `hideActor(board, actor, viewer)` and avoid identifying a role through turn markers, components or reactions.
- Context provides teams, options, now in server milliseconds, turn, winner and active seats. Place models in `board.components` with an opaque public id, kind, seat and zone. [Visibility rules](tabletop/visibility.cjs) filter component data again. Place permitted actions in `componentActions`, scoped to the recipient by the adapter. The server drops actions targeting absent components and removes all actions from observer and replay views. All other board fields, including text and effects, are the adapter's responsibility.
- Set `expansions`, `houseRules` and `victories` to supported ID lists. Validate combinations and rulebook limits in `allowOptions(options,n)`. Handle availability, setup and scoring in the adapter. Return the winning seat from `winner(board,options,teams)` or -1 while play continues. Implement `bot(filteredView,seat,options)` to return a legal intention. Use optional `enter(board,seat,{avatar,resuming})` and `exit(board,seat)` for explicit membership events. Avoid dealing duplicate cards on a reconnect.
- Use `validateSave(board,n,options)` for invariants, increment `saveVersion` on incompatible changes and supply `migrate(state,oldVersion,newVersion)` when upgrading older records. Incoming commands are limited to 4 KiB. Each filtered board is capped at 48 KiB and the private save at 8 MiB. Transmit IDs and ship art in the client. A title needing larger state or sustained high throughput should move persistence into a database before release.

| Component visibility | Who sees the face |
| --- | --- |
| public | Everyone, including observers |
| private | The owning seat, taken from owner or seat |
| faceDown | Nobody, including the owner |
| team | The owner and members of the same assigned team |
| conditional | Everyone when revealed is true, otherwise just seats listed in visibleTo |
| temporary | Allowed viewers until visibleUntil in server milliseconds. The relay pushes the expired view. Temporary faces are omitted from replay. |
| hiddenIdentity | Public face with no owner, placed in the center. Set hiddenIdentity true alongside a different visibility for restricted anonymous pieces. |

A hidden component is omitted unless `showBack:true` or it is face down. A back contains only id, kind, seat, zone and back. Use opaque IDs and generic zones. Never put a secret in an ID, selectable action, public label or shared asset path. Attach game-specific expiry logic through `nextExpiry(board)` and `expire(board,now)` for timed rules beyond presentation.

## Check before release

From the repository root, run `node --test voice/relay.test.js rooms/lantern-bay/tests/*.test.cjs` and `node rooms/lantern-bay/tabletop/check.cjs`. For each new title test all private fields and action metadata with a non-owner, opponent, teammate, spectator and returned player. Verify restart on the actual persistent volume before inviting friends. A local loopback test does not measure internet latency, microphone quality or hosting reliability.
