using Gde.Core;
using Gde.Linked.Phone;
using Gde.Pedestrians;
using Gde.Vehicles;

namespace Gde.Tests;

/// <summary>The later part of issue 1618: bringing something, phone numbers and the hitchhiker.</summary>
public static class KennisExtrasTests
{
    private static readonly PlayerId One = new(1), Two = new(2);

    [Test]
    public static void ATreatBroughtCountsAndANoteFollowsTheNextDay()
    {
        var day = 3;
        var gifts = new List<string>();
        var known = new Acquaintances(LifeContent.Load(Path.Combine(RulesSource.Godot, "data-src", "life")))
        {
            Day = () => day,
            Gift = (player, food) => gifts.Add($"{player.Value}:{food}"),
        };
        var sim = new Simulation(seed: 3);
        sim.Add(known);
        sim.Join(One, "een");
        sim.Join(Two, "twee");
        for (var d = 0; d < 3; d++) known.Note(Two, "resident:5", d);

        var ask = -1;
        var asked = 0;
        while (ask < 0 && asked < 60) ask = known.Ask(Two, 5, ++asked);
        Check.That(ask >= 0, "sometimes a resident asks");
        Check.Equal(ask, known.Wish(Two, 5));
        Check.Equal(-1, known.Wish(One, 5), "each player has their own");
        Check.Equal(-1, known.Ask(Two, 5, asked + 1), "one wish at a time");

        // the wish is kept with the save
        known.Load(System.Text.Json.Nodes.JsonNode.Parse(known.Save().ToJsonString())!);
        Check.Equal(ask, known.Wish(Two, 5));

        known.Fulfil(Two, 5, "resident:5", day);
        Check.Equal(5, known.Met(Two, "resident:5"), "two meetings on top");
        sim.Step();
        Check.Equal(0, gifts.Count, "not on the same day");
        day++;
        var notes = sim.LastEvents.OfType<NoteOnMat>().ToList();
        sim.Step();
        notes.AddRange(sim.LastEvents.OfType<NoteOnMat>());
        Check.Equal($"2:{Acquaintances.Treats[ask]}", gifts.Single());
        sim.Step();
        Check.That(notes.Single() is { Player.Value: 2, Resident: 5 }, "the note is for the guest");
    }

    // a note written on a visit carries the day of that world, which may lie far ahead of the own calendar
    [Test]
    public static void ANoteFromAnotherWorldIsNotHeldBack()
    {
        var gifts = 0;
        var known = new Acquaintances(LifeContent.Load(Path.Combine(RulesSource.Godot, "data-src", "life")))
        {
            Day = () => 3,
            Gift = (_, _) => gifts++,
        };
        var sim = new Simulation(seed: 3);
        sim.Add(known);
        sim.Join(Two, "twee");
        known.Load(System.Text.Json.Nodes.JsonNode.Parse("""{"notes":[[2,5,400,1]]}""")!);
        sim.Step();
        Check.Equal(1, gifts);
    }

    [Test]
    public static void ANumberGivenIsKeptPerPlayer()
    {
        var phone = new PhoneSystem();
        var sim = new Simulation(seed: 3);
        sim.Add(phone);
        sim.Join(Two, "twee");
        sim.Publish(new ContactGiven(Two, 7));
        sim.Publish(new ContactGiven(Two, 7));
        sim.Step();
        sim.Step();
        Check.Equal(7, phone.Contacts(Two).Single());
        Check.Equal(0, phone.Contacts(One).Count);
        Check.Equal(1, phone.Messages(Two).Count, "one message, once");
        Check.Equal("acq.name.7", phone.Messages(Two)[0].Sender.Id);

        var again = new PhoneSystem();
        again.Load(System.Text.Json.Nodes.JsonNode.Parse(phone.Save().ToJsonString())!);
        Check.Equal(7, again.Contacts(Two).Single());
        Check.Equal(1, again.Messages(Two).Count);
    }

    [Test]
    public static void AHitchhikerGetsInPaysAtTheOtherEndAndOnlyOnceADay()
    {
        var sim = new Simulation(seed: 3);
        var vehicles = new VehicleSystem(VehicleTests.Catalog(), new VehicleTests.TestWorld());
        HitchStop[] stops = [new(new WorldPos(400, 0), "Onderdendam"), new(new WorldPos(2400, 0), "Winsum")];
        var paid = new List<(int, long)>();
        var hitch = new HitchhikerSystem(vehicles, () => stops, () => 4, (player, sum, _) => paid.Add((player.Value, sum)));
        sim.Add(vehicles);
        sim.Add(hitch);
        // the guest drives: nothing here asks who hosts
        var guest = sim.Join(Two, "twee");
        var car = vehicles.Spawn("mug", 0, 0);
        sim.Enqueue(new EnterVehicle(Two, car.Id, 0));

        List<HitchSaid> said = [];
        void Run(double seconds)
        {
            for (var i = 0; i < seconds / Simulation.TickSeconds; i++)
            {
                sim.Step();
                said.AddRange(sim.LastEvents.OfType<HitchSaid>());
            }
        }

        Run(3);
        Check.Equal((WorldPos?)stops[0].Where, hitch.Waiting, "waits at a stop down the road");
        car.X = 396;
        Run(1);
        Check.Equal((PlayerId?)Two, hitch.Driver);
        Check.That(hitch.Waiting is null, "in the car");
        Run(50);
        Check.Equal("hitch.ask", said[0].Line.Id);
        Check.Equal("Winsum", said[0].Place);
        Check.Equal(4, said.Count, "the question and three lines of story");
        car.X = 2390;
        Run(1);
        Check.That(hitch.Driver is null, "there");
        Check.Equal((2, HitchhikerSystem.Reward(stops[0].Where, stops[1].Where)), paid.Single());

        car.X = 0;
        Run(5);
        Check.That(hitch.Waiting is null, "once a game day");
        var saved = System.Text.Json.Nodes.JsonNode.Parse(hitch.Save().ToJsonString())!;
        hitch.Load(saved);
        Run(5);
        Check.That(hitch.Waiting is null, "also after loading");
        Check.That(guest.Connected, "still there");
    }

    [Test]
    public static void AHitchhikerLeavesWhenTheDriverGetsOut()
    {
        var sim = new Simulation(seed: 3);
        var vehicles = new VehicleSystem(VehicleTests.Catalog(), new VehicleTests.TestWorld());
        HitchStop[] stops = [new(new WorldPos(400, 0), "Onderdendam"), new(new WorldPos(2400, 0), "Winsum")];
        var hitch = new HitchhikerSystem(vehicles, () => stops, () => 4, (_, _, _) => throw new InvalidOperationException("no pay"));
        sim.Add(vehicles);
        sim.Add(hitch);
        sim.Join(One, "een");
        var car = vehicles.Spawn("mug", 0, 0);
        sim.Enqueue(new EnterVehicle(One, car.Id, 0));
        for (var i = 0; i < 180; i++) sim.Step();
        car.X = 396;
        for (var i = 0; i < 60; i++) sim.Step();
        Check.Equal((PlayerId?)One, hitch.Driver);
        sim.Enqueue(new ExitVehicle(One));
        for (var i = 0; i < 30; i++) sim.Step();
        Check.That(hitch.Driver is null, "they walk the rest");
    }
}
