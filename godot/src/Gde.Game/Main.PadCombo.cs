using Gde.Core;
using Gde.Vehicles;
using Godot;

namespace Gde.Game;

/// <summary>
/// Controller combinations (game/js/padcombo.js): the left trigger with A does the last loose action again, with Y
/// you step straight into your nearest other vehicle and with X you travel to a far goal. Only on foot or standing still, never while braking.
/// </summary>
public partial class Main
{
    private const double ComboStill = 1.5, SwapReach = 14;
    private InputEvent? _lastLoose;
    private bool _lastLooseDriving;

    private bool PadCombo(InputEvent happened)
    {
        if (happened is not InputEventJoypadButton { Pressed: true } pad)
        {
            if (happened is InputEventKey { Pressed: true, Echo: false }) Remember(happened);
            return false;
        }
        var held = Godot.Input.GetJoyAxis(pad.Device, JoyAxis.TriggerLeft) > 0.5 && (!_driving || Math.Abs(_speed) <= ComboStill);
        if (held && pad.ButtonIndex == JoyButton.X && _farGoal is not null)
        {
            TravelToGoal();
            return true;
        }
        if (held && pad.ButtonIndex == JoyButton.Y)
        {
            SwapVehicle();
            return true;
        }
        if (held && pad.ButtonIndex == JoyButton.A)
        {
            if (_lastLoose is null || _lastLooseDriving != _driving) _hud?.SayText(T("moves.combo.no_action"));
            else Press(_lastLoose);
            return true;
        }
        Remember(happened);
        return false;
    }

    private void Remember(InputEvent happened)
    {
        string[] loose = _driving ? ["vehicle_interact", "vehicle_radio_prev", "vehicle_radio_next", "vehicle_indicator_left", "vehicle_indicator_right"]
            : ["foot_interact", "foot_talk", "say_moi", "route_goal"];
        foreach (var action in loose)
            if (_input.Pressed(happened, action))
            {
                (_lastLoose, _lastLooseDriving) = ((InputEvent)happened.Duplicate(), _driving);
                return;
            }
    }

    private void SwapVehicle()
    {
        var from = MyVehicle?.Position ?? Focus;
        Vehicle? best = null;
        var bestDistance = SwapReach;
        foreach (var v in _session.Vehicles.Vehicles)
        {
            if (v == MyVehicle || v.Foreign || v.Locked || v.Wrecked || v.Driver is not null || v.Spec.Flies || v.Spec.Family == VehicleFamily.Boat) continue;
            var distance = from.DistanceTo(v.Position);
            if (distance < bestDistance) (best, bestDistance) = (v, distance);
        }
        if (best is null)
        {
            _hud?.SayText(T("moves.combo.no_vehicle"));
            return;
        }
        if (MyVehicle is not null) Leave();
        Enter(best);
    }
}
