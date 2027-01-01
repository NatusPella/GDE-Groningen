using Gde.Game.Ui;
using Gde.Core;
using Gde.Economy;
using Gde.Environment;
using Gde.Game.Street;
using Gde.Traffic;
using Godot;

namespace Gde.Game;

/// <summary>The street and the home: what E does there, and what is drawn besides the vehicles.</summary>
public partial class Main
{
    private StreetView _street = null!;
    private SignalLamps _signals = null!;
    private HomePages? _homePages;

    private void SetupStreet()
    {
        AddChild(_street = new StreetView(_session));
        AddChild(_signals = new SignalLamps((x, y) => _session.World.Terrain!.TerrainHeight(x, y), (x, y) => _session.World.Terrain!.OnCarriageway(x, y), TilesIn, Path.Combine(_session.GameDirectory, "data", "mapillary_meubilair.json.gz")));
        _streamer.Signals = _signals;
        AddChild(_homeMark = HomeMark());
        AddChild(new Living.RoofDeck(() => (_originX, _originY), () => _session.World.Terrain!.HomeRoof, () => (FocusX, FocusY)));
    }

    private const float HomeMarkRange = 200;
    private const double HomeWordRange = 9;

    private Node3D _homeMark = null!;
    private Street.HomeRoomView? _room;

    // a ring with a name, so the own front door can be found
    private Node3D HomeMark()
    {
        var node = new Node3D { Visible = false };
        var colour = new StandardMaterial3D { AlbedoColor = Map.MapStyle.Green, ShadingMode = BaseMaterial3D.ShadingModeEnum.Unshaded };
        node.AddChild(new MeshInstance3D { Mesh = new TorusMesh { InnerRadius = 1.1f, OuterRadius = 1.35f }, Position = new Vector3(0, 0.2f, 0), MaterialOverride = colour });
        node.AddChild(new WorldSign
        {
            // a little towards the street: over the door itself half the word stands in the wall
            Text = T("street.home.marker"), Position = new Vector3((float)(HomeStart.WalkX - HomeStart.DoorX) * 0.4f, 2.5f, (float)(HomeStart.WalkY - HomeStart.DoorY) * 0.4f), Billboard = BaseMaterial3D.BillboardModeEnum.Enabled,
            FontSize = 33, PixelSize = 0.01f, OutlineSize = 18,
        });
        return node;
    }

    private void SetupHome()
    {
        // under the HUD and the screens of the game, over the world
        AddChild(_room = new Street.HomeRoomView(_input, _session.Economy.Home, Translate)
        {
            Layer = 0, Visible = false,
            Who = _ => (OwnStyle(), _session.Story.IsTessa(Me)), Hour = () => _session.Clock.Hour, Command = Send,
            Backdrop = FlatSurroundings, Others = OthersInRoom,
            Say = key => _hud?.Say(key), Closet = () => Open(_closetPages),
            Growth = player => HomeGrowth.Of(step => Reached(player, step)), Sfx = key => _audio?.PlaySfx(key),
            Desk = () =>
            {
                _homePages!.Current = HomePages.Flat;
                Open(_homePages);
            },
            Covered = () => (_sheet?.Visible ?? false) || _counter.IsOpen || (_hud?.MenuOpen ?? false),
            Line = (scene, up) =>
            {
                var line = scene.Lines[up];
                var said = Gde.Story.DialogueForm.Shown(line, T(line.Text));
                return ($"{T(line.Speaker)}: {said}", () =>
                {
                    if (line.Clip is { } clip) _audio?.Speak(clip.StartsWith("audio/", StringComparison.Ordinal) ? clip["audio/".Length..] : clip, Audio.SpeechClass.Story);
                    else _audio?.SpeakLine(new(line.Speaker), new(line.Text), Audio.SpeechClass.Story);
                });
            },
            Hush = () => _audio?.StopSpeech(), SkipText = () => T("cutscenes.skip"),
            Watched = scene => Send(new Gde.Story.SceneFinished(Me, scene)),
        });
        _room.Shown += ShowRoom;
        _room.Welcome = (me, owner) => Online && _session.HomeRooms.MayEnter(me, owner.Value);
        _homePages = new HomePages(_session.Economy.Property, _session.Economy.Wallet, _session.PlaceCatalog, () => Open(_closetPages), Translate)
        {
            Me = Me, Rented = _session.Profile.HomeOf,
            Cars = id => [.. _session.Economy.Catalog.Vehicles.Values.Where(def => _session.Economy.Garage.Find(id, def.Id) is not null && _session.Simulation.Find(id) is not null)
                .Select(def => (def.Id, def.Name, _session.Economy.Garage.DeliveryFee(_session.Simulation.Find(id)!, def.Id), _session.Economy.Garage.Find(id, def.Id)!.Lost))],
            Inside = own =>
            {
                _sheet?.Close();
                _room.Show(Me, own: own);
            },
            Homes = _session.Economy.Home,
            DoorOf = _session.DoorOfHome,
            Near = id => _session.HomeData.Entrances.TryGetValue(id, out var e) ? (e.X, e.Y) : null,
        };
        SetupLiving();
        SetupCityLife();
        SetupTaxiRanks();
    }

