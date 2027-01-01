using System.Numerics;
using Gde.World;

namespace Gde.Terrain;

/// <summary>What lies past the end of a piece of bank.</summary>
internal enum BankEnd : byte
{
    /// <summary>More bank, or the ground.</summary>
    Runs,
    /// <summary>A deck: the bank stops at an abutment.</summary>
    Abutment,
    /// <summary>The end of the way; what is next to it is asked of the roads around.</summary>
    Way,
}

/// <summary>
/// A piece of the bank under a raised road or railway: as high as the way across its width, and down at a slope on both sides,
/// as the baker draws it. A <paramref name="Deck"/> is a piece of railway bridge: a surface with nothing under it.
/// </summary>
internal readonly record struct Bank(double Ax, double Ay, double Bx, double By, float Half, float Za, float Zb, float UpA, float UpB, bool Deck, BankEnd A, BankEnd B,
    Vector2 Before = default, Vector2 After = default)
{
    /// <summary>Metres out for every metre down (Gde.Baker, Roads.Embankment).</summary>
    public const float Run = 1.4f;

    // the structure codes of a road profile (roadprofile.js STRUCT)
    internal const int DeckStructure = 1, BankStructure = 2;

    // Rails.cs of the baker: half the width of the ballast bed, and from where a track has a bank
    private const float RailHalf = 2, RailRaised = 0.52f, RailTop = 0.06f, RailClearance = 1.92f;

    public float Reach => Half + MathF.Max(UpA, UpB) * Run;

    internal static void OfRoad(List<Bank> into, DrapedLine line, bool bridge, float half)
    {
        if (bridge) return;
        for (var i = 0; i < line.Structure.Length; i++)
        {
            if (line.Structure[i] != BankStructure || MathF.Max(line.Above[i], line.Above[i + 1]) <= 0) continue;
            into.Add(Piece(line, i, half, 0, false, End(line, i - 1), End(line, i + 1)));
        }
    }

    private static BankEnd End(DrapedLine line, int next) =>
        next < 0 || next >= line.Structure.Length ? BankEnd.Way : line.Structure[next] == DeckStructure ? BankEnd.Abutment : BankEnd.Runs;

    /// <param name="spans">Whether the track lies on a bridge between two points at a height: over water or a street.</param>
    internal static void OfRail(List<Bank> into, DrapedLine line, Func<Point, Point, float, bool> spans)
    {
        var count = line.Points.Length - 1;
        // 0 level, 1 bank, 2 bridge
        Span<byte> kinds = count <= 256 ? stackalloc byte[count] : new byte[count];
        for (var i = 0; i < count; i++)
            kinds[i] = MathF.Max(line.Above[i], line.Above[i + 1]) <= RailRaised ? (byte)0
                : spans(line.Points[i], line.Points[i + 1], line.Height[i] - RailClearance) ? (byte)2 : (byte)1;
        for (var i = 0; i < count; i++)
            if (kinds[i] != 0)
                into.Add(Piece(line, i, RailHalf, RailTop, kinds[i] == 2, i == 0 ? BankEnd.Way : kinds[i - 1] == 2 ? BankEnd.Abutment : BankEnd.Runs,
                    i == count - 1 ? BankEnd.Way : kinds[i + 1] == 2 ? BankEnd.Abutment : BankEnd.Runs));
    }

    private static Vector2 Way(DrapedLine line, int i) => i < 0 || i >= line.Points.Length - 1 ? default
        : new((float)(line.Points[i + 1].X - line.Points[i].X), (float)(line.Points[i + 1].Y - line.Points[i].Y));

    private static Bank Piece(DrapedLine line, int i, float half, float lift, bool deck, BankEnd a, BankEnd b) =>
        new(line.Points[i].X, line.Points[i].Y, line.Points[i + 1].X, line.Points[i + 1].Y, half, line.Height[i] + lift, line.Height[i + 1] + lift,
            MathF.Max(0, line.Above[i]), MathF.Max(0, line.Above[i + 1]), deck, a, b, Way(line, i - 1), Way(line, i + 1));
}
