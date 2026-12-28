using Gde.Core;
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
        AddChild(_signals = new SignalLamps((x, y) => _session.World.Terrain!.TerrainHeight(x, y)));
        _streamer.Signals = _signals;
        AddChild(_homeMark = HomeMark());
    }

    private const float HomeMarkRange = 200;
    private const double HomeWordRange = 9;

    private Node3D _homeMark = null!;
    private Street.HomeRoomView? _room;

    // a ring with a name, so the own front door can be found
    private Node3D HomeMark()
    {
        var node = new Node3D { Visible = false };
        var colour = new StandardMaterial3D { AlbedoColor = new Color(0.55f, 0.9f, 0.3f), ShadingMode = BaseMaterial3D.ShadingModeEnum.Unshaded };
        node.AddChild(new MeshInstance3D { Mesh = new TorusMesh { InnerRadius = 1.1f, OuterRadius = 1.35f }, Position = new Vector3(0, 0.2f, 0), MaterialOverride = colour });
        node.AddChild(new Label3D
        {
            // a little towards the street: over the door itself half the word stands in the wall
            Text = T("street.home.marker"), Position = new Vector3((float)(HomeStart.WalkX - HomeStart.DoorX) * 0.4f, 2.5f, (float)(HomeStart.WalkY - HomeStart.DoorY) * 0.4f), Billboard = BaseMaterial3D.BillboardModeEnum.Enabled,
            FontSize = 33, PixelSize = 0.01f, OutlineSize = 18,
        });
        return node;
    }

    private void SetupHome()
    {
        AddChild(_room = new Street.HomeRoomView(_input, _session.Economy.Home, Translate) { Layer = 5, Visible = false });
        _homePages = new HomePages(_session.Economy.Property, _session.Economy.Wallet, _session.PlaceCatalog, () => Open(_closetPages), Translate)
        {
            Me = Me, Rented = _session.Profile.HomeOf,
            Inside = own =>
            {
                _sheet?.Close();
                _room.Show(Me, own);
            },
            Homes = _session.Economy.Home,
            DoorOf = _session.DoorOfHome,
            Near = id => _session.HomeData.Entrances.TryGetValue(id, out var e) ? (e.X, e.Y) : null,
        };
        SetupLiving();
        SetupCityLife();
    }

    private (string Prompt, Action Do)? HomeAction(WorldPos at)
    {
        if ((_homePages!.At(at.X, at.Y) ?? OwnMarketHome(at)) is not { } home) return null;
        return (string.Format(T("ui.shop.open"), T(home.Name)), () =>
        {
            _homePages.Current = home;
            Open(_homePages);
        });
    }

    private (string Prompt, Action Do)? TakeAction(WorldPos at) => _street.CarToTake(at) is { } car
        ? (T("street.take"), () =>
        {
            Send(new TakeTrafficCar(Me, car));
            _audio?.PlayCarDoor(at);
        })
        : null;

    private void HandleStreet(IEvent happened)
    {
        _street.Handle(happened);
        HandleLiving(happened);
        _cityLife?.Handle(happened);
        switch (happened)
        {
            case TrafficCarTaken taken when taken.Player == Me:
                _hud?.Say("street.victim." + (1 + (taken.Variant & 0x7fffffff) % 3));
                break;
            case TimeSkipped { Kind: SkipKind.Sleep }:
                _sheet?.Close();
                _hud?.Say("street.home.awake");
                break;
        }
    }

    private void DrawStreet()
    {
        _homeMark.Visible = Math.Abs(HomeStart.DoorX - FocusX) < HomeMarkRange && Math.Abs(HomeStart.DoorY - FocusY) < HomeMarkRange;
        // close by, the word would fill the screen or be cut off above it; the prompt at the door says it then
        _homeMark.GetChild<Label3D>(1).Visible = Math.Abs(HomeStart.DoorX - FocusX) + Math.Abs(HomeStart.DoorY - FocusY) > HomeWordRange;
        if (_homeMark.Visible)
            _homeMark.Position = Scene(HomeStart.DoorX, HomeStart.DoorY, _session.World.Terrain!.TerrainHeight(HomeStart.DoorX, HomeStart.DoorY));
        _signals.UpdateFrame(_session.Traffic.Network, _street.Time() * Simulation.TickSeconds, _originX, _originY, FocusX, FocusY);
    }
}
