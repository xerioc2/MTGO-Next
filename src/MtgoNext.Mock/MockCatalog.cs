using System.Collections.Immutable;
using MtgoNext.Domain;

namespace MtgoNext.Mock;

// Card names are real. Ownership, artwork and gameplay remain local mock data.
public static class MockCatalog
{
    public static ImmutableArray<CollectionCard> Cards { get; } = [
        new("grove", "Forest", "Land", "Colorless", 24),
        new("scout", "Elvish Visionary", "Creature", "Green", 4),
        new("spark", "Lightning Bolt", "Instant", "Red", 4),
        new("warden", "Wall of Omens", "Creature", "White", 4),
        new("island", "Island", "Land", "Colorless", 24),
        new("mountain", "Mountain", "Land", "Colorless", 24),
        new("plains", "Plains", "Land", "Colorless", 24),
        new("swamp", "Swamp", "Land", "Colorless", 24),
        new("counterspell", "Counterspell", "Instant", "Blue", 4),
        new("ponder", "Ponder", "Sorcery", "Blue", 4),
        new("preordain", "Preordain", "Sorcery", "Blue", 4),
        new("opt", "Opt", "Instant", "Blue", 4),
        new("llanowar", "Llanowar Elves", "Creature", "Green", 4),
        new("birds", "Birds of Paradise", "Creature", "Green", 4),
        new("cultivate", "Cultivate", "Sorcery", "Green", 4),
        new("giant-growth", "Giant Growth", "Instant", "Green", 4),
        new("duress", "Duress", "Sorcery", "Black", 4),
        new("murder", "Murder", "Instant", "Black", 4),
        new("negate", "Negate", "Instant", "Blue", 4),
        new("disenchant", "Disenchant", "Instant", "White", 4),
        new("pacifism", "Pacifism", "Enchantment", "White", 4),
        new("shock", "Shock", "Instant", "Red", 4),
        new("sol-ring", "Sol Ring", "Artifact", "Colorless", 1),
        new("ornithopter", "Ornithopter", "Artifact Creature", "Colorless", 4)
    ];
}
