using System.Numerics;
using Gde.World;

namespace Gde.Baker;

/// <summary>
/// The hanging kitchens of Appingedam (#1221): little timber rooms that stick out over the water of the Damsterdiep from the
/// backs of the houses. Every wall of the monument area that stands on the water gets them. World data, the same for all.
/// </summary>
internal sealed partial class TileBaker
{
    private static readonly int[] KitchenColours = [0xe8e2d2, 0x2f5a3a, 0x8a4a34, 0x3a4f6a, 0xd6cab0];
    private const float KitchenWidth = 2.2f, KitchenDepth = 1.15f, KitchenHeight = 2.0f;

    private void HangingKitchens(House h)
    {
        if (Monuments.At(h.X, h.Y) is not { Id: "appingedam" }) return;
        foreach (var e in h.Edges)
        {
            if (e.Party || e.Length < KitchenWidth + 0.6f) continue;
            var count = (int)((e.Length - 0.6f) / (KitchenWidth + 0.7f));
            for (var k = 0; k < Math.Max(1, count); k++)
            {
                var along = e.Length * (k + 0.5f) / Math.Max(1, count);
                // only where the water lies right under or just beyond the room
                if (!_water.Contains(e.At(along, KitchenDepth + 0.45f))) continue;
                var seed = Style.Unit(originX + e.At(along, 0).X, originY + e.At(along, 0).Y, 5);
                Kitchen(h, e, along, KitchenColours[(int)(seed * KitchenColours.Length)], h.Ground + 0.35f + seed * 0.4f);
            }
        }
    }

    private void Kitchen(House h, Edge e, float along, int colour, float bottom)
    {
        var mesh = h.Near;
        var yaw = MathF.Atan2(e.T.Y, e.T.X);
        var top = bottom + KitchenHeight;
        Geometry.Box(mesh, e.At(along, KitchenDepth / 2), bottom, top, KitchenWidth / 2, KitchenDepth / 2, yaw, Paint3(colour));
        Geometry.Box(mesh, e.At(along, KitchenDepth / 2 + 0.06f), top, top + 0.14f, KitchenWidth / 2 + 0.12f, KitchenDepth / 2 + 0.1f, yaw, Paint3(0x4a3a32));
        // the window over the water, with its frame and a rail between the panes
        var front = KitchenDepth + 0.02f;
        Geometry.Box(mesh, e.At(along, front), bottom + 0.75f, bottom + 1.65f, 0.72f, 0.03f, yaw, Paint3(0xf2efe6));
        Geometry.Box(mesh, e.At(along, front + 0.03f), bottom + 0.83f, bottom + 1.57f, 0.62f, 0.02f, yaw, Paint3(0x3a4a58));
        Geometry.Box(mesh, e.At(along, front + 0.05f), bottom + 0.83f, bottom + 1.57f, 0.03f, 0.015f, yaw, Paint3(0xf2efe6));
        // two struts back to the wall below
        foreach (var side in (ReadOnlySpan<float>)[-1, 1])
        {
            var s = along + side * (KitchenWidth / 2 - 0.18f);
            var outer = Geometry.At(e.At(s, KitchenDepth - 0.15f), bottom);
            var inner = Geometry.At(e.At(s, 0.02f), bottom - 0.75f);
            var wide = new Vector3(e.T.X, 0, e.T.Y) * 0.07f;
            var normal = new Vector3(e.N.X, -1, e.N.Y);
            var timber = Paint3(0x4a3a32);
            Geometry.Quad(mesh, outer - wide, outer + wide, inner + wide, inner - wide, Vector3.Normalize(normal), timber);
            Geometry.Quad(mesh, outer - wide, outer + wide, inner + wide, inner - wide, -Vector3.Normalize(normal), timber);
        }
    }
}
