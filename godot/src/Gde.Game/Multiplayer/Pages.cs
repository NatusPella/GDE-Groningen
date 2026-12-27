using Gde.Core;
using Gde.Game.Ui;
using Gde.Net;
using Godot;

namespace Gde.Game.Multiplayer;

/// <summary>
/// The menu pages of playing together. Register them once; the menu asks for a new one each time it shows the part:
/// <c>MultiplayerPages.Register(systems.Pages, lan, texts)</c>.
/// </summary>
public static class MultiplayerPages
{
    public static void Register(IDictionary<string, Func<Control>> pages, LanGame lan, Texts texts)
    {
        pages["samen"] = () => new TogetherPage(lan, texts);
        pages["uitnodigen"] = () => new InvitePage(lan, texts);
        pages["sessie"] = () => new SessionPage(lan, texts);
    }
}

/// <summary>A page that builds itself again when the connection changes.</summary>
public abstract partial class LanPage : VBoxContainer
{
    private readonly Texts _texts;
    private string? _built;

    protected LanPage(LanGame lan, Texts texts)
    {
        (Lan, _texts) = (lan, texts);
        AddThemeConstantOverride("separation", 12);
    }

    protected LanGame Lan { get; }

    protected string T(string key) => _texts[new TextKey(key)];

    public override void _Ready() => Rebuild();

    public override void _Process(double delta)
    {
        if (_built != State()) Rebuild();
    }

    /// <summary>Whatever the page shows; it is built again when this changes.</summary>
    protected virtual string State() => $"{Lan.Role}|{Lan.RoomCode}|{Lan.Message?.Id}|{Lan.Agreed}|{Lan.Listed}";

    protected abstract void Build();

    private void Rebuild()
    {
        _built = State();
        foreach (var child in GetChildren())
        {
            RemoveChild(child);
            child.QueueFree();
        }
        Build();
    }

    protected void Text(string key)
    {
        var label = UiTheme.Label(T(key));
        label.AutowrapMode = TextServer.AutowrapMode.WordSmart;
        AddChild(label);
    }

    protected void Message()
    {
        if (Lan.Message is { } message) Text(message.Id);
    }

    protected LineEdit Field(string hint, int length)
    {
        var field = new LineEdit { PlaceholderText = T(hint), MaxLength = length, CustomMinimumSize = new Vector2(320, 0), SizeFlagsHorizontal = SizeFlags.ShrinkBegin };
        AddChild(field);
        return field;
    }

    protected void Button(string key, Action pressed, bool primary = false) => AddChild(UiTheme.Button(T(key), pressed, primary));
}

/// <summary>"Samen": open your game or join one.</summary>
public partial class TogetherPage(LanGame lan, Texts texts) : LanPage(lan, texts)
{
    // kept over rebuilds, so a wrong code does not wipe what was typed
    private string _name = "", _code = "", _address = "";
    private bool _wait;

    protected override string State() =>
        base.State() + $"|{Lan.Browsing}" + string.Concat(Lan.Sessions.Select(s => $"|{s.Id}{s.Players}{s.Name}"));

    public override void _ExitTree()
    {
        // nobody looks at the list any more
        if (!Lan.Online) Lan.SetBrowsing(false);
    }

    protected override void Build()
    {
        if (Lan.Online)
        {
            Message();
            if (Lan.Role is LanRole.Searching or LanRole.Joining) Button("multiplayer.leave", Lan.Leave);
            return;
        }
        Text("multiplayer.visible");
        Text("multiplayer.page.intro");
        var name = Field("multiplayer.page.name", 24);
        name.Text = _name;
        name.TextChanged += t => _name = t;
        var wait = new CheckBox { Text = T("multiplayer.lobby.wait"), ButtonPressed = _wait, SizeFlagsHorizontal = SizeFlags.ShrinkBegin };
        wait.Toggled += on => _wait = on;
        AddChild(wait);
        Button("multiplayer.host", () => Opened(Lan.Host(_name)), true);
        var code = Field("multiplayer.code", 11);
        code.Text = _code;
        code.TextChanged += t => _code = t;
        Button("multiplayer.join", () => Lan.Join(_code, _name));
        var address = Field("multiplayer.page.address", 40);
        address.Text = _address;
        address.TextChanged += t => _address = t;
        Button("multiplayer.join_address", () => Lan.JoinAddress(_address, _code, _name));
        Internet();
        Message();
    }

