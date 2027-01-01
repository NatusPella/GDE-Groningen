using System.Text.Json;

namespace Gde.Trailer;

/// <summary>One point of a camera path: seconds into the shot, eye and look as x, y of the map and height above the ground of the shot's focus.</summary>
public sealed record CameraKey(double T, double[] Eye, double[] Look, double Fov = 55);

/// <summary>Words on screen: keys of the text tables, never literals.</summary>
public sealed record TrailerCaption(double At, double Seconds, string Title, string? Kicker = null);

/// <summary>A recorded line: a file under game/ and the key of its subtitle.</summary>
public sealed record TrailerVoice(double At, string File, string? Subtitle = null);

/// <summary>The end card: it covers the picture, so a shot with a card needs no camera.</summary>
public sealed record TrailerCard(string Title, string Tagline);

/// <summary>
/// A vehicle of the shot's own, moved along a way at a steady speed: either points x, y (and height) or two ends of
/// a route by road. Start is how far along it is when the shot begins, in metres. Water puts it on the water level.
/// </summary>
public sealed record TrailerMover(
    string Model, double[][]? Path = null, double[]? Route = null, double Speed = 10, double Start = 0, string? Paint = null,
    bool Siren = false, bool Water = false, double Up = 0, bool Rider = false, int Player = 0, string? Name = null, double Size = 1, string? Look = null);

/// <summary>A figure of the shot's own: "tammo", "tessa" or a number for a passer-by, walking along points x, y.</summary>
public sealed record TrailerPerson(string Look, double[][] Path, double Speed = 1.3, double Start = 0, string? Action = null, string? Name = null);

/// <summary>
/// The camera rides with a mover: eye and look as metres ahead, to the right and up of it. EyeTo and LookTo are
/// where they have drifted to at the end of the shot.
/// </summary>
public sealed record TrailerFollow(int Mover, double[] Eye, double[] Look, double Fov = 55, double[]? EyeTo = null, double[]? LookTo = null);

/// <summary>A film of the story from a moment of it: its own camera, figures and voices.</summary>
public sealed record TrailerFilm(string Id, double From = 0);

/// <summary>A thing set up for one shot: a prop, its place on the map and which way it looks in degrees.</summary>
public sealed record TrailerProp(string Id, double X, double Y, double Angle = 0);

public sealed record TrailerShot(
    string Id, double Seconds, double Hour = 12, CameraKey[]? Camera = null, double[]? Focus = null,
    TrailerCaption[]? Captions = null, TrailerVoice[]? Voices = null, TrailerCard? Card = null,
    string? Weather = null, TrailerMover[]? Movers = null, TrailerPerson[]? People = null, TrailerFollow? Follow = null,
    TrailerFilm? Film = null, bool Traffic = true, TrailerProp[]? Props = null, int? Day = null,
    double? Sharp = null,
    /// <summary>Where the rain is heard from when the camera does not say so itself, e.g. "auto" for a camera in a car.</summary>
    string? Hear = null);

public readonly record struct CameraPose(double X, double Y, double Up, double LookX, double LookY, double LookUp, double Fov);

/// <summary>
/// The shot list of a trailer (data-src/trailer/*.json). The camera is a smooth curve through the keys, eased at
/// both ends of the shot. Plain data and arithmetic, so it is tested without the engine; the same list and time
/// always give the same picture.
/// </summary>
public sealed record TrailerPlan(TrailerShot[] Shots, int Fps = 30, double Warmup = 3, string? Music = null, double MusicDb = -6)
{
    private static readonly JsonSerializerOptions Options = new() { PropertyNameCaseInsensitive = true, UnmappedMemberHandling = System.Text.Json.Serialization.JsonUnmappedMemberHandling.Disallow };

    public static TrailerPlan Parse(string json) => JsonSerializer.Deserialize<TrailerPlan>(json, Options)!;

    public double Seconds => Shots.Sum(s => s.Seconds);

    public int Frames(TrailerShot shot) => (int)Math.Round(shot.Seconds * Fps);

