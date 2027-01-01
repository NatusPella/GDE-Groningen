using Gde.Game.Audio;
using Gde.Game.Characters;
using Gde.Game.Controls;
using Gde.Core;
using Gde.Game.Ui;
using Gde.Interiors;
using Godot;

namespace Gde.Game.Interiors;

/// <summary>
/// The interiors on screen and under the keys for one local player: at most two built at a time, walking through
/// an open door, the burglary keys, prompt, notices and the lock bar. Everything goes to the simulation as a command.
/// </summary>
public sealed partial class InteriorController : Node3D
{
    private const double BuildAt = 20, DropAt = 32;
    private const int MaxViews = 2;

    private readonly Simulation _simulation;
    private readonly InteriorSystem _system;
    private readonly InteriorSurroundings _surroundings;
    private readonly PlanTable _table;
    private readonly Texts _texts;
    private readonly PlayerId _me;
    private readonly List<InteriorView> _views = [];
    private readonly List<long> _near = [];
    private readonly Label _prompt = Line(-250), _notice = Line(-290);
    private readonly ColorRect _bar = new() { Color = new Color(0, 0, 0, 0.6f), Size = new Vector2(400, 18), Visible = false };
    private readonly ColorRect _zone = new() { Color = new Color(0.2f, 0.7f, 0.3f) };
    private readonly ColorRect _ticker = new() { Color = Colors.White, Size = new Vector2(4, 18) };
    private readonly ColorRect _meter = new() { Color = new Color(0, 0, 0, 0.6f), Size = new Vector2(400, 10), Visible = false };
    private readonly ColorRect _meterFill = new() { Color = new Color(0.9f, 0.7f, 0.2f) };
    private readonly Label _meterLine = Line(-385);
    private readonly Label _list = Line(-445);

    /// <summary>The day of the game clock, for what Sjabbe looks for.</summary>
    public Func<int> Day { get; set; } = () => 1;
    // the floor chosen on the lift panel, or -1 for the next one up
    private int _chosen = -1;
    private bool _zoned;
    private double _dingIn;
    private double _noticeLeft, _scan;
    private bool _sneaking;
    private const long Figures = 9_200_000_000;
    private const double AtTheWay = 1.1;
    private CharacterRenderer? _people;
    private (long Building, int Level) _floor;
    private (long Building, int Level) _toldFloor;

    public InteriorController(Simulation simulation, InteriorSystem system, InteriorSurroundings surroundings, InteriorContent content, Texts texts, PlayerId me)
    {
        (_simulation, _system, _surroundings, _table, _texts, _me) = (simulation, system, surroundings, content.Plans, texts, me);
    }

    /// <summary>The "show violence and blood" setting (constitution 6d).</summary>
    public bool ShowViolence { get; set; } = true;

    private HallsView? _halls;

    /// <summary>The hour of the game clock, for how busy a room is.</summary>
    public Func<double> Hour { get; set; } = () => 12;

    /// <summary>Terrain height at a world position: a ground floor lies on the ground at its front door.</summary>
    public Func<double, double, double> Ground { get; set; } = (_, _) => 0;

    /// <summary>The setting "Kleine dingen binnen", for the next building drawn.</summary>
    public bool Detail { get; set; } = true;

    private double FloorOf(InteriorPlan plan) => Ground(plan.Door.X, plan.Door.Y);
    /// <summary>Where the boxes go in which the city is not drawn (TileStreamer.Cut).</summary>
    public Action<Vector4[], Vector4[], int>? Cut { get; set; }

    /// <summary>The floor of the museum the viewer is on: -1 under water, 1 in the tower, else 0.</summary>
    public int MuseumStorey
    {
        set
        {
            if (_halls is not null) _halls.Storey = value;
        }
    }

    /// <summary>The floor of the room or hall somebody stands on, or null outside.</summary>
    public double? FloorAt(double x, double y)
    {
        if (Inside is { } plan) return FloorOf(plan) + 0.02;
        return _surroundings.Buildings.Halls.At(x, y) is { } hall ? Ground(hall.X, hall.Y) + 0.03 : null;
    }

    // anybody of the group, on foot or at the wheel
    private bool GarageWanted()
    {
        var players = _simulation.Players;
        for (var i = 0; i < players.Count; i++)
            if (players[i].Connected && Gde.Vehicles.HomeGaragePlan.OpensFor(players[i].Position.X, players[i].Position.Y)) return true;
        return false;
    }

    public override void _Ready()
    {
        AddChild(_halls = new HallsView(_surroundings.Buildings.Halls, (x, y) => Ground(x, y))
        {
            Cut = (a, b, n) => Cut?.Invoke(a, b, n), GarageOpen = GarageWanted,
        });
        var layer = new CanvasLayer();
        AddChild(layer);
        layer.AddChild(_prompt);
        layer.AddChild(_notice);
        _prompt.AutowrapMode = TextServer.AutowrapMode.WordSmart; // an info board is a long line
        layer.AddChild(_bar);
        layer.AddChild(_meter);
        _meter.AddChild(_meterFill);
        layer.AddChild(_meterLine);
        layer.AddChild(_list);
        _list.AutowrapMode = TextServer.AutowrapMode.WordSmart;
        // the job and the meter on plates of their own, above the notice and the prompt: bare over a pale floor they cannot be read
        UiZones.Adopt(_list, UiZone.Bottom);
        UiZones.Adopt(_meterLine, UiZone.Bottom);
        _meter.CustomMinimumSize = _meter.Size;
        _zoned = UiZones.Adopt((Control)_meter, UiZone.Bottom);
        UiZones.Adopt(_notice, UiZone.Bottom);
        UiZones.Adopt(_prompt, UiZone.Bottom);
        _bar.AddChild(_zone);
        _bar.AddChild(_ticker);
    }

