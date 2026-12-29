using Gde.Core;

namespace Gde.Net;

/// <summary>
/// The replicated state of one system: a set of records keyed by id, with contents Gde.Net never looks into.
/// Only records that changed since what a guest confirmed are sent.
/// </summary>
public interface ISnapshotSection
{
    string Key { get; }

    /// <summary>Writes the current records, on the side that runs the simulation. Ids must be unique.</summary>
    void Capture(RecordWriter records);
}

internal readonly record struct Record(long Id, int Offset, int Length) : IComparable<Record>
{
    public int CompareTo(Record other) => Id.CompareTo(other.Id);
}

internal sealed class SectionState
{
    public readonly List<Record> Records = [];
    public readonly PacketWriter Data = new(1024);

    public void Clear()
    {
        Records.Clear();
        Data.Clear();
    }

    public void Add(long id, ReadOnlySpan<byte> data)
    {
        Records.Add(new Record(id, Data.Length, data.Length));
        Data.Bytes(data);
    }

    public ReadOnlySpan<byte> Bytes(Record r) => Data.Span.Slice(r.Offset, r.Length);

    public bool TryGet(long id, out ReadOnlySpan<byte> data)
    {
        var at = Records.BinarySearch(new Record(id, 0, 0));
        data = at < 0 ? default : Bytes(Records[at]);
        return at >= 0;
    }
}

public sealed class RecordWriter
{
    private SectionState _state = null!;
    private long _id;
    private int _start = -1;

    /// <summary>Starts a record; write its contents into the returned writer before starting the next.</summary>
    public PacketWriter Begin(long id)
    {
        End();
        (_id, _start) = (id, _state.Data.Length);
        return _state.Data;
    }

    private void End()
    {
        if (_start < 0) return;
        _state.Records.Add(new Record(_id, _start, _state.Data.Length - _start));
        _start = -1;
    }

    internal void Capture(ISnapshotSection section, SectionState into)
    {
        into.Clear();
        _state = into;
        section.Capture(this);
        End();
        into.Records.Sort();
    }
}

/// <summary>All sections at one tick.</summary>
internal sealed class WorldState(int sections)
{
    public uint Seq;
    public long Tick;
    public readonly SectionState[] Sections = Enumerable.Range(0, sections).Select(_ => new SectionState()).ToArray();
}

internal static class SnapshotCodec
{
    public const int History = 64;
    /// <summary>Every so many snapshots (once a second) the packet carries a checksum of the whole state.</summary>
    public const int CheckEvery = Protocol.SnapshotHz;

    /// <summary>FNV-1a over all records, so a guest whose copy drifted notices it (game/js/net/desync.js).</summary>
    public static uint Checksum(WorldState state)
    {
        var hash = 2166136261u;
        foreach (var section in state.Sections)
        {
            hash = (hash ^ (uint)section.Records.Count) * 16777619u;
            foreach (var record in section.Records)
            {
                for (var shift = 0; shift < 64; shift += 8) hash = (hash ^ (byte)(record.Id >> shift)) * 16777619u;
                foreach (var b in section.Bytes(record)) hash = (hash ^ b) * 16777619u;
            }
        }
        return hash;
    }

    public static WorldState[] Ring(int sections) => Enumerable.Range(0, History).Select(_ => new WorldState(sections)).ToArray();

    public static void Write(PacketWriter w, NetRegistry registry, WorldState now, WorldState? baseline)
    {
        Protocol.Begin(w, PacketType.Snapshot);
        w.U32(now.Seq);
        w.U32(baseline?.Seq ?? 0);
        w.I64(now.Tick);
        for (var s = 0; s < now.Sections.Length; s++)
        {
            SectionState current = now.Sections[s], old = baseline?.Sections[s]!;
            var countsAt = w.Length;
            w.U16(0);
            w.U16(0);
            var oldCount = old?.Records.Count ?? 0;
            ushort removed = 0, changed = 0;

            // removed ids first, then changed records; both lists are sorted by id
            for (int i = 0, j = 0; i < oldCount; i++)
            {
                var id = old!.Records[i].Id;
                while (j < current.Records.Count && current.Records[j].Id < id) j++;
                if (j < current.Records.Count && current.Records[j].Id == id) continue;
                w.I64(id);
                removed++;
            }
            for (int i = 0, j = 0; i < current.Records.Count; i++)
            {
                var record = current.Records[i];
                while (j < oldCount && old!.Records[j].Id < record.Id) j++;
                var data = current.Bytes(record);
                if (j < oldCount && old!.Records[j].Id == record.Id && old.Bytes(old.Records[j]).SequenceEqual(data)) continue;
                w.I64(record.Id);
                w.U16(checked((ushort)data.Length));
                w.Bytes(data);
                changed++;
            }
            w.PatchU16(countsAt, removed);
            w.PatchU16(countsAt + 2, changed);
        }
        if (now.Seq % CheckEvery == 0) w.U32(Checksum(now));
    }

    /// <summary>Rebuilds the state from the packet (after its header). False if it is old, damaged or its baseline is gone.</summary>
    public static bool Read(ref PacketReader r, WorldState[] ring, uint newest, out WorldState state) => Read(ref r, ring, newest, out state, out _);

    public static bool Read(ref PacketReader r, WorldState[] ring, uint newest, out WorldState state, out bool drifted)
    {
        drifted = false;
        var seq = r.U32();
        var baseSeq = r.U32();
        var tick = r.I64();
        state = ring[seq % History];
        if (r.Failed || seq <= newest) return false;
        WorldState? baseline = null;
        if (baseSeq != 0)
        {
            baseline = ring[baseSeq % History];
            if (baseline.Seq != baseSeq || seq - baseSeq >= History) return false;
        }
        state.Seq = 0;
        state.Tick = tick;
        for (var s = 0; s < state.Sections.Length; s++)
        {
            var into = state.Sections[s];
            into.Clear();
            var old = baseline?.Sections[s];
            var removed = r.U16();
            var changed = r.U16();
            var removedIds = r.Bytes(removed * sizeof(long));
            var gone = new PacketReader(removedIds);
            var nextGone = removed > 0 ? gone.I64() : 0;
            var goneLeft = (int)removed;
            var i = 0;

            for (var c = 0; c <= changed; c++)
            {
                long id = long.MaxValue;
                ReadOnlySpan<byte> data = default;
                if (c < changed)
                {
                    id = r.I64();
                    data = r.Bytes(r.U16());
                    if (r.Failed) return false;
                }
                // keep the untouched baseline records that sort before this one
                for (; old is not null && i < old.Records.Count && old.Records[i].Id < id; i++)
                {
                    var kept = old.Records[i];
                    while (goneLeft > 0 && nextGone < kept.Id) nextGone = --goneLeft > 0 ? gone.I64() : 0;
                    if (goneLeft > 0 && nextGone == kept.Id) continue;
                    into.Add(kept.Id, old.Bytes(kept));
                }
                if (c == changed) break;
                if (old is not null && i < old.Records.Count && old.Records[i].Id == id) i++;
                if (into.Records.Count > 0 && into.Records[^1].Id >= id) return false;
                into.Add(id, data);
            }
        }
        var check = seq % CheckEvery == 0 ? r.U32() : 0;
        if (!r.Complete) return false;
        if (seq % CheckEvery == 0 && check != Checksum(state))
        {
            drifted = true;
            return false;
        }
        state.Seq = seq;
        return true;
    }
}
