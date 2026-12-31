using System.Text.Json;
using System.Text.Json.Nodes;
using Gde.Core;

namespace Gde.Net;

public sealed record ClientOptions(HandshakeInfo Info)
{
    public string Name { get; init; } = "";
    public string Password { get; init; } = "";
    /// <summary>Token of an earlier welcome, to get the same seat back.</summary>
    public string Token { get; init; } = "";
    /// <summary>The token kept for a session id (see <see cref="SeatStore"/>), asked once the host has named it.</summary>
    public Func<string, string>? TokenFor { get; init; }
}

public enum ClientStatus { Connecting, Joined, Lagging, Lost, AwaitingHost, Rejected, Ended }

/// <summary>
/// A guest: sends commands, receives events and snapshots. When a handover or a vanished host makes this side
/// the successor, <see cref="Offer"/> is set and the game builds a <see cref="HostSession"/> from it.
/// </summary>
public sealed class ClientSession
{
    private readonly NetRegistry _registry;
    private readonly ClientOptions _options;
    private readonly ReliableChannel _channel = new(Protocol.NewChannelId());
    private readonly PacketWriter _out = new(1024), _message = new(256), _body = new(256);
    private readonly Dictionary<uint, ICommand> _latest = [];
    private readonly List<byte[]> _delivered = [];
    private readonly List<IEvent> _events = [];
    private ITransport _transport;
    private SecureTransport? _secure;
    private double _now, _lastReceived, _helloAt = double.NegativeInfinity, _connectingSince, _inputAccumulator, _readyAt = double.NaN;
    // the time spent trying to connect: a frame that took long, such as while loading, counts for half a second at most
    private double _trying;
    private uint _inputSeq;
    private HandoverPackage? _standby;
    private JsonObject? _state;
    private bool _stateChanged;
    // the connection being made replaces one over which the host fell silent
    private bool _lostHost;

    public ClientSession(ITransport transport, NetRegistry registry, ClientOptions options)
    {
        (_registry, _options) = (registry, options);
        Password = options.Password;
        _transport = Secured(transport);
        Token = options.Token;
        View = new SnapshotView(registry);
    }

    public SnapshotView View { get; }

    private bool _resync;

    /// <summary>How often the guest's copy was found to differ from the host's and was asked anew.</summary>
    public int Resyncs { get; private set; }
    /// <summary>The room code as it is now; it changes when somebody is voted out.</summary>
    public string Password { get; private set; }
    public ClientStatus Status { get; private set; }
    public PlayerId Player { get; private set; }
    public string Token { get; private set; }
    public string SessionId { get; private set; } = "";
    public RejectReason Rejection { get; private set; }
    public ByeReason? Farewell { get; private set; }
    public bool Resumed { get; private set; }

    /// <summary>The session offered to this side; build a host from it, then call <see cref="AcceptHandover"/>.</summary>
    public HandoverPackage? Offer { get; private set; }

    /// <summary>True when this side may start hosting: the old host confirmed, or it is gone.</summary>
    public bool TakeOver { get; private set; }

    /// <summary>Events since the previous call, for presentation.</summary>
    public void DrainEvents(List<IEvent> into)
    {
        into.AddRange(_events);
        _events.Clear();
    }

    /// <summary>
    /// The host's shared state as a save the simulation can load, when it changed since the previous call.
    /// </summary>
    public bool TryTakeState(out JsonObject save)
    {
        save = null!;
        if (!_stateChanged) return false;
        _stateChanged = false;
        save = (JsonObject)_state!.DeepClone();
        return true;
    }

    private void Merge(ReadOnlySpan<byte> json)
    {
        try
        {
            var update = JsonNode.Parse(json, documentOptions: new JsonDocumentOptions { AllowDuplicateProperties = false })!.AsObject();
            var systems = update["systems"]!.AsObject();
            var merged = _state?["systems"]?.AsObject() ?? [];
            foreach (var (key, data) in systems) merged[key] = data?.DeepClone();
            _state?.Remove("systems");
            _state = new JsonObject
            {
                ["version"] = 1, ["tick"] = update["tick"]!.DeepClone(), ["random"] = update["random"]!.DeepClone(),
                ["players"] = update["players"]!.DeepClone(), ["systems"] = merged,
            };
            _stateChanged = true;
        }
        // whatever is wrong with it, the previous state stays
        catch (Exception)
        {
        }
    }

