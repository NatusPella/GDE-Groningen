using Gde.Vehicles;
using Godot;

namespace Gde.Game.Characters;

/// <summary>
/// Somebody getting in or out (#1533): the figure is posed every frame to its points (<see cref="BoardBody"/>) and
/// written into a row of the live pose texture, so it stays an instance like all others. Feet are planted, hands lie on
/// what they hold.
/// </summary>
public static class BoardPoser
{
    /// <summary>How many can be posed in one frame, per rig.</summary>
    public const int Slots = 8;

    private const float Ankle = 0.08f;

    /// <param name="s">A skeleton of the rig to work in.</param>
    /// <param name="toModel">From scene space to the space of the figure instance.</param>
    /// <param name="scene">A world point in scene space.</param>
    public static void Pose(PoseSkeleton s, Transform3D toModel, in BoardBody body, Func<Gde.Core.WorldPos, Vector3> scene)
    {
        s.Rest();
        var feet = (L: toModel * scene(body.FootL), R: toModel * scene(body.FootR));
        var hips = toModel * scene(body.Hip);
        var ankles = PoseBaker.Ankles(s);
        // no lower than sitting allows, and no higher than a planted foot can be reached
        var leg = s.Position("UpperLegR").DistanceTo(s.Position("LowerLegR")) + s.Position("LowerLegR").DistanceTo(s.Position("FootR"));
        if (body.Cab <= 0)
        {
            var across = MathF.Min(new Vector2(feet.L.X - hips.X, feet.L.Z - hips.Z).Length(), new Vector2(feet.R.X - hips.X, feet.R.Z - hips.Z).Length());
            var reach = MathF.Sqrt(MathF.Max(0.04f, leg * leg * 0.985f - across * across));
            hips.Y = MathF.Min(hips.Y, MathF.Min(feet.L.Y, feet.R.Y) + Ankle + reach);
        }
        var root = s.Bone("Body");
        s.MoveTo(root, s.Position(root) + hips - s.Position("Hips"));
        var lean = (float)body.Lean;
        for (var it = 0; it < 3; it++) s.Point(s.Bone("Abdomen"), s.Bone("Hips"), s.Bone("Neck"), new Vector3(0, MathF.Cos(lean), MathF.Sin(lean)));
        s.Point(s.Bone("Neck"), s.Bone("Neck"), s.Bone("Head"), new Vector3(0, 1, 0.12f));
        PoseBaker.Leg(s, "L", ankles[0], feet.L + Vector3.Up * Ankle, new Vector3(0.15f, 0.2f, 1));
        PoseBaker.Leg(s, "R", ankles[1], feet.R + Vector3.Up * Ankle, new Vector3(-0.15f, 0.2f, 1));
        PoseBaker.Hand(s, "L", toModel * scene(body.HandL));
        PoseBaker.Hand(s, "R", toModel * scene(body.HandR));
    }
}
