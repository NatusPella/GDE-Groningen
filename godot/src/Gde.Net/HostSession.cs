using System.Security.Cryptography;
using System.Text;
using System.Text.Json.Nodes;
using Gde.Core;

namespace Gde.Net;

public sealed record HostOptions(HandshakeInfo Info)
{
    public string Password { get; init; } = "";
    public int MaxPlayers { get; init; } = Protocol.MaxPlayers;
    public double KickBanSeconds { get; init; } = 600;
    /// <summary>
    /// The save sections guests get to keep their own screens true (money, progress, businesses); null sends none.
    /// </summary>
    public Func<string, bool>? Shares { get; init; }
    /// <summary>Makes a room code; after a kick the old one stops working (ADR 0069). Null keeps the password.</summary>
    public Func<string>? NewPassword { get; init; }
    /// <summary>How fast a guest may move itself, in metres per second; the fastest craft stays well under it.</summary>
    public double MoveSpeed { get; init; } = 120;
}

public enum LinkStatus { Ok, Lag, Lost }

public enum HostState { Running, HandingOver, HandedOver }

/// <summary>
/// Runs the authoritative simulation for its guests. Being the host is execution only: it gives no extra rights,
/// there does not have to be a local player (dedicated server) and the role can move to another side.
/// </summary>
public sealed class HostSession
{
    private const int BadHelloMax = 5, InputCommandMax = 8;
    private const double MoveSlack = 40;
    private const double PacketsPerSecond = 240, PacketBurst = 360, ShareEvery = 1;

    private sealed class Peer
    {
        public required ITransport Transport;
        public readonly ReliableChannel Channel = new(Protocol.NewChannelId());
        public PlayerId Player;
        public bool Joined;
        public LinkStatus Status;
        public double ConnectedAt, LastReceived, JoinedAt, WelcomedAt = double.NegativeInfinity, Bucket = PacketBurst, BucketAt, PingedAt;
        public uint AckedSnapshot, InputSeq;
        /// <summary>Metres this guest may still move, and when that was worked out.</summary>
        public double Reach = MoveSlack, ReachAt, RefusedSince = double.NaN;
        public int BadHellos;
        public bool Closed;
        public string TokenHash = "";
        /// <summary>The token of the seat, to say again when the welcome got lost. Memory only, as long as the connection.</summary>
        public string Token = "";
        /// <summary>The sections this guest has, as sent.</summary>
        public readonly Dictionary<string, string> Shared = [];
    }

    private readonly Simulation _sim;
    private readonly NetRegistry _registry;
    private readonly HostOptions _options;
    private readonly List<Peer> _peers = [];
    private readonly Dictionary<string, PlayerId> _seats = [];
    private readonly Dictionary<string, double> _banned = [];
    private readonly GuessBrake _brake = new();
    private readonly PacketWriter _out = new(4096), _message = new(512);
    private readonly RecordWriter _records = new();
    private readonly WorldState[] _history;
    private readonly List<byte[]> _delivered = [];
    private int _nextPlayerId = 1, _snapshotAccumulator;
    private uint _snapshotSeq;
    private double _now, _sharedAt, _checkpointAt, _handoverAt, _accumulator;
    private Peer? _successor, _standbyHolder;
    /// <summary>Successors that did not confirm a handover of a voted-out host in time.</summary>
    private readonly List<Peer> _stalled = [];
    private double _retryAt;
    private readonly List<PlayerId> _expected = [];
    private double _expectedUntil;
    private bool _votedOut, _newCodeDue;

    public HostSession(Simulation simulation, NetRegistry registry, HostOptions options)
    {
        (_sim, _registry, _options) = (simulation, registry, options);
        _history = SnapshotCodec.Ring(registry.Sections.Count);
        Password = options.Password;
        // a command of a guest that trips up a system is dropped; one of this side is a bug and shows
        simulation.Survives = (command, _) =>
        {
            if (command.Player == LocalPlayer) return false;
            FailedCommands++;
            return true;
        };
        SessionId = Convert.ToHexStringLower(RandomNumberGenerator.GetBytes(5));
    }

