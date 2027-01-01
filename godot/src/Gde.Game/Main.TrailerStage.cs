using Gde.Countryside;
using Gde.Game.Ui;
using Gde.Core;
using Gde.Game.Characters;
using Gde.Game.VehicleModels;
using Gde.Trailer;
using Gde.World;
using Godot;

namespace Gde.Game;

/// <summary>
/// What a trailer shot puts in the world itself: vehicles and figures on their own ways, a camera that rides along,
/// the weather and a film of the story. Pictures only: nothing of it is in the simulation.
/// </summary>
public partial class Main
{
    // ids of the shot's own vehicles and figures, far from those of the world
    private const long TrailerIds = 9_000_000;

    private CanvasLayer? _trailerLayer;
    private bool _trailerRolling, _trailerTrafficOff, _trailerFilmAsked;
    // the clock of the movers, a step per simulation tick, so that they are smoothed as everything else
    private double _trailerMoved;
    private IReadOnlyList<double[]>?[] _trailerWays = [];
    private Task<IReadOnlyList<Point>?>?[] _trailerRoutes = [];
    private double?[] _trailerHeights = [];
    private readonly List<Label3D> _trailerNames = [];
    private readonly List<object[]> _trailerCuts = [];
    private readonly List<int> _trailerShownPlayers = [];

    private TrailerShot? Shooting => _trailer is { } plan && _trailerShot >= 0 ? plan.Shots[_trailerShot] : null;

    private void StageTrailerShot(TrailerShot shot)
    {
        _trailerMoved = 0;
        _trailerRolling = false;
        _session.Weather.Forced = shot.Weather is { } sky ? Enum.Parse<Gde.Environment.WeatherKind>(sky, true) : Gde.Environment.WeatherKind.Helder;
        _session.Weather.Settle();
        if (shot.Traffic == _trailerTrafficOff)
        {
            _session.Simulation.Enqueue(new CheatCommand(Me, Cheats.NoTraffic));
            _trailerTrafficOff = !shot.Traffic;
        }
        foreach (var name in _trailerNames) name.QueueFree();
        _trailerNames.Clear();
        foreach (var player in _trailerShownPlayers) _people.Hide(new PlayerId(player));
        _trailerShownPlayers.Clear();
        var movers = shot.Movers ?? [];
        _trailerWays = new IReadOnlyList<double[]>?[movers.Length];
        _trailerRoutes = new Task<IReadOnlyList<Point>?>?[movers.Length];
        _trailerHeights = new double?[movers.Length];
        for (var i = 0; i < movers.Length; i++)
        {
            if (movers[i].Route is not [var x1, var y1, var x2, var y2]) _trailerWays[i] = movers[i].Path;
            else
                _trailerRoutes[i] = _session.ProvinceRoutes.ContinueWith(router =>
                    router.Result.Find(new Point(x1, y1), new Point(x2, y2), Gde.World.TravelMode.Car)?.Points);
        }
        if (_director is not null) _director.Clean = true;
        _director?.Reset();
        _trailerFilmAsked = false;
    }

    /// <summary>Are the routes there and is the film up?</summary>
    private bool TrailerStaged()
    {
        if (Shooting is not { } shot) return true;
        for (var i = 0; i < _trailerRoutes.Length; i++)
        {
            if (_trailerRoutes[i] is not { } route) continue;
            if (!route.IsCompleted) return false;
            _trailerRoutes[i] = null;
            if (route.IsCompletedSuccessfully && route.Result is { Count: > 1 } points)
            {
                _trailerWays[i] = [.. points.Select(p => new[] { p.X, p.Y })];
                GD.Print($"trailer: {shot.Id} route {i}: {string.Join(' ', points.Take(12).Select(p => $"{p.X:0},{p.Y:0}"))}");
            }
            else GD.PushError($"trailer: {shot.Id}: no route {i}");
        }
        if (shot.Film is not { } asked) return true;
        if (_director?.Film(asked.Id) is not { } film)
        {
            GD.PushError("trailer: no film " + asked.Id);
            return true;
        }
        if (_director.Showing != film.Id)
        {
            if (!_trailerFilmAsked)
                foreach (var scene in film.Scenes)
                    if (_session.StoryContent.Scene(scene) is { } known) _director.Cue(known);
            _trailerFilmAsked = true;
            return false;
        }
        return _director.Elsewhere is not { } there || _streamer.Settled(there.X, there.Y);
    }

