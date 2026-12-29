using Gde.Combat;
using Gde.Core;
using Gde.Linked.Controls;
using Gde.Linked.Map;
using Gde.Linked.Menu;
using Gde.Linked.Settings;
using Gde.Police;
using Gde.Saving;
using Gde.Settings;
using Gde.Trucking;
using Gde.Vehicles;

namespace Gde.Tests;

public static class ParityTests
{
    private static readonly PlayerId One = new(1), Two = new(2);

    private static ActionCatalog Catalog() => ActionCatalog.Parse(File.ReadAllText(Path.Combine(RulesSource.Godot, "data-src", "input", "actions.json")));

    private static string Codes(Bindings b, string action) => string.Join(' ', b.Of(action, InputDevice.Keyboard));

    [Test]
    public static void ASituationWithoutItsOwnKeyFollowsTheOneItCameFrom()
    {
        var b = new Bindings(Catalog());
        Check.Equal(Codes(b, "vehicle_gas"), Codes(b, "air_forward"));
        b.Rebind("vehicle_gas", InputCode.Parse("key:T")!.Value);
        Check.Equal("key:T", Codes(b, "air_forward"), "flying follows the car");
        Check.That(!Codes(b, "phone_toggle").Contains("key:T"), "who had the key lost it");
        Check.That(!b.Chosen(InputDevice.Keyboard).ContainsKey("air_forward"), "nothing extra stored for who chose nothing");

        b.Rebind("air_forward", InputCode.Parse("key:Y")!.Value);
        Check.Equal("key:T", Codes(b, "vehicle_gas"), "an own choice leaves the car alone");
        b.Rebind("vehicle_gas", InputCode.Parse("key:U")!.Value);
        Check.Equal("key:Y", Codes(b, "air_forward"), "an own choice stays");

        // a key that the other situation already uses is not taken over: no key does two things in the air
        var pad = new Bindings(Catalog());
        pad.Rebind("foot_run", InputCode.Parse("pad:rt")!.Value);
        Check.That(!pad.Of("air_fast", InputDevice.Pad).Intersect(pad.Of("air_forward", InputDevice.Pad)).Any(), "one key, one thing");
    }

    [Test]
    public static void SavedKeysComeBackWithTheirSituation()
    {
        var profile = new InputProfile(Catalog());
        profile.Bindings.Rebind("air_up", InputCode.Parse("key:R")!.Value);
        var other = new InputProfile(Catalog());
        Check.That(other.Read(profile.Write()), "read");
        Check.Equal("key:R", Codes(other.Bindings, "air_up"));
        Check.Equal(Codes(new Bindings(Catalog()), "vehicle_handbrake"), Codes(other.Bindings, "vehicle_handbrake"));
    }

    [Test]
    public static void TheKeyListHasEveryAction()
    {
        var catalog = Catalog();
        var glyphs = new Glyphs(new Bindings(catalog), () => InputDevice.Keyboard, () => PadLayout.Letters);
        var list = KeyOverview.Build(catalog, glyphs, k => k.Id);
        Check.Equal(catalog.Actions.Count, list.Sum(g => g.Actions.Count));
        Check.That(list.Any(g => g.Actions.Contains(("input.action.route_goal", "5"))), "the key of an action is shown");
    }

    [Test]
    public static void TheErrorReportHidesWhoAndWhere()
    {
        var lines = Enumerable.Range(0, 100).Select(i => $"regel {i}").Append(@"C:\Users" + @"\proefpersoon\spel\x.cs: proefpersoon 192.168.1.20:4000").ToList();
        var shown = ErrorReport.Clean(lines, "proefpersoon");
        Check.Equal(ErrorReport.Lines, shown.Count);
        Check.Equal(@"C:\Users\~\spel\x.cs: ~ x.x.x.x", shown[^1]);
    }

    [Test]
    public static void ConesOnlyWhileTheySearchAndOnlyTheNearest()
    {
        var units = Enumerable.Range(1, 8).Select(i => new MapUnit((9 - i) * 10, 0, 0, PoliceUnitKind.Patrol)).ToList();
        var seen = new List<MapUnit>();
        PoliceCones.Nearest(units, PolicePhase.Chase, 0, 0, seen);
        Check.Equal(0, seen.Count);
        PoliceCones.Nearest(units, PolicePhase.Search, 0, 0, seen);
        Check.Equal(PoliceCones.Most, seen.Count);
        Check.That(seen.Select(u => u.X).SequenceEqual([10, 20, 30, 40, 50]), "nearest first");
        Check.That(PoliceCones.Of(PoliceUnitKind.Helicopter).Range > PoliceCones.Of(PoliceUnitKind.Foot).Range, "a helicopter sees further");
    }

    [Test]
    public static void RealHoursAreTwiceAsLong()
    {
        var t = new Tachograph { Scale = 2 };
        for (var i = 0; i < Tachograph.DriveMax + 100; i++) t.Tick(1, 10, RestSpot.None);
        Check.That(!t.Forced && !t.DayOver, "no break yet");
    }

    [Test]
    public static void SettingsFromTheOldGameAreTakenOver()
    {
        var read = JsSettings.Apply(new Gde.Settings.GameSettings(),
            new Dictionary<string, string> { ["gde-settings"] = """{"drunkFx":"mild","levendeVignetten":false,"parkeerbeleid":false,"truckRealistic":true,"voetbalIndeling":"klassiek"}""" });
        Check.That(read is { DrunkFx: Gde.Settings.DrunkEffects.Mild, LivingScenes: false, PaidParking: false, TruckRealistic: true, ClassicFootball: true }, "taken over");
    }

    [Test]
    public static void BloodCanBeSwitchedOffEverywhereItIsShown()
    {
        var off = JsSettings.Apply(new Gde.Settings.GameSettings(), new Dictionary<string, string> { ["gde-settings"] = """{"gore":false}""" });
        Check.That(!off.Gore && new Gde.Settings.GameSettings().Gore, "on by default, a refusal comes along");
        Check.Equal(default(GorePlan), CombatMath.Gore(HitTier.Overrun, true, false, false));
        var rider = CombatMath.Rider(20, 20, false, false);
        Check.That(rider is { Blood: 0, Spray: 0, Damage: > 0 }, "the fall stays, the blood goes");
        // every place that draws a hit on a body, or blood indoors and on animals, asks the player's choice
        var game = string.Join('\n', RulesSource.Files("src/Gde.Game", "*.cs").Select(File.ReadAllText));
        foreach (System.Text.RegularExpressions.Match call in System.Text.RegularExpressions.Regex.Matches(game, @"_effects\.BodyHit\([^\r\n]*"))
            Check.That(call.Value.Contains("ShowGore") || call.Value.Contains("injury.Tier"), call.Value);
        foreach (var wired in new[] { "ShowViolence = _combat!.ShowGore", "Wildlife.Gore = _combat?.ShowGore", "_cyclists.Handle(down, _combat?.ShowGore", "_cyclists.ClearBlood()", "_combat.ShowGore = settings.Gore" })
            Check.That(game.Contains(wired), wired);
    }

    [Test]
    public static void MoreThanEightGamesStayAndComeBack()
    {
        var folder = Directory.CreateTempSubdirectory("gde-many").FullName;
        var store = new SaveStore(folder);
        var (game, _) = SavingSupport.Game(1);
        for (var i = 0; i < 30; i++) Check.Equal(WriteStatus.Ok, store.Write(store.FreeSlot(), game, $"spel {i}"));
        Check.Equal(30, new SaveStore(folder).List().Count);
    }
}
