using System.Diagnostics;
using Gde.Anim;
using Godot;

namespace Gde.Game.Characters;

/// <summary>
/// The few people close to the camera are posed by Godot itself: an <see cref="AnimationTree"/> mixes their clips on a
/// <see cref="Skeleton3D"/> and <see cref="TwoBoneIK3D"/> puts their feet on stairs and slopes. The skeleton has no mesh:
/// the pose is written into a row of the live pose texture, so the figure stays an instance like all others. The foot
/// hangs from the shin here (in the pack it hangs from the root), so that the leg is one chain.
/// </summary>
public sealed class NearBodies
{
    /// <summary>How close someone must be, in metres, and how many there are at most.</summary>
    public const float Range = 9;
    public const int Slots = 8;
    private const float MostStep = 0.4f;

    private sealed class Body
    {
        public required long Key;
        public required int Rig, Slot;
        public required Skeleton3D Skeleton;
        public required AnimationTree Tree;
        public required AnimationNodeAnimation[] Clips;
        public required TwoBoneIK3D Ik;
        public required Node3D[] Targets, Poles;
        public required int[] Feet, Knees;
        public int Seen;
        public float Drop;
        public bool Grounded;
        public readonly float[] Lift = new float[2];
        public readonly Basis[] Stood = new Basis[2];
        public Action Read = null!;
        public Callable Updated;
    }

    private readonly Node3D _parent;
    private readonly CharacterRig[] _rigs;
    private readonly float[][] _rows;
    private readonly int _first;
    private readonly int[][] _parents;
    private readonly AnimationLibrary[] _libraries;
    private readonly Dictionary<long, Body> _bodies = [];
    private readonly bool[] _used = new bool[Slots];
    private readonly List<long> _gone = [];
    private static readonly StringName[] Seek = [.. Enumerable.Range(0, 4).Select(i => new StringName($"parameters/seek{i}/seek_request"))];
    private static readonly StringName Second = "parameters/second/blend_amount", Third = "parameters/third/blend_amount", Upper = "parameters/upper/blend_amount";
    private readonly Dictionary<int, StringName>[] _names;
    private int _frame;

    /// <summary>Time spent posing and how many poses that were, for the measurement.</summary>
    public long Ticks { get; private set; }
    public long Posed { get; private set; }
    public double MicrosecondsPerPose => Posed == 0 ? 0 : Ticks * 1e6 / Stopwatch.Frequency / Posed;

    /// <param name="rows">Per rig the live pose rows; ours start at <paramref name="first"/>.</param>
    public NearBodies(Node3D parent, CharacterRig[] rigs, float[][] rows, int first)
    {
        (_parent, _rigs, _rows, _first) = (parent, rigs, rows, first);
        _parents = [.. rigs.Select(Parents)];
        _libraries = [.. rigs.Select(_ => new AnimationLibrary())];
        _names = [.. rigs.Select(_ => new Dictionary<int, StringName>())];
    }

    private static int[] Parents(CharacterRig rig)
    {
        var parents = (int[])rig.Parents.Clone();
        foreach (var side in (string[])["L", "R"])
            parents[Array.IndexOf(rig.BoneNames, "Foot" + side)] = Array.IndexOf(rig.BoneNames, "LowerLeg" + side);
        return parents;
    }

    public void Begin() => _frame++;

    /// <summary>Frees the slots of whoever was not posed this frame.</summary>
    public void End()
    {
        _gone.Clear();
        foreach (var (key, body) in _bodies)
            if (body.Seen != _frame) _gone.Add(key);
        foreach (var key in _gone)
        {
            var body = _bodies[key];
            body.Skeleton.QueueFree();
            body.Tree.QueueFree();
            _used[body.Slot] = false;
            _bodies.Remove(key);
        }
    }

    // where bone b is in model space in one row of the pose texture
    private Transform3D Global(int rig, int row, int b) => _rigs[rig].Pose(row, b) * _rigs[rig].Skeleton.Inverse(b).AffineInverse();

    private Transform3D Local(int rig, int row, int b)
    {
        var parent = _parents[rig][b];
        return parent < 0 ? Global(rig, row, b) : Global(rig, row, parent).AffineInverse() * Global(rig, row, b);
    }

    // one Godot animation per clip of the rig, made when first played
    private StringName Animation(int rig, int clip)
    {
        if (_names[rig].TryGetValue(clip, out var name)) return name;
        _names[rig][clip] = name = new StringName($"c{clip}");
        var range = _rigs[rig].Clips[clip];
        var length = Math.Max(0.05, range.Duration);
        var animation = new Godot.Animation { Length = (float)length };
        for (var b = 0; b < _rigs[rig].BoneCount; b++)
        {
            var path = new NodePath($"Skeleton:{_rigs[rig].BoneNames[b]}");
            int position = animation.AddTrack(Godot.Animation.TrackType.Position3D), rotation = animation.AddTrack(Godot.Animation.TrackType.Rotation3D),
                scale = -1;
            animation.TrackSetPath(position, path);
            animation.TrackSetPath(rotation, path);
            // hardly any bone is ever scaled: only those get a third track
            for (var f = 0; f < range.Frames && scale < 0; f++)
                if (!Local(rig, range.First + f, b).Basis.Scale.IsEqualApprox(Vector3.One)) scale = animation.AddTrack(Godot.Animation.TrackType.Scale3D);
            if (scale >= 0) animation.TrackSetPath(scale, path);
            for (var f = 0; f < range.Frames; f++)
            {
                var time = range.Frames == 1 ? 0 : length * f / (range.Frames - 1);
                var local = Local(rig, range.First + f, b);
                animation.PositionTrackInsertKey(position, time, local.Origin);
                animation.RotationTrackInsertKey(rotation, time, local.Basis.GetRotationQuaternion());
                if (scale >= 0) animation.ScaleTrackInsertKey(scale, time, local.Basis.Scale);
            }
        }
        _libraries[rig].AddAnimation(name, animation);
        return name;
    }

