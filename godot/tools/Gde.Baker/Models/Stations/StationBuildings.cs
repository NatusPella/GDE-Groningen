using System.Text.Json;

namespace Gde.Baker.Models;

/// <summary>herostations_buildings.js and the registry: the station buildings, and every station model by its id.</summary>
internal sealed partial class StationModels : IModelPackage
{
    /// <summary>The style of a station building; Wing is a lower part beside the main body.</summary>
    private sealed record Station(string Wall, string Roof, bool Arch, string Canopy, bool Clock, double Over = 2.4, bool Lantern = false,
        bool Pavilion = false, bool Wing = false);

    public void Register(ModelRegistry models)
    {
        // the ids of the registry: type, a hash of the style and the height
        Canopy(models, "halte-nf0rvp-h30", Shelter);
        Canopy(models, "busoverkapping-nf0rvp-h34", BusShelter);
        Canopy(models, "perrondak-1nfolxl-h54", (b, p) => PlatformRoof(b, p, false));
        Canopy(models, "fietsenstalling-1jyo2r6-h28", (b, p) => BikeStore(b, p, false));
        Canopy(models, "kiosk-nf0rvp-h30", Kiosk);
        Canopy(models, "trappenhuis-nf0rvp-h72", StairTower);
        Canopy(models, "liftkoker-nf0rvp-h36", LiftHead);
        var stucco = new Station("stucco", "hip", true, "none", false);
        Building(models, "streekstation-xa6qf8-h108", stucco);
        Building(models, "streekstation-xa6qf8-h88", stucco);
        Building(models, "streekstation-1ony9pa-h110", new("brick", "gable", true, "cast", true));
        Building(models, "streekstation-11wi9xt-h54", new("render", "flat", false, "steel", false));
        Building(models, "streekstation-1vt9zar-h115", new("brick", "gable", false, "cast", true));
        Building(models, "streekstation-1jxoo3y-h140", new("brick", "gable", true, "cast", true, Lantern: true));
        Building(models, "stationsgebouw-1vfkub4-h129", new("brick", "gable", true, "cast", true, Lantern: true, Pavilion: true));
    }

    private static void Canopy(ModelRegistry models, string id, Action<HeroBuilder, HeroInput> build) => models.Hero("hero:stn-" + id, build, FarCanopy);

    private static void Building(ModelRegistry models, string id, Station style) =>
        models.Hero("hero:stn-" + id, (b, p) => Outline(b, p, style), (b, p) => HeroKit.FarBlock(b, p.Len, p.Wid, p.H, 0.62, 0.34));

    // an L, T or U shaped outline is built as rectangles: the largest is the main body, the others wings under a lower roof
    private static void Outline(HeroBuilder b, HeroInput p, Station style)
    {
        if (!p.P.TryGetProperty("rects", out var rects) || rects.ValueKind != JsonValueKind.Array || rects.GetArrayLength() == 0)
        {
            House(b, p.Len, p.Wid, p.H, style);
            return;
        }
        var limit = p.Wid / 2 + style.Over;
        var i = 0;
        foreach (var r in rects.EnumerateArray())
        {
            double cx = r[0].GetDouble(), cz = r[1].GetDouble(), l = r[2].GetDouble(), w = r[3].GetDouble(), yaw = r[4].GetDouble();
            b.Xf = (cx, cz, Jm.Cos(yaw), Jm.Sin(yaw));
            if (i++ == 0) House(b, l, w, p.H, style with { Over = Math.Max(0, Math.Min(2.4, limit - (cz + w / 2))) });
            else House(b, l, w, p.H * 0.82, style with { Canopy = "none", Over = 0, Clock = false, Lantern = false, Pavilion = false, Wing = true });
        }
        b.Xf = null;
    }

