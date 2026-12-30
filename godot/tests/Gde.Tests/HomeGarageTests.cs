using Gde.Core;
using Gde.Linked;
using Gde.Vehicles;

namespace Gde.Tests;

public static class HomeGarageTests
{
    private static bool Crosses(double ax, double ay, double bx, double by)
    {
        static double Side(double px, double py, double qx, double qy, double x, double y) => Math.Sign((qx - px) * (y - py) - (qy - py) * (x - px));
        foreach (var (a, b) in HomeGaragePlan.Walls)
            if (Side(ax, ay, bx, by, a.X, a.Y) * Side(ax, ay, bx, by, b.X, b.Y) < 0
                && Side(a.X, a.Y, b.X, b.Y, ax, ay) * Side(a.X, a.Y, b.X, b.Y, bx, by) < 0) return true;
        return false;
    }

    [Test]
    public static void Issue1335TheEscapadeDrivesStraightOutOfItsBay()
    {
        var (x, y, heading) = HomeGaragePlan.HeroBay;
        Check.That(HomeGaragePlan.Inside(x, y), "the hero bay is in the garage");
        double fx = Math.Cos(heading), fy = Math.Sin(heading);
        // as wide as the car (1.65) with some margin
        foreach (var side in new[] { -1.0, 0, 1.0 })
        {
            double sx = x - fy * side, sy = y + fx * side;
            Check.That(!Crosses(sx, sy, sx + fx * 24, sy + fy * 24), $"a wall ahead, {side} m aside");
            Check.That(!HomeGaragePlan.Inside(sx + fx * 24, sy + fy * 24), "and out of the garage");
        }
    }

    [Test]
    public static void EveryBayIsInsideAndClearOfTheWalls()
    {
        Check.Equal(18, HomeGaragePlan.Bays.Length);
        foreach (var (x, y, heading) in HomeGaragePlan.Bays.Append(HomeGaragePlan.HeroBay))
        {
            double fx = Math.Cos(heading) * 2, fy = Math.Sin(heading) * 2;
            Check.That(HomeGaragePlan.Inside(x, y), $"bay at {x:F1} {y:F1} outside");
            Check.That(!Crosses(x - fx, y - fy, x + fx, y + fy), $"bay at {x:F1} {y:F1} stands in a wall");
        }
    }

    [Test]
    public static void TheWallsStopCarsAndWalkersAndTheDoorIsOpen()
    {
        var walls = new HomeGarageWalls((_, _) => 1);
        Span<Obstacle> found = stackalloc Obstacle[16];
        var (ax, ay) = HomeGaragePlan.Plinth[0];
        Check.That(walls.Walls(ax, ay, 2, found) >= 2, "walls at the corner");
        Check.Equal(1 + HomeGaragePlan.Height, found[0].Top);
        var (dx, dy) = HomeGaragePlan.DoorCentre;
        Check.Equal(0, walls.Walls(dx, dy, 2, found), "walls in the middle of the door");
        Check.Equal(0, walls.Walls(dx + 500, dy, 2, found), "walls far away");
        Check.That(HomeGaragePlan.OpensFor(dx + 10, dy) && !HomeGaragePlan.OpensFor(dx + 40, dy + 40), "the door goes up within 14 m");
    }

    [Test]
    public static void TheRoofAndTheDoorAreSortedOut()
    {
        var (a, b) = HomeGaragePlan.Door;
        var (x, y) = HomeGaragePlan.HeroBay is var (hx, hy, _) ? (hx, hy) : default;
        Check.Equal(GaragePart.Lid, HomeGaragePlan.PartOf((x, y, 3.4), (x + 1, y, 3.4), (x, y + 1, 4.7)));
        Check.Equal(GaragePart.Shell, HomeGaragePlan.PartOf((x, y, 0.04), (x + 1, y, 0.04), (x, y + 1, 0.04)));
        Check.Equal(GaragePart.Door, HomeGaragePlan.PartOf((a.X, a.Y, 0), (b.X, b.Y, 0), (b.X, b.Y, 3.3)));
        var (wx, wy) = HomeGaragePlan.Plinth[0];
        var (vx, vy) = HomeGaragePlan.Plinth[1];
        Check.Equal(GaragePart.Shell, HomeGaragePlan.PartOf((wx, wy, 0), (vx, vy, 0), (vx, vy, 3.4)), "a wall");
        // the canopy over the lobby on the other side of the tower
        Check.Equal(GaragePart.Shell, HomeGaragePlan.PartOf((-1286.5, -1068.6, 3.1), (-1286, -1068, 3.1), (-1287, -1068, 3.1)));
    }

