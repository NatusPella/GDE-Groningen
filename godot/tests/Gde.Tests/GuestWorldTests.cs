using Gde.Core;
using Gde.Countryside;
using Gde.Linked.Multiplayer;
using Gde.Services;
using Gde.Transit;

namespace Gde.Tests;

/// <summary>A guest sees the living world of the host near them, and nothing of what is far away.</summary>
public static class GuestWorldTests
{
    // Ten Boer, among the meadows
    private static readonly WorldPos Meadows = new(8500, -6100);

    private sealed class Answering : ILiveSource
    {
        public Task<LiveResponse> Fetch(LiveFeed feed) => Task.FromResult(new LiveResponse(TransitLiveTests.Train("1", "gn", DateTimeOffset.UtcNow.ToUnixTimeSeconds(), 60)));
    }

    [Test]
    public static void GuestSeesAnimalsFieldsAndFarmersNearThem()
    {
        var table = new GuestActionTests.Table();
        table.Walk(Meadows);
        var animals = new AnimalView[512];
        var count = 0;
        // the meadows are read in the background: game time alone does not wait for that
        for (var i = 0; i < 300 && count == 0; i++)
        {
            table.Run(1);
            count = table.Mine.Countryside.CopyTo(animals);
            if (count == 0) Thread.Sleep(20);
        }
        Check.That(count > 0, "no animals on the guest");
        var at = table.Game.Simulation.Find(table.Guest)!.Position;
        for (var i = 0; i < count; i++)
            Check.That(at.DistanceTo(new WorldPos(animals[i].X, animals[i].Y)) < AnimalsSection.Reach + 30, "an animal far away was sent");

        // on to a field: the guest reads its parcels itself, the same ones as the host
        var folder = Check.World();
        var map = WorldCountrysideMap.Load(folder, File.Exists(Path.Combine(folder, "index-provincie.json")) ? "index-provincie.json" : "index.json");
        // the biggest meadow of the Westerkwartier
        var meadow = Enumerable.Range(-20, 12).SelectMany(i => Enumerable.Range(0, 10).Select(j => map.Read(i, j)))
            .SelectMany(t => t?.Parcels ?? []).Where(p => p.Use == ParcelUse.Meadow).MaxBy(p => p.Area)!;
        var field = new WorldPos(meadow.CentreX, meadow.CentreY);
        var hosts = new List<Parcel>();
        table.Walk(field);
        var parcels = new List<Parcel>();
        for (var i = 0; i < 300 && parcels.Count == 0; i++)
        {
            table.Run(1);
            table.Mine.Countryside.ParcelsNear(field.X, field.Y, 200, parcels);
            if (parcels.Count == 0) Thread.Sleep(20);
        }
        table.Game.Countryside.ParcelsNear(field.X, field.Y, 200, hosts);
        Check.That(parcels.Count > 0 && parcels.Count == hosts.Count, $"{parcels.Count} fields on the guest, {hosts.Count} on the host");

        table.Walk(new WorldPos(213, 10));
        table.Run(3);
        count = table.Mine.Countryside.CopyTo(animals);
        for (var i = 0; i < count; i++)
            Check.That(new WorldPos(213, 10).DistanceTo(new WorldPos(animals[i].X, animals[i].Y)) < AnimalsSection.Reach + 30, "the meadows stayed in the city");
    }

    [Test]
    public static void GuestSeesAnAmbulanceAndAStreetScene()
    {
        var table = new GuestActionTests.Table();
        var at = new WorldPos(213, 10);
        table.Walk(at);
        table.Game.Simulation.Publish(new IncidentReported(ServiceKind.Ambulance, at, new TextKey("services.call.medical")));
        var scenes = table.Game.Services.Scenes;
        var id = scenes.Start(0, new WorldPos(at.X + 8, at.Y), 0, table.Guest, new SimContext(table.Game.Simulation),
            table.Game.Simulation.TickCount * Simulation.TickSeconds);
        Check.That(id != 0, "no scene on the host");
        table.Run(2);
        var units = table.Mine.Services.Emergency.Units;
        Check.That(units.Length > 0, "no ambulance on the guest");
        Check.That(table.Heard<EmergencyCallStarted>(_ => true), "the guest did not hear of the call");
        var seen = table.Mine.Services.Scenes;
        var scene = seen.Scenes.ToArray().FirstOrDefault(s => s.Scene == id);
        Check.That(scene.Scene == id && scene.Kind.Id == scenes.Scenes.ToArray().First(s => s.Scene == id).Kind.Id, "no street scene on the guest");
        Check.That(seen.Figures(id).Length == scenes.Figures(id).Length, "not all extras arrived");
    }

    [Test]
    public static void GuestSeesWalkersNearThemWithWhatTheyDo()
    {
        var table = new GuestActionTests.Table();
        table.Walk(new WorldPos(213, 10));
        table.Run(20);
        var ids = new List<long>();
        table.Client.View.Ids(SectionKeys.Walkers, ids);
        Check.That(ids.Count > 0, "no walkers on the guest");
        foreach (var id in ids)
        {
            table.Client.View.TryLatest(SectionKeys.Walkers, id, out var data, out _);
            var walker = WalkerRecord.Read(id, data);
            Check.That(new WorldPos(walker.X, walker.Y).DistanceTo(new WorldPos(213, 10)) < 300, "a walker far away was sent");
        }
    }

    [Test]
    public static void GuestSeesTheDelaysAtTheirStationOnly()
    {
        var table = new GuestActionTests.Table();
        var transit = table.Game.Transit!;
        var station = transit.Stations.First(s => transit.Timetable.StationIndex(s.Name) >= 0);
        var code = transit.Timetable.Stations[transit.Timetable.StationIndex(station.Name)].Code;
        var other = transit.Timetable.Stations.First(s => s.Code != code).Code;
        var feeds = new LiveTransit(new Answering(), transit.Buses, transit.Timetable.Stations.Select(s => s.Code),
            () => DateTimeOffset.UtcNow.ToUnixTimeMilliseconds());
        // asked and answered: the feeds are live
        feeds.Tick(true);
        feeds.Tick(true);
        Check.That(feeds.TrainState == LiveState.Live, "no live feed");
        table.Game.LiveFeeds = feeds;
        feeds.Trains.Set("123", code, 600, new TrainDelay(180, false));
        feeds.Trains.Set("456", other, 600, new TrainDelay(60, true));
        table.Walk(new WorldPos(station.X, station.Y));
        table.Run(2);
        var mirrored = table.Mine.MirroredLive;
        Check.That(mirrored?.Delays.Delay("123", code, 600 * 60) is { Seconds: 180 }, "the delay did not arrive");
        Check.That(mirrored!.Value.Delays.Count == 1, $"{mirrored.Value.Delays.Count} reports sent");
        table.Mirror!.Restore();
        Check.That(table.Mine.MirroredLive is null, "the mirror stayed after leaving");
    }
}
