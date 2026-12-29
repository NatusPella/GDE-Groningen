using Gde.Core;

namespace Gde.Pedestrians;

/// <summary>
/// Walkers take over the identity of a resident who is on the way somewhere near (residents.js): the same face and
/// name every time, and the schedule decides where they go.
/// </summary>
public sealed partial class PedestrianSystem
{
    private const double ClaimMin = 40, ClaimMax = 500, ResidentLineSeconds = 3.2;

    // per slot the resident (-1 none), per resident the slot that plays them
    private readonly int[] _resident;
    private int[] _taken = [], _faces = [];

    /// <summary>How many residents are walking about.</summary>
    public int ResidentsAbout => _taken.Count(slot => slot >= 0);

    private int Weekday => Rhythm.WeekdayOfDay(_environment.Day);

    private void ClaimResidents(SimContext context)
    {
        if (_residents.Length == 0) return;
        for (var i = 0; i < _high; i++)
        {
            if (!_alive[i] || _role[i] != Role.Walker || _resident[i] >= 0 || _mood[i] != Mood.Walk || InSight(_x[i], _y[i])) continue;
            var best = -1;
            var bestD = ClaimMax * ClaimMax;
            for (var r = 0; r < _residents.Length; r++)
            {
                if (_taken[r] >= 0) continue;
                var at = _residents[r].At(_environment.Hour, Weekday).Where;
                var d = Sq(at.X - _x[i]) + Sq(at.Y - _y[i]);
                if (d >= ClaimMin * ClaimMin && d < bestD) (best, bestD) = (r, d);
            }
            if (best >= 0) Claim(i, best);
        }
    }

    private void Claim(int i, int resident)
    {
        (_resident[i], _taken[resident]) = (resident, i);
        _look[i] = _faces[resident];
        _age[i] = _residents[resident].Trade.Id switch { "student" => AgeGroup.Student, "gepensioneerd" => AgeGroup.Elderly, _ => AgeGroup.Adult };
        (_pathLength[i], _goal[i]) = (0, -1);
    }

    private void Release(int i)
    {
        var resident = _resident[i];
        if (resident < 0) return;
        (_resident[i], _taken[resident]) = (-1, -1);
    }

    /// <summary>The node of the place the resident in this slot belongs now, or -1.</summary>
    private int ResidentGoal(int i, int node)
    {
        if (_resident[i] < 0) return -1;
        var at = _residents[_resident[i]].At(_environment.Hour, Weekday).Where;
        var goal = _net.NearestNode(at.X, at.Y);
        return goal == node ? -1 : goal;
    }

    private const double NoticeChance = 0.55, GroupReach = 3.5;
    private const int GroupMost = 6;

    private string Meeting(int resident) => _meetings[resident];

    private Standing StandingOf(int i, PlayerId player) =>
        _resident[i] < 0 || _known is null ? Standing.Stranger : Acquaintances.Of(_known.Met(player, Meeting(_resident[i])));

    /// <summary>
    /// A resident answers: their own name to a stranger, and more by the day to somebody they have met, with now and
    /// then a remark on how that player is doing. <paramref name="asked"/>: the player spoke first.
    /// </summary>
    private bool GreetAsResident(int i, Player player, SimContext context, bool asked)
    {
        var r = _resident[i];
        if (r < 0 || _life is null) return false;
        var days = _known!.Note(player.Id, Meeting(r), _environment.Day);
        var standing = Acquaintances.Of(days);
        var line = _residents[r].Def.Intro;
        if (standing != Standing.Stranger)
        {
            var notice = Acquaintances.Notices(_environment.Wanted(player.Id), _environment.Health(player.Id), _environment.Hour,
                _environment.Wetness, Wallet?.Balance(player.Id) ?? 0);
            var lines = notice != Notice.None && context.Random.NextDouble() < NoticeChance
                ? _life.Voices.React[(notice, standing)] : _life.Voices.Greet[standing];
            line = lines[context.Random.Below(lines.Length)].For(_environment.Tessa(player.Id));
        }
        if (asked && Favour(r, player.Id, standing, context) is { } favour) line = favour;
        if (asked && Acquaintances.Of(days + 1) >= Standing.Good) context.Publish(new ContactGiven(player.Id, r));
        Say(i, line, context, ResidentLineSeconds);
        if (asked) context.Publish(new ResidentMet(player.Id, r, days));
        return true;
    }

    // bringing something: hand over what was asked for, or ask now and then once they know the player
    private TextKey? Favour(int r, PlayerId player, Standing standing, SimContext context)
    {
        var wish = _known!.Wish(player, r);
        if (wish >= 0)
        {
            if (_environment.Carries(player, Acquaintances.Treats[wish]) <= 0) return null;
            _environment.HandOver(player, Acquaintances.Treats[wish]);
            _known.Fulfil(player, r, Meeting(r), _environment.Day);
            return _life!.Voices.Thanks[context.Random.Below(_life.Voices.Thanks.Length)];
        }
        if (standing < Standing.Known || (wish = _known.Ask(player, r, _environment.Day)) < 0) return null;
        return _life!.Voices.Ask[wish];
    }

    /// <summary>
    /// The walkers standing with this one greet along when one of them knows the player; returns what this one calls,
    /// or null for an ordinary greeting.
    /// </summary>
    private TextKey? GreetAsGroup(int greeter, PlayerId player, SimContext context)
    {
        if (_life is null) return null;
        Span<int> group = stackalloc int[GroupMost];
        group[0] = greeter;
        var count = 1;
        var best = StandingOf(greeter, player);
        for (var j = 0; j < _high && count < GroupMost; j++)
        {
            if (j == greeter || !_alive[j] || _mood[j] is Mood.Flee or Mood.Cower or Mood.Call or Mood.Down || _vignette[j] >= 0
                || Sq(_x[j] - _x[greeter]) + Sq(_y[j] - _y[greeter]) > GroupReach * GroupReach) continue;
            group[count++] = j;
            var standing = StandingOf(j, player);
            if (standing > best) best = standing;
        }
        if (count < 2 || best == Standing.Stranger) return null;
        foreach (var j in group[1..count])
        {
            if (_mood[j] == Mood.Stand) _pose[j] = Pose.Wave;
            else Stand(j, Pose.Wave, 1.8, context);
            _greetAt[j] = context.Tick + Ticks(90);
        }
        if (count > 2 && best <= Standing.Face) return _life.Voices.All;
        var lines = _life.Voices.Group[best];
        return lines[context.Random.Below(lines.Length)];
    }
}
