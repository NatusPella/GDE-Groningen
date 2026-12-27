using System.Text.Json.Nodes;
using Gde.Core;
using Gde.Economy;
using Gde.Linked;
using Gde.Saving;
using Gde.Ui;
using Gde.Wardrobe;

namespace Gde.Tests;

/// <summary>An old game brought in through the menu, played in the whole game.</summary>
public static class SavingTakeoverTests
{
    private static readonly PlayerId One = new(1);

    internal static GameSession Open(string saves)
    {
        var data = Path.GetFullPath(Path.Combine(AppContext.BaseDirectory, "../../../../../data-src"));
        return new GameSession(Check.World(), data, saves);
    }

    private static (SaveMenu Menu, GameSession Session) Start(SaveStore store, string saves)
    {
        var session = Open(saves);
        session.Simulation.Join(One, "een").Position = new WorldPos(100, 100);
        return (new SaveMenu(store, session.Simulation, One, "een"), session);
    }

    private static string OldGame(GameSession session, out string area, out string parcel)
    {
        area = session.PlaceCatalog.HouseAreas().First().Item1;
        parcel = session.PlaceCatalog.Parcels[0].Id;
        var file = JsonNode.Parse(SavingSupport.Export())!.AsObject();
        var save = file["save"]!;
        save["ammo"] = new JsonObject { ["fists"] = "inf", ["pistol"] = 12 };
        save["eten"] = new JsonObject { ["eierbal"] = 2 };
        save["shops"]!["kleding"] = new JsonObject { ["tammo"] = new JsonObject { ["o"] = new JsonArray("platpet.bruin") }, ["story"] = null, ["bought"] = 4 };
        save["meubels"] = new JsonObject { ["owned"] = new JsonArray("bank"), ["plekken"] = new JsonObject { ["bank"] = "s2" } };
        file["scope"]!["bezit"] = new JsonObject
        {
            ["v"] = 1, ["debt"] = 100, ["parcels"] = new JsonObject { [parcel] = new JsonObject { ["k"] = "a", ["ha"] = 2.5, ["p"] = 9000, ["m"] = "leased" } },
            // the ids 5 and 205
            ["buildings"] = Convert.ToBase64String([5, 0xC8, 1]), ["bstate"] = new JsonObject { ["5"] = new JsonObject { ["p"] = 70000, ["q"] = 80 } },
        }.ToJsonString();
        file["scope"]!["gebieden"] = new JsonObject { ["huizen"] = new JsonArray("h:" + area) }.ToJsonString();
        return file.ToJsonString();
    }

    private static void Verify(GameSession session, string area, string parcel)
    {
        var economy = session.Economy;
        Check.Equal(4321L, economy.Wallet.Balance(One), "money");
        Check.That(session.Story.IsDone(One, "M00") && session.Story.IsDone(One, "M01"), "story");
        Check.That(economy.Garage.Find(One, "trekker") is { Parked: not null, Health: 60 }, "tractor");
        Check.That(session.Vehicles.Vehicles.Count(v => v.Spec.Id == "trekker" && Math.Abs(v.X - 10) < 1) == 1, "no tractor in the world");
        Check.Equal(12, economy.Shop.Ammo(One, "pistol"), "ammo");
        Check.Equal(2, economy.Shop.Food(One, "eierbal"), "food");
        Check.Equal("s2", economy.Home.SpotOf(One, "bank"), "furniture");
        Check.That(economy.Property.OwnsHouse(One, area), "house");
        Check.That(economy.Property.OwnsParcel(One, parcel), "parcel");
        Check.Equal(100L, session.Business.Loans.Debt(One), "debt");
        Check.Equal(4, session.Clock.Day, "calendar");
    }

    [Test]
    public static void ImportThroughTheMenuArrivesEverywhere()
    {
        using var folder = new SavingFolder();
        var store = new SaveStore(folder.Path);
        var (menu, session) = Start(store, folder.Path);
        var text = OldGame(session, out var area, out var parcel);
        Check.That(menu.Import(text).Ok, "import");

        var (second, game) = Start(store, folder.Path);
        Check.That(second.Load(store.Latest()!.Value).Ok, "load");
        game.Step();
        game.Step();
        Verify(game, area, parcel);
        var clothes = game.Simulation.Save()["systems"]!["wardrobe"]!.ToJsonString();
        Check.That(clothes.Contains("platpet.bruin"), "clothes: " + clothes);

        // only once: what is earned and spent afterwards stays
        game.Simulation.Publish(new SharedReward([One], 100, new TextKey("x"), null, 0));
        game.Step();
        game.Step();
        var money = game.Economy.Wallet.Balance(One);
        second.Save(5, "later");
        var stored = store.Load(5).Document!.State["systems"]!["imported"]!["players"]!["1"]!.GetValue<string>();
        Check.Equal(text, stored, "the export is not kept as it was");
        var (third, again) = Start(store, folder.Path);
        Check.That(third.Load(5).Ok, "load again");
        again.Step();
        again.Step();
        Check.Equal(money, again.Economy.Wallet.Balance(One), "taken over twice");
    }

    // a slot written before the takeover existed holds the export and no flag
    [Test]
    public static void AnEarlierImportedSlotIsStillTakenOver()
    {
        using var folder = new SavingFolder();
        var store = new SaveStore(folder.Path);
        var (_, session) = Start(store, folder.Path);
        var text = OldGame(session, out var area, out var parcel);
        var result = store.ImportAsNewSlot(text, "een");
        var state = store.Load(result.Slot).Document!.State;
        state.Remove("local");
        state["systems"]!["imported"]!.AsObject().Remove("taken");
        store.Write(result.Slot, state, "oud");

        var (menu, game) = Start(store, folder.Path);
        Check.That(menu.Load(result.Slot).Ok, "load");
        game.Step();
        game.Step();
        Verify(game, area, parcel);
    }
}
