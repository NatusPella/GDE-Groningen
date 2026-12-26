using Gde.Activities;
using Gde.Football;
using Godot;

namespace Gde.Game.Activities;

/// <summary>Top views of the sports: pitch, court, skate park, bumper floor, sailing chart and vault.</summary>
internal static class SportPictures
{
    private static readonly Color Grass = new(0.18f, 0.4f, 0.2f, 0.92f), Court = new(0.1f, 0.3f, 0.55f, 0.92f), Water = new(0.1f, 0.3f, 0.5f, 0.92f),
        Floor = new(0.16f, 0.17f, 0.22f, 0.92f), Concrete = new(0.45f, 0.45f, 0.48f, 0.92f), Accent = new(1f, 0.78f, 0.15f),
        Red = new(0.85f, 0.2f, 0.15f), Blue = new(0.2f, 0.45f, 0.9f), Line = new(1, 1, 1, 0.7f);

    // a field of this size in metres, centred on the board; forward is up
    private static (double X, double Y) At(Painter p, double u, double v, double width, double length)
    {
        var scale = Math.Min(p.Size.X * 0.92 / width, p.Size.Y * 0.92 / length);
        return (0.5 + u * scale / p.Size.X, 0.5 - v * scale / p.Size.Y);
    }

    private static void Frame(Painter p, double width, double length, Color colour)
    {
        var (l, t) = At(p, -width / 2, length / 2, width, length);
        var (r, b) = At(p, width / 2, -length / 2, width, length);
        p.Rect(l, t, r - l, b - t, colour);
        p.Line(l, t, r, t, Line);
        p.Line(l, b, r, b, Line);
        p.Line(l, t, l, b, Line);
        p.Line(r, t, r, b, Line);
    }

    public static void Football(Painter p, FootballRun run)
    {
        var match = run.Match;
        var (w, l) = (match.Pitch.Width, match.Pitch.Length + 6);
        p.Back(new Color(0.08f, 0.16f, 0.1f, 0.92f));
        Frame(p, match.Pitch.Width, match.Pitch.Length, Grass);
        var (ml, my) = At(p, -match.Pitch.Width / 2, 0, w, l);
        var (mr, _) = At(p, match.Pitch.Width / 2, 0, w, l);
        p.Line(ml, my, mr, my, Line);
        foreach (var end in (ReadOnlySpan<int>)[1, -1])
        {
            var (gl, gy) = At(p, -match.Pitch.GoalWidth / 2, end * match.Pitch.Length / 2, w, l);
            var (gr, _) = At(p, match.Pitch.GoalWidth / 2, end * match.Pitch.Length / 2, w, l);
            p.Line(gl, gy, gr, gy, Accent, 7);
        }
        foreach (var player in match.Players)
        {
            if (player.SentOff) continue;
            var (x, y) = At(p, player.X, player.Y, w, l);
            var mine = ReferenceEquals(player.Human, run);
            if (mine) p.Dot(x, y, 10, Accent);
            p.Dot(x, y, 7, player.Team == 0 ? Blue : Red);
        }
        var (bx, by) = At(p, match.Ball.X, match.Ball.Y, w, l);
        p.Dot(bx, by, 4 + (float)match.Ball.Z, Colors.White);
    }

    public static void Padel(Painter p, PadelArena arena, ArenaRun run)
    {
        const double w = PadelArena.Width, l = PadelArena.Length;
        // every team sees its own half at the bottom
        var turn = arena.Players[Math.Min(run.Seat, 3)].Team == 0 ? 1 : -1;
        p.Back(new Color(0.05f, 0.08f, 0.14f, 0.92f));
        Frame(p, w, l, Court);
        foreach (var v in (ReadOnlySpan<double>)[0, PadelArena.ServiceLine, -PadelArena.ServiceLine])
        {
            var (a, y) = At(p, -w / 2, v, w, l);
            var (b, _) = At(p, w / 2, v, w, l);
            p.Line(a, y, b, y, v == 0 ? Colors.White : Line, v == 0 ? 6 : 2);
        }
        for (var i = 0; i < 4; i++)
        {
            var player = arena.Players[i];
            var (x, y) = At(p, player.U * turn, player.V * turn, w, l);
            if (ReferenceEquals(player.Human, run)) p.Dot(x, y, 14, Accent);
            p.Dot(x, y, 10, player.Team == 0 ? Blue : Red);
        }
        var (bx, by) = At(p, arena.Ball.U * turn, arena.Ball.V * turn, w, l);
        p.Dot(bx, by, 5 + (float)arena.Ball.Z * 1.5f, Colors.White);
    }

