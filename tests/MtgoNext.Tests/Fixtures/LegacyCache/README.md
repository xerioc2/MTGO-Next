# Historical application cache fixtures

These four byte-preserved XMage distribution configuration files reproduce the M4.8 stale-cache finding. Their exact SHA-256 values and sizes are pinned in `NativeCacheMigration.cs` and `Docs/Validation/M48/StartupCacheRepair.json`. They were recovered from that reversible local quarantine, not from player records. XMage's distribution notices remain in `spikes/xmage/THIRD-PARTY-NOTICES.md`.

The `.fixture` files are test inputs only. They are never executed, interpreted as security policy, or copied into a portable runtime. The retirement policy recognizes only their exact bytes at their exact historical config paths. The caller separately verifies every current bundle file before invoking migration.
