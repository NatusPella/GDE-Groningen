using Gde.Game.Ui;
using Gde.Vehicles;
using Godot;

namespace Gde.Game;

public partial class Main
{
    private Label? _carDebug;
    private bool _carDebugOn;
    private double _lastHeading;

    /// <summary>A small readout of the driven vehicle for whoever tunes the handling (--car-debug).</summary>
    private void ShowCarDebug(double delta)
    {
        if (!_carDebugOn) return;
        if (_carDebug is null)
        {
            var layer = new CanvasLayer { Layer = 90 };
            AddChild(layer);
            layer.AddChild(_carDebug = new Label { Position = new Vector2(16, 390) });
            UiTheme.Tint(_carDebug, "font_color", UiTheme.Paper);
            UiTheme.Tint(_carDebug, "font_outline_color", UiTheme.Ink);
            _carDebug.AddThemeConstantOverride("outline_size", 6);
        }
        _carDebug.Visible = _driving && MyVehicle is not null;
        if (MyVehicle is not { } v) return;
        var turned = delta > 0 ? Math.IEEERemainder(v.Heading - _lastHeading, Math.Tau) / delta : 0;
        _lastHeading = v.Heading;
        var grip = _session.World.Grip(v.X, v.Y) * (_session.Vehicles.GripFactor?.Invoke(v) ?? 1);
        var top = v.Spec.TopSpeed;
        _carDebug.Text = Gde.Game.Driving.CarTelemetry.Of(v, grip, top, turned).Text(v.Spec.Id);
    }
}
