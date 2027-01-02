using Gde.Anim;
using Gde.Combat;
using Gde.Core;
using Gde.Economy;
using Gde.Game.Living;
using Gde.Interiors;
using Godot;
using Gde.Places;

namespace Gde.Game;

/// <summary>The housing board, life at home, the extra counters, the looks workshop and sitting down.</summary>
public partial class Main
{
    private const double CounterReach = 4;

    private readonly BenchIndex _benches = new();
    private HousingPages _housingPages = null!;
    private HomeExtraPages _homeExtraPages = null!;
    private TowerPages _towerPages = null!;
    private CounterPages _counterPages = null!;
    private LookPages _lookPages = null!;
    private bool _sitting;
    // where to stand up again, how one sits, and the seat this player asked for
    private (double X, double Y) _stoodAt;
    private (double Heading, double Height, SeatKind Kind)? _seat, _asked;

    private void SetupLiving()
    {
        _streamer.Benches = _benches;
        _housingPages = new HousingPages(_session, Translate) { Me = Me };
        _homeExtraPages = new HomeExtraPages(_session, Translate) { Me = Me };
        _counterPages = new CounterPages(_session)
        {
            Me = Me, Pets = () =>
            {
                _counter.Close();
                Open(_petPages);
            },
        };
        _lookPages = new LookPages(_session, Translate) { Me = Me, Workshop = Workshop, Route = (x, y) => Send(new Gde.Atlas.SetWaypoint(Me, x, y)) };
        // the barber and the clothes shop draw their own screen and send from there
        // (they are made after this, later in the same setup)
        Godot.Callable.From(() => { _barberPages.Send = _clothesPages.Send = Send; }).CallDeferred();
        _homePages!.Extras = () => Open(_homeExtraPages);
        _homePages.Board = () => Open(_housingPages);
        _room!.Layout = (player, own) =>
        {
            var palette = _session.HomeData.Start(_session.Profile.HomeOf(player)).Palette;
            var id = own is null ? _session.HomeLife.FlatPlanId(player, _session.Profile.HomeOf(player))
                : own.StartsWith(Gde.Game.Multiplayer.HomeRoomSystem.SafeRoom, StringComparison.Ordinal) ? "safehouse" : own;
            // another apartment of the tower: the plan of its kind, in one of the colours of the flats
            if (own is not null && Tower.Parse(own) is { } flat)
            {
                id = flat.Layout switch { TowerLayout.Studio => "dak", TowerLayout.TwoRoom => "galerij", TowerLayout.Corner => "hoek", _ => "toren" };
                var looks = _session.HomeData.Palettes.Keys.Order(StringComparer.Ordinal).ToArray();
                palette = looks[flat.Number % looks.Length];
            }
            return (id, _session.HomeData.Plans[id], _session.HomeData.Palettes[palette]);
        };
        _towerPages = new TowerPages(_session, Translate)
        {
            Me = Me,
            Go = (flat, own) =>
            {
                _sheet?.Close();
                // the flat of the start is the furnished home itself
                var start = Tower.NumberOfStart(_session.Profile.HomeOf(Me)) == flat.Number;
                _room!.OpenFlat(start ? null : flat.Key, own);
            },
            Ride = level =>
            {
                _sheet?.Close();
                _room!.Ride(level);
            },
        };
        _room.Number = player => Tower.NumberOfStart(_session.Profile.HomeOf(player));
        _room.Plate = number => number == Tower.NumberOfStart(_session.Profile.HomeOf(Me)) ? "Tammo & Tessa" : null;
        _room.LiftPanel = level =>
        {
            (_towerPages.Door, _towerPages.Level, _towerPages.Home) = (null, level, Tower.Find(Tower.NumberOfStart(_session.Profile.HomeOf(Me)))?.Floor ?? 0);
            Open(_towerPages);
        };
        _room.OtherDoor = flat =>
        {
            _towerPages.Door = flat;
            Open(_towerPages);
        };
        _room.Roof = OutOnRoof;
        _room.Street = OutOnPavement;
        _room.StartFloor = player => _session.HomeData.Start(_session.Profile.HomeOf(player)).Floor;
    }

    private const double StepsOut = 4.5;

    /// <summary>From the top of the stairs through the hatch house on to the roof.</summary>
    private void OutOnRoof()
    {
        var (x, y) = Gde.World.HomeFootprint.HatchDoor;
        // a few steps out on to the roof: right at the door the camera would be inside the hatch house
        y -= StepsOut;
        (_walkX, _walkY, _walkZ, _bodyStale) = (x, y, _session.World.Terrain!.HomeRoof, true);
        Send(new MoveCommand(Me, Focus with { Height = _walkZ }, -Math.PI / 2));
        _walker.Rotation = new Vector3(0, (float)Math.PI, 0);
        _heading = _cameraYaw = Math.PI;
    }

    /// <summary>Out of the front door of the tower, facing away from it.</summary>
    private void OutOnPavement()
    {
        var (x, y) = (HomeStart.DoorX, HomeStart.DoorY);
        var facing = Math.Atan2(HomeStart.LobbyNx, HomeStart.LobbyNy);
        (_walkX, _walkY, _walkZ, _bodyStale) = (x, y, _session.World.GroundHeight(x, y), true);
        Send(new MoveCommand(Me, Focus with { Height = _walkZ }, Math.PI / 2 - facing));
        _walker.Rotation = new Vector3(0, (float)facing, 0);
        _heading = _cameraYaw = facing;
    }

