using System.Text.Json;

namespace Gde.Cutscenes;

/// <summary>A point local to the scene: forward, side, up.</summary>
public readonly record struct Point(double F, double S, double H);

/// <summary>An actor at one moment; angles in radians from forward towards side.</summary>
public readonly record struct ActorPose(Point At, double Facing, string Anim, double Gaze, double Sit, bool Visible, bool Speaking);

public readonly record struct PropPose(Point At, double Facing, bool Visible);

public readonly record struct CameraPose(Point At, Point Look, double Fov)
{
    /// <summary>Width of the picture over its height.</summary>
    public const double Aspect = 16.0 / 9;

    /// <summary>
    /// Where a point is in the picture: x and y run from -1 to 1 over the whole frame (the fov is vertical),
    /// depth is the distance along the view.
    /// </summary>
    public (double X, double Y, double Depth) Project(Point p)
    {
        double ff = Look.F - At.F, fs = Look.S - At.S, fh = Look.H - At.H;
        var length = Math.Max(1e-9, Math.Sqrt(ff * ff + fs * fs + fh * fh));
        (ff, fs, fh) = (ff / length, fs / length, fh / length);
        var flat = Math.Max(1e-9, Math.Sqrt(ff * ff + fs * fs));
        double rf = -fs / flat, rs = ff / flat;
        double uf = -rs * fh, us = rf * fh, uh = rs * ff - rf * fs;
        double f = p.F - At.F, s = p.S - At.S, h = p.H - At.H;
        var depth = f * ff + s * fs + h * fh;
        var half = Math.Tan(Fov * Math.PI / 360) * Math.Max(1e-9, depth);
        return ((f * rf + s * rs) / (half * Aspect), (f * uf + s * us + h * uh) / half, depth);
    }
}

/// <summary>
/// The measures of the figure that plays an actor, above its feet: centre and half height of the head standing,
/// the centre in the sit clip, and the height of the seat in that clip.
/// </summary>
public readonly record struct ActorBuild(double HeadY, double HeadHalf, double SitHeadY, double SeatContact)
{
    public static readonly ActorBuild Default = new(1.62, 0.15, 1.19, 0.45);
}

/// <summary>
/// Where everyone and the camera are at time t: a pure function of the staging (a port of compileScene
/// in game/js/cutscript.js), so every player who watches sees the same film.
/// </summary>
public sealed class Choreography
{
    private const double WalkSpeed = 1.4, EyeHeight = 1.55, CameraClear = 1.5, PropClear = 0.7;
    private const double UnderCeiling = 2.5, RideSeat = 0.85, WidestFov = 70, NearestHead = 0.45;
    // the part of the frame a head has to stay in; the black bars take a tenth above and below
    private const double SafeX = 0.92, SafeY = 0.78;

    private sealed record Segment(double T0, double T1, double[][] Points, double Speed, bool Run, bool Ride);
    private sealed record Motion(double T0, double T1, double[][] Path);
    private readonly record struct Key(double T, Ref? Face, double Heading);

    private sealed class ActorTrack
    {
        public required ActorDef Def;
        public readonly List<Segment> Walks = [];
        public readonly List<(double T, string Value)> Anims = [];
        public readonly List<(double T, Ref? Value)> Gazes = [];
        public readonly List<(double T, string? Value)> Carries = [];
        public readonly List<(double T, double Value)> Sits = [];
        public readonly List<(double T, bool Value)> Visible = [];
        public readonly List<Key> Faces = [];
    }

    private sealed class PropTrack
    {
        public required PropDef Def;
        public readonly List<Motion> Motions = [];
        public readonly List<(double T, double Value)> Spins = [], Bobs = [];
        public readonly List<(double T, bool Value)> Visible = [];
        public readonly List<(double T, string Actor)> Drops = [];
        public readonly List<(double T, string Value)> Anims = [];
    }

    private readonly CutsceneDef _def;
    private readonly ActorTrack[] _actors;
    private readonly PropTrack[] _props;
    private readonly Dictionary<string, int> _actorIndex = [], _propIndex = [];

    private readonly ActorBuild[] _builds;

