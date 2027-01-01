using System.Text.Json.Nodes;
using Gde.Atlas;
using Gde.Core;
using Gde.Economy;
using Gde.Linked;
using Gde.Linked.Multiplayer;
using Gde.Saving;
using Gde.Ui;

namespace Gde.Tests;

/// <summary>Saves never break: what a visit brings home, which autosave is written and what still loads.</summary>
public static class SavingSafetyTests
{
    private static readonly PlayerId One = new(1), Two = new(2);

    private static GameSession Joined(params PlayerId[] players)
    {
        var session = SavingTakeoverTests.Open(Path.GetTempPath());
        foreach (var player in players) session.Simulation.Join(player, "x").Position = new WorldPos(100, 100);
        session.Step();
        return session;
    }

    private static void Steps(GameSession session, int count = 3)
    {
        for (var i = 0; i < count; i++) session.Step();
    }

    [Test]
    public static void AGuestBringsHomeWhatTheVisitBrought()
    {
        var own = Joined(One);
        own.Economy.Wallet.Import(One, 50_000);
        own.Simulation.Publish(new SharedReward([One], 10, new TextKey("x"), null, 0));
        Steps(own);
        var before = own.Simulation.Save();

        var host = Joined(One, Two);
        var joined = host.Simulation.Save();
        host.Simulation.Enqueue(new BuyCommand(Two, "fietsen", "stadsfiets"));
        host.Simulation.Publish(new SharedReward([One, Two], 700, new TextKey("x"), null, 0));
        host.Story.MarkDone(Two, "M00");
        Steps(host);
        var left = host.Simulation.Save();

        var merged = GuestEarnings.Merge(before, joined, left, Two, One, own.Economy.Catalog.Rules.StartMoney);
        own.Simulation.Load(merged);
        var earned = host.Economy.Wallet.Balance(Two) - own.Economy.Catalog.Rules.StartMoney;
        Check.Equal(50_010 + earned, own.Economy.Wallet.Balance(One), "money");
        Check.That(own.Economy.Garage.Find(One, "stadsfiets") is not null, "bike");
        Check.That(own.Story.IsDone(One, "M00"), "story");
        Check.That(own.Economy.Garage.Find(Two, "stadsfiets") is null, "the guest's seat came along");

        // a visit in which nothing happened changes nothing
        var untouched = GuestEarnings.Merge(before, left, left, Two, One, own.Economy.Catalog.Rules.StartMoney);
        Check.That(JsonNode.DeepEquals(JsonNode.Parse(before.ToJsonString()), untouched), "changed without a change");
    }

