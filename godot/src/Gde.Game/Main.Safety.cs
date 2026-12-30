using Gde.Game.Ui;
using Gde.Ui;

namespace Gde.Game;

/// <summary>
/// States that are easy to miss until it is too late: the arrest that is building up and the tank running low. For the
/// local player, host or guest.
/// </summary>
public partial class Main
{
    private ArrestMeter? _arrestMeter;

    // the police take somebody by building up a grip; the bar shows how far it is
    private void ShowArrest()
    {
        if (_hud is null) return;
        if (_arrestMeter is null)
        {
            var layer = new Godot.CanvasLayer();
            AddChild(layer);
            _arrestMeter = new ArrestMeter(T(Gde.Police.PoliceText.MeterTitle), T(Gde.Police.PoliceText.MeterRun), T(Gde.Police.PoliceText.MeterDrive));
            layer.AddChild(_arrestMeter);
            UiZones.Adopt(_arrestMeter, UiZone.Bottom, () => _arrestMeter.Progress > 0);
        }
        var progress = Guest ? _lan!.Guest!.TryGetStatus(out var status) ? status.Arrest : 0 : _session.Police.Status(Me).ArrestProgress;
        if ((_director?.Filming ?? false) || _arrestLeft > 0 || _hud.MenuOpen) progress = 0;
        _arrestMeter.Show(progress, _driving);
    }

    private const double FuelLow = 0.12;
    private long _fuelWarned;

    // an empty tank is said when it happens; this is the chance to do something about it first
    private void WarnLowFuel()
    {
        if (_hud is null || !_driving || MyVehicle is not { Spec.TankLitres: > 0 } v || v.Driver != Me) return;
        if (v.Fuel > v.Spec.TankLitres * FuelLow)
        {
            if (_fuelWarned == v.Id.Value) _fuelWarned = 0;
        }
        else if (v.Fuel > 0 && _fuelWarned != v.Id.Value)
        {
            _fuelWarned = v.Id.Value;
            _hud.Say("vehicle.fuel_low");
        }
    }
}
