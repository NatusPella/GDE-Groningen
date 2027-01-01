using Gde.Anim;
using Gde.Core;
using Godot;
using Vector3N = System.Numerics.Vector3;

namespace Gde.Game.Characters;

/// <summary>
/// The falling and getting up of the few people nearby who are knocked down (game/js/ragdoll.js and ragdollmodular.js):
/// the particles of <see cref="Ragdoll"/> are solved back to the bones of the figure and written into a row of the live
/// pose texture, so the figure stays an instance like all others.
/// </summary>
public sealed class CharacterRagdolls
{
    public const int Slots = 8;
    /// <summary>Rows of the live texture: the ragdolls and behind them the people of <see cref="NearBodies"/>.</summary>
    public const int AllRows = Slots + NearBodies.Slots + BoardPoser.Slots;
    /// <summary>Where the rows of <see cref="BoardPoser"/> start.</summary>
    public const int BoardRow = Slots + NearBodies.Slots;

    public sealed class Body
    {
        public required int Slot;
        public required int Rig;
        public required Ragdoll Ragdoll;
        /// <summary>The world point the particles are measured from.</summary>
        public required WorldPos Anchor;
        /// <summary>The figure in that frame: facing and size at the moment of the fall.</summary>
        public required Transform3D Instance;
        public required double Heading;
        public float Down;
    }

    private readonly CharacterRig[] _rigs;
    private readonly PoseSkeleton[] _work;
    private readonly bool[] _used = new bool[Slots];
    /// <summary>Per rig a block of <see cref="Slots"/> rows.</summary>
    public readonly float[][] Rows;
    public readonly ImageTexture[] Textures;
    private readonly byte[][] _bytes;
    // one picture per rig, written again every upload: no new engine object each frame a body moves
    private readonly Image[] _images;
    private readonly bool[] _changed;

    public CharacterRagdolls(CharacterRig[] rigs)
    {
        _rigs = rigs;
        _work = rigs.Select(r => r.Skeleton.Copy()).ToArray();
        Rows = rigs.Select(r => new float[AllRows * r.BoneCount * CharacterRig.TexelsPerBone * 4]).ToArray();
        _bytes = Rows.Select(r => new byte[r.Length * sizeof(float)]).ToArray();
        _changed = new bool[rigs.Length];
        _images = rigs.Select((r, i) => Image.CreateFromData(r.BoneCount * CharacterRig.TexelsPerBone, AllRows, false, Image.Format.Rgbaf, _bytes[i])).ToArray();
        Textures = _images.Select(i => ImageTexture.CreateFromImage(i)).ToArray();
    }

    private static Vector3N N(Vector3 v) => new(v.X, v.Y, v.Z);
    private static Vector3 G(Vector3N v) => new(v.X, v.Y, v.Z);

    /// <summary>Null when all slots are taken: the figure then plays the falling clip.</summary>
    public Body? Start(int rigIndex, in PoseMix mix, WorldPos at, double heading, float wide, float high, int upperMask, int hips)
    {
        var slot = Array.IndexOf(_used, false);
        if (slot < 0) return null;
        var rig = _rigs[rigIndex];
        var (sin, cos) = MathF.SinCos((float)(Math.PI / 2 - heading));
        var instance = new Transform3D(new Basis(new Vector3(cos * wide, 0, -sin * wide), new Vector3(0, high, 0), new Vector3(sin * wide, 0, cos * wide)), Vector3.Zero);
        var live = Rows[rigIndex];
        var pose = mix;

        Vector3 Joint(string name)
        {
            var b = Array.IndexOf(rig.BoneNames, name);
            return instance * (pose.Bone(rig, live, b, upperMask, hips) * rig.BindPositions[b]);
        }

        Span<Vector3N> p = stackalloc Vector3N[Ragdoll.Count];
        for (var k = 0; k < 2; k++)
        {
            // the particle named L lies on +z of the JavaScript game, which is the right side of the pack
            var side = k == 0 ? "R" : "L";
            p[Ragdoll.HL + k] = N(Joint("UpperLeg" + side));
            p[Ragdoll.KL + k] = N(Joint("LowerLeg" + side));
            var foot = Joint("Foot" + side);
            p[Ragdoll.AL + k] = N(foot + (Joint("LowerLeg" + side) - foot).Normalized() * 0.06f * high);
            p[Ragdoll.SL + k] = N(Joint("UpperArm" + side));
            p[Ragdoll.EL + k] = N(Joint("LowerArm" + side));
            p[Ragdoll.WL + k] = N(Joint("Wrist" + side));
        }
        var head = Joint("Head");
        p[Ragdoll.HD] = N(head + (head - Joint("Neck")).Normalized() * 0.13f * high);
        var up = (p[Ragdoll.SL] + p[Ragdoll.SR] - p[Ragdoll.HL] - p[Ragdoll.HR]) / 2;
        var across = p[Ragdoll.HL] - p[Ragdoll.HR];
        var forward = Vector3N.Normalize(Vector3N.Cross(up, across));
        p[Ragdoll.ST] = N(Joint("Torso").Lerp(Joint("Chest"), 0.55f)) + forward * 0.13f * high;

        _used[slot] = true;
        return new Body
        {
            Slot = slot, Rig = rigIndex, Anchor = at, Instance = instance, Heading = heading,
            Ragdoll = new Ragdoll(p, high, rig.HipHalf, rig.ShoulderHalf),
        };
    }

