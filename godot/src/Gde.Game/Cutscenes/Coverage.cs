namespace Gde.Cutscenes;

/// <summary>
/// What a camera operator adds to the exported staging (#1659, #955): an establishing shot, reaction and insert shots in
/// a breath between two lines, less over-the-shoulder, cuts that do not all fall on a line, a small step of blocking and
/// a few figures in the background. A pure function of the film, so every player sees the same. The opening is directed
/// by hand and stays as it is.
/// </summary>
public static class Coverage
{
    /// <summary>The silence after a line in which the listener is shown.</summary>
    public const double Pause = 1.3;

    /// <summary>No shot is made shorter than this.</summary>
    public const double ShortestShot = 1.2;

    /// <summary>The most of the shots that may look over a shoulder.</summary>
    public const double MostOverTheShoulder = 0.5;

    public const string Passer = "passant";

    private const double Eaves = 14, LineGap = 0.1, LateCut = 0.5, AtLineStart = 0.35;

    public static CutsceneDef Direct(CutsceneDef film)
    {
        if (film.Id.StartsWith("opening-", StringComparison.Ordinal) || film.Travels || film.Actors.Length < 2 || film.Shots.Length == 0
            || film.Shots.Any(s => s.Shot == "black")) return film;
        film = Step(film);
        film = Breathe(film);
        film = Vary(film);
        film = LateCuts(film);
        film = Establish(film);
        return Background(film);
    }

    /// <summary>
    /// What the direction added but this place has no room for: passers-by who would walk through a house are left out,
    /// and a shot whose camera would stand in one gives way to the shot of the staging.
    /// </summary>
    public static CutsceneDef ClearOf(CutsceneDef film, CutsceneSpot spot, Func<double, double, bool> inside)
    {
        var (sin, cos) = Math.SinCos(spot.Facing);
        bool Inside(Point p) => inside(spot.X + p.F * cos - p.S * sin, spot.Y + p.F * sin + p.S * cos);
        var staged = new Choreography(film);
        var blocked = new HashSet<string>();
        for (var i = 0; i < film.Actors.Length; i++)
        {
            if (!IsPasser(film.Actors[i])) continue;
            for (var t = 0.0; t <= film.Duration; t += 0.25)
            {
                if (!Inside(staged.Actor(i, t).At)) continue;
                blocked.Add(film.Actors[i].Id);
                break;
            }
        }
        if (blocked.Count > 0)
            film = film with
            {
                Actors = [.. film.Actors.Where(a => !blocked.Contains(a.Id))],
                Cues = [.. film.Cues.Where(c => c.Actor is null || !blocked.Contains(c.Actor))],
            };
        if (film.Shots.All(s => s.Instead is null)) return film;
        staged = new Choreography(film);
        var shots = film.Shots.ToArray();
        for (var i = 0; i < shots.Length; i++)
        {
            if (shots[i].Instead is not { } plain) continue;
            var end = i + 1 < shots.Length ? shots[i + 1].T : film.Duration;
            for (var t = shots[i].T; t < end; t += 0.25)
            {
                var camera = staged.Camera(t).At;
                if (camera.H >= Eaves || !Inside(camera)) continue;
                shots[i] = plain with { T = shots[i].T };
                break;
            }
        }
        return film with { Shots = shots };
    }

    private static bool IsPasser(ActorDef a) => a.Id.StartsWith(Passer, StringComparison.Ordinal);

    private static Ref Named(string name) => new(null, name, null);

    private static int Index(CutsceneDef film, string? actor) => actor is null ? -1 : Array.FindIndex(film.Actors, a => a.Id == actor);