    private static void House(HeroBuilder b, double len, double wid, double h, Station s)
    {
        var (colour, group, trim) = s.Wall switch
        {
            "stucco" => (StationKit.Stucco, Plain, HeroKit.WhiteStone),
            "render" => (StationKit.Render, Plain, StationKit.StuccoWarm),
            _ => (HeroKit.BrickRed, Brick, HeroKit.Stone),
        };
        double hx = len / 2, hz = wid / 2;
        var flat = s.Roof == "flat";
        var rise = flat ? 0.5 : Math.Min(h * 0.4, hz * (s.Roof == "hip" ? 0.9 : 1.0));
        var eave = h - rise - (s.Roof == "gable" ? 0.16 : 0);
        var floors = eave >= 6 ? 2 : 1;
        var floorH = eave / floors;
        var win = new Wall
        {
            W = 1.1, H = Math.Min(2.1, floorH - 1.5), SillH = 0.9, Kind = s.Arch ? Opening.Round : Opening.Flat, Floors = floors,
            Pitch = 2.9, Margin = 1.4, Stone = trim, Color = colour, Group = group,
        };
        var pav = s.Pavilion ? Math.Min(len * 0.38, 18) : 0;
        var wingE = s.Pavilion ? eave * 0.8 : eave;
        var wingF = s.Pavilion ? (int)Math.Max(1, Jm.Round(wingE / floorH)) : floors;
        var wwin = win with { Floors = wingF, H = Math.Min(2.1, wingE / wingF - 1.5) };
        var box = new Box3(Plinth: 0.9, Stone: trim, Color: colour, Group: group);
        var bodies = new List<(Frame? F, List<V2> Wins)[]>();
        if (pav == 0)
        {
            var end = win with { Cols = (int)Math.Max(1, Math.Floor((wid - 1) / 2.8)) };
            bodies.Add(HeroKit.RectBox(b, -hx, hx, -hz, hz, 0, eave, win, win, end, end, box));
        }
        else
        {
            foreach (var side in (ReadOnlySpan<int>)[-1, 1])
            {
                double x0 = side < 0 ? -hx : pav, x1 = side < 0 ? -pav : hx;
                var end = wwin with { Cols = 2 };
                bodies.Add(HeroKit.RectBox(b, x0, x1, -hz, hz, 0, wingE, wwin, wwin, side < 0 ? end : Face.None, side < 0 ? Face.None : end, box));
            }
            var pw = win with { Cols = 3, W = 1.5, H = Math.Min(3.2, floorH - 1.0), Floors = floors };
            bodies.Add(HeroKit.RectBox(b, -pav, pav, -hz, hz, 0, eave, pw, pw, Face.None, Face.None, box));
        }
        // cornices and courses on the long faces
        foreach (var body in bodies)
            for (var k = 0; k < 2; k++)
            {
                if (body[k].F is not { } f) continue;
                var y = k == 0 || pav == 0 ? pav != 0 ? wingE : eave : eave;
                HeroKit.Cornice(b, f, 0, f.Len, y, 0.5, 0.5, trim);
                if (!b.Hero) continue;
                for (var a = 0.4; a < f.Len - 0.4; a += 0.7) b.Fbox(f, a, a + 0.18, y - 0.6, y - 0.05, 0.0, 0.42, trim, Plain, 0.03);
                HeroKit.Band(b, f, 0, f.Len, 1.0, 1.2, 0.08, trim);
                if (s.Wall == "brick") HeroKit.Courses(b, f, 0.2, f.Len - 0.2, 1.3, Math.Min(eave, 3.0), step: 0.9);
            }
        if (b.Hero && pav == 0) // quoins up the four corners
        {
            foreach (var sx in (ReadOnlySpan<int>)[-1, 1])
                foreach (var sz in (ReadOnlySpan<int>)[-1, 1])
                {
                    var i = 0;
                    for (var y = 1.0; y < eave - 0.5; y += 0.45, i++)
                    {
                        var w = i % 2 != 0 ? 0.7 : 0.45;
                        b.Blk(sx * (hx - w / 2 + 0.03), y, sz * (hz - 0.3 + 0.03), w, 0.4, 0.6, 0, trim, Plain, 0.03);
                    }
                }
        }
        // roofs
        var tile = s.Wall == "stucco" ? StationKit.RoofGrey : StationKit.RoofTile;
        if (flat)
        {
            b.Blk(0, eave, 0, len + 0.4, 0.5, wid + 0.4, 0, StationKit.Concrete, Plain);
            b.Blk(hx * 0.4, eave + 0.5, 0, 3.0, h - eave - 0.5, 2.4, 0, StationKit.ConcreteDark, Plain);
        }
        else if (s.Roof == "hip") HeroKit.Hip(b, -hx - 0.45, hx + 0.45, -hz - 0.45, hz + 0.45, eave, rise, tile, group: Tile);
        else if (pav == 0) b.Gable(-hx, hx, -hz, hz, eave, rise, tile, over: 0.4, ribStep: 0.45);
        else
        {
            foreach (var side in (ReadOnlySpan<int>)[-1, 1])
                b.Gable(side < 0 ? -hx : pav, side < 0 ? -pav : hx, -hz, hz, wingE, Math.Min(rise * 0.7, h - wingE - 0.2), tile, over: 0.35, ribStep: 0.45);
            b.Gable(-pav, pav, -hz, hz, eave, rise, tile, alongZ: true, over: 0.35, ribStep: 0.45);
        }
        // chimneys and an optional ridge lantern
        if (!flat)
            foreach (var sx in (ReadOnlySpan<double>)[-0.55, 0.55])
            {
                b.Blk(sx * hx, eave, 0.0, 0.9, h - eave, 0.7, 0, HeroKit.BrickDark, Brick, 0.05);
                b.Blk(sx * hx, h - 0.14, 0.0, 1.05, 0.14, 0.85, 0, StationKit.ConcreteDark, Plain);
            }
        if (s.Lantern && !flat)
        {
            var lh = h - eave - 0.1;
            b.Blk(0, eave + rise * 0.55 - 0.1, 0, 1.6, Math.Min(lh, 1.6), 1.2, 0, colour, group);
        }
        var centre = pav != 0 ? bodies[2] : bodies[0];
        // the doors on the platform and the street side
        if (!s.Wing)
            for (var k = 0; k < 2; k++)
            {
                var f = centre[k].F!;
                var a = f.Len / 2 - 0.9;
                b.Fbox(f, a - 0.25, a + 1.95, 0.9, 3.0, -0.02, 0.2, trim, Plain, 0.03);
                b.Fbox(f, a, a + 1.7, 0.9, 2.9, 0.18, 0.26, HeroKit.Door, Plain, 0.05);
                if (b.Hero)
                {
                    b.Fbox(f, a + 0.82, a + 0.88, 0.95, 2.85, 0.26, 0.3, HeroKit.FrameColour, Plain);
                    b.Fbox(f, a + 0.1, a + 1.6, 2.0, 2.04, 0.26, 0.3, HeroKit.FrameColour, Plain);
                }
                b.Fbox(f, a - 0.6, a + 2.3, 3.0, 3.14, 0.0, 0.9, StationKit.SteelGrey, Metal);
            }
        // the canopy over the platform
        var over = Math.Max(0, s.Over);
        if (s.Canopy != "none" && over >= 0.8)
        {
            var high = Math.Min(3.9, eave - 0.35);
            var low = high - 0.55;
            double x0 = -hx + 0.4, x1 = hx - 0.4;
            StationKit.CanopyDeck(b, x0, x1, hz - 0.1, hz + over, high, low, 0.14, 1.25, 0.62, s.Canopy == "steel" ? StationKit.SteelGrey : StationKit.CastGreen);
            var cols = (int)Math.Max(3, Jm.Round((x1 - x0) / 3.4));
            for (var i = 0; i <= cols; i++)
            {
                var x = x0 + 0.3 + (double)i / cols * (x1 - x0 - 0.6);
                if (s.Canopy == "steel") StationKit.SteelPost(b, x, hz + over - 0.3, 0, low + 0.1);
                else StationKit.CastColumn(b, x, hz + over - 0.3, 0, low + 0.1);
            }
            if (b.Hero && s.Canopy == "cast") StationKit.Truss(b, x0 + 0.3, x1 - 0.3, hz + over - 0.3, low - 0.2, low + 0.04, 1.7);
        }
        else if (over > 0.1) b.Blk(0, 0, hz + over * 0.5, len * 0.5, 0.12, over, 0, StationKit.Concrete, Plain);
        if (s.Clock)
        {
            var f = centre[1].F!;
            HeroKit.Disc(b, f, f.Len / 2, eave - 0.9, 0.55, 0.0, 0.1, HeroKit.White, Plain, b.Sides(20));
            HeroKit.Disc(b, f, f.Len / 2, eave - 0.9, 0.62, -0.02, 0.05, StationKit.SteelGrey, Metal, b.Sides(20));
        }
        var zs = hz + Math.Max(0.3, over) - 0.25; // the platform side prop line: never beyond the canopy reach
        if (b.Hero && !s.Wing)
        {
            foreach (var side in (ReadOnlySpan<int>)[-1, 1]) StationKit.Bench(b, side * hx * 0.5, zs - 0.2, 1.8);
            StationKit.Bin(b, hx * 0.8, zs);
            StationKit.Timetable(b, -hx * 0.25, zs - 0.05);
            StationKit.LampPost(b, hx * 0.65, zs, 4.4, 0.0, 0);
            StationKit.SignBoard(b, -hx * 0.8, zs, 0, 1.4, 0.7);
            StationKit.BikeRack(b, -hx * 0.5, hx * 0.1, -hz - 1.3, 0.4);
            StationKit.BikeRack(b, -hx * 0.5, hx * 0.1, -hz - 2.2, 0.4);
            StationKit.LampPost(b, -hx * 0.55, -hz - 2.5, 4.4, 0.7, Jm.Pi / 2);
        }
        else if (!s.Wing) StationKit.Bench(b, 0, zs - 0.2, 1.8);
    }
}
