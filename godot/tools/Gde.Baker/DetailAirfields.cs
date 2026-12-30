using System.Text.Json;
using Gde.World;

namespace Gde.Baker;

/// <summary>
/// The airfields (airfield.js): runway lights, centre line, the PAPI beside the runway, a windsock and the club flags, on the
/// home strip of Eelde (planeclear.js EELDE_STRIP) and the measured fields of vliegplekken.json.
/// </summary>
internal sealed partial class DetailParts
{
    private readonly record struct Runway(string Name, double X, double Y, double Heading, double Length, double Width)
    {
        public (double X, double Y) Point(double along, double across = 0)
        {
            double c = Math.Cos(Heading), s = Math.Sin(Heading);
            return (X + c * along - s * across, Y + s * along + c * across);
        }
    }

    private static List<Runway> Runways(string game)
    {
        var strips = new List<Runway> { new("eelde", 1764.51 + Math.Cos(1.2) * 70, 9959.94 + Math.Sin(1.2) * 70, 0, 520, 34) };
        var real = EeldeRunway.Strip;
        strips.Add(new(EeldeRunway.Id, real.X, real.Y, real.Heading, real.Length, real.Width));
        using var file = Json(DataSrc.Shared(game, "vliegplekken.json"));
        static double Value(JsonElement e, string key, double fallback) =>
            e.TryGetProperty(key, out var v) && v.ValueKind == JsonValueKind.Number ? v.GetDouble() : fallback;
        foreach (var field in file.RootElement.GetProperty("velden").EnumerateArray())
        {
            double length = Math.Max(60, Value(field, "lengte", 420)), width = Math.Max(20, Value(field, "breedte", 80)), heading = Value(field, "heading", 0);
            var name = field.TryGetProperty("naam", out var n) ? n.GetString() ?? "" : "";
            strips.Add(new Runway(name.ToLowerInvariant(), Number(field, "x") - Math.Cos(heading) * length / 2,
                Number(field, "y") - Math.Sin(heading) * length / 2, heading, length, width));
        }
        return strips;
    }

    // how many names the club of a field has on its flags
    private static int Flags(string field) => field switch
    {
        "eelde" => 4,
        EeldeRunway.Id => 0,
        "glimmen" or "tupi" or "noordlaren" => 2,
        "neerwold" => 3,
        _ => 1,
    };

    // the paved runway 05/23 itself: asphalt in pieces that follow the ground, edge lines, threshold bars and the number
    private void Paved(Runway strip)
    {
        void Slab(double along, double across, double length, double width, double up, int colour)
        {
            P At(double a, double o)
            {
                var (x, y) = strip.Point(a, o);
                return new(x, up, y);
            }
            double o0 = across - width / 2, o1 = across + width / 2;
            // in pieces of a few metres: a big quad only follows the ground at its corners and disappears into any bump.
            // This order of the corners faces up (as the cobbles of the square)
            int across_ = (int)Math.Ceiling(width / 4), down = (int)Math.Ceiling(length / 4);
            for (var i = 0; i < down; i++)
            for (var j = 0; j < across_; j++)
            {
                double a0 = along + length * i / down, a1 = along + length * (i + 1) / down;
                double b0 = o0 + (o1 - o0) * j / across_, b1 = o0 + (o1 - o0) * (j + 1) / across_;
                Quad(Near, Following, At(a0, b0), At(a0, b1), At(a1, b1), At(a1, b0), FromHex(colour));
            }
        }
        const double piece = 20;
        for (double a = -30; a < strip.Length + 30; a += piece)
        {
            var length = Math.Min(piece, strip.Length + 30 - a);
            foreach (var across in (ReadOnlySpan<double>)[-0.375, -0.125, 0.125, 0.375])
                Slab(a, across * strip.Width, length, strip.Width / 4, 0.12, 0x3f4144);
            foreach (var side in (ReadOnlySpan<int>)[-1, 1]) Slab(a, side * (strip.Width / 2 - 1.2), length, 0.9, 0.15, 0xe8e6df);
        }
        for (var k = -5; k <= 5; k++)
        {
            if (k == 0) continue;
            Slab(6, k * 3.4, 30, 1.8, 0.15, 0xe8e6df);
            Slab(strip.Length - 36, k * 3.4, 30, 1.8, 0.15, 0xe8e6df);
        }
    }

    private void Airfield(Runway strip)
    {
        var unit = Box(1, 1, 1);
        void Block(int colour, double x, double h, double y, double sx, double sy, double sz, double turn = 0) =>
            Capture(unit, Matrix.Place(x, h, y, turn, sx, sy, sz), FromHex(colour), Small);
        static double Cm(double v) => JsMath.Round(v * 100) / 100;
        void Lamp(double x, double y, int colour) => Block(colour, Cm(x), 0.35, Cm(y), 0.45, 0.5, 0.45);
        const int white = 0xfff4d0, green = 0x3cff6a, red = 0xff4030;

        if (strip.Name == EeldeRunway.Id) Paved(strip);
        var half = strip.Width / 2 + 2.2;
        var lamps = (int)Math.Max(2, JsMath.Round(strip.Length / 30));
        for (var i = 0; i <= lamps; i++)
            foreach (var side in (ReadOnlySpan<int>)[-1, 1])
            {
                var (x, y) = strip.Point((double)i / lamps * strip.Length, side * half);
                Lamp(x, y, i == 0 ? green : i == lamps ? red : white);
            }
        for (var k = -3; k <= 3; k++)
        {
            var (x, y) = strip.Point(-1.5, k * (strip.Width / 7));
            Lamp(x, y, green);
        }
        if (strip.Length > 60)
            for (double a = 30; a + 12 < strip.Length - 20; a += 24)
            {
                var (from, to) = (strip.Point(a), strip.Point(a + 12));
                Block(0xeeeeee, (from.X + to.X) / 2, 0.08, (from.Y + to.Y) / 2, 12, 0.04, 0.5, -strip.Heading);
            }
        double along = strip.Length * 0.12, edge = strip.Width / 2 + 13;
        for (var i = 0; i < 4; i++)
        {
            var (x, y) = strip.Point(along, edge + (i - 1.5) * 8);
            Block(0x9a9690, Cm(x), 0.7, Cm(y), 1, 0.9, 1.6, -strip.Heading);
            Block(0x555a60, Cm(x), 0.35, Cm(y), 0.2, 0.7, 0.2);
        }
        var sock = strip.Point(strip.Length * 0.5, -(strip.Width / 2 + 24));
        Block(0xd8d8d0, sock.X, 3, sock.Y, 0.14, 6, 0.14);
        for (var i = 0; i < 4; i++)
            Block(i % 2 != 0 ? 0xf6f4ee : 0xe8541c, sock.X + 0.35 + i * 0.6, 6 - i * 0.12, sock.Y, 0.62, 0.7 - i * 0.1, 0.7 - i * 0.1);
        // red, yellow, blue and white in turn; white is drawn red (the flags of the script)
        for (var i = 0; i < Flags(strip.Name); i++)
        {
            var at = strip.Point(-10 - i * 6, -(strip.Width / 2 + 40));
            double x = Cm(at.X), y = Cm(at.Y);
            Block(0xcfd2d6, x, 3.5, y, 0.12, 7, 0.12);
            Block((i % 4) switch { 1 => 0xe8c02a, 2 => 0x2f5fa8, _ => 0xc8322b }, x + 1.65, 6.2, y, 3.2, 1.2, 0.06);
        }
        Count("airfieldSpots");
    }
}
