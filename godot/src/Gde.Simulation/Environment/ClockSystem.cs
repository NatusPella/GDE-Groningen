using Gde.Saving;
using System.Text.Json.Nodes;
using Gde.Core;

namespace Gde.Environment;

public enum SkipKind : byte { Sleep, Wait }

/// <summary>Sleep or move time forward to the next time the clock reads <paramref name="Hour"/>. The group decides.</summary>
public sealed record ProposeTimeSkipCommand(PlayerId Player, SkipKind Kind, double Hour) : ICommand;

/// <summary>Sitting and waiting: this tick the clock runs faster. Only alone, time is everybody's.</summary>
public sealed record HurryTimeCommand(PlayerId Player) : ICommand;
public sealed record AnswerTimeSkipCommand(PlayerId Player, int Proposal, bool Yes) : ICommand;

public sealed record TimeSkipProposed(int Proposal, PlayerId Proposer, SkipKind Kind, double Hour, double Seconds) : IEvent;

public sealed record TimeSkipRejected(int Proposal, PlayerId Proposer) : IEvent;

public sealed record TimeSkipRefused(PlayerId Player, TextKey Reason) : IEvent;

/// <summary>Time jumped. Systems that pay per night or grow per hour react to this.</summary>
public sealed record TimeSkipped(SkipKind Kind, int FromDay, double FromHour, int ToDay, double ToHour) : IEvent;

public sealed record DayChanged(int FromDay, int Day) : IEvent;

/// <summary>
/// The shared clock and calendar. Nobody owns time: skipping is a vote with the rules of game/js/stemregel.js
/// (proposer is yes, silence is no, a tie goes to the proposer).
/// </summary>
public sealed class ClockSystem : ISystem, IClock
{
    public const double VoteSeconds = 10;

    private readonly Dictionary<PlayerId, bool?> _answers = [];
    private double _daySeconds = DayClock.ToDaySeconds(DayClock.StartHour);
    private int _proposal, _nextProposal = 1;
    private PlayerId _proposer;
    private SkipKind _kind;
    private double _target;
    private long _deadline;

    public string Key => "environment.clock";
    public int Day { get; private set; } = 1;
    public double DaySeconds => _daySeconds;
    public double Hour => DayClock.ToHour(_daySeconds);

    /// <summary>The story keeps the date within these days (game/js/calendar.js storyBounds).</summary>
    public int MinDay { get; private set; } = 1;
    public int MaxDay { get; private set; } = int.MaxValue;

    /// <summary>A player who watches a story scene cannot answer a proposal and is not asked.</summary>
    public Func<PlayerId, bool>? InScene { get; set; }

    /// <summary>The police have this player in sight. Nobody sleeps then: a night indoors shakes off every star.</summary>
    public Func<PlayerId, bool>? Watched { get; set; }

    private bool AnyoneWatched(SimContext context)
    {
        if (Watched is null) return false;
        for (var i = 0; i < context.Players.Count; i++)
            if (context.Players[i] is { Connected: true } p && Watched(p.Id)) return true;
        return false;
    }

    /// <summary>The open proposal, or 0.</summary>
    public int OpenProposal => _proposal;

    public double SunElevation => Sun.ElevationDegrees(Hour, Calendar.SunDeclinationDegrees(Day));
    public double Night => Sun.NightFactor(SunElevation);
    public DayPhase Phase => Sun.Phase(Night);
    public int Weekday => Calendar.WeekdayOf(Day);

    public void SetStoryBounds(int min, int max, SimContext context)
    {
        (MinDay, MaxDay) = (Math.Max(1, min), Math.Max(Math.Max(1, min), max));
        SetDay(Day, context);
    }

    /// <summary>The calendar day of an old game; time never goes back for it.</summary>
    public void ImportDay(int day, SimContext context) => SetDay(Math.Max(Day, day), context);

    /// <summary>For missions and scenes that stage a time of day; this is not a night passing.</summary>
    /// <summary>For the trailer: the camera stands on a chosen date.</summary>
    public void StageDay(int day) => Day = day;

    public void StageHour(double hour) => _daySeconds = DayClock.ToDaySeconds(hour);

    public int Nights { get; private set; }

    private void PassNight(SimContext context)
    {
        Nights++;
        context.Publish(new NightPassed(Nights));
        SetDay(Day + 1, context);
    }

    private void SetDay(int day, SimContext context)
    {
        day = Math.Clamp(day, MinDay, MaxDay);
        if (day == Day) return;
        context.Publish(new DayChanged(Day, day));
        Day = day;
    }

    /// <summary>How much faster the clock runs while waiting on a seat (game/js/sitspots.js SIT_WARP).</summary>
    public const double HurryFactor = 20;

    /// <summary>Time that passed on a journey; midnight is handled by the next tick.</summary>
    public void Travel(double seconds) => _daySeconds += Math.Clamp(seconds, 0, 6 * 3600);

