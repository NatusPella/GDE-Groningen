using Gde.Activities;
using Gde.Core;
using Gde.Economy;
using Gde.Game.Characters;
using Gde.Game.Multiplayer;
using Gde.Game.Settings;
using Gde.Net;
using Gde.Net.Online;
using Gde.Story;
using Gde.Traffic;
using Gde.Transit;
using Gde.Vehicles;
using Godot;

namespace Gde.Game;

/// <summary>
/// Playing together on the local network (from the menu, --host or --join=code). The host sees everything this game shows; a guest
/// sees the streets, vehicles, walkers and other players, and can walk and drive. See <see cref="LanGame"/>.
/// </summary>
public partial class Main
{
    private readonly List<IEvent> _guestEvents = [];
    private LanGame? _lan;
    private RemotePlayers? _remote;
    private SocialPanel? _social;
    private bool _guestEntered;
    private string _roomShown = "";
    private TextKey? _lanMessage;
    private string? _publishAs;
    // the room code of the invitation link this game was started with, until the join screen shows it
    private string? _invitation;

    private PlayerId Me => _lan?.Me ?? new PlayerId(1);
    private bool Online => _lan?.Online ?? false;
    private bool Guest => _lan?.Role == LanRole.Guest;

    private void Send(ICommand command)
    {
        if (_lan is null) _session.Simulation.Enqueue(command);
        else _lan.Submit(command);
    }

    // before the screens: the menu pages of playing together need it
    private void SetupLan(string world) => _lan = new LanGame(_session, world, Me)
    {
        Consent = new OnlineConsent(ProjectSettings.GlobalizePath("user://online-akkoord")),
        Seats = new SeatStore(ProjectSettings.GlobalizePath("user://gde-seats.json")),
        ListActivity = _options.ListActivity,
    };

    private void SetupMultiplayer(Dictionary<string, string> args)
    {
        _remote = new RemotePlayers(_texts)
        {
            Wardrobe = _session.Wardrobe, Surface = SurfaceUnder, Colours = _session.Colours, Boarding = Boarders,
            Seated = SeatOf, Held = id => _session.Combat.View(id) is { Downed: false } view ? view.Weapon : null,
        };
        // the walkers a guest hits are the host's
        _session.CombatSurroundings.Elsewhere = id => Guest ? _lan!.Guest!.Walker(id) : null;
        _street.Time = () => Guest ? _lan!.Guest!.Tick : _session.Simulation.TickCount;
        (_street.OriginX, _street.OriginY) = (() => _originX, () => _originY);
        AddChild(new VotePanel(_lan!, _texts));
        AddChild(new LobbyPanel(_lan!, _texts, () => _hud?.SetMenu(false)));
        AddChild(_social = new SocialPanel(_lan!, _texts) { MyGoal = () => _session.Map.Waypoint(Me), Asking = () => _asking });
        _social.Follow += goal => Send(new Gde.Atlas.SetWaypoint(Me, goal.X, goal.Y));
        AddChild(new TogetherPanel(_lan!, _texts, () => _audio));
        AddChild(_remote);
        _lan!.Visit = VisitFriend;
        Gde.Game.Release.InviteRegistration.Install();
        var host = args.ContainsKey("--host");
        // for trying it from the command line; --online still needs the consent given on screen
        _publishAs = args.GetValueOrDefault("--public");
        if (!host && !args.ContainsKey("--join")) return;
        var name = args.GetValueOrDefault("--name") ?? "";
        var code = args.GetValueOrDefault("--join") ?? "";
        var ok = host ? args.ContainsKey("--online") ? _lan!.HostOnline(name) : _lan!.Host(name)
            : args.TryGetValue("--address", out var address) ? _lan!.JoinAddress(address, code, name)
            : _lan!.Join(code, name);
        // the waiting room, as with the switch on the screen
        if (ok && host && args.ContainsKey("--lobby")) _lan.Gather();
        if (!ok) Godot.GD.PushWarning($"multiplayer: {_lan!.Message?.Id}");
        _hud?.Say("multiplayer.visible");
    }

