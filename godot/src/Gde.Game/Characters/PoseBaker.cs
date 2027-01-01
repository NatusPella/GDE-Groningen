using Gde.Anim;
using Godot;

namespace Gde.Game.Characters;

/// <summary>
/// The poses the JavaScript game computed every frame (talk gestures, IK with things in the hand, the wheel, the pedals:
/// modularpeople.js), computed once per rig, so that instanced figures can show them at no cost per frame.
/// Offsets are written as in the JavaScript: x forward, y up, z to the right.
/// </summary>
public static class PoseBaker
{
    private const float HandPalm = 0.075f, PedalRadius = 0.17f;

    public sealed record Made(int Frames, double Duration, Action<PoseSkeleton, int> Pose);

    private static Vector3 P(float x, float y, float z) => new(-z, y, x);
    private static float Step(float a, float b, float x) { var k = Math.Clamp((x - a) / (b - a), 0, 1); return k * k * (3 - 2 * k); }

    /// <summary>Where the palms hold a load: metres ahead, up and to each side.</summary>
    public static readonly (float Ahead, float Up, float Aside)
        CarryFrontAt = (0.33f, 0.98f, 0.2f), CarryUpAt = (0.08f, 1.9f, 0.23f), CarryLowAt = (0.25f, 0.95f, 0.18f);

