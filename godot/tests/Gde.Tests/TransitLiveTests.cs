using System.Text;
using Gde.Core;
using Gde.Environment;
using Gde.Terrain;
using Gde.Transit;

namespace Gde.Tests;

public static class TransitLiveTests
{
    // made up feeds, written the way the protobuf wire format is
    private static byte[] Varint(ulong v)
    {
        var bytes = new List<byte>();
        for (; v >= 0x80; v >>= 7) bytes.Add((byte)(v | 0x80));
        bytes.Add((byte)v);
        return [.. bytes];
    }

    private static byte[] Number(int field, ulong v) => [.. Varint((ulong)(field << 3)), .. Varint(v)];
    private static byte[] Part(int field, params byte[][] parts)
    {
        var body = parts.SelectMany(p => p).ToArray();
        return [.. Varint((ulong)(field << 3 | 2)), .. Varint((ulong)body.Length), .. body];
    }
    private static byte[] Text(int field, string text) => Part(field, Encoding.UTF8.GetBytes(text));
    private static byte[] Float(int field, double v) => [.. Varint((ulong)(field << 3 | 5)), .. BitConverter.GetBytes((float)v)];

    private static byte[] Buses(long header, params (string Id, double Lat, double Lon)[] vehicles) =>
    [
        .. Part(1, Number(3, (ulong)header)),
        .. vehicles.SelectMany(v => Part(2, Text(1, v.Id), Part(4, Part(2, Float(1, v.Lat), Float(2, v.Lon)), Number(5, (ulong)header)))),
    ];

    internal static byte[] Train(string number, string code, long time, int delay, bool cancelled = false) => Part(2, Text(1, "x"), Part(3,
        Part(1, Number(4, cancelled ? 3UL : 0), Part(1003, Text(2, number))),
        Part(2, Part(3, Number(1, unchecked((ulong)(long)delay)), Number(2, (ulong)time)), Part(1003, Text(4, code)))));

    private const double Lat = 53.20, Lon = 6.55, East = 0.003; // about 200 m

    private static ServiceLine Line(string reference)
    {
        var (a, b) = (FuelStations.ToWorld(Lat, Lon), FuelStations.ToWorld(Lat, Lon + 0.03));
        return new ServiceLine("l" + reference, reference, new Route([(a.X, a.Y), (b.X, b.Y)]), [0, 1000]);
    }

    private sealed class Clock : IClock
    {
        public int Day => 1;
        public double Hour => 12;
        public double DaySeconds => 12 * 3600;
    }

    private sealed class Recorded : ILiveSource
    {
        public readonly Queue<LiveResponse> Buses = new();
        public byte[] Trains = [];
        public int BusCalls;

        public Task<LiveResponse> Fetch(LiveFeed feed)
        {
            if (feed == LiveFeed.TrainUpdates) return Task.FromResult(new LiveResponse(Trains));
            BusCalls++;
            return Task.FromResult(Buses.TryDequeue(out var r) ? r : new LiveResponse([], "netwerk"));
        }
    }

    [Test]
    public static void TripIdsGiveTheLineNumber()
    {
        Check.Equal("10", GtfsReader.LineNumbers("2026-12-11:X:g510:44")[0]);
        Check.Equal("171", GtfsReader.LineNumbers("X:g171:27")[0]);
        Check.Equal(0, GtfsReader.LineNumbers("nothing").Count);
    }

    [Test]
    public static void ADamagedFeedIsRefused()
    {
        var buses = new LiveBuses([Line("10")], () => 0);
        Check.That(!buses.Read([0x0a, 0x7f]), "cut off feed accepted");
        Check.That(!new LiveTrains(["gn"]).Read([0x12, 0x7f], 0), "cut off train feed accepted");
    }

