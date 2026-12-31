using System.Text.Json;
using System.Text.Json.Nodes;
using Gde.Core;
using Gde.Economy;

namespace Gde.Tests;

public static class EconomyTests
{
    private static readonly PlayerId One = new(1), Two = new(2), Three = new(3);

    private static string Root()
    {
        var dir = new DirectoryInfo(AppContext.BaseDirectory);
        while (dir is not null && !File.Exists(Path.Combine(dir.FullName, "Directory.Build.props"))) dir = dir.Parent;
        return dir?.FullName ?? throw new InvalidOperationException("godot root not found");
    }

    private static EconomyCatalog Catalog() => EconomyCatalog.Load(Path.Combine(Root(), "data-src", "economy"));

    [Test]
    public static void ALentMachineWorksUntilItIsTakenBack()
    {
        var w = new World(One, Two);
        w.Give(One, 100000);
        var machine = Catalog().Farm.Machines[0].Id;
        w.Do(new BuyMachineCommand(One, machine));
        w.Do(new OfferMachineCommand(One, Two, machine, false));
        Check.That(!w.Economy.Farm.OwnsMachine(Two, machine), "usable before a yes");
        w.Do(new AnswerMachineCommand(Two, One, machine, true));
        Check.That(w.Economy.Farm.OwnsMachine(Two, machine) && w.Economy.Farm.OwnsMachine(One, machine), "both can use a loan");
        w.Do(new TakeBackMachineCommand(Two, machine));   // only the owner takes it back
        Check.That(w.Economy.Farm.OwnsMachine(Two, machine), "the borrower ended the loan");
        w.Do(new TakeBackMachineCommand(One, machine));
        Check.That(!w.Economy.Farm.OwnsMachine(Two, machine), "still usable after taking it back");
        w.Do(new OfferMachineCommand(One, Two, machine, true));
        w.Do(new AnswerMachineCommand(Two, One, machine, true));
        Check.That(w.Economy.Farm.OwnsMachine(Two, machine) && !w.Economy.Farm.OwnsMachine(One, machine), "a given machine moves over");
    }

    private sealed class World
    {
        public readonly Simulation Sim = new(seed: 3);
        public readonly EconomyModule Economy;
        public readonly List<IEvent> Events = [];

        public World(params PlayerId[] players)
        {
            Economy = EconomyModule.AddTo(Sim, Catalog());
            foreach (var p in players) Sim.Join(p, "speler " + p.Value);
            Step();
        }

        public long Money(PlayerId p) => Economy.Wallet.Balance(p);

        // two steps: commands and events, then the events those published
        public void Step()
        {
            Events.Clear();
            for (var i = 0; i < 2; i++)
            {
                Sim.Step();
                Events.AddRange(Sim.LastEvents);
            }
        }

        public void Do(ICommand command)
        {
            Sim.Enqueue(command);
            Step();
        }

        public void Happen(IEvent happened)
        {
            Sim.Publish(happened);
            Step();
        }

        public void Give(PlayerId p, long amount) => Happen(new SharedReward([p], amount, Texts.Sale));

        public bool WasRefused(TextKey why) => Events.OfType<Refused>().Any(r => r.Why == why);

        public World Reload()
        {
            var next = new World();
            next.Sim.Load(JsonNode.Parse(Sim.Save().ToJsonString())!.AsObject());
            foreach (var p in next.Sim.Players.ToArray()) next.Sim.Join(p.Id, p.Name);
            next.Step();
            return next;
        }
    }

    [Test]
    public static void EveryTextKeyHasDutchText()
    {
        var texts = JsonSerializer.Deserialize<Dictionary<string, string>>(File.ReadAllText(Path.Combine(Root(), "text", "economy.nl.json")))!;
        var inCode = typeof(Texts).GetFields().Select(f => ((TextKey)f.GetValue(null)!).Id);
        var missing = Catalog().TextKeys().Concat(inCode).Where(k => !texts.TryGetValue(k, out var t) || t.Length == 0).ToList();
        Check.That(missing.Count == 0, "missing text: " + string.Join(", ", missing.Take(10)));
    }

