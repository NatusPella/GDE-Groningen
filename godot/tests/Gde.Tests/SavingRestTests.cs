using System.Text.Json.Nodes;
using Gde.Atlas;
using Gde.Combat;
using Gde.Core;
using Gde.Countryside;
using Gde.Economy;
using Gde.Linked;
using Gde.Saving;
using Gde.Settings;

namespace Gde.Tests;

/// <summary>The parts of an old game that come along since import level 3, one invented fixture each.</summary>
public static class SavingRestTests
{
    private static readonly PlayerId One = new(1);

    private static string File(JsonObject? save = null, JsonObject? scope = null)
    {
        var data = new JsonObject { ["v"] = 11, ["arc"] = "nieuw", ["money"] = 5000 };
        foreach (var (key, value) in save ?? []) data[key] = value?.DeepClone();
        // the personal progress is stored as text, as in localStorage
        var personal = new JsonObject();
        foreach (var (key, value) in scope ?? []) personal[key] = value!.ToJsonString();
        return new JsonObject { ["kind"] = "GDE-save", ["v"] = 2, ["name"] = "Proef", ["save"] = data, ["scope"] = personal }.ToJsonString();
    }

    private static GameSession Open()
    {
        var session = SavingTakeoverTests.Open(Path.GetTempPath());
        session.Simulation.Join(One, "een").Position = new WorldPos(100, 100);
        return session;
    }

    private static GameSession Import(JsonObject? save = null, JsonObject? scope = null)
    {
        var session = Open();
        session.Simulation.Enqueue(new ImportGameCommand(One, File(save, scope)));
        session.Simulation.Step();
        return session;
    }

    private static JsonObject Json(string text) => JsonNode.Parse(text)!.AsObject();

    [Test]
    public static void TheSmallPartsComeAlongToo()
    {
        var session = Import(Json("""
            {"duif":{"best":40,"total":120},"thuis":{"front":["hero","mug","mug","bakfiets"],"binnen":false},"ctx":"home",
             "pos":{"x":10,"y":10},"plek":"Vismarkt","dagen":{"gedaan":{"a":1},"flash":{}},"coopGebeurtenissen":["x-1"]}
            """), Json("""{"garageOntdekt":{"versie":1,"keys":["raket","onzin"]}}"""));
        Check.Equal((40, 120), session.Craft.Pigeons.Record(One));
        Check.That(session.Economy.Garage.IsKnown(One, "raket"), "discovered");
        Check.That(!session.Economy.Garage.IsKnown(One, "onzin"), "unknown vehicle");
        Check.That(session.HomeLife.Front(One).SequenceEqual(["hero", "mug", "bakfiets"]), "order of the cars");
        var at = session.Simulation.Find(One)!.Position;
        Check.That(at.DistanceTo(new WorldPos(-1285.8, -1067.5)) < 1, "continues at home");
        var busy = Import(Json("""{"ctx":"busy","pos":{"x":10,"y":10}}"""));
        Check.That(busy.Simulation.Find(One)!.Position.DistanceTo(new WorldPos(-1285.8, -1067.5)) > 100, "stays where the job was");
    }

    [Test]
    public static void NeighboursAndNeighbourhoodsAreUsed()
    {
        var names = System.Text.Json.JsonSerializer.Deserialize<Dictionary<string, string>>(
            System.IO.File.ReadAllText(Path.Combine(AppContext.BaseDirectory, "../../../../../text/places.nl.json")))!;
        var district = Open().PlaceCatalog.AreasOf(Gde.Places.AreaLevel.Neighbourhood)[0];
        var session = Import(Json($$$"""
            {"buren":[["3,-4",2,60,[1,2]],["9,9",1,999999,[]],["kapot",1,1,[]]],
             "wijken":["{{{names[district.Name.Id]}}}","Verdwenen Wijk"],"visitedLandmarks":["Martinitoren"],
             "prestaties":{"unlocked":[],"wijken":["{{{names[district.Name.Id]}}}"]}}
            """));
        session.Simulation.Step();
        Check.Equal(2, session.Interiors.NeighboursRemember(One, 3, -4));
        // forgotten long ago
        Check.Equal(0, session.Interiors.NeighboursRemember(One, 9, 9));
        var progress = session.Progress.Save().ToJsonString();
        Check.That(progress.Contains($"\"{district.Id}\"") && progress.Contains("Verdwenen Wijk") && progress.Contains("Martinitoren"), "places");
        Check.That(!progress.Contains($"\"{names[district.Name.Id]}\""), "a neighbourhood counts once, by its area");
    }

