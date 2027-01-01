using System.Text.Json;
using System.Text.Json.Serialization;

namespace Gde.Cutscenes;

// The staging of a film scene, as written by data-src/cutscenes/export.mjs. Positions are local to the
// scene's anchor: [f forward, s side, h up] in metres. Times are seconds from the start of the scene.

/// <summary>A number (degrees), a reference ("speaker", "actor:x", "mid:a,b@1.2", "x@1.4") or a local point.</summary>
[JsonConverter(typeof(RefConverter))]
public sealed record Ref(double? Degrees, string? Name, double[]? Point);

public sealed class RefConverter : JsonConverter<Ref>
{
    public override Ref? Read(ref Utf8JsonReader reader, Type type, JsonSerializerOptions options) => reader.TokenType switch
    {
        JsonTokenType.Number => new Ref(reader.GetDouble(), null, null),
        JsonTokenType.String => new Ref(null, reader.GetString(), null),
        JsonTokenType.StartArray => new Ref(null, null, JsonSerializer.Deserialize<double[]>(ref reader, options)),
        _ => throw new JsonException("expected a number, a string or a point"),
    };

    public override void Write(Utf8JsonWriter writer, Ref value, JsonSerializerOptions options) => throw new NotSupportedException();
}

public sealed record PlaceDef(double X, double Y, double Facing);

/// <summary>Where a film is played: a point in the world and the direction "forward" looks (radians, from +x towards +y).</summary>
/// <param name="Grounded">A film with a set that plays in a real building stands on its floor, not high above the town.</param>
public sealed record CutsceneSpot(double X, double Y, double Facing, bool Grounded = false);

/// <param name="Gap">The silence before this line that the film asks for, negative to talk into the one before.</param>
public sealed record LineCue(string Scene, int Line, double At, double Dur, string? Actor, double? Gap = null);

/// <param name="On">A prop the actor rides on: At is then [forward, right, up] from it and Face is relative to it.</param>
public sealed record ActorDef(string Id, double[] At, Ref Face, string Anim, double Sit, Ref? Gaze, string Shirt, bool Hidden, bool Female = false, string? On = null, bool Sport = false);

public sealed record PropDef(string Id, string Kind, double[] At, double Face, bool Hidden, double[]? Foot, bool Low);

public sealed record CueDef
{
    public double T { get; init; }
    public string? Actor { get; init; }
    public string? Prop { get; init; }
    public double[][]? Walk { get; init; }
    public double[][]? Path { get; init; }
    public double[]? Move { get; init; }
    public double Speed { get; init; }
    public double Dur { get; init; }
    public bool Ride { get; init; }
    public string? Anim { get; init; }
    public Ref? Face { get; init; }
    /// <summary>A JSON null ("stop looking") is different from an absent gaze.</summary>
    public JsonElement Gaze { get; init; }
    public string? Carry { get; init; }
    public string? Drop { get; init; }
    public double? Sit { get; init; }
    public bool? Show { get; init; }
    public bool? Hide { get; init; }
    public double? Bob { get; init; }
    public double? Spin { get; init; }
}

public sealed record ShotDef
{
    public double T { get; init; }
    public required string Shot { get; init; }
    public Ref? At { get; init; }
    public Ref? Look { get; init; }
    public Ref? Target { get; init; }
    public string? From { get; init; }
    public double[]? To { get; init; }
    public double[]? FromPoint { get; init; }
    public double? Fov { get; init; }
    public double? Fov0 { get; init; }
    public double? Fov1 { get; init; }
    public double? Radius { get; init; }
    public double? Start { get; init; }
    public double? Sweep { get; init; }
    public double? H { get; init; }
    public double? H0 { get; init; }
    public double? H1 { get; init; }
    public double? HEye { get; init; }
    public double? LookH { get; init; }
    public double? Dist { get; init; }
    public double? Side { get; init; }
    public double? D0 { get; init; }
    public double? D1 { get; init; }
    public double? Angle { get; init; }
    public double? Face { get; init; }
    public double? Amount { get; init; }
    public double Shake { get; init; }
    /// <summary>The shot of the staging this one replaces, for a place that has no room for it (<see cref="Coverage"/>).</summary>
    [JsonIgnore]
    public ShotDef? Instead { get; init; }
    public string? Ease { get; init; }
    /// <summary>The light of this shot over the light of the world; null keeps the world's.</summary>
    public ShotLight? Light { get; init; }
    /// <summary>Where the rain is heard from in this shot when the picture does not say so itself: a word of
    /// <see cref="Gde.Game.Audio.RainMix.Named"/> ("straat", "raam", "auto", ...).</summary>
    public string? Hear { get; init; }
}

/// <param name="At">Where a sound is heard, [f, s] as the actors; null is at the anchor.</param>
public sealed record FxDef(double T, string Fx, string? Text, string? Kind, double Dur, double Gain = 1, double[]? At = null);

