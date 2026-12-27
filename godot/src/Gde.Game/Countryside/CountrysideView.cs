using Gde.Countryside;
using Gde.World;
using Godot;

namespace Gde.Game.Countryside;

/// <summary>
/// Draws the countryside: animals near by with skeleton and clips, further ones as multimeshes, what grows on the fields
/// around the camera's focus (CropLayer) and the farmers at work. Positions come from the simulation and are eased between ticks.
/// </summary>
public partial class CountrysideView : Node3D
{
    private const int MaxSkinned = 32, MaxStill = 256;
    private const double SkinnedReach = 45;

    private sealed class Figure
    {
        public Node3D Root = null!;
        public Skeleton3D Skeleton = null!;
        public AnimationPlayer Player = null!;
        public AnimalKind Kind;
        public string Clip = "";
        public int Frame;
    }

    private readonly CountrysideSystem _system;
    private readonly CountrysideData _data;
    private readonly AnimalMeshes _meshes;
    private readonly Func<double, double, float> _height;
    private readonly AnimalView[] _animals = new AnimalView[512];
    private readonly FarmerView[] _farmers = new FarmerView[32];
    private readonly Dictionary<int, (double X, double Y, double Heading)> _shown = [];
    private readonly Dictionary<int, Figure> _figures = [];
    private readonly Dictionary<AnimalKind, Stack<Figure>> _spare = [];
    private readonly Dictionary<AnimalKind, MultiMesh> _still = [];
    private readonly Dictionary<AnimalKind, int> _counts = [];
    private readonly List<int> _stale = [];
    private MultiMesh _machines = null!, _people = null!;
    private CropLayer _crops = null!;
    private double _originX, _originY;
    private int _frame;

    public CountrysideView(CountrysideSystem system, CountrysideData data, string modelDirectory, Func<double, double, float>? height = null)
    {
        (_system, _data) = (system, data);
        _meshes = new AnimalMeshes(modelDirectory);
        _height = height ?? ((_, _) => 0);
    }

    public override void _Ready()
    {
        var material = new StandardMaterial3D { VertexColorUseAsAlbedo = true, VertexColorIsSrgb = true, Roughness = 0.9f };
        AddChild(_crops = new CropLayer(_system, _height));
        var tractor = new AnimalMeshes.Shapes().Box(0.2f, 1.1f, 0, 2.6f, 0.8f, 1.3f, 0x2f7d46).Box(-0.6f, 2.0f, 0, 1.2f, 1.1f, 1.3f, 0x22303a)
            .Box(-0.9f, 0.75f, 0.9f, 1.5f, 1.5f, 0.45f, 0x1b1b1b).Box(-0.9f, 0.75f, -0.9f, 1.5f, 1.5f, 0.45f, 0x1b1b1b)
            .Box(1.2f, 0.45f, 0.75f, 0.9f, 0.9f, 0.3f, 0x1b1b1b).Box(1.2f, 0.45f, -0.75f, 0.9f, 0.9f, 0.3f, 0x1b1b1b).Build(material);
        _machines = Add(tractor, 32);
        var farmer = new AnimalMeshes.Shapes().Box(0, 1.15f, 0, 0.28f, 0.7f, 0.5f, 0x5b6b3a).Box(0, 0.4f, 0, 0.24f, 0.8f, 0.36f, 0x4a3a2a)
            .Box(0, 1.65f, 0, 0.26f, 0.28f, 0.26f, 0xd9a577).Box(0.03f, 1.82f, 0, 0.32f, 0.08f, 0.28f, 0x2e4a34).Build(material);
        _people = Add(farmer, 32);
    }

    private MultiMesh Add(Mesh mesh, int capacity)
    {
        var multi = new MultiMesh { TransformFormat = MultiMesh.TransformFormatEnum.Transform3D, Mesh = mesh, InstanceCount = capacity, VisibleInstanceCount = 0 };
        AddChild(new MultiMeshInstance3D { Multimesh = multi, CustomAabb = new Aabb(new Vector3(-2000, -20, -2000), new Vector3(4000, 100, 4000)) });
        return multi;
    }

    /// <summary>Call every frame with the floating origin of the scene and the point the camera looks at.</summary>
    public void Update(double originX, double originY, double focusX, double focusY, double delta)
    {
        (_originX, _originY) = (originX, originY);
        _frame++;
        DrawAnimals(focusX, focusY, delta);
        var farmers = DrawFarmers(focusX, focusY);
        _crops.Update(originX, originY, focusX, focusY, Day, _farmers.AsSpan(0, farmers), delta);
    }

    private Vector3 Place(double x, double y) => new((float)(x - _originX), _height(x, y), (float)(y - _originY));

