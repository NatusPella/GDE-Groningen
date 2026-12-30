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

    public static CutsceneDef Direct(CutsceneDef film, IReadOnlyDictionary<string, SetSight>? rooms = null) => SpeakerShots.Keep(DriveAhead.Add(Dress(film)), rooms);

    /// <summary>The most shots over a shoulder that follow each other.</summary>
    public const int MostInARow = 3;

    /// <summary>After three shots over a shoulder the next one is close on the same face.</summary>
    public static CutsceneDef Rhythm(CutsceneDef film)
    {
        var shots = film.Shots.ToArray();
        var run = 0;
        for (var i = 0; i < shots.Length; i++)
        {
            var sh = shots[i];
            if (sh.Shot != "ots") run = 0;
            else if (++run > MostInARow)
            {
                shots[i] = new ShotDef { T = sh.T, Shot = "close", Target = sh.Target, Dist = 1.35, Side = sh.Side < 0 ? -0.2 : 0.2, Fov = 30, Light = sh.Light, Instead = sh.Instead ?? sh };
                run = 0;
            }
        }
        return film with { Shots = shots };
    }

    private static CutsceneDef Dress(CutsceneDef film)
    {
        if (film.Id.StartsWith("opening-", StringComparison.Ordinal) || film.Travels || film.Actors.Length < 2 || film.Shots.Length == 0
            || film.Shots.Any(s => s.Shot == "black")) return film;
        if (Recipes.All.TryGetValue(film.Id, out var recipes)) film = Cook(film, recipes);
        film = Introduce(film);
        film = Block(film);
        film = Breathe(film);
        film = ShowThings(film);
        film = Vary(film);
        film = LateCuts(film);
        film = Establish(film);
        return Background(film);
    }

    /// <summary>
    /// What the direction added but this place has no room for: passers-by who would walk through a house are left out,
    /// and a shot whose camera would stand in one gives way to the shot of the staging.
    /// </summary>
    public static CutsceneDef ClearOf(CutsceneDef film, CutsceneSpot spot, Func<double, double, bool> inside, Func<double, double, bool>? unwalkable = null)
    {
        var (sin, cos) = Math.SinCos(spot.Facing);
        (double X, double Y) World(Point p) => (spot.X + p.F * cos - p.S * sin, spot.Y + p.F * sin + p.S * cos);
        bool Inside(Point p) => World(p) is var (x, y) && inside(x, y);
        bool Stopped(Point p) => Inside(p) || unwalkable is not null && World(p) is var (x, y) && unwalkable(x, y);
        var staged = new Choreography(film);
        var blocked = new HashSet<string>();
        for (var i = 0; i < film.Actors.Length; i++)
        {
            if (!IsPasser(film.Actors[i])) continue;
            for (var t = 0.0; t <= film.Duration; t += 0.25)
            {
                if (!Stopped(staged.Actor(i, t).At)) continue;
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

    /// <summary>Does this fence, hedge, wall or piece of furniture stand on the spot?</summary>
    public static bool Hits(in Gde.Breakables.Prop prop, double x, double y)
    {
        double dx = x - prop.X, dy = y - prop.Y, length = prop.Hx * prop.Hx + prop.Hy * prop.Hy;
        var along = length > 0 ? Math.Clamp((dx * prop.Hx + dy * prop.Hy) / length, -1, 1) : 0;
        return Math.Sqrt(Math.Pow(dx - prop.Hx * along, 2) + Math.Pow(dy - prop.Hy * along, 2)) < 0.5;
    }

    private static bool IsPasser(ActorDef a) => a.Id.StartsWith(Passer, StringComparison.Ordinal);

    private static Ref Named(string name) => new(null, name, null);

    private static int Index(CutsceneDef film, string? actor) => actor is null ? -1 : Array.FindIndex(film.Actors, a => a.Id == actor);

    // with more than three voices (CS-T04) the fourth one is shown when first heard, so you see who it is
    private static CutsceneDef Introduce(CutsceneDef film)
    {
        var speakers = film.Lines.Where(l => Index(film, l.Actor) >= 0).DistinctBy(l => l.Actor).Skip(3).ToArray();
        foreach (var line in speakers.Reverse())
        {
            if (!new Choreography(film).Visible(Index(film, line.Actor), line.At)) continue;
            var now = film.Shots.Last(s => s.T <= line.At + 1e-6);
            if (now.Shot == "close" && now.Target?.Name == "actor:" + line.Actor) continue;
            film = Cut(film, line, new ShotDef { Shot = "close", Target = Named(line.Actor!), Dist = 1.6, Side = 0.2, Fov = 34 });
        }
        return film;
    }

    // those who speak move: a step towards the other, in a film where nobody walks yet; a room allows a shorter one
    private static CutsceneDef Block(CutsceneDef film)
    {
        if (film.Lines.Length < 2 || film.Cues.Any(c => c.Walk is not null)) return film;
        var staged = new Choreography(film);
        var most = film.Lines.Length >= 10 ? 2 : 1;
        var moved = new HashSet<string>();
        foreach (var line in film.Lines.OrderByDescending(l => l.Dur))
        {
            if (moved.Count >= most) break;
            var me = Index(film, line.Actor);
            if (me < 0 || moved.Contains(line.Actor!) || !Stands(film, staged, me, line.At)) continue;
            var other = Index(film, film.Lines.FirstOrDefault(l => l.Actor is not null && l.Actor != line.Actor)?.Actor);
            if (other < 0) other = me == 0 ? 1 : 0;
            film = Walk(film, staged, me, other, line.At, film.Set is null ? 0.45 : 0.25);
            moved.Add(line.Actor!);
        }
        return film;
    }

    private static bool Stands(CutsceneDef film, Choreography staged, int actor, double t)
    {
        var pose = staged.Actor(actor, t);
        return pose.Visible && pose.Sit <= 0 && pose.Anim is not ("ride" or "carry" or "rest")
            && !film.Cues.Any(c => c.Actor == film.Actors[actor].Id && (c.Sit is > 0 || c.Carry is not null));
    }

    // a walk of one towards another (or away, for a negative distance), facing them
    private static CutsceneDef Walk(CutsceneDef film, Choreography staged, int me, int other, double t, double far, Point? goal = null)
    {
        var a = staged.Actor(me, t).At;
        var b = goal ?? staged.Actor(other, t).At;
        double df = b.F - a.F, ds = b.S - a.S, apart = Math.Sqrt(df * df + ds * ds);
        if (apart < 0.2) return film;
        // too close to come nearer: a shift of the weight to the side
        // a thing is walked up to, not into
        if (goal is not null && far > 0) far = Math.Min(far, apart - 2);
        if (goal is not null && far <= 0) return film;
        var (stepF, stepS) = far < 0 || apart - far > 0.7 ? (df / apart * far, ds / apart * far) : (-ds / apart * 0.25, df / apart * 0.25);
        var id = film.Actors[me].Id;
        // walks follow each other in the order they are given: none before one that is still to come
        if (film.Cues.Any(c => c.Actor == id && c.Walk is not null && c.T > t - 4)) return film;
        var cues = film.Cues.Append(new CueDef { T = t + 0.3, Actor = id, Walk = [[a.F + stepF, a.S + stepS]], Speed = Math.Abs(far) > 1 ? 1.2 : 0.6 });
        if (far >= 0 && other >= 0) cues = cues.Append(new CueDef { T = t + 0.35, Actor = id, Face = Named("actor:" + film.Actors[other].Id) });
        return film with { Cues = [.. cues.OrderBy(c => c.T)] };
    }

    // the hand-made direction of a key scene
    private static CutsceneDef Cook(CutsceneDef film, Recipe[] recipes)
    {
        // from the last line to the first, so the pauses do not move what still has to be placed
        foreach (var r in recipes.OrderByDescending(r => r.Line).ThenBy(r => r.Take == Take.React ? 0 : 1))
        {
            if (r.Line >= film.Lines.Length) continue;
            var line = film.Lines[r.Line];
            var staged = new Choreography(film);
            var who = r.Who.Split(',').Select(n => Index(film, n)).Where(i => i >= 0).ToArray();
            var was = film.Shots.Last(s => s.T <= line.At + 1e-6);
            switch (r.Take)
            {
                case Take.Anim when who.Length > 0:
                    film = film with { Cues = [.. film.Cues.Append(new CueDef { T = line.At, Actor = r.Who, Anim = r.To }).OrderBy(c => c.T)] };
                    break;
                case Take.Step when who.Length > 0:
                    var prop = Array.FindIndex(film.Props, p => p.Id == r.To);
                    var other = Index(film, r.To);
                    if (other < 0 && prop < 0) break;
                    film = Walk(film, staged, who[0], other, line.At, r.Far, prop >= 0 ? staged.Prop(prop, line.At).At : null);
                    break;
                case Take.React when who.Length > 0:
                    var p = r.Line + 1 < film.Lines.Length ? film.Lines[r.Line + 1].At : line.At + line.Dur + LineGap;
                    film = Silence(film, p, new ShotDef { Shot = "reaction", Target = Named(film.Actors[who[0]].Id), Dist = 1.8, Fov = 36 });
                    break;
                case Take.Close when who.Length > 0:
                    film = Cut(film, line, new ShotDef { Shot = "close", Target = Named(film.Actors[who[0]].Id), Dist = 1.35, Side = 0.2, Fov = 30 });
                    break;
                case Take.Duo when who.Length == 2:
                    if (TwoShot(film, staged, was with { T = line.At }, who[0], who[1], 8) is { } two) film = Cut(film, line, two);
                    break;
                case Take.Group when who.Length > 0:
                    var seen = who.Where(i => staged.Visible(i, line.At)).Select(i => staged.Actor(i, line.At).At).ToArray();
                    if (seen.Length > 0) film = Cut(film, line, Over(film, staged, seen, line.At));
                    break;
                case Take.Show:
                    var thing = Array.FindIndex(film.Props, q => q.Id == r.Who);
                    if (thing < 0 || !staged.Prop(thing, line.At).Visible) break;
                    // while somebody talks the picture stays with them: the thing gets the breath after the line
                    var after = r.Line + 1 < film.Lines.Length ? film.Lines[r.Line + 1].At : line.At + line.Dur + LineGap;
                    film = Index(film, line.Actor) >= 0
                        ? Silence(film, after, Look(film, staged, thing, after))
                        : Cut(film, line, Look(film, staged, thing, line.At));
                    break;
            }
        }
        return film;
    }

    // everybody of a group in one picture, from the side the camera is on
    private static ShotDef Over(CutsceneDef film, Choreography staged, Point[] group, double t)
    {
        double f = group.Average(p => p.F), s = group.Average(p => p.S);
        var spread = group.Max(p => Math.Sqrt(Math.Pow(p.F - f, 2) + Math.Pow(p.S - s, 2)));
        var camera = staged.Camera(t).At;
        double df = camera.F - f, ds = camera.S - s, d = Math.Sqrt(df * df + ds * ds);
        (df, ds) = d < 0.1 ? (-1, 0) : (df / d, ds / d);
        var far = Math.Max(3.6, spread * 1.5 + 2.5);
        if (film.Set is not null) far = Math.Min(far, 3.2);
        return new ShotDef
        {
            Shot = "dolly", FromPoint = [f + df * (far + 0.5), s + ds * (far + 0.5), 2.2], To = [f + df * far, s + ds * far, 2],
            Look = new Ref(null, null, [f, s, 1.25]), Fov = film.Set is null ? 50 : 58,
        };
    }

    // a thing: close by for what fits in the hand, the whole of it for a vehicle
    private static ShotDef Look(CutsceneDef film, Choreography staged, int thing, double t)
    {
        var at = staged.Prop(thing, t).At;
        var foot = film.Props[thing].Foot;
        var size = foot is null ? 0.4 : Math.Max(foot[0], foot[1]);
        var camera = staged.Camera(t).At;
        // a sign is read from its front, not from behind
        var towards = film.Props[thing].Kind == "bord" ? film.Props[thing].Face + 160 : Math.Atan2(at.S - camera.S, at.F - camera.F) * 180 / Math.PI;
        var target = Named("prop:" + film.Props[thing].Id);
        return size > 1.6
            ? new ShotDef { Shot = "insert", At = target, Angle = towards, Dist = size + 2.5, HEye = 1.4, Fov = 46 }
            : Near(film, thing, at, towards);
    }

    // close by a small thing; a sign or a post is looked at near its top, not at its foot
    private static ShotDef Near(CutsceneDef film, int thing, Point at, double towards)
    {
        var shot = new ShotDef { Shot = "insert", At = Named("prop:" + film.Props[thing].Id), Angle = towards, Dist = 1.3, HEye = 0.45, Fov = 34 };
        var tall = film.Props[thing].Foot is { Length: > 2 } foot ? foot[2] : 0;
        // the thing itself, not the middle of a person it is named like: a ball on the grass would fall under the picture
        return tall <= 1 ? shot with { Look = new Ref(null, null, [at.F, at.S, at.H + 0.1]) } : shot with { Dist = tall + 0.8, HEye = tall * 0.85, Look = new Ref(null, null, [at.F, at.S, at.H + tall * 0.8]) };
    }

    // puts a shot on a line; the picture of before comes back when the line is over
    private static CutsceneDef Cut(CutsceneDef film, LineCue line, ShotDef shot)
    {
        var start = line.At < ShortestShot ? 0 : line.At;
        var end = Math.Min(film.Duration, line.At + Math.Max(line.Dur, ShortestShot) + LineGap);
        var was = film.Shots.Last(s => s.T <= start + 1e-6);
        var plain = was.Instead ?? was;
        var back = film.Shots.Last(s => s.T < end - 1e-6);
        var shots = film.Shots.Where(s => s.T < start - ShortestShot + 1e-6 || s.T >= end - 1e-6 || s.T == 0 && start > 0).ToList();
        shots.Add(shot with { T = start, Light = plain.Light, Instead = plain });
        var after = shots.Where(s => s.T >= end - 1e-6).OrderBy(s => s.T).FirstOrDefault();
        if (after is not null && after.T < end + ShortestShot)
        {
            // the next cut comes to the end of this picture; a breath stays where it is
            if (after.Shot is not ("reaction" or "insert")) shots[shots.IndexOf(after)] = after with { T = end };
        }
        else if (end < film.Duration - ShortestShot) shots.Add((back.Instead ?? back) with { T = end });
        return film with { Shots = [.. shots.OrderBy(s => s.T)] };
    }

    // a breath at p with a picture of its own: everything from p on comes later
    private static CutsceneDef Silence(CutsceneDef film, double p, ShotDef look)
    {
        var from = p - LineGap;
        var kept = film.Shots.Where(s => s.T == 0 || !(s.T > from - ShortestShot && s.T < p - 1e-6)).ToList();
        var was = kept.Last(s => s.T < p - 1e-6);
        var plain = was.Instead ?? was;
        double Shift(double t) => t >= p - 1e-6 ? t + Pause : t;
        var shots = kept.Select(s => s with { T = Shift(s.T) }).ToList();
        var after = shots.FindIndex(s => s.T >= p + Pause - 1e-6);
        // a cut that comes soon after the line comes at its start, else the shot of before comes back
        if (after >= 0 && shots[after].T < p + Pause + ShortestShot) shots[after] = shots[after] with { T = p + Pause };
        else shots.Add(was with { T = p + Pause });
        shots.Add(look with { T = from, Light = was.Light, Instead = plain });
        return film with
        {
            Duration = film.Duration + Pause,
            Lines = [.. film.Lines.Select(l => l with { At = Shift(l.At) })],
            Cues = [.. film.Cues.Select(q => q with { T = Shift(q.T) })],
            Fx = [.. film.Fx.Select(f => f with { T = Shift(f.T) })],
            Shots = [.. shots.OrderBy(s => s.T)],
        };
    }

    /// <summary>The things of a film that are there to be seen and are in no picture; one of a kind is enough.</summary>
    public static IReadOnlyList<int> Unseen(CutsceneDef film, Choreography staged)
    {
        var seen = new bool[film.Props.Length];
        var there = new bool[film.Props.Length];
        for (var i = 0; i < film.Shots.Length; i++)
        {
            var end = i + 1 < film.Shots.Length ? film.Shots[i + 1].T : film.Duration;
            foreach (var t in new[] { film.Shots[i].T + 0.05, (film.Shots[i].T + end) / 2, end - 0.05 })
            {
                var camera = staged.Camera(t);
                for (var p = 0; p < film.Props.Length; p++)
                {
                    var prop = staged.Prop(p, t);
                    if (!prop.Visible) continue;
                    there[p] = true;
                    var (x, y, depth) = camera.Project(prop.At with { H = prop.At.H + 0.4 });
                    if (depth > 0.2 && Math.Abs(x) < 1 && Math.Abs(y) < 0.8) seen[p] = true;
                }
            }
        }
        return [.. Enumerable.Range(0, film.Props.Length)
            .Where(p => there[p] && !Enumerable.Range(0, film.Props.Length).Any(q => seen[q] && film.Props[q].Kind == film.Props[p].Kind))
            .DistinctBy(p => film.Props[p].Kind)];
    }

    // what the director put in the scene gets its own picture, in a breath after a line
    private static CutsceneDef ShowThings(CutsceneDef film)
    {
        if (film.Lines.Length == 0) return film;
        var taken = new HashSet<int>();
        foreach (var id in Unseen(film, new Choreography(film)).Select(i => film.Props[i].Id).ToArray())
        {
            var staged = new Choreography(film);
            var thing = Array.FindIndex(film.Props, q => q.Id == id);
            // after the latest free line during which the thing is there
            for (var i = film.Lines.Length - 1; i >= 0; i--)
            {
                var p = i + 1 < film.Lines.Length ? film.Lines[i + 1].At : film.Lines[i].At + film.Lines[i].Dur + LineGap;
                if (taken.Contains(i) || !staged.Prop(thing, p).Visible || Breathes(film, p)) continue;
                taken.Add(i);
                film = Silence(film, p, Look(film, staged, thing, p));
                break;
            }
        }
        return film;
    }

    // is there a breath near p already?
    private static bool Breathes(CutsceneDef film, double p) =>
        film.Shots.Any(s => s.Shot is "reaction" or "insert" && Math.Abs(s.T - p) < Pause + ShortestShot);

    private static CutsceneDef Breathe(CutsceneDef film)
    {
        var lines = film.Lines;
        if (lines.Length < 6 || lines.Select(l => l.Actor).Distinct().Count() < 2) return film;
        var staged = new Choreography(film);
        var chosen = new List<(int Line, string Listener)>();
        var most = Math.Clamp(lines.Length / 6, 1, 3);
        foreach (var i in Enumerable.Range(0, lines.Length - 1).OrderByDescending(i => lines[i].Dur))
        {
            if (chosen.Count >= most) break;
            var (now, next) = (lines[i], lines[i + 1]);
            var listener = Index(film, next.Actor);
            if (now.Actor is null || listener < 0 || now.Actor == next.Actor || now.Dur < 1.8 || chosen.Any(c => Math.Abs(c.Line - i) < 3)) continue;
            var p = next.At;
            if (!staged.Visible(listener, p) || Breathes(film, p) || film.Shots.Any(s => s.T > p - LineGap - ShortestShot && s.T < p - 1e-6)) continue;
            chosen.Add((i, next.Actor!));
        }
        // no clean turn anywhere: after the longest line, whoever stands there listening
        if (chosen.Count == 0 && !film.Shots.Any(s => s.Shot is "reaction" or "insert"))
            foreach (var i in Enumerable.Range(0, lines.Length).OrderByDescending(i => lines[i].Dur))
            {
                var p = i + 1 < lines.Length ? lines[i + 1].At : lines[i].At + lines[i].Dur + LineGap;
                var listener = Enumerable.Range(0, film.Actors.Length)
                    .Where(a => film.Actors[a].Id != lines[i].Actor && staged.Visible(a, p)).DefaultIfEmpty(-1).First();
                if (listener < 0 || Breathes(film, p)) continue;
                chosen.Add((i, film.Actors[listener].Id));
                break;
            }
        var shown = 0;
        // from the back, so the times of the earlier lines stay what they were
        foreach (var (i, listener) in chosen.OrderByDescending(c => c.Line))
        {
            var p = i + 1 < film.Lines.Length ? film.Lines[i + 1].At : film.Lines[i].At + film.Lines[i].Dur + LineGap;
            var thing = shown++ % 2 == 1 ? Insert(film, p) : null;
            film = Silence(film, p, thing ?? new ShotDef { Shot = "reaction", Target = Named(listener), Dist = 1.8, Fov = 36 });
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
            if (film.Shots.Any(s => s.Shot == "insert" && s.At?.Name == "prop:" + film.Props[i].Id)) continue;
            if (!prop.Visible || foot is not null && Math.Max(foot[0], foot[1]) > 1.6) continue;
            if (Math.Sqrt(Math.Pow(prop.At.F - a.F, 2) + Math.Pow(prop.At.S - a.S, 2)) > 5) continue;
            var towards = film.Props[i].Kind == "bord" ? film.Props[i].Face + 160 : Math.Atan2(prop.At.S - a.S, prop.At.F - a.F) * 180 / Math.PI;
            return Near(film, i, prop.At, towards);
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
    private static ShotDef? TwoShot(CutsceneDef film, Choreography staged, ShotDef was, int from, int target, double longest = 4)
    {
        var t = was.T + 0.05;
        var (a, b) = (staged.Actor(from, t).At, staged.Actor(target, t).At);
        double df = b.F - a.F, ds = b.S - a.S, len = Math.Sqrt(df * df + ds * ds);
        if (len < 0.6 || len > longest) return null;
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
        // the opening is the best place; else the longest picture that can hold everybody
        double Length(int i) => (i + 1 < film.Shots.Length ? film.Shots[i + 1].T : film.Duration) - film.Shots[i].T;
        foreach (var i in Enumerable.Range(1, film.Shots.Length - 1).Where(i => film.Shots[i].Shot is not ("reaction" or "insert" or "black"))
            .OrderByDescending(Length).Prepend(0))
        {
            var first = film.Shots[i];
            var (f, s, n) = Middle(film, staged, i);
            if (n == 0) continue;
            var reach = film.Set is null ? 6.0 : 2.9;
            var camera = staged.Camera(first.T).At;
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
                    T = first.T, Shot = "dolly", FromPoint = [f + df * (reach + 0.8), s + ds * (reach + 0.8), h + 0.3], To = [f + df * reach, s + ds * reach, h],
                    Look = new Ref(null, null, [f, s, 1.2]), Fov = 56, Light = first.Light,
                };
            }
            var shots = film.Shots.ToArray();
            shots[i] = wide with { Instead = first.Instead ?? first };
            var widened = film with { Shots = shots };
            if (IsWide(widened, new Choreography(widened), i)) return widened;
        }
        return film;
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
