using Gde.World;

namespace Gde.Tests;

public static class LookAheadTests
{
    private static void Near(double expected, double actual, double within) =>
        Check.That(Math.Abs(expected - actual) <= within, $"expected {expected}, got {actual}");

    private static Point Drive(LookAhead ahead, double speed, IReadOnlyList<Point>? route = null, int segment = 0)
    {
        var at = new Point(0, 0);
        for (var i = 0; i <= 200; i++) at = ahead.Update(i * speed * 0.02, 0, 0.02, route, segment);
        return new Point(at.X - 200 * speed * 0.02, at.Y);
    }

    [Test]
    public static void AShortJumpAfterAWaitIsForgotten()
    {
        var ahead = new LookAhead();
        Drive(ahead, 20);
        ahead.Reset();
        // 100 m in one second would read as driving, not as a jump
        Near(500, ahead.Update(500, 0, 1).X, 1e-6);
        Near(500, ahead.Update(500, 0, 0.016).X, 1e-6);
    }

    [Test]
    public static void StandingStillLooksNowhere() => Near(0, Drive(new LookAhead(), 0).X, 1e-6);

    [Test]
    public static void LooksAFewSecondsAheadButNoFurtherThanTheStreamerKeeps()
    {
        Near(20 * LookAhead.Seconds, Drive(new LookAhead(), 20).X, 0.1);
        Near(LookAhead.Most, Drive(new LookAhead(), 120).X, 0.1);
    }

    [Test]
    public static void FollowsTheRouteRoundTheCorner()
    {
        // at x = 100 the route turns north
        Point[] route = [new(0, 0), new(100, 0), new(100, 1000)];
        var ahead = new LookAhead();
        var at = new Point(0, 0);
        for (var i = 0; i <= 200; i++) at = ahead.Update(i * 0.4, 0, 0.02, route, 0);
        Near(100, at.X, 0.1);
        Check.That(at.Y is > 50 and < 70, $"up the second leg: {at.Y}");
    }

    [Test]
    public static void ForgetsTheSpeedAfterFastTravel()
    {
        var ahead = new LookAhead();
        Drive(ahead, 30);
        var there = ahead.Update(50_000, 0, 0.02);
        Near(50_000, there.X, 1e-6);
    }

    [Test]
    public static void WhatLiesAheadIsReadOnlyWhereItWouldBeKept()
    {
        Check.Equal<double?>(0, LookAhead.Order(0, 500, 1600, 1900));
        Check.Equal<double?>(1, LookAhead.Order(1500, 0, 1600, 1900));
        Check.Equal<double?>(1, LookAhead.Order(1700, 0, 1600, 1900));
        Check.Equal<double?>(null, LookAhead.Order(1950, 0, 1600, 1900));
        Check.Equal<double?>(null, LookAhead.Order(1700, 1700, 1600, 1900));
    }
}
