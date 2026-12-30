using Gde.Core;
using Gde.Economy;
using Gde.Incidents;
using Gde.Progress;

namespace Gde.Tests;

public static class PropertyCareTests
{
    private static readonly PlayerId One = new(1), Two = new(2);

    private sealed class World
    {
        public readonly Simulation Sim = new(seed: 3);
        public readonly EconomyModule Economy;
        public readonly List<IEvent> Events = [];

        public World()
        {
            Economy = EconomyModule.AddTo(Sim, EconomyCatalog.Load(Path.Combine(RulesSource.Godot, "data-src", "economy")));
            Economy.Property.AddParcel(new ParcelDef("akker-1", "a", 4, "weg", "hogeland"));
            Sim.Join(One, "one");
            Sim.Join(Two, "two");
            Sim.Publish(new SharedReward([One, Two], 100_000, Gde.Economy.Texts.Sale));
            Step();
        }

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

        public long Money(PlayerId p) => Economy.Wallet.Balance(p);
    }

    [Test]
    public static void InsuranceAndTreatmentArePerPlayerAndSaved()
    {
        var w = new World();
        w.Do(new BuyParcelCommand(One, "akker-1"));
        w.Do(new CareForLandCommand(One, CareKind.Insure));
        var before = w.Money(One);
        w.Do(new CareForLandCommand(One, CareKind.Ants));
        Check.Equal(before - 4 * LandEvents.AntCostPerHa, w.Money(One));
        Check.That(w.Economy.Care.Insured(One, "akker-1") && w.Economy.Care.Treated(One, "akker-1", false), "not cared for");
        w.Do(new CareForLandCommand(Two, CareKind.Insure, "akker-1"));
        Check.That(w.Events.OfType<Refused>().Any(r => r.Player == Two) && !w.Economy.Care.Insured(Two, "akker-1"), "cared for another's land");
        var saved = w.Sim.Save();
        var other = new World();
        other.Sim.Load(saved);
        Check.That(other.Economy.Care.Insured(One, "akker-1"), "insurance lost");
    }

    [Test]
    public static void EventsAndPricesStayInBounds()
    {
        var hit = 0;
        for (var day = 1; day < 400; day++)
        {
            var loss = LandEvents.Loss("hogeland", "a", day);
            Check.That(loss is >= 0 and <= LandEvents.MaxLoss && loss >= LandEvents.Loss("hogeland", "a", day, true, true, true), "loss");
            if (loss > 0) hit++;
            var price = LandEvents.DayPrice("graan", 0.18, day);
            Check.That(price is >= 0.14 and <= 0.22, $"price {price}");
        }
        Check.That(hit is > 0 and < 300, $"days with damage {hit}");
        Check.Equal(0.18, LandEvents.DayPrice("graan", 0.18, 0));
    }

    [Test]
    public static void AGuestSeesTheInvitationToAPartnership()
    {
        var w = new World();
        w.Do(new FoundPartnershipCommand(One));
        w.Do(new InvitePartnerCommand(One, Two));
        var shown = new World();
        shown.Economy.Partnership.Load(w.Economy.Partnership.Save());
        Check.Equal<PlayerId?>(One, shown.Economy.Partnership.InvitedBy(Two));
    }

    [Test]
    public static void PartnersShareLandMachinesAndTakings()
    {
        var w = new World();
        var farm = w.Economy.Farm;
        var group = w.Economy.Partnership;
        w.Do(new BuyParcelCommand(One, "akker-1"));
        w.Do(new BuyMachineCommand(One, "ploeg"));
        w.Do(new StartFarmTaskCommand(Two, "akker-1", FarmTask.Plough));
        Check.That(w.Events.OfType<Refused>().Any(), "a stranger ploughed");
        w.Do(new FoundPartnershipCommand(One));
        w.Do(new InvitePartnerCommand(One, Two));
        w.Do(new AnswerPartnershipCommand(Two, true));
        Check.Equal(2, group.Members(Two).Count);
        Check.That(farm.OwnsMachine(Two, "ploeg"), "machine not shared");
        var before = w.Money(Two);
        w.Do(new StartFarmTaskCommand(Two, "akker-1", FarmTask.Plough));
        Check.Equal(before, w.Money(Two));   // no hire for a partner's plough
        Check.Equal("akker-1", farm.PendingField(Two));
        w.Sim.Publish(new FarmWorkDone(Two, "akker-1", 1));
        w.Step();
        Check.Equal(FieldPhase.Ploughed, farm.Phase(One, "akker-1", w.Sim.TickCount));

        w.Do(new PartnershipFundCommand(One, 500));
        w.Do(new PartnershipFundCommand(Two, -500));
        Check.Equal(500L, group.Share(One));   // nobody takes another's share
        before = w.Money(One);
        w.Do(new LeavePartnershipCommand(One));
        Check.Equal(before + 500, w.Money(One));
        Check.Equal(1, group.Members(Two).Count);
        var other = new World();
        other.Sim.Load(w.Sim.Save());
        Check.Equal(1, other.Economy.Partnership.Members(Two).Count);
    }

    [Test]
    public static void SightsFollowTheClockForEveryone()
    {
        Check.Equal(Ambience.Ship(1, 1234), Ambience.Ship(1, 1234));
        Check.Equal(2, Ambience.Groups(5, 20));
        Check.Equal(0, Ambience.Groups(1, 20));
        Check.That(Ambience.Helicopter(0) is { Height: > 40 } && Ambience.Helicopter(50) is { Height: 22 } && Ambience.Helicopter(300) is null, "helicopter");
        var nights = Enumerable.Range(2, 100).Count(d => Enumerable.Range(0, 70).Any(i => Ambience.Abduction(d, i * 0.1) is not null));
        Check.That(nights is > 20 and < 80, $"nights {nights}");
        Check.That(IncidentSystem.Line(10, 20) is >= 0 and < IncidentSystem.BenchLines, "bench");
    }

    [Test]
    public static void RecapKeepsTheGoalWithinTheWords()
    {
        var long_ = string.Join(' ', Enumerable.Repeat("woord", 60));
        var card = RecapCard.Build("Het draait om alles.", "Een titel", "Vaar naar Delfzijl. " + long_ + ".")!;
        Check.Equal("Vaar naar Delfzijl.", card.Now);
        Check.That(RecapCard.Build(null, "x", " ") is null, "a card without a goal");
    }
}
