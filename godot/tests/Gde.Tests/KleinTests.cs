using System.Text.Json;
using Gde.Business;
using Gde.Core;
using Gde.Economy;
using Gde.Environment;
using Gde.Linked;
using Gde.Linked.Feedback;
using Gde.Net;
using Gde.Progress;
using Gde.Vehicles;
using Gde.Wardrobe;

namespace Gde.Tests;

public static class KleinTests
{
    private static readonly PlayerId One = new(1), Two = new(2);

    private static Dictionary<string, string> Words() => Directory.GetFiles(Path.Combine(RulesSource.Godot, "text"), "*.nl.json")
        .SelectMany(f => JsonSerializer.Deserialize<Dictionary<string, string>>(File.ReadAllText(f))!)
        .ToDictionary(p => p.Key, p => p.Value);

    private sealed class Purse : IWallet
    {
        public long Paid;
        public long Balance(PlayerId player) => Paid;
        public void Earn(PlayerId player, long amount, TextKey reason, SimContext context) => Paid += amount;
        public bool TrySpend(PlayerId player, long amount, TextKey reason, SimContext context) => false;
    }

    [Test]
    public static void AFullPlaylistPaysOnceAndOnlyItsPlayer()
    {
        var done = new HashSet<(int, string)>();
        var purse = new Purse();
        var lists = new PlaylistSystem(purse, (p, id) => done.Contains((p.Value, id)));
        var sim = new Simulation(seed: 1);
        sim.Add(lists);
        sim.Join(One, "een");
        var beats = new List<PlaylistBeat>();
        void Get(PlayerId player, string id)
        {
            done.Add((player.Value, id));
            sim.Publish(new AchievementUnlocked(player, id));
            for (var i = 0; i < 2; i++)
            {
                sim.Step();
                beats.AddRange(sim.LastEvents.OfType<PlaylistBeat>());
            }
        }
        foreach (var id in PlaylistSystem.All[0].Items) Get(One, id);
        Get(One, PlaylistSystem.All[0].Items[0]);
        Check.Equal("Start,Half,Done", string.Join(",", beats.Select(b => b.Moment)));
        Check.Equal(PlaylistSystem.Reward, purse.Paid);
        Check.Equal(0, lists.Count(Two, PlaylistSystem.All[0]));

        var loaded = new PlaylistSystem(purse, (p, id) => true);
        loaded.Load(lists.Save());
        Check.Equal(lists.Save().ToJsonString(), loaded.Save().ToJsonString());
    }

    [Test]
    public static void EveryPlaylistItemIsAnAchievement()
    {
        var catalog = ProgressCatalog.Load(Path.Combine(RulesSource.Godot, "data-src", "progress"));
        foreach (var item in PlaylistSystem.All.SelectMany(l => l.Items))
            Check.That(catalog.Find(item) is not null, "no achievement " + item);
        foreach (var cheat in CheatList.All)
            if (cheat.Achievement is { } needed) Check.That(catalog.Find(needed) is not null, "no achievement " + needed);
    }

    [Test]
    public static void FirstTimesComeOnce()
    {
        var id = FirstTimes.ForShop("spuit");
        Check.That(FirstTimes.Take(id, "", out var seen), "first time missed");
        Check.That(!FirstTimes.Take(id, seen, out _), "came twice");
        Check.That(FirstTimes.Take(FirstTimes.Purchase, seen, out var both) && both == id + "," + FirstTimes.Purchase, both);
    }

    [Test]
    public static void HelpIsOfferedAfterTwoFailures()
    {
        Check.That(!Retry.OfferHelp(1, true) && Retry.OfferHelp(2, true) && !Retry.OfferHelp(5, false), "offer rule");
    }

    [Test]
    public static void GroningsKeepsCapitalsAndUnknownWords()
    {
        Check.Equal("Moi, doe gaat NAIT noar Grunn.", CheatList.Grunnify("Hallo, jij gaat NIET naar Groningen."));
        Check.Equal("cheat:storm", CheatList.VoteTopic("storm"));
        Check.That(CheatList.OfTopic("cheat:storm")!.Scope == CheatScope.World && CheatList.OfTopic("storm") is null, "topic");
    }

