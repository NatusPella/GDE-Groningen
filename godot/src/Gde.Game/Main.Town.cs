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

    private void SetupTown(Hud hud)
    {
        _townPages = new TownPages(_session, Translate, () => DistrictHere()) { Me = Me };
        _beppePages = new BeppePages(_session, Translate, () => _session.Wardrobe.HeroOf(Me).Id()) { Me = Me };
        hud.AddMenu("town.title", () => Open(_townPages));
        AddChild(_dressing = new Node3D());
        _dressed = "";
    }

    private string DistrictHere() => _session.StreekOf(FocusX, FocusY);

    private void TownEvent(IEvent happened)
    {
        switch (happened)
        {
            case LandNews news when news.Player == Me:
                _hud?.SayText(_townPages.Story(news.Text.Id, news.District, news.Value));
                break;
            case NeighborAnswered answered when answered.Player == Me:
                _hud?.Say(answered.Result.Id);
                break;
            case BeppeSoupEaten soup when soup.Player == Me:
                _hud?.Say("beppe.soup");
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

    // the things the city added for this player: a simple shape and, when it says something, a board
    private void DrawTown(double delta)
    {
        if (_dressing is null || (_dressAgain -= delta) > 0) return;
        _dressAgain = 1;
        var things = _session.CityState.Dressing(Me).ToList();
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
                "bloembakken" => (new Vector3(1.2f, 0.5f, 0.5f), 0.25f),
                "kraam" => (new Vector3(2.2f, 1.1f, 1f), 0.55f),
                "bord" or "poster" => (new Vector3(1.2f, 0.8f, 0.06f), 1.4f),
                _ => (new Vector3(0.6f, 1.2f, 0.6f), 0.6f),
            };
            thing.AddChild(new MeshInstance3D { Mesh = new BoxMesh { Size = size }, Position = new Vector3(0, height, 0), MaterialOverride = wood });
            if (change.Sign is { } sign)
                thing.AddChild(new Label3D { Text = T(sign), Position = new Vector3(0, height + size.Y / 2 + 0.3f, 0), Billboard = BaseMaterial3D.BillboardModeEnum.Enabled, FontSize = 30, PixelSize = 0.008f, OutlineSize = 14 });
        }
    }
}
