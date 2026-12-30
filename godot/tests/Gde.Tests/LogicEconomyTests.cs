using System.Text.Json.Nodes;
using Gde.Activities;
using Gde.Business;
using Gde.Core;
using Gde.Economy;
using Gde.Environment;
using Gde.Vehicles;

namespace Gde.Tests;

/// <summary>Holes a player could use to make money or lose progress: sleeping, undo, paid challenges, hired tractor.</summary>
public static class LogicEconomyTests
{
    private static readonly PlayerId One = new(1), Two = new(2);

    private sealed class World
    {
        public readonly Simulation Sim = new(seed: 3);
        public readonly ClockSystem Clock = new();
        public readonly EconomyModule Economy;
        public readonly BusinessModule Business;
        public readonly List<IEvent> Events = [];

        public World()
        {
            var data = Path.Combine(ActivityBed.Root(), "data-src");
            Sim.Add(Clock);
            Economy = EconomyModule.AddTo(Sim, EconomyCatalog.Load(Path.Combine(data, "economy")));
            Business = BusinessModule.AddTo(Sim, BusinessCatalog.Load(Path.Combine(data, "business")), Economy.Wallet, new EconomyLand(Economy.Property));
            Economy.Garage.NetPrice = Business.Reputation.DiscountedPrice;
            Sim.Join(One, "een");
            Step();
        }

        public long Money => Economy.Wallet.Balance(One);

        public void Step(int ticks = 2)
        {
            Events.Clear();
            for (var i = 0; i < ticks; i++)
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
    }

    [Test]
    public static void SleepingPaysNothingAndResetsNoDailyLimit()
    {
        var w = new World();
        w.Economy.Property.AddParcel(new ParcelDef("p1", "a", 2, "weg", "overig", 0.5));
        w.Happen(new SharedReward([One], 10000, Gde.Economy.Texts.Sale));
        w.Do(new BuyParcelCommand(One, "p1"));
        w.Do(new LeaseParcelCommand(One, "p1", true));
        for (var i = 0; i < 4; i++) w.Happen(new StolenVehiclePawned(One, "sport"));
        var before = w.Money;
        for (var i = 0; i < 5; i++) w.Do(new ProposeTimeSkipCommand(One, SkipKind.Sleep, 7));
        Check.That(w.Clock.Nights >= 4, "the nights did pass");
        Check.Equal(before, w.Money, "a night slept through pays nothing");
        w.Happen(new StolenVehiclePawned(One, "sport"));
        Check.Equal(before, w.Money, "the pawn shop is still closed for today");
        w.Step((int)EconomyMath.DayTicks);
        var lease = w.Money - before;
        Check.That(lease > 0, "a day of play pays the lease");
        w.Happen(new StolenVehiclePawned(One, "sport"));
        Check.That(w.Money > before + lease, "a new day of play at the pawn shop");
    }

    [Test]
    public static void UndoingAnUpgradeGivesNoFreeMoney()
    {
        var w = new World();
        w.Happen(new SharedReward([One], 50000, Gde.Economy.Texts.Sale));
        for (var i = 0; i < 12; i++) w.Happen(new ReputationDeed(One, 5));
        w.Do(new BuyCommand(One, "auto", "mug"));
        var before = w.Money;
        for (var i = 0; i < 3; i++)
        {
            w.Do(new UpgradeVehicleCommand(One, "mug", "turbo"));
            Check.That(w.Money < before, "paid");
            w.Do(new UndoWorkCommand(One));
            Check.Equal(before, w.Money, "back to where it was");
        }
    }

    [Test]
    public static void NobodySleepsWhileThePoliceAreLooking()
    {
        var w = new World();
        var watched = true;
        w.Sim.Join(Two, "twee");
        w.Clock.Watched = p => watched && p == Two;
        w.Do(new ProposeTimeSkipCommand(One, SkipKind.Sleep, 7));
        Check.Equal("env.skip.refused_police", w.Events.OfType<TimeSkipRefused>().Single().Reason.Id);
        Check.Equal(0, w.Clock.OpenProposal);
        watched = false;
        w.Do(new ProposeTimeSkipCommand(One, SkipKind.Sleep, 7));
        watched = true;
        w.Do(new AnswerTimeSkipCommand(Two, w.Clock.OpenProposal, true));
        Check.That(!w.Events.OfType<TimeSkipped>().Any(), "slept while being watched");
    }

    [Test]
    public static void WithTwoPlayersBothSayYesToSleep()
    {
        var w = new World();
        w.Sim.Join(Two, "twee");
        w.Do(new ProposeTimeSkipCommand(One, SkipKind.Sleep, 7));
        w.Step((int)((ClockSystem.VoteSeconds + 1) / Simulation.TickSeconds));
        Check.Equal(0, w.Clock.Nights, "silence is no");
        w.Do(new ProposeTimeSkipCommand(One, SkipKind.Sleep, 7));
        w.Do(new AnswerTimeSkipCommand(Two, w.Clock.OpenProposal, true));
        Check.Equal(1, w.Clock.Nights);
    }

    [Test]
    public static void AResidentsReportIsOneStar()
    {
        var w = new World();
        var police = new Gde.Police.PoliceSystem(w.Economy.Wallet);
        w.Sim.Add(police);
        w.Happen(new Gde.Police.PoliceOffence(One, Gde.Police.Offence.ResidentReport, new WorldPos(0, 0)));
        Check.Equal(1, police.Status(One).Stars);
    }

    [Test]
    public static void AChallengePaysOnceWhateverTheDifficulty()
    {
        var data = () => ActivityBed.Data(json => json.Replace("\"Rules\": \"lesson\"", "\"Rules\": \"outcome\""));
        var bed = new ActivityBed(data: data());
        void Win(ActivityBed on, Difficulty level)
        {
            on.GoTo(One, "vliegschool");
            on.Send(new StartActivity(One, "vliegschool", level, 4));
            on.Outcome(One, "vliegschool", 1, medal: 2);
        }

        Win(bed, Difficulty.Normal);
        var once = bed.Money.Balance(One);
        Check.That(once > 0, "not paid at all");
        Win(bed, Difficulty.Hard);
        Win(bed, Difficulty.Relaxed);
        Check.Equal(once, bed.Money.Balance(One), "paid again for another difficulty");

        // an older save did not note what it paid
        var save = JsonNode.Parse(bed.Sim.Save().ToJsonString())!.AsObject();
        var section = save["systems"]!.AsObject().Select(s => s.Value).OfType<JsonObject>().Single(s => s.ContainsKey("paid"));
        section["paid"] = new JsonArray();
        var old = new ActivityBed(data: data());
        old.Sim.Load(save);
        old.Sim.Join(One, "p1");
        Win(old, Difficulty.Hard);
        Check.Equal(0L, old.Money.Balance(One), "an old record pays again");
    }

    [Test]
    public static void PickedUpRoundsDoNotMakeAGunWorthMoreThanItCosts()
    {
        var catalog = EconomyCatalog.Load(Path.Combine(ActivityBed.Root(), "data-src", "economy"));
        foreach (var w in catalog.Items.Values.Where(i => i.Kind == "weapon" && !i.Melee))
            Check.That(EconomyMath.GunResale(w, w.Cap) < w.Price, $"{w.Id} sells for more than it costs");
    }
}
