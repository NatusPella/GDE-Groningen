using System.Numerics;
using Gde.World;

namespace Gde.Baker;

/// <summary>
/// The hanging kitchens of Appingedam (#1221): the backs of the houses stand right at the Damsterdiep, on a brick quay,
/// and timber rooms stick out over the water on struts. World data, the same for all.
/// </summary>
internal sealed partial class TileBaker
{
    private static readonly int[] KitchenColours = [0xe8e2d2, 0x2f5a3a, 0x8a4a34, 0x3a4f6a, 0xd6cab0, 0x6e7f6a, 0xb8603c];
    private const float QuayReach = 7.5f, KitchenOver = 0.95f, KitchenPitch = 3.0f;

    private void HangingKitchens(House h)
    {
        // along the Damsterdiep, further than the protected townscape itself
        if (Math.Pow(h.X - 19380, 2) + Math.Pow(h.Y + 11670, 2) > 240 * 240) return;
        foreach (var e in h.Edges)
        {
            if (e.Party || e.Length < 2.6f) continue;
            // how far the water is from the middle of this wall
            var water = 0f;
            for (var d = 0.25f; d <= QuayReach && water == 0; d += 0.25f)
                if (_water.Contains(e.At(e.Length / 2, d))) water = d;
            if (water == 0) continue;
            var level = WaterLevelAt(e.At(e.Length / 2, water));
            QuayUnder(h, e, water, level);
            // a house that stands back gets a brick rear wing to the water's edge, as they all do there
            var wing = water > 1.25f ? water - 0.1f : 0;
            if (wing > 0) Wing(h, e, wing);
            var count = Math.Max(1, (int)(e.Length / KitchenPitch));
            var pitch = e.Length / count;
            for (var k = 0; k < count; k++)
            {
                var along = pitch * (k + 0.5f);
                var spot = e.At(along, 0);
                float One(int n) => Style.Unit(originX + spot.X, originY + spot.Y, n);
                // not every house has one, and no two are the same
                if (count > 2 && One(31) < 0.2f) continue;
                var width = MathF.Min(pitch - 0.25f, 1.7f + One(32) * 1.1f);
                // the kitchen hangs on the outer wall, of the house itself or of its wing
                var wall = e.A;
                e.A += e.N * wing;
                Kitchen(h, e, along, water - wing + KitchenOver * (0.7f + 0.5f * One(33)), water - wing, width, 0.15f + One(34) * 0.45f, 1.85f + One(35) * 0.45f,
                    KitchenColours[(int)(One(36) * KitchenColours.Length)], One(37) < 0.5f);
                e.A = wall;
            }
        }
    }

    // one storey of brick with windows and a low tiled roof leaning against the house
    private void Wing(House h, Edge e, float depth)
    {
        var yaw = MathF.Atan2(e.T.Y, e.T.X);
        float half = e.Length / 2 - 0.06f, top = h.Ground + 2.9f, one = Style.Unit(h.X, h.Y, 38);
        Geometry.Box(h.Near, e.At(e.Length / 2, depth / 2), h.Ground, top, half, depth / 2, yaw, Masonry(one < 0.5f ? 0x8a4636 : 0x9a5a40));
        Vector3 P(float s, float d, float y) => Geometry.At(e.At(e.Length / 2 + s, d), y);
        var up = Vector3.Normalize(new Vector3(e.N.X * 0.3f, 1, e.N.Y * 0.3f));
        Geometry.Quad(h.Near, P(-half - 0.1f, 0, top + 0.8f), P(half + 0.1f, 0, top + 0.8f), P(half + 0.1f, depth + 0.2f, top + 0.02f),
            P(-half - 0.1f, depth + 0.2f, top + 0.02f), up, Tiles(0x6e372c));
        foreach (var side in (ReadOnlySpan<float>)[-1, 1])
            Geometry.Triangle(h.Near, P(side * half, 0, top), P(side * half, depth, top), P(side * half, 0, top + 0.75f),
                new Vector3(e.T.X, 0, e.T.Y) * side, Masonry(0x8a4636));
    }

    private float WaterLevelAt(Vector2 p)
    {
        foreach (var w in _waters)
        {
            var inside = false;
            for (int i = 0, j = w.Ring.Count - 1; i < w.Ring.Count; j = i++)
                if (w.Ring[i].Y > p.Y != w.Ring[j].Y > p.Y
                    && p.X < (w.Ring[j].X - w.Ring[i].X) * (p.Y - w.Ring[i].Y) / (w.Ring[j].Y - w.Ring[i].Y) + w.Ring[i].X)
                    inside = !inside;
            if (inside) return w.Level;
        }
        return WaterDefault;
    }

    // the strip between wall and water: brick straight up out of the diep with a stone top, no grass
    private void QuayUnder(House h, Edge e, float water, float level)
    {
        var yaw = MathF.Atan2(e.T.Y, e.T.X);
        var middle = e.At(e.Length / 2, (water + 0.1f) / 2);
        Geometry.Box(h.Near, middle, level - 0.4f, h.Ground + 0.06f, e.Length / 2, (water + 0.1f) / 2, yaw, Masonry(0x74463a));
        Geometry.Box(h.Near, middle, h.Ground + 0.06f, h.Ground + 0.12f, e.Length / 2, (water + 0.18f) / 2, yaw, Paint3(0x8d897e));
    }