    /// <param name="builds">The figures that play the actors, in their order; null for an average person.</param>
    public Choreography(CutsceneDef def, IReadOnlyList<ActorBuild>? builds = null)
    {
        _def = def;
        _builds = def.Actors.Select((_, i) => builds is null ? ActorBuild.Default : builds[i]).ToArray();
        _actors = def.Actors.Select(a => new ActorTrack { Def = a }).ToArray();
        _props = def.Props.Select(p => new PropTrack { Def = p }).ToArray();
        for (var i = 0; i < _actors.Length; i++) _actorIndex[_actors[i].Def.Id] = i;
        for (var i = 0; i < _props.Length; i++) _propIndex[_props[i].Def.Id] = i;
        foreach (var k in _actors)
        {
            k.Anims.Add((0, k.Def.Anim));
            k.Gazes.Add((0, k.Def.Gaze));
            k.Sits.Add((0, k.Def.Sit));
            k.Visible.Add((0, !k.Def.Hidden));
            k.Faces.Add(new Key(0, k.Def.Face, 0));
        }
        foreach (var p in _props) p.Visible.Add((0, !p.Def.Hidden));

        foreach (var c in def.Cues)
        {
            if (c.Actor is not null && _actorIndex.TryGetValue(c.Actor, out var a)) Add(_actors[a], c);
            else if (c.Prop is not null && _propIndex.TryGetValue(c.Prop, out var p)) Add(_props[p], c);
        }
        foreach (var k in _actors)
        {
            Arrivals(k);
            HandsFull(k);
        }
    }

    // who picks up a second thing puts the first one down; it does not jump back to where it came from
    private void HandsFull(ActorTrack k)
    {
        string? held = null;
        foreach (var (time, next) in k.Carries.OrderBy(c => c.T).ToArray())
        {
            if (next is not null && held is not null && held != next && _propIndex.TryGetValue(held, out var p)) _props[p].Drops.Add((time, k.Def.Id));
            held = next;
        }
    }

    /// <summary>Who has a prop in their hands at t: the one who took it last, or null.</summary>
    public int? CarrierOf(int prop, double t)
    {
        var id = _props[prop].Def.Id;
        int? found = null;
        var since = double.MinValue;
        for (var i = 0; i < _actors.Length; i++)
        {
            var carries = _actors[i].Carries;
            if (Last(carries, t) != id) continue;
            var taken = carries.Where(c => c.T <= t + 1e-9 && c.Value == id).Select(c => c.T).DefaultIfEmpty(carries[0].T).Max();
            if (taken > since) (found, since) = (i, taken);
        }
        return found;
    }

    /// <summary>The prop in an actor's hands at t, or null.</summary>
    public int? Carried(int actor, double t)
    {
        var held = Last(_actors[actor].Carries, t);
        return held is not null && _propIndex.TryGetValue(held, out var p) && CarrierOf(p, t) == actor ? p : null;
    }

    private static void Add(ActorTrack k, CueDef c)
    {
        if (c.Walk is { Length: > 0 })
        {
            var from = k.Walks.Count == 0 ? k.Def.At : k.Walks[^1].Points[^1];
            double[][] points = [from, .. c.Walk];
            var speed = c.Speed > 0 ? c.Speed : c.Anim == "run" ? 3.2 : WalkSpeed;
            k.Walks.Add(new Segment(c.T, c.T + Length(points) / speed, points, speed, c.Anim == "run", c.Ride));
        }
        else if (c.Anim is not null && c.Anim != "stop") k.Anims.Add((c.T, c.Anim));
        if (c.Gaze.ValueKind != JsonValueKind.Undefined)
            k.Gazes.Add((c.T, c.Gaze.ValueKind == JsonValueKind.Null ? null : c.Gaze.Deserialize<Ref>()));
        if (c.Face is not null) k.Faces.Add(new Key(c.T, c.Face, 0));
        if (c.Carry is not null)
        {
            // empty hands until the cue: without this the first thing taken up is held from the start
            if (k.Carries.Count == 0) k.Carries.Add((0, null));
            k.Carries.Add((c.T, c.Carry));
        }
        if (c.Drop is not null) k.Carries.Add((c.T, null));
        if (c.Sit is { } sit) k.Sits.Add((c.T, sit));
        if (c.Show is not null) k.Visible.Add((c.T, true));
        if (c.Hide is not null) k.Visible.Add((c.T, false));
    }

    private void Add(PropTrack p, CueDef c)
    {
        var height = p.Def.At[2];
        if (c.Move is not null && c.Dur > 0)
        {
            var from = p.Motions.Count == 0 ? p.Def.At : p.Motions[^1].Path[^1];
            p.Motions.Add(new Motion(c.T, c.T + c.Dur, [from, [c.Move[0], c.Move[1], c.Move.Length > 2 ? c.Move[2] : height]]));
        }
        if (c.Path is { Length: > 1 })
        {
            var path = c.Path.Select(q => new[] { q[0], q[1], q.Length > 2 ? q[2] : height }).ToArray();
            p.Motions.Add(new Motion(c.T, c.T + (c.Dur > 0 ? c.Dur : Length(path) / (c.Speed > 0 ? c.Speed : 3)), path));
        }
        if (c.Anim is not null) p.Anims.Add((c.T, c.Anim));
        if (c.Spin is { } spin) p.Spins.Add((c.T, spin));
        if (c.Bob is { } bob) p.Bobs.Add((c.T, bob));
        if (c.Show is not null) p.Visible.Add((c.T, true));
        if (c.Hide is not null) p.Visible.Add((c.T, false));
    }

