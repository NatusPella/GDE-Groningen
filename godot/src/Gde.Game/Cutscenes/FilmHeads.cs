using Gde.Anim;
using Gde.Game.Characters;
using Gde.Pedestrians;

namespace Gde.Cutscenes;

/// <summary>Measures the figure that plays an actor from its own rig, so the cameras know where the head is.</summary>
public static class FilmHeads
{
    /// <summary>The seed of a named person: a look that is a woman or a man, the same on every screen.</summary>
    public static int Seed(string speaker, bool woman)
    {
        var seed = 0;
        foreach (var c in speaker) seed = (seed * 31 + c) & 0xfffff;
        // CharacterLook.From picks the rig by this hash
        for (; ; seed++)
        {
            var x = Math.Sin(seed * 12.9898 + 78.233) * 43758.5453;
            if ((x - Math.Floor(x) < 0.5) == woman) return seed;
        }
    }

    public static ActorBuild Build(CharacterRig[] rigs, int seed, AgeGroup age = AgeGroup.Adult)
    {
        var look = CharacterLook.From(rigs, seed, age);
        var rig = rigs[look.Rig];
        return Measure(rig, rig.Slots[(int)PartSlot.Head][look.Head].Id, look.Scale);
    }

    /// <summary>The same for a head of the pack by name.</summary>
    public static ActorBuild Measure(CharacterRig rig, string head, float scale)
    {
        var bone = Array.IndexOf(rig.BoneNames, "Head");
        var shape = rig.Heads.TryGetValue(head, out var found) ? found : rig.Heads[rig.Slots[(int)PartSlot.Head][0].Id];
        // the box of the head is measured at the first frame; a later frame moves it with the head bone
        var rest = rig.Pose(0, bone).AffineInverse();
        double At(Clip clip) => (rig.Pose(rig.Clips[(int)clip].First, bone) * (rest * shape.Box.GetCenter())).Y * scale;
        return new ActorBuild(At(Clip.Idle), shape.Box.Size.Y / 2 * scale, At(Clip.Sit), rig.SeatContact * scale);
    }
}
