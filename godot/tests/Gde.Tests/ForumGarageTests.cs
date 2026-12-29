using Gde.Forum;
using Gde.Vehicles;

namespace Gde.Tests;

public static class ForumGarageTests
{
    // follows the surface along a polyline in small steps; returns the height at the end
    private static double Drive(double z, params (double U, double V)[] path)
    {
        Span<Obstacle> found = stackalloc Obstacle[64];
        for (var i = 1; i < path.Length; i++)
        {
            var (a, b) = (path[i - 1], path[i]);
            var steps = (int)(Math.Sqrt((b.U - a.U) * (b.U - a.U) + (b.V - a.V) * (b.V - a.V)) / 0.25) + 1;
            for (var s = 0; s <= steps; s++)
            {
                double u = a.U + (b.U - a.U) * s / steps, v = a.V + (b.V - a.V) * s / steps;
                var h = ForumGarage.Height(u, v, z) ?? 0;
                Check.That(Math.Abs(h - z) < 0.3, $"a step at ({u:0.0},{v:0.0}): {z:0.00} to {h:0.00}");
                z = h;
                if (z > ForumGarage.Under) continue;
                var (x, y) = ForumPlan.ToWorld(u, v);
                var n = ForumGarage.Obstacles(x, y, z, 0, 1, found);
                for (var o = 0; o < n; o++)
                {
                    var (ax, ay, bx, by) = (found[o].Ax, found[o].Ay, found[o].Bx, found[o].By);
                    double du = bx - ax, dv = by - ay, l2 = du * du + dv * dv;
                    var t = l2 > 0 ? Math.Clamp(((x - ax) * du + (y - ay) * dv) / l2, 0, 1) : 0;
                    var gap = Math.Sqrt(Math.Pow(x - ax - du * t, 2) + Math.Pow(y - ay - dv * t, 2)) - found[o].Radius;
                    Check.That(gap > 0.95, $"no room for a car at ({u:0.0},{v:0.0}) level {ForumGarage.LevelAt(z)}: {gap:0.00}");
                }
            }
        }
        return z;
    }

    [Test]
    public static void ACarCanDriveFromTheStreetToTheLowestLevel()
    {
        var z = Drive(0, (42, ForumGarage.LaneV), (ForumGarage.LaneFoot, ForumGarage.LaneV), (12, ForumGarage.LaneV), (12, 12), (21, 9), (20, 3.3), (17, 3.3));
        Check.That(Math.Abs(z - ForumGarage.Floor(1)) < 0.05, $"level 1: {z}");
        z = Drive(z, (17, 3.3), (-17, 3.3), (-21, 0), (-17, -3.3));
        Check.That(Math.Abs(z - ForumGarage.Floor(2)) < 0.05, $"level 2: {z}");
        z = Drive(z, (-17, -3.3), (17, -3.3), (21, 0), (17, 3.3));
        Check.That(Math.Abs(z - ForumGarage.Floor(3)) < 0.05, $"level 3: {z}");
        z = Drive(z, (17, 3.3), (-17, 3.3), (-20, 3.3));
        Check.That(Math.Abs(z - ForumGarage.Floor(4)) < 0.05, $"level 4: {z}");
    }

    [Test]
    public static void TheGlassRoundTheVoidStopsAWalker()
    {
        var (x, y) = ForumPlan.ToWorld(0, -10);
        var z = ForumGarage.Floor(2);
        var (tx, ty) = ForumPlan.ToWorld(0, 0);
        for (var i = 0; i < 100; i++)
            if (ForumGarage.Step(x, y, z, (tx - x) / 50, (ty - y) / 50) is { } step) (x, y, z) = step;
        Check.That(!ForumGarage.InVoid(ForumPlan.ToLocal(x, y).U, ForumPlan.ToLocal(x, y).V), "walked into the void");
    }

    [Test]
    public static void TheWalkwayCarriesDownAndUpInTheBicycleStore()
    {
        foreach (var (v, from, to) in new[] { (BikeStall.DownV, 0.0, BikeStall.Floor), (BikeStall.UpV, BikeStall.Floor, 0.0) })
        {
            var (x, y) = ForumPlan.ToWorld(from == 0 ? BikeStall.Top + 0.5 : BikeStall.East + 0.2, v);
            var z = from;
            if (from == 0) (x, y) = ForumPlan.ToWorld(BikeStall.Top - 0.4, v);
            for (var i = 0; i < 60 * 40; i++)
            {
                var carry = ForumGarage.Carry(x, y, z, 1.0 / 60);
                if (ForumGarage.Step(x, y, z, carry.Dx, carry.Dy) is { } step) (x, y, z) = step;
            }
            Check.That(Math.Abs(z - to) < 0.2, $"walkway at v {v} ends at {z:0.00}");
        }
    }

    [Test]
    public static void TheRacksHaveFreeAndTakenPlacesInReach()
    {
        Check.That(BikeStall.Slots.Count(s => s.Taken) > 40 && BikeStall.Slots.Count(s => !s.Taken && s.Tier == 0) > 10, "racks");
        var free = BikeStall.Slots.First(s => !s.Taken && s.Tier == 0);
        Check.That(BikeStall.SlotAt(free.U + 0.2, free.V) >= 0, "no free slot beside it");
    }
}
