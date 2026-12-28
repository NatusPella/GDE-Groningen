namespace Gde.Baker;

/// <summary>What is made on a frozen landmark model in the bake: window frames, doors and reverse faces.</summary>
internal static class Framing
{
    // Surface.LitGlass in the alpha byte of a colour
    private const uint Glass = 15;

    // colours are stored as blue, green, red
    private const uint Frame = 0x00cfdfe6, Sill = 0x009aa3ab, Reveal = 0x002a2420;
    private const uint Wood = 0x00304c6e, Split = 0x00182433, Pane = 0x56483a + (Glass << 24), Brass = 0x0058a8d0;

    /// <summary>A model as a triangle list: nine numbers of position per colour.</summary>
    internal sealed class Model
    {
        public List<double> Pos { get; } = [];
        public List<uint> Col { get; } = [];

        public void Append(Model other)
        {
            Pos.AddRange(other.Pos);
            Col.AddRange(other.Col);
        }
    }

    /// <summary>An upright rectangle of two triangles: its extent along the wall and in height, and the wall's direction.</summary>
    private readonly record struct Upright(double U0, double U1, double Y0, double Y1, double Depth, double Nx, double Nz);

    private static Upright? Rectangle(Model model, int t)
    {
        var points = new List<(double X, double Y, double Z)>(4);
        var keys = new List<(double, double, double)>(4);
        for (var v = 3 * t; v < 3 * t + 6; v++)
        {
            var p = (model.Pos[3 * v], model.Pos[3 * v + 1], model.Pos[3 * v + 2]);
            var key = (JsMath.Round(p.Item1 * 200), JsMath.Round(p.Item2 * 200), JsMath.Round(p.Item3 * 200));
            var at = keys.IndexOf(key);
            if (at >= 0) points[at] = p;
            else
            {
                keys.Add(key);
                points.Add(p);
            }
        }
        if (points.Count != 4) return null;
        var s = 9 * t;
        var q = model.Pos;
        double ex = q[s + 3] - q[s], ey = q[s + 4] - q[s + 1], ez = q[s + 5] - q[s + 2];
        double fx = q[s + 6] - q[s], fy = q[s + 7] - q[s + 1], fz = q[s + 8] - q[s + 2];
        double nx = ey * fz - ez * fy, ny = ez * fx - ex * fz, nz = ex * fy - ey * fx;
        var length = Math.Sqrt(nx * nx + ny * ny + nz * nz);
        if (length < 1e-6 || Math.Abs(ny) / length > 0.1) return null;
        nx /= length;
        nz /= length;
        double u0 = double.MaxValue, u1 = double.MinValue, y0 = double.MaxValue, y1 = double.MinValue;
        foreach (var p in points)
        {
            var u = p.X * nz + p.Z * -nx;
            (u0, u1, y0, y1) = (Math.Min(u0, u), Math.Max(u1, u), Math.Min(y0, p.Y), Math.Max(y1, p.Y));
        }
        return new(u0, u1, y0, y1, points[0].X * nx + points[0].Z * nz, nx, nz);
    }

    /// <summary>Draws on the wall of an upright rectangle: u along the wall, y up, out from the wall.</summary>
    private readonly struct Wall(Model into, Upright face, double depth)
    {
        private (double, double, double) At(double u, double y, double o) =>
            (face.Nz * u + face.Nx * (depth + o), y, -face.Nx * u + face.Nz * (depth + o));

        private void Quad((double, double, double) p, (double, double, double) q, (double, double, double) r, (double, double, double) s, uint colour)
        {
            foreach (var (x, y, z) in (ReadOnlySpan<(double, double, double)>)[p, q, r, p, r, s])
            {
                into.Pos.Add(x);
                into.Pos.Add(y);
                into.Pos.Add(z);
            }
            into.Col.Add(colour);
            into.Col.Add(colour);
        }

        // counter-clockwise seen from outside: side x up = n
        public void Rect(double a0, double a1, double b0, double b1, double o, uint colour) =>
            Quad(At(a0, b0, o), At(a1, b0, o), At(a1, b1, o), At(a0, b1, o), colour);

        // the two sides of a window's jambs back into the wall
        public void Jambs(double l, double r, double lo, double hi)
        {
            Quad(At(l, lo, -0.1), At(l, lo, 0.045), At(l, hi, 0.045), At(l, hi, -0.1), Frame);
            Quad(At(r, lo, 0.045), At(r, lo, -0.1), At(r, hi, -0.1), At(r, hi, 0.045), Frame);
        }

        // a block that stands proud of the door: front, both sides, top and bottom
        public void Block(double a0, double a1, double b0, double b1, double o, uint colour)
        {
            Rect(a0, a1, b0, b1, o, colour);
            Quad(At(a0, b0, -0.02), At(a0, b0, o), At(a0, b1, o), At(a0, b1, -0.02), colour);
            Quad(At(a1, b0, o), At(a1, b0, -0.02), At(a1, b1, -0.02), At(a1, b1, o), colour);
            Quad(At(a0, b1, o), At(a1, b1, o), At(a1, b1, -0.02), At(a0, b1, -0.02), colour);
            Quad(At(a0, b0, -0.02), At(a1, b0, -0.02), At(a1, b0, o), At(a0, b0, o), colour);
        }
    }

