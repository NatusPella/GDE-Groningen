using Gde.Activities;
using Godot;

namespace Gde.Game.Activities;

/// <summary>The drawings of the vault and the arrow towards the runaway cow.</summary>
internal static class SportPictures
{
    private static readonly Color Grass = new(0.18f, 0.4f, 0.2f, 0.92f), Water = new(0.1f, 0.3f, 0.5f, 0.92f),
        Accent = new(1f, 0.78f, 0.15f), Red = new(0.85f, 0.2f, 0.15f);

    public static void Fierljep(Painter p, FierljepRun run)
    {
        p.Back(new Color(0.45f, 0.65f, 0.85f, 0.92f));
        p.Rect(0, 0.75, 0.25, 0.25, Grass);
        p.Rect(0.25, 0.8, 0.5, 0.2, Water);
        p.Rect(0.75, 0.75, 0.25, 0.25, Grass);
        var at = run.Phase switch { VaultPhase.Run => 0.12, VaultPhase.Grab => 0.24, VaultPhase.Climb => 0.45, _ => 0.8 };
        p.Line(0.45, 0.85, at, 0.45, new Color(0.45f, 0.3f, 0.15f), 6);
        p.Dot(at, 0.45, 10, Red);
        // the sweet spot is the middle
        p.Bar(0.3, 0.15, 0.4, run.Needle, Accent);
        p.Line(0.5, 0.13, 0.5, 0.21, Colors.White);
    }

    /// <summary>The mark of the strike moment running back to the sweet spot.</summary>
    public static void Strike(Painter p, Aim aim)
    {
        if (!aim.Striking) return;
        p.Bar(0.25, 0.04, 0.5, GolfStrike.Mark(aim.StrikeTime), Accent);
        p.Line(0.25 + 0.5 * GolfStrike.SweetSpot, 0.02, 0.25 + 0.5 * GolfStrike.SweetSpot, 0.1, Red, 3);
    }

    public static void Midget(Painter p, MidgetRun run, Aim aim)
    {
        p.Back(Grass);
        var lane = run.Current;
        double X(double x) => 0.5 + x / 4;
        double Y(double y) => 0.92 - y / (lane.Length + 1) * 0.84;
        p.Rect(X(-lane.Width / 2), Y(lane.Length + 0.6), lane.Width / 4, Y(0) - Y(lane.Length + 0.6), new Color(0.3f, 0.55f, 0.3f));
        foreach (var o in lane.Obstacles) p.Rect(X(o.XAt(run.Clock) - o.W / 2), Y(o.Y + o.D / 2), o.W / 4, Y(o.Y - o.D / 2) - Y(o.Y + o.D / 2), o.Mill ? Red : Colors.SaddleBrown);
        p.Dot(X(lane.CupX), Y(lane.Length), 8, Colors.Black);
        p.Dot(X(run.Lie.X), Y(run.Lie.Y), 6, Colors.White);
        p.Line(X(run.Lie.X), Y(run.Lie.Y), X(run.Lie.X + Math.Sin(aim.Yaw) * 2), Y(run.Lie.Y + Math.Cos(aim.Yaw) * 2), Accent);
        p.Bar(0.05, 0.95, 0.5, aim.Power, Accent);
    }

    public static void Range(Painter p, RangeRun run, Aim aim)
    {
        p.Back(Grass);
        double Y(double metres) => 0.9 - metres / 130 * 0.85;
        p.Dot(0.5, Y(run.Flag), 9, Red);
        p.Dot(0.5, Y(0), 6, Colors.White);
        p.Line(0.5, Y(0), 0.5 + Math.Sin(aim.Yaw) * 0.3, Y(0) - Math.Cos(aim.Yaw) * 0.3, Accent);
        p.Bar(0.05, 0.95, 0.5, aim.Power, Accent);
        Strike(p, aim);
    }

    public static void Drill(Painter p, Gde.Football.DrillRun run)
    {
        p.Back(Grass);
        if (run.Drill == Gde.Football.Attribute.Shot)
        {
            p.Line(0.15, 0.75, 0.15, 0.2, Colors.White, 5);
            p.Line(0.85, 0.75, 0.85, 0.2, Colors.White, 5);
            p.Line(0.15, 0.2, 0.85, 0.2, Colors.White, 5);
            if (run.Taken < run.Marks.Count) p.Dot(0.5 + run.Marks[run.Taken].X * 0.35, 0.75 - run.Marks[run.Taken].Z * 0.55, 22, Red);
            p.Dot(0.5 + run.AimX * 0.35, 0.75 - run.AimY * 0.55, 8, Accent);
            p.Bar(0.3, 0.88, 0.4, run.Charge, Accent);
            return;
        }
        // from above, the player near the bottom
        var back = run.Drill == Gde.Football.Attribute.Defend ? 4 : run.Z;
        var span = run.Drill == Gde.Football.Attribute.Defend ? 22.0 : 34.0;
        (double, double) At(double x, double z) => (0.5 + x / 32, 0.85 - (z - back) / span * 0.75);
        foreach (var m in run.Marks)
        {
            var (x, y) = At(m.X, m.Z);
            if (y is > 0 and < 1) p.Dot(x, y, 9, m.Hit ? Accent : m.Done ? Colors.Gray : Red);
        }
        var (px, py) = At(run.X, run.Z);
        p.Dot(px, py, 10, Colors.White);
        if (run.Drill == Gde.Football.Attribute.Defend)
        {
            var (ox, oy) = At(run.OtherX, run.OtherZ);
            p.Dot(ox, oy, 10, Red);
        }
        else if (run.Drill == Gde.Football.Attribute.Pass)
        {
            var (tx, ty) = At(run.X + Math.Sin(run.AimX) * run.Charge * 32, run.Z + Math.Cos(run.AimX) * run.Charge * 32);
            p.Line(px, py, tx, ty, Accent);
            p.Line(px, py, px + Math.Sin(run.AimX) * 0.08, py - Math.Cos(run.AimX) * 0.08, Colors.White);
        }
        else if (run.Drill == Gde.Football.Attribute.Stamina) p.Bar(0.3, 0.93, 0.4, run.Stamina, Accent);
    }

    public static void Arrow(Painter p, double dx, double dy)
    {
        var length = Math.Sqrt(dx * dx + dy * dy);
        if (length < 1) return;
        var (ux, uy) = (dx / length, dy / length);
        p.Line(0.5 - ux * 0.08, 0.1 + uy * 0.08, 0.5 + ux * 0.08, 0.1 - uy * 0.08, Accent, 8);
        p.Dot(0.5 + ux * 0.08, 0.1 - uy * 0.08, 9, Accent);
    }
}
