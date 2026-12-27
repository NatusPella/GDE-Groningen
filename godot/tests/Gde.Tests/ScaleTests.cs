using Gde.Moves;
using Gde.Police;
using Gde.Vehicles;

namespace Gde.Tests;

/// <summary>Sizes and speeds in metres that the JavaScript game fixes.</summary>
public static class ScaleTests
{
    private static VehicleCatalog Catalog() => VehicleCatalog.Parse(File.ReadAllText("data-src/vehicles/vehicles.json"));

    private static void Near(double expected, double actual, string what) =>
        Check.That(Math.Abs(actual - expected) < 0.01, $"{what}: expected {expected}, got {actual}");

    [Test]
    public static void PaceOnFootIsThatOfTheJavaScriptGame()
    {
        Near(3.0, Stance.WalkSpeed, "walk");
        Near(6.8, Stance.RunSpeed, "run");
        Check.That(MuggingRules.FleeSpeed < Stance.RunSpeed, "a runner catches a mugger");
    }

    [Test]
    public static void TheFollowCameraHangsAsInTheJavaScriptGame()
    {
        Near(3.68, FollowRig.Foot.Radius, "arm on foot");
        Near(1.3, FollowRig.Foot.Eye, "pivot on foot");
        Near(23.43, FollowRig.DefaultPitch * 180 / Math.PI, "pitch");
        var catalog = Catalog();
        var car = FollowRig.Of(catalog["mussie"], 1.46);
        Near(3.68 * 3.68 / 2.4, car.Radius, "arm behind a 3.68 m car");
        Near(0, car.Ahead, "a low car");
        var lorry = FollowRig.Of(catalog["bakwagen"], 3.63);
        Check.That(lorry.Eye > 2.8 && lorry.Ahead > 2 && lorry.Radius > 11, $"behind a lorry: {lorry}");
    }

    [Test]
    public static void VehiclesAndPeopleHaveRealSizes()
    {
        foreach (var spec in Catalog().All)
        {
            var (min, max) = spec.Family switch
            {
                VehicleFamily.Car => (2.0, 6.0),
                VehicleFamily.Truck => (6.0, 9.5),
                VehicleFamily.Bus => (8.0, 13.0),
                VehicleFamily.Bicycle => (1.6, 2.7),
                _ => (0.9, 100.0),
            };
            Check.That(spec.Length >= min && spec.Length <= max, $"{spec.Id}: {spec.Length} m long");
        }
    }
}
