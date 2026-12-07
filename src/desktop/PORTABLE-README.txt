MTGO Next 0.10.0-alpha.1 - Windows x64 portable local alpha

PRIVATE HUMAN MULTIPLAYER (controlled same-computer alpha)
Open MTGO Next Server.exe and keep its window running. Close the offline engine
first. Issue a separate personal player access code for each human, then open
MTGO Next Multiplayer.exe. A second player can use New Player Window. Each profile
has its own library and credentials; use the Players menu to reopen a profile.
Connect with the personal code, import/select your own deck, create a private game
or join its separate game invitation, mark Ready, then the owner selects Start Match.
All Magic decisions remain manual. Closing a player window preserves the shared
game while its service and native clocks continue. Stopping the service loses active
games. This alpha uses pinned TLS over loopback; cross-machine/public hosting is
not enabled. MTGO Next.exe retains the existing offline mode.

Extract the entire ZIP, then open MTGO Next.exe. Keep all extracted files together.
No .NET, Node.js, Java, terminal or developer tools are required to run it.
The first launch starts a local XMage rules engine and may take a minute.

Open Deckbuilder to search the installed XMage card catalog, create/edit a deck,
or import a .txt/.dck file or pasted list. Plain text, XMage and Arena-style lists
are supported, including qualified printings and a separate Sideboard section.
Save your deck, open Match, choose its constructed format and "XMage computer",
then choose "Validate deck and start match". XMage validates the deck; unknown
cards, unavailable printings and invalid decks produce explanations.

You make your own decisions. The application does not auto-play your cards or
pass your priority. Choose the currently offered controls for mulligans, spells,
mana, targets, combat and sideboarding. Unsupported decisions pause explicitly.
Only the explicit computer opponent controls its own seat.

Native target, trigger, replacement and mana preferences are explicitly manual.
Large engine choice lists have search and pages; search never answers a game prompt.
Hand visibility controls let you allow/block requests and revoke earlier grants.
Allowing requests never grants visibility by itself; approve each request separately.
Collection adds remembered filters/sorting, compact lists, exact-printing inspection,
Ctrl+F to find, Ctrl+S to save, and optional deck drag/drop with click alternatives.

Two-player best-of-three workflows are available for Standard, Pioneer, Modern,
Legacy, Vintage and Pauper. Legality follows the bundled engine's card pool and
ban lists, not a live rules update. The catalog includes 94,360 engine printings;
that count is not a claim that every card/decision has been playtested.
Commander adds explicit Commander/Background/Companion deck regions and local
two/four-seat workflows against XMage computers. Import lists with role headers,
or assign roles in Deckbuilder; ordinary sideboards are never silently treated
as commanders. Native validation decides legal commanders/pairs/color identity.
Open Events, or choose "Play Sealed / Limited" from Match, to enter a local
Sealed Swiss event. Select a native six-booster configuration and computers.
Build manually from your own generated pool; add basic lands, inspect/filter
cards, save event progress and choose "Validate and submit Sealed deck".
XMage validates the deck, constructs its computers' independent pools/decks,
creates round matches and supplies standings/results. Use the Limited editor
again for sideboarding. A complete match is distinct from a complete event.
Keep the application open: saved pool edits cannot restore a stopped engine.
Native sideboarding has its own server time limit; submit before it expires.
For Booster Draft or Cube Draft, open Events or "Draft / Cube" from Match,
choose the Limited format, native product, event structure and pod size.
Select a card in the current pack, inspect it and explicitly confirm the pick.
The native pick timer continues while you inspect cards or reload the window;
XMage can enforce an automatic pick at its deadline. The client never picks
for you. Construction starts after the native draft completes. Use the same
Limited editor, validate/submit, and play through the event's native rounds.
Save a local Limited deck copy to preserve your deck/pool as a separate record;
that record cannot recreate a stopped event. Cube support uses the installed
Cube Tutor 360 Pauper definition. Other cubes/custom imports are not offered.
Native sideboarding can auto-complete/submit at expiry; submit before it ends.
Remote human matchmaking remains unavailable.
See "Formats and supported features" and the documented per-workflow evidence.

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
