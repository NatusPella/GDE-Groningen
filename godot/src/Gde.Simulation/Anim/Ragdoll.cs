using System.Numerics;

namespace Gde.Anim;

/// <summary>Ground height under a point of the ragdoll's own frame (x east, z south, y up), and whether it is water there.</summary>
public delegate (float Height, bool Water) RagdollGround(float x, float z);

public enum RagdollKind : byte { Hit, Shot, Punch, Blast, Collapse }

/// <summary>
/// The Verlet ragdoll of game/js/ragdoll.js: fourteen particles, distance links, hip, knee and elbow limits, rest, and
/// the get-up poses. It only lives on the screen it is drawn on: every client starts its own from the replicated state.
/// </summary>
public sealed class Ragdoll
{
    public const int Count = 14;
    public const int HL = 0, HR = 1, SL = 2, SR = 3, ST = 4, HD = 5, KL = 6, KR = 7, AL = 8, AR = 9, EL = 10, ER = 11, WL = 12, WR = 13;
    private const float Step = 1f / 60, Gravity = 9.8f, SternumForward = 0.13f;

    private static readonly float[] Radius = [0.1f, 0.1f, 0.09f, 0.09f, 0.1f, 0.11f, 0.06f, 0.06f, 0.05f, 0.05f, 0.05f, 0.05f, 0.045f, 0.045f];
    private static readonly float[] Inverse = [0.6f, 0.6f, 0.7f, 0.7f, 0.5f, 0.9f, 1, 1, 1.3f, 1.3f, 1.2f, 1.2f, 1.5f, 1.5f];
    // knees and feet, hips, chest, head, arms
    private static readonly int[] Group = [1, 1, 2, 2, 2, 3, 0, 0, 0, 0, 4, 4, 4, 4];
    private static readonly (float[] Sideways, float[] Up, float Buckle)[] Impulses =
    [
        ([1.35f, 1, 0.75f, 0.6f, 0.8f], [1.25f, 1, 0.65f, 0.5f, 0.8f], 0),
        ([0, 0.3f, 1, 1.25f, 0.7f], [0, 0, 0.1f, 0.1f, 0.1f], 1.1f),
        ([0, 0.35f, 1, 1.3f, 0.8f], [0, 0, 0, 0, 0], 0.9f),
        ([0.55f, 0.85f, 1.1f, 1.25f, 1.1f], [1.25f, 1, 0.8f, 0.7f, 0.9f], 0),
        ([0, 0, 0, 0, 0], [0, 0, 0, 0, 0], 1.2f),
    ];
    private static readonly (int A, int B, float K)[] Links = BuildLinks();
    private static readonly (int A, int B, float Min)[] Limits =
        [(HL, AL, 0.24f), (HR, AR, 0.24f), (SL, WL, 0.15f), (SR, WR, 0.15f), (KL, KR, 0.15f), (AL, AR, 0.12f), (KL, ST, 0.24f), (KR, ST, 0.24f)];

    private static (int, int, float)[] BuildLinks()
    {
        var links = new List<(int, int, float)>();
        int[] torso = [HL, HR, SL, SR, ST];
        for (var i = 0; i < torso.Length; i++)
            for (var j = i + 1; j < torso.Length; j++) links.Add((torso[i], torso[j], 1));
        links.AddRange([(HD, SL, 1), (HD, SR, 1), (HD, ST, 0.6f), (HL, KL, 1), (KL, AL, 1), (HR, KR, 1), (KR, AR, 1), (SL, EL, 1), (EL, WL, 1), (SR, ER, 1), (ER, WR, 1)]);
        return [.. links];
    }

    public readonly Vector3[] Points = new Vector3[Count];
    private readonly Vector3[] _previous = new Vector3[Count], _before = new Vector3[Count];
    private readonly float[] _floor = new float[Count], _length = new float[Links.Length];
    private readonly bool[] _contact = new bool[Count], _wet = new bool[Count];
    private readonly float _scale;
    private float _accumulator, _simulated, _calm, _low;
    private Vector3 _up, _side, _forward;

    public bool Sleeping { get; private set; }
    public float Simulated => _simulated;

    /// <summary>The points as captured from the figure; the link lengths follow from the standing pose.</summary>
    public Ragdoll(ReadOnlySpan<Vector3> captured, float scale, float hipHalf, float shoulderHalf)
    {
        _scale = scale;
        (HipHalf, ShoulderHalf) = (hipHalf, shoulderHalf);
        var standing = new Vector3[Count];
        Pose(Stand, standing, 0, default);
        for (var i = 0; i < Links.Length; i++) _length[i] = Vector3.Distance(standing[Links[i].A], standing[Links[i].B]);
        captured.CopyTo(Points);
        captured.CopyTo(_previous);
    }

