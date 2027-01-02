using Gde.Traffic;
using Gde.Game.Street;
using Gde.Game.Living;
using Gde.Countryside;
using Gde.Combat;
using Gde.Atlas;
using Gde.Activities;
using Gde.Core;
using Gde.Economy;
using Gde.Game.Controls;
using Gde.Game.Interaction;
using Gde.Game.Ui;
using Gde.Interiors;
using Gde.Pedestrians;
using Gde.Places;
using Gde.Story;
using Gde.Transit;
using Gde.Ui;
using Gde.Vehicles;
using Godot;

namespace Gde.Game;

/// <summary>
/// Everything a player can do at a thing, a person or a vehicle: collected on one board, one in focus, shown on the thing
/// itself. It is all local: what is chosen goes to the simulation as the same command the key always sent, so in multiplayer
/// every player has their own focus and their own prompts and the host decides nothing extra.
/// </summary>
public partial class Main
{
    private const double GreetReach = 3.5, MarkerReach = 16, BoardEvery = 0.1;
    private const int MostMarkers = 6;

    private readonly InteractionBoard _board = new();
    private readonly FocusPicker _picker = new(), _keyPicker = new();
    private readonly HoldToChoose _holdWheel = new();
    private readonly List<(double X, double Y, double Z)> _dotSpots = [];
    private readonly List<Vector2> _dots = [];
    private readonly Gde.Vehicles.Obstacle[] _sightWalls = new Gde.Vehicles.Obstacle[256];
    private PromptView? _prompts;
    private Thing? _focus;
    private double _boardAgain;
    private RingWheel? _choiceWheel;
    private string _heldKey = "";
    private List<Choice> _heldChoices = [];
    private Choice? _heldTap;

    private void SetupInteraction()
    {
        _holdWheel.Cancel();
        _picker.Forget();
        _focus = null;
        if (_prompts is not null) return;
        AddChild(_prompts = new PromptView());
        var layer = new CanvasLayer { Layer = 6 };
        AddChild(layer);
        layer.AddChild(_choiceWheel = new RingWheel());
    }

    /// <summary>Every frame, after the HUD: the board a few times a second, the card and the dots with the picture.</summary>
    private void UpdateInteraction(double delta)
    {
        if (_prompts is null || _hud is null) return;
        PromptStyle.InWorld = _options.WorldPrompts;
        var open = _ready && _loading is null && !(_director?.Filming ?? false) && !(_lan?.InLobby ?? false) && !_hud.MenuOpen
            && !(_sheet?.Visible ?? false) && !_counter.IsOpen && !(_nav?.Capturing ?? false) && !_photo.Active && _ring is not { Open: true } && !_inRoom && _room is not { Open: true };
        if (!open)
        {
            _holdWheel.Cancel();
            _choiceWheel!.Cancel();
        }
        else HoldStep(delta);
        if ((_boardAgain -= delta) <= 0)
        {
            _boardAgain = BoardEvery;
            if (open) BuildBoard();
            else _board.Clear();
            _focus = Pick(_picker, _board.Things);
        }
        _prompts.Visible = open && _wheel is not { Open: true } && _ring is not { Open: true } && _choiceWheel is not { Open: true }
            // under a finger the card is large: not over the board of a game that holds the player
            && !(_input.Touching && (_activities?.CapturesMovement ?? false));
        Narrate();
        if (!_prompts.Visible || _camera is null)
        {
            _prompts.Show(null, null, KeyOf, false, "", 0);
            return;
        }
        var card = _options.WorldPrompts ? _focus : null;
        _prompts.Finger = _input.Touching;
        Vector2? anchor = card is null ? null : OnScreen(card.X, card.Y, card.Z);
        var more = card is not null && _options.PromptWheel && Wheeled(card) && KeyOf("interact") is { Length: > 0 } key
            ? string.Format(T("interact.more"), key) : "";
        _prompts.Show(card, anchor, KeyOf, _options.KeyHints, more, _holdWheel.Share);
        _dots.Clear();
        if (_options.PromptMarkers && !_driving)
            foreach (var (x, y, z) in _dotSpots)
                if (_focus is not { } f || Math.Abs(f.X - x) + Math.Abs(f.Y - y) > 1)
                    if (OnScreen(x, y, z) is { } at) _dots.Add(at);
        _prompts.Mark(_dots);
    }

