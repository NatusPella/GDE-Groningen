using Gde.Interiors;

namespace Gde.Game.Interiors;

/// <summary>A coloured box of an interior, in the door frame. Glow keeps its own colour on every side (lamps, screens).</summary>
public readonly record struct Box(Rect Rect, float Y0, float Y1, int Color, bool Glow = false);

/// <summary>Puts boxes in the frame of one item: <c>a</c> across its front, <c>c</c> towards its front (interiorbuild3d.js).</summary>
public readonly struct Placer(List<Box> boxes, Item item)
{
    public void Add(double a0, double a1, double c0, double c1, double y0, double y1, int color, bool glow = false)
    {
        var (u0, v0) = Map(a0, c0);
        var (u1, v1) = Map(a1, c1);
        boxes.Add(new Box(new Rect(Math.Min(u0, u1), Math.Max(u0, u1), Math.Min(v0, v1), Math.Max(v0, v1)), (float)y0, (float)y1, color, glow));
    }

    private (double U, double V) Map(double a, double c) => item.Face switch
    {
        Face.Door => (item.U + a, item.V - c),
        Face.East => (item.U + c, item.V + a),
        Face.Back => (item.U - a, item.V + c),
        _ => (item.U - c, item.V - a),
    };

    public static int Shade(int color, double factor) =>
        Math.Min(255, (int)((color >> 16 & 255) * factor)) << 16 | Math.Min(255, (int)((color >> 8 & 255) * factor)) << 8 | Math.Min(255, (int)((color & 255) * factor));
}
