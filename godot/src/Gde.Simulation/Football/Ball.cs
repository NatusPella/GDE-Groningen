namespace Gde.Football;

/// <summary>Field sizes in metres; X across, Y along. Team 0 defends -Length/2 and attacks +Y.</summary>
public sealed record Pitch(int Size, double Width, double Length, double GoalWidth, double GoalHeight, double GoalDepth, double BoxWidth, double BoxDepth, double HalfSeconds)
{
    public static readonly Pitch Small = new(5, 26, 42, 4.4, 1.7, 1.3, 13, 6.5, 90);
    public static readonly Pitch Big = new(11, 56, 90, 7.32, 2.44, 2.1, 30, 13, 150);
}

public enum BallNews { None, Post, Goal, Side, End }

/// <summary>Rolling with grass friction, bouncing, posts, bar and net (game/js/voetbalbal.js).</summary>
public sealed class Ball
{
    public const double Radius = 0.11, PostRadius = 0.07;
    private const double Gravity = 9.8, MaxStep = 1.0 / 120;

    public double X, Y, Z, Vx, Vy, Vz;
    /// <summary>The team that scored while the ball rolls in the net, else -1.</summary>
    public int Net { get; private set; } = -1;
    public bool Dead { get; private set; }

    public double Speed => Math.Sqrt(Vx * Vx + Vy * Vy);

    public void Place(double x, double y, double z = 0)
    {
        (X, Y, Z, Vx, Vy, Vz, Net, Dead) = (x, y, z, 0, 0, 0, -1, false);
    }

    /// <summary>Advances the ball; returns the last thing worth telling.</summary>
    public BallNews Step(double dt, Pitch pitch)
    {
        var news = BallNews.None;
        var steps = Math.Max(1, (int)Math.Ceiling(dt / MaxStep));
        for (var i = 0; i < steps; i++)
        {
            var one = Small(dt / steps, pitch);
            if (one != BallNews.None) news = one;
        }
        return news;
    }

    private BallNews Small(double h, Pitch p)
    {
        var (ox, oy) = (X, Y);
        if (Z > 0 || Vz > 0)
        {
            Vz -= Gravity * h;
            Z += Vz * h;
            if (Z <= 0)
            {
                Z = 0;
                if (Vz < -0.9) { Vz = -Vz * 0.56; Vx *= 0.92; Vy *= 0.92; }
                else Vz = 0;
            }
        }
        var s = Speed;
        if (s > 0)
        {
            var now = Math.Max(0, s - (Z > 0.02 ? 0.14 * s : 0.9 + 0.35 * s) * h);
            Vx *= now / s;
            Vy *= now / s;
            if (now < 0.04) (Vx, Vy) = (0, 0);
        }
        X += Vx * h;
        Y += Vy * h;
        if (Net >= 0) { InNet(p); return BallNews.None; }

        var news = BallNews.None;
        var zc = Z + Radius;
        if (zc < p.GoalHeight + 0.05)
            for (var i = 0; i < 4; i++)
            {
                var px = (i & 1) == 0 ? -p.GoalWidth / 2 : p.GoalWidth / 2;
                var py = i < 2 ? -p.Length / 2 : p.Length / 2;
                var (dx, dy) = (X - px, Y - py);
                var d = Math.Sqrt(dx * dx + dy * dy);
                const double min = PostRadius + Radius;
                if (d >= min || d <= 1e-6) continue;
                var (nx, ny) = (dx / d, dy / d);
                var vn = Vx * nx + Vy * ny;
                if (vn < 0) { Vx -= 1.65 * vn * nx; Vy -= 1.65 * vn * ny; news = BallNews.Post; }
                (X, Y) = (px + nx * min, py + ny * min);
            }
        for (var side = -1; side <= 1; side += 2)
        {
            var line = side * p.Length / 2;
            if ((oy - line) * (Y - line) > 0 || Math.Abs(X) >= p.GoalWidth / 2 || (Y - oy) * line <= 0) continue;
            if (Math.Abs(zc - p.GoalHeight) < Radius + 0.04)
            {
                var above = zc >= p.GoalHeight;
                Y = oy;
                Vy = -Vy * 0.55;
                Vz = (above ? 1 : -1) * (Math.Abs(Vz) * 0.4 + 1.3);
                Z = above ? Math.Max(Z, p.GoalHeight - Radius + 0.05) : Math.Min(Z, p.GoalHeight - Radius - 0.06);
                return BallNews.Post;
            }
            if (zc < p.GoalHeight)
            {
                Net = line > 0 ? 0 : 1;
                return BallNews.Goal;
            }
        }
        if (!Dead)
        {
            if (Math.Abs(X) > p.Width / 2) { Dead = true; return BallNews.Side; }
            if (Math.Abs(Y) > p.Length / 2 + 0.02) { Dead = true; return BallNews.End; }
        }
        return news;
    }

    private void InNet(Pitch p)
    {
        var deep = p.Length / 2 + p.GoalDepth - Radius;
        var edge = p.GoalWidth / 2 - Radius;
        if (Math.Abs(X) > edge) { X = Math.Sign(X) * edge; Vx *= -0.2; }
        if (Math.Abs(Y) > deep) { Y = Math.Sign(Y) * deep; Vy *= -0.12; }
        var top = p.GoalHeight - 2 * Radius;
        if (Z > top) { Z = top; Vz = -Math.Abs(Vz) * 0.2; }
    }
}