    private readonly List<Gde.Net.PlayerView> _inRoomPlayers = [];
    private readonly List<Street.RoomGuest> _roomGuests = [];

    // the other players who stand in the same home as this one
    private IReadOnlyList<Street.RoomGuest> OthersInRoom(string room)
    {
        _roomGuests.Clear();
        if (_lan is not { Online: true }) return _roomGuests;
        _lan.CopyPlayers(_inRoomPlayers);
        foreach (var p in _inRoomPlayers)
        {
            if (p.Id == Me || !p.Connected || !_lan.TryGetHome(p.Id, out var at)) continue;
            // on the stairs of the tower the room name ends in the height of the feet
            var height = 0.0;
            if (room.EndsWith('@'))
            {
                if (!at.Room.StartsWith(room, StringComparison.Ordinal)
                    || !double.TryParse(at.Room.AsSpan(room.Length), System.Globalization.CultureInfo.InvariantCulture, out height)) continue;
            }
            else if (at.Room != room) continue;
            var name = _lan.NameOf(p.Id);
            _roomGuests.Add(new Street.RoomGuest(p.Id, name.Length > 0 ? name : T("multiplayer.anonymous"),
                Gde.Game.Multiplayer.PlayerShapes.Colour(_session.Colours, p.Id), _session.Story.IsTessa(p.Id), Characters.PersonStyle.Of(_session.Wardrobe, p.Id),
                at.X, at.Z, at.Heading, at.Speed, height));
        }
        return _roomGuests;
    }

    private Street.FlatBackdrop? _backdrop;

    // built on the first visit and kept: the city does not move
    private Node3D FlatSurroundings()
    {
        if (_backdrop is null)
        {
            var buildings = _session.InteriorSurroundings.Buildings;
            buildings.Near(Street.FlatBackdrop.CentreX, Street.FlatBackdrop.CentreY, []);
            var terrain = _session.World.Terrain!;
            _backdrop = Street.FlatBackdrop.Build(buildings.All.Select(b => (b.Ring, b.Height)), _session.CoreRoads, terrain.IsWater);
        }
        return _backdrop.Node();
    }

    // the screens of the street make room for the room, as for a film
    private readonly Gde.Cutscenes.FilmCurtain _roomCurtain = new();
    private bool _inRoom;

    private void ShowRoom(bool inside)
    {
        _inRoom = inside;
        // the world goes on but nobody sees it
        GetViewport().Disable3D = inside;
        if (inside) _roomCurtain.Close(this, _hud, _sheets.GetParent(), _room);
        else _roomCurtain.Open();
    }

    private readonly Dictionary<string, WorldPos> _visitDoors = [];

    // the front door of a home of the story, once the story has come that far (game/js/homeplanlive.js)
    private (string Prompt, Action Do, WorldPos Door)? VisitAction(WorldPos at)
    {
        foreach (var plan in Street.HomeRoomView.Visits.Values)
        {
            if (Math.Abs(plan.X - at.X) > 150 || Math.Abs(plan.Y - at.Y) > 150 || !Reached(plan.From) || LivesThere(plan.Id)) continue;
            var door = VisitDoor(plan);
            if (door.DistanceTo(at) > 3) continue;
            return (T("street.visit.enter." + plan.Id), () =>
            {
                if (_session.Police.Status(Me).Stars > 0) _hud?.Say("street.flat.wanted");
                else _room!.Visit(Me, plan.Id);
            }, door);
        }
        return null;
    }

    // the farm and the museum, once the player's own, have their front door with the other homes
    private bool LivesThere(string plan)
    {
        foreach (var id in (ReadOnlySpan<string>)[Gde.Economy.HomeSystem.Farm, Gde.Economy.HomeSystem.Museum])
            if (Gde.Economy.HomeVisits.Of(id) == plan) return _session.Economy.Home.IsOpen(Me, id);
        return false;
    }

