using Gde.Game.Ui;
using Gde.Interiors;
using Gde.Game.VehicleModels;
using Gde.Vehicles;
using Godot;

namespace Gde.Game.Interiors;

/// <summary>One building drawn: front door, room, figures and loot. Built near the player, freed far away.</summary>
public sealed partial class InteriorView : Node3D
{
    private readonly MeshInstance3D _doorLeaf;
    private readonly MeshInstance3D _stain;
    private readonly Dictionary<int, MeshInstance3D> _loot = [];
    private MeshInstance3D? _chair;
    private readonly MeshInstance3D?[] _rooms;
    private readonly InteriorWalkers?[] _walkers;
    private readonly PlanTable _table;
    // per floor: the walls and whatever stands as high as a head, for keeping the camera out of it
    private readonly Aabb[]?[] _solid;
    private bool _open;
    private readonly MeshInstance3D? _backInside;
    private int _level;

    public InteriorPlan Plan { get; }
    public InteriorFloors Floors { get; }

    private readonly BakedStore? _store;
    private readonly bool _detail;

    public InteriorView(InteriorPlan plan, PlanTable table, InteriorFloors floors, BakedStore? store = null, bool detail = true)
    {
        _detail = detail;
        (Plan, Floors, _table, _store) = (plan, floors, table, store);
        _rooms = new MeshInstance3D?[floors.Levels.Length];
        _walkers = new InteriorWalkers?[floors.Levels.Length];
        _solid = new Aabb[floors.Levels.Length][];
        // the leaf hangs just outside the facade, hinged at its left side
        _doorLeaf = new MeshInstance3D { Mesh = InteriorMesh.Block(new Vector3(1.1f, 2.2f, 0.06f), new Color("4a3322")), Position = new Vector3(0, 0, -0.05f) };
        AddChild(_doorLeaf);
        _stain = new MeshInstance3D { Mesh = InteriorMesh.Block(new Vector3(0.9f, 0.02f, 0.7f), new Color("7a1010")), Visible = false };
        AddChild(_stain);
        // the back door, on the garden wall outside and on the room's back wall inside
        if (plan.Back is var (u, back))
            foreach (var z in (ReadOnlySpan<double>)[back + 0.03, plan.Layout.Hall.V1 - 0.03])
            {
                var leaf = new MeshInstance3D { Mesh = InteriorMesh.Block(new Vector3(0.95f, 2.1f, 0.05f), new Color("3f5a3a")), Position = new Vector3((float)u, 0, (float)z) };
                leaf.AddChild(new MeshInstance3D { Mesh = InteriorMesh.Block(new Vector3(0.05f, 0.05f, 0.1f), new Color("d9a53a")), Position = new Vector3(0.35f, 1.05f, 0) });
                AddChild(leaf);
                if (z < back) _backInside = leaf;
            }
    }

    /// <summary>The floor that is drawn.</summary>
    public Layout Layout => Floors.Levels[_level];

    public int Level => _level;

    /// <summary>The people on the drawn floor.</summary>
    public InteriorWalkers Walkers => _walkers[_level]!;

    private const float DoorSeconds = 0.35f;

    /// <summary>The hour of the day when the floors are first peopled.</summary>
    public double Hour { get; init; } = 12;

