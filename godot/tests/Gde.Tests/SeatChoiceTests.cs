using Gde.Core;
using Gde.Traffic;
using Gde.Vehicles;

namespace Gde.Tests;

/// <summary>Which seat somebody takes, and the walk to its door.</summary>
public static class SeatChoiceTests
{
    private static readonly VehicleCatalog Catalog = VehicleTests.Catalog();
    private static readonly string[] Saloons = ["mug", "escapade", "taxi", "statig", "koopman"];

    private static BoardVehicle Car(string id) => new(1, Catalog[id], new WorldPos(100, 100), 0.9, 0);

    [Test]
    public static void TheWheelUnlessOneStandsAtARearDoor()
    {
        foreach (var id in Saloons)
        {
            var car = Car(id);
            var places = Occupants.Places(car.Spec);
            foreach (var spot in (WorldPos[])[car.ToWorld((car.Spec.Length / 2 + 1, 0)), car.ToWorld((-car.Spec.Length / 2 - 1, 0)),
                car.ToWorld(Boarding.Door(car.Spec, 0).Approach), car.ToWorld(Boarding.Door(car.Spec, Boarding.Across(car.Spec, 0)).Approach)])
                Check.Equal(0, Boarding.SeatFor(car, spot, _ => true), id + ": the wheel");
            for (var seat = 1; seat < places.Length; seat++)
            {
                if (places[seat].Along > places[0].Along - 0.3 || Math.Abs(places[seat].Right) < 0.1) continue;
                var door = Boarding.Door(car.Spec, seat);
                // a little behind the handle, as one stands at a rear door
                var at = car.ToWorld((door.Along - 0.15, door.Approach.Right));
                Check.Equal(seat, Boarding.SeatFor(car, at, _ => true), id + ": that rear door");
            }
        }
    }

    [Test]
    public static void WithADriverTheNearestFreeSeatAndNeverATakenOne()
    {
        var car = Car("mug");
        var spot = car.ToWorld(Boarding.Door(car.Spec, 1).Approach);
        var taken = new HashSet<int> { 0 };
        Check.Equal(1, Boarding.SeatFor(car, spot, s => !taken.Contains(s)), "beside the driver");
        var order = new List<int>();
        for (var seat = Boarding.SeatFor(car, spot, s => !taken.Contains(s)); seat >= 0; seat = Boarding.SeatFor(car, spot, s => !taken.Contains(s)))
        {
            Check.That(taken.Add(seat), "nobody twice");
            order.Add(seat);
        }
        Check.Equal(4, order.Count, "four along");
        Check.Equal(4, order[^1], "the middle of the back bench last");
    }

    [Test]
    public static void TwoPlayersAtTheSameDoorDoNotShareASeat()
    {
        var sim = new Simulation(seed: 3);
        var vehicles = new VehicleSystem(Catalog, new VehicleTests.TestWorld());
        sim.Add(vehicles);
        var car = vehicles.Spawn("mug", 100, 100);
        var board = new BoardVehicle(car.Id.Value, car.Spec, car.Position, car.Heading, 0);
        var door = Boarding.Door(car.Spec, 3);
        for (var i = 1; i <= 5; i++)
        {
            sim.Join(new PlayerId(i), "p" + i);
            sim.Find(new PlayerId(i))!.Position = board.ToWorld((door.Along - 0.15, door.Approach.Right));
            sim.Enqueue(new EnterVehicle(new PlayerId(i), car.Id));
        }
        sim.Step();
        var seats = Enumerable.Range(1, 5).Select(i => car.SeatOf(new PlayerId(i))).ToList();
        Check.That(seats.All(s => s >= 0) && seats.Distinct().Count() == 5, "seats " + string.Join(",", seats));
        Check.Equal(3, seats[0], "the first takes the door they stand at");
    }

