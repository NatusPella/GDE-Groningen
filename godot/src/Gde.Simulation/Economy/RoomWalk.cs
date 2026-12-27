namespace Gde.Economy;

/// <summary>Walking through a home on its floor plan: walls are lines, furniture are boxes, the plan's edge is closed.</summary>
public sealed class RoomWalk(double width, double depth, IReadOnlyList<float[]> walls, IReadOnlyList<FloorBox> pieces)
{
    public const double Radius = 0.25, WallHalf = 0.06;
    private const double Stride = 0.1;

    public bool Free(double x, double z)
    {
        if (x < Radius || z < Radius || x > width - Radius || z > depth - Radius) return false;
        foreach (var w in walls)
        {
            double dx = w[2] - w[0], dz = w[3] - w[1];
            var square = dx * dx + dz * dz;
            var t = square > 0 ? Math.Clamp(((x - w[0]) * dx + (z - w[1]) * dz) / square, 0, 1) : 0;
            double ox = x - w[0] - dx * t, oz = z - w[1] - dz * t;
            if (ox * ox + oz * oz < (Radius + WallHalf) * (Radius + WallHalf)) return false;
        }
        foreach (var box in pieces)
        {
            double ox = x - Math.Clamp(x, box.X0, box.X1), oz = z - Math.Clamp(z, box.Z0, box.Z1);
            if (ox * ox + oz * oz < Radius * Radius) return false;
        }
        return true;
    }

    /// <summary>Moves in small steps, sliding along what is in the way.</summary>
    public void Move(ref double x, ref double z, double dx, double dz)
    {
        var steps = Math.Max(1, (int)Math.Ceiling(Math.Sqrt(dx * dx + dz * dz) / Stride));
        for (var i = 0; i < steps; i++)
        {
            if (Free(x + dx / steps, z)) x += dx / steps;
            if (Free(x, z + dz / steps)) z += dz / steps;
        }
    }

    /// <summary>A free spot to come in at, near the given one.</summary>
    public (double X, double Z) Entrance(double x, double z)
    {
        for (var ring = 0; ring < 40; ring++)
            for (var a = 0; a < 16; a++)
            {
                double px = x + Math.Cos(a * Math.PI / 8) * ring * 0.2, pz = z + Math.Sin(a * Math.PI / 8) * ring * 0.2;
                if (Free(px, pz)) return (px, pz);
            }
        return (x, z);
    }
}