    /// <summary>On the roof at the door of the hatch house.</summary>
    private bool AtHatch(WorldPos at)
    {
        var (x, y) = Gde.World.HomeFootprint.HatchDoor;
        return Math.Abs(at.X - x) < 1.6 && Math.Abs(at.Y - y) < 1.6 && _walkZ > _session.World.Terrain!.HomeRoof - 1.5;
    }

    /// <summary>The door of a home the player rents or bought from the board.</summary>
    private Street.Home? OwnMarketHome(WorldPos at)
    {
        foreach (var (key, c) in _session.Housing.Of(Me))
            if (!key.StartsWith(HomeOffers.StartPrefix, StringComparison.Ordinal) && Tower.Parse(key) is null && (c.X - at.X) * (c.X - at.X) + (c.Y - at.Y) * (c.Y - at.Y) < 15 * 15)
                return new Street.Home(null, new TextKey("living.board.home"), null, c.X, c.Y);
        return null;
    }

    private void Sit(double x, double y, (double, double, SeatKind) seat)
    {
        _asked = seat;
        Send(new SitCommand(Me, x, y));
    }

    // the level here, and the nearest workshop of the highest level
    private (int Level, double X, double Y, double Metres)? Workshop()
    {
        var places = _session.PlaceCatalog;
        if (places.ShopAt(FocusX, FocusY, 8) is not { Sub: "tuning" or "fietsenmaker" } here) return null;
        (double X, double Y, double Metres) best = (0, 0, 0);
        for (var i = 0; i < places.Sites.Count; i++)
        {
            var site = places.Sites[i];
            if (site.Kind != SiteKind.Shop || site.Sub != here.Sub || Gde.Economy.GarageLevels.Of(site.X, site.Y) < Gde.Economy.GarageLevels.Most) continue;
            var far = Math.Sqrt((site.X - FocusX) * (site.X - FocusX) + (site.Y - FocusY) * (site.Y - FocusY));
            if (best.Metres == 0 || far < best.Metres) best = (site.X, site.Y, far);
        }
        return (Gde.Economy.GarageLevels.Of(here.X, here.Y), best.X, best.Y, best.Metres);
    }

    // what a shop sells besides goods, on the same shelf as the goods
    private void OpenGoods(string shop)
    {
        _counterPages.Shop = shop;
        _counter.Open(_counterPages.Build, _counterPages.Icon, _counterPages.Hear);
        _audio?.PlaySfx("shop_door_chime");
        MouseGrab.Release();
    }

    /// <summary>How high above the floor the figure is drawn, so that it sits on the seat and not through it.</summary>
    private double SeatLift() => _sitting && _seat is { } seat ? seat.Height - _people.SeatContact(Me.Value) : 0;

    private void StandUp()
    {
        _sitting = false;
        _seat = null;
        // unless something else moved the player meanwhile (hospital, a load)
        var (dx, dy) = (_walkX - _stoodAt.X, _walkY - _stoodAt.Y);
        if (dx * dx + dy * dy < 9) (_walkX, _walkY) = _stoodAt;
        _bodyStale = true;
        if (_interiors is not null) _interiors.Sitting = (double.PositiveInfinity, 0);
    }

    private string BenchBook(double x, double y)
    {
        var streek = _session.StreekOf(x, y);
        if (streek == "overig") streek = "stad";
        // the bench keeps its line: the choice follows the spot, not chance
        return $"bench.{streek}.{(uint)((int)x * 31 + (int)y) % 3}";
    }

    private void HandleLiving(IEvent happened)
    {
        switch (happened)
        {
            case SatDown s when s.Player == Me:
                _stoodAt = (_walkX, _walkY);
                (_sitting, _seat) = (true, _asked);
                if (_session.Simulation.Players.Count(p => p.Connected) == 1) _hud?.Say("living.sit.wait");
                (_walkX, _walkY, _walkSpeed) = (s.X, s.Y, 0);
                if (_seat is { } seat)
                {
                    _walker.Rotation = new Vector3(0, (float)seat.Heading, 0);
                    _heading = seat.Heading;
                    if (_interiors is not null) _interiors.Sitting = SitCamera.Of(seat.Kind);
                    // the guest book of an outdoor bench (game/js/bankjesboek.js)
                    if (seat.Kind == SeatKind.Bench && _interiors is not { Indoors: true }) _hud?.SayText(T(BenchBook(s.X, s.Y)));
                }
                break;
            case StoodUp s when s.Player == Me && _sitting: StandUp(); break;
            case HomeBonusGiven b when b.Player == Me: _hud?.SayText(string.Format(T("living.home.bonus"), b.Armor)); break;
            case EierbalEaten e when e.Player == Me: _hud?.SayText(string.Format(T("living.home.ate"), e.Health)); break;
            case DrinkServed d when d.Player == Me: _hud?.SayText(string.Format(T("living.eatery.served"), d.Cost, d.Heal)); break;
            case TractorHireEnded t when t.Player == Me: _hud?.Say("living.tractor.ended"); break;
            case Refused r when r.Player == Me && r.Why.Id.StartsWith("living.", StringComparison.Ordinal): _hud?.Say(r.Why.Id); break;
        }
    }
}