    [Test]
    public static void TheSnackMachineSellsForThreeEuros()
    {
        var w = new World(One, Two);
        var before = w.Money(One);
        w.Do(new VendingCommand(One));
        Check.Equal(before - ShopSystem.VendingPrice, w.Money(One), "paid");
        Check.That(w.Events.OfType<FoodEaten>().Any(e => e.Player == One && e.Health == ShopSystem.VendingHealth), "eaten");
        Check.Equal(before, w.Money(Two), "the other player pays nothing");
    }

    [Test]
    public static void BrokenDataIsRejected()
    {
        var dir = Path.Combine(Root(), "data-src", "economy");
        foreach (var (file, from, to) in new[]
        {
            ("vehicles.json", "\"shop\": \"fietsen\"", "\"shop\": \"nergens\""),
            ("items.json", "\"price\": 120", "\"price\": -1"),
            ("rules.json", "\"startMoney\"", "\"startMony\""),
            ("jobs.json", "\"trade\": \"taxi\"", "\"trade\": \"niets\""),
        })
        {
            try
            {
                EconomyCatalog.Parse(f =>
                {
                    var text = File.ReadAllText(Path.Combine(dir, f));
                    if (f != file) return text;
                    Check.That(text.Contains(from), $"{file} lacks {from}");
                    return text.Replace(from, to);
                });
            }
            catch (InvalidDataException) { continue; }
            Check.That(false, $"{file} with {to} was accepted");
        }
    }

    [Test]
    public static void FinesNeverGoBelowZeroAndPvpIsFree()
    {
        var w = new World(One);
        w.Happen(new PlayerArrested(One, 3, 100));
        Check.Equal(500L, w.Money(One));                 // the police took the fine already: never twice
        w.Happen(new PlayerDowned(One, 3, false));
        Check.Equal(400L, w.Money(One));                 // downed while wanted: 20% of 500 is less than 3 x 60
        w.Happen(new PlayerDowned(One, 0, false));
        Check.Equal(360L, w.Money(One));                 // hospital: a tenth
        w.Happen(new PlayerDowned(One, 5, true));
        Check.Equal(360L, w.Money(One));                 // by a player: free
        Check.That(!w.Economy.Wallet.TrySpend(One, 361, Texts.Purchase, new SimContext(w.Sim)), "overspent");
        Check.Equal(360L, w.Economy.Wallet.Charge(One, 9999, Texts.Fine, new SimContext(w.Sim)));
        Check.Equal(0L, w.Money(One));
    }

    [Test]
    public static void ShopsSellOnlyTheirStockAndOnlyWhenPaid()
    {
        var w = new World(One, Two);
        w.Do(new BuyCommand(One, "snack", "pistol"));
        Check.That(w.WasRefused(Texts.Unknown), "snack bar sold a pistol");
        w.Do(new BuyCommand(One, "wapens", "pistol"));
        Check.Equal(380L, w.Money(One));
        Check.Equal(36, w.Economy.Shop.Ammo(One, "pistol"));
        w.Do(new BuyCommand(One, "wapens", "pistol"));    // a second purchase is ammunition
        Check.Equal(355L, w.Money(One));
        Check.Equal(72, w.Economy.Shop.Ammo(One, "pistol"));
        Check.Equal(500L, w.Money(Two));                  // the other player is untouched
        w.Do(new BuyCommand(Two, "jacht", "jachtgeweer"));
        Check.That(w.WasRefused(Texts.NoMoney), "bought without money");
        for (var i = 0; i < 6; i++) w.Do(new BuyCommand(Two, "snack", "kroket", TakeAway: true));
        Check.Equal(5, w.Economy.Shop.Food(Two, "kroket"));
        Check.Equal(485L, w.Money(Two));
        w.Do(new SellWeaponCommand(One, "pistol"));
        Check.Equal(355L + 36 + 29, w.Money(One));        // 30% of the gun plus 0.4 a round
    }

