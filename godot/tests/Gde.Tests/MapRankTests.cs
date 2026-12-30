using Gde.Ui;

namespace Gde.Tests;

public static class MapRankTests
{
    [Test]
    public static void SignsGetSmallerWithTheirRankOnBothMaps()
    {
        foreach (var mini in (bool[])[false, true])
            for (var rank = MapRank.Goal; rank < MapRank.Minor; rank++)
                Check.That(MapRanks.Size(rank, mini) > MapRanks.Size(rank + 1, mini), $"{rank} {mini}");
    }

    [Test]
    public static void FarOutWorkStepsBackAndSmallPointsHaveNoCount()
    {
        Check.That(MapRanks.Size(MapRank.Work, false, 2) < MapRanks.Size(MapRank.Work, false, 4), "work shrinks far out");
        Check.That(MapRanks.Size(MapRank.People, false, 0) == MapRanks.Size(MapRank.People), "people keep their size");
        Check.That(MapRanks.Counted(MapRank.Work) && !MapRanks.Counted(MapRank.Services), "counts");
    }

    [Test]
    public static void GamesWaitUntilCloseBy() =>
        Check.That(!MapRanks.Visible("padel", PinTone.Plain, 2, false) && MapRanks.Visible("padel", PinTone.Plain, 3, false), "games from district level");

    [Test]
    public static void APileFansOutAndWorkStepsAsideForTheGoal()
    {
        var spots = new MapDeclutter();
        spots.Reserve(0, 0, 24);
        var home = spots.Fan(0, 0, 36);
        Check.That(MathF.Sqrt(home.X * home.X + home.Y * home.Y) >= 54, $"home moved off you {home}");
        spots.Reserve(home.X, home.Y, 36);
        var mate = spots.Fan(0, 0, 24);
        Check.That(mate != home && (mate.X != 0 || mate.Y != 0), "mate has a spot of its own");
        Check.That(spots.Fan(500, 0, 24) == (500, 0), "a free spot stays");
        spots.ReserveGoal(300, 0, 30);
        Check.That(spots.UnderGoal(310, 0, 20) && !spots.UnderGoal(0, 0, 20), "goal");
        var job = spots.Fan(310, 0, 20);
        Check.That(!spots.UnderGoal(job.X, job.Y, 20), "work steps aside");
    }

    [Test]
    public static void WhatMattersIsRankedFirst()
    {
        Check.That(MapRanks.Of("missie:x", PinTone.Ready) == MapRank.People, "open mission");
        Check.That(MapRanks.Of("missie:x") == MapRank.Services, "played mission");
        Check.That(MapRanks.Of("home") == MapRank.People && MapRanks.Of("zijmissie") == MapRank.People, "home and side missions");
        Check.That(MapRanks.Of("bijbaan") == MapRank.Work && MapRanks.Of("car", PinTone.Own) == MapRank.Work, "jobs and own vehicles");
        Check.That(MapRanks.Of("shops") == MapRank.Services && MapRanks.Of("uitkijkpunt") == MapRank.Minor, "shops and small points");
        Check.That(MapRanks.Of("woningen", PinTone.Own) < MapRanks.Of("woningen", PinTone.Sale), "own house above one for sale");
    }

    [Test]
    public static void LowerRanksOnlyShowCloserBy()
    {
        bool Seen(string layer, int zoom, bool quiet = false) => MapRanks.Visible(layer, PinTone.Plain, zoom, quiet);
        Check.That(Seen("home", 0) && Seen("car", 0), "people and your car from the province");
        Check.That(!Seen("bijbaan", 1) && Seen("bijbaan", 2) && Seen("trein", 1), "work from town level");
        Check.That(!Seen("shops", 2) && Seen("shops", 3), "shops when zoomed in");
        Check.That(!Seen("flitspaal", 3) && Seen("flitspaal", 4), "small points closest only");
        Check.That(!Seen("shops", 2, true) && Seen("shops", 3, true) && Seen("bijbaan", 2, true), "quiet map");
    }

    [Test]
    public static void OnACollisionTheHigherRankWins()
    {
        var spots = new MapDeclutter();
        Check.That(spots.Place(0, 0, 36, MapRank.People, "home", out _) == PinFate.Show, "first");
        Check.That(spots.Place(5, 0, 21, MapRank.Services, "shops", out _) == PinFate.Hide, "covered shop");
        Check.That(spots.Place(5, 0, 28, MapRank.People, "zijmissie", out _) == PinFate.Show, "a mission is never left out");
        Check.That(spots.Place(48, 0, 28, MapRank.Work, "bijbaan", out var over) == PinFate.Cluster && over >= 0, "touching work is counted, not stacked");
        Check.That(spots.Place(200, 0, 21, MapRank.Services, "shops", out _) == PinFate.Show, "free spot");
        Check.That(spots.Place(210, 0, 21, MapRank.Services, "shops", out var winner) == PinFate.Cluster && winner == 2, "same kind is counted");
        spots.Clear();
        spots.Reserve(0, 0, 48);
        Check.That(spots.Place(10, 0, 21, MapRank.Services, "shops", out _) == PinFate.Hide, "nothing over the goal");
    }
}
