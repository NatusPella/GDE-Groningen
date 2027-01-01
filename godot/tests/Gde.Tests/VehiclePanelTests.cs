using Gde.Core;
using Gde.Linked.VehicleModels;
using Gde.Vehicles;
using Godot;

namespace Gde.Tests;

/// <summary>Bonnet and boot: bent and torn off by a crash, put back by a repair, and the same for everyone.</summary>
public static class VehiclePanelTests
{
    private static readonly VehicleCatalog Catalog =
        VehicleCatalog.Parse(File.ReadAllText(Path.Combine(InteriorSupport.Root(), "data-src", "vehicles", "vehicles.json")));

    private static readonly IReadOnlyList<Player> Nobody = [];

    private static Vehicle Car() => new VehicleSystem(Catalog, new VehicleTests.TestWorld()).Spawn("mug", 100, 100);

    [Test]
    public static void AHardCrashSpringsAPanelAndASecondTearsItOff()
    {
        var car = Car();
        car.Dents = new VehicleDents { Front = 0.5, Rear = 0.5 };
        Check.Equal(0, VehiclePanels.Code(car, Nobody));
        car.Dents = new VehicleDents { Front = 1.0, Rear = 1.0 };
        Check.Equal((PanelState.Sprung, PanelState.Sprung), VehiclePanels.Of(VehiclePanels.Code(car, Nobody)));
        car.Dents = new VehicleDents { Front = 2.0, Rear = 2.0 };
        Check.Equal((PanelState.Off, PanelState.Off), VehiclePanels.Of(VehiclePanels.Code(car, Nobody)));
        // a repair empties the dents
        car.Dents = default;
        Check.Equal(0, VehiclePanels.Code(car, Nobody));
    }

    [Test]
    public static void ASideHitSpringsThenTearsTheDoorsOfThatSide()
    {
        var car = Car();
        // heading 0: hit from +y, which is the right of the car
        car.Dents.Add(0, 0, -1, 20);
        Check.Equal(PanelState.Sprung, VehiclePanels.DoorState(VehiclePanels.Code(car, Nobody), 1));
        Check.Equal(PanelState.Shut, VehiclePanels.DoorState(VehiclePanels.Code(car, Nobody), 0));
        car.Dents.Add(0, 0, -1, 20);
        var code = VehiclePanels.Code(car, Nobody);
        Check.Equal((PanelState.Off, PanelState.Sprung), (VehiclePanels.DoorState(code, 1), VehiclePanels.DoorState(code, 2)));
        Check.Equal((PanelState.Shut, PanelState.Shut), (VehiclePanels.DoorState(code, 0), VehiclePanels.DoorState(code, 3)));
        Check.That(VehiclePanels.DoorGone(code, 1, false), "the passenger has no door left");
        Check.That(!VehiclePanels.DoorGone(code, 0, true), "the driver has");
        car.Dents = default;
        Check.Equal(0, VehiclePanels.Code(car, Nobody));
    }

    [Test]
    public static void TheCodeTravelsBesideTheArmAndImplement()
    {
        var arm = VehicleWear.ArmCode(0.7, 1.2) | VehicleWear.ImplementCode(7, 1, true);
        for (var code = 0; code < 4096; code++)
        {
            var packed = VehiclePanels.Pack(arm, code);
            Check.Equal(code, VehiclePanels.Unpack(packed));
            Check.Equal(arm & 4095, packed & 4095);
            Check.Equal(VehicleWear.Implement(arm), VehicleWear.Implement(packed));
        }
    }

    [Test]
    public static void TheShutCarIsUntouchedAndAnOpenOneHasNoPanelTwice()
    {
        using var file = File.OpenRead(Path.Combine(InteriorSupport.Root(), "data-src", "vehicles", "models.bin.gz"));
        var pack = Gde.Vehicles.ModelPack.Read(file);
        var mesh = PackMesh.Unpack(pack, pack.Models["escapade"].Near, pack.Models["escapade"].Wheel);
        Check.That(ReferenceEquals(mesh, PanelShapes.Apply(mesh, 0)), "shut is the model itself");
        foreach (var kind in (PanelKind[])[PanelKind.Bonnet, PanelKind.Boot])
            Check.That(PanelShapes.Panel(mesh, kind).Triangles > 10, $"{kind}: a panel");
        var off = PanelShapes.Apply(mesh, VehiclePanels.Code(PanelState.Off, PanelState.Off));
        // off is the shut car less both panels, plus what lies under them
        Check.That(off.Triangles > mesh.Triangles - PanelShapes.Panel(mesh, PanelKind.Bonnet).Triangles - PanelShapes.Panel(mesh, PanelKind.Boot).Triangles,
            "something under the panels");
        foreach (var kind in (PanelKind[])[PanelKind.Bonnet, PanelKind.Boot])
            Check.That(PanelShapes.Solid(mesh, kind).Triangles > PanelShapes.Panel(mesh, kind).Triangles * 2, $"{kind}: a panel with thickness");
        // the panel left its place
        var left = PanelShapes.Panel(off, PanelKind.Bonnet);
        Check.That(!left.Colors.Any(c => c.IsEqualApprox(Color.Color8(255, 255, 251))), "no painted bonnet left on the car");
    }
}
