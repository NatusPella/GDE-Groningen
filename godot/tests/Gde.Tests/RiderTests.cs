using Gde.Linked.Characters;
using Godot;

namespace Gde.Tests;

/// <summary>The figures on two wheelers: the baked riding poses put hands and feet where the vehicle has them.</summary>
public static class RiderTests
{
    private static readonly Lazy<CharacterRig[]> Rigs = new(() =>
    {
        var models = Path.Combine(RulesSource.Repo, "game", "models", "mensen");
        return [CharacterRig.Load(models, "man"), CharacterRig.Load(models, "vrouw")];
    });

    private static Vector3 Joint(CharacterRig rig, int row, string bone)
    {
        var b = Array.IndexOf(rig.BoneNames, bone);
        return rig.Pose(row, b) * rig.BindPositions[b];
    }

    // from the metres of the vehicle (x forward, z right) to the model space of the figure
    private static Vector3 At(CharacterRig rig, float x, float y, float z) => new Vector3(-z, y, x) / rig.Scale;

    [Test]
    public static void EveryRiderReachesGripsAndPedals()
    {
        var wrong = new Dictionary<string, string>();
        foreach (var rig in Rigs.Value)
            for (var seat = 0; seat < RideSeats.Count; seat++)
            {
                var ride = RideSeats.Of(seat);
                var range = rig.Rides[seat];
                Check.Equal(ride.Pedals ? RideSeats.PedalFrames : 1, range.Frames, $"seat {seat} frames");
                for (var f = 0; f < range.Frames; f++)
                    foreach (var (side, sign) in (ReadOnlySpan<(string, int)>)[("L", -1), ("R", 1)])
                    {
                        var hand = Joint(rig, range.First + f, "Wrist" + side);
                        var grip = At(rig, ride.Grip.X, ride.Grip.Y, sign * ride.Grip.Z);
                        if (!(hand.DistanceTo(grip) < 0.16f)) wrong[$"{rig.Scale} {seat} {side} hand"] = $"seat {seat} frame {f} {side}: hand {hand.DistanceTo(grip):0.00} from the grip";
                        var a = MathF.Tau * f / RideSeats.PedalFrames + (side == "L" ? 0 : MathF.PI);
                        var foot = ride.Pedals
                            ? At(rig, ride.Foot.X + RideSeats.Crank * MathF.Cos(a), ride.Foot.Y - RideSeats.Crank * MathF.Sin(a) + RideSeats.Ankle, sign * ride.Foot.Z)
                            : At(rig, ride.Foot.X - (ride.Stands && side == "R" ? ride.Behind : 0), ride.Foot.Y, sign * ride.Foot.Z);
                        var ankle = Joint(rig, range.First + f, "Foot" + side);
                        var knee = Joint(rig, range.First + f, "LowerLeg" + side);
                        var thigh = Joint(rig, range.First + f, "UpperLeg" + side);
                        if (!(knee.Y > ankle.Y && knee.Z > MathF.Min(thigh.Z, ankle.Z))) wrong[$"{rig.Scale} {seat} {side} the"] = $"seat {seat} frame {f} {side}: the knee folds the wrong way";
                        var lower = Array.IndexOf(rig.BoneNames, "LowerLeg" + side);
                        var end = rig.Pose(range.First + f, lower) * rig.BindPositions[Array.IndexOf(rig.BoneNames, "Foot" + side)];
                        if (end.DistanceTo(ankle) > 0.04f) wrong[$"{rig.Scale} {seat} {side} end"] = $"seat {seat} frame {f} {side}: the shin ends {end.DistanceTo(ankle):0.00} from the foot";
                        var shin = rig.BindPositions[Array.IndexOf(rig.BoneNames, "LowerLeg" + side)].DistanceTo(rig.BindPositions[Array.IndexOf(rig.BoneNames, "Foot" + side)]);
                        if (!(MathF.Abs(knee.DistanceTo(ankle) - shin) < 0.08f)) wrong[$"{rig.Scale} {seat} {side} the"] = $"seat {seat} frame {f} {side}: the foot is {knee.DistanceTo(ankle):0.00} from the knee, the shin is {shin:0.00}";
                        if (!(ankle.DistanceTo(foot) < 0.1f)) wrong[$"{rig.Scale} {seat} {side} foot"] = $"seat {seat} frame {f} {side}: foot {ankle.DistanceTo(foot):0.00} from where it belongs";
                    }
                Check.That(Joint(rig, range.First, "Head").Y > Joint(rig, range.First, "Hips").Y + 0.3f, $"seat {seat}: not upright");
            }
        Check.That(wrong.Count == 0, string.Join("\n", wrong.Values));
    }

    [Test]
    public static void EveryTwoWheelerHasASeat()
    {
        Check.Equal(RideSeats.Horse, RideSeats.For("politiepaard"), "horse");
        Check.That(RideSeats.For("bakfiets") != RideSeats.For("stadsfiets"), "the cargo bicycle sits further back");
        Check.That(!RideSeats.Helmet(RideSeats.For("stadsfiets")) && !RideSeats.Helmet(RideSeats.For("deelstep")), "no helmet on a bicycle or step");
        Check.That(RideSeats.Helmet(RideSeats.For("stormvogel")), "a helmet on a motorbike");
    }
}