    // null until it is clear whether there is anything to do; then the seconds spent looking at the public list
    private double? _joinLook;
    private bool _joinTried;

    /// <summary>
    /// "Meedoen bij het starten" (game/js/sessionboot.js): only with the consent already given. A session made here is
    /// private; nothing is put on the public list without the player choosing it.
    /// </summary>
    private void BootSession(double delta)
    {
        if (_joinTried || _hud is null) return;
        if (_joinLook is null)
        {
            if (!_hud.Settings.JoinAtStart || !_lan!.Agreed || _lan.Role != LanRole.Offline) { _joinTried = true; return; }
            _joinTried = !_lan.SetBrowsing(true);
            _joinLook = 0;
            return;
        }
        // the player chose something else in the meantime
        if (_lan!.Role != LanRole.Offline) { _joinTried = true; return; }
        _joinLook += delta;
        if (_joinLook < 5) return;
        _joinTried = true;
        var best = _lan.Sessions.Where(row => !row.Full && row.Version == _lan.Version).OrderByDescending(row => row.Players).ThenBy(row => row.Id, StringComparer.Ordinal).FirstOrDefault();
        if (best is not null) _lan.JoinListed(best, T("multiplayer.player"));
        else
        {
            _lan.SetBrowsing(false);
            _lan.HostOnline(T("multiplayer.player"));
        }
    }

    private void UpdateMultiplayer(double delta)
    {
        // a run that just quit still finishes its frame: no screens are built for it any more
        if (_lan is null || _leftForGood) return;
        // the join screen with the code filled in: joining stays the player's own press
        if (_invitation is { } invited && _hud is not null && _lan.Role == LanRole.Offline)
        {
            (_invitation, _joinTried, TogetherPage.Invitation) = (null, true, invited);
            _hud.OpenMenu("samen");
        }
        BootSession(delta);
        _lan.Update(delta);
        // these enqueue into the local simulation, which a guest never steps: send them over the session instead
        if (_interiors is not null) _interiors.Send ??= Send;
        if (_sideJobs is not null) _sideJobs.Controller.Send ??= Send;
        if (_servicesView is not null) _servicesView.Send ??= Send;
        _remote!.Show(_lan, _originX, _originY);
        _social!.Show(_originX, _originY, (x, y) => _session.World.Terrain!.TerrainHeight(x, y));
        // back from somebody else's game: the screens are the own player's again
        if (_guestEntered && !Guest)
        {
            _guestEntered = false;
            RebindScreenToMe();
            // what was earned there is in the own game again: keep it
            SaveNow();
        }
        if (_lan.TakeOwnGame() is { } own) _hud?.KeepOwnGame(own);
        if (_lan.Message is { } message && message != _lanMessage)
        {
            _lanMessage = message;
            _hud?.Say(message.Id);
            Godot.GD.Print($"multiplayer: {message.Id}");
        }
        if (_publishAs is { } session && _lan.Role == LanRole.Hosting && _lan.OverInternet && _lan.MakePublic(session)) _publishAs = null;
        if (_lan.RoomCode.Length == 0 || _lan.RoomCode == _roomShown || _lan.Role != LanRole.Hosting) return;
        _roomShown = _lan.RoomCode;
        _hud?.SayText(string.Format(T("ui.room"), _roomShown));
    }

    private int _sinceLoaded;