    /// <summary>Plays a sound of the lift for this player only.</summary>
    public Action<string>? Sfx { get; set; }

    // the to-do list inside a home that was broken into (#1677)
    private void JobList()
    {
        _list.Visible = false;
        if (Inside is not { IsHome: true } plan) return;
        var flat = Current is { } drawn ? Flat(drawn) : 0;
        if (!_system.BrokenOpen(plan.Building, flat) || Current is { Level: > 0 } && flat == 0) return;
        var (left, total, quiet) = _system.Job(plan.Building, flat);
        if (total == 0) return;
        var wish = _system.Rules.Wish(Day());
        _list.Visible = true;
        _list.Text = string.Format(Text("interiors.list"), left, total, Text(quiet ? "interiors.list.quiet" : "interiors.list.noticed"))
            + "\n" + string.Format(Text("interiors.list.wish"), Text("interiors.item." + wish.Id), _system.Rules.Data.WishBonus);
    }

    // how close the resident of this home is to seeing, calling or waking (#1677)
    private void Meter()
    {
        BurglaryMeter? meter = null;
        if (Inside is { } plan)
        {
            var drawn = Current;
            var flat = drawn is null ? 0 : Flat(drawn);
            if ((drawn is null || drawn.Level == 0 || flat > 0) && _system.TryGetResident(plan.Building, out var resident, out _, flat)
                && !_system.Appeased(_me, plan.Building, flat))
                meter = _system.Rules.Meter(resident);
        }
        _meter.Visible = _meterLine.Visible = meter is not null;
        if (meter is not { } m) return;
        var screen = GetViewport().GetVisibleRect().Size;
        if (!_zoned) _meter.Position = new Vector2((screen.X - _meter.Size.X) / 2, screen.Y - 352);
        _meterFill.Size = new Vector2((float)m.Fill * _meter.Size.X, _meter.Size.Y);
        // colour is never the only sign: the line says what happens
        _meterFill.Color = m.Seconds > 0 || m.Fill >= 0.66 ? new Color(0.85f, 0.25f, 0.2f) : new Color(0.9f, 0.7f, 0.2f);
        _meterLine.Text = string.Format(Text(m.Line.Id), m.Seconds);
    }

    private static Label Line(float fromBottom)
    {
        var label = new Label
        {
            AnchorLeft = 0, AnchorRight = 1, AnchorTop = 1, AnchorBottom = 1, OffsetTop = fromBottom, OffsetBottom = fromBottom + 30,
            HorizontalAlignment = HorizontalAlignment.Center,
        };
        label.ThemeTypeVariation = "WorldLabel";
        return label;
    }

    private InteriorPlan? Inside => _system.InsideOf(_me) is var id and not 0 ? _surroundings.Plan(id) : null;

    public bool Indoors => Inside is not null;

    /// <summary>Where the stairs or the lift of the building stand, for --open=lift.</summary>
    public WorldPos? WayAt => Current is { Floors.Way: not WayUp.None } view ? view.Plan.Frame.ToWorld(view.Floors.U, view.Floors.V) : null;

    /// <summary>What the rain is heard through inside the building this player is in, or null outside one.</summary>
    public Audio.RainScene? RainAt(double x, double y)
    {
        if (Inside is not { } plan) return null;
        var (u, v) = plan.Frame.ToLocal(x, y);
        var level = Current?.Level ?? 0;
        var levels = Current?.Floors.Levels.Length ?? 1;
        var kind = plan.Variant ?? plan.Kind;
        static double To(double u, double v, double at, double deep) => Math.Sqrt((u - at) * (u - at) + (v - deep) * (v - deep));
        // without baked windows they are taken to run along the whole facade
        var window = Math.Abs(v);
        if (plan.Baked?.Windows is { Count: > 0 } panes)
        {
            window = Audio.RainScene.Far;
            foreach (var pane in panes) window = Math.Min(window, To(u, v, Math.Clamp(u, pane.U0, pane.U1), 0));
        }
        // the doors that stand open: the front one, and the back one of a home
        var door = Audio.RainScene.Far;
        if (level == 0 && _system.DoorOpen(_me, plan))
        {
            door = To(u, v, 0, 0);
            if (plan.Back is var (bu, bv)) door = Math.Min(door, To(u, v, bu, bv));
        }
        var thin = kind is "garage" or "magazijn" or "schuur" or "kas";
        return new Audio.RainScene
        {
            Spot = kind is "kerk" or "station" ? Audio.RainSpot.Hall : Audio.RainSpot.Room,
            Window = window, Door = door, Depth = Math.Max(0, v),
            UnderRoof = thin || kind == "boerderij" || level > 0 && level == levels - 1, ThinRoof = thin,
        };
    }

    /// <summary>The sort of room this player is in, for its sound.</summary>
    public string? RoomKind => Inside is { } plan ? (Audio.Soundscape.RoomTone(plan.Variant).MusicHz != Audio.Soundscape.RoomTone(null).MusicHz ? plan.Variant : plan.Kind) : null;

