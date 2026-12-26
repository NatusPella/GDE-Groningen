using System.Text.Json;
using System.Text.Json.Nodes;
using Gde.Core;

namespace Gde.Transit;

public enum LockState : byte { Ready, Closing, Levelling, Opening }

public sealed record LockDefinition(long Id, string Name, double X, double Y, double Angle, double Length, double Width, double Level0, double Level1);

public readonly record struct LockView(LockDefinition Lock, LockState State, int Side, double Level, double Gate0, double Gate1);

/// <summary>A boat of this player waits at side 0 or 1.</summary>
public sealed record RequestLockCommand(PlayerId Player, long Lock, int Side) : ICommand;

/// <summary>The boat sailed into the chamber: it goes to the other side.</summary>
public sealed record EnterLockCommand(PlayerId Player, long Lock) : ICommand;

public sealed record LockChanged(long Lock, LockState State, int Side) : IEvent;

/// <summary>Locks where two water levels meet (game/js/locks.js).</summary>
public sealed class LockSystem : ISystem
{
    public const double GateSeconds = 6, FillPerSecond = 0.05, MinLevelSeconds = 8;
    private const double Settle = 4;

    private sealed class Entry
    {
        public PlayerId Player;
        public int Side;
        public bool Inside;
    }

    private sealed class Lock(LockDefinition definition)
    {
        public readonly LockDefinition Definition = definition;
        public readonly List<Entry> Queue = [];
        public LockState State;
        public int At;
        public double T, From = definition.Level0, Level = definition.Level0, Gate0 = 1, Gate1;
        public double LevelOf(int side) => side == 0 ? Definition.Level0 : Definition.Level1;
    }

    private readonly List<Lock> _locks;

    public LockSystem(IEnumerable<LockDefinition> definitions) => _locks = [.. definitions.Select(d => new Lock(d))];

    public static List<LockDefinition> LoadDefinitions(string json)
    {
        using var document = JsonDocument.Parse(json);
        return [.. document.RootElement.GetProperty("sluizen").EnumerateArray().Select(s => new LockDefinition(
            s.GetProperty("id").GetInt64(), s.GetProperty("n").GetString()!, s.GetProperty("x").GetDouble(), s.GetProperty("y").GetDouble(),
            s.GetProperty("a").GetDouble(), s.GetProperty("l").GetDouble(), s.GetProperty("w").GetDouble(),
            s.GetProperty("lv")[0].GetDouble(), s.GetProperty("lv")[1].GetDouble()))];
    }

    public string Key => "transit.locks";
    public int Count => _locks.Count;

    public LockView View(int index)
    {
        var l = _locks[index];
        return new LockView(l.Definition, l.State, l.At, l.Level, l.Gate0, l.Gate1);
    }

    public static double LevelSeconds(LockDefinition d) => Math.Max(MinLevelSeconds, Math.Abs(d.Level1 - d.Level0) / FillPerSecond);

    private Lock? Find(long id)
    {
        foreach (var l in _locks)
            if (l.Definition.Id == id) return l;
        return null;
    }

    public void Handle(ICommand command, SimContext context)
    {
        switch (command)
        {
            case RequestLockCommand c when c.Side is 0 or 1 && Find(c.Lock) is { } l:
                if (EntryOf(l, c.Player) is null) l.Queue.Add(new Entry { Player = c.Player, Side = c.Side });
                break;
            case EnterLockCommand c when Find(c.Lock) is { } l:
                if (EntryOf(l, c.Player) is { Inside: false } entry && entry.Side == l.At)
                    (entry.Inside, entry.Side) = (true, 1 - l.At);
                break;
        }
    }

    // a loop, not a lambda: capturing the command would allocate on every command of any kind
    private static Entry? EntryOf(Lock l, PlayerId player)
    {
        foreach (var e in l.Queue)
            if (e.Player == player) return e;
        return null;
    }

    public void On(IEvent happened, SimContext context)
    {
        if (happened is not PlayerLeft left || context.Find(left.Player) is { Connected: true }) return;
        Forget(left.Player);
    }

