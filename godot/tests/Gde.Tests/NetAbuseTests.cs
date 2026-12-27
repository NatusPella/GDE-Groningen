using System.Text;
using Gde.Atlas;
using Gde.Core;
using Gde.Linked.Multiplayer;
using Gde.Net;
using Gde.Net.Online;
using Gde.Transit;

namespace Gde.Tests;

/// <summary>A guest or a stranger who means harm, against the real sessions over a link in memory.</summary>
public static class NetAbuseTests
{
    private const string Code = "ABCD2345", NextCode = "WXYZ6789";

    /// <summary>Records what goes over the line and pretends to come from one origin.</summary>
    private sealed class Tap(ITransport inner, long source = 0) : ITransport
    {
        public readonly List<byte[]> Sent = [], Received = [];
        public bool IsOpen => inner.IsOpen;
        public long Source => source;
        public bool Send(ReadOnlySpan<byte> data)
        {
            Sent.Add(data.ToArray());
            return inner.Send(data);
        }
        public bool TryReceive(out byte[] data)
        {
            if (!inner.TryReceive(out data)) return false;
            Received.Add(data);
            return true;
        }
        public void Close() => inner.Close();
    }

    private static ClientOptions With(string code, string token = "") => new(NetRig.Info) { Password = code, Token = token };

    private static NetRig Locked() => new(new HostOptions(NetRig.Info) { Password = Code, NewPassword = () => NextCode });

    [Test]
    public static void NumbersThatAreNotFiniteAreRefused()
    {
        foreach (var x in new[] { "1e999", "-1e999", "1e300" })
            Check.That(JsonCodecs.Read(typeof(SetWaypoint), $$"""{"Player":{"Value":1},"X":{{x}},"Y":0}""") is null, x);
        var map = new MapSystem();
        var sim = new Simulation();
        sim.Add(map);
        var me = new PlayerId(1);
        sim.Join(me, "");
        foreach (var x in new[] { double.PositiveInfinity, double.NaN, 1e11 }) sim.Enqueue(new SetWaypoint(me, x, 0));
        sim.Step();
        Check.That(map.Waypoint(me) is null, "nonsense waypoint kept");
        sim.Save().ToJsonString();
    }

    [Test]
    public static void MissingAndDoubledFieldsAreRefused()
    {
        var tried = 0;
        foreach (var type in JsonCodecs.Types(typeof(ICommand), new HashSet<Type>()))
        {
            var texts = type.GetProperties().Where(p => p.PropertyType == typeof(string)
                && new System.Reflection.NullabilityInfoContext().Create(p).ReadState == System.Reflection.NullabilityState.NotNull).ToList();
            if (texts.Count == 0) continue;
            tried++;
            var nulls = string.Join(",", texts.Select(p => $"\"{p.Name}\":null"));
            Check.That(JsonCodecs.Read(type, $$"""{"Player":{"Value":1},{{nulls}}}""") is null, $"{type.Name} takes null");
        }
        Check.That(tried > 0, "no commands with text");
        Check.That(JsonCodecs.Read(typeof(SetWaypoint), """{"Player":{"Value":1},"X":1,"X":2,"Y":0}""") is null, "doubled key");
        Check.That(JsonCodecs.Read(typeof(SetWaypoint), """{"Player":{"Value":1},"X":1}""") is null, "missing number");
        Check.That(JsonCodecs.Read(typeof(SetWaypoint), """{"Player":{"Value":1},"X":1,"Y":2}""") is SetWaypoint, "a good one refused");
    }

    private sealed class Fragile : ISystem
    {
        public string Key => "test.fragile";
        public void Handle(ICommand command, SimContext context)
        {
            if (command is NetCountCommand { Amount: < 0 }) throw new NullReferenceException();
        }
        public void Tick(SimContext context) { }
    }

    [Test]
    public static void ACommandThatTripsASystemDoesNotStopTheHost()
    {
        var rig = new NetRig();
        rig.Side.Sim.Add(new Fragile());
        var (local, _) = rig.Host.JoinLocal("Baas");
        var guest = rig.Add();
        rig.Run(1);
        guest.Submit(new NetCountCommand(guest.Player, -1));
        guest.Submit(new NetCountCommand(guest.Player, 3));
        rig.Run(1);
        Check.Equal(1L, rig.Host.FailedCommands);
        Check.Equal(2, rig.Side.Tally.Counts[guest.Player.Value]);
        rig.Host.Submit(new NetCountCommand(local, -1));
        var threw = false;
        try { rig.Run(0.1); }
        catch (NullReferenceException) { threw = true; }
        Check.That(threw, "a bug of this side was swallowed");
    }