    private void Arrivals(ActorTrack k)
    {
        // walking ends in the direction walked; a face cue given on the way holds on arrival
        var cues = k.Faces.Skip(1).ToArray();
        foreach (var s in k.Walks)
        {
            k.Faces.Add(new Key(s.T1, null, Along(s.Points, Length(s.Points)).Heading));
            var during = cues.LastOrDefault(f => f.T >= s.T0 && f.T < s.T1);
            if (during.Face is not null) k.Faces.Add(during with { T = s.T1 + 1e-6 });
        }
        var sorted = k.Faces.OrderBy(f => f.T).ToArray();
        k.Faces.Clear();
        k.Faces.AddRange(sorted);
        foreach (var drop in _def.Cues.Where(c => c.Actor == k.Def.Id && c.Drop is not null))
            if (_propIndex.TryGetValue(drop.Drop!, out var p) && !_props[p].Drops.Contains((drop.T, k.Def.Id))) _props[p].Drops.Add((drop.T, k.Def.Id));
    }

    public string? SpeakerAt(double t)
    {
        foreach (var l in _def.Lines)
            if (t >= l.At && t < l.At + l.Dur) return l.Actor;
        return null;
    }

    /// <summary>Who the speaker talks to: the previous other speaker, otherwise the next.</summary>
    private string? Addressee(double t, string me)
    {
        var current = -1;
        for (var i = 0; i < _def.Lines.Length; i++)
            if (_def.Lines[i].At <= t) current = i;
        for (var i = current - 1; i >= 0; i--)
            if (_def.Lines[i].Actor is { } a && a != me) return a;
        for (var i = current + 1; i < _def.Lines.Length; i++)
            if (_def.Lines[i].Actor is { } a && a != me) return a;
        return null;
    }

    private (Point At, Segment? Walk, double Heading) Walking(ActorTrack k, double t)
    {
        var p = k.Def.At;
        foreach (var s in k.Walks)
        {
            if (t >= s.T1) { p = s.Points[^1]; continue; }
            if (t >= s.T0)
            {
                var q = Along(s.Points, (t - s.T0) * s.Speed);
                return (new Point(q.F, q.S, 0), s, q.Heading);
            }
            break;
        }
        return (new Point(p[0], p[1], 0), null, 0);
    }

    private double Facing(ActorTrack k, double t)
    {
        var (_, walk, heading) = Walking(k, t);
        if (walk is not null) return heading;
        var i = 0;
        while (i + 1 < k.Faces.Count && k.Faces[i + 1].T <= t + 1e-9) i++;
        double Angle(Key key)
        {
            if (key.Face is null) return key.Heading;
            if (key.Face.Degrees is { } degrees) return degrees * Math.PI / 180;
            var o = PointOf(key.Face, key.T, raw: true);
            var me = Walking(k, key.T).At;
            return Math.Atan2(o.S - me.S, o.F - me.F);
        }
        var to = Angle(k.Faces[i]);
        if (i == 0 || k.Faces[i].Face is null) return to;
        var from = Angle(k.Faces[i - 1]);
        return from + Turn(from, to) * Smooth((t - k.Faces[i].T) / 0.5);
    }

    private Point PointOf(Ref? reference, double t, bool raw = false)
    {
        if (reference?.Point is { } v) return new Point(v[0], v[1], v.Length > 2 ? v[2] : 0);
        return PointOf(reference?.Name ?? "speaker", t, raw);
    }

    private Point PointOf(string name, double t, bool raw = false)
    {
        if (name == "speaker")
        {
            if (SpeakerAt(t) is { } speaker) return PointOf(speaker, t, raw);
            return _actors.Length > 1 ? Middle(PointOf(_actors[0].Def.Id, t, raw), PointOf(_actors[1].Def.Id, t, raw)) : PointOf(_actors[0].Def.Id, t, raw);
        }
        double? height = null;
        var at = name.LastIndexOf('@');
        if (at >= 0)
        {
            height = double.Parse(name.AsSpan(at + 1), System.Globalization.CultureInfo.InvariantCulture);
            name = name[..at];
        }
        if (name.StartsWith("mid:", StringComparison.Ordinal))
        {
            var comma = name.IndexOf(',');
            var mid = Middle(PointOf(name[4..comma], t, raw), PointOf(name[(comma + 1)..], t, raw));
            return height is { } h ? mid with { H = h } : mid;
        }
        var id = Strip(name);
        if (_actorIndex.TryGetValue(id, out var a)) return height is { } y ? Walking(_actors[a], t).At with { H = y } : Head(a, t).At;
        if (_propIndex.TryGetValue(id, out var p))
        {
            var prop = Prop(p, t, raw).At;
            return prop with { H = (height ?? 0.4) + prop.H };
        }
        return default;
    }

    public PropPose Prop(int index, double t) => Prop(index, t, raw: false);

