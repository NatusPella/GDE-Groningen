using Gde.Core;
using Gde.Environment;
using Gde.Game.Controls;
using Gde.Game.Ui;
using Gde.Net;
using Gde.Story;
using Gde.Ui;
using Godot;

namespace Gde.Game.Multiplayer;

/// <summary>
/// The yes or no questions of playing together: group votes, removing a player, "Meedoen?" and missions of
/// others. Add one next to the LanGame; it listens by itself and takes J and N while a question is open.
/// </summary>
public partial class VotePanel : CanvasLayer
{
    private enum Kind { Vote, Mission, Time, Group, Dropped, Held }

    private sealed class Question
    {
        public required Kind Kind;
        public required int Id;
        public required string Step, Text;
        public PlayerId From;
        public double Left;
        /// <summary>The own answer once given; the line stays until the vote is decided.</summary>
        public bool? Answer;
        /// <summary>A vote that waits for others keeps its line; an answered invitation is gone at once.</summary>
        public bool Mine;
    }

    private readonly LanGame _lan;
    private readonly Texts _texts;
    private readonly List<Question> _open = [];
    private const int Wide = 900, Narrowest = 240, Low = 180, QuestionLine = 320;
    private float _fitted;
    private PanelContainer _card = null!;
    private BoxContainer _lines = null!;
    private Label _question = null!, _seconds = null!;
    private HBoxContainer _dots = null!, _keys = null!;
    private readonly List<PlayerView> _players = [];
    private string _drawn = "";

    public VotePanel(LanGame lan, Texts texts) => (_lan, _texts) = (lan, texts);

