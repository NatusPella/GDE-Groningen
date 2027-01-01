using System.Text.Json;
using Gde.Business;
using Gde.Core;
using Gde.Economy;
using Gde.Environment;
using Gde.Linked.Feedback;
using Gde.Linked.Multiplayer;
using Gde.Police;
using Gde.Vehicles;
using Texts = Gde.Business.Texts;

namespace Gde.Tests;

public static class FeedbackTests
{
    private static readonly PlayerId One = new(1), Two = new(2);
    private const long Works = 200;

    private static string Data => Path.Combine(RulesSource.Godot, "data-src");

    private static Dictionary<string, string> Words() => Directory.GetFiles(Path.Combine(RulesSource.Godot, "text"), "*.nl.json")
        .SelectMany(f => JsonSerializer.Deserialize<Dictionary<string, string>>(File.ReadAllText(f))!)
        .ToDictionary(p => p.Key, p => p.Value);

    private sealed class World
    {
        public readonly Simulation Sim = new(seed: 3);
        public readonly EconomyModule Economy;
        public readonly BusinessModule Business;
        public readonly LedgerSystem Ledger = new();
        public readonly SupplyChainSystem Supply;

        public World()
        {
            Economy = EconomyModule.AddTo(Sim, EconomyCatalog.Load(Path.Combine(Data, "economy")));
            Business = BusinessModule.AddTo(Sim, BusinessCatalog.Load(Path.Combine(Data, "business")), Economy.Wallet, new EconomyLand(Economy.Property));
            Supply = new SupplyChainSystem(Business, Economy);
            Sim.Add(Ledger);
            Sim.Add(Supply);
            Business.Premises.AddBuilding(new BuildingDef(Works, "industrial", 100, 4, "Winsum", 3000));
            Economy.Property.AddParcel(new ParcelDef("meadow", "w", 8, "weg", "overig"));
            Sim.Join(One, "een");
            Sim.Join(Two, "twee");
            Step();
        }

        public void Step()
        {
            Sim.Step();
            Sim.Step();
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
    }

    [Test]
    public static void Every_silent_event_speaks_to_the_right_player()
    {
        var words = Words();
        var lines = new FeedbackLines(k => words.TryGetValue(k.Id, out var w) ? w : throw new InvalidOperationException("no text " + k.Id))
        {
            Me = One, MyVehicle = v => v.Value == 7, Distance = _ => 10, Inside = () => 5,
            CityEvent = _ => new TextKey("feedback.quake"), Scene = _ => (default, new TextKey("feedback.quake")),
            SceneName = _ => new TextKey("feedback.quake"), Reward = _ => new TextKey("feedback.quake"),
        };
        IEvent[] heard =
        [
            new Gde.Atlas.WaypointReached(One), new Gde.Activities.RewardEarned(One, "x", "lak", "y"),
            new Gde.Combat.VehicleStruck(One, new EntityId(3), 2), new TradeOffered(One, 1), new TradeDone(One, Two, 1, 10), new TradeDone(Two, One, 1, 10),
            new TimeSkipRefused(One, new TextKey("env.skip.refused_busy")), new DayChanged(1, 2),
            new Gde.Football.FootballRefused(One, new TextKey("football.refused.unknown")), new Gde.Football.FootballScouted(One, "p", 50, 70),
            new Gde.Football.FootballSponsorPaid(One, 0, 100), new Gde.Football.FootballCupTie(One, false, 1, 2, 1, true, false),
            new Gde.Interiors.ResidentChanged(5, Gde.Interiors.ResidentState.Awake), new PlayerFined(One, 100, new TextKey("police.fine.speeding")),
            new Gde.Services.CityEventEnded("x"), new Gde.Services.EmergencyCallEnded(1, Gde.Services.ServiceKind.Fire, default, true),
            new Gde.Services.QuakeAlarms(), new Gde.Services.StreetSceneStarted(1, "x"), new Gde.Services.StreetSceneEnded(1, "x", false),
            new Gde.Services.StreetSceneWitnessed(One, "x"), new VehicleDisabled(new EntityId(7)), new FuelEmpty(new EntityId(7)),
            new Gde.Wardrobe.AppearanceChanged(One), new Gde.Wardrobe.PurchaseSettled(One, ["a"], null), new SupplyDayClosed(One, -5),
            new FuelLow(new EntityId(7)), new RentShort(One, 40), new HomeEnded(One, "a", true), new HomeListedBought(One, "a", 1800),
            new ActPerkBought(One, "stamkaart"), new Gde.Football.ClubDividend(One, 25),
        ];
        foreach (var e in heard) Check.That(lines.For(e) is { Length: > 0 }, $"silent: {e}");

        lines.Me = Two;
        foreach (var e in new IEvent[] { new TradeOffered(One, 1), new PlayerFined(One, 100, new TextKey("police.fine.speeding")) })
            Check.That(lines.For(e) is null, $"told to the wrong player: {e}");
        Check.That(lines.For(new FuelEmpty(new EntityId(8))) is null, "somebody else's tank");
        Check.That(lines.For(new RentShort(One, 40)) is null && lines.For(new HomeEnded(Two, "a", false)) is null, "a home given up by choice says nothing");
    }

