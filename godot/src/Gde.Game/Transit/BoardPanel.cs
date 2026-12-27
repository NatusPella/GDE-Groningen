using Gde.Core;
using Gde.Game.Ui;
using Gde.Transit;
using Godot;

namespace Gde.Game.Transit;

/// <summary>The departure board of the station or bus stop the player stands at; it opens and closes by itself.</summary>
public sealed partial class BoardPanel(GameSession session, TransitScene scene, Texts texts, LiveTransit? live) : CanvasLayer
{
    private const double StationReach = 90, StopReach = 9, Every = 1;
    private const int Rows = 8;

    private readonly Departure[] _departures = new Departure[Rows];
    private PanelContainer _panel = null!;
    private VBoxContainer _rows = null!;
    private double _wait;

    public override void _Ready()
    {
        Layer = 2;
        var root = new Control { Theme = UiTheme.Theme, MouseFilter = Control.MouseFilterEnum.Ignore };
        root.SetAnchorsPreset(Control.LayoutPreset.FullRect);
        AddChild(root);
        _panel = new PanelContainer { Visible = false, MouseFilter = Control.MouseFilterEnum.Ignore };
        _rows = UiTheme.Column(2);
        _panel.AddChild(_rows);
        root.AddChild(_panel);
        _panel.SetAnchorsAndOffsetsPreset(Control.LayoutPreset.CenterRight, Control.LayoutPresetMode.Minsize, 24);
        _panel.GrowHorizontal = Control.GrowDirection.Begin;
        _panel.GrowVertical = Control.GrowDirection.Both;
    }

    private string T(string key) => texts[new TextKey(key)];

    public void Update(WorldPos at, bool show, double delta)
    {
        if (!show)
        {
            _panel.Visible = false;
            _wait = 0;
            return;
        }
        if ((_wait -= delta) > 0) return;
        _wait = Every;
        if (scene.BusStopAt(at.X, at.Y, session.Clock, StopReach) is { } stop) Bus(stop);
        else if (scene.StationAt(at.X, at.Y, StationReach) is { } station) Train(station);
        else _panel.Visible = false;
    }

    private void Begin(string title, LiveState state)
    {
        foreach (var child in _rows.GetChildren())
        {
            _rows.RemoveChild(child);
            child.QueueFree();
        }
        Line(title, UiTheme.ButtonSize);
        Line(T(state == LiveState.Live ? "transit.board.live" : "transit.board.own"), UiTheme.HelpSize);
        _panel.Visible = true;
    }

    private void Line(string text, int size) => _rows.AddChild(UiTheme.Label(text, size));

    private void Train(RailStation station)
    {
        var mirrored = session.MirroredLive;
        var state = mirrored?.Trains ?? live?.TrainState ?? LiveState.Off;
        var delays = mirrored?.Delays ?? live?.Trains;
        Begin(string.Format(T("transit.board.station"), station.Name), state);
        var count = scene.Board(station, session.Clock, _departures);
        var index = scene.StationCode(station);
        for (var i = 0; i < count; i++)
        {
            var (call, time) = _departures[i];
            var note = state == LiveState.Live ? delays?.Delay(call.Number, index, time) : null;
            var text = string.Format(T("transit.board.train"), Clock(time), call.Destination, string.Format(T("transit.board.platform"), call.Platform));
            if (note is { Cancelled: true }) text += " " + T("transit.board.cancelled");
            else if (note is { Seconds: >= 60 } late) text += " " + string.Format(T("transit.board.late"), late.Seconds / 60);
            Line(text, UiTheme.TextSize);
        }
        if (count == 0) Line(T("transit.board.none"), UiTheme.TextSize);
    }

    private void Bus(BusStopNear near)
    {
        Begin(T("transit.board.bus"), session.MirroredLive?.Buses ?? live?.BusState ?? LiveState.Off);
        var rows = BusBoard.At(session.Buses!, near.Position, session.Clock.DaySeconds);
        foreach (var row in rows.Take(Rows))
        {
            var time = row.Seconds < 60 ? T("transit.board.now") : string.Format(T("transit.board.minutes"), (int)(row.Seconds / 60));
            Line(string.Format(T("transit.board.bus_row"), string.Format(T("transit.bus.line"), row.Ref, texts[row.Name]), time), UiTheme.TextSize);
        }
        if (rows.Count == 0) Line(T("transit.board.none"), UiTheme.TextSize);
    }

    private static string Clock(int seconds) => $"{seconds / 3600 % 24:00}:{seconds / 60 % 60:00}";
}