    /// <summary>Call every frame with the walking position (world metres) and the floating origin.</summary>
    public void Update(double delta, double x, double y, double originX, double originY, bool onFoot)
    {
        if ((_scan -= delta) <= 0)
        {
            _scan = 0.25;
            Stream(x, y);
        }
        foreach (var view in _views)
        {
            view.Place(originX, originY, FloorOf(view.Plan));
            view.Sync(_system, _system.DoorOpen(_me, view.Plan), ShowViolence);
        }
        _halls!.Update(x, y, originX, originY);
        CutCity(originX, originY);
        DrawPeople(delta, originX, originY);
        var sneak = onFoot && GameInput.Shared.Held("foot_sneak");
        if (sneak != _sneaking) Post(new SetSneaking(_me, _sneaking = sneak));
        if ((_noticeLeft -= delta) <= 0) _notice.Text = "";
        if (_dingIn > 0 && (_dingIn -= delta) <= 0) Sfx?.Invoke("elevator_ding");
        Meter();
        JobList();
        Prompt(new WorldPos(x, y), onFoot);
    }

    // everybody inside the built interiors: staff, visitors and the resident
    private readonly List<(double A, double B)> _openings = [];

    /// <summary>How many customers the turnover of today is worth in this building; only for a shop of this player.</summary>
    public Func<long, int>? OwnCustomers { get; set; }

    // extra customers on free floor, more than a metre apart and not in the doorway (interiorcustomers.js)
    private void Customers(InteriorView view, DoorFrame frame)
    {
        if (view.Level != 0 || OwnCustomers?.Invoke(view.Plan.Building) is not (> 0 and var wanted)) return;
        var have = view.Walkers.All.Count(w => !w.Person.Staff);
        var random = new Random(unchecked((int)view.Plan.Seed));
        var hall = view.Layout.Hall;
        for (var tries = 0; have < wanted && tries < 80; tries++)
        {
            double u = hall.U0 + random.NextDouble() * (hall.U1 - hall.U0), v = hall.V0 + 1.6 + random.NextDouble() * Math.Max(0, hall.V1 - hall.V0 - 1.6);
            if (!view.Layout.Free(u, v)) continue;
            have++;
            Figure(Figures - 1000 - (long)(view.Plan.Seed % 100_000) * 10 - have, frame.ToWorld(u, v), FloorOf(view.Plan), frame,
                random.NextDouble() - 0.5, random.NextDouble() - 0.5, 0, random.Next(100_000), CharacterAction.LookAround);
        }
    }

    private void DrawPeople(double delta, double originX, double originY)
    {
        if (_people is null) AddChild(_people = CharacterRenderer.Create());
        var inside = _system.InsideOf(_me);
        if (_floor.Building != inside) _floor = (inside, inside == 0 ? 0 : _system.LevelOf(_me));
        // the others have to know which floor this is, to see each other
        if (_floor != _toldFloor && inside != 0) Post(new SetFloor(_me, (_toldFloor = _floor).Level));
        if (inside == 0) _toldFloor = default;
        _people.Begin();
        for (var v = 0; v < _views.Count; v++)
        {
            var view = _views[v];
            view.Show(view.Plan.Building == _floor.Building ? _floor.Level : 0);
            view.Walkers.Step(delta);
            var frame = view.Plan.Frame;
            var accent = new Color(view.Layout.Palette.Accent);
            var all = view.Walkers.All;
            Customers(view, frame);
            // from the street only who is seen through the door or a window
            var outside = view.Plan.Building != inside && view.Plan.Baked is not null;
            var (eyeU, eyeV) = (0.0, 0.0);
            _openings.Clear();
            if (outside && GetViewport().GetCamera3D() is { } eye)
            {
                (eyeU, eyeV) = frame.ToLocal(eye.GlobalPosition.X + originX, eye.GlobalPosition.Z + originY);
                var door = view.Plan.Baked!.DoorWidth / 2;
                _openings.Add((-door, door));
                foreach (var window in view.Plan.Baked.Windows) _openings.Add((window.U0, window.U1));
            }
            for (var i = 0; i < all.Count; i++)
            {
                var w = all[i];
                if (outside && !Gde.Ui.InteriorSight.Through(_openings, eyeU, eyeV, w.U, w.V)) continue;
                var id = Figures + (long)(view.Plan.Seed % 100_000) * 1000 + view.Level * 100 + i;
                var seed = (int)((view.Plan.Seed + (ulong)(view.Level * 31 + i) * 7919) % 100_000);
                if (w.Person.Staff) _people.Dress(id, accent, new Color("2a2f3a"));
                var action = w.Sitting ? CharacterAction.Sit : w.Talking ? CharacterAction.Talk : CharacterAction.Move;
                var at = frame.ToWorld(w.U, w.V);
                Figure(id, at, FloorOf(view.Plan), frame, w.Du, w.Dv, w.Moving, seed, action);
            }
            if ((view.Level == 0 || Flat(view) > 0) && _system.TryGetResident(view.Plan.Building, out var resident, out var spot, Flat(view)))
            {
                // asleep is not knocked out: the sleeper sits in the armchair, the knockdown is for who was struck
                var pose = resident.State switch { ResidentState.Down => CharacterAction.Down, ResidentState.Asleep => CharacterAction.Sit, _ => CharacterAction.Move };
                Figure(Figures - 1 - v, spot, FloorOf(view.Plan), frame, 0, -1, 0, (int)(view.Plan.Seed % 100_000), pose);
            }
        }
        if (GetViewport().GetCamera3D() is { } camera) _people.Draw(1, originX, originY, camera, delta);
    }

