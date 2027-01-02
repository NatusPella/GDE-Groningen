using System.Text.Json.Nodes;
using Gde.Core;
using Gde.Economy;
using Gde.Linked.Multiplayer;
using Gde.Net;

namespace Gde.Tests;

/// <summary>Loading a saved game in a session (#2106): proposed, voted on, and only then loaded.</summary>
public static class GroupLoadTests
{
    private static PlayerId P(int id) => new(id);

    private static JsonObject State(string json) => JsonNode.Parse(json)!.AsObject();

    private static string Player(int id, double x) => $$"""{"id":{{id}},"name":"p{{id}}","x":{{x}},"y":20,"h":1,"heading":0}""";

    [Test]
    public static void TheWorldAndTheProposersProgressComeFromTheSlotTheRestKeepsTheirOwn()
    {
        var now = State($$$"""
            {"tick":900,"random":7,"players":[{{{Player(1, 10)}}},{{{Player(2, 500)}}}],"systems":{
              "environment.clock":{"hour":22},
              "economy.wallet":{"1":{"money":111},"2":{"money":222}},
              "police":{"players":[{"player":1,"stars":1},{"player":2,"stars":2}],"broken":[]},
              "story":{"players":[{"id":1,"done":["a"]},{"id":2,"done":["a","b"]}]},
              "activities":{"records":[{"player":2,"key":"golf","best":3}]},
              "phone":{"1":["mine"],"2":["theirs"],"contacts":{"1":["a"]}},
              "map":{"1":[5,6],"fog":{"1":"f1","2":"f2"}},
              "game.cheats":[[1,"disco"]],
              "multiplayer.rules":{"brought":[2]},
              "net.votes":{"next":5,"last":880,"open":[{"id":4}]}
            }}
            """);
        // the slot was played alone, in seat 1, by whoever is player 2 now
        var saved = State($$$"""
            {"tick":300,"random":3,"local":1,"players":[{{{Player(1, 70)}}},{{{Player(3, 0)}}}],"systems":{
              "environment.clock":{"hour":9},
              "economy.wallet":{"1":{"money":5000},"3":{"money":1}},
              "police":{"players":[{"player":1,"stars":4}],"broken":[2]},
              "story":{"players":[{"id":1,"done":["a","b","c"]}]},
              "activities":{"records":[{"player":1,"key":"golf","best":9}]},
              "phone":{"1":["saved"],"contacts":{"1":["b"]}},
              "map":{"fog":{"1":"old"}},
              "game.cheats":[[1,"mirror"]],
              "game.owned":[[8,1],[9,3]],
              "vehicles":{"list":[{"id":8,"seats":[1,3],"stolenBy":3}]}
            }}
            """);
        var before = (now.ToJsonString(), saved.ToJsonString());
        var merged = GroupLoad.Merge(now, saved, P(2));
        var systems = merged["systems"]!;

        Check.Equal(300L, merged["tick"]!.GetValue<long>(), "the clock of the simulation is the saved one");
        Check.Equal("""{"hour":9}""", systems["environment.clock"]!.ToJsonString(), "the world comes from the slot");
        Check.Equal("""{"1":{"money":111},"2":{"money":5000}}""", systems["economy.wallet"]!.ToJsonString(), "money");
        Check.Equal("""[{"player":1,"stars":1},{"player":2,"stars":4}]""", systems["police"]!["players"]!.ToJsonString(), "wanted");
        Check.Equal("""[2]""", systems["police"]!["broken"]!.ToJsonString(), "what is broken is the world");
        var story = systems["story"]!["players"]!.AsArray().ToDictionary(p => p!["id"]!.GetValue<int>(), p => p!["done"]!.ToJsonString());
        Check.Equal("""["a","b","c"]""", story[2], "the proposer's story");
        Check.Equal("""["a"]""", story[1], "nobody else's story goes back");
        Check.Equal("""[{"player":2,"key":"golf","best":9}]""", systems["activities"]!["records"]!.ToJsonString(), "records");
        Check.Equal("""[2,null]""", systems["vehicles"]!["list"]![0]!["seats"]!.ToJsonString(), "only the proposer stays seated");
        Check.That(systems["vehicles"]!["list"]![0]!["stolenBy"] is null, "a stranger's theft is gone");
        Check.Equal("""{"brought":[2]}""", systems["multiplayer.rules"]!.ToJsonString(), "the session stays");
        Check.Equal("""{"next":5,"last":300,"open":[]}""", systems["net.votes"]!.ToJsonString(), "votes");

        Check.Equal("""{"1":["mine"],"contacts":{"1":["a"],"2":["b"]},"2":["saved"]}""", systems["phone"]!.ToJsonString(), "phone");
        Check.Equal("""{"fog":{"1":"f1","2":"old"},"1":[5,6]}""", systems["map"]!.ToJsonString(), "map");
        Check.Equal("""[[1,"disco"],[2,"mirror"]]""", systems["game.cheats"]!.ToJsonString(), "streken");
        Check.Equal("""[[8,2]]""", systems["game.owned"]!.ToJsonString(), "cars");

        var players = merged["players"]!.AsArray();
        Check.Equal(2, players.Count, "who is here, nobody else");
        Check.Equal(70.0, players[1]!["x"]!.GetValue<double>(), "the proposer stands where the slot left them");
        Check.Equal(72.5, players[0]!["x"]!.GetValue<double>(), "the others stand beside them");
        Check.That(before == (now.ToJsonString(), saved.ToJsonString()), "the sources are left as they were");
    }

