using Gde.Forum;

namespace Gde.Tests;

public static class ForumTests
{
    // every spot that can be reached on foot (no lift) from in front of the main door, on a 0.4 m grid
    private static HashSet<(int, int, int)> Reached()
    {
        const double Cell = 0.4;
        var door = ForumPlan.Doors[0];
        Spot a = ForumPlan.Ground[door.Edge], b = ForumPlan.Ground[door.Edge + 1];
        var s = (door.S0 + door.S1) / 2;
        // two metres in from the doorway (the ground ring runs so that this normal points inwards)
        double du0 = b.U - a.U, dv0 = b.V - a.V, len = Math.Sqrt(du0 * du0 + dv0 * dv0), nu = dv0 / len, nv = -du0 / len;
        if (!ForumPlan.Inside(a.U + du0 * s + nu * 2, a.V + dv0 * s + nv * 2, 0, 0)) (nu, nv) = (-nu, -nv);
        var start = (U: (int)Math.Round((a.U + du0 * s + nu * 2) / Cell), V: (int)Math.Round((a.V + dv0 * s + nv * 2) / Cell), H: 0);
        var seen = new HashSet<(int, int, int)> { start };
        var open = new Queue<(int U, int V, double H)>();
        open.Enqueue((start.U, start.V, 0));
        while (open.TryDequeue(out var at))
            foreach (var (du, dv) in new[] { (1, 0), (-1, 0), (0, 1), (0, -1) })
            {
                var (u, v) = (at.U + du, at.V + dv);
                if (ForumPlan.Stand(u * Cell, v * Cell, at.H) is not { } h) continue;
                if (seen.Add((u, v, (int)Math.Round(h * 2)))) open.Enqueue((u, v, h));
            }
        return seen;
    }

    [Test]
    public static void EveryLevelIsReachedOnFootOverTheEscalators()
    {
        var reached = Reached();
        for (var l = 0; l <= ForumPlan.Roof; l++)
        {
            var h = (int)Math.Round(ForumPlan.Levels[l] * 2);
            var west = reached.Any(c => c.Item3 == h && c.Item1 * 0.4 < ForumPlan.VoidWest - 2);
            var east = reached.Any(c => c.Item3 == h && c.Item1 * 0.4 > ForumPlan.VoidEast + 2);
            Check.That(west && east, $"level {l}: west {west}, east {east}");
        }
    }

    [Test]
    public static void TheDoorLetsAWalkerInAndTheWallDoesNot()
    {
        var door = ForumPlan.Doors[0];
        Spot a = ForumPlan.Ground[door.Edge], b = ForumPlan.Ground[door.Edge + 1];
        double du = b.U - a.U, dv = b.V - a.V, len = Math.Sqrt(du * du + dv * dv);
        // inward normal
        double nu = -dv / len, nv = du / len;
        if (!ForumPlan.Inside(a.U + du / 2 + nu * 2, a.V + dv / 2 + nv * 2, 0, 0)) (nu, nv) = (-nu, -nv);
        bool Enters(double s)
        {
            var (x, y) = ForumPlan.ToWorld(a.U + du * s - nu, a.V + dv * s - nv);
            var (tx, ty) = ForumPlan.ToWorld(a.U + du * s + nu * 3, a.V + dv * s + nv * 3);
            double z = 0;
            for (var i = 0; i < 40; i++)
                if (ForumPlan.Step(x, y, z, (tx - x) / (40 - i), (ty - y) / (40 - i)) is { } step) (x, y, z) = step;
            var p = ForumPlan.ToLocal(x, y);
            return ForumPlan.Inside(p.U, p.V, 0, 1);
        }
        Check.That(Enters((door.S0 + door.S1) / 2), "the main door is shut");
        Check.That(!Enters(0.05), "walked through the wall");
    }

    [Test]
    public static void EscalatorsCarryUpAndDownAndVisitorsStandOnFloors()
    {
        var up = ForumPlan.Ramps.First(r => r.Drift > 0);
        var (x, y) = ForumPlan.ToWorld(up.U0, up.V0);
        var z = up.H0;
        for (var i = 0; i < 2000; i++)
        {
            var (dx, dy) = ForumPlan.Carry(x, y, z, 1 / 30.0);
            if (ForumPlan.Step(x, y, z, dx, dy) is { } step) (x, y, z) = step;
        }
        Check.That(z > up.H1 - 0.3, $"carried to {z:0.0} instead of {up.H1}");
        Check.That(ForumCrowd.Count > 60, "too few visitors");
        for (var i = 0; i < ForumCrowd.Count; i++)
        {
            var v = ForumCrowd.At(i, 12345.6);
            if (v.Level == ForumCrowd.Stall) Check.That(BikeStall.Plate(v.U, v.V), $"visitor {i} outside the store");
            else Check.That(v.H >= 0 && v.H <= ForumPlan.Top && ForumPlan.Inside(v.U, v.V, v.H, 0), $"visitor {i} outside the building");
            Check.That(v == ForumCrowd.At(i, 12345.6), "the crowd is not the same for everyone");
        }
    }
}