    private void Kitchen(House h, Edge e, float along, float reach, float water, float width, float lift, float height, int colour, bool leanTo)
    {
        var mesh = h.Near;
        var yaw = MathF.Atan2(e.T.Y, e.T.X);
        float bottom = h.Ground + lift, top = bottom + height, half = width / 2;
        var timber = Paint3(0x4a3a32);
        var white = Paint3(0xf2efe6);
        var glass = Paint3(0x3a4a58);
        Geometry.Box(mesh, e.At(along, reach / 2), bottom, top, half, reach / 2, yaw, Paint3(colour));
        // upright boards and the floor beam, or the room is a plain box
        for (var s = -half + 0.04f; s <= half; s += 0.36f)
            Geometry.Box(mesh, e.At(along + s, reach + 0.01f), bottom, top, 0.015f, 0.01f, yaw, Paint3(Shade(colour, 0.78f)));
        Geometry.Box(mesh, e.At(along, reach / 2 + 0.03f), bottom - 0.14f, bottom, half + 0.04f, reach / 2 + 0.04f, yaw, timber);
        if (leanTo)
        {
            Vector3 P(float s, float d, float y) => Geometry.At(e.At(along + s, d), y);
            var tiles = Tiles(0x7a3b2c);
            var up = Vector3.Normalize(new Vector3(e.N.X * 0.5f, 1, e.N.Y * 0.5f));
            Geometry.Quad(mesh, P(-half - 0.15f, 0, top + 0.6f), P(half + 0.15f, 0, top + 0.6f), P(half + 0.15f, reach + 0.22f, top), P(-half - 0.15f, reach + 0.22f, top), up, tiles);
            foreach (var side in (ReadOnlySpan<float>)[-1, 1])
                Geometry.Triangle(mesh, P(side * half, 0, top), P(side * half, reach, top), P(side * half, 0, top + 0.55f),
                    new Vector3(e.T.X, 0, e.T.Y) * side, Paint3(colour));
        }
        else Geometry.Box(mesh, e.At(along, reach / 2 + 0.07f), top, top + 0.15f, half + 0.14f, reach / 2 + 0.13f, yaw, timber);
        // windows over the water: one wide or two narrow, with frame and glazing bar
        var panes = width > 2.2f ? 2 : 1;
        for (var i = 0; i < panes; i++)
        {
            var at = along + (panes == 1 ? 0 : (i - 0.5f) * width / 2);
            var w = panes == 1 ? half * 0.66f : half * 0.34f;
            Geometry.Box(mesh, e.At(at, reach + 0.03f), bottom + 0.7f, bottom + 1.6f, w + 0.07f, 0.025f, yaw, white);
            Geometry.Box(mesh, e.At(at, reach + 0.055f), bottom + 0.77f, bottom + 1.53f, w, 0.012f, yaw, glass);
            Geometry.Box(mesh, e.At(at, reach + 0.07f), bottom + 0.77f, bottom + 1.53f, 0.025f, 0.008f, yaw, white);
            Geometry.Box(mesh, e.At(at, reach + 0.07f), bottom + 1.25f, bottom + 1.3f, w, 0.008f, yaw, white);
        }
        // a small window in each side
        foreach (var side in (ReadOnlySpan<float>)[-1, 1])
        {
            Geometry.Box(mesh, e.At(along + side * (half + 0.01f), reach - 0.45f), bottom + 0.8f, bottom + 1.55f, 0.012f, 0.3f, yaw, white);
            Geometry.Box(mesh, e.At(along + side * (half + 0.025f), reach - 0.45f), bottom + 0.86f, bottom + 1.49f, 0.008f, 0.23f, yaw, glass);
        }
        // two heavy struts from under the outer edge back down to the quay
        foreach (var side in (ReadOnlySpan<float>)[-1, 1])
        {
            var s = along + side * (half - 0.2f);
            var outer = Geometry.At(e.At(s, reach - 0.12f), bottom - 0.1f);
            var inner = Geometry.At(e.At(s, water + 0.14f), bottom - 1.25f);
            var wide = new Vector3(e.T.X, 0, e.T.Y) * 0.08f;
            var normal = Vector3.Normalize(new Vector3(e.N.X, -1, e.N.Y));
            var deep = new Vector3(0, 0.13f, 0);
            Geometry.Quad(mesh, outer - wide, outer + wide, inner + wide, inner - wide, normal, timber);
            Geometry.Quad(mesh, outer - wide + deep, outer + wide + deep, inner + wide + deep, inner - wide + deep, -normal, timber);
            foreach (var edge in (ReadOnlySpan<float>)[-1, 1])
                Geometry.Quad(mesh, outer + wide * edge, outer + wide * edge + deep, inner + wide * edge + deep, inner + wide * edge,
                    new Vector3(e.T.X, 0, e.T.Y) * edge, timber);
        }
    }
}