    /// <summary>What a living prop (the cat) is doing; null for one that only lies there.</summary>
    public string? PropAnim(int index, double t) => Last(_props[index].Anims, t);

    /// <summary><paramref name="raw"/>: where it was put, not in a carrier's hands, so turning towards it cannot loop.</summary>
    private PropPose Prop(int index, double t, bool raw)
    {
        var k = _props[index];
        var at = new Point(k.Def.At[0], k.Def.At[1], k.Def.At[2]);
        var facing = k.Def.Face * Math.PI / 180;
        foreach (var m in k.Motions)
        {
            if (t >= m.T1) { at = new Point(m.Path[^1][0], m.Path[^1][1], m.Path[^1][2]); continue; }
            if (t >= m.T0)
            {
                var q = Along(m.Path, (t - m.T0) / (m.T1 - m.T0) * Length(m.Path));
                at = new Point(q.F, q.S, q.H);
                facing = q.Heading;
            }
            break;
        }
        foreach (var (time, actor) in k.Drops)
        {
            if (time > t + 1e-9) continue;
            var who = _actors[_actorIndex[actor]];
            var from = Walking(who, time).At;
            var direction = raw ? 0 : Facing(who, time);
            at = new Point(from.F + Math.Cos(direction) * 0.5, from.S + Math.Sin(direction) * 0.5, 0);
        }
        var visible = Last(k.Visible, t);
        if (!raw && CarrierOf(index, t) is { } carrier)
        {
            var who = _actors[carrier];
            (at, facing) = Held(k.Def, Walking(who, t).At, Facing(who, t));
            // what somebody has with them is gone when they are
            visible &= Last(who.Visible, t);
        }
        var spin = Last(k.Spins, t);
        if (spin != 0) facing += spin * Math.Tau * t;
        var bob = Last(k.Bobs, t);
        if (bob != 0) at = at with { H = at.H + Math.Sin(t * 5) * bob };
        return new PropPose(at, facing, visible);
    }

    // about where a held thing is, for the cameras; the view puts it in the hands of the figure itself
    private static (Point At, double Facing) Held(PropDef prop, Point feet, double facing)
    {
        var (width, height, length) = PropShapes.Size(prop.Kind, prop.Foot);
        var turned = facing;
        double ahead, right, bottom;
        switch (Carrying.Of(prop.Kind))
        {
            case CarryHold.Hanging:
                (ahead, right, bottom) = (0.05, -(0.24 + width / 2), Math.Max(0.02, 0.76 - height));
                break;
            case CarryHold.Hand:
                (ahead, right, bottom) = (0.3, 0.16, 1.15);
                break;
            default:
                // the long side across the body, and clear of the chest
                if (length > width)
                {
                    turned = facing + Math.PI / 2;
                    (width, length) = (length, width);
                }
                (ahead, right, bottom) = (Math.Max(0.36, 0.17 + length / 2), 0, Math.Min((prop.Low ? 0.95 : 1.05) - height / 2, 1.3 - height));
                break;
        }
        var (sin, cos) = Math.SinCos(facing);
        return (new Point(feet.F + cos * ahead - sin * right, feet.S + sin * ahead + cos * right, bottom), turned);
    }

    public ActorPose Actor(int index, double t)
    {
        var k = _actors[index];
        var (at, walk, _) = Walking(k, t);
        var facing = Facing(k, t);
        if (Mounted(k, t) is var (seat, heading)) (at, facing) = (seat, heading);
        var speaker = SpeakerAt(t);
        var speaking = speaker == k.Def.Id;
        var carrying = Last(k.Carries, t) is not null;
        var anim = Last(k.Anims, t)!;
        // a wave or a cheer happens once: it does not hang until the next cue (#1515, #1520)
        if (anim is "wave" or "cheer" or "nod" or "shake" or "shrug" or "point" or "laugh" or "punch" && t - k.Anims.FindLast(a => a.T <= t + 1e-9).T > (anim == "punch" ? 1.0 : Gesture)) anim = "idle";
        if (walk is not null) anim = walk.Ride ? "ride" : walk.Run ? "run" : "walk";
        else if (speaking && anim == "idle") anim = "talk";
        if (carrying && walk is null && anim == "idle") anim = "carry";
        if (carrying && walk is { Ride: false }) anim = walk.Run ? "run" : "carry";

        var gaze = 0.0;
        var target = Last(k.Gazes, t);
        if (target?.Name == "speaker")
        {
            var other = speaking ? Addressee(t, k.Def.Id) : speaker;
            target = other is null ? null : new Ref(null, other, null);
        }
        if (target is not null && target.Name != "camera")
        {
            var o = PointOf(target, t);
            gaze = Math.Clamp(Turn(facing, Math.Atan2(o.S - at.S, o.F - at.F)), -1, 1);
        }
        return new ActorPose(at, facing, anim, gaze, walk is null ? Last(k.Sits, t) : 0, Last(k.Visible, t), speaking);
    }

