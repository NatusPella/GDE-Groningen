using Gde.Core;
using Gde.Economy;
using Gde.Environment;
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
    private const double BusReachM = 6, SafehouseReach = 5;

    private readonly Gde.Transit.BusView[] _busesNear = new Gde.Transit.BusView[16];
    private int? _vote;

    public override void _UnhandledInput(InputEvent happened)
    {
        if (_hud is null || !_ready) return;
        if (happened is InputEventMouseMotion motion)
        {
            if (Input.MouseMode != Input.MouseModeEnum.Captured) return;
            var (yaw, pitch) = _input.Look(motion);
            _cameraYaw += yaw;
            _cameraPitch = Math.Clamp(_cameraPitch + pitch, -0.1, 1.2);
            return;
        }
        if (happened is InputEventKey { Echo: true }) return;
        // the map, the phone and the screens handle their own input while open
        if ((_nav?.Capturing ?? false) || (_sheet?.Visible ?? false) || _counter.IsOpen) return;
        if (_input.Pressed(happened, "pause"))
        {
            if (_shop!.Open) _shop.Close();
            else if (!_hud.MenuOpen) _hud.OpenMenu();
        }
        else if (_hud.MenuOpen) return;
        else if (_shop!.Open)
        {
            if (happened is InputEventKey { Pressed: true } key) _shop.Press(key.PhysicalKeycode);
            else if (_input.Pressed(happened, "menu_cancel")) _shop.Close();
        }
        // the running activity also needs the releases, to charge a throw
        else if (!_activities!.HandleInput(happened)) Press(happened);
    }

    private void Press(InputEvent happened)
    {
        bool Is(string action) => _input.Pressed(happened, action);
        if (_vote is { } vote && (Is("activity_yes") || Is("activity_no")))
        {
            Send(new CastVoteCommand(Me, vote, Is("activity_yes")));
            _vote = null;
            return;
        }
        if (_craft!.Press(happened, Focus) || _sideJobs!.HandleInput(happened)) return;
        if (!_driving && !Carried && _interiors!.Press(happened)) return;
        if (Is(_driving ? "vehicle_interact" : "foot_interact")) Act();
        else if (Is("dialogue_skip")) _director?.Skip();
        else if (_driving && Is("vehicle_radio_prev")) _audio?.StepChannel(-1);
        else if (_driving && Is("vehicle_radio_next")) _audio?.StepChannel(1);
        else if (Is("achievements_toggle")) Open(_achievementPages);
        else if (Is("business_toggle")) Open(_businessPages);
        else if (Is(_driving ? "vehicle_use" : "foot_use") && _session.Story.CurrentStep(Me) is { } step) Send(new StartMission(Me, step.Id));
        else
            for (var i = 0; i < 4; i++)
                if (Is("choose_" + (i + 1))) Send(new ChooseOption(Me, i));
    }

    /// <summary>What E would do here; the prompt on screen and the key read the same.</summary>
    private (string Prompt, Action Do)? Action()
    {
        if (Guest) return GuestAction();
        // boats and aircraft have their own keys and prompts
        if (_craft?.Active ?? false) return null;
        if (OnTrain) return (T("ui.train.leave"), () => Send(new LeaveTrainCommand(Me)));
        if (OnBus) return (T("ui.bus.leave"), () => Send(new LeaveBusCommand(Me)));
        if (_guide.At(Focus)) return (T("ui.story.act"), () => Send(new StoryAct(Me)));
        if (_driving)
        {
            if (Math.Abs(_speed) >= 1.5) return null;
            // wanted at the paint shop: E sprays the car instead of getting out
            if (_session.Police.Status(Me).Stars > 0 && _session.PlaceCatalog.ShopAt(_x, _y, 8) is { Sub: "spuit" }) return Respray();
            return (T("ui.exit"), Leave);
        }
        var at = Focus;
        if (_session.PlaceCatalog.ShopAt(at.X, at.Y, 3) is { } shop && ShopAction(shop.Sub) is { } open) return open;
        var sites = _session.PlaceCatalog.Sites;
        if (sites.Nearest(SiteSet.Of(SiteKind.Safehouse), at.X, at.Y, SafehouseReach) >= 0)
            return (string.Format(T("ui.shop.open"), T("wardrobeui.closet.title")), () => Open(_closetPages));
        if (NearVehicle is { } near) return (T("ui.enter"), () => Enter(near));
        if (_session.Trains?.BoardableNear(at) is { } train) return (T("ui.train.board"), () => Send(new BoardTrainCommand(Me, train)));
        if (_session.Buses is { } buses)
        {
            var count = buses.Near(at, BusReachM, _busesNear);
            for (var i = 0; i < count; i++)
                if (_busesNear[i].AtStop)
                {
                    var id = _busesNear[i].Id;
                    return (T("ui.bus.board"), () => Send(new BoardBusCommand(Me, id)));
                }
        }
        return null;
    }

    private void Act() => Action()?.Do();

    // a guest only knows what the host shows: the vehicles around it and its own story step
    private (string Prompt, Action Do)? GuestAction()
    {
        var guest = _lan!.Guest!;
        if (guest.TryGetMyVehicle(out var mine))
            return Math.Abs(mine.Speed) < 1.5 ? (T("ui.exit"), () => Send(new ExitVehicle(Me))) : null;
        if (guest.TryGetVehicleNear(_walkX, _walkY, out var near))
            return (T("ui.enter"), () => Send(new EnterVehicle(Me, near.Id)));
        if (guest.TryGetStatus(out var status) && status.Target is { } target && target.DistanceTo(Focus) < 5)
            return (T("ui.story.act"), () => Send(new StoryAct(Me)));
        return null;
    }

    private void WaitForNight() => Send(new ProposeTimeSkipCommand(Me, SkipKind.Wait, StoryFacts.NightFrom));

    /// <summary>The optional steps the player has come by; picking a finished one does nothing.</summary>
    private void ShowErrands()
    {
        var steps = _session.StoryContent.Steps;
        var reached = _session.Story.CurrentStep(Me) is { } current ? _session.StoryContent.IndexOf(current.Id) : steps.Length;
        var choices = new List<(string, Action)> { (T("ui.story.main"), () => Pick(null)) };
        for (var i = 0; i < Math.Min(reached + 1, steps.Length); i++)
        {
            var step = steps[i];
            if (step.Optional) choices.Add((T(new TextKey(step.Title)), () => Pick(step.Id)));
        }
        _shop!.Show(T("ui.story.errands"), T("ui.story.errands_footer"), choices);
        Input.MouseMode = Input.MouseModeEnum.Captured;
    }

    private void Pick(string? step)
    {
        Send(new PickStoryStep(Me, step));
        _shop!.Close();
    }

    private Vehicle? NearVehicle
    {
        get
        {
            foreach (var v in _session.Vehicles.Vehicles)
                if (Math.Abs(_walkX - v.X) < 3.5 && Math.Abs(_walkY - v.Y) < 3.5) return v;
            return null;
        }
    }

    private void Leave()
    {
        if (MyVehicle is not { } mine) return;
        Send(new ExitVehicle(Me));
        _audio?.PlayCarDoor(mine.Position);
    }

    private void Enter(Vehicle near)
    {
        Send(new EnterVehicle(Me, near.Id));
        _audio?.PlayCarDoor(near.Position);
        (_x, _y, _z, _heading) = (near.X, near.Y, near.Z, Math.PI / 2 - near.Heading);
        (_previousX, _previousY, _previousHeading) = (_x, _y, _heading);
    }

    private (string, Action) Respray() => (T("ui.respray"), () => Send(new ResprayCommand(Me)));

    private (string, Action)? ShopAction(string shop)
    {
        if (shop == "spuit") return Respray();
        if (shop == "kapper") return (string.Format(T("ui.shop.open"), T("economy.shop.kapper.name")), () => Open(_barberPages));
        if (shop is not ("kleding" or "kapper") && _session.Economy.Catalog.Shops.TryGetValue(shop, out var counter))
            return (string.Format(T("ui.shop.open"), T(counter.Name)), () => OpenCounter(shop));
        var goods = Goods(shop).ToList();
        if (goods.Count == 0) return null;
        var name = T($"economy.shop.{shop}.name");
        return (string.Format(T("ui.shop.open"), name), () => _shop!.Show(name, T("ui.shop.footer"), goods));
    }

    private IEnumerable<(string Line, Action Chosen)> Goods(string shop)
    {
        var catalog = _session.Economy.Catalog;
        foreach (var item in catalog.Items.Values)
            if (item.Shops.Contains(shop))
                yield return (string.Format(T("ui.shop.line"), T(item.Name), item.Price), () => Send(new BuyCommand(Me, shop, item.Id)));
        foreach (var vehicle in catalog.Vehicles.Values)
            if (vehicle.Shop == shop)
                yield return (string.Format(T("ui.shop.line"), T(vehicle.Name), vehicle.Price), () => Send(new BuyCommand(Me, shop, vehicle.Id)));
        if (shop != "kleding") yield break;
        var wardrobe = _session.Wardrobe;
        foreach (var piece in wardrobe.Stock(shop))
        {
            if (wardrobe.Catalog.Parse(piece) is not { } parsed) continue;
            var label = $"{T(parsed.Item.Name)} ({T($"wardrobe.color.{parsed.Color}")})";
            yield return (string.Format(T("ui.shop.line"), label, wardrobe.Price(piece, shop)), () => Send(new BuyClothesCommand(Me, shop, [piece])));
        }
    }
}