    private void SimulateGuest(double delta)
    {
        var guest = _lan!.Guest!;
        _accumulator = Math.Min(_accumulator + delta, 0.25);
        while (_accumulator >= Simulation.TickSeconds)
        {
            _accumulator -= Simulation.TickSeconds;
            // no movement before the host has given this player a place
            if (!guest.TryGetMe(out var me)) continue;
            _lan.Mirror!.Step();
            _servicesView?.TickEmergency();
            if (!_guestEntered)
            {
                RebindScreenToMe();
                EnterGuestWorld(me.Position);
            }
            if (_lan.InLobby && !_lan.Lobby.IsLoaded(Me) && _sinceLoaded++ % 30 == 0) _lan.Submit(new LoadedCommand(Me));
            // a train, bus, glider or pigeon: the host moves this player, or keeps them where they whistled
            var carried = (guest.TryGetStatus(out var status) && status.Near.Carried) || (_transport?.Carries ?? false);
            if (carried)
            {
                // the train or bus moves this player: where it is drawn here, else where the host has this player
                var at = CarriedHere() ?? me.Position;
                (_walkX, _walkY, _walkZ, _driving) = (at.X, at.Y, at.Height, false);
                TickCarried(at);
            }
            else if (guest.TryGetMyVehicle(out var mine))
            {
                // a boat or an aircraft has its own keys, as on the host
                if (_craft?.Craft is not null && mine.Seat == 0) _craft.BeforeTick();
                else
                {
                    var (throttle, steer, brake) = Driving();
                    var (arm, bucket) = LoaderKeys(mine.Spec);
                    Send(Drive(_session.VehicleCatalog[mine.Spec].Family, DoorsShut(mine.Id.Value, _hold.Throttle(throttle, brake, mine.Speed), mine.Speed), steer, brake, arm, bucket));
                }
                Send(new MoveCommand(Me, mine.Position, mine.Heading));
                _driving = true;
                // the command above drove the own prediction one step: that is the state of this tick
                if (guest.TryGetMyVehicle(out var after)) mine = after;
                _ownPose.Tick(mine.Id.Value, new(mine.Position.X, mine.Position.Y, mine.Position.Height, Math.PI / 2 - mine.Heading));
                _speed = mine.Speed;
            }
            else
            {
                if (_driving) (_walkX, _walkY, _walkZ, _driving) = (me.Position.X, me.Position.Y, me.Position.Height, false);
                _ownPose.Reset();
                Send(new MoveCommand(Me, Focus with { Height = FocusZ + _stance.Height }, Math.PI / 2 - _heading));
            }
            TickRides();
            CameraScene();
            TickTruth();
        }
        // between the last two ticks, as the host and an offline game draw it
        guest.OwnShown = null;
        if (_craft is not null) _craft.Blend = _accumulator / Simulation.TickSeconds;
        if (_driving && guest.TryGetMyVehicle(out var shown) && _ownPose.Holds(shown.Id.Value))
        {
            ShowOwn();
            _speed = shown.Speed;
            // the camera swings in behind, as for the host
            _cameraYaw += Math.IEEERemainder(_heading - _cameraYaw, Math.Tau) * Math.Min(1, delta * Math.Abs(_speed) * Handling.Recenter(_options.CameraBack));
            guest.OwnShown = (shown.Id.Value, new WorldPos(_x, _y, _z), Math.PI / 2 - _heading);
        }
        else ShowCarried();
        // not before the screens are this player's own: a scene cued before that was lost with the old director
        if (!_guestEntered) return;
        _guestEvents.Clear();
        _lan.DrainEvents(_guestEvents);
        _counter?.OnEvents(_guestEvents);
        foreach (var happened in _guestEvents)
        {
            Handle(happened);
            // the host does this from its own tick
            _servicesView?.Handle(happened);
        }
    }

    // the own picture of the train or bus, so the camera does not trail what it looks at
    private WorldPos? CarriedHere()
    {
        if (_session.Trains?.Rider(Me) is not null) return _session.Simulation.Find(Me)?.Position;
        if (_session.Buses is { } buses && buses.Riding(Me) is { } id && buses.Find(id) is { } bus) return bus.Position;
        return null;
    }

    // the screens were built for the player of an offline game: build them again for the seat the host gave
    private void RebindScreenToMe()
    {
        if (_hud is null || Me == _screenPlayer) return;
        foreach (var node in _screenNodes)
            if (GodotObject.IsInstanceValid(node)) node.QueueFree();
        _screenNodes.Clear();
        // its readout stands in a zone of the screen that just went: a new one, or every frame of a guest fails
        _cockpit.QueueFree();
        AddChild(_cockpit = new Driving.CockpitView());
        SetupScreen(_world);
    }

