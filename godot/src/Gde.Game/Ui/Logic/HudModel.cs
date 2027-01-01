using Gde.Core;
using Gde.Economy;
using Gde.Police;
using Gde.Saving;
using Gde.Story;
using Gde.Vehicles;

namespace Gde.Ui;

public enum HudMode { Slim, All, Minimal }

/// <summary>What the HUD shows of one player this frame. Null means: the game has nothing to say about it.</summary>
public struct HudInput
{
    public long? Money;
    public int Stars;
    public PolicePhase Phase;
    public int? Health;
    public int? Armor;
    /// <summary>The weapon in the hand, with what is loaded; null for bare hands.</summary>
    public string? Weapon;
    public int Rounds;
    public double? ClockMinutes;
    /// <summary>The name of a special day, shown beside the clock; the player never sees a date (#1396).</summary>
    public string? Day;
    public int? Kmh;
    public TextKey? Objective;
    public TextKey? Prompt;
    public TextKey? Help;
    /// <summary>Text the game already put together (goal with distance, prompt with a name); goes before the keys.</summary>
    public string? ObjectiveText;
    public string? PromptText;
}

public struct HudVisibility
{
    public bool Money, Stars, Health, Clock, Speed, Objective, Prompt, Help;
}

/// <summary>A question to this player that the group asked: join a mission or a shift.</summary>
public readonly record struct Invite(int Id, bool IsJob, TextKey Title);

/// <summary>
/// The HUD of one player: what is on screen when ("bij behoefte", ADR 0040 and hudrules.js), the notices
/// that belong to this player and the open invitation.
/// </summary>
public sealed class HudModel(PlayerId player)
{
    public const double MoneyShow = 4, PeekShow = 4, ClockShow = 4, HelpShow = 8, InviteSeconds = 15;
    public const int LowHealth = 30;
    /// <summary>The opening: finishing its films is no success to report.</summary>
    public const string OpeningStep = "M00";
    private const double Never = 1e9;

    /// <summary>Whether cards at the top left would run under the goal bar in the middle of the top.</summary>
    public static bool CardsUnderGoal(double width, double goal, double cards, double edge, double gap) =>
        cards > 0 && goal > 0 && edge + cards + gap > (width - goal) / 2;

    /// <summary>How red the edges of the screen are (#436, lowhealthrules.js): nothing from a quarter of the health up.</summary>
    public static double HurtLevel(int? health) => health is not { } hp || hp >= 25 ? 0 : Math.Min(1, 1 - Math.Max(0, hp) / 25.0);

    private double _moneyAge = Never, _peekAge = Never, _clockAge = Never, _helpAge;
    private bool _seen;
    private readonly HashSet<TextKey> _taught = [];

    public PlayerId Player { get; } = player;
    /// <summary>What a finished step says, for the steps that say something.</summary>
    public Func<string, TextKey?>? DoneText { get; set; }
    /// <summary>The result card says the done line: no second message for it.</summary>
    public bool CardSaysDone { get; set; }
    /// <summary>The words of a key, to see that two keys say the same.</summary>
    public Func<TextKey, string>? Words { get; set; }
    public HudMode Mode { get; set; } = HudMode.Slim;
    public NoticeQueue Notices { get; } = new() { Rhythm = new NoticeRhythm() };
    public HudInput Input { get; private set; }
    public HudVisibility Visible { get; private set; }
    /// <summary>What the money changed by, while the change is still news; else 0.</summary>
    public long MoneyDelta { get; private set; }
    public Invite? Invite { get; private set; }
    public double InviteLeft { get; private set; }

    /// <summary>Opening or closing the menu or the map shows money and clock for a moment.</summary>
    public void Peek() => _peekAge = 0;

    public void Update(in HudInput input, double delta, bool held = false)
    {
        var last = Input;
        if (_seen)
        {
            if (input.Money != last.Money)
            {
                _moneyAge = 0;
                MoneyDelta = input.Money - last.Money ?? 0;
            }
            if (Hour(input.ClockMinutes) != Hour(last.ClockMinutes)) _clockAge = 0;
        }
        // a key hint is said once: going from walking to driving and back does not repeat it (ADR 0096)
        if (input.Help != last.Help) _helpAge = input.Help is { } help && !_taught.Add(help) ? Never : 0;
        _seen = true;
        Input = input;
        Notices.Clock = input.ClockMinutes;

        var all = Mode == HudMode.All;
        var minimal = Mode == HudMode.Minimal;
        var peek = _peekAge < PeekShow;
        Visible = new HudVisibility
        {
            Money = input.Money is not null && !minimal && (all || peek || _moneyAge < MoneyShow),
            Stars = input.Stars > 0,
            // health is there while it is not whole (route B): nothing to see means nothing wrong
            Health = input.Health is { } hp && (all || hp <= LowHealth || (!minimal && (hp < 100 || input.Armor > 0 || input.Weapon is not null))),
            Clock = input.ClockMinutes is not null && !minimal && (all || peek || _clockAge < ClockShow),
            Speed = input.Kmh is not null,
            Objective = input.Objective is not null || input.ObjectiveText is { Length: > 0 },
            Prompt = (input.Prompt is not null || input.PromptText is { Length: > 0 }) && !minimal,
            Help = input.Help is not null && !minimal && (all || _helpAge < HelpShow),
        };

        if (_moneyAge >= MoneyShow) MoneyDelta = 0;

        if (held) return;
        _moneyAge += delta;
        _peekAge += delta;
        _clockAge += delta;
        _helpAge += delta;
        Notices.Tick(delta);
        if (Invite is not null && (InviteLeft -= delta) <= 0) Invite = null;
    }

