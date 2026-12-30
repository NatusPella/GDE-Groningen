namespace Gde.Interiors;

/// <summary>One footprint on the grid: its ring in world metres, the height of its ground floor and what is in it.</summary>
public readonly record struct WindowBuilding(IReadOnlyList<(double X, double Y)> Ring, double Ground, WindowFront Front);

/// <summary>
/// The square round a player as the facade shader reads it (ADR 0122), one texel a metre in three layers below each
/// other: (code, light, ground, whole building), the wall colour and the accent colour. Texel (0, 0) starts at
/// (OriginX, OriginY) of the world. A texel outside every building is zero.
/// </summary>
public static class WindowRoomGrid
{
    public const int Size = 512, Layers = 3, Bytes = Size * Size * Layers * 4;
    // the ground floor in steps of a quarter metre, from 20 m below NAP
    private const double GroundLow = -20, GroundStep = 0.25;

    public static byte GroundByte(double height) => (byte)Math.Clamp(Math.Round((height - GroundLow) / GroundStep), 0, 255);

    public static void Fill(byte[] data, double originX, double originY, IEnumerable<WindowBuilding> buildings)
    {
        Array.Clear(data);
        Span<double> crossings = stackalloc double[64];
        foreach (var building in buildings)
        {
            var ring = building.Ring;
            var front = building.Front;
            if (front.Room == WindowRoom.Unknown || ring.Count < 3) continue;
            double minY = double.MaxValue, maxY = double.MinValue;
            foreach (var (_, y) in ring) (minY, maxY) = (Math.Min(minY, y), Math.Max(maxY, y));
            var first = Math.Max(0, (int)Math.Ceiling(minY - originY - 0.5));
            var last = Math.Min(Size - 1, (int)Math.Floor(maxY - originY - 0.5));
            for (var row = first; row <= last; row++)
            {
                var y = originY + row + 0.5;
                var count = 0;
                for (int i = 0, j = ring.Count - 1; i < ring.Count; j = i++)
                {
                    var (ax, ay) = ring[j];
                    var (bx, by) = ring[i];
                    if (ay > y == by > y || count == crossings.Length) continue;
                    crossings[count++] = ax + (y - ay) / (by - ay) * (bx - ax) - originX;
                }
                crossings[..count].Sort();
                for (var k = 0; k + 1 < count; k += 2)
                {
                    var from = Math.Max(0, (int)Math.Ceiling(crossings[k] - 0.5));
                    var to = Math.Min(Size - 1, (int)Math.Floor(crossings[k + 1] - 0.5));
                    for (var column = from; column <= to; column++) Put(data, column, row, building);
                }
            }
        }
    }

    private static void Put(byte[] data, int column, int row, in WindowBuilding building)
    {
        var at = (row * Size + column) * 4;
        var front = building.Front;
        data[at] = (byte)front.Code;
        data[at + 1] = (byte)front.Light;
        data[at + 2] = GroundByte(building.Ground);
        data[at + 3] = (byte)(front.Whole ? 1 : 0);
        Colour(data, at + Size * Size * 4, front.Wall);
        Colour(data, at + Size * Size * 8, front.Accent);
    }

    private static void Colour(byte[] data, int at, int colour)
    {
        data[at] = (byte)(colour >> 16);
        data[at + 1] = (byte)(colour >> 8);
        data[at + 2] = (byte)colour;
        data[at + 3] = (byte)(colour == 0 ? 0 : 255);
    }
}
