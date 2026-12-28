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

    private Task<CheckMeasurement>? _measuring;
    private string _check = "", _refused = "";

    public override void _Ready()
    {
        lan.Happened += happened =>
        {
            if (happened is FigureRefused refused && refused.Player == lan.Me)
                _refused = string.Format(T("multiplayer.lobby.figure_taken"), refused.Tessa ? "Tessa" : "Tammo",
                    lan.NameOf(refused.Holder) is { Length: > 0 } name ? name : T("multiplayer.anonymous"));
        };
        // over the HUD (8): nothing of the game shows through the waiting room
        Layer = 9;
        _root = new Control { Visible = false };
        _root.SetAnchorsAndOffsetsPreset(Control.LayoutPreset.FullRect);
        AddChild(_root);
    }

    private string T(string key) => texts[new TextKey(key)];

    public override void _Process(double delta)
    {
        var open = lan.InLobby;
        if (open && !_root.Visible) shown();
        else if (!open && _root.Visible) MouseGrab.Capture();
        _root.Visible = open;
        if (!open)
        {
            _built = "";
            return;
        }
        MouseGrab.Release();
        Judge();
        lan.CopyPlayers(_players);
        var state = lan.RoomCode + string.Concat(_players.Select(p =>
            $"|{p.Id.Value}{p.Connected}{lan.NameOf(p.Id)}{lan.Session.Colours.Of(p.Id)}{lan.Lobby.FigureOf(p.Id)}{lan.Lobby.IsReady(p.Id)}{lan.Lobby.IsLoaded(p.Id)}")) + _check + _refused + lan.Lobby.Starting;
        if (state == _built) return;
        _built = state;
        Build();
    }

    private void Test()
    {
        // constitution 4a: nothing outside is contacted before the player agreed
        if (!lan.Agreed)
        {
            _check = T("multiplayer.consent_needed");
            return;
        }
        _check = T("net.check.busy");
        _measuring = ConnectionCheck.Measure(lan.Config, TimeSpan.FromSeconds(6));
    }

    private void Judge()
    {
        if (_measuring is not { IsCompleted: true } done) return;
        _measuring = null;
        if (!done.IsCompletedSuccessfully)
        {
            _check = T("net.check.internet.bad");
            return;
        }
        _check = string.Join('\n', ConnectionCheck.Judge(done.Result).Where(i => i.State != CheckState.Skipped)
            .Select(i => string.Format(T($"net.check.{i.Id}.{i.Text}"), i.Reached, i.Total)));
    }

    // a photo of the game behind, one card at the bottom: who is here as their shape, and who is waited for as raster
    private void Build()
    {
        foreach (var child in _root.GetChildren()) child.QueueFree();
        var photo = TitleArt.Cover(TitleArt.Photo("kermis"));
        var back = new ColorRect { Color = UiTheme.Backdrop };
        foreach (var layer in new Control[] { back, photo })
        {
            layer.SetAnchorsAndOffsetsPreset(Control.LayoutPreset.FullRect);
            _root.AddChild(layer);
        }

        var present = _players.Where(p => p.Connected).ToList();
        var ready = present.Count >= LobbySystem.MinPlayers;

        var top = UiTheme.Row(27);
        var sign = UiKit.Picture("users-three", 75, UiTheme.Ink);
        sign.SizeFlagsVertical = Control.SizeFlags.ShrinkCenter;
        top.AddChild(sign);
        var heading = UiTheme.Label(T(ready ? "multiplayer.lobby.title" : "multiplayer.lobby.waiting"), UiTheme.HeadingSize, true);
        heading.ThemeTypeVariation = UiTheme.Misprint;
        heading.VerticalAlignment = VerticalAlignment.Center;
        heading.SizeFlagsHorizontal = Control.SizeFlags.ExpandFill;
        top.AddChild(heading);
        var marks = new HFlowContainer { Alignment = FlowContainer.AlignmentMode.End, SizeFlagsHorizontal = Control.SizeFlags.ExpandFill };
        marks.AddThemeConstantOverride("h_separation", 36);
        foreach (var p in present)
        {
            var name = p.Id == lan.Me ? T("multiplayer.you") : lan.NameOf(p.Id) is { Length: > 0 } known ? known : T("multiplayer.anonymous");
            var state = !lan.Lobby.IsLoaded(p.Id) ? "hourglass" : lan.Lobby.IsReady(p.Id) ? "check" : "user";
            marks.AddChild(Mark(PlayerMark.Of(p.Id), PlayerShapes.Colour(lan.Session.Colours, p.Id), state, name));
        }
        // the seats still missing before anybody can start
        for (var i = present.Count; i < LobbySystem.MinPlayers; i++)
            marks.AddChild(Mark(PlayerMark.Of(new PlayerId(i + 1)), null, "hourglass", "?"));
        top.AddChild(marks);

        var code = lan.RoomCode.Length == RoomCipher.CodeLength ? RoomCipher.Format(lan.RoomCode) : lan.RoomCode;
        var row = UiTheme.Row(27);
        var number = UiTheme.Label(code, 54, true);
        number.VerticalAlignment = VerticalAlignment.Center;
        number.TooltipText = T("multiplayer.code");
        row.AddChild(number);
        row.AddChild(UiKit.Knob("clipboard-text", T("multiplayer.page.copy"), () => DisplayServer.ClipboardSet(lan.RoomCode)));
        row.AddChild(new Control { SizeFlagsHorizontal = Control.SizeFlags.ExpandFill, MouseFilter = Control.MouseFilterEnum.Ignore });
        var leave = UiKit.Knob("sign-out", T("multiplayer.leave"), lan.Leave);
        row.AddChild(leave);
        var mineReady = lan.Lobby.IsReady(lan.Me);
        row.AddChild(UiKit.Knob(mineReady ? "check" : "user", T(mineReady ? "multiplayer.lobby.not_ready" : "multiplayer.lobby.ready"),
            () => lan.Submit(new ReadyCommand(lan.Me, !mineReady))));
        var start = UiKit.Knob("play", T("multiplayer.lobby.start"), () => lan.Submit(new StartGameCommand(lan.Me)), true);
        // everybody else has to be ready; the one who presses is ready by doing so
        start.Disabled = !ready || lan.Lobby.Starting || present.Any(p => p.Id != lan.Me && !lan.Lobby.IsReady(p.Id));
        row.AddChild(start);

        // the steps of the waiting room: who you are, whether the line works, start
        var figures = UiTheme.Row(27);
        figures.AddChild(UiTheme.Label(T("multiplayer.lobby.step_figure"), UiTheme.TextSize, true));
        var mine = lan.Lobby.FigureOf(lan.Me);
        foreach (var tessa in (bool[])[false, true])
        {
            var figure = UiKit.Knob(mine == tessa ? "check" : "user", tessa ? "Tessa" : "Tammo",
                () => { _refused = ""; lan.Submit(new ChooseFigureCommand(lan.Me, tessa)); });
            figure.Disabled = present.Any(p => p.Id != lan.Me && lan.Lobby.FigureOf(p.Id) == tessa);
            figures.AddChild(figure);
        }
        if (_refused.Length > 0) figures.AddChild(UiTheme.Label(_refused, UiTheme.HelpSize));

        var link = UiTheme.Row(27);
        link.AddChild(UiTheme.Label(T("multiplayer.lobby.step_link"), UiTheme.TextSize, true));
        link.AddChild(UiKit.Knob("play", T("net.check.start"), Test));
        if (_check.Length > 0) link.AddChild(UiTheme.Label(_check, UiTheme.HelpSize));

        var column = UiTheme.Column(21);
        column.AddChild(top);
        column.AddChild(figures);
        column.AddChild(link);
        column.AddChild(UiTheme.Label(T("multiplayer.lobby.step_start"), UiTheme.TextSize, true));
        column.AddChild(row);
        var waiting = present.Where(p => !lan.Lobby.IsLoaded(p.Id)).Select(p => lan.NameOf(p.Id) is { Length: > 0 } known ? known : T("multiplayer.anonymous")).ToList();
        if (lan.Lobby.Starting && waiting.Count > 0)
            column.AddChild(UiTheme.Label(string.Format(T("multiplayer.lobby.loading"), string.Join(", ", waiting)), UiTheme.HelpSize));
        // whose game this is and what of it stays with a guest (#317)
        if (lan.Role == LanRole.Guest)
        {
            var kept = UiTheme.Label(T("multiplayer.lobby.guest_keeps"), UiTheme.HelpSize);
            kept.AutowrapMode = TextServer.AutowrapMode.WordSmart;
            column.AddChild(kept);
        }
        var card = UiTheme.Card(column);
        var sheet = UiTheme.Sheet(UiTheme.Paper, 8);
        sheet.SetContentMarginAll(30);
        card.AddThemeStyleboxOverride("panel", sheet);
        (card.AnchorRight, card.AnchorTop, card.AnchorBottom) = (1, 1, 1);
        (card.OffsetLeft, card.OffsetRight, card.OffsetTop, card.OffsetBottom) = (45, -45, -51, -51);
        card.GrowVertical = Control.GrowDirection.Begin;
        _root.AddChild(card);
        (ready ? start : leave).CallDeferred(Control.MethodName.GrabFocus);
    }

    private static Control Mark(PlayerShape shape, Color? fill, string icon, string name)
    {
        var column = UiTheme.Column(6);
        column.AddChild(PlayerShapes.Badge(shape, fill, icon, 90));
        var label = UiTheme.Label(name, UiTheme.TileSize, true);
        label.HorizontalAlignment = HorizontalAlignment.Center;
        column.AddChild(label);
        return column;
    }

    // nothing of this reaches the world behind the screen
    public override void _UnhandledInput(InputEvent happened)
    {
        if (_root.Visible && happened is not InputEventMouseMotion) GetViewport().SetInputAsHandled();
    }
}
