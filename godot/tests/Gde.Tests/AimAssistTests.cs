using Gde.Combat;
using Gde.Core;
using Gde.Linked.Controls;
using Gde.Ui;

namespace Gde.Tests;

public static class AimAssistTests
{
    private sealed class Wall : ICombatSurroundings
    {
        /// <summary>Everything further east than this is behind a wall.</summary>
        public double At = double.MaxValue;
        public bool WallOnPath(WorldPos from, WorldPos to, out WorldPos where)
        {
            where = to;
            return to.X > At;
        }
    }

    private static AimTarget Man(long id, double x, double y, bool hostile = false) => new(new EntityId(id), x, y, hostile, false);

    private static readonly WorldPos Here = new(0, 0);
    private const double Frame = 1.0 / 60;

    [Test]
    public static void AimingLocksOnTheBestTargetAndTurnsTheCamera()
    {
        var aim = new AimAssist(new Wall());
        AimTarget[] people = [Man(1, 10, 2), Man(2, 10, -2.5, true), Man(3, -10, 0)];
        var pull = aim.Update(Frame, Here, 0, 30, true, 0, false, people);
        Check.Equal(new EntityId(2), aim.Locked!.Value, "the hostile one comes first");
        Check.That(pull < 0, "the camera turns towards it");
        Check.That(Math.Abs(aim.FireAngle(Here, 0, 55, 30, people) - Math.Atan2(-2.5, 10)) < 1e-9, "the shot goes there");
        aim.Update(Frame, Here, 0, 30, false, 0, false, people);
        Check.That(aim.Locked is null, "letting go frees the lock");
    }

    [Test]
    public static void NeverThroughAWallAndNotOutOfRange()
    {
        var aim = new AimAssist(new Wall { At = 5 });
        aim.Update(Frame, Here, 0, 30, true, 0, false, [Man(1, 10, 0)]);
        Check.That(aim.Locked is null, "behind a wall");
        aim = new AimAssist(new Wall());
        aim.Update(Frame, Here, 0, 30, true, 0, false, [Man(1, 40, 0)]);
        Check.That(aim.Locked is null, "too far");
    }

    [Test]
    public static void AFlickAndTheKeySwitchTargets()
    {
        var aim = new AimAssist(new Wall());
        AimTarget[] people = [Man(1, 10, 0), Man(2, 10, 3)];
        aim.Update(Frame, Here, 0, 30, true, 0, false, people);
        Check.Equal(new EntityId(1), aim.Locked!.Value, "the one in the middle");
        aim.Update(Frame, Here, 0, 30, true, AimAssist.FlickPixels + 5, false, people);
        Check.Equal(new EntityId(2), aim.Locked!.Value, "a flick to the right");
        aim.Update(Frame, Here, 0, 30, true, 0, true, people);
        Check.Equal(new EntityId(1), aim.Locked!.Value, "the key goes round");
        aim.Update(1, Here, 0, 30, true, -(AimAssist.FlickPixels + 5), false, people);
        Check.Equal(new EntityId(1), aim.Locked!.Value, "a nudge with nothing beside it is only correcting");
        aim.Update(1, Here, 0, 30, true, -(AimAssist.ReleasePixels + 5), false, people);
        Check.That(aim.Locked is null, "a long sweep with nothing beside it frees the aim");
        aim.Update(Frame, Here, 0, 30, true, 0, false, people);
        Check.That(aim.Locked is null, "and it stays free");
    }

    [Test]
    public static void AFreedAimTakesHoldAgainWhenTheHandRestsOnSomebody()
    {
        var aim = new AimAssist(new Wall());
        AimTarget[] one = [Man(1, 10, 0)];
        aim.Update(Frame, Here, 0, 30, true, 0, false, one);
        aim.Update(Frame, Here, 0, 30, true, AimAssist.ReleasePixels + 5, false, one);
        for (var i = 0; i < 40; i++) aim.Update(Frame, Here, 1.2, 30, true, 0, false, one);
        Check.That(aim.Locked is null, "not while the crosshair is elsewhere");
        aim.Update(Frame, Here, 0, 30, true, 0, false, one);
        Check.Equal(new EntityId(1), aim.Locked!.Value);
    }