    public void Show(int level)
    {
        _level = Math.Clamp(level, 0, Floors.Levels.Length - 1);
        if (_rooms[_level] is null)
        {
            var room = new Node3D();
            var boxes = Plan.Baked is { } baked && _store is not null
                ? BakedBoxes.Build(baked, baked.Levels[_level], _store.Shape, _detail) : null;
            var mesh = new MeshInstance3D
            {
                Mesh = boxes is null ? InteriorMesh.Room(Layout, _table, Plan.Seed + (ulong)_level, _detail)
                    : InteriorMesh.WithModels(InteriorMesh.Boxes(BakedBoxes.Build(Plan.Baked!, Plan.Baked!.Levels[_level], _store!.Shape, _detail, InteriorMesh.Modelled), Layout),
                        Plan.Baked!.Levels[_level].Layout.Items),
            };
            _solid[_level] = Solid(boxes is null
                ? [.. InteriorFurnishing.Build(Layout, _table, Plan.Seed + (ulong)_level, _detail).Select(b => (b.Rect, (float)b.Y0, (float)b.Y1)),
                    .. Layout.Walls.Select(w => (w, 0f, (float)Layout.Height))]
                : boxes.Where(b => b.Material != BakedBoxes.Pane).Select(b => (b.Rect, b.Y0, b.Y1)));
            AddChild(mesh);
            _rooms[_level] = mesh;
            _walkers[_level] = new InteriorWalkers(Layout, Plan.Seed + (ulong)_level, Gde.Interiors.Crowd.At(Plan.Kind, Plan.Variant, Hour));
            NamePlates(mesh);
            Bicycles(mesh);
            // a baked room has its own stairs and lift
            if (Floors.Way != WayUp.None && Plan.Baked is null) mesh.AddChild(WayMesh());
            // the floor display above the lift (liftportaal3d.js)
            if (Floors.Way == WayUp.Lift && Floors.Gallery(_level) < 0)
            {
                var floor = Floors.FloorNumber(_level);
                mesh.AddChild(new WorldSign
                {
                    Text = floor <= 0 ? "B" : floor.ToString(), Position = new Vector3((float)Floors.U, 2.3f, (float)Floors.V),
                    Billboard = BaseMaterial3D.BillboardModeEnum.FixedY, PixelSize = 0.004f, FontSize = 64, Modulate = new Color("ff6a2a"),
                    OutlineModulate = new Color("101214"), OutlineSize = 24, VisibilityRangeEnd = 14,
                });
            }
        }
        for (var i = 0; i < _rooms.Length; i++)
            if (_rooms[i] is { } mesh) mesh.Visible = i == _level;
    }

    // ceiling, floor and low furniture do not stand in the way of a camera over the shoulder; the camera hangs at
    // 2.4 m, so a header over a lift or a doorway does
    private static Aabb[] Solid(IEnumerable<(Rect Rect, float Y0, float Y1)> boxes) =>
        [.. boxes.Where(b => b.Y1 > 1.3f && b.Y0 < 2.45f).Select(b => new Aabb(new Vector3((float)b.Rect.U0, b.Y0, (float)b.Rect.V0),
            new Vector3((float)(b.Rect.U1 - b.Rect.U0), b.Y1 - b.Y0, (float)(b.Rect.V1 - b.Rect.V0))))];

    /// <summary>The share of the line from the player to the camera that is free, both in the door frame.</summary>
    public float Reach(Vector3 from, Vector3 to)
    {
        var best = 1f;
        var line = to - from;
        foreach (var box in _solid[_level] ?? [])
        {
            // where the line enters and leaves the box, axis by axis
            float near = 0, far = best;
            for (var axis = 0; axis < 3 && near <= far; axis++)
            {
                if (Math.Abs(line[axis]) < 1e-6f)
                {
                    if (from[axis] < box.Position[axis] || from[axis] > box.End[axis]) near = float.MaxValue;
                    continue;
                }
                float a = (box.Position[axis] - from[axis]) / line[axis], b = (box.End[axis] - from[axis]) / line[axis];
                (near, far) = (Math.Max(near, Math.Min(a, b)), Math.Min(far, Math.Max(a, b)));
            }
            // a box round the player itself (a lintel, a low beam) is no wall in the way
            if (near <= far && near > 0.01f) best = near;
        }
        return best;
    }