    // one who speaks steps towards the other, in a film in the street where nobody walks
    private static CutsceneDef Step(CutsceneDef film)
    {
        if (film.Set is not null || film.Lines.Length < 4 || film.Cues.Any(c => c.Walk is not null || c.Carry is not null || c.Sit is > 0))
            return film;
        var staged = new Choreography(film);
        foreach (var line in film.Lines.Skip(1).OrderByDescending(l => l.Dur))
        {
            var me = Index(film, line.Actor);
            var other = Index(film, film.Lines.FirstOrDefault(l => l.Actor is not null && l.Actor != line.Actor)?.Actor);
            if (me < 0 || other < 0 || film.Actors[me].Sit > 0 || film.Actors[other].Sit > 0 || film.Actors[me].Anim == "ride") continue;
            var (a, b) = (staged.Actor(me, line.At), staged.Actor(other, line.At));
            if (!a.Visible || !b.Visible) continue;
            double df = b.At.F - a.At.F, ds = b.At.S - a.At.S, far = Math.Sqrt(df * df + ds * ds);
            if (far < 0.5) continue;
            // towards the other where there is room, else a shift of the weight to the side
            var (stepF, stepS) = far > 1.6 ? (df / far * 0.45, ds / far * 0.45) : (-ds / far * 0.3, df / far * 0.3);
            var cue = new CueDef { T = line.At + 0.3, Actor = line.Actor, Walk = [[a.At.F + stepF, a.At.S + stepS]], Speed = 0.6 };
            var face = new CueDef { T = line.At + 0.35, Actor = line.Actor, Face = Named("actor:" + film.Actors[other].Id) };
            return film with { Cues = [.. film.Cues.Append(cue).Append(face).OrderBy(c => c.T)] };
        }
        return film;
    }

    // silences after the longest turns, each with a look at who takes it in, or at the thing on the table
    private static CutsceneDef Breathe(CutsceneDef film)
    {
        var lines = film.Lines;
        if (lines.Length < 6 || lines.Select(l => l.Actor).OfType<string>().Distinct().Count() < 2) return film;
        var staged = new Choreography(film);
        var chosen = new List<int>();
        var most = Math.Clamp(lines.Length / 6, 1, 3);
        foreach (var i in Enumerable.Range(0, lines.Length - 1).OrderByDescending(i => lines[i].Dur))
        {
            if (chosen.Count >= most) break;
            var (now, next) = (lines[i], lines[i + 1]);
            var listener = Index(film, next.Actor);
            if (now.Actor is null || listener < 0 || now.Actor == next.Actor || now.Dur < 1.8 || chosen.Any(c => Math.Abs(c - i) < 3)) continue;
            var p = next.At;
            if (!staged.Visible(listener, p) || film.Shots.Any(s => s.T > p - LineGap - ShortestShot && s.T < p - 1e-6)) continue;
            chosen.Add(i);
        }
        chosen.Sort();
        var shown = 0;
        // from the back, so the times of the earlier lines stay what they were
        for (var c = chosen.Count - 1; c >= 0; c--)
        {
            var i = chosen[c];
            var p = film.Lines[i + 1].At;
            var listener = film.Lines[i + 1].Actor!;
            var before = film.Shots.Last(s => s.T < p - 1e-6);
            var thing = shown++ % 2 == 1 ? Insert(film, p) : null;
            var look = thing ?? new ShotDef { Shot = "reaction", Target = Named(listener), Dist = 1.8, Fov = 36 };
            double Shift(double t) => t >= p - 1e-6 ? t + Pause : t;
            var shots = film.Shots.Select(s => s with { T = Shift(s.T) }).ToList();
            var after = shots.FindIndex(s => s.T >= p + Pause - 1e-6);
            // a cut that comes soon after the line comes at its start, else the shot of before comes back
            if (after >= 0 && shots[after].T < p + Pause + ShortestShot) shots[after] = shots[after] with { T = p + Pause };
            else shots.Add(before with { T = p + Pause });
            shots.Add(look with { T = p - LineGap, Light = before.Light, Instead = before });
            film = film with
            {
                Duration = film.Duration + Pause,
                Lines = [.. film.Lines.Select(l => l with { At = Shift(l.At) })],
                Cues = [.. film.Cues.Select(q => q with { T = Shift(q.T) })],
                Fx = [.. film.Fx.Select(f => f with { T = Shift(f.T) })],
                Shots = [.. shots.OrderBy(s => s.T)],
            };
        }
        return film;
    }

    // a small thing near the talkers that is worth a closer look
    private static ShotDef? Insert(CutsceneDef film, double t)
    {
        var staged = new Choreography(film);
        var a = staged.Actor(0, t).At;
        for (var i = 0; i < film.Props.Length; i++)
        {
            var prop = staged.Prop(i, t);
            var foot = film.Props[i].Foot;
            if (!prop.Visible || foot is not null && Math.Max(foot[0], foot[1]) > 1.6) continue;
            if (Math.Sqrt(Math.Pow(prop.At.F - a.F, 2) + Math.Pow(prop.At.S - a.S, 2)) > 5) continue;
            var towards = Math.Atan2(prop.At.S - a.S, prop.At.F - a.F) * 180 / Math.PI;
            return new ShotDef { Shot = "insert", At = Named("prop:" + film.Props[i].Id), Angle = towards, Dist = 1.3, HEye = 0.45, Fov = 34 };
        }
        return null;
    }