    [Test]
    public static void Somebody_joining_or_leaving_is_told_in_a_session_only()
    {
        var together = true;
        var lines = new FeedbackLines(k => k.Id == "feedback.player.joined" ? "{0} in" : k.Id == "feedback.player.left" ? "{0} uit" : k.Id)
        {
            Me = One, Name = _ => "Sam", InSession = () => together,
        };
        Check.Equal("Sam in", lines.For(new PlayerJoined(Two)));
        Check.Equal("Sam uit", lines.For(new PlayerLeft(Two)));
        Check.That(lines.For(new PlayerJoined(One)) is null, "told about oneself");
        together = false;
        // the others are taken out of the own world when a session ends
        Check.That(lines.For(new PlayerLeft(Two)) is null, "news after the session");
    }

    [Test]
    public static void A_line_stays_as_long_as_it_takes_to_read_and_does_not_repeat()
    {
        var notices = new Gde.Linked.Progress.Notices(null!, k => k.Id);
        notices.Say("kort");
        notices.Say("ander");
        notices.Say("kort");
        Check.Equal(2, notices.Lines.Count());
        notices.ReadingFactor = () => 3;
        notices.Say(new string('a', 300));
        notices.Advance(Gde.Linked.Progress.Notices.Seconds);
        Check.Equal(1, notices.Lines.Count());
        notices.Advance(24);
        Check.Equal(1, notices.Lines.Count());
        notices.Advance(2);
        Check.Equal(0, notices.Lines.Count());
    }

    [Test]
    public static void Reactions_reach_a_guest()
    {
        IEvent[] sent =
        [
            new FuelEmpty(new EntityId(7)), new SupplyDayClosed(Two, 12), new FuelLow(new EntityId(7)), new RentShort(Two, 40),
            new Gde.Services.EmergencyCallEnded(1, Gde.Services.ServiceKind.Fire, new WorldPos(3, 4), true),
        ];
        foreach (var e in sent) Check.Equal(e, (IEvent?)JsonCodecs.Read(e.GetType(), JsonCodecs.Write(e)), "over the network");
        var bind = new BindSupplyLinkCommand(Two, "friet", "frietfabriek", Works);
        Check.Equal<ICommand>(bind, (ICommand)JsonCodecs.Read(typeof(BindSupplyLinkCommand), JsonCodecs.Write(bind), Two)!);
    }

    [Test]
    public static void The_cash_book_keeps_each_players_money_by_kind()
    {
        var w = new World();
        w.Happen(new SharedReward([One], 500, Gde.Economy.Texts.Sale));
        w.Happen(new MoneyChanged(One, -200, new TextKey("police.fine.speeding")));
        var totals = w.Ledger.Totals(One);
        Check.Equal(500L, totals.Single(l => l.Category == "sale").In);
        Check.Equal(200L, totals.Single(l => l.Category == "fine").Out);
        Check.Equal(0, w.Ledger.Totals(Two).Count);
        Check.Equal((500L, 200L), w.Ledger.Recent(One, 0, 1));

        var loaded = new LedgerSystem();
        loaded.Load(w.Ledger.Save());
        Check.Equal((500L, 200L), loaded.Recent(One, 6, LedgerSystem.Week));
        Check.Equal((0L, 0L), loaded.Recent(One, 7, LedgerSystem.Week));
    }