    [Test]
    public static void OldRecordIdsAreRead()
    {
        Check.Equal(("range-glimmen", "standaard"), OldRecords.Split("golf-range-glimmen"));
        Check.Equal(("midget-meer", "uitdagend"), OldRecords.Split("difficulty:uitdagend:golf-midget-meer"));
        Check.Equal(("fierljep-duel", "ontspannen"), OldRecords.Split("difficulty:ontspannen:fierljep"));
        Check.Equal(("padel", "standaard"), OldRecords.Split("padel"));
        Check.Equal(("difficulty:raar:padel", "standaard"), OldRecords.Split("difficulty:raar:padel"));
    }

    [Test]
    public static void RecordsLandUnderTheirActivityAndDifficulty()
    {
        var session = Import(scope: Json("""
            {"achievements":{"v":1,"unlocked":{},"challenges":{"golf-range-glimmen":{"best":40,"medal":2,"runs":3},
             "difficulty:uitdagend:padel":{"best":6,"medal":3,"runs":1},"fierljep":{"best":12.5,"medal":1,"runs":2}},
             "missions":{"difficulty:uitdagend:0":{"best":50,"medal":2,"runs":1}}}}
            """));
        Check.Equal(40.0, session.Progress.Result(One, "range-glimmen")!.Best!.Value);
        Check.Equal(3, session.Progress.Result(One, "padel", "uitdagend")!.Medal);
        Check.Equal(2, session.Progress.Result(One, "fierljep-duel")!.Runs);
        Check.Equal(2, session.Progress.Result(One, "mission:1", "uitdagend")!.Medal);
        var activities = session.Activities.Save().ToJsonString();
        Check.That(activities.Contains("\"range-glimmen\"") && activities.Contains("\"difficulty:Hard:padel\""), "on the activity");
    }

    [Test]
    public static void Statistics()
    {
        var session = Import(Json("""{"stats":{"racesWon":4,"inbraken":2}}"""));
        Check.Equal(4.0, session.Progress.Stat(One, "racesWon"));
        Check.Equal(2.0, session.Progress.Stat(One, "inbraken"));
    }

    [Test]
    public static void PaintAndLookOfAVehicle()
    {
        var session = Import(
            Json("""{"shops":{"vehicles":[{"key":"mug","color":"#1e9e56","upgrades":[],"garage":true}]}}"""),
            Json("""{"tuningLook":{"versie":1,"voertuigen":{"mug":{"code":"L11000000000000000000----","builds":[]}}}}"""));
        Check.Equal(Gde.Vehicles.TrafficLooks.ShopPaint("groen"), session.Economy.Garage.Find(One, "mug")!.Paint);
        Check.That(session.Economy.Garage.Save()!.ToJsonString().Contains("\"paint\""), "saved");
        Check.Equal("metallic", session.Looks.Of(One, "mug")["finish"]);
    }

    [Test]
    public static void ExploredMapAndWaypoint()
    {
        var old = new FogMask();
        old.Reveal(1000, 2000, 300);
        var session = Import(new JsonObject { ["kaart"] = old.Encode(), ["doel"] = Json("""{"kind":"plek","x":1500,"y":2500}""") });
        Check.That(session.Map.Fog(One)!.IsRevealed(1000, 2000), "explored");
        Check.Equal(new WorldPos(1500, 2500), session.Map.Waypoint(One)!.Value);
    }

    [Test]
    public static void ConqueredAreasPayNothingAgain()
    {
        var area = Open().PlaceCatalog.HouseAreas().First().Item1;
        var session = Import(scope: Json($$"""{"gebieden":{"v":2,"beloond":["{{area}}","bestaat:niet"] } }"""));
        var saved = session.Exploration.Save()!.ToJsonString();
        Check.That(saved.Contains(area) && !saved.Contains("bestaat:niet"), "conquered");
        Check.Equal(5000L, session.Economy.Wallet.Balance(One), "no reward");
    }