    private static int Hour(double? minutes) => minutes is { } m ? (int)(m / 60) : -1;

    /// <summary>Takes the events of one simulation step; only what concerns this player is shown.</summary>
    public void On(IReadOnlyList<IEvent> events, Func<TextKey, int> length)
    {
        for (var i = 0; i < events.Count; i++)
        {
            switch (events[i])
            {
                case MoneyChanged m when m.Player == Player: _moneyAge = 0; break;
                case PoliceNotice n when n.Player == Player: Add(new(n.Text, Priority: Notice.Urgent), length); break;
                // why the legs give way during a chase
                case PlayerStumbled g when g.Player == Player: Add(new(PoliceText.Stumbled, Priority: Notice.Urgent), length); break;
                case PlayerWinded w when w.Player == Player && w.Tired: Add(new(PoliceText.Winded, Priority: Notice.Urgent), length); break;
                case SpeedCameraRecord r when r.Player == Player:
                    Add(new(new($"police.flits.{(r.First ? "first" : "better")}.{r.Medal}"), Amount: r.Kmh, Priority: Notice.Mission), length);
                    break;
                case Gde.Economy.LookStarsEarned s when s.Player == Player:
                    Add(new(new("economy.stars.earned"), new TextKey($"economy.stars.{s.Stars}"), s.Reward), length);
                    break;
                case Gde.Racing.CarMeetSaid m when m.Player == Player: Add(new(m.Text), length); break;
                case VehicleRefused r when r.Player == Player: Add(new(r.Reason), length); break;
                case Refused r when r.Player == Player: Add(new(r.Why), length); break;
                case Gde.Vehicles.ImplementToggled gear when gear.Player == Player:
                Add(new(new(gear.Pto ? gear.On ? "ui.notice.pto_on" : "ui.notice.pto_off" : gear.On ? "ui.notice.lift_down" : "ui.notice.lift_up")), length);
                break;
            case Gde.Economy.VehicleDiscovered v when v.Player == Player: Add(new(new("ui.notice.vehicle_discovered")), length); break;
                case JobAborted j when j.Player == Player: Add(new(new("ui.notice.job_aborted"), Priority: Notice.Mission), length); break;
                case GameImportFailed f when f.Player == Player: Add(new(f.Reason), length); break;
                case GameImported g when g.Player == Player: Add(new(new("ui.notice.imported")), length); break;
                case StoryMessage s when s.Player == Player: Add(new(s.Text, From: s.From, Priority: Notice.Mission), length); break;
                case StepCompleted s when s.Player == Player && s.Step != OpeningStep:
                    var passed = new Notice(new(s.Reward > 0 ? "ui.notice.step_done" : "ui.notice.step_done_free"), new TextKey($"story.{s.Step}.title"), s.Reward, Priority: Notice.Mission);
                    // the card or banner says it; the log keeps it
                    if (CardSaysDone) Notices.Record(passed);
                    else Add(passed, length);
                    if (!CardSaysDone && (s.Done ?? DoneText?.Invoke(s.Step)) is { } said) Add(new(said, Priority: Notice.Mission), length);
                    if (s.HandBack is { } back) Add(new(back, Priority: Notice.Mission), length);
                    break;
                case ChoiceMade c when c.Player == Player: Add(new(c.Reply, Priority: Notice.Mission), length); break;
                // talk on the road is a subtitle, not a message
                case SpokenLine l when l.Player == Player && l.Kind != SpokenKind.Banter:
                    Add(new(l.Text, From: l.Speaker, Priority: l.Kind == SpokenKind.Instruction ? Notice.Mission : Notice.Info), length);
                    break;
                case StageStarted s when s.Player == Player:
                    // the goal bar shows the label: a goal in the same words is only logged
                    if (s.Goal is { } goal && s.Label is { } label && Words is { } words && words(goal) == words(label))
                        Notices.Record(new(goal, Priority: Notice.Mission));
                    else if (s.Goal is { } other) Add(new(other, Priority: Notice.Mission), length);
                    foreach (var line in (ReadOnlySpan<TextKey?>)[s.Pressure, s.Outcome, s.Say])
                        if (line is { } key) Add(new(key, Priority: Notice.Mission), length);
                    break;
                case MissionFailed f when f.Player == Player:
                    var failed = new Notice(new("ui.notice.mission_failed"), new TextKey($"story.{f.Step}.title"), Priority: Notice.Mission);
                    if (CardSaysDone) Notices.Record(failed);
                    else Add(failed, length);
                    break;
                case CareerLevelUp c when c.Player == Player: Add(new(new("ui.notice.level_up"), c.Title, c.Level, Priority: Notice.Tip), length); break;
                case MissionInvited m when m.Player == Player:
                    (Invite, InviteLeft) = (new Invite(m.Mission, false, new TextKey($"story.{m.Step}.title")), InviteSeconds);
                    break;
                case JobInvited j when j.Player == Player:
                    (Invite, InviteLeft) = (new Invite(j.Shift, true, new TextKey("ui.invite.job")), InviteSeconds);
                    break;
            }
        }
    }

    private void Add(Notice notice, Func<TextKey, int> length) => Notices.Add(notice, length(notice.Text));

    /// <summary>The command that answers the open invitation, or null when there is none. No answer means no.</summary>
    public ICommand? Answer(bool yes)
    {
        if (Invite is not { } invite) return null;
        Invite = null;
        return invite.IsJob ? new AnswerJobCommand(Player, invite.Id, yes) : new JoinMission(Player, invite.Id, yes);
    }
}