    /// <param name="from">Poses a skeleton as a source clip at a phase 0..1.</param>
    public static Made Of(Clip clip, Action<PoseSkeleton, Clip, float> from)
    {
        Made Still(Action<PoseSkeleton> change, Clip basis = Clip.Idle) => new(2, 1, (s, _) => { from(s, basis, 0); change(s); });
        Made Loop(float seconds, Action<PoseSkeleton, float> change, Clip basis = Clip.Idle)
        {
            var frames = (int)MathF.Ceiling(seconds * 30) + 1;
            return new(frames, seconds, (s, f) => { from(s, basis, 0); change(s, f * seconds / (frames - 1)); });
        }
        Made Over(Clip basis, float seconds, Action<PoseSkeleton> change)
        {
            var frames = (int)MathF.Ceiling(seconds * 30) + 1;
            return new(frames, seconds, (s, f) => { from(s, basis, f / (float)(frames - 1)); change(s); });
        }

        return clip switch
        {
            // the pack's sitting talk throws both hands crossed in front of the chest, huge in a close shot: the hands
            // stay by the lap and one at a time lifts a little
            Clip.SitTalk => Loop(2 / 0.55f, static (s, t) =>
            {
                var ph = t * 0.55f % 2;
                var g = MathF.Sin(Math.Min(1, ph % 1 * 1.3f) * MathF.PI);
                s.Swing("LowerArm" + (ph < 1 ? "L" : "R"), 0.3f * g);
                s.Swing("Head", 0.05f * MathF.Sin(t * 4.1f));
            }, Clip.Sit),
            Clip.TalkGesture => Loop(2 / 0.55f, static (s, t) =>
            {
                var ph = t * 0.55f % 2;
                var k = ph < 1 ? ph : ph - 1;
                var (side, other) = ph < 1 ? ("L", "R") : ("R", "L");
                var g = MathF.Sin(Math.Min(1, k * 1.3f) * MathF.PI);
                s.Swing("UpperArm" + side, 0.35f * g);
                s.Swing("LowerArm" + side, 0.9f * g);
                s.Swing("LowerArm" + other, 0.25f);
                s.Swing("Head", 0.06f + 0.05f * MathF.Sin(t * 4.1f));
            }),
            Clip.Phone => Still(static s => Phone(s, "R")),
            Clip.PhoneLeft => Still(static s => Phone(s, "L")),
            Clip.Drink => Loop(4, static (s, t) => Consume(s, "R", t, true)),
            Clip.DrinkLeft => Loop(4, static (s, t) => Consume(s, "L", t, true)),
            Clip.Eat => Loop(4, static (s, t) => Consume(s, "R", t, false)),
            Clip.EatLeft => Loop(4, static (s, t) => Consume(s, "L", t, false)),
            Clip.Bag => Still(static s => Hand(s, "R", P(0.05f, 0.72f, 0.22f))),
            Clip.BagLeft => Still(static s => Hand(s, "L", P(0.05f, 0.72f, -0.22f))),
            // within reach of both figures: further out or lower and the palms miss the load by up to 11 cm
            Clip.CarryFront => Still(static s => Both(s, CarryFrontAt.Ahead, CarryFrontAt.Up, CarryFrontAt.Aside)),
            Clip.CarryUp => Still(static s => Both(s, CarryUpAt.Ahead, CarryUpAt.Up, CarryUpAt.Aside)),
            Clip.CarryLow => Still(static s => Both(s, CarryLowAt.Ahead, CarryLowAt.Up, CarryLowAt.Aside)),
            Clip.Stick => Still(static s => Hand(s, "R", P(0.2f, 0.85f, 0.25f))),
            Clip.Rollator => Still(static s =>
            {
                s.Swing("Abdomen", -0.38f);
                s.Swing("Head", 0.2f);
                Both(s, 0.42f, 0.9f, 0.2f);
            }),
            // the pack's aiming clip bows the trunk and looks down: upright again (modularpeople.js aimUpright)
            Clip.Aim => Over(Clip.PistolIdle, 1.7f, static s =>
            {
                Upright(s, "Abdomen", "Hips", "Neck", 3);
                Upright(s, "Neck", "Neck", "Head", 8);
            }),
            Clip.Wheel => Over(Clip.Driving, 1.67f, Wheel),
            Clip.Passenger => Still(Passenger, Clip.Sit),
            Clip.Ride => new Made(33, 1, (s, f) => { from(s, Clip.Sit, 0); Pedal(s, -MathF.Tau * f / 32); }),
            Clip.Photo => Still(static s => Both(s, 0.3f, 1.5f, 0.08f)),
            Clip.Clap => Loop(MathF.Tau / 18 * 4, static (s, t) => Both(s, 0.3f, 1.2f, 0.03f + 0.11f * (0.5f - 0.5f * MathF.Sin(t * 18)))),
            Clip.HandsUp => Still(static s => Both(s, 0.05f, 1.85f, 0.3f)),
            Clip.Read => Still(static s =>
            {
                s.Swing("Head", -0.2f);
                Both(s, 0.32f, 1.12f, 0.12f);
            }),
            Clip.ReadProne => Still(Prone),
            // on the grass, not on a chair that is not there (picnicpeople.js SIT_GROUND): leaning back on the hands
            // with the legs stretched, or the arms round the knees
            Clip.Umbrella => Still(static s => Hand(s, "R", P(0.24f, 1.22f, 0.16f))),
            Clip.GroundLean => Still(static s =>
            {
                OnGround(s, 0.3f, 0.72f);
                Both(s, -0.36f, 0.06f, 0.24f);
            }, Clip.Sit),
            Clip.GroundHug => Still(static s =>
            {
                OnGround(s, -0.12f, 0.42f);
                Both(s, 0.34f, 0.36f, 0.1f);
            }, Clip.Sit),
            Clip.Kick => new Made(16, 0.5, (s, f) =>
            {
                // the right leg back, then through the ball and up
                var t = f / 15f;
                var back = MathF.Sin(MathF.PI * Math.Min(1, t / 0.4f)) * (t < 0.4f ? 1 : 0);
                var through = t < 0.3f ? 0 : MathF.Sin(MathF.PI * Math.Min(1, (t - 0.3f) / 0.7f));
                from(s, Clip.Idle, 0);
                s.Swing("Abdomen", -0.2f * through);
                int up = s.Bone("UpperLegR"), lo = s.Bone("LowerLegR"), foot = s.Bone("FootR");
                var ankle = s.World(lo).AffineInverse() * s.Position("FootR");
                var target = s.Position("FootR") + P(0.6f * through - 0.45f * back, 0.45f * through + 0.3f * back, 0);
                var reached = s.Reach(up, lo, s.World(lo) * ankle, target);
                s.Pole(up, lo, reached, P(1, 0.2f, 0));
                s.MoveTo(foot, reached);
            }),
            // the gestures of the films: each its own movement, over whatever the legs do
            Clip.Nod => Loop(1.4f, static (s, t) => s.Swing("Head", -0.28f * MathF.Max(0, MathF.Sin(t / 1.4f * MathF.Tau * 2)))),
            Clip.Shake => Loop(1.4f, static (s, t) => s.Rotate(s.Bone("Head"), new Quaternion(Vector3.Up, 0.42f * MathF.Sin(t / 1.4f * MathF.Tau * 2)))),
            // both hands open and a little up and out, the head to one side
            Clip.Shrug => Still(static s =>
            {
                Hand(s, "L", P(0.24f, 1.12f, -0.4f));
                Hand(s, "R", P(0.24f, 1.12f, 0.4f));
                s.Rotate(s.Bone("Head"), new Quaternion(Vector3.Back, 0.16f));
            }),
            Clip.Point => Still(static s => Hand(s, "R", P(0.56f, 1.38f, 0.22f))),
            // head back and the shoulders going, a hand on the belly
            Clip.Laugh => Loop(0.9f, static (s, t) =>
            {
                var shake = MathF.Sin(t / 0.9f * MathF.Tau * 3);
                s.Swing("Abdomen", 0.08f + 0.04f * shake);
                s.Swing("Head", 0.24f + 0.05f * shake);
                Hand(s, "L", P(0.2f, 0.98f + 0.015f * shake, -0.04f));
            }),
            // the fist drawn back and out to the shoulder of who stands there
            Clip.Punch => new Made(31, 1, (s, f) =>
            {
                from(s, Clip.Idle, 0);
                var t = f / 30f;
                var back = Step(0, 0.3f, t) - Step(0.3f, 0.45f, t);
                var out_ = Step(0.3f, 0.45f, t) - Step(0.65f, 1, t);
                s.Swing("Abdomen", -0.14f * out_);
                Hand(s, "R", P(0.08f - 0.14f * back + 0.5f * out_, 1.1f + 0.2f * (back + out_), 0.26f - 0.08f * out_));
            }),
            // both arms forward and round
            Clip.Hug => Still(static s =>
            {
                s.Swing("Abdomen", -0.14f);
                Hand(s, "L", P(0.5f, 1.22f, 0.06f));
                Hand(s, "R", P(0.44f, 1.1f, -0.06f));
            }),
            Clip.Behind => Still(static s => Both(s, -0.2f, 0.92f, 0.06f)),
            _ => throw new ArgumentOutOfRangeException(nameof(clip), clip, "not a baked pose"),
        };
    }