    // words low in the middle when the player wants them there, and always inside a home
    private void Narrate()
    {
        if (_room is { Open: true } room) _hud!.Prompt(room.Prompt);
        else if (_options.WorldPrompts || _focus is not { } thing || (_director?.Filming ?? false)) _hud!.Prompt("");
        else
            _hud!.Prompt(string.Join("   ", thing.Choices.Where(c => KeyOf(c).Length > 0 || c == thing.Choices[0])
                .Select(c => KeyOf(c) is { Length: > 0 } cap ? $"{cap}: {c.Verb}" : c.Verb)));
        _hud!.PromptAt(null);
    }

    private Vector2? OnScreen(double x, double y, double z)
    {
        var spot = Scene(x, y, z);
        if (_camera.IsPositionBehind(spot)) return null;
        var at = _camera.UnprojectPosition(spot);
        return new Rect2(Vector2.Zero, GetViewport().GetVisibleRect().Size).HasPoint(at) ? at : null;
    }

    private Thing? Pick(FocusPicker picker, IReadOnlyList<Thing> things)
    {
        var (fx, fy) = (Math.Sin(_cameraYaw), Math.Cos(_cameraYaw));
        return picker.Pick(things, FocusX, FocusY, fx, fy, Sight);
    }

    // a wall between the player and the thing, higher than the eyes
    private bool Sight(double ax, double ay, double bx, double by)
    {
        var half = Math.Sqrt((bx - ax) * (bx - ax) + (by - ay) * (by - ay)) / 2 + 1;
        var count = _session.World.Obstacles((ax + bx) / 2, (ay + by) / 2, half, _sightWalls);
        var eye = FocusZ + 1.4;
        for (var i = 0; i < count; i++)
        {
            var w = _sightWalls[i];
            if (w.Radius == 0 && w.Top > eye && FocusPicker.Crosses(ax, ay, bx, by, w.Ax, w.Ay, w.Bx, w.By)) return false;
        }
        return true;
    }

    // ---- keys ----

    /// <summary>The key cap of a choice: the player's own binding, on foot or at the wheel.</summary>
    private string KeyOf(Choice choice) => choice.Cap ?? KeyOf(choice.Key);

    private string KeyOf(string key) => key.Length > 0 && _input.Glyphs.Of(ActionOf(key)) is { } glyph
        ? Glyphs.Word(glyph, T) : "";

    private string ActionOf(string key) => (_driving ? "vehicle_" : "foot_") + key;

    // more than one thing that can be done, and the wheel knows how
    private static bool Wheeled(Thing thing) => thing.Choices.Count(c => c.Run is not null) > 1;

    /// <summary>The press of the main or the second key. True when something in the world took it.</summary>
    private bool UseThing(string key)
    {
        BuildBoard();
        var thing = Pick(_picker, _board.Things);
        // a module of its own reads its keys before this; at its spot only the wheel is left over
        if (thing is { Tier: Tier.Module } && !(key == "interact" && Wheeled(thing) && thing.Choices.All(c => c.Key != "interact")))
            thing = Pick(_keyPicker, [.. _board.Things.Where(t => t.Tier != Tier.Module)]);
        if (thing is null) return false;
        var only = thing.Tier == Tier.Module;
        var choice = only ? null : thing.For(key);
        if (key == "interact" && _options.PromptWheel && Wheeled(thing))
        {
            _heldKey = ActionOf(key);
            _heldChoices = [.. thing.Choices.Where(c => c.Run is not null)];
            // at the spot of a module the main key has no tap of its own
            _heldTap = thing.Tier == Tier.Module ? thing.Choices.Find(c => c.Key == "interact") : thing.For("interact");
            _holdWheel.Press();
            return true;
        }
        if (choice?.Run is not { } run) return false;
        Do(choice, run);
        return true;
    }

    /// <summary>A finger on the card in the world: null beside it, "" when done, else the action to hold down.</summary>
    private string? TapPrompt(Vector2 at)
    {
        if (_prompts is not { Visible: true } || _prompts.Under(at) is not { } choice) return null;
        // a module of its own reads its keys, so its choices go as a key
        if (_focus is { Tier: not Tier.Module } && choice.Run is { } run)
        {
            Do(choice, run);
            return "";
        }
        if (choice.Key.Length > 0) return ActionOf(choice.Key);
        if (choice.Run is { } only) Do(choice, only);
        return "";
    }

    private void Do(Choice choice, Action run)
    {
        if (choice.Reason is { } why) _hud?.SayText(why);
        else run();
    }

    private void HoldStep(double delta)
    {
        if (_choiceWheel!.Open)
        {
            var (x, y) = _input.RightStick();
            _choiceWheel.Stick(new Vector2((float)x, (float)y));
            if (!_input.Held(_heldKey)) _choiceWheel.Release();
            return;
        }
        if (!_holdWheel.Waiting) return;
        var (tap, wheel) = _holdWheel.Step(_input.Held(_heldKey), delta);
        if (tap)
        {
            if (_heldTap is { Run: { } run } first) Do(first, run);
        }
        else if (wheel) OpenChoices();
    }

