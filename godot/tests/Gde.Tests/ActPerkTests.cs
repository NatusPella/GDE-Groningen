using Gde.Core;
using Gde.Economy;
using Gde.Story;
using Gde.Linked;

namespace Gde.Tests;

/// <summary>The unlocks of Bezit per act (#1597): their balance against what a player earns, and that each one works per player.</summary>
public static class ActPerkTests
{
    private static readonly PlayerId One = new(1), Two = new(2);
    // the vehicle each act saves for (SavingsGoal)
    private static readonly string[] Vehicles = ["fatbike", "koopman", "klusbus", "wervelwind", "stormvogel", "landloper"];
    private const double Fare = 6, JobRound = 60, Repair = 60;

    private static string Data(params string[] parts) => Path.Combine([Root(), "data-src", .. parts]);

    private static string Root()
    {
        var at = new DirectoryInfo(AppContext.BaseDirectory);
        while (at is not null && !Directory.Exists(Path.Combine(at.FullName, "data-src"))) at = at.Parent;
        return at?.FullName ?? throw new InvalidOperationException("data-src not found");
    }

    private static EconomyCatalog Catalog() => EconomyCatalog.Load(Data("economy"));

    private static (Simulation Sim, EconomyModule Economy, ActPerkSystem Perks) Make(int act = 6)
    {
        var sim = new Simulation(1);
        var economy = EconomyModule.AddTo(sim, Catalog());
        var perks = new ActPerkSystem(economy.Wallet) { Act = _ => act, GrantSafehouse = _ => true };
        sim.Add(perks);
        sim.Join(One, "een");
        sim.Join(Two, "twee");
        return (sim, economy, perks);
    }

    private static void Buy(Simulation sim, PlayerId player, string perk)
    {
        sim.Enqueue(new BuyActPerkCommand(player, perk));
        sim.Step();
    }

    [Test]
    public static void Every_act_has_one_unlock_priced_under_what_that_act_saves_for()
    {
        var catalog = Catalog();
        var story = StoryContent.Load(Data("story"));
        Check.Equal("1 2 3 4 5 6", string.Join(' ', ActPerkSystem.All.Select(p => p.Act)));
        long earned = 0;
        foreach (var perk in ActPerkSystem.All)
        {
            earned += story.Steps.Where(s => s.Act == perk.Act && !s.Optional && !s.Side).Sum(s => s.Reward);
            Check.That(perk.Price < catalog.Vehicles[Vehicles[perk.Act - 1]].Price, $"{perk.Id} is dearer than the vehicle of its act");
            Check.That(perk.Price <= earned / 2, $"{perk.Id} asks more than half of the story money so far ({earned})");
            Check.That(perk.Price >= 100, $"{perk.Id} is given away");
        }
        var cheapestHouse = catalog.Rules.Houses.Prices.Values.Min();
        var key = ActPerkSystem.Find("reservesleutel")!.Price;
        Check.That(key >= cheapestHouse * 0.4 && key < cheapestHouse, "the spare key is a discount on a house, not a gift or a rip-off");
    }

    [Test]
    public static void Every_unlock_pays_itself_back_within_a_summer()
    {
        long Price(string id) => ActPerkSystem.Find(id)!.Price;
        var uses = new (string Id, double Saving, int Most)[]
        {
            ("stamkaart", Repair * (1 - ActPerkSystem.RepairFactorWith), 12),
            ("reiskaart", Fare * (1 - ActPerkSystem.FareFactorWith), 60),
            ("notaris", 1000 * (1 - ActPerkSystem.LandFactorWith), 10),
            ("referentie", JobRound * (ActPerkSystem.JobFactorWith - 1), 80),
            // on top of the travel card
            ("jaarkaart", Fare * ActPerkSystem.FareFactorWith, 140),
        };
        foreach (var (id, saving, most) in uses)
            Check.That(Price(id) / saving <= most, $"{id} takes {Price(id) / saving:0} uses to pay back");
    }

    [Test]
    public static void An_unlock_is_bought_once_from_its_act_and_by_one_player_only()
    {
        var (sim, economy, perks) = Make(act: 1);
        economy.Wallet.Import(One, 5000);
        Buy(sim, One, "reiskaart");
        Check.That(!perks.Has(One, "reiskaart"), "bought before its act");
        Buy(sim, One, "stamkaart");
        Buy(sim, One, "stamkaart");
        Check.Equal(5000L - 120, economy.Wallet.Balance(One), "paid once");
        Check.Equal(0.75, perks.RepairFactor(One));
        Check.Equal(1.0, perks.RepairFactor(Two), "it works for its owner only");
        perks.Act = _ => 6;
        Buy(sim, One, "reiskaart");
        Check.Equal(3L, perks.Fare(One, 6));
        Check.Equal(6L, perks.Fare(Two, 6));
        Buy(sim, One, "jaarkaart");
        Check.Equal(0L, perks.Fare(One, 6));
        Check.Equal(1, perks.ForSale(Two).Count(p => p.Id == "jaarkaart"));
    }

    [Test]
    public static void Without_money_or_a_house_to_give_nothing_is_paid()
    {
        var (sim, economy, perks) = Make();
        var start = economy.Wallet.Balance(One);
        Buy(sim, One, "reservesleutel");
        Check.That(!perks.Has(One, "reservesleutel") && economy.Wallet.Balance(One) == start, "not enough money");
        economy.Wallet.Import(One, 5000);
        perks.GrantSafehouse = _ => false;
        Buy(sim, One, "reservesleutel");
        Check.That(!perks.Has(One, "reservesleutel") && economy.Wallet.Balance(One) == 5000, "paid for no house");
    }

    [Test]
    public static void Unlocks_are_saved_and_reach_a_guest()
    {
        var (sim, economy, perks) = Make();
        Buy(sim, One, "stamkaart");
        var loaded = new ActPerkSystem(economy.Wallet);
        loaded.Load(perks.Save());
        Check.That(loaded.Has(One, "stamkaart") && !loaded.Has(Two, "stamkaart"), "save");
        var guest = new ActPerkSystem(economy.Wallet);
        guest.Mirror(One, perks.Mask(One));
        Check.That(guest.Has(One, "stamkaart") && !guest.Has(One, "jaarkaart"), "mirror");
    }

    [Test]
    public static void The_game_lays_the_unlocks_over_its_prices_and_the_key_opens_a_house()
    {
        var game = new GameSession(Check.World(), Data(), Path.GetTempPath());
        int Houses(PlayerId who) => game.PlaceCatalog.HouseAreas().Count(a => game.Economy.Property.OwnsHouse(who, a.Area));
        var player = new PlayerId(1);
        game.Simulation.Join(player, "een");
        game.Economy.Wallet.Import(player, 50000);
        game.Perks.Act = _ => 6;
        var before = Houses(player);
        var pay = game.Economy.Jobs.Bonus(player);
        var repair = game.Economy.Garage.RepairScale!(player);
        foreach (var perk in ActPerkSystem.All) game.Simulation.Enqueue(new BuyActPerkCommand(player, perk.Id));
        game.Simulation.Step();
        Check.Equal(before + 1, Houses(player), "the key");
        Check.Equal(pay * 1.15, game.Economy.Jobs.Bonus(player), "jobs");
        Check.Equal(repair * 0.75, game.Economy.Garage.RepairScale!(player), "repair");
        Check.Equal(0L, game.Map.Fare!(player, 8), "travel");
    }
}
