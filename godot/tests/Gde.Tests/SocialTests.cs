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
