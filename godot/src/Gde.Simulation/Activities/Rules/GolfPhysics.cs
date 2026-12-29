namespace Gde.Activities;

/// <summary>Ball and disc flight, as in golfphysics.js and discgolfrules.js (y runs south).</summary>
public static class GolfPhysics
{
    public const double G = 9.81, CupRadius = 0.11, GreenRadius = 9;
    private const double BallRadius = 0.05, CupSpeed = 1.7, Dt = 0.005, MaxTime = 24;
    private const double BasketRadius = 0.34, BasketHeight = 1.45;

    public readonly record struct Shot(double X, double Y, bool Holed, bool Water, double Time);

    private static bool In(Circle[] circles, double x, double y)
    {
        foreach (var c in circles)
            if ((x - c.X) * (x - c.X) + (y - c.Y) * (y - c.Y) <= c.R * c.R) return true;
        return false;
    }

    private static (double Mu, double Bounce, double Keep, bool Plug) Surface(PuttHole h, double x, double y) =>
        In(h.Water, x, y) ? (0, 0, 0, false)
        : In(h.Bunkers, x, y) ? (1.4, 0, 0, true)
        : OnGreen(h, x, y) ? (0.13, 0.4, 0.25, false)
        : (0.42, 0.25, 0.12, false);

    public static bool OnGreen(PuttHole h, double x, double y) => Math.Sqrt((x - h.Cup.X) * (x - h.Cup.X) + (y - h.Cup.Y) * (y - h.Cup.Y)) <= GreenRadius;

    private static (double X, double Y) Slope(PuttHole h, double x, double y) => OnGreen(h, x, y)
        ? (Math.Cos(h.SlopeDir) * h.SlopeMag + (h.Cup.X - x) * 0.0011, Math.Sin(h.SlopeDir) * h.SlopeMag + (h.Cup.Y - y) * 0.0011)
        : (0, 0);

    public static Shot Roll(PuttHole h, double x, double y, double vx, double vy, double vz = 0, double windX = 0, double windY = 0)
    {
        double z = BallRadius, t = 0;
        var inCup = false;
        while (t < MaxTime)
        {
            if (z > BallRadius + 1e-5 || vz > 1e-6)
            {
                vz -= G * Dt;
                var f = 1 - 0.012 * Dt;
                vx = vx * f + windX * Dt; vy = vy * f + windY * Dt;
                x += vx * Dt; y += vy * Dt; z += vz * Dt; t += Dt;
                if (z <= BallRadius && vz < 0)
                {
                    if (In(h.Water, x, y)) return new Shot(x, y, false, true, t);
                    var s = Surface(h, x, y);
                    var slope = Slope(h, x, y);
                    var norm = Math.Sqrt(slope.X * slope.X + slope.Y * slope.Y + 1);
                    double nx = slope.X / norm, ny = slope.Y / norm, nz = 1 / norm;
                    var vn = vx * nx + vy * ny + vz * nz;
                    var hard = Math.Clamp(-vn / 6, 0, 1);
                    var keep = 1 - (1 - s.Keep) * hard;
                    z = BallRadius;
                    if (s.Plug) vx = vy = vz = 0;
                    else
                    {
                        var bounce = -vn * s.Bounce;
                        vx = (vx - vn * nx) * keep + bounce * nx;
                        vy = (vy - vn * ny) * keep + bounce * ny;
                        vz = (vz - vn * nz) * keep + bounce * nz;
                        if (vz < 0.45) vz = 0;
                    }
                }
            }
            else
            {
                z = BallRadius; vz = 0;
                if (In(h.Water, x, y)) return new Shot(x, y, false, true, t);
                var mu = Surface(h, x, y).Mu;
                var slope = Slope(h, x, y);
                var speed = Math.Sqrt(vx * vx + vy * vy);
                var tilt = Math.Sqrt(slope.X * slope.X + slope.Y * slope.Y);
                if (speed < 0.03 && tilt < mu * 0.9) break;
                var fx = speed > 1e-4 ? -(vx / speed) * mu * G : 0;
                var fy = speed > 1e-4 ? -(vy / speed) * mu * G : 0;
                double nvx = vx + (fx + slope.X * G) * Dt, nvy = vy + (fy + slope.Y * G) * Dt;
                if (speed > 1e-4 && nvx * vx + nvy * vy < 0 && tilt < mu) vx = vy = 0;
                else (vx, vy) = (nvx, nvy);
                x += vx * Dt; y += vy * Dt; t += Dt;
            }
            if (z > BallRadius + 1e-3) continue;
            var dx = x - h.Cup.X;
            var dy = y - h.Cup.Y;
            var d = Math.Sqrt(dx * dx + dy * dy);
            if (d < CupRadius)
            {
                var speed = Math.Sqrt(vx * vx + vy * vy);
                if (speed < CupSpeed * (1.15 - 0.6 * (d / CupRadius))) return new Shot(h.Cup.X, h.Cup.Y, true, false, t);
                if (!inCup)
                {
                    inCup = true;
                    if (speed < CupSpeed * 2.4)
                    {
                        // lipped out: the rim bends the line
                        var side = vx * (h.Cup.Y - y) - vy * (h.Cup.X - x) >= 0 ? 1 : -1;
                        var a = side * 0.45 * (1 - d / CupRadius + 0.25);
                        (vx, vy) = (vx * Math.Cos(a) - vy * Math.Sin(a), vx * Math.Sin(a) + vy * Math.Cos(a));
                    }
                }
            }
            else if (d > CupRadius * 1.6) inCup = false;
        }
        return new Shot(x, y, false, false, t);
    }

