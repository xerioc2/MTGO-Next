import { describe, it, expect } from "vitest";
import { parseDeck, exportDeck } from "./deck-tools";
const cards = [
  {
    id: "bolt",
    name: "Lightning Bolt",
    type: "Instant",
    color: "Red",
    quantity: 4,
  },
  {
    id: "mountain",
    name: "Mountain",
    type: "Land",
    color: "Colorless",
    quantity: 24,
  },
];
describe("deck text interchange", () => {
  it("round trips mainboard and sideboard without losing names", () => {
    const deck = parseDeck(
      "2 Lightning Bolt\n20 Mountain\nSideboard\n2 Lightning Bolt",
      cards,
      "Red",
    );
    expect(parseDeck(exportDeck(deck, cards), cards, "Red")).toEqual(deck);
  });
  it("accepts SB prefixes, case differences and comments", () => {
    expect(
      parseDeck(
        "# draft\n2 lightning bolt\nSB: 2 Lightning Bolt",
        cards,
        "Draft",
      ).entries,
    ).toHaveLength(2);
  });
  it("merges duplicates within a region", () => {
    expect(
      parseDeck("1 Lightning Bolt\n2 Lightning Bolt", cards, "Draft").entries,
    ).toEqual([{ cardId: "bolt", quantity: 3, sideboard: false }]);
  });
  it("counts ownership across both regions", () => {
    expect(() =>
      parseDeck(
        "4 Lightning Bolt\nSideboard\n1 Lightning Bolt",
        cards,
        "Draft",
      ),
    ).toThrow("only 4 copies");
  });
  it("reports unknown names and malformed lines", () => {
    expect(() => parseDeck("1 Invented Card", cards, "Draft")).toThrow(
      "Line 1",
    );
    expect(() => parseDeck("Lightning Bolt", cards, "Draft")).toThrow(
      "expected",
    );
  });
  it("rejects empty, zero and oversized imports", () => {
    expect(() => parseDeck("", cards, "Draft")).toThrow();
    expect(() => parseDeck("0 Mountain", cards, "Draft")).toThrow();
    expect(() => parseDeck("x".repeat(100001), cards, "Draft")).toThrow();
  });
});
