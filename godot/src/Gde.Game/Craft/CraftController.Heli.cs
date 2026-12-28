using Gde.Aviation;
using Gde.Core;
using Gde.Game.Controls;
using Godot;

namespace Gde.Game.Craft;

/// <summary>The local player's side of a helicopter run: keys, the line on screen, the ring ahead. A guest has it from the events.</summary>
public partial class CraftController
{
    private HeliRunState? _heli;
    private PlayerId? _raceBy;
    private double _raceLeft;
    private MeshInstance3D? _heliRing;

    private void HeliEvent(IEvent happened)
    {
        switch (happened)
        {
            case HeliRunSaid s when s.Player == _me: _hud.Say(s.Text); break;
            case HeliRaceInvited i when i.Player == _me:
                (_raceBy, _raceLeft) = (i.By, i.Seconds);
                _hud.Say(new TextKey("heli.race.invited"));
                break;
            case HeliRunState state when state.Player == _me:
                if (_heli is null || _heli.X != state.X || _heli.Y != state.Y) _send(new SetWaypoint(_me, state.X, state.Y));
                (_heli, _raceBy) = (state, null);
                break;
            case HeliRunEnded e when e.Player == _me:
                _heli = null;
                if (!e.Success) _hud.Say(new TextKey($"heli.run.{e.Variant}.fail"));
                else if (e.Place > 0) _hud.Say(new TextKey("heli.race.place"), e.Place);
                else _hud.Say(new TextKey($"heli.run.{e.Variant}.done"), e.Score);
                break;
        }
    }

    // true when the press was meant for a run
    private bool HeliPress(InputEvent happened, WorldPos at, bool interact)
    {
        var input = GameInput.Shared;
        if (_heli is not null && input.Pressed(happened, "minigame_quit")) { _send(new StopHeliRun(_me)); return true; }
        if (_raceBy is not null && _raceLeft > 0)
        {
            var yes = input.Pressed(happened, "activity_yes");
            if (yes || input.Pressed(happened, "activity_no"))
            {
                _send(new JoinHeliRace(_me, yes));
                _raceBy = null;
                return true;
            }
        }
        if (_heli is not null || _craft.Vehicles.VehicleOf(_me) is not null || !HeliRunSystem.AtPad(at)) return false;
        var race = input.Pressed(happened, "activity_option");
        if (!interact && !race) return false;
        _send(new StartHeliRun(_me, Race: race));
        return true;
    }

    private bool AtHeliPad(WorldPos at) => _heli is null && _craft.Vehicles.VehicleOf(_me) is null && HeliRunSystem.AtPad(at);

    private void HeliRefresh(WorldPos at, double originX, double originY)
    {
        if (_raceBy is not null) _raceLeft -= GetProcessDeltaTime();
        if (_heli is not { } run)
        {
            if (_heliRing is not null) _heliRing.Visible = false;
            return;
        }
        _hud.HeliRun(run, at.X, at.Y, _craft.Vehicles.VehicleOf(_me));
        if (_heliRing is null)
        {
            const float size = (float)HeliPlan.RingRadius;
            AddChild(_heliRing = new MeshInstance3D
            {
                Mesh = new TorusMesh { InnerRadius = size - 0.6f, OuterRadius = size + 0.6f },
                MaterialOverride = new StandardMaterial3D
                {
                    AlbedoColor = new Color(1f, 0.76f, 0.1f, 0.85f), Transparency = BaseMaterial3D.TransparencyEnum.Alpha,
                    ShadingMode = BaseMaterial3D.ShadingModeEnum.Unshaded, DisableFog = true,
                },
            });
        }
        _heliRing.Visible = true;
        var place = new Vector3((float)(run.X - originX), (float)run.Z, (float)(run.Y - originY));
        var facing = (float)Math.Atan2(run.X - at.X, run.Y - at.Y);
        // a ring stands upright facing the pilot; a pad lies flat
        var basis = run.Leg == HeliLegKind.Pad ? Basis.Identity : new Basis(Vector3.Up, facing) * new Basis(Vector3.Right, Mathf.Pi / 2);
        _heliRing.Transform = new Transform3D(basis, place);
    }
}
