using Gde.Core;
using Gde.Net;

namespace Gde.Tests;

/// <summary>A small system with its own replicated section, to show Gde.Net needs to know nothing about it.</summary>
public sealed class NetTally : ISystem, ISnapshotSection
{
    public readonly Dictionary<int, int> Counts = [];

    string ISystem.Key => "test.tally";
    string ISnapshotSection.Key => "test.tally";

    public void Handle(ICommand command, SimContext context)
    {
        if (command is NetCountCommand c) Counts[c.Player.Value] = Counts.GetValueOrDefault(c.Player.Value) + c.Amount;
    }

    public void Tick(SimContext context) { }

    public void Capture(RecordWriter records)
    {
        foreach (var (id, count) in Counts) records.Begin(id).I32(count);
    }

    public System.Text.Json.Nodes.JsonNode Save()
    {
        var o = new System.Text.Json.Nodes.JsonObject();
        foreach (var (id, count) in Counts) o[id.ToString()] = count;
        return o;
    }

    public void Load(System.Text.Json.Nodes.JsonNode data)
    {
        Counts.Clear();
        foreach (var (id, count) in data.AsObject()) Counts[int.Parse(id)] = count!.GetValue<int>();
    }
}

public sealed record NetCountCommand(PlayerId Player, int Amount) : ICommand;

/// <summary>One side that runs the simulation.</summary>
public sealed class NetSide
{
    public Simulation Sim { get; } = new();
    public VoteSystem Votes { get; } = new();
    public NetTally Tally { get; } = new();
    public NetRegistry Registry { get; }

    public NetSide()
    {
        Sim.Add(Votes);
        Sim.Add(Tally);
        Registry = NewRegistry(Sim, Tally);
    }

    public static NetRegistry NewRegistry(Simulation? sim = null, NetTally? tally = null)
    {
        var registry = NetRegistry.CreateDefault(sim);
        registry.Command<NetCountCommand>("test.count", static (w, c) => w.I32(c.Amount),
            static (ref PacketReader r, PlayerId p) => new NetCountCommand(p, r.I32()));
        registry.Section(tally ?? new NetTally());
        return registry;
    }
}

public sealed class NetRig
{
    public static readonly HandshakeInfo Info = new("1.0.0");

    public readonly NetSide Side = new();
    public readonly HostSession Host;
    public readonly List<ClientSession> Clients = [];
    public readonly List<MemoryLink> Links = [];
    public readonly List<List<IEvent>> Events = [];
    public double Latency = 0.04, Jitter, Loss;

    public NetRig(HostOptions? options = null) => Host = new HostSession(Side.Sim, Side.Registry, options ?? new HostOptions(Info));

    public MemoryLink Link(HostSession? host = null)
    {
        var link = new MemoryLink(Latency, Jitter, Loss, (ulong)Links.Count + 7);
        Links.Add(link);
        (host ?? Host).Accept(link.B);
        return link;
    }

    public ClientSession Add(string name = "Bouwer", ClientOptions? options = null)
    {
        var client = new ClientSession(Link().A, NetSide.NewRegistry(), options ?? new ClientOptions(Info) { Name = name });
        Clients.Add(client);
        Events.Add([]);
        return client;
    }

    /// <summary>Advances everything by the given time in ticks of the simulation.</summary>
    public void Run(double seconds, params HostSession[] hosts)
    {
        for (var t = 0.0; t < seconds; t += Simulation.TickSeconds)
        {
            foreach (var link in Links) link.Advance(Simulation.TickSeconds);
            if (hosts.Length == 0) Host.Step();
            else foreach (var host in hosts) host.Step();
            for (var i = 0; i < Clients.Count; i++)
            {
                Clients[i].Update(Simulation.TickSeconds);
                Clients[i].DrainEvents(Events[i]);
            }
        }
    }
}