    // the money came home but the rounds, records, finds and football career stayed with the host
    [Test]
    public static void AGuestBringsHomeTheProgressKeptInLists()
    {
        static JsonObject State(string systems) => JsonNode.Parse("{\"systems\":" + systems + "}")!.AsObject();
        var own = State("""
            {"sidejobs":{"rounds":[{"player":1,"job":"krant","rounds":2}],"shifts":[]},
             "activities":{"records":[{"player":1,"key":"race","best":50,"medal":2,"runs":3}],"ghosts":[{"player":1,"key":"race","path":"own"}],
               "found":[{"player":1,"items":["a"]}],"tackle":[{"player":1,"rod":2,"upgrades":0,"bait":"worm","left":4}]},
             "football":{"careers":[{"player":1,"club":"thuis"}]}}
            """);
        var joined = State("{}");
        var left = State("""
            {"sidejobs":{"rounds":[{"player":2,"job":"krant","rounds":1},{"player":2,"job":"tjalke","rounds":1}],"shifts":[]},
             "activities":{"records":[{"player":2,"key":"race","best":60,"medal":1,"runs":1},{"player":2,"key":"golf","best":7,"medal":3,"runs":1}],
               "ghosts":[{"player":2,"key":"race","path":"visit"}],"found":[{"player":2,"items":["b"]}],
               "tackle":[{"player":2,"rod":1,"upgrades":1,"bait":null,"left":0}]},
             "rewards":{"earned":[{"player":2,"rewards":["pet"]}]},
             "football":{"careers":[{"player":2,"club":"bezoek"}]}}
            """);

        var merged = GuestEarnings.Merge(own, joined, left, Two, One, 0, key => key == "race")["systems"]!;
        JsonNode One_(string section, string list, int at = 0) => merged[section]![list]![at]!;
        Check.Equal(3, (int)One_("sidejobs", "rounds")["rounds"]!);
        Check.Equal("tjalke", (string)One_("sidejobs", "rounds", 1)["job"]!);
        Check.Equal(1, (int)One_("sidejobs", "rounds", 1)["player"]!);
        var race = One_("activities", "records");
        Check.Equal(50, (int)race["best"]!, "a slower time took the record");
        Check.Equal(2, (int)race["medal"]!);
        Check.Equal(4, (int)race["runs"]!);
        Check.Equal(7, (int)One_("activities", "records", 1)["best"]!);
        Check.Equal("own", (string)One_("activities", "ghosts")["path"]!);
        Check.Equal(2, One_("activities", "found")["items"]!.AsArray().Count);
        Check.Equal(2, (int)One_("activities", "tackle")["rod"]!);
        Check.Equal(1, (int)One_("activities", "tackle")["upgrades"]!);
        Check.Equal("worm", (string)One_("activities", "tackle")["bait"]!);
        Check.Equal("pet", (string)One_("rewards", "earned")["rewards"]![0]!);
        Check.Equal(1, merged["football"]!["careers"]!.AsArray().Count);
        Check.Equal("thuis", (string)One_("football", "careers")["club"]!);
    }

    [Test]
    public static void AGuestBringsHomeTheExploredMap()
    {
        static JsonObject State(int player, FogMask mask) =>
            JsonNode.Parse($"{{\"systems\":{{\"map\":{{\"fog\":{{\"{player}\":\"{mask.Encode()}\"}}}}}}}}")!.AsObject();
        var (home, visit) = (new FogMask(), new FogMask());
        home.Reveal(0, 0, 160);
        visit.Reveal(20000, 10000, 160);
        var merged = GuestEarnings.Merge(State(1, home), State(2, new FogMask()), State(2, visit), Two, One, 0);
        var fog = FogMask.Decode((string)merged["systems"]!["map"]!["fog"]!["1"]!)!;
        Check.That(fog.IsRevealed(0, 0) && fog.IsRevealed(20000, 10000), "not both explored places");
    }

    [Test]
    public static void AGuestBringsHomePoliciesChoicesFindsAndAcquaintances()
    {
        static JsonObject State(string systems) => JsonNode.Parse($"{{\"systems\":{systems}}}")!.AsObject();
        var own = State("""{"regionlife":{"found":{"1":["a"]}},"acquaintances":{"met":[[1,"buur",3,5]]}}""");
        var left = State("""{"economy.policy":{"2":{"bought":["wa"]}},"economy.choices":{"2":{"open":["x"],"seen":{"x":false}}},"regionlife":{"found":{"2":["b"]}},"acquaintances":{"met":[[2,"buur",2,40],[2,"bakker",1,40]]}}""");
        var systems = GuestEarnings.Merge(own, State("{}"), left, Two, One, 0)["systems"]!;
        Check.Equal("wa", (string)systems["economy.policy"]!["1"]!["bought"]![0]!);
        Check.Equal("x", (string)systems["economy.choices"]!["1"]!["open"]![0]!);
        Check.Equal("""["a","b"]""", systems["regionlife"]!["found"]!["1"]!.ToJsonString());
        Check.Equal("""[[1,"buur",5,5],[1,"bakker",1,40]]""", systems["acquaintances"]!["met"]!.ToJsonString());
    }

