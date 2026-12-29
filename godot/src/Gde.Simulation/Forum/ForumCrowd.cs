namespace Gde.Forum;

/// <summary>A visitor at one moment: world-independent spot, height, direction of walking and what they do.</summary>
public readonly record struct Visitor(int Id, int Level, double U, double V, double H, double Du, double Dv, bool Moving, bool Sitting);

/// <summary>
/// The people in the Forum. Where each of them is follows from the clock alone, so every player of a session sees the same
/// crowd without a byte on the wire.
/// </summary>
public static class ForumCrowd
{
    private readonly record struct Walk(int Level, double U0, double V0, double U1, double V1, double Speed, double Phase);

    private static readonly Walk[] Walks = BuildWalks();
    private static readonly (int Level, double U, double V, int Look)[] Seats = BuildSeats();
    private static readonly int[] Ridden = [0, 2, 4, 6, 8, 10, 13, 15];

    /// <summary>The level of who is in the bicycle store.</summary>
    public const int Stall = -1;

    private static bool Clear(int l, double u0, double v0, double u1, double v1)
    {
        var len = Math.Sqrt((u1 - u0) * (u1 - u0) + (v1 - v0) * (v1 - v0));
        for (var d = 0.0; d <= len; d += 0.3)
            if (ForumPlan.Stand(u0 + (u1 - u0) * d / len, v0 + (v1 - v0) * d / len, ForumPlan.Levels[l]) != ForumPlan.Levels[l]) return false;
        return true;
    }

    private static Walk[] BuildWalks()
    {
        var walks = new List<Walk>();
        var random = new Random(1928);
        for (var l = 0; l <= ForumPlan.Roof; l++)
        {
            var wanted = l == 0 ? 14 : l == ForumPlan.Roof ? 10 : 5;
            for (int made = 0, tries = 0; made < wanted && tries < 4000; tries++)
            {
                double u = random.NextDouble() * 76 - 38, v = random.NextDouble() * 34 - 17;
                var a = random.NextDouble() * Math.Tau;
                var far = 4 + random.NextDouble() * 9;
                double u1 = u + Math.Cos(a) * far, v1 = v + Math.Sin(a) * far;
                if (!Clear(l, u, v, u1, v1)) continue;
                walks.Add(new Walk(l, u, v, u1, v1, 0.7 + random.NextDouble() * 0.5, random.NextDouble() * 100));
                made++;
            }
        }
        // in the bicycle store under the square people come and go between the racks
        foreach (var (u, from, to) in new[] { (-61.25, 7.0, 21.0), (-55.75, 21, 8), (-50.25, 8, 20), (-44.0, 22, 7) })
            walks.Add(new Walk(Stall, u, from, u, to, 0.8 + random.NextDouble() * 0.4, random.NextDouble() * 100));
        return [.. walks];
    }

    private static (int, double, double, int)[] BuildSeats()
    {
        var random = new Random(77);
        return [.. ForumPlan.Props.Where(p => p.Kind == PropKind.Chair && random.NextDouble() < 0.28).Select(p => (p.Level, p.U, p.V, p.Look))];
    }

    public static int Count => Walks.Length + Seats.Length + Ridden.Length;

    /// <summary>Visitor i at <paramref name="seconds"/> of the shared clock.</summary>
    public static Visitor At(int i, double seconds)
    {
        if (i < Walks.Length)
        {
            var w = Walks[i];
            double du = w.U1 - w.U0, dv = w.V1 - w.V0, len = Math.Sqrt(du * du + dv * dv);
            // there, a pause, back, a pause
            var half = len / w.Speed + 3;
            var t = (seconds + w.Phase) % (half * 2);
            var back = t >= half;
            var leg = back ? t - half : t;
            var f = Math.Min(1, leg * w.Speed / len);
            if (back) f = 1 - f;
            var sign = back ? -1 : 1;
            return new(i, w.Level, w.U0 + du * f, w.V0 + dv * f, w.Level == Stall ? BikeStall.Floor : ForumPlan.Levels[w.Level], sign * du / len, sign * dv / len, leg * w.Speed < len, false);
        }
        if (i < Walks.Length + Seats.Length)
        {
            var (level, u, v, look) = Seats[i - Walks.Length];
            var (du, dv) = look switch { 0 => (1.0, 0.0), 1 => (-1.0, 0.0), 2 => (0.0, 1.0), _ => (0.0, -1.0) };
            return new(i, level, u, v, ForumPlan.Levels[level], du, dv, false, true);
        }
        var n = i - Walks.Length - Seats.Length;
        var r = ForumPlan.Ramps[Ridden[n]];
        // riding: standing still on the moving steps, then round again
        var ride = r.Length / ForumPlan.EscalatorSpeed;
        var k = (seconds + n * 3.7) % ride / ride;
        if (r.Drift < 0) k = 1 - k;
        double ru = r.U1 - r.U0, rv = r.V1 - r.V0;
        return new(i, r.Level, r.U0 + ru * k, r.V0 + rv * k, r.H0 + (r.H1 - r.H0) * k, r.Drift * ru / r.Length, r.Drift * rv / r.Length, false, false);
    }
}
