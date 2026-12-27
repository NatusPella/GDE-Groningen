using System.Text.Json;
using Gde.Core;

namespace Gde.Progress;

public enum GoalKind { Once, Stat, Set, Count }

public sealed record CategoryDef(string Id, string? HalfPiece = null, string? FullPiece = null)
{
    public TextKey Name => new("progress.category." + Id);
}

public sealed record AchievementDef(string Id, string Category, GoalKind Kind, string? Key = null, int Goal = 0,
    string? Unit = null, string? Piece = null, bool Hidden = false, bool Medal = false, bool Retired = false)
{
    public TextKey Title { get; } = new($"progress.ach.{Id}.title");
    public TextKey Description { get; } = new($"progress.ach.{Id}.desc");
}

public sealed record FeedSources(string[] Stats, string[] Sets, string[] Counts, string[] Ids)
{
    public bool Covers(AchievementDef a) => Ids.Contains(a.Id) || a.Kind switch
    {
        GoalKind.Stat => Stats.Contains(a.Key),
        GoalKind.Set => Sets.Contains(a.Key),
        GoalKind.Count => Counts.Contains(a.Key),
        _ => false,
    };
}

public sealed record Threshold(string Id, double At);

/// <summary>
/// What finishing one activity gives. Finished says when a run counts, because a failed one is announced too:
/// "always", "score" (above zero) or "result" (a record, medal or place).
/// </summary>
public sealed record ActivityFeed(string Finished, string[]? Done = null, string[]? Gold = null, string[]? First = null, string[]? Win = null,
    string[]? Stats = null, string? Ace = null, string? Clean = null, Threshold? Big = null, Threshold? Fast = null, bool Duel = false);

/// <summary>Species that complete the fish book, per water and in all.</summary>
public sealed record FishFeed(string[] All, string AllId, Dictionary<string, string[]> Waters, Dictionary<string, string> Species);

/// <summary>Which existing events feed what (feeds.json).</summary>
public sealed record Feeds(Dictionary<string, int> MissionSteps, Dictionary<string, string> FlawlessJobs, string[] StreakJobs,
    int LegendRounds, string[] MaxStats, string[] OwnStats,
    Dictionary<string, ActivityFeed> Activities, FishFeed Fish, FeedSources Fed, FeedSources Waiting);

/// <summary>All achievements, read from data-src/progress. Read-only while playing.</summary>
public sealed class ProgressCatalog
{
    private sealed record File(CategoryDef[] Categories, AchievementDef[] Achievements);

    private static readonly JsonSerializerOptions Options = new()
    {
        PropertyNameCaseInsensitive = true,
        UnmappedMemberHandling = System.Text.Json.Serialization.JsonUnmappedMemberHandling.Disallow,
        Converters = { new System.Text.Json.Serialization.JsonStringEnumConverter() },
    };

    private readonly Dictionary<string, AchievementDef> _byId = new(StringComparer.Ordinal);
    private readonly Dictionary<string, AchievementDef[]> _byStat, _bySet;

    private ProgressCatalog(File file, Feeds feeds)
    {
        Categories = file.Categories;
        Achievements = file.Achievements;
        Feeds = feeds;
        foreach (var a in Achievements)
        {
            if (!_byId.TryAdd(a.Id, a)) throw new InvalidDataException("duplicate achievement " + a.Id);
            if (!Categories.Any(c => c.Id == a.Category)) throw new InvalidDataException("unknown category " + a.Category);
            if (a.Kind != GoalKind.Once && (a.Key is null || a.Goal <= 0)) throw new InvalidDataException("achievement without goal " + a.Id);
        }
        _byStat = Group(GoalKind.Stat);
        _bySet = Group(GoalKind.Set);
        Counted = Achievements.Where(a => a.Kind == GoalKind.Count).ToArray();
        LiveMedalMissions = Enumerable.Range(1, 8).Where(n => _byId.TryGetValue($"m{n}_klaar", out var a) && !a.Retired).ToArray();

        Dictionary<string, AchievementDef[]> Group(GoalKind kind) =>
            Achievements.Where(a => a.Kind == kind).GroupBy(a => a.Key!).ToDictionary(g => g.Key, g => g.ToArray(), StringComparer.Ordinal);
    }

    public IReadOnlyList<CategoryDef> Categories { get; }
    public IReadOnlyList<AchievementDef> Achievements { get; }
    public IReadOnlyList<AchievementDef> Counted { get; }
    /// <summary>Numbers of the medal missions the story still plays.</summary>
    public IReadOnlyList<int> LiveMedalMissions { get; }
    public Feeds Feeds { get; }

    public AchievementDef? Find(string id) => _byId.GetValueOrDefault(id);
    public AchievementDef[] ForStat(string stat) => _byStat.GetValueOrDefault(stat) ?? [];
    public AchievementDef[] ForSet(string set) => _bySet.GetValueOrDefault(set) ?? [];

    public static ProgressCatalog Load(string directory)
    {
        T Get<T>(string name)
        {
            try { return JsonSerializer.Deserialize<T>(System.IO.File.ReadAllText(Path.Combine(directory, name)), Options) ?? throw new InvalidDataException(name + ": empty"); }
            catch (JsonException e) { throw new InvalidDataException($"{name}: {e.Message}", e); }
        }

        return new ProgressCatalog(Get<File>("achievements.json"), Get<Feeds>("feeds.json"));
    }
}