    [Test]
    public static void GarageBuyUpgradeRepairDeliverSell()
    {
        var w = new World(One);
        w.Give(One, 5000);
        w.Do(new BuyCommand(One, "auto", "mug"));
        Check.Equal(4700L, w.Money(One));
        w.Do(new BuyCommand(One, "auto", "mug"));
        Check.That(w.WasRefused(Texts.Owned), "bought twice");
        w.Do(new BuyCommand(One, "auto", "politie"));
        Check.That(w.WasRefused(Texts.Locked), "locked vehicle sold");
        w.Happen(new UnlockEarned(One, "ontsnapt"));
        w.Do(new BuyCommand(One, "auto", "politie"));
        Check.That(w.Economy.Garage.Find(One, "politie") is not null, "unlocked vehicle not given");
        w.Do(new UpgradeVehicleCommand(One, "mug", "turbo"));
        Check.Equal(2600L, w.Money(One));
        w.Happen(new VehicleDamaged(One, "mug", 50, 1, Gde.Vehicles.FlatWheel.FrontLeft, false));
        w.Do(new RepairVehicleCommand(One, "mug"));
        Check.Equal(2600L - 85, w.Money(One));            // 50 x 1.2 + 10, plus 15 for the tyre
        w.Happen(new VehicleParked(One, "mug", new WorldPos(5000, 0)));
        w.Do(new DeliverVehicleCommand(One, "mug"));
        Check.Equal(2515L - 60, w.Money(One));
        w.Do(new SellVehicleCommand(One, "politie"));
        Check.That(w.WasRefused(Texts.Locked), "sold a prize vehicle");
        w.Do(new SellVehicleCommand(One, "mug"));
        Check.Equal(2455L + 480, w.Money(One));           // 60% of 800
        Check.That(w.Economy.Garage.Find(One, "mug") is null, "still owned");
    }

    [Test]
    public static void TheGarageCountsWhatEachPlayerHasSatIn()
    {
        var w = new World(One, Two);
        w.Economy.Garage.SpecOf = id => id.Value == 7 ? "bakfiets" : id.Value == 8 ? "mug" : "sleurhut";
        Check.Equal(0, w.Economy.Garage.Discovered(One).Known);
        w.Happen(new Gde.Vehicles.VehicleEntered(One, new EntityId(7), 1));
        Check.That(w.Events.OfType<VehicleDiscovered>().Single().Vehicle == "bakfiets", "told once");
        w.Happen(new Gde.Vehicles.VehicleEntered(One, new EntityId(7), 0));
        Check.That(!w.Events.OfType<VehicleDiscovered>().Any(), "told twice");
        // a kind that is not in the catalogue counts for nothing
        w.Happen(new Gde.Vehicles.VehicleEntered(One, new EntityId(9), 0));
        w.Give(One, 5000);
        w.Do(new BuyCommand(One, "auto", "mug"));
        w.Do(new SellVehicleCommand(One, "mug"));
        Check.Equal(2, w.Economy.Garage.Discovered(One).Known);
        Check.Equal(0, w.Economy.Garage.Discovered(Two).Known);
        Check.Equal(Catalog().Vehicles.Count, w.Economy.Garage.Discovered(Two).Total);
        var again = w.Reload();
        Check.Equal(2, again.Economy.Garage.Discovered(One).Known);
    }

    [Test]
    public static void PawnShopTakesThreeADay()
    {
        var w = new World(One);
        for (var i = 0; i < 4; i++) w.Happen(new StolenVehiclePawned(One, "sport"));
        Check.Equal(500L + 3 * 350, w.Money(One));
    }

    [Test]
    public static void JobParticipantsEachGetTheFullPay()
    {
        var w = new World(One, Two, Three);
        w.Do(new StartJobCommand(Two, "taxi"));           // any player can start
        var shift = w.Economy.Jobs.CurrentShift(Two)!.Value;
        Check.Equal(2, w.Events.OfType<JobInvited>().Count());
        w.Do(new AnswerJobCommand(One, shift, true));
        w.Do(new AnswerJobCommand(Three, shift, false));
        w.Happen(new JobRoundCompleted(shift, 40, 5, true));
        // (40 x 1.5 + 5) x 1.5 group bonus, for both, nothing divided
        Check.Equal(598L, w.Money(One));
        Check.Equal(598L, w.Money(Two));
        Check.Equal(500L, w.Money(Three));
        Check.Equal(1, w.Economy.Career.JobRounds(One, "taxi"));
        Check.Equal(18, w.Economy.Career.Xp(One, "taxi"));  // 8 + 2 flawless + 8 for a new job
        Check.That(!w.Events.OfType<JobInvited>().Any(i => i.Player == Three), "a no must stay a no");
    }

