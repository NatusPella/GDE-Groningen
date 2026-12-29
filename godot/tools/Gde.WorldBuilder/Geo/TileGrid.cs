namespace Gde.WorldBuilder;

/// <summary>The 1 km tile grid of game/js/gdt.js.</summary>
internal static class TileGrid
{
    public const double TileM = 1000, GridX0 = 330, GridY0 = 75;
    public const int RdTileX0 = 234, RdTileY0 = 581;

    public static (int I, int J) IndexOf(double x, double y) =>
        ((int)Math.Floor((x - GridX0) / TileM), (int)Math.Floor((y - GridY0) / TileM));

    public static (double X, double Y) Origin(int i, int j) => (GridX0 + i * TileM, GridY0 + j * TileM);

    public static string Key(int i, int j) => $"{RdTileX0 + i}_{RdTileY0 - j}";
}
