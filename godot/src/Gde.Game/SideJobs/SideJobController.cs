using System.Globalization;
using Gde.Core;
using Gde.Economy;
using Gde.SideJobs;
using Texts = Gde.SideJobs.Texts;

namespace Gde.Game.SideJobs;

public enum SideJobInput { Use, Yes, No, Up, Down, Quit, Choice, Other }

public sealed record SideJobPanelText(string Title, string Body, string Keys)
{
    public static readonly SideJobPanelText None = new("", "", "");
}

/// <summary>
/// What one player sees and does with the side jobs: invitation, shift panel, messages, earnings and the mapping of
/// keys to commands. Reads the simulation and only talks back through commands.
/// </summary>
public sealed class SideJobController(Simulation simulation, SideJobSystem jobs, JobSystem shifts, EconomyCatalog catalog,
    PlayerId me, Func<TextKey, string> translate)
{
    public const double MessageSeconds = 3.5, SummarySeconds = 8, ConfirmSeconds = 3;
    private const double BinReach = PaperRun.ContainerRadius, FruitReach = 2.6, CallReach = 4, PostReach = 45;

    private static readonly CultureInfo Dutch = CultureInfo.GetCultureInfo("nl-NL");

    private (int Shift, PlayerId Starter, string Job, double Left)? _invite;
    private readonly List<SideJobDef> _here = [];
    private int _shift, _rounds, _other;
    private long _earned;
    private double _messageLeft, _confirmLeft, _askedLeft;
    private readonly Queue<(string Text, double Seconds)> _queue = new();
    private int _seenShift, _seenRound, _seenStreak;
    private string _seenJob = "";
    private bool _failed;
    private double _age;

    public SideJobView View { get; } = new();
    public bool Working { get; private set; }
    public string Message { get; private set; } = "";
    public long Earned => _earned;
    public SideJobSystem Jobs => jobs;

    private WorldPos Here => simulation.Find(me)?.Position ?? default;

    /// <summary>Where the own player is and looks, for what they carry along.</summary>
    public (WorldPos Position, double Heading) Pose => (Here, simulation.Find(me)?.Heading ?? 0);
    private string T(TextKey key) => translate(key);
    private string T(string key) => translate(new TextKey(key));
    private string F(string key, params object[] args) => string.Format(Dutch, T(key), args);

    public string NameOf(string job) => catalog.Jobs.TryGetValue(job, out var def) ? T(def.Name) : job;

    public void Update(double delta)
    {
        if ((_messageLeft -= delta) <= 0)
        {
            Message = "";
            if (_queue.TryDequeue(out var next)) Say(next.Text, next.Seconds);
        }
        _age += delta;
        _confirmLeft -= delta;
        _askedLeft -= delta;
        if (_invite is { } invite) _invite = invite.Left > delta ? invite with { Left = invite.Left - delta } : null;
        Working = jobs.Describe(me, View);
        if (Working) Narrate();
    }

    public const double IntroSeconds = 4.5;

    // the boss, the customer and the streak: each player hears their own, also a guest, from the view alone
    private void Narrate()
    {
        var flavor = jobs.Data.FlavorOf(View.Job);
        if (View.Shift != _seenShift)
        {
            (_seenShift, _seenJob, _seenRound, _seenStreak, _age, _failed) = (View.Shift, View.Job, View.Round, View.Streak, 0, false);
            _queue.Clear();
            if (View.ShiftNumber == 1 && flavor.Intro is { } intro)
                foreach (var line in intro) Queue(flavor.Boss is { } boss ? T(boss) + ": " + T(line) : T(line), IntroSeconds);
            else if ((flavor.Tagline ?? flavor.Blurb) is { } tagline) Queue(NameOf(View.Job) + ": " + T(tagline), MessageSeconds);
            if (flavor.Arrive is { } arrive) Queue(T(arrive), IntroSeconds);
            if (flavor.Beat is { } open) Queue(T(View.ShiftNumber <= jobs.Data.Flavor.CardShifts ? open.First : open.Open), IntroSeconds);
        }
        if (View.Round > _seenRound)
        {
            _seenRound = View.Round;
            if (flavor.Beat is { Client.Length: > 0 } beat) Queue(T(beat.Client[(View.Round - 1 + View.Shift) % beat.Client.Length]), IntroSeconds);
        }
        if (View.Streak > _seenStreak)
        {
            _seenStreak = View.Streak;
            foreach (var milestone in jobs.Data.Flavor.Milestones)
                if (milestone.Streak == View.Streak) Queue(T(milestone.Text), IntroSeconds);
        }
    }

    private void Queue(string text, double seconds) => _queue.Enqueue((ActionKey(text), seconds));

    // the port's action key; the JavaScript texts name it as {E} or {SPACE}
    private static string ActionKey(string text) => text.Replace("{E}", "E").Replace("{SPACE}", "E");

    /// <summary>The rule card of the first shifts of a job: goal, what is at stake and the steps.</summary>
    private IEnumerable<string> Card()
    {
        if (View.ShiftNumber > jobs.Data.Flavor.CardShifts || jobs.Data.FlavorOf(View.Job).Card is not { } card) yield break;
        foreach (var rule in card.Rules)
        {
            if (_age < rule.After || _age > rule.After + rule.Seconds) continue;
            yield return T(card.Goal);
            yield return T(card.End);
            var steps = rule.Steps.Length > 0 ? string.Join(" → ", rule.Steps.Select(s => T(s))) : rule.Action is { } action ? T(action) : "";
            yield return T(rule.Label) + ": " + steps;
        }
    }

    public string Invitation => _invite is { } invite
        ? F("sidejobsui.invite", simulation.Find(invite.Starter)?.Name ?? "", NameOf(invite.Job), (int)Math.Ceiling(invite.Left))
        : "";

    /// <summary>The line at a start spot; empty anywhere else and during a shift.</summary>
    public string Prompt()
    {
        if (Working || _invite is not null || shifts.CurrentShift(me) is not null) return "";
        if (Offered() is not { } job || !catalog.Jobs.TryGetValue(job, out var def)) return "";
        var text = jobs.Closed(me, job) is { } why
            ? NameOf(job) + "\n" + T(why)
            : F("sidejobsui.start", NameOf(job)) + "\n" + T(def.Role) + "\n" + Filled(def.Help);
        if (jobs.Rounds(me, job) is > 0 and var rounds) text += "\n" + F("sidejobsui.done_before", rounds);
        if (_here.Count > 1) text += "\n" + T("sidejobsui.other_job");
        return text;
    }

    // the job texts name their keys as {E}; a text that needs another key promises what the port does not have yet
    private string Filled(string key)
    {
        var text = T(key).Replace("{E}", "E");
        return text.Contains('{') ? "" : text;
    }

    // several jobs can share a start spot: the open ones come first, the arrows go through them
    private string? Offered()
    {
        _here.Clear();
        var at = Here;
        foreach (var def in jobs.Data.Jobs.Values)
            if (def.Start.DistanceTo(at) <= SideJobSystem.SpotRadius) _here.Add(def);
        if (_here.Count == 0) return null;
        var open = 0;
        for (var i = 0; i < _here.Count; i++)
            if (jobs.Closed(me, _here[i].Id) is null)
            {
                var def = _here[i];
                _here.RemoveAt(i);
                _here.Insert(open++, def);
            }
        return _here[(_other % _here.Count + _here.Count) % _here.Count].Id;
    }

    /// <summary>At work, or asked along: the job's panel is up.</summary>
    public bool Busy => shifts.CurrentShift(me) is not null || _invite is not null;

    /// <summary>Returns true when the key was used; otherwise the game handles it as usual.</summary>
    public bool Input(SideJobInput input, int choice = 0)
    {
        switch (input)
        {
            case SideJobInput.Yes or SideJobInput.No:
                if (_invite is not { } invite) return false;
                Post(new AnswerJobCommand(me, invite.Shift, input == SideJobInput.Yes));
                _invite = null;
                return true;
            case SideJobInput.Quit:
                if (shifts.CurrentShift(me) is null) return false;
                if (_confirmLeft <= 0)
                {
                    _confirmLeft = ConfirmSeconds;
                    Say(T("sidejobsui.confirm_quit"), ConfirmSeconds);
                    return true;
                }
                _confirmLeft = 0;
                Post(new StopJobCommand(me));
                Say(Summary("sidejobsui.stopped"), SummarySeconds);
                return true;
        }
        if (!jobs.Describe(me, View))
        {
            if (input is not (SideJobInput.Use or SideJobInput.Other) || shifts.CurrentShift(me) is not null || Offered() is not { } job) return false;
            if (input == SideJobInput.Other)
            {
                if (_here.Count < 2) return false;
                _other += choice;
                return true;
            }
            if (jobs.Closed(me, job) is { } why) Say(T(why));
            else Post(new StartJobCommand(me, job));
            return true;
        }
        var def = jobs.Data.Jobs[View.Job];
        switch (input)
        {
            case SideJobInput.Use:
                if (!View.Leader && View.CanHelp) { Post(new SideJobHelp(me)); return true; }
                if (!ActsNow(def)) return false;
                Post(new SideJobAct(me));
                return true;
            case SideJobInput.Up or SideJobInput.Down:
                if (def.Kind is not ("weigh" or "taxi") && def.Id != "telefoonrave") return false;
                Post(new SideJobAdjust(me, input == SideJobInput.Up ? 1 : -1));
                return true;
            case SideJobInput.Choice:
                if (def.Kind == "fryer" && choice is >= 1 and <= 5) Post(new SideJobAct(me, choice));
                else if (def.Kind == "desk" && choice >= 1 && choice <= View.Options.Count) Post(new SideJobAct(me, choice - 1));
                else return false;
                return true;
        }
        return false;
    }

    // the use key is also getting in and out: only take it when the job can do something with it here
    private bool ActsNow(SideJobDef def) => def.Kind switch
    {
        "rhythm" or "weigh" => true,
        "moving" => Within(View.Marker, MovingRun.Reach + 0.8),
        "depot" => Within(View.Marker, View.Aboard == SideJobLoad.None ? DepotRun.GrabRadius : DepotRun.LoadRadius) || AnyDot(Texts.DepotPick, DepotRun.GrabRadius) || AnyDot(Texts.DepotOwner, DepotRun.CalmRadius),
        "rules" => def.Id == "kermisdraai" || def.Id == "brugdienst" && def.Start.DistanceTo(Here) <= PostReach || def.Id == "strandpost" && Within(View.Marker, CallReach),
        "papers" => View.Goal == Texts.PaperDeliver && (Within(View.Marker, PaperRun.ThrowRange) || AnyDot(Texts.PaperDeliver, PaperRun.ThrowRange) || AnyDot(Texts.PaperBinMarker, BinReach)),
        "field" => def.Id == "fruitplukken" && AnyDot(Texts.Pick, FruitReach),
        _ => false,
    };

    private bool Within(WorldPos? target, double range) => target is { } t && t.DistanceTo(Here) <= range;

    private bool AnyDot(TextKey label, double range)
    {
        foreach (var dot in View.Dots)
            if (dot.Label == label && dot.Where.DistanceTo(Here) <= range) return true;
        return false;
    }

    /// <summary>Where the commands of this player go; a session of several players sets this.</summary>
    public Action<ICommand>? Send { get; set; }

    private void Post(ICommand command)
    {
        _askedLeft = 1;
        if (Send is { } send) send(command);
        else simulation.Enqueue(command);
    }

    private void Say(string text, double seconds = MessageSeconds) => (Message, _messageLeft) = (text, seconds);

    private string Summary(string key) => F(key, _earned, _rounds);

    /// <summary>Feed every event of a simulation step.</summary>
    public void Handle(IEvent happened)
    {
        switch (happened)
        {
            case JobInvited invited when invited.Player == me:
                _invite = (invited.Shift, invited.Starter, invited.Job, catalog.Rules.Jobs.InviteSeconds);
                break;
            case JobStarted started when started.Starter == me: Join(started.Shift); break;
            case JobJoined joined when joined.Player == me: Join(joined.Shift); break;
            case JobPaid paid when paid.Player == me:
                _earned += paid.Amount;
                _rounds++;
                Say(F("sidejobsui.paid", paid.Amount, _earned));
                break;
            case JobFailed failed when failed.Shift == _shift: _failed = true; break;
            case JobEnded ended when ended.Members.Contains(me):
                Say(T(ended.Reason) + "\n" + Summary("sidejobsui.summary"), SummarySeconds);
                _queue.Clear();
                if (jobs.Data.FlavorOf(_seenJob) is var said && said.Beat is { } last) Queue(T(_failed || _rounds == 0 ? last.Missed : _rounds >= 3 ? last.Good : last.Thin), IntroSeconds);
                else if (said.Leave is { } leave && _rounds == 0) Queue(T(leave), IntroSeconds);
                _shift = 0;
                break;
            case SideJobNotice notice when notice.Shift == _shift: Say(Notice(notice)); break;
            case SideJobShiftDone done when done.Shift == _shift: Say(T("sidejobsui.shift_done") + "\n" + Summary("sidejobsui.summary"), SummarySeconds); break;
            case SideJobRefused refused when refused.Player == me: Say(T(refused.Why)); break;
            // other refusals of the economy belong to whoever shows the shops
            case Refused refused when refused.Player == me && _askedLeft > 0: Say(T(refused.Why)); break;
        }
    }

    private void Join(int shift)
    {
        (_shift, _earned, _rounds, _invite) = (shift, 0, 0, null);
    }

    private string Notice(SideJobNotice notice)
    {
        var text = T(notice.Text);
        var value = (int)Math.Round(notice.Value);
        if (notice.Of is { } of) return text.Contains("{1}") ? text.Replace("{0}", value.ToString(Dutch)).Replace("{1}", T(of)) : text.Replace("{0}", T(of));
        if (text.Contains("{0}")) return text.Replace("{0}", value.ToString(Dutch));
        if (notice.Text == Texts.Collected && value > 1) return text + " · " + F("sidejobsui.addresses", value);
        if (notice.Text == Texts.Picked || notice.Text == Texts.Served || notice.Text == Texts.StageDone || notice.Text == Texts.Delivered) return value > 0 ? $"{text} ({value})" : text;
        if (notice.Text == Texts.CargoShifts) return text + " · " + F("sidejobsui.cargo_left", Gde.Ui.HudText.BlockText(value / 100.0));
        if (notice.Text == Texts.Coupled || notice.Text == Texts.Unloading) return text + " · " + F("sidejobsui.seconds", value);
        return text;
    }

    /// <summary>Where the running shift wants the player, for the beacon and the maps; null without a shift.</summary>
    public WorldPos? GoalAt => Working ? View.Marker : null;

    /// <summary>The goal bar during a shift (hud_panel.js: the shift goes before the story); null without a shift.</summary>
    public string? GoalText(WorldPos from)
    {
        if (!Working) return null;
        var text = NameOf(View.Job) + "\n" + ActionKey(T(View.Goal));
        if (View.Total > 1) text += "\n" + F("sidejobsui.progress", View.Done, View.Total);
        if (View.Marker is { } marker) text += $"\n{marker.DistanceTo(from):0} m";
        return text;
    }

    public SideJobPanelText Panel()
    {
        if (!Working) return SideJobPanelText.None;
        var v = View;
        var def = jobs.Data.Jobs[v.Job];
        var lines = new List<string> { ActionKey(T(v.Goal)) };
        lines.AddRange(Card().Select(ActionKey));
        if (v.Prompt is { } prompt) lines.Add(T(prompt));
        foreach (var fact in v.Facts) lines.Add("• " + T(fact));
        if (def.Kind == "fryer") lines.AddRange(v.Options.GroupBy(o => o).Select(g => F("sidejobsui.order_line", g.Count(), T(g.Key))));
        else
            for (var i = 0; i < v.Options.Count; i++) lines.Add($"{i + 1}. {T(v.Options[i])}");
        if (v.Total > 1) lines.Add(F("sidejobsui.progress", v.Done, v.Total));
        if (Measure(def) is { Length: > 0 } measure) lines.Add(measure);
        if (v.Quality is { } quality)
            lines.Add(F("sidejobsui.quality." + (def.Kind is "taxi" or "delivery" or "freight" ? def.Kind : "other"), Gde.Ui.HudText.BlockText(quality)));
        if (v.TimeLeft is { } left) lines.Add(F("sidejobsui.time_left", Clock(left)));
        if (v.ShiftLeft is { } shiftLeft) lines.Add(F("sidejobsui.shift_left", Clock(shiftLeft)));
        if (v.Marker is { } marker) lines.Add(F("sidejobsui.distance", (int)Math.Round(marker.DistanceTo(Here))));
        lines.Add(F("sidejobsui.earned", _earned));
        if (!v.Leader && v.CanHelp) lines.Add(T("sidejobsui.can_help"));
        return new SideJobPanelText(NameOf(v.Job), string.Join('\n', lines), Keys(def));
    }

    private static string Clock(double seconds)
    {
        var s = (int)Math.Ceiling(Math.Max(0, seconds));
        return $"{s / 60}:{s % 60:00}";
    }

    private string Measure(SideJobDef def)
    {
        var v = View;
        var value = (int)Math.Round(v.Value);
        var target = (int)Math.Round(v.Target);
        if (def.Kind == "papers") return F("sidejobsui.papers", value);
        if (def.Kind == "delivery") return F("sidejobsui.portions", value);
        if (def.Kind == "weigh") return F("sidejobsui.scales", value, target);
        if (def.Kind == "freight") return F("sidejobsui.freight_price", target);
        if (def.Kind == "timetable")
            return v.Goal == Texts.BusHold ? F("sidejobsui.hold", value) : value >= 0 ? F("sidejobsui.due_in", value) : F("sidejobsui.late", -value);
        if (def.Id == "telefoonrave") return F("sidejobsui.volume", value);
        if (def.Id == "brugdienst") return F("sidejobsui.bridge", value, target);
        if (def.Id == "melkrit") return F("sidejobsui.tank", value);
        return "";
    }

    private string Keys(SideJobDef def)
    {
        var help = def.Kind switch
        {
            "desk" => "sidejobsui.keys.choose",
            "fryer" => "sidejobsui.keys.fry",
            "weigh" => "sidejobsui.keys.weigh",
            "rhythm" => "sidejobsui.keys.beat",
            "papers" => "sidejobsui.keys.throw",
            "field" when def.Id == "fruitplukken" => "sidejobsui.keys.pick",
            "watch" => "sidejobsui.keys.volume",
            "rules" when def.Id == "kermisdraai" => "sidejobsui.keys.beat",
            "rules" when def.Id == "brugdienst" => "sidejobsui.keys.bridge",
            "rules" when def.Id == "strandpost" => "sidejobsui.keys.answer",
            _ => null,
        };
        return (help is null ? "" : T(help) + " · ") + T("sidejobsui.keys.quit");
    }
}
