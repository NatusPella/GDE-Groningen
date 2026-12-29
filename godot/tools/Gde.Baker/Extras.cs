using System.Numerics;
using Gde.World;

namespace Gde.Baker;

internal sealed partial class TileBaker
{
    // the small parts of houses and shops per period (buildingdetail.js), only in the close-by mesh
    private void Extras(House h, Edge? main, Edge? shopEdge, Plan plan, Roofing roof)
    {
        if (h.Archetype is Archetype.Industrial or Archetype.Church or Archetype.Houseboat || h.Open.Count == 0) return;
        var era = h.Monument is not null && h.Profile.Era is not (Era.Historic or Era.Prewar) ? Era.Historic : h.Profile.Era;
        var old = era is Era.Historic or Era.Prewar;
        var floors = h.Floors;
        var floorHeight = h.FloorHeight;
        var house = h.Archetype == Archetype.House;
        var flats = h.Archetype == Archetype.Apartments;
        var k = 110;
        bool Has(float chance) => h.R(k++) <= chance;
        var (door, doorAt) = (h.DoorWall, h.DoorAt);

        if (house && roof.Frame is { } r)
        {
            var top = h.Depth + roof.Height;
            // the ridge cap
            var half = roof.Hip ? r.Half + 0.3f : -0.12f;
            float from = r.A0 + half, to = MathF.Max(from, r.A1 - half);
            Geometry.Box(h.Detail, r.At((from + to) / 2, r.Middle), h.Ground + top, h.Ground + top + 0.13f, (to - from) / 2 + 0.05f, 0.13f, MathF.Atan2(r.A.Y, r.A.X), Tiles(Shade(h.Profile.Roof, 0.8f)));
            // bargeboards along the rake of a gable roof
            if (!roof.Hip && era != Era.Unknown)
            {
                var colour = Paint3(h.Monument is not null || era < Era.Reconstruction ? FrameWhite : 0x3a3c3e);
                var eave = h.Depth - 0.3f * roof.Height / r.Half;
                for (var end = 0; end < 2; end++)
                {
                    if (roof.Stepped[end]) continue;
                    var (a, sign) = end == 0 ? (r.A0 - 0.14f, -1) : (r.A1 + 0.14f, 1);
                    foreach (var side in (ReadOnlySpan<int>)[-1, 1])
                    {
                        var c = side < 0 ? r.C0 - 0.3f : r.C1 + 0.3f;
                        Vector3 low = P(h, r, a, c, eave), high = P(h, r, a, r.Middle, top), up = new(0, 0.17f, 0);
                        Geometry.Quad(h.Detail, low, low + up, high + up, high, Flat3(r.A * sign), colour);
                    }
                }
            }
            // pots on the chimney
            if (roof.Chimney is { } chimney && Has(old ? 0.8f : 0.5f))
            {
                var along = r.A0 + r.Length * (0.2f + 0.6f * chimney.Along);
                var across = r.Middle + chimney.Side * MathF.Min(0.7f, r.Half * 0.35f);
                foreach (var d in (ReadOnlySpan<float>)[-0.15f, 0.15f])
                {
                    var at = r.At(along + d, across);
                    Geometry.Box(h.Detail, at, h.Ground + top + 0.98f, h.Ground + top + 1.3f, 0.07f, 0.07f, 0, Paint3(0x8a4a33));
                    Geometry.Box(h.Detail, at, h.Ground + top + 1.3f, h.Ground + top + 1.35f, 0.095f, 0.095f, 0, Paint3(0x5a5d60));
                }
            }
        }

        // the water table on the plinth
        if (Has(old ? 1 : 0.7f))
            foreach (var e in h.Open)
            {
                if (e.Length < 1.2f) continue;
                if (e == door)
                {
                    WallBox(h.Detail, h, e, 0, doorAt - 1, 0.4f, 0.47f, 0, 0.075f, Paint3(0x8c8a82), Faces.Front | Faces.Top);
                    WallBox(h.Detail, h, e, doorAt + 1, e.Length, 0.4f, 0.47f, 0, 0.075f, Paint3(0x8c8a82), Faces.Front | Faces.Top);
                }
                else if (e != shopEdge) WallBox(h.Detail, h, e, 0, e.Length, 0.4f, 0.47f, 0, 0.075f, Paint3(0x8c8a82), Faces.Front | Faces.Top);
            }
        // bands in the brick at every floor line
        if (old && house && Has(era == Era.Historic ? 0.8f : 0.6f))
            foreach (var e in h.Open)
            {
                if (e.Length < 2.4f) continue;
                for (var f = 1; f < floors; f++)
                {
                    if (f == 1 && e == shopEdge) continue;
                    WallBox(h.Detail, h, e, 0, e.Length, f * floorHeight - 0.05f, f * floorHeight + 0.09f, 0, 0.055f,
                        Masonry(Shade(h.Profile.Wall, era == Era.Historic ? 1.3f : 0.78f)), Faces.Front | Faces.Top | Faces.Bottom);
                }
            }
        // a sectional garage door on a side wall of a newer house
        if (house && era >= Era.Seventies && h.Depth >= 2.6f && Has(era == Era.New ? 0.6f : 0.55f)
            && h.Open.Where(e => e != main && e != door && e.Length >= 3.4f).MaxBy(e => e.Length) is { } side_)
        {
            var c = side_.Length / 2;
            var tone = ((int[])[0xece8de, 0x8c8a82, 0x4a4e52])[(int)(h.R(150) * 3)];
            WallBox(h.Detail, h, side_, c - 1.325f, c + 1.325f, 0, 2.2f, 0, 0.16f, Paint3(Shade(tone, 0.8f)), Faces.Front | Faces.Sides | Faces.Top);
            WallQuad(h.Detail, h, side_, c - 1.225f, c + 1.225f, 0.02f, 2.1f, 0.18f, Paint3(tone));
            for (var i = 1; i < 5; i++) WallQuad(h.Detail, h, side_, c - 1.225f, c + 1.225f, 2.1f * i / 5 - 0.015f, 2.1f * i / 5 + 0.015f, 0.2f, Paint3(Shade(tone, 0.6f)));
        }
        // balconies on the street wall of a block of flats
        var postWar = h.Profile.Era == Era.Reconstruction && flats && floors >= 3;
        if (flats && !postWar && main is { Length: >= 4 } && floors >= 2 && main != shopEdge
            && Has(era switch { Era.New => 0.9f, Era.Seventies => 0.8f, Era.Reconstruction => 0.7f, Era.Prewar => 0.3f, Era.Unknown => 0.4f, _ => 0 }))
        {
            var n = Math.Max(1, (int)((main.Length - 0.4f) / plan.Bay));
            var bay = main.Length / n;
            var step = n >= 4 ? 2 : 1;
            var made = 0;
            for (var f = 1; f < floors && made < 8; f++)
                for (var i = f % 2; i < n && made < 8; i += step, made++)
                {
                    float c = (i + 0.5f) * bay, half = MathF.Min(1.1f, bay / 2 - 0.1f), y = f * floorHeight;
                    const float out_ = 1.2f;
                    WallBox(h.Near, h, main, c - half, c + half, y - 0.02f, y + 0.14f, 0, out_, Paint3(0xb9b4a8));
                    var rail = Paint3(0x2a2d30);
                    var posts = Math.Max(3, (int)MathF.Round(half * 2 / 0.38f));
                    for (var p = 0; p <= posts; p++)
                    {
                        var s = c - half + 2 * half * p / posts;
                        WallBox(h.Detail, h, main, s - 0.015f, s + 0.015f, y + 0.14f, y + 1.05f, out_ - 0.04f, out_ - 0.01f, rail, Faces.Front | Faces.Sides);
                    }
                    WallBox(h.Near, h, main, c - half, c + half, y + 1.02f, y + 1.07f, out_ - 0.06f, out_ + 0.01f, rail, Faces.Front | Faces.Top | Faces.Sides);
                    foreach (var sign in (ReadOnlySpan<int>)[-1, 1])
                        WallBox(h.Detail, h, main, c + sign * (half - 0.02f) - 0.015f, c + sign * (half - 0.02f) + 0.015f, y + 0.14f, y + 1.05f, 0.05f, out_, rail, Faces.Sides | Faces.Top);
                }
        }
        // shutters beside the windows of the street front of an old house, where building.gdshader draws those windows
        if (house && old && main is not null && main != shopEdge && Has(era == Era.Historic ? 0.4f : 0.2f))
        {
            var tone = Paint3(((int[])[0x2f4a3a, 0x6b2a24, 0xece8de, 0x1f2a3a])[(int)(h.R(151) * 4)]);
            var n = Math.Max(1, (int)((main.Length - 0.4f) / plan.Bay));
            var bay = main.Length / n;
            var width = MathF.Min(plan.Width, bay - 0.55f);
            var tall = MathF.Min(1.9f, MathF.Max(0.8f, floorHeight * plan.Height)) / floorHeight;
            var sill = MathF.Max(0.18f, (1 - tall) * 0.55f);
            var shutter = MathF.Min(MathF.Min(0.5f, width * 0.5f), (bay - width) / 2 - 0.08f);
            if (width < 0.9f || shutter < 0.15f) return;
            for (var f = 0; f < floors; f++)
                for (var i = 0; i < n; i++)
                {
                    var c = (i + 0.5f) * bay;
                    if (f == 0 && MathF.Abs(c - doorAt) < bay) continue;
                    float y0 = (f + sill) * floorHeight - 0.05f, y1 = (f + MathF.Min(sill + tall, 0.9f)) * floorHeight + 0.05f;
                    foreach (var sign in (ReadOnlySpan<int>)[-1, 1])
                    {
                        var s = sign < 0 ? c - width / 2 - 0.08f - shutter : c + width / 2 + 0.08f;
                        WallBox(h.Detail, h, main, s, s + shutter, y0, y1, 0, 0.045f, tone, Faces.Front | Faces.Top);
                    }
                }
        }
    }
}
