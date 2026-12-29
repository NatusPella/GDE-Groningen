namespace Gde.Province;

public enum MsiColour : byte { White, Red, Green, Amber }

/// <summary>One lit LED of a matrix sign: column and row from the top left, on a square of <see cref="MsiPicture.Size"/>.</summary>
public readonly record struct MsiDot(int X, int Y, MsiColour Colour);

/// <summary>
/// The LED pictures of the matrix signs, as in the sign catalogue (game/js/roadsigns/catalog.js, series MSI): a speed
/// in white in a red ring, the red cross, the slanting arrow to the lane left or right, the green arrow of an open
/// lane and the bars that end a restriction. The geometry is that of the catalogue on a square of 100.
/// </summary>
public static class MsiPicture
{
    public const int Size = 32;
    public const string Blank = "", Cross = "kruis", Left = "pijl-links", Right = "pijl-rechts", Open = "open", End = "einde";

    // figures of 5 by 7 dots
    private static readonly string[] Figures =
    [
        "01110 10001 10011 10101 11001 10001 01110", "00100 01100 00100 00100 00100 00100 01110",
        "01110 10001 00001 00010 00100 01000 11111", "11110 00001 00001 01110 00001 00001 11110",
        "00010 00110 01010 10010 11111 00010 00010", "11111 10000 11110 00001 00001 10001 01110",
        "00110 01000 10000 11110 10001 10001 01110", "11111 00001 00010 00100 01000 01000 01000",
        "01110 10001 10001 01110 10001 10001 01110", "01110 10001 10001 01111 00001 00010 01100",
    ];

    /// <summary>The lit dots of a picture: a speed ("80"), one of the names above, or blank.</summary>
    public static List<MsiDot> Dots(string picture)
    {
        var dots = new List<MsiDot>();
        for (var y = 0; y < Size; y++)
        for (var x = 0; x < Size; x++)
        {
            // the middle of this dot on the square of 100
            double u = (x + 0.5) * 100 / Size, v = (y + 0.5) * 100 / Size;
            if (Colour(picture, u, v) is { } colour) dots.Add(new(x, y, colour));
        }
        if (int.TryParse(picture, out var speed) && speed > 0) Number(dots, speed.ToString(System.Globalization.CultureInfo.InvariantCulture));
        return dots;
    }

    private static MsiColour? Colour(string picture, double u, double v)
    {
        switch (picture)
        {
            case Cross:
                return Near(u, v, 22, 22, 78, 78, 4.5) || Near(u, v, 22, 78, 78, 22, 4.5) ? MsiColour.Red : null;
            case Left:
                return Arrow(u, v, 70, 30, 24, 76) ? MsiColour.White : null;
            case Right:
                return Arrow(u, v, 30, 30, 76, 76) ? MsiColour.White : null;
            case Open:
                return Arrow(u, v, 50, 20, 50, 82) ? MsiColour.Green : null;
            case End:
                return Near(u, v, 20, 86, 86, 20, 1.6) || Near(u, v, 14, 80, 80, 14, 1.6) || Near(u, v, 26, 92, 92, 26, 1.6) ? MsiColour.White : null;
            default:
                return int.TryParse(picture, out _) && Math.Abs(Math.Sqrt((u - 50) * (u - 50) + (v - 50) * (v - 50)) - 39) <= 3.6 ? MsiColour.Red : null;
        }
    }

    // the figures in the ring: dots doubled for two figures, a narrow column for the one of a hundred
    private static void Number(List<MsiDot> dots, string text)
    {
        var wide = text.Length > 2 ? 1 : 2;
        const int high = 2;
        var gap = wide == 2 ? 2 : 1;
        var width = text.Length * 5 * wide + (text.Length - 1) * gap;
        var left = (Size - width) / 2;
        foreach (var c in text)
        {
            var rows = Figures[c - '0'].Split(' ');
            for (var r = 0; r < 7; r++)
            for (var k = 0; k < 5; k++)
                if (rows[r][k] == '1')
                    for (var i = 0; i < wide; i++)
                    for (var j = 0; j < high; j++)
                    {
                        // a figure lies over the ring where they meet
                        int x = left + k * wide + i, y = (Size - 7 * high) / 2 + r * high + j;
                        dots.RemoveAll(d => d.X == x && d.Y == y);
                        dots.Add(new(x, y, MsiColour.White));
                    }
            left += 5 * wide + gap;
        }
    }

    // within half a width of the line piece
    private static bool Near(double u, double v, double ax, double ay, double bx, double by, double half)
    {
        double dx = bx - ax, dy = by - ay, t = Math.Clamp(((u - ax) * dx + (v - ay) * dy) / (dx * dx + dy * dy), 0, 1);
        return Math.Sqrt(Math.Pow(u - ax - dx * t, 2) + Math.Pow(v - ay - dy * t, 2)) <= half;
    }

    // a shaft from the tail to the point and two strokes back from the point
    private static bool Arrow(double u, double v, double tailX, double tailY, double tipX, double tipY)
    {
        double dx = tipX - tailX, dy = tipY - tailY, length = Math.Sqrt(dx * dx + dy * dy);
        (dx, dy) = (dx / length, dy / length);
        const double barb = 24, turn = 0.707;
        return Near(u, v, tailX, tailY, tipX, tipY, 4.5)
            || Near(u, v, tipX, tipY, tipX - (dx * turn - dy * turn) * barb, tipY - (dy * turn + dx * turn) * barb, 4)
            || Near(u, v, tipX, tipY, tipX - (dx * turn + dy * turn) * barb, tipY - (dy * turn - dx * turn) * barb, 4);
    }
}
