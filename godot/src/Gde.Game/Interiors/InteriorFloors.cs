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

    public static InteriorFloors For(PlanTable table, InteriorPlan plan, double buildingHeight)
    {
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