    private void Figure(long id, WorldPos at, double floor, DoorFrame frame, double du, double dv, double speed, int seed, CharacterAction action)
    {
        var heading = Math.Atan2(frame.Ty * du - frame.Ny * dv, frame.Tx * du - frame.Nx * dv);
        var position = new WorldPos(at.X, at.Y, floor + 0.02);
        _people!.Set(id, position, heading, speed, seed, action: action);
    }

    /// <summary>Puts the walking player somewhere in the same building, such as just inside an apartment.</summary>
    public Action<WorldPos>? Step { get; set; }

    private InteriorView? Current => _views.Find(v => v.Plan.Building == _system.InsideOf(_me));

    // the apartment on the drawn floor, 0 on a floor or a gallery
    private static int Flat(InteriorView view) => view.Floors.Gallery(view.Level) >= 0 ? view.Level : 0;

    // the numbered door at hand on a gallery, as the level of the apartment behind it, or 0
    private static int DoorAt(InteriorView view, WorldPos at)
    {
        var (u, v) = view.Plan.Frame.ToLocal(at.X, at.Y);
        return view.Floors.Gallery(view.Level) < 0 && view.Floors.BellAt(view.Level, u, v) is { } door
            && view.Floors.Apartment(view.Floors.FloorNumber(view.Level), door.Number) is var home and > 0 ? home : 0;
    }

    private void IntoFlat(InteriorView view, int home)
    {
        _floor = (view.Plan.Building, home);
        Post(new EnterFlat(_me, home));
        if (view.Floors.Levels[home].Use.Find(s => s.Id == "gang") is { } inside) Step?.Invoke(view.Plan.Frame.ToWorld(inside.U, inside.V));
    }

    // ringing at a front door on a gallery, or leaving the home behind it
    private bool ThroughDoor(WorldPos at)
    {
        if (Current is not { } view) return false;
        var (u, v) = view.Plan.Frame.ToLocal(at.X, at.Y);
        var floors = view.Floors;
        if (floors.Gallery(view.Level) is var gallery and >= 0)
        {
            var number = floors.Baked![view.Level].Apartment;
            if (view.Layout.Use.Find(s => s.Id == "gang") is not { } exit || Math.Abs(u - exit.U) > exit.Reach || Math.Abs(v - exit.V) > exit.Reach) return false;
            _floor = (view.Plan.Building, gallery);
            Post(new LeaveFlat(_me));
            if (floors.Levels[gallery].Use.Find(s => s.Id == "aanbellen" && s.Number == number) is { } bell) Step?.Invoke(view.Plan.Frame.ToWorld(bell.U, bell.V));
            return true;
        }
        if (floors.BellAt(view.Level, u, v) is not { } door) return false;
        var floor = floors.FloorNumber(view.Level);
        // a lock that was broken stands open for everybody
        if (DoorAt(view, at) is var broken and > 0 && _system.BrokenOpen(view.Plan.Building, broken))
        {
            IntoFlat(view, broken);
            return true;
        }
        var answer = view.Plan.Variant == "hotel"
            ? FlatAccess.HotelRoom(view.Plan.Seed, floor, door.Number)
            : FlatAccess.Ring(view.Plan.Seed, floor, door.Number, _surroundings.Hour);
        _notice.Text = Text("interiors.bell." + answer.ToString().ToLowerInvariant());
        _noticeLeft = 4;
        if (answer is not (DoorAnswer.Open or DoorAnswer.Cleaning) || floors.Apartment(floor, door.Number) is not (var home and >= 0)) return true;
        IntoFlat(view, home);
        return true;
    }

    // near the stairs or the lift of the building the player is in; not while burgling it
    private InteriorView? AtWay(WorldPos at)
    {
        var view = _views.Find(v => v.Plan.Building == _system.InsideOf(_me));
        if (view is null || view.Floors.Way == WayUp.None || view.Floors.Gallery(view.Level) >= 0 || _system.BrokenOpen(view.Plan.Building)
            || _system.TryGetPick(_me, out _, out _, out _, out _, out _)) return null;
        var (u, v) = view.Plan.Frame.ToLocal(at.X, at.Y);
        return Math.Abs(u - view.Floors.U) <= AtTheWay && Math.Abs(v - view.Floors.V) <= AtTheWay ? view : null;
    }

    /// <summary>Builds the two nearest interiors within reach, one per scan so no frame does two.</summary>
    private void Stream(double x, double y)
    {
        var here = new WorldPos(x, y);
        for (var i = _views.Count - 1; i >= 0; i--)
        {
            if (_views[i].Plan.Door.DistanceTo(here) <= DropAt || _views[i].Plan.Building == _system.InsideOf(_me)) continue;
            _views[i].QueueFree();
            _views.RemoveAt(i);
        }
        _surroundings.Buildings.Near(x, y, _near);
        // the room one stands in first, however far its door is: after a load it is not built yet
        var best = Inside is { } own && Current is null ? own : null;
        var bestDistance = BuildAt;
        var planned = 0;
        foreach (var id in _near)
        {
            if (best is not null && best.Building == _system.InsideOf(_me)) break;
            if (_surroundings.Plan(id) is not { } plan) continue;
            var d = plan.Door.DistanceTo(here);
            if (d < bestDistance && _views.All(v => v.Plan.Building != id)) (best, bestDistance) = (plan, d);
            if (++planned > 200) break;
        }
        if (best is null || !InteriorWalking.MakeRoom(_views.ConvertAll(v => v.Plan), best, here, _system.InsideOf(_me), MaxViews, out var drop)) return;
        if (drop is not null && _views.Find(v => v.Plan.Building == drop.Building) is { } gone)
        {
            gone.QueueFree();
            _views.Remove(gone);
        }
        var height = _surroundings.Buildings.Info(best.Building)?.Height ?? 0;
        var view = new InteriorView(best, _table, InteriorFloors.For(_table, best, height), _surroundings.Buildings.Baked, Detail) { Hour = Hour() };
        view.Show(0);
        _views.Add(view);
        AddChild(view);
    }

