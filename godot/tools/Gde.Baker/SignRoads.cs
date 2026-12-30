using System.Text.Json;
using Gde.World;

namespace Gde.Baker;

/// <summary>A road as the sign rules read it.</summary>
internal sealed class SignRoad
{
    public required DetailMap.Shape Shape { get; init; }
    public required LimitTags Limit { get; init; }
    public bool Oneway, Roundabout, BikeBothWays;
    private double _length = -1;

    public Point[] P => Shape.Points;
    public double[]? Z => Shape.Z;
    public string Cat => Shape.Kind;
    public string Type => Shape.Type;
    public string Name => Shape.Name;
    public double Width => Shape.Width;
    public long Gid => Shape.Gid;
    public bool Bridge => Shape.Raised;
    public bool Tunnel => Shape.Tunnel;
    public double WidthOr(double fallback) => Width != 0 ? Width : fallback;
    public bool Car => Cat is "major" or "normal" or "minor";

    public double Length
    {
        get
        {
            if (_length >= 0) return _length;
            _length = 0;
            for (var i = 1; i < P.Length; i++) _length += JsMath.Hypot(P[i].X - P[i - 1].X, P[i].Y - P[i - 1].Y);
            return _length;
        }
    }

    public static SignRoad Of(DetailMap.Shape shape)
    {
        var t = shape.Row!;
        var r = shape.RowIndex;
        static bool Set(object? v) => v is true or double and not 0 || v is string { Length: > 0 };
        return new SignRoad
        {
            Shape = shape,
            Limit = new(shape.Kind, shape.Type, t.Number("speed", r, 0), t.Get("kom", r) switch { double d => d, true => 1, false => 0, _ => null },
                t.Get("vmaxF", r)?.ToString() ?? "", t.Number("vmax", r, 0), t.Number("maxspeed", r, 0), t.Text("vmaxC", r), t.Text("zone", r)),
            Oneway = Set(t.Get("oneway", r)),
            Roundabout = Set(t.Get("roundabout", r)),
            BikeBothWays = Set(t.Get("owb", r)),
        };
    }
}
