# M3.3 — Gameplay validation

Validation is in progress. The current candidate is not yet a completed milestone or a public release. Final artifact identity, completed real games, actual decision coverage, screenshots, interaction counts and unresolved limitations will be recorded here after the bounded desktop checks.

Fast checks currently pass: 110 .NET tests, 92 frontend tests and 14 native check programs. These include the existing security, hidden-information, recovery and serialization guards, plus new choice-window, consent, manual-preference and collection checks. They are contract/regression evidence rather than human playtesting or every-card certification.

The candidate retains the pinned XMage engine and bundled runtimes. No proprietary client assets or remote Scryfall images are included. The MIT project license is packaged alongside third-party notices; Magic names, rules text and separately authorized artwork have distinct rights. The remote license commit was merged without rewriting history or publishing anything.
