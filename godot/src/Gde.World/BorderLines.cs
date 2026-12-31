using System.Text.Json;
using Gde.Core;

namespace Gde.Places;

/// <summary>A piece of coast or border. <see cref="Out"/>: +1 when outside is left of its direction.</summary>
public sealed record EdgeLine(WorldPos[] Points, string Kind, int Out = 1, double SeaMetres = 3000, double BufferMetres = 300);

/// <summary>
/// The coast and the land border of the world as data: the game turns travellers back on them (WorldEdge in
/// Gde.Simulation) and the baker closes the roads that stop beyond the border. Here because the baker does not
/// reference the simulation: what it compiles is what decides whether the tiles are baked again (ADR 0125).
/// </summary>
public static class BorderLines
{
    public const double MaxBuffer = 300;

    /// <summary>The <c>global.edge</c> of the world's index.json.</summary>
    public static (IReadOnlyList<EdgeLine> Coast, IReadOnlyList<EdgeLine> Border) Parse(string index)
    {
        using var document = JsonDocument.Parse(index);
        if (!document.RootElement.TryGetProperty("global", out var global) || !global.TryGetProperty("edge", out var edge)) return ([], []);
        List<EdgeLine> Read(string name, bool sea)
        {
            var lines = new List<EdgeLine>();
            if (!edge.TryGetProperty(name, out var array)) return lines;
            foreach (var line in array.EnumerateArray())
            {
                var points = line.GetProperty("pts").EnumerateArray().Select(p => new WorldPos(p[0].GetDouble(), p[1].GetDouble())).ToArray();
                if (points.Length < 2) continue;
                var kind = line.TryGetProperty("kind", out var k) ? k.GetString()! : sea ? "wad" : "duitsland";
                if (sea && kind == "wad") kind = CoastKind(points);
                double Number(string property, double unset) => line.TryGetProperty(property, out var n) ? n.GetDouble() : unset;
                // the buffer of the data goes further than the tiles beyond the border; a scene in a void is no scene
                lines.Add(new EdgeLine(points, kind, (int)Number("out", 1), Number("seaM", 3000), Math.Min(MaxBuffer, Number("bufferM", MaxBuffer))));
            }
            return lines;
        }
        return (Read("coast", true), Read("border", false));
    }

    // worldedge.js coastKinds, with its boxes in world metres
    private static string CoastKind(WorldPos[] points)
    {
        double x = (points.Min(p => p.X) + points.Max(p => p.X)) / 2, y = (points.Min(p => p.Y) + points.Max(p => p.Y)) / 2;
        if (x >= 21500 && y >= -23300) return "eems";
        if (x is >= -11400 and <= 8200 && y is >= -44700 and <= -29900) return "rottum";
        return x is >= -34600 and <= -15500 && y is >= -33200 and <= -24100 ? "schier" : "wad";
    }

    /// <summary>Signed metres to the lines, positive outside; null without lines.</summary>
    public static (double Distance, double X, double Y, EdgeLine Line)? Outside(double px, double py, IEnumerable<EdgeLine> lines)
    {
        (double D, double X, double Y, EdgeLine Line, int I, double T)? best = null;
        foreach (var line in lines)
            for (var i = 0; i < line.Points.Length - 1; i++)
            {
                WorldPos a = line.Points[i], b = line.Points[i + 1];
                double dx = b.X - a.X, dy = b.Y - a.Y, l2 = dx * dx + dy * dy;
                var t = l2 > 0 ? Math.Clamp(((px - a.X) * dx + (py - a.Y) * dy) / l2, 0, 1) : 0;
                double qx = a.X + dx * t, qy = a.Y + dy * t, d = Math.Sqrt((px - qx) * (px - qx) + (py - qy) * (py - qy));
                if (best is null || d < best.Value.D) best = (d, qx, qy, line, i, t);
            }
        if (best is not { } found) return null;
        var points = found.Line.Points;
        int Side(int i) => Math.Sign((points[i + 1].X - points[i].X) * (py - points[i].Y) - (points[i + 1].Y - points[i].Y) * (px - points[i].X));
        var side = Side(found.I);
        if (found.T is 0 or 1)
        {
            // at a bend one segment gives the wrong side: take both normals; past a free end there is no border (#988)
            var other = found.T == 0 ? found.I - 1 : found.I + 1;
            if (other < 0 || other >= points.Length - 1) side = -found.Line.Out;
            else
            {
                var v = points[found.T == 0 ? found.I : found.I + 1];
                var (n1x, n1y) = Normal(points[found.I], points[found.I + 1]);
                var (n2x, n2y) = Normal(points[other], points[other + 1]);
                var dot = (px - v.X) * (n1x + n2x) + (py - v.Y) * (n1y + n2y);
                if (dot != 0) side = Math.Sign(dot);
            }
        }
        return (side == found.Line.Out ? found.D : -found.D, found.X, found.Y, found.Line);
    }

    private static (double, double) Normal(WorldPos a, WorldPos b)
    {
        double dx = b.X - a.X, dy = b.Y - a.Y, l = Math.Max(Math.Sqrt(dx * dx + dy * dy), 1e-6);
        return (-dy / l, dx / l);
    }

    /// <summary>Metres past the land border, 0 on this side of it: where the land goes on but the world does not.</summary>
    public static double PastLandBorder(IReadOnlyList<EdgeLine> border, double x, double y) => Outside(x, y, border) is { Distance: > 0 } b ? b.Distance : 0;
}
