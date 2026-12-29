using Gde.Core;
using Gde.Economy;
using Gde.Environment;
using Gde.Pedestrians;
using Gde.Net;
using Gde.Places;
using Gde.Story;
using Gde.Transit;
using Gde.Vehicles;
using Gde.Wardrobe;
using Godot;

namespace Gde.Game;

/// <summary>Keys, and what E does where the player stands.</summary>
public partial class Main
{
    private const double BusReachM = 6;

    private readonly Gde.Transit.BusView[] _busesNear = new Gde.Transit.BusView[16];
    private int? _vote;

    public override void _UnhandledInput(InputEvent happened)
    {
        if (_hud is null || !_ready) return;
        _combat?.Release(happened);
        // a film or the waiting room has the screen: nothing but the pause menu; skipping is held, the director reads that
        var filming = _director?.Filming ?? false;
        if (filming || (_lan?.InLobby ?? false))
        {
            if (happened is InputEventKey { Echo: true } || _hud.MenuOpen || (_nav?.Capturing ?? false) || (_sheet?.Visible ?? false)) return;
            if (_input.Pressed(happened, "pause")) _hud.OpenMenu();
            else if (filming && _input.Pressed(happened, "dialogue_skip")) _director!.PressSkip();
            return;
        }
        // a running game owns the wheel and photo keys too
        if (happened is not InputEventKey { Echo: true } && (_wheel.Open || !(_activities?.CapturesMovement ?? false)) && ExtraInput(happened)) return;
        if (happened is InputEventMouseMotion motion)
        {
            if (!MouseGrab.Looking) return;
            var (yaw, pitch) = _input.Look(motion);
            _cameraYaw += yaw;
            _cameraPitch = Math.Clamp(_cameraPitch + pitch, MinPitch, 1.2);
            return;
        }
        if (happened is InputEventKey { Echo: true }) return;
        // the map, the phone and the screens handle their own input while open
        if ((_nav?.Capturing ?? false) || (_sheet?.Visible ?? false) || _counter.IsOpen || _rebind is not null) return;
        if (_input.Pressed(happened, "pause"))
        {
            if (!_hud.MenuOpen) _hud.PauseOrMenu();
        }
        else if (_hud.MenuOpen) return;
        // the answers of a story choice share their pad buttons with other actions and come first
        else if (ChoiceOf(happened) is >= 0 and var choice) Send(new ChooseOption(Me, choice));
        // the running activity also needs the releases, to charge a throw
        else if (!_activities!.HandleInput(happened)) Press(happened);
    }

    private void Press(InputEvent happened)
    {
        bool Is(string action) => _input.Pressed(happened, action);
        if (PadCombo(happened) || PressExtra(happened)) return;
        if (_kade!.Press(action => _input.Pressed(happened, action))) return;
        if (_craft!.Press(happened, Focus) || _sideJobs!.HandleInput(happened)) return;
        if (!_driving && !Carried && (GaragePress(happened) || ForumPress(happened) || _interiors!.Press(happened))) return;
        if (WeaponsReady && _combat!.Press(happened)) return;
        if (Is(_driving ? "vehicle_interact" : "foot_interact")) Act();
        else if (!_driving && !Carried && Is("foot_talk")) Send(new GreetCommand(Me));
        else if (Is("dialogue_skip")) _director?.PressSkip();
        else if (_driving && Is("vehicle_radio_prev")) _audio?.StepChannel(-1);
        else if (_driving && Is("vehicle_radio_next")) _radioKey = 0;
        else if (Is("achievements_toggle")) Open(_achievementPages);
        else if (Is("business_toggle")) Open(_businessPages);
        else if (Is("route_goal")) RouteToGoal();
        else if (Is("story_travel")) TravelToGoal();
        else if (Is("quick_save")) _hud?.SaveQuick();
        else if (Is("quick_load")) _hud?.LoadQuick();
        else if (Is("outfit_next")) Send(new Gde.Wardrobe.CyclePresetCommand(Me, 1));
        else if (Is(_driving ? "vehicle_use" : "foot_use") && StartHere() is { } step) Send(new StartMission(Me, step.Id));
    }

    private WorldPos? _goalMarker;

    // an own marker on the current goal; the same key takes it away again
    private void RouteToGoal()
    {
        _hud?.Brief();
        if (_session.Map.Waypoint(Me) is { } marked && (_goalMarker is not { } goal || Math.Abs(marked.X - goal.X) + Math.Abs(marked.Y - goal.Y) < 1))
            Send(new Gde.Atlas.ClearWaypoint(Me));
        else if (_goalMarker is { } to) Send(new Gde.Atlas.SetWaypoint(Me, to.X, to.Y));
    }

