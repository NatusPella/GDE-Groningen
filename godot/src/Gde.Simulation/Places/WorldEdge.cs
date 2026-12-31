using Gde.Core;

namespace Gde.Places;

/// <summary>What the edge does at a spot: warn, or turn somebody back towards <see cref="Face"/>.</summary>
public readonly record struct EdgeRule(bool Back, string Edge, double Face, double Past, double WarnAt);

public enum EdgeTravel { Land, Water, Air }

/// <summary>
/// The edge of the world (game/js/worldedge.js): the sea may be sailed a while, a border road or water route turns
/// back a little past the line, and aircraft get the radio. No invisible wall: a scene stands in the way.
/// </summary>
public sealed class WorldEdge(IReadOnlyList<EdgeLine> coast, IReadOnlyList<EdgeLine> border)
{
    public const double WarnMetres = 250, AirMetres = 3000, MaxBuffer = BorderLines.MaxBuffer, Ahead = 28, ClearMetres = 120;

    public bool Empty => coast.Count == 0 && border.Count == 0;

    /// <summary>The <c>global.edge</c> of the world's index.json.</summary>
    public static WorldEdge Parse(string index)
    {
        var (coast, border) = BorderLines.Parse(index);
        return new WorldEdge(coast, border);
    }

    /// <summary>Metres past the land border, 0 on this side of it: where the land goes on but the world does not.</summary>
    public double PastLandBorder(double x, double y) => BorderLines.PastLandBorder(border, x, y);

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
            return BorderLines.Outside(x, y, coast.Concat(border)) is { } air ? Rule(air, x, y, "lucht", AirMetres, AirMetres - WarnMetres * 2) : null;
        if (travel == EdgeTravel.Water && BorderLines.Outside(x, y, coast) is { Distance: > 0 } sea
            && Rule(sea, x, y, sea.Line.Kind, sea.Line.SeaMetres, sea.Line.SeaMetres - WarnMetres) is { } out_)
            return out_;
        if (BorderLines.Outside(x, y, border) is not { Distance: > 0 } b || onBridge) return null;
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
