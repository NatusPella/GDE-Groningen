using Gde.Core;

namespace Gde.Story;

/// <summary>What the talk on the road needs to know about one player this frame.</summary>
public struct BanterInput
{
    /// <summary>In a vehicle with the companion.</summary>
    public bool Together;
    /// <summary>A mission, job, activity, film or phone call: no talk.</summary>
    public bool Busy;
    /// <summary>Metres per second.</summary>
    public double Speed;
    public int Stars;
    /// <summary>A crash since the previous frame.</summary>
    public bool Crashed;
    /// <summary>The step that is next; null at the end.</summary>
    public string? Step;
    /// <summary>A ride to a goal of the story more than <see cref="Banter.LongRide"/> away: shorter pauses.</summary>
    public bool Long;
}

/// <summary>
/// Tammo and Tessa talk in the car (banter.js, banterpacing.js): after a mission or shift, about the next step,
/// about places and neighbourhoods, about what happens, and now and then about nothing. Every player hears their own.
/// </summary>
public sealed class Banter(TalkContent talk, PlayerId me, Func<string, bool> done, Dictionary<string, double> heard, Func<double> wallClock, Random random)
{
    public const double GlobalCooldown = 75, FreeTalkGap = 150, PlaceCooldown = 600, SituationCooldown = 180;
    public const double AfterValid = 300, AfterGap = 8, IdleGap = 120, IdleChance = 0.03, MinRide = 6, EventValid = 45;
    public const double MinSpeed = 15 / 3.6, Fast = 100 / 3.6;
    public const double LongRide = 3000, LongCooldown = 35, LongFreeTalkGap = 60, LongIdleGap = 50, LongIdleChance = 0.1;
    private const double CheckEvery = 0.5, RepeatAfter = 3 * 3600;

    private readonly ILookup<string, ExchangeDef> _byTrigger = talk.Banter.Exchanges.ToLookup(e => e.Trigger);
    private readonly List<(string Trigger, double At)> _pending = [];
    private readonly List<(string Kind, double At)> _situations = [];
    private readonly Dictionary<string, double> _cooldown = [];
    private (ExchangeDef? Exchange, TalkLine[] Lines, string Kind, bool Resumed)? _talk;
    private (ExchangeDef Exchange, TalkLine[] Lines, double At)? _rest;
    private (string Name, double At)? _place, _wijk;
    private int _line, _stars;
    private double _time, _ride, _lastEnd, _lineLeft, _check;

    public PlayerId Player { get; } = me;
    public bool Talking => _talk is not null;

    /// <summary>A mission or shift ended: "M03:pass", "job:taxi:fail".</summary>
    public void After(string what)
    {
        _pending.RemoveAll(p => p.Trigger == "after:" + what);
        _pending.Add(("after:" + what, _time));
    }

    /// <summary>"rain", "night", "dawn", "speed", "heli", "flitser", "storm", "onweer".</summary>
    public void Situation(string kind)
    {
        _situations.RemoveAll(s => s.Kind == kind);
        _situations.Add((kind, _time));
    }

    public void Near(string landmark) => _place = (landmark, _time);
    public void Entered(string neighbourhood) => _wijk = (neighbourhood, _time);

    public void Tick(in BanterInput now, double delta, Action<SpokenLine> say)
    {
        _time += delta;
        var starsUp = now.Stars > _stars;
        _stars = now.Stars;
        _ride = now.Together ? _ride + delta : 0;
        _situations.RemoveAll(s => _time - s.At >= EventValid);

        if (_talk is { } talking)
        {
            if (!now.Together || talking.Kind != "react" && now.Busy) Interrupt(null, say);
            else if (talking.Kind != "react" && (now.Crashed || starsUp)) Interrupt(starsUp ? "stars" : "crash", say);
            else if ((_lineLeft -= delta) <= 0) Next(say);
            return;
        }
        if ((_check += delta) < CheckEvery) return;
        _check = 0;
        if (now.Together && !now.Busy && now.Stars == 0) TryStart(now, say);
    }

