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

/// <summary>A thing set up for one shot: a prop, its place on the map and which way it looks in degrees.</summary>
public sealed record TrailerProp(string Id, double X, double Y, double Angle = 0);

public sealed record TrailerShot(
    string Id, double Seconds, double Hour = 12, CameraKey[]? Camera = null, double[]? Focus = null,
    TrailerCaption[]? Captions = null, TrailerVoice[]? Voices = null, TrailerCard? Card = null, TrailerProp[]? Props = null);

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
        if (Fps is < 10 or > 60) wrong.Add("fps outside 10..60");
        if (Shots is not { Length: > 0 }) return [.. wrong, "no shots"];
        if (Shots[0].Camera is null) wrong.Add("the first shot needs a camera: it says where the world is loaded");
        var ids = new HashSet<string>();
        foreach (var shot in Shots)
        {
            void Bad(string what) => wrong.Add($"{shot.Id}: {what}");
            if (!ids.Add(shot.Id)) Bad("id used twice");
            if (shot.Seconds is < 0.5 or > 60) Bad("seconds outside 0.5..60");
            if (shot.Hour is < 0 or >= 24) Bad("hour outside 0..24");
            if (shot.Camera is null && shot.Card is null) Bad("neither camera nor card");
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

    /// <summary>Where the world is loaded and lives for a shot: as given, else where the camera first looks; a card keeps the place before it.</summary>
    public (double X, double Y) FocusOf(int shot)
    {
        while (shot > 0 && Shots[shot].Camera is null && Shots[shot].Focus is null) shot--;
        var at = Shots[shot];
        return at.Focus is { } set ? (set[0], set[1]) : (at.Camera![0].Look[0], at.Camera[0].Look[1]);
    }
}