    // the sector wheel of the radio and the weapons, held open by the same key
    private void OpenChoices() => _choiceWheel!.Show(
        [.. _heldChoices.Select(c => new RingSector(c.Verb,
            [new RingChoice(c.Verb, c.Reason ?? "", Sign(c.Icon), UiTheme.Yellow, () => Do(c, c.Run!), c.Reason is not null)], false))],
        _focus?.Name ?? "", T("interact.wheel.hint"), "", "", latched: false);

    private static (Texture2D? Texture, Color Tint) Sign(string name) =>
        RingSigns.Get(Icons.Has(name) || ResourceLoader.Exists($"res://Ui/icons/{name}.svg") ? name : "hand", UiTheme.Ink);

    // ---- the board ----

    private double Ground(double x, double y, double up) =>
        (UnderRoof || Underground ? FocusZ : _session.World.GroundHeight(x, y)) + up;

    private (double X, double Y) Ahead(double metres) => (FocusX + Math.Sin(_cameraYaw) * metres, FocusY + Math.Cos(_cameraYaw) * metres);

    private Thing At(string id, double x, double y, double up, Tier tier = Tier.World, string name = "")
    {
        var thing = _board.At(id, x, y, Ground(x, y, up), tier);
        if (name.Length > 0) thing.Name = name;
        return thing;
    }

    private Thing Self(string name = "") => At("self", FocusX, FocusY, _driving ? 1.9 : 2.2, Tier.Self, name);

    private static Choice Way((string Prompt, Action Do) way, string key = "interact", string icon = "hand", string? reason = null) =>
        new(PromptParts.Verb(way.Prompt), way.Do, key, reason, icon);

    private static string Site(double x, double y) => $"site:{x:0},{y:0}";

    private void BuildBoard()
    {
        _board.Clear();
        _dotSpots.Clear();
        if (_session is null || !_ready) return;
        CollectMain();
        if (!_driving) CollectModules();
        // the start of a mission belongs to wherever one stands on it
        if (Startable && StartHere() is { } step)
        {
            var (x, y) = Ahead(1);
            var thing = Pick(_keyPicker, _board.Things) ?? At("mission", x, y, 1.4, Tier.Story, T(step.Title));
            thing.Add(new Choice(T("interact.mission"), () => Send(new StartMission(Me, step.Id)), "use", Icon: "map-pin"));
        }
        if (_options.PromptMarkers && !_driving && !Carried) CollectMarkers();
    }

    // the order of what goes first is the one the keys always had (game/js/interact.js)
    private void CollectMain()
    {
        var guest = Guest ? _lan!.Guest! : null;
        Gde.Game.Multiplayer.GuestStatus? status = null;
        if (guest is not null && guest.TryGetStatus(out var seen)) status = seen;
        if (BoxAction() is { } box) Self().Add(Way(box, icon: "house"));
        if (DriveSkip() is { } drive) Self().Add(Way(drive, icon: "hourglass"));
        CollectBus();
        if (_parade is { Playing: true }) Self().Add(Way((T("folk.parade.skip"), _parade.Stop), icon: "x-circle"));
        if (_rideView?.CheckAction() is { } check) Self().Add(Way((check.Prompt, () => Send(check.Command)), icon: "list-checks"));
        // the conductor of another player's train steps inside for the round
        if (_conductor && OnTrain && _rideView is { Inside: false } inside) Self().Add(Way((T("transit.train.check"), inside.Toggle), "use"));
        if (DrachtenAction() is { } ride) Self().Add(Way(ride, icon: "steering-wheel"));
        if (WaitAction() is { } wait) Self().Add(Way(wait, icon: "hourglass"));
        if (!_guide.At(Focus) && LookoutAction() is { } look) Self().Add(Way(look, icon: "binoculars"));
        if (guest is not null && status is null || (_craft?.Active ?? false)) return;
        if (OnJourney)
        {
            Self().Add(Way(RideSkip(), icon: "hourglass"));
            return;
        }
        if (_cityLife?.Action(Focus) is { Own: true } show) Self().Add(Way((show.Prompt, show.Do)));
        if (OnTrain) Self().Add(Way((T("ui.train.leave"), () => Send(new LeaveTrainCommand(Me))), icon: "bus"));
        else if (OnBus) Self().Add(Way((T("ui.bus.leave"), () => Send(new LeaveBusCommand(Me))), icon: "bus"));
        if (OnTrain || OnBus) return;
        if (_sitting) Self().Add(Way((T("living.sit.up"), () => Send(new StandCommand(Me))), "use", "arrow-up"));
        if (_guide.At(Focus))
        {
            var (x, y) = Ahead(1.2);
            At("story", x, y, 1.3, Tier.Story).Add(Way((T("ui.story.act"), () => Send(guest is null ? new StoryAct(Me) : _session.StoryWorld.PressFor(Me))), icon: "idee"));
        }
        if (_hall is not null)
        {
            var (x, y) = Ahead(1.5);
            if (HallAction() is { } hall) At("hall", x, y, 1.3, Tier.Story).Add(Way(hall, icon: "car"));
            return;
        }
        if (_driving) CollectVehicle(status);
        else CollectFoot(guest, status);
    }