    /// <summary>Continues a session received from another host, with a simulation that has the same systems.</summary>
    public static HostSession Resume(HandoverPackage package, Simulation simulation, NetRegistry registry, HostOptions options, PlayerId? localPlayer)
    {
        simulation.Load((System.Text.Json.Nodes.JsonObject)package.Save.DeepClone());
        var session = new HostSession(simulation, registry, options) { SessionId = package.SessionId, _nextPlayerId = package.NextPlayerId };
        foreach (var (hash, player) in package.Seats) session._seats[hash] = player;
        foreach (var (hash, seconds) in package.Banned) session._banned[hash] = Math.Min(seconds, options.KickBanSeconds);
        session._newCodeDue = package.NewCode;
        session._expected.AddRange(simulation.Players.Where(p => p.Id != localPlayer).Select(p => p.Id));
        session._expectedUntil = Protocol.HandoverTimeout;
        if (localPlayer is { } local && simulation.Find(local) is { } me)
        {
            simulation.Join(local, me.Name);
            session.LocalPlayer = local;
        }
        return session;
    }

    public string SessionId { get; private set; }
    public PlayerId? LocalPlayer { get; private set; }
    public HostState State { get; private set; }
    /// <summary>The room code of this session as it is now.</summary>
    public string Password { get; private set; }
    public long FailedCommands { get; private set; }
    public double Time => _now;
    /// <summary>Token hashes and the seats they own; for whoever keeps the session on disk.</summary>
    public IReadOnlyDictionary<string, PlayerId> Seats => _seats;

    /// <summary>Set when this side was voted out: it handed the session over and continues on its own.</summary>
    public bool VotedOut => _votedOut;

    /// <summary>Guest packets that were dropped by the rate limit.</summary>
    public long Throttled { get; private set; }

    /// <summary>
    /// Seats a player on this machine, in <paramref name="seat"/> when the loaded game is played by that one. The token
    /// lets it return as a guest after handing over the session.
    /// </summary>
    public (PlayerId Player, string Token) JoinLocal(string name, PlayerId? seat = null)
    {
        var id = seat ?? new PlayerId(_nextPlayerId++);
        var token = Protocol.NewToken();
        _seats[Protocol.HashToken(token)] = id;
        _sim.Join(id, CleanName(name));
        LocalPlayer = id;
        return (id, token);
    }

    public void Submit(ICommand command)
    {
        if (command.Player == LocalPlayer && !_votedOut) _sim.Enqueue(command);
    }

    public void Accept(ITransport transport)
    {
        if (_options.Password.Length > 0) transport = new SecureTransport(transport, () => Password, _brake, () => _now);
        _peers.Add(new Peer { Transport = transport, ConnectedAt = _now, LastReceived = _now, BucketAt = _now, ReachAt = _now });
    }

    public bool TryStatus(PlayerId player, out LinkStatus status)
    {
        var peer = _peers.Find(p => p.Joined && p.Player == player);
        status = peer?.Status ?? LinkStatus.Lost;
        return peer is not null;
    }

    /// <summary>Longest connected guest, the one that takes over when this side goes away.</summary>
    public PlayerId? Successor() => SuccessorPeer()?.Player;

    private Peer? SuccessorPeer()
    {
        Peer? best = null;
        foreach (var p in _peers)
            if (p.Joined && p.Status == LinkStatus.Ok && (best is null || p.JoinedAt < best.JoinedAt)) best = p;
        return best;
    }

    public void Update(double seconds)
    {
        _accumulator = Math.Min(_accumulator + seconds, 0.25);
        while (_accumulator >= Simulation.TickSeconds - 1e-9)
        {
            _accumulator -= Simulation.TickSeconds;
            Step();
        }
    }