    private void DrawAnimals(double focusX, double focusY, double delta)
    {
        var n = _system.CopyTo(_animals);
        _counts.Clear();
        var skinned = 0;
        var blend = Math.Min(1, delta * 15);
        for (var i = 0; i < n; i++)
        {
            var a = _animals[i];
            var shown = _shown.TryGetValue(a.Id, out var was) && Math.Abs(was.X - a.X) < 8 && Math.Abs(was.Y - a.Y) < 8
                ? (was.X + (a.X - was.X) * blend, was.Y + (a.Y - was.Y) * blend, was.Heading + Math.IEEERemainder(a.Heading - was.Heading, Math.Tau) * blend)
                : (a.X, a.Y, a.Heading);
            _shown[a.Id] = shown;
            var at = Place(shown.Item1, shown.Item2);
            // lying down: sunk into the grass
            if (a.State == AnimalState.Rest) at.Y -= (float)_data.Animals[(int)a.Kind].Shoulder * a.Size * 0.35f;
            var basis = new Basis(Vector3.Up, (float)-shown.Item3);
            var near = Math.Abs(a.X - focusX) < SkinnedReach && Math.Abs(a.Y - focusY) < SkinnedReach;
            if (near && skinned < MaxSkinned && FigureFor(a) is { } figure)
            {
                skinned++;
                figure.Frame = _frame;
                figure.Root.Transform = new Transform3D(basis.Scaled(Vector3.One * a.Size), at);
                Animate(figure, a);
                continue;
            }
            if (!_still.TryGetValue(a.Kind, out var multi)) _still[a.Kind] = multi = Add(_meshes.Still(a.Kind), MaxStill);
            var count = _counts.GetValueOrDefault(a.Kind);
            if (count >= MaxStill) continue;
            multi.SetInstanceTransform(count, new Transform3D(basis.Scaled(Vector3.One * a.Size), at));
            _counts[a.Kind] = count + 1;
        }
        foreach (var (kind, multi) in _still) multi.VisibleInstanceCount = _counts.GetValueOrDefault(kind);

        _stale.Clear();
        foreach (var (id, figure) in _figures)
            if (figure.Frame != _frame) _stale.Add(id);
        foreach (var id in _stale)
        {
            var figure = _figures[id];
            _figures.Remove(id);
            figure.Root.Visible = false;
            figure.Player.Pause();
            if (!_spare.TryGetValue(figure.Kind, out var stack)) _spare[figure.Kind] = stack = new Stack<Figure>();
            stack.Push(figure);
        }
        if (_shown.Count > n * 2 + 64) _shown.Clear();
    }

    private Figure? FigureFor(in AnimalView a)
    {
        if (_figures.TryGetValue(a.Id, out var figure)) return figure;
        if (_spare.TryGetValue(a.Kind, out var stack) && stack.Count > 0)
        {
            figure = stack.Pop();
            figure.Root.Visible = true;
            figure.Clip = "";
        }
        else
        {
            if (_meshes.RigOf(a.Kind) is not { } rig) return null;
            var model = rig.Model;
            var root = new Node3D();
            var fit = new Node3D { Transform = AnimalMeshes.Convert(model.Fit) };
            var skeleton = new Skeleton3D { Name = "Skeleton", Transform = AnimalMeshes.Convert(model.Armature) };
            for (var i = 0; i < model.Bones.Length; i++) skeleton.AddBone($"b{i}");
            for (var i = 0; i < model.Bones.Length; i++)
            {
                var b = model.Bones[i];
                skeleton.SetBoneParent(i, b.Parent);
                var rotation = new Quaternion(b.Rotation.X, b.Rotation.Y, b.Rotation.Z, b.Rotation.W).Normalized();
                skeleton.SetBoneRest(i, new Transform3D(new Basis(rotation).ScaledLocal(new Vector3(b.Scale.X, b.Scale.Y, b.Scale.Z)), new Vector3(b.Position.X, b.Position.Y, b.Position.Z)));
            }
            skeleton.ResetBonePoses();
            root.AddChild(fit);
            fit.AddChild(skeleton);
            var mesh = new MeshInstance3D { Mesh = rig.Skinned, Skin = rig.Skin };
            skeleton.AddChild(mesh);
            mesh.Skeleton = new NodePath("..");
            var player = new AnimationPlayer();
            fit.AddChild(player);
            player.AddAnimationLibrary("", rig.Clips);
            AddChild(root);
            figure = new Figure { Root = root, Skeleton = skeleton, Player = player, Kind = a.Kind };
        }
        return _figures[a.Id] = figure;
    }

    private void Animate(Figure figure, in AnimalView a)
    {
        var spec = _data.Animals[(int)a.Kind];
        var clip = a.State switch
        {
            AnimalState.Walk => a.Speed > spec.Walk * 2 ? "run" : "walk",
            AnimalState.Flee => "run",
            AnimalState.Attack => a.Speed > 0.5 ? "run" : "attack",
            AnimalState.Graze => a.Owner is null ? "eat" : "idle",
            AnimalState.Rest => "low",
            _ => "idle",
        };
        if (!figure.Player.HasAnimation(clip)) clip = "idle";
        var pace = clip == "walk" ? Math.Clamp(a.Speed / spec.Walk, 0.6, 2.5) : clip == "run" ? Math.Clamp(a.Speed / spec.Run, 0.6, 1.5) : 1;
        figure.Player.SpeedScale = (float)pace;
        if (figure.Clip == clip) return;
        figure.Clip = clip;
        figure.Skeleton.ResetBonePoses();
        figure.Player.Play(clip);
        figure.Player.Seek(a.Id % 7 * 0.4, true);
    }

    private int DrawFarmers(double focusX, double focusY)
    {
        var n = _system.CopyFarmers(focusX, focusY, _farmers);
        int machines = 0, people = 0;
        for (var i = 0; i < n; i++)
        {
            var f = _farmers[i];
            var transform = new Transform3D(new Basis(Vector3.Up, (float)-f.Heading), Place(f.X, f.Y));
            if (f.Machine) _machines.SetInstanceTransform(machines++, transform);
            else _people.SetInstanceTransform(people++, transform);
        }
        _machines.VisibleInstanceCount = machines;
        _people.VisibleInstanceCount = people;
        return n;
    }

    /// <summary>The calendar day of the world clock, for the stage of the crops.</summary>
    public int Day { get; set; } = 1;
}