    private bool Reached(string step) => _session.Story.IsDone(Me, step)
        || _session.Story.CurrentStep(Me) is { } current && _session.StoryContent.IndexOf(current.Id) >= _session.StoryContent.IndexOf(step);

    // the door itself, or the first spot beside it where you can stand
    private WorldPos VisitDoor(Gde.Economy.VisitPlan plan)
    {
        if (_visitDoors.TryGetValue(plan.Id, out var known)) return known;
        var terrain = _session.World.Terrain!;
        for (var r = 0; r <= 120; r += 3)
            for (var a = 0; a < (r == 0 ? 1 : 16); a++)
            {
                var (x, y) = (plan.X + Math.Cos(a * Math.PI / 8) * r, plan.Y + Math.Sin(a * Math.PI / 8) * r);
                if (terrain.IsWater(x, y) || !terrain.CanStand(x, y, _session.World.GroundHeight(x, y))) continue;
                return _visitDoors[plan.Id] = new WorldPos(x, y);
            }
        return new WorldPos(plan.X, plan.Y);
    }

    private void HandleStreet(IEvent happened)
    {
        _street.Handle(happened);
        FinishCamOn(happened);
        CarbidIntroOn(happened);
        HandleLiving(happened);
        _cityLife?.Handle(happened);
        // whoever takes an occupied car pulls its driver out before getting in
        if (happened is TrafficCarTaken { Bike: false } jacked) Boarders.Watch.Takes(jacked.Player.Value, Time.GetTicksMsec() / 1000.0);
        switch (happened)
        {
            case TrafficCarTaken taken when taken.Player == Me:
                _hud?.Say(taken.Bike ? "street.victim.bike." + (1 + (taken.Variant & 1)) : "street.victim." + (1 + (taken.Variant & 0x7fffffff) % 3));
                break;
            case Gde.Story.StepCompleted done when done.Player == Me:
                _day.Mission();
                break;
            case Gde.Progress.AchievementEarned earned when earned.Player == Me:
                _day.Achievement();
                break;
            case EierbalEaten eaten when eaten.Player == Me:
                _room?.Ate();
                break;
            case TimeSkipped { Kind: SkipKind.Sleep }:
                _sheet?.Close();
                _room?.Slept();
                if (_day.Close(_session.Economy.Wallet.Balance(Me), Travelled()) is { } day)
                    _hud?.SayText(string.Format(T("street.home.day"), day.Money, day.Missions, day.Achievements, Math.Round(day.Km, 1)));
                else _hud?.Say("street.home.awake");
                break;
        }
    }

    private readonly Gde.Ui.DayTotals _day = new();
    private bool _dayBegun;

    private double Travelled() => _session.Progress.Stat(Me, "driven") + _session.Progress.Stat(Me, "walked") + _session.Progress.Stat(Me, "sailed");

    private void DrawStreet()
    {
        if (!_dayBegun)
        {
            _dayBegun = true;
            _day.Begin(_session.Economy.Wallet.Balance(Me), Travelled());
        }
        _homeMark.Visible = Math.Abs(HomeStart.DoorX - FocusX) < HomeMarkRange && Math.Abs(HomeStart.DoorY - FocusY) < HomeMarkRange;
        // close by, the word would fill the screen or be cut off above it; the prompt at the door says it then
        _homeMark.GetChild<Label3D>(1).Visible = Math.Abs(HomeStart.DoorX - FocusX) + Math.Abs(HomeStart.DoorY - FocusY) > HomeWordRange;
        if (_homeMark.Visible)
            _homeMark.Position = Scene(HomeStart.DoorX, HomeStart.DoorY, _session.World.Terrain!.TerrainHeight(HomeStart.DoorX, HomeStart.DoorY));
        _signals.UpdateFrame(_session.Traffic.Network, _street.Time() * Simulation.TickSeconds, _originX, _originY, FocusX, FocusY);
    }

    // this step of the story or a later one is behind the player (skipped ones count as done)
    private bool Reached(PlayerId player, string step)
    {
        var steps = _session.StoryContent.Steps;
        for (var i = _session.StoryContent.IndexOf(step); i >= 0 && i < steps.Length; i++)
            if (_session.Story.IsDone(player, steps[i].Id) && !steps[i].Side) return true;
        return _session.Story.IsDone(player, step);
    }

    // takes in what has been read: the screen of a guest runs no tick that would
    private bool TilesIn(double x, double y)
    {
        var terrain = _session.World.Terrain!;
        terrain.TakeRequested();
        return terrain.Ready(x, y);
    }
}