    private Body Make(long key, int rig, int slot)
    {
        var names = _rigs[rig].BoneNames;
        var skeleton = new Skeleton3D { Name = "Skeleton", ModifierCallbackModeProcess = Skeleton3D.ModifierCallbackModeProcessEnum.Manual };
        foreach (var name in names) skeleton.AddBone(name);
        for (var b = 0; b < names.Length; b++) skeleton.SetBoneParent(b, _parents[rig][b]);
        for (var b = 0; b < names.Length; b++) skeleton.SetBoneRest(b, Local(rig, _rigs[rig].Clips[(int)Clip.Idle].First, b));
        skeleton.ResetBonePoses();

        var holder = new Node3D();
        _parent.AddChild(holder);
        holder.AddChild(skeleton);
        var player = new AnimationPlayer { Name = "Player", RootNode = new NodePath("..") };
        holder.AddChild(player);
        player.AddAnimationLibrary("", _libraries[rig]);

        // a, b and c are the three clips of the body, d the clip of the upper body; each is sought to its own moment
        var tree = new AnimationNodeBlendTree();
        var clips = new AnimationNodeAnimation[4];
        for (var i = 0; i < 4; i++)
        {
            clips[i] = new AnimationNodeAnimation { Animation = Animation(rig, (int)Clip.Idle) };
            tree.AddNode($"clip{i}", clips[i]);
            tree.AddNode($"seek{i}", new AnimationNodeTimeSeek());
            tree.ConnectNode($"seek{i}", 0, $"clip{i}");
        }
        var upper = new AnimationNodeBlend2 { FilterEnabled = true };
        foreach (var bone in CharacterRenderer.UpperBones) upper.SetFilterPath(new NodePath($"Skeleton:{bone}"), true);
        tree.AddNode("second", new AnimationNodeBlend2());
        tree.AddNode("third", new AnimationNodeBlend2());
        tree.AddNode("upper", upper);
        tree.ConnectNode("second", 0, "seek0");
        tree.ConnectNode("second", 1, "seek1");
        tree.ConnectNode("third", 0, "second");
        tree.ConnectNode("third", 1, "seek2");
        tree.ConnectNode("upper", 0, "third");
        tree.ConnectNode("upper", 1, "seek3");
        tree.ConnectNode("output", 0, "upper");
        var mixer = new AnimationTree { TreeRoot = tree, CallbackModeProcess = AnimationMixer.AnimationCallbackModeProcess.Manual };
        holder.AddChild(mixer);
        mixer.AnimPlayer = mixer.GetPathTo(player);
        mixer.RootNode = new NodePath("..");
        mixer.Active = true;

        var ik = new TwoBoneIK3D { Name = "Feet" };
        var targets = new Node3D[2];
        var poles = new Node3D[2];
        for (var k = 0; k < 2; k++)
        {
            targets[k] = new Node3D { Name = $"Target{k}" };
            poles[k] = new Node3D { Name = $"Pole{k}" };
            skeleton.AddChild(targets[k]);
            skeleton.AddChild(poles[k]);
        }
        skeleton.AddChild(ik);
        ik.SettingCount = 2;
        for (var k = 0; k < 2; k++)
        {
            var side = k == 0 ? "L" : "R";
            ik.SetRootBoneName(k, "UpperLeg" + side);
            ik.SetMiddleBoneName(k, "LowerLeg" + side);
            ik.SetEndBoneName(k, "Foot" + side);
            ik.SetTargetNode(k, new NodePath($"../Target{k}"));
            ik.SetPoleNode(k, new NodePath($"../Pole{k}"));
        }
        ik.Active = false;
        var body = new Body
        {
            Key = key, Rig = rig, Slot = slot, Skeleton = skeleton, Tree = mixer, Clips = clips, Ik = ik, Targets = targets, Poles = poles,
            Feet = [skeleton.FindBone("FootL"), skeleton.FindBone("FootR")], Knees = [skeleton.FindBone("LowerLegL"), skeleton.FindBone("LowerLegR")],
        };
        body.Read = () => Read(body);
        body.Updated = Callable.From(body.Read);
        return body;
    }

