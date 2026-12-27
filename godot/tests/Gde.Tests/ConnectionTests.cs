using Gde.Core;
using Gde.Economy;
using Gde.Linked;
using Gde.Linked.Audio;
using Gde.Police;
using Gde.Progress;
using Gde.Story;
using Gde.Terrain;
using Gde.Vehicles;
using Gde.World;

namespace Gde.Tests;

/// <summary>Hooks between systems that used to be left open: garage books, unlocks, paint, police, fishing water, shops.</summary>
public static class ConnectionTests
{
    private static readonly PlayerId One = new(1);

    private static string Data() => Path.GetFullPath(Path.Combine(AppContext.BaseDirectory, "../../../../../data-src"));

    private static GameSession Open()
    {
        var session = new GameSession(Check.World(), Data(), Path.GetTempPath());
        session.Simulation.Join(One, "een").Position = new WorldPos(100, 100);
        session.Simulation.Publish(new SharedReward([One], 20000, Texts.Sale));
        Run(session);
        return session;
    }

    private static void Run(GameSession session, int ticks = 4)
    {
        for (var i = 0; i < ticks; i++) session.Step();
    }

    private static Vehicle BuyAndSit(GameSession session, string shop, string id)
    {
        session.Simulation.Enqueue(new BuyCommand(One, shop, id));
        Run(session);
        var v = session.Vehicles.Vehicles.Single(x => x.Spec.Id == id && session.Owned.OwnerOf(x.Id) == One);
        session.Simulation.Enqueue(new EnterVehicle(One, v.Id));
        Run(session);
        Check.That(v.Driver == One, "not at the wheel");
        return v;
    }

    [Test]
    public static void OwnVehicleKeepsItsBooksAndUpgradesDrive()
    {
        var session = Open();
        var v = BuyAndSit(session, "auto", "mug");
        var stock = session.VehicleCatalog["mug"];
        session.Simulation.Enqueue(new UpgradeVehicleCommand(One, "mug", "turbo"));
        Run(session);
        Check.That(v.Spec.TopSpeed > stock.TopSpeed * 1.2 && v.Spec.Accel > stock.Accel * 1.3, "the turbo does nothing");
        v.Health = 60;
        session.Simulation.Enqueue(new ExitVehicle(One));
        Run(session);
        var record = session.Economy.Garage.Find(One, "mug")!;
        Check.Equal(60, record.Health);
        Check.That(record.Parked is not null, "not parked");
        session.Simulation.Enqueue(new RepairVehicleCommand(One, "mug"));
        Run(session);
        Check.Equal(100.0, v.Health);

        var save = System.Text.Json.Nodes.JsonNode.Parse(session.Simulation.Save().ToJsonString())!.AsObject();
        var next = new GameSession(Check.World(), Data(), Path.GetTempPath());
        next.Simulation.Load(save);
        var back = next.Vehicles.Find(v.Id)!;
        Check.That(back.Spec.TopSpeed == v.Spec.TopSpeed && next.Owned.OwnerOf(back.Id) == One, "upgrade or owner lost in the save");
    }

    [Test]
    public static void StoryAndAchievementsUnlockVehicles()
    {
        var session = Open();
        session.Simulation.Publish(new StepCompleted(One, "M02", 0));
        session.Simulation.Publish(new AchievementUnlocked(One, "ontsnapt_5"));
        Run(session);
        Check.That(session.Economy.Garage.Unlocked(One, "pinautomaat") && session.Economy.Garage.Unlocked(One, "ontsnapt"), "not unlocked");
        Check.That(!session.Economy.Garage.Unlocked(One, "vetgekaapt"), "unlocked without the story");
    }

    [Test]
    public static void DrivingABoatBringsKilometres()
    {
        var sim = Open();
        var v = sim.Vehicles.Spawn("sloep", 100, 100);
        v.Occupants[0] = One;
        var heard = 0.0;
        for (var i = 0; i < 180; i++)
        {
            v.Speed = 6;
            sim.Step();
            foreach (var e in sim.Simulation.LastEvents)
                if (e is DistanceTravelled { Trade: "water" } d) heard += d.Metres;
        }
        Check.That(heard > 1, "no distance on the water");
    }

