# M3.2 — Local playmats

Open **Table settings** from the gameplay toolbar or Settings navigation. Choose Midnight felt, Slate geometry, Ember dusk or Warm linen; these are original procedural CSS themes. Menu appearance is independent.

Import a still PNG, JPG or WebP to use a personal background. Imports remain on this computer in the application's IndexedDB media store. The file is never sent to the API or an outside service. The validator checks signature, bytes and dimensions before decoding, then checks the decoded bitmap and closes it. Limits are 12 MiB, 8192 px per side and 20 million pixels. SVG, animated PNG/WebP and undecodable images are rejected.

Up to four imported playmats / 48 MiB are retained independently of the card-art budget. Choose fill, fit-whole-image or tile; position the background horizontally/vertically and adjust dimming (0–85%) and blur (0–6 px). These effects apply behind the cards and controls, never to card artwork. Missing files fall back to the original table and show a local warning.

Table preferences live in the additive `mtgo-visual-v1` setting. Existing `mtgo-scale` supplies the initial board size; existing menu-theme and deck/inventory records are preserved. New settings do not rewrite the old scale preference. **Reset table appearance** resets presentation without deleting imported images or changing the menu theme. Remove a playmat or clear artwork separately. Concurrent restores are generation-bound so an earlier image cannot replace a later selection.

The packaged test uses original generated PNG/JPG/WebP assets, rejects SVG, displays the imported background, exercises fullscreen and restarts the application before checking persistence. See [executed results](M32VisualValidation.md). This does not certify every malformed image codec or every Windows display configuration.
