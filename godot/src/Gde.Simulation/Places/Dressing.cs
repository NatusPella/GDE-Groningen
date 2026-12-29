namespace Gde.Places;

/// <summary>A thing or a person of a dressed mission spot, metres along and to the side of the spot.</summary>
/// <summary><see cref="Text"/> is the text key of what a banner says.</summary>
public readonly record struct DressItem(string Kind, double Along, double Side, double Angle = 0, double Up = 0, string? Text = null);

/// <summary>
/// What stands round a mission spot (game/js/missiedecor.js): only during these stages of that mission. Fixed, so
/// every player sees the same.
/// </summary>
public sealed record Dressing(string Mission, int FirstStage, int LastStage, double X, double Y, DressItem[] Props, DressItem[] People, string Banner = "square")
{
    /// <summary>True where the plan lands on a crossing: what would stand on a road moves to the side of it.</summary>
    public bool OffRoad { get; init; }

    public bool Shows(string mission, int stage) => mission == Mission && stage >= FirstStage && stage <= LastStage;

    /// <summary>
    /// The nearest place to a spot where something may stand, looking in rings of a metre and a half; null when there
    /// is none within reach.
    /// </summary>
    public static (double X, double Y)? Beside(double x, double y, Func<double, double, bool> free, double reach = 18)
    {
        for (var r = 0.0; r <= reach; r += 1.5)
            for (var k = 0; k < (r == 0 ? 1 : 16); k++)
            {
                var (px, py) = (x + Math.Cos(k * Math.Tau / 16) * r, y + Math.Sin(k * Math.Tau / 16) * r);
                if (free(px, py)) return (px, py);
            }
        return null;
    }

    public (double X, double Y) Spot(double x, double y, in DressItem item) => (x + item.Along, y + item.Side);

    /// <summary>
    /// Where the whole set fits off the carriageway as it was drawn: the nearest shift and quarter turn at which every
    /// thing and person has its own room free. Null if there is no such square within reach.
    /// </summary>
    public (double X, double Y, double Turn)? Square(Func<double, double, bool> free, double reach = 75)
    {
        for (var r = 0.0; r <= reach; r += 3)
            for (var k = 0; k < (r == 0 ? 1 : 24); k++)
            for (var quarter = 0; quarter < 4; quarter++)
            {
                var at = (X: X + Math.Cos(k * Math.Tau / 24) * r, Y: Y + Math.Sin(k * Math.Tau / 24) * r, Turn: quarter * Math.PI / 2);
                bool Fits(DressItem item)
                {
                    var (x, y) = Turned(at.X, at.Y, at.Turn, item);
                    var room = item.Kind switch { "spandoek" => 2.5, "kraam" => 2, "jurytafel" => 1.8, _ => 0.6 };
                    return free(x, y) && free(x + room, y) && free(x - room, y) && free(x, y + room) && free(x, y - room);
                }
                if (Props.All(Fits) && People.All(Fits)) return at;
            }
        return null;
    }

    public static (double X, double Y) Turned(double x, double y, double turn, in DressItem item) =>
        (x + item.Along * Math.Cos(turn) - item.Side * Math.Sin(turn), y + item.Along * Math.Sin(turn) + item.Side * Math.Cos(turn));

    private static DressItem[] Row(string kind, int count, double along, double side, double step) =>
        Enumerable.Range(0, count).Select(i => new DressItem(kind, along + i * step, side)).ToArray();

    private static DressItem[] Ring(string kind, int count, double radius) => Enumerable.Range(0, count)
        .Select(i => new DressItem(kind, Math.Cos(i * Math.Tau / count) * radius, Math.Sin(i * Math.Tau / count) * radius, i * Math.Tau / count + Math.PI / 2)).ToArray();