    /// <summary>The centre of an actor's head as it is at t, and half its height.</summary>
    public (Point At, double Half) Head(int index, double t)
    {
        var k = _actors[index];
        var build = _builds[index];
        var (at, walk, _) = Walking(k, t);
        if (Mounted(k, t) is var (ridden, _)) at = ridden;
        double? seat = walk is null ? Last(k.Sits, t) is > 0 and var sit ? sit : Last(k.Anims, t) == "ride" ? RideSeat : null : walk.Ride ? RideSeat : null;
        return (at with { H = at.H + (seat is { } top ? top - build.SeatContact + build.SitHeadY : build.HeadY) }, build.HeadHalf);
    }

    public bool Visible(int index, double t) => Last(_actors[index].Visible, t);

    private (Point At, double Facing)? Mounted(ActorTrack k, double t)
    {
        if (k.Def.On is not { } on || !_propIndex.TryGetValue(on, out var p)) return null;
        var prop = Prop(p, t);
        var at = k.Def.At;
        return (Offset(prop, at[0], at[1], at.Length > 2 ? at[2] : 0), prop.Facing + Turned(k, t));
    }

    // somebody in a seat turns in it: in the opening the face cues hold there too (to the window, to the neighbour)
    private double Turned(ActorTrack k, double t)
    {
        var seated = (k.Def.Face.Degrees ?? 0) * Math.PI / 180;
        if (!_def.Id.StartsWith("opening-", StringComparison.Ordinal)) return seated;
        var (from, to, since) = (seated, seated, 0.0);
        foreach (var key in k.Faces)
            if (key.T > 0 && key.T <= t && key.Face?.Degrees is { } degrees) (from, to, since) = (to, degrees * Math.PI / 180, key.T);
        return from + Turn(from, to) * Smooth((t - since) / 0.6);
    }

    // [forward, right, up] from a thing, as the staging counts it
    private static Point Offset(PropPose from, double forward, double right, double up) =>
        Beside(from.At, from.Facing, forward, right, from.At.H + up);

    /// <summary>The prop a seat shot sits in, or null for any other shot.</summary>
    public PropPose? Seat(double t)
    {
        var sh = _def.Shots[ShotIndex(t)];
        return sh.Shot == "seat" && _propIndex.TryGetValue(Strip(sh.Target?.Name ?? ""), out var p) ? Prop(p, t) : null;
    }

    /// <summary>Is the screen black (a shot of type "black": only the voice)?</summary>
    public bool Black(double t) => _def.Shots[ShotIndex(t)].Shot == "black";

    public int ShotIndex(double t)
    {
        var i = 0;
        while (i + 1 < _def.Shots.Length && _def.Shots[i + 1].T <= t + 1e-9) i++;
        return i;
    }

