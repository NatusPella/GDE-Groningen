using System.Text.Json;
using Gde.Core;

namespace Gde.Story;

/// <summary>
/// A line somebody says or the game tells one player, outside the story scenes: an instruction, talk on the road, a
/// context line. The presentation shows it and plays <see cref="Clip"/> (relative to game/) when there is one.
/// It stays on the machine of the player; nothing of it crosses the network.
/// </summary>
public sealed record SpokenLine(PlayerId Player, TextKey? Speaker, TextKey Text, string? Clip, double Seconds, SpokenKind Kind) : IEvent;

public enum SpokenKind { Instruction, Banter, Context }

// data-src/talk, written by tools/story/talk.mjs

public sealed record BeatDef(double After, string Text);

public sealed record BriefStage
{
    public int Stage { get; init; }
    public string? Say { get; init; }
    /// <summary>Instead of <see cref="Say"/> once the player took the vehicle over.</summary>
    public string? SayHijacked { get; init; }
    public string? Goal { get; init; }
    public string? Pressure { get; init; }
    public string? Outcome { get; init; }
    public string? Hint { get; init; }
    public string? Help { get; init; }
    public string? FarHint { get; init; }
    public string? Warn { get; init; }
    public string? Hit { get; init; }
    public string? Close { get; init; }
    public string? Lost { get; init; }
    public string[] Ticks { get; init; } = [];
    public BeatDef[] Beats { get; init; } = [];
    public Dictionary<string, string> Extra { get; init; } = [];
}

/// <summary>A line halfway a mission: at a stage, a route point or a time, after <see cref="Delay"/> seconds.</summary>
public sealed record MomentDef(string Speaker, string Text, int? Stage = null, int? Point = null, double? Time = null, double Delay = 0);

public sealed record SaidDef(string Speaker, string Text);

/// <summary>A row of the result card; "cost" always, the others belong to a tag of the run.</summary>
public sealed record RowDef(string Tag, string Label, string Text);

public sealed record MissionBrief
{
    public BriefStage[] Stages { get; init; } = [];
    /// <summary>Said at the start, beside the words of the first stage.</summary>
    public string? Say { get; init; }
    public MomentDef[] Moments { get; init; } = [];
    public string[] Intro { get; init; } = [];
    public string? Outro { get; init; }
    public string? HandBack { get; init; }
    public string[] Aftermath { get; init; } = [];
    public SaidDef? Verdict { get; init; }
    public RowDef[] Rows { get; init; } = [];

    public BriefStage? Stage(int index) => Array.Find(Stages, s => s.Stage == index);
}

public sealed record RecapDef(string Text, string? After = null);
public sealed record PartDef(string Id, string Title, string? Date, string? Why, RecapDef[] Recap, string[] Steps);
public sealed record ClueDef(string Step, string Kind, string Title, string Text);
public sealed record GrowDef(string After, string Text);
public sealed record FactDef(string Label, string Text, string? From = null);

public sealed record CharacterDef(string Id, string Name, string[] Speakers, string? Role, string? Bio, string? Quote, string? Relation,
    GrowDef[] Grows, FactDef[] Facts, bool Always = false, string? FirstStep = null);

public sealed record DiaryData(PartDef[] Parts, ClueDef[] Clues, CharacterDef[] Characters);

public sealed record TalkLine(string Text, string? Speaker = null, string? Clip = null, string? ClipTessa = null, double Seconds = 0, double? Gap = null);

public sealed record ExchangeDef(string Id, string Trigger, string[] Needs, string[] Until, TalkLine[] Lines, bool Soon = false);

public sealed record BanterData(ExchangeDef[] Exchanges, Dictionary<string, TalkLine[]> Reactions, Dictionary<string, string> Aliases);

public sealed class TalkContent
{
    private sealed record BriefFile(Dictionary<string, MissionBrief> Missions);
    private sealed record LineFile(Dictionary<string, TalkLine[]> Banks);

    private static readonly JsonSerializerOptions Json = new() { PropertyNameCaseInsensitive = true };

    public required IReadOnlyDictionary<string, MissionBrief> Missions { get; init; }
    public required DiaryData Diary { get; init; }
    public required BanterData Banter { get; init; }
    public required IReadOnlyDictionary<string, TalkLine[]> Banks { get; init; }

    /// <param name="directory">data-src/talk.</param>
    public static TalkContent Load(string directory)
    {
        T Read<T>(string name) => JsonSerializer.Deserialize<T>(File.ReadAllText(Path.Combine(directory, name)), Json)
            ?? throw new InvalidDataException($"empty {name}");
        return new TalkContent
        {
            Missions = Read<BriefFile>("briefing.json").Missions,
            Diary = Read<DiaryData>("diary.json"),
            Banter = Read<BanterData>("banter.json"),
            Banks = Read<LineFile>("lines.json").Banks,
        };
    }
}