    private static readonly (double Speed, double Drag, double Lift, double Turn, double Fade)[] Discs =
    [
        (26, 0.0042, 0.0100, 0.55, 1.0), (19.5, 0.0058, 0.0105, 0.15, 0.65), (14.5, 0.0078, 0.0110, 0, 0.35),
    ];

    /// <summary>Disc 0 driver, 1 midrange, 2 putter; release -1 hyzer, 0 flat, 1 anhyzer.</summary>
    public static Shot Throw(double x, double y, double yaw, double power, int disc, double release, double loft,
        Spot basket, double windX, double windY, Gde.Core.DeterministicRandom random)
    {
        const double step = 0.02;
        var d = Discs[disc];
        var v0 = Math.Max(4, d.Speed * Math.Clamp(power, 0.12, 1));
        double vx = Math.Cos(yaw) * v0 * Math.Cos(loft), vy = Math.Sin(yaw) * v0 * Math.Cos(loft), vz = v0 * Math.Sin(loft) + 0.4;
        double z = 1.2, t = 0, wx = windX * 1.7, wy = windY * 1.7;
        for (var i = 0; i < 700; i++)
        {
            double rx = vx - wx, ry = vy - wy;
            var air = Math.Sqrt(rx * rx + ry * ry + vz * vz);
            var ground = Math.Sqrt(vx * vx + vy * vy);
            var frac = Math.Min(1, ground / v0);
            var side = 2.6 * release * frac * frac + 1.4 * d.Turn * frac * frac * frac * (release >= 0 ? 1 : 0.2) - 4.2 * d.Fade * (1 - frac) * (1 - frac);
            double hx = ground > 0.01 ? vx / ground : 1, hy = ground > 0.01 ? vy / ground : 0;
            var lift = Math.Min(G * 0.92, d.Lift * (0.8 * ground * ground + 0.2 * (rx * rx + ry * ry)));
            vx += (-d.Drag * air * rx - hy * side) * step;
            vy += (-d.Drag * air * ry + hx * side) * step;
            vz += (-G + lift - d.Drag * air * vz * 1.5) * step;
            double nx = x + vx * step, ny = y + vy * step, nz = z + vz * step;
            t += step;
            if (nz > 0.1 && nz < BasketHeight + 0.05)
            {
                double sx = nx - x, sy = ny - y, l2 = sx * sx + sy * sy;
                var u = l2 > 0 ? Math.Clamp(((basket.X - x) * sx + (basket.Y - y) * sy) / l2, 0, 1) : 0;
                double ex = x + sx * u - basket.X, ey = y + sy * u - basket.Y;
                if (Math.Sqrt(ex * ex + ey * ey) < BasketRadius)
                {
                    var speed = Math.Sqrt(vx * vx + vy * vy);
                    if (random.NextDouble() < (speed < 13 ? 1 : speed < 20 ? 0.7 : 0.3)) return new Shot(basket.X, basket.Y, true, false, t);
                    var a = random.NextDouble() * Math.PI * 2;
                    return new Shot(basket.X + Math.Cos(a) * 0.5, basket.Y + Math.Sin(a) * 0.5, false, false, t);
                }
            }
            (x, y, z) = (nx, ny, nz);
            if (z > 0) continue;
            var skid = Math.Sqrt(vx * vx + vy * vy);
            var k = 0.1 + (release > 0 ? 0.08 : release < 0 ? -0.04 : 0);
            if (skid > 0) { x += vx * k; y += vy * k; }
            break;
        }
        return new Shot(x, y, false, false, t);
    }
}
