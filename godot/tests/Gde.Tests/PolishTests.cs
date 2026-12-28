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
}
