using Godot;

namespace Gde.Game.Characters;

/// <summary>
/// The skeleton of one rig as numbers, to make poses that are not in the model files and to write a ragdoll: turn, swing
/// and two bone IK in model space (feet on 0, facing +Z). Only Godot's math types.
/// </summary>
public sealed class PoseSkeleton
{
    private readonly int[] _parents;
    private readonly Transform3D _root;
    private readonly Transform3D[] _inverse;
    public readonly Vector3[] Local;
    public readonly Quaternion[] Rotation;
    private readonly Transform3D[] _world;
    public readonly string[] Names;
    public readonly Vector3[] RestLocal;
    public readonly Quaternion[] RestRotation;
    private bool _stale = true;

    public PoseSkeleton(string[] names, int[] parents, Transform3D root, Transform3D[] inverse, Vector3[] restLocal, Quaternion[] restRotation)
    {
        (Names, _parents, _root, _inverse, RestLocal, RestRotation) = (names, parents, root, inverse, restLocal, restRotation);
        Local = (Vector3[])restLocal.Clone();
        Rotation = (Quaternion[])restRotation.Clone();
        _world = new Transform3D[names.Length];
    }

    public PoseSkeleton Copy() => new(Names, _parents, _root, _inverse, RestLocal, RestRotation);

    public int Count => Names.Length;
    public Transform3D Inverse(int bone) => _inverse[bone];
    public int Bone(string name) => Array.IndexOf(Names, name);

    public void Rest()
    {
        RestLocal.CopyTo(Local, 0);
        RestRotation.CopyTo(Rotation, 0);
        _stale = true;
    }

    public void Set(int bone, Quaternion rotation, Vector3 local)
    {
        (Rotation[bone], Local[bone]) = (rotation, local);
        _stale = true;
    }

    public void Changed() => _stale = true;

    public Transform3D World(int bone)
    {
        if (_stale)
        {
            // parents come before their children
            for (var b = 0; b < Count; b++)
                _world[b] = (_parents[b] < 0 ? _root : _world[_parents[b]]) * new Transform3D(new Basis(Rotation[b]), Local[b]);
            _stale = false;
        }
        return _world[bone];
    }

    public Vector3 Position(int bone) => World(bone).Origin;
    public Vector3 Position(string bone) => World(Bone(bone)).Origin;
    public Quaternion Turned(int bone) => World(bone).Basis.Orthonormalized().GetRotationQuaternion();
    private Quaternion ParentTurned(int bone) =>
        _parents[bone] < 0 ? _root.Basis.Orthonormalized().GetRotationQuaternion() : Turned(_parents[bone]);

    public void MoveTo(int bone, Vector3 target)
    {
        var parent = _parents[bone] < 0 ? _root : World(_parents[bone]);
        Local[bone] = parent.AffineInverse() * target;
        _stale = true;
    }

    /// <summary>Turns a bone in model space around its own origin.</summary>
    public void Rotate(int bone, Quaternion by)
    {
        var parent = ParentTurned(bone);
        Rotation[bone] = (parent.Inverse() * by * Turned(bone)).Normalized();
        _stale = true;
    }

    /// <summary>Gives a bone a rotation in model space.</summary>
    public void Aim(int bone, Quaternion world)
    {
        Rotation[bone] = (ParentTurned(bone).Inverse() * world).Normalized();
        _stale = true;
    }

    /// <summary>Around the person's side axis; positive swings an arm forward and tips head and trunk back.</summary>
    public void Swing(string bone, float angle) => Rotate(Bone(bone), new Quaternion(Vector3.Left, angle));

    public static Quaternion FromTo(Vector3 from, Vector3 to)
    {
        var axis = from.Cross(to);
        if (axis.LengthSquared() < 1e-12f) return Quaternion.Identity;
        return new Quaternion(axis.Normalized(), from.AngleTo(to));
    }

    /// <summary>Turns a bone so that the direction from it (or from <paramref name="from"/>) to <paramref name="to"/> becomes <paramref name="direction"/>.</summary>
    public void Point(int bone, int from, int to, Vector3 direction)
    {
        var now = Position(to) - Position(from);
        if (now.LengthSquared() > 1e-10f && direction.LengthSquared() > 1e-10f) Rotate(bone, FromTo(now.Normalized(), direction.Normalized()));
    }

    /// <summary>Analytic two bone IK (modularpeople.js ikTo): the end, now at <paramref name="end"/>, comes to the target.</summary>
    public Vector3 Reach(int upper, int lower, Vector3 end, Vector3 target)
    {
        Vector3 a = Position(upper), b = Position(lower);
        float l1 = a.DistanceTo(b), l2 = b.DistanceTo(end);
        var d = Math.Clamp(a.DistanceTo(target), Math.Abs(l1 - l2) + 1e-4f, l1 + l2 - 1e-4f);
        if (Math.Abs(a.DistanceTo(target) - d) > 1e-4f) target = a + (target - a).Normalized() * d;
        Vector3 u = a - b, v = end - b;
        var current = u.AngleTo(v);
        var wanted = MathF.Acos(Math.Clamp((l1 * l1 + l2 * l2 - d * d) / (2 * l1 * l2), -1, 1));
        var normal = u.Cross(v);
        var bend = normal.LengthSquared() > 1e-10f && Math.Abs(wanted - current) > 1e-5f;
        var after = v;
        if (bend)
        {
            var turn = new Quaternion(normal.Normalized(), wanted - current);
            Rotate(lower, turn);
            after = turn * v;
        }
        var reached = b + after - a;
        Rotate(upper, FromTo(reached.Normalized(), (target - a).Normalized()));
        return target;
    }

    /// <summary>Turns a limb about the line to its end until the elbow or knee points to <paramref name="toward"/>.</summary>
    public void Pole(int upper, int lower, Vector3 end, Vector3 toward)
    {
        var a = Position(upper);
        var axis = (end - a).Normalized();
        var joint = Position(lower) - a;
        joint -= axis * joint.Dot(axis);
        var want = toward - axis * toward.Dot(axis);
        if (joint.LengthSquared() < 1e-8f || want.LengthSquared() < 1e-8f) return;
        joint = joint.Normalized();
        want = want.Normalized();
        Rotate(upper, new Quaternion(axis, MathF.Atan2(joint.Cross(want).Dot(axis), joint.Dot(want))));
    }

    /// <summary>The skinning matrices, three texels (the rows of a 3x4 matrix) per bone.</summary>
    public void Write(float[] into, int at)
    {
        for (var b = 0; b < Count; b++)
        {
            var skin = World(b) * _inverse[b];
            for (var row = 0; row < 3; row++)
            {
                into[at++] = skin.Basis.X[row];
                into[at++] = skin.Basis.Y[row];
                into[at++] = skin.Basis.Z[row];
                into[at++] = skin.Origin[row];
            }
        }
    }
}