public sealed record CutsceneDef
{
    public required string Id { get; init; }
    /// <summary>The story scenes this film plays, in order; all of them are finished when it ends.</summary>
    public required string[] Scenes { get; init; }
    public required double Duration { get; init; }
    /// <summary>The ambience bed of the scene: "stad", "dorp", ..., "binnen:kantoor"; null keeps what is heard at the place.</summary>
    public string? Ambience { get; init; }
    /// <summary>The music under the scene: "vol", "laag" or "uit" (game/js/sfx/cutmix.js).</summary>
    public string? Music { get; init; }
    public string? Set { get; init; }
    public PlaceDef? Place { get; init; }
    /// <summary>The film is played at its place wherever the player is; the world is loaded where it looks.</summary>
    public bool Travels { get; init; }
    public required LineCue[] Lines { get; init; }
    public required ActorDef[] Actors { get; init; }
    public required PropDef[] Props { get; init; }
    public required CueDef[] Cues { get; init; }
    public required ShotDef[] Shots { get; init; }
    public FxDef[] Fx { get; init; } = [];
    /// <summary>The film drives or flies over distances: everything follows the ground where it is.</summary>
    public bool Terrain { get; init; }
    /// <summary>The player sits in it: they look around and work the radio while it plays.</summary>
    public bool Interactive { get; init; }
}

public sealed class CutsceneLibrary
{
    private sealed record File_(int Format, CutsceneDef[] Cutscenes);

    private static readonly JsonSerializerOptions Json = new() { PropertyNameCaseInsensitive = true, Converters = { new ShotConverter() } };

    private readonly Dictionary<string, Lazy<CutsceneDef>> _byFirstScene = [];
    private readonly Lazy<CutsceneDef[]> _all;
    private readonly HashSet<string> _covered;

    public CutsceneDef[] All => _all.Value;

    /// <param name="direct">What is done to a film before it is shown, when it is first asked for: at the start of the
    /// game it would take seconds for all of them.</param>
    public CutsceneLibrary(IEnumerable<CutsceneDef> cutscenes, Func<CutsceneDef, CutsceneDef>? direct = null)
    {
        var films = cutscenes.Select(c => (c.Scenes, Film: new Lazy<CutsceneDef>(() => direct?.Invoke(c) ?? c))).ToArray();
        _all = new(() => [.. films.Select(f => f.Film.Value)]);
        _covered = [.. films.SelectMany(f => f.Scenes)];
        // every film of the game has scenes; one without could only be played by name
        foreach (var (scenes, film) in films.Where(f => f.Scenes.Length > 0)) _byFirstScene.TryAdd(scenes[0], film);
    }

    /// <summary>Whether this story scene is part of a film, as its first or a later one.</summary>
    public bool Covers(string scene) => _covered.Contains(scene);

    /// <summary>Drops a film staged for one playing, so the next one stands where the player is then.</summary>
    public void Forget(string scene)
    {
        if (!Covers(scene)) _byFirstScene.Remove(scene);
    }

    /// <summary>A film staged at run time.</summary>
    public void Add(CutsceneDef film) => _byFirstScene[film.Scenes[0]] = new(film);

    /// <summary>The film that starts with this story scene, or null when the scene is only spoken.</summary>
    public CutsceneDef? StartingWith(string scene) => _byFirstScene.GetValueOrDefault(scene)?.Value;

    public static CutsceneLibrary Parse(string json)
    {
        var file = JsonSerializer.Deserialize<File_>(json, Json) ?? throw new InvalidDataException("empty cutscene file");
        if (file.Format != 1) throw new InvalidDataException("unknown cutscene format");
        return new CutsceneLibrary(file.Cutscenes);
    }

    /// <summary>The films of all acts, with the coverage of <see cref="Coverage"/> over the exported staging.</summary>
    /// <param name="timed">Puts the directed film on the speech of its recordings (<see cref="FilmTiming"/>).</param>
    public static CutsceneLibrary Load(string directory, Func<CutsceneDef, CutsceneDef>? timed = null)
    {
        // the rooms lie beside the directory of the films, and are only read when a film is first directed
        var rooms = new Lazy<IReadOnlyDictionary<string, SetSight>>(() => SetSight.Load(Path.GetDirectoryName(Path.GetFullPath(directory))!));
        var files = Directory.GetFiles(directory, "cutscenes.act*.json").Order(StringComparer.Ordinal)
            .Select(f => (Opening: f.EndsWith("act1.json", StringComparison.Ordinal), Films: Parse(File.ReadAllText(f)).All)).ToArray();
        // the films of the first act keep their own rhythm
        var opening = files.Where(f => f.Opening).SelectMany(f => f.Films).Select(f => f.Id).ToHashSet();
        return new(files.SelectMany(f => f.Films), film =>
        {
            var directed = opening.Contains(film.Id) ? Coverage.Direct(film, rooms.Value) : Coverage.Rhythm(Coverage.Direct(film, rooms.Value));
            return timed?.Invoke(directed) ?? directed;
        });
    }
}

/// <summary>"from" is a point for a dolly and an actor for an over-the-shoulder shot.</summary>
internal sealed class ShotConverter : JsonConverter<ShotDef>
{
    private static readonly JsonSerializerOptions Plain = new() { PropertyNameCaseInsensitive = true };

    public override ShotDef Read(ref Utf8JsonReader reader, Type type, JsonSerializerOptions options)
    {
        var node = System.Text.Json.Nodes.JsonNode.Parse(ref reader)!.AsObject();
        if (node["from"] is System.Text.Json.Nodes.JsonArray from)
        {
            node.Remove("from");
            node["fromPoint"] = from;
        }
        return node.Deserialize<ShotDef>(Plain)!;
    }

    public override void Write(Utf8JsonWriter writer, ShotDef value, JsonSerializerOptions options) => throw new NotSupportedException();
}
