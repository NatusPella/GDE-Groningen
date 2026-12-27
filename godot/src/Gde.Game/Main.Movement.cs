using Gde.Game.Atmosphere;
using Gde.Game.Countryside;
using Gde.Game.Effects;
using Gde.Game.Transit;
using Godot;

namespace Gde.Game;

/// <summary>Movement in the country: trains on open track, polder traffic, rotors and the tide. All of it follows the shared clock.</summary>
public partial class Main
{
    private AmbientTrainView? _ambientTrains;
    private PolderTrafficView? _polder;
    private Rotors? _rotors;
    private TideView? _tide;

    private void SetupMovement(string dataDirectory, string worldDirectory)
    {
        if (_session.Transit is { } transit) _ambientTrains = new AmbientTrainView(this, transit, (x, y) => _session.World.Terrain!.TerrainHeight(x, y));
        _polder = new PolderTrafficView(this, _session.VehicleCatalog, worldDirectory);
        _rotors = new Rotors(this, dataDirectory);
        _tide = new TideView(this, dataDirectory);
    }

    private void DrawMovement(double delta)
    {
        var clock = _session.Clock;
        var seconds = clock.DaySeconds + (Guest ? 0 : _accumulator);
        var total = clock.Day * Gde.Environment.DayClock.DaySeconds + seconds;
        double Ground(double x, double y) => _session.World.Terrain!.TerrainHeight(x, y);
        if (_session.Trains is { } trains) _ambientTrains?.Draw(seconds, trains, FocusX, FocusY, _originX, _originY);
        _polder?.Draw(total, delta, FocusX, FocusY, _originX, _originY, Ground, _camera, _atmosphere.ShadowReach);
        _rotors?.Draw(total, FocusX, FocusY, _originX, _originY, Ground);
        _tide?.Draw(clock.Day, clock.Hour, FocusX, FocusY, _originX, _originY);
    }
}
