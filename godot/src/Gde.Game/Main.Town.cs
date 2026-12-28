using Gde.Core;
using Gde.Game.Map;
using Gde.Game.Town;
using Gde.Ui;
using Gde.Wardrobe;
using Gde.Game.Ui;
using Gde.Town;
using Gde.Transit;
using Godot;

namespace Gde.Game;

/// <summary>The city that reacts, Beppe's house and the news of the land on this screen.</summary>
public partial class Main
{
    private TownPages _townPages = null!;
    private BeppePages _beppePages = null!;
    private Node3D? _dressing;
    private string _dressed = "";
    private double _dressAgain;
    // the conductor of the train another player drives
    private bool _conductor;
    private readonly Node3D?[] _lorries = new Node3D?[ChainTrucks.MostSeen];

    private void SetupTown(Hud hud)
    {
        _townPages = new TownPages(_session, Translate, () => DistrictHere()) { Me = Me };
        _beppePages = new BeppePages(_session, Translate, () => _session.Wardrobe.HeroOf(Me).Id()) { Me = Me };
        hud.AddMenu("town.title", () => Open(_townPages));
        AddChild(_dressing = new Node3D());
        Array.Clear(_lorries);
        _dressed = "";
    }

    private string DistrictHere() => _session.StreekOf(FocusX, FocusY);

    private void TownEvent(IEvent happened)
    {
        switch (happened)
        {
            case Gde.Activities.ActivityStarted started when started.Player == Me:
                // the second layer of an activity (game/js/activiteitlaag.js)
                var layer = "activity.layer." + started.Activity;
                if (T(layer) != layer) _hud?.Say(layer);
                break;
            case TownNews news when news.Player == Me:
                _hud?.SayText(_townPages.Story(news.Text.Id, news.District, news.Value));
                break;
            case NeighborAnswered answered when answered.Player == Me:
                _hud?.Say(answered.Result.Id);
                break;
            case BeppeSoupEaten soup when soup.Player == Me:
                _hud?.Say("beppe.soup");
                break;
            case TrainAlighted off when off.Player == Me:
                _conductor = false;
                break;
            case TrainRole role when role.Player == Me:
                _conductor = role.Conductor;
                _hud?.Say(role.Conductor ? "transit.train.role_conductor" : "transit.train.role_passenger");
                break;
            case SignalHeld held when held.Player == Me:
                _hud?.Say("signal.red");
                break;
        }
    }

    private (string Prompt, Action Do)? TownAction(WorldPos at) =>
        _session.Beppe.Near(at) && _session.Beppe.Phase(Me) != BeppePhase.Closed
            ? (T("beppe.door"), () => Open(_beppePages)) : null;

    private void TownPins(List<MapPin> pins)
    {
        if (_session.Beppe.House is { } house && _session.Beppe.Phase(Me) != BeppePhase.Closed)
            pins.Add(new MapPin("woningen", house.X, house.Y, T("beppe.title"), PinTone.Own));
        // what another player owns is not for sale: say whose it is
        var players = _session.Simulation.Players;
        for (var i = 0; i < players.Count; i++)
        {
            var other = players[i];
            if (other.Id == Me || !other.Connected) continue;
            foreach (var parcel in _session.PlaceCatalog.Parcels)
                if (_session.Economy.Property.OwnsParcel(other.Id, parcel.Id))
                    pins.Add(new MapPin("percelen", parcel.X, parcel.Y, Fill("town.claim.pin", other.Name), PinTone.Taken));
            foreach (var shop in _session.Business.Premises.Owned(other.Id))
                if (_session.Holdings.Building(shop.Id) is { } b)
                    pins.Add(new MapPin("woningen", b.X, b.Y, Fill("town.claim.pin", other.Name), PinTone.Taken));
        }
    }

    private void DrawLorries()
    {
        var seen = 0;
        foreach (var def in Gde.Business.SupplyChain.All)
        {
            var chain = _session.Supply.Of(Me, def);
            var trucks = chain.Trucks;
            if (!trucks.Any(t => t > 0)) continue;
            var distances = _session.Supply.Distances(Me, chain);
            for (var link = 0; link + 1 < trucks.Length; link++)
            {
                if (trucks[link] == 0 || distances[link] <= 0) continue;
                var from = link == 0 ? _session.Supply.Source(Me, def.Raw).From : _session.Supply.BuildingAt(chain.Buildings[link]);
                if (from is not { } a || _session.Supply.BuildingAt(chain.Buildings[link + 1]) is not { } b) continue;
                var count = Math.Min(trucks[link], ChainTrucks.MostPerLink);
                for (var i = 0; i < count && seen < ChainTrucks.MostSeen; i++)
                {
                    if (ChainTrucks.At(distances[link], _session.Clock.DaySeconds, _session.Clock.Hour, i, count) is not var (along, back)) continue;
                    double x = a.X + (b.X - a.X) * along, y = a.Y + (b.Y - a.Y) * along;
                    var lorry = _lorries[seen];
                    var range = lorry is { Visible: true } ? ChainTrucks.DropRange : ChainTrucks.ShowRange;
                    if (Math.Abs(x - FocusX) > range || Math.Abs(y - FocusY) > range) continue;
                    lorry ??= _lorries[seen] = Lorry();
                    var turn = Math.Atan2(b.X - a.X, b.Y - a.Y) + (back ? Math.PI : 0);
                    lorry.Visible = true;
                    lorry.Position = Scene(x, y, _session.World.Terrain!.TerrainHeight(x, y));
                    lorry.Rotation = new Vector3(0, (float)turn, 0);
                    seen++;
                }
            }
        }
        for (var i = seen; i < _lorries.Length; i++)
            if (_lorries[i] is { } idle) idle.Visible = false;
    }