    [Test]
    public static void TheWayToADoorNeverGoesThroughTheBody()
    {
        foreach (var spec in Catalog.All.Where(s => Boarding.KindOf(s) is BoardKind.Door or BoardKind.Slide or BoardKind.Climb && !s.Heavy && s.Seats > 0))
        {
            var car = new BoardVehicle(1, spec, new WorldPos(10, 20), 0.4, 0);
            double length = spec.Length / 2, half = spec.Width / 2;
            for (var seat = 0; seat < Math.Min(5, spec.Seats); seat++)
                for (var a = -length - 2; a <= length + 2; a += 0.6)
                    for (var r = -half - 2; r <= half + 2; r += 0.4)
                    {
                        if (Math.Abs(a) < length && Math.Abs(r) < half) continue;
                        var way = Boarding.Way(car, Boarding.Door(spec, seat), car.ToWorld((a, r)));
                        for (var i = 1; i < way.Count; i++)
                            for (var f = 0.0; f <= 1; f += 0.04)
                            {
                                double x = way[i - 1].X + (way[i].X - way[i - 1].X) * f - car.Position.X, y = way[i - 1].Y + (way[i].Y - way[i - 1].Y) * f - car.Position.Y;
                                double c = Math.Cos(car.Heading), s = Math.Sin(car.Heading), along = c * x + s * y, right = -s * x + c * y;
                                Check.That(Math.Abs(along) >= length - 0.05 || Math.Abs(right) >= half - 0.05,
                                    $"{spec.Id} seat {seat} from {a:0.0}/{r:0.0}: through at {along:0.00}/{right:0.00}");
                            }
                    }
        }
    }

    [Test]
    public static void NobodyRidesUnseenInAVan()
    {
        Check.Equal(3, Boarding.SeatsOf(Catalog["klusbus"]), "one bench");
        Check.Equal(5, Boarding.SeatsOf(Catalog["mug"]), "five in a saloon");
        foreach (var spec in Catalog.All.Where(s => s.Family is VehicleFamily.Car or VehicleFamily.Truck or VehicleFamily.Bus && s.Seats > 0))
            Check.That(Boarding.SeatsOf(spec) <= Occupants.Places(spec).Length, spec.Id + ": every seat is seen");
    }

    [Test]
    public static void TheAirlinerIsBoardedUpItsStairsAndThroughTheDoor()
    {
        var plane = new BoardVehicle(1, Catalog["lijnvliegtuig"], new WorldPos(0, 0, 0), 0, 0);
        var door = Boarding.Door(plane.Spec, 0);
        var chain = new BoardChain(false, 1, true, door.Tall) { Stairs = true };
        var foot = plane.ToWorld(door.Approach);
        double open = 0, atTop = 0;
        BoardPose last = default;
        for (var t = 0.0; Boarding.Pose(chain, t, plane, 0, foot, out var pose); t += 0.02)
        {
            if (pose.Swing > 0.5 && open == 0) (open, atTop) = (t, pose.At.Height);
            if (pose.Phase == BoardPhase.Approach) Check.That(pose.At.Height < 0.1, "walks on the ground");
            last = pose;
        }
        Check.That(Math.Abs(atTop - door.Sill) < 0.3, $"the door opens at the top of the stairs, at {atTop:0.0} m");
        Check.That(last.Swing < 0.1 && last.At.DistanceTo(Boarding.Seat(plane, 0)) < 0.3, "inside with the door shut");
        var down = new BoardChain(true, 1, true, door.Tall) { Stairs = true };
        var ground = double.MaxValue;
        for (var t = 0.0; Boarding.Pose(down, t, plane, 0, foot, out var pose); t += 0.02)
            if (pose.Phase == BoardPhase.DoorShut) ground = pose.At.Height;
        Check.That(ground < 0.1, "and out, down to the ground");
    }

    [Test]
    public static void TheWalkIsAtWalkingSpeed()
    {
        var car = Car("koopman");
        var watch = new BoardingWatch();
        var foot = car.ToWorld((-car.Spec.Length / 2 - 1, 1.5));
        watch.Observe(1, null, 0, foot, 0);
        watch.Observe(1, car, 0, default, 1);
        Check.That(watch.TryPose(1, 1, out var from) && watch.TryPose(1, 2, out var after) && from.Phase == BoardPhase.Approach, "walking");
        watch.TryPose(1, 2, out var later);
        Check.That(from.At.DistanceTo(later.At) <= Boarding.WalkSpeed + 0.05, $"a second of walking is {from.At.DistanceTo(later.At):0.0} m");
        Check.That(later.Phase == BoardPhase.Approach, "round the car takes more than a second");
    }
}
