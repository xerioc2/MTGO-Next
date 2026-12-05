MTGO Next 0.3.0-alpha.1 - Windows x64 portable local alpha

Extract the entire ZIP, then open MTGO Next.exe. Keep all extracted files together.
No .NET, Node.js, Java, terminal or developer tools are required to run it.
The first launch starts a local XMage rules engine and may take a minute.

In Player Mode, expand "Deck library and new match", choose a saved deck and
"XMage computer", then choose "Validate deck and start match". To import a
supported deck, expand "Save or import a library deck", enter a name and list,
then import and select it. Use quantities and real card names, with a separate
"Sideboard" section. The bundled catalog is limited; unknown cards are rejected.

You make your own decisions. The application does not auto-play your cards or
pass your priority. Choose the currently offered controls for mulligans, spells,
mana, targets, combat and sideboarding. Unsupported decisions pause explicitly.
Only the explicit computer opponent controls its own seat.

This initial build supports a subset of Modern two-player best-of-three matches.
Other constructed formats, multiplayer setup, Commander, draft, sealed and
tournaments are unavailable in this alpha. Not all Magic cards or decisions are
supported. See "Formats and supported features" in the match screen.

Saved decks and private session data live in %APPDATA%\MTGO Next, independently
of the extracted folder. Moving/replacing the folder preserves that library.
The first portable alpha uses fixed loopback ports 4200, 5274, 5280 and
17181-17182. Close any existing MTGO Next development session before launching.
It refuses occupied ports; it never adopts or kills an unrelated application.
Reconnect from the MTGO Next menu refreshes pairing without replaying actions.
Closing an active game asks for confirmation. Exiting the engine ends that game;
only a bridge restart while the same engine lives can restore a session.

This is an unsigned local alpha, not a publicly released or certified product.
No official MTGO services, account or proprietary card artwork are used.
Original placeholder artwork is included. Magic names/text/trademarks have
separate rights. No Wizards, Daybreak or XMage endorsement is implied.

Electron/Chromium notices are beside the executable. Java licenses/notices are
under resources\runtime\java\legal. XMage notices and exact runtime pins are
under resources\runtime\notices. Full third-party redistribution/source
obligation review remains pending; this local artifact has not been published.
