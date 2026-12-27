using System.Text;

namespace Gde.Transit;

/// <summary>A vehicle position of the GTFS-Realtime feed (game/js/livebussen.js leesFeed).</summary>
public sealed record FeedVehicle(string Id, double Lat, double Lon, long Stamp, int? Direction, IReadOnlyList<string> Numbers);

public sealed record VehicleFeed(long HeaderStamp, IReadOnlyList<FeedVehicle> Vehicles);

/// <summary>One train at one station (game/js/livetrains.js parseTrainReports). Time is the expected unix second.</summary>
public sealed record TrainReport(string Number, string Date, string Code, int Delay, long Time, bool Cancelled);

/// <summary>A minimal protobuf reader for the two public feeds. Throws <see cref="InvalidDataException"/> on a damaged file.</summary>
public static class GtfsReader
{
    private ref struct Fields(ReadOnlySpan<byte> data)
    {
        private readonly ReadOnlySpan<byte> _data = data;
        private int _at;

        public int Number;
        public int Wire;
        public ulong Value;
        public ReadOnlySpan<byte> Bytes;

        public bool Next()
        {
            if (_at >= _data.Length) return false;
            var key = Varint();
            (Number, Wire, Value) = ((int)(key >> 3), (int)(key & 7), 0);
            Bytes = default;
            switch (Wire)
            {
                case 0: Value = Varint(); break;
                case 1: Skip(8); break;
                case 5: Value = BitConverter.ToUInt32(Skip(4)); break;
                case 2:
                    var length = Varint();
                    if (length > (ulong)(_data.Length - _at)) throw new InvalidDataException("length");
                    Bytes = Skip((int)length);
                    break;
                default: throw new InvalidDataException("wire type");
            }
            return true;
        }

        private ReadOnlySpan<byte> Skip(int count)
        {
            if (count < 0 || count > _data.Length - _at) throw new InvalidDataException("length");
            var part = _data.Slice(_at, count);
            _at += count;
            return part;
        }

        private ulong Varint()
        {
            ulong value = 0;
            for (var shift = 0; shift < 64; shift += 7)
            {
                if (_at >= _data.Length) throw new InvalidDataException("varint");
                var next = _data[_at++];
                value |= (ulong)(next & 0x7f) << shift;
                if (next < 0x80) return value;
            }
            throw new InvalidDataException("varint");
        }
    }

    private static string Text(ReadOnlySpan<byte> bytes) => Encoding.UTF8.GetString(bytes);

    public static VehicleFeed Vehicles(ReadOnlySpan<byte> data)
    {
        long header = 0;
        var vehicles = new List<FeedVehicle>();
        var feed = new Fields(data);
        while (feed.Next())
        {
            if (feed.Wire != 2) continue;
            var part = new Fields(feed.Bytes);
            if (feed.Number == 1)
                while (part.Next())
                {
                    if (part.Number == 3 && part.Wire == 0) header = (long)part.Value;
                }
            else if (feed.Number == 2 && Entity(part) is { } vehicle) vehicles.Add(vehicle);
        }
        return new VehicleFeed(header, vehicles);
    }

    private static FeedVehicle? Entity(Fields entity)
    {
        string id = "", trip = "", label = "";
        double lat = double.NaN, lon = double.NaN;
        long stamp = 0;
        int? direction = null;
        while (entity.Next())
        {
            if (entity.Wire != 2) continue;
            if (entity.Number == 1) id = Text(entity.Bytes);
            if (entity.Number != 4) continue;
            var position = new Fields(entity.Bytes);
            while (position.Next())
            {
                if (position.Wire == 0 && position.Number == 5) stamp = (long)position.Value;
                if (position.Wire != 2) continue;
                var inner = new Fields(position.Bytes);
                while (inner.Next())
                {
                    if (position.Number == 2 && inner.Wire == 5 && inner.Number == 1) lat = BitConverter.UInt32BitsToSingle((uint)inner.Value);
                    else if (position.Number == 2 && inner.Wire == 5 && inner.Number == 2) lon = BitConverter.UInt32BitsToSingle((uint)inner.Value);
                    else if (position.Number == 1 && inner.Number == 1 && inner.Wire == 2) trip = Text(inner.Bytes);
                    else if (position.Number == 1 && inner.Number == 6 && inner.Wire == 0) direction = (int)inner.Value;
                    else if (position.Number == 8 && inner.Number == 2 && inner.Wire == 2) label = Text(inner.Bytes);
                }
            }
        }
        if (!double.IsFinite(lat) || !double.IsFinite(lon)) return null;
        var key = id.Length > 0 ? id : trip.Length > 0 ? trip : label;
        return new FeedVehicle(key, lat, lon, stamp, direction, LineNumbers(id.Length > 0 ? id : trip));
    }