    [Test]
    public static void WhenTheTargetIsGoneTheAimDoesNotWanderOnToABystander()
    {
        var aim = new AimAssist(new Wall());
        aim.Update(Frame, Here, 0, 30, true, 0, false, [Man(1, 8, 0, true), Man(2, 10, 1)]);
        aim.Update(Frame, Here, 0, 30, true, 0, false, [Man(2, 10, 1)]);
        Check.That(aim.Locked is null, "a bystander is not taken by itself");
        aim.Update(Frame, Here, 0, 30, true, 0, false, [Man(2, 10, 1), Man(3, 9, -1, true)]);
        Check.Equal(new EntityId(3), aim.Locked!.Value, "the next attacker is");
        aim.Update(Frame, Here, 0, 30, false, 0, false, []);
        aim.Update(Frame, Here, 0, 30, true, 0, false, [Man(2, 10, 1)]);
        Check.Equal(new EntityId(2), aim.Locked!.Value, "a new press aims at anybody");
    }

    [Test]
    public static void UpCloseAndOnAControllerTheHipShotBendsFurther()
    {
        var aim = new AimAssist(new Wall());
        Check.That(Math.Abs(aim.FireAngle(Here, 0, 55, 30, [Man(1, 3, 0.6)]) - Math.Atan2(0.6, 3)) < 0.06, "a person at three metres is hit");
        Check.That(aim.FireAngle(Here, 0, 55, 30, [Man(1, 10, 1.4)], pad: true) > 0.1, "the controller bends further");
        Check.Equal(0.0, aim.FireAngle(Here, 0, 55, 30, [Man(1, 10, 2.0)]), "the mouse needs less");
    }

    [Test]
    public static void FromTheHipAShotBendsOnlyALittle()
    {
        var aim = new AimAssist(new Wall());
        Check.That(Math.Abs(aim.FireAngle(Here, 0, 55, 30, [Man(1, 10, 0.9)]) - 0.07) < 1e-9, "at most about four degrees");
        Check.Equal(0.0, aim.FireAngle(Here, 0, 55, 30, [Man(1, 10, 5)]), "far off the crosshair");
        Check.That(AimAssist.Melee(Here, 0, 1.6, [Man(1, 1, 1)]) is not null, "a swing turns to who stands there");
        Check.That(AimAssist.Melee(Here, 0, 1.6, [Man(1, -1.5, 0)]) is null, "not behind you");
    }

    [Test]
    public static void TheCameraLeansIntoABendOnlyWhenWanted()
    {
        var lean = new CameraLean();
        for (var i = 0; i < 60; i++) lean.Step(LeanKind.Car, i * Frame, 20, 0, Frame, true);
        Check.That(lean.Roll > 0.01, "a right-hand bend");
        for (var i = 0; i < 120; i++) lean.Step(LeanKind.Car, i * Frame, 20, 0, Frame, false);
        Check.Equal(0.0, lean.Roll, "switched off");
    }

    [Test]
    public static void OnlySlowPicturesAreWrittenDownAndNotTooMany()
    {
        var log = new HitchLog(Path.Combine(Directory.CreateTempSubdirectory("gde-hitch").FullName, "haperlog.txt"));
        Check.That(!log.Frame(0.1, DateTime.Now, () => ""), "a tenth of a second is fine");
        for (var i = 0; i < HitchLog.Most + 5; i++) log.Frame(0.3, DateTime.Now, () => $"nr {i}");
        var lines = File.ReadAllLines(log.Path);
        Check.Equal(HitchLog.Most, lines.Length, "a short log");
        Check.That(lines[^1].EndsWith($"nr {HitchLog.Most + 4}", StringComparison.Ordinal), "the newest last");
    }

    [Test]
    public static void TheNewsButtonHasADotOnceForEachVersionWithNews()
    {
        Check.Equal((false, "0.75.0"), WhatsNew.AtStart("", "0.75.0", false, true));
        Check.Equal((true, ""), WhatsNew.AtStart("", "0.75.0", true, true));
        // an update, also over several versions: the dot stays until the news is opened
        Check.Equal((true, "0.75.0"), WhatsNew.AtStart("0.75.0", "0.75.6", true, true));
        Check.Equal((true, "0.75.1"), WhatsNew.AtStart("0.75.1", "0.76.0", false, true));
        Check.Equal((false, "0.75.6"), WhatsNew.AtStart("0.75.6", "0.75.6", true, true));
        Check.Equal((false, "0.76.0"), WhatsNew.AtStart("0.75.6", "0.76.0", true, false));
        Check.Equal((false, "0.75.0"), WhatsNew.AtStart("0.75.0", "dev", true, true));
    }