    /// <summary>Weapons are for walking around: not behind a wheel, in a game or at work.</summary>
    private bool WeaponsReady => !_driving && !Carried && !(_craft?.Active ?? false) && !(_activities?.CapturesMovement ?? false)
        && _session.Activities.RunOf(Me) is not { Done: false } && !(_sideJobs?.Controller.Busy ?? false);

    private int Choices => Dialling ? 4 : Guest
        ? _lan!.Guest!.TryGetStatus(out var status) && status.Question.Length > 0 ? status.Options.Length : 0
        : Stage is { Kind: StageKind.Choice } stage ? stage.Options.Length : 0;

    // the dial of the display case is turned with the choice keys
    private bool Dialling => _session.StoryWorld.Heist?.PanelOf(Me) is { Game: HeistGame.Dial, Mine: true };

    private int ChoiceOf(InputEvent happened)
    {
        for (var i = 0; i < Math.Min(4, Choices); i++)
            if (_input.Pressed(happened, "choose_" + (i + 1))) return i;
        return -1;
    }

    /// <summary>Keys the map and the phone must leave alone.</summary>
    private bool MapKeysTaken(InputEvent happened) =>
        (_director?.Filming ?? false) || (_lan?.InLobby ?? false) || ChoiceOf(happened) >= 0 || (_activities?.CapturesMovement ?? false);

    /// <summary>
    /// On foot inside: a home, a shop, a hall or the room of a mission step. What stands or drives behind the walls is
    /// then not offered, and there is no car HUD or route on the floor.
    /// </summary>
    private bool UnderRoof => _inRoom || !_driving && ((_storyRoom?.Inside ?? false) || (_interiors?.Indoors ?? false) || _session.InHall(_walkX, _walkY));

    /// <summary>What E would do here; the prompt on screen and the key read the same.</summary>
    private (string Prompt, Action Do)? Action()
    {
        // at a lock E is for the lock, and only the lock's prompt shows
        if (!_driving && !Carried && (_interiors?.UsesInteract(Focus) ?? false)) return null;
        if (DrachtenAction() is { } ride) return ride;
        if (WaitAction() is { } wait) return wait;
        if (Guest) return FolkAction() ?? GuestAction();
        // boats and aircraft have their own keys and prompts
        if (_craft?.Active ?? false) return null;
        if (OnJourney) return RideSkip();
        if (FolkAction() is { } folk) return folk;
        if (OnTrain) return (T("ui.train.leave"), () => Send(new LeaveTrainCommand(Me)));
        if (OnBus) return (T("ui.bus.leave"), () => Send(new LeaveBusCommand(Me)));
        if (_guide.At(Focus)) return (T("ui.story.act"), () => Send(new StoryAct(Me)));
        if (_hall is not null) return HallAction();
        if (_driving)
        {
            if (Math.Abs(_speed) >= 1.5) return null;
            // wanted at the paint shop: E sprays the car instead of getting out
            if ((_session.Police.Status(Me).Stars > 0 || _session.Story.WaitsForRespray(Me)) && _session.PlaceCatalog.PaintBoothAt(_x, _y)) return Respray();
            return GarageStore() ?? Fuel() ?? (T("ui.exit"), Leave);
        }
        var at = Focus;
        if (!Carried && _session.SnackMachineAt(at.X, at.Y)) return (T("actions.vending"), () => Send(new VendingCommand(Me)));
        if (_session.PlaceCatalog.ShopAt(at.X, at.Y, 3) is { } shop && ShopAction(shop.Sub) is { } open) return open;
        if (HomeAction(at) is { } home) return home;
        if (_cityLife?.Action(at) is { } outing) return outing;
        if (PartsAction(at) is { } part) return part;
        if (ParkingAction(at) is { } parking) return parking;
        // the cars, trains and buses outside are not offered through a wall
        if (UnderRoof) return null;
        // in the middle of a game on foot the car next to it waits
        if (_session.Activities.RunOf(Me) is not null) return null;
        if (NearVehicle is { } near) return (T("ui.enter"), () => Enter(near));
        if (RackBikeAction(at) is { } rack) return rack;
        if (LineShiftAction(at) is { } shift) return shift;
        if (TakeAction(at) is { } take) return take;
        if (_session.Trains?.BoardableNear(at) is { } train) return (T("ui.train.board"), () => Send(new BoardTrainCommand(Me, train)));
        if (TicketAction(at) is { } ticket) return ticket;
        if (_session.Buses is { } buses)
        {
            var count = buses.Near(at, BusReachM, _busesNear);
            for (var i = 0; i < count; i++)
                if (_busesNear[i].AtStop)
                {
                    var id = _busesNear[i].Id;
                    return (T("ui.bus.board"), () => Send(new BoardBusCommand(Me, id)));
                }
            // at the sign without a bus: pick a destination on the map and ride there (fasttravellive.js)
            if (_session.Police.Status(Me).Stars == 0 && _nav is not null)
                foreach (var stop in buses.Stops)
                    if (at.DistanceTo(stop.Position) < 3)
                        return (T("ui.transit.from_stop"), () => _nav!.OpenMap());
        }
        return null;
    }