    [Test]
    public static void NothingReadableGoesOverTheLine()
    {
        var rig = Locked();
        var link = rig.Link();
        var tap = new Tap(link.A);
        var guest = new ClientSession(tap, NetSide.NewRegistry(), new ClientOptions(NetRig.Info) { Password = Code, Name = "Zichtbaar" });
        rig.Clients.Add(guest);
        rig.Events.Add([]);
        rig.Run(2);
        Check.Equal(ClientStatus.Joined, guest.Status);
        guest.Submit(new NetCountCommand(guest.Player, 5));
        rig.Run(1);
        Check.Equal(5, rig.Side.Tally.Counts[guest.Player.Value]);
        var line = Encoding.Latin1.GetString(tap.Sent.Concat(tap.Received).SelectMany(p => p).ToArray());
        foreach (var secret in new[] { Code, "Zichtbaar", guest.Token, "net.votes" })
            Check.That(!line.Contains(secret), $"readable: {secret}");

        // what was recorded and played again does nothing
        foreach (var packet in tap.Sent.ToArray()) link.A.Send(packet);
        rig.Run(1);
        Check.Equal(5, rig.Side.Tally.Counts[guest.Player.Value]);
    }

    [Test]
    public static void GuessingIsSlowedPerOriginOnly()
    {
        var rig = Locked();
        ClientSession From(long source, string code)
        {
            // the origin as the host sees it
            var link = new MemoryLink(rig.Latency, rig.Jitter, rig.Loss, (ulong)rig.Links.Count + 7);
            rig.Links.Add(link);
            rig.Host.Accept(new Tap(link.B, source));
            var client = new ClientSession(link.A, NetSide.NewRegistry(), With(code));
            rig.Clients.Add(client);
            rig.Events.Add([]);
            return client;
        }
        for (var i = 0; i < 12; i++)
        {
            From(1, "FOUT2345");
            rig.Run(0.3);
        }
        var honest = From(2, Code);
        var same = From(1, Code);
        rig.Run(2);
        Check.Equal(ClientStatus.Joined, honest.Status);
        Check.Equal(ClientStatus.Connecting, same.Status);
    }

    [Test]
    public static void AKickChangesTheRoomCodeAndTheBanMovesAlong()
    {
        var rig = Locked();
        rig.Host.JoinLocal("Baas");
        var a = rig.Add(options: With(Code));
        var b = rig.Add(options: With(Code));
        var c = rig.Add(options: With(Code));
        rig.Run(61);
        a.Submit(new ProposeKickCommand(a.Player, c.Player));
        rig.Run(1);
        b.Submit(new CastVoteCommand(b.Player, rig.Events[1].OfType<VoteOpened>().Single().Vote, true));
        rig.Run(2);
        Check.Equal(ByeReason.Kicked, c.Farewell!.Value);
        Check.Equal(NextCode, rig.Host.Password);
        Check.Equal(NextCode, a.Password);
        Check.Equal(NextCode, b.Password);

        var oldCode = rig.Add(options: With(Code));
        var banned = rig.Add(options: With(NextCode, c.Token));
        rig.Run(2);
        Check.Equal(RejectReason.Password, oldCode.Rejection);
        Check.Equal(RejectReason.Banned, banned.Rejection);

        Check.That(rig.Host.BeginHandover(a.Player), "handover");
        for (var i = 0; i < 100 && a.Offer is null; i++) rig.Run(0.1);
        Check.That(a.Offer!.Banned.Count == 1, "the ban stayed behind");
        var side = new NetSide();
        var next = HostSession.Resume(a.Offer, side.Sim, side.Registry, new HostOptions(NetRig.Info) { Password = a.Password }, a.Player);
        var again = new ClientSession(rig.Link(next).A, NetSide.NewRegistry(), With(NextCode, c.Token));
        rig.Clients.Add(again);
        rig.Events.Add([]);
        rig.Run(2, next);
        Check.Equal(RejectReason.Banned, again.Rejection);
    }