    private void EnterGuestWorld(WorldPos at)
    {
        _guestEntered = true;
        _posture = default;
        // the loading screen waits for the menu to be closed
        _hud?.SetMenu(false);
        Relocate(at);
    }

    private void DrawGuest()
    {
        if (!_guestEntered) return;
        var inCabin = InCabin && _lan!.Guest!.TryGetMyVehicle(out var mine) && Gde.Game.Driving.CockpitView.HasCabin(_session.VehicleCatalog[mine.Spec])
            ? mine.Id.Value : 0;
        _lan!.Guest!.Fill(_fleet, _people, _session.VehicleCatalog, Grounded, new(UniformShirt, WardenShirt, UniformTrousers), _policeView, _sirens,
            out _sirenCount, inCabin, _options.BoardAnimation ? Crew : null, Time.GetTicksMsec() / 1000.0, _originX, _originY);
        _walkerCount = _lan.Guest.CopyWalkers(_walkers);
        _explore?.Wildlife.Walkers(_walkers.AsSpan(0, _walkerCount));
        for (var i = 0; i < _walkerCount; i++)
        {
            var w = _walkers[i];
            _people.Set(w.Id.Value, Grounded(new WorldPos(w.X, w.Y)), w.Heading, w.Speed, w.LookSeed, w.Age, CharacterRenderer.ActionOf(w));
            MatchDay(w);
            _people.Casual(w.Id.Value, w.Role);
            _people.Attire(w.Id.Value, w.Gear);
        }
        _street.FillActors(_people);
        _baskets?.Actors();
        _outdoor?.AddActors(_people, _fleet, OutdoorSeconds, FocusX, FocusY, OutdoorHidden);
        StoryTick();
        _transit?.Tick(_session.Clock, _session.Trains!, _session.Buses!, FocusX, FocusY);
    }

    private void ShowGuestHud()
    {
        if (_hud is null || !_lan!.Guest!.TryGetStatus(out var status)) return;
        _hud.Status(status.Money, status.Stars, TimeSpan.FromHours(_session.Groups.DisplayHour(Me, status.Hour)));
        var riding = _driving && _lan.Guest.TryGetMyVehicle(out var seat) && seat.Seat != 0;
        _hud.Show(Startable ? "ui.start_mission" : null, riding ? "ui.help_ride" : _driving ? "ui.help_drive" : "ui.help_foot", _driving ? (int)Math.Round(Math.Abs(_speed) * 3.6) : null);
        if (!Startable) _hud.Prompt((_director?.Filming ?? false) ? "" : Prompts());
        var job = _sideJobs?.Controller;
        // the story and the freight run of a guest are mirrored here, so the ring and the route work as on the host
        var goalAt = job?.GoalAt ?? status.Target ?? FreightGoal();
        Beacon(goalAt);
        WaitRing(Stage);
        Guide(true);
        if (_nav is not null) _nav.Objective = goalAt;
        _goalMarker = goalAt;
        _hud.Target(goalAt, Focus, _cameraYaw);
        var goal = status.Title.Length == 0 ? "" : T(status.Title);
        if (status.Label.Length > 0) goal += "\n" + T(status.Label);
        if (status.Question.Length > 0)
            goal += "\n" + T(status.Question) + string.Concat(status.Options.Select((o, i) => $"\n{i + 1}. {T(o)}"));
        goal += PanelText();
        if (status.Target is { } target) goal += $"\n{target.DistanceTo(Focus):0} m";
        var shift = job?.GoalText(Focus);
        _hud.Goal(shift ?? goal);
        _hud.Shift(job?.Goal);
    }