    /// <summary>
    /// A rider on a seat of <see cref="RideSeats"/>: the hip on the saddle, the back leaning, the hands on the grips and
    /// the feet on the pedals, the pegs or the floor. <paramref name="scale"/> is how large the figure is drawn, so that
    /// hands and feet end where the vehicle mesh has them.
    /// </summary>
    public static Made Riding(int seat, float scale, Action<PoseSkeleton, Clip, float> from)
    {
        var ride = RideSeats.Of(seat);
        var frames = ride.Pedals ? RideSeats.PedalFrames : 1;
        return new Made(frames, 1, (s, f) =>
        {
            from(s, ride.Stands ? Clip.Idle : Clip.Sit, 0);
            Vector3 At(float x, float y, float z) => P(x / scale, y / scale, z / scale);
            var ankles = Ankles(s);
            // the legs hang from the body next to the hips, so the body is what moves
            var body = s.Bone("Body");
            s.MoveTo(body, s.Position(body) + At(ride.Hip.X, ride.Hip.Y, 0) - s.Position("Hips"));
            for (var it = 0; it < 3; it++) s.Point(s.Bone("Abdomen"), s.Bone("Hips"), s.Bone("Neck"), P(MathF.Sin(ride.Lean), MathF.Cos(ride.Lean), 0));
            // the face looks up the road, however far the back leans
            s.Point(s.Bone("Neck"), s.Bone("Neck"), s.Bone("Head"), P(0.12f, 1, 0));
            var turn = MathF.Tau * f / RideSeats.PedalFrames;
            foreach (var (side, k) in (ReadOnlySpan<(string, int)>)[("L", 0), ("R", 1)])
            {
                var z = k == 0 ? -ride.Foot.Z : ride.Foot.Z;
                var (x, y) = (ride.Foot.X - (ride.Stands && k == 1 ? ride.Behind : 0), ride.Foot.Y);
                if (ride.Pedals)
                {
                    // forward, then down: the way the crank of the mesh goes round (vehicle_vertex.gdshaderinc)
                    var a = turn + k * MathF.PI;
                    (x, y) = (ride.Foot.X + RideSeats.Crank * MathF.Cos(a), ride.Foot.Y - RideSeats.Crank * MathF.Sin(a) + RideSeats.Ankle);
                }
                Leg(s, side, ankles[k], At(x, y, z), P(1, 0.3f, k == 0 ? -ride.Knee : ride.Knee));
            }
            Hand(s, "L", At(ride.Grip.X, ride.Grip.Y, -ride.Grip.Z));
            Hand(s, "R", At(ride.Grip.X, ride.Grip.Y, ride.Grip.Z));
        });
    }

