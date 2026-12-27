using System.Text.Json.Nodes;
using Gde.Core;
using Gde.Net;
using Gde.Linked.Multiplayer;
using Gde.Linked.Server;

namespace Gde.Tests;

/// <summary>A restarted guest takes the own seat back, and a removal holds under a new room code.</summary>
public static class SeatTests
{
    private const string Code = "ABCD2345";

    private static string Folder() => Directory.CreateTempSubdirectory("gde-seats").FullName;

    private sealed class Side(HostSession session) : IServerSide
    {
        public HostSession Session => session;
        public int Port => 1;
        public void Step() => session.Step();
        public void End() => session.End();
        public void Dispose() { }
    }

    // the dedicated server over links in memory, and every guest as a fresh program would start
    private sealed class Table : IDisposable
    {
        public readonly NetSide World = new();
        public readonly DedicatedServer Server;
        private readonly List<ClientSession> _clients = [];
        private readonly Dictionary<ClientSession, MemoryLink> _links = [];
        private int _made;

        public Simulation Sim => World.Sim;

        public Table()
        {
            var settings = new ServerSettings(Folder())
            {
                Code = Code, NewCode = () => "NEW" + Random.Shared.Next(10000, 100000),
                ParseCode = typed => typed.Length == 8 ? typed : null,
            };
            Server = DedicatedServer.Open(World.Sim, settings, (saved, room) =>
            {
                var options = new HostOptions(NetRig.Info) { Password = room, NewPassword = () => "XYZ98765" };
                return new Side(saved is null
                    ? new HostSession(World.Sim, World.Registry, options)
                    : HostSession.Resume(saved, World.Sim, World.Registry, options, localPlayer: null));
            });
        }

        public ClientSession Join(string seats, string code)
        {
            var link = new MemoryLink(0.02, 0, 0, (ulong)++_made + 7);
            Server.Session.Accept(link.B);
            var client = new ClientSession(link.A, NetSide.NewRegistry(), new ClientOptions(NetRig.Info) { Password = code, TokenFor = new SeatStore(seats).Get });
            _clients.Add(client);
            _links[client] = link;
            Until(() => client.Status is ClientStatus.Joined or ClientStatus.Rejected);
            if (client.Status == ClientStatus.Joined) new SeatStore(seats).Set(client.SessionId, client.Token);
            return client;
        }

        /// <summary>The program of a guest closes without a word.</summary>
        public void Kill(ClientSession client) => _clients.Remove(client);

        public void Until(Func<bool> done)
        {
            for (var i = 0; i < 2000 && !done(); i++)
            {
                foreach (var link in _links.Values) link.Advance(Simulation.TickSeconds);
                Server.Step();
                foreach (var client in _clients) client.Update(Simulation.TickSeconds);
            }
            Check.That(done(), "nothing happened");
        }

        public void Dispose() => Server.Dispose();
    }

    [Test]
    public static void ARestartedGuestKeepsTheSeatAndLeavesNoGhost()
    {
        using var table = new Table();
        var seats = Path.Combine(Folder(), "gde-seats.json");
        var first = table.Join(seats, Code);
        var seat = first.Player;
        table.Kill(first);
        // the server notices that the program is gone
        table.Until(() => table.Sim.Find(seat) is { Connected: false });
        var again = table.Join(seats, Code);
        Check.Equal(seat, again.Player);
        Check.That(again.Resumed, "a new seat was given");
        Check.Equal(1, table.Sim.Players.Count);
    }

    [Test]
    public static void ARemovedGuestStaysOutUnderTheNewCode()
    {
        using var table = new Table();
        var folder = Folder();
        var seats = Path.Combine(folder, "gde-seats.json");
        var stays = table.Join(Path.Combine(folder, "other.json"), Code);
        var removed = table.Join(seats, Code);
        Check.That(table.Server.Remove(removed.Player), "not removed");
        table.Until(() => table.Server.Code != Code && removed.Status == ClientStatus.Ended);
        table.Kill(removed);
        var back = table.Join(seats, table.Server.Code);
        Check.Equal(RejectReason.Banned, back.Rejection);
        Check.Equal(ClientStatus.Joined, stays.Status);
    }

    [Test]
    public static void ASecondCopyOnOneMachineDoesNotTakeTheSeat()
    {
        using var table = new Table();
        var seats = Path.Combine(Folder(), "gde-seats.json");
        var one = table.Join(seats, Code);
        var two = table.Join(seats, Code);
        Check.That(one.Player != two.Player, "the seat was taken over");
        Check.Equal(2, table.Sim.Players.Count(p => p.Connected));
    }

    // the guest says hello again while the first welcome is still on its way, or got lost
    [Test]
    public static void ALostWelcomeKeepsTheToken()
    {
        for (var seed = 0; seed < 5; seed++)
        {
            var rig = new NetRig { Latency = 0.7 };
            var guest = rig.Add();
            rig.Run(8);
            Check.Equal(ClientStatus.Joined, guest.Status);
            Check.That(guest.Token.Length > 0, "no token");
        }
    }

    [Test]
    public static void TheSeatFileHoldsOnlyTokensAndIsBounded()
    {
        var path = Path.Combine(Folder(), "gde-seats.json");
        var store = new SeatStore(path);
        for (var i = 0; i <= SeatStore.Kept; i++) store.Set("s" + i, "T" + i);
        var root = JsonNode.Parse(File.ReadAllText(path))!.AsObject();
        Check.Equal("gde-seats", string.Join(",", root.Select(p => p.Key)));
        Check.Equal(SeatStore.Kept, root["gde-seats"]!.AsObject().Count);
        Check.Equal("", new SeatStore(path).Get("s0"));
        Check.Equal("T1", new SeatStore(path).Get("s1"));
        File.WriteAllText(path, "rommel");
        Check.Equal("", new SeatStore(path).Get("s1"));
    }
}
