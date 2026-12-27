using Gde.Core;
using Gde.Economy;
using Gde.Saving;
using Gde.Ui;

namespace Gde.Tests;

/// <summary>Title screen and saved games (group E).</summary>
public static class UiETests
{
    private static readonly PlayerId Me = new(1);

    private static (Simulation, EconomyModule) Game()
    {
        var simulation = new Simulation();
        var economy = EconomyModule.AddTo(simulation, EconomyCatalog.Load(Path.Combine(RulesSource.Godot, "data-src", "economy")));
        simulation.Join(Me, "speler");
        return (simulation, economy);
    }

    private static string Scratch() => Directory.CreateTempSubdirectory("gde-ui-e-").FullName;

    [Test]
    public static void NewGameAfterAnotherBeginsAtTheStart()
    {
        var (simulation, economy) = Game();
        var start = new FreshStart(simulation);
        var money = economy.Wallet.Balance(Me);
        economy.Wallet.Import(Me, money + 5000);
        simulation.Step();
        Check.Equal(money + 5000, economy.Wallet.Balance(Me));

        start.Apply(Me, "speler");
        Check.Equal(money, economy.Wallet.Balance(Me));
        Check.Equal(0L, simulation.TickCount);
        Check.That(simulation.Find(Me) is { Connected: true }, "the player is back");
    }

    [Test]
    public static void CardsTellTimeMoneyAndSurviveACopy()
    {
        var folder = Scratch();
        try
        {
            var (simulation, economy) = Game();
            var menu = new SaveMenu(new SaveStore(folder), simulation, Me, "speler");
            economy.Wallet.Import(Me, 577);
            for (var i = 0; i < 30 * 90; i++) simulation.Step();
            Check.That(menu.Save(null, "Eerste").Ok, "saved");
            var row = menu.Rows()[0];
            Check.Equal(economy.Wallet.Balance(Me), row.Money!.Value);
            Check.That(Math.Abs(row.PlaySeconds - 90) < 0.1, $"played {row.PlaySeconds}");
            File.WriteAllText(menu.PictureOf(row.Slot), "picture");
            Check.That(menu.Copy(row.Slot, "Eerste (kopie)").Ok, "copied");
            Check.Equal(2, menu.Rows().Count);
            Check.That(menu.Rows().All(r => File.Exists(menu.PictureOf(r.Slot))), "both have the picture");
            menu.Delete(row.Slot);
            Check.That(!File.Exists(menu.PictureOf(row.Slot)), "the picture goes with the slot");
        }
        finally { Directory.Delete(folder, true); }
    }

    [Test]
    public static void SaveNowWritesItsOwnSlotAgain()
    {
        var folder = Scratch();
        try
        {
            var (simulation, _) = Game();
            var identity = new GameIdentity();
            simulation.Add(identity);
            var menu = new SaveMenu(new SaveStore(folder), simulation, Me, "speler", identity);
            menu.Quick("Spel");
            menu.Quick("Spel");
            Check.Equal(1, menu.Rows().Count);
            menu.Forget();
            menu.Quick("Spel");
            Check.Equal(2, menu.Rows().Count);
        }
        finally { Directory.Delete(folder, true); }
    }
}
