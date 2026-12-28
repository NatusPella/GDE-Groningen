namespace Gde.Game.Audio;

/// <summary>
/// The small moments at home and in the street (dayroutine.js): one fragment per part of the day, unlocked by the
/// story step before it, and the flashbacks in story order. Each plays once. Pure.
/// </summary>
public sealed class DayRoutine(Routine routine)
{
    private static readonly (string Part, int From, int To)[] Parts = [("ochtend", 7, 11), ("buurt", 11, 17), ("verzoek", 9, 18), ("avond", 18, 23)];

    private readonly HashSet<string> _played = [];
    private readonly Dictionary<string, int> _partDay = [];
    private int _step = -1;

    /// <summary>The story step that is done.</summary>
    public void StepDone(string step) => _step = Math.Max(_step, Array.IndexOf(routine.Steps, step) + 1);

    private bool Past(string step)
    {
        var at = Array.IndexOf(routine.Steps, step);
        return at >= 0 && _step > at;
    }

    public Fragment? Flashback()
    {
        var next = routine.Flashbacks.Where(f => !_played.Contains(f.Id) && Past(f.After)).OrderBy(f => Array.IndexOf(routine.Steps, f.After)).FirstOrDefault();
        if (next is not null) _played.Add(next.Id);
        return next;
    }

    /// <summary>The fragment of this hour, at most one per part per day.</summary>
    public Fragment? Day(double hour, int day, Func<string, bool> fits)
    {
        foreach (var (part, from, to) in Parts)
        {
            if (hour < from || hour >= to || !fits(part) || _partDay.GetValueOrDefault(part, -1) == day) continue;
            var open = routine.Days.Where(f => f.Part == part && !_played.Contains(f.Id) && Past(f.After)).ToList();
            if (open.Count == 0) continue;
            var fragment = open[Math.Abs(day) % open.Count];
            _played.Add(fragment.Id);
            _partDay[part] = day;
            return fragment;
        }
        return null;
    }

    public IEnumerable<string> Played => _played;

    /// <summary>Moments that already played elsewhere, an old save: they do not come again.</summary>
    public void Heard(IEnumerable<string> played) => _played.UnionWith(played);

    public void Load(IEnumerable<string> played)
    {
        _played.Clear();
        _played.UnionWith(played);
        _partDay.Clear();
        _step = -1;
    }
}
