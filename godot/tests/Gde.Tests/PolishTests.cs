using Gde.Ui;

namespace Gde.Tests;

/// <summary>The small things a player notices: the body that is badly hurt.</summary>
public static class PolishTests
{
    [Test]
    public static void TheHeartOnlyBeatsWhenBadlyHurtAndFasterNearDeath()
    {
        int Beats(double health)
        {
            var pulse = new LowHealthPulse();
            var beats = 0;
            for (var i = 0; i < 600; i++)
                if (pulse.Step(health, 1 / 60.0).Heart) beats++;
            return beats;
        }

        Check.Equal(0, Beats(25), "beats at a quarter");
        Check.That(Beats(20) > 0, "no heartbeat at 20");
        Check.That(Beats(2) > Beats(20), "the heart does not speed up");
    }

    [Test]
    public static void HealingFadesTheDrainAway()
    {
        var pulse = new LowHealthPulse();
        for (var i = 0; i < 120; i++) pulse.Step(5, 1 / 60.0);
        Check.That(pulse.Level > 0.7, $"level {pulse.Level}");
        for (var i = 0; i < 180; i++) pulse.Step(100, 1 / 60.0);
        Check.Equal(0.0, pulse.Level);
    }

    [Test]
    public static void TheMorningCardTellsWhatTheDayBrings()
    {
        var me = ActivityBed.One;
        var notices = new Gde.Linked.Progress.Notices(null!, key => key.Id switch
        {
            "incidents.morning.today" => "vandaag {0}",
            "incidents.morning.coming" => "straks {0}",
            _ => key.Id,
        }) { Me = me };
        notices.Observe(new Gde.Incidents.MorningCard(me, Gde.Environment.Calendar.OntzetDay, 0, false));
        var line = notices.Lines.Single();
        Check.That(line.Contains("vandaag env.day.") && line.Contains("straks env.day."), line);
    }

    [Test]
    public static void TheMapOpensWithYouAndYourGoalInView()
    {
        var (x, y, scale) = MapOpenView.Fit(0, 0, 4000, 1000, 1920, 1080, 2, 0.01);
        foreach (var (px, py) in new[] { (0.0, 0.0), (4000.0, 1000.0) })
        {
            var (sx, sy) = (960 + (px - x) * scale, 540 + (py - y) * scale);
            Check.That(sx is > 40 and < 1880 && sy is > 110 and < 990, $"{px},{py} lands on {sx:0},{sy:0}");
        }
        Check.Equal(2.0, MapOpenView.Fit(0, 0, 60, 0, 1920, 1080, 2, 0.01).Scale, "a near goal does not zoom out");
    }

    [Test]
    public static void KnockingThingsOverPaysALittleAndNeverMoreThanTheCeiling()
    {
        Check.Equal(3L, Gde.Breakables.KnockOverPay.Worth(Gde.World.InstanceKind.Bench));
        Check.Equal(0L, Gde.Breakables.KnockOverPay.Worth(Gde.World.InstanceKind.Tree), "a tree pays nothing");
        var table = new GuestActionTests.Table();
        var wallet = table.Game.Economy.Wallet;
        var before = wallet.Balance(table.Guest);
        for (var i = 0; i < 20; i++)
            table.Game.Simulation.Publish(new Gde.Breakables.PropBroken(i, default, 5, Gde.World.InstanceKind.Bench, table.Guest));
        table.Run(1);
        Check.Equal(before + Gde.Breakables.KnockOverPay.Ceiling, wallet.Balance(table.Guest), "a ceiling per player");
    }

    [Test]
    public static void ANameStaysReadableFarAndSmallCloseBy()
    {
        double Pixels(double distance) => 0.192 * 1080 / (2 * distance * Math.Tan(Math.PI * 70 / 360)) * LabelScale.Factor(distance, 70, 1080, 0.192);
        Check.That(Math.Abs(Pixels(2) - LabelScale.MaxPixels) < 0.01, $"close {Pixels(2)}");
        Check.That(Math.Abs(Pixels(200) - LabelScale.MinPixels) < 0.01, $"far {Pixels(200)}");
        Check.Equal(LabelScale.MaxLetters, LabelScale.Short(new string('a', 60)).Length);
    }

    [Test]
    public static void AMarkerNeverGrowsOverTheViewCloseBy()
    {
        double Pixels(double distance) => 0.384 * 1080 / (2 * distance * Math.Tan(Math.PI * 65 / 360)) * LabelScale.Marker(distance, 65, 1080, 0.384);
        Check.That(Math.Abs(Pixels(2) - LabelScale.MarkerShare * 1080) < 0.01, $"close {Pixels(2)}");
        Check.Equal(1.0, LabelScale.Marker(30, 65, 1080, 0.384), "far off it keeps its own size");
    }
}