    [Test]
    public static void The_savings_goal_is_the_cheapest_thing_out_of_reach()
    {
        var w = new World();
        var all = SavingsGoal.Candidates(w.Economy, One, 2, 9000).ToList();
        var goal = SavingsGoal.Pick(550, all)!.Value;
        Check.Equal(all.Where(c => c.Price > 550).Min(c => c.Price), goal.Price);
        Check.That(goal.Missing(550) > 0 && goal.Share(550) < 1, "still to save");
        Check.That(SavingsGoal.Pick(long.MaxValue, all) is null, "rich players have no goal");
        Check.That(SavingsGoal.Candidates(w.Economy, One, 1, null).All(c => c.Kind != "machine"), "machines from the second act");
    }

    [Test]
    public static void A_chain_runs_as_in_the_javascript_game()
    {
        var friet = SupplyChain.Find("friet")!;
        double[] stock = [20000, 0, 0];
        var day = SupplyChain.Step(friet, stock, [0, 0, 0], [0, 0, 0], _ => true, 0, 1);
        // a day from the back: the field sends 12000, the factory takes 9000 of it the next day and makes 65% friet
        Check.Equal(8000d, stock[0]);
        Check.Equal(12000d, stock[1]);
        SupplyChain.Step(friet, stock, [0, 0, 0], [0, 0, 0], _ => true, 0, 1);
        Check.Equal(5850d, stock[2]);
        stock[0] = 20000;
        day = SupplyChain.Step(friet, stock, [2000, 0, 0], [0, 0, 0], _ => true, 0, 1);
        Check.Equal(3500d, day.Sold);
        Check.That(day.Stuck.Any(s => s is { Link: 0, Transport: true }), "no truck over two kilometres");
        Check.Equal(SupplyChain.MarginBoth, day.Margin);
        Check.Equal(1885L, SupplyChain.Bonus(friet, day, 1));
    }

    [Test]
    public static void An_own_link_pays_the_extra_each_day_and_survives_a_save()
    {
        var w = new World();
        w.Happen(new SharedReward([One], 2_000_000, Gde.Economy.Texts.Sale));
        w.Do(new BuyBuildingCommand(One, Works));
        w.Do(new BuyParcelCommand(One, "meadow"));
        w.Do(new BuyHerdCommand(One, "meadow", "melkvee"));
        var (kg, _) = w.Supply.Source(One, "melk");
        Check.That(kg > 0, "the herd gives milk");
        w.Do(new BindSupplyLinkCommand(Two, "kaas", "kaasmakerij", Works));
        Check.Equal(0L, w.Supply.Of(Two, SupplyChain.Find("kaas")!).Buildings[1]);
        w.Do(new BindSupplyLinkCommand(One, "kaas", "kaasmakerij", Works));
        var before = w.Ledger.Totals(One).FirstOrDefault(l => l.Category == "business").In;
        for (var i = 0; i < 4 * EconomyMath.DayTicks; i++) w.Sim.Step();
        w.Step();
        var chain = w.Supply.Of(One, SupplyChain.Find("kaas")!);
        Check.That(chain.LastNet > 0, $"cheese sold with a margin, got {chain.LastNet}");
        Check.That(w.Ledger.Totals(One).First(l => l.Category == "business").In > before, "booked");

        var loaded = new SupplyChainSystem(w.Business, w.Economy);
        loaded.Load(w.Supply.Save());
        Check.Equal(w.Supply.Save().ToJsonString(), loaded.Save().ToJsonString());
    }
}

public static class NudgeTests
{
    [Test]
    public static void The_clock_warns_once_at_thirty_and_ten_seconds()
    {
        var nudges = new Gde.Linked.Feedback.Nudges();
        Check.Equal(0, nudges.TimeWarning(31));
        Check.Equal(30, nudges.TimeWarning(29.9));
        Check.Equal(0, nudges.TimeWarning(29));
        Check.Equal(10, nudges.TimeWarning(5));
        Check.Equal(0, nudges.TimeWarning(null));
        Check.Equal(0, nudges.TimeWarning(8));
    }

