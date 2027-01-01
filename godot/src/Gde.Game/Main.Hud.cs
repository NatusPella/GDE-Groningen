using Gde.Cutscenes;
using Gde.Core;
using Gde.Game.Audio;
using Gde.Police;
using Gde.Story;
using Gde.Traffic;
using Gde.Vehicles;
using Godot;

namespace Gde.Game;

/// <summary>Status, goal and prompt on screen, and what the player hears.</summary>
public partial class Main
{
    private const double PasserbyReach = 25, TrainHearing = 300;

    private readonly TrafficSound[] _nearTraffic = new TrafficSound[16];
    private readonly Passerby[] _passersby = new Passerby[32];
    private readonly TrainSound[] _nearTrains = new TrainSound[4];
    private readonly WorldPos[] _allSirens = new WorldPos[64];
    private MeshInstance3D? _beacon;
    private double _hudTimer;

    private StageDef? Stage => (_session.Story.MissionOf(Me) ?? _session.Story.ActivityOf(Me))?.Current;

    private bool Startable => _room is not { Open: true } && _session.Story.MissionOf(Me) is null && StartHere() is { Kind: StepKind.Mission, Start: { } start } && start.Contains(Focus);

    // the story mission where its own start is under the player, else a side mission that is
    private StepDef? StartHere() => _session.Story.CurrentStep(Me) is { Start: { } main } step && main.Contains(Focus)
        ? step
        : _session.Story.SideAt(Me, Focus) ?? _session.Story.CurrentStep(Me);

    // the limit the police and the cameras go by; a matrix sign replaces it on a fast road. Read-only, so a guest has it too
    private void ShowLimit(bool flying)
    {
        var limit = 0.0;
        if (_driving && !flying && MyVehicle is { } car && car.Spec.Family is not (VehicleFamily.Bicycle or VehicleFamily.Boat)
            && (ILawSurroundings)_session is var law && law.RoadAt(Focus, car.Heading, out var road))
        {
            limit = road.LimitKmh;
            if (limit >= 70 && law.SignLimitKmh(Focus, car.Heading) is > 0 and var shown) limit = shown;
        }
        _hud?.Limit((int)Math.Round(limit), limit > 0 && Math.Abs(_speed) * 3.6 > limit + PoliceRules.SpeedMarginKmh);
    }