    [Test]
    public static void ASavedGameTravelsPackedWithoutTheStreetsAndRubbishIsRefused()
    {
        var pack = GroupLoad.Pack(State("""{"local":2,"systems":{"traffic":{"a":1},"imported":{"x":"y"},"server.seats":{},"economy.wallet":{}}}"""));
        var back = GroupLoad.Unpack(pack)!;
        Check.Equal("""{"local":2,"systems":{"economy.wallet":{}}}""", back.ToJsonString());
        Check.Equal(2, GroupLoad.SeatOf(back).Value);
        Check.That(GroupLoad.Unpack([1, 2, 3, 4]) is null && GroupLoad.Unpack([]) is null, "rubbish");
        var at = DateTimeOffset.FromUnixTimeSeconds(1_800_000_000);
        Check.Equal(at, GroupLoad.SavedAt(GroupLoad.Topic(at))!.Value);
        Check.That(GroupLoad.SavedAt("load:x") is null && GroupLoad.SavedAt("wait:2") is null && GroupLoad.SavedAt("load:999999999999999") is null, "other topics");
    }

    private sealed class Session
    {
        public readonly Simulation Sim = new();
        public readonly GroupLoadSystem Load;
        public readonly List<IEvent> Events = [];

        public Session(int players)
        {
            Sim.Add(new VoteSystem());
            Sim.Add(Load = new GroupLoadSystem(Sim));
            for (var i = 1; i <= players; i++) Sim.Join(P(i), $"p{i}");
            Step();
        }

        public void Step(params ICommand[] commands)
        {
            foreach (var c in commands) Sim.Enqueue(c);
            for (var i = 0; i < 2; i++)
            {
                Sim.Step();
                Events.AddRange(Sim.LastEvents);
            }
        }

        public int Propose(int who)
        {
            Step(new ProposeGroupVoteCommand(P(who), GroupLoad.Topic(DateTimeOffset.UnixEpoch)));
            return Events.OfType<VoteOpened>().Last().Vote;
        }

        // a game saved a while ago, played alone
        public static byte[] Slot()
        {
            var earlier = new Session(1);
            var state = earlier.Sim.Save();
            state["local"] = 1;
            return GroupLoad.Pack(state);
        }
    }

    [Test]
    public static void OnlyTheProposerAndOnlyAfterAYesGetsAGameLoaded()
    {
        var slot = Session.Slot();
        var session = new Session(3);
        session.Step(new LoadGameCommand(P(2), 1, slot));
        Check.That(session.Load.Apply() is null, "without a vote");

        var vote = session.Propose(2);
        session.Step(new LoadGameCommand(P(2), vote, slot));
        Check.That(session.Load.Apply() is null, "while the vote is open");
        session.Step(new CastVoteCommand(P(1), vote, false), new CastVoteCommand(P(3), vote, false), new LoadGameCommand(P(2), vote, slot));
        Check.That(session.Load.Apply() is null, "voted down");

        vote = session.Propose(2);
        session.Step(new CastVoteCommand(P(1), vote, true), new CastVoteCommand(P(3), vote, true));
        session.Step(new LoadGameCommand(P(1), vote, slot));
        Check.That(session.Load.Apply() is null, "not from somebody else, not even the first player");
        var ticks = session.Sim.TickCount;
        var kept = false;
        session.Step(new LoadGameCommand(P(2), vote, slot));
        Check.Equal(P(2), session.Load.Apply(() => kept = true)!.Value);
        Check.That(kept && session.Sim.TickCount < ticks, "kept first, then the earlier game");
        Check.That(session.Sim.Players.Count == 3 && session.Sim.Players.All(p => p.Connected), "everybody is still in");
        session.Events.Clear();
        session.Step();
        Check.Equal(3, session.Events.OfType<GroupGameLoaded>().Count(e => e.By == P(2)));
        Check.Equal(1, session.Load.Count);
        session.Step(new LoadGameCommand(P(2), vote, slot));
        Check.That(session.Load.Apply() is null, "one yes, one load");
    }