    // a new system that keeps something per player has to be brought home, or be named here as belonging to the host's world
    [Test]
    public static void EverySavedSectionComesHomeOrStaysOnPurpose()
    {
        string[] stays =
        [
            "animation.posture", "business.daily", "combat.arena", "economy.farmdrive", "economy.jobs", "economy.trade",
            // the achievements come home themselves and unlock once, so a list cannot pay twice
            "progress.playlists",
            "environment.clock", "environment.weather", "game.identity", "imported", "interiors", "muggings", "multiplayer.colour",
            "net.votes", "parking", "pedestrians", "pedestrians.runover", "places", "player.hazards", "police", "services.agenda",
            "services.emergency", "services.incidents", "services.streetscenes", "sidejobs.machinist", "sidejobs.host", "story.groups", "story.heist", "story.world",
            "traffic", "traffic.cyclists", "traffic.rage", "trafficlaw", "transit.bridges", "transit.buses", "transit.journeys",
            "transit.locks", "transit.trains", "vehicles", "vehicles.street",
            // the own choices and messages, and what stands or runs in the host's world
            "profile", "phone", "phone.services", "sidejobs.host", "game.delivery", "game.cheats", "game.owned", "game.homegarage", "vehicles.hitchhiker",
            // the round belongs to the train of the host's world, and the street folk only keep which line comes next
            "transit.crew", "folk.street",
            // only what was played last, to jump back to it
            "recent.play",
            "craft.atc", "craft.balloons", "craft.berths", "craft.glider", "craft.pigeon",
            // the duty boats of the world, and the day limit of money bags counted by the host
            "kade", "police.cashvan",
            // who sits or stands where in a bus of the host's world
            "transit.cabin",
            // what was done together is of the session it happened in
            "town.evening",
            // the round, and the boats of the world
            "contest", "pleasure", "sailing",
        ];
        var session = Joined(One);
        var unknown = session.Simulation.Save()["systems"]!.AsObject().Select(s => s.Key)
            .Except(GuestEarnings.Returned).Except(stays).ToList();
        Check.Equal("", string.Join(", ", unknown));
    }

    [Test]
    public static void RunningJobsAreReportedAfterLoading()
    {
        var session = Joined(One);
        session.Gate.OpenEverything(One);
        var job = session.Economy.Catalog.Jobs.Values.First();
        session.Simulation.Enqueue(new StartJobCommand(One, job.Id));
        // the longer runs need a higher rank: ask for other offers until there is one for this driver
        bool Open(FreightOffer o) => o.MinRank <= session.Freight.Rank(One);
        for (var i = 0; i < 50 && !session.Freight.Board(One).Any(Open); i++)
        {
            session.Simulation.Enqueue(new RefreshFreightCommand(One));
            session.Step();
        }
        var offer = session.Freight.Board(One).ToList().FindIndex(Open);
        session.Simulation.Enqueue(new AcceptFreightCommand(One, offer));
        Steps(session);
        Check.That(session.Economy.Jobs.JobOf(One) is not null && session.Freight.Run(One) is not null, "not running");
        var state = JsonNode.Parse(session.Simulation.Save().ToJsonString())!.AsObject();

        var again = SavingTakeoverTests.Open(Path.GetTempPath());
        again.Simulation.Load(state);
        again.Simulation.Join(One, "x");
        var told = 0;
        for (var i = 0; i < 3; i++)
        {
            again.Step();
            told += again.Simulation.LastEvents.OfType<JobAborted>().Count();
        }
        Check.That(told >= 1, "not told");
        Check.That(again.Economy.Jobs.JobOf(One) is null && again.Freight.Run(One) is null, "still running");
        Check.That(!again.Vehicles.Vehicles.Any(v => v.Spec.Id == FreightSystem.LoanTruck), "the lent truck stayed");
        Check.Equal(0, again.Simulation.Save()["systems"]!["economy.jobs"]!["running"]!.AsArray().Count);
    }

