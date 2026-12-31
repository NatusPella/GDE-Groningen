namespace Gde.Cutscenes;

/// <summary>
/// Who talks is in the picture (#1659): every shot that carries a line shows the face of its speaker, with nobody and
/// nothing in front of it. A shot that fails gives way to one that does. A pure function of the film.
/// </summary>
public static class SpeakerShots
{
    /// <summary>A shot that carries less of a line than this does not have to show the speaker.</summary>
    // a late cut leaves the picture half a second on the listener: that is meant
    public const double Carries = 0.6;

    // the trunk and arms of a standing figure, and the share of the picture a face may stand in; the bars of a film
    // cover a tenth of the picture above and below, so the whole head stays within Bars
    // hair and hats are wider than the head
    private const double Body = 0.27, Hair = 1.2, SafeX = 0.92, SafeY = 0.76, Bars = 0.8;
    // further than this turned from the camera there is no face to see (cosine of 105 degrees)
    private const double Away = -0.26;

    /// <summary>Is the face of this actor in the picture at t, and free?</summary>
    public static bool Seen(CutsceneDef film, Choreography staged, int actor, double t, SetSight? room = null)
    {
        var camera = staged.Camera(t);
        var (head, half) = staged.Head(actor, t);
        var (x, y, depth) = camera.Project(head);
        if (depth <= 0.2 || Math.Abs(x) > SafeX || Math.Abs(y) > SafeY) return false;
        if (camera.Project(head with { H = head.H + half }).Y > Bars) return false;
        var facing = staged.Actor(actor, t).Facing;
        double tf = camera.At.F - head.F, ts = camera.At.S - head.S, far = Math.Max(1e-6, Math.Sqrt(tf * tf + ts * ts));
        if ((Math.Cos(facing) * tf + Math.Sin(facing) * ts) / far < Away) return false;
        // the middle of the face, the chin and both cheeks
        double df = head.F - camera.At.F, ds = head.S - camera.At.S, flat = Math.Max(1e-6, Math.Sqrt(df * df + ds * ds));
        double cf = -ds / flat * half * 0.7, cs = df / flat * half * 0.7;
        var hidden = 0;
        foreach (var point in (ReadOnlySpan<Point>)[head, head with { H = head.H - half * 0.7 }, new(head.F + cf, head.S + cs, head.H), new(head.F - cf, head.S - cs, head.H)])
            if (Hidden(film, staged, camera, actor, point, t) || room?.Hides(camera.At, point) == true) hidden++;
        return hidden < 2;
    }

    private static bool Hidden(CutsceneDef film, Choreography staged, CameraPose camera, int actor, Point face, double t)
    {
        IReadOnlyList<int>? subjects = null;
        for (var o = 0; o < film.Actors.Length; o++)
        {
            if (o == actor || !staged.Visible(o, t)) continue;
            var (head, half) = staged.Head(o, t);
            // the film leaves a head out that would fill the picture from just in front of the lens (CutsceneView)
            subjects ??= staged.Subjects(staged.ShotIndex(t), t);
            if (subjects.Count > 0 && !subjects.Contains(o) && FilmSight.Looms(camera, head, half)) continue;
            if (Crosses(camera.At, face, head, Body, double.MinValue, head.H - half) || Crosses(camera.At, face, head, half * Hair, head.H - half * Hair, head.H + half)) return true;
        }
        var speaker = staged.Head(actor, t).At;
        for (var p = 0; p < film.Props.Length; p++)
        {
            if (Footprint(film.Props[p]) is not { } foot || staged.Prop(p, t) is not { Visible: true } prop) continue;
            var reach = Math.Min(foot[0], foot[1]) / 2;
            // whoever sits in or on a thing is not hidden by it
            if (Math.Sqrt(Math.Pow(speaker.F - prop.At.F, 2) + Math.Pow(speaker.S - prop.At.S, 2)) < Math.Max(foot[0], foot[1]) / 2 + Body) continue;
            if (Crosses(camera.At, face, prop.At, reach, prop.At.H, prop.At.H + foot[2])) return true;
        }
        return false;
    }