    [Test]
    public static void ANewSeatNeitherResetsTheCooldownNorCarriesAKick()
    {
        var rig = new NetRig();
        var a = rig.Add("Een");
        var b = rig.Add("Twee");
        var c = rig.Add("Drie");
        var d = rig.Add("Extra");
        rig.Run(61);
        a.Submit(new ProposeKickCommand(a.Player, c.Player));
        // nobody else answers, so the first proposal fails
        rig.Run(12);
        var fresh = rig.Add("Vier");
        rig.Run(61);
        fresh.Submit(new ProposeKickCommand(fresh.Player, b.Player));
        rig.Run(1);
        Check.Equal("net.vote.cooldown", rig.Events[4].OfType<VoteRefused>().Single(e => e.Player == fresh.Player).Reason.Id);

        rig.Run(180);
        var late = rig.Add("Vijf");
        rig.Run(1);
        b.Submit(new ProposeKickCommand(b.Player, c.Player));
        rig.Run(1);
        var vote = rig.Events[1].OfType<VoteOpened>().Last().Vote;
        late.Submit(new CastVoteCommand(late.Player, vote, true));
        fresh.Submit(new CastVoteCommand(fresh.Player, vote, false));
        a.Submit(new CastVoteCommand(a.Player, vote, false));
        // with the newcomer's yes this would have been three of five
        d.Submit(new CastVoteCommand(d.Player, vote, true));
        rig.Run(1);
        Check.Equal(ClientStatus.Joined, c.Status);
    }

    [Test]
    public static void AGuestCannotJumpAcrossTheMap()
    {
        var rig = new NetRig();
        var guest = rig.Add();
        rig.Run(1);
        var seat = rig.Side.Sim.Find(guest.Player)!;
        void Move(double x, double seconds)
        {
            guest.Submit(new MoveCommand(guest.Player, new WorldPos(x, 100), 0));
            rig.Run(seconds);
        }
        Move(100, 0.5);
        Move(103, 0.5);
        Check.Equal(103.0, seat.Position.X);
        Move(50_000, 1);
        Check.Equal(103.0, seat.Position.X);
        // the host moves the player (a trip, a train): the guest follows from there
        seat.Position = new WorldPos(8000, 100);
        Move(8002, 0.5);
        Check.Equal(8002.0, seat.Position.X);
    }

    [Test]
    public static void RubbishFromABrokerIsIgnored()
    {
        using var pool = new BrokerPool([]);
        var list = new ListBrowser(pool);
        var topic = "gde/godot2/lijst/0123456789abcdef";
        foreach (var payload in new[] { """{"n":"a","n":"b"}""", """{"n":"\ud800","g":"\udc00","h":"x","s":1,"m":2}""", """{"n":{"a":1,"a":2}}""", "[[[[", "\"\ud800\"" })
            list.Receive(new BrokerMessage(topic, payload));
        Check.Equal(0, list.Rows.Count);
    }

    [Test]
    public static void OnlyWhoSaysYesTravelsAndPays()
    {
        var sim = new Simulation();
        var wallet = new TwoWallets();
        var map = new MapSystem { Wallet = wallet, Rides = (a, b) => TravelOptions.Find(a, b, [], []) };
        sim.Add(new VoteSystem());
        sim.Add(map);
        var (one, two, three) = (new PlayerId(1), new PlayerId(2), new PlayerId(3));
        foreach (var id in new[] { one, two, three }) sim.Join(id, "").Position = new WorldPos(100 * id.Value, 100);
        var topic = MapSystem.With(MapSystem.TravelToSpotTopic(4000, 100), RideMode.Taxi);
        var offer = map.Offer(topic, sim.Find(two)!.Position)!;
        Check.That(offer.Option is { Price: > 0 } && offer.To == new WorldPos(4000, 100), "no price to show");

        sim.Enqueue(new StartParticipationCommand(one, topic));
        sim.Step();
        sim.Enqueue(new CastVoteCommand(two, 1, false));
        for (var i = 0; i < 12 / Simulation.TickSeconds; i++) sim.Step();
        Check.That(Math.Abs(sim.Find(one)!.Position.X - 4000) < 1 && wallet.Spent.Keys.SequenceEqual([one]), "proposer travels alone");
        Check.Equal(200.0, sim.Find(two)!.Position.X);
        Check.Equal(300.0, sim.Find(three)!.Position.X);
    }

    private sealed class TwoWallets : IWallet
    {
        public readonly Dictionary<PlayerId, long> Spent = [];
        public long Balance(PlayerId player) => 100;
        public bool TrySpend(PlayerId player, long amount, TextKey reason, SimContext context)
        {
            Spent[player] = Spent.GetValueOrDefault(player) + amount;
            return true;
        }
        public void Earn(PlayerId player, long amount, TextKey reason, SimContext context) { }
    }
}