    [Test]
    public static void RentedAndBoughtHomesAndTheStartFlat()
    {
        var session = Import(Json("""
            {"woningmarkt":{"v":1,"huur":{"start:hoek":{"sinds":2,"perDag":36}},"koop":{"123":{"sinds":1,"prijs":9000,"x":5,"y":6}},"woon":"123","dag":9},
             "startwoning":{"v":1,"id":"dak","gekozen":true}}
            """));
        var homes = session.Housing.Of(One);
        Check.That(homes["start:hoek"].Rented && homes["start:hoek"].Amount == 36, "rent");
        Check.That(!homes["123"].Rented && homes["123"].Amount == 9000, "bought");
        Check.Equal("123", session.Housing.MainHome(One));
        Check.Equal("dak", session.Profile.HomeOf(One));
        Check.Equal(5000L, session.Economy.Wallet.Balance(One), "nothing charged");
    }

    [Test]
    public static void TheHomeChosenBefore()
    {
        var session = Import(Json("""{"thuisstand":{"v":1,"active":"museum"}}"""));
        Check.That(session.Economy.Home.Save()!.ToJsonString().Contains("museum"), "kept until the story opens it");
    }

    [Test]
    public static void Difficulty_()
    {
        var session = Import(Json("""{"moeilijkheid":{"level":"uitdagend","custom":{"income":1.25,"raar":3}}}"""));
        Check.Equal(Difficulty.Uitdagend, session.Profile.LevelFor(One));
        Check.Equal(1.25, session.Profile.Options(One).Income);
    }

    [Test]
    public static void OwnCheatsStayOn()
    {
        var session = Import(Json($$"""{"streken":{"v":1,"on":["{{Cheats.BigHeads}}","{{Cheats.Night}}","onzin"] } }"""));
        Check.That(session.Cheating.IsOn(One, Cheats.BigHeads), "own");
        Check.That(!session.Cheating.IsOn(One, Cheats.Night), "a world streek is the group's choice");
    }

    [Test]
    public static void BloodSwitchedOffStaysOff()
    {
        Check.That(JsSettings.GoreRefused(new Dictionary<string, string> { ["gde-settings"] = """{"gore":false}""" }), "off");
        Check.That(!JsSettings.GoreRefused(new Dictionary<string, string> { ["gde-settings"] = """{"gore":true}""" }), "on");
        Check.That(!JsSettings.GoreRefused(new Dictionary<string, string>()), "nothing chosen");
    }

    [Test]
    public static void SideJobRounds()
    {
        var session = Import(Json("""{"bijbaan":{"v":1,"jobs":{"taxi":{"rounds":7,"shifts":2},"onbekend":{"rounds":3}}}}"""));
        var saved = session.SideJobs.Save()!.ToJsonString();
        Check.That(saved.Contains("\"job\":\"taxi\",\"rounds\":7") && !saved.Contains("onbekend"), saved);
    }

    [Test]
    public static void FreightFirm()
    {
        var session = Import(Json("""
            {"vracht":{"v":1,"runs":12,"boardSeed":4,"driver":{"driveS":100,"dayS":200},
             "fleet":{"trucks":[{"id":"t1","model":"sjouwer","up":{"engine":2},"wear":10}],"drivers":[{"id":"d1","name":"Proefrijder","skill":0.7,"cut":0.2}],"jobs":[]}}}
            """));
        var kept = session.Freight.Kept(One)!;
        Check.That(kept.Contains("sjouwer") && kept.Contains("\"engine\":2") && kept.Contains("Proefrijder") && kept.Contains("\"runs\":12"), kept);
    }

    [Test]
    public static void CashBook()
    {
        var session = Import(Json("""{"financien":{"day":20,"total":{"in":{"Missies":300,"Onbekend vak":5},"out":{"Winkels":50}},"days":[{"day":20,"in":{"Missies":300},"out":{}}]}}"""));
        var work = session.Ledger.Totals(One).First(l => l.Category == "work");
        Check.Equal(300L, work.In);
        Check.Equal(5L, session.Ledger.Totals(One).First(l => l.Category == "other").In);
    }

    [Test]
    public static void FishBookAndGear()
    {
        var session = Import(scope: Json("""{"visboek":{"v":1,"soorten":{"snoek":{"n":2}}},"hengeltuig":{"v":1,"hengel":"voer","upgrades":1,"aas":{"id":"worm","n":4}}}"""));
        Check.That(session.Activities.FishBook(One).Contains("snoek"), "book");
        var box = session.Activities.Box(One);
        Check.That(box is { Rod: 2, Upgrades: 1, Bait: "worm", BaitLeft: 4 }, "gear");
    }

