using Gde.Activities;
using Gde.Core;

namespace Gde.Tests;

/// <summary>A guest sees and plays the turns that are not a set in the world.</summary>
public static class GuestTurnTests
{
    [Test]
    public static void GuestSeesAndPlaysItsOwnTurn()
    {
        var table = new GuestActionTests.Table();
        foreach (var id in (string[])["carbid", "discgolf-dichtbij", "carbid"])
        {
            var spot = table.Game.Activities.Data.Find(id)!;
            table.Walk(new WorldPos(spot.X, spot.Y));
            table.Client.Submit(new QuitActivity(table.Guest));
            table.Client.Submit(new StartActivity(table.Guest, id));
            table.Run(13);
            var host = table.Game.Activities.RunOf(table.Guest);
            var mine = table.Mine.Activities.RunOf(table.Guest);
            Check.That(host is not null, $"{id}: the host started no turn");
            Check.That(mine is not null && mine.GetType() == host!.GetType(), $"{id}: the guest sees no turn");
            Check.That(table.Mine.Activities.ActivityOf(table.Guest) == id, $"{id}: the guest does not know which game");
            using var a = new MemoryStream();
            using var b = new MemoryStream();
            RunState.Write(new BinaryWriter(a), host!);
            RunState.Write(new BinaryWriter(b), mine!);
            // the host is at most a snapshot ahead: clocks may differ, the shape may not
            Check.That(a.Length == b.Length, $"{id}: {a.Length} bytes at the host, {b.Length} at the guest");
        }
        table.Client.Submit(new QuitActivity(table.Guest));
        table.Run(2);
        Check.That(table.Mine.Activities.RunOf(table.Guest) is null, "the guest still sees a turn that ended");
    }
}