    private void CollectVehicle(Gde.Game.Multiplayer.GuestStatus? status)
    {
        double? speed = null;
        VehicleSpec? spec = null;
        if (Guest)
        {
            if (!_lan!.Guest!.TryGetMyVehicle(out var seen)) return;
            (speed, spec) = (seen.Speed, _session.VehicleCatalog[seen.Spec]);
        }
        else if (MyVehicle is { } mine) (speed, spec) = (Math.Abs(_speed), mine.Spec);
        if (spec is null || Math.Abs(speed!.Value) >= 1.5) return;
        var car = At("own", FocusX, FocusY, 1.9, Tier.World, VehicleName(spec));
        var stars = status?.Stars ?? _session.Police.Status(Me).Stars;
        // wanted at the paint shop: the main key sprays the car instead of getting out
        if ((stars > 0 || _session.Story.WaitsForRespray(Me)) && _session.PlaceCatalog.PaintBoothAt(_x, _y)) car.Add(Way(Respray(), icon: "nieuw"));
        if (GarageStore() is { } store) car.Add(Way(store, icon: "house-line"));
        if (Fuel() is { } fuel) car.Add(Way(fuel, icon: "energie"));
        car.Add(Way((T("ui.exit"), Guest ? GuestLeave : Leave), icon: "car"));
        // an empty tank without money says why there is no filling up
        if (MyVehicle is { Spec.TankLitres: > 0 } v && v.Driver == Me && v.Spec.TankLitres - v.Fuel >= 1
            && _session.World.FuelPrice(v.X, v.Y) is > 0 and var price && _session.Economy.Wallet.Balance(Me) < Math.Ceiling(price))
            car.Add(new Choice(PromptParts.Verb(T("actions.refuel")), () => { }, "", T("interact.no_money"), "energie"));
        if (Math.Abs(speed!.Value) < 1.5 && _session.PlaceCatalog.PaintBoothAt(_x, _y)) car.Add(Way((T("ui.paint.open"), () => OpenCounter("spuit")), "use", "nieuw"));
    }

    private void GuestLeave()
    {
        if (!_lan!.Guest!.TryGetMyVehicle(out var mine)) return;
        Send(new ExitVehicle(Me));
        _audio?.PlayCarDoor(mine.Position);
    }

