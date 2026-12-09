# Visual stack

M4.1.1 retains the Angular DOM table and presents the native stack as compact card rows. Native order is top first: XMage `SpellStack.resolve` uses `peek`, and `GameView` inserts objects into the ordered `CardsView` in that order. The first row is labelled **Next to resolve**. A departure is labelled **Left stack**; it is never called a resolution without native prose establishing that outcome.

Each row exposes the supplied name, kind, controller, source, rules and exact target IDs. Unknown metadata stays unknown. Inspection and target/source highlights are presentation gestures, never game commands. Local authorized artwork uses the exact native printing/face through the existing bounded artwork service; missing artwork uses the original vector placeholder. Hidden objects never trigger artwork lookup.

Only adjacent equivalent visible abilities form expandable piles. The key includes controller, kind, ordered targets, complete supplied rules (including native chosen modes), complete visible source metadata and displayed card characteristics. Unknown controllers, missing/hidden sources, hidden objects and spells remain separate. Grouping retains every native object ID and its index; expanding reveals individual inspection controls. It changes neither authoritative state nor rules resolution.

The controller is supplied by a narrow pinned `GameView` extension in [Prepare-XMageStack.ps1](../scripts/Prepare-XMageStack.ps1). It copies `StackObject.getControllerId()` for existing public stack objects, retains the explicit native serialized UID, and changes no rules or decisions. Both bundled server and bridge load the same class. Original native jars remain unchanged. The script checks the exact upstream source hash and emits a build provenance record. An older view without this field produces an unknown controller and is excluded from equivalence grouping.

The rail has separate interaction scrolling and a persistent compact history area. Hover uses the existing inert magnifier outside document flow; only an explicit pin opens the rail inspector. The public spectator uses the same distinction. Pile expansion and inspection have keyboard/click controls; right-click is never required. Entrance/exit decoration is inert, bounded and disabled for reduced motion. Accepted snapshots and action hit targets never wait for animation.

See [validation and limitations](StackValidation.md). Synthetic 80/100-object presentation checks do not certify native rules, complete matches or human usability.
