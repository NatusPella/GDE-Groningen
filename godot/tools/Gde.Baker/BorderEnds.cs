using System.Numerics;
using Gde.Places;
using Gde.World;

namespace Gde.Baker;

/// <summary>
/// A road that just stops beyond the province border gets a barrier in red and white across it, so that it reads as
/// closed and not as cut off (#1712). Only drawn: what turns a traveller back is the edge of the world in the game.
/// </summary>
internal sealed partial class TileBaker
{
    private const double PastBorder = 30;

    public IReadOnlyList<EdgeLine>? Border { get; init; }

    /// <summary>Whether the world has a tile beside this one: a road cut at that side goes on there.</summary>
    public Func<int, int, bool>? NeighbourTile { get; init; }

    private bool CutAtNeighbour(Vector2 p)
    {
        static int Side(float v) => v < 0.05f ? -1 : v > 999.95f ? 1 : 0;
        var (x, y) = (Side(p.X), Side(p.Y));
        return NeighbourTile is { } beside && ((x != 0 && beside(x, 0)) || (y != 0 && beside(0, y)));
    }

    internal void BorderEnds()
    {
        if (Border is not { } border) return;
        foreach (var road in _roads)
        {
            // through roads only: a cul-de-sac in a street really ends where it ends
            if (road.Category is not ("major" or "normal") || !road.Draw || !Cars(road) || road.Bridge || road.Tunnel || road.Points.Length < 2) continue;
            // a loop has no end
            if (Vector2.Distance(road.Points[0], road.Points[^1]) < 1) continue;
            foreach (var (end, before) in new[] { (0, 1), (road.Points.Length - 1, road.Points.Length - 2) })
            {
                var p = road.Points[end];
                if (p.X < 0 || p.Y < 0 || p.X >= 1000 || p.Y >= 1000) continue;
                if (BorderLines.PastLandBorder(border, originX + p.X, originY + p.Y) < PastBorder || CutAtNeighbour(p) || GoesOn(road, p)) continue;
                var back = road.Points[before] - p;
                if (back.LengthSquared() < 0.01f) continue;
                back = Vector2.Normalize(back);
                ClosureBoard(p + back, new Vector2(-back.Y, back.X), back, road.Half, road.Z[end] + Layer(road));
                Console.WriteLine($"border closure {road.Name} at {originX + p.X:0},{originY + p.Y:0}");
            }
        }
    }

    private bool GoesOn(Road road, Vector2 p)
    {
        foreach (var other in _roads)
        {
            if (ReferenceEquals(other, road)) continue;
            var reach = other.Half + 1.5f;
            for (var i = 1; i < other.Points.Length; i++)
            {
                Vector2 a = other.Points[i - 1], d = other.Points[i] - a;
                var t = d.LengthSquared() < 1e-4f ? 0 : Math.Clamp(Vector2.Dot(p - a, d) / d.LengthSquared(), 0, 1);
                if (Vector2.DistanceSquared(p, a + d * t) <= reach * reach) return true;
            }
        }
        return false;
    }

    private void ClosureBoard(Vector2 at, Vector2 side, Vector2 back, float half, float ground)
    {
        var mesh = Mesh(Cell(at), MeshKind.Detail);
        var red = Style.Rgb(0xc0392b);
        // boards of half a metre, seen from both sides
        var pieces = Math.Max(2, (int)MathF.Round(2 * half / 0.5f));
        for (var k = 0; k < pieces; k++)
        {
            Vector2 a = at + side * (-half + 2 * half * k / pieces), b = at + side * (-half + 2 * half * (k + 1) / pieces);
            var colour = k % 2 == 0 ? red : SignWhite;
            Geometry.Wall(mesh, a, b, ground + 0.7f, ground + 0.7f, ground + 1f, ground + 1f, back, colour);
            Geometry.Wall(mesh, a - back * 0.04f, b - back * 0.04f, ground + 0.7f, ground + 0.7f, ground + 1f, ground + 1f, -back, colour);
        }
        foreach (var off in new[] { -half + 0.15f, half - 0.15f })
        {
            Vector2 a = at + side * (off - 0.05f), b = at + side * (off + 0.05f);
            Geometry.Wall(mesh, a - back * 0.02f, b - back * 0.02f, ground, ground, ground + 0.7f, ground + 0.7f, back, SignWhite);
            Geometry.Wall(mesh, a - back * 0.02f, b - back * 0.02f, ground, ground, ground + 0.7f, ground + 0.7f, -back, SignWhite);
        }
    }
}