    // a bicycle stands along its long side, turned as its face says; which one follows from the house and the spot
    private void Bicycles(Node3D room)
    {
        foreach (var item in Layout.Items)
        {
            if (item.Type != "bike") continue;
            var bike = StandingBikes.At(Plan.Frame.Ox + item.U, Plan.Frame.Oy + item.V);
            var node = BikeModels.Node(bike.Model, BikeModels.Paint(bike.Paint));
            node.Position = new Vector3((float)item.U, (float)item.Y0, (float)item.V);
            if (item.Face is Face.East or Face.West) node.Rotation = new Vector3(0, Mathf.Pi / 2, 0);
            room.AddChild(node);
        }
    }

    // the number and name on the plate beside every front door of a gallery (interiorflat.js deurplaat)
    private void NamePlates(Node3D room)
    {
        foreach (var bell in Layout.Use)
        {
            if (bell.Id != "aanbellen" || bell.Number == 0) continue;
            var plate = Layout.Items.Find(i => Math.Abs(i.H - 0.14) < 0.005 && Math.Abs(i.Y0 - 1.45) < 0.005 && Math.Abs(i.V - bell.V) < 1
                && Math.Abs(i.U - bell.U) < 1);
            if (plate is null) continue;
            // it looks into the corridor, where one stands to ring
            var side = bell.U > plate.U ? 1 : -1;
            room.AddChild(new WorldSign
            {
                Text = bell.Name.Length > 0 ? $"{bell.Number}\n{bell.Name}" : bell.Number.ToString(),
                Position = new Vector3((float)plate.U + side * 0.035f, 1.52f, (float)plate.V), Rotation = new Vector3(0, side * Mathf.Pi / 2, 0),
                PixelSize = 0.0014f, FontSize = 40, OutlineSize = 0, Modulate = new Color("1d1b17"), VisibilityRangeEnd = 12,
            });
        }
    }

    private MeshInstance3D[] _leaves = [];
    private Label3D? _floorSign;

    // the doors open for whoever stands before them; every player has his own cabin, nothing is sent
    private void Lift()
    {
        if (_floorSign is null || GetViewport().GetCamera3D() is not { } camera) return;
        var eye = ToLocal(camera.GlobalPosition);
        var open = new Vector2(eye.X - (float)Floors.U, eye.Z - (float)Floors.V).Length() < 3 ? 1f : 0f;
        for (var i = 0; i < _leaves.Length; i++)
        {
            var target = (i == 0 ? -1 : 1) * (0.275f + open * 0.48f);
            _leaves[i].Position = _leaves[i].Position with { X = Mathf.MoveToward(_leaves[i].Position.X, target, (float)GetProcessDeltaTime() * 0.8f) };
        }
        var floor = Floors.FloorNumber(_level);
        _floorSign.Text = floor <= 0 ? "B" : floor.ToString();
    }

    // the foot of the stairs or the doors of the lift, against the wall by the spot
    private MeshInstance3D WayMesh()
    {
        var at = new Vector3((float)Floors.U, 0, (float)Floors.V);
        if (Floors.Way == WayUp.Lift)
        {
            // the dark shaft, two steel leaves that slide and the floor above them (game/js/liftportaal3d.js)
            var door = new MeshInstance3D { Mesh = InteriorMesh.Block(new Vector3(1.1f, 2.1f, 0.04f), new Color("2c2f33")), Position = at with { Z = (float)Layout.Hall.V1 - 0.04f } };
            _leaves = [new MeshInstance3D(), new MeshInstance3D()];
            for (var i = 0; i < 2; i++)
            {
                _leaves[i].Mesh = InteriorMesh.Block(new Vector3(0.54f, 2.1f, 0.05f), new Color("9aa0a6"));
                _leaves[i].Position = new Vector3((i == 0 ? -1 : 1) * 0.275f, 0, -0.045f);
                door.AddChild(_leaves[i]);
            }
            door.AddChild(_floorSign = new WorldSign
            {
                Position = new Vector3(0, 2.25f, -0.05f), Rotation = new Vector3(0, Mathf.Pi, 0), PixelSize = 0.003f, FontSize = 48,
                Modulate = new Color("ff9d2e"), DoubleSided = false,
            });
            return door;
        }
        var stairs = new MeshInstance3D { Position = at with { X = (float)Layout.Hall.U0 + 0.45f } };
        for (var i = 0; i < 8; i++)
            stairs.AddChild(new MeshInstance3D
            {
                Mesh = InteriorMesh.Block(new Vector3(0.9f, 0.06f, 0.26f), new Color("8a6a46")),
                Position = new Vector3(0, 0.18f * (i + 1), 0.26f * (i - 2)),
            });
        return stairs;
    }

