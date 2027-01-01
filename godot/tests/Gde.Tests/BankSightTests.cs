using Gde.Linked.Driving;

namespace Gde.Tests;

/// <summary>Behind a swimmer, 1.5 m below the street, the camera looks over the bank instead of into it.</summary>
internal static class BankSightTests
{
    [Test]
    public static void OverOpenWaterTheCameraHangsJustOverTheStreet() =>
        Check.That(Math.Abs(BankSight.Height(-1.5f, 0, [null, null, null, null], 4) - 1.2f) < 1e-3f, "height over water");

    [Test]
    public static void ABankInTheSightLineLiftsTheCamera()
    {
        // the edge halfway along the arm: the line from the swimmer has to pass over it
        var height = BankSight.Height(-1.5f, 0, [null, 0f, 0f, 0f], 4);
        Check.That(Math.Abs(height - 2) < 1e-3f, $"{height:0.00}");
    }

    [Test]
    public static void RightAtTheQuayTheCameraDoesNotClimbHigherThanItsArm()
    {
        var height = BankSight.Height(-1.5f, 0, [0f, 0f, 0f, 0f, 0f, 0f, 0f, 0f], 4);
        Check.That(Math.Abs(height - 2.5f) < 1e-3f, $"{height:0.00}");
    }
}
