using System.Net;
using System.Text.Json.Nodes;
using Gde.Core;
using Gde.Ui;
using Gde.Net;
using Gde.Net.Online;
using Gde.Saving;

namespace Gde.Tests;

/// <summary>Findings of the code review for 0.75.0.</summary>
public static class ReviewFixTests
{
    private const double Step = 0.02;

    private static bool Until(Func<bool> done, double seconds = 5)
    {
        for (var t = 0.0; t < seconds; t += Step)
        {
            if (done()) return true;
            Thread.Sleep((int)(Step * 1000));
        }
        return done();
    }

    private static void Pump(BrokerPool pool, Action<BrokerMessage> receive)
    {
        pool.Poll(Step);
        while (pool.TryReceive(out var message)) receive(message);
    }

    // H1: the guest looks for the vanished host, finds its old offer and connects to nobody
    [Test]
    public static void SuccessorTakesOverAlsoWhileReconnectingToTheVanishedHost()
    {
        var rig = new NetRig();
        rig.Host.JoinLocal("Baas");
        var first = rig.Add("Een");
        rig.Run(1);
        rig.Run(11);
        foreach (var link in rig.Links) link.Down = true;
        rig.Run(Protocol.LostAfter + 1);
        Check.Equal(ClientStatus.Lost, first.Status);
        var nowhere = rig.Link();
        nowhere.Down = true;
        first.Reconnect(nowhere.A);
        rig.Run(Protocol.TakeoverAfter);
        Check.That(first.TakeOver && first.Offer is not null, "nobody takes over");
    }

    // a reconnect to a host that does answer is no reason to take over
    [Test]
    public static void ALostGuestThatReachesTheHostAgainDoesNotTakeOver()
    {
        var rig = new NetRig();
        rig.Host.JoinLocal("Baas");
        var first = rig.Add("Een");
        rig.Run(12);
        foreach (var link in rig.Links) link.Down = true;
        rig.Run(Protocol.TakeoverAfter - 0.5);
        Check.Equal(ClientStatus.Lost, first.Status);
        first.Reconnect(rig.Link().A);
        rig.Run(2);
        Check.That(!first.TakeOver && first.Status == ClientStatus.Joined, $"{first.Status}, took over: {first.TakeOver}");
    }

    // H1: the other guests follow the offer of the successor, not only the first one they heard
    [Test]
    public static void ANewerOfferReplacesTheOneOfAVanishedHost()
    {
        using var broker = new FakeBroker();
        using var oldPool = new BrokerPool([broker.Url]);
        using var newPool = new BrokerPool([broker.Url]);
        using var guestPool = new BrokerPool([broker.Url]);
        var room = RoomCipher.NewCode();
        var gone = new HostSignal(oldPool, room, IPEndPoint.Parse("203.0.113.1:40000"));
        var guest = new GuestSignal(guestPool, room, IPEndPoint.Parse("198.51.100.2:41000"));
        IPEndPoint? tried = null;
        Check.That(Until(() =>
        {
            gone.Poll(Step);
            oldPool.Poll(Step);
            Pump(guestPool, guest.Receive);
            return (tried = guest.Next(true)) is not null;
        }), "no offer");
        Check.That(guest.Next(false) is null, "the same host again while connecting to it");
        var successor = new HostSignal(newPool, room, IPEndPoint.Parse("203.0.113.9:40009"));
        IPEndPoint? next = null;
        Check.That(Until(() =>
        {
            successor.Poll(Step);
            newPool.Poll(Step);
            Pump(guestPool, guest.Receive);
            return (next = guest.Next(false)) is not null;
        }), "the new host is never tried");
        Check.Equal("203.0.113.9:40009", next!.ToString());
        Check.That(guest.Next(false) is null, "tried twice");
    }

    // M1: leaving as the guest wrote the own game with the seat of the visit
    [Test]
    public static void LeavingAsAGuestKeepsTheOwnSeat()
    {
        using var folder = new SavingFolder();
        var store = new SaveStore(folder.Path);
        var (own, _) = SavingSupport.Game(1);
        var (group, _) = SavingSupport.Game(2);
        var kept = own.Save();
        kept["local"] = 1;
        var guest = true;
        var menu = new SaveMenu(store, group, new PlayerId(2), "twee");
        void Save() => Check.That(menu.Auto("Automatisch", guest ? kept.DeepClone().AsObject() : null).Ok, "save");
        SaveMenu.LeaveWithSave(true, true, Save, () => guest = false, () => menu.PlayAs(new PlayerId(1)));
        var latest = store.Load(store.Latest()!.Value).Document!.State;
        Check.Equal("1", latest["local"]!.ToJsonString());
    }

