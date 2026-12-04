# M2.6 player experience review

The existing Angular DOM visual direction, explicit priority and independent authoritative snapshots remain. This milestone adds small decision/recovery fixes rather than a battlefield redesign.

## Confirmed blockers and fixes

| Finding | Classification | Change |
| --- | --- | --- |
| Scry/card ordering could display no eligible controls when native targets were absent | Bridge projection bug | Read XMage's explicit eligibility/card-list contract; expose only authorized current decision candidates |
| Search/ordering candidates could be absent from the physical board, making inspection difficult | Gameplay usability | Render inspectable decision candidates separately using the existing card component; discard them with the decision |
| Public stack/graveyard/exile target buttons could show only an opaque UUID | Gameplay usability | Use the name already present in the authorized public native view; preserve hidden-identity guards |
| Transport reopening could enable a previously displayed decision before a current snapshot | Synchronization issue | Keep controls disabled until fresh state arrives, including a current equal-sequence full snapshot |
| A bridge restart required losing the match or manually choosing an unrelated new session | Recovery limitation | Verified restored table/player lineage selects the fresh generation, with a visible restoration/uncertainty notice and no replay |
| Sideboard recovery had no native GameView yet | Lifecycle/UI integration blocker | Show the new native table decision without fabricating a battlefield snapshot |
| A missing native decision could leave only disabled controls and a timeout | Confirmed reliability/usability blocker | Advertise an explicit **Recover session** control only for a bound uncertain decision under managed recovery; preserve the native match and obtain new authoritative decisions without retrying the action |
| Rapid automation could click a card while the preceding UI submission was still busy | Test-driver race | Wait for the decision panel's accessible busy state and use its explicit action controls |

The rapid-driver race and mill choice-policy loop are recorded separately from engine/projection bugs. Stable production Angular output is served by a test-only server during the soak so development hot reload cannot interrupt the measured session.

## Structured manual-playtest checklist

This checklist is for an actual human session. Browser automation and agent inspection do not substitute for human usability approval. Mark participant, date, deck, viewport/input device and observed issue for each item; leave unperformed items unapproved.

| Task | Observe / record | Human result |
| --- | --- | --- |
| Start a match | Pair locally, select XMage, identify opponent, start only after native validation; errors understandable | Not performed |
| Select/review a deck | Correct saved name/revision and list; importing/saving a copy does not overwrite another deck | Not performed |
| Mulligan and bottom | Keep/mulligan wording; number of bottom selections clear; no invisible mandatory choice | Not performed |
| Tap lands / pay mana | Native offered abilities and remaining cost clear; pool choice, cancellation and color choice discoverable | Not performed |
| Cast and target | Inspect offered cards; identify legal targets, selected targets and removal/finish; inspect current search candidates | Not performed |
| Hold/pass priority | Active and priority player distinguishable; explicit pass; no automatic gameplay yield or hidden priority pass | Not performed |
| Respond to stack | Inspect public spell/ability and target; recognize response window and next authoritative update | Not performed |
| Declare attackers/blockers | Selected creatures and relationship lines clear; confirm zero/selective combat; damage amounts understandable | Not performed |
| Inspect card text | Hand, battlefield, stack/public zone and decision candidates; face-down identities remain hidden | Not performed |
| Recover connection | Controls disable promptly; refresh/re-pair/restoration messages clear; uncertain action is not retried | Not performed |
| Sideboard | Pool and main/side totals clear; validation feedback understandable; saved library remains unchanged | Not performed |
| End a match | Concede game vs leave match confirmation; native score/result and starting another match understandable | Not performed |

Automated real-browser acceptance covers these control paths to the extent listed in the validation record. It does not certify keyboard-only use, screen readers, touch, color vision, low-end hardware, long human decision times or player comprehension. Those remain explicit M2.7 work.

An agent-operated, read-only review during the actual soak verified visible native card text, pin/Escape behavior, reduced-motion preference and a 390 px layout with no horizontal page overflow, zero gameplay commands and zero page errors. The desktop and mobile screenshots were inspected separately from the automated assertions. The captured desktop showed the real seven-card hand, hidden opponent count, native mulligan/keep choices and native clocks. This is an agent review, not a completed human checklist. Repeat with `node spikes/xmage/m26-ux-review.mjs` while a local game is running.

The explicit recovery control passed a real-browser failure test: one actual native decision callback was deliberately omitted in test mode, the consumed controls timed out, wrong/stale recovery contexts were rejected, and **Recover session** returned the same game/table/player with new public generation/decision. The next explicit fresh action worked. Three bridge-crash tests, offline game transition/termination and actual engine-loss feedback also passed. A missing bootstrap-credential path initially returned HTTP 500; it now reports authenticated engine unavailability/match loss as HTTP 503, with no actionable stale controls.

Inspected evidence also includes [the actual authorized library-choice card](Validation/M26-Decision-Candidates.png) and [sideboarding after bridge restoration without a GameView](Validation/M26-Recovered-Sideboard.png). The sideboard pool uses a scrollable editor; not every row fits at once. The inspection confirmed that the recovered view contains native table controls rather than a fabricated battlefield. Long native prompt headings and generic ability labels remain technical; a human comprehension test is still needed.

## Click/feedback findings

Manual priority and native mana/target prompts deliberately require responses; the test driver does not bypass them. A spell can require cast, target, one or more payment responses and repeated priority. These clicks reflect current native decisions, but the compact generic wording is still technical. The UI now exposes native choice cards and readable public target names, which removes confirmed inspection blockers without inventing shortcuts.

Sideboard totals summarize quantities only; they do not predict legality. Recovery notices explain the new session and uncertainty. Unsupported choices remain disabled with a specific prompt instead of an apparently active empty panel. Native reconnect cancelling an unfinished cast is documented behavior that should be tested with a human before competitive use.

Recommendation: retain DOM rendering and run a supervised human match in M2.7, concentrating on mana/cancellation, response windows, target removal, keyboard focus and recovery wording before adding yield shortcuts or visual effects.