    private void CollectFoot(Gde.Game.Multiplayer.GuestView? guest, Gde.Game.Multiplayer.GuestStatus? status)
    {
        var at = Focus;
        var places = _session.PlaceCatalog;
        var (ax, ay) = Ahead(1.2);
        if (_folk?.Action(at) is { } folk && !Carried) At($"folk:{folk.At.X:0},{folk.At.Y:0}", folk.At.X, folk.At.Y, 1.9).Add(Way((folk.Prompt, folk.Do), icon: "spelers"));
        if (!Carried && _session.SnackMachineAt(at.X, at.Y))
        {
            var (x, y) = _session.SnackMachines.MinBy(m => Math.Abs(m.X - at.X) + Math.Abs(m.Y - at.Y));
            var broke = _session.Economy.Wallet.Balance(Me) < 3 ? T("interact.no_money") : null;
            At(Site(x, y), x, y, 1.6, name: T("interact.vending")).Add(Way((T("actions.vending"), () => Send(new VendingCommand(Me))), icon: "fork-knife", reason: broke));
        }
        if (places.ShopAt(at.X, at.Y, 3) is { } shop)
        {
            if (ShopAction(shop.Sub) is { } open)
                At(Site(shop.X, shop.Y), shop.X, shop.Y, 2.4, name: ShopName(shop)).Add(new Choice(T("interact.shop"), open.Item2, Icon: "coins"));
            if (shop.Sub == "super" && !Carried)
                At(Site(shop.X, shop.Y), shop.X, shop.Y, 2.4, name: ShopName(shop)).Add(Way((T("actions.pets.open"), () => Open(_petPages)), "use", "boom"));
        }
        if (!Carried) CollectLiving(at);
        CollectHome(at);
        if (!Carried && AtHatch(at))
        {
            var (hx, hy) = Gde.World.HomeFootprint.HatchDoor;
            At(Site(hx, hy), hx, hy, 1.6).Add(Way((T("street.tower.fromRoof"), () => _room!.EnterFromRoof(Me)), icon: "house-line"));
        }
        if (_cityLife?.Action(at) is { Own: false } outing) At($"outing:{outing.At.X:0},{outing.At.Y:0}", outing.At.X, outing.At.Y, 1.6).Add(Way((outing.Prompt, outing.Do)));
        if (PartsAction(at) is { } part) At("part", ax, ay, 1.1).Add(Way(part, icon: "package"));
        if (ParkingAction(at) is { } parking) At("parking", ax, ay, 1.3).Add(Way(parking, icon: "coins"));
        if (!Carried) CollectDeeds(guest, status);
        // the racks and parked cars of the Forum, also under its roof
        if (UnderRoof && InForum(at.X, at.Y, _walkZ) && SceneryAction(at) is { } stored) At("scenery", ax, ay, 1.4).Add(Way(stored, icon: "car"));
        // the cars, trains and buses outside are not offered through a wall, and in a game the car next to it waits
        if (UnderRoof || guest is null && _session.Activities.RunOf(Me) is not null) return;
        CollectEnter(guest, at);
        var police = guest is null ? PoliceAction(at) : status?.Near.Police is { } unit ? TakePolice(at, unit, status.Near.PoliceHorse) : null;
        if (police is { } seize) At("police", ax, ay, 1.9).Add(Way(seize, icon: "car"));
        if (SceneryAction(at) is { } scenery) At("scenery", ax, ay, 1.4).Add(Way(scenery, icon: "car"));
        if (RackBikeAction(at) is { } rack) At("rack", ax, ay, 1.2, name: T("interact.bike")).Add(Way(rack, icon: "loop-fiets"));
        if (LineShiftAction(at) is { } shift) At("shift", ax, ay, 2.2).Add(Way(shift, icon: "bus"));
        (long Car, bool Bike)? passing = guest is null ? _street.CarToTake(at) : status?.Near.Car is { } id ? (id, status.Near.Bike) : null;
        if (passing is var (taken, bike))
        {
            var (x, y) = (ax, ay);
            foreach (var car in _session.Traffic.Vehicles)
                if (car.Id == taken) (x, y) = (car.Position.X, car.Position.Y);
            At($"traffic:{taken}", x, y, 1.9, name: T(bike ? "interact.bike" : "interact.car"))
                .Add(Way(TakeFromTraffic(at, taken, bike), icon: bike ? "loop-fiets" : "car"));
        }
        var train = guest is null ? _session.Trains?.BoardableNear(at) : status?.Near.Train;
        if (train is { } t) At("train", ax, ay, 2.4).Add(Way((T("ui.train.board"), () => Send(new BoardTrainCommand(Me, t))), icon: "bus"));
        if (TicketAction(at) is { } ticket) At("traveller", ax, ay, 2).Add(Way(ticket, icon: "list-checks"));
        CollectBus(guest, status, at);
    }

    private void CollectEnter(Gde.Game.Multiplayer.GuestView? guest, WorldPos at)
    {
        if (guest is not null)
        {
            if (!guest.TryGetVehicleNear(at.X, at.Y, out var seen)) return;
            var spec = _session.VehicleCatalog[seen.Spec];
            var (gx, gy) = Gde.Vehicles.Boarding.Entry(spec, seen.Position.X, seen.Position.Y, seen.Heading);
            At($"car:{seen.Id.Value}", gx, gy, 1.9, name: VehicleName(spec))
                .Add(Way((T("ui.enter"), () =>
                {
                    Send(new EnterVehicle(Me, seen.Id));
                    _audio?.PlayCarDoor(seen.Position);
                    (_x, _y, _z, _heading) = (seen.Position.X, seen.Position.Y, seen.Position.Height, Math.PI / 2 - seen.Heading);
                    _ownPose.Reset();
                }), icon: "car"));
            return;
        }
        if (NearVehicle is not { } near) return;
        var why = near.Locked ? T("interact.locked") : near.Occupants.All(o => o is not null) ? T("interact.full") : null;
        var (ex, ey) = Gde.Vehicles.Boarding.Entry(near.Spec, near.X, near.Y, near.Heading);
        At($"car:{near.Id.Value}", ex, ey, 1.9, name: VehicleName(near.Spec)).Add(Way((T("ui.enter"), () => Enter(near)), icon: "car", reason: why));
    }

