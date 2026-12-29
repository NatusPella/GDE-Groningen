using Gde.Core;
using Gde.Game.Extras;
using Gde.Game.Characters;
using Gde.Pedestrians;
using Gde.Transit;
using Gde.Vehicles;

namespace Gde.Game;

/// <summary>The wiring of the small things in the world.</summary>
public partial class Main
{
    private WorldExtras? _extras;
    private FlatSound? _flatSound;
    private WorldPos _cheerAt;
    private double _cheerLeft;
    private bool _cheer;
    private double _cheerShare;

    private readonly List<(int Index, string Station, WorldPos At)> _travellers = [];

    // the travellers of a ticket round stand on the platform of the station you are at
    private void Travellers()
    {
        _travellers.Clear();
        if (_session is not { PlatformRounds: { } tickets, Trains: { } trains }) return;
        foreach (var station in trains.Plan.Stations)
        {
            if (!station.InWorld || Math.Abs(station.Position.X - FocusX) > 60 || Math.Abs(station.Position.Y - FocusY) > 60) continue;
            for (var i = 0; i < PlatformRoundSystem.Goal; i++)
            {
                if (!tickets.Open(Me, station.Name, i)) continue;
                var (x, y) = PlatformRoundSystem.Spot(station.Name, i, station.Position.X, station.Position.Y);
                _travellers.Add((i, station.Name, Grounded(new WorldPos(x, y))));
            }
        }
        foreach (var (i, station, at) in _travellers)
        {
            var seed = 710_000 + i + station.Length * 10;
            _people.Set(seed, at, i * 1.3, 0, seed);
        }
    }

    // on leased fields the tenant is at work, on the fields of the hired hands they drive their machines (the nearest few)
    private void Farmhands()
    {
        var property = _session.Economy.Property;
        var staff = _session.Economy.Staff;
        var workers = staff.Of(Me);
        int shown = 0, hired = 0;
        if (Gde.Ui.FarmhandRules.Works(_session.Clock.Hour))
            foreach (var parcel in _session.PlaceCatalog.Parcels)
            {
                if (shown >= Gde.Ui.FarmhandRules.Max) break;
                if (Math.Abs(parcel.X - FocusX) > Gde.Ui.FarmhandRules.Near || Math.Abs(parcel.Y - FocusY) > Gde.Ui.FarmhandRules.Near) continue;
                if (!property.OwnsParcel(Me, parcel.Id)) continue;
                if (property.Field(Me, parcel.Id) is null)
                {
                    var (x, y, heading) = Gde.Ui.FarmhandRules.At(parcel.X, parcel.Y, parcel.Ha, _elapsed);
                    var id = 720_000 + shown++;
                    _people.Set(id, Grounded(new WorldPos(x, y)), heading, Gde.Ui.FarmhandRules.Pace, id);
                }
                else if (staff.Worked(Me, parcel.Id) is { } harvest && hired < workers.Count)
                {
                    var (x, y, heading) = Gde.Ui.FarmhandRules.At(parcel.X, parcel.Y, parcel.Ha, _elapsed, Gde.Ui.FarmhandRules.DrivePace);
                    var machine = Machine(hired, harvest ? "maaidorser" : workers[hired].Skill >= 2 ? "trekker-groot" : "trekker-klein", harvest);
                    var at = Grounded(new WorldPos(x, y));
                    machine.Position = Scene(at.X, at.Y, at.Height);
                    machine.Rotation = new Godot.Vector3(0, (float)(Math.PI / 2 - heading), 0);
                    machine.Visible = true;
                    hired++;
                    shown++;
                }
            }
        for (var i = hired; i < _machines.Count; i++) _machines[i].Node.Visible = false;
    }

    private readonly List<(string Kind, Godot.Node3D Node)> _machines = [];

    // the machine of the i-th hand in view, built again only when it changes; a tractor pulls an implement
    private Godot.Node3D Machine(int index, string vehicle, bool harvest)
    {
        if (index < _machines.Count && _machines[index].Kind == vehicle) return _machines[index].Node;
        var node = HallModel(vehicle, 0);
        if (!harvest)
        {
            void Part(float w, float h, float d, float y, float z, string colour) => node.AddChild(new Godot.MeshInstance3D
            {
                Mesh = new Godot.BoxMesh { Size = new Godot.Vector3(w, h, d) }, Position = new Godot.Vector3(0, y, z),
                MaterialOverride = new Godot.StandardMaterial3D { AlbedoColor = new Godot.Color(colour) },
            });
            Part(0.12f, 0.12f, 1.2f, 0.55f, -2.6f, "3b4252");
            Part(2.6f, 0.18f, 0.5f, 0.55f, -3.3f, "b8402f");
            for (var x = -2; x <= 2; x++)
                node.AddChild(new Godot.MeshInstance3D
                {
                    Mesh = new Godot.BoxMesh { Size = new Godot.Vector3(0.08f, 0.5f, 0.3f) }, Position = new Godot.Vector3(x * 0.55f, 0.25f, -3.4f),
                    MaterialOverride = new Godot.StandardMaterial3D { AlbedoColor = new Godot.Color("55585c") },
                });
        }
        AddChild(node);
        if (index < _machines.Count)
        {
            _machines[index].Node.QueueFree();
            _machines[index] = (vehicle, node);
        }
        else _machines.Add((vehicle, node));
        return node;
    }

    private (string, Action)? TicketAction(WorldPos at)
    {
        foreach (var t in _travellers)
            if (at.DistanceTo(t.At) < PlatformRoundSystem.Reach)
                return (T("transit.platform.check"), () => Send(new CheckPlatformTicket(Me, t.Station, t.Index)));
        return null;
    }

    private int _leg;

