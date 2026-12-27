using System.Text.Json.Nodes;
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

    [Test]
    public static void RunningJobsAreReportedAfterLoading()
    {
        var session = Joined(One);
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
