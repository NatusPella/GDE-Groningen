namespace Gde.CityLife;

/// <summary>What one player has done: the village outings, eggs, finds of the streken and events seen.</summary>
public sealed record PassportSets(IReadOnlySet<string> Outings, IReadOnlySet<string> Eggs, IReadOnlySet<string> Finds, IReadOnlySet<string> Seen)
{
    private static readonly HashSet<string> None = [];
    public static readonly PassportSets Empty = new(None, None, None, None);
}

public sealed record VillageStand(VillageDef Village, bool Outing, bool Egg, int Found, int Finds, bool Event, bool Missed)
{
    public bool Find => Finds > 0 && Found == Finds;
    /// <summary>A missed event no longer counts, so every village stays possible to complete.</summary>
    public int Total => Village.Event is null || Missed ? 3 : 4;
    public int Done => (Outing ? 1 : 0) + (Egg ? 1 : 0) + (Find ? 1 : 0) + (Event ? 1 : 0);
}

public enum NearlyKind { Villages, Eggs, Finds }

public sealed record Nearly(NearlyKind Kind, int Done, int Total);

/// <summary>The Ommeland passport (ommelandpaspoort.js): one overview per village, per player.</summary>
public static class Passport
{
    public const double Threshold = 0.8;

    public static VillageStand Stand(VillageDef village, PassportSets sets, int day)
    {
        var seen = village.Event is { } e && sets.Seen.Contains(e.Id);
        return new VillageStand(village, sets.Outings.Contains(village.Name), sets.Eggs.Contains(village.Name),
            village.Finds.Count(sets.Finds.Contains), village.Finds.Length, seen, village.Event is { } ev && !seen && day > ev.Day);
    }

    public static VillageStand[] All(CityLifeData data, PassportSets sets, int day) => [.. data.Villages.Select(v => Stand(v, sets, day))];

    /// <summary>The real near misses, at most three.</summary>
    public static IEnumerable<Nearly> Hints(CityLifeData data, PassportSets sets, int day)
    {
        var finds = data.Villages.SelectMany(v => v.Finds).Distinct().ToArray();
        (NearlyKind Kind, int Done, int Total)[] all =
        [
            (NearlyKind.Villages, All(data, sets, day).Count(s => s.Done == s.Total), data.Villages.Length),
            (NearlyKind.Eggs, data.Villages.Count(v => sets.Eggs.Contains(v.Name)), data.Villages.Length),
            (NearlyKind.Finds, finds.Count(sets.Finds.Contains), finds.Length),
        ];
        return all.Where(a => a.Total > 0 && a.Done < a.Total && a.Done >= Threshold * a.Total).Select(a => new Nearly(a.Kind, a.Done, a.Total));
    }
}