    /// <summary>One tick: receive, simulate, send. The simulation stands still while the session changes hands.</summary>
    public void Step()
    {
        _now += Simulation.TickSeconds;
        for (var i = 0; i < _peers.Count; i++) Receive(_peers[i]);
        Watch();
        if (State == HostState.Running)
        {
            _sim.Step();
            Forward();
            Snapshot();
            Checkpoint();
            Share();
            if (_votedOut && State == HostState.Running && _now >= _retryAt) Depart();
        }
        else if (State == HostState.HandingOver && _now - _handoverAt >= Protocol.HandoverTimeout) AbortHandover();

        foreach (var p in _peers)
        {
            if (!p.Joined || p.Closed) continue;
            p.Channel.Flush(_now, p.Transport, p.Status == LinkStatus.Lost ? 2 : ReliableChannel.Resend);
            if (_now - p.PingedAt < 0.3) continue;
            p.PingedAt = _now;
            Protocol.Begin(_out, PacketType.Ping);
            p.Transport.Send(_out.Span);
        }
        _peers.RemoveAll(static p => p.Closed);
    }

    private void Receive(Peer peer)
    {
        while (!peer.Closed && peer.Transport.TryReceive(out var data))
        {
            peer.Bucket = Math.Min(PacketBurst, peer.Bucket + (_now - peer.BucketAt) * PacketsPerSecond);
            peer.BucketAt = _now;
            if (peer.Bucket < 1)
            {
                Throttled++;
                continue;
            }
            peer.Bucket--;
            if (!Protocol.TryOpen(data, out var type, out var reader)) continue;
            if (type == PacketType.Hello)
            {
                Hello(peer, ref reader);
                continue;
            }
            if (!peer.Joined) continue;
            peer.LastReceived = _now;
            if (peer.Status == LinkStatus.Lost) Revive(peer);
            peer.Status = LinkStatus.Ok;
            switch (type)
            {
                case PacketType.Input: Input(peer, ref reader); break;
                case PacketType.Ack: peer.Channel.Acknowledge(ref reader); break;
                // unconfirmed messages of the others are sent again to the next host
                case PacketType.Data when State == HostState.Running || peer == _successor:
                    _delivered.Clear();
                    peer.Channel.Receive(ref reader, _delivered, peer.Transport);
                    foreach (var message in _delivered) Message(peer, message);
                    break;
                case PacketType.Bye: Remove(peer); break;
            }
        }
    }

    private static string CleanName(string name) => NameFilter.Player(name) is { Ok: true } check ? check.Name : "";

    private void Hello(Peer peer, ref PacketReader r)
    {
        var info = new HandshakeInfo(Game: r.String(32), Protocol: r.I32(), Version: r.String(32), Tiles: r.String(128), Story: r.String(64));
        var name = r.String(128);
        var token = r.String(64);
        var password = r.String(128);
        var channel = r.U32();
        var session = r.String(64);
        if (r.Failed || channel == 0 || State != HostState.Running) return;

        var reason = _options.Info.Check(info);
        var hash = token.Length > 0 ? Protocol.HashToken(token) : "";
        if (reason == RejectReason.None && Password.Length > 0 && !(peer.Joined && peer.Channel.RemoteId == channel))
        {
            if (!_brake.Admit(peer.Transport.Source, _now)) reason = RejectReason.Password;
            else if (!Protocol.SecretEquals(password, Password))
            {
                _brake.Wrong(peer.Transport.Source, _now);
                reason = RejectReason.Password;
            }
        }
        if (reason == RejectReason.None && hash.Length > 0 && _banned.TryGetValue(hash, out var until) && until > _now) reason = RejectReason.Banned;
        if (reason != RejectReason.None)
        {
            Reject(peer, reason);
            return;
        }

        if (peer.Joined)
        {
            if (hash.Length > 0 && hash != peer.TokenHash) return;
            if (channel != peer.Channel.RemoteId) peer.Channel.Restart(Protocol.NewChannelId(), channel);
            else if (_now - peer.WelcomedAt < 1 && peer.Status != LinkStatus.Lost) return;
            peer.LastReceived = _now;
            if (peer.Status == LinkStatus.Lost) Revive(peer);
            peer.Status = LinkStatus.Ok;
            (peer.InputSeq, peer.AckedSnapshot) = (0, 0);
            // a hello repeated before the welcome arrived carries no token yet: say the one of the seat again
            Welcome(peer, token.Length > 0 ? token : peer.Token, resumed: true);
            return;
        }

        var known = hash.Length > 0 && _seats.TryGetValue(hash, out var seat);
        // tokens are kept per session: who has none for this one yet may hold it under the id
        if (!known && session != SessionId)
        {
            Protocol.Begin(_out, PacketType.Session);
            _out.String(SessionId);
            peer.Transport.Send(_out.Span);
            return;
        }
        var previous = known ? _peers.Find(p => p != peer && p.Joined && p.TokenHash == hash) : null;
        // a second copy of the game on one machine reads the same file: a seat that is being played stays where it is
        if (known && (_seats[hash] == LocalPlayer || previous is { Status: LinkStatus.Ok } && _now - previous.LastReceived < Protocol.LagAfter))
            (known, previous) = (false, null);
        var id = known ? _seats[hash] : default;
        if (previous is null && Seated() >= _options.MaxPlayers)
        {
            Reject(peer, RejectReason.Full);
            return;
        }
        if (!known)
        {
            token = Protocol.NewToken();
            hash = Protocol.HashToken(token);
            id = FreeSeat();
            _seats[hash] = id;
        }

        if (previous is not null)
        {
            // the same seat over a new connection: keep the reliable stream if the guest kept its side of it
            previous.Transport.Close();
            previous.Transport = peer.Transport;
            peer.Closed = true;
            if (channel != previous.Channel.RemoteId) previous.Channel.Restart(Protocol.NewChannelId(), channel);
            previous.LastReceived = _now;
            previous.AckedSnapshot = 0;
            previous.InputSeq = 0;
            if (previous.Status == LinkStatus.Lost) Revive(previous);
            previous.Status = LinkStatus.Ok;
            previous.Token = token;
            Welcome(previous, token, resumed: true);
            return;
        }

        (peer.Joined, peer.Player, peer.TokenHash, peer.JoinedAt, peer.LastReceived) = (true, id, hash, _now, _now);
        (peer.Channel.RemoteId, peer.Token) = (channel, token);
        var existing = _sim.Find(id)?.Name;
        _sim.Join(id, existing ?? CleanName(name));
        if (!known) _sim.Publish(new SeatTaken(id));
        Welcome(peer, token, resumed: known);
    }

