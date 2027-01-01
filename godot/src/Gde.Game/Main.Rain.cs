using Gde.Breakables;
using Gde.Core;
using Gde.Game.Audio;
using Gde.Vehicles;
using Gde.World;
using Godot;

namespace Gde.Game;

/// <summary>
/// Where this player's ears are when it rains: looked at a few times a second. In a film it follows the camera of the
/// shot. Everything here is local; each player of a session hears their own spot.
/// </summary>
public partial class Main
{
    private RainScene _rainScene = new();
    private double _rainTimer;
    private string? _rainShot;
    private readonly List<Breakables.Prop> _rainProps = [];
    // the street furniture is rebuilt now and then (StreetSolids): a stall keeps sounding over that gap
    private (double X, double Y, ulong Until) _canvasSeen;

    private RainScene RainAround(double delta, Gde.Cutscenes.CutsceneDirector? film)
    {
        var trailer = film is null ? Shooting : null;
        var shot = film is null ? trailer?.Id : film.Showing + "/" + film.Hear;
        var weather = _session.Weather.At(FocusX, FocusY);
        // a new shot is heard at once, a walk through a door is followed closely enough
        if ((_rainTimer -= delta) > 0 && shot == _rainShot) return _rainScene with { Speed = RainSpeed() };
        (_rainTimer, _rainShot) = (0.2, shot);
        // a trailer is heard from its own camera, like a film of the game
        var scene = film is not null ? ShotRain(film) : trailer is { Film: null }
            ? RainMix.Named(trailer.Hear) ?? OutsideRain(_originX + _camera.Position.X, _originY + _camera.Position.Z, _camera.Position.Y)
            : PlayerRain();
        return _rainScene = scene with { Wet = weather.Wet, Pool = weather.Pool, Speed = RainSpeed() };
    }

    private double RainSpeed() => _craft?.Craft is { } craft ? craft.Speed : _driving ? _speed : 0;

    private RainScene ShotRain(Gde.Cutscenes.CutsceneDirector film)
    {
        if (RainMix.Named(film.Hear) is { } named) return named;
        switch (film.CameraRides(_camera.GlobalPosition))
        {
            case "auto" or "taxi" or "limo" or "politie" or "kantoorwagen": return new() { Spot = RainSpot.Car };
            case "vliegtuigcabine" or "lijnvliegtuig" or "lijnvliegtuig_vlucht": return new() { Spot = RainSpot.Plane };
            case not null: return new() { Spot = RainSpot.Cab };
        }
        if (film.Ambience is { } ambience && ambience.StartsWith("binnen:", StringComparison.Ordinal))
            return ambience switch
            {
                "binnen:kerk" or "binnen:station" => new() { Spot = RainSpot.Hall, Window = 6, Depth = 6 },
                "binnen:garage" => new() { Spot = RainSpot.Room, Door = 5, UnderRoof = true, ThinRoof = true },
                _ => new() { Spot = RainSpot.Room, Window = 1.5, Depth = 2 },
            };
        var (x, y) = (_originX + _camera.Position.X, _originY + _camera.Position.Z);
        var outside = OutsideRain(x, y, _camera.Position.Y);
        return film.Ambience is "water" or "haven" or "kust" ? outside with { Water = Math.Min(outside.Water, 4) } : outside;
    }