    // apart from On: the lambda would otherwise allocate for every event of the game
    private void Forget(PlayerId player)
    {
        foreach (var l in _locks) l.Queue.RemoveAll(e => e.Player == player);
    }

    private static void Change(Lock l, LockState state, SimContext context)
    {
        l.State = state;
        l.T = 0;
        context.Publish(new LockChanged(l.Definition.Id, state, l.At));
    }

    private static bool Wanted(Lock l)
    {
        foreach (var e in l.Queue)
            if (e.Side != l.At || e.Inside) return true;
        return false;
    }

    public void Tick(SimContext context)
    {
        foreach (var l in _locks)
        {
            l.T += context.Delta;
            switch (l.State)
            {
                case LockState.Ready:
                    if (l.Queue.Count > 0 && l.T >= Settle && Wanted(l)) Change(l, LockState.Closing, context);
                    break;
                case LockState.Closing:
                    Gate(l, l.At, Math.Max(0, 1 - l.T / GateSeconds));
                    if (l.T < GateSeconds) break;
                    l.From = l.Level;
                    Change(l, LockState.Levelling, context);
                    break;
                case LockState.Levelling:
                    var to = l.LevelOf(1 - l.At);
                    var duration = LevelSeconds(l.Definition);
                    l.Level = l.From + (to - l.From) * Math.Min(1, l.T / duration);
                    if (l.T < duration) break;
                    l.Level = to;
                    Change(l, LockState.Opening, context);
                    break;
                case LockState.Opening:
                    Gate(l, 1 - l.At, Math.Min(1, l.T / GateSeconds));
                    if (l.T < GateSeconds) break;
                    l.At = 1 - l.At;
                    for (var i = l.Queue.Count - 1; i >= 0; i--)
                        if (l.Queue[i].Inside) l.Queue.RemoveAt(i);
                    Change(l, LockState.Ready, context);
                    break;
            }
        }
    }

    private static void Gate(Lock l, int side, double value)
    {
        if (side == 0) l.Gate0 = value;
        else l.Gate1 = value;
    }

    public JsonNode Save()
    {
        var locks = new JsonArray();
        foreach (var l in _locks)
        {
            if (l.State == LockState.Ready && l.At == 0 && l.Queue.Count == 0) continue;
            var queue = new JsonArray();
            foreach (var e in l.Queue) queue.Add(new JsonArray(e.Player.Value, e.Side, e.Inside));
            locks.Add(new JsonObject
            {
                ["id"] = l.Definition.Id, ["state"] = (int)l.State, ["at"] = l.At, ["t"] = l.T, ["from"] = l.From,
                ["level"] = l.Level, ["gate0"] = l.Gate0, ["gate1"] = l.Gate1, ["queue"] = queue,
            });
        }
        return new JsonObject { ["locks"] = locks };
    }

    public void Load(JsonNode data)
    {
        foreach (var l in _locks)
        {
            (l.State, l.At, l.T, l.From, l.Level, l.Gate0, l.Gate1) = (LockState.Ready, 0, 0, l.Definition.Level0, l.Definition.Level0, 1, 0);
            l.Queue.Clear();
        }
        foreach (var n in data["locks"]!.AsArray())
        {
            if (Find(n!["id"]!.GetValue<long>()) is not { } l) continue;
            double N(string key) => n[key]!.GetValue<double>();
            (l.State, l.At) = ((LockState)n["state"]!.GetValue<int>(), n["at"]!.GetValue<int>());
            (l.T, l.From, l.Level, l.Gate0, l.Gate1) = (N("t"), N("from"), N("level"), N("gate0"), N("gate1"));
            foreach (var e in n["queue"]!.AsArray())
                l.Queue.Add(new Entry { Player = new PlayerId(e![0]!.GetValue<int>()), Side = e[1]!.GetValue<int>(), Inside = e[2]!.GetValue<bool>() });
        }
    }
}