    [Test]
    public static void EveryCheatHelpTopicPlaylistAndFirstTimeHasItsWords()
    {
        var words = Words();
        var keys = CheatList.All.Where(c => !c.Action).SelectMany(c => new[] { $"cheats.{c.Id}.name", $"cheats.{c.Id}.desc" })
            .Concat(Gde.Linked.Menu.HelpPages.Topics.SelectMany(t => Enumerable.Range(1, t.Lines).Select(i => $"help.{t.Id}.{i}").Append($"help.{t.Id}.title")))
            .Concat(PlaylistSystem.All.SelectMany(l => new[] { "name", "start", "half", "done" }.Select(w => $"playlist.{l.Id}.{w}")))
            .Concat(new[] { "kleding", "kapper", "tuning", "super", "snack", "fietsen", "jacht", "garagebox", "other" }
                .Select(s => FirstTimes.TextId(FirstTimes.ForShop(s))));
        foreach (var key in keys) Check.That(words.ContainsKey(key), "no text " + key);
    }

    [Test]
    public static void SilentRewardsAreToldToTheirOwnPlayerOnly()
    {
        var words = Words();
        var lines = new FeedbackLines(k => words.GetValueOrDefault(k.Id, k.Id))
        {
            Me = One, Recipe = _ => new TextKey("first.eerste-koop"), Piece = _ => new TextKey("help.title"),
            Outfit = _ => new TextKey("help.title"),
        };
        IEvent[] mine =
        [
            new RentPaid(One, 40), new HomeRented(One, "a", 12), new RecipeLearned(One, "oma"), new PieceGranted(One, "x.y"),
            new UniqueFound(One, "kledingSets", "s"), new PlaylistBeat(One, "op_het_water", PlaylistMoment.Done, 400),
        ];
        foreach (var happened in mine) Check.That(lines.For(happened) is { Length: > 0 }, "silent: " + happened);
        Check.That(lines.For(new RentPaid(Two, 40)) is null && lines.For(new UniqueFound(One, "kledingItems", "s")) is null, "told too much");
    }

    [Test]
    public static void HeldClockStandsStill()
    {
        var clock = new ClockSystem();
        var sim = new Simulation(seed: 1);
        sim.Add(clock);
        clock.Held = 20.5;
        for (var i = 0; i < 90; i++) sim.Step();
        Check.That(Math.Abs(clock.Hour - 20.5) < 0.01, "clock moved: " + clock.Hour);
        clock.Held = null;
        clock.Speed = 5;
        var before = clock.DaySeconds;
        for (var i = 0; i < 30; i++) sim.Step();
        Check.That(Math.Abs(clock.DaySeconds - before - 5) < 0.01, "not five times as fast");
    }

    // ---- with a built world: the real wiring

    private static GameSession Open()
    {
        var session = new GameSession(Check.World(), Path.Combine(RulesSource.Godot, "data-src"), Path.GetTempPath());
        session.Simulation.Join(One, "een").Position = new WorldPos(100, 100);
        session.Cheating.AllOpen = true;
        return session;
    }

    private static void Run(GameSession session, ICommand command)
    {
        session.Simulation.Enqueue(command);
        for (var i = 0; i < 3; i++) session.Step();
    }

    [Test]
    public static void AWorldCheatAloneIsDirectAndTogetherNeedsTheVote()
    {
        var session = Open();
        Run(session, new CheatCommand(One, Cheats.Evening));
        Check.That(Math.Abs(session.Clock.Hour - 20.5) < 0.01, "evening alone");
        Run(session, new CheatCommand(One, Cheats.Night));
        Check.That(!session.Cheating.IsOn(One, Cheats.Evening) && session.Cheating.IsOn(One, Cheats.Night), "one of a group");
        Run(session, new CheatCommand(One, Cheats.Night));

        session.Simulation.Join(Two, "twee").Position = new WorldPos(110, 100);
        Run(session, new CheatCommand(One, Cheats.NoTraffic));
        Check.That(!session.Cheating.IsOn(One, Cheats.NoTraffic), "no right to change the world alone");
        Run(session, new ProposeGroupVoteCommand(One, CheatList.VoteTopic(Cheats.NoTraffic)));
        for (var i = 0; i < 400; i++) session.Step();
        // silence is no and a tie goes to the proposer: with two that is a yes
        Check.That(session.Cheating.IsOn(Two, Cheats.NoTraffic) && session.Traffic.CheatCars == 0, "vote did not switch it");
    }

    [Test]
    public static void OwnCheatsAreOnlyForTheirPlayer()
    {
        var session = Open();
        session.Simulation.Join(Two, "twee");
        Run(session, new CheatCommand(One, Cheats.Gravity));
        Check.That(session.Cheating.Active(One, Cheats.Gravity) && !session.Cheating.Active(Two, Cheats.Gravity), "leaked to another player");
    }
}
