using Gde.Core;
using Gde.Countryside;
using Gde.Linked.VehicleModels;
using Gde.Vehicles;

namespace Gde.Tests;

/// <summary>A vehicle that drives never stands on still wheels, and nothing drives a model that cannot turn them.</summary>
public static class WheelRollTests
{
    private const double Frame = 1 / 60.0, Radius = 0.95;

    private static string Root()
    {
        var dir = new DirectoryInfo(AppContext.BaseDirectory);
        while (!File.Exists(Path.Combine(dir!.FullName, "Gde.slnx"))) dir = dir.Parent;
        return dir.FullName;
    }

    // somebody moves a vehicle and tells no speed: the wheels follow the way it went
    [Test]
    public static void AMovingVehicleWithoutASpeedTurnsItsWheels()
    {
        var turned = 0f;
        var (x, moved) = (0.0, 0);
        for (var i = 0; i < 60; i++)
        {
            // a simulation tick every other frame
            var step = i % 2 == 0 ? 0.066 : 0;
            x += step;
            var before = turned;
            turned = WheelSpin.Advance(turned, WheelSpin.Rolled(0, step, 0, 0, Frame), Radius);
            if (turned != before) moved++;
        }
        Check.That(moved == 30, $"every step turns the wheels: {moved}");
        Check.That(Math.Abs(turned - x / Radius) < 1e-4, "as far as the road it went");
        Check.That(WheelSpin.Rolled(0, -0.1, 0, 0, Frame) < 0, "backwards is backwards");
    }

    [Test]
    public static void AStandingSlidingOrJumpingVehicleKeepsItsWheels()
    {
        Check.That(WheelSpin.Rolled(0, 0, 0, 1, Frame) == 0, "standing");
        Check.That(Math.Abs(WheelSpin.Rolled(0, 0, 0.1, 0, Frame)) < 1e-9, "sideways");
        Check.That(WheelSpin.Rolled(0, 500, 0, 0, Frame) == 0, "put elsewhere");
    }

    // every machine a field farmer drives shows turning wheels from one frame to the next
    [Test]
    public static void EveryMachineOfTheClockRollsAndSteersAtTheHeadland()
    {
        var parcel = new Parcel([new(0, 0), new(150, 0), new(150, 150), new(0, 150)], ParcelUse.Field);
        var dir = Path.Combine(Root(), "data-src", "countryside");
        var fields = new Fields(CountrysideData.Load(dir));
        double x = double.NaN, y = 0, heading = 0;
        var (rolling, steering, turned) = (0, 0, 0f);
        for (var i = 0; i < 4000; i++)
        {
            var pose = fields.Pose(parcel, 80, 8 + i * 0.001, out var speed);
            if (!double.IsNaN(x) && speed > 0)
            {
                var rolled = WheelSpin.Rolled(0, pose.X - x, pose.Y - y, pose.Heading, Frame);
                if (Math.Abs(pose.X - x) + Math.Abs(pose.Y - y) > 0.01)
                {
                    var before = turned;
                    turned = WheelSpin.Advance(turned, rolled, Radius);
                    Check.That(turned != before, $"still wheels on a moving machine at {pose.X:0.0},{pose.Y:0.0}");
                    rolling++;
                }
                if (Math.Abs(Vehicle.SteerOfPath(Math.IEEERemainder(pose.Heading - heading, Math.Tau), rolled, 5)) > 0.2) steering++;
            }
            (x, y, heading) = (pose.X, pose.Y, pose.Heading);
        }
        Check.That(rolling > 100, "it drove");
        Check.That(steering > 0, "it steered round the headland");
    }

    // a still mesh of a vehicle that somebody moves slides: these files may make one, each for a reason
    [Test]
    public static void OnlyTheseFilesBuildAVehicleMeshThemselves()
    {
        string[] allowed =
        [
            "Activities/GhostCar.cs", // a see-through ghost of an earlier lap
            "Catalogue.cs", "Combat/CyclistView.cs", "Forum/ForumView.Under.cs", // parked in the car park and the bike store
             "LineUp.cs", "Main.Garage.cs", "Main.Player.cs", "Province/ProvinceView.cs",
            "Register/ModelRegister.cs", "SideJobs/SideJobsView.cs", "Ui/Shops/VehiclePreviewView.cs", "VehicleModels/BikeModels.cs",
            "VehicleModels/VehicleFleet.cs", "VehicleSheet.cs",
            "Props.cs", "TileStreamer.cs", "VehicleModels/ParkedBikes.cs", // parked bikes
        ];
        var root = Path.Combine(Root(), "src", "Gde.Game");
        var found = Directory.EnumerateFiles(root, "*.cs", SearchOption.AllDirectories)
            .Where(f => !f.Contains($"{Path.DirectorySeparatorChar}obj{Path.DirectorySeparatorChar}") && !f.Contains($"{Path.DirectorySeparatorChar}.godot{Path.DirectorySeparatorChar}"))
            .Where(f => File.ReadAllText(f) is var code && (code.Contains("Models.Mesh(") || code.Contains("ModelRegister.Fleet(")))
            .Select(f => Path.GetRelativePath(root, f).Replace('\\', '/'))
            // a parked tractor in the field
            .Where(f => f != "Countryside/FieldDecor.cs" && !allowed.Contains(f)).ToList();
        Check.That(found.Count == 0, "move it with a VehicleFleet or ModelRegister.Vehicle: " + string.Join(", ", found));
    }

    // every model that the fleet of the extras drives over road or rail has wheels that can turn
    [Test]
    public static void NoDrivingExtraModelStandsOnStillWheels()
    {
        using var file = File.OpenRead(Path.Combine(Root(), "data-src", "vehicles", "models.bin.gz"));
        var pack = ModelPack.Read(file);
        foreach (var (name, entry) in pack.Models)
        {
            var road = name is "streekbus" or "stadsbus" or "midibus" or "taxi" or "stadsbus-achter";
            if (!road && !name.StartsWith("trein-") || name.StartsWith("trein-goederen")) continue;
            var marked = 0;
            var wheels = new List<float>();
            for (var i = 0; i < pack.Triangles(entry.Near); i++)
            {
                var t = pack[entry.Near, i];
                if (t.Motion is 1 or 2) marked++;
                var (a, b, c) = (t.Corner(0), t.Corner(1), t.Corner(2));
                if (RailWheels.Is(t.Color.R, t.Color.G, t.Color.B, Math.Min(Math.Abs(a.X), Math.Min(Math.Abs(b.X), Math.Abs(c.X))),
                        Math.Max(Math.Abs(a.X), Math.Max(Math.Abs(b.X), Math.Abs(c.X))), Math.Max(a.Y, Math.Max(b.Y, c.Y))))
                    wheels.Add((a.Z + b.Z + c.Z) / 3);
            }
            if (road) Check.That(marked > 0, $"{name}: no turning wheels");
            else Check.That(RailWheels.Axles(wheels).Count >= 2, $"{name}: {RailWheels.Axles(wheels).Count} axles found");
        }
    }

    [Test]
    public static void AnAnimalThatCoversGroundMovesItsLegs()
    {
        Check.That(WalkStep.Advance(0, 0.05, 0.4) > 0, "a step");
        Check.That(WalkStep.Advance(1, 0, 0.4) == 1, "standing keeps its legs still");
    }
}