    // one line at the bottom of the screen (.stem): it asks, it never takes the game over
    public override void _Ready()
    {
        Layer = 10;
        var root = new Control { MouseFilter = Control.MouseFilterEnum.Ignore };
        root.SetAnchorsAndOffsetsPreset(Control.LayoutPreset.FullRect);
        AddChild(root);
        // where the strip is too narrow for one line, the answers go under the question
        // not a VBoxContainer: Fit turns it upright or flat, which that refuses
        _lines = new BoxContainer { Vertical = true };
        _lines.AddThemeConstantOverride("separation", 9);
        var asked = UiTheme.Row(24);
        asked.AddChild(UiKit.Picture("users-three", 57, UiTheme.Ink));
        _question = UiTheme.Label("", 36, true);
        _question.VerticalAlignment = VerticalAlignment.Center;
        asked.AddChild(_question);
        _lines.AddChild(asked);
        var row = UiTheme.Row(24);
        _lines.AddChild(row);
        _dots = UiTheme.Row(9);
        row.AddChild(_dots);
        _keys = UiTheme.Row(12);
        foreach (var (action, key, answer) in new[] { ("activity_yes", "J", "multiplayer.vote.yes"), ("activity_no", "N", "multiplayer.vote.no") })
        {
            // the player's own key or button; the headless test has no input layer
            _keys.AddChild(UiTheme.KeyCap(GameInput.Shared is { } own && own.Glyphs.Of(action) is { } glyph ? Glyphs.Word(glyph, T) : key));
            var word = UiTheme.Label(T(answer), UiTheme.TileSize, true);
            word.VerticalAlignment = VerticalAlignment.Center;
            _keys.AddChild(word);
        }
        row.AddChild(_keys);
        _seconds = UiTheme.Label("", UiTheme.HelpSize, false, UiTheme.SoftInk);
        _seconds.VerticalAlignment = VerticalAlignment.Center;
        row.AddChild(_seconds);
        _card = UiTheme.Card(_lines);
        var sheet = UiTheme.Sheet(UiTheme.Paper, 6);
        (sheet.ContentMarginLeft, sheet.ContentMarginRight, sheet.ContentMarginTop, sheet.ContentMarginBottom) = (27, 27, 18, 18);
        UiTheme.Panel(_card, sheet);
        UiZones.Rank(_card, HudRank.Question);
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
            // somebody fell away: whether to wait is a choice of who is still here
            case PlayerDropped d when d.Player != me:
                _open.RemoveAll(q => q.Kind == Kind.Dropped && q.Id == d.Player.Value);
                _open.Add(new Question { Kind = Kind.Dropped, Id = d.Player.Value, Step = "", Text = string.Format(T("multiplayer.wait.ask"), PlayerName(d.Player)), Left = Protocol.ResumeWindow });
                break;
            case PlayerJoined j:
                _open.RemoveAll(q => q.Kind == Kind.Dropped && q.Id == j.Player.Value);
                break;
            case WorldHeld h:
                _open.RemoveAll(q => q.Kind is Kind.Dropped or Kind.Held);
                if (h.Held) _open.Add(new Question { Kind = Kind.Held, Id = h.Player.Value, Step = "", Text = string.Format(T("multiplayer.wait.held"), PlayerName(h.Player)), Left = WaitSystem.MaxSeconds });
                break;
            // the own proposal: the line shows that the others are being asked
            case VoteOpened v when v.Proposer == me && v.Kind != VoteKind.Participation:
                _open.Add(new Question { Kind = Kind.Vote, Id = v.Vote, Step = "", Text = T("multiplayer.vote.mine"), Left = v.Seconds, From = me, Answer = true, Mine = true });
                break;
            case VoteOpened v when v.Proposer != me && !(v.Kind == VoteKind.Kick && v.Target == me):
                var text = v.Kind switch
                {
                    VoteKind.Kick => string.Format(T("multiplayer.vote.kick"), PlayerName(v.Proposer), PlayerName(v.Target)),
                    VoteKind.Participation when Trip(v.Topic) is { } trip => TripQuestion(PlayerName(v.Proposer), trip),
                    VoteKind.Participation when v.Topic.StartsWith(CrewSystem.Prefix, StringComparison.Ordinal) =>
                        string.Format(T("multiplayer.crew.ask." + v.Topic[CrewSystem.Prefix.Length..]), PlayerName(v.Proposer)),
                    VoteKind.Participation => string.Format(T("multiplayer.vote.join"), PlayerName(v.Proposer)),
                    _ when GroupLoad.SavedAt(v.Topic) is { } saved => string.Format(T("multiplayer.vote.load"),
                        PlayerName(v.Proposer), UiFormat.Date(saved.ToLocalTime())),
                    _ when WaitSystem.Of(v.Topic) is { } gone => string.Format(T("multiplayer.vote.wait"), PlayerName(v.Proposer), PlayerName(gone)),
                    _ when Menu.ProfileSystem.LevelOf(v.Topic) is { } level => string.Format(T("multiplayer.vote.difficulty"),
                        PlayerName(v.Proposer), T("combatui.difficulty." + level.ToString().ToLowerInvariant())),
                    _ when Menu.ProfileSystem.OptionOf(v.Topic) is { } o => string.Format(T("multiplayer.vote.difficulty_option"),
                        PlayerName(v.Proposer), T($"difficulty.{o.Option}.label"), T($"difficulty.{o.Option}.step.{o.Value}")),
                    _ when CheatList.OfTopic(v.Topic) is { } cheat => string.Format(T("multiplayer.vote.cheat"),
                        PlayerName(v.Proposer), T($"cheats.{cheat.Id}.name")),
                    _ => string.Format(T("multiplayer.vote.group"), PlayerName(v.Proposer)),
                };
                _open.Add(new Question
                {
                    Kind = Kind.Vote, Id = v.Vote, Step = "", Text = text, Left = v.Seconds, From = v.Proposer, Mine = v.Kind != VoteKind.Participation,
                });
                break;
            case TimeSkipProposed t when t.Proposer == me:
                _open.RemoveAll(q => q.Kind == Kind.Time);
                _open.Add(new Question { Kind = Kind.Time, Id = t.Proposal, Step = "", Text = T("multiplayer.vote.mine"), Left = t.Seconds, From = me, Answer = true, Mine = true });
                break;
            case TimeSkipProposed t when t.Proposer != me:
                _open.RemoveAll(q => q.Kind == Kind.Time);
                var skip = t.Kind == SkipKind.Sleep ? "multiplayer.vote.skip_sleep"
                    : t.Hour == StoryFacts.NightFrom ? "multiplayer.vote.skip_night" : "multiplayer.vote.skip_wait";
                _open.Add(new Question { Kind = Kind.Time, Id = t.Proposal, Step = "", Text = string.Format(T(skip), PlayerName(t.Proposer)), Left = t.Seconds, From = t.Proposer, Mine = true });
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
                if (m.Spoiler) invite += " " + T("multiplayer.mission.spoiler");
                _open.Add(new Question { Kind = Kind.Mission, Id = m.Mission, Step = m.Step, Text = invite, Left = StorySystem.JoinWindow, From = m.From });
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
        return _lan.Session.Map.Offer(topic, from, _lan.Me);
    }