    public void Submit(ICommand command)
    {
        if (_registry.CommandFor(command) is not { } codec) throw new InvalidOperationException($"unregistered command {command.GetType().Name}");
        if (codec.Delivery == Delivery.Latest)
        {
            _latest[codec.Id] = command;
            return;
        }
        _message.Clear();
        _message.Byte((byte)MessageKind.Command);
        _message.U32(codec.Id);
        codec.Write(_message, command);
        _channel.Send(_message.Span);
    }

    /// <summary>A new connection (same or new host), keeping the token and so the seat.</summary>
    public void Reconnect(ITransport transport)
    {
        _transport.Close();
        _transport = Secured(transport);
        if (Status != ClientStatus.Connecting) _lostHost = Status == ClientStatus.Lost;
        Status = ClientStatus.Connecting;
        _connectingSince = _now;
        _trying = 0;
        _helloAt = double.NegativeInfinity;
        Farewell = null;
    }

    // with a room code everything over this connection is sealed with it
    private ITransport Secured(ITransport transport) =>
        Password.Length == 0 ? transport : _secure = new SecureTransport(transport, () => Password);

    public void AcceptHandover()
    {
        if (Offer is null) return;
        _readyAt = _now;
        _channel.Send([(byte)MessageKind.HandoverReady]);
    }

    public void Leave()
    {
        Protocol.Begin(_out, PacketType.Bye);
        _out.Byte((byte)ByeReason.Left);
        for (var i = 0; i < 3; i++) _transport.Send(_out.Span);
        Status = ClientStatus.Ended;
    }

    public void Update(double seconds)
    {
        _now += seconds;
        while (_transport.TryReceive(out var data))
            if (Status is not (ClientStatus.Ended or ClientStatus.Rejected))
                Receive(data);
        if (_secure is { Refused: true } && Status is ClientStatus.Connecting or ClientStatus.Lost) Reject(RejectReason.Password);
        if (Status is ClientStatus.Ended or ClientStatus.Rejected) return;
        // the keys are agreed: say hello at once
        if (_secure?.TakeOpened() == true) _helloAt = double.NegativeInfinity;

        if (Status == ClientStatus.Connecting)
        {
            // the new connection may lead to the host that vanished: a living one welcomes well within LostAfter
            if (_lostHost && _standby is not null && _now - _lastReceived >= Protocol.TakeoverAfter && _now - _connectingSince >= Protocol.LostAfter)
                (Offer, TakeOver) = (_standby, true);
            else if ((_trying += Math.Min(seconds, Protocol.SlowestStep)) >= Protocol.HelloTimeout) Reject(RejectReason.Timeout);
            else if (_now - _helloAt >= 1) Hello();
            return;
        }

        View.Advance(seconds);
        var quiet = _now - _lastReceived;
        if (Status == ClientStatus.Joined && quiet >= Protocol.LagAfter) Status = ClientStatus.Lagging;
        if (Status == ClientStatus.Lagging && quiet >= Protocol.LostAfter) Status = ClientStatus.Lost;

        if (!TakeOver && Offer is not null && !double.IsNaN(_readyAt) && quiet >= Protocol.LostAfter) TakeOver = true;
        if (!TakeOver && Status == ClientStatus.Lost && _standby is not null && quiet >= Protocol.TakeoverAfter)
        {
            Offer = _standby;
            TakeOver = true;
        }

        _channel.Flush(_now, _transport);
        if (Status == ClientStatus.Lost)
        {
            if (_now - _helloAt >= 2) Hello();
            return;
        }
        if (Status == ClientStatus.AwaitingHost) return;

        _inputAccumulator += seconds * Protocol.InputHz;
        if (_inputAccumulator < 1 - 1e-6) return;
        _inputAccumulator = Math.Min(_inputAccumulator - 1, 1);
        SendInput();
    }

    private void SendInput()
    {
        Protocol.Begin(_out, PacketType.Input);
        // nothing confirmed asks for a full state again
        _out.U32(_resync ? 0 : View.Newest);
        _out.U32(++_inputSeq);
        _out.Byte((byte)_latest.Count);
        foreach (var (id, command) in _latest)
        {
            _body.Clear();
            _registry.CommandFor(id)!.Write(_body, command);
            _out.U32(id);
            _out.U16(checked((ushort)_body.Length));
            _out.Bytes(_body.Span);
        }
        _transport.Send(_out.Span);
    }

    private void Hello()
    {
        _helloAt = _now;
        Protocol.Begin(_out, PacketType.Hello);
        var info = _options.Info;
        _out.String(info.Game);
        _out.I32(info.Protocol);
        _out.String(info.Version);
        _out.String(info.Tiles);
        _out.String(info.Story);
        _out.String(_options.Name);
        _out.String(Token);
        _out.String(Password);
        _out.U32(_channel.LocalId);
        _out.String(SessionId);
        _transport.Send(_out.Span);
    }

