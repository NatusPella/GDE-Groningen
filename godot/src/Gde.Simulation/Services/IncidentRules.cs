using Gde.Core;

namespace Gde.Services;

public readonly record struct Lake(int Id, double MinX, double MinY, double MaxX, double MaxY, double Area);

public readonly record struct AlgaePatch(double X, double Y, double Radius, int Lake);

public readonly record struct AlgaeEffect(double Speed, double StaminaDrain, double HurtPerSecond, double HurtFloor)
{
    public static readonly AlgaeEffect None = new(1, 1, 0, 0);
    public static readonly AlgaeEffect InAlgae = new(0.62, 2.6, 1.2, 40);

    public double Hurt(double health, double delta) =>
        HurtPerSecond <= 0 || health <= HurtFloor ? health : Math.Max(HurtFloor, health - HurtPerSecond * delta);
}

/// <summary>Earthquake, blue-green algae, Ontzet fireworks and tourists (game/js/eventrules.js).</summary>
public static class IncidentRules
{
    public const double AlgaeMinArea = 18000;
    public const int PatchesPerLake = 4;
    public const double ShowFrom = 21.5, ShowTo = 23.5, FinaleAt = 0.88;
    public const int TouristMax = 12;
    public const double TouristRadius = 230;

    public static double Hash01(long n)
    {
        unchecked
        {
            var h = ((uint)(int)n * 0x9e3779b1u) ^ 0x85ebca6bu;
            h = (h ^ (h >> 15)) * 0x2c1b3c6du;
            h = (h ^ (h >> 12)) * 0x297a2d39u;
            return (h ^ (h >> 15)) / 4294967296.0;
        }
    }

    public static double QuakeEnvelope(double t, double duration)
    {
        if (!(duration > 0) || t < 0 || t >= duration) return 0;
        var k = t / duration;
        if (k < 0.12) return k / 0.12;
        if (k < 0.45) return 1 - (k - 0.12) * 0.25;
        return 0.92 * Math.Pow(1 - (k - 0.45) / 0.55, 1.7);
    }

    public static double QuakeStrength(double magnitude) => Math.Clamp(0.5 + (magnitude - 1.5) * 0.42, 0.45, 1);

    /// <summary>Camera shake in metres.</summary>
    public static (double X, double Y, double Z) QuakeJitter(double time, double amplitude)
    {
        var a = Math.Clamp(amplitude, 0, 1) * 0.17;
        var t = time * 31;
        return (Math.Sin(t) * a, Math.Sin(t * 1.37 + 1.1) * a * 0.55, Math.Cos(t * 0.83 + 0.4) * a);
    }

    public static double BikeWobble(double time, double amplitude, double seed) =>
        Math.Sin(time * 38 + seed * 7.3) * 0.07 * Math.Clamp(amplitude, 0, 1);

    public static bool AlgaeDay(int day) => Hash01(day * 7919L + 17) < 0.5;

    /// <summary>Appends the patches of one lake on one day: deterministic.</summary>
    public static void AlgaePatches(in Lake lake, int day, IServiceSurroundings water, List<AlgaePatch> patches)
    {
        if (lake.Area < AlgaeMinArea || !AlgaeDay(day)) return;
        var first = patches.Count;
        for (int k = 0, tries = 0; patches.Count - first < PatchesPerLake && tries < 80; tries++, k++)
        {
            var r = 9 + Hash01(lake.Id * 131L + day * 17 + k * 3 + 1) * 11;
            var x = lake.MinX + Hash01(lake.Id * 977L + day * 31 + tries * 5 + 2) * (lake.MaxX - lake.MinX);
            var y = lake.MinY + Hash01(lake.Id * 541L + day * 13 + tries * 7 + 3) * (lake.MaxY - lake.MinY);
            var e = r * 0.8;
            if (!water.InWater(x, y) || !water.InWater(x + e, y) || !water.InWater(x - e, y) || !water.InWater(x, y + e) || !water.InWater(x, y - e)) continue;
            var overlaps = false;
            for (var i = first; i < patches.Count; i++)
                overlaps |= Math.Sqrt((patches[i].X - x) * (patches[i].X - x) + (patches[i].Y - y) * (patches[i].Y - y)) < patches[i].Radius + r;
            if (!overlaps) patches.Add(new AlgaePatch(x, y, r, lake.Id));
        }
    }

    public static bool OntzetShow(double hour, out double progress)
    {
        var h = hour < 4 ? hour + 24 : hour;
        var on = h >= ShowFrom && h < ShowTo;
        progress = on ? (h - ShowFrom) / (ShowTo - ShowFrom) : 0;
        return on;
    }

    /// <summary>Seconds to the next shell: calm at first, a barrage at the finale.</summary>
    public static double ShellGap(double progress, double roll) => progress >= FinaleAt ? 0.18 + roll * 0.3 : 1.1 + roll * 1.9;

    public static int TouristTarget(bool marketDay, double hour, bool nearCentre)
    {
        if (!marketDay || !nearCentre || hour is < 9 or >= 19) return 0;
        return hour is >= 11 and < 16 ? TouristMax : (int)Math.Round(TouristMax * 0.6);
    }
}