    public CameraPose Camera(double t)
    {
        var i = ShotIndex(t);
        var sh = _def.Shots[i];
        var end = i + 1 < _def.Shots.Length ? _def.Shots[i + 1].T : _def.Duration;
        var u = Math.Clamp((t - sh.T) / Math.Max(0.05, end - sh.T), 0, 1);
        Point pos = default, look = default;
        var fov = sh.Fov ?? 46;
        var target = Strip(sh.Target?.Name ?? "speaker");
        // from a seat of a prop, looking ahead; the lens goes where the prop goes and nothing pushes it
        if (Seat(t) is { } ride)
        {
            var eye = sh.At?.Point ?? [0, 0, 1.3];
            var from = Offset(ride, eye[0], eye[1], eye[2]);
            var ahead = sh.Look?.Point is { } to ? Offset(ride, to[0], to[1], to[2]) : Offset(ride, eye[0] + 6, eye[1], eye[2] - (sh.H ?? 0.5));
            return new CameraPose(from, ahead, fov);
        }
        switch (sh.Shot)
        {
            case "cut":
                pos = PointOf(sh.At, t);
                look = PointOf(sh.Look, t);
                break;
            case "dolly" or "crane" or "handheld":
            {
                var k = Smooth(u);
                double[] a = sh.FromPoint!, b = sh.To!;
                pos = new Point(Lerp(a[0], b[0], k), Lerp(a[1], b[1], k), Lerp(a[2], b[2], k));
                look = PointOf(sh.Look ?? sh.Target, t);
                if (sh.Shot == "handheld")
                {
                    var amount = sh.Amount ?? 0.035;
                    pos = new Point(pos.F + Math.Sin(t * 2.7) * amount, pos.S + Math.Sin(t * 3.1 + 1.2) * amount, pos.H + Math.Sin(t * 2.2 + 0.4) * amount * 0.6);
                }
                break;
            }
            case "orbit":
            {
                var c = PointOf(sh.Target, t);
                var a = (sh.Start ?? 0) * Math.PI / 180 + (sh.Sweep ?? 60) * Math.PI / 180 * u;
                var radius = sh.Radius ?? 3;
                var h = Lerp(sh.H0 ?? 2, sh.H1 ?? sh.H0 ?? 2, Smooth(u));
                pos = new Point(c.F + Math.Cos(a) * radius, c.S + Math.Sin(a) * radius, h);
                look = sh.Look is null ? c : PointOf(sh.Look, t);
                break;
            }
            case "follow" or "tracking" when _actorIndex.TryGetValue(target, out var who):
            {
                var p = Walking(_actors[who], t).At;
                var af = Facing(_actors[who], t);
                var tracking = sh.Shot == "tracking";
                var d = sh.Dist ?? (tracking ? 4.2 : 3.2);
                pos = Beside(p, af, -d, sh.Side ?? (tracking ? 1.5 : 0.6), sh.H ?? (tracking ? 1.6 : 1.7));
                look = tracking ? p with { H = EyeHeight - 0.15 } : Beside(p, af, 1.5, 0, EyeHeight - 0.15);
                fov = sh.Fov ?? (tracking ? 40 : 46);
                break;
            }
            case "close" or "reaction":
            {
                var close = sh.Shot == "close";
                var c = PointOf(sh.Target, t);
                var af = _actorIndex.TryGetValue(target == "speaker" ? SpeakerAt(t) ?? "" : target, out var who) ? Facing(_actors[who], t) : 0;
                pos = Beside(c, af, sh.Dist ?? (close ? 1.2 : 1.8), sh.Side ?? (close ? 0.18 : 0.4), c.H + (sh.HEye ?? 0.12));
                look = c with { H = c.H + 0.02 };
                fov = sh.Fov ?? (close ? 30 : 36);
                break;
            }
            case "ots":
            {
                var from = Strip(sh.From ?? "speaker");
                if (from == "speaker") from = SpeakerAt(t) ?? _actors[0].Def.Id;
                var who = _actors[_actorIndex.GetValueOrDefault(from)];
                var a = Walking(who, t).At;
                var c = PointOf(sh.Target, t);
                pos = Beside(a, Facing(who, t), -(sh.Dist ?? 1.1), sh.Side ?? 0.55, EyeHeight + 0.12);
                look = c with { H = c.H + 0.02 };
                fov = sh.Fov ?? 38;
                break;
            }
            case "insert":
            {
                var c = PointOf(sh.At ?? sh.Target, t);
                var angle = (sh.Angle ?? 0) * Math.PI / 180;
                var d = sh.Dist ?? 1.1;
                pos = new Point(c.F - Math.Cos(angle) * d, c.S - Math.Sin(angle) * d, c.H + (sh.HEye ?? -0.05));
                look = sh.Look is null ? c : PointOf(sh.Look, t);
                fov = sh.Fov ?? 32;
                break;
            }
            case "push":
            {
                var c = PointOf(sh.Target, t);
                var id = sh.Target?.Name is { } n ? Strip(n.Split('@')[0]) : "";
                var facing = _actorIndex.TryGetValue(id, out var who) ? Facing(_actors[who], t) : (sh.Face ?? 0) * Math.PI / 180;
                var a = facing + (sh.Angle ?? 0) * Math.PI / 180;
                var k = sh.Ease switch { "in" => u * u, "out" => 1 - (1 - u) * (1 - u), "lin" => u, _ => Smooth(u) };
                var d = Lerp(sh.D0 ?? 3, sh.D1 ?? sh.D0 ?? 3, k);
                pos = new Point(c.F + Math.Cos(a) * d, c.S + Math.Sin(a) * d, Lerp(sh.H0 ?? 1.5, sh.H1 ?? sh.H0 ?? 1.5, k));
                look = c with { H = sh.LookH ?? c.H };
                fov = Lerp(sh.Fov0 ?? sh.Fov ?? 38, sh.Fov1 ?? sh.Fov0 ?? sh.Fov ?? 38, k);
                break;
            }
            default:
                pos = new Point(-4, 2, 2);
                look = PointOf("speaker", t);
                break;
        }
        if (sh.Shake > 0)
            pos = new Point(pos.F + Math.Sin(t * 1.3) * sh.Shake, pos.S + Math.Sin(t * 1.9 + 2) * sh.Shake, pos.H + Math.Sin(t * 1.7 + 1) * sh.Shake * 0.6);
        // the camera never stands inside a person or a thing
        if (_def.Set != "keuken")
        {
            if (pos.H < 2.4)
                foreach (var k in _actors)
                    if (Last(k.Visible, t)) pos = PushOut(pos, look, Walking(k, t).At, CameraClear);
            for (var p = 0; p < _props.Length; p++)
            {
                var q = Prop(p, t);
                if (!q.Visible) continue;
                var foot = _props[p].Def.Foot;
                var top = q.At.H + (foot is null ? 1.4 : foot[2] + 0.3);
                if (pos.H > top || pos.H < q.At.H - 0.3) continue;
                pos = PushOut(pos, look, q.At, foot is null ? PropClear : Math.Max(foot[0], foot[1]) / 2 + PropClear);
            }
        }
        var camera = Frame(sh, t, new CameraPose(Below(pos), look, fov));
        return camera with { At = Below(camera.At) };
    }