    [Test]
    public static void SomebodyWhoDropsOrJoinsDuringTheVoteDoesNotStopIt()
    {
        var slot = Session.Slot();
        var session = new Session(3);
        var vote = session.Propose(1);
        session.Sim.Leave(P(3));
        session.Sim.Join(P(4), "late");
        session.Step();
        session.Step(new CastVoteCommand(P(2), vote, true));
        Check.That(session.Events.OfType<VoteResolved>().Single().Outcome == VoteOutcome.Yes, "the two who can vote said yes");
        session.Step(new LoadGameCommand(P(1), vote, slot));
        Check.That(session.Load.Apply() is not null, "loaded");
        Check.That(session.Sim.Find(P(3)) is { Connected: false } && session.Sim.Find(P(4)) is { Connected: true }, "the seats stay as they were");

        var lapsed = new Session(3);
        var second = lapsed.Propose(2);
        lapsed.Sim.Leave(P(2));
        lapsed.Step(new LoadGameCommand(P(2), second, slot));
        Check.That(lapsed.Events.OfType<VoteResolved>().Single().Outcome == VoteOutcome.Lapsed && lapsed.Load.Apply() is null, "the proposer left");
    }

    [Test]
    public static void AGameThatCannotBeLoadedLeavesTheWorldAsItWas()
    {
        var session = new Session(2);
        var vote = session.Propose(1);
        session.Step(new CastVoteCommand(P(2), vote, true));
        session.Step(new LoadGameCommand(P(1), vote, GroupLoad.Pack(State("""{"local":1,"systems":{}}"""))));
        var ticks = session.Sim.TickCount;
        Check.That(session.Load.Apply() is null && session.Sim.TickCount == ticks, "nothing changed");
        Check.That(session.Sim.Players.All(p => p.Connected), "everybody is still in");
    }

    [Test]
    public static void AGuestProposesTheHostVotesAndBothEndUpInTheLoadedWorld()
    {
        var table = new GuestActionTests.Table();
        GroupLoadSystem load;
        table.Game.Simulation.Add(load = new GroupLoadSystem(table.Game.Simulation));
        var (host, guest) = (new PlayerId(1), table.Guest);
        var wallet = table.Game.Economy.Wallet;
        // the guest's slot: the game as it is now, with more money, played in their own seat
        var slot = table.Game.Simulation.Save();
        var money = slot["systems"]![wallet.Key]!.AsObject();
        money[guest.Value.ToString()] = new JsonObject { ["money"] = 4321, ["stars"] = 0 };
        slot["local"] = guest.Value;
        var hostMoney = wallet.Balance(host);

        table.Client.Submit(new ProposeGroupVoteCommand(guest, GroupLoad.Topic(DateTimeOffset.UnixEpoch)));
        table.Run(0.5);
        var vote = table.Last<VoteOpened>(_ => true)!.Vote;
        table.Host.Submit(new CastVoteCommand(host, vote, true));
        table.Run(0.5);
        Check.Equal(VoteOutcome.Yes, table.Last<VoteResolved>(_ => true)!.Outcome);
        table.Client.Submit(new LoadGameCommand(guest, vote, GroupLoad.Pack(slot)));
        table.Run(1);
        Check.Equal(guest, load.Apply()!.Value);
        table.Run(3);

        Check.Equal(4321L, wallet.Balance(guest), "the proposer has the money of the slot");
        Check.Equal(hostMoney, wallet.Balance(host), "the host keeps their own");
        Check.Equal(1, table.Count<GroupGameLoaded>(e => e.Player == guest && e.By == guest));
        Check.Equal(4321L, table.Mine.Economy.Wallet.Balance(guest), "the guest sees the loaded world");
        Check.That(table.Client.Status == ClientStatus.Joined, $"still connected: {table.Client.Status}");
    }
}