    private void Act() => Action()?.Do();

    // waiting for the story, on foot: wait for the night at the start of the step, or tap along with a hold
    private (string Prompt, Action Do)? WaitAction()
    {
        if (_driving || Carried || (_craft?.Active ?? false)) return null;
        if (_session.Story.MissionOf(Me) is null && _session.Story.Missing(Me) == "night"
            && _session.Story.CurrentStep(Me) is { Start: { } start } && start.Contains(Focus))
            return (T("ui.story.wait_tonight"), WaitForNight);
        if (_session.Story.CanHurry(Me, Focus))
            return (T("ui.story.hurry"), () => Send(new HurryStoryHold(Me)));
        return null;
    }

    private readonly Gde.Cutscenes.SkipHold _rideHold = new();

    // the key only starts the hold; the bar fills behind the prompt while it stays down
    private (string Prompt, Action Do) RideSkip()
    {
        var filled = (int)(_rideHold.Progress * 10);
        var bar = filled == 0 ? "" : " " + new string('▮', filled) + new string('▯', 10 - filled);
        return (T("ui.journey.skip") + bar, _rideHold.Press);
    }

    private void HoldRide(double delta)
    {
        var riding = (OnTrain || OnJourney) && !(_director?.Filming ?? false) && !(_hud?.MenuOpen ?? false);
        var down = _input.Held("dialogue_skip") || OnJourney && (_input.Held("foot_interact") || _input.Held("vehicle_interact"));
        if (_rideHold.StepRide(riding, down, delta)) Send(new SkipRideCommand(Me));
    }

    // at the front door of a waiting bus somebody can take the run over; boarding is at the other side
    private (string Prompt, Action Do)? RackBikeAction(WorldPos at) =>
        !Carried && _streamer.StandsNear(Gde.World.InstanceKind.BikeRack, at.X, at.Y, 1.8)
            ? (T("ui.bike.borrow"), () => Send(new BorrowRackBike(Me, at)))
            : null;

    private (string Prompt, Action Do)? LineShiftAction(WorldPos at)
    {
        if (_session.LineShifts is not { } shifts || _session.Buses is not { } buses || shifts.Status(Me) is not null) return null;
        var count = buses.Near(at, BusReachM, _busesNear);
        for (var i = 0; i < count; i++)
        {
            var bus = _busesNear[i];
            var front = new WorldPos(bus.Position.X + Math.Cos(bus.Heading) * 5, bus.Position.Y + Math.Sin(bus.Heading) * 5);
            if (bus.AtStop && at.DistanceTo(front) < 3.5)
            {
                // what the run is worth and how busy it is now (busdienstplan.js)
                var stops = bus.Id.Direction < 0 ? bus.Stop : bus.Line.Stops.Count - 1 - bus.Stop;
                if (stops <= 0) continue;
                var hour = _session.Clock.Hour;
                var busy = hour is >= 6.5 and < 9 or >= 15 and < 18.5 ? "spits" : hour < 6.5 ? "nacht" : hour >= 19 ? "rustig" : "gewoon";
                var prompt = string.Format(T("ui.bus.take_over"), stops, stops * (LineShiftSystem.PerStop + LineShiftSystem.PunctualBonus), T("ui.bus.busy." + busy));
                return (prompt, () => Send(new StartLineShift(Me, bus.Id)));
            }
        }
        return HaltShiftAction(buses, at);
    }