    private void Reject(RejectReason reason)
    {
        Rejection = reason;
        Status = ClientStatus.Rejected;
        _transport.Close();
    }

    private void Receive(byte[] data)
    {
        if (!Protocol.TryOpen(data, out var type, out var r)) return;
        if (type == PacketType.Welcome)
        {
            Welcome(ref r);
            return;
        }
        // the host names its session before it hands out a new seat: say hello again with the token kept for it
        if (type == PacketType.Session)
        {
            var named = r.String(64);
            if (r.Failed || Status != ClientStatus.Connecting || named.Length == 0 || named == SessionId) return;
            SessionId = named;
            if (_options.TokenFor?.Invoke(named) is { Length: > 0 } kept) Token = kept;
            _helloAt = double.NegativeInfinity;
            return;
        }
        if (type == PacketType.Bye)
        {
            var reason = (ByeReason)r.Byte();
            if (r.Failed) return;
            Farewell = reason;
            Status = ClientStatus.Ended;
            _transport.Close();
            return;
        }
        if (Status == ClientStatus.Connecting) return;
        _lastReceived = _now;
        if (Status is ClientStatus.Lagging or ClientStatus.Lost) Status = ClientStatus.Joined;
        switch (type)
        {
            case PacketType.Snapshot:
                if (Status == ClientStatus.AwaitingHost) break;
                if (SnapshotCodec.Read(ref r, View.Ring, View.Newest, out var state, out var drifted))
                {
                    View.Add(state);
                    _resync = false;
                }
                else if (drifted)
                {
                    _resync = true;
                    Resyncs++;
                }
                break;
            case PacketType.Ack: _channel.Acknowledge(ref r); break;
            case PacketType.Data:
                _delivered.Clear();
                _channel.Receive(ref r, _delivered, _transport);
                foreach (var message in _delivered) Message(message);
                break;
            case PacketType.Ping:
                Protocol.Begin(_out, PacketType.Pong);
                _transport.Send(_out.Span);
                break;
        }
    }

    private void Welcome(ref PacketReader r)
    {
        var reason = (RejectReason)r.Byte();
        var mine = r.U32();
        if (r.Failed) return;
        if (reason != RejectReason.None)
        {
            if (Status is ClientStatus.Connecting or ClientStatus.Lost) Reject(reason);
            return;
        }
        var theirs = r.U32();
        var player = r.Player();
        var token = r.String(64);
        var session = r.String(64);
        var resumed = r.Bool();
        if (r.Failed || mine != _channel.LocalId || Status is not (ClientStatus.Connecting or ClientStatus.Lost)) return;

        if (theirs != _channel.RemoteId)
        {
            // another host or a new channel at the host: its counting starts again, so does ours
            if (_channel.RemoteId == 0) _channel.RemoteId = theirs;
            else _channel.Restart(_channel.LocalId, theirs);
        }
        (Player, Token, SessionId, Resumed) = (player, token, session, resumed);
        View.Clear();
        (_state, _stateChanged) = (null, false);
        (_standby, Offer, TakeOver, _readyAt) = (null, null, false, double.NaN);
        _lastReceived = _now;
        Status = ClientStatus.Joined;
    }

    private void Message(byte[] message)
    {
        var r = new PacketReader(message);
        switch ((MessageKind)r.Byte())
        {
            case MessageKind.Event:
                var id = r.U32();
                if (_registry.EventFor(id) is { } codec && codec.Read(ref r) is { } happened && r.Complete) _events.Add(happened);
                break;
            case MessageKind.State:
                Merge(r.Rest());
                break;
            case MessageKind.Handover:
                var standby = r.Bool();
                if (HandoverPackage.Decode(r.Rest()) is not { } package) break;
                if (standby) _standby = package;
                else Offer = package;
                break;
            case MessageKind.HandoverGo when Offer is not null:
                TakeOver = true;
                break;
            case MessageKind.HandoverAbort:
                (_standby, Offer, TakeOver, _readyAt) = (null, null, false, double.NaN);
                if (Status == ClientStatus.AwaitingHost) Status = ClientStatus.Joined;
                break;
            case MessageKind.Code:
                var code = r.String(64);
                if (!r.Failed && code.Length > 0) Password = code;
                break;
            case MessageKind.HostChanging:
                Status = ClientStatus.AwaitingHost;
                break;
        }
    }
}