    public void Handle(ICommand command, SimContext context)
    {
        switch (command)
        {
            case HurryTimeCommand when Held is null && context.Players.Count(p => p.Connected) == 1:
                _daySeconds += context.Delta * Speed * (HurryFactor - 1);
                break;
            case ProposeTimeSkipCommand c:
                if (!double.IsFinite(c.Hour) || c.Hour is < 0 or >= 24 || !Enum.IsDefined(c.Kind)) return;
                if (_proposal != 0) { context.Publish(new TimeSkipRefused(c.Player, new TextKey("env.skip.refused_busy"))); return; }
                if (c.Kind == SkipKind.Sleep && SleepRefused?.Invoke(c.Player) is { } refused) { context.Publish(new TimeSkipRefused(c.Player, refused)); return; }
                if (c.Kind == SkipKind.Sleep && AnyoneWatched(context)) { context.Publish(new TimeSkipRefused(c.Player, RefusedPolice)); return; }
                (_proposal, _proposer, _kind, _target) = (_nextProposal++, c.Player, c.Kind, c.Hour);
                _deadline = context.Tick + (long)Math.Round(VoteSeconds / Simulation.TickSeconds);
                _answers.Clear();
                for (var i = 0; i < context.Players.Count; i++)
                {
                    var p = context.Players[i];
                    if (p.Connected && (p.Id == c.Player || InScene?.Invoke(p.Id) != true)) _answers[p.Id] = p.Id == c.Player ? true : null;
                }
                context.Publish(new TimeSkipProposed(_proposal, c.Player, c.Kind, c.Hour, VoteSeconds));
                Settle(context, expired: false);
                break;
            case AnswerTimeSkipCommand c:
                if (c.Proposal != _proposal || _proposal == 0) return;
                if (!_answers.TryGetValue(c.Player, out var answer) || answer is not null) return;
                _answers[c.Player] = c.Yes;
                Settle(context, expired: false);
                break;
        }
    }

    /// <summary>Why this player cannot go to bed now, or null; set by the game.</summary>
    public Func<PlayerId, TextKey?>? SleepRefused { get; set; }

    /// <summary>A streek holds the clock at this hour; null lets it run.</summary>
    public double? Held { get; set; }
    /// <summary>A streek makes the day fly.</summary>
    public double Speed { get; set; } = 1;

    public void Tick(SimContext context)
    {
        if (Held is { } held) _daySeconds = DayClock.ToDaySeconds(held);
        else _daySeconds += context.Delta * Speed;
        if (_daySeconds >= DayClock.DaySeconds)
        {
            _daySeconds -= DayClock.DaySeconds;
            PassNight(context);
        }
        if (_proposal != 0 && context.Tick >= _deadline) Settle(context, expired: true);
    }

    public void On(IEvent happened, SimContext context)
    {
        if (happened is not PlayerLeft left || _proposal == 0) return;
        if (context.Find(left.Player) is { Connected: true }) return;
        if (left.Player == _proposer) Reject(context);
        else if (_answers.Remove(left.Player)) Settle(context, expired: false);
    }

    private void Settle(SimContext context, bool expired)
    {
        int yes = 0, no = 0, waiting = 0;
        foreach (var answer in _answers.Values)
            if (answer is null) waiting++;
            else if (answer.Value) yes++;
            else no++;
        var total = yes + no + waiting;
        // two players: sleeping takes the night from both, so both say yes out loud
        var here = 0;
        for (var i = 0; i < context.Players.Count; i++)
            if (context.Players[i].Connected) here++;
        if (_kind == SkipKind.Sleep && here == 2)
        {
            if (yes == 2) Skip(context);
            else if (expired || no > 0 || waiting == 0) Reject(context);
            return;
        }
        if (total > 0 && yes * 2 >= total) Skip(context);
        else if (expired || total == 0 || (total - no) * 2 < total) Reject(context);
    }

    private void Reject(SimContext context)
    {
        context.Publish(new TimeSkipRejected(_proposal, _proposer));
        _proposal = 0;
        _answers.Clear();
    }

    private static readonly TextKey RefusedPolice = new("env.skip.refused_police");

    private void Skip(SimContext context)
    {
        // the police may have found somebody while the group was voting
        if (_kind == SkipKind.Sleep && AnyoneWatched(context))
        {
            context.Publish(new TimeSkipRefused(_proposer, RefusedPolice));
            Reject(context);
            return;
        }
        var (day, hour) = (Day, Hour);
        var target = DayClock.ToDaySeconds(_target);
        var nextDay = target <= _daySeconds;
        _daySeconds = target;
        if (nextDay) PassNight(context);
        context.Publish(new TimeSkipped(_kind, day, hour, Day, _target));
        _proposal = 0;
        _answers.Clear();
    }

    public JsonNode Save()
    {
        var save = new JsonObject { ["day"] = Day, ["seconds"] = _daySeconds, ["min"] = MinDay, ["max"] = MaxDay, ["next"] = _nextProposal, ["nights"] = Nights };
        if (_proposal == 0) return save;
        var answers = new JsonArray();
        foreach (var (player, yes) in _answers) answers.Add(new JsonObject { ["player"] = player.Value, ["yes"] = yes });
        save["vote"] = new JsonObject { ["id"] = _proposal, ["proposer"] = _proposer.Value, ["kind"] = (int)_kind, ["hour"] = _target, ["deadline"] = _deadline, ["answers"] = answers };
        return save;
    }

    public void Load(JsonNode data)
    {
        Day = data["day"].Int(1);
        _daySeconds = data["seconds"].Num(DayClock.ToDaySeconds(DayClock.StartHour));
        MinDay = data["min"].Int(1);
        MaxDay = data["max"].Int(int.MaxValue);
        _nextProposal = data["next"].Int(1);
        Nights = data["nights"].Int(Day - 1);
        _proposal = 0;
        _answers.Clear();
        if (data["vote"] is not { } vote) return;
        _proposal = vote["id"].Int();
        _proposer = new PlayerId(vote["proposer"].Int());
        _kind = (SkipKind)vote["kind"].Int();
        _target = vote["hour"].Num();
        _deadline = vote["deadline"].Long();
        foreach (var a in vote["answers"].Items()) _answers[new PlayerId(a["player"].Int())] = a["yes"]?.GetValue<bool>();
    }
}