    /// <summary>
    /// Walking: true when the interiors decide this step (inside, or in an open doorway), and then x and y are
    /// already updated or left alone. False means the outside world decides.
    /// </summary>
    public bool TryMove(ref double x, ref double y, double dx, double dy)
    {
        var inside = Inside;
        if (inside is null && _surroundings.Buildings.Halls.Step(x, y, x + dx, y + dy) is { } allowed)
        {
            if (allowed) (x, y) = (x + dx, y + dy);
            return true;
        }
        foreach (var view in _views)
        {
            var plan = view.Plan;
            if (inside is not null && plan.Building != inside.Building) continue;
            // whoever is in may always walk about and out again, whatever the door says meanwhile
            if (inside is null && !_system.DoorOpen(_me, plan)) continue;
            var layout = view.Layout;
            if (inside is not null)
            {
                var (u0, v0) = plan.Frame.ToLocal(x, y);
                // already out on the street, before the doorway: the world decides again
                if (v0 < -InteriorPlan.DoorStep)
                {
                    Post(new LeaveBuilding(_me));
                    return false;
                }
                var (tu, tv) = plan.Frame.ToLocal(x + dx, y + dy);
                var (mu, mv) = InteriorWalking.Move(layout, u0, v0, tu - u0, tv - v0, view.Level);
                var to = plan.Frame.ToWorld(mu, mv);
                (x, y) = (to.X, to.Y);
                if (mv < 0) Post(new LeaveBuilding(_me));
                return true;
            }
            var (u, v) = plan.Frame.ToLocal(x + dx, y + dy);
            var doorway = InteriorWalking.InDoorway(layout, u, v, view.Level);
            if (!(doorway || (v >= 0 && layout.Free(u, v) && plan.Frame.ToLocal(x, y).V > -InteriorPlan.DoorStep))) continue;
            if (!doorway && (!layout.Free(u, v) || view.Level > 0 && v < layout.Hall.V0 + Layout.Radius)) return true;
            (x, y) = (x + dx, y + dy);
            if (v > 0) Post(new EnterBuilding(_me, plan.Building));
            return true;
        }
        return inside is not null;
    }

    /// <summary>How far the camera may hang behind a sitter, and how much higher (SitCamera).</summary>
    public (double Longest, double Lift) Sitting { get; set; } = (double.PositiveInfinity, 0);

    /// <summary>The free seat in reach on the drawn floor, in world coordinates, with the floor under it.</summary>
    public (double X, double Y, double Heading, double Height, SeatKind Kind)? Seat(double x, double y, double reach)
    {
        if (Current is not { } view) return null;
        var frame = view.Plan.Frame;
        var (u, v) = frame.ToLocal(x, y);
        (double X, double Y, double Heading, double Height, SeatKind Kind)? best = null;
        var closest = reach * reach;
        foreach (var seat in InteriorSeats.Of(view.Layout))
        {
            var (su, sv) = seat.Nearest(u, v);
            var d = (su - u) * (su - u) + (sv - v) * (sv - v);
            if (d > closest) continue;
            var at = frame.ToWorld(su, sv);
            // somebody of the house sits there already
            if (view.Walkers.All.Any(w => w.Sitting && (w.U - su) * (w.U - su) + (w.V - sv) * (w.V - sv) < 0.25)) continue;
            // the heading as the walker turns: 0 towards +y, clockwise seen from above
            var heading = Math.Atan2(frame.Tx * seat.FaceU - frame.Nx * seat.FaceV, frame.Ty * seat.FaceU - frame.Ny * seat.FaceV);
            (best, closest) = ((at.X, at.Y, heading, seat.Height, seat.Kind), d);
        }
        return best;
    }

    /// <summary>Camera inside a room: behind the player but never through the walls. Positions relative to the origin.</summary>
    public bool Camera(double x, double y, double originX, double originY, double yaw, out Vector3 position, out Vector3 target)
    {
        (position, target) = (default, default);
        if (Inside is not { } plan) return HallCamera(x, y, originX, originY, yaw, out position, out target);
        var arm = Math.Min(3, Sitting.Longest);
        var (u, v) = plan.Frame.ToLocal(x - Math.Sin(yaw) * arm, y - Math.Cos(yaw) * arm);
        var hall = plan.Layout.Hall;
        (u, v) = (Math.Clamp(u, hall.U0 + 0.15, hall.U1 - 0.15), Math.Clamp(v, hall.V0 + 0.15, hall.V1 - 0.15));
        var height = Math.Min(2.4, plan.Layout.Height - 0.2) + Sitting.Lift;
        if (Current is { } view)
        {
            // never inside a wall or behind a tall shelf: closer to the player instead
            var (pu, pv) = plan.Frame.ToLocal(x, y);
            var head = new Vector3((float)pu, 1.5f, (float)pv);
            var line = new Vector3((float)u, (float)height, (float)v) - head;
            if (view.Reach(head, head + line) is var free and < 1)
            {
                var seen = head + line * Math.Clamp(free - 0.2f / line.Length(), Math.Min(1, 0.7f / line.Length()), 1);
                (u, v, height) = (seen.X, seen.Z, seen.Y + 0.25);
            }
        }
        // pushed up against a wall it comes down too: looking steeply from close by, whoever stands beside you seems to
        // topple over at the edge of the picture
        var (mu, mv) = plan.Frame.ToLocal(x, y);
        height = Math.Min(height, 1.2 + Math.Max(0.55, 0.45 * Math.Sqrt((u - mu) * (u - mu) + (v - mv) * (v - mv))) + Sitting.Lift);
        var at = plan.Frame.ToWorld(u, v);
        var floor = FloorOf(plan);
        position = new Vector3((float)(at.X - originX), (float)(floor + height), (float)(at.Y - originY));
        target = new Vector3((float)(x - originX), (float)(floor + 1.2), (float)(y - originY));
        return true;
    }