    [Test]
    public static void StolenCarGoesToThePawnShopAndPaintCostsAndShowsColour()
    {
        var session = Open();
        var shop = Enumerable.Range(0, session.PlaceCatalog.Sites.Count).Select(i => session.PlaceCatalog.Sites[i])
            .First(s => s.Sub == "pand" && Math.Abs(s.X) < 3000);
        var player = session.Simulation.Find(One)!;
        player.Position = new WorldPos(shop.X, shop.Y);
        Run(session);
        var car = session.Vehicles.Spawn("wervelwind", shop.X + 2, shop.Y, foreign: true);
        session.Simulation.Enqueue(new EnterVehicle(One, car.Id));
        Run(session);
        Check.Equal<PlayerId?>(One, car.StolenBy);
        session.Simulation.Enqueue(new ResprayCommand(One, "geel"));
        Run(session);
        Check.Equal(TrafficLooks.ShopPaint("geel"), car.Paint);
        Check.Equal(0xd9b21b, TrafficLooks.Colour(car.Paint));
        session.Simulation.Enqueue(new ResprayCommand(One, "eierbalgoud"));
        Run(session);
        Check.Equal(TrafficLooks.ShopPaint("geel"), car.Paint);
        session.Simulation.Enqueue(new ExitVehicle(One));
        Run(session);
        player.Position = new WorldPos(shop.X, shop.Y);
        var money = session.Economy.Wallet.Balance(One);
        session.Simulation.Enqueue(new SellStolenVehicleCommand(One, car.Id.Value));
        Run(session);
        Check.Equal(money + 350, session.Economy.Wallet.Balance(One));
        Check.That(session.Vehicles.Find(car.Id) is null, "still there");
    }

    [Test]
    public static void FreshPaintShakesOffThePoliceAndThenCools()
    {
        var session = Open();
        session.Simulation.Publish(new StoryWanted(One, 2));
        Run(session);
        Check.Equal(2, session.Police.Status(One).Stars);
        session.Simulation.Publish(new VehicleResprayed(One));
        Run(session);
        Check.Equal(0, session.Police.Status(One).Stars);
        session.Simulation.Publish(new StoryWanted(One, 1));
        Run(session);
        Check.That(session.Police.PaintBoothCooling(One, new SimContext(session.Simulation)), "no cooldown");
    }

    [Test]
    public static void FishingNeedsWaterAndKnowsWhichKind()
    {
        var terrain = TerrainWorld.Open(Check.World());
        Check.That(terrain.FishingWater(0, 0) is null, "fishing on the Grote Markt");
        Point[] Box(double w, double h) => [new(0, 0), new(w, 0), new(w, h), new(0, h)];
        Check.Equal("sloot", WaterTypes.Of("sloot", "", Box(200, 3)));
        Check.Equal("gracht", WaterTypes.Of("kanaal", "", Box(200, 10)));
        Check.Equal("kanaal", WaterTypes.Of("vaart", "", Box(500, 40)));
        Check.Equal("rivier", WaterTypes.Of("diep", "Reitdiep", Box(500, 40)));
        Check.Equal("wad", WaterTypes.Of("zee", "", Box(5000, 5000)));
        Check.Equal("meer", WaterTypes.Of("meer", "Zuidlaardermeer", Box(2000, 2000)));
    }

    [Test]
    public static void SoundHearsTheGroundAndEveryFilmEffect()
    {
        var terrain = TerrainWorld.Open(Check.World());
        var town = GroundSound.Around(terrain, 0, 0);
        var far = GroundSound.Around(terrain, 8520, -6105);
        Check.That(town.Density > 0 && town.Rural == 0 && far.Rural == 1, "town and country sound alike");
        var sfx = System.Text.Json.Nodes.JsonNode.Parse(File.ReadAllText(Path.Combine(Data(), "audio", "sfx.json")))!.ToJsonString();
        foreach (var film in Directory.GetFiles(Path.Combine(Data(), "cutscenes"), "*.json"))
        foreach (System.Text.RegularExpressions.Match m in System.Text.RegularExpressions.Regex.Matches(File.ReadAllText(film), "\"fx\":\\s*\"sfx\",\\s*\"kind\":\\s*\"([a-z_]+)\""))
        {
            var key = AudioCues.Staging(m.Groups[1].Value);
            Check.That(key == "fx" || key.StartsWith("synth_") || sfx.Contains("\"" + key + "\"") || sfx.Contains("\"" + key + "_0\""), "silent film effect " + m.Groups[1].Value);
        }
    }

    [Test]
    public static void EveryShopTypeHasACounter()
    {
        var session = new GameSession(Check.World(), Data(), Path.GetTempPath());
        var sites = session.PlaceCatalog.Sites;
        var present = new HashSet<string>(Enumerable.Range(0, sites.Count).Where(i => sites[i].Kind == Gde.Places.SiteKind.Shop).Select(i => sites[i].Sub));
        // the paint shop is in every garage
        var missing = session.Economy.Catalog.Shops.Keys.Where(k => k != "spuit" && !present.Contains(k)).ToArray();
        Check.That(missing.Length == 0, "no counter for " + string.Join(", ", missing));
    }
}