    // where to and what it costs this player, before the yes
    private string TripQuestion(string proposer, Atlas.TripOffer trip)
    {
        var name = trip.Name ?? T("multiplayer.vote.spot");
        var km = (trip.Metres / 1000).ToString("0.0", Gde.Core.DutchCulture.Culture);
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
        var q = Asked ?? _open[0];
        var fresh = _question.Text != q.Text;
        if (fresh) _question.Text = q.Text;
        _keys.Visible = q.Answer is null;
        _seconds.Text = string.Format(T("multiplayer.vote.seconds"), (int)Math.Ceiling(q.Left));
        Dots(q);
        Fit(fresh);
    }

    private (bool Low, float Left, float Room) _spot;

    // between the corners low on the screen, or top left where a small window has no room there
    private void Spot()
    {
        var view = GetViewport().GetVisibleRect().Size;
        var (left, right, status, goal) = (0f, view.X, view.X, (float)SafeArea.Margins(Inset.Edge).Top);
        foreach (var node in GetTree().GetNodesInGroup(UiZones.Panels))
        {
            if (node is not Control part || !UiZones.Visible(part)) continue;
            var at = part is Map.Minimap map ? map.Footprint : part.GetGlobalRect();
            if (!at.HasArea()) continue;
            switch (UiZones.RankOf(part))
            {
                case HudRank.Goal: goal = at.End.Y; break;
                case HudRank.Status: status = Math.Min(status, at.Position.X); break;
                case HudRank.Map or HudRank.Health or HudRank.Arm when at.GetCenter().X < view.X / 2: left = Math.Max(left, at.End.X); break;
                case HudRank.Map or HudRank.Health or HudRank.Arm: right = Math.Min(right, at.Position.X); break;
            }
        }
        if (GetTree().GetFirstNodeInGroup(Touch.TouchControls.TopButtons) is Touch.TouchControls fingers)
            right = Math.Min(right, view.X - fingers.Cluster.Width);
        _spot = QuestionSpot.Place(view.X, Math.Max(left, QuestionSpot.Side), Math.Min(right, view.X - QuestionSpot.Side), status, HudStyle.Gap);
        _below = goal + HudStyle.Gap;
    }

    private float _below;

    private void Stand()
    {
        var view = GetViewport().GetVisibleRect().Size;
        var size = _card.Size;
        if (!_spot.Low)
        {
            _card.Position = new Vector2(_spot.Left, _below);
            return;
        }
        if (_hud is null || !IsInstanceValid(_hud)) _hud = GetTree().Root.FindChildren("*", "", true, false).OfType<HudView>().FirstOrDefault();
        // over the column low in the middle, never on the message or the key hint there
        var bottom = Math.Min(view.Y - Low, _hud is { } hud && hud.LowTop < view.Y ? hud.LowTop - 18 : view.Y);
        _card.Position = new Vector2(QuestionSpot.Left(view.X, size.X, _spot.Left, _spot.Room), bottom - size.Y);
    }