    private void CollectBus(Gde.Game.Multiplayer.GuestView? guest, Gde.Game.Multiplayer.GuestStatus? status, WorldPos at)
    {
        if (_session.Buses is not { } buses) return;
        BusId? bus = guest is null ? null : status?.Near.Bus;
        var (x, y) = Ahead(1.5);
        if (guest is null)
        {
            var count = buses.Near(at, BusReachM, _busesNear);
            for (var i = 0; i < count && bus is null; i++)
                if (_busesNear[i].AtStop) (bus, x, y) = (_busesNear[i].Id, _busesNear[i].Position.X, _busesNear[i].Position.Y);
        }
        if (bus is { } id) At("bus", x, y, 2.6).Add(Way((T("ui.bus.board"), () => Send(new BoardBusCommand(Me, id))), icon: "bus"));
        // at the sign without a bus: pick a destination on the map and ride there (fasttravellive.js)
        else if ((status?.Stars ?? _session.Police.Status(Me).Stars) == 0 && _nav is not null)
            foreach (var stop in buses.Stops)
                if (at.DistanceTo(stop.Position) < 3)
                {
                    At("stop", stop.Position.X, stop.Position.Y, 2.2).Add(Way((T("ui.transit.from_stop"), () => _nav!.OpenMap()), icon: "kaart"));
                    break;
                }
    }

    // the counters, the looks workshop, the taxi, the eatery and a seat
    private void CollectLiving(WorldPos at)
    {
        if (_sitting) return;
        var places = _session.PlaceCatalog;
        if (places.ShopAt(at.X, at.Y, CounterReach) is { } shop)
        {
            // the workshops also do the looks
            if (shop.Sub is "tuning" or "fietsenmaker")
                At(Site(shop.X, shop.Y), shop.X, shop.Y, 2.4, name: ShopName(shop)).Add(Way((T("living.look.open"), () => Open(_lookPages)), "use", "nieuw"));
            else if (CounterPages.Serves(shop.Sub))
                At(Site(shop.X, shop.Y), shop.X, shop.Y, 2.4, name: ShopName(shop)).Add(Way((T("living.counter.open"), () => OpenGoods(shop.Sub)), "use", "package"));
        }
        if (places.Sites.Nearest(SiteSet.Of(SiteKind.Taxi), at.X, at.Y, TaxiRanks.Reach) is >= 0 and var rank)
            At("taxi", places.Sites[rank].X, places.Sites[rank].Y, 2).Add(Way((T("map.taxirank.prompt"), () => _nav?.OpenMap()), "use", "auto"));
        if (places.Sites.Nearest(SiteSet.Of(SiteKind.Eatery), at.X, at.Y, CounterReach) is >= 0 and var eat)
        {
            var site = places.Sites[eat];
            At(Site(site.X, site.Y), site.X, site.Y, 2.4, name: site.Name is { } n ? T(n) : "").Add(Way((T("living.eatery.order"), () => Send(new OrderDrinkCommand(Me))), "use", "fork-knife"));
        }
        if (_interiors is { Indoors: true })
        {
            if (_interiors.Seat(at.X, at.Y, SitSystem.Reach) is { } chair)
                At("seat", chair.X, chair.Y, 1).Add(Way((T("living.sit.down"), () => Sit(chair.X, chair.Y, (chair.Heading, chair.Height, chair.Kind))), "use", "koffer"));
        }
        else if (_benches.Nearest(at.X, at.Y, SitSystem.Reach) is { } bench)
            At($"bench:{bench.X:0},{bench.Y:0}", bench.X, bench.Y, 1.1, name: T("interact.bench"))
                .Add(Way((T("living.sit.down"), () => Sit(bench.X, bench.Y, (bench.Heading, 0.46, SeatKind.Bench))), "use", "koffer"));
    }