    // M1: with nothing of the own game set aside yet, it is saved after leaving, in the own seat
    [Test]
    public static void LeavingBeforeTheVisitStartedSavesInTheOwnSeat()
    {
        var order = new List<string>();
        SaveMenu.LeaveWithSave(true, false, () => order.Add("save"), () => order.Add("leave"), () => order.Add("seat"));
        Check.Equal("leave seat save", string.Join(' ', order));
        order.Clear();
        SaveMenu.LeaveWithSave(false, false, () => order.Add("save"), () => order.Add("leave"), () => order.Add("seat"));
        Check.Equal("save leave", string.Join(' ', order));
    }

    // M2: a guest keeps its seat every frame; the disk is only touched when it changes
    [Test]
    public static void KeepingTheSameSeatDoesNotTouchTheFile()
    {
        using var folder = new SavingFolder();
        var path = Path.Combine(folder.Path, "seats.json");
        var seats = new SeatStore(path);
        seats.Keep("s", "een");
        Check.Equal("een", new SeatStore(path).Get("s"));
        // another content in the file: whoever reads it here writes it back
        const string other = "{\"gde-seats\":{\"s\":\"ander\"}}";
        File.WriteAllText(path, other);
        for (var i = 0; i < 100; i++) seats.Keep("s", "een");
        Check.Equal(other, File.ReadAllText(path));
        seats.Keep("s", "twee");
        Check.Equal("twee", new SeatStore(path).Get("s"));
        seats.Set("s", "drie");
        seats.Keep("s", "twee");
        Check.Equal("twee", new SeatStore(path).Get("s"), "after a Set in between");
    }

    // L1: a long session must keep letting people in
    [Test]
    public static void TheSixtyFifthAnswerIsStillHeard()
    {
        using var pool = new BrokerPool([]);
        var room = RoomCipher.NewCode();
        var host = new HostSignal(pool, room, IPEndPoint.Parse("203.0.113.1:40000"));
        var cipher = new RoomCipher(room);
        var topic = $"gde/godot2/kamer/{RoomCipher.Topic(room)}/a";
        for (var i = 0; i < 70; i++)
        {
            host.Poll(1);
            var answer = new JsonObject { ["n"] = i.ToString("x16"), ["e"] = "198.51.100.2:41000" }.ToJsonString();
            Check.That(host.Receive(new(topic, cipher.Encrypt(answer))) is not null, $"answer {i + 1} ignored");
        }
    }

    // L2: the screens are built anew when joining and leaving; an old one must let go of the input
    [Test]
    public static void TheHudLetsGoOfTheInput()
    {
        var ui = Path.GetFullPath(Path.Combine(AppContext.BaseDirectory, "../../../../../src/Gde.Game/Ui"));
        var subscribe = File.ReadAllText(Path.Combine(ui, "Hud.cs"));
        var release = File.ReadAllText(Path.Combine(ui, "Hud.Aids.cs"));
        Check.That(subscribe.Contains("keys.Changed += KeysChanged;"), "subscribed with a handler that cannot be removed");
        Check.That(release.Contains("keys.Changed -= KeysChanged;"), "never removed");
    }

    // L3: a write that does not finish leaves the refusals of the player standing
    [Test]
    public static void AFailedWriteKeepsTheReleaseChoices()
    {
        using var folder = new SavingFolder();
        var path = Path.Combine(folder.Path, "release.json");
        new ReleaseChoices(false, false).Save(path);
        var before = File.ReadAllText(path);
        Directory.CreateDirectory(path + ".tmp");
        new ReleaseChoices(SeenVersion: "0.75.0").Save(path);
        Check.Equal(before, File.ReadAllText(path));
        Directory.Delete(path + ".tmp");
        new ReleaseChoices(SeenVersion: "0.75.0").Save(path);
        Check.That(File.ReadAllText(path).Contains("0.75.0"), "not written");
    }
}