    /// <summary>Puts the node in the scene: the door frame relative to the floating origin.</summary>
    public void Place(double originX, double originY, double floor)
    {
        var f = Plan.Frame;
        Transform = new Transform3D(
            new Basis(new Vector3((float)f.Tx, 0, (float)f.Ty), Vector3.Up, new Vector3((float)-f.Nx, 0, (float)-f.Ny)),
            new Vector3((float)(f.Ox - originX), (float)floor + 0.02f, (float)(f.Oy - originY)));
    }

    public void Sync(InteriorSystem system, bool doorOpen, bool showViolence)
    {
        Lift();
        if (doorOpen != _open)
        {
            _open = doorOpen;
            // it swings about its left edge, inwards and never into the street, with a little bounce of the spring (interiordoor.js)
            var tween = CreateTween().SetTrans(Tween.TransitionType.Back).SetEase(Tween.EaseType.Out).SetParallel();
            tween.TweenProperty(_doorLeaf, "rotation:y", doorOpen ? Mathf.Pi / 2 : 0, DoorSeconds);
            tween.TweenProperty(_doorLeaf, "position", doorOpen ? new Vector3(-0.58f, 0, 0.6f) : new Vector3(0, 0, -0.05f), DoorSeconds);
        }
        // the open leaf stands where the camera hangs just inside the door: not in the picture then
        _doorLeaf.Visible = GetViewport().GetCamera3D() is not { } camera || ToLocal(camera.GlobalPosition) is var eye && (Math.Abs(eye.X) > 2 || eye.Z is > 2 or < -2);
        _stain.Visible = false;
        if (_backInside is not null) _backInside.Visible = _level == 0;
        var flat = Floors.Gallery(_level) >= 0 ? _level : 0;
        var home = _level == 0 || flat > 0;
        if (home && showViolence && system.TryGetResident(Plan.Building, out var resident, out var at, flat) && resident.State == ResidentState.Down)
        {
            var (u, v) = Plan.Frame.ToLocal(at.X, at.Y);
            _stain.Visible = true;
            _stain.Position = new Vector3((float)u, 0.01f, (float)v + 0.6f);
        }
        foreach (var node in _loot.Values) node.Visible = false;
        ShowChair(system, flat, home);
        if (!home) return;
        foreach (var (spot, position) in system.LootSpots(Plan.Building, flat))
        {
            var index = flat * 100 + spot;
            if (!_loot.TryGetValue(index, out var node))
            {
                var (u, v) = Plan.Frame.ToLocal(position.X, position.Y);
                _loot[index] = node = new MeshInstance3D { Mesh = InteriorMesh.Loot(system.LootId(Plan.Building, flat, spot)), Position = new Vector3((float)u, 0.02f, (float)v) };
                AddChild(node);
            }
            node.Visible = true;
        }
    }

    // a resident who sleeps dozed off in an armchair: on the bare floor it read as somebody struck down
    private void ShowChair(InteriorSystem system, int flat, bool home)
    {
        var asleep = system.TryGetResident(Plan.Building, out var resident, out var at, flat) && home && resident.State == ResidentState.Asleep;
        if (_chair is null && asleep) AddChild(_chair = new MeshInstance3D { Mesh = InteriorMesh.Armchair() });
        if (_chair is null) return;
        _chair.Visible = asleep;
        if (!asleep) return;
        var (u, v) = Plan.Frame.ToLocal(at.X, at.Y);
        _chair.Position = new Vector3((float)u, 0, (float)v);
    }
}