    private void TryStart(in BanterInput now, Action<SpokenLine> say)
    {
        _pending.RemoveAll(p => _time - p.At >= AfterValid);
        if (_rest is { } old && _time - old.At > AfterValid) _rest = null;
        if (_ride < MinRide || Math.Abs(now.Speed) < MinSpeed) return;
        var since = _time - _lastEnd;
        var (global, free, idleGap, idleChance) = now.Long ? (LongCooldown, LongFreeTalkGap, LongIdleGap, LongIdleChance)
            : (GlobalCooldown, FreeTalkGap, IdleGap, IdleChance);

        if (since >= AfterGap && _rest is { } rest)
        {
            _rest = null;
            // taken up again with a "where was I" of one of the two who were talking
            var voices = rest.Exchange.Lines.Select(l => l.Speaker).ToHashSet();
            var bridges = talk.Banter.Reactions.GetValueOrDefault("resume", []).Where(l => voices.Contains(l.Speaker)).ToArray();
            TalkLine[] lines = bridges.Length > 0 ? [bridges[random.Next(bridges.Length)], .. rest.Lines] : rest.Lines;
            Start(rest.Exchange, lines, "after", say, resumed: true);
            return;
        }
        while (since >= AfterGap && _pending.Count > 0)
        {
            var trigger = _pending[0].Trigger;
            _pending.RemoveAt(0);
            // on a long ride nothing heard in the last hours comes again
            if (Pick(trigger, now.Long ? Repeat.Old : Repeat.Any) is { } after) { Start(after, after.Lines, "after", say); return; }
        }
        var story = now.Step is { } step ? Pick("story:" + step, Repeat.Never) : null;
        // the rest of the kitchen talk of the opening starts as soon as they ride together
        if (story is not null && (since >= global || story.Soon && since >= AfterGap))
        {
            Start(story, story.Lines, "story", say);
            return;
        }
        if (since < global) return;

        var fast = Math.Abs(now.Speed) > Fast;
        if (fast || since < free)
        {
            // only the reaction to the speeding itself, and that only after the pause
            if (since >= free && _situations.RemoveAll(s => s.Kind == "speed") > 0) Say("situation", "speed", say);
            return;
        }
        if (_place is { } place && _time - place.At < EventValid && Say("place", place.Name, say)) { _place = null; return; }
        if (_wijk is { } wijk && _time - wijk.At < EventValid && Say("wijk", wijk.Name, say)) { _wijk = null; return; }
        while (_situations.Count > 0)
        {
            var kind = _situations[^1].Kind;
            _situations.RemoveAt(_situations.Count - 1);
            if (Say("situation", kind, say)) return;
        }
        if (since >= idleGap && random.NextDouble() < idleChance && Pick("idle", Repeat.Old) is { } idle) Start(idle, idle.Lines, "idle", say);
    }

    private bool Say(string kind, string name, Action<SpokenLine> say)
    {
        var key = kind + ":" + name;
        if (_time < _cooldown.GetValueOrDefault(key)) return false;
        if (Pick(key, Repeat.Old) is not { } exchange) return false;
        _cooldown[key] = _time + (kind == "situation" ? SituationCooldown : PlaceCooldown);
        Start(exchange, exchange.Lines, kind, say);
        return true;
    }

    private enum Repeat { Never, Old, Any }

    private bool Done(string step) => done(step) || talk.Banter.Aliases.TryGetValue(step, out var now) && done(now);

    /// <summary>The exchanges of a trigger that fit the story of this player.</summary>
    public IEnumerable<ExchangeDef> Eligible(string trigger)
    {
        // free talk on the road only with recordings
        var free = trigger == "idle" || trigger.StartsWith("place:") || trigger.StartsWith("wijk:") || trigger.StartsWith("situation:");
        return _byTrigger[trigger].Where(e => e.Needs.All(Done) && !e.Until.Any(Done) && (!free || e.Lines.All(l => l.Clip is not null)));
    }

    // unheard first; then the least recently heard, always or after some hours
    private ExchangeDef? Pick(string trigger, Repeat repeat)
    {
        var all = Eligible(trigger).ToArray();
        if (all.Length == 0) return null;
        var fresh = all.Where(e => !heard.ContainsKey(e.Id)).ToArray();
        if (fresh.Length > 0) return fresh[random.Next(fresh.Length)];
        if (repeat == Repeat.Never) return null;
        var oldest = all.MinBy(e => heard[e.Id])!;
        return repeat == Repeat.Any || wallClock() - heard[oldest.Id] > RepeatAfter ? oldest : null;
    }

    private void Start(ExchangeDef? exchange, TalkLine[] lines, string kind, Action<SpokenLine> say, bool resumed = false)
    {
        _talk = (exchange, lines, kind, resumed);
        _line = -1;
        if (exchange is not null) heard[exchange.Id] = wallClock();
        Next(say);
    }

    private void Next(Action<SpokenLine> say)
    {
        var lines = _talk!.Value.Lines;
        if (++_line >= lines.Length)
        {
            End();
            return;
        }
        var line = lines[_line];
        // a recording lasts as long as its speech, a line that is only read gets time to be read
        var seconds = line.Clip is null ? Math.Clamp(line.Seconds, 1.8, 5.5) : VoiceTimes.Speech(line.Clip, line.Seconds);
        _lineLeft = seconds + (_line < lines.Length - 1
            ? TalkTiming.Gap((line.Speaker ?? "", line.Text), (lines[_line + 1].Speaker ?? "", lines[_line + 1].Text), lines[_line + 1].Gap, lines[_line + 1].Text)
            : 0);
        say(new SpokenLine(Player, line.Speaker is null ? null : new TextKey(line.Speaker), new TextKey(line.Text), line.Clip, seconds, SpokenKind.Banter));
    }

    private void End()
    {
        _talk = null;
        _lastEnd = _time;
    }

    // a talk after a mission, on a story ride and of the opening keeps the rest for later
    private void Interrupt(string? reaction, Action<SpokenLine> say)
    {
        if (_talk is { Exchange: { } exchange, Resumed: false } cut && (cut.Kind is "after" or "story" || exchange.Soon) && _line < cut.Lines.Length)
            _rest = (exchange, cut.Lines[Math.Max(0, _line)..], _time);
        End();
        if (reaction is not null && talk.Banter.Reactions.TryGetValue(reaction, out var pool) && pool.Length > 0)
            Start(null, [pool[random.Next(pool.Length)]], "react", say);
    }
}