    // a camera above the ceiling of a room shows nothing but that ceiling
    private Point Below(Point p) => _def.Set is null or "flat" or "oudwoude" or "garage" || p.H <= UnderCeiling ? p : p with { H = UnderCeiling };

    /// <summary>
    /// The actors this shot is about, by whose head has to be in the picture: none when it looks at a point,
    /// at a thing or low on a person (hands, feet).
    /// </summary>
    public IReadOnlyList<int> Subjects(int shot, double t)
    {
        var sh = _def.Shots[shot];
        var reference = sh.Shot switch
        {
            "cut" => sh.Look,
            "dolly" or "crane" or "handheld" or "orbit" => sh.Look ?? sh.Target,
            "insert" => sh.Look ?? sh.At ?? sh.Target,
            _ => sh.Target,
        };
        if (reference is null && sh.Shot is "close" or "reaction" or "ots" or "push" or "follow" or "tracking") reference = new Ref(null, "speaker", null);
        var found = new List<int>();
        if (reference?.Name is { } name) Named(name, t, found);
        found.RemoveAll(i => !Visible(i, t));
        return found;
    }

    private void Named(string name, double t, List<int> found)
    {
        var at = name.LastIndexOf('@');
        if (at >= 0)
        {
            if (double.Parse(name.AsSpan(at + 1), System.Globalization.CultureInfo.InvariantCulture) < 1.1) return;
            name = name[..at];
        }
        if (name.StartsWith("mid:", StringComparison.Ordinal))
        {
            foreach (var part in name[4..].Split(',')) Named(part, t, found);
            return;
        }
        if (name == "speaker")
        {
            if (SpeakerAt(t) is { } speaker) name = speaker;
            else
            {
                for (var i = 0; i < Math.Min(2, _actors.Length); i++) found.Add(i);
                return;
            }
        }
        if (_actorIndex.TryGetValue(Strip(name), out var a)) found.Add(a);
    }

    /// <summary>Is there a head or a thing in the picture, so it does not show a bare wall?</summary>
    public bool ShowsSomething(CameraPose camera, double t)
    {
        bool In(Point p) => camera.Project(p) is var (x, y, depth) && depth > 0.2 && Math.Abs(x) < 1 && Math.Abs(y) < SafeY;
        for (var i = 0; i < _actors.Length; i++)
            if (Visible(i, t) && In(Head(i, t).At)) return true;
        for (var i = 0; i < _props.Length; i++)
            if (Prop(i, t) is { Visible: true } prop && In(prop.At)) return true;
        return false;
    }

    // turns, widens and backs off the camera of the staging until the heads it is about are whole in the picture
    private CameraPose Frame(ShotDef sh, double t, CameraPose camera)
    {
        var subjects = Subjects(ShotIndex(t), t).ToList();
        if (subjects.Count == 0 && _def.Set is not null && !ShowsSomething(camera, t))
        {
            Named("speaker", t, subjects);
            subjects.RemoveAll(i => !Visible(i, t));
            if (subjects.Count == 0)
                for (var i = 0; i < _actors.Length && subjects.Count == 0; i++)
                    if (Visible(i, t)) subjects.Add(i);
        }
        if (subjects.Count == 0) return camera;
        var points = new List<Point>();
        foreach (var i in subjects)
        {
            var (at, half) = Head(i, t);
            points.Add(at with { H = at.H + half });
            points.Add(at with { H = at.H - half });
        }
        for (var step = 0; step < 24; step++)
        {
            if (subjects.Any(i => Distance(camera.At, Head(i, t).At) < NearestHead)) { camera = Back(camera); continue; }
            if (points.All(p => camera.Project(p) is var (x, y, depth) && depth > 0.2 && Math.Abs(x) <= SafeX && Math.Abs(y) <= SafeY)) break;
            var aimed = Aim(camera, points);
            var tan = 0.0;
            foreach (var p in points)
            {
                var (x, y, depth) = aimed.Project(p);
                var scale = Math.Tan(aimed.Fov * Math.PI / 360);
                tan = depth <= 0.2 ? double.MaxValue : Math.Max(tan, Math.Max(Math.Abs(x) * scale / SafeX, Math.Abs(y) * scale / SafeY));
            }
            var needed = Math.Atan(tan * 1.02) * 360 / Math.PI;
            if (needed > Math.Max(WidestFov, camera.Fov)) { camera = Back(camera); continue; }
            camera = aimed with { Fov = Math.Max(camera.Fov, needed) };
            break;
        }
        return camera;
    }

