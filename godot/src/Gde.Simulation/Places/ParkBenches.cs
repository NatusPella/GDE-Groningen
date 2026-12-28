namespace Gde.Places;

/// <summary>Where the city parks have their benches, in a ring around the heart and facing it (game/js/parkplekken.js).</summary>
public static class ParkBenches
{
    public readonly record struct Park(string Name, double X, double Y, double MinRadius, double MaxRadius, int Benches);

    public readonly record struct Spot(double X, double Y, double Facing, bool Bin);

    public static readonly Park[] Parks =
    [
        new("Noorderplantsoen", 120.88, -725.14, 12, 55, 14),
        new("Prinsentuin", 261.5, -210.93, 6, 22, 5),
    ];

    public static IEnumerable<Spot> Of(Park park)
    {
        for (var i = 0; i < park.Benches; i++)
        {
            var angle = (double)i / park.Benches * Math.Tau + i % 2 * 0.11;
            var radius = park.MinRadius + i * 0.618034 % 1 * (park.MaxRadius - park.MinRadius);
            var (x, y) = (park.X + Math.Cos(angle) * radius, park.Y + Math.Sin(angle) * radius);
            yield return new Spot(x, y, Math.Atan2(park.Y - y, park.X - x), i % 3 == 0);
        }
    }
}