    [Test]
    public static void A_goal_left_lying_is_remembered_three_times_and_starts_again_with_the_next_step()
    {
        var nudges = new Gde.Linked.Feedback.Nudges();
        Check.Equal(-1, nudges.Remind("M01", false, 299));
        Check.Equal(0, nudges.Remind("M01", false, 2));
        Check.Equal(-1, nudges.Remind("M01", true, 5000));
        Check.Equal(1, nudges.Remind("M01", false, 600));
        Check.Equal(2, nudges.Remind("M01", false, 900));
        Check.Equal(-1, nudges.Remind("M01", false, 9000));
        Check.Equal(-1, nudges.Remind("M02", false, 100));
        Check.Equal(0, nudges.Remind("M02", false, 201));
    }

    [Test]
    public static void The_farm_rules_are_only_for_your_own_Tessa()
    {
        var nudges = new Gde.Linked.Feedback.Nudges { Me = new PlayerId(1) };
        var mine = new Gde.Economy.ParcelBought(new PlayerId(1), "p", 1);
        Check.Equal("tessa-perceel", nudges.FarmRule(mine, true));
        Check.That(nudges.FarmRule(mine, false) is null, "Tammo gets no farm rule");
        Check.That(nudges.FarmRule(mine with { Player = new PlayerId(2) }, true) is null, "somebody else's land");
        Check.Equal("nudges.van.menu", Gde.Linked.Feedback.Nudges.Milestone("M08")?.Id);
    }
}

public static class StingTests
{
    [Test]
    public static void Every_jingle_lasts_two_to_four_seconds_and_can_be_heard()
    {
        foreach (var key in Gde.Linked.Audio.Stings.All.Keys)
        {
            var seconds = Gde.Linked.Audio.Stings.Seconds(key);
            Check.That(seconds is >= 2 and <= 4, $"{key}: {seconds}");
            Check.That(Gde.Linked.Audio.Stings.Render(key).Max(Math.Abs) > 0.05f, $"silent: {key}");
        }
    }

    [Test]
    public static void A_lower_jingle_waits_for_a_higher_one()
    {
        var gate = new Gde.Linked.Audio.Stings.Gate();
        Check.That(gate.Take("winnaar", 0), "first");
        Check.That(!gate.Take("halte", 1), "lower while playing");
        Check.That(gate.Take("halte", 10), "after the rest");
    }
}

public static class DealTests
{
    [Test]
    public static void The_workshop_has_three_offers_a_day_with_a_quarter_off()
    {
        var looks = Gde.Economy.LookCatalog.Load(Path.Combine(RulesSource.Godot, "data-src", "vehicles"));
        var deals = looks.Deals(3);
        Check.Equal(3, deals.Count);
        Check.That(deals.SequenceEqual(looks.Deals(3)), "the same for everyone");
        var (field, value) = deals[0];
        Check.Equal((long)Math.Round(looks.PriceOf(field, value) * 0.75, MidpointRounding.AwayFromZero), looks.DealPrice(field, value, 3));
        Check.Equal((long)looks.PriceOf(field, value), looks.DealPrice(field, value, 0));
    }
}

public static class BridgeTests
{
    [Test]
    public static void A_scene_between_missions_waits_for_a_quiet_moment_and_every_one_exists()
    {
        var bridges = new Gde.Linked.Feedback.Bridges();
        bridges.Completed("M01");
        Check.That(bridges.Take(true, 10) is null, "busy");
        Check.That(bridges.Take(false, 1) is null, "not calm yet");
        Check.Equal("O1", bridges.Take(false, 2));
        Check.That(bridges.Take(false, 10) is null, "once");
        var story = Gde.Story.StoryContent.Load(Path.Combine(RulesSource.Godot, "data-src", "story"));
        foreach (var step in story.Steps)
            if (Gde.Linked.Feedback.Bridges.After(step.Id) is { } scene)
                Check.That(story.Scene(scene) is { Lines.Length: > 0 }, $"missing {scene}");
    }
}
