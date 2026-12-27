using Gde.Anim;
using Gde.Linked.Characters;
using Godot;

namespace Gde.Tests;

/// <summary>Hands and feet in every clip and baked pose of the rigs.</summary>
public static class LimbTests
{
    private static void Measure(Action<string, Clip, string, float, float?, float, float> each)
    {
        foreach (var name in (string[])["man", "vrouw"])
        {
            var rig = CharacterRig.Load(Path.Combine(RulesSource.Repo, "game", "models", "mensen"), name);
            int Bone(string bone) => Array.IndexOf(rig.BoneNames, bone);
            Vector3 Centre(PartSlot slot, int bone)
            {
                var (sum, n) = (Vector3.Zero, 0);
                foreach (var part in rig.Slots[(int)slot])
                {
                    var mesh = part.Levels[0];
                    for (var v = 0; v < mesh.Positions.Length; v++)
                        if ((int)mesh.Bones[v * 4] == bone && mesh.Weights[v * 4] > 0.6f) (sum, n) = (sum + mesh.Positions[v], n + 1);
                }
                return sum / n;
            }
            foreach (var side in (string[])["L", "R"])
            {
                int wrist = Bone("Wrist" + side), elbow = Bone("LowerArm" + side), foot = Bone("Foot" + side);
                var hand = Centre(PartSlot.Body, wrist);
                var toes = Centre(PartSlot.Feet, foot);
                for (var c = 0; c < rig.Clips.Length; c++)
                    for (var row = rig.Clips[c].First; row < rig.Clips[c].First + rig.Clips[c].Frames; row++)
                    {
                        Vector3 At(int bone) => rig.Pose(row, bone) * rig.BindPositions[bone];
                        var bend = Mathf.RadToDeg((rig.Pose(row, wrist) * hand - At(wrist)).AngleTo(At(wrist) - At(elbow)));
                        var sole = rig.Pose(row, foot);
                        var toe = sole * toes - At(foot);
                        // only a foot that is about flat has a direction to judge
                        var flat = new Vector2(toe.X, toe.Z).Length() > 0.08f && Math.Abs(toe.Y) < 0.04f;
                        var across = sole.Basis * (rig.Pose(0, foot).Basis.Inverse() * Vector3.Right);
                        each(name, (Clip)c, side, bend, flat ? Mathf.RadToDeg(MathF.Atan2(toe.X, toe.Z)) : null,
                            Mathf.RadToDeg(MathF.Asin(Math.Min(1, Math.Abs(across.Normalized().Y)))), toe.Length());
                    }
            }
        }
    }

    [Test]
    public static void HandsAndFeetStayNaturalInEveryClip()
    {
        var wrong = new SortedSet<string>();
        Measure((rig, clip, side, bend, yaw, roll, length) =>
        {
            if (bend > 48) wrong.Add($"{rig} {clip} {side}: wrist bent {bend:0}");
            // in water, falling and dead the feet go where the body goes
            if (clip is Clip.SwimFwd or Clip.SwimIdle or Clip.Death) return;
            if (clip is Clip.Idle or Clip.Walk or Clip.TalkLoop or Clip.Sit or Clip.Driving or Clip.PistolIdle or Clip.UalInteract or Clip.PunchJab && yaw is { } turned && Math.Abs(turned) > 30)
                wrong.Add($"{rig} {clip} {side}: foot turned {turned:0}");
        });
        Check.That(wrong.Count == 0, $"{wrong.Count}: {string.Join("; ", wrong.Take(12))}");
    }
}