    // The same order as Action() of the host. What moves (trains, traffic, animals) comes from the host's picture of
    // this player; shops, homes and pumps are the same everywhere. The host checks every command again.
    private (string Prompt, Action Do)? GuestAction()
    {
        var guest = _lan!.Guest!;
        if (_craft?.Active ?? false) return null;
        if (!guest.TryGetStatus(out var status)) return null;
        var near = status.Near;
        if (OnJourney) return RideSkip();
        if (OnTrain) return (T("ui.train.leave"), () => Send(new LeaveTrainCommand(Me)));
        if (OnBus) return (T("ui.bus.leave"), () => Send(new LeaveBusCommand(Me)));
        if (_guide.At(Focus)) return (T("ui.story.act"), () => Send(_session.StoryWorld.PressFor(Me)));
        if (_hall is not null) return HallAction();
        if (guest.TryGetMyVehicle(out var mine))
        {
            if (Math.Abs(mine.Speed) >= 1.5) return null;
            if ((status.Stars > 0 || _session.Story.WaitsForRespray(Me)) && _session.PlaceCatalog.PaintBoothAt(_x, _y)) return Respray();
            return GarageStore() ?? Fuel() ?? (T("ui.exit"), () =>
            {
                Send(new ExitVehicle(Me));
                _audio?.PlayCarDoor(mine.Position);
            });
        }
        var at = Focus;
        if (TicketAction(at) is { } ticket) return ticket;
        if (_session.SnackMachineAt(at.X, at.Y)) return (T("actions.vending"), () => Send(new VendingCommand(Me)));
        if (_session.PlaceCatalog.ShopAt(at.X, at.Y, 3) is { } shop && ShopAction(shop.Sub) is { } open) return open;
        if (HomeAction(at) is { } home) return home;
        if (_cityLife?.Action(at) is { } outing) return outing;
        if (PartsAction(at) is { } part) return part;
        if (ParkingAction(at) is { } parking) return parking;
        if (InForum(at.X, at.Y, _walkZ) && SceneryAction(at) is { } stored) return stored;
        if (UnderRoof) return null;
        if (guest.TryGetVehicleNear(at.X, at.Y, out var vehicle))
            return (T("ui.enter"), () =>
            {
                Send(new EnterVehicle(Me, vehicle.Id));
                _audio?.PlayCarDoor(vehicle.Position);
                (_x, _y, _z, _heading) = (vehicle.Position.X, vehicle.Position.Y, vehicle.Position.Height, Math.PI / 2 - vehicle.Heading);
                _ownPose.Reset();
            });
        if (near.Police is { } unit) return TakePolice(at, unit, near.PoliceHorse);
        if (SceneryAction(at) is { } scenery) return scenery;
        if (RackBikeAction(at) is { } rack) return rack;
        if (LineShiftAction(at) is { } shift) return shift;
        if (near.Car is { } car) return TakeFromTraffic(at, car, near.Bike);
        if (near.Train is { } train) return (T("ui.train.board"), () => Send(new BoardTrainCommand(Me, train)));
        if (near.Bus is { } bus) return (T("ui.bus.board"), () => Send(new BoardBusCommand(Me, bus)));
        // at the sign without a bus: pick a destination on the map (fasttravellive.js)
        if (status.Stars == 0 && _nav is not null && _session.Buses is { } lines)
            foreach (var stop in lines.Stops)
                if (at.DistanceTo(stop.Position) < 3)
                    return (T("ui.transit.from_stop"), () => _nav!.OpenMap());
        return null;
    }

    // F on foot: the pet shop of the supermarket, or the animal at your feet
    private (string Prompt, Action Do)? GuestSecondAction()
    {
        if (_session.PlaceCatalog.ShopAt(Focus.X, Focus.Y, 3) is { Sub: "super" }) return (T("actions.pets.open"), () => Open(_petPages));
        if (!_lan!.Guest!.TryGetStatus(out var status) || status.Near.Animal is not { } animal) return null;
        var where = status.Near.AnimalAt;
        return (T("actions.animal.pet"), () => Send(new PetAnimal(Me, new EntityId(animal), where)));
    }
}
