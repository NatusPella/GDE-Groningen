using Gde.Core;
using Gde.Environment;
using Gde.Game.Controls;
using Gde.Game.Ui;
using Gde.Net;
using Gde.Story;
using Godot;

namespace Gde.Game.Multiplayer;

/// <summary>
/// The yes or no questions of playing together: group votes, removing a player, "Meedoen?" and missions of
/// others. Add one next to the LanGame; it listens by itself and takes J and N while a question is open.
/// </summary>
public partial class VotePanel : CanvasLayer
{
    private enum Kind { Vote, Mission, Time, Group }

    private sealed class Question
    {
        public required Kind Kind;
        public required int Id;
        public required string Step, Text;
        public double Left;
    }

    private readonly LanGame _lan;
    private readonly Texts _texts;
    private readonly List<Question> _open = [];
    private PanelContainer _card = null!;
    private Label _question = null!, _seconds = null!;

    public VotePanel(LanGame lan, Texts texts) => (_lan, _texts) = (lan, texts);

    public override void _Ready()
    {
        Layer = 10;
        var root = new Control { MouseFilter = Control.MouseFilterEnum.Ignore };
        root.SetAnchorsAndOffsetsPreset(Control.LayoutPreset.FullRect);
        AddChild(root);
        var column = UiTheme.Column(8);
        column.AddChild(UiTheme.Title("users-three", T("multiplayer.vote.title")));
        _question = UiTheme.Label("", UiTheme.ButtonSize, true);
        _question.AutowrapMode = TextServer.AutowrapMode.WordSmart;
        _question.CustomMinimumSize = new Vector2(460, 0);
        column.AddChild(_question);
        var row = UiTheme.Row(8);
        foreach (var (action, key, answer) in new[] { ("activity_yes", "J", "multiplayer.vote.yes"), ("activity_no", "N", "multiplayer.vote.no") })
        {
            // the player's own key or button; the headless test has no input layer
            row.AddChild(UiTheme.KeyCap(GameInput.Shared is { } own && own.Glyphs.Of(action) is { } glyph ? Glyphs.Word(glyph, T) : key));
            row.AddChild(UiTheme.Label(T(answer)));
        }
        _seconds = UiTheme.Label("");
        _seconds.SizeFlagsHorizontal = Control.SizeFlags.ExpandFill;
        _seconds.HorizontalAlignment = HorizontalAlignment.Right;
        row.AddChild(_seconds);
        column.AddChild(row);
        _card = UiTheme.Card(column);
        (_card.AnchorLeft, _card.AnchorRight, _card.AnchorTop, _card.AnchorBottom) = (0.5f, 0.5f, 0.24f, 0.24f);
        _card.GrowHorizontal = Control.GrowDirection.Both;
        _card.Visible = false;
        root.AddChild(_card);
        _lan.Happened += Observe;
    }

    public override void _ExitTree() => _lan.Happened -= Observe;

    private string T(string key) => _texts[new TextKey(key)];

    private string PlayerName(PlayerId player) => _lan.NameOf(player) is { Length: > 0 } name ? name : T("multiplayer.anonymous");

