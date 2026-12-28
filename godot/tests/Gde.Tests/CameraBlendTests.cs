using System.Numerics;
using Gde.Linked.Driving;

namespace Gde.Tests;

internal static class CameraBlendTests
{
    [Test]
    public static void ANewStandEasesInAndAFarOneCuts()
    {
        var blend = new CameraBlend();
        var turned = Quaternion.CreateFromAxisAngle(Vector3.UnitY, 1);
        blend.Step(0, new(0, 2, 0), Quaternion.Identity, 60, 0.016);
        var (first, _, fov) = blend.Step(1, new(10, 2, 0), turned, 70, 0);
        Check.That(first.Length() < 2.1f && Math.Abs(fov - 60) < 0.01, "starts where the camera was");
        var (middle, turn, _) = blend.Step(1, new(10, 2, 0), turned, 70, CameraBlend.Seconds / 2);
        Check.That(middle.X > 4 && middle.X < 6 && Quaternion.Dot(turn, turned) > 0.95f, "half way");
        var (end, last, lens) = blend.Step(1, new(10, 2, 0), turned, 70, CameraBlend.Seconds);
        Check.That(end == new Vector3(10, 2, 0) && lens == 70 && Math.Abs(Quaternion.Dot(last, turned)) > 0.9999f && !blend.Running, "arrived");
        var (far, _, _) = blend.Step(0, new(500, 2, 0), Quaternion.Identity, 60, 0.016);
        Check.That(far.X == 500, "a cut");
        var (calm, _, _) = blend.Step(1, new(505, 2, 0), Quaternion.Identity, 60, 0.016, smooth: false);
        Check.That(calm.X == 505, "reduced motion cuts");
        Check.Equal(0L, Check.Allocated(() => blend.Step(1, new(505, 2, 0), Quaternion.Identity, 60, 0.016)), "per frame");
    }
}
