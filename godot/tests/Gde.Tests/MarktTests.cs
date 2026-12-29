using Gde.Markt;

namespace Gde.Tests;

public static class MarktTests
{
    private static double ToEdge(At p, At[] ring)
    {
        var best = double.MaxValue;
        for (var i = 0; i < ring.Length; i++)
        {
            At a = ring[i], b = ring[(i + 1) % ring.Length];
            double du = b.U - a.U, dv = b.V - a.V;
            var t = Math.Clamp(((p.U - a.U) * du + (p.V - a.V) * dv) / Math.Max(1e-9, du * du + dv * dv), 0, 1);
            best = Math.Min(best, Math.Sqrt(Math.Pow(a.U + du * t - p.U, 2) + Math.Pow(a.V + dv * t - p.V, 2)));
        }
        return best;
    }

    [Test]
    public static void Markt_doors_of_the_halls_stand_at_a_wall_of_their_building()
    {
        foreach (var site in MarktData.All)
            foreach (var door in site.Doors)
                Check.That(ToEdge(door, site.Outline) < 3.5, $"{site.Id}: deur op {door.U:0.0},{door.V:0.0} staat los van de gevel");
    }

    [Test]
    public static void Markt_frames_go_there_and_back()
    {
        foreach (var site in MarktData.All)
        {
            var (x, y) = site.ToWorld(12.5, -3);
            var back = site.ToLocal(x, y);
            Check.That(Math.Abs(back.U - 12.5) < 1e-6 && Math.Abs(back.V + 3) < 1e-6, site.Id);
            Check.That(site.Outline.Length >= 4 && site.Outline.All(p => Math.Abs(p.U) < 45 && Math.Abs(p.V) < 45), site.Id + ": plattegrond");
        }
    }
}