    public float HipHalf { get; }
    public float ShoulderHalf { get; }

    public void Push(Vector3 velocity, RagdollKind kind, float jitter = 0)
    {
        var (sideways, up, buckle) = Impulses[(int)kind];
        Frame();
        var lift = velocity.Y * MathF.Sqrt(Gravity / 13);
        for (var i = 0; i < Count; i++)
        {
            var g = Group[i];
            var v = new Vector3(velocity.X * sideways[g], lift * up[g], velocity.Z * sideways[g]);
            if (buckle > 0 && i is KL or KR) v += new Vector3(_forward.X, 0, _forward.Z) * buckle;
            if (i is SL or EL or WL) v += new Vector3(_side.X, 0, _side.Z) * jitter;
            _previous[i] -= v * Step;
        }
        (Sleeping, _calm) = (false, 0);
        _simulated = Math.Min(_simulated, 1);
    }

    public void Advance(float delta, RagdollGround ground)
    {
        if (delta <= 0 || Sleeping) return;
        _accumulator = Math.Min(_accumulator + delta, Step * 3);
        while (_accumulator >= Step && !Sleeping)
        {
            _accumulator -= Step;
            Substep(ground);
        }
    }

    private void Substep(RagdollGround ground)
    {
        Points.CopyTo(_before, 0);
        _simulated += Step;
        var settle = _low > 0.25f ? Math.Min(0.3f, (_low - 0.25f) * 0.4f) : 0;
        for (var i = 0; i < Count; i++)
        {
            var (height, water) = ground(Points[i].X, Points[i].Z);
            _wet[i] = water;
            _floor[i] = height + Radius[i] * _scale;
            float damp = 0.999f, horizontal = _contact[i] ? 1 - settle : 1, gravity = -Gravity;
            if (water && Points[i].Y < height + 0.02f)
            {
                gravity += Gravity * Math.Min(1.6f, (height + 0.02f - Points[i].Y) / 0.12f);
                damp = 0.9f;
                _floor[i] = height - 2.4f + Radius[i];
            }
            var v = Points[i] - _previous[i];
            _previous[i] = Points[i];
            Points[i] += new Vector3(v.X * damp * horizontal, v.Y * damp + gravity * Step * Step, v.Z * damp * horizontal);
        }
        Array.Clear(_contact);
        for (var it = 0; it < 8; it++)
        {
            for (var c = 0; c < Links.Length; c++) Solve(Links[c].A, Links[c].B, _length[c], Links[c].K, false);
            foreach (var (a, b, min) in Limits) Solve(a, b, min * _scale, 1, true);
            Joints();
            for (var i = 0; i < Count; i++)
                if (Points[i].Y < _floor[i]) (Points[i].Y, _contact[i]) = (_floor[i], true);
        }
        var fastest = 0f;
        var grounded = true;
        for (var i = 0; i < Count; i++)
        {
            if (_contact[i])
            {
                _previous[i].X = Points[i].X - (Points[i].X - _previous[i].X) * 0.9f;
                _previous[i].Z = Points[i].Z - (Points[i].Z - _previous[i].Z) * 0.9f;
                if (_previous[i].Y < Points[i].Y) _previous[i].Y = Points[i].Y;
            }
            fastest = Math.Max(fastest, Vector3.DistanceSquared(Points[i], _before[i]));
            if (!_wet[i] && Points[i].Y > _floor[i] + 0.9f) grounded = false;
        }
        var speed = MathF.Sqrt(fastest) / Step;
        _low = speed < 2.5f && grounded ? _low + Step : 0;
        _calm = speed < 0.15f && grounded ? _calm + Step : 0;
        if (grounded && (_calm > 0.5f || _simulated > 8 || (_low > 2.5f && speed < 0.4f)))
        {
            Sleeping = !_wet[HL] || _simulated > 8;
            if (Sleeping) Points.CopyTo(_previous, 0);
        }
    }

    private void Solve(int a, int b, float rest, float k, bool minimum)
    {
        var d = Points[b] - Points[a];
        var length = d.Length();
        if (length < 1e-6f || (minimum && length >= rest)) return;
        float wa = Inverse[a], wb = Inverse[b];
        var f = (length - rest) / (length * (wa + wb)) * k;
        Points[a] += d * f * wa;
        Points[b] -= d * f * wb;
    }

    /// <summary>The body's own axes: up from hips to shoulders, side from one hip to the other, forward.</summary>
    private void Frame()
    {
        _up = Unit((Points[SL] + Points[SR] - Points[HL] - Points[HR]) / 2);
        var side = Points[HL] - Points[HR];
        _side = Unit(side - _up * Vector3.Dot(side, _up));
        _forward = Vector3.Cross(_up, _side);
    }