    // in a hand made hall the camera stays in the same room
    private bool HallCamera(double x, double y, double originX, double originY, double yaw, out Vector3 position, out Vector3 target)
    {
        (position, target) = (default, default);
        var room = _surroundings.Buildings.Halls.At(x, y)?.Rooms.FirstOrDefault(r => r.Has(x, y));
        if (room is null) return false;
        var back = Math.Min(4.0, Sitting.Longest);
        while (back > 0.4 && !room.Has(x - Math.Sin(yaw) * back, y - Math.Cos(yaw) * back, 0.15)) back -= 0.2;
        position = new Vector3((float)(x - Math.Sin(yaw) * back - originX), (float)(Math.Min(2.6, room.Height - 0.2) + Sitting.Lift), (float)(y - Math.Cos(yaw) * back - originY));
        target = new Vector3((float)(x - originX), 1.2f, (float)(y - originY));
        return true;
    }

    /// <summary>A press on foot. True when the interiors used it.</summary>
    public bool Press(InputEvent happened)
    {
        var input = GameInput.Shared;
        bool Is(string action) => input.Pressed(happened, action);
        var me = _simulation.Find(_me);
        if (me is null) return false;
        var inside = Inside;
        if (inside is not null)
        {
            // the lock of an apartment: E or F presses the pins, F starts on a numbered door
            var picking = _system.TryGetPick(_me, out _, out _, out _, out _, out _);
            if (picking && (Is("foot_interact") || Is("foot_use"))) return Do(new PressLockPick(_me));
            if (Is("foot_use") && Current is { } block && DoorAt(block, me.Position) is var flat and > 0 && _system.CanBurgleFlat(_me, block.Plan, flat))
                return Do(new StartLockPick(_me, block.Plan.Building, flat));
            if (Current is { } gallery && DoorAt(gallery, me.Position) is var home and > 0 && _system.CanBurgleFlat(_me, gallery.Plan, home))
            {
                if (Is("foot_strike")) return Do(new KickDoor(_me, gallery.Plan.Building, home));
                // the shot belongs to the weapon, as at a front door
                if (Is("foot_attack")) Post(new ShootLock(_me, gallery.Plan.Building, home));
            }
            if (AtWay(me.Position) is { } way)
            {
                var lift = way.Floors.Way == WayUp.Lift;
                if (lift && Is("foot_use"))
                {
                    _chosen = way.Floors.Choose(way.Level, _chosen);
                    return true;
                }
                if (Is("foot_interact"))
                {
                    _floor = (way.Plan.Building, _chosen >= 0 && _chosen != way.Level ? _chosen : way.Floors.Next(way.Level));
                    _chosen = -1;
                    if (lift)
                    {
                        Sfx?.Invoke("elevator_doors");
                        _dingIn = 1.2;
                    }
                    return true;
                }
            }
            if (Is("foot_interact") && ThroughDoor(me.Position)) return true;
            if (Is("foot_talk")) return Do(Coin(inside) ? new TossCoin(_me) : new TalkOut(_me));
            if (Is("foot_strike")) return Do(new StrikeResident(_me, false));
            if (Is("foot_interact") && ByBackDoor(inside, me.Position))
            {
                // out into the garden: tell the simulation first, then stand there
                Post(new LeaveBuilding(_me));
                Step?.Invoke(inside.BackDoor);
                return true;
            }
            if (Is("foot_interact") && inside.IsHome && Current is { } here && _system.BrokenOpen(inside.Building, Flat(here))) return Do(new TakeLoot(_me));
            if (Is("foot_interact") && CounterAt(me.Position) is not null) return Do(new BuyAtCounter(_me));
            return false;
        }
        if (Is("foot_lookout")) return Do(new LookoutSignal(_me, !input.Held("foot_run")));
        if (Is("foot_interact") && OpenBack(me.Position) is { } open && Yields?.Invoke(open.BackDoor) != true)
        {
            Post(new EnterBuilding(_me, open.Building, true));
            Step?.Invoke(InsideBack(open));
            return true;
        }
        if (LockedDoor(me.Position) is not { } locked) return false;
        var back = AtBack(locked, me.Position);
        // the shot itself belongs to the weapon; the simulation knows whether a loaded gun points at the lock
        if (Is("foot_attack")) Post(new ShootLock(_me, locked.Building, Back: back));
        if (Is("foot_use")) return Do(new KickDoor(_me, locked.Building, Back: back));
        if (!Is("foot_interact") || !UsesInteract(me.Position)) return false;
        return Do(_system.TryGetPick(_me, out _, out _, out _, out _, out _) ? new PressLockPick(_me) : new StartLockPick(_me, locked.Building, Back: back));
    }

    /// <summary>True when something else at hand goes before the lock of this door, such as a car right there.</summary>
    public Func<WorldPos, bool>? Yields { get; set; }