    // a cab and a box, nose towards +Z
    private Node3D Lorry()
    {
        var node = new Node3D();
        foreach (var (size, at, colour) in ((Vector3, Vector3, Color)[])[(new(2.4f, 2.2f, 4.6f), new(0, 1.9f, -0.9f), new Color(0.85f, 0.83f, 0.76f)),
            (new(2.3f, 2f, 1.7f), new(0, 1.5f, 2.4f), new Color(0.2f, 0.42f, 0.3f)), (new(2.5f, 0.8f, 6.4f), new(0, 0.55f, 0.2f), new Color(0.12f, 0.12f, 0.13f))])
            node.AddChild(new MeshInstance3D { Mesh = new BoxMesh { Size = size }, Position = at, MaterialOverride = new StandardMaterial3D { AlbedoColor = colour, Roughness = 0.8f } });
        AddChild(node);
        return node;
    }

    private Gde.Game.Places.ContainerTerminal? _terminal;
    private Gde.Game.Places.TowerLights? _towers;

    private void DrawTerminal()
    {
        if (_terminal is null) AddChild(_terminal = new Gde.Game.Places.ContainerTerminal());
        _terminal.Update(FocusX, FocusY, _originX, _originY, _session.World.Terrain!.TerrainHeight);
    }

    // the things the city added for this player: a simple shape and, when it says something, a board
    private void DrawTown(double delta)
    {
        if (_dressing is not null) DrawLorries();
        DrawTerminal();
        if (_towers is null) AddChild(_towers = new Gde.Game.Places.TowerLights());
        _towers.Update(_originX, _originY, _session.World.Terrain!.TerrainHeight);
        if (_dressing is null || (_dressAgain -= delta) > 0) return;
        _dressAgain = 1;
        // the street is one for everybody: what anybody in the session changed stands there
        var things = _session.Simulation.Players.Where(p => p.Connected).SelectMany(p => _session.CityState.Dressing(p.Id)).DistinctBy(c => c.Id).ToList();
        var signature = string.Join(' ', things.Select(c => c.Id)) + $" {_originX:0} {_originY:0}";
        if (signature == _dressed) return;
        _dressed = signature;
        foreach (var child in _dressing.GetChildren()) child.QueueFree();
        var wood = new StandardMaterial3D { AlbedoColor = new Color(0.54f, 0.42f, 0.23f), Roughness = 0.9f };
        var data = _session.TownData;
        var used = new Dictionary<string, int>();
        foreach (var change in things)
        {
            if (!data.Spots.TryGetValue(change.Spot!, out var spot)) continue;
            var at = Gde.Terrain.FuelStations.ToWorld(spot.Lat, spot.Lon);
            // several things at one spot stand beside each other
            var beside = used.GetValueOrDefault(change.Spot!);
            used[change.Spot!] = beside + 1;
            double x = at.X + beside * 2.4, y = at.Y;
            var thing = new Node3D { Position = Scene(x, y, _session.World.Terrain!.TerrainHeight(x, y)) };
            _dressing.AddChild(thing);
            var (size, height) = change.Prop switch
            {
                "bankje" => (new Vector3(1.6f, 0.45f, 0.5f), 0.22f),
                "bloembak" => (new Vector3(1.2f, 0.5f, 0.5f), 0.25f),
                "kraam" => (new Vector3(2.2f, 1.1f, 1f), 0.55f),
                "bord" or "poster" or "extra_bus" => (new Vector3(1.2f, 0.8f, 0.06f), 1.4f),
                "buurtfeest" => (new Vector3(2.6f, 0.75f, 1f), 0.38f),
                _ => (new Vector3(0.6f, 1.2f, 0.6f), 0.6f),
            };
            thing.AddChild(new MeshInstance3D { Mesh = new BoxMesh { Size = size }, Position = new Vector3(0, height, 0), MaterialOverride = wood });
            // a party is a long table under a line of little flags
            if (change.Prop == "buurtfeest")
                for (var i = 0; i < 9; i++)
                    thing.AddChild(new MeshInstance3D
                    {
                        Mesh = new BoxMesh { Size = new Vector3(0.24f, 0.3f, 0.03f) }, Position = new Vector3(-2f + i * 0.5f, 2.5f - 0.2f * Mathf.Sin(i / 8f * Mathf.Pi), 0),
                        MaterialOverride = new StandardMaterial3D { AlbedoColor = Color.FromHsv(i * 0.31f % 1, 0.75f, 0.9f) },
                    });
            if (change.Sign is { } sign)
                thing.AddChild(new Label3D { Text = T(sign), Position = new Vector3(0, height + size.Y / 2 + 0.3f, 0), Billboard = BaseMaterial3D.BillboardModeEnum.Enabled, FontSize = 30, PixelSize = 0.008f, OutlineSize = 14 });
        }
    }
}
