using Godot;

namespace Gde.Game.Characters;

/// <summary>The rows of the pose texture one person shows now; the same mix as the shader makes, for what they hold and wear.</summary>
public struct PoseMix
{
    /// <summary>Rows from here on are in the live texture: ragdolls.</summary>
    public const int Live = 4000;

    public int Row0, Row1, Row2, UpperRow;
    public float Weight1, Weight2, UpperWeight;

    public readonly Transform3D Bone(CharacterRig rig, float[] live, int bone, int upperMask, int hips)
    {
        var m = Base(rig, live, bone);
        if (UpperWeight <= 0 || (upperMask >> bone & 1) == 0) return m;
        var upper = Base(rig, live, hips) * rig.Pose(UpperRow, hips).AffineInverse() * rig.Pose(UpperRow, bone);
        return m.InterpolateWith(upper, UpperWeight);
    }

    private readonly Transform3D Base(CharacterRig rig, float[] live, int bone)
    {
        var m = Row0 >= Live ? CharacterRig.PoseAt(live, rig.BoneCount, Row0 - Live, bone) : rig.Pose(Row0, bone);
        var total = 1 - Weight2;
        if (Weight1 > 0 && total > 0) m = m.InterpolateWith(rig.Pose(Row1, bone), Weight1 / total);
        if (Weight2 > 0) m = m.InterpolateWith(rig.Pose(Row2, bone), Weight2);
        return m;
    }
}
