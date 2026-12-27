namespace Gde.Vehicles;

/// <summary>Vehicles are capsules along their heading; impact thresholds from game/js/impactbalance.js.</summary>
internal static class Collision
{
    public static double VehicleDamage(double closing, double massFactor) =>
        closing > 5 ? Math.Clamp((closing - 5) * 2 * massFactor, 0, 16) : 0;

    public static double WallDamage(double closing) => closing > 9 ? Math.Clamp((closing - 9) * 1.5, 0, 12) : 0;

    private static void Spine(Vehicle v, out double ax, out double ay, out double bx, out double by)
    {
        var half = Math.Max(0, v.Spec.Length / 2 - v.Spec.Radius);
        double c = Math.Cos(v.Heading) * half, s = Math.Sin(v.Heading) * half;
        (ax, ay, bx, by) = (v.X - c, v.Y - s, v.X + c, v.Y + s);
    }

    /// <summary>Penetration of the vehicle into the obstacle; the normal points out of the obstacle.</summary>
    public static bool Against(Vehicle v, in Obstacle o, double fromX, double fromY, out double nx, out double ny, out double depth, out double px, out double py)
    {
        // walls meet the box of the body, not the capsule: its round ends let a building corner sink into the car
        if (o.Ax != o.Bx || o.Ay != o.By) return Box(v, o, fromX, fromY, out nx, out ny, out depth, out px, out py);
        Spine(v, out var ax, out var ay, out var bx, out var by);
        var distance = Closest(ax, ay, bx, by, o.Ax, o.Ay, o.Bx, o.By, out px, out py, out var qx, out var qy);
        var reach = v.Spec.Radius + o.Radius;
        nx = ny = depth = 0;
        if (distance >= reach) return false;
        if (distance > 1e-6)
        {
            (nx, ny) = ((px - qx) / distance, (py - qy) / distance);
            depth = reach - distance;
        }
        else
        {
            // the spine crosses the obstacle: go back to the side the vehicle came from
            double ex = o.Bx - o.Ax, ey = o.By - o.Ay;
            var length = Math.Sqrt(ex * ex + ey * ey);
            (nx, ny) = length > 1e-9 ? (-ey / length, ex / length) : (-Math.Cos(v.Heading), -Math.Sin(v.Heading));
            if ((fromX - qx) * nx + (fromY - qy) * ny < 0) (nx, ny) = (-nx, -ny);
            var deepest = Math.Min((ax - qx) * nx + (ay - qy) * ny, (bx - qx) * nx + (by - qy) * ny);
            depth = reach - Math.Min(0, deepest);
        }
        return true;
    }

    /// <summary>How much shallower a push along the body has to be before it wins from the wall's normal; less would let a
    /// car snag on the joint between two walls of one facade.</summary>
    private const double JointBias = 0.15;

    // separating axes of the body (length and width) and the wall: the axis with the least overlap is the way out
    private static bool Box(Vehicle v, in Obstacle o, double fromX, double fromY, out double nx, out double ny, out double depth, out double px, out double py)
    {
        double fx = Math.Cos(v.Heading), fy = Math.Sin(v.Heading), halfLength = v.Spec.Length / 2, halfWidth = v.Spec.Radius;
        double ex = o.Bx - o.Ax, ey = o.By - o.Ay, length = Math.Sqrt(ex * ex + ey * ey);
        double mx = -ey / length, my = ex / length;
        nx = ny = depth = px = py = 0;

        // the wall's normal, pointing to the side the vehicle came from
        if ((fromX - o.Ax) * mx + (fromY - o.Ay) * my < 0) (mx, my) = (-mx, -my);
        var reach = halfLength * Math.Abs(mx * fx + my * fy) + halfWidth * Math.Abs(my * fx - mx * fy) + o.Radius;
        var side = (v.X - o.Ax) * mx + (v.Y - o.Ay) * my;
        var across = reach - side;
        if (across <= 0 || side <= -reach) return false;

        // the ends of the wall in the frame of the vehicle
        double a = (o.Ax - v.X) * fx + (o.Ay - v.Y) * fy, b = (o.Bx - v.X) * fx + (o.By - v.Y) * fy;
        double c = (o.Ay - v.Y) * fx - (o.Ax - v.X) * fy, d = (o.By - v.Y) * fx - (o.Bx - v.X) * fy;
        double along = halfLength + o.Radius - (a + b > 0 ? Math.Min(a, b) : -Math.Max(a, b));
        double sideways = halfWidth + o.Radius - (c + d > 0 ? Math.Min(c, d) : -Math.Max(c, d));
        if (along <= 0 || sideways <= 0) return false;

        (nx, ny, depth) = (mx, my, across);
        if (along + JointBias < depth) { var s = a + b > 0 ? -1 : 1; (nx, ny, depth) = (fx * s, fy * s, along); }
        if (sideways + JointBias < depth) { var s = c + d > 0 ? -1 : 1; (nx, ny, depth) = (-fy * s, fx * s, sideways); }

        // the point of contact, for the spin: the wall point nearest to the deepest corner
        double forward = -(nx * fx + ny * fy), right = -(ny * fx - nx * fy);
        var cornerAlong = Math.Abs(forward) < 1e-3 ? 0 : Math.CopySign(halfLength, forward);
        var cornerSide = Math.Abs(right) < 1e-3 ? 0 : Math.CopySign(halfWidth, right);
        px = v.X + fx * cornerAlong - fy * cornerSide;
        py = v.Y + fy * cornerAlong + fx * cornerSide;
        var t = Math.Clamp(((px - o.Ax) * ex + (py - o.Ay) * ey) / (length * length), 0, 1);
        if (t is 0 or 1) (px, py) = (o.Ax + ex * t, o.Ay + ey * t);
        return true;
    }

