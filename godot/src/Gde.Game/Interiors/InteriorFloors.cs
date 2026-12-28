using Gde.Interiors;

namespace Gde.Game.Interiors;

public enum WayUp { None, Stairs, Lift }

/// <summary>
/// The floors above the ground floor (interiorupper.js): which building has them, their layouts and the spot of the stairs
/// or the lift, the same on every floor. Pure and seeded. The floors are drawn in turn at one height: presentation only,
/// the simulation keeps the player at the ground floor of the building.
/// </summary>
public sealed record InteriorFloors(Layout[] Levels, WayUp Way, double U, double V)
{
    private const double Storey = 3, Clear = 1.1;
    public const int Most = 8;

    /// <summary>The floors of a baked interior, apartments included; null for a room the port planned itself.</summary>
    public IReadOnlyList<BakedLevel>? Baked { get; init; }

    private bool IsFloor(int level) => Baked is null || Baked[level].Apartment == 0;

    /// <summary>Where the stairs or the lift lead from a floor: the next floor up, from the top back down.</summary>
    public int Next(int level)
    {
        for (var i = 1; i <= Levels.Length; i++)
            if (IsFloor((level + i) % Levels.Length)) return (level + i) % Levels.Length;
        return level;
    }

    /// <summary>How many floors the stairs or the lift serve, the ground floor included.</summary>
    public int FloorCount => Enumerable.Range(0, Levels.Length).Count(IsFloor);

    /// <summary>The next choice on the lift panel: from the floor shown to the one after it, never the own floor.</summary>
    public int Choose(int level, int chosen)
    {
        var next = Next(chosen < 0 ? Next(level) : chosen);
        return next == level ? Next(next) : next;
    }

    /// <summary>The number of a floor, for the player.</summary>
    public int FloorNumber(int level) => Baked?[level].Floor ?? level;

    /// <summary>The front door on a gallery within reach, or null.</summary>
    public UseSpot? BellAt(int level, double u, double v) =>
        Levels[level].Use.FirstOrDefault(s => s.Id == "aanbellen" && Math.Abs(s.U - u) <= 0.8 && Math.Abs(s.V - v) <= 0.8);

    /// <summary>The home behind a numbered door, or -1.</summary>
    public int Apartment(int floor, int number)
    {
        for (var i = 0; Baked is not null && i < Baked.Count; i++)
            if (Baked[i].Floor == floor && Baked[i].Apartment == number) return i;
        return -1;
    }

    /// <summary>The gallery an apartment opens on, or -1 when this level is not an apartment.</summary>
    public int Gallery(int level) => IsFloor(level) ? -1 : Apartment(Baked![level].Floor, 0);

    private static InteriorFloors From(BakedInterior baked)
    {
        var levels = baked.Levels.Select(l => l.Layout).ToArray();
        var floors = baked.Levels.Count(l => l.Apartment == 0);
        var ground = levels[0];
        var lift = ground.Use.Find(s => s.Id == "lift");
        var spot = lift ?? ground.Use.Find(s => s.Id == "trap");
        double u = spot?.U ?? 0, v = spot?.V ?? ground.Hall.V0 + 1;
        if (spot is null && baked.Levels[0].Stairs is { } st) (u, v) = ((st.U0 + st.U1) / 2, st.VBot - 0.5);
        // the landing stays free on the floors above
        for (var i = 1; i < levels.Length; i++)
        {
            if (baked.Levels[i].Apartment != 0) continue;
            levels[i].Items.RemoveAll(x => x.Solid && x.Rect.Distance(u, v) < 0.35);
        }
        var way = floors < 2 ? WayUp.None : lift is not null ? WayUp.Lift : WayUp.Stairs;
        return new InteriorFloors(levels, way, u, v) { Baked = baked.Levels };
    }

    public static InteriorFloors For(PlanTable table, InteriorPlan plan, double buildingHeight)
    {
        if (plan.Baked is { } baked) return From(baked);
        var ground = new InteriorFloors([plan.Layout], WayUp.None, 0, 0);
        var lift = plan.Variant is "appartement" or "hotel" || plan.Kind == "kantoor" && buildingHeight >= 3 * Storey;
        var has = plan.Kind is "woning" or "kantoor" or "horeca" || plan.Variant is "hotel" or "gemeente" or "school"
            || plan.Kind == "winkel";
        var count = Math.Min(Most, (int)Math.Round(buildingHeight / Storey));
        var hall = plan.Layout.Hall;
        if (!has || count < 2 || buildingHeight < 5.6 || hall.Width < 4 || hall.Depth < 4.5) return ground;
        if (!lift) count = 2;

        // the reachable floor nearest to a back corner
        var grid = plan.Layout.Grid();
        (double U, double V)? spot = null;
        var best = double.MaxValue;
        for (var k = 0; k < grid.Nv; k++)
        for (var i = 0; i < grid.Nu; i++)
        {
            if (!grid.Reached[k * grid.Nu + i]) continue;
            double u = grid.U(i), v = grid.V(k), d = (u - hall.U0) + (hall.V1 - v);
            if (d < best) (best, spot) = (d, (u, v));
        }
        if (spot is not { } at) return ground;

        var levels = new Layout[count];
        levels[0] = plan.Layout;
        for (var level = 1; level < count; level++)
        {
            var upper = LayoutGenerator.Generate(table, Rule(plan), hall, plan.Layout.Height, plan.Seed + (ulong)level * 7919);
            // the landing stays free
            upper.Items.RemoveAll(i => i.Solid && i.Rect.Distance(at.U, at.V) < Clear);
            upper.People.RemoveAll(p => Math.Abs(p.U - at.U) < Clear && Math.Abs(p.V - at.V) < Clear);
            levels[level] = upper;
        }
        return new InteriorFloors(levels, lift ? WayUp.Lift : WayUp.Stairs, at.U, at.V);
    }

    private static PlanRule Rule(InteriorPlan plan)
    {
        var like = new Palette(plan.Layout.Palette.Wall, plan.Layout.Palette.Floor, plan.Layout.Palette.Accent);
        static FurnitureRule F(string type, string place, int count = 1, bool run = false, bool chairs = false, double chance = 1) =>
            new(type, place, run, count, chance, Chairs: chairs);
        return plan.Kind switch
        {
            "kantoor" => new PlanRule(like, [F("desk", "tables", chairs: true), F("bookcase", "left", 2), F("plant", "corner")], Npc: [new("medewerker", 2)]),
            "winkel" => new PlanRule(like, [F("shelf", "back", run: true), F("shelf", "left", run: true), F("gondola", "rows")], Npc: [new("klant", 2)]),
            "publiek" when plan.Variant != "hotel" => new PlanRule(like, [F("desk", "tables", chairs: true), F("cabinet", "left", 2), F("plant", "corner")], Npc: [new("bezoeker", 2)]),
            // homes, rooms of a hotel and the landlord above a bar
            _ => new PlanRule(like, [F("bed", "back", plan.Variant == "hotel" ? 2 : 1), F("wardrobe", "left"), F("cabinet", "right"),
                F("table", "center", chairs: true), F("sofa", "right", chance: 0.6), F("plant", "corner")]),
        };
    }
}