    // a prop without a footprint of its own takes that of its drawn parts, if it is big enough to stand before a face
    private static double[]? Footprint(PropDef prop)
    {
        if (prop.Foot is { Length: > 2 } given) return given;
        if (prop.Hidden && prop.Foot is null || PropShapes.Of(prop.Kind) is not { Length: > 0 } parts) return null;
        double width = parts.Max(p => Math.Abs(p.X) + p.W / 2) * 2, depth = parts.Max(p => Math.Abs(p.Z) + p.L / 2) * 2;
        double height = parts.Max(p => p.Y + p.H / 2);
        return height >= 1.2 && Math.Min(width, depth) >= 0.4 ? [width, depth, height] : null;
    }

    // does the line of sight go through the upright cylinder round the axis, between these heights?
    private static bool Crosses(Point eye, Point face, Point axis, double radius, double low, double high)
    {
        double df = face.F - eye.F, ds = face.S - eye.S, of = eye.F - axis.F, os = eye.S - axis.S;
        var a = df * df + ds * ds;
        if (a < 1e-9) return false;
        double b = 2 * (of * df + os * ds), c = of * of + os * os - radius * radius, root = b * b - 4 * a * c;
        if (root <= 0) return false;
        var from = Math.Max(0.02, (-b - Math.Sqrt(root)) / (2 * a));
        var to = Math.Min(0.9, (-b + Math.Sqrt(root)) / (2 * a));
        if (from >= to) return false;
        double one = eye.H + (face.H - eye.H) * from, two = eye.H + (face.H - eye.H) * to;
        return Math.Max(one, two) >= low && Math.Min(one, two) <= high;
    }

    /// <summary>The shots that carry a line whose speaker they do not show.</summary>
    public static IEnumerable<(int Shot, int Line)> Broken(CutsceneDef film, Choreography staged, SetSight? room = null)
    {
        for (var i = 0; i < film.Shots.Length; i++)
        {
            if (film.Shots[i].Shot == "black") continue;
            // in the opening the player looks out from a seat (the speaker is beside them), and in the taxi ride up at
            // the tower the driver names
            if (film.Id.StartsWith("opening-", StringComparison.Ordinal) && (film.Shots[i].Shot == "seat" || film.Interactive && film.Shots[i].Shot == "crane")) continue;
            // a film told only from seats inside something (the lift and the room) has walls: nothing to add around it
            if (film.Travels && film.Shots.All(s => s.Shot == "seat")) continue;
            for (var l = 0; l < film.Lines.Length; l++)
                if (Speaks(film, staged, i, l) is var (actor, from, to) && Misses(film, staged, actor, from, to, room) >= 2)
                    yield return (i, l);
        }
    }

    // who the shot has to show for this line and from when to when; null when the line is not this shot's
    private static (int Actor, double From, double To)? Speaks(CutsceneDef film, Choreography staged, int shot, int line)
    {
        var l = film.Lines[line];
        var end = shot + 1 < film.Shots.Length ? film.Shots[shot + 1].T : film.Duration;
        double from = Math.Max(l.At, film.Shots[shot].T), to = Math.Min(l.At + l.Dur, end);
        if (to - from < Carries) return null;
        var actor = Array.FindIndex(film.Actors, a => a.Id == l.Actor);
        return actor >= 0 && staged.Visible(actor, (from + to) / 2) ? (actor, from, to) : null;
    }

    private static int Misses(CutsceneDef film, Choreography staged, int actor, double from, double to, SetSight? room)
    {
        var misses = 0;
        foreach (var t in (ReadOnlySpan<double>)[from + 0.05, (from + to) / 2, to - 0.05])
            if (!Seen(film, staged, actor, t, room)) misses++;
        return misses;
    }

