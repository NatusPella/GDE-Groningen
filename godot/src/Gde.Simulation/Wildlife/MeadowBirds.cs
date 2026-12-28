using Gde.Folk;

namespace Gde.Wildlife;

public enum MeadowBird { Lapwing, Godwit, Redshank, Oystercatcher, Stork }

public readonly record struct Bird(MeadowBird Kind, double X, double Y, double Heading, int Seed);

/// <summary>
/// The meadow birds of game/js/faunagrid.js: small flocks on a fixed grid, the same for the day on every computer.
/// Whether a spot is meadow is for the caller to say.
/// </summary>
public static class MeadowBirds
{
    public const double Cell = 45, Flee = 14;
    private const double Chance = 0.34, Storks = 0.04;

    public static void Around(int day, double x, double y, double radius, Func<double, double, bool> meadow, List<Bird> into, int most = 40)
    {
        into.Clear();
        for (var i = (int)Math.Floor((x - radius) / Cell); i <= (int)Math.Floor((x + radius) / Cell); i++)
            for (var j = (int)Math.Floor((y - radius) / Cell); j <= (int)Math.Floor((y + radius) / Cell); j++)
            {
                var salt = i * 40_009 + j;
                var roll = StreetFolk.Roll(day, salt, 1);
                if (roll > Chance) continue;
                double cx = (i + 0.2 + 0.6 * StreetFolk.Roll(day, salt, 2)) * Cell, cy = (j + 0.2 + 0.6 * StreetFolk.Roll(day, salt, 3)) * Cell;
                if ((cx - x) * (cx - x) + (cy - y) * (cy - y) > radius * radius || !meadow(cx, cy)) continue;
                var stork = roll < Storks;
                var kind = stork ? MeadowBird.Stork : (MeadowBird)(int)(StreetFolk.Roll(day, salt, 4) * 4 % 4);
                var flock = stork ? 1 : 1 + (int)(StreetFolk.Roll(day, salt, 5) * 4);
                for (var n = 0; n < flock && into.Count < most; n++)
                {
                    double bx = cx + (StreetFolk.Roll(day, salt, 10 + n) - 0.5) * 7, by = cy + (StreetFolk.Roll(day, salt, 20 + n) - 0.5) * 7;
                    if (n > 0 && !meadow(bx, by)) continue;
                    into.Add(new Bird(kind, bx, by, StreetFolk.Roll(day, salt, 30 + n) * Math.Tau, salt * 8 + n));
                }
            }
    }
}
