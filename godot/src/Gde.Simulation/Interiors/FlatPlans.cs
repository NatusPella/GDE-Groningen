using Gde.Core;

namespace Gde.Interiors;

/// <summary>
/// The apartments of a baked block of flats as homes of their own (#1401; game/js/interiorflat.js, inbraak.js): each
/// has its own resident, loot and lock. The simulation keeps the player at the height of the ground floor, so an
/// apartment lies in the frame of the building and its door is the spot on the gallery.
/// </summary>
public static class FlatPlans
{
    /// <summary>The plan of the apartment on a level, or null: no apartment there, or a room of a hotel.</summary>
    public static InteriorPlan? Of(InteriorPlan plan, int level)
    {
        if (plan.Baked is not { } baked || level <= 0 || level >= baked.Levels.Count || plan.Variant == "hotel") return null;
        var flat = baked.Levels[level];
        if (flat.Apartment == 0) return null;
        return plan with { Layout = flat.Layout, Seed = SeedOf(plan.Seed, flat.Floor, flat.Apartment) };
    }

    /// <summary>The same home for every player and every run; it stays positive, as a building id does.</summary>
    public static ulong SeedOf(ulong building, int floor, int number) =>
        unchecked((ulong)InteriorPlanner.SeedOf((long)building + (floor * 1000L + number) * 7919) >> 1);

    /// <summary>The front door on the gallery, in world coordinates; the street door when the bake has none.</summary>
    public static WorldPos Door(InteriorPlan plan, int level)
    {
        var levels = plan.Baked!.Levels;
        var flat = levels[level];
        foreach (var gallery in levels)
            if (gallery.Floor == flat.Floor && gallery.Apartment == 0)
                foreach (var spot in gallery.Layout.Use)
                    if (spot.Id == "aanbellen" && spot.Number == flat.Apartment) return plan.Frame.ToWorld(spot.U, spot.V);
        return plan.Door;
    }

    /// <summary>Where somebody stands who just came in.</summary>
    public static (double U, double V)? Entrance(Layout flat) =>
        flat.Use.Find(s => s.Id == "gang") is { } spot ? (spot.U, spot.V) : null;
}
