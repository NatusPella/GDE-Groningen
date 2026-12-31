namespace Gde.Game;

public partial class Main
{
    // the roads of the whole province are read on a background thread
    private async void PlaceWorldEnds()
    {
        var routes = await _session.ProvinceRoutes;
        var spots = Gde.Town.WorldEndsSystem.Pick(routes.MainRoads);
        Godot.Callable.From(() => _session.WorldEnds.Place(spots)).CallDeferred();
    }

    private bool SwimWeather() => _session.Clock.Hour is >= 10 and < 19.5 && _session.Weather.At(FocusX, FocusY).Wet <= 0.02;

    private Story.StuntArenaView? _stunt;
    private Ui.ExplainCard? _explain;

    private string? Situation()
    {
        if (!_ready || (_director?.Filming ?? false) || _trailer is not null) return null;
        // in a home, a corridor or on the stairs one walks, whatever was driven to the door
        if (_room is { Open: true }) return "basis-lopen";
        if (_session.Story.MissionOf(Me) is { Step.Id: "M02" }) return "m02";
        return MyVehicle is { } v ? Gde.Ui.Explanations.ForVehicle(v.Spec.Family.ToString(), v.Spec.Id) : "basis-lopen";
    }

    // flying: rings to the goal; on the train: a sign at the station nearest to it
    private Decor.Way? CurrentWay()
    {
        if (_goalMarker is not { } goal || (_director?.Filming ?? false)) return null;
        var flying = _craft?.Active ?? false;
        if (!flying && !OnTrain) return null;
        var station = flying || _transit is not { } rails ? null : rails.NearestStation(goal.X, goal.Y);
        return new Decor.Way(goal.X, goal.Y, Focus.X, Focus.Y, FocusZ, flying,
            station is null ? null : string.Format(T("transit.sign.getoff"), station.Name), station?.X ?? 0, station?.Y ?? 0);
    }

    // small things in the world that only the screen knows about; the same for every player
    private void SetupScenery(Func<double, double, double> ground)
    {
        (double, double) Origin() => (_originX, _originY);
        (double, double) Around() => (Focus.X, Focus.Y);
        AddChild(new Decor.VignettePropsView(Origin, ground, Around,
            () => (_session.Clock.Day, _session.Clock.Hour, _session.Weather.At(FocusX, FocusY).Wet)));
        AddChild(new Decor.WaymarkersView(Origin, ground, CurrentWay));
        AddChild(new Decor.WorldEndsView(_session.WorldEnds, key => T(key), Origin, ground, Around));
        PlaceWorldEnds();
        AddChild(new Decor.ParkPeopleView(() => _session.Parks, ground, Origin, Around,
            () => _session.Activities.ActivityOf(Me) is "voetbal", () => _session.Clock.Hour, _camera));
        AddChild(_explain = new Ui.ExplainCard(Gde.Ui.Explanations.Parse(File.ReadAllText(GamePaths.DataSource("ui", "explain.json"))), key => _texts[new Gde.Core.TextKey(key)], key => _texts.Raw(new Gde.Core.TextKey(key)), Situation)
        {
            Busy = () => _hud?.CardShowing ?? false,
            Fits = id => _room is not { Open: true } || id == "basis-lopen",
        });
        AddChild(new Decor.DayEventDecorView(Origin, ground, Around, () => (_session.Clock.Day, _session.Clock.Hour, _session.Weather.At(FocusX, FocusY).Wet)));
        AddChild(new Story.TowView(() => _session.Story.MissionOf(Me) is { Step.Id: "M02" } run
            ? _session.Vehicles.Vehicles.FirstOrDefault(v => v.Driver is { } d && run.Members.Contains(d)) : null, Origin));
        AddChild(new VehicleModels.CargoHoldView(_session.Vehicles.Vehicles,
            () => _session.Vehicles.VehicleOf(Me) is null ? (FocusX, FocusY) : null, Origin));
        AddChild(_stunt = new Story.StuntArenaView(
            () => _session.Story.MissionOf(Me) is { } run && run.Current.Signal == "stunt-points" ? (run.Current, run.Count) : null,
            _session.Vehicles.Vehicles, Origin, ground, key => _texts[key], Me));
        AddChild(new Decor.SwimmersView((x, y) => _session.World.Terrain!.IsDeepWater(x, y) ? _session.World.Terrain.WaterLevel(x, y) : null, ground, Origin, Around, _session.Vehicles.Vehicles, SwimWeather, () => _session.Clock.Hour,
            key => _texts[new Gde.Core.TextKey(key)], _camera));
        AddChild(new Decor.TerraceView(_session.TerracePlaces, Origin, ground, Around,
            () => (_session.Clock.Hour, _session.Weather.At(FocusX, FocusY).Wet)));
    }
}
