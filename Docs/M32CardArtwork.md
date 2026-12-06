# M3.2 — Artwork and rights

**Remote Scryfall downloads are disabled.** Original geometric placeholders ship with the application. A separate optional provider loads raster files that the user has permission to use from local IndexedDB storage. No official card artwork is bundled or downloaded by this feature.

Official sources reviewed for this milestone:

- [Scryfall API overview](https://scryfall.com/docs/api): describes API/image uses, request etiquette and the connection to Wizards' Fan Content Policy; it does not establish a clear grant for this standalone playable client.
- [Scryfall terms](https://scryfall.com/docs/terms): the user-post license is not a general license to redistribute Wizards' card illustrations.
- [Scryfall image documentation](https://scryfall.com/docs/api/images): describes image variants and restrictions concerning proportions, notices, cropping, alterations and attribution.
- [Wizards Fan Content Policy](https://company.wizards.com/en/legal/fancontentpolicy): restricts use of Wizards IP in other games/game components, including free products, and does not resolve this alternate-client use for us.

The intended use remains unclear. This is a documented integration decision, not a legal clearance or a claim that third-party assets are freely licensed. Enabling a remote provider requires a resolved permission basis plus a reviewed request, cache and attribution policy. The disabled provider performs no network work; the rest of the milestone is independent of it. Research HTML/text is retained outside tracked source in `.local/m32/research`.

The local alternative uses exact `xmage:<set>:<collector-number>` identities plus printed face 0 or 1. Set-code case is canonicalized to the native catalog; collector numbers are preserved. Names, pool hashes and live instance UUIDs are never artwork keys. Known tokens with an actual printing may use the same path; tokens/emblems without an identity retain placeholders. Arbitrary token artwork discovery is not implemented.

`ArtworkProvider` returns a bounded-lifetime `MediaLease` rather than engine objects. `CardArtwork` loads on intersection, chooses small/normal variants and releases old leases. Hidden objects return before cache access, including a printing already present locally. Printed-face inspection is a guarded catalog metadata POST; switching the inspection face never transforms or plays a card.

Local import accepts still PNG/JPG/WebP up to 8 MiB, 8192 px per side and 20 million pixels. Signature/dimension checks precede decoding. SVG/animation/invalid images are rejected. Three concurrent media tasks are allowed. The original and proportional 240/768 px derivatives are accounted in a configurable 16–512 MiB LRU budget (default 128). At most twelve unused object URLs are retained; visible leases are released on identity/visibility changes. Cache clearing preserves decks, inventory and playmats.

Artist and permission/source notes are stored with the imported image and shown in inspection. Images use `object-fit: contain`, retain the complete original and are never filtered, dimmed or cropped for a card frame. Playmat effects apply to a separate background layer. Local imports are not uploaded and work without a remote provider. The desktop CSP permits local blob images while retaining same-origin connections, script isolation and object blocking.

[Validation](M32VisualValidation.md) distinguishes parser/boundary tests, real packaged image imports and native gameplay. The user remains responsible for choosing images they are authorized to use; the application cannot infer ownership from a local file.
