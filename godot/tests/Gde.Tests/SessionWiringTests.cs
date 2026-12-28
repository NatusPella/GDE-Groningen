using Gde.Core;
using Gde.Economy;
using Gde.Linked;

namespace Gde.Tests;

/// <summary>What only the composed game can get wrong: the systems hearing each other.</summary>
public static class SessionWiringTests
{
    private static readonly PlayerId One = new(1);

    private static GameSession Open()
    {
        var data = Path.GetFullPath(Path.Combine(AppContext.BaseDirectory, "../../../../../data-src"));
        var session = new GameSession(Check.World(), data, Path.GetTempPath());
        session.Simulation.Join(One, "een").Position = new WorldPos(100, 100);
        return session;
    }

    [Test]
    public static void SideJobGetsItsVehicle()
    {
        var session = Open();
        session.Gate.OpenEverything(One);
        var job = session.SideJobs.Data.Jobs.Values.First(j => j.Vehicle is not null && session.SideJobs.Closed(One, j.Id) is null);
        session.Simulation.Enqueue(new MoveCommand(One, job.Start, 0));
        session.Simulation.Enqueue(new StartJobCommand(One, job.Id));
        for (var i = 0; i < 5; i++) session.Step();
        Check.That(session.Vehicles.Vehicles.Any(v => v.Spec.Id == job.Vehicle), $"no {job.Vehicle} for job {job.Id}");
    }

    [Test]
    public static void ANewGameOpensWorldsWithTheStory()
    {
        var session = Open();
        Check.That(!session.Gate.Open(One, "taxi") && session.Gate.Activity(One, "carbid") is null, "a new game starts closed, the free things open");
        Check.That(session.SideJobs.Closed(One, "taxi")?.Id == "unlock.taxi", "the side job says who opens it");
        session.Story.MarkDone(One, "M26");
        Check.That(session.Gate.Open(One, "taxi") && session.Gate.Open(One, "lucht"), "the story opens them");
    }

    [Test]
    public static void BoughtVehicleStandsBesideItsOwner()
    {
        var session = Open();
        session.Simulation.Enqueue(new BuyCommand(One, "fietsen", "stadsfiets"));
        for (var i = 0; i < 3; i++) session.Step();
        Check.That(session.Vehicles.Vehicles.Count(v => v.Spec.Id == "stadsfiets") == 1, "no bike after buying");
        session.Simulation.Enqueue(new DeliverVehicleCommand(One, "stadsfiets"));
        for (var i = 0; i < 3; i++) session.Step();
        Check.That(session.Vehicles.Vehicles.Count(v => v.Spec.Id == "stadsfiets") == 1, "delivery left a second bike");
    }

    [Test]
    public static void CheatsStayClosedUntilTheStoryHandsThemOver()
    {
        var session = Open();
        session.Simulation.Enqueue(new CheatCommand(One, Cheats.Vehicle, "mug"));
        for (var i = 0; i < 3; i++) session.Step();
        Check.That(!session.Vehicles.Vehicles.Any(v => v.Spec.Id == "mug"), "cheat worked while closed");
        session.Cheating.AllOpen = true;
        session.Simulation.Enqueue(new CheatCommand(One, Cheats.Vehicle, "mug"));
        session.Simulation.Enqueue(new CheatCommand(One, Cheats.NoPolice));
        for (var i = 0; i < 3; i++) session.Step();
        Check.That(session.Vehicles.Vehicles.Any(v => v.Spec.Id == "mug"), "no car from the cheat");
        session.Simulation.Publish(new CrimeCommitted(One, CrimeKind.Burglary, new WorldPos(100, 100)));
        for (var i = 0; i < 5; i++) session.Step();
        Check.That(session.Police.Status(One).Stars == 0, "wanted with the police cheat on");
    }

    // Ten Boer is outside the city: its buildings are read when somebody comes there
    [Test]
    public static void BuildingsOutsideTheCityCanBeBought()
    {
        var session = Open();
        long? found = null;
        for (var x = 8450; x <= 8700 && found is null; x += 5)
            found = session.PremisesAt(x, -6105);
        Check.That(found is not null, "no building in Ten Boer");
        Check.That(session.Business.Premises.PriceFor(One, found!.Value) > 0, "building without a price");
    }

    [Test]
    public static void AllPropertyOfTheWorldIsOffered()
    {
        var session = Open();
        session.Gate.OpenEverything(One);
        if (session.Holdings.Parcels.Length == 0) return;
        session.Simulation.Publish(new SharedReward([One], 100_000_000, Gde.Economy.Texts.Sale));
        for (var i = 0; i < 3; i++) session.Step();
        var shop = session.Holdings.Buildings.First(b => b.Type == "retail" && !b.Landmark
            && session.Business.Premises.Excluded(One, b.Osm) is null);
        var hospital = session.Holdings.Buildings.First(b => b.Type == "hospital");
        Check.That(session.Business.Premises.PriceFor(One, shop.Osm) > 0, "shop without a price");
        Check.Equal(0L, session.Business.Premises.PriceFor(One, hospital.Osm));
        var police = session.Holdings.Buildings.Count(b => b.Type == "church" && session.Business.Premises.PriceFor(One, b.Osm) > 0);
        Check.Equal(0, police);
        Check.That(session.HoldingsForSale(One, shop.X, shop.Y).Any(i => i.Kind == SaleKind.Building), "no building offered");
        var parcel = session.Holdings.Parcels.First(p => p.Access != "geen");
        Check.That(session.HoldingsForSale(One, parcel.X, parcel.Y).Any(i => i.Id == parcel.Id), "no parcel offered");
        session.Simulation.Enqueue(new BuyParcelCommand(One, parcel.Id));
        session.Simulation.Enqueue(new Gde.Business.BuyBuildingCommand(One, shop.Osm));
        for (var i = 0; i < 3; i++) session.Step();
        Check.That(session.Economy.Property.OwnsParcel(One, parcel.Id), "parcel not bought");
        Check.That(session.Business.Premises.Find(One, shop.Osm) is not null, "building not bought");
    }
}