    // a long question wraps; a short one keeps the line as narrow as its words. Where the strip is small the question
    // takes what the marks and the keys beside it leave
    private void Fit(bool fresh)
    {
        Spot();
        var asked = (Control)_lines.GetChild(0);
        var answers = (Control)_lines.GetChild(1);
        var frame = _card.GetCombinedMinimumSize().X - _lines.GetCombinedMinimumSize().X;
        var sign = asked.GetCombinedMinimumSize().X - _question.GetCombinedMinimumSize().X;
        var tail = answers.GetCombinedMinimumSize().X;
        // one line where the question keeps a fair width beside its answers
        var stack = _spot.Room - frame - sign - tail - 24 < QuestionLine;
        if (_lines.Vertical != stack) (_lines.Vertical, fresh) = (stack, true);
        var room = Math.Clamp(_spot.Room - frame - sign - (stack ? 0 : tail + 24), Narrowest, Wide);
        if (fresh || Math.Abs(room - _fitted) >= 8)
        {
            _fitted = room;
            // the label's own font: it is wider than the plain condensed one
            var wide = _question.GetThemeFont("font").GetStringSize(_question.Text, HorizontalAlignment.Left, -1, _question.GetThemeFontSize("font_size")).X;
            _question.AutowrapMode = wide > _fitted ? TextServer.AutowrapMode.WordSmart : TextServer.AutowrapMode.Off;
            _question.CustomMinimumSize = new Vector2(wide > _fitted ? _fitted : 0, 0);
        }
        _card.ResetSize();
        Stand();
    }

    private HudView? _hud;

    // one mark per player: who proposed and the own answer are known, the rest still waits (raster)
    private void Dots(Question q)
    {
        _lan.CopyPlayers(_players);
        var drawn = $"{q.Id}|{q.Answer}" + string.Concat(_players.Where(p => p.Connected).Select(p => $"|{p.Id.Value}{_lan.Session.Colours.Of(p.Id)}"));
        if (drawn == _drawn) return;
        _drawn = drawn;
        foreach (var child in _dots.GetChildren()) child.QueueFree();
        foreach (var p in _players)
        {
            if (!p.Connected) continue;
            bool? answer = p.Id == _lan.Me ? q.Answer : p.Id == q.From ? true : null;
            _dots.AddChild(PlayerShapes.Badge(PlayerMark.Of(p.Id), answer is null ? null : PlayerShapes.Colour(_lan.Session.Colours, p.Id),
                answer switch { true => "check", false => "x", _ => "" }, 39));
        }
    }

    private Question? Asked => _open.Find(q => q.Answer is null);

    /// <summary>Whether that question can only be answered with no (the world waits), for the play bot.</summary>
    public bool AskedOnlyNo => Asked?.Kind == Kind.Held;

    /// <summary>The question this player has not answered yet, for the play bot.</summary>
    public string? AskedText => Asked?.Text;

    public override void _Input(InputEvent happened)
    {
        if (Asked is null || GameInput.Shared is not { } input || GetViewport().GuiGetFocusOwner() is LineEdit) return;
        var yes = input.Pressed(happened, "activity_yes");
        if (!yes && !input.Pressed(happened, "activity_no")) return;
        Answer(yes);
        GetViewport().SetInputAsHandled();
    }

    /// <summary>Answers the question on screen; also for touch buttons.</summary>
    public void Answer(bool yes)
    {
        if (Asked is not { } q) return;
        // while the world waits only "no, play on" is an answer
        if (q.Kind == Kind.Held && yes) return;
        if (q.Kind is Kind.Dropped or Kind.Held)
        {
            _open.Remove(q);
            if (q.Kind == Kind.Held) _lan.Submit(new ResumeWorldCommand(_lan.Me));
            else if (yes) _lan.Submit(new ProposeGroupVoteCommand(_lan.Me, WaitSystem.Topic(new PlayerId(q.Id))));
            return;
        }
        if (q.Mine) q.Answer = yes;
        else _open.Remove(q);
        _lan.Submit(q.Kind switch
        {
            Kind.Mission => new JoinMission(_lan.Me, q.Id, yes),
            Kind.Time => new AnswerTimeSkipCommand(_lan.Me, q.Id, yes),
            Kind.Group => new AnswerGroupInvite(_lan.Me, new PlayerId(q.Id), yes),
            _ => new CastVoteCommand(_lan.Me, q.Id, yes),
        });
    }
}