    private static readonly DressItem[] Harbour =
        [new("kist", 6, -8.5, 0.3), new("kist", 7.4, -9.4, 0.9), new("kist", 5, 9, -0.4), new("ton", -6.5, 8.2), new("ton", -5.4, 9), new("ton", 9, 7.8)];

    private static readonly DressItem[] Dockers = [new("kijker", 12, -10, Math.PI / 2), new("kijker", 12.9, -9.1, Math.PI / 2 + 0.5)];

    private static readonly DressItem[] StripThings =
        [new("tractor", -9, 6.5, 1.2), new("baal", 4, -7.5, 0.3), new("baal", 5.1, -8.3, 1.1), new("baal", 4.5, -7.9, 2, 0.9), new("kist", -3.5, -6, -0.3), new("ton", 8.5, 6)];

    private static readonly DressItem[] StripPeople = [new("kijker", 2.5, 4, -Math.PI / 2), new("kijker", 3.6, 5.2, -Math.PI / 2 - 0.4)];

    private static Dressing TestField(int stage, double x, double y) => new("M30", stage, stage, x, y,
        [new("kist", 4.5, 4, 0.4), new("ton", 5.2, 4.9), new("vaandel", 6, -4.2), new("spandoek", 8, 0)],
        [new("speler", 5.6, 3, -0.6)], "test");

    // what stands round the spot of a small story, by the kind of place (#955); nothing within four metres of the marker
    private static readonly (DressItem[] Props, DressItem[] People) Wad = (
        [new("kist", 5.5, -5, 0.3), new("ton", 6.6, -4.2), new("baal", -5, 5.5, 0.8)], [new("kijker", 6.5, 5, -2.2)]);
    private static readonly (DressItem[] Props, DressItem[] People) Market = (
        [new("kraam", 8, -7.5, -0.3), new("kist", 5.5, -6, 0.5), new("ton", -5.5, 6)], [new("kijker", 7.5, -5.5, 1.6), new("kijker", 6, 6.5, -1.9)]);
    private static readonly (DressItem[] Props, DressItem[] People) Street = (
        [new("bank", 6, -6, 0.4), new("kist", -5, 5, -0.4), new("ton", 7, 5.5)], [new("kijker", 6.5, -4.5, 2.1), new("kijker", -5.5, -5, 0.8)]);
    private static readonly (DressItem[] Props, DressItem[] People) Village = (
        [new("bank", 6, 6, -0.4), new("baal", -5.5, -5, 0.2), new("baal", -6.4, -5.6, 1.1), new("kist", 7, -5)], [new("kijker", 5.5, 4.5, -2.4)]);

    private static Dressing Side(string mission, double x, double y, (DressItem[] Props, DressItem[] People) set) =>
        new(mission, 1, 2, x, y, set.Props, set.People);

