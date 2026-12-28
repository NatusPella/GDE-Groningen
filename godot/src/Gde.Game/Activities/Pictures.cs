using Gde.Activities;
using Godot;

namespace Gde.Game.Activities;

/// <summary>The simple 2D view of every game.</summary>
internal static class Pictures
{
    private static readonly Color Grass = new(0.18f, 0.35f, 0.18f, 0.88f), Water = new(0.1f, 0.3f, 0.5f, 0.88f),
        Dark = new(0.06f, 0.08f, 0.12f, 0.85f), Accent = new(1f, 0.78f, 0.15f), Sand = new(0.8f, 0.72f, 0.45f),
        Red = new(0.85f, 0.2f, 0.15f), Green = new(0.3f, 0.8f, 0.35f);

    public static void Carbid(Painter p, CarbidRun run, Aim aim)
    {
        // top view: forward is up, 100 m high
        static (double X, double Y) At(double u, double v) => (0.5 + v / 40, 0.95 - u / 110);
        p.Back(Grass);
        foreach (var t in run.Targets)
        {
            var (x, y) = At(t.U, t.V);
            p.Dot(x, y, t.Kind == "doll" ? 11 : 8, t.Hit ? new Color(0.3f, 0.3f, 0.3f) : t.Kind == "bale" ? Sand : t.Kind == "drum" ? Red : Accent);
        }
        var (ax, ay) = At(Math.Cos(aim.Yaw) * 30, Math.Sin(aim.Yaw) * 30);
        p.Line(0.5, 0.95, ax, ay, Colors.White);
        if (run.Landing(aim.Yaw, aim.Lift) is { } landing)
        {
            var (rx, ry) = At(landing.U, landing.V);
            p.Dot(rx, ry, 10, new Color(1, 1, 1, 0.45f));
        }
        var (lu, lv, lz) = run.Lid;
        if (lz > 0.05 || lu > 1)
        {
            var (x, y) = At(lu, lv);
            p.Dot(x, y, 5 + (float)Math.Max(0, lz) * 0.4f, Colors.White);
        }
        p.Bar(0.04, 0.82, 0.3, run.Water, Water with { A = 1 });
        p.Bar(0.04, 0.88, 0.3, run.Gas, Accent);
        p.Bar(0.04, 0.94, 0.3, (aim.Lift - 0.26) / 0.54, Colors.White);
    }

    public static void Golf(Painter p, GolfRun run, CourseHole hole, Aim aim)
    {
        var lie = run.Strokes == 0 ? hole.Tee : run.Lie;
        var cx = (hole.Tee.X + hole.Target.X) / 2;
        var cy = (hole.Tee.Y + hole.Target.Y) / 2;
        var span = 30 + Math.Max(Math.Max(Math.Abs(hole.Target.X - cx), Math.Abs(hole.Target.Y - cy)),
            Math.Max(Math.Abs(lie.X - cx), Math.Abs(lie.Y - cy))) * 2;
        var size = p.Size;
        var side = Math.Min(size.X, size.Y);
        // north up, the same scale both ways
        (double, double) At(double x, double y) => (0.5 + (x - cx) / span * side / size.X, 0.5 + (y - cy) / span * side / size.Y);
        p.Back(Grass);
        foreach (var c in hole.Bunkers) { var (x, y) = At(c.X, c.Y); p.Dot(x, y, (float)(c.R / span * side), Sand); }
        foreach (var c in hole.Water) { var (x, y) = At(c.X, c.Y); p.Dot(x, y, (float)(c.R / span * side), Water); }
        var (tx, ty) = At(hole.Target.X, hole.Target.Y);
        p.Dot(tx, ty, 9, Red);
        var (lx, ly) = At(lie.X, lie.Y);
        p.Dot(lx, ly, 6, Colors.White);
        var (ex, ey) = At(lie.X + Math.Cos(aim.Yaw) * span * 0.2, lie.Y + Math.Sin(aim.Yaw) * span * 0.2);
        p.Line(lx, ly, ex, ey, Accent);
        p.Bar(0.05, 0.93, 0.5, aim.Power, Accent);
        SportPictures.Strike(p, aim);
        if (run is DiscGolfRun) p.Bar(0.65, 0.93, 0.3, (aim.Release + 1) / 2, Colors.White);
    }

