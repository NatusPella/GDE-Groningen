using System.Text.Json;
using Gde.Core;

namespace Gde.SideJobs;

public sealed record HelpDef(int Tip = 0, int Max = 3, double Range = 8);

/// <summary>One leg of a ride. At is a fixed point; otherwise a street point Dist metres from the previous one.</summary>
public sealed record StageDef(string Label, double[]? At = null, double[]? Dist = null, double Radius = 6, double Stop = 1.5,
    double Seconds = 0, int Count = 1, double PerLevel = 0, double Window = 0, bool Foot = false, bool Start = false, double WindowPerLevel = 0);

/// <summary>What wears the quality meter (starts at 100) down.</summary>
public sealed record WearDef(double Limit = 0, double PerSecondFast = 0, double Brake = 0, double PerBrake = 0,
    double Turn = 0, double PerTurn = 0, double PerBump = 0, double PerSecond = 0, double FailAt = 0, double Refill = 0,
    double LimitPerLevel = 0, double ComplaintSeconds = 0);

public sealed record TipTier(double Above, int Tip);

public sealed record PayDef(double Base = 0, double PerStage = 0, double PerQuality = 0, double PerMetre = 0, double PerTimeLeft = 0,
    double TipPerQuality = 0, double TipPerTimeLeft = 0, double QualityFactor = 0, double FlawlessAt = 95, TipTier[]? Tips = null);

public sealed record RideDef(StageDef[] Stages, PayDef Pay, WearDef? Wear = null, double Time = 0, double TimePerStage = 0, double TimeSpeed = 0,
    double TimePerLevel = 0);

public sealed record DeskDef(string Set, int Questions, double[]? NextDist = null, double PayBase = 0, double PerRight = 0, int TipAll = 0,
    double Seconds = 0, double SecondsPerLevel = 0, int MaxWrong = 0, double Radius = 5.5, bool Score = false, int Goal = 0,
    double[]? Alternate = null, double ReadSeconds = 0, int StreakTip = 0,
    double FastTip = 0, bool Attention = false, double GiveUp = 0);

/// <summary>Where a job with its own rules takes place. Points: piers; Dist: street points from one another.</summary>
public sealed record RulesDef(double[]? Dist = null, double[][]? Points = null, double Time = 0, double TimePerStage = 0, string[]? Labels = null);

public sealed record SideJobDef(string Id, string Kind, double[] Spot, string Family = "dienst", string? Vehicle = null, bool Night = false,
    bool Once = false, bool AllowWanted = false, bool NoShift = false, bool Tempo = true, HelpDef? Help = null, string? Field = null, RideDef? Ride = null, DeskDef? Desk = null, RulesDef? Rules = null)
{
    public WorldPos Start => new(Spot[0], Spot[1]);
}

/// <summary>A question: a prompt, options and the right one. Points is used by sets that collect a score instead.</summary>
public sealed record QuestionDef(string Prompt, string[] Options, int Right = 0, string[]? Facts = null, int Points = 0, string? Reply = null, string? Kind = null);

public sealed record Fare(string Id, string From, string[] To, bool Careful = false, bool Rush = false, bool Drunk = false);
public sealed record NamedPoint(string Id, double X, double Y);
public sealed record Cargo(string Id, string Kind, double[] Tons);
public sealed record SightDef(string Id, double X, double Y);

public sealed record RouteContent(NamedPoint[] Places, Fare[] Fares, NamedPoint[] Shops, NamedPoint[] Wards, NamedPoint[] BusStops, double[] BusLegs, Cargo[] Cargo);

public sealed class SideJobData
{
    private static readonly JsonSerializerOptions Options = new()
    {
        PropertyNameCaseInsensitive = true,
        RespectRequiredConstructorParameters = true,
        UnmappedMemberHandling = System.Text.Json.Serialization.JsonUnmappedMemberHandling.Disallow,
    };

