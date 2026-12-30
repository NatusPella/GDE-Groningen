using Gde.Core;
using Gde.Economy;
using Gde.Net;

namespace Gde.Tests;

/// <summary>Shipping each other's cargo, in the whole game with a guest.</summary>
public static class FreightChainTests
{
    [Test]
    public static void TheHostShipsOverWaterWithTheGuestAsCarrier()
    {
        var table = new GuestActionTests.Table();
        var (host, guest) = (new PlayerId(1), table.Guest);
        var game = table.Game;
        var (chains, wallet, shop) = (game.FreightChains, game.Economy.Wallet, game.Economy.Shop);
        var food = game.Economy.Catalog.Items.Values.First(i => i.Kind == "food").Id;
        var good = TradeSystem.FoodPrefix + food;
        shop.AddFood(host, food, 2);
        var (hosts, guests) = (wallet.Balance(host), wallet.Balance(guest));
        game.Simulation.Enqueue(new OfferFreightCommand(host, guest, guest, good, 2, true));
        table.Run(0.5);
        Check.Equal(1, table.Mine.FreightChains.Chains.Count, "the guest sees the question");
        table.Client.Submit(new TakeFreightCommand(guest, chains.Chains[0].Id));
        table.Run(0.5);
        Check.Equal(ChainPhase.Loaded, chains.Chains[0].Phase);
        Check.Equal(0, shop.Food(host, food), "in the hold");
        Check.Equal(hosts + 12, wallet.Balance(host));

        var boat = game.Vehicles.Spawn("kajuitboot", chains.LoadQuay.X, chains.LoadQuay.Y);
        table.Walk(boat.Position);
        table.Client.Submit(new Gde.Vehicles.EnterVehicle(guest, boat.Id));
        table.Run(1);
        Check.That(chains.Chains[0].Aboard, "alongside the loading quay");
        game.Vehicles.Find(boat.Id)!.X = chains.FarQuay.X;
        game.Vehicles.Find(boat.Id)!.Y = chains.FarQuay.Y;
        table.Run(0.5);
        Check.Equal(ChainPhase.Sent, chains.Chains[0].Phase);
        table.Client.Submit(new ReceiveFreightCommand(guest, chains.Chains[0].Id));
        table.Run(0.5);
        Check.Equal(0, chains.Chains.Count);
        Check.Equal(2, shop.Food(guest, food));
        Check.Equal(guests - 12 + FreightChainSystem.FeeFor(12), wallet.Balance(guest));
    }

    [Test]
    public static void ALoadStaysInTheHoldWhenTheReceiverIsGoneAndSurvivesASave()
    {
        var table = new GuestActionTests.Table();
        var (host, guest) = (new PlayerId(1), table.Guest);
        var game = table.Game;
        var food = game.Economy.Catalog.Items.Values.First(i => i.Kind == "food").Id;
        game.Economy.Shop.AddFood(guest, food, 1);
        game.Simulation.Enqueue(new OfferFreightCommand(host, guest, guest, TradeSystem.FoodPrefix + food, 1, false));
        table.Run(0.3);
        Check.Equal(0, game.FreightChains.Chains.Count, "no truck run to yourself");
        var third = new PlayerId(3);
        game.Simulation.Join(third, "drie");
        table.Client.Submit(new OfferFreightCommand(guest, host, third, TradeSystem.FoodPrefix + food, 1, false));
        table.Run(0.3);
        game.Simulation.Enqueue(new TakeFreightCommand(host, game.FreightChains.Chains[0].Id));
        table.Run(0.3);
        game.Simulation.Leave(third);
        table.Run(0.3);
        Check.Equal(ChainPhase.Stranded, game.FreightChains.Chains[0].Phase);
        var copy = System.Text.Json.Nodes.JsonNode.Parse(game.FreightChains.Save()!.ToJsonString())!;
        game.FreightChains.Load(copy);
        game.Simulation.Enqueue(new RerouteFreightCommand(host, game.FreightChains.Chains[0].Id, guest));
        table.Run(0.3);
        table.Client.Submit(new ReceiveFreightCommand(guest, game.FreightChains.Chains[0].Id));
        table.Run(0.3);
        Check.Equal(1, game.FreightChains.Chains.Count, "over land the carrier has to drive there");

        var at = game.Simulation.Players.First(p => p.Id == guest).Position;
        var van = game.Vehicles.Spawn("klusbus", at.X + 5, at.Y);
        game.Simulation.Players.First(p => p.Id == host).Position = van.Position;
        game.Simulation.Enqueue(new Gde.Vehicles.EnterVehicle(host, van.Id));
        table.Run(0.5);
        table.Client.Submit(new ReceiveFreightCommand(guest, game.FreightChains.Chains[0].Id));
        table.Run(0.3);
        Check.Equal(1, game.Economy.Shop.Food(guest, food), "back with the shipper");
    }

    [Test]
    public static void NoMapJumpDuringWork()
    {
        var table = new GuestActionTests.Table();
        var host = new PlayerId(1);
        var game = table.Game;
        Check.That(game.Map.JumpBlock!(host) is null, "free");
        // a new game keeps the taxi closed until the story opens it
        game.Gate.OpenEverything(host);
        game.Simulation.Enqueue(new StartJobCommand(host, "taxi"));
        table.Run(0.3);
        Check.Equal("map.travel.jump_busy", game.Map.JumpBlock!(host)?.Id);
    }
}