    private void Opened(bool ok)
    {
        if (ok && _wait) Lan.Lobby.Gather();
    }

    private void Internet()
    {
        AddChild(UiTheme.Label(T("multiplayer.internet.title"), UiTheme.ButtonSize, true, UiTheme.Green));
        if (!Lan.Agreed)
        {
            Text("multiplayer.consent.who");
            Button("multiplayer.consent.give", () => Lan.Consent?.Give());
            return;
        }
        Text("multiplayer.internet.intro");
        Button("multiplayer.internet.host", () => Opened(Lan.HostOnline(_name)));
        Button(Lan.Browsing ? "multiplayer.list.close" : "multiplayer.list.open", () => Lan.SetBrowsing(!Lan.Browsing));
        if (Lan.Browsing)
        {
            if (Lan.Sessions.Count == 0) Text("multiplayer.list.empty");
            foreach (var row in Lan.Sessions)
            {
                var line = string.Format(T("multiplayer.list.row"), row.Name, row.Players, row.Max);
                var button = UiTheme.Button(line, () => Lan.JoinListed(row, _name));
                button.Disabled = row.Full;
                AddChild(button);
            }
        }
        Button("multiplayer.consent.withdraw", () =>
        {
            Lan.SetBrowsing(false);
            Lan.Consent?.Withdraw();
        });
    }
}

/// <summary>"Uitnodigen": the room code to pass on.</summary>
public partial class InvitePage(LanGame lan, Texts texts) : LanPage(lan, texts)
{
    protected override void Build()
    {
        if (!Lan.Online || Lan.RoomCode.Length == 0)
        {
            Text("multiplayer.page.not_online");
            return;
        }
        AddChild(UiTheme.Label(T("multiplayer.code"), UiTheme.ButtonSize, true, UiTheme.Green));
        AddChild(UiTheme.Label(Lan.RoomCode.Length == RoomCipher.CodeLength ? RoomCipher.Format(Lan.RoomCode) : Lan.RoomCode, UiTheme.HeadingSize, true));
        Text("multiplayer.page.invite");
        Text(Lan.OverInternet ? "multiplayer.visible_online" : "multiplayer.visible");
        Button("multiplayer.page.copy", () => DisplayServer.ClipboardSet(Lan.RoomCode), true);
    }
}

/// <summary>"Sessie": who is here, proposing to remove somebody, and leaving.</summary>
public partial class SessionPage(LanGame lan, Texts texts) : LanPage(lan, texts)
{
    private const long Gift = 50;

    private readonly List<PlayerView> _players = [];
    private string _session = "";
    private long _changed;

    protected override string State()
    {
        Lan.CopyPlayers(_players);
        return base.State() + Lan.Session.Groups.Save().ToJsonString() + $"|{_changed}|{Lan.Inbox.Phrases}|{Lan.Session.Colours.Of(Lan.Me)}" + string.Concat(_players.Select(p => $"|{p.Id.Value}{p.Connected}{Lan.NameOf(p.Id)}"));
    }

