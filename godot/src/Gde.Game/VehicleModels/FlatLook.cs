using Gde.Vehicles;
using Godot;

namespace Gde.Game.VehicleModels;

/// <summary>
/// How a vehicle with a flat tyre stands: the body leans and pitches to that corner. The shader takes the same lean
/// back out of the other wheels, so those stay on the road (vehicle_vertex.gdshaderinc: the numbers must match).
/// </summary>
public static class FlatLook
{
    private const float Roll = 0.075f, Pitch = 0.034f, Sag = 0.05f, BikePitch = 0.04f, BikeSag = 0.035f;
    /// <summary>How far the rim knocks the corner up, once a turn of the wheel, in radians of roll.</summary>
    private const float Knock = 0.016f;

    public static Transform3D Lean(FlatWheel wheel, bool twoWheeled, float turned, double speed)
    {
        // +X is left and +Z forward: a positive roll lowers the right flank, a positive pitch the nose
        var roll = twoWheeled ? 0 : wheel.Right() ? Roll : -Roll;
        var pitch = (twoWheeled ? BikePitch : Pitch) * (wheel.Front() ? 1 : -1);
        var jolt = Mathf.Pow(Mathf.Max(0, Mathf.Sin(turned)), 4) * (float)Math.Clamp(Math.Abs(speed) / 6, 0, 1);
        var basis = new Basis(Vector3.Back, roll - jolt * Knock * (wheel.Right() ? 1 : -1)) * new Basis(Vector3.Right, pitch);
        return new Transform3D(basis, Vector3.Down * ((twoWheeled ? BikeSag : Sag) - jolt * 0.018f));
    }
}