    // Below hero level the game draws a window as one dark slab: its glass shader still reads as a window, plain triangles
    // read as black boxes before the wall. Every upright rectangle of glass of window size gets jambs and a head that stand
    // proud of the glass (so the pane reads as set back), their shadow along the top, a mullion and a sill.
    public static void Windows(Model model)
    {
        var extra = new Model();
        for (var t = 0; t + 1 < model.Col.Count; t++)
        {
            if (model.Col[t] >> 24 != Glass || model.Col[t + 1] >> 24 != Glass) continue;
            if (Rectangle(model, t) is not { } f) continue;
            var (u0, u1, y0, y1) = (f.U0, f.U1, f.Y0, f.Y1);
            if (u1 - u0 < 0.5 || u1 - u0 > 4 || y1 - y0 < 0.6 || y1 - y0 > 3.2) continue;
            var wall = new Wall(extra, f, f.Depth);
            // the sides of the jambs back into the wall, so the slab of the glass does not show beside them
            wall.Jambs(u0 - 0.08, u1 + 0.08, y0 - 0.02, y1 + 0.08);
            wall.Rect(u0 - 0.08, u0 + 0.025, y0 - 0.02, y1 + 0.08, 0.045, Frame);
            wall.Rect(u1 - 0.025, u1 + 0.08, y0 - 0.02, y1 + 0.08, 0.045, Frame);
            wall.Rect(u0 + 0.025, u1 - 0.025, y1 - 0.025, y1 + 0.08, 0.045, Frame);
            wall.Rect(u0 + 0.025, u1 - 0.025, y1 - 0.11, y1 - 0.025, 0.004, Reveal);
            if (u1 - u0 > 1.1) wall.Rect((u0 + u1) / 2 - 0.025, (u0 + u1) / 2 + 0.025, y0, y1, 0.015, Frame);
            wall.Rect(u0 - 0.1, u1 + 0.1, y0 - 0.1, y0 - 0.02, 0.05, Sill);
            t++;
        }
        model.Append(extra);
    }

    private static bool Door(uint c) =>
        c >> 24 == 0 && Math.Abs((int)(c & 255) - 0x3a) <= 3 && Math.Abs((int)((c >> 8) & 255) - 0x2a) <= 3 && Math.Abs((int)((c >> 16) & 255) - 0x22) <= 3;

    // A door of the landmark kits and older models is one near-black box (0x3a2a22): in the shade a black block. Its
    // upright faces of door size get a lighter wood colour, a frame, a lintel, leaves with a pane and a handle, and a
    // stone step.
    public static void Doors(Model model)
    {
        var extra = new Model();
        for (var t = 0; t + 1 < model.Col.Count; t++)
        {
            if (!Door(model.Col[t]) || !Door(model.Col[t + 1])) continue;
            if (Rectangle(model, t) is not { } f) continue;
            var (u0, u1, y0, y1) = (f.U0, f.U1, f.Y0, f.Y1);
            if (u1 - u0 < 0.8 || u1 - u0 > 5.2 || y1 - y0 < 1.6 || y1 - y0 > 4.6) continue;
            // a hair more: the sill of a window the kit hangs behind its door stays inside
            var wall = new Wall(extra, f, f.Depth + 0.03);
            model.Col[t] = model.Col[t + 1] = Wood;
            wall.Rect(u0, u1, y0, y1, 0, Wood);
            wall.Block(u0 - 0.12, u0 + 0.02, y0, y1 + 0.12, 0.06, Frame);
            wall.Block(u1 - 0.02, u1 + 0.12, y0, y1 + 0.12, 0.06, Frame);
            wall.Block(u0 + 0.02, u1 - 0.02, y1 - 0.02, y1 + 0.12, 0.06, Frame);
            wall.Block(u0 - 0.25, u1 + 0.25, y1 + 0.16, y1 + 0.28, 0.35, Sill);
            var leaves = u1 - u0 > 1.5 ? 2 : 1;
            var leaf = (u1 - u0) / leaves;
            var high = y1 - y0;
            for (var i = 0; i < leaves; i++)
            {
                double l = u0 + i * leaf, r = u0 + (i + 1) * leaf;
                wall.Rect(l + 0.16, r - 0.16, y0 + high * 0.48, y1 - 0.18, 0.012, Pane);
                wall.Rect(l + 0.16, r - 0.16, y0 + 0.2, y0 + high * 0.36, 0.008, Split);
                var grip = i == 0 ? r - 0.15 : l + 0.09;
                wall.Block(grip, grip + 0.06, y0 + 0.95, y0 + 1.15, 0.05, Brass);
            }
            if (leaves == 2) wall.Rect(u0 + leaf - 0.025, u0 + leaf + 0.025, y0, y1, 0.016, Split);
            if (y0 < 0.4) wall.Block(u0 - 0.3, u1 + 0.3, y0, y0 + 0.14, 0.45, Sill);
            t++;
        }
        model.Append(extra);
    }

    /// <summary>The bake culls back faces: every triangle gets its reverse.</summary>
    public static void TwoSided(Model model)
    {
        for (int t = 0, n = model.Col.Count; t < n; t++)
        {
            foreach (var corner in (ReadOnlySpan<int>)[0, 2, 1])
                for (var k = 0; k < 3; k++)
                    model.Pos.Add(model.Pos[9 * t + 3 * corner + k]);
            model.Col.Add(model.Col[t]);
        }
    }
}