    protected override void Build()
    {
        if (!Lan.Online)
        {
            Text("multiplayer.page.not_online");
            return;
        }
        Message();
        Lan.CopyPlayers(_players);
        foreach (var p in _players)
        {
            if (!p.Connected) continue;
            var row = UiTheme.Row(12);
            var name = Lan.NameOf(p.Id) is { Length: > 0 } known ? known : T("multiplayer.anonymous");
            if (p.Id == Lan.Me) name += " " + T("multiplayer.page.you");
            var label = UiTheme.Label(name, UiTheme.ButtonSize, true);
            label.CustomMinimumSize = new Vector2(260, 0);
            row.AddChild(label);
            // who plays what: the step of their own story, and whether that is with me
            var story = new List<string>(2);
            if (Lan.Session.Story.CurrentStep(p.Id) is { } step) story.Add(T(step.Title));
            var mate = Lan.Session.Groups.Together(Lan.Me, p.Id);
            if (p.Id != Lan.Me && mate) story.Add(T("multiplayer.groups.with_you"));
            row.AddChild(UiTheme.Label(string.Join(" · ", story)));
            AddChild(row);
            if (p.Id == Lan.Me)
            {
                if (!Lan.Session.Groups.Alone(Lan.Me)) Button("multiplayer.groups.own", () => Lan.Submit(new Gde.Story.GoOwnStory(Lan.Me)));
                continue;
            }
            var (id, known2) = (p.Id, Lan.NameOf(p.Id));
            var actions = UiTheme.Row(8);
            if (!mate) actions.AddChild(UiTheme.Button(T("multiplayer.groups.ask"), () => Lan.Submit(new Gde.Story.InviteToGroup(Lan.Me, id))));
            // removing somebody is a vote of the others, never a right of who runs the game (ADR 0069)
            actions.AddChild(UiTheme.Button(T("multiplayer.page.remove"), () => Lan.Submit(new ProposeKickCommand(Lan.Me, id))));
            var muted = Lan.Inbox.IsMuted(id, known2);
            actions.AddChild(UiTheme.Button(T(muted ? "multiplayer.page.unmute" : "multiplayer.page.mute"), () => { Lan.Inbox.Mute(id, known2, !muted); _changed++; }));
            var blocked = Lan.Inbox.IsBlocked(id, known2);
            actions.AddChild(UiTheme.Button(T(blocked ? "multiplayer.page.unblock" : "multiplayer.page.block"), () => { Lan.Inbox.Block(id, known2, !blocked); _changed++; }));
            actions.AddChild(UiTheme.Button(string.Format(T("multiplayer.page.give"), Gift), () => Lan.Submit(new GiveMoneyCommand(Lan.Me, id, Gift))));
            AddChild(actions);
        }
        var colour = Lan.Session.Colours.Of(Lan.Me);
        AddChild(UiTheme.Button(string.Format(T("colour.button"), T("colour." + colour)),
            () => Lan.Submit(new Gde.Moves.SetColourCommand(Lan.Me, (colour + 1) % Gde.Moves.ColourSystem.Colours.Length))));
        Text("multiplayer.page.pings");
        Button(Lan.Inbox.Phrases ? "multiplayer.phrases.off" : "multiplayer.phrases.on", () => Lan.Inbox.Phrases = !Lan.Inbox.Phrases);
        if (Lan.Inbox.Phrases)
        {
            var grid = new HFlowContainer();
            for (var i = 0; i < Phrases.Count; i++)
            {
                var number = i;
                grid.AddChild(UiTheme.Button(T("multiplayer.phrase." + i), () => Lan.Submit(new SayCommand(Lan.Me, number))));
            }
            AddChild(grid);
        }
        if (Lan.Role == LanRole.Hosting && Lan.OverInternet)
        {
            if (Lan.Listed) Button("multiplayer.list.stop", Lan.MakePrivate);
            else
            {
                Text("multiplayer.list.what");
                var session = Field("multiplayer.list.name", NameFilter.MaxSessionName);
                session.Text = _session;
                session.TextChanged += t => _session = t;
                Button("multiplayer.list.publish", () => Lan.MakePublic(_session));
            }
        }
        Button("multiplayer.leave", Lan.Leave);
    }
}