    private static Vector3 Unit(Vector3 v) => v.LengthSquared() > 1e-12f ? Vector3.Normalize(v) : Vector3.Zero;

    // moves the previous position along, so that limits in conflict cannot pump energy in
    private void Shift(int i, Vector3 by)
    {
        Points[i] += by;
        _previous[i] += by;
    }

    private void Joints()
    {
        Frame();
        for (var k = 0; k < 2; k++)
        {
            var side = k == 0 ? 1f : -1f;
            int hip = HL + k, knee = KL + k, ankle = AL + k;
            var thigh = Points[knee] - Points[hip];
            var length = Math.Max(thigh.Length(), 1e-6f);
            var t = thigh / length;
            float f = Vector3.Dot(t, _forward), u = Vector3.Dot(t, _up), s = Vector3.Dot(t, _side) * side;
            float nf = Math.Max(f, -0.42f), nu = Math.Min(u, 0.6f), ns = Math.Clamp(s, -0.22f, 0.9f);
            if (nf != f || nu != u || ns != s)
            {
                var d = Unit(_forward * nf + _up * nu + _side * (ns * side)) * length;
                var by = Points[hip] + d - Points[knee];
                Shift(knee, by);
                Shift(ankle, by);
                t = d / length;
            }
            Hinge(knee, ankle, t, false);
        }
        for (var k = 0; k < 2; k++)
        {
            var side = k == 0 ? 1f : -1f;
            int shoulder = SL + k, elbow = EL + k, wrist = WL + k;
            var arm = Points[elbow] - Points[shoulder];
            var length = Math.Max(arm.Length(), 1e-6f);
            var t = arm / length;
            var s = Vector3.Dot(t, _side) * side;
            if (s < -0.35f)
            {
                var by = _side * ((-0.35f - s) * side * length);
                Shift(elbow, by);
                Shift(wrist, by);
            }
            Hinge(elbow, wrist, t, true);
        }
    }

    // legs fold backward, arms forward, around the body's side axis
    private void Hinge(int joint, int end, Vector3 t, bool arm)
    {
        var f = Vector3.Cross(_side, t);
        if (f.LengthSquared() < 1e-8f) return;
        f = Vector3.Normalize(f);
        var along = Vector3.Dot(Points[end] - Points[joint], f);
        if (arm ? along < 0 : along > 0) Shift(end, -f * along);
    }

    // ---- getting up: keyframes in the vertical plane of the body ----

    public sealed record Keyframe(float Seconds, float Px, float Py, float Torso, float Nod, float[] Thigh, float[] Knee, float[] Arm, float[] Elbow);

    private static readonly Keyframe Stand = new(0, 0, 0.93f, 0, 0, [0, 0], [0.04f, 0.04f], [0.06f, 0.06f], [0.14f, 0.14f]);

    private static readonly Keyframe[] OnBack =
    [
        new(0, 0, 0.12f, -MathF.PI / 2, 0, [1.52f, 1.5f], [0.12f, 0.2f], [0.08f, 0.1f], [0.15f, 0.2f]),
        new(0.5f, 0, 0.13f, 0.15f, 0.02f, [2.4f, 2.25f], [2.4f, 2.2f], [-0.45f, -0.45f], [0.1f, 0.1f]),
        new(0.45f, -0.03f, 0.58f, 0.62f, -0.03f, [1.35f, 1.3f], [1.6f, 1.55f], [1, 0.9f], [0.4f, 0.5f]),
        Stand with { Seconds = 0.55f, Px = 0.3f },
    ];

    private static readonly Keyframe[] OnFront =
    [
        new(0, 0, 0.13f, MathF.PI / 2, 0, [-1.5f, -1.52f], [0.15f, 0.1f], [0.1f, 0.12f], [0.2f, 0.15f]),
        new(0.5f, 0, 0.5f, 1.2f, 0.03f, [0.15f, 0.12f], [1.65f, 1.62f], [1.2f, 1.2f], [0.05f, 0.05f]),
        new(0.5f, 0, 0.54f, 0.3f, 0, [1.45f, -0.15f], [1.5f, 1.35f], [0.9f, 0.5f], [0.6f, 0.4f]),
        Stand with { Seconds = 0.55f, Px = 0.28f },
    ];

    private const float BlendTime = 0.45f;
    private Keyframe[]? _rising;
    private Vector3[]? _from;
    private float _riseTime, _heading;
    private Vector3 _origin;

    public bool Rising => _rising is not null;
    public float Heading => _heading;