    // at a stop without a bus one starts a service of one's own: the line and direction whose next stop one faces
    private (string Prompt, Action Do)? HaltShiftAction(BusSystem buses, WorldPos at)
    {
        var facing = ArrowHeading();
        var (best, pick) = (double.MinValue, (Line: -1, Stop: 0, Direction: 1, Stops: 0));
        foreach (var stop in buses.Stops)
        {
            if (at.DistanceTo(stop.Position) > 4) continue;
            var line = buses.Lines[stop.Line];
            foreach (var direction in (ReadOnlySpan<int>)[1, -1])
            {
                var next = stop.Stop + direction;
                if (next < 0 || next >= line.Stops.Count) continue;
                var to = line.Route.At(line.Stops[next]).Position;
                var ahead = Math.Cos(Math.Atan2(to.Y - stop.Position.Y, to.X - stop.Position.X) - facing);
                if (ahead > best) (best, pick) = (ahead, (stop.Line, stop.Stop, direction, direction > 0 ? line.Stops.Count - 1 - stop.Stop : stop.Stop));
            }
        }
        if (pick.Line < 0) return null;
        var prompt = string.Format(T("ui.bus.start_halt"), pick.Stops, pick.Stops * (LineShiftSystem.PerStop + LineShiftSystem.PunctualBonus));
        return (prompt, () => Send(new StartHaltShift(Me, pick.Line, pick.Stop, pick.Direction)));
    }

    // a part of the home made car at your feet, or building it at a garage once you have all five
    private (string Prompt, Action Do)? PartsAction(WorldPos at)
    {
        var mask = _session.PartsCar.Mask(Me);
        if (Gde.Progress.PartsCarSystem.Within(mask, at.X, at.Y) is { } part)
            return (string.Format(T("progress.parts.take"), T(part.Name)), () => Send(new Gde.Progress.PickUpPart(Me)));
        if (Gde.Progress.PartsCarSystem.CanBuild(mask) && Gde.Parking.ParkingSystem.GarageNear(at.X, at.Y) is not null)
            return (T("progress.parts.build"), () => Send(new Gde.Progress.BuildPartsCar(Me)));
        return null;
    }

    private void WaitForNight() => Send(new ProposeTimeSkipCommand(Me, SkipKind.Wait, StoryFacts.NightFrom));

    private void ShowErrands() => Open(_errandPages);

    private Vehicle? NearVehicle
    {
        get
        {
            // the nearest one: parked vehicles stand close together
            Vehicle? best = null;
            var bestDistance = double.PositiveInfinity;
            foreach (var v in _session.Vehicles.Vehicles)
            {
                // a loose trailer has no seat and would hide the car next to it
                if (v.Spec.Seats == 0 || Math.Abs(_walkX - v.X) >= 3.5 || Math.Abs(_walkY - v.Y) >= 3.5) continue;
                var d = (v.X - _walkX) * (v.X - _walkX) + (v.Y - _walkY) * (v.Y - _walkY);
                if (d < bestDistance) (best, bestDistance) = (v, d);
            }
            return best;
        }
    }

    private void Leave()
    {
        if (MyVehicle is not { } mine) return;
        if (Godot.Input.GetConnectedJoypads().Any(pad => Godot.Input.GetJoyAxis(pad, Godot.JoyAxis.TriggerLeft) > 0.5f)
            && Math.Abs(mine.Speed) <= Gde.Vehicles.VehicleSystem.SwapStill)
        {
            Send(new Gde.Vehicles.SwapVehicle(Me));
            _audio?.PlayCarDoor(mine.Position);
            return;
        }
        Send(new ExitVehicle(Me));
        _audio?.PlayCarDoor(mine.Position);
    }

    private void Enter(Vehicle near)
    {
        Send(new EnterVehicle(Me, near.Id));
        _audio?.PlayCarDoor(near.Position);
        (_x, _y, _z, _heading) = (near.X, near.Y, near.Z, Math.PI / 2 - near.Heading);
        _ownPose.Reset();
    }

    private (string, Action) Respray() => (T("ui.respray"), () => Send(new ResprayCommand(Me)));

    private Action Chime(Action then) => () => { _audio?.PlaySfx("shop_door_chime"); then(); };

    private (string, Action)? ShopAction(string shop)
    {
        if (!_session.Economy.Catalog.Shops.TryGetValue(shop, out var counter)) return null;
        Action open = shop switch
        {
            "kapper" => () => Open(_barberPages),
            "kleding" => () =>
            {
                _clothesPages.Shop = _session.PlaceCatalog.AreaAt(Gde.Places.AreaLevel.Neighbourhood, Focus.X, Focus.Y) is { } hood ? "kleding:" + T(hood.Name) : "kleding";
                Open(_clothesPages);
            },
            _ => () => OpenCounter(shop),
        };
        // the counter rings its own door bell; the other two are shops too
        if (shop is "kapper" or "kleding") open = Chime(open);
        return (string.Format(T("ui.shop.open"), T(counter.Name)), open);
    }
}
