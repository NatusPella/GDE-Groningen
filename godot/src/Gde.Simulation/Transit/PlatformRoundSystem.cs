using Gde.Core;
using Gde.Economy;

namespace Gde.Transit;

/// <summary>Check one traveller on the platform of a station.</summary>
public sealed record CheckPlatformTicket(PlayerId Player, string Station, int Index) : ICommand;

/// <summary><see cref="Answer"/> is "ok", "search" or "machine"; Paid is zero until the round is done.</summary>
public sealed record PlatformChecked(PlayerId Player, string Answer, int Done, int Goal, long Paid) : IEvent;

/// <summary>
/// The ticket round of the rail career (kaartjescontrole.js): from level 3 you check five travellers on a platform for a
/// wage and experience; after a round the station rests a while. Each player does their own round.
/// </summary>
public sealed class PlatformRoundSystem(CareerSystem career, Func<string, (double X, double Y)?> station) : ISystem
{
    public const int MinLevel = 3, Goal = 5, Wage = 45, Xp = 25;
    public const double Reach = 2, Rest = 900;

    private sealed class Round
    {
        public string Station = "";
        public readonly HashSet<int> Done = [];
        public readonly Dictionary<string, double> Rested = [];
    }

    private readonly Dictionary<PlayerId, Round> _rounds = [];
    private double _time;

    public string Key => "transit.platform";

    /// <summary>Where the travellers stand: the same five spots round a station every time.</summary>
    public static (double X, double Y) Spot(string name, int index, double x, double y)
    {
        var turn = Hash(name, index) % 360 * Math.PI / 180;
        var radius = 4 + index * 1.4;
        return (x + Math.Cos(turn) * radius, y + Math.Sin(turn) * radius);
    }

    public static string Answer(string name, int index) => (Hash(name, index) % 10) switch { < 6 => "ok", < 9 => "search", _ => "machine" };

    private static uint Hash(string name, int index)
    {
        var h = 7u;
        foreach (var c in name) h = unchecked(h * 31 + c);
        return unchecked(h * 31 + (uint)index);
    }

    /// <summary>Whether this traveller still has to show a ticket to this player.</summary>
    public bool Open(PlayerId player, string name, int index) =>
        career.Level(player, "trein") >= MinLevel
        && (!_rounds.TryGetValue(player, out var r) || (!r.Rested.TryGetValue(name, out var until) || until <= _time) && (r.Station != name || !r.Done.Contains(index)));

    public void Handle(ICommand command, SimContext context)
    {
        if (command is not CheckPlatformTicket check || check.Index is < 0 or >= Goal) return;
        if (context.Find(check.Player) is not { } player || station(check.Station) is not { } at || !Open(check.Player, check.Station, check.Index)) return;
        var spot = Spot(check.Station, check.Index, at.X, at.Y);
        // a little slack: the guest is a moment behind
        if (player.Position.DistanceTo(new WorldPos(spot.X, spot.Y)) > Reach + 1) return;
        if (!_rounds.TryGetValue(check.Player, out var round)) _rounds[check.Player] = round = new Round();
        if (round.Station != check.Station)
        {
            round.Station = check.Station;
            round.Done.Clear();
        }
        round.Done.Add(check.Index);
        long paid = 0;
        if (round.Done.Count == Goal)
        {
            paid = career.Earn(check.Player, "trein", Wage, new TextKey("transit.platform.wage"), context, Xp, 1, check.Station);
            round.Rested[check.Station] = _time + Rest;
            round.Done.Clear();
        }
        context.Publish(new PlatformChecked(check.Player, Answer(check.Station, check.Index), paid > 0 ? Goal : round.Done.Count, Goal, paid));
    }

    public void Tick(SimContext context) => _time += context.Delta;

    public void Reset()
    {
        _rounds.Clear();
        _time = 0;
    }
}
