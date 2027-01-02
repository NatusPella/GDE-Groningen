using Gde.Core;

namespace Gde.Net;

/// <summary>
/// What a guest draws: the world a little in the past, between two received snapshots, extrapolating briefly
/// when the next one is late. Systems read their own records and interpolate their own fields.
/// </summary>
public sealed class SnapshotView
{
    public const double Delay = 0.12, PvpDelay = 0.06;
    private const double MaxExtrapolate = 0.25, MaxBehind = 0.5, TeleportMetres = 20, Correction = 0.25;

    private readonly NetRegistry _registry;
    private readonly List<WorldState> _received = [];
    private readonly List<(double Wall, double Host)> _marks = [];
    private double _wall, _rate = 1, _renderTime = double.NaN;
    private WorldState? _from, _to;
    private float _blend;

    internal SnapshotView(NetRegistry registry)
    {
        _registry = registry;
        Ring = SnapshotCodec.Ring(registry.Sections.Count);
    }

    internal WorldState[] Ring { get; }
    internal uint Newest { get; private set; }

    public double InterpolationDelay { get; set; } = Delay;
    public bool HasState => _from is not null;
    public long LatestTick { get; private set; }

    internal void Add(WorldState state)
    {
        // the host loaded an earlier game: its clock starts over, and so does ours
        if (state.Tick < LatestTick)
        {
            _received.Clear();
            _marks.Clear();
            (_rate, _renderTime, _from, _to) = (1, double.NaN, null, null);
        }
        Newest = state.Seq;
        LatestTick = state.Tick;
        for (var i = _received.Count - 1; i >= 0; i--)
        {
            var old = _received[i];
            if (old.Seq == 0 || old.Seq + SnapshotCodec.History <= state.Seq || ReferenceEquals(old, state)) _received.RemoveAt(i);
        }
        _received.Add(state);
        EstimateRate(state.Tick * Simulation.TickSeconds);
    }

    internal void Clear()
    {
        _received.Clear();
        _marks.Clear();
        foreach (var s in Ring) s.Seq = 0;
        (Newest, LatestTick, _rate, _renderTime, _from, _to) = (0, 0, 1, double.NaN, null, null);
    }

    // how much host time passes per second of ours, so a slow host is followed smoothly
    private void EstimateRate(double hostTime)
    {
        _marks.Add((_wall, hostTime));
        while (_marks.Count > 40 || (_marks.Count > 2 && _wall - _marks[0].Wall > 1.5)) _marks.RemoveAt(0);
        var span = _marks[^1].Host - _marks[0].Host;
        var wall = _marks[^1].Wall - _marks[0].Wall;
        if (_marks.Count < 5 || wall < 0.4) return;
        _rate = Math.Clamp(_rate + (span / wall - _rate) * 0.33, 0.3, 1.5);
    }

    internal void Advance(double dt)
    {
        if (_received.Count == 0) return;
        _wall += dt;
        var latest = _received[^1].Tick * Simulation.TickSeconds;
        var target = latest - InterpolationDelay;
        if (double.IsNaN(_renderTime) || _renderTime < latest - MaxBehind) _renderTime = target;
        else
        {
            var speed = _rate * (1 + Math.Clamp((target - _renderTime) * 1.5, -Correction, Correction));
            _renderTime = Math.Min(latest + MaxExtrapolate, _renderTime + dt * speed);
        }

        var i = _received.Count - 1;
        while (i > 0 && _received[i - 1].Tick * Simulation.TickSeconds > _renderTime) i--;
        _to = _received[i];
        _from = i > 0 ? _received[i - 1] : _to;
        double a = _from.Tick * Simulation.TickSeconds, b = _to.Tick * Simulation.TickSeconds;
        _blend = b > a ? (float)Math.Max(0, (_renderTime - a) / (b - a)) : 0;
    }

    private int IndexOf(string key)
    {
        var id = NetRegistry.Id(key);
        for (var i = 0; i < _registry.Sections.Count; i++)
            if (_registry.Sections[i].Id == id) return i;
        throw new ArgumentException($"unknown snapshot section {key}", nameof(key));
    }

    /// <summary>
    /// The record of one thing around the render time. <paramref name="blend"/> runs from 0 (from) to 1 (to) and
    /// goes above 1 while extrapolating. If it only just appeared, from equals to.
    /// </summary>
    public bool TrySample(string section, long id, out ReadOnlySpan<byte> from, out ReadOnlySpan<byte> to, out float blend)
    {
        from = to = default;
        blend = _blend;
        if (_to is null) return false;
        var s = IndexOf(section);
        if (!_to.Sections[s].TryGet(id, out to)) return false;
        if (!_from!.Sections[s].TryGet(id, out from)) from = to;
        return true;
    }

    /// <summary>The newest record as received, without interpolation; for predicting one's own movement.</summary>
    public bool TryLatest(string section, long id, out ReadOnlySpan<byte> data, out long tick)
    {
        data = default;
        tick = LatestTick;
        return _received.Count > 0 && _received[^1].Sections[IndexOf(section)].TryGet(id, out data);
    }

    /// <summary>Fills <paramref name="ids"/> with the ids present in a section.</summary>
    public void Ids(string section, List<long> ids)
    {
        ids.Clear();
        if (_to is null) return;
        var records = _to.Sections[IndexOf(section)].Records;
        for (var i = 0; i < records.Count; i++) ids.Add(records[i].Id);
    }

    public bool TryGetPlayer(PlayerId id, out PlayerView player)
    {
        player = default;
        if (!TrySample(PlayerSection.SectionKey, id.Value, out var from, out var to, out var k)) return false;
        var a = PlayerSection.Read(id, from);
        var b = PlayerSection.Read(id, to);
        player = b;
        // no place yet is not a place to move from
        if (a.Position == default || !(a.Position.DistanceTo(b.Position) <= TeleportMetres)) return true;
        var turn = Math.IEEERemainder(b.Heading - a.Heading, Math.Tau);
        player = b with
        {
            Position = new WorldPos(
                a.Position.X + (b.Position.X - a.Position.X) * k,
                a.Position.Y + (b.Position.Y - a.Position.Y) * k,
                a.Position.Height + (b.Position.Height - a.Position.Height) * Math.Min(1, k)),
            Heading = a.Heading + turn * k,
        };
        return true;
    }

    /// <summary>
    /// The player as last received. For one's own player: a guest that sends back an interpolated or
    /// extrapolated position of itself moves itself, further with every round.
    /// </summary>
    public bool TryGetLatestPlayer(PlayerId id, out PlayerView player)
    {
        player = default;
        if (!TryLatest(PlayerSection.SectionKey, id.Value, out var data, out _)) return false;
        player = PlayerSection.Read(id, data);
        return true;
    }

    public string PlayerName(PlayerId id) =>
        TrySample(PlayerSection.SectionKey, id.Value, out _, out var to, out _) ? PlayerSection.ReadName(to) : "";
}