    /// <summary>Starts the get-up from where the body lies, on its back or on its front.</summary>
    public void BeginGetUp(float ground)
    {
        Frame();
        var onBack = _forward.Y > 0;
        var d = onBack ? -_up : _up;
        _heading = MathF.Atan2(d.Z, d.X);
        _origin = (Points[HL] + Points[HR]) / 2;
        _origin.Y = ground;
        (_rising, _riseTime, _from) = (onBack ? OnBack : OnFront, 0, (Vector3[])Points.Clone());
    }

    /// <summary>True when standing again.</summary>
    public bool StepGetUp(float delta)
    {
        if (_rising is not { } frames) return true;
        _riseTime += delta;
        if (_riseTime < BlendTime)
        {
            var target = new Vector3[Count];
            Pose(frames[0], target, _heading, _origin);
            var k = Smooth(_riseTime / BlendTime);
            for (var i = 0; i < Count; i++) Points[i] = Vector3.Lerp(_from![i], target[i], k);
            return false;
        }
        var t = _riseTime - BlendTime;
        for (var i = 1; i < frames.Length; i++)
        {
            var d = frames[i].Seconds;
            if (t <= d)
            {
                Pose(Mixed(frames[i - 1], frames[i], Smooth(t / d)), Points, _heading, _origin);
                return false;
            }
            t -= d;
        }
        Pose(frames[^1], Points, _heading, _origin);
        return true;
    }

    private static float Smooth(float t) => t * t * (3 - 2 * t);

    private static Keyframe Mixed(Keyframe a, Keyframe b, float t)
    {
        static float L(float x, float y, float k) => x + (y - x) * k;
        float[] P(float[] x, float[] y) => [L(x[0], y[0], t), L(x[1], y[1], t)];
        return new Keyframe(0, L(a.Px, b.Px, t), L(a.Py, b.Py, t), L(a.Torso, b.Torso, t), L(a.Nod, b.Nod, t),
            P(a.Thigh, b.Thigh), P(a.Knee, b.Knee), P(a.Arm, b.Arm), P(a.Elbow, b.Elbow));
    }

    /// <summary>Forward kinematics of a pose in the vertical plane into particles, facing <paramref name="heading"/>.</summary>
    public void Pose(Keyframe pose, Vector3[] into, float heading, Vector3 origin)
    {
        const float hipY = 0.93f, shoulderY = 1.4f, headY = 1.655f, thighLen = 0.44f, shinLen = 0.41f, upperArm = 0.29f, hand = 0.24f, sternumY = 1.22f;
        var (sin, cos) = MathF.SinCos(heading);
        var s = _scale;
        void Put(int i, float x, float y, float z) => into[i] = origin + new Vector3((x * cos - z * sin) * s, y * s, (x * sin + z * cos) * s);
        float th = pose.Torso, tx = MathF.Sin(th), ty = MathF.Cos(th), nx = MathF.Cos(th), ny = -MathF.Sin(th);
        float px = pose.Px, py = pose.Py, up = shoulderY - hipY, su = sternumY - hipY, hu = headY - hipY;
        Put(HL, px, py, HipHalf);
        Put(HR, px, py, -HipHalf);
        float shx = px + tx * up, shy = py + ty * up;
        Put(SL, shx, shy, ShoulderHalf);
        Put(SR, shx, shy, -ShoulderHalf);
        Put(ST, px + tx * su + nx * SternumForward, py + ty * su + ny * SternumForward, 0);
        Put(HD, px + tx * hu + nx * pose.Nod, py + ty * hu + ny * pose.Nod, 0);
        for (var k = 0; k < 2; k++)
        {
            var side = k == 0 ? 1 : -1;
            float a1 = pose.Thigh[k], a2 = a1 - pose.Knee[k];
            float kx = px + MathF.Sin(a1) * thighLen, ky = py - MathF.Cos(a1) * thighLen;
            Put(KL + k, kx, ky, side * HipHalf);
            Put(AL + k, kx + MathF.Sin(a2) * shinLen, ky - MathF.Cos(a2) * shinLen, side * HipHalf);
            float b1 = pose.Arm[k], b2 = b1 + pose.Elbow[k];
            var ex = shx + (-tx * MathF.Cos(b1) + nx * MathF.Sin(b1)) * upperArm;
            var ey = shy + (-ty * MathF.Cos(b1) + ny * MathF.Sin(b1)) * upperArm;
            Put(EL + k, ex, ey, side * (ShoulderHalf + 0.02f));
            Put(WL + k, ex + (-tx * MathF.Cos(b2) + nx * MathF.Sin(b2)) * hand, ey + (-ty * MathF.Cos(b2) + ny * MathF.Sin(b2)) * hand, side * (ShoulderHalf + 0.03f));
        }
    }
}
