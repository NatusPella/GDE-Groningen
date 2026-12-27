extern alias server;

using System.Net;
using System.Security.Cryptography;
using Gde.Core;
using Gde.Net;
using server::Gde.Server;
using Live = server::Gde.Game;

namespace Gde.Tests;

/// <summary>The dedicated server, over UDP on the loopback address and free ports only.</summary>
public static class ServerTests
{
    private const string Code = "ABC23456";

    private sealed class Run : IDisposable
    {
        public readonly NetSide Side = new();
        public readonly DedicatedServer Server;

        public Run(string saves, string code = Code) =>
            Server = DedicatedServer.Open(Side.Sim, Side.Registry, new ServerSettings(NetRig.Info, saves) { Address = IPAddress.Loopback, Code = code });

        public ClientSession Join(string name, string token = "", string code = Code) => new(
            new UdpClientTransport(new IPEndPoint(IPAddress.Loopback, Server.Port)),
            NetSide.NewRegistry(), new ClientOptions(NetRig.Info) { Name = name, Token = token, Password = code });

        /// <summary>Runs both sides until it is true; loopback needs no real time.</summary>
        public void Until(Func<bool> done, string what, params ClientSession[] clients)
        {
            for (var i = 0; i < 600; i++)
            {
                Server.Step();
                foreach (var c in clients) c.Update(Simulation.TickSeconds);
                if (done()) return;
                Thread.Sleep(1);
            }
            throw new InvalidOperationException("did not happen: " + what);
        }

        public void Dispose() => Server.Dispose();
    }

    private static string Temporary() => Directory.CreateTempSubdirectory("gde-server").FullName;

    [Test]
    public static void LargePacketsCrossInParts()
    {
        using var listener = new Listening();
        var client = new UdpClientTransport(new IPEndPoint(IPAddress.Loopback, listener.Udp.Port));
        var hello = new PacketWriter();
        Protocol.Begin(hello, PacketType.Hello);
        client.Send(hello.Span);
        listener.Until(() => listener.Accepted is not null);
        var large = RandomNumberGenerator.GetBytes(20_000);
        byte[] back = [], data = [];
        listener.Accepted!.TryReceive(out _);
        client.Send(large);
        listener.Until(() => listener.Accepted.TryReceive(out back));
        Check.That(back.SequenceEqual(large), "to the server");
        listener.Accepted.Send(large);
        listener.Until(() => client.TryReceive(out data));
        Check.That(data.SequenceEqual(large), "to the client");
        client.Close();
    }

    private sealed class Listening : IDisposable
    {
        public ITransport? Accepted;
        public readonly UdpListener Udp;

        public Listening() => Udp = new UdpListener(IPAddress.Loopback, 0, t => Accepted = t);

        public void Until(Func<bool> done)
        {
            for (var i = 0; i < 500; i++)
            {
                Udp.Poll();
                if (done()) return;
                Thread.Sleep(1);
            }
            throw new InvalidOperationException("nothing arrived");
        }

        public void Dispose() => Udp.Dispose();
    }

    [Test]
    public static void RestartKeepsWorldAndSeats()
    {
        var saves = Temporary();
        string token, session;
        PlayerId player;
        using (var run = new Run(saves))
        {
            Check.That(!run.Server.Resumed, "a first start is new");
            var guest = run.Join("een");
            run.Until(() => guest.Status == ClientStatus.Joined, "join", guest);
            guest.Submit(new NetCountCommand(guest.Player, 5));
            run.Until(() => run.Side.Tally.Counts.GetValueOrDefault(guest.Player.Value) == 5, "command", guest);
            (token, player, session) = (guest.Token, guest.Player, guest.SessionId);
            Check.That(run.Server.Stop(), "saved on stop");
        }
        var file = File.ReadAllText(Path.Combine(saves, "slot-1.json"));
        Check.That(!file.Contains(token), "no session token in the save");
        Check.That(!file.Contains("127.0.0.1"), "no address in the save");

        // no code given: the saved one stays
        using (var run = new Run(saves, code: ""))
        {
            Check.That(run.Server.Resumed, "resumed");
            Check.Equal(Code, run.Server.Code, "code");
            Check.Equal(5, run.Side.Tally.Counts[player.Value], "world");
            var stranger = run.Join("twee");
            var again = run.Join("een", token);
            run.Until(() => again.Status == ClientStatus.Joined && stranger.Status == ClientStatus.Joined, "rejoin", again, stranger);
            Check.Equal(player, again.Player, "same seat");
            Check.That(again.Resumed, "known seat");
            Check.That(stranger.Player != player, "a newcomer gets another seat");
            Check.Equal(session, again.SessionId, "same session");
        }
    }

