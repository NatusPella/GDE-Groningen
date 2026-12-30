using Gde.Game.Atmosphere;
using Gde.Game.Countryside;
using Gde.Game.Effects;
using Gde.Game.Transit;
using Godot;

namespace Gde.Game;

/// <summary>Movement in the country: trains on open track, polder traffic, rotors and the tide. All of it follows the shared clock.</summary>
public partial class Main
{
    private PolderTrafficView? _polder;
    private Rotors? _rotors;
    private TideView? _tide;

    private void SetupMovement(string dataDirectory, string worldDirectory)
    {
        _polder = new PolderTrafficView(this, _session.VehicleCatalog, worldDirectory, IsRealPolder) { Riders = _people };
        if (_transit is not null) _transit.PlatformSpots = Transit.PlatformBoards.Load(dataDirectory);
        _rotors = new Rotors(this, dataDirectory);
        _tide = new TideView(this, dataDirectory);
    }

    // a guest runs no polder system: there the vehicle of the host stands on the same spot
    private bool IsRealPolder(Gde.Traffic.PolderVehicle road)
    {
        if (_session.Polder.Handled(road.Id)) return true;
        if (!Guest) return false;
        var list = _session.Vehicles.Vehicles;
        for (var i = 0; i < list.Count; i++)
            if (Math.Abs(list[i].X - road.X) < 4 && Math.Abs(list[i].Y - road.Y) < 4) return true;
        return false;
    }

    private void DrawMovement(double delta)
    {
        var clock = _session.Clock;
        var seconds = clock.DaySeconds + (Guest ? 0 : _accumulator);
        var total = clock.Day * Gde.Environment.DayClock.DaySeconds + seconds;
        double Ground(double x, double y) => _session.World.Terrain!.TerrainHeight(x, y);
        _polder?.Draw(total, delta, FocusX, FocusY, _originX, _originY, Ground, _camera, _atmosphere.ShadowReach);
        _rotors?.Draw(total, FocusX, FocusY, _originX, _originY, Ground);
        _tide?.Draw(clock.Day, clock.Hour, FocusX, FocusY, _originX, _originY);
    }
}
