using Gde.Core;
using Gde.Environment;
using Gde.Game.Street;
using Gde.Traffic;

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
    }

    private Street.HomeRoomView? _room;

    private void SetupHome()
    {
        AddChild(_room = new Street.HomeRoomView(_input, _session.Economy.Home, Translate) { Layer = 5, Visible = false });
        _homePages = new HomePages(_session.Economy.Property, _session.Economy.Wallet, _session.PlaceCatalog, () => Open(_closetPages), Translate)
        {
            Me = Me, Rented = _session.Profile.HomeOf,
            Inside = () =>
            {
                _sheet?.Close();
                _room.Show(Me);
            },
        };
    }

    private (string Prompt, Action Do)? HomeAction(WorldPos at)
    {
        if (_homePages!.At(at.X, at.Y) is not { } home) return null;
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
        _street.UpdateFrame(_originX, _originY, FocusX, FocusY);
        _signals.UpdateFrame(_session.Traffic.Network, _session.Simulation.TickCount * Simulation.TickSeconds, _originX, _originY, FocusX, FocusY);
    }
}
