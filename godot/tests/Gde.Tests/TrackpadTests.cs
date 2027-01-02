using Gde.Linked.Controls;

namespace Gde.Tests;

public static class TrackpadTests
{
    [Test]
    public static void ASwipeLooksTheWayTheFingersGo()
    {
        // fingers to the right and down: macOS reports a negative pan, the mouse a positive motion
        var (x, y) = PanLook.AsMouse(-3, -1);
        Check.Equal(3 * PanLook.Pixels, x);
        Check.Equal(PanLook.Pixels, y);
    }

    [Test]
    public static void TheGameLooksAroundWithAPanGesture()
    {
        var source = File.ReadAllText(Path.Combine(SideJobRuleTests.Root(), "src", "Gde.Game", "Input", "GameInput.cs"));
        Check.That(source.Contains("is InputEventPanGesture") && source.Contains("PanLook.AsMouse"), "GameInput turns a pan gesture into a look");
    }
}