    /// <summary>Whether E works on a lock here; the prompts on screen go by the same answer.</summary>
    public bool UsesInteract(WorldPos at) => Inside is null && LockedDoor(at) is { } locked
        && (_system.TryGetPick(_me, out _, out _, out _, out _, out _) || Yields?.Invoke(AtBack(locked, at) ? locked.BackDoor : locked.Door) != true);

    /// <summary>Where the commands of this player go; a session of several players sets this.</summary>
    public Action<ICommand>? Send { get; set; }

    private void Post(ICommand command)
    {
        if (Send is { } send) send(command);
        else _simulation.Enqueue(command);
    }

    private bool Do(ICommand command)
    {
        Post(command);
        return true;
    }

    private InteriorPlan? LockedDoor(WorldPos at) =>
        _views.Select(v => v.Plan).FirstOrDefault(p => _system.CanBurgle(_me, p) && (at.DistanceTo(p.Door) <= 2.4 || AtBack(p, at)));

    private static bool AtBack(InteriorPlan plan, WorldPos at) => plan.Back is not null && at.DistanceTo(plan.BackDoor) <= 1.6;

    // the back door of a home whose lock is broken
    private InteriorPlan? OpenBack(WorldPos at) => _views.Select(v => v.Plan).FirstOrDefault(p => _system.BrokenOpen(p.Building) && AtBack(p, at));

    // the free floor nearest to the back door
    private static WorldPos InsideBack(InteriorPlan plan)
    {
        var (u, v) = (plan.Back!.Value.U, plan.Layout.Hall.V1 - Layout.Radius);
        var grid = plan.Layout.Grid();
        var best = double.MaxValue;
        var (bu, bv) = (u, v);
        for (var k = 0; k < grid.Nv; k++)
        for (var i = 0; i < grid.Nu; i++)
        {
            double gu = grid.U(i), gv = grid.V(k), d = (gu - u) * (gu - u) + (gv - v) * (gv - v);
            if (grid.Reached[k * grid.Nu + i] && d < best) (best, bu, bv) = (d, gu, gv);
        }
        return plan.Frame.ToWorld(bu, bv);
    }

    private bool ByBackDoor(InteriorPlan plan, WorldPos at) => plan.Back is not null && _floor.Level == 0 && _system.BrokenOpen(plan.Building)
        && at.DistanceTo(InsideBack(plan)) <= 0.9 && !_system.LootSpots(plan.Building).Any(s => s.Position.DistanceTo(at) <= 1.2);

    /// <summary>What can be done at the door or the thing here, for the prompt in the world.</summary>
    public (string Prompt, WorldPos At)? Offer { get; private set; }

    private void Prompt(WorldPos at, bool onFoot)
    {
        WritePrompt(at, onFoot);
        // the lock pick keeps its bar and its words; a place name without a key stays a line
        var here = _prompt.Text.Length > 0 && !_bar.Visible;
        var spot = here && Inside is null && LockedDoor(at) is { } locked ? AtBack(locked, at) ? locked.BackDoor : locked.Door : at;
        Offer = here ? (_prompt.Text, spot) : null;
        _prompt.Visible = !Gde.Game.Interaction.PromptStyle.InWorld || !here || Gde.Ui.PromptParts.Parse(_prompt.Text).Keys.Count == 0;
    }

    private void WritePrompt(WorldPos at, bool onFoot)
    {
        var picking = _system.TryGetPick(_me, out var position, out var from, out var to, out var pin, out _);
        _bar.Visible = picking;
        if (picking)
        {
            _bar.Position = new Vector2((GetViewport().GetVisibleRect().Size.X - _bar.Size.X) / 2, GetViewport().GetVisibleRect().Size.Y - 330);
            _zone.Position = new Vector2((float)from * _bar.Size.X, 0);
            _zone.Size = new Vector2((float)(to - from) * _bar.Size.X, _bar.Size.Y);
            _ticker.Position = new Vector2((float)position * (_bar.Size.X - 4), 0);
            _prompt.Text = string.Format(Text("interiors.prompt.pick"), pin);
            return;
        }
        var key = "";
        if (onFoot && AtWay(at) is { } way)
        {
            var lift = way.Floors.Way == WayUp.Lift;
            var next = way.Floors.FloorNumber(lift && _chosen >= 0 && _chosen != way.Level ? _chosen : way.Floors.Next(way.Level));
            var floor = next == 0 ? Text("interiors.floor.ground") : string.Format(Text("interiors.floor.up"), next);
            _prompt.Text = string.Format(Text(!lift ? "interiors.prompt.stairs" : way.Floors.FloorCount > 2 ? "interiors.prompt.liftpanel" : "interiors.prompt.lift"), floor);
            return;
        }
        _chosen = -1;
        if (onFoot && _floor.Level > 0 && Current is { } above)
        {
            var (u, v) = above.Plan.Frame.ToLocal(at.X, at.Y);
            _prompt.Text = above.Floors.Gallery(above.Level) >= 0 ? string.Format(Text("interiors.prompt.leave"), above.Floors.Baked![above.Level].Apartment)
                : above.Floors.BellAt(above.Level, u, v) is { } bell ? DoorPrompt(above, at, bell)
                : string.Format(Text("interiors.floor.up"), above.Floors.FloorNumber(above.Level));
            return;
        }
        if (onFoot && Inside is { } inside)
        {
            var flat = Current is { } drawn ? Flat(drawn) : 0;
            if (_system.TryGetResident(inside.Building, out var resident, out _, flat) && BurglaryRules.CanTalk(resident)) key = "interiors.prompt.talk";
            else if (_system.LootSpots(inside.Building, flat).Any(s => s.Position.DistanceTo(at) <= 1.2)) key = "interiors.prompt.loot";
            else if (Coin(inside)) key = "interiors.prompt.coin";
            else if (ByBackDoor(inside, at)) key = "interiors.prompt.backout";
        }
        else if (onFoot && OpenBack(at) is not null) key = "interiors.prompt.backin";
        else if (onFoot && UsesInteract(at)) key = LockedDoor(at) is { } back && AtBack(back, at) ? "interiors.prompt.back" : "interiors.prompt.burgle";
        // inside without anything to do: say where you are
        if (key.Length == 0 && Inside is { } here)
        {
            if (here.Baked is { } baked)
            {
                // the board of a church or a town hall, else the name of the place (both from the JavaScript game)
                var (u, v) = here.Frame.ToLocal(at.X, at.Y);
                var board = baked.Info.Length > 0 && here.Layout.Use.Any(s => s.Id == "infobord" && Math.Abs(s.U - u) <= s.Reach && Math.Abs(s.V - v) <= s.Reach);
                _prompt.Text = board ? baked.Info : baked.Label;
                return;
            }
            if (CounterAt(at) is { } good)
            {
                _prompt.Text = string.Format(Text("interiors.counter.prompt"), Text(good.Name.Id), good.Price);
                return;
            }
            key = "interiors.kind." + (here.Variant ?? here.Kind);
        }
        _prompt.Text = key.Length == 0 ? "" : Text(key);
        // the door tells what one can know of who is in
        if (key == "interiors.prompt.burgle" && LockedDoor(at) is { } door) _prompt.Text += "\n" + Text(_system.DoorSignal(door).Id);
    }