    /// <summary>What is wrong with the list, for the developer; empty when it can be recorded.</summary>
    public IReadOnlyList<string> Validate()
    {
        var wrong = new List<string>();
        // above 60 for a film with motion blur: several frames are blended into one
        if (Fps is < 10 or > 240) wrong.Add("fps outside 10..240");
        if (Shots is not { Length: > 0 }) return [.. wrong, "no shots"];
        if (Shots[0].Camera is null && Shots[0].Focus is null) wrong.Add("the first shot needs a camera or a focus: it says where the world is loaded");
        var ids = new HashSet<string>();
        foreach (var shot in Shots)
        {
            void Bad(string what) => wrong.Add($"{shot.Id}: {what}");
            if (!ids.Add(shot.Id)) Bad("id used twice");
            if (shot.Seconds is < 0.5 or > 60) Bad("seconds outside 0.5..60");
            if (shot.Hour is < 0 or >= 24) Bad("hour outside 0..24");
            if (shot.Camera is null && shot.Card is null && shot.Follow is null && shot.Film is null) Bad("neither camera nor card");
            if ((shot.Follow is not null || shot.Film is not null) && shot.Focus is null) Bad("a follow or film shot needs a focus");
            if (shot.Follow is { } follow && (follow.Mover < -1 || follow.Mover >= (shot.Movers?.Length ?? 0))) Bad("follow without that mover");
            if (shot.Follow is { } ride && (ride.Eye is not { Length: 3 } || ride.Look is not { Length: 3 })) Bad("follow eye and look are ahead, right, up");
            foreach (var mover in shot.Movers ?? [])
                if (mover.Route is not { Length: 4 } && mover.Path is not { Length: >= 2 }) Bad("a mover needs a path of two points or a route x, y, x, y");
            foreach (var person in shot.People ?? [])
                if (person.Path is not { Length: >= 1 }) Bad("a person needs a path");
            if (shot.Focus is { Length: not 2 }) Bad("focus is x, y");
            var before = -1.0;
            foreach (var key in shot.Camera ?? [])
            {
                if (key.Eye is not { Length: 3 } || key.Look is not { Length: 3 }) Bad("eye and look are x, y, height");
                if (key.T <= before || key.T > shot.Seconds) Bad("camera times must rise and stay inside the shot");
                if (key.Fov is < 10 or > 120) Bad("fov outside 10..120");
                before = key.T;
            }
            if (shot.Camera is { Length: 0 }) Bad("empty camera path");
            foreach (var caption in shot.Captions ?? [])
                if (caption.At < 0 || caption.At + caption.Seconds > shot.Seconds + 1e-9) Bad("caption outside the shot");
            foreach (var voice in shot.Voices ?? [])
                if (voice.At < 0 || voice.At >= shot.Seconds) Bad("voice outside the shot");
        }
        return wrong;
    }

    /// <summary>The camera of a shot at a moment: Catmull-Rom through the keys, the whole shot eased in and out.</summary>
    public static CameraPose Pose(TrailerShot shot, double t)
    {
        var keys = shot.Camera!;
        var (first, last) = (keys[0].T, keys[^1].T);
        if (last > first)
        {
            var share = Math.Clamp((t - first) / (last - first), 0, 1);
            t = first + (last - first) * (share * share * (3 - 2 * share));
        }
        else t = first;
        var i = 0;
        while (i < keys.Length - 2 && t > keys[i + 1].T) i++;
        var j = Math.Min(i + 1, keys.Length - 1);
        var span = keys[j].T - keys[i].T;
        var u = span > 0 ? Math.Clamp((t - keys[i].T) / span, 0, 1) : 0;
        CameraKey a = keys[Math.Max(i - 1, 0)], b = keys[i], c = keys[j], d = keys[Math.Min(j + 1, keys.Length - 1)];
        double Curve(Func<CameraKey, double> of)
        {
            double p0 = of(a), p1 = of(b), p2 = of(c), p3 = of(d);
            return 0.5 * (2 * p1 + (p2 - p0) * u + (2 * p0 - 5 * p1 + 4 * p2 - p3) * u * u + (3 * p1 - p0 - 3 * p2 + p3) * u * u * u);
        }
        return new CameraPose(Curve(k => k.Eye[0]), Curve(k => k.Eye[1]), Curve(k => k.Eye[2]),
            Curve(k => k.Look[0]), Curve(k => k.Look[1]), Curve(k => k.Look[2]), Curve(k => k.Fov));
    }

    /// <summary>The point and the direction (radians, 0 east) a number of metres along points x, y (and height).</summary>
    public static (double X, double Y, double Up, double Heading) Along(IReadOnlyList<double[]> path, double metres)
    {
        static double Up(double[] p) => p.Length > 2 ? p[2] : 0;
        (double X, double Y, double U) At(double d)
        {
            for (var i = 1; i < path.Count; i++)
            {
                double[] a = path[i - 1], b = path[i];
                var length = Math.Sqrt((b[0] - a[0]) * (b[0] - a[0]) + (b[1] - a[1]) * (b[1] - a[1]));
                if (length > 0 && (d <= length || i == path.Count - 1))
                {
                    var u = d / length;
                    return (a[0] + (b[0] - a[0]) * u, a[1] + (b[1] - a[1]) * u, Up(a) + (Up(b) - Up(a)) * Math.Clamp(u, 0, 1));
                }
                d -= length;
            }
            return (path[0][0], path[0][1], Up(path[0]));
        }
        var here = At(metres);
        // the heading over a few metres, so a bend is taken smoothly
        var (back, ahead) = (At(Math.Max(0, metres - 4)), At(Math.Max(0, metres - 4) + 8));
        var heading = path.Count > 1 ? Math.Atan2(ahead.Y - back.Y, ahead.X - back.X) : 0;
        return (here.X, here.Y, here.U, heading);
    }

    /// <summary>Where the world is loaded and lives for a shot: as given, else where the camera first looks; a card keeps the place before it.</summary>
    public (double X, double Y) FocusOf(int shot)
    {
        while (shot > 0 && Shots[shot].Camera is null && Shots[shot].Focus is null) shot--;
        var at = Shots[shot];
        return at.Focus is { } set ? (set[0], set[1]) : (at.Camera![0].Look[0], at.Camera[0].Look[1]);
    }
}
