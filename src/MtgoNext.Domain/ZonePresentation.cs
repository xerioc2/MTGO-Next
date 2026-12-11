namespace MtgoNext.Domain;

// Presentation metadata may only point to an already authorized graveyard object.
public static class ZonePresentation
{
    public static bool IsValid(GameSnapshot state) => state.Zones.All(zone =>
        (!zone.OrderKnown || zone.Name == "graveyard" && zone.Id is null) &&
        (zone.TopCardId is null || zone.Name == "graveyard" && zone.Id is null && zone.OrderKnown && zone.Count > 0 &&
            state.Cards.Any(card => card.Id == zone.TopCardId && card.Zone == "graveyard" && card.Owner == zone.Owner && card.Visible)));
}