    [Test]
    public static void TheNewsIsOfExactlyThisVersion()
    {
        const string log = "# x\n## [Unreleased]\n- niet\n\n## [0.76.0] - 2027-01-02\n### Nieuw\n- **Nieuw** ding\n  dat doorloopt\n\n  los\n- tweede\n## [0.75.0]\n- oud\n";
        Check.Equal("Nieuw ding dat doorloopt|tweede", string.Join('|', WhatsNew.For(log, "v0.76.0")));
        Check.Equal("oud", string.Join('|', WhatsNew.For(log, "0.75.0")));
        Check.Equal("oud", string.Join('|', WhatsNew.For(log, "0.75.0-rc1")));
        Check.Equal(0, WhatsNew.For(log, "0.75.6").Count);
        Check.Equal("0.76.0", WhatsNew.Latest(log).Version);
        // the changelog of the repository has lines for its own version
        var root = Path.Combine(RulesSource.Godot, "..");
        Check.That(WhatsNew.For(File.ReadAllText(Path.Combine(root, "CHANGELOG.md")), File.ReadAllText(Path.Combine(RulesSource.Godot, "VERSION")).Trim()).Count > 0, "notes of this version");
    }

    [Test]
    public static void TheNewsCardsAreForWhoPlayedBeforeThemAndOnce()
    {
        Check.That(NewsCards.Due("", "v0.75.0", true), "somebody who comes back");
        Check.That(NewsCards.Due("0.74.1", "0.75.1", false), "an older version was seen");
        Check.That(!NewsCards.Due("", "0.75.0", false), "a first start");
        Check.That(!NewsCards.Due("0.75.0", "0.76.0", true), "already seen");
        Check.That(!NewsCards.Due("", "0.74.1", true), "not released yet");
        Check.That(!NewsCards.Due("0.74.0", "dev", true), "a build from the repository");
        Check.That(NewsCards.Shown("0.75.6", "0.75.6", false), "a release of the cards");
        Check.That(!NewsCards.Shown("0.75.6", "0.76.0", false), "a later release");
    }

    [Test]
    public static void TheTitleStandsAtALowEveningSun()
    {
        foreach (var day in (int[])[1, 10, 20])
        {
            var declination = Gde.Environment.Calendar.SunDeclinationDegrees(day);
            var hour = GoldenHour.Evening(declination);
            Check.That(hour is > 18 and < 22, $"in the evening, day {day}: {hour}");
            Check.That(Math.Abs(Gde.Environment.Sun.ElevationDegrees(hour, declination) - GoldenHour.Elevation) < 0.1, "low sun");
        }
    }

    [Test]
    public static void OneHandPresetsBindEveryKeyOnce()
    {
        var catalog = ActionCatalog.Parse(File.ReadAllText(Path.Combine(RulesSource.Godot, "data-src", "input", "actions.json")));
        foreach (var (id, keys) in OneHandPresets.All)
        {
            var bindings = new Bindings(catalog);
            Check.That(OneHandPresets.Apply(bindings, id), id);
            foreach (var (action, code) in keys)
                Check.That(bindings.Of(action, InputDevice.Keyboard).Any(c => c.ToString() == code), $"{id}: {action} is not on {code}");
        }
    }

    [Test]
    public static void LookingBackHasItsOwnInput()
    {
        var catalog = ActionCatalog.Parse(File.ReadAllText(Path.Combine(RulesSource.Godot, "data-src", "input", "actions.json")));
        var action = catalog.Find("vehicle_lookback")!;
        foreach (var other in catalog.Actions.Where(o => o != action && catalog.Overlap(o.Context, action.Context)))
        {
            Check.That(!other.Keys.Intersect(action.Keys).Any(), $"key shared with {other.Id}");
            Check.That(!other.Pad.Intersect(action.Pad).Any(), $"pad button shared with {other.Id}");
        }
    }
}