    // over the shoulder at most half of the time: the rest close on the face or both from the side
    private static CutsceneDef Vary(CutsceneDef film)
    {
        var shots = film.Shots.ToArray();
        var over = shots.Count(s => s.Shot == "ots");
        var allowed = (int)(shots.Length * MostOverTheShoulder);
        if (over <= allowed) return film;
        var staged = new Choreography(film);
        var changed = 0;
        foreach (var odd in (ReadOnlySpan<int>)[1, 0])
        {
            var seen = 0;
            for (var i = 0; i < shots.Length && over > allowed; i++)
            {
                var sh = shots[i];
                if (sh.Shot != "ots" || seen++ % 2 != odd) continue;
                if (Index(film, sh.Target?.Name) is not (>= 0 and var target)) continue;
                var from = Index(film, sh.From is "speaker" or null ? staged.SpeakerAt(sh.T + 0.05) : Bare(sh.From));
                ShotDef? other = changed % 2 == 1 && from >= 0 && from != target ? TwoShot(film, staged, sh, from, target) : null;
                other ??= new ShotDef { Shot = "close", Target = sh.Target, Dist = 1.35, Side = sh.Side < 0 ? -0.2 : 0.2, Fov = 30 };
                shots[i] = other with { T = sh.T, Light = sh.Light, Instead = sh };
                changed++;
                over--;
            }
        }
        return film with { Shots = shots };
    }

    private static string Bare(string name) => name.StartsWith("actor:", StringComparison.Ordinal) ? name[6..] : name;

    // from the side of the line between the two where the camera stood already: nobody jumps across the picture
    private static ShotDef? TwoShot(CutsceneDef film, Choreography staged, ShotDef was, int from, int target)
    {
        var t = was.T + 0.05;
        var (a, b) = (staged.Actor(from, t).At, staged.Actor(target, t).At);
        double df = b.F - a.F, ds = b.S - a.S, len = Math.Sqrt(df * df + ds * ds);
        if (len is < 0.6 or > 4) return null;
        var side = Side(staged.Camera(t).At, a, b);
        var d = Math.Max(2.6, len * 1.6);
        if (film.Set is not null) d = Math.Min(d, 2.8);
        return new ShotDef
        {
            Shot = "cut", At = new Ref(null, null, [(a.F + b.F) / 2 - ds / len * side * d, (a.S + b.S) / 2 + df / len * side * d, 1.62]),
            Look = Named($"mid:{film.Actors[from].Id},{film.Actors[target].Id}@1.45"), Fov = 42,
        };
    }

    private static int Side(Point camera, Point a, Point b) => (b.F - a.F) * (camera.S - a.S) - (b.S - a.S) * (camera.F - a.F) < 0 ? -1 : 1;

    // every other cut on the start of a line waits half a second: the face that listened is seen a moment longer
    private static CutsceneDef LateCuts(CutsceneDef film)
    {
        var shots = film.Shots.ToArray();
        var at = 0;
        for (var i = 1; i < shots.Length; i++)
        {
            var t = shots[i].T;
            // a reaction stays short
            if (shots[i - 1].Shot is "reaction" or "insert") continue;
            if (film.Lines.FirstOrDefault(l => Math.Abs(l.At - t) <= AtLineStart) is not { Dur: >= 2.2 } line || at++ % 2 != 0) continue;
            var late = line.At + LateCut;
            var end = i + 1 < shots.Length ? shots[i + 1].T : film.Duration;
            if (end - late >= ShortestShot) shots[i] = shots[i] with { T = late };
        }
        return film with { Shots = shots };
    }

    /// <summary>Does this shot show the place: far from the people and wide?</summary>
    public static bool IsWide(CutsceneDef film, Choreography staged, int shot)
    {
        var end = shot + 1 < film.Shots.Length ? film.Shots[shot + 1].T : film.Duration;
        var camera = staged.Camera((film.Shots[shot].T + end) / 2);
        var (f, s, n) = Middle(film, staged, film.Shots[shot].T);
        if (n == 0) return false;
        var far = Math.Sqrt(Math.Pow(camera.At.F - f, 2) + Math.Pow(camera.At.S - s, 2));
        return film.Set is null ? far >= 4.5 && camera.Fov >= 46 : far >= 2.5 && camera.Fov >= 48;
    }