    private void ShowHud(double delta)
    {
        _hud?.Area(_nav is { MinimapShown: false } ? _nav.AreaName : "");
        ShowArrest();
        WarnLowFuel();
        _arrestLeft = Math.Max(0, _arrestLeft - delta);
        _hud?.Busy(_wheel is { Open: true } || _ring is { Open: true }, _asking || _arrestLeft > 0 || !_ready || _loading is not null);
        if (_hud is not null) _hud.Indoors = UnderRoof;
        TellHomeEntered(delta);
        if (Guest)
        {
            ShowGuestHud();
            return;
        }
        var step = _session.Story.CurrentStep(Me);
        var stage = Stage;
        var target = stage?.At ?? (stage is null ? step?.Start : null);
        var job = _sideJobs?.Controller;
        // what the mission still asks for comes first: the arrow goes to where it is sold, not to the start (#350)
        var missing = stage is null ? _session.Story.Missing(Me) : null;
        WorldPos? goalAt = job?.GoalAt ?? StoryErrand.Shop(missing, _session.PlaceCatalog.Sites, Focus) ?? (stage is null ? null : _session.StepGoalFor(Me, Focus))
            ?? (target is null ? null : new WorldPos(target.X, target.Y));
        // a freight run shows its turns too (game/js/vrachtnav.js)
        goalAt ??= FreightGoal();
        // at the door of the shop the goal moves on to the desk inside
        if (goalAt is { } front && _interiors is { } rooms) goalAt = rooms.GoalFor(front, Focus);
        if (goalAt is { } box && stage?.Signal == "garage:resprayed") goalAt = ViaDoor(box);
        // a step waiting for a calm moment points nowhere: its goal is under the player's feet
        var pausing = _session.Story.Pausing(Me);
        if (pausing && job is null) goalAt = null;
        Beacon(goalAt, stage is null && job is null && missing is null);
        TravelOffer(job is not { Working: true } && step is not null ? goalAt : null);
        WaitRing(stage);
        var mission = _session.Story.MissionOf(Me);
        if (_stageSting.Passed(mission?.Step.Id, mission?.Stage ?? 0, mission?.Current?.Kind is Gde.Story.StageKind.Scene or Gde.Story.StageKind.Choice))
            _audio?.PlayFx("synth_sting_step");
        if (_nav is not null) _nav.Objective = goalAt;
        _goalMarker = goalAt;
        Guide(_session.Police.Status(Me).Stars == 0);
        if (_hud is null) return;
        _hud.Target(_inRoom ? null : goalAt, Focus, _cameraYaw);

        var flying = _craft?.Active ?? false;
        var riding = _driving && MyVehicle is { } seat && seat.Driver != Me;
        // indoors there is no car: no dial, no driving help and no turn on the way
        var wheel = _driving && !_inRoom;
        _hud.Show(null, flying ? null : riding && !_inRoom ? "ui.help_ride" : wheel ? "ui.help_drive" : "ui.help_foot",
            wheel && !flying ? (int)Math.Round(Math.Abs(_speed) * 3.6) : null);
        var staged = _activities?.Staged ?? false;
        _hud.Staged = staged;
        if (_nav is not null) _nav.Staged = staged;
        _hud.MomentsWait = flying || wheel && Math.Abs(_speed) > 3 || _session.Activities.RunOf(Me) is not null;
        if (wheel && !flying && MyVehicle is { } car)
            _hud.Engine(_speed, car.Spec.Family == VehicleFamily.Bicycle ? null : car.Spec.TopSpeed);
        _hud.Turn(UnderRoof ? null : _nav?.Turn);
        if (_nav is not null) (_nav.TurnShownAbove, _nav.Field) = (_hud.ShowsTurn, _activities?.Scene);
        if ((_hudTimer -= delta) > 0) return;
        _hudTimer = 0.2;
        ShowLimit(flying);
        _hud.SayFirstStartAdvice();
        _hud.Status(_session.Economy.Wallet.Balance(Me), _session.Police.Status(Me).Stars, TimeSpan.FromHours(_session.Groups.DisplayHour(Me, _session.Clock.Hour)));
        var goal = step is null ? "" : T(step.Title);
        if (stage?.Label is { } label)
        {
            var line = T(label);
            // a side job of the story names its place (doelplek.js)
            if (stage is { Kind: StageKind.Signal, Signal: { } signal } && signal.StartsWith("sidejob:", StringComparison.Ordinal) && goalAt is { } spot)
                line = Gde.Ui.GoalPlace.With(line, PlaceName(spot.X, spot.Y) is { } place ? Gde.Ui.PlaceNames.Village(place) : null);
            goal += "\n" + line;
        }
        var progress = (_session.Story.MissionOf(Me) ?? _session.Story.ActivityOf(Me)) is { } run ? Progress(run) : "";
        _hud.Progress(progress);
        if (progress.Length > 0) goal += "\n" + progress;
        if (stage is { Kind: StageKind.Choice, Question: { } question })
            goal += "\n" + T(question) + string.Concat(stage.Options.Select((o, i) => $"\n{i + 1}. {T(o.Label)}"));
        if (pausing) goal += "\n" + T("story.breather");
        goal += PanelText();
        if (missing is not null) goal += "\n" + T("story.requires." + missing.Replace(':', '.'));
        // how long the wait still is, so it never looks as if the story is stuck
        if (missing == "night") goal += "\n" + string.Format(T("story.wait.left"), (int)Math.Ceiling(Gde.Story.StoryFacts.HoursUntilDark(_session.Clock.Hour)));
        if (goalAt is { } there && job?.GoalAt is null) goal += $"\n{there.DistanceTo(Focus):0} m";
        goal += FarmStrip();
        goal += HaulStrip();
        var shift = job?.GoalText(Focus);
        _hud.Goal(shift ?? goal);
        _hud.Shift(job?.Goal);
    }

    private double _homeTold;