    // a loaded game may already know players of an earlier session: their seats are not for a newcomer
    private PlayerId FreeSeat()
    {
        while (_sim.Find(new PlayerId(_nextPlayerId)) is not null) _nextPlayerId++;
        return new PlayerId(_nextPlayerId++);
    }

    private int Seated()
    {
        var count = LocalPlayer is null ? 0 : 1;
        foreach (var p in _peers)
            if (p.Joined && !p.Closed) count++;
        return count;
    }

    private void Reject(Peer peer, RejectReason reason)
    {
        Protocol.Begin(_out, PacketType.Welcome);
        _out.Byte((byte)reason);
        _out.U32(0);
        peer.Transport.Send(_out.Span);
        if (++peer.BadHellos >= BadHelloMax) Remove(peer);
    }

    private void Welcome(Peer peer, string token, bool resumed)
    {
        peer.WelcomedAt = _now;
        peer.Shared.Clear();
        Protocol.Begin(_out, PacketType.Welcome);
        _out.Byte((byte)RejectReason.None);
        _out.U32(peer.Channel.RemoteId);
        _out.U32(peer.Channel.LocalId);
        _out.Player(peer.Player);
        _out.String(token);
        _out.String(SessionId);
        _out.Bool(resumed);
        peer.Transport.Send(_out.Span);
    }

    private void Revive(Peer peer)
    {
        peer.Status = LinkStatus.Ok;
        if (_sim.Find(peer.Player) is { Connected: false } player) _sim.Join(peer.Player, player.Name);
    }

    // how far in the past a guest draws the others (SnapshotView.Delay), and the most the host will look back
    private const int MaxViewLag = 12;

    /// <summary>
    /// How many steps behind the world a guest saw the others when it pressed the button that arrives now: its
    /// newest snapshot and the delay it draws with. 0 for who plays on the host.
    /// </summary>
    public int ViewLag(PlayerId player)
    {
        foreach (var peer in _peers)
        {
            if (peer.Player != player || !peer.Joined || peer.Closed || peer.AckedSnapshot == 0) continue;
            var seen = _history[peer.AckedSnapshot % SnapshotCodec.History];
            var delay = (long)Math.Round(SnapshotView.Delay / Simulation.TickSeconds);
            return seen.Seq != peer.AckedSnapshot ? MaxViewLag : (int)Math.Clamp(_sim.TickCount - seen.Tick + delay, 0, MaxViewLag);
        }
        return 0;
    }

