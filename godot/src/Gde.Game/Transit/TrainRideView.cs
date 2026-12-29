using Gde.Core;
using Gde.Game.Characters;
using Gde.Game.Controls;
using Gde.Pedestrians;
using Gde.Transit;
using Godot;

namespace Gde.Game.Transit;

/// <summary>
/// The inside of the train the local player rides: seats, poles, travellers and the cab, walking through it and the
/// conductor's round; and the desk of whoever drives. Where one walks is only picture, so nothing of it is sent; the
/// travellers follow from the run, and the round and the dead man's switch are in the simulation.
/// </summary>
public sealed partial class TrainRideView(GameSession session, TransitScene scene, PlayerId me, Func<TextKey, string> texts) : Node3D
{
    private const double EyeHeight = 1.55, CheckReach = 1.6, SeatHeight = 0.45;

    private readonly CharacterRenderer _people = CharacterRenderer.Create();
    private readonly Node3D _train = new() { Name = "TrainInside", Visible = false };
    private Label _panel = null!;
    private TrainId? _built;
    private CarLayout[]? _layout;
    private readonly List<Node3D> _cars = [];
    private int _car;
    private double _x, _z;
    private bool _inside;

    /// <summary>The player looks at the train from within.</summary>
    public bool Inside => _inside && _built is not null;

    private bool Driving => session.Trains?.Driving(me) is not null;

    public override void _Ready()
    {
        AddChild(_train);
        AddChild(_people);
        var layer = new CanvasLayer { Layer = 3 };
        AddChild(layer);
        _panel = new Label
        {
            AnchorLeft = 0, AnchorRight = 1, AnchorTop = 0.74f, AnchorBottom = 0.74f, OffsetBottom = 110, Visible = false,
            HorizontalAlignment = HorizontalAlignment.Center, ThemeTypeVariation = "WorldLabel",
        };
        layer.AddChild(_panel);
    }

    private string T(string key) => texts(new TextKey(key));
    private string F(string key, params object[] args) => string.Format(Gde.Core.DutchCulture.Culture, T(key), args);

    private TrainView? Ridden()
    {
        if (session.Trains is not { } trains || trains.Rider(me) is not { } rider) return null;
        foreach (var t in trains.Trains)
            if (t.Id == rider.Train) return t;
        return null;
    }

    public void Toggle()
    {
        if (Ridden() is null) return;
        _inside = !_inside;
    }

    /// <summary>The traveller within reach whose ticket was not checked yet, or -1.</summary>
    private int Near()
    {
        if (!Inside || _layout is null || session.Crew is not { } crew || session.Trains?.Driving(me) is not null || crew.Resting(me)
            || Ridden() is not { } train || crew.ConductorOf(train.Id) is { } other && other != me) return -1;
        var best = -1;
        var distance = CheckReach * CheckReach;
        foreach (var p in Aboard(train, _car))
        {
            var d = (p.X - _x) * (p.X - _x) + (p.Z - _z) * (p.Z - _z);
            if (p.Seated && d < distance && !crew.Checked(me, _car, p.Index)) (best, distance) = (p.Index, d);
        }
        return best;
    }

    public (string Prompt, ICommand Command)? CheckAction() =>
        Near() is >= 0 and var i ? (T("folk.conductor.check"), new CheckTicketCommand(me, _car, i)) : null;

    private static List<Passenger> Aboard(in TrainView train, int car) =>
        TrainInterior.Passengers(TrainInterior.Train(train.Leg)[car], TrainInterior.Seed(train.Id, car), TrainInterior.FillOf(train.Leg));

    // how far along its way the ridden train is, between two ticks: the cars and the eye move evenly
    private readonly Driving.TickPose _rolled = new();

    private static long Key(in TrainView train) => ((long)train.Id.Type * 10_000 + train.Id.Leg) * 1000 + train.Id.Call;

    /// <summary>After every tick.</summary>
    public void Tick()
    {
        if (Ridden() is { } train) _rolled.Tick(Key(train), new(train.Along, 0, 0, 0));
        else _rolled.Reset();
    }

