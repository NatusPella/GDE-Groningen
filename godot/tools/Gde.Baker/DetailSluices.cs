using System.Text.Json;

namespace Gde.Baker;

/// <summary>
/// The gates and signal lamps of the locks (sluizen.js and sluizen3d.js) as they stand at rest: the gate at side 0 open with a
/// green lamp, the other closed with a red one. The colours are those of the world palette (worldpalette.js) on the values of
/// the script.
/// </summary>
internal sealed partial class DetailParts
{
    private sealed record Lock(double X, double Y, double A, double Half, double Width);

    private static List<Lock> Locks(string game)
    {
        using var file = Json(DataSrc.Shared(game, "sluizen.json"));
        static double Optional(JsonElement e, string key, double fallback) =>
            e.TryGetProperty(key, out var v) && v.ValueKind == JsonValueKind.Number && v.GetDouble() != 0 ? v.GetDouble() : fallback;
        return file.RootElement.GetProperty("sluizen").EnumerateArray()
            .Select(s => new Lock(Number(s, "x"), Number(s, "y"), Optional(s, "a", 0),
                Math.Min(120, Math.Max(24, Optional(s, "l", 24))) / 2, Math.Max(6, Optional(s, "w", 8))))
            .ToList();
    }

    private void Sluice(Lock k)
    {
        const int door = 0x263138, rail = 0xcac4b5, post = 0x414e56, offRed = 0x321613, offGreen = 0x112a16, offAmber = 0x362b12,
            onRed = 0xff2a1a, onGreen = 0x2aff58;
        const double gateHeight = 3.4, leaf = 0.5, waterLevel = -2.3;
        var group = Matrix.Place(k.X, waterLevel, k.Y, -k.A);
        var length = k.Width / 2 + 0.2;
        void Block(Shape shape, in Matrix at, int colour) => Capture(shape, at, FromHex(colour), Near, AtHeight);
        for (var s = 0; s < 2; s++)
        {
            var e = s == 1 ? 1 : -1;
            var open = s == 0 ? Math.PI / 2 * 0.97 : 0;
            foreach (var sd in (ReadOnlySpan<int>)[1, -1])
            {
                var pivot = group * Matrix.Place(e * k.Half, 0, sd * k.Width / 2, -sd * e * open);
                Block(Box(leaf, gateHeight, length), pivot * Matrix.Place(0, gateHeight / 2 - 0.6, -sd * length / 2), door);
                Block(Box(0.1, 0.1, length), pivot * Matrix.Place(0, gateHeight - 0.55, -sd * length / 2), rail);
            }
            // the signal stands before the gate, on the side of the footbridge
            var signal = group * Matrix.Place(e * (k.Half + 3), 0, k.Width / 2 + 1.8);
            Block(Box(0.2, 3, 0.2), signal * Matrix.Place(0, 1.5, 0), post);
            var lamp = Box(0.34, 0.34, 0.34);
            Block(lamp, signal * Matrix.Place(0, 3.2, 0), s == 1 ? onRed : offRed);
            Block(lamp, signal * Matrix.Place(0, 2.8, 0), offAmber);
            Block(lamp, signal * Matrix.Place(0, 2.4, 0), s == 0 ? onGreen : offGreen);
        }
        Count("sluiceSpots");
    }
}