    public required IReadOnlyDictionary<string, SideJobDef> Jobs { get; init; }
    public required IReadOnlyDictionary<string, QuestionDef[]> Questions { get; init; }
    public required RouteContent Routes { get; init; }
    public required FlavorContent Flavor { get; init; }
    /// <summary>The vehicles the jobs hand out; the game warms them behind the loading screen.</summary>
    public IReadOnlyList<string> Vehicles => [.. Jobs.Values.Select(j => j.Vehicle).OfType<string>().Distinct(StringComparer.Ordinal)];
    public JobFlavor FlavorOf(string job) => Flavor.Jobs.GetValueOrDefault(job) ?? new JobFlavor();
    private Dictionary<string, NamedPoint> _places = [];

    public NamedPoint Place(string id) => _places[id];

    public static SideJobData Load(string directory) => Parse(file => File.ReadAllText(Path.Combine(directory, file)));

    public static SideJobData Parse(Func<string, string> read)
    {
        T Get<T>(string file)
        {
            try { return JsonSerializer.Deserialize<T>(read(file), Options) ?? throw new InvalidDataException($"{file}: empty"); }
            catch (JsonException e) { throw new InvalidDataException($"{file}: {e.Message}", e); }
        }

        var data = new SideJobData
        {
            Jobs = Get<SideJobDef[]>("jobs.json").ToDictionary(j => j.Id, StringComparer.Ordinal),
            Questions = Get<Dictionary<string, QuestionDef[]>>("questions.json"),
            Routes = Get<RouteContent>("routes.json"),
            Flavor = Get<FlavorContent>("flavor.json"),
        };
        data._places = data.Routes.Places.ToDictionary(p => p.Id, StringComparer.Ordinal);
        foreach (var j in data.Jobs.Values)
        {
            if (j.Spot is not { Length: 2 }) throw new InvalidDataException($"{j.Id}: spot");
            if (j.Kind == "rules" && (j.Rules is null || !JobRules.Known(j.Id))) throw new InvalidDataException($"{j.Id}: rules");
            if (j.Kind == "ride" && j.Ride is null) throw new InvalidDataException($"{j.Id}: ride");
            if (j.Kind == "desk" && (j.Desk is null || !data.Questions.TryGetValue(j.Desk.Set, out var set) || set.Length < 1)) throw new InvalidDataException($"{j.Id}: desk");
            JobRun.Create(j, data);
        }
        foreach (var f in data.Routes.Fares)
            if (!data._places.ContainsKey(f.From) || !f.To.All(data._places.ContainsKey)) throw new InvalidDataException($"fare {f.Id}: unknown place");
        return data;
    }

    /// <summary>Every text key the content refers to.</summary>
    public IEnumerable<string> TextKeys()
    {
        foreach (var q in Questions.Values.SelectMany(s => s))
        {
            yield return q.Prompt;
            foreach (var o in q.Options) yield return o;
            foreach (var f in q.Facts ?? []) yield return f;
            if (q.Reply is not null) yield return q.Reply;
        }
        foreach (var j in Jobs.Values)
        {
            foreach (var s in j.Ride?.Stages ?? []) yield return s.Label;
            foreach (var l in j.Rules?.Labels ?? []) yield return l;
        }
        for (var i = 0; i < 6; i++) yield return $"sidejobs.cabaret.act{i}";
        for (var i = 0; i < MovingRun.Things; i++) yield return $"sidejobs.move.thing{i}";
        for (var i = 0; i < 4; i++) yield return $"sidejobs.move.hello{i}";
        foreach (var phase in Enum.GetValues<FairPhase>()) yield return $"sidejobs.ui.fair.{phase.ToString().ToLowerInvariant()}";
        foreach (var p in Routes.Places) yield return $"sidejobs.place.{p.Id}";
        foreach (var p in Routes.Shops) yield return $"sidejobs.shop.{p.Id}";
        foreach (var p in Routes.Wards) yield return $"sidejobs.ward.{p.Id}";
        foreach (var p in Routes.BusStops) yield return $"sidejobs.stop.{p.Id}";
        foreach (var f in Routes.Fares) { yield return $"sidejobs.fare.{f.Id}.who"; yield return $"sidejobs.fare.{f.Id}.board"; yield return $"sidejobs.fare.{f.Id}.done"; }
        foreach (var c in Routes.Cargo) yield return $"sidejobs.cargo.{c.Id}";
        foreach (var f in typeof(Texts).GetFields()) yield return ((TextKey)f.GetValue(null)!).Id;
    }
}