    // the own flat is a screen of this game alone: tell the story that waits for it, also from a guest
    private void TellHomeEntered(double delta)
    {
        // in the flat itself, not yet on the stairs below it
        if (_room is not { InHome: true } || (_homeTold -= delta) > 0 || _session.Story.ActivityOf(Me)?.Current.Signal != StorySystem.HomeEntered
            || Focus.DistanceTo(new WorldPos(HomeStart.DoorX, HomeStart.DoorY)) > 40) return;
        _homeTold = 1;
        Send(new EnterOwnHome(Me));
    }

    // the strip while working a field (farmhud.js): the task, how far, the speed against the band, the implements and the diesel
    private string FarmStrip()
    {
        if (_session.FarmDrive?.Of(Me) is not { } work) return "";
        var task = work.Task switch
        {
            Gde.Economy.FarmTask.Plough => "Ploegen", Gde.Economy.FarmTask.Sow => "Zaaien", Gde.Economy.FarmTask.Fertilise => "Bemesten",
            Gde.Economy.FarmTask.Harvest => "Oogsten", Gde.Economy.FarmTask.Cultivate => "Eggen", _ => "Spuiten",
        };
        var line = $"\n{task}: {work.Share * 100:0}%";
        if (MyVehicle is not { } v || v.Spec.Family != VehicleFamily.Tractor) return line;
        var speed = Math.Abs(v.Speed);
        var pace = T("businessui.work." + (speed > Gde.Economy.FarmDriveSystem.MaxSpeed ? "too_fast" : speed > Gde.Economy.FarmDriveSystem.GoodSpeed ? "half" : speed < Gde.Economy.FarmDriveSystem.MinSpeed ? "go" : "good"));
        line += $" · {speed * 3.6:0} km/u ({pace}, tot {Gde.Economy.FarmDriveSystem.GoodSpeed * 3.6:0})";
        var (lift, pto) = Gde.Economy.FarmDriveSystem.Needs(work.Task);
        if (lift && !v.Lowered) line += " · " + T("businessui.work.lift");
        if (pto && !v.Pto) line += " · " + T("businessui.work.pto");
        if (v.Spec.TankLitres > 0) line += $" · diesel {v.Fuel:0} l";
        return line;
    }

    // the panel of the night at the museum: what it asks and how the dial feels
    private string PanelText()
    {
        if (_session.StoryWorld.Heist?.PanelOf(Me) is not { Mine: true } panel) return "";
        var next = Math.Min(panel.Done + 1, panel.Total);
        if (panel.Game != HeistGame.Dial)
            return "\n" + string.Format(T(panel.Game == HeistGame.Fuses ? "story.heist.ui.fuses" : "story.heist.ui.lock"), next, panel.Total);
        var off = Math.Abs(panel.Dial - HeistSystem.DialTarget(panel.Done));
        off = Math.Min(off, HeistSystem.DialSize - off);
        var feel = T(off == 0 ? "story.heist.ui.feel.click" : off <= 3 ? "story.heist.ui.feel.warm" : "story.heist.ui.feel.cold");
        var text = "\n" + string.Format(T("story.heist.ui.dial"), next, panel.Total, panel.Dial, feel);
        return panel.ShowCode ? text + "\n" + T("story.heist.ui.code") : text;
    }

    // what a mission counts: how far, how long still and what the damage costs
    private string Progress(StoryRun run)
    {
        var stage = run.Current;
        var parts = new List<string>(5);
        var stages = run.Step.Stages.Length;
        // the goal bar shows a dot per step, as long as they fit
        if (stages > Gde.Ui.HudText.MaxDots) parts.Add(string.Format(T("ui.goal.step"), run.Stage + 1, stages, new string('●', run.Stage + 1) + new string('○', Math.Max(0, stages - run.Stage - 1))));
        if (stage is { Kind: StageKind.Hold, Seconds: > 0 } && run.Held > 0)
        {
            var filled = Math.Clamp((int)(run.Held / stage.Seconds * 10), 0, 10);
            var rest = (int)Math.Ceiling(Math.Max(0, stage.Seconds - run.Held));
            parts.Add(string.Format(T("ui.goal.hold"), $"{new string('▮', filled)}{new string('▯', 10 - filled)} {rest / 60}:{rest % 60:00}"));
        }
        var total = stage.Kind switch { StageKind.Route => stage.Points.Length, StageKind.Signal => stage.Count, _ => 0 };
        if (total > 1) parts.Add(string.Format(T("ui.goal.count"), Math.Min(run.Count, total), total));
        if (stage.Kind != StageKind.Scene && run.SecondsLeft is { } left)
        {
            var seconds = (int)Math.Ceiling(Math.Max(0, left));
            parts.Add(string.Format(T("ui.goal.time"), $"{seconds / 60}:{seconds % 60:00}"));
        }
        if (run.Step.DamageFine > 0 && run.Damage >= 1) parts.Add(string.Format(T("ui.goal.damage"), (int)Math.Round(run.Damage * run.Step.DamageFine)));
        return string.Join("   ", parts);
    }