    private void Input(Peer peer, ref PacketReader r)
    {
        var ack = r.U32();
        var seq = r.U32();
        var count = r.Byte();
        if (r.Failed || seq <= peer.InputSeq || count > InputCommandMax) return;
        peer.InputSeq = seq;
        if (ack <= _snapshotSeq) peer.AckedSnapshot = ack;
        for (var i = 0; i < count; i++)
        {
            var id = r.U32();
            var body = r.Bytes(r.U16());
            if (r.Failed) return;
            // input carries what is repeated every tick; everything else comes once, over the reliable stream
            if (_registry.CommandFor(id) is { Delivery: Delivery.Latest }) Command(peer, id, body);
        }
    }

    private void Command(Peer peer, uint id, ReadOnlySpan<byte> body)
    {
        if (State != HostState.Running || _registry.CommandFor(id) is not { } codec) return;
        var reader = new PacketReader(body);
        ICommand? command;
        try { command = codec.Read(ref reader, peer.Player); }
        // a reader that trips over its input has nothing to offer
        catch (Exception) { return; }
        if (command is null || !reader.Complete || command.Player != peer.Player) return;
        if (command is MoveCommand move && !CanReach(peer, move.Position)) return;
        _sim.Enqueue(command);
    }

    // the host's own position of a player is the anchor, so whatever moves a player here (a trip, a train,
    // an arrest) is followed at once. A refused spot becomes reachable after the time it takes to get there.
    private bool CanReach(Peer peer, WorldPos to)
    {
        var reach = Math.Min(MoveSlack, peer.Reach + (_now - peer.ReachAt) * _options.MoveSpeed);
        (peer.Reach, peer.ReachAt) = (reach, _now);
        if (_sim.Find(peer.Player) is not { } player || player.Position == default) return true;
        double dx = to.X - player.Position.X, dy = to.Y - player.Position.Y, distance = Math.Sqrt(dx * dx + dy * dy);
        if (!double.IsNaN(peer.RefusedSince)) reach += (_now - peer.RefusedSince) * _options.MoveSpeed;
        if (distance > reach)
        {
            if (double.IsNaN(peer.RefusedSince)) peer.RefusedSince = _now;
            return false;
        }
        (peer.Reach, peer.RefusedSince) = (Math.Clamp(reach - distance, 0, MoveSlack), double.NaN);
        return true;
    }

    private void Message(Peer peer, byte[] message)
    {
        var r = new PacketReader(message);
        switch ((MessageKind)r.Byte())
        {
            case MessageKind.Command:
                var id = r.U32();
                Command(peer, id, r.Rest());
                break;
            case MessageKind.HandoverReady when State == HostState.HandingOver && peer == _successor:
                State = HostState.HandedOver;
                peer.Channel.Send([(byte)MessageKind.HandoverGo]);
                break;
        }
    }

    private void Watch()
    {
        // after a host change: tell the systems about whoever did not come back
        if (_expected.Count > 0 && _now >= _expectedUntil)
        {
            foreach (var id in _expected)
                if (_sim.Find(id) is { Connected: false }) _sim.Leave(id);
            _expected.Clear();
        }
        // after a kick of the previous host: once nobody is still looking for this room under the old code
        if (_newCodeDue && !_votedOut && State == HostState.Running && (_expected.Count == 0 || _expected.All(id => _sim.Find(id) is { Connected: true })))
            NewCode();
        foreach (var p in _peers)
        {
            if (p.Closed) continue;
            var quiet = _now - p.LastReceived;
            if (!p.Joined)
            {
                if (_now - p.ConnectedAt >= Protocol.HelloTimeout || !p.Transport.IsOpen) Drop(p);
                continue;
            }
            if (p.Status == LinkStatus.Ok && quiet >= Protocol.LagAfter) p.Status = LinkStatus.Lag;
            if (p.Status == LinkStatus.Lag && quiet >= Protocol.LostAfter)
            {
                p.Status = LinkStatus.Lost;
                _sim.Publish(new PlayerDropped(p.Player));
                _sim.Leave(p.Player);
            }
            if (p.Status == LinkStatus.Lost && quiet >= Protocol.LostAfter + Protocol.ResumeWindow) Drop(p);
        }
    }

