using Gde.Core;
using Gde.Places;

namespace Gde.Story;

/// <summary>Where to go first when a mission asks for something the player does not have yet.</summary>
public static class StoryErrand
{
    /// <summary>The nearest shop that sells what is missing; null when there is nothing to buy (waiting for the night).</summary>
    public static WorldPos? Shop(string? missing, SiteIndex sites, WorldPos from)
    {
        if (missing != "owns:bike") return null;
        var best = -1;
        var near = double.PositiveInfinity;
        for (var i = 0; i < sites.Count; i++)
            if (sites[i] is { Kind: SiteKind.Shop, Sub: "fietsen" } shop && from.DistanceTo(new WorldPos(shop.X, shop.Y)) is var d && d < near) (best, near) = (i, d);
        return best < 0 ? null : new WorldPos(sites[best].X, sites[best].Y);
    }
}