    private static void Park(Painter p)
    {
        const double w = 2 * SkateRun.HalfLength, l = 2 * SkateRun.HalfWidth;
        p.Back(new Color(0.1f, 0.1f, 0.12f, 0.92f));
        Frame(p, w, l, Concrete);
        foreach (var f in SkateRun.Features)
        {
            var (x0, y0) = At(p, Math.Min(f.U0, f.U1), Math.Max(f.V0, f.V1), w, l);
            var (x1, y1) = At(p, Math.Max(f.U0, f.U1), Math.Min(f.V0, f.V1), w, l);
            if (f.Type == "rail") p.Line(x0, y0, x1, y1, Accent, 4);
            else p.Rect(x0, y0, x1 - x0, y1 - y0, f.Type == "box" ? new Color(0.3f, 0.3f, 0.34f) : new Color(0.62f, 0.55f, 0.4f));
        }
    }

    private static void Rider(Painter p, double u, double v, double z, double heading, double width, double length)
    {
        var (x, y) = At(p, u, v, width, length);
        var (nx, ny) = At(p, u + Math.Cos(heading) * 2.2, v + Math.Sin(heading) * 2.2, width, length);
        p.Line(x, y, nx, ny, Colors.White, 4);
        p.Dot(x, y, 8 + (float)Math.Max(0, z) * 4, Red);
    }

    public static void Skate(Painter p, SkateRun run)
    {
        Park(p);
        var b = run.Board;
        Rider(p, b.U, b.V, b.Z, b.Heading + b.Spin, 2 * SkateRun.HalfLength, 2 * SkateRun.HalfWidth);
        if (b.Grinding) p.Bar(0.3, 0.9, 0.4, 0.5 + b.Balance / 2, Math.Abs(b.Balance) > 0.7 ? Red : Accent);
    }

    public static void SkateBike(Painter p, SkateBikeRun run)
    {
        Park(p);
        Rider(p, run.U, run.V, run.Height, run.Heading, 2 * SkateRun.HalfLength, 2 * SkateRun.HalfWidth);
    }

    public static void Bumper(Painter p, BumperArena arena, ArenaRun run)
    {
        const double w = 2 * BumperArena.HalfU, l = 2 * BumperArena.HalfV;
        p.Back(new Color(0.3f, 0.08f, 0.2f, 0.92f));
        Frame(p, w, l, Floor);
        var radius = (float)(BumperArena.Radius * Math.Min(p.Size.X * 0.92 / w, p.Size.Y * 0.92 / l));
        for (var i = 0; i < arena.Cars.Length; i++)
        {
            var car = arena.Cars[i];
            var (x, y) = At(p, car.U, car.V, w, l);
            p.Dot(x, y, radius, i == run.Seat ? Accent : car.Driver is not null ? Blue : Red);
            var (nx, ny) = At(p, car.U + Math.Cos(car.Heading) * 1.4, car.V + Math.Sin(car.Heading) * 1.4, w, l);
            p.Line(x, y, nx, ny, Colors.White, 3);
        }
    }

    public static void Regatta(Painter p, RegattaArena arena, ArenaRun run)
    {
        p.Back(Water);
        if (arena.Buoys.Length == 0) return;
        double cx = arena.Buoys.Average(b => b.X), cy = arena.Buoys.Average(b => b.Y);
        var half = 40 + arena.Buoys.Max(b => Math.Max(Math.Abs(b.X - cx), Math.Abs(b.Y - cy)));
        (double X, double Y) On(double x, double y) => At(p, Math.Clamp(x - cx, -half, half), Math.Clamp(y - cy, -half, half), 2 * half, 2 * half);
        var next = 0;
        foreach (var boat in arena.Boats)
            if (boat.Skipper == run) next = boat.Next;
        for (var i = 0; i < arena.Buoys.Length; i++)
        {
            var (x, y) = On(arena.Buoys[i].X, arena.Buoys[i].Y);
            p.Dot(x, y, i == next ? 11 : 7, i == next ? Accent : Red);
        }
        foreach (var boat in arena.Boats)
        {
            var (x, y) = On(boat.X, boat.Y);
            var (nx, ny) = On(boat.X + Math.Cos(boat.Heading) * 14, boat.Y + Math.Sin(boat.Heading) * 14);
            p.Line(x, y, nx, ny, Colors.White, 4);
            p.Dot(x, y, 7, boat.Skipper == run ? Accent : Colors.White);
        }
        // where the wind comes from
        var from = arena.Wind.From;
        p.Line(0.1 + Math.Cos(from) * 0.06, 0.12 - Math.Sin(from) * 0.06, 0.1, 0.12, Colors.White, 3);
        p.Dot(0.1, 0.12, 5, Colors.White);
    }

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

    public static void Arrow(Painter p, double dx, double dy)
    {
        var length = Math.Sqrt(dx * dx + dy * dy);
        if (length < 1) return;
        var (ux, uy) = (dx / length, dy / length);
        p.Line(0.5 - ux * 0.08, 0.1 + uy * 0.08, 0.5 + ux * 0.08, 0.1 - uy * 0.08, Accent, 8);
        p.Dot(0.5 + ux * 0.08, 0.1 - uy * 0.08, 9, Accent);
    }
}
