using System.Numerics;
using Gde.Anim;
using Gde.Core;

namespace Gde.Tests;

public static class AnimationTests
{
    private static readonly ClipTimes Times = new([.. Enumerable.Repeat(1.5f, Clips.Count)], 1.45f, 4.6f, 0, 0);

    private static readonly AnimParams Still = default;

    private static void Run(Animator a, AnimParams p, float seconds)
    {
        for (var t = 0f; t < seconds; t += 1f / 30) a.Step(p, 1f / 30, Times);
    }

    [Test]
    public static void EveryStateHasASpecAndAWayIn()
    {
        var states = Enum.GetValues<AnimState>();
        Check.Equal(states.Length, AnimTable.States.Length, "one spec per state");
        Check.Equal(Enum.GetValues<UpperAction>().Length, AnimTable.Actions.Length, "one spec per action");
        foreach (var state in states)
            Check.That(state == AnimState.Idle || AnimTable.Transitions.Any(t => t.To == state), $"{state} is reachable");
        foreach (var t in AnimTable.Transitions) Check.That(t.Fade > 0 || t.To == AnimState.Cutscene, $"{t.From} to {t.To} blends");
        Check.Equal(Clips.Source, Clips.SourceNames.Length, "the clips of the model files");
    }

    [Test]
    public static void WalkingSprintingAndStopping()
    {
        var a = new Animator();
        Run(a, Still with { Speed = 1.4f }, 1);
        Check.Equal(AnimState.Locomotion, a.State);
        Run(a, Still with { Speed = 8 }, 0.5f);
        Check.Equal(AnimState.Sprint, a.State);
        Run(a, Still, 2);
        Check.Equal(AnimState.Idle, a.State);
    }

    [Test]
    public static void AFallLocksUntilHalfWayUp()
    {
        var a = new Animator();
        Run(a, Still with { Knocked = true }, 3);
        Check.Equal(AnimState.Knockdown, a.State, "stays down while knocked");
        a.Step(Still, 1f / 30, Times);
        Check.Equal(AnimState.GetUp, a.State);
        Check.That(a.MoveLocked, "cannot walk yet");
        Run(a, Still with { Speed = 2 }, 0.8f);
        Check.That(a.State is AnimState.Start or AnimState.Locomotion && !a.MoveLocked, "walking breaks the get-up off");
    }

    [Test]
    public static void JumpFallLandAndVehicle()
    {
        var a = new Animator();
        a.Step(Still with { Jump = true }, 1f / 30, Times);
        Check.Equal(AnimState.Jump, a.State);
        Run(a, Still with { Airborne = true, VerticalSpeed = -3 }, 0.5f);
        Check.Equal(AnimState.Fall, a.State);
        a.Step(Still, 1f / 30, Times);
        Check.Equal(AnimState.Land, a.State);
        Run(a, Still, 0.5f);
        Run(a, Still with { Vehicle = VehicleSeat.Bike }, 1);
        Check.Equal(AnimState.Ride, a.State);
        Run(a, Still, 0.05f);
        Check.Equal(AnimState.Exit, a.State);
        Run(a, Still, 1);
        Check.Equal(AnimState.Idle, a.State);
    }

    [Test]
    public static void TheUpperLayerHasPrioritiesLeasesAndBases()
    {
        var a = new Animator();
        Check.That(a.Request(UpperAction.Carry), "carry on idle");
        Check.That(!a.Request(UpperAction.Phone), "a weaker action is refused");
        Check.That(a.Request(UpperAction.Aim, 0.2f), "aim pushes carry aside");
        Run(a, Still, 0.5f);
        Check.Equal(UpperAction.None, a.Upper, "the lease ran out");
        Check.That(a.Request(UpperAction.Phone), "phone on idle");
        Run(a, Still with { Water = true }, 0.1f);
        Check.Equal(UpperAction.None, a.Upper, "no phoning while swimming");
        Check.That(!a.Request(UpperAction.Wave), "refused in the water");
    }

    [Test]
    public static void TheWeightsAddUpAndNothingAllocates()
    {
        var a = new Animator();
        var p = Still with { Speed = 3 };
        var samples = new ClipSample[Animator.MaxSamples];
        var walking = Still with { Speed = 1 };
        for (var i = 0; i < 60; i++)
        {
            a.Step(i < 30 ? walking : p, 1f / 30, Times);
            var n = a.Sample(samples, p, Times);
            var total = 0f;
            for (var k = 0; k < n; k++) total += samples[k].Weight;
            Check.That(Math.Abs(total - 1) < 0.02f, $"weights add up, got {total} at step {i}");
        }
        a.Strike(Clip.PunchJab, 0.6f);
        a.Step(p, 0.1f, Times);
        Check.Equal(Clip.PunchJab, a.SampleUpper(Times).Clip);
        Check.Equal(0L, Check.Allocated(() =>
        {
            a.Step(p, 1f / 30, Times);
            a.Sample(samples, p, Times);
            a.SampleUpper(Times);
        }), "bytes");
    }

    [Test]
    public static void ARagdollFallsComesToRestAndGetsUp()
    {
        // a standing figure, then pushed over
        var seed = new Ragdoll(new Vector3[Ragdoll.Count], 1, 0.1f, 0.2f);
        var standing = new Vector3[Ragdoll.Count];
        seed.Pose(new Ragdoll.Keyframe(0, 0, 0.93f, 0, 0, [0, 0], [0.04f, 0.04f], [0.06f, 0.06f], [0.14f, 0.14f]), standing, 0, default);
        var body = new Ragdoll(standing, 1, 0.1f, 0.2f);
        body.Push(new Vector3(3, 0, 0), RagdollKind.Punch);
        for (var i = 0; i < 600 && !body.Sleeping; i++) body.Advance(1f / 60, static (_, _) => (0, false));
        Check.That(body.Sleeping, "comes to rest");
        foreach (var point in body.Points) Check.That(point.Y is > -0.01f and < 0.8f && float.IsFinite(point.X), $"lies on the ground, got {point}");
        body.BeginGetUp(0);
        var done = false;
        for (var i = 0; i < 200 && !done; i++) done = body.StepGetUp(1f / 30);
        Check.That(done && body.Points[Ragdoll.HD].Y > 1.4f, "stands again");
    }

    [Test]
    public static void APostureReachesWhoJoinsLater()
    {
        var simulation = new Simulation();
        var postures = new PostureSystem();
        simulation.Add(postures);
        simulation.Join(new PlayerId(1), "een");
        simulation.Step();
        simulation.Enqueue(new SetPosture(new PlayerId(1), Posture.Crouch));
        simulation.Step();
        simulation.Step();
        simulation.Join(new PlayerId(2), "twee");
        var heard = false;
        for (var i = 0; i < 3; i++)
        {
            simulation.Step();
            heard |= simulation.LastEvents.OfType<PostureChanged>().Any(e => e.Posture == Posture.Crouch);
        }
        Check.That(heard, "the posture is told again");
    }

    [Test]
    public static void WalkersHaveSomethingToDoAndItStaysForAWhile()
    {
        var seen = new HashSet<UpperAction>();
        for (var seed = 0; seed < 400; seed++)
        {
            var now = Habits.Of(seed, 12.3, Company.Alone);
            seen.Add(now);
            Check.Equal(now, Habits.Of(seed, 12.3, Company.Alone), "the same for everyone who looks");
        }
        Check.That(seen.Contains(UpperAction.Phone) && seen.Contains(UpperAction.Eat) && seen.Contains(UpperAction.None), "a mix at lunch");
    }
}
