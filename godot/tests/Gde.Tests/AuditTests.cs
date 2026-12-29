using System.Numerics;
using Gde.Linked.Audit;

namespace Gde.Tests;

/// <summary>The checks of the visual audit on cases that are known to be wrong, and on their right counterparts.</summary>
public static class AuditTests
{
    private static List<AuditHit> Hits(Action<List<AuditHit>> check)
    {
        var hits = new List<AuditHit>();
        check(hits);
        return hits;
    }

    private static AuditCar Car(double x, double y, double heading = 0, double height = 0, bool driven = true) =>
        new(1, "politie", x, y, height, heading, 2.3, 0.95, true, false, false, driven);

    [Test]
    public static void Two_police_cars_inside_each_other_are_found()
    {
        var hit = Hits(h => AuditChecks.Overlaps([Car(100, 100), Car(101.5, 100.4, 0.3)], h));
        Check.Equal("overlap", hit.Single().Kind);
        // bumper to bumper, side by side in the next lane, and one on the viaduct above the other
        Check.Equal(0, Hits(h => AuditChecks.Overlaps([Car(100, 100), Car(104.7, 100)], h)).Count);
        Check.Equal(0, Hits(h => AuditChecks.Overlaps([Car(100, 100), Car(100, 102.2)], h)).Count);
        Check.Equal(0, Hits(h => AuditChecks.Overlaps([Car(100, 100), Car(100, 100, height: 6)], h)).Count);
    }

    [Test]
    public static void Floating_and_sunken_things_are_found()
    {
        Func<double, double, double, double> ground = (_, _, _) => 2;
        var hits = Hits(h => AuditChecks.Heights([Car(0, 0, height: 3), Car(9, 0, height: 1), Car(18, 0, height: 2.1)],
            [new AuditFigure(1, 0, 5, 3, 0, true, true), new AuditFigure(2, 0, 6, 8, 0, true, false)], ground, h));
        Check.Equal("floating,sunk,floating", string.Join(',', hits.Select(h => h.Kind)));
    }

    [Test]
    public static void A_person_leaning_thirty_degrees_in_the_lift_is_found()
    {
        var hits = Hits(h => AuditChecks.Leaning([new AuditFigure(1, 0, 0, 0, 30 * Math.PI / 180, true, false),
            new AuditFigure(2, 1, 0, 0, 8 * Math.PI / 180, true, true), new AuditFigure(3, 2, 0, 0, 1.4, false, false)], h));
        Check.Equal("30°", hits.Single().Detail);
    }

    [Test]
    public static void Traffic_in_the_water_or_beside_the_road_is_found()
    {
        var hits = Hits(h => AuditChecks.OffRoad([Car(0, 0), Car(10, 0), Car(20, 0), Car(30, 0, driven: false)],
            (x, _) => x == 0, (x, _, _) => x == 20, h));
        Check.Equal("water,offroad", string.Join(',', hits.Select(h => h.Kind)));
    }

    [Test]
    public static void A_camera_in_the_ground_or_in_a_house_is_found()
    {
        Check.Equal("underground", AuditChecks.Camera(0, 0, 1, 2, false, false, 3)!.Value.Detail);
        Check.Equal("building", AuditChecks.Camera(0, 0, 4, 2, true, false, 3)!.Value.Detail);
        Check.That(AuditChecks.Camera(0, 0, 4, 2, true, true, 3) is null, "indoors with the player");
        Check.That(AuditChecks.Camera(0, 0, 20, 2, true, false, 3) is null, "above the roof");
    }

    [Test]
    public static void A_gantry_beside_its_lanes_is_found()
    {
        // two lanes, travel towards north
        var gantry = new AuditGantry(100, 100, 0, 1, 4.9);
        Check.Equal("gantry", AuditChecks.Gantry(gantry, 109, 100)!.Value.Kind);
        Check.That(AuditChecks.Gantry(gantry, 101, 130) is null, "over its road");
    }

    // a flat square of two triangles
    private static IEnumerable<AuditTriangle> Square(float x, float height, bool road) =>
    [
        new(new(x - 2, height, -2), new(x + 2, height, -2), new(x + 2, height, 2), road),
        new(new(x - 2, height, -2), new(x + 2, height, 2), new(x - 2, height, 2), road),
    ];

    [Test]
    public static void Grey_verge_geometry_over_a_driving_lane_is_found()
    {
        LanePoint[] lane = [new(0, 0, 1), new(10, 0, 1)];
        var hits = Hits(h => AuditChecks.LaneCover(lane,
            [.. Square(0, 1.02f, true), .. Square(0, 1.3f, false), .. Square(10, 1.02f, true), .. Square(10, 1.04f, false), .. Square(10, 7, false)], h));
        Check.Equal("lane", hits.Single().Kind);
        Check.Equal(0.0, hits[0].X);
    }

    private static byte[] Picture(int width, int height, Func<int, int, byte> grey)
    {
        var rgb = new byte[width * height * 3];
        for (var y = 0; y < height; y++)
        for (var x = 0; x < width; x++)
            rgb.AsSpan((y * width + x) * 3, 3).Fill(grey(x, y));
        return rgb;
    }

