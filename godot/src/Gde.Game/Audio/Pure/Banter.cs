using Gde.Core;

namespace Gde.Game.Audio;

/// <summary>What banter looks at, every frame.</summary>
public readonly record struct RideState(bool Together, bool Quiet, double Speed, WorldPos Position, int Stars,
    double Hour, double Rain, bool Helicopter, bool Airborne);

/// <summary>A line of an exchange, now to be said.</summary>
public readonly record struct BanterLine(string Speaker, string Line);

/// <summary>
/// The talk of Tammo and Tessa in the car (banter.js): after a job, at a place, in a district, about the situation
/// or about nothing, with the same pauses. An exchange that was heard is not preferred again. Pure.
/// </summary>
public sealed class BanterDirector(VoiceCatalog catalog, Func<double> random)
{
    public const double GlobalCooldown = 75, PlaceCooldown = 600, SituationCooldown = 180, AfterValid = 300, AfterGap = 8,
        IdleGap = 120, IdleChance = 0.03, MinRide = 6, MinSpeed = 15 / 3.6, Fast = 100 / 3.6, FastHold = 2, HeliHold = 8,
        EventValid = 45, PlaceReach = 90, CheckEvery = 0.5, FreeTalkGap = 150, RepeatAfter = 3 * 3600;

    private readonly Dictionary<string, double> _heard = [];
    private readonly Dictionary<string, double> _cooldown = [];
    private readonly List<(string Trigger, double At)> _pending = [];
    private readonly List<(string Kind, double At)> _situations = [];
    private readonly HashSet<string> _done = [];
    private Exchange? _talk;
    private string? _step, _district;
    private double _districtAt = double.NegativeInfinity, _now, _ride, _lastEnd, _check, _next, _fast, _heli, _hour = -1, _rain;
    private int _line;
    private bool _after;

    public bool Talking => _talk is not null;

    public void StepDone(string step) => _done.Add(step);

    /// <summary>A job, game or challenge ended: "job:taxi:pass".</summary>
    public void After(string what)
    {
        _pending.RemoveAll(p => p.Trigger == "after:" + what);
        _pending.Add(("after:" + what, _now));
    }

    public void EnterDistrict(string name) => (_district, _districtAt) = (name, _now);

    public void AtStep(string? step) => _step = step;

    public void Situation(string kind)
    {
        _situations.RemoveAll(s => s.Kind == kind);
        _situations.Add((kind, _now));
    }

    public BanterLine? Update(double delta, in RideState ride, Func<BanterLine, double> duration)
    {
        _now += delta;
        Watch(delta, ride);
        _ride = ride.Together ? _ride + delta : 0;
        if (_talk is { } talk)
        {
            if (!ride.Together || (_line > 0 && ride.Stars > 0 && !_after)) return Stop();
            if (_now < _next) return null;
            if (_line >= talk.Lines.Length)
            {
                Stop();
                return null;
            }
            return Say(duration);
        }
        if ((_check += delta) < CheckEvery) return null;
        _check = 0;
        if (!ride.Together || !ride.Quiet || Pick(ride) is not { } next) return null;
        (_talk, _line, _after) = (next, 0, next.Trigger.StartsWith("after:", StringComparison.Ordinal));
        _heard[next.Id] = _now;
        return Say(duration);
    }

    /// <summary>Cut off: a call, a scene or getting out.</summary>
    public BanterLine? Stop()
    {
        if (_talk is not null) _lastEnd = _now;
        _talk = null;
        return null;
    }

    private BanterLine Say(Func<BanterLine, double> duration)
    {
        var line = _talk!.Lines[_line++];
        var said = new BanterLine(line.W, line.T);
        // the next one answers when this one has said it, not after a fixed beat
        var gap = _line < _talk.Lines.Length && _talk.Lines[_line] is var next
            ? Gde.Story.TalkTiming.Gap((said.Speaker, said.Line), (next.W, next.T), null, next.T) : 0;
        _next = _now + duration(said) + gap;
        return said;
    }

