using Gde.Core;
using Gde.Game.Extras;
using Gde.Pedestrians;
using Gde.Vehicles;

namespace Gde.Game;

/// <summary>The wiring of the small things in the world.</summary>
public partial class Main
{
    private WorldExtras? _extras;
    private FlatSound? _flatSound;
    private WorldPos _garage;
    private bool _atGarage;

    private WorldPos ViaDoor(WorldPos box)
    {
        if (box != _garage) (_garage, _atGarage) = (box, false);
        if (_session.World.Terrain?.NearestRoad(box.X, box.Y, out var road, out _) != true) return box;
        var (x, y) = Gde.Ui.GarageGuide.Door(box.X, box.Y, road.X, road.Y);
        _atGarage = Gde.Ui.GarageGuide.Arrived(Math.Sqrt((x - Focus.X) * (x - Focus.X) + (y - Focus.Y) * (y - Focus.Y)), _atGarage);
        return _atGarage ? box : new WorldPos(x, y);
    }

    private void DrawRest(double delta)
    {
        if (_extras is null) AddChild(_extras = new WorldExtras());
        _extras.Begin(_originX, _originY, delta);
        for (var i = 0; i < _walkerCount; i++)
            if (_walkers[i].Pose == Pose.Down) _extras.Stars(Grounded(new WorldPos(_walkers[i].X, _walkers[i].Y)));
        if (MyVehicle is { } mine)
        {
            var ground = _session.World.Terrain!.TerrainHeight(mine.X, mine.Y);
            if (_session.Story.MissionOf(Me) is { } run && run.Step.Eggs is { } eggs && run.Stage >= eggs.From)
                _extras.EggCrates(mine.X, mine.Y, ground, mine.Heading, mine.Spec.Length);
            // a damaged tanker leaks from the valve at the back
            if (mine.Spec.Id == "tankwagen" && mine.Health < 80 && Math.Abs(mine.Speed) > 1)
                _extras.Leak(mine.X - Math.Cos(mine.Heading) * mine.Spec.Length * 0.45, mine.Y - Math.Sin(mine.Heading) * mine.Spec.Length * 0.45, ground);
        }
        _extras.End();
        // indoors, several floors above the street
        if (_flatSound is null) AddChild(_flatSound = new FlatSound());
        _flatSound.Update(_inRoom && !_driving && FocusZ - _session.World.Terrain!.TerrainHeight(FocusX, FocusY) > 8, delta);
    }
}