    public static void Closest(Painter p, DiscHole hole, Aim aim)
    {
        p.Back(Grass);
        var yaw = Math.Atan2(hole.Basket.Y - hole.Tee.Y, hole.Basket.X - hole.Tee.X);
        var off = aim.Yaw - yaw;
        p.Dot(0.5, 0.2, 9, Red);
        p.Line(0.5, 0.82, 0.5 + Math.Sin(off) * 0.5, 0.82 - Math.Cos(off) * 0.5, Accent);
        p.Dot(0.5, 0.82, 6, Colors.White);
        p.Bar(0.05, 0.93, 0.5, aim.Power, Accent);
        p.Bar(0.65, 0.93, 0.3, (aim.Release + 1) / 2, Colors.White);
    }

    public static void Penalty(Painter p, Aim aim)
    {
        // posts at -1 and 1, the bar at height 1
        static (double X, double Y) At(double u, double v) => (0.5 + u * 0.3, 0.75 - v * 0.45);
        p.Back(Grass);
        foreach (var (a, b) in new[] { (At(-1, 0), At(-1, 1)), (At(1, 0), At(1, 1)), (At(-1, 1), At(1, 1)) })
            p.Line(a.X, a.Y, b.X, b.Y, Colors.White, 6);
        var (x, y) = At(aim.Across, aim.Height);
        p.Dot(x, y, 10, Accent);
        p.Dot(0.5, 0.88, 9, Colors.White);
        p.Bar(0.2, 0.93, 0.6, aim.Power, aim.Power is > 0.68 and < 0.88 ? Green : Accent);
    }

    public static void Sjoel(Painter p, SjoelRun run, Aim aim)
    {
        static double At(double u) => 0.5 + u * 0.4;
        p.Back(Dark);
        for (var i = 0; i < SjoelRun.Gates.Length; i++)
        {
            var (at, value) = SjoelRun.Gates[i];
            foreach (var side in new[] { -SjoelRun.Width, SjoelRun.Width })
                p.Line(At(at + side), 0.12, At(at + side), 0.3, Accent, 4);
            p.Text(At(at), 0.07, value.ToString());
            p.Text(At(at), 0.37, run.In(i).ToString());
        }
        p.Line(At(aim.Across), 0.82, At(aim.Across), 0.55, Colors.White, 2);
        p.Dot(At(aim.Across), 0.84, 11, Colors.White);
        p.Bar(0.2, 0.93, 0.6, aim.Power, aim.Power is >= SjoelRun.MinPower and <= SjoelRun.MaxPower ? Green : Accent);
    }

    public static void Carillon(Painter p, CarillonRun run)
    {
        p.Back(Dark);
        const double line = 0.85, ahead = 2.5;
        p.Line(0, line, 1, line, Accent);
        for (var bell = 0; bell < 8; bell++) p.Text((bell + 0.45) / 8, 0.96, (bell + 1).ToString());
        foreach (var note in run.Notes)
        {
            var wait = note.At - run.Time;
            if (note.Played || wait > ahead || wait < -0.3) continue;
            p.Dot((note.Bell + 0.5) / 8, line - wait / ahead * line, 14, Colors.White);
        }
    }

    public static void Fishing(Painter p, CueState state, ActivitiesView view)
    {
        p.Back(Water);
        var bite = state.Line == Line.Bite;
        if (state.Line != Line.Idle)
        {
            p.Line(0.1, 0.05, 0.6, bite ? 0.68 : 0.6, Colors.White, 1);
            p.Dot(0.6, bite ? 0.68 : 0.6, 12, bite ? Red : Accent);
        }
        p.Text(0.05, 0.93, view.Label("fishing." + (int)state.Line), 24);
    }