    [Test]
    public static void OwnVehiclesAtHomeStandInTheBaysWhileTheOwnerIsAround()
    {
        var data = Path.GetFullPath(Path.Combine(AppContext.BaseDirectory, "../../../../../data-src"));
        var session = new GameSession(Check.World(), data, Path.GetTempPath());
        var (host, guest) = (new PlayerId(1), new PlayerId(2));
        var (dx, dy) = HomeGaragePlan.DoorCentre;
        var home = new WorldPos(dx, dy);
        var away = new WorldPos(dx + 900, dy);
        session.Simulation.Join(host, "een").Position = away;
        session.Simulation.Join(guest, "twee").Position = away;
        Check.That(session.Economy.Garage.Import(guest, "mug", [], false, null, 100, 0, false), "the guest owns a car");

        void Run()
        {
            for (var i = 0; i < 90; i++) session.Step();
        }
        int InGarage() => session.Vehicles.Vehicles.Count(v => v.Spec.Id == "mug" && HomeGaragePlan.Inside(v.X, v.Y));

        Run();
        Check.Equal(0, InGarage(), "nobody is around");
        session.Simulation.Find(host)!.Position = home;
        Run();
        Check.Equal(0, InGarage(), "the car of somebody who is away stays away");
        session.Simulation.Find(guest)!.Position = home;
        Run();
        Check.Equal(1, InGarage(), "one car of the guest, once");
        var mug = session.Vehicles.Vehicles.First(v => v.Spec.Id == "mug");
        Check.Equal((PlayerId?)guest, session.Owned.OwnerOf(mug.Id), "owned by the guest");
        session.Simulation.Find(host)!.Position = away;
        session.Simulation.Find(guest)!.Position = away;
        Run();
        Check.Equal(0, InGarage(), "everybody left");
        Check.That(session.Economy.Garage.Find(guest, "mug")!.Parked is null, "still at home");
    }

    [Test]
    public static void LogicFixALentCarDoesNotBecomeTheOwnCarOfThatModel()
    {
        var data = Path.GetFullPath(Path.Combine(AppContext.BaseDirectory, "../../../../../data-src"));
        var session = new GameSession(Check.World(), data, Path.GetTempPath());
        var me = new PlayerId(1);
        var (dx, dy) = HomeGaragePlan.DoorCentre;
        session.Simulation.Join(me, "een").Position = new WorldPos(dx + 900, dy);
        Check.That(session.Economy.Garage.Import(me, "mug", [], false, null, 100, 0, false), "owns a mug");
        var lent = session.Vehicles.Spawn("mug", dx + 900, dy, lent: true);
        session.Simulation.Enqueue(new EnterVehicle(me, lent.Id, 0));
        for (var i = 0; i < 3; i++) session.Step();
        Check.That(session.Vehicles.VehicleOf(me) is not null, "got in");
        Check.That(session.Owned.OwnerOf(lent.Id) is null, "coupled to the own car");
    }

    [Test]
    public static void TheDoorIsAWallWhileItIsDown()
    {
        var open = false;
        var walls = new HomeGarageWalls((_, _) => 0, () => open);
        var (dx, dy) = HomeGaragePlan.DoorCentre;
        Span<Obstacle> found = stackalloc Obstacle[16];
        var shut = walls.Walls(dx, dy, 1.5, found);
        open = true;
        Check.Equal(shut - 1, walls.Walls(dx, dy, 1.5, found), "the leaf is gone when it is up");
    }

    [Test]
    public static void TheCarOfTheStoryDrivesStraightOutOfTheGarage()
    {
        var data = Path.GetFullPath(Path.Combine(AppContext.BaseDirectory, "../../../../../data-src"));
        var session = new GameSession(Check.World(), data, Path.GetTempPath());
        var me = new PlayerId(1);
        var (bx, by, heading) = HomeGaragePlan.HeroBay;
        var player = session.Simulation.Join(me, "een");
        player.Position = new WorldPos(bx, by);
        for (var i = 0; i < 90; i++) session.Step();
        var car = session.Vehicles.Spawn("mug", bx, by, heading);
        session.Simulation.Enqueue(new EnterVehicle(me, car.Id, 0));
        session.Step();
        Check.That(session.Vehicles.VehicleOf(me) is not null, "got in");
        for (var i = 0; i < 240 && HomeGaragePlan.Inside(car.X, car.Y); i++)
        {
            session.Simulation.Enqueue(new DriveCommand(me, 0.4, 0, 0, 0, 0, false, false, false, 0, false, false));
            session.Step();
        }
        Check.That(!HomeGaragePlan.Inside(car.X, car.Y), $"out of the garage, stands at {car.X - bx:0.0}, {car.Y - by:0.0} from its bay");
    }
}