    [Test]
    public static void LeavingLosesNothingAndTheShiftGoesOn()
    {
        var w = new World(One, Two);
        w.Do(new StartJobCommand(One, "taxi"));
        var shift = w.Economy.Jobs.CurrentShift(One)!.Value;
        w.Do(new AnswerJobCommand(Two, shift, true));
        w.Happen(new JobRoundCompleted(shift, 40, 0, true));
        var earned = w.Money(One);
        w.Sim.Leave(One);
        w.Step();
        Check.Equal(shift, w.Economy.Jobs.CurrentShift(Two)!.Value);
        w.Happen(new JobRoundCompleted(shift, 40, 0, true));
        Check.Equal(earned, w.Money(One));
        Check.That(w.Money(Two) > earned, "remaining player not paid");
        w.Sim.Leave(Two);
        w.Step();
        Check.That(w.Events.OfType<JobEnded>().Any(), "shift did not end");
    }

    [Test]
    public static void LateJoinerIsAskedAfterTheRoundAndInvitesExpire()
    {
        var w = new World(One);
        w.Do(new StartJobCommand(One, "krantenwijk"));
        var shift = w.Economy.Jobs.CurrentShift(One)!.Value;
        w.Sim.Join(Two, "twee");
        w.Step();
        w.Do(new AnswerJobCommand(Two, shift, true));
        Check.That(w.WasRefused(Texts.NoInvite), "joined half way");
        w.Happen(new JobRoundCompleted(shift, 20, 0, true));
        Check.Equal(500L, w.Money(Two));
        for (var i = 0; i < 21 * 30; i++) w.Sim.Step();
        w.Do(new AnswerJobCommand(Two, shift, true));
        Check.That(w.WasRefused(Texts.NoInvite), "expired invite accepted");
    }

    [Test]
    public static void BusPaysOnlyWhoIsAboardAndWantedCannotStart()
    {
        var w = new World(One, Two);
        w.Do(new StartJobCommand(One, "bus"));
        var shift = w.Economy.Jobs.CurrentShift(One)!.Value;
        w.Do(new AnswerJobCommand(Two, shift, true));
        w.Happen(new JobRoundCompleted(shift, 100, 0, true, Aboard: [One]));
        Check.Equal(650L, w.Money(One));
        Check.Equal(500L, w.Money(Two));
        w.Happen(new WantedChanged(Two, 2));
        w.Do(new StopJobCommand(Two));
        w.Do(new StartJobCommand(Two, "taxi"));
        Check.That(w.WasRefused(Texts.Wanted), "started while wanted");
    }

    [Test]
    public static void RoundPayStackIsCapped()
    {
        var w = new World(One);
        w.Do(new StartJobCommand(One, "taxi"));
        var shift = w.Economy.Jobs.CurrentShift(One)!.Value;
        long last = 0;
        for (var i = 0; i < 80; i++)
        {
            var before = w.Money(One);
            w.Happen(new JobRoundCompleted(shift, 100, 0, true));
            last = w.Money(One) - before;
        }
        Check.Equal(5, w.Economy.Career.JobLevel(One, "taxi"));
        Check.Equal(450L, last);                          // 100 x 1.5 x 3, although the stack is higher
    }

    [Test]
    public static void CareerLevelsFactorsStatsAndDistance()
    {
        var w = new World(One);
        w.Happen(new SharedReward([One], 100, Texts.Job, "taxi", 60));
        Check.Equal(600L, w.Money(One));
        Check.Equal(2, w.Economy.Career.Level(One, "taxi"));
        w.Happen(new SharedReward([One], 100, Texts.Job, "taxi"));
        Check.Equal(705L, w.Money(One));                  // level 2 pays 5% more
        w.Happen(new StatRecorded(One, "discgolfRounds"));
        Check.Equal(725L, w.Money(One));
        Check.Equal(40, w.Economy.Career.Xp(One, "golf"));
        for (var i = 0; i < 10; i++) w.Happen(new DistanceTravelled(One, "bus", 100));
        Check.Equal(3, w.Economy.Career.Xp(One, "bus"));
    }

