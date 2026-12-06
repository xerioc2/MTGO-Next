# M3.2 — Battlefield layouts

Gameplay uses the available viewport instead of a vertically stacked dashboard. The application navigation becomes a narrow icon rail with accessible labels. Phase, active player and priority remain visible at the top. The local hand has its own horizontal scroll area. A configurable 260–400 px control rail scrolls independently of the battlefield.

| Players | Arrangement | Evidence boundary |
| --- | --- | --- |
| Two | Opponent above, local battlefield below, hand at bottom | Actual Modern and Commander gameplay |
| Three | Two opponents share the upper row; local area spans the lower row | Synthetic renderer geometry only; three-seat setup is not promoted |
| Four | Three opponents share the upper row; local area spans the lower row | Actual local Commander gameplay |

Creatures and other permanents occupy horizontal lanes; lands use compact readable rows. Individual lanes can scroll. Public graveyard/exile and native Commander information are in a drawer. Native seat-order chips preserve eliminated players; their battlefield panels contract/disappear while surviving opponents gain space. A controlled player's elimination is distinct from the native multiplayer result. Display order never changes the authenticated `Players[0]` boundary.

Life, clocks, hidden-hand counts, library counts, command zones, active/priority flags and defending-player emphasis use projected native information. Legal player/permanent choices and combat assignments use current engine IDs. Target and combat lines are decorative; the precise offered controls remain available in the decision rail.

Tested sizes are 1920×1080, 2560×1440, 3440×1440 and 1280×800, plus 125% Electron zoom. The ordinary four-player view must keep document height within viewport height; internal scrolling is permitted. Those checks also run on captured large native boards. Fullscreen is a normal player control. These measurements do not certify every monitor, OS scaling setting or arbitrary minimum window size.

At small sizes, use the card inspector for long names/rules and scroll an individual lane for large boards. Card/hand sizes and rail width are adjustable in Table settings. Enlarging every control does not create additional screen area; extreme combinations remain a usability limitation. Screenshot pairs and exact geometry measurements are in [visual validation](M32VisualValidation.md).