    private Story.WaitCircle? _waitCircle;
    private readonly Gde.Game.Audio.StageSting _stageSting = new();

    private WorldPos? FreightGoal()
    {
        if (_session.Freight.Run(Me) is not { } haul) return null;
        var (x, y) = _session.Freight.Target(haul);
        return new WorldPos(x, y);
    }

    private void WaitRing(Gde.Story.StageDef? stage)
    {
        if (stage is not { Kind: Gde.Story.StageKind.Hold, Seconds: > 0, At: { } spot } || (_director?.Filming ?? false) || _inRoom)
        {
            if (_waitCircle is not null) _waitCircle.Visible = false;
            return;
        }
        if (_waitCircle is null) AddChild(_waitCircle = new Story.WaitCircle());
        var run = _session.Story.MissionOf(Me) ?? _session.Story.ActivityOf(Me);
        _waitCircle.Show(Scene(spot.X, spot.Y, 0.08), spot.Radius, Math.Clamp((run?.Held ?? 0) / stage.Seconds, 0, 1));
        _waitCircle.Dress(stage.Label is { } says ? T(says) : "");
    }

    // a diamond where a mission starts, an arrow over where the running one wants you (worldmarker3d.js)
    private Node3D? _markerShape;
    private MeshInstance3D _markerTop = null!, _markerBottom = null!;

    private void Shape(WorldPos? at, bool start)
    {
        if (_markerShape is null) AddChild(_markerShape = MarkerDiamond(out _markerTop, out _markerBottom));
        _markerShape.Visible = at is not null && !(_director?.Filming ?? false) && !_inRoom;
        if (at is not { } target) return;
        _markerTop.Visible = start;
        var seconds = Time.GetTicksMsec() / 1000.0;
        _markerShape.Position = Scene(target.X, target.Y, GoalGround(target) + 3.4 + (_options.ReduceMotion ? 0 : 0.2 * Math.Sin(seconds * 2)));
        _markerShape.Rotation = new Vector3(0, (float)(seconds % Math.Tau), 0);
    }

    private const double BeaconGone = 3, BeaconFull = 10;

    // a goal may lie tiles away: its own height once that tile is in, the ground here until then
    private double GoalGround(WorldPos at)
    {
        if (_session.World.Terrain is not { } terrain) return 0;
        var (i, j) = Gde.Terrain.TerrainWorld.TileOf(at.X, at.Y);
        var asked = terrain.IsLoaded(i, j) ? at : Focus;
        return terrain.TerrainHeight(asked.X, asked.Y);
    }

    private static Node3D MarkerDiamond(out MeshInstance3D top, out MeshInstance3D bottom)
    {
        var yellow = new StandardMaterial3D { AlbedoColor = new Color("f9c80e"), ShadingMode = BaseMaterial3D.ShadingModeEnum.Unshaded };
        MeshInstance3D Cone(float upper, float lower) => new() { Mesh = new CylinderMesh { TopRadius = upper, BottomRadius = lower, Height = 0.8f, RadialSegments = 4, Material = yellow } };
        var diamond = new Node3D();
        diamond.AddChild(top = Cone(0, 0.5f));
        diamond.AddChild(bottom = Cone(0.5f, 0));
        top.Position = Vector3.Up * 0.4f;
        bottom.Position = Vector3.Down * 0.4f;
        return diamond;
    }