    // the library is loaded without the figures: a picture has to hold for the whole range of the rigs' measures, and
    // a thing in a room hides a face at one height and not a hand lower
    private static readonly ActorBuild Woman = new(1.55, 0.148, 1.145, 0.45), Man = new(1.66, 0.185, 1.26, 0.45), Big = new(1.727, 0.222, 1.31, 0.46);
    private static readonly ActorBuild[] Between = [new(1.532, 0.136, 1.133, 0.45), new(1.59, 0.17, 1.19, 0.45), new(1.695, 0.2, 1.28, 0.45)];

    private static Choreography[] Staged(CutsceneDef film) =>
    [
        new(film, [.. film.Actors.Select(a => a.Female ? Woman : Man)]), new(film, [.. film.Actors.Select(_ => Woman)]),
        new(film, [.. film.Actors.Select(_ => Big)]), .. Between.Select(b => new Choreography(film, [.. film.Actors.Select(_ => b)])),
    ];

    /// <summary>The film with a picture of the speaker wherever a shot lost them.</summary>
    public static CutsceneDef Keep(CutsceneDef film, IReadOnlyDictionary<string, SetSight>? rooms = null)
    {
        // the opening films keep their cuts: only the picture of a shot may change
        var fixedCuts = film.Id.StartsWith("opening-", StringComparison.Ordinal);
        var room = film.Set is null ? null : rooms?.GetValueOrDefault(film.Set);
        var given = new HashSet<(double, int)>();
        var input = film;
        while (true)
        {
            var staged = Staged(film);
            (int Shot, int Line) next = staged.SelectMany(s => Broken(film, s, room)).Where(b => !given.Contains((film.Shots[b.Shot].T, b.Line))).DefaultIfEmpty((Shot: -1, Line: -1)).First();
            if (next.Shot < 0) return ReferenceEquals(film, input) || fixedCuts ? film : Recover(input, film);
            given.Add((film.Shots[next.Shot].T, next.Line));
            if (Mend(film, staged, next.Shot, next.Line, room, fixedCuts) is { } mended) film = mended;
        }
    }

    // a thing that lost its picture to a speaker gets it back in a shot that carries no line
    private static CutsceneDef Recover(CutsceneDef input, CutsceneDef film)
    {
        var unseen = Coverage.Unseen(film, new Choreography(film)).Count;
        if (unseen <= Coverage.Unseen(input, new Choreography(input)).Count) return film;
        for (var i = 1; i < film.Shots.Length; i++)
        {
            var staged = new Choreography(film);
            if (Enumerable.Range(0, film.Lines.Length).Any(l => Speaks(film, staged, i, l) is not null)) continue;
            foreach (var old in input.Shots)
            {
                var back = film with { Shots = [.. film.Shots.Select((s, n) => n == i ? old with { T = s.T } : s)] };
                if (Coverage.Unseen(back, new Choreography(back)).Count < unseen) return back;
            }
        }
        return film;
    }

