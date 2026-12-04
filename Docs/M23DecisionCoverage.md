# M2.3 decision coverage

“Verified” below means a running XMage server supplied decisions and resulting views. Unit checks validate transport boundaries only. See [gameplay report](M23AdvancedGameplay.md) and [executed evidence](Validation/XMage-M23-2026-12-03.json).

| Interaction | Contract | Evidence / scope |
| --- | --- | --- |
| Sources, colored and generic costs | `GAME_PLAY_MANA`, `CanPlayObjects`, `sendPlayerUUID` | Verified: Moxes, Mountain, Grizzly Bears, Giant Growth, Counterspell |
| Existing mana pool | own `ManaPoolView`, `sendPlayerManaType(game, ownPlayer, type)` | Verified: Lotus white and Reef blue; only positive visible pool counts offered. Engine checks actual payment |
| Multiple abilities | `GAME_CHOOSE_ABILITY`, offered UUID | Verified: Shivan Reef blue ability; native damage observed |
| Hybrid | normal native payment | Verified: Boros Recruit; no local hybrid calculation |
| X / scalar amounts | `GAME_GET_AMOUNT`, native min/max, `sendPlayerInteger` | Verified: Fireball X=9 canceled, X=3 resolved; malformed/out-of-range values rejected |
| Damage distribution | `GAME_GET_MULTI_AMOUNT`, per-row and total bounds, `sendPlayerString` | Verified: boosted attacker with two blockers; native parser/validator checks vector |
| Keyed/string choices | `GAME_CHOOSE_CHOICE`, native `Choice` entries, `sendPlayerString` | Verified mana colors; replacement-key transport implemented, competing replacement selection not yet verified |
| Cancellation | native optional flag / `canCancel` / payment boolean | Verified optional Fireball target completion and payment cancel; required target cancel is not invented |
| Creature/player targets and responses | `GAME_TARGET`, native UUID set | Verified Giant Growth, Shock/Bolt, Fireball, Counterspell stack target |
| Multiple targets | sequential native target callbacks | Fireball supports them; canceled cast selection tested separately from single-target successful resolution. No claim of resolved multi-target spell coverage |
| Target invalidation | authoritative stack, log and zones | Verified Shock loses its sole target after responding Bolt resolves |
| Attackers/defenders/blockers | native `POSSIBLE_ATTACKERS/BLOCKERS`, target set, `CombatGroupView` | Verified two-player attacks and one/two blockers; confirm/zero declarations remain manual |
| Combat trick, damage, death | normal stack and amount callbacks | Verified Giant Growth, constrained assignment and resulting graveyards |
| First strike / double strike / trample / deathtouch | expected existing select/target/amount contracts | Not certified: no dedicated fixture executed. No known extra interface is assumed absent; inspect actual callbacks when adding each fixture |
| Simultaneous triggers, ordering, optional effects | `GAME_TARGET` ability CardsView and `GAME_ASK` | Verified again in M2.3: Soul Warden / Soul's Attendant, ordering and optional accept/decline |
| Death / ETB / replacement / zones | actual stack and viewer-filtered `ExileView` | Verified: Doomed Traveler token, Rest in Peace ETB exile and subsequent replacement suppressing a death trigger |
| View reconnect during advanced choice | SSE disconnect + authenticated full snapshot | Amount-decision recovery fixture; no automatic POST/replay |
| Legacy X-mana, pile choice, sideboard | `GAME_PLAY_XMANA`, `GAME_CHOOSE_PILE`, `SIDEBOARD` | Explicit unsupported state, no guessed answer |
| Special mana actions, arbitrary restricted mana, multiplayer attack targets | additional upstream options/projections | Not certified; current normal source/pool controls do not establish support |

Numeric input is limited to 128 rows and the native Java integer range, with canonical decimal strings in `GameCommand.Choices`. This is a transport bound, not a game rule. A new decision resets its constraints and local input. Scalar/vector cancellation is offered only when the relevant native callback permits it. Unsupported callbacks expose no executable actions.

Public creature statistics are redacted for hidden cards. Opponent hand/library identities and the test harness perspective remain excluded. Public exile has unknown owner/controller represented as empty IDs. This does not establish support for hidden-exile ownership, control changes or every alternative zone.