    private void Drop(Peer peer)
    {
        peer.Closed = true;
        peer.Transport.Close();
    }

    private void Remove(Peer peer)
    {
        Drop(peer);
        if (peer.Joined && _sim.Find(peer.Player) is { Connected: true }) _sim.Leave(peer.Player);
    }

    private void SendBye(Peer peer, ByeReason reason)
    {
        Protocol.Begin(_out, PacketType.Bye);
        _out.Byte((byte)reason);
        for (var i = 0; i < 3; i++) peer.Transport.Send(_out.Span);
    }

    private void Forward()
    {
        var events = _sim.LastEvents;
        for (var i = 0; i < events.Count; i++)
        {
            var happened = events[i];
            if (_registry.EventFor(happened) is { } codec)
            {
                _message.Clear();
                _message.Byte((byte)MessageKind.Event);
                _message.U32(codec.Id);
                codec.Write(_message, happened);
                foreach (var p in _peers)
                    if (p.Joined && !p.Closed) p.Channel.Send(_message.Span);
            }
            if (happened is PlayerVotedOut votedOut) Expel(votedOut.Player);
        }
    }

    private void Expel(PlayerId player)
    {
        // by seat, so it also holds for whoever just lost the connection
        foreach (var (hash, seat) in _seats)
            if (seat == player) _banned[hash] = _now + _options.KickBanSeconds;
        // a standby copy without this ban must not be the one that counts
        _checkpointAt = double.NegativeInfinity;
        if (player == LocalPlayer)
        {
            // voted out while hosting: first move the session to the next player, then leave it
            _votedOut = true;
            _newCodeDue = _options.NewPassword is not null;
            Depart();
            return;
        }
        if (_peers.Find(p => p.Joined && p.Player == player) is not { } peer) return;
        SendBye(peer, ByeReason.Kicked);
        Remove(peer);
        NewCode();
    }

    // the vote stands until somebody took over: who stalled is passed over while there is another
    private void Depart()
    {
        Peer? next = null;
        foreach (var p in _peers)
            if (p.Joined && !p.Closed && p.Status == LinkStatus.Ok && !_stalled.Contains(p) && (next is null || p.JoinedAt < next.JoinedAt)) next = p;
        if (next is not null) BeginHandover(next.Player);
        else _stalled.Clear();
    }

    private void NewCode()
    {
        _newCodeDue = false;
        if (_options.NewPassword is not { } make) return;
        Password = make();
        _message.Clear();
        _message.Byte((byte)MessageKind.Code);
        _message.String(Password);
        foreach (var p in _peers)
            if (p.Joined && !p.Closed) p.Channel.Send(_message.Span);
    }

    private const int LaggingPending = 32;

    private void Snapshot()
    {
        _snapshotAccumulator += Protocol.SnapshotHz;
        var ticksPerSecond = (int)Math.Round(1 / Simulation.TickSeconds);
        if (_snapshotAccumulator < ticksPerSecond) return;
        _snapshotAccumulator -= ticksPerSecond;

        var state = _history[++_snapshotSeq % SnapshotCodec.History];
        state.Seq = _snapshotSeq;
        state.Tick = _sim.TickCount;
        for (var i = 0; i < _registry.Sections.Count; i++) _records.Capture(_registry.Sections[i].Section, state.Sections[i]);

        foreach (var p in _peers)
        {
            if (!p.Joined || p.Closed || p.Status == LinkStatus.Lost || p.Transport.Buffered > Protocol.SnapshotBufferMax) continue;
            // a guest that lags or has a full reliable queue gets every other snapshot, so its line does not clog further
            // (snaprem.js); the tick travels in the snapshot, so the guest keeps time
            if ((p.Status == LinkStatus.Lag || p.Channel.Pending > LaggingPending) && (_snapshotSeq & 1) == 1) continue;
            var acked = p.AckedSnapshot;
            var baseline = acked != 0 && _snapshotSeq - acked < SnapshotCodec.History && _history[acked % SnapshotCodec.History].Seq == acked
                ? _history[acked % SnapshotCodec.History]
                : null;
            SnapshotCodec.Write(_out, _registry, state, baseline);
            p.Transport.Send(_out.Span);
        }
    }

