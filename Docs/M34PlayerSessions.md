# M3.4 — Independent player sessions

Implementation in progress. Each desktop network profile owns its local library/preferences and a separate authenticated gateway identity. Display names and native seat order are not authentication. A player may join a private table only using a valid admission invitation; each submits their own native-compatible deck and explicitly marks ready.

Human mulligans, priority, mana, targets, combat, sideboarding and concessions remain explicit native decisions. No harness controls a normal player seat. A temporarily disconnected desktop must reconnect as the same authenticated identity while the shared native session lives. Stale or uncertain commands are not automatically replayed. Engine loss cannot be repaired from UI snapshots.
