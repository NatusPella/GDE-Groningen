using Gde.Core;
using Gde.Game.Ui;
using Gde.Net;
using Gde.Net.Online;
using Godot;

namespace Gde.Game.Multiplayer;

/// <summary>The waiting room over the screen: the code, who is there, and "Spel starten" for everybody.</summary>
public partial class LobbyPanel(LanGame lan, Texts texts, Action shown) : CanvasLayer
{
    private readonly List<PlayerView> _players = [];
    private Control _root = null!;
    private string _built = "";

    public override void _Ready()
    {
        Layer = 7;
        _root = new Control { Theme = UiTheme.Theme, Visible = false };
        _root.SetAnchorsAndOffsetsPreset(Control.LayoutPreset.FullRect);
        AddChild(_root);
    }

    private string T(string key) => texts[new TextKey(key)];

    public override void _Process(double delta)
    {
        var open = lan.InLobby;
        if (open && !_root.Visible) shown();
        else if (!open && _root.Visible) Input.MouseMode = Input.MouseModeEnum.Captured;
        _root.Visible = open;
        if (!open)
        {
            _built = "";
            return;
        }
        Input.MouseMode = Input.MouseModeEnum.Visible;
        lan.CopyPlayers(_players);
        var state = lan.RoomCode + string.Concat(_players.Select(p => $"|{p.Id.Value}{p.Connected}{lan.NameOf(p.Id)}"));
        if (state == _built) return;
        _built = state;
        Build();
    }

    private void Build()
    {
        foreach (var child in _root.GetChildren()) child.QueueFree();
        var back = new ColorRect { Color = UiTheme.Backdrop };
        back.SetAnchorsAndOffsetsPreset(Control.LayoutPreset.FullRect);
        _root.AddChild(back);
        var centre = new CenterContainer();
        centre.SetAnchorsAndOffsetsPreset(Control.LayoutPreset.FullRect);
        _root.AddChild(centre);
        var column = UiTheme.Column(12);
        centre.AddChild(column);
        column.AddChild(UiTheme.Label(T("multiplayer.lobby.title"), UiTheme.HeadingSize, true));
        var code = lan.RoomCode.Length == RoomCipher.CodeLength ? RoomCipher.Format(lan.RoomCode) : lan.RoomCode;
        column.AddChild(UiTheme.Label($"{T("multiplayer.code")}: {code}", UiTheme.ButtonSize, true, UiTheme.Green));
        var present = 0;
        foreach (var p in _players)
        {
            if (!p.Connected) continue;
            present++;
            var name = lan.NameOf(p.Id) is { Length: > 0 } known ? known : T("multiplayer.anonymous");
            if (p.Id == lan.Me) name += " " + T("multiplayer.page.you");
            column.AddChild(UiTheme.Label(name));
        }
        var ready = present >= LobbySystem.MinPlayers;
        column.AddChild(UiTheme.Label(T(ready ? "multiplayer.lobby.ready" : "multiplayer.lobby.alone")));
        var start = UiTheme.Button(T("multiplayer.lobby.start"), () => lan.Submit(new StartGameCommand(lan.Me)), true);
        start.Disabled = !ready;
        column.AddChild(start);
        column.AddChild(UiTheme.Button(T("multiplayer.page.copy"), () => DisplayServer.ClipboardSet(lan.RoomCode)));
        var leave = UiTheme.Button(T("multiplayer.leave"), lan.Leave);
        column.AddChild(leave);
        (ready ? start : leave).CallDeferred(Control.MethodName.GrabFocus);
    }

    // nothing of this reaches the world behind the screen
    public override void _UnhandledInput(InputEvent happened)
    {
        if (_root.Visible && happened is not InputEventMouseMotion) GetViewport().SetInputAsHandled();
    }
}