    public static void Pancake(Painter p, PancakeRun run, CueState state, ActivitiesView view)
    {
        p.Back(Dark);
        for (var i = 0; i < PancakeRun.Pans; i++)
        {
            var x = 0.18 + i * 0.32;
            p.Dot(x, 0.7, 42, new Color(0.2f, 0.2f, 0.22f));
            if (state.Pans[i] != Pan.Empty)
                p.Dot(x, 0.7, 34, state.Pans[i] == Pan.Burnt ? Colors.Black : run.IsGolden(i) ? Accent : Sand);
            p.Text(x - 0.02, 0.94, (i + 1).ToString());
        }
        for (var i = 0; i < run.Guests.Count; i++)
        {
            var guest = run.Guests[i];
            var y = 0.08 + i * 0.09;
            p.Text(0.05, y, view.Label("topping." + guest.Topping));
            p.Bar(0.5, y - 0.03, 0.45, guest.Patience / 24, guest.Patience > 12 ? Green : Red);
        }
        p.Text(0.05, 0.55, string.Format(view.Label("plate"), state.Plate));
    }

    public static void Climb(Painter p, ClimbRun run)
    {
        p.Back(Dark);
        var bottom = Math.Max(0, run.Body - 1);
        (double, double) At(double x, double h) => (0.5 + x * 0.25, 0.92 - (h - bottom) / 4.5);
        foreach (var hold in run.Holds)
        {
            var (x, y) = At(hold.X, hold.H);
            if (y is > 0 and < 1) p.Dot(x, y, hold.Big ? 11 : 6, hold.Big ? Accent : Sand);
        }
        var (bx, by) = At(0, run.Body);
        p.Dot(bx, by, 14, Colors.White);
        p.Bar(0.03, 0.95, 0.4, run.Arms, run.Arms > 0.3 ? Green : Red);
    }

    public static void Swim(Painter p, SwimRun run)
    {
        p.Back(Water);
        p.Line(0.05, 0.3, 0.05, 0.7, Colors.White, 8);
        p.Line(0.95, 0.3, 0.95, 0.7, Colors.White, 8);
        p.Dot(0.05 + run.Position / 25 * 0.9, 0.5, 12, Accent);
        p.Rect(0.42 * 0.9 + 0.05, 0.82, 0.2 * 0.9, 0.04, Green);
        p.Dot(0.05 + run.DiveMarker * 0.9, 0.84, 8, Colors.White);
    }

    public static void Ski(Painter p, SkiRun run)
    {
        p.Back(Water);
        double X(double lane) => 0.5 + lane / 56;
        p.Line(X(-26), 0, X(-26), 1, Colors.White);
        p.Line(X(26), 0, X(26), 1, Colors.White);
        // buoys as SkiRun judges them: every 60 m from 50 m, left and right in turn
        for (var gate = 0; gate < 7; gate++)
        {
            var y = 0.8 - (50 + gate * 60 - run.Distance) / 80;
            if (y is > 0 and < 1) p.Dot(X(gate % 2 == 0 ? 14 : -14), y, 8, Red);
        }
        p.Dot(X(run.Lane), 0.8, 9 + (float)run.Height * 5, Accent);
    }

    public static void Arrow(Painter p, double dx, double dy)
    {
        // north up, towards the next point
        var length = Math.Max(1e-3, Math.Sqrt(dx * dx + dy * dy));
        var size = p.Size;
        var reach = 60.0;
        double ex = 0.5 + dx / length * reach / size.X, ey = 0.12 + dy / length * reach / size.Y;
        p.Line(0.5, 0.12, ex, ey, Accent, 6);
        p.Dot(ex, ey, 10, Accent);
    }
}