    [Test]
    public static void ABusShowsOnceItsDirectionIsKnownAndDrivesOn()
    {
        long now = 1_000_000;
        var line = Line("10");
        var buses = new LiveBuses([line], () => now);
        Check.That(buses.Read(Buses(100, ("d:X:g510:1", Lat, Lon + 0.001))), "feed");
        Check.That(!buses.Covers(0), "no direction from one spot");
        now += 90_000;
        buses.Read(Buses(190, ("d:X:g510:1", Lat, Lon + East * 3), ("d:X:g999:2", Lat, Lon)));
        Check.Equal(1, buses.Count);
        var out1 = new ServiceVehicle[4];
        Check.Equal(1, buses.Of(0, out1));
        var before = out1[0].Position;
        Check.That(out1[0].Run < 0 && out1[0].Direction == 1, "run and direction");
        now += 30_000;
        buses.Of(0, out1);
        Check.That(out1[0].Position.X > before.X, "drives on");
        now += 200_000;
        Check.Equal(0, buses.Of(0, out1), "too old to count");
    }

    [Test]
    public static void LiveBusesReplaceTheTimetableAndItComesBackOnFailure()
    {
        long now = 1_000_000;
        var lines = new[] { Line("10") };
        var source = new Recorded();
        source.Buses.Enqueue(new LiveResponse(Buses(100, ("d:X:g510:1", Lat, Lon + 0.001))));
        source.Buses.Enqueue(new LiveResponse(Buses(190, ("d:X:g510:1", Lat, Lon + East * 3))));
        var live = new LiveTransit(source, lines, ["gn"], () => now, () => 1);
        var buses = new BusSystem(lines, new Clock()) { Live = live.Buses };
        live.Tick(true);
        live.Tick(true);
        now += 90_000;
        live.Tick(true);
        live.Tick(true);
        Check.Equal(LiveState.Live, live.BusState);
        var near = new BusView[8];
        var centre = lines[0].Route.At(500).Position;
        Check.Equal(1, buses.Near(centre, 5000, near));
        Check.That(near[0].Id.Run < 0, "live bus");
        Check.That(buses.Find(near[0].Id) is not null, "can be found to board");
        now += 90_000; // the queue is empty: the source fails
        live.Tick(true);
        live.Tick(true);
        Check.That(!live.Buses.Covers(0), "falls back");
        var own = new BusSystem(lines, new Clock());
        var expected = new BusView[8];
        var count = own.Near(centre, 50_000, expected);
        Check.Equal(count, buses.Near(centre, 50_000, near), "own timetable");
        Check.That(near.Take(count).All(b => b.Id.Run >= 0), "scheduled runs only");
    }

    [Test]
    public static void SwitchedOffNothingIsAsked()
    {
        var source = new Recorded();
        var live = new LiveTransit(source, [Line("10")], [], () => 0);
        for (var i = 0; i < 5; i++) live.Tick(false);
        Check.Equal(0, live.Requests);
        Check.Equal(LiveState.Off, live.BusState);
    }

    [Test]
    public static void TooOftenAskedKeepsTheDataAndWaitsLonger()
    {
        long now = 1_000_000;
        var source = new Recorded();
        source.Buses.Enqueue(new LiveResponse([], "status", 429));
        var live = new LiveTransit(source, [Line("10")], [], () => now, () => 1);
        live.Tick(true);
        live.Tick(true);
        now += 100_000;
        live.Tick(true);
        Check.Equal(1, source.BusCalls);
        now += 100_000;
        live.Tick(true);
        Check.Equal(2, source.BusCalls);
    }

    [Test]
    public static void DelaysAreMatchedOnNumberStationAndPlannedMinute()
    {
        // 27 December 2026 12:00 in the Netherlands (winter time)
        var noon = new DateTimeOffset(2026, 12, 27, 11, 0, 0, TimeSpan.Zero).ToUnixTimeSeconds();
        var trains = new LiveTrains(["GN"]);
        Check.That(trains.Read([.. Train("37", "gn", noon + 180, 180), .. Train("38", "gn", noon, -60, true), .. Train("39", "zz", noon, 0)], noon), "feed");
        Check.Equal(new TrainDelay(180, false), trains.Delay("37", "gn", 12 * 3600)!.Value);
        Check.Equal(2, trains.Count);
        Check.That(trains.Delay("38", "gn", 12 * 3600 + 60)!.Value.Cancelled, "cancelled");
        Check.That(trains.Delay("37", "gn", 13 * 3600) is null, "other time");
    }
}
