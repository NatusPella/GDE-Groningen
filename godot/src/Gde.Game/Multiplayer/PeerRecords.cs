using Gde.Core;

namespace Gde.Game.Multiplayer;

/// <summary>
/// The records of another player beside the own ones (game/js/recordsbord.js). The host's save holds everybody's
/// progress and a guest reads that save, so nothing extra crosses the network.
/// </summary>
public static class PeerRecords
{
    public static List<(string Activity, double Mine, double Theirs)> Compare(GameSession session, PlayerId me, PlayerId other, int most)
    {
        var mine = new Dictionary<(string, string), double>();
        foreach (var (id, mode, record) in session.Progress.Records(me))
            if (record.Best is { } best) mine[(id, mode)] = best;
        var both = new List<(string, double, double)>();
        foreach (var (id, mode, record) in session.Progress.Records(other))
        {
            if (both.Count >= most) break;
            if (record.Best is { } theirs && session.Activities.Data.Find(id) is not null && mine.TryGetValue((id, mode), out var own))
                both.Add((id, own, theirs));
        }
        return both;
    }
}