    /// <summary>How high the hips and the soles of somebody on the ground are.</summary>
    private const float GroundHip = 0.14f, GroundSole = 0.08f;

    // the hips just above the ground, the back leaning, the feet ahead with the knees up
    private static void OnGround(PoseSkeleton s, float lean, float ahead)
    {
        var ankles = Ankles(s);
        var body = s.Bone("Body");
        s.MoveTo(body, s.Position(body) + P(0, GroundHip, 0) - s.Position("Hips"));
        for (var it = 0; it < 3; it++) s.Point(s.Bone("Abdomen"), s.Bone("Hips"), s.Bone("Neck"), P(-MathF.Sin(lean), MathF.Cos(lean), 0));
        s.Point(s.Bone("Neck"), s.Bone("Neck"), s.Bone("Head"), P(0.12f, 1, 0));
        foreach (var (side, k) in (ReadOnlySpan<(string, int)>)[("L", 0), ("R", 1)])
            Leg(s, side, ankles[k], P(ahead, GroundSole, k == 0 ? -0.12f : 0.12f), P(0, 1, 0));
    }

    // the feet hang from the root: where each ankle sits on its shin, before the body moves away from them
    internal static Vector3[] Ankles(PoseSkeleton s)
    {
        var ankles = new Vector3[2];
        for (var k = 0; k < 2; k++)
        {
            var side = k == 0 ? "L" : "R";
            ankles[k] = s.World(s.Bone("LowerLeg" + side)).AffineInverse() * s.Position("Foot" + side);
        }
        return ankles;
    }

    // one foot to a point, the knee towards a side
    internal static void Leg(PoseSkeleton s, string side, Vector3 ankle, Vector3 target, Vector3 knee)
    {
        int up = s.Bone("UpperLeg" + side), lo = s.Bone("LowerLeg" + side), foot = s.Bone("Foot" + side);
        var reached = s.Reach(up, lo, s.World(lo) * ankle, target);
        s.Pole(up, lo, reached, knee);
        // put the foot where the shin ends
        s.MoveTo(foot, reached);
    }

    /// <summary>One hand to a point in model space, the elbow down and out; the palm ends on the point.</summary>
    internal static void Hand(PoseSkeleton s, string side, Vector3 target)
    {
        int up = s.Bone("UpperArm" + side), lo = s.Bone("LowerArm" + side), wrist = s.Bone("Wrist" + side);
        var out_ = side == "R" ? 1f : -1f;
        for (var it = 0; it < 2; it++)
        {
            var aim = target;
            if (it > 0) aim -= (s.Position(wrist) - s.Position(lo)).Normalized() * HandPalm;
            var reached = s.Reach(up, lo, s.Position(wrist), aim);
            s.Pole(up, lo, reached, P(0, -1, out_ * 0.6f));
        }
    }

    private static void Both(PoseSkeleton s, float x, float y, float z)
    {
        Hand(s, "L", P(x, y, -z));
        Hand(s, "R", P(x, y, z));
    }

    private static void Phone(PoseSkeleton s, string side)
    {
        Hand(s, side, P(0.07f, 1.57f, side == "R" ? 0.13f : -0.13f));
        s.Swing("Head", 0.05f);
    }

    // 4 s a round: up, sip or bite, down, rest
    private static void Consume(PoseSkeleton s, string side, float t, bool drink)
    {
        var c = t % 4;
        var up = Step(0, 0.8f, c) * (1 - Step(2.2f, 3, c));
        var sip = Step(0.8f, 1.3f, c) * (1 - Step(1.9f, 2.2f, c));
        var at = new Vector3(0.12f, 0.86f, 0.2f).Lerp(new Vector3(0.2f, 1.5f, 0.07f), up);
        Hand(s, side, P(at.X, at.Y, side == "R" ? at.Z : -at.Z));
        if (drink) s.Swing("Head", -0.06f * sip);
    }

    private static void Upright(PoseSkeleton s, string bone, string from, string to, float degrees)
    {
        for (var it = 0; it < 2; it++)
        {
            var d = s.Position(to) - s.Position(from);
            var lean = Mathf.RadToDeg(MathF.Atan2(d.Z, d.Y));
            if (lean > degrees) s.Swing(bone, Mathf.DegToRad(lean - degrees));
        }
    }