    // every field of every section, one at a time: none may make the save unloadable
    [Test]
    public static void AMissingFieldDoesNotBreakASave()
    {
        var session = Joined(One);
        session.Vehicles.Spawn("mug", 101, 100);
        session.Simulation.Publish(new CrimeCommitted(One, CrimeKind.Theft, new WorldPos(100, 100)));
        Steps(session, 40);
        var text = session.Simulation.Save().ToJsonString();
        var paths = new List<string[]>();
        Walk(JsonNode.Parse(text)!["systems"]!, []);
        var target = SavingTakeoverTests.Open(Path.GetTempPath());
        var broken = new List<string>();
        foreach (var path in paths)
        {
            var state = JsonNode.Parse(text)!.AsObject();
            var node = state["systems"]!;
            foreach (var step in path[..^1]) node = node is JsonArray a ? a[int.Parse(step)]! : node[step]!;
            node.AsObject().Remove(path[^1]);
            try { target.Simulation.Load(state); }
            catch (Exception e) { broken.Add($"{string.Join('.', path)}: {e.GetType().Name}"); }
        }
        Check.That(broken.Count == 0, string.Join("\n", broken));

        void Walk(JsonNode node, string[] path)
        {
            if (node is JsonObject o)
                foreach (var (key, value) in o)
                {
                    paths.Add([.. path, key]);
                    if (value is not null) Walk(value, [.. path, key]);
                }
            // one entry of a list stands for the others
            else if (node is JsonArray { Count: > 0 } a && a[0] is { } first) Walk(first, [.. path, "0"]);
        }
    }

    [Test]
    public static void AnUnknownVehicleStaysInTheSave()
    {
        var session = Joined(One);
        session.Vehicles.Spawn("mug", 101, 100);
        var state = JsonNode.Parse(session.Simulation.Save().ToJsonString())!.AsObject();
        state["systems"]!["vehicles"]!["list"]![0]!["spec"] = "from-a-later-build";
        session.Simulation.Load(state);
        Check.Equal(0, session.Vehicles.Vehicles.Count);
        Check.That(session.Simulation.Save().ToJsonString().Contains("from-a-later-build"), "dropped");
    }

    [Test]
    public static void ASaveThatCannotBeAppliedGivesTheOneBefore()
    {
        using var folder = new SavingFolder();
        var store = new SaveStore(folder.Path);
        var (game, counter) = SavingSupport.Game(1);
        store.Write(1, game, "a");
        counter.Value = 2;
        var state = game.Save();
        state["systems"]!["counter"] = new JsonObject();
        store.Write(1, state, "a");
        var menu = new SaveMenu(store, game, One, "een");
        game.Leave(Two);
        var result = menu.Load(1);
        Check.That(result.Ok && result.Message == SavingTexts.Recovered, "not recovered");
        Check.Equal(1, counter.Value);
        Check.Equal(1, SavingSupport.Value(store.Load(1)), "the slot holds the good one");
    }

    /// <summary>#565, #566: what a guest saves is the own game, not the world of the group.</summary>
    [Test]
    public static void AGuestSavesTheOwnGameAndNotTheGroups()
    {
        using var folder = new SavingFolder();
        var store = new SaveStore(folder.Path);
        var (own, _) = SavingSupport.Game(1);
        var (group, _) = SavingSupport.Game(2);
        var kept = own.Save();
        kept["local"] = 1;
        var guest = true;
        var menu = new SaveMenu(store, group, Two, "twee") { GuestOwn = () => guest ? kept.DeepClone().AsObject() : null };
        Check.That(menu.Quick("a").Ok, "save");
        Check.Equal(1, SavingSupport.Value(store.Load(store.Latest()!.Value)), "the group's world went into the slot");
        guest = false;
        Check.That(menu.Save(5, "b").Ok, "save");
        Check.Equal(2, SavingSupport.Value(store.Load(5)), "after the visit");
    }

