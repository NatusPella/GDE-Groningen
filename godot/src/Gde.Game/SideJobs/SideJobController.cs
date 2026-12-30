using Gde.Game.Audio;
using System.Globalization;
using Gde.Core;
using Gde.Economy;
using Gde.Game.Activities;
using Gde.SideJobs;
using Texts = Gde.SideJobs.Texts;

namespace Gde.Game.SideJobs;

public enum SideJobInput { Use, Yes, No, Up, Down, Quit, Choice, Other }

/// <summary>The goal of a running shift for the goal bar: two to four words and how far.</summary>
public sealed record SideJobGoal(string Title, int Done, int Total);

/// <summary>
/// What one player sees and does with the side jobs: invitation, shift panel, messages, earnings and the mapping of
/// keys to commands. Reads the simulation and only talks back through commands.
/// </summary>
public sealed class SideJobController(Simulation simulation, SideJobSystem jobs, JobSystem shifts, EconomyCatalog catalog,
    PlayerId me, Func<TextKey, string> translate)
{
    public const double MessageSeconds = 3.5, SummarySeconds = 8, ConfirmSeconds = 3;
    private const double BinReach = PaperRun.ContainerRadius, FruitReach = 2.6, CallReach = 4, PostReach = 45;

    private static readonly CultureInfo Dutch = Gde.Core.DutchCulture.Culture;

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
    private TextKey? _seenPrompt;
    private int _seenFacts;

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

    public static readonly string[] FirstShiftStories =
        ["taxi", "bezorger", "nachtbezorger", "krantenwijk", "vracht", "bus", "lijn", "museumbus", "suikerbieten", "herstelploeg", "oogtv", "vandermeden", "schouwburg", "bernardrit"];

    // the boss, the customer and the streak: each player hears their own, also a guest, from the view alone
    private void Narrate()
    {
        var flavor = jobs.Data.FlavorOf(View.Job);
        if (View.Shift != _seenShift)
        {
            (_seenShift, _seenJob, _seenRound, _seenStreak, _age, _failed) = (View.Shift, View.Job, View.Round, View.Streak, 0, false);
            (_seenPrompt, _seenFacts) = (null, 0);
            _queue.Clear();
            if (View.ShiftNumber == 1 && flavor.Intro is { } intro)
                foreach (var line in intro) Queue(flavor.Boss is { } boss ? T(boss) + ": " + T(line) : T(line), IntroSeconds);
            else if ((flavor.Tagline ?? flavor.Blurb) is { } tagline) Queue(NameOf(View.Job) + ": " + T(tagline), MessageSeconds);
            if (flavor.Arrive is { } arrive) Queue(T(arrive), IntroSeconds);
            if (flavor.Beat is { } open) Queue(T(View.ShiftNumber <= jobs.Data.Flavor.CardShifts ? open.First : open.Open), IntroSeconds);
            // what is at stake is said once at the start, not kept on the card
            if (View.ShiftNumber <= jobs.Data.Flavor.CardShifts && flavor.Card is { } card) Queue(T(card.End), IntroSeconds);
        }
        Tell();
        if (View.Round > _seenRound)
        {
            _seenRound = View.Round;
            // the very first shift of a paid job tells a little story along the way (issue 1621)
            if (View.ShiftNumber == 1 && View.Round <= 2 && FirstShiftStories.Contains(View.Job))
                Queue(T(new TextKey($"sidejobs.first.{View.Job}.{View.Round - 1}")), IntroSeconds);
            if (flavor.Beat is { Client.Length: > 0 } beat) Queue(T(beat.Client[(View.Round - 1 + View.Shift) % beat.Client.Length]), IntroSeconds);
        }
        if (View.Streak > _seenStreak)
        {
            _seenStreak = View.Streak;
            foreach (var milestone in jobs.Data.Flavor.Milestones)
                if (milestone.Streak == View.Streak) Queue(T(milestone.Text), IntroSeconds);
        }
    }

    // a long name of a customer or cargo is a message once; the card only keeps a few words
    private void Tell()
    {
        if (jobs.Data.Jobs[View.Job].Kind == "desk") return;
        if (View.Prompt is { } prompt && prompt != _seenPrompt && Long(T(prompt))) Queue(T(prompt), IntroSeconds);
        _seenPrompt = View.Prompt;
        if (View.Facts.Count > _seenFacts)
            foreach (var fact in View.Facts)
                if (Long(T(fact))) Queue(T(fact), IntroSeconds);
        _seenFacts = View.Facts.Count;
    }

    private const int ShortWords = 4;
    private static bool Long(string text) => text.Split(' ', StringSplitOptions.RemoveEmptyEntries).Length > ShortWords;

    private void Queue(string text, double seconds) => _queue.Enqueue((ActionKey(text), seconds));

    // the port's action key; the JavaScript texts name it as {E} or {SPACE}
    private static string ActionKey(string text) => text.Replace("{E}", "E").Replace("{SPACE}", "E");

    /// <summary>The steps of the rule card of the first shifts, while their moment lasts; without its label.</summary>
    private IEnumerable<string> Steps()
    {
        if (View.ShiftNumber > jobs.Data.Flavor.CardShifts || jobs.Data.FlavorOf(View.Job).Card is not { } card) yield break;
        foreach (var rule in card.Rules)
        {
            if (_age < rule.After || _age > rule.After + rule.Seconds) continue;
            var steps = rule.Steps.Length > 0 ? string.Join(" → ", rule.Steps.Select(s => T(s))) : rule.Action is { } action ? T(action) : "";
            yield return ActionKey(steps);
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

    /// <summary>Whether this player is on a bus service, so the bus can be let down.</summary>
    public bool OnBus => jobs.Describe(me, View) && jobs.Data.Jobs[View.Job].Kind == "timetable";

    public void Kneel() => Post(new SideJobAct(me, 1));

    // the use key is also getting in and out: only take it when the job can do something with it here
    private bool ActsNow(SideJobDef def) => def.Kind switch
    {
        "rhythm" or "weigh" => true,
        // the doors of the bus; anywhere else the button gets out
        "timetable" => View.Goal == Texts.BusOpen || View.Goal == Texts.BusClose || View.Goal == Texts.BusBoarding,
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

    private void Say(string text, double seconds = MessageSeconds)
    {
        (Message, _messageLeft) = (text, seconds);
        ShownText.Say(text, SpeechClass.Job);
    }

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

    /// <summary>Where the beets of the running harvest shift are brought, null outside one.</summary>
    public WorldPos? BeetHeap => Working && View.Job.Contains("bieten", StringComparison.Ordinal) ? jobs.Data.Jobs[View.Job].Start : null;

    /// <summary>The goal of the running shift in a few words; the whole sentence where there is no shorter one.</summary>
    public string ShortGoal(TextKey goal)
    {
        var key = "ui_c.goal." + goal.Id;
        var text = T(key);
        return ActionKey(text == key ? T(goal) : text);
    }

    /// <summary>For the goal bar; null without a shift, so the story comes back by itself.</summary>
    public SideJobGoal? Goal => Working ? new SideJobGoal(ShortGoal(View.Goal), View.Done, View.Total > 1 ? View.Total : 0) : null;

    /// <summary>The goal bar during a shift (hud_panel.js: the shift goes before the story); null without a shift.
    /// The goal is the last line before the distance: that is what the bar shows of a pushed text.</summary>
    public string? GoalText(WorldPos from)
    {
        if (!Working) return null;
        var text = NameOf(View.Job);
        if (View.Total > 1) text += "\n" + F("sidejobsui.progress", View.Done, View.Total);
        text += "\n" + ShortGoal(View.Goal);
        if (View.Marker is { } marker) text += $"\n{marker.DistanceTo(from):0} m";
        return text;
    }

    private readonly CardModel _card = new();

    /// <summary>The card of the running shift: only what the player needs now. Empty without a shift.</summary>
    /// <param name="goalInBar">False while the goal bar says something else: then the card names the goal.</param>
    public CardModel Card(bool goalInBar = true)
    {
        _card.Title = _card.Clock = _card.PipsIcon = "";
        _card.Rows.Clear();
        _card.Keys.Clear();
        if (!Working) return _card;
        var v = View;
        var def = jobs.Data.Jobs[v.Job];
        if ((v.TimeLeft ?? v.ShiftLeft) is { } left) _card.Clock = CardModel.Time(left);
        if (v.Quality is { } quality)
        {
            _card.PipsIcon = def.Kind switch { "delivery" => "thermometer", "freight" => "package", "taxi" => "heart", _ => "star" };
            _card.Pips = (int)Math.Round(Math.Clamp(quality, 0, 1) * 5);
        }
        // what sort of work this is, with its trade (game/js/sidejobprofiel.js)
        _card.Rows.Add(new CardRow(T(new TextKey(def.Kind == "desk" ? "sidejobs.family.desk" : "sidejobs.family.shift")), def.Kind == "desk" ? "briefcase" : "clock"));
        if (!goalInBar) _card.Rows.Add(new CardRow(ShortGoal(v.Goal), "navigation-arrow"));
        // never a silent wait: how long until the next one (game/js/missiefeedback.js)
        if (v.WaitLeft is { } wait) _card.Rows.Add(new CardRow(F("sidejobsui.next_in", CardModel.Time(wait)), "hourglass"));
        // the level of the dots in a word too: colour is never the only meaning
        if (v.Quality is { } level && v.Job != "soep")
            _card.Rows.Add(new CardRow(T(new TextKey(level >= 0.6 ? "sidejobsui.level.good" : level >= 0.3 ? "sidejobsui.level.careful" : "sidejobsui.level.low")), _card.PipsIcon));
        // the soup in the pan, with a word about the driving (game/js/soepstatus.js)
        if (v.Job == "soep" && v.Quality is { } soup)
            _card.Rows.Add(new CardRow(T(new TextKey(soup < 0.3 ? "sidejobs.soup.empty" : soup < 0.65 ? "sidejobs.soup.careful" : soup < 0.97 ? "sidejobs.soup.spilled" : "sidejobs.soup.calm"))));
        foreach (var step in Steps()) _card.Rows.Add(new CardRow(step));
        var desk = def.Kind == "desk";
        if (v.Prompt is { } prompt && (desk || !Long(T(prompt)))) _card.Rows.Add(new CardRow(T(prompt)));
        foreach (var fact in v.Facts)
            if (desk || !Long(T(fact))) _card.Rows.Add(new CardRow(T(fact)));
        if (def.Kind == "fryer")
            foreach (var order in v.Options.GroupBy(o => o))
                _card.Rows.Add(new CardRow(F("sidejobsui.order_line", order.Count(), T(order.Key))));
        else
            for (var i = 0; i < v.Options.Count; i++) _card.Rows.Add(new CardRow(T(v.Options[i]), Mark: (i + 1).ToString(Dutch)));
        if (Measure(def) is { } measure) _card.Rows.Add(measure);
        if (_earned > 0) _card.Rows.Add(new CardRow("€" + _earned.ToString("N0", Dutch), "coins"));
        if (!v.Leader && v.CanHelp) _card.Keys.Add(new CardKey("handshake", ["foot_interact"], Word: "help"));
        Keys(def, _card.Keys);
        return _card;
    }

    // a number with its sign, not a sentence
    private CardRow? Measure(SideJobDef def)
    {
        var v = View;
        var value = (int)Math.Round(v.Value);
        var target = (int)Math.Round(v.Target);
        if (def.Kind == "papers") return new(value.ToString(Dutch), "newspaper");
        if (def.Kind == "delivery") return new(value.ToString(Dutch), "package");
        if (def.Kind == "weigh") return new(F("ui_c.scales", value, target), "gauge");
        if (def.Kind == "freight") return new("€" + target.ToString("N0", Dutch), "coins");
        if (def.Kind == "timetable")
            return v.Goal == Texts.BusHold ? new(F("ui_c.seconds", value), "hourglass")
                : value >= 0 ? new(F("ui_c.seconds", value), "bus") : new(F("ui_c.late", -value), "warning");
        if (def.Id == "telefoonrave") return new(value.ToString(Dutch), "speaker-high");
        if (def.Id == "brugdienst") return new(F("ui_c.bridge", value, target), "boat");
        if (def.Id == "melkrit") return new(F("ui_c.tank", value), "thermometer");
        return null;
    }

    private static void Keys(SideJobDef def, List<CardKey> into)
    {
        string[] use = ["foot_interact"], updown = ["menu_up", "menu_down"];
        switch (def.Kind)
        {
            case "desk": into.Add(new CardKey("list-checks", [], "1-3", Word: "pick")); break;
            case "fryer": into.Add(new CardKey("cooking-pot", [], "1-5", Word: "bake")); break;
            case "weigh": into.Add(new CardKey("gauge", updown, Word: "weigh")); into.Add(new CardKey("package", use, Word: "grab")); break;
            case "rhythm": into.Add(new CardKey("music-notes", use, Word: "beat")); break;
            case "papers": into.Add(new CardKey("newspaper", use, Word: "deliver")); break;
            case "watch": into.Add(new CardKey("speaker-high", updown, Word: "volume")); break;
            case "field" when def.Id == "fruitplukken": into.Add(new CardKey("hand-grabbing", use, Word: "pluck")); break;
            case "rules" when def.Id == "kermisdraai": into.Add(new CardKey("music-notes", use, Word: "beat")); break;
            case "rules" when def.Id == "brugdienst": into.Add(new CardKey("boat", use, Word: "bridge")); break;
            case "rules" when def.Id == "strandpost": into.Add(new CardKey("megaphone", use, Word: "call")); break;
        }
        into.Add(new CardKey("x-circle", ["minigame_quit"], Word: "stop"));
    }
}
