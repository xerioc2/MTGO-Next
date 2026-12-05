# Multiplayer state and local ownership

M2.9 retains Angular DOM -> protected .NET API -> authenticated JSON bridge -> pinned local XMage. There is one manual human seat. Two-seat Commander uses one native computer; four-seat Commander uses three native computers. A computer is a native server player, not another browser session or a bridge strategy pretending to be a person. Remote human matchmaking/server exposure are outside this milestone.

## Player and game contracts

`GameSnapshot.Players` is a bounded collection of up to ten unique native player IDs. The controlled player remains first to preserve the existing ownership/decision boundary; native `Seat` values and `SeatOrder` retain the original native list order independently of that presentation. `Active`, `HasPriority`, life, clocks, counters, designations and `Eliminated` are projected from `PlayerView`. `Eliminated` reflects native `hasLeft`, not a locally computed life/damage rule.

The inspected native `Players` class is a `LinkedHashMap`; `GameState.addPlayer` adds the same IDs to the native `PlayerList`. This establishes the normal initial seat/APNAP order. The public view does not expose the separate reverse-turn-order flag; special effects that reverse order are not certified by the initial seat display. Active player and priority always come from the current native view. Stable IDs must never be replaced by display names or array positions in commands.

Cards have separate owner/controller fields. Native permanent owner names are matched to the same authorized view's stable player IDs; an unresolved owner stays unknown. Each player has independent battlefield, public graveyard, command objects and count-only hand/library zones. Only `GameView.myHand` is projected as hand identities. Opponent/watched hands and sideboards are never copied, even if the native view includes extra computer data. Exile and explicitly revealed companion data follow the existing native visibility whitelist. Face-down identity/rules/costs remain redacted.

`CombatGroup.Defender` is the native defending player/permanent ID, with native attacker/blocker IDs. Stack targets use native IDs. The same generic player/card selection controls address all seats; selection eligibility comes only from the current native decision. DOM overlays resolve the IDs against actual player/card elements. No local attack, target, priority or cost rules are introduced.

## Deck roles and setup

`DeckEntry.Role` is an optional region: main, sideboard, commander, background or companion. Old entries without a role retain their original main/sideboard meaning. No SQL rows or stored IDs need destructive migration. The .NET host resolves saved printing identities and sends normalized role entries to the bridge, rather than trusting arbitrary engine objects from a browser.

`MatchControl.PlayerCount` defaults to two. Only Commander offers the verified two/four-seat setup in this alpha. `MatchInfo` carries the selected format, actual native game type and player count. The bridge intersects available validators and verifies native game-type min/max before creating a table. It seats one human and the requested native computers, with a copy of the selected deck for each computer. There is no configurable opponent-deck UI yet.

The native text transfer object has only `cards` and `sideboard`, without a commander flag. After explicit role checks, the adapter maps commander/background/companion entries to the native special sideboard contract. Native Commander validation and initialization identify legal pairs/companions. Ordinary sideboards are rejected in this workflow with an assignment explanation. Companion-ability commanders in multi-role configurations can be ambiguous in this pinned native encoding; these combinations fail explicitly rather than changing requested roles.

## Elimination, closure and results

The two-player bridge previously assumed every submitted action would eventually be followed by another human query or a global game-over callback. In multiplayer, native views can mark the human as left while other seats continue. M2.9 closes that seat's pending interaction on the authoritative terminal player view, clears controls/in-flight waiting and presents an eliminated/waiting state. It does not declare a winner or answer another player's decisions. The fifteen-second uncertain-action policy remains in place for a nonterminal seat.

A lost per-game player can still have a valid match-level sideboarding decision in best-of-three constructed play. The projection guard therefore permits only the authenticated native sideboard action in the bound sideboarding phase, while rejecting live game actions for an eliminated seat. The regression suite caught and corrected an initially overbroad guard. Acknowledged `terminated` tables also count as inactive for desktop shutdown, so exiting after an explicit Leave does not ask to end an already-closed game.

Global completion comes only from native `END_GAME_INFO` or the owned room's finished-match metadata. A complete four-player game is distinguished from table creation, human elimination, and a deliberately cancelled table. Explicit **Leave this match** removes the owned local table through the verified session API and reports `terminated` with no invented winner. **Concede this game** remains a native player action.

## Desktop and recovery

The DOM uses dynamic player panels, per-player hand/library counts, individual command zones, native active/priority markers, an order/status bar, compact opponent cards, scrollable permanent lanes and explicit panel collapse controls. Three opponent columns at wider desktop sizes reduce vertical space; narrower windows adapt to two or one. Compact commander chips retain readable names/costs, inspection and an explicit native-offered play/activate control. Collapsing an opponent also hides its command zone, while the order/status bar retains its public life/turn status. Native Commander play-count/combat-damage information is displayed as engine-provided rules/annotations; the public view does not supply a separate structured per-opponent commander-damage matrix.

The current layout still scrolls vertically at ordinary desktop sizes; detailed usability evidence belongs in [CommanderValidation](CommanderValidation.md). No Canvas/Pixi migration is introduced.

Existing protected restoration metadata includes the format, player count, native game type, table/game/player bindings and native deck transfer data. A bridge restart reattaches to the same living engine and fresh decisions; it does not rebuild a game, reseat computers, reshuffle or replay submissions. Engine restart still loses the active game. Tokens, protected bootstrap pairing, DPAPI keys, ownership/Host/Origin/CSP guards, bounded serialization and process-job containment remain unchanged.