    private static MeshInstance3D BeaconPillar() => new()
    {
        Mesh = new CylinderMesh { TopRadius = 0.5f, BottomRadius = 0.5f, Height = 1, RadialSegments = 12 },
        MaterialOverride = new StandardMaterial3D { AlbedoColor = new Color(Ui.UiTheme.Yellow, 0.35f), Transparency = BaseMaterial3D.TransparencyEnum.Alpha, ShadingMode = BaseMaterial3D.ShadingModeEnum.Unshaded },
    };

    private void Beacon(WorldPos? at, bool start = false)
    {
        Shape(at, start);
        if (_beacon is null) AddChild(_beacon = BeaconPillar());
        // no goal marker in the picture of a film
        _beacon.Visible = at is not null && !(_director?.Filming ?? false);
        if (at is not { } target) return;
        var far = target.DistanceTo(Focus);
        // close by, the pillar would stand in front of what it marks: it fades away
        var seen = (float)Math.Clamp((far - BeaconGone) / (BeaconFull - BeaconGone), 0, 1);
        _beacon.Visible &= seen > 0;
        ((StandardMaterial3D)_beacon.MaterialOverride).AlbedoColor = new Color(Ui.UiTheme.Yellow, 0.35f * seen);
        var (width, height) = ((float)Gde.Ui.MarkerLook.Width(far), (float)Gde.Ui.MarkerLook.Height(far));
        _beacon.Scale = new Vector3(width, height, width);
        _beacon.Position = Scene(target.X, target.Y, height / 2);
    }

    // whoever is carried faces as the train, bus or balloon does; the figure itself is not turned then
    private double ArrowHeading() => !_driving && Carried && _session.Simulation.Find(Me) is { } rider ? rider.Heading
        : Gde.Game.Map.MapHeading.OfModel(_driving ? _heading : _walker.Rotation.Y);

