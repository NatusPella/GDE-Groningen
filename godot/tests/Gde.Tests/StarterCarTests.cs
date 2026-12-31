using Gde.Core;
using Gde.Economy;
using Gde.Linked;
using Gde.Saving;
using Gde.Vehicles;

namespace Gde.Tests;

/// <summary>The car of the story (game/js/ownedvehicles.js, id "hero"): every player owns it, from the start.</summary>
public static class StarterCarTests
{
    private const string Car = "escapade";
    private static readonly PlayerId Me = new(1), Guest = new(2);

    private static GameSession Open() =>
        new(Check.World(), Path.GetFullPath(Path.Combine(AppContext.BaseDirectory, "../../../../../data-src")), Path.GetTempPath());

    private static void Run(GameSession session, int ticks = 90)
    {
        for (var i = 0; i < ticks; i++) session.Step();
    }

    private static int Cars(GameSession session) => session.Vehicles.Vehicles.Count(v => v.Spec.Id == Car);

    private static (GameSession, Player) NewGame()
    {
        var session = Open();
        var player = session.Simulation.Join(Me, "een");
        var (dx, dy) = HomeGaragePlan.DoorCentre;
        player.Position = new WorldPos(dx, dy);
        var (x, y, heading) = HomeGaragePlan.HeroBay;
        session.Vehicles.Spawn(Car, x, y, heading); // as Main.StartAtHome does
        Run(session);
        return (session, player);
    }

    [Test]
    public static void StarterCar_ANewGameOwnsItAndItStandsInTheGarage()
    {
        var (session, _) = NewGame();
        var record = session.Economy.Garage.Find(Me, Car);
        Check.That(record is { Lost: false, Parked: null }, "owned and at home");
        Check.Equal(1, Cars(session), "one, the story car itself");
        Check.Equal((PlayerId?)Me, session.Owned.OwnerOf(session.Vehicles.Vehicles.First(v => v.Spec.Id == Car).Id));
    }

    [Test]
    public static void StarterCar_EveryPlayerHasTheirOwn()
    {
        var (session, host) = NewGame();
        session.Simulation.Join(Guest, "twee").Position = host.Position;
        Run(session);
        Check.That(session.Economy.Garage.Find(Guest, Car) is not null, "the guest owns one");
        Check.Equal(2, Cars(session), "one each");
        var owners = session.Vehicles.Vehicles.Where(v => v.Spec.Id == Car).Select(v => session.Owned.OwnerOf(v.Id)!.Value.Value).Order().ToArray();
        Check.Equal("1,2", string.Join(',', owners));
    }

    [Test]
    public static void StarterCar_ASaveWithoutItGetsItOnce()
    {
        var (first, _) = NewGame();
        var save = first.Simulation.Save();
        // as an older build wrote it: no car in the books
        save["systems"]!["economy.garage"]!.AsObject().Clear();
        save["systems"]!["game.owned"] = new System.Text.Json.Nodes.JsonArray();
        var session = Open();
        session.Simulation.Load(save);
        session.Simulation.Join(Me, "een");
        Run(session);
        Check.That(session.Economy.Garage.Find(Me, Car) is { Lost: false }, "given");
        Check.Equal(1, Cars(session), "no second car");
        Run(session);
        Check.Equal(1, session.Economy.Garage.Of(Me)!.Count);
    }

    [Test]
    public static void StarterCar_LeftOutsideItIsNotDoubled()
    {
        var session = Open();
        var player = session.Simulation.Join(Me, "een");
        var (dx, dy) = HomeGaragePlan.DoorCentre;
        player.Position = new WorldPos(dx, dy);
        session.Vehicles.Spawn(Car, dx + 60, dy + 60, 0); // left in the street by an older build
        Run(session);
        Check.That(session.Economy.Garage.Find(Me, Car)!.Parked is not null, "known where it was left");
        Check.Equal(1, Cars(session));
        session.Simulation.Enqueue(new DeliverVehicleCommand(Me, Car));
        Run(session);
        Check.Equal(1, Cars(session), "brought, not copied");
    }

    [Test]
    public static void StarterCar_AWreckStaysAWreckAndItIsNeverSold()
    {
        var (session, _) = NewGame();
        var car = session.Vehicles.Vehicles.First(v => v.Spec.Id == Car);
        session.Simulation.Publish(new VehicleDamaged(Me, Car, 0, 3, Gde.Vehicles.FlatWheel.RearRight, true));
        session.Vehicles.Remove(car.Id);
        Run(session);
        Check.That(session.Economy.Garage.Find(Me, Car)!.Lost, "still written off");
        Check.Equal(0, Cars(session), "a wreck does not come back by itself");
        Check.Equal(50L, session.Economy.Garage.DeliveryFee(session.Simulation.Find(Me)!, Car), "HERO_REPLACE_FEE");
        session.Simulation.Enqueue(new SellVehicleCommand(Me, Car));
        Run(session);
        Check.That(session.Economy.Garage.Find(Me, Car) is not null, "not for sale");
    }

    [Test]
    public static void StarterCar_AnOldGameKeepsItsPaintAndParts()
    {
        var (session, _) = NewGame();
        session.GiveStarterLook(Me, "#1f5fbf", ["motor"]);
        var record = session.Economy.Garage.Find(Me, Car)!;
        Check.That(record.Upgrades.Contains("motor"), "the engine came along");
    }
}
