using Gde.Core;
using Gde.Linked.Multiplayer;

namespace Gde.Tests;

public static class SocialTests
{
    private static readonly PlayerId Host = new(1);

    [Test]
    public static void SentencesAndPingsReachTheOtherAndAreLimited()
    {
        var table = new GuestActionTests.Table();
        for (var i = 0; i < 10; i++) table.Client.Submit(new SayCommand(table.Guest, 0));
        table.Client.Submit(new SayCommand(table.Guest, 99));
        table.Run(1);
        Check.Equal(1, table.Count<PhraseSaid>(e => e.Player == table.Guest), "one sentence at a time, and none that is not on the list");
        table.Run(2);
        table.Client.Submit(new PingCommand(table.Guest, PingKind.Help, new WorldPos(5, 6)));
        table.Run(0.5);
        Check.Equal(1, table.Count<Pinged>(e => e.Kind == PingKind.Help && e.Where.X == 5), "ping");
        table.Run(2);
        table.Client.Submit(new PingCommand(table.Guest, PingKind.Goal, new WorldPos(7, 8)));
        table.Run(0.5);
        Check.Equal(1, table.Count<Pinged>(e => e.Kind == PingKind.Goal && e.Where.X == 7), "a shared goal of a guest");
    }

    [Test]
    public static void MoneyGoesFromTheGiverAndNeverOutOfNothing()
    {
        var table = new GuestActionTests.Table();
        var wallet = table.Game.Economy.Wallet;
        var (guest, host) = (wallet.Balance(table.Guest), wallet.Balance(Host));
        table.Client.Submit(new GiveMoneyCommand(table.Guest, Host, 50));
        table.Client.Submit(new GiveMoneyCommand(table.Guest, Host, -50));
        table.Client.Submit(new GiveMoneyCommand(table.Guest, Host, guest + 1));
        table.Client.Submit(new GiveMoneyCommand(table.Guest, table.Guest, 10));
        table.Run(1);
        Check.Equal(guest - 50, wallet.Balance(table.Guest), "giver");
        Check.Equal(host + 50, wallet.Balance(Host), "receiver");
    }

    [Test]
    public static void SentencesAreOptInAndMutingFollowsTheName()
    {
        var inbox = new SocialInbox();
        var two = new PlayerId(2);
        Check.That(!inbox.Hears(two, "Noa"), "heard without switching on");
        inbox.Phrases = true;
        inbox.Mute(two, "Noa", true);
        Check.That(!inbox.Hears(new PlayerId(3), "noa") && inbox.Sees(two, "Noa"), "muted by name, pings stay");
        inbox.Block(two, "Noa", true);
        Check.That(!inbox.Sees(two, "Noa"), "blocked still seen");
    }
}

public static class LobbyTests
{
    [Test]
    public static void AGuestStartsTheGameOfTheWaitingRoomForEverybody()
    {
        var table = new GuestActionTests.Table();
        var there = table.Lobby;
        there.Gather();
        table.Run(1.5);
        var mine = table.Mine.Simulation.Save()["systems"]!["multiplayer.lobby"]!["open"]!.GetValue<bool>();
        Check.That(mine, "the guest does not see the waiting room");
        table.Client.Submit(new ReadyCommand(table.Guest, true));
        table.Client.Submit(new LoadedCommand(table.Guest));
        table.Game.Simulation.Enqueue(new ReadyCommand(table.Host.LocalPlayer!.Value, true));
        table.Game.Simulation.Enqueue(new LoadedCommand(table.Host.LocalPlayer!.Value));
        table.Run(1.5);
        table.Client.Submit(new StartGameCommand(table.Guest));
        table.Run(1.5);
        Check.That(!there.Open, "still waiting");
        Check.Equal(1, table.Count<GameStarted>(e => e.By == table.Guest), "start not announced to the guest");
        Check.That(!table.Mine.Simulation.Save()["systems"]!["multiplayer.lobby"]!["open"]!.GetValue<bool>(), "the guest keeps waiting");
    }

    [Test]
    public static void NobodyStartsAloneOrWhenThereIsNoWaitingRoom()
    {
        var sim = new Simulation(1);
        var lobby = new LobbySystem();
        sim.Add(lobby);
        sim.Join(new PlayerId(1), "");
        lobby.Gather();
        sim.Enqueue(new StartGameCommand(new PlayerId(1)));
        sim.Step();
        Check.That(lobby.Open, "started alone");
        sim.Join(new PlayerId(2), "");
        sim.Enqueue(new StartGameCommand(new PlayerId(2)));
        sim.Step();
        Check.That(!lobby.Starting, "started before everybody was ready");
        sim.Enqueue(new ReadyCommand(new PlayerId(1), true));
        sim.Enqueue(new StartGameCommand(new PlayerId(2)));
        sim.Step();
        Check.That(lobby.Open && lobby.Starting, "did not wait for the worlds");
        sim.Enqueue(new LoadedCommand(new PlayerId(1)));
        sim.Enqueue(new LoadedCommand(new PlayerId(2)));
        sim.Step();
        sim.Step();
        Check.That(!lobby.Open, "two players cannot start");
        sim.Enqueue(new StartGameCommand(new PlayerId(2)));
        sim.Step();
        sim.Step();
        Check.That(!sim.LastEvents.OfType<GameStarted>().Any(), "started twice");
    }
}