    // between those who have a line
    private static (double F, double S, int Count) Middle(CutsceneDef film, Choreography staged, double t)
    {
        double f = 0, s = 0;
        var n = 0;
        for (var i = 0; i < film.Actors.Length; i++)
        {
            if (!staged.Visible(i, t) || !film.Lines.Any(l => l.Actor == film.Actors[i].Id)) continue;
            var p = staged.Actor(i, t).At;
            (f, s, n) = (f + p.F, s + p.S, n + 1);
        }
        return n == 0 ? (0, 0, 0) : (f / n, s / n, n);
    }

    // a film starts by showing where it is
    private static CutsceneDef Establish(CutsceneDef film)
    {
        var staged = new Choreography(film);
        if (Enumerable.Range(0, film.Shots.Length).Any(i => IsWide(film, staged, i))) return film;
        var first = film.Shots[0];
        var (f, s, n) = Middle(film, staged, 0);
        if (n == 0) return film;
        var reach = film.Set is null ? 6.0 : 2.9;
        var camera = staged.Camera(0).At;
        double df = camera.F - f, ds = camera.S - s, d = Math.Sqrt(df * df + ds * ds);
        (df, ds) = d < 0.1 ? (-1, 0) : (df / d, ds / d);
        ShotDef wide;
        if (first.FromPoint is { } from && first.To is { } to)
        {
            // the move of the director, only further out
            double[] Out(double[] p)
            {
                double pf = p[0] - f, ps = p[1] - s, far = Math.Max(0.1, Math.Sqrt(pf * pf + ps * ps));
                var more = Math.Max(1, reach / far);
                return [f + pf * more, s + ps * more, p[2]];
            }
            wide = first with { FromPoint = Out(from), To = Out(to), Fov = Math.Max(first.Fov ?? 46, 54) };
        }
        else
        {
            var h = film.Set is null ? 2.6 : 2.2;
            wide = new ShotDef
            {
                Shot = "dolly", FromPoint = [f + df * (reach + 0.8), s + ds * (reach + 0.8), h + 0.3], To = [f + df * reach, s + ds * reach, h],
                Look = new Ref(null, null, [f, s, 1.2]), Fov = 56, Light = first.Light,
            };
        }
        return film with { Shots = [wide with { Instead = first }, .. film.Shots.Skip(1)] };
    }

    // life behind the talkers: passers-by in a street of town or village, a colleague in the office
    private static CutsceneDef Background(CutsceneDef film)
    {
        if (film.Set == "kantoor" && film.Actors.Length == 3 && film.Actors.All(a => a.Id != "collega"))
            return film with { Actors = [.. film.Actors, new ActorDef("collega", [1.4, 2.5], new Ref(200, null, null), "idle", 0, null, "#56709e", false, true)] };
        if (film.Set is not null || film.Ambience is not ("stad" or "dorp" or "kermis") || film.Duration < 12 || film.Actors.Length > 4
            || !(film.Id.EndsWith(".intro", StringComparison.Ordinal) || film.Id.EndsWith(".outro", StringComparison.Ordinal))
            || film.Cues.Any(c => c.Ride || c.Prop is not null && (c.Move is not null || c.Path is not null))) return film;
        var staged = new Choreography(film);
        var (f, s, n) = Middle(film, staged, 0);
        if (n == 0) return film;
        var camera = staged.Camera(0).At;
        double df = f - camera.F, ds = s - camera.S, d = Math.Sqrt(df * df + ds * ds);
        if (d < 0.1) return film;
        (df, ds) = (df / d, ds / d);
        var actors = film.Actors.ToList();
        var cues = film.Cues.ToList();
        foreach (var (number, away, way, shirt) in new[] { (1, 9.0, 1, "#8a5a2a"), (2, 12.0, -1, "#2e7d4f") })
        {
            // across the view, behind the people who talk
            double bf = f + df * away, bs = s + ds * away;
            double[] start = [bf + ds * 7 * way, bs - df * 7 * way], end = [bf - ds * 7 * way, bs + df * 7 * way];
            actors.Add(new ActorDef(Passer + number, start, new Ref(0, null, null), "idle", 0, null, shirt, false, number == 2));
            cues.Add(new CueDef { T = number == 1 ? 0.2 : 4, Actor = Passer + number, Walk = [end], Speed = 1.15 });
        }
        return film with { Actors = [.. actors], Cues = [.. cues.OrderBy(c => c.T)] };
    }
}
