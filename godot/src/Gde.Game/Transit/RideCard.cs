using Gde.Atlas;
using Gde.Core;
using Gde.Game.Controls;
using Gde.Game.Map;
using Gde.Game.Ui;
using Godot;

namespace Gde.Game.Transit;

/// <summary>
/// The picture of a journey: the line from here to there with the vehicle moving along it. The player is at the goal
/// already, so it can be skipped at any moment and holds nothing up.
/// </summary>
public sealed partial class RideCard(Texts texts) : CanvasLayer
{
    private const double Length = 4;

    private MapCanvas _picture = null!;
    private Control _root = null!;
    private Travelled? _ride;
    private double _time;

    public bool Riding => _ride is not null;

    public override void _Ready()
    {
        Layer = 6;
        _root = new Control { Theme = UiTheme.Theme, Visible = false };
        _root.SetAnchorsPreset(Control.LayoutPreset.FullRect);
        _root.GuiInput += happened =>
        {
            if (happened is InputEventMouseButton { Pressed: true }) End();
        };
        AddChild(_root);
        _root.AddChild(_picture = new MapCanvas(Paint));
    }

    public void Start(Travelled ride)
    {
        (_ride, _time) = (ride, 0);
        _root.Visible = true;
    }

    private void End()
    {
        _ride = null;
        _root.Visible = false;
    }

    public override void _Process(double delta)
    {
        if (_ride is null) return;
        if ((_time += delta) >= Length) End();
        else _picture.QueueRedraw();
    }

    // the key that ends the picture does nothing else
    public override void _UnhandledInput(InputEvent happened)
    {
        if (_ride is null || !GameInput.Shared.Pressed(happened, "foot_interact")) return;
        End();
        GetViewport().SetInputAsHandled();
    }

    private void Paint(MapCanvas canvas)
    {
        if (_ride is not { } ride) return;
        var size = _root.Size;
        canvas.DrawRect(new Rect2(Vector2.Zero, size), UiTheme.Backdrop);
        // north up, the trip filling the middle of the screen
        var offset = new Vector2((float)(ride.To.X - ride.From.X), (float)(ride.To.Y - ride.From.Y));
        var scale = Math.Min(size.X * 0.6f / Math.Max(Math.Abs(offset.X), 1), size.Y * 0.4f / Math.Max(Math.Abs(offset.Y), 1));
        var (a, b) = (size / 2 - offset * scale / 2, size / 2 + offset * scale / 2);
        canvas.DrawLine(a, b, MapStyle.Paper, 10, true);
        canvas.DrawDashedLine(a, b, MapStyle.Ink, 4, 16);
        canvas.DrawCircle(a, 10, MapStyle.Paper);
        canvas.DrawCircle(b, 12, UiTheme.Yellow);
        var at = a.Lerp(b, (float)Mathf.SmoothStep(0, 1, _time / Length));
        var (color, width) = ride.Mode switch
        {
            "Train" => (UiTheme.Yellow, 60f),
            "Bus" => (UiTheme.Pink, 38f),
            _ => (MapStyle.Paper, 26f),
        };
        canvas.DrawRect(new Rect2(at - new Vector2(width / 2, 22), new Vector2(width, 22)), color);
        canvas.DrawCircle(at + new Vector2(-width / 3, 0), 6, MapStyle.Ink);
        canvas.DrawCircle(at + new Vector2(width / 3, 0), 6, MapStyle.Ink);
        var font = canvas.GetThemeDefaultFont();
        var title = string.Format(texts[new TextKey("map.travel.ride")], string.Format(texts[new TextKey($"map.travel.{ride.Mode}")], "").Trim().ToLowerInvariant());
        var minutes = Math.Max(1, (int)Math.Round(ride.Seconds / 60));
        MapPainter.Name(canvas, font, new Vector2(size.X / 2, size.Y * 0.15f), $"{title} · ± {minutes} min", 40, MapStyle.Paper, MapStyle.Ink);
        MapPainter.Name(canvas, font, new Vector2(size.X / 2, size.Y * 0.9f), texts[new TextKey("map.travel.skip")], 20, MapStyle.Paper, MapStyle.Ink);
    }
}