    public void Update(Camera3D camera, ref double yaw, double pitch, bool blocked, double originX, double originY, double delta, double blend)
    {
        var ridden = Ridden();
        if (ridden is null) _inside = false;
        Desk(ridden);
        scene.Inside = _inside ? ridden?.Id : null;
        _train.Visible = _inside;
        _people.Visible = _inside;
        if (!_inside || ridden is not { } seen)
        {
            _built = null;
            return;
        }
        var train = seen;
        var fresh = _built != train.Id;
        if (fresh) Build(train);
        var layout = _layout!;
        if (_rolled.Holds(Key(train))) train = train with { Along = _rolled.At(blend).X };
        var (_, heading) = scene.CarPose(train, _car);
        // one steps in looking down the longest stretch of the car
        if (fresh) yaw = Math.PI / 2 - heading + (_x > 0 && !Driving ? Math.PI : 0);
        if (!blocked && !Driving)
        {
            var input = GameInput.Shared;
            var forward = (input.Held("foot_forward") ? 1 : 0) - (input.Held("foot_back") ? 1 : 0);
            var right = (input.Held("foot_right") ? 1 : 0) - (input.Held("foot_left") ? 1 : 0);
            // the view's yaw is 0 to the south; along the car is the difference with the way of the car
            var view = Math.PI / 2 - yaw - heading;
            var step = TrainInterior.WalkSpeed * delta;
            var dx = (Math.Cos(view) * forward - Math.Sin(view) * right) * step;
            var dz = (Math.Sin(view) * forward + Math.Cos(view) * right) * step;
            (_car, _x, _z) = TrainInterior.Walk(layout, _car, _x, _z, dx, dz);
        }

        _people.Begin();
        for (var c = 0; c < layout.Length; c++)
        {
            var (at, way) = scene.CarPose(train, c);
            var node = _cars[c];
            node.Position = new Vector3((float)(at.X - originX), (float)at.Height, (float)(at.Y - originY));
            node.Rotation = new Vector3(0, (float)-way, 0);
            if (Math.Abs(c - _car) > 1) continue;
            foreach (var p in Aboard(train, c))
            {
                var world = Point(at, way, p.X, p.Z);
                var lift = p.Seated ? SeatHeight - _people.SeatContact(p.Seed) : 0;
                _people.Set(c * 100 + p.Index, world with { Height = at.Height + layout[c].FloorY + lift }, way + p.Facing, 0, p.Seed, AgeGroup.Adult,
                    p.Seated ? CharacterAction.Sit : CharacterAction.Move);
            }
        }
        var (here, along) = scene.CarPose(train, _car);
        var eye = Point(here, along, _x, _z);
        camera.Position = new Vector3((float)(eye.X - originX), (float)(here.Height + layout[_car].FloorY + EyeHeight), (float)(eye.Y - originY));
        var down = -(pitch - 0.2);
        camera.LookAt(camera.Position + new Vector3((float)(Math.Sin(yaw) * Math.Cos(down)), (float)Math.Sin(down), (float)(Math.Cos(yaw) * Math.Cos(down))));
        // after the camera: the people are culled by it
        _people.Hour = session.Clock.Hour;
        _people.Draw(1, originX, originY, camera, delta);
    }

    private static WorldPos Point(WorldPos car, double heading, double x, double z) =>
        new(car.X + x * Math.Cos(heading) - z * Math.Sin(heading), car.Y + x * Math.Sin(heading) + z * Math.Cos(heading));

    // the desk of the driver, the same for a guest who drives: the ride is in the shared state
    private void Desk(TrainView? ridden)
    {
        _panel.Visible = false;
        if (ridden is null || session.Trains is not { } trains || session.Crew is not { } crew || !trains.TryCab(me, out var leg, out var along, out var speed))
        {
            if (_inside && ridden is not null)
            {
                _panel.Visible = true;
                _panel.Text = session.Crew?.Done(me) is > 0 and var done ? $"{F("folk.conductor.progress", done, TrainCrewSystem.Goal)}\n{T("folk.train.help")}" : T("folk.train.help");
            }
            return;
        }
        var next = leg.Calls.FirstOrDefault(c => c.Station >= 0 && c.Along > along - TrainSystem.StopWindow);
        var halt = next.Along > 0 ? F("folk.cab.next", trains.Plan.Stations[next.Station].Name, Math.Max(0, (int)(next.Along - along))) : T("folk.cab.end");
        var state = crew.Braking(me) ? T("folk.cab.braked")
            : crew.Warning(me) is { } left ? F("folk.cab.asks", (int)Math.Ceiling(left)) : T("folk.cab.keys");
        _panel.Text = $"{F("folk.cab.speed", (int)Math.Round(speed * 3.6), T("folk.cab.title"))}\n{halt}\n{state}";
        _panel.Visible = true;
    }

    private void Build(in TrainView train)
    {
        _built = train.Id;
        _layout = TrainInterior.Train(train.Leg);
        foreach (var car in _cars) car.QueueFree();
        _cars.Clear();
        _car = _layout.Length - 1;
        for (var i = 0; i < _layout.Length; i++)
            if (!_layout[i].Power) { _car = i; break; }
        var start = _layout[_car];
        (_x, _z) = (start.Doors.Count > 0 ? start.Doors[0] : 0, 0);
        // whoever holds the lever sits at the desk of the front car
        if (Driving) (_car, _x) = (0, _layout[0].Length / 2 - 2.1);
        for (var i = 0; i < _layout.Length; i++)
        {
            // car 0 leads: its +x end is the nose, the last car's -x end the tail
            var node = CarMesh(_layout[i], [.. i == 0 ? [1] : Array.Empty<int>(), .. i == _layout.Length - 1 ? [-1] : Array.Empty<int>()]);
            _train.AddChild(node);
            _cars.Add(node);
        }
    }