    /// <summary>"2026-12-11:X:g510:44" gives 10 and 510 (city lines are planned as 501 to 599), "X:g171:27" gives 171.</summary>
    public static IReadOnlyList<string> LineNumbers(string tripId)
    {
        var parts = tripId.Split(':');
        for (var i = 1; i < parts.Length; i++)
        {
            var digits = parts[i].AsSpan().TrimStart("abcdefghijklmnopqrstuvwxyzABCDEFGHIJKLMNOPQRSTUVWXYZ");
            if (parts[i].Length - digits.Length > 3 || digits.Length is 0 or > 6 || !int.TryParse(digits, out var n) || !parts[i - 1].Any(char.IsAsciiLetter)) continue;
            if (n <= 0) return [];
            return n is >= 500 and < 600 ? [(n - 500).ToString(), n.ToString()] : [n.ToString()];
        }
        return [];
    }

    /// <summary>Only the stations in <paramref name="codes"/> (lower case) are kept.</summary>
    public static List<TrainReport> Trains(ReadOnlySpan<byte> data, IReadOnlySet<string>? codes = null)
    {
        var reports = new List<TrainReport>();
        var feed = new Fields(data);
        while (feed.Next())
        {
            if (feed.Number != 2 || feed.Wire != 2) continue;
            var entity = new Fields(feed.Bytes);
            while (entity.Next())
                if (entity.Number == 3 && entity.Wire == 2) Update(entity.Bytes, codes, reports);
        }
        return reports;
    }

    private static void Update(ReadOnlySpan<byte> data, IReadOnlySet<string>? codes, List<TrainReport> reports)
    {
        string number = "", date = "";
        var cancelled = false;
        var stops = new List<(string Code, int Delay, long Time, bool Skipped)>();
        var update = new Fields(data);
        while (update.Next())
        {
            if (update.Wire != 2) continue;
            var part = new Fields(update.Bytes);
            if (update.Number == 1)
                while (part.Next())
                {
                    if (part.Number == 3 && part.Wire == 2) date = Text(part.Bytes);
                    else if (part.Number == 4 && part.Wire == 0) cancelled = part.Value == 3;
                    else if (part.Number == 1003 && part.Wire == 2) number = Extension(part.Bytes, 2);
                }
            else if (update.Number == 2)
            {
                var code = "";
                (int Delay, long Time)? arrival = null, departure = null;
                var skipped = false;
                while (part.Next())
                {
                    if (part.Number == 2 && part.Wire == 2) arrival = Event(part.Bytes);
                    else if (part.Number == 3 && part.Wire == 2) departure = Event(part.Bytes);
                    else if (part.Number == 5 && part.Wire == 0) skipped = part.Value is 1 or 3;
                    else if (part.Number == 1003 && part.Wire == 2) code = Extension(part.Bytes, 4).ToLowerInvariant();
                }
                var used = departure is { Time: > 0 } ? departure : arrival;
                if (code.Length > 0 && (codes is null || codes.Contains(code)) && used is { Time: > 0 } e) stops.Add((code, e.Delay, e.Time, skipped));
            }
        }
        if (number.Length == 0) return;
        foreach (var s in stops) reports.Add(new TrainReport(number, date, s.Code, s.Delay, s.Time, cancelled || s.Skipped));
    }

    private static string Extension(ReadOnlySpan<byte> data, int field)
    {
        var fields = new Fields(data);
        while (fields.Next())
            if (fields.Number == field && fields.Wire == 2) return Text(fields.Bytes);
        return "";
    }

    // the delay is a signed int32, written as a ten byte varint when negative
    private static (int Delay, long Time) Event(ReadOnlySpan<byte> data)
    {
        var (delay, time) = (0, 0L);
        var fields = new Fields(data);
        while (fields.Next())
        {
            if (fields.Wire != 0) continue;
            if (fields.Number == 1) delay = unchecked((int)fields.Value);
            else if (fields.Number == 2) time = (long)fields.Value;
        }
        return (delay, time);
    }
}