    private static CutsceneDef? Mend(CutsceneDef film, Choreography[] all, int shot, int line, SetSight? room, bool fixedCuts)
    {
        var staged = all[0];
        if (Speaks(film, staged, shot, line) is not var (actor, from, to)) return null;
        var old = film.Shots[shot];
        var end = shot + 1 < film.Shots.Length ? film.Shots[shot + 1].T : film.Duration;
        // a shot that carries only this speaker is replaced as a whole, else only its part of the line
        var shared = Enumerable.Range(0, film.Lines.Length)
            .Any(l => film.Lines[l].Actor != film.Lines[line].Actor && Speaks(film, staged, shot, l) is not null);
        // a new cut within a shot comes a moment after the line starts
        // whoever spoke before in this shot keeps their picture
        var start = !shared || from - old.T < Carries ? old.T : to - from >= Carries + 0.5 ? from + 0.45 : from;
        // a picture cut in over the line (of a thing, say) comes back once the line is said, where there is time
        var said = film.Lines[line].At + film.Lines[line].Dur + 0.05;
        var back = shared ? to + 0.1 : old.T > film.Lines[line].At && end - said >= Coverage.ShortestShot ? said : end;
        if (film.Lines.Any(l => Math.Abs(l.At - back) <= 0.35)) back += 0.45;
        if (end - back < Coverage.ShortestShot) back = end;
        var wide = Coverage.IsWide(film, staged, shot);
        var candidates = Candidates(film, staged, actor, (from + to) / 2, wide).ToList();
        // a picture that showed the place goes on doing so where one can
        var unseen = Coverage.Unseen(film, staged).Count;
        var passes = (wide ? candidates.Select(c => (c, KeepWide: true, KeepThings: true, Misses: 0)) : [])
            .Concat(candidates.Select(c => (c, false, true, 0)))
            .Concat(candidates.Select(c => (c, false, true, 1)))
            .Concat(candidates.Select(c => (c, false, false, 0)))
            // a crowd that walks: a moment at the edge of the shot may be hidden
            .Concat(candidates.Select(c => (c, false, false, 1)));
        foreach (var (candidate, keepWide, keepThings, allowed) in passes)
        {
            var shots = film.Shots.ToList();
            var picture = candidate with { T = start, Light = old.Light, Instead = old.Instead ?? old };
            if (start == old.T) shots[shot] = picture;
            else shots.Insert(shot + 1, picture);
            if (back < end) shots.Insert(shots.IndexOf(picture) + 1, old with { T = back });
            var changed = film with { Shots = [.. shots] };
            if (fixedCuts && !changed.Shots.Select(s => (s.T, s.Shot)).SequenceEqual(film.Shots.Select(s => (s.T, s.Shot)))) continue;
            var at = shots.IndexOf(picture);
            if (keepWide && !Coverage.IsWide(changed, new Choreography(changed), at)) continue;
            if (Staged(changed).All(there => Speaks(changed, there, at, line) is var (who, a, b) && Misses(changed, there, who, a, b, room) <= allowed)
                && (!keepThings || Coverage.Unseen(changed, new Choreography(changed)).Count <= unseen)) return changed;
        }
        return null;
    }

    // close on the face first, then from further round and from higher up
    private static IEnumerable<ShotDef> Candidates(CutsceneDef film, Choreography staged, int actor, double t, bool wide)
    {
        var name = new Ref(null, film.Actors[actor].Id, null);
        // a room has walls: the camera stays near
        ReadOnlySpan<double> far = film.Set is null ? [1.5, 2.2, 3.2] : [1.3, 1.8];
        var shots = new List<ShotDef>();
        var head = staged.Head(actor, t).At;
        var facing = staged.Actor(actor, t).Facing;
        void Around(double dist, double rise, double fov)
        {
            foreach (var turn in (ReadOnlySpan<double>)[0.3, -0.3, 0.8, -0.8, 1.3, -1.3, 1.9, -1.9, 2.6, -2.6])
                shots.Add(new ShotDef
                {
                    Shot = "cut", At = new Ref(null, null, [head.F + Math.Cos(facing + turn) * dist, head.S + Math.Sin(facing + turn) * dist, head.H + rise]),
                    Look = name, Fov = fov,
                });
        }
        // a picture that showed the place goes on doing so
        if (wide)
            foreach (var rise in (ReadOnlySpan<double>)[1.2, 2.2, 3.2])
                foreach (var dist in film.Set is null ? (double[])[5.5, 7, 9] : [2.8, 3.2])
                    Around(dist, rise, 56);
        foreach (var dist in far)
            foreach (var side in (ReadOnlySpan<double>)[0.2, -0.2, 0.7, -0.7])
                shots.Add(new ShotDef { Shot = "close", Target = name, Dist = dist, Side = side, Fov = 34 });
        foreach (var rise in (ReadOnlySpan<double>)[0.15, 0.7])
            foreach (var dist in far)
                Around(dist, rise, 38);
        // a full room: nearer still, or from above
        foreach (var rise in (ReadOnlySpan<double>)[0.15, 0.5, 0.9])
            foreach (var dist in (ReadOnlySpan<double>)[1.0, 0.75])
                Around(dist, rise, 46);
        return shots;
    }
}