    private void Sound(double delta)
    {
        var stars = !Guest && _session.Police.Status(Me).Stars > 0;
        if (_nav is not null)
        {
            _nav.Enabled = !_hud!.MenuOpen && !(_sheet?.Visible ?? false) && !_counter.IsOpen && _wheel is not { Open: true } && _ring is not { Open: true };
            AvoidClosures();
            _nav.Refresh(Me, _session.Simulation.Players, FocusX, FocusY, ArrowHeading(), _cameraYaw,
                _driving ? _speed : 0, _driving ? Gde.World.TravelMode.Car : Gde.World.TravelMode.Foot, stars, delta);
        }
        if (_audio is null) return;
        _audio.SetListener(new WorldPos(_originX + _camera.Position.X, _originY + _camera.Position.Z, _camera.Position.Y), _cameraYaw);
        _audio.SetMuffled(_hud?.MenuOpen ?? false);
        _audio.InVehicle = _driving || (_director?.Riding ?? false);
        var craft = _craft?.Craft;
        // no engine or horn under a film (cutstil.js)
        _audio.SetVehicle((_director?.Filming ?? false) ? null : DrivingSound());
        _audio.SetAircraft(craft?.Spec.Family is VehicleFamily.Plane or VehicleFamily.Helicopter
            ? new AircraftSound(craft.Spec.Family == VehicleFamily.Helicopter, Driving().Throttle > 0 ? 1 : 0.5, craft.Speed, !craft.OnGround)
            : null);
        SkySounds();
        CabinFrame();
        WiperSound();
        AdTaxiFrame(delta, !(_director?.Filming ?? false));
        if (_guide is { } guide) guide.Speed = _speed;
        var weather = _session.Weather.At(FocusX, FocusY);
        var indoors = !Guest && _session.Interiors.InsideOf(Me) != 0 || _interiors?.Indoors == true;
        // what is on nearby is heard: the fair has its own noise, the rest sounds as a crowd
        var on = Gde.Services.AgendaRules.SoundAt(_session.Services.Catalog, Focus, _session.Clock.Day, _session.Clock.Hour, out var gain);
        var fair = on?.Kind.Sound == "kermis";
        var around = Surroundings(delta) with
        {
            Hour = _session.Clock.Hour, Rain = weather.Rain, Indoors = indoors || _inRoom || Underground, ClosedCabin = _driving, Crowd = fair ? 0 : gain, Fair = fair ? gain : 0,
            Room = _interiors?.RoomKind, Busy = Bustle(),
        };
        // a film sounds like its own scene, and the player's car and feet are not in it
        var film = _director is { Filming: true } playing ? playing : null;
        var heard = film?.Ambience is { } ambience ? FilmSurroundings.Of(ambience, around) : around;
        // the rain follows where the ears are, under a film the camera of the shot
        _audio.SetEnvironment(heard with { Around = RainAround(delta, film) });
        // never dead silent under a film: a soft loop where the staging turns the music off
        _audio.Filming = film is not null;
        _audio.SilentFilm = film?.Music == "uit" ? film.Showing : null;
        _audio.FilmMusic = FilmSurroundings.MusicKeep(film?.Music == "uit" ? "laag" : film?.Music);
        if (film is not null)
        {
            _audio.SetVehicle(null);
            _audio.SetAircraft(null);
        }
        _sinceHeight += delta;
        var wanted = Guest ? _lan!.Guest!.TryGetStatus(out var status) ? status.Stars : 0 : _session.Police.Status(Me).Stars;
        NewsChase(wanted);
        TellRideAndFlight(wanted);
        RingCrossings(delta);
        var near = 0;
        if (Guest) near = _lan!.Guest!.CopyTraffic(_guestTraffic, Focus);
        else foreach (var car in _session.Traffic.Vehicles)
            if (near < _nearTraffic.Length && car.Kind != VehicleKind.Bike && Math.Abs(car.Position.X - FocusX) < 40 && Math.Abs(car.Position.Y - FocusY) < 40)
                _nearTraffic[near++] = new TrafficSound(car.Position, car.Speed, EngineKind.Petrol);
        _audio.SetTraffic((Guest ? _guestTraffic : _nearTraffic).AsSpan(0, film is null ? near : 0));
        _sirens.AsSpan(0, _sirenCount).CopyTo(_allSirens);
        var sirens = _sirenCount + (_servicesView?.CopySirens(_allSirens.AsSpan(_sirenCount)) ?? 0);
        _audio.SetSirens(_allSirens.AsSpan(0, sirens));

        var trains = 0;
        if (_session.Trains is { } system)
            foreach (var train in system.Trains)
                if (trains < _nearTrains.Length && train.Position.DistanceTo(Focus) < TrainHearing)
                    _nearTrains[trains++] = new TrainSound(train.Position, train.Speed);
        _audio.SetTrains(_nearTrains.AsSpan(0, trains));

        // no steps under a passenger: the train and the bus carry the feet along
        if (_driving || Carried || film is not null) _audio.RestFeet();
        if (_driving || film is not null) return;
        _audio.PhotoMode = _photo.Active;
        if (!Carried) _audio.SetFeet(Focus, StepSurface(indoors, weather.Rain), _stance.Crouching, FeetMode(), _stance.Rising);
        var people = 0;
        for (var i = 0; i < _walkerCount && people < _passersby.Length; i++)
        {
            var w = _walkers[i];
            if (Math.Abs(w.X - FocusX) < PasserbyReach && Math.Abs(w.Y - FocusY) < PasserbyReach)
                _passersby[people++] = new Passerby(w.Id.Value, new WorldPos(w.X, w.Y));
        }
        _audio.SetPassersby(_passersby.AsSpan(0, people));
    }

    // how many people are within earshot: a handful is nothing, thirty is a full street
    private double Bustle()
    {
        var near = 0;
        for (var i = 0; i < _walkerCount; i++)
            if (Math.Abs(_walkers[i].X - FocusX) < 30 && Math.Abs(_walkers[i].Y - FocusY) < 30) near++;
        return Math.Clamp((near - 4) / 30.0, 0, 1);
    }

    // the route planner goes around streets an event closed (#203)
    private void AvoidClosures()
    {
        var (catalog, day, hour) = (_session.Services.Catalog, _session.Clock.Day, _session.Clock.Hour);
        var key = 0L;
        for (var i = 0; i < catalog.Events.Count; i++)
            if (Gde.Services.AgendaRules.IsActive(catalog.Events[i], day, hour)) key |= 1L << (i % 64);
        _nav!.Avoid(key == 0 ? "" : key.ToString(), key == 0 ? null : (x, y) => Gde.Services.AgendaRules.RoutePenalty(catalog, new WorldPos(x, y), _session.Clock.Day, _session.Clock.Hour));
    }
}
