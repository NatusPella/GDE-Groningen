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

    /// <summary>A resident answers with their own name, and knows a player after a few days.</summary>
    private bool GreetAsResident(int i, PlayerId player, SimContext context)
    {
        var r = _resident[i];
        if (r < 0 || _life is null) return false;
        var days = _known!.Note(player, $"resident:{r}", _environment.Day);
        var line = days >= Acquaintances.Friend ? _life.GoodFriends[context.Random.Below(_life.GoodFriends.Length)]
            : days >= Acquaintances.Familiar ? _life.Familiar : _residents[r].Def.Intro;
        Say(i, line, context, ResidentLineSeconds);
        context.Publish(new ResidentMet(player, r, days));
        return true;
    }
}
