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
    protected virtual string State() => $"{Lan.Role}|{Lan.RoomCode}|{Lan.Message?.Id}";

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
        Button("multiplayer.host", () => Lan.Host(_name), true);
        var code = Field("multiplayer.code", 8);
        code.Text = _code;
        code.TextChanged += t => _code = t;
        Button("multiplayer.join", () => Lan.Join(_code, _name));
        var address = Field("multiplayer.page.address", 40);
        address.Text = _address;
        address.TextChanged += t => _address = t;
        Button("multiplayer.join_address", () => Lan.JoinAddress(_address, _code, _name));
        Message();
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
        AddChild(UiTheme.Label(Lan.RoomCode, UiTheme.HeadingSize, true));
        Text("multiplayer.page.invite");
        Text("multiplayer.visible");
        Button("multiplayer.page.copy", () => DisplayServer.ClipboardSet(Lan.RoomCode), true);
    }
}

/// <summary>"Sessie": who is here, proposing to remove somebody, and leaving.</summary>
public partial class SessionPage(LanGame lan, Texts texts) : LanPage(lan, texts)
{
    private readonly List<PlayerView> _players = [];

    protected override string State()
    {
        Lan.CopyPlayers(_players);
        return base.State() + string.Concat(_players.Select(p => $"|{p.Id.Value}{p.Connected}{Lan.NameOf(p.Id)}"));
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
            // removing somebody is a vote of the others, never a right of who runs the game (ADR 0069)
            if (p.Id != Lan.Me)
                row.AddChild(UiTheme.Button(T("multiplayer.page.remove"), () => Lan.Submit(new ProposeKickCommand(Lan.Me, p.Id))));
            AddChild(row);
        }
        Button("multiplayer.leave", Lan.Leave);
    }
}
