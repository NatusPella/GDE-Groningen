using System.Text.Json;
using Gde.Core;

namespace Gde.Places;

/// <summary>A piece of coast or border. <see cref="Out"/>: +1 when outside is left of its direction.</summary>
public sealed record EdgeLine(WorldPos[] Points, string Kind, int Out = 1, double SeaMetres = 3000, double BufferMetres = 300);

/// <summary>What the edge does at a spot: warn, or turn somebody back towards <see cref="Face"/>.</summary>
public readonly record struct EdgeRule(bool Back, string Edge, double Face, double Past, double WarnAt);

public enum EdgeTravel { Land, Water, Air }

/// <summary>
/// The edge of the world (game/js/worldedge.js): the sea may be sailed a while, a border road or water route turns
/// back a little past the line, and aircraft get the radio. No invisible wall: a scene stands in the way.
/// </summary>
public sealed class WorldEdge(IReadOnlyList<EdgeLine> coast, IReadOnlyList<EdgeLine> border)
{
    public const double WarnMetres = 250, AirMetres = 3000, MaxBuffer = 300, Ahead = 28, ClearMetres = 120;

    public bool Empty => coast.Count == 0 && border.Count == 0;

    /// <summary>The <c>global.edge</c> of the world's index.json.</summary>
    public static WorldEdge Parse(string index)
    {
        using var document = JsonDocument.Parse(index);
        if (!document.RootElement.TryGetProperty("global", out var global) || !global.TryGetProperty("edge", out var edge)) return new([], []);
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
        return new WorldEdge(Read("coast", true), Read("border", false));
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
    private static (double Distance, double X, double Y, EdgeLine Line)? Outside(double px, double py, IEnumerable<EdgeLine> lines)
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
    public double PastLandBorder(double x, double y) => Outside(x, y, border) is { Distance: > 0 } b ? b.Distance : 0;

    /// <param name="onBridge">The turn-back waits until after a bridge.</param>
    public EdgeRule? At(double x, double y, EdgeTravel travel, bool onBridge = false)
    {
        static EdgeRule? Rule((double Distance, double X, double Y, EdgeLine Line) q, double px, double py, string edge, double limit, double warnFrom)
        {
            if (q.Distance <= warnFrom) return null;
            return new EdgeRule(q.Distance > limit, edge, Math.Atan2(q.Y - py, q.X - px), q.Distance, warnFrom);
        }
        // the airport of Eelde lies in Drenthe and belongs to the world all the same: fly in, land and walk the runway (#1635)
        if (OnEelde(x, y, travel)) return null;
        if (travel == EdgeTravel.Air)
            return Outside(x, y, coast.Concat(border)) is { } air ? Rule(air, x, y, "lucht", AirMetres, AirMetres - WarnMetres * 2) : null;
        if (travel == EdgeTravel.Water && Outside(x, y, coast) is { Distance: > 0 } sea
            && Rule(sea, x, y, sea.Line.Kind, sea.Line.SeaMetres, sea.Line.SeaMetres - WarnMetres) is { } out_)
            return out_;
        if (Outside(x, y, border) is not { Distance: > 0 } b || onBridge) return null;
        var land = b.Line.Kind;
        // on the water the land beyond is a boat and buoys, not a barrier on the road
        var kind = travel == EdgeTravel.Water && land is "friesland" or "drenthe" or "duitsland" ? land + "_water" : land;
        return Rule(b, x, y, kind, b.Line.BufferMetres, Math.Max(0, b.Line.BufferMetres - WarnMetres));
    }

    private static bool OnEelde(double x, double y, EdgeTravel travel)
    {
        var strip = Gde.Aviation.Airfield.Runway;
        var (mx, my) = Gde.Aviation.Airfield.Point(strip, strip.Length / 2);
        // in the air the whole circuit round the field, on the ground the field itself
        if (travel == EdgeTravel.Air) return (x - mx) * (x - mx) + (y - my) * (y - my) < 3000 * 3000;
        var (ax, ay) = Gde.Aviation.Airfield.Point(strip, 0);
        var (bx, by) = Gde.Aviation.Airfield.Point(strip, strip.Length);
        double dx = bx - ax, dy = by - ay, t = Math.Clamp(((x - ax) * dx + (y - ay) * dy) / (dx * dx + dy * dy), 0, 1);
        // the apron of the airliner lies some 200 m beside the runway (#1988): the ground to its stand belongs to the field
        return travel == EdgeTravel.Land && Math.Pow(x - ax - t * dx, 2) + Math.Pow(y - ay - t * dy, 2) < 260 * 260;
    }

    /// <summary>Where a turn-back puts somebody: well inside, stepping further while the rule still bites.</summary>
    public WorldPos BackSpot(double x, double y, EdgeRule rule, EdgeTravel travel)
    {
        var back = Math.Max(0, rule.Past - rule.WarnAt) + ClearMetres;
        WorldPos spot;
        do
        {
            spot = new WorldPos(x + Math.Cos(rule.Face) * back, y + Math.Sin(rule.Face) * back);
            back += 60;
        }
        while (At(spot.X, spot.Y, travel) is not null && back < 3000);
        return spot;
    }
}

public enum EdgeEvent { None, Warn, Scene, Back }

/// <summary>When the warning and the scene come for one player (game/js/edgescene.js).</summary>
public sealed class EdgeWatch
{
    public const double SceneSeconds = 4.5, CoolSeconds = 12, WarnGap = 20;

    private double _scene, _cool, _warned;

    public bool InScene => _scene > 0;

    public EdgeEvent Step(double seconds, EdgeRule? rule, bool skip = false)
    {
        _cool -= seconds;
        _warned -= seconds;
        if (InScene)
        {
            // turned round on their own, travelled or loaded: the scene lapses
            if (rule is null) { _scene = 0; _cool = 3; return EdgeEvent.None; }
            if (!skip && (_scene += seconds) < SceneSeconds) return EdgeEvent.None;
            (_scene, _cool) = (0, CoolSeconds);
            return EdgeEvent.Back;
        }
        if (rule is not { } found || _cool > 0) return EdgeEvent.None;
        if (found.Back)
        {
            _scene = 1e-6;
            return EdgeEvent.Scene;
        }
        if (_warned > 0) return EdgeEvent.None;
        _warned = WarnGap;
        return EdgeEvent.Warn;
    }
}
