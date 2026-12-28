using System.Text.Json.Nodes;

namespace Gde.Net.Online;

/// <summary>A row of the public list. No address, password or room code is ever part of it.</summary>
public sealed record ListedSession(string Id, string Name, int Players, int Max, string Version, string HostKey, string? Busy = null)
{
    public bool Full => Players >= Max;
}

/// <summary>
/// What a group is doing, as one word from a fixed list (constitution 4b, game/js/sessionboard.js publicBusy): no
/// names, places or missions. Only announced when the host switched it on.
/// </summary>
public static class ListedBusy
{
    public static readonly string[] Words = ["verhaal", "samen", "activiteiten", "vrij", "gemengd"];

    public static string? Known(string? word) => Array.IndexOf(Words, word) >= 0 ? word : null;

    /// <summary>The word most of the busy players share (60 percent), else "gemengd"; null when nobody does anything.</summary>
    public static string? Of(int story, int together, int activities, int riding)
    {
        ReadOnlySpan<int> counts = [story, together, activities, riding];
        int total = 0, top = 0;
        for (var i = 0; i < counts.Length; i++)
        {
            total += counts[i];
            if (counts[i] > counts[top]) top = i;
        }
        return total == 0 ? null : counts[top] < 0.6 * total ? "gemengd" : Words[top];
    }
}

/// <summary>
/// The host's side of the public list (constitution 4b), only while this host chose to be public: an announcement
/// with a name, the player count and the version, and the door: who knocks gets the room code, sealed for that one.
/// </summary>
public sealed class ListingHost : IDisposable
{
    private const double Every = 15, KnocksPerMinute = 20;

    private readonly BrokerPool _pool;
    private readonly KeyExchange _keys = new();
    private readonly string _name, _room, _version, _topic, _door;
    private readonly HashSet<string> _answered = [];
    private double _wait, _budget = KnocksPerMinute;
    private (int Players, int Max) _count = (1, 2);
    private string? _busy;
    private long _sent;

    public string Id { get; } = Wire4a.Nonce();

    public ListingHost(BrokerPool pool, string name, string room, string version)
    {
        (_pool, _name, _room, _version) = (pool, name, room, version);
        _topic = $"{Wire4a.Prefix}/lijst/{Id}";
        _door = $"{Wire4a.Prefix}/aanklop/{Id}";
        pool.Subscribe(_door);
    }

    public void Receive(BrokerMessage message)
    {
        if (message.Topic != _door || _budget < 1) return;
        if (Wire4a.Object(message.Payload, 300) is not { } o) return;
        var (nonce, key) = (Wire4a.Text(o, "n"), Wire4a.Text(o, "p"));
        if (!Wire4a.IsHex(nonce, 16) || key is null || _answered.Contains(nonce!) || _keys.EncryptFor(key, _room, nonce!) is not { } sealedRoom) return;
        _budget--;
        _answered.Add(nonce!);
        _pool.Publish($"{_door}/{nonce}", sealedRoom);
    }

    public void Poll(double delta, int players, int max, string? busy = null)
    {
        _budget = Math.Min(KnocksPerMinute, _budget + delta * KnocksPerMinute / 60);
        var changed = (players, max) != _count || busy != _busy;
        (_count, _busy) = ((players, max), busy);
        _wait -= delta;
        // a changed count goes out sooner, but a row is never sent in bursts
        if (_wait > 0 && !(changed && _wait < Every - 5)) return;
        _wait = Every;
        var row = new JsonObject { ["n"] = _name, ["s"] = players, ["m"] = max, ["g"] = _version, ["h"] = _keys.PublicKey, ["t"] = ++_sent };
        if (ListedBusy.Known(busy) is { } word) row["b"] = word;
        _pool.Publish(_topic, row.ToJsonString(), true);
    }

    public void Dispose()
    {
        _pool.Publish(_topic, "", true);
        _keys.Dispose();
    }
}

/// <summary>Who looks at the list. Everything on it can come from anybody, so every row is checked.</summary>
public sealed class ListBrowser
{
    public const double Expires = 45;
    private const int MaxRows = 100, MaxBytes = 600, NewPerMinute = 60;