    // a resident who is up and has not seen anybody yet can be sent the other way
    private bool Coin(InteriorPlan plan)
    {
        var flat = Current is { } drawn ? Flat(drawn) : 0;
        return _system.TryGetResident(plan.Building, out var resident, out _, flat) && resident.State == ResidentState.Awake && resident.Seeing <= 0;
    }

    private CounterGood? CounterAt(WorldPos at)
    {
        if (Inside is not { } plan) return null;
        var (u, v) = plan.Frame.ToLocal(at.X, at.Y);
        return Counters.At(plan, plan.Layout, u, v);
    }

    private string DoorPrompt(InteriorView view, WorldPos at, UseSpot bell)
    {
        var flat = DoorAt(view, at);
        if (flat > 0 && _system.BrokenOpen(view.Plan.Building, flat)) return string.Format(Text("interiors.prompt.flatopen"), bell.Number);
        var line = string.Format(Text("interiors.prompt.bell"), bell.Number, bell.Name);
        return flat > 0 && _system.CanBurgleFlat(_me, view.Plan, flat) ? line + " " + Text("interiors.prompt.flatpick") : line;
    }

    private string Text(string key) => _texts[new TextKey(key)];

    /// <summary>Feed every simulation event of a tick.</summary>
    public void Handle(IEvent happened)
    {
        if (happened is not InteriorNotice notice || notice.Player != _me) return;
        _notice.Text = string.Format(Text(notice.Text.Id), notice.Amount);
        if (Spoken(notice.Text) is { } line)
        {
            _notice.Text += "\n\"" + Text(line) + "\"";
            ShownText.Say(Text(line));
        }
        _noticeLeft = 4;
    }

    // what somebody says along with a notice; the resident speaks after their sort (voiced later)
    private string? Spoken(TextKey notice)
    {
        if (notice == InteriorText.WishPaid) return "interiors.voice.sjabbe.paid";
        var said = notice == InteriorText.Woke ? "woke" : notice == InteriorText.Saw ? "saw" : notice == InteriorText.Calling ? "calling"
            : notice == InteriorText.Police ? "police" : notice == InteriorText.Tossed ? "coin" : null;
        return said is null || Inside is not { } plan ? null : $"interiors.voice.{_system.Rules.ResidentType(Current is { } drawn && Flat(drawn) > 0 && FlatPlans.Of(plan, Flat(drawn)) is { } home ? home.Seed : plan.Seed)}.{said}";
    }

    private readonly Vector4[] _cutA = new Vector4[32], _cutB = new Vector4[32];
    private bool _cut;

    // nothing of the city is drawn inside the hall one stands in: no slab, yard or neighbour's wall through the floor
    private void CutCity(double originX, double originY)
    {
        if (Current is not { } view)
        {
            if (_cut) _halls?.Recut();
            _cut = false;
            return;
        }
        var (frame, hall) = (view.Plan.Frame, view.Layout.Hall);
        double u = (hall.U0 + hall.U1) / 2, v = (hall.V0 + hall.V1) / 2;
        var centre = frame.ToWorld(u, v);
        var along = frame.ToWorld(u + 1, v);
        var floor = (float)FloorOf(view.Plan);
        _cutA[0] = new Vector4((float)(centre.X - originX), (float)(centre.Y - originY), (float)(along.X - centre.X), (float)(along.Y - centre.Y));
        _cutB[0] = new Vector4((float)(hall.U1 - hall.U0) / 2, (float)(hall.V1 - hall.V0) / 2, floor + (float)view.Plan.Layout.Height + 0.3f, floor - 2);
        // every frame: the halls set their own cuts over this one
        Cut?.Invoke(_cutA, _cutB, 1);
        _cut = true;
    }

    /// <summary>Puts the cuts of the halls back.</summary>
    public void Recut() => _halls?.Recut();
}
