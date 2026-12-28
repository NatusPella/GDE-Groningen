using Gde.Core;

namespace Gde.Pedestrians;

public sealed partial class PedestrianSystem
{
    private readonly int[] _scene = [.. Enumerable.Repeat(-1, Vignettes.Spots.Length)];

    private void ManageVignettes(SimContext context)
    {
        for (var spot = 0; spot < Vignettes.Spots.Length; spot++)
        {
            var (_, x, y) = Vignettes.Spots[spot];
            NearestPlayer(x, y, out var d);
            var present = false;
            for (var i = 0; i < _high && !present; i++) present = _alive[i] && _vignette[i] == spot;
            var wanted = d < (present ? Vignettes.RemoveRadius : Vignettes.ActivateRadius)
                ? SceneAt(spot)
                : -1;
            if (present && wanted == _scene[spot]) continue;
            if (present) RemoveScene(spot);
            // a scene that was broken up by trouble stays away until the next one
            else if (wanted >= 0 && wanted == _scene[spot] && d < Vignettes.RemoveRadius) continue;
            // without room for the whole scene, try again at the next pass
            _scene[spot] = wanted >= 0 && !SpawnScene(spot, x, y, Vignettes.Scene(wanted, _environment.Day), context) ? -1 : wanted;
        }
    }

    private int SceneAt(int spot) => spot >= Vignettes.FirstBustle ? Vignettes.BustleIndex(spot, _environment.Hour, _environment.Wetness)
        : spot == Vignettes.ConcertSpot && Vignettes.Concert(_environment.Day, _environment.Hour)
        ? Vignettes.ConcertIndex
        : Vignettes.At(spot, _environment.Day, _environment.Hour, _environment.Wetness);

    /// <summary>
    /// The scene of a spot at this moment and where it stands, for what the screen puts around the figures; null when
    /// there is none. Every screen works it out from the shared clock and weather.
    /// </summary>
    public (Vignette Scene, double X, double Y)? SceneOf(int spot)
    {
        if (!LivingScenes || !_config.Vignettes || SceneAt(spot) is var index && index < 0) return null;
        var (_, x, y) = Vignettes.Spots[spot];
        var node = _net.NearestNode(x, y, 64);
        if (node >= 0) (x, y) = (_net.X(node), _net.Y(node));
        return (Vignettes.Scene(index, _environment.Day), x, y);
    }

    private void ClearScenes()
    {
        for (var spot = 0; spot < Vignettes.Spots.Length; spot++)
            if (_scene[spot] >= 0)
            {
                RemoveScene(spot);
                _scene[spot] = -1;
            }
        for (var e = 0; e < _eventOn.Length; e++)
            if (_eventOn[e])
            {
                RemoveScene(EventSpot(e));
                _eventOn[e] = false;
            }
    }

    private void RemoveScene(int spot)
    {
        for (var i = 0; i < _high; i++)
            if (_alive[i] && _vignette[i] == spot)
                Remove(i);
    }

    private bool SpawnScene(int spot, double x, double y, Vignette scene, SimContext context)
    {
        var node = _net.NearestNode(x, y, 64);
        if (node >= 0) (x, y) = (_net.X(node), _net.Y(node));
        var figures = 0;
        for (var i = 0; i < _high; i++)
            if (_alive[i] && _vignette[i] >= 0 && _vignette[i] < Vignettes.Spots.Length)
                figures++;
        if (figures + scene.Roles.Length > Math.Min(Vignettes.MaxFigures, figures + _freeCount)) return false;
        foreach (var role in scene.Roles)
        {
            var i = Allocate();
            if (i < 0) return false;
            Dress(i, role.Pose == Pose.RestRollator ? AgeGroup.Elderly : AgeGroup.Adult, Role.Vignette, x, y, context);
            (_x[i], _y[i], _heading[i]) = (x + role.X, y + role.Y, role.Heading);
            (_vignette[i], _mood[i], _pose[i]) = (spot, Mood.Stand, role.Pose);
            if (node >= 0) _edge[i] = _net.FirstEdge(node);
        }
        return true;
    }
}
