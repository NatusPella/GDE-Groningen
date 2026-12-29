using Gde.Core;

namespace Gde.Pedestrians;

/// <summary>Onlookers round a spot, at a race, a game or a scene (crowdplan.js, ring shape). Key names the crowd.</summary>
public sealed record CrowdRequested(string Key, WorldPos Centre, double Radius, int Count, bool Small = false) : IEvent;

public sealed record CrowdDismissed(string Key) : IEvent;

/// <summary>The crowd with this key saw the end of it: they cheer (kermis_uitslag.js).</summary>
public sealed record CrowdCheered(string Key) : IEvent;

public static class Crowds
{
    public const int Min = 8, Max = 60;
    private const double Gap = 0.9, Opening = 0.9;

    /// <summary>
    /// Fills the buffer with places round the centre, facing inwards, and returns how many. A ring has an opening at
    /// angle 0; a place where nobody may stand moves out, or is left empty.
    /// </summary>
    public static int Ring(WorldPos centre, double radius, int count, ulong seed, Func<double, double, bool>? mayStand, Span<WorldPos> into, int least = Min)
    {
        var random = new DeterministicRandom(seed);
        var want = Math.Min(Math.Clamp(count, least, Max), into.Length);
        var n = 0;
        for (var i = 0; i < want; i++)
        {
            var angle = Opening / 2 + (i + 0.2 + random.NextDouble() * 0.6) / want * (Math.PI * 2 - Opening);
            var d = radius + random.NextDouble() * 2;
            for (var k = 0; k < 5; k++, d += 1.2)
            {
                double x = centre.X + Math.Cos(angle) * d, y = centre.Y + Math.Sin(angle) * d;
                if (mayStand is not null && !mayStand(x, y)) continue;
                var free = true;
                for (var m = 0; m < n && free; m++) free = (into[m].X - x) * (into[m].X - x) + (into[m].Y - y) * (into[m].Y - y) >= Gap * Gap;
                if (!free) continue;
                into[n++] = new WorldPos(x, y, centre.Height);
                break;
            }
        }
        return n;
    }

    public static ulong Seed(string key)
    {
        var h = 2166136261u;
        foreach (var c in key) h = unchecked((h ^ c) * 16777619);
        return h;
    }
}
