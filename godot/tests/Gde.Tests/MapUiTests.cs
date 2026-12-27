using Gde.Places;
using Gde.Ui;

namespace Gde.Tests;

public static class MapUiTests
{
    [Test]
    public static void SwitchesKeepOnlyWhatDiffersFromTheDefault()
    {
        var choice = new LayerChoice();
        Check.That(choice.On("shops"), "shops start on");
        Check.That(!choice.On("klussen"), "played missions start off");
        choice.Set("shops", false);
        choice.Set("klussen", true);
        var read = LayerChoice.Read(choice.Write() + " nonsense");
        Check.That(!read.On("shops") && read.On("klussen") && read.On("horeca"), "choice survives");
        read.Set("shops", true);
        read.Set("klussen", false);
        Check.Equal("", read.Write());
        Check.Equal("", LayerChoice.Read("3521").Write());
    }

    [Test]
    public static void EveryLayerHasAName()
    {
        var texts = Path.Combine(RulesSource.Godot, "text", "map.nl.json");
        var all = File.ReadAllText(texts);
        foreach (var layer in MapLegend.All) Check.That(all.Contains($"\"{layer.Name.Id}\""), layer.Id);
        Check.That(MapLegend.All.Length >= 35, $"{MapLegend.All.Length} layers");
        Check.Equal(MapLegend.All.Length, MapLegend.All.Select(l => l.Id).Distinct().Count());
    }

    [Test]
    public static void ShopsAreSortedByWhatTheySell()
    {
        string? Layer(SiteKind kind, string sub = "") => MapLegend.LayerOf(new Site(kind, sub, null, 0, 0));
        Check.Equal("shopsVoertuigen", Layer(SiteKind.Shop, "auto"));
        Check.Equal("shopsWapens", Layer(SiteKind.Shop, "wapens"));
        Check.Equal("shops", Layer(SiteKind.Shop, "kleding"));
        Check.Equal("zorg", Layer(SiteKind.Pharmacy));
        Check.That(Layer(SiteKind.Groyne) is null, "scenery has no layer");
    }

    [Test]
    public static void SearchIgnoresAccentsAndPutsTheStartFirst()
    {
        SearchEntry[] entries =
        [
            new("Nieuw Beerta", "Plaats", 0, 0), new("Beerta", "Plaats", 5000, 0), new("Café Beer", "Horeca", 10, 0),
            new("Usquert", "Plaats", 1, 1), new("Beerta", "Plaats", 9000, 0),
        ];
        var found = MapSearch.Find("beer", entries, 0, 0);
        Check.Equal("Beerta", found[0].Name);
        Check.Equal(5000d, found[0].X);
        Check.Equal(3, found.Count);
        Check.Equal("Café Beer", MapSearch.Find("cafe", entries, 0, 0)[0].Name);
        Check.Equal(0, MapSearch.Find("  ", entries, 0, 0).Count);
    }
}

public static class TurnGuideTests
{
    private static Gde.World.Point P(double x, double y) => new(x, y);

    [Test]
    public static void TurnsOfARouteWithDistanceAndSide()
    {
        // east, then south (right, y points south), then east again (left)
        Gde.World.Point[] route = [P(100, 0), P(200, 0), P(200, 100), P(200, 200), P(300, 200), P(400, 200)];
        Span<Turn> turns = stackalloc Turn[3];
        var count = TurnGuide.Find(0, 0, route, 0, 1000, turns);
        Check.Equal(2, count);
        Check.Equal(TurnKind.Right, turns[0].Kind);
        Check.Equal(200d, turns[0].Metres);
        Check.Equal(TurnKind.Left, turns[1].Kind);
        Check.Equal(400d, turns[1].Metres);
        Check.Equal(0, TurnGuide.Find(0, 0, route, 0, 150, turns));
        Check.Equal(0, TurnGuide.Find(0, 0, [P(50, 1), P(100, 0)], 0, 1000, turns));
    }

    [Test]
    public static void TwoKinksAreOneTurn()
    {
        Gde.World.Point[] route = [P(100, 0), P(104, 4), P(104, 100)];
        Span<Turn> turns = stackalloc Turn[3];
        Check.Equal(1, TurnGuide.Find(0, 0, route, 0, 1000, turns));
        Check.Equal(TurnKind.Right, turns[0].Kind);
    }

    [Test]
    public static void FindingTurnsDoesNotAllocate()
    {
        Gde.World.Point[] route = [P(100, 0), P(200, 0), P(200, 100), P(300, 100)];
        Check.Equal(0L, Check.Allocated(() =>
        {
            Span<Turn> turns = stackalloc Turn[2];
            TurnGuide.Find(0, 0, route, 0, 1000, turns);
        }));
    }
}

public static class NoticeRhythmTests
{
    private static Notice Tip(string id) => new(new Gde.Core.TextKey(id), Priority: Notice.Tip);

    [Test]
    public static void TipsAreSpreadButTheMissionNeverWaits()
    {
        var queue = new NoticeQueue { Rhythm = new NoticeRhythm() };
        queue.Add(Tip("a"), 10);
        queue.Add(Tip("b"), 10);
        for (var i = 0; i < 10; i++) queue.Tick(0.5);
        Check.That(queue.Current is null, "the second tip waits for its turn");
        queue.Add(new Notice(new Gde.Core.TextKey("m"), Priority: Notice.Mission), 10);
        Check.Equal("m", queue.Current!.Value.Text.Id);
        for (var i = 0; i < 30; i++) queue.Tick(0.5);
        Check.Equal("b", queue.Current!.Value.Text.Id);
    }

    [Test]
    public static void WhatLapsesIsCountedAndCanBeSentAway()
    {
        var queue = new NoticeQueue();
        for (var i = 0; i < NoticeQueue.Capacity + 3; i++) queue.Add(new Notice(new Gde.Core.TextKey($"n{i}")), 10);
        Check.Equal(0, queue.More);
        queue.Dismiss();
        Check.Equal(2, queue.More);
        queue.Dismiss();
        Check.Equal(0, queue.More);
    }
}
