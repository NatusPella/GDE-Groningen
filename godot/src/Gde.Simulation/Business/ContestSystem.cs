using System.Text.Json.Nodes;
using Gde.Core;
using Gde.Economy;
using Gde.Football;
using Gde.Saving;

namespace Gde.Business;

/// <summary>Anybody may start one with the others: the harvest contest or a round of the clubs.</summary>
public sealed record StartContest(PlayerId Player, bool League) : ICommand;
public sealed record ContestStarted(PlayerId Player, bool League) : IEvent;
public sealed record ContestRefused(PlayerId Player, TextKey Reason) : IEvent;
/// <summary>How it stands while it runs, as one player sees it; place 0 is not yet on the list.</summary>
public sealed record ContestStanding(PlayerId Player, bool League, int Place, int Score, int Leader, int Best, int SecondsLeft) : IEvent;
/// <summary>The outcome as one player sees it; place 0 is not having taken part.</summary>
public sealed record ContestEnded(PlayerId Player, bool League, int Place, int Score, long Prize) : IEvent;

/// <summary>
/// The contests of players against each other (game/js/wedstrijdnet.js, careercrewround.js): five minutes of
/// delivering the most kilos, or fifteen minutes of playing matches with one's club. Nobody stakes anything, the prize
/// is new money, and nobody is waited for. No host rights.
/// </summary>
public sealed class ContestSystem(IWallet wallet) : ISystem
{
    public const double HarvestSeconds = 300, LeagueSeconds = 900;
    private static readonly long[] HarvestPrizes = [0, 60, 35, 20, 10], LeaguePrizes = [0, 50, 30, 15, 10];

    private readonly SortedDictionary<int, (int Score, int Difference)> _standing = [];
    private const double Every = 60;
    private bool _running, _league, _changed;
    private double _left, _since;

    public string Key => "contest";

    public bool Running => _running;
    public double Left => _left;

    public void Handle(ICommand command, SimContext context)
    {
        if (command is not StartContest start) return;
        var others = context.Players.Count(p => p.Connected);
        if (_running || others < 2)
        {
            context.Publish(new ContestRefused(start.Player, new TextKey(_running ? "contest.busy" : "contest.alone")));
            return;
        }
        _standing.Clear();
        (_since, _changed) = (0, false);
        (_running, _league, _left) = (true, start.League, start.League ? LeagueSeconds : HarvestSeconds);
        context.Publish(new ContestStarted(start.Player, start.League));
    }

    public void On(IEvent happened, SimContext context)
    {
        if (!_running) return;
        switch (happened)
        {
            case FarmGoodsDelivered d when !_league:
                var had = _standing.GetValueOrDefault(d.Player.Value);
                _standing[d.Player.Value] = (Math.Min(100_000, had.Score + d.Kg), 0);
                _changed = true;
                break;
            case FootballRoundPlayed m when _league:
                var mine = _standing.GetValueOrDefault(m.Player.Value);
                _standing[m.Player.Value] = (mine.Score + (m.For > m.Against ? 3 : m.For == m.Against ? 1 : 0), mine.Difference + m.For - m.Against);
                _changed = true;
                break;
        }
    }

    /// <summary>Best first; equal scores share a place.</summary>
    public static List<(int Player, int Score, int Place)> Result(IEnumerable<KeyValuePair<int, (int Score, int Difference)>> standing, bool league)
    {
        var rows = standing.Where(r => league || r.Value.Score > 0)
            .OrderByDescending(r => r.Value.Score).ThenByDescending(r => r.Value.Difference).ThenBy(r => r.Key).ToList();
        var result = new List<(int, int, int)>(rows.Count);
        for (var i = 0; i < rows.Count; i++)
            result.Add((rows[i].Key, rows[i].Value.Score, i > 0 && rows[i - 1].Value == rows[i].Value ? result[i - 1].Item3 : i + 1));
        return result;
    }

    public void Tick(SimContext context)
    {
        if (!_running) return;
        _since += context.Delta;
        if ((_left -= context.Delta) > 0)
        {
            // after every delivery or match, and once a minute
            if (_changed || _since >= Every) Tell(context);
            return;
        }
        _running = false;
        var rows = Result(_standing, _league);
        // a round of one club is no round
        if (_league && rows.Count < 2) rows.Clear();
        var prizes = _league ? LeaguePrizes : HarvestPrizes;
        foreach (var player in context.Players)
        {
            if (!player.Connected) continue;
            var row = rows.FirstOrDefault(r => r.Player == player.Id.Value);
            var prize = row.Place > 0 && row.Place < prizes.Length ? prizes[row.Place] : 0;
            if (prize > 0) wallet.Earn(player.Id, prize, new TextKey("contest.prize"), context);
            context.Publish(new ContestEnded(player.Id, _league, row.Place, row.Score, prize));
        }
        _standing.Clear();
    }

    private void Tell(SimContext context)
    {
        (_changed, _since) = (false, 0);
        var rows = Result(_standing, _league);
        var (leader, best) = rows.Count > 0 ? (rows[0].Player, rows[0].Score) : (0, 0);
        foreach (var player in context.Players)
        {
            if (!player.Connected) continue;
            var row = rows.FirstOrDefault(r => r.Player == player.Id.Value);
            context.Publish(new ContestStanding(player.Id, _league, row.Place, row.Score, leader, best, (int)Math.Ceiling(_left)));
        }
    }

    public JsonNode Save() => new JsonObject();

    public void Load(JsonNode data)
    {
        _running = false;
        _standing.Clear();
    }
}
