using System.Numerics;
using Gde.World;

namespace Gde.Baker;

internal sealed partial class TileBaker
{
    private const float TileHeight = 2.4f, StairSlope = 0.1f, StepPitch = 0.35f;

    /// <summary>
    /// The inside of a station tunnel and of the stairs down to it (#1740): tiled walls with a teal band, hand rails, step
    /// edges where the floor climbs and lamps under the roof. Only looks: what is walked on and bumped into stays.
    /// </summary>
    private void StationPassage(BakedMesh mesh, Vector2 a, Vector2 b, Vector2 sa, Vector2 sb, float za, float zb, float half, bool covered)
    {
        float ta = Terrain(a) - 0.04f, tb = Terrain(b) - 0.04f;
        if (covered) (ta, tb) = (MathF.Min(ta, za + 4.8f), MathF.Min(tb, zb + 4.8f));
        var tiles = Style.WithSurface(Style.Rgb(0xe6e2d6), Surface.Paving);
        var band = Style.Rgb(0x1f6f78);
        var rail = Style.Rgb(0x9aa1a7);
        foreach (var sign in (ReadOnlySpan<float>)[-1, 1])
        {
            var facing = -Vector2.Normalize(sa + sb) * sign;
            // a strip of the side wall, a little way in front of it, never above the wall itself
            void Strip(float inset, float low, float high, uint color)
            {
                Vector2 p = a + sa * (half - inset) * sign, q = b + sb * (half - inset) * sign;
                float pa = Math.Clamp(ta, za + low, za + high), pb = Math.Clamp(tb, zb + low, zb + high);
                if (MathF.Max(ta - za, tb - zb) > low) Geometry.Wall(mesh, p, q, za + low, zb + low, pa, pb, facing, color);
            }
            Strip(0.02f, 0, TileHeight, tiles);
            Strip(0.03f, 1.5f, 1.7f, band);
            Strip(0.09f, 0.92f, 0.98f, rail);
        }
        var length = Vector2.Distance(a, b);
        if (MathF.Abs(zb - za) / length > StairSlope)
        {
            var nosing = Style.Rgb(0x8d8b86);
            for (var s = StepPitch / 2; s + 0.08f < length; s += StepPitch)
            {
                float u = s / length, v = (s + 0.08f) / length;
                Vector2 p = Vector2.Lerp(a, b, u), q = Vector2.Lerp(a, b, v);
                var side = Vector2.Lerp(sa, sb, u) * (half - 0.1f);
                float y0 = za + (zb - za) * u + 0.012f, y1 = za + (zb - za) * v + 0.012f;
                Geometry.Quad(mesh, Geometry.At(p - side, y0), Geometry.At(q - side, y1), Geometry.At(q + side, y1), Geometry.At(p + side, y0), Vector3.UnitY, nosing);
            }
        }
        if (!covered || MathF.Min(ta - za, tb - zb) < 2.4f) return;
        var lamp = Style.WithSurface(Style.Rgb(0xfff1c4), Surface.GlassPlain);
        var along = (b - a) / length;
        var across = new Vector2(-along.Y, along.X) * 0.12f;
        for (var s = 1.5f; s + 1.2f <= length; s += 5)
        {
            Vector2 p = a + along * s, q = a + along * (s + 1.2f);
            float y0 = ta + (tb - ta) * (s / length) - 0.03f, y1 = ta + (tb - ta) * ((s + 1.2f) / length) - 0.03f;
            Geometry.Quad(mesh, Geometry.At(p - across, y0), Geometry.At(q - across, y1), Geometry.At(q + across, y1), Geometry.At(p + across, y0), -Vector3.UnitY, lamp);
        }
    }
}
