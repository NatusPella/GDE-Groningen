namespace Gde.World;

/// <summary>
/// Cycle ways that run through a landmark: cars are stopped at both ends (TerrainWorld.Gates). The walls round them are
/// the landmark's own business (<see cref="MuseumDeck"/>).
/// </summary>
public static class LandmarkWays
{
    /// <summary>A way through the landmark of this name: its middle line and half its width in metres.</summary>
    public sealed record Way(string Landmark, double Half, Point[] Points);

    public static readonly Way[] All =
    [
        new("Groninger Museum", 2.6, [new(61.1, 778), new(63.7, 799), new(64.2, 808), new(65.9, 829)]),
    ];
}