    private void Watch(double delta, in RideState ride)
    {
        var rain = ride.Rain > 0.2 ? ride.Rain : 0;
        if (rain > 0 && _rain <= 0) Situation("rain");
        _rain = rain;
        if (_hour >= 0)
        {
            if (_hour < 22 && ride.Hour >= 22) Situation("night");
            if (_hour < 5.8 && ride.Hour >= 5.8 && ride.Hour < 8) Situation("dawn");
        }
        _hour = ride.Hour;
        var before = _fast;
        _fast = ride.Together && !ride.Helicopter && Math.Abs(ride.Speed) > Fast ? _fast + delta : 0;
        if (_fast > FastHold && before <= FastHold) Situation("speed");
        before = _heli;
        _heli = ride.Helicopter && ride.Airborne ? _heli + delta : 0;
        if (_heli > HeliHold && before <= HeliHold) Situation("heli");
        _situations.RemoveAll(s => _now - s.At >= EventValid);
    }

    private bool Gate(Exchange x) => x.Needs.All(_done.Contains) && !x.Until.Any(_done.Contains);

    // unheard first; "any" also the least recently heard, "old" one heard long enough ago
    private Exchange? Choose(string trigger, bool any, bool old)
    {
        var all = catalog.Banter.Where(x => x.Trigger == trigger && Gate(x)).ToList();
        if (all.Count == 0) return null;
        var fresh = all.Where(x => !_heard.ContainsKey(x.Id)).ToList();
        if (fresh.Count > 0) return fresh[(int)(random() * fresh.Count) % fresh.Count];
        if (!any && !old) return null;
        var oldest = all.MinBy(x => _heard[x.Id])!;
        return any || _now - _heard[oldest.Id] > RepeatAfter ? oldest : null;
    }

    private bool Cooled(string key) => _now >= _cooldown.GetValueOrDefault(key);

    private Exchange? Pick(in RideState ride)
    {
        _pending.RemoveAll(p => _now - p.At >= AfterValid);
        if (_ride < MinRide || Math.Abs(ride.Speed) < MinSpeed) return null;
        var since = _now - _lastEnd;
        while (since >= AfterGap && _pending.Count > 0)
        {
            var (trigger, _) = _pending[0];
            _pending.RemoveAt(0);
            if (Choose(trigger, any: true, old: false) is { } after) return after;
        }
        if (since < GlobalCooldown) return null;
        if (_step is not null && Choose("story:" + _step, false, false) is { } story) return story;

        // free talk: once every two and a half minutes and not when driving hard
        if (Math.Abs(ride.Speed) > Fast || since < FreeTalkGap)
        {
            var i = _situations.FindIndex(s => s.Kind == "speed");
            if (since < FreeTalkGap || i < 0 || !Cooled("speed")) return null;
            _situations.RemoveAt(i);
            return Take("speed", Choose("situation:speed", false, true), SituationCooldown);
        }
        foreach (var (name, at) in catalog.Places)
            if (ride.Position.DistanceTo(new WorldPos(at[0], at[1])) <= PlaceReach && Cooled(name))
            {
                _cooldown[name] = _now + PlaceCooldown;
                if (Choose("place:" + name, false, true) is { } place) return place;
            }
        if (_district is { } district && _now - _districtAt < EventValid && Cooled("wijk:" + district))
        {
            _district = null;
            _cooldown["wijk:" + district] = _now + PlaceCooldown;
            if (Choose("wijk:" + district, false, true) is { } wijk) return wijk;
        }
        while (_situations.Count > 0)
        {
            var (kind, _) = _situations[^1];
            _situations.RemoveAt(_situations.Count - 1);
            if (Cooled(kind) && Choose("situation:" + kind, false, true) is { } about) return Take(kind, about, SituationCooldown);
        }
        return since >= IdleGap && random() < IdleChance ? Choose("idle", false, true) : null;
    }

    private Exchange? Take(string key, Exchange? exchange, double cooldown)
    {
        if (exchange is not null) _cooldown[key] = _now + cooldown;
        return exchange;
    }

    /// <summary>What was heard is progress and goes into the save; the clock is this session's.</summary>
    public IEnumerable<string> Heard => _heard.Keys;

    public void Load(IEnumerable<string> heard)
    {
        _talk = null;
        _heard.Clear();
        _pending.Clear();
        _situations.Clear();
        _done.Clear();
        foreach (var id in heard) _heard[id] = _now - RepeatAfter;
    }
}
