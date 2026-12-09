# M4.0 matchmaking and course progression

The league UI exposes Find league match, Leave league queue, an opponent/ready check, Accept/Decline and Play league match. All seats are independently authenticated persistent accounts. Gameplay uses the existing manual battlefield, priority, target, mana, combat, mulligan and sideboard controls. No player strategy is shipped in the coordinator.

## Pairing policy

1. A queued account must own an eligible active course, be signed in, have no unfinished native table and have a running season. Queue consent lasts two minutes; leaving, expiration or server restart removes it. Waiting alone does not produce a game, bye or result.
2. The coordinator considers pairs with distinct accounts and unconsumed course capacity. It prefers new opponents, then the smallest sum of differences in course wins and losses, then older queue entries. This is a documented community matching policy, not an official Magic rating.
3. Default seasons prohibit repeating an opponent already played in either participating course. Small populations wait for more real accounts. Organizers may explicitly enable small-population rematches at season creation. Those offers require both queue entries to have waited at least 30 seconds and lose priority to available new opponents. A repeated-opponent course cannot earn a 5–0 trophy.
4. An offer removes both queue entries. Both owners must explicitly accept within two minutes. Declining, timing out or disconnecting before acceptance awards nothing and requires queueing again. There is no silent requeue. Native match creation occurs only after both ready confirmations and a fresh availability/ownership check.

Course results count only accepted native best-of-three matches. Interrupted/unplayed/void matches do not fill a result slot. A completed course has exactly five non-void played matches, including losses. Dropping requires confirmation and no unresolved assignment; it retains earned results without generating an opponent win. One active course per account avoids competing queue ownership.

## Small-host limits

The gateway retains its eight-native-human-session-per-engine-run resource bound. Default trophy play needs at least six genuinely distinct participating accounts. A current waiting private lobby conservatively counts as an occupied table; leave or close it before queueing. This release does not add AI opponents to ranked leagues, cross-host matchmaking, background auto-acceptance, ratings or public discovery.

Queue and ready timers are application policies; native clocks, legal decisions and outcomes remain XMage policies. A new engine generation cannot resume an interrupted game. See the [architecture](M40LeagueArchitecture.md) and [validation report](M40LeagueValidation.md) for implementation/evidence distinctions.