    [Test]
    public static void PrivateByDefault()
    {
        using var run = new Run(Temporary(), code: "");
        Check.Equal(8, run.Server.Code.Length, "a code without asking");
        var guest = run.Join("een", code: "ZZZZ9999");
        run.Until(() => guest.Status == ClientStatus.Rejected, "rejected", guest);
        Check.Equal(RejectReason.Password, guest.Rejection, "reason");
    }

    [Test]
    public static void OperatorRemovesAndTextsExist()
    {
        using var run = new Run(Temporary());
        var guest = run.Join("een");
        run.Until(() => guest.Status == ClientStatus.Joined, "join", guest);
        var output = new StringWriter();
        var texts = ServerTexts.Load(Path.Combine(RulesSource.Godot, "text", "server.nl.json"));
        var console = new ServerConsole(run.Server, texts, output, () => (1, 12.5));
        console.Run("status");
        console.Run("spelers");
        console.Run("opslaan");
        console.Run("blokkeer speler-" + guest.Player.Value);
        run.Until(() => guest.Status == ClientStatus.Ended, "removed", guest);
        Check.Equal(ByeReason.Kicked, guest.Farewell!.Value, "farewell");
        Check.That(run.Server.Code != Code, "the old code stops working");
        var back = run.Join("een", guest.Token, run.Server.Code);
        run.Until(() => back.Status == ClientStatus.Rejected, "banned", back);
        Check.Equal(RejectReason.Banned, back.Rejection, "reason");
        console.Run("stop");
        Check.That(console.StopRequested, "stop");
        Check.That(!output.ToString().Contains("server."), "every key has a text:\n" + output);
        Check.That(!output.ToString().Contains("127.0.0.1"), "no address on the console");
    }

    [Test]
    public static void BrokenSaveIsLeftAlone()
    {
        var saves = Temporary();
        var path = Path.Combine(saves, "slot-1.json");
        File.WriteAllText(path, "{ half");
        try
        {
            using var run = new Run(saves);
            throw new InvalidOperationException("started over a broken save");
        }
        catch (ServerException e)
        {
            Check.Equal("server.save_broken", e.Text.Id);
        }
        Check.Equal("{ half", File.ReadAllText(path), "untouched");
    }

    [Test]
    public static void RoomCodeAndSeatsAreNotShared()
    {
        Check.That(!ServerGame.Shared("server.seats"), "seats");
        Check.That(!ServerGame.Shared("traffic") && !ServerGame.Shared("pedestrians"), "the streets come with the snapshots");
        Check.That(ServerGame.Shared("economy.wallet"), "money");
    }

    [Test]
    public static void GameReplicatesFromTheServer()
    {
        var world = Check.World();
        var data = Path.Combine(RulesSource.Godot, "data-src");
        Live.GameSession Open() => ServerGame.Load(world, data, Temporary(), Path.Combine(RulesSource.Repo, "game"));

        using var server = ServerGame.Open(Open(), new ServerSettings(NetRig.Info, Temporary()) { Address = IPAddress.Loopback, Code = Code });

        var mine = Open();
        var client = new ClientSession(new UdpClientTransport(new IPEndPoint(IPAddress.Loopback, server.Port)),
            Live.Multiplayer.Replication.Create(mine), new ClientOptions(NetRig.Info) { Password = Code });
        var seen = new List<long>();
        System.Text.Json.Nodes.JsonObject? shared = null;
        for (var i = 0; i < 300; i++)
        {
            server.Step();
            client.Update(Simulation.TickSeconds);
            if (shared is null && client.TryTakeState(out var state)) shared = state;
            Thread.Sleep(2);
        }
        var systems = shared?["systems"]?.AsObject();
        Check.That(systems is { Count: > 0 }, "a guest gets the shared state");
        Check.That(systems!.All(s => ServerGame.Shared(s.Key)), "nothing the server keeps to itself");
        Check.That(!shared!.ToJsonString().Contains(Code), "no room code in the shared state");
        Check.That(client.View.TryGetPlayer(client.Player, out var me) && me.Position.DistanceTo(ServerGame.Start) < 1, "a place to stand");
        client.View.Ids("game.traffic", seen);
        Check.That(seen.Count > 0, "traffic around the player");
    }
}