    // a film stands still at its first moment until the shot rolls
    private void HoldTrailerFilm()
    {
        if (!_trailerRolling && Shooting?.Film is { } asked && _director?.Showing is not null) _director.Seek(asked.From);
    }

    private void HideOtherLayers()
    {
        // at any depth: the card of an activity hangs on a layer of its own view
        foreach (var layer in FindChildren("*", "CanvasLayer", true, false).OfType<CanvasLayer>())
            if (layer != _trailerLayer && layer != _director?.Overlay && layer != _director?.Veil) layer.Visible = false;
        if (_activities is not null) _activities.Visible = false;
        if (_sideJobs is not null) _sideJobs.Visible = false;
        if (_beacon is not null) _beacon.Visible = false;
        if (_enterMarker is not null) _enterMarker.Visible = false;
    }

    // the radio and the game's own score stay out: the film gets its music in the edit
    private static void TrailerMutes()
    {
        foreach (var name in (ReadOnlySpan<string>)["GdeMusic", "GdeScore"])
            if (AudioServer.GetBusIndex(name) is var bus and >= 0) AudioServer.SetBusMute(bus, true);
    }

    private readonly FarmerView[] _trailerFarmers = new FarmerView[32];

    private (double X, double Y, double Height, double Heading)? FarmMachineAt(TrailerShot shot)
    {
        if (shot.Focus is not [var x, var y]) return null;
        var n = _session.Countryside.CopyFarmers(x, y, _trailerFarmers);
        (double X, double Y, double Height, double Heading)? best = null;
        var nearest = double.MaxValue;
        foreach (var f in _trailerFarmers.AsSpan(0, n))
        {
            if (!f.Machine || f.Task == FieldTask.None) continue;
            var d = (f.X - x) * (f.X - x) + (f.Y - y) * (f.Y - y);
            if (d < nearest) (nearest, best) = (d, (f.X, f.Y, _session.World.Terrain!.GroundHeight(f.X, f.Y), f.Heading));
        }
        return best;
    }

    private (double X, double Y, double Height, double Heading) MoverAt(int index, double seconds)
    {
        var mover = Shooting!.Movers![index];
        var way = _trailerWays[index]!;
        var at = TrailerPlan.Along(way, mover.Start + mover.Speed * seconds);
        var terrain = _session.World.Terrain!;
        // on its own road as all traffic, not on the ground under a viaduct
        var ground = mover.Water ? terrain.WaterLevel(at.X, at.Y)
            : (_trailerHeights[index] = terrain.RoadHeight(at.X, at.Y, at.Heading, _trailerHeights[index])) ?? terrain.GroundHeight(at.X, at.Y);
        return (at.X, at.Y, ground + at.Up + mover.Up, at.Heading);
    }

    /// <summary>Once per tick, after the world's own vehicles and figures.</summary>
    private void TrailerActors()
    {
        if (Shooting is not { } shot) return;
        if (_trailerRolling) _trailerMoved += Simulation.TickSeconds;
        for (var i = 0; i < (shot.Movers?.Length ?? 0); i++)
        {
            if (_trailerWays.Length <= i || _trailerWays[i] is null) continue;
            var mover = shot.Movers![i];
            var at = MoverAt(i, _trailerMoved);
            var paint = mover.Paint is { } hex ? new Color(hex) : Models.DefaultPaint(_session.VehicleCatalog[mover.Model]);
            // the friends are no players of this game: each wears the looks of its own name, not those of the one player
            var seed = (mover.Look ?? mover.Name?.ToLowerInvariant()) switch
            {
                "tammo" => Gde.Cutscenes.FilmHeads.Seed("speaker.tammo", false),
                "tessa" => Gde.Cutscenes.FilmHeads.Seed("speaker.tessa", true),
                _ => 4200 + i * 37,
            };
            _fleet.Set(TrailerIds + i, mover.Model, new WorldPos(at.X, at.Y, at.Height), at.Heading, paint, mover.Speed,
                lights: mover.Siren ? VehicleLights.Siren : VehicleLights.None, rider: mover.Rider, size: (float)mover.Size,
                who: mover.Rider ? new RiderWho(seed) : default);
        }
        for (var i = 0; i < (shot.People?.Length ?? 0); i++)
        {
            var person = shot.People![i];
            var at = TrailerPlan.Along(person.Path, person.Start + person.Speed * _trailerMoved);
            var end = person.Path.Zip(person.Path.Skip(1), (a, b) => Math.Sqrt((b[0] - a[0]) * (b[0] - a[0]) + (b[1] - a[1]) * (b[1] - a[1]))).Sum();
            var walking = person.Start + person.Speed * _trailerMoved < end;
            var heading = person.Path.Length > 1 ? at.Heading : person.Path[0].Length > 3 ? person.Path[0][3] : 0;
            var where = new WorldPos(at.X, at.Y, _session.World.Terrain!.GroundHeight(at.X, at.Y) + at.Up);
            var action = person.Action is { } named ? Enum.Parse<CharacterAction>(named, true) : CharacterAction.Move;
            var speed = walking ? person.Speed : 0;
            if (person.Look is "tammo" or "tessa")
            {
                var number = 100 + i;
                var style = Characters.PersonStyle.Of(_session.Wardrobe, Me, person.Look == "tammo" ? Gde.Wardrobe.Hero.Tammo : Gde.Wardrobe.Hero.Anita);
                _people.Show(new PlayerId(number), where, heading, speed, style, action);
                if (!_trailerShownPlayers.Contains(number)) _trailerShownPlayers.Add(number);
            }
            else _people.Set(TrailerIds + i, where, heading, speed, int.Parse(person.Look, System.Globalization.CultureInfo.InvariantCulture), Gde.Pedestrians.AgeGroup.Adult, action);
        }
    }