    // vertex colours, unshaded: the light inside is on, also at night
    private static Node3D CarMesh(CarLayout car, int[] ends)
    {
        var tool = new SurfaceTool();
        tool.Begin(Mesh.PrimitiveType.Triangles);
        Color floor = new("2b2f36"), wall = new("d9d7cf"), ceiling = new("eceae3"), seat = new("2f5d8a"), dark = new("233f5d"), pole = new("e5b800"), desk = new("2a2e35");
        var half = car.Length / 2;
        var f = car.FloorY;
        var wallZ = TrainInterior.HalfWidth - 0.1;
        void Box(double x, double y, double z, double sx, double sy, double sz, Color colour)
        {
            var box = new BoxMesh { Size = new Vector3((float)sx, (float)sy, (float)sz) }.GetMeshArrays();
            var points = box[(int)Mesh.ArrayType.Vertex].AsVector3Array();
            var normals = box[(int)Mesh.ArrayType.Normal].AsVector3Array();
            var offset = new Vector3((float)x, (float)y, (float)z);
            foreach (var i in box[(int)Mesh.ArrayType.Index].AsInt32Array())
            {
                // a little shading by hand, the material takes no light
                var n = normals[i];
                tool.SetColor(colour * new Color(1, 1, 1) * (n.Y > 0.5f ? 1f : n.Y < -0.5f ? 0.7f : Math.Abs(n.X) > 0.5f ? 0.82f : 0.9f));
                tool.AddVertex(points[i] + offset);
            }
        }
        Box(0, f - 0.05, 0, car.Length, 0.1, wallZ * 2, floor);
        Box(0, f + 2.45, 0, car.Length, 0.06, wallZ * 2, ceiling);
        foreach (var side in (ReadOnlySpan<int>)[-1, 1])
        {
            var from = -half;
            foreach (var door in car.Doors.Append(half + TrainInterior.DoorZone))
            {
                var to = Math.Min(half, door - 0.68);
                if (to - from > 0.05)
                {
                    Box((from + to) / 2, f + 0.475, side * wallZ, to - from, 0.95, 0.06, wall);
                    Box((from + to) / 2, f + 2.25, side * wallZ, to - from, 0.4, 0.06, wall);
                    for (var x = from; x <= to; x += 1.5) Box(x + 0.03, f + 1.5, side * wallZ, 0.07, 1.1, 0.07, dark);
                }
                if (door < half)
                {
                    Box(door, f + 0.45, side * (wallZ + 0.02), 1.3, 0.9, 0.04, dark);
                    Box(door, f + 2.25, side * wallZ, 1.36, 0.4, 0.06, pole);
                }
                from = door + 0.68;
            }
        }
        foreach (var (x, z) in car.Seats)
        {
            Box(x, f + 0.4, z, 0.45, 0.1, 0.42, seat);
            // low enough that a traveller's head shows over it
            Box(x - 0.24, f + 0.7, z, 0.09, 0.55, 0.42, dark);
            Box(x, f + 0.18, z, 0.1, 0.36, 0.1, desk);
        }
        foreach (var (x, z) in car.Poles) Box(x, f + 1.2, z, 0.04, 2.4, 0.04, pole);
        for (var x = car.SaloonFrom + 1; x < car.SaloonTo; x += 2.8) Box(x, f + 2.4, 0, 1.2, 0.04, 0.2, new Color("fff4d6"));
        // the outer ends of the train are shut, with a window above
        foreach (var end in ends)
        {
            Box(end * (half - 0.03), f + 0.475, 0, 0.06, 0.95, wallZ * 2, wall);
            Box(end * (half - 0.03), f + 2.25, 0, 0.06, 0.4, wallZ * 2, wall);
            Box(end * (half - 0.03), f + 1.5, 0, 0.07, 1.1, 0.07, dark);
        }
        if (car.Cab != 0)
        {
            foreach (var side in (ReadOnlySpan<int>)[-1, 1])
                Box(car.Bulkhead, f + 1.2, side * (TrainInterior.Aisle + (wallZ - TrainInterior.Aisle) / 2), 0.08, 2.4, wallZ - TrainInterior.Aisle, wall);
            var nose = car.Cab * (half - 1.2);
            Box(nose, f + 0.8, 0, 0.5, 0.12, wallZ * 1.7, desk);
            Box(nose - car.Cab * 0.1, f + 0.9, -0.25, 0.12, 0.1, 0.3, new Color("3cff7a"));
            Box(nose - car.Cab * 0.2, f + 0.95, 0.3, 0.06, 0.25, 0.06, new Color("b23b30"));
            Box(nose - car.Cab * 0.75, f + 0.45, -0.25, 0.45, 0.1, 0.45, seat);
        }
        var node = new Node3D();
        node.AddChild(new MeshInstance3D
        {
            Mesh = tool.Commit(),
            MaterialOverride = new StandardMaterial3D { VertexColorUseAsAlbedo = true, ShadingMode = BaseMaterial3D.ShadingModeEnum.Unshaded, CullMode = BaseMaterial3D.CullModeEnum.Disabled },
        });
        return node;
    }
}