    public static readonly Dressing[] All =
    [
        // the queue outside the counter hall
        new("M03", 1, 2, 108, 108, [new("bank", 6, -5.5, 0.3), new("bank", 8, 5.5, -0.3), new("ton", 5, 6.5)],
            [.. Row("kijker", 4, 5, -7, 1.3), new("kijker", 7, 6.5, -2)]),
        // the terrace party where the drive starts
        new("M05", 1, 1, -111.34, 46.83, [new("jurytafel", 7, -5), new("kraam", 9, 6, 0.3), new("vaandel", -6, 6)],
            [new("kijker", 6, -3.8, 2), new("kijker", 8, -3.6, 1.2), new("kijker", 7.5, 4.2, -1.8)]),
        // the back streets of the job
        new("M06", 3, 4, 54.35, 764.56, [new("kist", 4.5, -4.5, 0.4), new("kist", 5.6, -5, -0.3), new("ton", -4.5, 4.5)], [new("kijker", 7, 5, -2.4)]),
        new("M06", 11, 12, 86.56, 818.57, [new("kist", 4.5, 4.5, -0.4), new("ton", 5.5, 5.2), new("baal", -5, -4.5, 0.6)], [new("kijker", -6, 5, -0.9)]),
        // the delivery door
        new("M08", 1, 1, -289.25, -106.7, [new("kist", 5, -4.5, 0.2), new("kist", 6.2, -4.8, 0.8), new("ton", 5.5, 5), new("bank", -6, 4)],
            [new("kijker", 7, 3.5, -2.6), new("kijker", -5.5, -4.5, 0.7), new("zwaaien", 3.8, 1.4, Math.PI)]),
        // at the last salt kettle the captain has a farmer to talk to (#963); he himself is in layers.json
        new("M11", 9, 9, 350, -23770, [new("baal", -2.4, 4.8, 0.4)], [new("kijker", 0.1, 4.6, 2.9)]),
        // the start of the ride at the farm shop
        new("M16", 1, 1, 31565.25, 7784.85, [new("kraam", 7.5, -6.5, -0.2), new("baal", 5, 6.5, 0.4), new("baal", 6, 7.2, 1.2), new("kist", -5, -5.5)],
            [new("kijker", 6.5, -5, 1.6), new("kijker", -6, 5, -1)]),
        // the party waiting on the square at the end of the drive
        new("M23", 7, 7, 188.69, 65.04, [new("vaandel", 8, -7), new("vaandel", 8, 7), new("kraam", 9, -9, -0.2)],
            [.. Ring("juichen", 8, 9)]),
        new("M24", 1, 1, 205.43, 49.3, [new("jurytafel", 6, 5, Math.PI), new("bank", 7, -5.5, 0.3), new("ton", -5, 5)],
            [new("kijker", 6.5, 3.8, -2), new("kijker", -6, -4, 0.6), new("kijker", 8, -3.5, 2.4)]),
        new("M25", 1, 1, -289.25, -106.7, [new("kist", 4.5, -5, 0.3), new("kraam", 8, 6, 0.3), new("ton", -5.5, -4.5)],
            [new("kijker", 7, -4, 2.3), new("kijker", 6, 4.5, -2)]),
        Side("snackbaroverlast", 100, 76, Street),
        Side("picknickgans", -637.7, -380, Village),
        Side("trouwfoto", 200.4, 122.7, Street),
        Side("vismarktkat", 17, 276, Market),
        Side("hangendekeuken", 19302.3, -11408.3, Village),
        Side("schansbeleg", 42532.8, 22763.5, Village),
        Side("kwelderselfie", -349.6, -17247.3, Wad),
        Side("kanoinhaven", -18545.6, -12276, Wad),
        Side("havenmeeuw", 23721.5, -12992.4, Wad),
        Side("veenwagen", 21138.8, 12265.1, Village),
        Side("zernikeusb", -1973.8, -2227.4, Street),
        Side("stationskoffer", -38.5, 1009.3, Street),
        Side("pauwbijnienoord", -12272, 6362.7, Village),
        Side("koefietspad", -4610.7, 2154.9, Village),
        Side("aakerkklok", -195.1, 379.5, Street),
        Side("wadfles", 773.5, -23769, Wad),
        Side("wadklomp", -17942.7, -12859.1, Wad),
        Side("wadeenden", -23982.3, -20425.2, Wad),
        Side("wadlamp", -23316.3, -19433.4, Wad),
        Side("wadsok", -14321, -20427.5, Wad),
        Side("wadbel", 793.8, -23747, Wad),
        Side("hogbeschuit", 2718.5, -20573.5, Market),
        Side("hogtoeter", -7170, -15821.6, Market),
        Side("hograsnaam", 20216.2, 15334.1, Market),
        Side("hogbrug", 30563.8, 31436.2, Market),
        Side("hogproef", 26720.4, 24968.1, Market),
        Side("hogronde", 7097.4, -20931.6, Market),
        Side("stkaasweger", -8, 246, Street),
        Side("stwoonboot", -278, -201.1, Street),
        Side("stspandoek", 1711.6, 1410.5, Street),
        Side("stzonnewijzer", 261.5, -200.9, Street),
        Side("stlampionnen", 1375.4, -521, Street),
        Side("strondleiding", 178.7, 80, Street),
        Side("wkkloostertuin", -7088.7, -4018.5, Village),
        Side("wktoerclub", -10716.1, -2819.3, Village),
        Side("wkmolen", -20002.7, 8689, Village),
        Side("wkstilleles", 7633.7, 12224.9, Village),
        Side("wkcourgette", 4692.9, 8714.8, Village),
        Side("wkvlieger", 2721, -2419, Village),
        // the stunt arena on the Grote Markt
        new("M01", 1, 1, 168.69, 70.04, [.. Ring("dranghek", 12, 14), new("spandoek", 0, -17)],
            [new("kijker", 0, -12.3, 1.57), new("kijker", -10, 7.2, -0.9), new("kijker", 9, 8.6, -2.2)], "arena"),
        // the platform of the steam train
        new("M19", 1, 2, 21726.5, 12340.85,
            [new("bank", 6, -8.5), new("bank", 10, -8.5), new("bank", 14, -8.5), new("perronbord", 4.5, -9.6), new("vaandel", 16, 9), new("vaandel", 16, -9)],
            [new("kijker", 8, 7.5, -1.6), new("kijker", 12, 8.6, -1.4), new("kijker", 3, -8, 1.4), .. Row("kijker", 8, -4, 10, 2.5)]),
        // the re-enactment at Bourtange
        new("M20", 1, 12, 42400.47, 22844.48,
            [new("tent", 9, -9.5, -0.25), new("tent", 13, 8.5, 0.35), new("kanon", 7.5, 7.6, -0.15), new("kanon", 8.5, -6.4, 0.2),
                new("vaandel", 5.5, 9.4), new("vaandel", 15, -7.2), new("kist", 11, 4.8, 0.4), new("ton", 11.8, 5.6), new("spandoek", 16.5, 0)],
            [new("speler", 6.8, 6, -0.5), new("speler", 7.4, 5, -0.3), new("speler", 9, 6.6, -0.6), new("speler", 9.8, 5.2, -0.2),
                .. Row("kijker", 3, 13.5, -11, 1.2), .. Row("kijker", 3, 13.5, 11, 1.2)], "siege"),
        // the yard of Tinus' barn
        new("M22", 2, 3, -10482.8, -3167.02,
            [new("tractor", -7.5, 7, 1.2), new("baal", 6, -7.5, 0.3), new("baal", 7, -8.4, 1.1), new("baal", 6.4, -8, 2, 0.9), new("kist", -4.5, -5.8, -0.3),
                new("kist", -5.2, -6.6, 0.4), new("ton", -6, 5.4), new("bank", -3, 6.2, -1.2)],
            [new("kijker", -4, 4.8, 1.1), new("kijker", -4.8, 5.6, 1.3), new("kijker", 4.5, 5.6, -1.4)]),
        // the square at the Oosterpoort where the hijacked tanker ends up, seen coming from the east
        new("M07", 4, 4, 621.49, 662.56,
            [new("jurytafel", -10, 0), new("kraam", -8, 9.5, -0.3), new("kraam", -11.5, 10.5, -0.1), new("kraam", -8, -9.5, 0.3),
                new("kraam", -11.5, -10.5, 0.1), new("vaandel", -14, 6), new("vaandel", -14, -6), new("spandoek", -17, 0)],
            [new("kijker", -11.3, 1.3), new("kijker", -11.3, 0), new("kijker", -11.3, -1.3), new("kijker", -9, 8.2, -1.7),
                .. Ring("kijker", 16, 9).Select(p => p with { Along = p.Along - 12 })]) { OffRoad = true },
        // the square with the jury and the stalls
        new("M26", 1, 12, 188.69, 65.04,
            [new("jurytafel", 10, 0, Math.PI), new("kraam", 8, -9.5, -0.3), new("kraam", 11.5, -10.5, -0.1), new("kraam", 8, 9.5, 0.3),
                new("kraam", 11.5, 10.5, 0.1), new("vaandel", 14, -6), new("vaandel", 14, 6), new("spandoek", 17, 0)],
            [new("kijker", 11.3, -1.3, Math.PI), new("kijker", 11.3, 0, Math.PI), new("kijker", 11.3, 1.3, Math.PI), new("kijker", 9, -8.2, 1.4),
                .. Ring("kijker", 16, 9).Select(p => p with { Along = p.Along + 12 })]),
        // the quay of the Eemshaven, where the night starts and where it ends
        new("M13", 0, 1, 18936.66, -25197.9, Harbour, Dockers),
        new("M13", 5, 5, 18948.66, -25237.9, Harbour, Dockers),
        // beside Roelfien's strip: at the plane, and with the public where she lands
        new("M15", 1, 1, 30029.6, 1524.6, StripThings, StripPeople),
        new("M15", 3, 3, 30102.5, 1836.2, [.. StripThings, new("spandoek", 11, 3.5)], [.. StripPeople, .. Row("kijker", 10, -5, 9, 1.9)], "welcome"),
        // the temporary home at the Pruimenhof
        new("M28", 2, 2, 12304, -12722,
            [new("kist", 4.5, 3.6, 0.3), new("kist", 5.4, 4.4, -0.4), new("bank", 6, -4.5, 0.2), new("spandoek", 9, 0)],
            [new("kijker", 5, -1.6, Math.PI), new("kijker", 6.5, 2.2, Math.PI), new("kijker", 7.2, -3.2, Math.PI), new("kijker", 4, 5.6, -1.2)], "interim"),
        // the party on the yard when Willemien is home again
        new("M29", 1, 3, 12071, -12647,
            [new("jurytafel", 6, -3, Math.PI), new("jurytafel", 7.6, 3.6, Math.PI), new("bank", 4.5, -7, 1.4), new("vaandel", 9, -7), new("vaandel", 9, 7), new("spandoek", 12, 0)],
            [new("kijker", 5.2, 0.4, Math.PI), new("kijker", 6.4, -5.2, 1.2), new("kijker", 7, 5.6, -1.3),
                .. Ring("kijker", 10, 7).Select(p => p with { Along = p.Along + 8 })], "home"),
        // the test siege of cardboard, flour and pigeons: at the three bastions and after each scene
        TestField(2, 42468, 22640), TestField(4, 42505, 22712), TestField(6, 42574, 22729), TestField(8, 42580, 22889),
        TestField(10, 42375, 22792), TestField(12, 42490, 22868),
        // the snack wagon open on the rampart at the very end
        new("M30", 13, 13, 42470, 22800,
            [new("bank", 4.5, -4, 1.2), new("bank", 6.2, 4.4, -1.2), new("ton", 5, 1.6), new("kist", 7.4, -1.2, 0.3), new("vaandel", 9, -6.4), new("vaandel", 9, 6.4), new("spandoek", 11, 0)],
            [new("kijker", 5.2, -2.4, 2.5), new("kijker", 6.6, 3, -2.4), new("kijker", 7.6, -4.8, 0.6), new("kijker", 4.2, 3.4, -2.6), new("kijker", 8.4, 2.2, -3), new("kijker", 6, -6, 1.2)], "feast"),
    ];
}

/// <summary>What a door shows of the building behind it (game/js/interior_door_cue.js).</summary>
public readonly record struct DoorCue(bool Glow, bool? OpenSign)
{
    /// <summary>A home has no sign, and shows nothing while it is shut.</summary>
    public static DoorCue? For(bool home, bool enterable) =>
        home && !enterable ? null : new DoorCue(enterable, home ? null : enterable);
}
