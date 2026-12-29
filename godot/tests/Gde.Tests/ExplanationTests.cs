using Gde.Ui;

namespace Gde.Tests;

public static class ExplanationTests
{
    [Test]
    public static void EveryStepHasAPictureAndEveryVehicleItsExplanation()
    {
        var dir = new DirectoryInfo(AppContext.BaseDirectory);
        while (dir is not null && !File.Exists(Path.Combine(dir.FullName, "Directory.Build.props"))) dir = dir.Parent;
        var all = Explanations.Parse(File.ReadAllText(Path.Combine(dir!.FullName, "data-src", "ui", "explain.json")));
        foreach (var id in all.Ids)
        {
            var found = all.Find(id);
            Check.That(found is { Of.Steps.Length: > 0 }, id);
            Check.That(found!.Value.Of.Steps!.All(s => s.Keys.Length > 0 || s.Icon is not null), "picture " + id);
        }
        foreach (var family in new[] { "Car", "Truck", "Bus", "Tractor", "Motorcycle", "Scooter", "Bicycle", "Boat", "Plane", "Helicopter" })
            Check.That(all.Find(Explanations.ForVehicle(family, "x")) is not null, family);
    }
}