    private void Observe(IEvent happened)
    {
        var me = _lan.Me;
        switch (happened)
        {
            case VoteOpened v when v.Proposer != me && !(v.Kind == VoteKind.Kick && v.Target == me):
                var text = v.Kind switch
                {
                    VoteKind.Kick => string.Format(T("multiplayer.vote.kick"), PlayerName(v.Proposer), PlayerName(v.Target)),
                    VoteKind.Participation when Trip(v.Topic) is { } trip => TripQuestion(PlayerName(v.Proposer), trip),
                    VoteKind.Participation => string.Format(T("multiplayer.vote.join"), PlayerName(v.Proposer)),
                    _ when Menu.ProfileSystem.LevelOf(v.Topic) is { } level => string.Format(T("multiplayer.vote.difficulty"),
                        PlayerName(v.Proposer), T("combatui.difficulty." + level.ToString().ToLowerInvariant())),
                    _ when Menu.ProfileSystem.OptionOf(v.Topic) is { } o => string.Format(T("multiplayer.vote.difficulty_option"),
                        PlayerName(v.Proposer), T($"difficulty.{o.Option}.label"), T($"difficulty.{o.Option}.step.{o.Value}")),
                    _ when CheatList.OfTopic(v.Topic) is { } cheat => string.Format(T("multiplayer.vote.cheat"),
                        PlayerName(v.Proposer), T($"cheats.{cheat.Id}.name")),
                    _ => string.Format(T("multiplayer.vote.group"), PlayerName(v.Proposer)),
                };
                _open.Add(new Question { Kind = Kind.Vote, Id = v.Vote, Step = "", Text = text, Left = v.Seconds });
                break;
            case TimeSkipProposed t when t.Proposer != me:
                _open.RemoveAll(q => q.Kind == Kind.Time);
                var skip = t.Kind == SkipKind.Sleep ? "multiplayer.vote.skip_sleep" : "multiplayer.vote.skip_wait";
                _open.Add(new Question { Kind = Kind.Time, Id = t.Proposal, Step = "", Text = string.Format(T(skip), PlayerName(t.Proposer)), Left = t.Seconds });
                break;
            case TimeSkipRejected or TimeSkipped:
                _open.RemoveAll(q => q.Kind == Kind.Time);
                break;
            case GroupInvited g when g.Player == me:
                _open.RemoveAll(q => q.Kind == Kind.Group && q.Id == g.From.Value);
                _open.Add(new Question { Kind = Kind.Group, Id = g.From.Value, Step = "", Text = string.Format(T("multiplayer.groups.invite"), PlayerName(g.From)), Left = g.Seconds });
                break;
            case VoteResolved v:
                _open.RemoveAll(q => q.Kind == Kind.Vote && q.Id == v.Vote);
                break;
            case MissionInvited m when m.Player == me:
                _open.RemoveAll(q => q.Kind == Kind.Mission && q.Id == m.Mission);
                var title = _lan.Session.StoryContent.Steps.FirstOrDefault(s => s.Id == m.Step)?.Title is { } key ? T(key) : m.Step;
                var invite = string.Format(T("multiplayer.mission.invite"), PlayerName(m.From), title);
                if (m.Spoiler) invite += "\n" + T("multiplayer.mission.spoiler");
                _open.Add(new Question { Kind = Kind.Mission, Id = m.Mission, Step = m.Step, Text = invite, Left = StorySystem.JoinWindow });
                break;
            case MissionFailed f:
                _open.RemoveAll(q => q.Step == f.Step);
                break;
            case StepCompleted s:
                _open.RemoveAll(q => q.Step == s.Step);
                break;
        }
    }

    private Atlas.TripOffer? Trip(string topic)
    {
        var from = _lan.Session.Simulation.Find(_lan.Me)?.Position ?? default;
        return _lan.Session.Map.Offer(topic, from);
    }

    // where to and what it costs this player, before the yes
    private string TripQuestion(string proposer, Atlas.TripOffer trip)
    {
        var name = trip.Name ?? T("multiplayer.vote.spot");
        var km = (trip.Metres / 1000).ToString("0.0", System.Globalization.CultureInfo.GetCultureInfo("nl-NL"));
        if (trip.Option is not { } option) return string.Format(T("multiplayer.vote.trip_free"), proposer, name, km);
        if (option.Blocked is { } why) return string.Format(T("multiplayer.vote.trip_blocked"), proposer, name, km, _texts[why]);
        return string.Format(T("multiplayer.vote.trip"), proposer, name, km, option.Price, Math.Max(1, (int)Math.Round(option.Seconds / 60)));
    }

    public override void _Process(double delta)
    {
        if (!_lan.Online) _open.Clear();
        for (var i = _open.Count - 1; i >= 0; i--)
            if ((_open[i].Left -= delta) <= 0) _open.RemoveAt(i);
        _card.Visible = _open.Count > 0;
        if (_open.Count == 0) return;
        _question.Text = _open[0].Text;
        _seconds.Text = string.Format(T("multiplayer.vote.seconds"), (int)Math.Ceiling(_open[0].Left));
    }

    public override void _Input(InputEvent happened)
    {
        if (_open.Count == 0 || GameInput.Shared is not { } input || GetViewport().GuiGetFocusOwner() is LineEdit) return;
        var yes = input.Pressed(happened, "activity_yes");
        if (!yes && !input.Pressed(happened, "activity_no")) return;
        Answer(yes);
        GetViewport().SetInputAsHandled();
    }

    /// <summary>Answers the question on screen; also for touch buttons.</summary>
    public void Answer(bool yes)
    {
        if (_open.Count == 0) return;
        var q = _open[0];
        _open.RemoveAt(0);
        _lan.Submit(q.Kind switch
        {
            Kind.Mission => new JoinMission(_lan.Me, q.Id, yes),
            Kind.Time => new AnswerTimeSkipCommand(_lan.Me, q.Id, yes),
            Kind.Group => new AnswerGroupInvite(_lan.Me, new PlayerId(q.Id), yes),
            _ => new CastVoteCommand(_lan.Me, q.Id, yes),
        });
    }
}