    private readonly Dictionary<string, (ListedSession Row, double Seen)> _rows = [];
    private double _now, _budget = NewPerMinute;
    private readonly BrokerPool _pool;

    public ListBrowser(BrokerPool pool)
    {
        _pool = pool;
        pool.Subscribe($"{Wire4a.Prefix}/lijst/+");
    }

    public IReadOnlyList<ListedSession> Rows => _rows.Values.Select(r => r.Row).OrderBy(r => r.Full).ThenBy(r => r.Name, StringComparer.Ordinal).ThenBy(r => r.Id, StringComparer.Ordinal).ToList();

    public void Receive(BrokerMessage message)
    {
        const string prefix = Wire4a.Prefix + "/lijst/";
        if (!message.Topic.StartsWith(prefix, StringComparison.Ordinal)) return;
        var id = message.Topic[prefix.Length..];
        if (!Wire4a.IsHex(id, 16)) return;
        if (message.Payload.Length == 0)
        {
            _rows.Remove(id);
            return;
        }
        if (Wire4a.Object(message.Payload, MaxBytes) is not { } o) return;
        var (name, version, key) = (Wire4a.Text(o, "n"), Wire4a.Text(o, "g"), Wire4a.Text(o, "h"));
        var (players, max) = (Wire4a.Number(o, "s"), Wire4a.Number(o, "m"));
        if (name is null || version is not { Length: > 0 and <= 32 } || key is not { Length: > 80 and < 100 }) return;
        if (players is not { } s || max is not { } m || s < 1 || m < 2 || m > Protocol.MaxPlayers || s > m) return;
        // a host that skips its own name filter does not get past this one
        var check = NameFilter.Session(name);
        if (!check.Ok || check.Name != name || name.Length == 0) return;
        if (_rows.TryGetValue(id, out var old))
        {
            // a session does not change its version or key halfway: that is somebody else
            if (old.Row.Version != version || old.Row.HostKey != key) return;
        }
        else
        {
            if (_budget < 1 || _rows.Count >= MaxRows) return;
            _budget--;
        }
        _rows[id] = (new ListedSession(id, name, s, m, version, key, ListedBusy.Known(Wire4a.Text(o, "b"))), _now);
    }

    public void Poll(double delta)
    {
        _now += delta;
        _budget = Math.Min(NewPerMinute, _budget + delta);
        foreach (var id in _rows.Where(r => _now - r.Value.Seen > Expires).Select(r => r.Key).ToList()) _rows.Remove(id);
    }
}

/// <summary>Asking one listed session for its room code.</summary>
public sealed class Knock : IDisposable
{
    private const double Again = 2, GiveUp = 12;

    private readonly BrokerPool _pool;
    private readonly ListedSession _row;
    private readonly KeyExchange _keys = new();
    private readonly string _nonce = Wire4a.Nonce(), _door;
    private double _wait, _elapsed;

    public Knock(BrokerPool pool, ListedSession row)
    {
        (_pool, _row) = (pool, row);
        _door = $"{Wire4a.Prefix}/aanklop/{row.Id}";
        pool.Subscribe($"{_door}/{_nonce}");
    }

    public string? Room { get; private set; }
    public bool Failed => Room is null && _elapsed > GiveUp;

    public void Receive(BrokerMessage message)
    {
        // only the host behind the key of the row can seal an answer this opens
        if (Room is null && message.Topic == $"{_door}/{_nonce}" && _keys.DecryptFrom(_row.HostKey, message.Payload, _nonce) is { } text)
            Room = RoomCipher.Parse(text);
    }

    public void Poll(double delta)
    {
        _elapsed += delta;
        if (Room is not null || (_wait -= delta) > 0) return;
        _wait = Again;
        _pool.Publish(_door, new JsonObject { ["n"] = _nonce, ["p"] = _keys.PublicKey }.ToJsonString());
    }

    public void Dispose() => _keys.Dispose();
}
