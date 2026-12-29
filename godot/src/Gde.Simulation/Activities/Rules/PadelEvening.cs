using Gde.Core;

namespace Gde.Activities;

/// <summary>A pair that waits on a court (game/js/padelprofielen.js). All names are made up.</summary>
public sealed record PadelPair(string Id, double Miss, double Error, double Smash, double Speed, double Pace)
{
    public static readonly PadelPair[] All =
    [
        new("vaste", 0.03, 0.05, 0.4, 4.3, 1.4), new("lobbers", 0.035, 0.04, 0.2, 4.1, 1.5), new("netspelers", 0.05, 0.06, 0.7, 4.6, 1.25),
        new("muur", 0.012, 0.02, 0.1, 4.0, 1.6), new("meppers", 0.04, 0.11, 0.75, 4.5, 1.15), new("dorp", 0.03, 0.05, 0.4, 4.3, 1.4),
    ];
}

/// <summary>One row of the evening: "jij" or a pair.</summary>
public readonly record struct PadelRow(string Id, int Points, int Balance);

/// <summary>
/// The club evening (game/js/padelclubavond.js): three pairs one after another, two points for a win, the balance
/// of games as second key, a prize by rank. It belongs to who started it.
/// </summary>
public sealed class PadelEvening
{
    public const int Opponents = 3;
    private static readonly long[] Prizes = [240, 140, 60, 0];
    private readonly List<PadelPair> _pairs = [];
    private readonly List<int> _results = [];
    private readonly List<bool> _won = [];

    /// <summary>The same court gives the same evening.</summary>
    public PadelEvening(string court)
    {
        uint hash = 2166136261;
        foreach (var c in court) hash = unchecked((hash ^ c) * 16777619);
        var pool = PadelPair.All.ToList();
        for (var i = 0; i < Opponents; i++)
        {
            var at = (int)((hash >> (i * 3)) % (uint)pool.Count);
            _pairs.Add(pool[at]);
            pool.RemoveAt(at);
        }
    }

    public IReadOnlyList<PadelPair> Pairs => _pairs;
    public int Played => _results.Count;
    public bool Done => Played >= Opponents;
    public PadelPair? Next => Done ? null : _pairs[Played];

    /// <param name="balance">Games for minus games against.</param>
    public void Book(int balance, bool won)
    {
        if (Done) return;
        _results.Add(balance);
        _won.Add(won);
    }

    public PadelRow[] Table()
    {
        int points = 0, balance = 0;
        var rows = new List<PadelRow>();
        for (var i = 0; i < Opponents; i++)
        {
            var played = i < Played;
            if (played && _won[i]) points += 2;
            if (played) balance += _results[i];
            rows.Add(new PadelRow(_pairs[i].Id, played && !_won[i] ? 2 : 0, played ? -_results[i] : 0));
        }
        rows.Add(new PadelRow("jij", points, balance));
        return [.. rows.OrderByDescending(r => r.Points).ThenByDescending(r => r.Balance).ThenBy(r => r.Id == "jij" ? 0 : 1).ThenBy(r => r.Id, StringComparer.Ordinal)];
    }

    public int Rank => Array.FindIndex(Table(), r => r.Id == "jij") + 1;
    public long Prize => Done ? Prizes[Rank - 1] : 0;
}

/// <summary>Where a player stands after a match of the club evening; Next is the id of the pair still to play.</summary>
public sealed record PadelEveningStanding(PlayerId Player, int Played, int Of, int Rank, int Points, int Balance, string Next, long Prize) : IEvent;

public sealed partial class ActivitySystem
{
    private readonly Dictionary<PlayerId, PadelEvening> _evenings = [];
    private static readonly TextKey EveningPrize = new("activities.money.padel_evening");

    public void Reset() => _evenings.Clear();

    /// <summary>The evening this player is in, a new one when there is none.</summary>
    public PadelEvening Evening(PlayerId player) =>
        _evenings.TryGetValue(player, out var e) && !e.Done ? e : _evenings[player] = new PadelEvening("padel");

    private void BookEvening(PlayerId player, int balance, bool won, SimContext context)
    {
        var evening = Evening(player);
        evening.Book(balance, won);
        var mine = evening.Table().First(r => r.Id == "jij");
        if (evening.Prize > 0) wallet.Earn(player, evening.Prize, EveningPrize, context);
        context.Publish(new PadelEveningStanding(player, evening.Played, PadelEvening.Opponents, evening.Rank, mine.Points, mine.Balance,
            evening.Next?.Id ?? "", evening.Prize));
    }
}