    // a guest's own game is kept again and again during a visit: one slot, not all the autosaves
    [Test]
    public static void KeepingAVisitTakesOneSlot()
    {
        using var folder = new SavingFolder();
        var store = new SaveStore(folder.Path);
        var (own, counter) = SavingSupport.Game(1);
        var menu = new SaveMenu(store, own, One, "een");
        Check.That(menu.Auto("Automatisch", own.Save()).Ok, "first");
        counter.Value = 2;
        var kept = own.Save();
        for (var i = 0; i < 3; i++) Check.That(menu.Auto("Automatisch", kept.DeepClone().AsObject()).Ok, "again");
        Check.Equal(1, store.List().Count);
        Check.Equal(2, SavingSupport.Value(store.Load(store.Latest()!.Value)));
    }

    [Test]
    public static void AGuestsGameIsKeptAtOnceWhenMoneyIsSpent()
    {
        var saves = new Gde.Linked.Multiplayer.VisitSaves();
        Check.That(!saves.Due(0, 100), "nothing happened yet");
        Check.That(!saves.Due(1, 150), "earned: it can wait");
        Check.That(saves.Due(2, 90), "spent: it cannot");
        Check.That(!saves.Due(3, 90), "again");
        Check.That(saves.Due(2 + Gde.Linked.Multiplayer.VisitSaves.Every, 90), "every so often");
    }

    /// <summary>#563: a failed save on the way out is told before the game is left.</summary>
    [Test]
    public static void AFailedSaveHoldsThePlayerOnce()
    {
        using var folder = new SavingFolder();
        var (game, _) = SavingSupport.Game(1);
        var menu = new SaveMenu(new SaveStore(folder.Path), game, One, "een");
        var failed = new SaveResult(false, SavingTexts.DiskFull);
        var fine = new SaveResult(true, SaveMenu.Saved);
        Check.That(!menu.MayLeave(failed), "left without a word");
        Check.That(menu.MayLeave(failed), "held for ever");
        Check.That(!menu.MayLeave(failed) && menu.MayLeave(fine) && !menu.MayLeave(failed), "a good save starts over");
    }

    [Test]
    public static void OneGameNeverAutosavesOverAnother()
    {
        using var folder = new SavingFolder();
        var store = new SaveStore(folder.Path, clock: new SavingClock());
        SaveMenu Play(out GameIdentity identity)
        {
            var simulation = new Simulation();
            identity = new GameIdentity();
            simulation.Add(identity);
            simulation.Join(One, "een");
            return new SaveMenu(store, simulation, One, "een", identity);
        }

        var games = new List<string>();
        for (var i = 0; i < SaveMenu.AutoSlots + 2; i++)
        {
            Check.That(Play(out var identity).Auto("auto").Ok, "save");
            games.Add(identity.Id);
        }
        Check.Equal(games.Count, store.List().Count, "a new game wrote over another");

        // loaded again, a game keeps writing its own
        var menu = Play(out var loaded);
        Check.That(menu.Load(1).Ok, "load");
        menu.Auto("auto");
        Check.Equal(games[0], loaded.Id);
        Check.Equal(games.Count, store.List().Count);

        // taking over hosting makes it a game of its own
        loaded.Renew();
        menu.Auto("auto");
        Check.Equal(games.Count + 1, store.List().Count);
        Check.Equal(games[0], store.List()[0].Game);
    }

    [Test]
    public static void ASaveIsPlayedBySeatThatMadeIt()
    {
        using var folder = new SavingFolder();
        var store = new SaveStore(folder.Path);
        var (game, _) = SavingSupport.Game(1);
        game.Leave(One);
        new SaveMenu(store, game, Two, "twee").Save(1, "a");

        var (other, _) = SavingSupport.Game(0);
        other.Leave(Two);
        PlayerId? seated = null;
        var menu = new SaveMenu(store, other, One, "een") { Seated = p => seated = p };
        Check.That(menu.Load(1).Ok, "load");
        Check.Equal(Two, menu.Player);
        Check.Equal((PlayerId?)Two, seated);
        Check.That(other.Find(Two)!.Connected && !other.Find(One)!.Connected, "joined the wrong seat");
    }
}
