using Gde.Countryside;
using Gde.Game.Characters;
using Gde.Game.Countryside;
using Gde.Game.VehicleModels;
using Godot;

namespace Gde.Game.Police;

/// <summary>
/// The police horses with their riders: near by with skeleton, gait, a rider who moves with the back and reins from the
/// bit to the hands; further off the standing horse as a multimesh. Only this screen's drawing: what a horse does
/// follows from the unit's speed, so every player sees the same.
/// </summary>
public partial class MountedHorses(string modelDirectory) : Node3D
{
    private const int MaxMounted = 16, ReinsPerHorse = 4;
    private const float Near = 70;
    private const long Riders = 1L << 47;

    private sealed class Figure
    {
        public Node3D Root = null!;
        public Skeleton3D Skeleton = null!;
        public AnimationPlayer Player = null!;
        public AnimalMeshes.HorseRig Horse = null!;
        public string Clip = "";
        public int Frame;
    }

    private readonly AnimalMeshes _meshes = new(modelDirectory);
    private readonly Dictionary<int, Figure> _figures = [];
    private readonly MultiMesh?[] _far = new MultiMesh?[Horses.Police.Length];
    private readonly List<int> _stale = [];
    private MultiMesh _reins = null!;
    private int _frame, _strap;

    public override void _Ready()
    {
        var leather = new StandardMaterial3D { AlbedoColor = AnimalMeshes.Rgb(Horses.Leather), Roughness = 0.8f };
        _reins = Many(new BoxMesh { Size = new Vector3(1, 0.012f, 0.022f), Material = leather }, MaxMounted * ReinsPerHorse);
    }

    private MultiMesh Many(Mesh mesh, int capacity)
    {
        var multi = new MultiMesh { TransformFormat = MultiMesh.TransformFormatEnum.Transform3D, Mesh = mesh, InstanceCount = capacity, VisibleInstanceCount = 0 };
        AddChild(new MultiMeshInstance3D { Multimesh = multi, CustomAabb = new Aabb(new Vector3(-5000, -20, -5000), new Vector3(10000, 100, 10000)) });
        return multi;
    }

    public void Begin()
    {
        _frame++;
        _strap = 0;
        foreach (var far in _far)
            if (far is not null) far.VisibleInstanceCount = 0;
    }

    /// <summary>One horse with its officer this frame; <paramref name="at"/> and <paramref name="camera"/> in scene coordinates.</summary>
    public void Set(int unit, Vector3 at, float heading, double speed, Vector3 camera, IRiderSink? riders)
    {
        var coat = (int)((uint)unit % (uint)Horses.Police.Length);
        if (_meshes.HorseOf(coat, police: true) is not { } horse) return;
        var basis = new Basis(Vector3.Up, -heading);
        if (at.DistanceSquaredTo(camera) > Near * Near)
        {
            var far = _far[coat] ??= Many(horse.Still, MaxMounted);
            if (far.VisibleInstanceCount == MaxMounted) return;
            far.SetInstanceTransform(far.VisibleInstanceCount, new Transform3D(basis, at));
            far.VisibleInstanceCount++;
            riders?.Ride(Riders + unit, "politiepaard", at, heading, 0, new RiderWho(unit, Police: true));
            return;
        }
        if (!_figures.TryGetValue(unit, out var figure))
        {
            if (_figures.Count >= MaxMounted) return;
            (var root, var skeleton, var player) = AnimalMeshes.Figure(horse.Rig);
            AddChild(root);
            _figures[unit] = figure = new Figure { Root = root, Skeleton = skeleton, Player = player, Horse = horse };
        }
        figure.Frame = _frame;
        figure.Root.Transform = new Transform3D(basis, at);
        var (clip, pace) = Horses.Gait(speed);
        figure.Player.SpeedScale = pace;
        if (figure.Clip != clip)
        {
            var fresh = figure.Clip.Length == 0;
            figure.Clip = clip;
            figure.Player.Play(clip, fresh ? 0 : 0.3);
        }

        var built = figure.Horse.Horse;
        var fit = AnimalMeshes.Convert(built.Model.Fit) * AnimalMeshes.Convert(built.Model.Armature);
        Vector3 OnBone(int bone, System.Numerics.Vector3 p) => fit * (figure.Skeleton.GetBoneGlobalPose(bone) * new Vector3(p.X, p.Y, p.Z));

        // the rider rises and falls with the saddle
        var bob = Vector3.Up * (OnBone(built.BackBone, built.Saddle).Y - built.Seat);
        riders?.Ride(Riders + unit, "politiepaard", at + bob, heading, 0, new RiderWho(unit, Police: true));

        var seat = RideSeats.Of(RideSeats.Horse);
        for (var side = -1; side <= 1; side += 2)
        {
            var bit = OnBone(built.HeadBone, side < 0 ? built.BitLeft : built.BitRight);
            var hand = new Vector3(seat.Grip.X, seat.Grip.Y, side * seat.Grip.Z) + bob;
            // past the outside of the neck
            var slack = (bit + hand) / 2 + new Vector3(0, -0.05f, side * 0.13f);
            Rein(figure.Root.Transform * bit, figure.Root.Transform * slack);
            Rein(figure.Root.Transform * slack, figure.Root.Transform * hand);
        }
    }

    private void Rein(Vector3 from, Vector3 to)
    {
        var along = to - from;
        var length = along.Length();
        if (length < 0.01f || _strap >= _reins.InstanceCount) return;
        var x = along / length;
        var z = x.Cross(Vector3.Up).Normalized();
        _reins.SetInstanceTransform(_strap++, new Transform3D(new Basis(x * length, z.Cross(x), z), (from + to) / 2));
    }

    public void End()
    {
        _reins.VisibleInstanceCount = _strap;
        _stale.Clear();
        foreach (var (unit, figure) in _figures)
            if (figure.Frame != _frame) _stale.Add(unit);
        foreach (var unit in _stale)
        {
            _figures[unit].Root.QueueFree();
            _figures.Remove(unit);
        }
    }
}