    public static bool Between(Vehicle a, Vehicle b, out double nx, out double ny, out double depth)
    {
        Spine(a, out var ax, out var ay, out var bx, out var by);
        Spine(b, out var cx, out var cy, out var dx, out var dy);
        var distance = Closest(ax, ay, bx, by, cx, cy, dx, dy, out var px, out var py, out var qx, out var qy);
        var reach = a.Spec.Radius + b.Spec.Radius;
        nx = ny = depth = 0;
        if (distance >= reach) return false;
        depth = reach - distance;
        if (distance > 1e-6) (nx, ny) = ((px - qx) / distance, (py - qy) / distance);
        else
        {
            double ox = a.X - b.X, oy = a.Y - b.Y, length = Math.Sqrt(ox * ox + oy * oy);
            (nx, ny) = length > 1e-9 ? (ox / length, oy / length) : (1, 0);
        }
        return true;
    }

    private static double Closest(double ax, double ay, double bx, double by, double cx, double cy, double dx, double dy,
        out double px, out double py, out double qx, out double qy)
    {
        // crossing segments touch at distance 0
        double rx = bx - ax, ry = by - ay, sx = dx - cx, sy = dy - cy, denominator = rx * sy - ry * sx;
        if (Math.Abs(denominator) > 1e-12)
        {
            var t = ((cx - ax) * sy - (cy - ay) * sx) / denominator;
            var u = ((cx - ax) * ry - (cy - ay) * rx) / denominator;
            if (t is >= 0 and <= 1 && u is >= 0 and <= 1)
            {
                px = qx = ax + rx * t;
                py = qy = ay + ry * t;
                return 0;
            }
        }
        var best = double.MaxValue;
        px = py = qx = qy = 0;
        Try(ax, ay, cx, cy, dx, dy, false, ref best, ref px, ref py, ref qx, ref qy);
        Try(bx, by, cx, cy, dx, dy, false, ref best, ref px, ref py, ref qx, ref qy);
        Try(cx, cy, ax, ay, bx, by, true, ref best, ref px, ref py, ref qx, ref qy);
        Try(dx, dy, ax, ay, bx, by, true, ref best, ref px, ref py, ref qx, ref qy);
        return Math.Sqrt(best);
    }

    private static void Try(double x, double y, double ax, double ay, double bx, double by, bool swapped,
        ref double best, ref double px, ref double py, ref double qx, ref double qy)
    {
        double ex = bx - ax, ey = by - ay, l2 = ex * ex + ey * ey;
        var t = l2 > 1e-12 ? Math.Clamp(((x - ax) * ex + (y - ay) * ey) / l2, 0, 1) : 0;
        double hx = ax + ex * t, hy = ay + ey * t, d = (x - hx) * (x - hx) + (y - hy) * (y - hy);
        if (d >= best) return;
        best = d;
        if (swapped) (px, py, qx, qy) = (hx, hy, x, y);
        else (px, py, qx, qy) = (x, y, hx, hy);
    }

    public static (double X, double Y) Velocity(Vehicle v) => v.Spec.Family == VehicleFamily.Helicopter
        ? (v.DriftX, v.DriftY)
        : (Math.Cos(v.Heading) * v.Speed + v.DriftX, Math.Sin(v.Heading) * v.Speed + v.DriftY);

    public static void SetVelocity(Vehicle v, double vx, double vy)
    {
        if (v.Spec.Family == VehicleFamily.Helicopter) { (v.DriftX, v.DriftY) = (vx, vy); return; }
        double fx = Math.Cos(v.Heading), fy = Math.Sin(v.Heading);
        v.Speed = vx * fx + vy * fy;
        var lateral = -vx * fy + vy * fx;
        v.DriftX = Math.Clamp(-fy * lateral, -Physics.MaxDrift, Physics.MaxDrift);
        v.DriftY = Math.Clamp(fx * lateral, -Physics.MaxDrift, Physics.MaxDrift);
    }

    /// <summary>An off-centre push makes the vehicle spin.</summary>
    public static void Twist(Vehicle v, double px, double py, double ix, double iy)
    {
        var inertia = (v.Spec.Length * v.Spec.Length + v.Spec.Width * v.Spec.Width) / 12;
        v.Spin = Math.Clamp(v.Spin + ((px - v.X) * iy - (py - v.Y) * ix) / inertia, -Physics.MaxSpin, Physics.MaxSpin);
    }
}