    [Test]
    public static void CatAndDog()
    {
        var session = Import(scope: Json("""{"dieren":{"versie":1,"dieren":[{"uid":"a","id":"hond","verzorgd":80},{"uid":"b","id":"koe","verzorgd":50}]}}"""));
        Check.Equal(80, session.Countryside.CareOf(One, AnimalKind.Dog));
        Check.Equal(-1, session.Countryside.CareOf(One, AnimalKind.Cow));
    }

    [Test]
    public static void FootballCareer()
    {
        var session = Import(scope: Json("""
            {"voetbalCarriere":{"v":1,"started":true,"char":"anita","club":"bestaat-niet","seasonNr":3,"fatigue":20,
             "me":{"pot":88,"attrs":{"pace":60,"shot":61,"pass":62,"stamina":63,"defend":40}},"stats":{"matches":30,"goals":9,"assists":4,"titles":1}}}
            """));
        var career = session.Football.Career(One)!;
        Check.That(career is { Season: 3, Matches: 30, Goals: 9, Assists: 4, Titles: 1, Division: "talent", Character: "tessa" }, "career");
        Check.Equal(61.0, career.Attributes[1]);
        Check.That(career.Table.Count > 0, "a table to play in");
    }

    [Test]
    public static void PolicyNameAndSnackChain()
    {
        var session = Import(scope: Json("""
            {"beleid":{"v":1,"gekocht":["flits"]},"reputatie":{"v":1,"perSpeler":{"lokaal":{"score":82}}},
             "snackChain":{"v":1,"outlets":{"proefzaak":{"level":1,"till":40}}}}
            """));
        Check.That(session.Economy.Policy.Has(One, "flits"), "policy");
        Check.Equal(82.0, session.Business.Reputation.Score(One));
        Check.That(Math.Abs(session.Business.Chain.Find(One, "proefzaak")!.Till - 40) < 0.1, "till");
    }

    [Test]
    public static void Hunger()
    {
        var session = Import(Json("""{"honger":{"h":3,"b":0}}"""));
        Check.That(session.Combat.Save()!.ToJsonString().Contains("\"hungry\":3"), "hunger");
    }

    [Test]
    public static void WrongShapesNeverThrow()
    {
        string[] fields = ["kaart", "doel", "woningmarkt", "startwoning", "thuisstand", "moeilijkheid", "streken", "honger", "bijbaan", "vracht", "financien", "meubels", "shops", "kalender", "stats"];
        string[] personal = ["tuningLook", "gebieden", "visboek", "hengeltuig", "dieren", "voetbalCarriere", "beleid", "reputatie", "snackChain", "loopbaan", "boerderij", "bezit"];
        foreach (var wrong in new[] { "7", "\"x\"", "[1]", """{"fleet":5,"total":5,"jobs":5,"dieren":5,"started":true,"me":5,"perSpeler":5,"outlets":5,"voertuigen":5,"vakken":5,"bedrijf":5,"boek":5}""" })
        {
            var save = new JsonObject();
            foreach (var field in fields) save[field] = JsonNode.Parse(wrong);
            var scope = new JsonObject();
            foreach (var key in personal) scope[key] = JsonNode.Parse(wrong);
            var session = Import(save, scope);
            session.Simulation.Step();
            Check.Equal(5000L, session.Economy.Wallet.Balance(One), wrong);
        }
    }

    [Test]
    public static void ASlotImportedBeforeGetsOnlyWhatIsNew()
    {
        var session = Open();
        var text = File(Json("""{"stats":{"racesWon":4}}"""));
        session.Imported.Load(new JsonObject { ["players"] = new JsonObject { ["1"] = text }, ["taken"] = new JsonObject { ["1"] = 2 } });
        var before = session.Economy.Wallet.Balance(One);
        session.Simulation.Step();
        Check.Equal(before, session.Economy.Wallet.Balance(One), "spent money does not come back");
        Check.Equal(4.0, session.Progress.Stat(One, "racesWon"));
        Check.That(session.Imported.Save()!.ToJsonString().Contains($"\"1\":{ImportedGames.Level}"), "once");
    }
}
