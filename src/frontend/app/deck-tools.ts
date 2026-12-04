import { CollectionCard, Deck } from "./models";

/** Text deck interchange is intentionally limited to names in the local catalog. */
export function parseDeck(
  text: string,
  cards: CollectionCard[],
  name: string,
): Deck {
  if (text.length > 100_000) throw Error("Deck text is too large.");
  const entries: Deck["entries"] = [];
  let sideboard = false;
  for (const [index, raw] of text.split(/\r?\n/).entries()) {
    let line = raw.trim();
    if (!line || line.startsWith("//") || line.startsWith("#")) continue;
    if (/^sideboard:?$/i.test(line)) {
      sideboard = true;
      continue;
    }
    const isSideboard = sideboard || /^SB:\s*/i.test(line);
    line = line.replace(/^SB:\s*/i, "");
    const match = /^(\d+)\s*x?\s+(.+?)\s*$/.exec(line);
    if (!match) throw Error(`Line ${index + 1}: expected "4 Lightning Bolt".`);
    const card = cards.find(
      (c) => c.name.toLowerCase() === match[2].toLowerCase(),
    );
    if (!card)
      throw Error(
        `Line ${index + 1}: "${match[2]}" is not in the local catalog.`,
      );
    const quantity = Number(match[1]);
    if (!Number.isSafeInteger(quantity) || quantity < 1)
      throw Error(`Line ${index + 1}: invalid quantity.`);
    const owned = entries
      .filter((e) => e.cardId === card.id)
      .reduce((s, e) => s + e.quantity, 0);
    if (owned + quantity > card.quantity)
      throw Error(
        `Line ${index + 1}: only ${card.quantity} copies of ${card.name} in the mock collection.`,
      );
    const existing = entries.find(
      (e) => e.cardId === card.id && e.sideboard === isSideboard,
    );
    if (existing) existing.quantity += quantity;
    else entries.push({ cardId: card.id, quantity, sideboard: isSideboard });
  }
  if (!entries.length) throw Error("Paste at least one card before importing.");
  return { name, entries };
}

export function exportDeck(deck: Deck, cards: CollectionCard[]): string {
  const lines = (sideboard: boolean) =>
    deck.entries
      .filter((e) => e.sideboard === sideboard)
      .map((e) => {
        const card = cards.find((c) => c.id === e.cardId);
        if (!card) throw Error(`Unknown card ID: ${e.cardId}`);
        return `${e.quantity} ${card.name}`;
      });
  return [...lines(false), "", "Sideboard", ...lines(true)].join("\n");
}