    // looks at the middle of the angles under which the points are seen
    private static CameraPose Aim(CameraPose camera, List<Point> points)
    {
        double Yaw(Point p) => Math.Atan2(p.S - camera.At.S, p.F - camera.At.F);
        double Pitch(Point p) => Math.Atan2(p.H - camera.At.H, Math.Sqrt(Math.Pow(p.F - camera.At.F, 2) + Math.Pow(p.S - camera.At.S, 2)));
        var first = Yaw(points[0]);
        var turns = points.Select(p => Turn(first, Yaw(p))).ToArray();
        var yaw = first + (turns.Min() + turns.Max()) / 2;
        var pitches = points.Select(Pitch).ToArray();
        var pitch = (pitches.Min() + pitches.Max()) / 2;
        var reach = Math.Max(0.5, Distance(camera.At, camera.Look));
        var look = new Point(camera.At.F + Math.Cos(yaw) * Math.Cos(pitch) * reach, camera.At.S + Math.Sin(yaw) * Math.Cos(pitch) * reach, camera.At.H + Math.Sin(pitch) * reach);
        return camera with { Look = look };
    }

    private static CameraPose Back(CameraPose camera)
    {
        double f = camera.At.F - camera.Look.F, s = camera.At.S - camera.Look.S, h = camera.At.H - camera.Look.H;
        var length = Math.Max(1e-6, Math.Sqrt(f * f + s * s + h * h));
        var more = 0.25 / length;
        return camera with { At = new Point(camera.At.F + f * more, camera.At.S + s * more, camera.At.H + h * more) };
    }

    private static double Distance(Point a, Point b) => Math.Sqrt(Math.Pow(a.F - b.F, 2) + Math.Pow(a.S - b.S, 2) + Math.Pow(a.H - b.H, 2));

    private static Point PushOut(Point pos, Point look, Point from, double clear)
    {
        double df = pos.F - from.F, ds = pos.S - from.S, d = Math.Sqrt(df * df + ds * ds);
        if (d >= clear) return pos;
        if (d < 0.05)
        {
            (df, ds) = (pos.F - look.F, pos.S - look.S);
            d = Math.Sqrt(df * df + ds * ds);
            if (d == 0) d = 1;
        }
        return new Point(from.F + df / d * clear, from.S + ds / d * clear, pos.H);
    }

    private static Point Beside(Point p, double facing, double ahead, double side, double height) => new(
        p.F + Math.Cos(facing) * ahead + Math.Cos(facing + Math.PI / 2) * side,
        p.S + Math.Sin(facing) * ahead + Math.Sin(facing + Math.PI / 2) * side,
        height);

    private static Point Middle(Point a, Point b) => new((a.F + b.F) / 2, (a.S + b.S) / 2, (a.H + b.H) / 2);

    private static string Strip(string name) =>
        name.StartsWith("actor:", StringComparison.Ordinal) ? name[6..] : name.StartsWith("prop:", StringComparison.Ordinal) ? name[5..] : name;

    /// <summary>Seconds a wave or a cheer lasts.</summary>
    private const double Gesture = 2.4;

    private static T? Last<T>(List<(double T, T Value)> events, double t)
    {
        if (events.Count == 0) return default;
        var result = events[0].Value;
        foreach (var e in events)
        {
            if (e.T > t + 1e-9) break;
            result = e.Value;
        }
        return result;
    }

    private static double Lerp(double a, double b, double t) => a + (b - a) * t;

    private static double Smooth(double t)
    {
        t = Math.Clamp(t, 0, 1);
        return t * t * (3 - 2 * t);
    }

    private static double Turn(double from, double to) => Math.IEEERemainder(to - from, Math.Tau);

    private static double Length(double[][] points)
    {
        var total = 0.0;
        for (var i = 1; i < points.Length; i++) total += Math.Sqrt(Math.Pow(points[i][0] - points[i - 1][0], 2) + Math.Pow(points[i][1] - points[i - 1][1], 2));
        return total;
    }

    private static (double F, double S, double H, double Heading) Along(double[][] points, double distance)
    {
        for (var i = 1; i < points.Length; i++)
        {
            double[] a = points[i - 1], b = points[i];
            var length = Math.Sqrt(Math.Pow(b[0] - a[0], 2) + Math.Pow(b[1] - a[1], 2));
            if (distance > length && i < points.Length - 1) { distance -= length; continue; }
            var u = length > 0 ? Math.Clamp(distance / length, 0, 1) : 1;
            double from = a.Length > 2 ? a[2] : 0, to = b.Length > 2 ? b[2] : 0;
            return (Lerp(a[0], b[0], u), Lerp(a[1], b[1], u), Lerp(from, to, u), Math.Atan2(b[1] - a[1], b[0] - a[0]));
        }
        return (points[0][0], points[0][1], 0, 0);
    }
}