    public void Release(Body body) => _used[body.Slot] = false;

    /// <summary>Solves the particles of a body back to its bones and writes its row.</summary>
    public void Write(Body body)
    {
        var s = _work[body.Rig];
        var toModel = body.Instance.AffineInverse();
        Span<Vector3> p = stackalloc Vector3[Ragdoll.Count];
        for (var i = 0; i < Ragdoll.Count; i++) p[i] = toModel * G(body.Ragdoll.Points[i]);
        s.Rest();

        // 1. the pelvis: up from hips to shoulders, across from one hip to the other
        var hipMid = (p[Ragdoll.HL] + p[Ragdoll.HR]) / 2;
        var shoulderMid = (p[Ragdoll.SL] + p[Ragdoll.SR]) / 2;
        int hips = s.Bone("Hips"), ul = s.Bone("UpperLegL"), ur = s.Bone("UpperLegR");
        Vector3 LegMid() => (s.Position(ul) + s.Position(ur)) / 2;
        var wanted = Frame(shoulderMid - hipMid, p[Ragdoll.HL] - p[Ragdoll.HR]);
        var current = Frame((s.Position("UpperArmL") + s.Position("UpperArmR")) / 2 - LegMid(), s.Position(ur) - s.Position(ul));
        s.Rotate(hips, (wanted * current.Inverse()).GetRotationQuaternion());

        // 2. the hips in place
        var root = s.Bone("Root");
        s.MoveTo(root, s.Position(root) + hipMid - LegMid());

        // 3. neck, limbs, feet
        s.Point(s.Bone("Neck"), s.Bone("Neck"), s.Bone("Head"), p[Ragdoll.HD] - shoulderMid);
        for (var k = 0; k < 2; k++)
        {
            var side = k == 0 ? "R" : "L";
            int upperArm = s.Bone("UpperArm" + side), lowerArm = s.Bone("LowerArm" + side), wrist = s.Bone("Wrist" + side);
            s.Point(upperArm, upperArm, lowerArm, p[Ragdoll.EL + k] - p[Ragdoll.SL + k]);
            s.Point(lowerArm, lowerArm, wrist, p[Ragdoll.WL + k] - p[Ragdoll.EL + k]);
            int thigh = s.Bone("UpperLeg" + side), shin = s.Bone("LowerLeg" + side), foot = s.Bone("Foot" + side);
            s.Point(thigh, thigh, shin, p[Ragdoll.KL + k] - p[Ragdoll.HL + k]);
            // the foot hangs from the root: aim the shin with the offset it has at rest, then put the foot there
            var rested = _rigs[body.Rig].Skeleton;
            var atRest = rested.Position(foot) - rested.Position(shin);
            var now = s.Turned(shin) * (rested.Turned(shin).Inverse() * atRest);
            s.Rotate(shin, PoseSkeleton.FromTo(now.Normalized(), (p[Ragdoll.AL + k] - p[Ragdoll.KL + k]).Normalized()));
            var down = (p[Ragdoll.AL + k] - p[Ragdoll.KL + k]).Normalized();
            s.MoveTo(foot, p[Ragdoll.AL + k] + down * 0.06f);
            s.Rotate(foot, PoseSkeleton.FromTo(Vector3.Up, -down));
        }
        var rig = _rigs[body.Rig];
        s.Write(Rows[body.Rig], body.Slot * rig.BoneCount * CharacterRig.TexelsPerBone * 4);
        _changed[body.Rig] = true;
    }

    private static Basis Frame(Vector3 up, Vector3 side)
    {
        var u = up.Normalized();
        var s = side - u * side.Dot(u);
        s = s.LengthSquared() < 1e-8f ? new Vector3(0, -u.Z, u.Y).Normalized() : s.Normalized();
        return new Basis(u.Cross(s), u, s);
    }

    /// <summary>Somebody else wrote a row of this rig.</summary>
    public void Changed(int rig) => _changed[rig] = true;

    public void Upload()
    {
        for (var r = 0; r < _rigs.Length; r++)
        {
            if (!_changed[r]) continue;
            _changed[r] = false;
            System.Buffer.BlockCopy(Rows[r], 0, _bytes[r], 0, _bytes[r].Length);
            _images[r].SetData(_rigs[r].BoneCount * CharacterRig.TexelsPerBone, AllRows, false, Image.Format.Rgbaf, _bytes[r]);
            Textures[r].Update(_images[r]);
        }
    }
}