    /// <summary>The successor gets a standby copy now and then, so the session survives a host that just disappears.</summary>
    private void Checkpoint()
    {
        if (_now - _checkpointAt < Protocol.CheckpointEvery || SuccessorPeer() is not { } successor || successor.Channel.Pending > 0) return;
        _checkpointAt = _now;
        // only one side may hold a standby copy, or two would take over
        if (_standbyHolder != successor) _standbyHolder?.Channel.Send([(byte)MessageKind.HandoverAbort]);
        _standbyHolder = successor;
        successor.Channel.Send(Package().Encode(MessageKind.Handover, standby: true));
    }

    // once a second, and only what changed for that guest; a guest that is still busy receiving waits
    private void Share()
    {
        if (_options.Shares is not { } shares || _now - _sharedAt < ShareEvery) return;
        _sharedAt = _now;
        JsonObject? save = null;
        List<(string Key, string Json)>? sections = null;
        foreach (var peer in _peers)
        {
            if (!peer.Joined || peer.Closed || peer.Status == LinkStatus.Lost || peer.Channel.Pending > 0) continue;
            if (save is null)
            {
                save = _sim.Save();
                sections = [];
                foreach (var (key, data) in save["systems"]!.AsObject())
                    if (data is not null && shares(key)) sections.Add((key, data.ToJsonString()));
            }
            var changed = new JsonObject();
            foreach (var (key, json) in sections!)
            {
                if (peer.Shared.GetValueOrDefault(key) == json) continue;
                peer.Shared[key] = json;
                changed[key] = JsonNode.Parse(json);
            }
            var message = new JsonObject
            {
                ["tick"] = save["tick"]!.DeepClone(), ["random"] = save["random"]!.DeepClone(),
                ["players"] = save["players"]!.DeepClone(), ["systems"] = changed,
            }.ToJsonString();
            var body = new byte[1 + Encoding.UTF8.GetByteCount(message)];
            body[0] = (byte)MessageKind.State;
            Encoding.UTF8.GetBytes(message, body.AsSpan(1));
            if (!peer.Channel.Send(body)) peer.Shared.Clear();
        }
    }

    private HandoverPackage Package() => new(_sim.Save(), SessionId, _nextPlayerId, new Dictionary<string, PlayerId>(_seats))
    {
        Banned = _banned.Where(b => b.Value > _now).ToDictionary(b => b.Key, b => b.Value - _now),
        NewCode = _newCodeDue,
    };

    public bool BeginHandover(PlayerId to)
    {
        if (State != HostState.Running || _peers.Find(p => p.Joined && !p.Closed && p.Player == to && p.Status != LinkStatus.Lost) is not { } peer) return false;
        _successor = peer;
        _handoverAt = _now;
        State = HostState.HandingOver;
        foreach (var other in _peers)
            if (other.Joined && other != peer) other.Channel.Send([(byte)MessageKind.HostChanging]);
        return peer.Channel.Send(Package().Encode(MessageKind.Handover, standby: false));
    }

    private void AbortHandover()
    {
        _successor?.Channel.Send([(byte)MessageKind.HandoverAbort]);
        foreach (var other in _peers)
            if (other.Joined && other != _successor) other.Channel.Send([(byte)MessageKind.HandoverAbort]);
        if (_votedOut && _successor is not null) _stalled.Add(_successor);
        _retryAt = _now + 1;
        // the abort made the successor drop its standby copy: send a fresh one
        _checkpointAt = double.NegativeInfinity;
        _standbyHolder = null;
        _successor = null;
        State = HostState.Running;
    }

    public void End()
    {
        foreach (var p in _peers)
        {
            if (p.Joined) SendBye(p, ByeReason.SessionEnded);
            Drop(p);
        }
        _peers.Clear();
    }
}