    // modularpeople.js seatIK without a known wheel: in front of the shoulders, elbows at 130 degrees
    private static void Wheel(PoseSkeleton s)
    {
        var upper = s.Position("UpperArmL").DistanceTo(s.Position("LowerArmL"));
        var lower = s.Position("LowerArmL").DistanceTo(s.Position("WristL"));
        var d = MathF.Sqrt(upper * upper + lower * lower - 2 * upper * lower * MathF.Cos(2.27f - 0.12f)) + HandPalm;
        const float down = -0.2f;
        var ahead = MathF.Sqrt(Math.Max(0.01f, d * d - down * down));
        foreach (var side in (ReadOnlySpan<string>)["L", "R"]) Hand(s, side, s.Position("UpperArm" + side) + P(ahead, down, 0));
    }

    // on the belly with a book: the body tipped forward to the ground, the chest lifted and the hands out in front
    private static void Prone(PoseSkeleton s)
    {
        var ankles = new Vector3[2];
        for (var k = 0; k < 2; k++)
        {
            var side = k == 0 ? "L" : "R";
            ankles[k] = s.World(s.Bone("LowerLeg" + side)).AffineInverse() * s.Position("Foot" + side);
        }
        var body = s.Bone("Body");
        s.Swing("Body", -1.55f);
        s.MoveTo(body, s.Position(body) + P(0, 0.14f, 0) - s.Position("Hips"));
        s.Swing("Abdomen", 0.35f);
        s.Swing("Head", 0.8f);
        for (var k = 0; k < 2; k++)
        {
            var side = k == 0 ? "L" : "R";
            // the feet hang from the root: put each where its shin now ends, the toes down
            s.MoveTo(s.Bone("Foot" + side), s.World(s.Bone("LowerLeg" + side)) * ankles[k]);
            s.Swing("Foot" + side, -1.4f);
        }
        var chest = s.Position("UpperArmL").Lerp(s.Position("UpperArmR"), 0.5f);
        foreach (var (side, z) in (ReadOnlySpan<(string, float)>)[("L", -0.13f), ("R", 0.13f)]) Hand(s, side, new Vector3(-z, 0.14f, chest.Z + 0.27f));
    }

    private static void Passenger(PoseSkeleton s)
    {
        foreach (var side in (ReadOnlySpan<string>)["L", "R"])
            Hand(s, side, s.Position("UpperLeg" + side).Lerp(s.Position("LowerLeg" + side), 0.6f) + Vector3.Up * 0.07f);
    }

    // cycling: trunk 17 degrees forward, the knee nearly straight at the bottom, feet half a turn apart
    private static void Pedal(PoseSkeleton s, float angle)
    {
        const float lean = 0.3f;
        for (var it = 0; it < 3; it++) s.Point(s.Bone("Abdomen"), s.Bone("Hips"), s.Bone("Neck"), P(MathF.Sin(lean), MathF.Cos(lean), 0));
        s.Point(s.Bone("Neck"), s.Bone("Neck"), s.Bone("Head"), P(0.08f, 1, 0));
        foreach (var (side, k) in (ReadOnlySpan<(string, int)>)[("L", 0), ("R", 1)])
        {
            int up = s.Bone("UpperLeg" + side), lo = s.Bone("LowerLeg" + side), foot = s.Bone("Foot" + side);
            var hip = s.Position(up);
            var l1 = hip.DistanceTo(s.Position(lo));
            var l2 = s.Position(lo).DistanceTo(s.Position(foot));
            var d = MathF.Sqrt(l1 * l1 + l2 * l2 - 2 * l1 * l2 * MathF.Cos(2.7f));
            var by = -0.95f * d;
            var bx = MathF.Sqrt(Math.Max(0, d * d - by * by));
            var a = angle + k * MathF.PI;
            var target = hip + P(bx + PedalRadius * MathF.Sin(a), by + PedalRadius * (1 - MathF.Cos(a)), 0);
            // the foot hangs from the root: the shin is aimed at where the ankle must be, then the foot put there
            s.Reach(up, lo, s.Position(foot), target);
            s.Pole(up, lo, target, P(0, 1, 0));
            s.MoveTo(foot, target);
        }
        var seat = s.Position("Hips");
        foreach (var (side, z) in (ReadOnlySpan<(string, float)>)[("L", -0.28f), ("R", 0.28f)]) Hand(s, side, seat + P(0.43f, 0.12f, z));
    }
}
