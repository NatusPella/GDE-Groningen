using Gde.Core;

namespace Gde.Net;

/// <summary>Reliable commands arrive once and in order. Latest is for state-like commands (movement): the last one is
/// repeated with every input packet and older ones may be skipped.</summary>
public enum Delivery { Reliable, Latest }

public delegate ICommand? CommandReader(ref PacketReader reader, PlayerId player);

public delegate IEvent? EventReader(ref PacketReader reader);

/// <summary>
/// Which commands, events and snapshot sections cross the network. Systems register their own, so Gde.Net
/// does not know them. Both sides of a session must register the same set.
/// </summary>
public sealed class NetRegistry
{
    internal sealed record CommandCodec(uint Id, Delivery Delivery, Action<PacketWriter, ICommand> Write, CommandReader Read);

    internal sealed record EventCodec(uint Id, Action<PacketWriter, IEvent> Write, EventReader Read);

    private readonly Dictionary<Type, CommandCodec> _commandByType = [];
    private readonly Dictionary<uint, CommandCodec> _commandById = [];
    private readonly Dictionary<Type, EventCodec> _eventByType = [];
    private readonly Dictionary<uint, EventCodec> _eventById = [];
    private readonly List<(uint Id, ISnapshotSection Section)> _sections = [];
    private readonly HashSet<uint> _ids = [];

    internal IReadOnlyList<(uint Id, ISnapshotSection Section)> Sections => _sections;

    /// <summary>Stable 32 bit id of a key (FNV-1a).</summary>
    public static uint Id(string key)
    {
        var hash = 2166136261u;
        foreach (var c in key) hash = (hash ^ c) * 16777619u;
        return hash;
    }

    private uint Claim(string key)
    {
        var id = Id(key);
        if (!_ids.Add(id)) throw new InvalidOperationException($"duplicate network key {key}");
        return id;
    }

    /// <summary>The reader gets the player of the connection: a guest cannot act as somebody else.</summary>
    public void Command<T>(string key, Action<PacketWriter, T> write, CommandReader read, Delivery delivery = Delivery.Reliable) where T : class, ICommand
    {
        var codec = new CommandCodec(Claim(key), delivery, (w, c) => write(w, (T)c), read);
        _commandByType.Add(typeof(T), codec);
        _commandById.Add(codec.Id, codec);
    }

    public void Event<T>(string key, Action<PacketWriter, T> write, EventReader read) where T : class, IEvent
    {
        var codec = new EventCodec(Claim(key), (w, e) => write(w, (T)e), read);
        _eventByType.Add(typeof(T), codec);
        _eventById.Add(codec.Id, codec);
    }

    public void Section(ISnapshotSection section) => _sections.Add((Claim(section.Key), section));

    internal CommandCodec? CommandFor(ICommand command) => _commandByType.GetValueOrDefault(command.GetType());
    internal CommandCodec? CommandFor(uint id) => _commandById.GetValueOrDefault(id);
    internal EventCodec? EventFor(IEvent happened) => _eventByType.GetValueOrDefault(happened.GetType());
    internal EventCodec? EventFor(uint id) => _eventById.GetValueOrDefault(id);

    /// <summary>The registry with everything Gde.Core and Gde.Net define themselves.</summary>
    public static NetRegistry CreateDefault(Simulation? authority = null)
    {
        var registry = new NetRegistry();
        registry.Command<MoveCommand>("core.move",
            static (w, c) => { w.Position(c.Position); w.F32((float)c.Heading); },
            static (ref PacketReader r, PlayerId p) =>
            {
                var position = r.Position();
                var heading = r.F32();
                return new MoveCommand(p, position, heading);
            },
            Delivery.Latest);
        registry.Event<PlayerJoined>("core.joined", static (w, e) => w.Player(e.Player), static (ref PacketReader r) => new PlayerJoined(r.Player()));
        registry.Event<PlayerLeft>("core.left", static (w, e) => w.Player(e.Player), static (ref PacketReader r) => new PlayerLeft(r.Player()));
        registry.Event<CrimeCommitted>("core.crime",
            static (w, e) => { w.Player(e.Player); w.Byte((byte)e.Kind); w.Position(e.Where); },
            static (ref PacketReader r) => new CrimeCommitted(r.Player(), (CrimeKind)r.Byte(), r.Position()));
        registry.Event<MoneyChanged>("core.money",
            static (w, e) => { w.Player(e.Player); w.I64(e.Delta); w.String(e.Reason.Id); },
            static (ref PacketReader r) => new MoneyChanged(r.Player(), r.I64(), new TextKey(r.String())));
        VoteCodecs.Register(registry);
        registry.Command<ResumeWorldCommand>("net.resume", static (_, _) => { }, static (ref PacketReader _, PlayerId p) => new ResumeWorldCommand(p));
        registry.Event<PlayerDropped>("net.dropped", static (w, e) => w.Player(e.Player), static (ref PacketReader r) => new PlayerDropped(r.Player()));
        registry.Event<WorldHeld>("net.held", static (w, e) => { w.Player(e.Player); w.Bool(e.Held); },
            static (ref PacketReader r) => new WorldHeld(r.Player(), r.Bool()));
        registry.Section(new PlayerSection(authority));
        return registry;
    }
}