    private RainScene PlayerRain()
    {
        var spec = MySpec();
        var craft = _craft?.Craft;
        if (craft?.Spec.Family is VehicleFamily.Plane or VehicleFamily.Helicopter) return new() { Spot = RainSpot.Plane };
        if (_driving)
            return spec?.Family switch
            {
                VehicleFamily.Boat => new() { Spot = RainSpot.Boat },
                VehicleFamily.Bus or VehicleFamily.Truck or VehicleFamily.Tractor => new() { Spot = RainSpot.Cab },
                VehicleFamily.Bicycle or VehicleFamily.Motorcycle or VehicleFamily.Scooter => OutsideRain(FocusX, FocusY, FocusZ) with { Spot = RainSpot.OpenRide },
                _ => new() { Spot = RainSpot.Car },
            };
        if (OnTrain || OnBus || _transport?.Journey is Gde.Transit.RideMode.Bus or Gde.Transit.RideMode.Train) return new() { Spot = RainSpot.Cab };
        if (_transport?.Journey == Gde.Transit.RideMode.Taxi) return new() { Spot = RainSpot.Car };
        // the garage lies under the ground, a tunnel is open at both ends
        if (Underground) return new() { Spot = RainSpot.Cellar };
        if (_inRoom) return new() { Spot = RainSpot.Room, Window = 2, Depth = 2 };
        if (_interiors?.RainAt(FocusX, FocusY) is { } inside) return inside;
        if (_session.InHall(FocusX, FocusY)) return new() { Spot = RainSpot.Hall, Depth = 8 };
        return OutsideRain(FocusX, FocusY, FocusZ);
    }

    private RainScene OutsideRain(double x, double y, double height)
    {
        if (_session.World.Terrain is not { } terrain) return new();
        // the nearest wall on two facing sides, over four directions: an alley is narrow, a square is not
        var width = double.PositiveInfinity;
        var water = RainScene.Far;
        for (var i = 0; i < 4; i++)
        {
            var (sin, cos) = Math.SinCos(i * Math.PI / 4);
            double Wall(double side)
            {
                foreach (var step in Acoustics.Steps)
                    if (terrain.InBuilding(x + side * cos * step, y + side * sin * step)) return step;
                return double.PositiveInfinity;
            }
            width = Math.Min(width, Wall(1) + Wall(-1));
            foreach (var radius in (ReadOnlySpan<double>)[3, 9, 18, 30])
            foreach (var side in (ReadOnlySpan<double>)[radius, -radius])
                if (radius < water && terrain.SurfaceAt(x + cos * side, y + sin * side) is Gde.Vehicles.Surface.Water or Gde.Vehicles.Surface.OpenWater) water = radius;
        }

        double tree = RainScene.Far, canvas = RainScene.Far, shelter = RainScene.Far, parked = RainScene.Far;
        var field = _session.Breakables.Field;
        var (canvasX, canvasY) = (0.0, 0.0);
        field.Want(x, y);
        field.Collect();
        _rainProps.Clear();
        field.Near(x, y, 9, _rainProps);
        foreach (var prop in _rainProps)
        {
            var d = Math.Sqrt((prop.X - x) * (prop.X - x) + (prop.Y - y) * (prop.Y - y));
            if (prop.Kind is InstanceKind.Parasol or InstanceKind.MarketStall)
            {
                if (d < canvas) (canvas, canvasX, canvasY) = (d, prop.X, prop.Y);
            }
            else if (prop.Kind == InstanceKind.Shelter) shelter = Math.Min(shelter, d);
            else if (prop.Kind is InstanceKind.Tree or InstanceKind.Willow or (>= InstanceKind.Plane and <= InstanceKind.FruitTree))
                tree = Math.Min(tree, d);
        }
        var now = Time.GetTicksMsec();
        if (canvas < RainScene.Far) _canvasSeen = (canvasX, canvasY, now + 4000);
        else if (now < _canvasSeen.Until) canvas = Math.Sqrt((_canvasSeen.X - x) * (_canvasSeen.X - x) + (_canvasSeen.Y - y) * (_canvasSeen.Y - y));
        var here = new WorldPos(x, y);
        foreach (var car in _session.Vehicles.Vehicles)
            if (Math.Abs(car.Speed) < 0.3 && car.Spec.Family is VehicleFamily.Car or VehicleFamily.Truck or VehicleFamily.Bus)
                parked = Math.Min(parked, car.Position.DistanceTo(here));

        return new RainScene
        {
            Narrow = Math.Clamp((24 - width) / 16, 0, 1), Passage = terrain.InPassage(x, y), Water = water,
            Tree = tree, Canvas = canvas, BusShelter = shelter, ParkedCar = parked,
            Umbrella = _people.UmbrellaNear(here), Height = Math.Max(0, height - terrain.GroundHeight(x, y)),
        };
    }
}