    // the skeleton after its modifiers, as skinning matrices in the row of this person
    private void Read(Body body)
    {
        var rig = body.Rig;
        var into = _rows[rig];
        var at = (_first + body.Slot) * _rigs[rig].BoneCount * CharacterRig.TexelsPerBone * 4;
        for (var b = 0; b < _rigs[rig].BoneCount; b++)
        {
            var global = body.Skeleton.GetBoneGlobalPose(b);
            // the leg is bent for the step; the foot keeps the way it stood
            if (body.Grounded && b == body.Feet[0]) global.Basis = body.Stood[0];
            else if (body.Grounded && b == body.Feet[1]) global.Basis = body.Stood[1];
            var skin = global * _rigs[rig].Skeleton.Inverse(b);
            skin.Origin.Y += body.Drop;
            for (var line = 0; line < 3; line++)
            {
                into[at++] = skin.Basis.X[line];
                into[at++] = skin.Basis.Y[line];
                into[at++] = skin.Basis.Z[line];
                into[at++] = skin.Origin[line];
            }
        }
    }

    private void Play(Body body, int input, int row)
    {
        var ranges = _rigs[body.Rig].Clips;
        var clip = 0;
        while (clip < ranges.Length - 1 && row >= ranges[clip].First + ranges[clip].Frames) clip++;
        var name = Animation(body.Rig, clip);
        if (body.Clips[input].Animation != name) body.Clips[input].Animation = name;
        var frames = ranges[clip].Frames;
        body.Tree.Set(Seek[input], frames == 1 ? 0 : Math.Max(0.05, ranges[clip].Duration) * (row - ranges[clip].First) / (frames - 1));
    }

    /// <summary>
    /// Poses one person and returns their row in the pose texture, or -1 when all slots are taken. <paramref name="lift"/>
    /// gives how much higher the ground is under a point of the model than under the person (null: flat, no IK).
    /// </summary>
    public int Pose(long key, int rig, in PoseMix mix, Func<Vector3, float>? lift, float delta)
    {
        var from = Stopwatch.GetTimestamp();
        if (_bodies.TryGetValue(key, out var body) && body.Rig != rig)
        {
            body.Seen = _frame - 1;
            return -1;
        }
        if (body is null)
        {
            var slot = Array.IndexOf(_used, false);
            if (slot < 0) return -1;
            _used[slot] = true;
            _bodies[key] = body = Make(key, rig, slot);
        }
        var made = body.Seen == 0;
        body.Seen = _frame;

        Play(body, 0, mix.Row0);
        Play(body, 1, mix.Weight1 > 0 ? mix.Row1 : mix.Row0);
        Play(body, 2, mix.Weight2 > 0 ? mix.Row2 : mix.Row0);
        Play(body, 3, mix.UpperWeight > 0 ? mix.UpperRow : mix.Row0);
        var rest = 1 - mix.Weight2;
        body.Tree.Set(Second, rest > 0 ? mix.Weight1 / rest : 0);
        body.Tree.Set(Third, mix.Weight2);
        body.Tree.Set(Upper, mix.UpperWeight);
        body.Tree.Advance(0);

        var skeleton = body.Skeleton;
        body.Grounded = false;
        body.Drop = 0;
        if (lift is not null)
        {
            Span<Vector3> at = stackalloc Vector3[2];
            for (var k = 0; k < 2; k++)
            {
                var foot = skeleton.GetBoneGlobalPose(body.Feet[k]);
                (at[k], body.Stood[k]) = (foot.Origin, foot.Basis);
                var wanted = Math.Clamp(lift(foot.Origin), -MostStep, MostStep);
                // a step is taken in a few frames, not in one
                body.Lift[k] = Mathf.MoveToward(body.Lift[k], wanted, delta <= 0 ? 1 : delta * 2.5f);
                body.Grounded |= Math.Abs(body.Lift[k]) > 0.012f;
            }
            body.Drop = Math.Min(0, Math.Min(body.Lift[0], body.Lift[1]));
            for (var k = 0; k < 2 && body.Grounded; k++)
            {
                body.Targets[k].Position = at[k] with { Y = at[k].Y + body.Lift[k] - body.Drop };
                body.Poles[k].Position = skeleton.GetBoneGlobalPose(body.Knees[k]).Origin + new Vector3(0, 0, 0.6f);
            }
        }
        body.Ik.Active = body.Grounded;

        // the modifiers work now, not at the end of the frame: what they made is read while it is still there
        skeleton.Connect(Skeleton3D.SignalName.SkeletonUpdated, body.Updated, (uint)GodotObject.ConnectFlags.OneShot);
        skeleton.Advance(delta);
        skeleton.Notification((int)Skeleton3D.NotificationUpdateSkeleton);
        if (skeleton.IsConnected(Skeleton3D.SignalName.SkeletonUpdated, body.Updated))
        {
            skeleton.Disconnect(Skeleton3D.SignalName.SkeletonUpdated, body.Updated);
            body.Read();
        }
        // the first pose also builds the skeleton and the clips: that is not the price per frame
        if (!made)
        {
            Ticks += Stopwatch.GetTimestamp() - from;
            Posed++;
        }
        return _first + body.Slot;
    }
}
