using Gde.Core;
using Gde.Net;
using Gde.Transit;

namespace Gde.Game.Multiplayer;

/// <summary>
/// The parts of a guest's own simulation that its screens read and that do not arrive with the shared save: the
/// timetable trains (worked out here from the host's clock), live buses, and what the guest is flying.
/// </summary>
public sealed class GuestMirror(GameSession session, SnapshotView view, Func<PlayerId> who)
{
    private sealed class Buses : ILiveBuses
    {
        private const int Glide = 30;

        public readonly Dictionary<long, (WorldPos From, ServiceVehicle To, long At)> Seen = [];
        public readonly HashSet<int> Lines = [];
        public long Step;

        public bool Covers(int line) => Lines.Contains(line);

        public int Of(int line, Span<ServiceVehicle> vehicles)
        {
            var count = 0;
            foreach (var (id, (from, to, at)) in Seen)
            {
                if (id >> 32 != line || count >= vehicles.Length) continue;
                // the host sends once a second: glide there instead of jumping
                var k = Math.Min(1, (Step - at) / (double)Glide);
                vehicles[count++] = to with { Position = new WorldPos(from.X + (to.Position.X - from.X) * k, from.Y + (to.Position.Y - from.Y) * k, to.Position.Height) };
            }
            return count;
        }
    }

    private readonly Buses _buses = new();
    private readonly List<long> _ids = [];
    private ILiveBuses? _own;
    private bool _mirroring;

    /// <summary>One fixed step of a guest.</summary>
    public void Step()
    {
        _buses.Step++;
        var context = new SimContext(session.Simulation);
        ((ISystem)session.Clock).Tick(context);
        Apply();
    }

    /// <summary>After the shared save was loaded, and every step: put back what the load cleared.</summary>
    public void Apply()
    {
        var me = who();
        session.Trains?.Tick(new SimContext(session.Simulation));
        (Craft.Glider?, Craft.Pigeon?, Craft.AtcShift?) play = default;
        if (view.TrySample(PlaySection.Key_, me.Value, out _, out var to, out _)) play = PlaySection.Read(me, to);
        session.Craft.Gliders.Mirror(me, play.Item1);
        session.Craft.Pigeons.Mirror(me, play.Item2);
        session.Craft.Atc.Mirror(me, play.Item3);
        ReadBuses();
        ReadSpikes();
    }

    private void ReadSpikes()
    {
        view.Ids(SpikesSection.Key_, _ids);
        var strips = new List<Gde.Vehicles.VehicleSystem.SpikeStrip>();
        foreach (var id in _ids)
        {
            if (!view.TryLatest(SpikesSection.Key_, id, out var data, out _)) continue;
            var r = new PacketReader(data);
            var at = r.Position();
            strips.Add(new(at.X, at.Y, r.F32(), r.F32()));
        }
        session.Vehicles.MirrorSpikes(strips);
    }

    private void ReadBuses()
    {
        if (session.Buses is not { } buses) return;
        if (!_mirroring) (_own, _mirroring) = (buses.Live, true);
        _buses.Lines.Clear();
        view.Ids(LiveBusSection.Key_, _ids);
        var gone = _buses.Seen.Keys.ToHashSet();
        foreach (var id in _ids)
        {
            if (id < 0)
            {
                _buses.Lines.Add((int)(-id - 1));
                continue;
            }
            if (!view.TryLatest(LiveBusSection.Key_, id, out var data, out _)) continue;
            var r = new PacketReader(data);
            var direction = r.Byte() == 1 ? 1 : -1;
            var bus = new ServiceVehicle(unchecked((int)(uint)id), direction, r.Position(), r.F32(), r.Bool(), r.I32());
            gone.Remove(id);
            if (!_buses.Seen.TryGetValue(id, out var old)) _buses.Seen[id] = (bus.Position, bus, _buses.Step);
            else if (old.To != bus) _buses.Seen[id] = (old.To.Position, bus, _buses.Step);
        }
        foreach (var id in gone) _buses.Seen.Remove(id);
        buses.Live = _buses;
    }

    /// <summary>The session is over for this side: its own live source again.</summary>
    public void Restore()
    {
        if (_mirroring && session.Buses is { } buses) buses.Live = _own;
        _mirroring = false;
    }
}