    private void CollectHome(WorldPos at)
    {
        if ((_homePages!.At(at.X, at.Y) ?? OwnMarketHome(at)) is not { } home)
        {
            if (VisitAction(at) is { } visit) At($"visit:{visit.Door.X:0},{visit.Door.Y:0}", visit.Door.X, visit.Door.Y, 2.2).Add(Way((visit.Prompt, visit.Do), icon: "house-line"));
            return;
        }
        // one walks into the own flat: from a car there is no front door, first get out
        if (home == HomePages.Flat && _driving) return;
        var thing = At(Site(home.X, home.Y), home.X, home.Y, 2.2, name: T(home.Name));
        // the front door of the tower leads into its lobby: from there by lift or stairs
        if (home != HomePages.Flat)
        {
            thing.Add(new Choice(T("interact.open"), () =>
            {
                _homePages.Current = home;
                Open(_homePages);
            }, Icon: "house-line"));
            return;
        }
        var wanted = _session.Police.Status(Me).Stars > 0 ? T("interact.wanted") : null;
        thing.Add(Way((T("street.flat.enter"), () => _room!.EnterLobby(Me)), icon: "house-line", reason: wanted));
    }

    // people, animals and whoever can use a hand
    private void CollectDeeds(Gde.Game.Multiplayer.GuestView? guest, Gde.Game.Multiplayer.GuestStatus? status)
    {
        var at = Focus;
        var (ax, ay) = Ahead(1.2);
        if (StreetAction(at) is { } deed) At("deed", ax, ay, 2).Add(Way(deed, "use", "handshake"));
        if (_session.Beppe.House is { } house && TownAction(at) is { } town) At("beppe", house.X, house.Y, 2.2, name: T("town.title")).Add(Way(town, "use", "house-line"));
        if (_explore?.Wildlife.Pettable(at, PetAnimalReach) is { } pet)
            At($"pet:{pet.Id}", pet.Where.X, pet.Where.Y, 0.9, name: T(pet.Dog ? "interact.dog" : "interact.cat"))
                .Add(Way((T(pet.Dog ? "wildlife.pet.dog" : "wildlife.pet.cat"), () => Send(new PetAnimal(Me, new EntityId(pet.Id), pet.Where))), "use"));
        else if (guest is not null)
        {
            if (status?.Near.Animal is { } animal)
            {
                var where = status.Near.AnimalAt;
                At($"pet:{animal}", where.X, where.Y, 1, name: T("interact.animal"))
                    .Add(Way((T("actions.animal.pet"), () => Send(new PetAnimal(Me, new EntityId(animal), where))), "use"));
            }
        }
        else
        {
            var count = _session.Countryside.CopyTo(_animalsNear);
            for (var i = 0; i < count; i++)
            {
                var animal = _animalsNear[i];
                if (Math.Abs(animal.X - at.X) > PetAnimalReach || Math.Abs(animal.Y - at.Y) > PetAnimalReach) continue;
                var where = new WorldPos(animal.X, animal.Y, at.Height);
                At($"pet:{animal.Id}", animal.X, animal.Y, 1.4, name: T("interact.animal"))
                    .Add(Way((T("actions.animal.pet"), () => Send(new PetAnimal(Me, new EntityId(animal.Id), where))), "use"));
                break;
            }
        }
        if (Carried) return;
        // passers-by can be greeted; they give way to whatever else is at hand
        for (var i = 0; i < _walkerCount; i++)
        {
            var w = _walkers[i];
            if (Math.Abs(w.X - at.X) > GreetReach || Math.Abs(w.Y - at.Y) > GreetReach) continue;
            var thing = At($"ped:{w.Id.Value}", w.X, w.Y, 2, name: T("interact.person"));
            thing.Weight = 1.5;
            thing.Add(new Choice(T("interact.greet"), () => Send(new GreetCommand(Me)), "talk", Icon: "hand"));
        }
    }

    private string ShopName(Site shop) =>
        _session.Economy.Catalog.Shops.TryGetValue(shop.Sub, out var counter) ? T(counter.Name) : shop.Name is { } name ? T(name) : "";

    private string VehicleName(VehicleSpec spec) => _session.Economy.Catalog.Vehicles.TryGetValue(spec.Id, out var def) ? T(def.Name) : T(spec.Family switch
    {
        VehicleFamily.Car => "interact.car", VehicleFamily.Truck => "interact.truck", VehicleFamily.Bus => "interact.bus",
        VehicleFamily.Tractor => "interact.tractor", VehicleFamily.Motorcycle => "interact.motor", VehicleFamily.Scooter => "interact.moped",
        VehicleFamily.Bicycle => "interact.bike", VehicleFamily.Boat => "interact.boat",
        VehicleFamily.Plane or VehicleFamily.Helicopter => "interact.aircraft", _ => "interact.vehicle",
    });

    // ---- the modules with keys of their own: their words hang on their spot ----