    [Test]
    public static void Black_white_and_pink_screens_are_found()
    {
        Check.Equal("black", AuditScreen.Blank(Picture(16, 9, (_, _) => 0)));
        Check.Equal("white", AuditScreen.Blank(Picture(16, 9, (_, _) => 255)));
        var pink = Picture(16, 9, (_, _) => 90);
        for (var i = 0; i < 12; i++) (pink[i * 3], pink[i * 3 + 1], pink[i * 3 + 2]) = (255, 0, 255);
        Check.Equal("material", AuditScreen.Blank(pink));
        Check.That(AuditScreen.Blank(Picture(16, 9, (x, _) => (byte)(x * 15))) is null, "an ordinary picture");
    }

    [Test]
    public static void Near_identical_pictures_hash_near_and_others_far()
    {
        var slope = AuditScreen.Hash(Picture(90, 80, (x, _) => (byte)(x * 2)), 90, 80);
        var lighter = AuditScreen.Hash(Picture(90, 80, (x, _) => (byte)(x * 2 + 3)), 90, 80);
        var mirrored = AuditScreen.Hash(Picture(90, 80, (x, _) => (byte)(200 - x * 2)), 90, 80);
        Check.Equal(0, AuditScreen.Distance(slope, lighter));
        Check.Equal(64, AuditScreen.Distance(slope, mirrored));
    }

    [Test]
    public static void A_flickering_surface_is_found_and_movement_is_not()
    {
        var still = Picture(32, 18, (_, _) => 100);
        var flash = Picture(32, 18, (x, _) => (byte)(x < 4 ? 180 : 100));
        Check.That(AuditScreen.Flicker(still, flash, still) > AuditScreen.FlickerLimit, "to and fro");
        Check.Equal(0.0, AuditScreen.Flicker(still, flash, flash));
    }

    [Test]
    public static void Overlapping_and_clipped_text_is_found()
    {
        var hits = Hits(h => AuditScreen.Texts([new("Opdracht", 10, 10, 200, 30, 1, false), new("Melding", 60, 15, 200, 30, 1, false),
            new("Buiten", 1900, 10, 200, 30, 2, false), new("Afgekapt", 10, 500, 50, 20, 2, true), new("Menu", 10, 10, 200, 30, 3, false)], 1920, 1080, h));
        Check.Equal("uioverlap,clipped,clipped", string.Join(',', hits.Select(h => h.Kind)));
    }

    [Test]
    public static void Only_what_lasts_two_samples_counts_except_what_stands_still()
    {
        var confirmer = new Confirmer();
        var car = new AuditHit("overlap", 100, 100, 0, "a + b");
        var gantry = new AuditHit("gantry", 0, 0, 0, "9 m");
        List<AuditHit> first = [car, gantry], second = [car], third = [];
        confirmer.Judge(first);
        Check.Equal("gantry", first.Single().Kind);
        confirmer.Judge(second);
        Check.Equal(1, second.Count);
        confirmer.Judge(third);
        confirmer.Judge(first = [car]);
        Check.Equal(0, first.Count);
    }

    [Test]
    public static void Findings_count_once_per_place_and_are_written_with_coordinates()
    {
        var findings = new AuditFindings(key => key);
        var first = findings.Add(new("overlap", 101, 200, 0, "a + b"), "rijden", 5);
        Check.That(first is not null, "new");
        first!.Picture = "frames/000005.jpg";
        Check.That(findings.Add(new("overlap", 103, 201, 0, "a + b"), "rijden", 6) is null, "same place");
        Check.That(findings.Add(new("overlap", 203, 201, 0, "a + b"), "rijden", 7) is not null, "elsewhere");
        var report = findings.Write(60, 10, 3, 12);
        Check.That(report.Contains("101, 200") && report.Contains("2×") && report.Contains("(frames/000005.jpg)"), report);
    }

    [Test]
    public static void Thinning_drops_the_same_view_and_keeps_findings_places_and_screens()
    {
        var thinner = new Thinner();
        Check.Equal((KeepReason?)KeepReason.Place, thinner.Judge(0, 0, 0, 0, "", KeepReason.Activity, false));
        Check.That(thinner.Judge(1, 5, 5, 0.1, "", KeepReason.Activity, false) is null, "the same place");
        Check.That(thinner.Judge(2, 500, 5, 0, "", KeepReason.Activity, false) is null, "a new place that looks the same");
        Check.Equal((KeepReason?)KeepReason.Screen, thinner.Judge(0, 0, 0, 0, "menu", KeepReason.Screen, false));
        Check.That(thinner.Judge(0, 0, 0, 0, "menu", KeepReason.Screen, false) is null, "the same menu");
        Check.Equal((KeepReason?)KeepReason.Finding, thinner.Judge(0, 0, 0, 0, "", KeepReason.Activity, true));
    }

    [Test]
    public static void The_review_pack_takes_findings_first_and_four_to_a_sheet()
    {
        var kept = Enumerable.Range(0, 30).Select(i => new KeptFrame($"{i}.jpg", i % 10 == 9 ? KeepReason.Finding : KeepReason.Place, "plek", "Stad", i, 0, i)).ToList();
        var sheets = ReviewPack.Plan(kept, 2);
        Check.Equal(2, sheets.Count);
        Check.Equal("9.jpg,19.jpg,29.jpg", string.Join(',', sheets[0].Take(3).Select(f => f.File)));
        var list = ReviewPack.Checklist(key => key, sheets);
        Check.That(list.Contains("blad-002.jpg") && list.Contains("12. audit.check.12"), list);
    }
}
