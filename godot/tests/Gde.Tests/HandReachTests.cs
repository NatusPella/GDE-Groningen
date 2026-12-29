using Gde.Anim;
using Gde.Linked.Characters;
using Godot;

namespace Gde.Tests;

/// <summary>Where the hands of the carrying, walking aid and sitting poses end up (#1756).</summary>
public static class HandReachTests
{
    [Test]
    public static void ThePalmsReachTheLoadAndTheHandlesOfTheRollator()
    {
        foreach (var (name, rig) in Rigs())
            foreach (var (clip, at) in (ReadOnlySpan<(Clip, (float Ahead, float Up, float Aside))>)
            [
                (Clip.CarryFront, PoseBaker.CarryFrontAt), (Clip.CarryUp, PoseBaker.CarryUpAt), (Clip.CarryLow, PoseBaker.CarryLowAt),
                (Clip.Rollator, (0.43f, 0.9f, 0.21f)),
            ])
                foreach (var side in (string[])["L", "R"])
                {
                    var palm = Palm(rig, clip, side);
                    var miss = (new Vector3(Math.Abs(palm.X), palm.Y, palm.Z) - new Vector3(at.Aside, at.Up, at.Ahead)).Length();
                    Check.That(miss < 0.05f, $"{name} {clip} {side}: {miss * 100:0.0} cm off");
                }
    }

    [Test]
    public static void SomeElderlyWalkWithAStickOrARollator()
    {
        var aids = Enumerable.Range(1, 2000).Select(Habits.AidOf).ToList();
        Check.That(aids.Count(a => a == UpperAction.Stick) / 2000.0 is > 0.13 and < 0.23, "sticks");
        Check.That(aids.Count(a => a == UpperAction.Rollator) / 2000.0 is > 0.04 and < 0.11, "rollators");
    }

    private static IEnumerable<(string, CharacterRig)> Rigs() =>
        ((string[])["man", "vrouw"]).Select(n => (n, CharacterRig.Load(Path.Combine(RulesSource.Repo, "game", "models", "mensen"), n)));

    private static Vector3 At(CharacterRig rig, Clip clip, string bone)
    {
        var b = Array.IndexOf(rig.BoneNames, bone);
        return rig.Pose(rig.Clips[(int)clip].First, b) * rig.BindPositions[b];
    }

    private static Vector3 Palm(CharacterRig rig, Clip clip, string side)
    {
        var wrist = At(rig, clip, "Wrist" + side);
        return wrist + (wrist - At(rig, clip, "LowerArm" + side)).Normalized() * 0.075f;
    }
}