    private void Spot(string id, string prompt, double x, double y, double up, Action? run = null, string icon = "hand", string name = "")
    {
        if (prompt.Length == 0) return;
        var (told, keys) = PromptParts.Parse(prompt);
        if (keys.Count == 0 && run is null) return;
        var thing = At(id, x, y, up, Tier.Module, name);
        thing.Info = string.Join('\n', told);
        for (var i = 0; i < keys.Count; i++) thing.Add(new Choice(keys[i].Word, i == 0 ? run : null, "", Icon: icon, Cap: keys[i].Keys));
    }

    private void CollectModules()
    {
        var (x, y) = Ahead(1.4);
        if (_interiors?.Offer is { } door) Spot("interior", door.Prompt, door.At.X, door.At.Y, 1.7, icon: "house-line");
        if (_activities?.Nearby is { } play)
        {
            var thing = At($"play:{play.X:0},{play.Y:0}", play.X, play.Y, 1.8, Tier.Module, play.Title);
            thing.Info = play.Info;
            foreach (var choice in play.Choices) thing.Add(choice);
        }
        if (_arena?.Offer is { Length: > 0 } arena) Spot("arena", arena, x, y, 1.4, () => Send(new ArenaStartCommand(Me)), "trophy");
        if (_craft?.Offer is { } craft) Spot("craft", T(craft), x, y, 1.6, icon: "vliegtuig");
        if (_transport?.Offer is { Length: > 0 } play2) Spot("transit", play2, x, y, 1.6, icon: "bus");
        if (_forumOffer.Length > 0) Spot("forum", _forumOffer, x, y, 1.5, icon: "gebouw");
        if (_sideJobs?.Offer is { Length: > 0 } job) Spot("job", job, x, y, 1.6, icon: "koffer");
        if (_combat?.Lying is { } drop) Spot($"drop:{drop.X:0},{drop.Y:0}", drop.Prompt, drop.X, drop.Y, 0.7,
            () => Send(new Gde.Combat.PickupWeaponCommand(Me)), "package", T("interact.weapon"));
        if (!Carried && _session.Kade.CanStart(Me))
            At("kade", x, y, 1.6, Tier.Module).Add(new Choice(T("interact.kade"), () => Send(new Gde.Kade.StartKadeDuty(Me)), "", Icon: "boat",
                Cap: _input.Glyphs.Of(Kade.KadeController.StartAction) is { } g ? Glyphs.Word(g, T) : ""));
    }

    // ---- the dots ----

    private void CollectMarkers()
    {
        var at = Focus;
        void Mark(double x, double y, double up)
        {
            if (Math.Abs(x - at.X) < MarkerReach && Math.Abs(y - at.Y) < MarkerReach) _dotSpots.Add((x, y, Ground(x, y, up)));
        }
        foreach (var thing in _board.Things)
            if (thing.Tier != Tier.Self) _dotSpots.Add((thing.X, thing.Y, thing.Z));
        if (!UnderRoof)
        {
            if (Guest) { if (_lan!.Guest!.TryGetVehicleNear(at.X, at.Y, out var seen)) Mark(seen.Position.X, seen.Position.Y, 1.9); }
            else
                foreach (var v in _session.Vehicles.Vehicles)
                    if (v.Spec.Seats > 0 && v.Driver is null && !v.Wrecked) Mark(v.X, v.Y, 1.9);
            if (_benches.Nearest(at.X, at.Y, MarkerReach) is { } bench) Mark(bench.X, bench.Y, 1.1);
        }
        foreach (var (x, y) in _session.SnackMachines) Mark(x, y, 1.6);
        var sites = _session.PlaceCatalog.Sites;
        foreach (var kind in (ReadOnlySpan<SiteKind>)[SiteKind.Shop, SiteKind.Eatery, SiteKind.Taxi])
            if (sites.Nearest(SiteSet.Of(kind), at.X, at.Y, MarkerReach) is >= 0 and var i) Mark(sites[i].X, sites[i].Y, 2.4);
        if (_activities is not null)
            foreach (var spot in _activities.Spots) Mark(spot.X, spot.Y, 1.4);
        _dotSpots.Sort((a, b) => ((a.X - at.X) * (a.X - at.X) + (a.Y - at.Y) * (a.Y - at.Y)).CompareTo((b.X - at.X) * (b.X - at.X) + (b.Y - at.Y) * (b.Y - at.Y)));
        for (var i = _dotSpots.Count - 1; i > 0; i--)
            if (Math.Abs(_dotSpots[i].X - _dotSpots[i - 1].X) + Math.Abs(_dotSpots[i].Y - _dotSpots[i - 1].Y) < 1) _dotSpots.RemoveAt(i);
        if (_dotSpots.Count > MostMarkers) _dotSpots.RemoveRange(MostMarkers, _dotSpots.Count - MostMarkers);
    }
}
