using System.Text.Json;
using Gde.Core;
using Gde.Football;

namespace Gde.Activities;

/// <summary>Who takes part: only the starter, every invited player with an own run ranked at the end, or all in one team.</summary>
public enum Together { Solo, Compete, Team }

public enum Payout
{
    None,
    PerMedal,        // Prizes[medal] for every run
    PerRun,          // Premium for every finished run
    FromBronze,      // Premium from bronze up
    NewSteps,        // Prizes[m] once for every medal tier newly reached
    FirstMedal,      // Prizes[medal] only for the first medal on this record
    DailyGold,       // carbid: full gold once a day, otherwise a small prize per medal
    DailyMedal,      // Prizes[medal] once a day: the shift bonus of the snack wagon
}

/// <summary>One activity, as data. Player text: activities.{Id}.title and .goal.</summary>
public sealed record ActivityDefinition
{
    public required string Id { get; init; }
    public required string Category { get; init; }
    public required string Rules { get; init; }
    public string? Route { get; init; }
    public Together Together { get; init; } = Together.Solo;
    public int MaxPlayers { get; init; } = 4;
    public double X { get; init; } = double.NaN;
    public double Y { get; init; } = double.NaN;
    public double Reach { get; init; } = 40;
    public long Fee { get; init; }
    public int Laps { get; init; } = 1;
    /// <summary>Length of a timed round in seconds; 0 is no limit.</summary>
    public double Duration { get; init; }
    public bool LowerIsBetter { get; init; }
    public double[]? Medals { get; init; }
    public Payout Payout { get; init; }
    public long Premium { get; init; }
    public long[] Prizes { get; init; } = [];
    /// <summary>Prize per place in a contest of two or more players; also against the computer without <see cref="RivalPrizes"/>.</summary>
    public long[] PlacePrizes { get; init; } = [];
    /// <summary>Prize per place for one player against computer drivers.</summary>
    public long[] RivalPrizes { get; init; } = [];
    /// <summary>Experience by medal (0 is practice); replaces <see cref="Xp"/>.</summary>
    public int[] XpByMedal { get; init; } = [];
    public string? Trade { get; init; }
    public int Xp { get; init; }
    /// <summary>Activity whose gold opens this one (the second layer).</summary>
    public string? RequiresGold { get; init; }
    /// <summary>A side line that opens when the player finished the story.</summary>
    public bool AfterStory { get; init; }

    public TextKey Title => new($"activities.{Id}.title");
    public TextKey Goal => new($"activities.{Id}.goal");

    public int MedalFor(double score, Difficulty difficulty) => MedalFor(score, Difficulties.Target(difficulty));

    /// <summary>The score a medal asks for at this level.</summary>
    public double Threshold(int medal, double factor) =>
        // a negative golf threshold moves towards zero when the difficulty relaxes
        LowerIsBetter ? (Medals![medal] < 0 ? Medals[medal] / factor : Medals[medal] * factor) : Medals![medal] / factor;

    /// <summary>The first medal this score does not reach and how much is still needed; null when all three are reached.</summary>
    public (int Medal, double Needed)? NextMedal(double score, double factor)
    {
        if (Medals is null) return null;
        for (var i = 0; i < Medals.Length; i++)
        {
            var at = Threshold(i, factor);
            if (LowerIsBetter ? score > at + 1e-9 : score < at - 1e-9) return (i + 1, Math.Abs(score - at));
        }
        return null;
    }

    public int MedalFor(double score, double factor)
    {
        if (Medals is null) return 0;
        var medal = 0;
        for (var i = 0; i < Medals.Length; i++)
        {
            var at = Threshold(i, factor);
            if (LowerIsBetter ? score <= at + 1e-9 : score >= at - 1e-9) medal = i + 1;
        }
        return medal;
    }
}

public sealed record Spot(double X, double Y);
public sealed record Circle(double X, double Y, double R);
public sealed record DiscHole(Spot Tee, Spot Basket, int Par);
public sealed record PuttHole(Spot Tee, Spot Cup, int Par, double SlopeDir, double SlopeMag, Circle[] Bunkers, Circle[] Water);
public sealed record Route(double Radius, Spot[] Points);
public sealed record Courses(DiscHole[] Discgolf, PuttHole[] Pitchputt, Dictionary<string, Route> Routes);
public sealed record FishSpecies(string Id, double Kg, double Window, int Rarity, string? Time, bool Rain);
public sealed record FishData(string[] Waters, Dictionary<string, Dictionary<string, double>> Tables, FishSpecies[] Species);
public sealed record CollectionItem(string Id, double? X = null, double? Y = null, double? Radius = null, double? Depth = null, long Reward = 0, string? Time = null, string? Anchor = null);
public sealed record CollectionSet(double Radius, CollectionItem[] Items, bool Dive = false, long AllBonus = 0);

/// <summary>The one register of activities with their courses and collections.</summary>
public sealed class ActivityData
{
    private static readonly JsonSerializerOptions Options = new()
    {
        PropertyNameCaseInsensitive = true,
        Converters = { new System.Text.Json.Serialization.JsonStringEnumConverter() },
    };

    private readonly Dictionary<string, ActivityDefinition> _byId = new(StringComparer.Ordinal);

    public IReadOnlyList<ActivityDefinition> All { get; }
    public Courses Courses { get; }
    public FishData Fish { get; }
    /// <summary>Set by <see cref="Load"/> from the football folder next to the activities.</summary>
    public FootballData? Football { get; set; }
    /// <summary>The flight lessons, in the order of the activity's option.</summary>
    public Lesson[] Lessons { get; set; } = [];
    /// <summary>The lanes of each midget golf, by the id of its activity.</summary>
    public Dictionary<string, MidgetLane[]> Midget { get; set; } = [];
    public ActivityBanter? Banter { get; set; }
    /// <summary>The measured places to dive (game/duikplekken.json), each with finds on the bottom.</summary>
    public Spot[] DiveSpots { get; set; } = [];
    public IReadOnlyDictionary<string, CollectionSet> Collections { get; }

    public ActivityData(string activitiesJson, string coursesJson, string fishJson, string collectionsJson)
    {
        All = Read<ActivityDefinition[]>(activitiesJson);
        foreach (var a in All)
            if (!_byId.TryAdd(a.Id, a)) throw new InvalidDataException($"duplicate activity {a.Id}");
        Courses = Read<Courses>(coursesJson);
        Fish = Read<FishData>(fishJson);
        Collections = Read<Dictionary<string, CollectionSet>>(collectionsJson);
    }

    public static ActivityData Load(string directory)
    {
        string File(string name) => System.IO.File.ReadAllText(Path.Combine(directory, name));
        var data = new ActivityData(File("activities.json"), File("courses.json"), File("fish.json"), File("collections.json"));
        data.Lessons = Read<Lesson[]>(File("lessons.json"));
        data.Midget = Read<Dictionary<string, MidgetLane[]>>(File("midget.json"));
        data.Banter = new ActivityBanter(File("banter.json"));
        data.DiveSpots = Read<Spot[]>(File("divespots.json"));
        var football = Path.Combine(directory, "..", "football");
        if (Directory.Exists(football)) data.Football = FootballData.Load(football);
        return data;
    }

    public ActivityDefinition? Find(string id) => _byId.GetValueOrDefault(id);

    private static T Read<T>(string json) => JsonSerializer.Deserialize<T>(json, Options) ?? throw new InvalidDataException("empty activity data");
}