    [Test]
    public static void StartingEveryTradePaysOnce()
    {
        var w = new World(One);
        var trades = w.Economy.Catalog.Career.Trades;
        var context = new SimContext(w.Sim);
        foreach (var t in trades) w.Economy.Career.Add(One, t.Id, context, xp: 1);
        foreach (var t in trades) w.Economy.Career.Add(One, t.Id, context, xp: 1);
        Check.Equal(19, trades.Length);
        Check.Equal(2500L, w.Money(One));
    }

    [Test]
    public static void HousesGetCheaperAndAConqueredAreaIsFree()
    {
        var w = new World(One, Two);
        w.Economy.Property.AddArea("g:a", "wijk");
        w.Economy.Property.AddArea("g:b", "woonplaats");
        w.Give(One, 2000);
        w.Happen(new AreaProgressed(One, "g:a", 0.5));
        Check.Equal(1350L, w.Economy.Property.HousePrice(One, "g:a"));
        Check.Equal(1800L, w.Economy.Property.HousePrice(Two, "g:a"));
        w.Do(new BuyHouseCommand(One, "g:a"));
        Check.Equal(1150L, w.Money(One));
        w.Happen(new AreaConquered(Two, "g:b"));
        Check.That(w.Economy.Property.OwnsHouse(Two, "g:b"), "no free house");
        Check.Equal(500L, w.Money(Two));
    }

    [Test]
    public static void ParcelsAreClaimedLeasedAndSold()
    {
        var w = new World(One, Two);
        w.Economy.Property.AddParcel(new ParcelDef("p1", "a", 2, "weg", "overig", 0.5));
        w.Give(One, 10000);
        w.Give(Two, 10000);
        var price = w.Economy.Property.ParcelPrice(One, "p1");
        Check.Equal(4600L, price);                        // 2 ha x 2300 x (0.7 + 0.6 x 0.5)
        w.Do(new BuyParcelCommand(One, "p1"));
        w.Do(new BuyParcelCommand(Two, "p1"));
        Check.That(w.WasRefused(Texts.Claimed), "sold twice");
        w.Do(new LeaseParcelCommand(One, "p1", true));
        var before = w.Money(One);
        for (var i = 0; i < EconomyMath.DayTicks; i++) w.Sim.Step();
        w.Step();
        Check.Equal(before + w.Economy.Property.LeasePerDay(One), w.Money(One));
        Check.Equal(24L, w.Economy.Property.LeasePerDay(One));  // 25 a day, softly capped
        w.Do(new SellParcelCommand(One, "p1"));
        Check.Equal(before + 24 + 3450, w.Money(One));
    }

    [Test]
    public static void ARentedFieldGoesBackAfterTwoUnpaidDays()
    {
        var w = new World(One);
        w.Economy.Property.AddParcel(new ParcelDef("p1", "a", 2, "weg", "overig", 0.5, 100, false));
        w.Give(One, 0);
        Check.Equal(0L, w.Economy.Property.ParcelPrice(One, "p1"));
        var before = w.Money(One);
        w.Do(new RentParcelCommand(One, "p1", true));
        Check.Equal(before - 100, w.Money(One));
        Check.That(w.Economy.Property.Field(One, "p1") is not null, "rented land can be worked");
        w.Do(new SellParcelCommand(One, "p1"));
        Check.That(w.WasRefused(Texts.NotOwned), "rented land cannot be sold");
        for (var day = 0; day < 8 && w.Economy.Property.OwnsParcel(One, "p1"); day++)
            for (var i = 0; i < EconomyMath.DayTicks; i++) w.Sim.Step();
        Check.That(!w.Economy.Property.OwnsParcel(One, "p1"), "back to the owner once the money is gone");
    }