    // the deadline of a haul in the goal bar, and a word at the end of every leg of a long one
    private string HaulStrip()
    {
        if (_session.Freight?.Run(Me) is not { } run)
        {
            _leg = 0;
            return "";
        }
        var (state, minutes) = Gde.Ui.FreightTrip.Urgency(run.Offer.Deadline, run.Elapsed);
        var text = "\n" + string.Format(T($"trucking.time.{state.ToString().ToLowerInvariant()}"), minutes);
        var (now, of) = Gde.Ui.FreightTrip.Leg(run.Offer.Deadline - run.Offer.LoadSeconds - run.Offer.UnloadSeconds, run.Elapsed);
        if (of > 1) text += " · " + string.Format(T("trucking.leg"), now, of);
        if (_leg > 0 && now > _leg) _hud?.SayText(string.Format(T("trucking.leg.done"), now - 1, of));
        _leg = now;
        return text;
    }

    // who only stands there looks around, checks the time, drinks or reads
    private PedestrianView Idle(PedestrianView w)
    {
        if (w.Speed > 0.1 || w.Pose is not (Pose.None or Pose.Wait) || w.Mood is not (Mood.Walk or Mood.Stand)) return w;
        return Gde.Ui.IdleGestures.Of((int)w.Id.Value, _session.Simulation.TickCount * Simulation.TickSeconds) switch
        {
            Gde.Ui.IdleGesture.Look => w with { Pose = Pose.LookAround },
            Gde.Ui.IdleGesture.Watch => w with { Pose = Pose.Phone },
            Gde.Ui.IdleGesture.Coffee => w with { Pose = Pose.Drink },
            Gde.Ui.IdleGesture.Read => w with { Pose = Pose.Read },
            _ => w,
        };
    }

    // the rod, line and float of who is fishing, in the world
    private void FishingGear()
    {
        if (_activities is not { Fishing: true } || _driving) return;
        var (sin, cos) = Math.SinCos(Math.PI / 2 - _heading);
        double x = FocusX, y = FocusY;
        var water = _session.World.Terrain!.TerrainHeight(x + cos * 5, y + sin * 5);
        // held out to one side, so the camera behind the player sees it and it is not end-on
        _extras!.Rod(x + cos * 0.2 - sin * 0.35, y + sin * 0.2 + cos * 0.35, FocusZ + 1.0, x + cos * 1.7 - sin * 1.3, y + sin * 1.7 + cos * 1.3, FocusZ + 2.0,
            x + cos * 4.6 - sin * 2.2, y + sin * 4.6 + cos * 2.2, water + 0.06);
    }

    private Gde.Ui.DiveState _dive = Gde.Ui.DiveState.Start;

    // swimming in deep water: sneak sinks, jump rises
    private void Dive(double delta)
    {
        var terrain = _session.World.Terrain!;
        var swimming = !_driving && terrain.IsDeepWater(_walkX, _walkY) && _walkZ <= terrain.WaterLevel(_walkX, _walkY) + 0.3;
        if (!swimming)
        {
            _dive = Gde.Ui.DiveState.Start;
            return;
        }
        var deep = terrain.WaterLevel(_walkX, _walkY) - terrain.TerrainHeight(_walkX, _walkY);
        var before = _dive.Depth;
        _dive = Gde.Ui.DiveRules.Step(_dive, Held("foot_sneak"), Held("foot_jump"), Math.Max(2.4, deep) - 0.4, delta);
        if (_dive.Depth > 0.35) _hud?.SayText(string.Format(T("ui.dive.air"), Math.Round(_dive.Air * 100)));
        else if (before > 0.35) _hud?.SayText("");
    }

    private void CrowdReacts(double delta)
    {
        if (_activities?.Applause is { At: { } at, Medal: var medal })
        {
            (_cheerLeft, _cheer, _cheerShare) = Gde.Ui.FairCrowd.Reaction(medal);
            _cheerAt = at;
            _activities.Applause = null;
        }
        _cheerLeft -= delta;
    }

    private PedestrianView Cheering(PedestrianView w) =>
        _cheerLeft > 0 && Math.Abs(w.X - _cheerAt.X) < 25 && Math.Abs(w.Y - _cheerAt.Y) < 25 && w.Pose != Pose.Down
        && Gde.Ui.FairCrowd.Joins((int)w.Id.Value, _cheerShare) ? w with { Pose = _cheer ? Pose.Clap : Pose.Wave, Speed = 0 } : w;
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
        FishingGear();
        if (_activities?.Landed is { } fish && Godot.Time.GetTicksMsec() < fish.Until && !_driving)
        {
            var (sin, cos) = Math.SinCos(Math.PI / 2 - _heading);
            _extras.Fish(FocusX + cos * 0.8, FocusY + sin * 0.8, FocusZ + 1.35, fish.Species, fish.Kg);
        }
        for (var i = 0; i < _walkerCount; i++)
        {
            var w = _walkers[i];
            // one in eleven walks with headphones on
            if (w.LookSeed % 11 == 0 && w.Age == AgeGroup.Adult && w.Pose != Pose.Down && Math.Abs(w.X - FocusX) + Math.Abs(w.Y - FocusY) < 30)
                _extras.Headphones(Grounded(new WorldPos(w.X, w.Y)), w.Heading);
        }
        _extras.End();
        CrowdReacts(delta);
        Dive(delta);
        _interiors?.Grow(step => _session.Story.IsDone(Me, step), _originX, _originY);
        // indoors, several floors above the street
        if (_flatSound is null) AddChild(_flatSound = new FlatSound());
        _flatSound.Update(_inRoom && !_driving && FocusZ - _session.World.Terrain!.TerrainHeight(FocusX, FocusY) > 8, delta);
    }
}