    // the names above the players, as Samen spelen shows them
    private void TrailerNames(double seconds)
    {
        if (Shooting is not { } shot) return;
        var named = new List<(string Name, double X, double Y, double Height)>();
        for (var i = 0; i < (shot.Movers?.Length ?? 0); i++)
            if (shot.Movers![i].Name is { } name && _trailerWays.Length > i && _trailerWays[i] is not null)
            {
                var at = MoverAt(i, seconds);
                named.Add((name, at.X, at.Y, at.Height + 2.3));
            }
        for (var i = 0; i < (shot.People?.Length ?? 0); i++)
            if (shot.People![i] is { Name: { } name } person)
            {
                var at = TrailerPlan.Along(person.Path, person.Start + person.Speed * seconds);
                named.Add((name, at.X, at.Y, _session.World.Terrain!.GroundHeight(at.X, at.Y) + 2.3));
            }
        for (var i = 0; i < named.Count; i++)
        {
            if (i == _trailerNames.Count)
            {
                var fresh = new WorldSign
                {
                    Text = named[i].Name, Billboard = BaseMaterial3D.BillboardModeEnum.Enabled, PixelSize = 0.006f, OutlineSize = 10,
                };
                AddChild(fresh);
                _trailerNames.Add(fresh);
            }
            var label = _trailerNames[i];
            label.Position = Scene(named[i].X, named[i].Y, named[i].Height);
            // as large as RemotePlayers draws them in the game
            if (GetViewport().GetCamera3D() is { } eye)
                label.PixelSize = (float)(0.006 * Gde.Ui.LabelScale.Factor(eye.GlobalPosition.DistanceTo(label.GlobalPosition), eye.Fov,
                    GetViewport().GetVisibleRect().Size.Y, 32 * 0.006));
        }
    }

    private bool FollowCamera()
    {
        if (Shooting is not { Follow: { } follow } shot) return false;
        var seconds = Math.Max(0, _trailerMoved - Simulation.TickSeconds + _accumulator);
        if (!_trailerRolling) seconds = 0;
        TrailerNames(seconds);
        // mover -1 is no mover of the plan: the farmer's machine at work near the focus
        if (follow.Mover >= 0 && (_trailerWays.Length <= follow.Mover || _trailerWays[follow.Mover] is null)) return true;
        if ((follow.Mover < 0 ? FarmMachineAt(shot) : MoverAt(follow.Mover, seconds)) is not { } at) return true;
        var share = Math.Clamp(_trailerFrame / (double)_trailer!.Frames(shot), 0, 1);
        var (sin, cos) = Math.SinCos(at.Heading);
        Vector3 Beside(double[] from, double[]? to)
        {
            double Part(int i) => to is null ? from[i] : from[i] + (to[i] - from[i]) * share;
            var (ahead, right, up) = (Part(0), Part(1), Part(2));
            return Scene(at.X + cos * ahead - sin * right, at.Y + sin * ahead + cos * right, at.Height + up);
        }
        _camera.Position = Beside(follow.Eye, follow.EyeTo);
        _camera.LookAt(Beside(follow.Look, follow.LookTo));
        _camera.Fov = (float)follow.Fov;
        (_car.Visible, _walker.Visible) = (false, false);
        return true;
    }
}