    [Test]
    public static void FarmCycleSurvivesSaveAndPays()
    {
        const string field = "zonnehoek-akker";
        var w = new World(One);
        w.Do(new StartFarmTaskCommand(One, field, FarmTask.Plough));
        Check.Equal(460L, w.Money(One));
        w = w.Reload();                                   // paid work is still waiting after a restart
        w.Happen(new FarmWorkDone(One, field, 1));
        w.Do(new StartFarmTaskCommand(One, field, FarmTask.Sow, "aardappelen"));
        Check.Equal(404L, w.Money(One));                  // 16 hire + 40 seed
        w.Happen(new FarmWorkDone(One, field, 1));
        w.Do(new StartFarmTaskCommand(One, field, FarmTask.Harvest));
        Check.That(w.WasRefused(Texts.Growing), "harvested unripe");
        for (var i = 0; i < 30 * EconomyMath.HourTicks; i++) w.Sim.Step();
        Check.Equal(FieldPhase.Ripe, w.Economy.Farm.Phase(One, field, w.Sim.TickCount));
        w.Do(new StartFarmTaskCommand(One, field, FarmTask.Harvest));
        w.Happen(new FarmWorkDone(One, field, 1));
        Check.Equal(1800L, w.Economy.Farm.ShedKg(One));
        w.Happen(new CropDelivered(One, 1));
        Check.Equal(344L + EconomyMath.Round(1800 * w.Economy.Farm.Price("aardappelen", w.Sim.TickCount)), w.Money(One));   // the price of that day
        Check.Equal(0L, w.Economy.Farm.ShedKg(One));
    }

    [Test]
    public static void SaveAndLoadKeepEverything()
    {
        var w = new World(One, Two);
        w.Economy.Property.AddArea("g:a", "wijk");
        w.Give(One, 8000);
        w.Do(new BuyCommand(One, "auto", "mug"));
        w.Do(new UpgradeVehicleCommand(One, "mug", "motor"));
        w.Do(new BuyCommand(One, "wapens", "uzi"));
        w.Do(new BuyCommand(Two, "snack", "eierbal", TakeAway: true));
        w.Do(new BuyHouseCommand(One, "g:a"));
        w.Do(new BuyMachineCommand(One, "ploeg"));
        w.Happen(new SharedReward([One, Two], 100, Texts.Job, "taxi", 60));
        w.Happen(new UnlockEarned(Two, "fatbike"));
        w.Happen(new VehicleParked(One, "mug", new WorldPos(10, 20, 1)));
        var before = w.Sim.Save();
        var copy = new World();
        copy.Sim.Load(JsonNode.Parse(before.ToJsonString())!.AsObject());
        foreach (var key in before["systems"]!.AsObject().Select(x => x.Key))
            Check.Equal(before["systems"]![key]!.ToJsonString(), copy.Sim.Save()["systems"]![key]!.ToJsonString(), key);
        var loaded = w.Reload();
        Check.Equal(w.Money(One), loaded.Money(One));
        Check.Equal(90, loaded.Economy.Shop.Ammo(One, "uzi"));
        Check.That(loaded.Economy.Garage.Find(One, "mug")!.Upgrades.Contains("motor"), "upgrade lost");
    }

    [Test]
    public static void TickDoesNotAllocate()
    {
        var w = new World(One, Two);
        w.Economy.Property.AddParcel(new ParcelDef("p1", "a", 1, "weg", "overig"));
        w.Give(One, 10000);
        w.Do(new BuyParcelCommand(One, "p1"));
        w.Do(new StartJobCommand(One, "taxi"));
        var context = new SimContext(w.Sim);
        Check.Equal(0L, Check.Allocated(() =>
        {
            w.Economy.Property.Tick(context);
            w.Economy.Jobs.Tick(context);
        }));
    }
}

public static class RoomWalkTests
{
    [Test]
    public static void WallsFurnitureAndEdgesStopTheWalker()
    {
        var room = new Gde.Economy.RoomWalk(10, 8, [[0, 4, 4, 4]], [new Gde.Economy.FloorBox(6, 1, 8, 2)]);
        double x = 2, z = 2;
        room.Move(ref x, ref z, 0, 5);
        Check.That(z < 4, "through the wall");
        room.Move(ref x, ref z, 20, 0);
        Check.That(x < 10, "out of the house");
        (x, z) = (7, 3);
        room.Move(ref x, ref z, 0, -3);
        Check.That(z > 2, "through the furniture");
        var (ex, ez) = room.Entrance(7, 1.5);
        Check.That(room.Free(ex, ez), "comes in inside something");
    }
}
