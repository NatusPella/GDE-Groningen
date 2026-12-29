using Gde.Activities;

namespace Gde.Football;

/// <summary>
/// The match on television (game/js/voetbalkijken.js): every block of the clock has its own two clubs and seed, played
/// by the computer in fixed steps, so whoever watches at the same moment sees the same match without anything being
/// sent. Watching pays nothing and earns nothing.
/// </summary>
public sealed class Broadcast
{
    public const double BlockSeconds = 330, Step = 1.0 / 30;
    private double _played;

    public Broadcast(FootballData data, long block)
    {
        Block = block;
        var clubs = data.Division("terp");
        var home = (int)(block % clubs.Length);
        var away = (home + 1 + (int)(block / clubs.Length % (clubs.Length - 1))) % clubs.Length;
        (Home, Away) = (clubs[home].Id, clubs[away].Id);
        Match = new Match(Pitch.Small, data.Formation(Pitch.Small.Size), new MatchSide([], [], clubs[home].Strength),
            new MatchSide([], [], clubs[away].Strength), unchecked((ulong)block * 7919 + 13));
    }

    public long Block { get; }
    public Match Match { get; }
    public string Home { get; }
    public string Away { get; }
    public bool Over => Match.Phase == MatchPhase.Full;

    /// <summary>Plays on up to this moment of the block; whoever tunes in late gets the rest at once.</summary>
    public void Advance(double seconds)
    {
        while (_played + Step <= seconds && !Over)
        {
            Match.News.Clear();
            Match.Tick(Step);
            _played += Step;
        }
    }

    public void Capture(SceneFrame frame) => frame.Capture(Match);
}
