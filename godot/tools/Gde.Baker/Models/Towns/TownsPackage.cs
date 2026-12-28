using System.Text.Json;

namespace Gde.Baker.Models;

/// <summary>
/// The large buildings outside the city (herosteden_registry.js): one generator on the real outline (herosteden_core.js) and
/// per kind of building its own extras.
/// </summary>
internal sealed class TownsPackage : IModelPackage
{
    private const int PlainG = HeroBuilder.Plain, TileG = HeroBuilder.Tile;

    public void Register(ModelRegistry models)
    {
        using var data = JsonDocument.Parse(TownData.Json);
        // a few names are used twice: one key, and the footprint of the model says which building it is
        foreach (var named in data.RootElement.Clone().EnumerateArray().Select(TownBuilding.Read).GroupBy(d => d.Slug))
        {
            var rows = named.ToArray();
            var d = rows[0];
            TownBuilding Of(HeroInput p) => rows.Length == 1 ? d : rows.MinBy(r => Math.Abs(r.Len - p.Len) + Math.Abs(r.Wid - p.Wid))!;
            Action<HeroBuilder, TownContext>? extras = d.Arch switch
            {
                "toren" or "strook" => TownExtras.Flat,
                "theater" => TownExtras.Theater,
                "kantoor" => TownExtras.Office,
                "ziekenhuis" => TownExtras.Hospital,
                "school" => TownExtras.School,
                "winkelcentrum" => TownExtras.Shop,
                "fabriek" => TownExtras.Factory,
                "keuken" => TownExtras.Kitchen,
                "hotel" => TownExtras.Hotel,
                "sporthal" => TownExtras.Sport,
                _ => null,
            };
            if (extras is null) continue;
            models.Hero("hero:steden-" + d.Slug, (b, p) => Ring(b, Of(p), extras), (b, p) => Far(b, Of(p)));
        }
    }

    private static void Far(HeroBuilder b, TownBuilding d) => TownKit.FarRing(b, d.Local, d.H, d.Look.WallColour, d.Look.Group);

    private static void Ring(HeroBuilder b, TownBuilding d, Action<HeroBuilder, TownContext> extras)
    {
        var look = d.Look;
        var raw = look.Raw;
        var pitched = TownRoof.IsPitched(d.Roof) && d.RoofPlan.ValueKind == JsonValueKind.Object;
        var hmax = raw.Str("roofAt") == "hmax";
        var height = pitched ? d.Roof.Num("ridge")!.Value : hmax ? d.HMax : d.H;
        var outline = b.Hero || d.Local.Count <= 24 ? d.Local : TownKit.SimplifyRing(d.Local, raw.Num("l1Tol") ?? 2.5, 4);
        var ring = TownKit.EdgesOf(outline);
        var top = pitched ? d.Roof.Num("eave")!.Value : raw.Num("mainH") ?? (hmax ? d.HMax : height);
        var wallTop = top - look.Parapet;
        var gwin = raw.Get("gwin");
        var hasGwin = gwin.ValueKind != JsonValueKind.Undefined;
        // window budget: a building with more bays than maxWin gets wider bays
        double bays = 0;
        foreach (var e in ring.Edges)
            bays += e.Len - e.A0 < (b.Hero ? raw.Num("minWin") ?? 2.4 : raw.Num("l1MinWin") ?? 4.5)
                ? 0
                : Math.Max(1, Math.Floor((e.Len - e.A0 - look.WindowMargin) / look.WindowPitch));
        var estimate = bays * Math.Max(1, look.Floors - 1 + (hasGwin ? 1 : 0.5));
        var budget = Math.Max(1, estimate / (raw.Num("maxWin") ?? 420));
        var coarse = b.Hero ? Math.Sqrt(budget) : Math.Max(1.9, Math.Sqrt(estimate / 190));
        var upperH = wallTop - look.Ground - look.Plinth;
        var nUp = Math.Max(1, look.Floors - 1);
        var colour = look.WallColour;
        Wall Windows(double h, double floors)
        {
            var fl = b.Hero ? floors : Math.Max(1, Math.Ceiling(floors / 2));
            return new Wall
            {
                W = look.WindowW,
                H = Math.Min(h * (b.Hero ? 1 : 1.4), upperH / Math.Max(1, fl) - 0.5),
                SillH = look.WindowSill,
                Kind = look.WindowKind,
                Margin = look.WindowMargin,
                Pitch = look.WindowPitch * coarse,
                Floors = (int)fl,
                Color = colour,
            };
        }
        var levels = new List<TownLevel>();
        var clerestory = raw.Num("clerestory") ?? 0;
        if (clerestory != 0)
        {
            var cy = wallTop - clerestory - 0.3;
            levels.Add(new(0, cy, new Wall { Plain = true, Color = colour }, raw.Num("cladding") ?? 0));
            levels.Add(new(cy, wallTop, new Wall
            {
                W = look.WindowPitch * coarse * 0.8, H = clerestory - 0.3, SillH = 0.15, Pitch = look.WindowPitch * coarse, Floors = 1, Color = colour,
                Margin = 0.6,
            }));
        }
        else if (look.Ground > 0.5 && look.Floors > 1)
        {
            Wall below;
            if (gwin.ValueKind == JsonValueKind.String) below = new Wall { Plain = true, Color = colour };
            else if (hasGwin)
            {
                var pitch = gwin.Num("pitch") is { } given && given != 0 ? given : 4;
                below = new Wall
                {
                    W = gwin.Num("w") ?? 1.2,
                    H = gwin.Num("h") ?? 2.2,
                    SillH = gwin.Num("sillH") ?? 0.9,
                    Margin = gwin.Num("margin") ?? 1.0,
                    Pitch = pitch * coarse,
                    Floors = 1,
                    Color = gwin.Int("color") ?? colour,
                };
            }
            else below = Windows(Math.Min(look.WindowH + 0.6, look.Ground - 0.6), 1);
            levels.Add(new(0, look.Ground + look.Plinth, below));
            var upper = raw.Get("upperPlain");
            levels.Add(upper.ValueKind == JsonValueKind.Object
                ? new(look.Ground + look.Plinth, wallTop, new Wall { Plain = true, Color = upper.Int("color") }, upper.Num("ribs") ?? 0)
                : new(look.Ground + look.Plinth, wallTop, Windows(look.WindowH, nUp)));
        }
        else levels.Add(new(0, wallTop, Windows(look.WindowH, look.Floors)));
        TownKit.WallShell(b, ring, levels, colour, look.Group, look.Plinth, look.PlinthColour, b.Hero && look.BandEvery != 0 ? look.Band : null,
            b.Hero ? raw.Num("minWin") ?? 2.4 : Math.Max(raw.Num("l1MinWin") ?? 4.5, raw.Num("minWin") ?? 0));
        var awnings = raw.Get("awnings");
        if (b.Hero && awnings.ValueKind == JsonValueKind.Object)
            foreach (var e in ring.Edges)
                if (e.Len > 6) TownKit.Awnings(b, e.F, e.A0 + 0.5, e.Len - 0.5, look.Ground + look.Plinth - 0.5, awnings);
        // floor bands
        if (b.Hero && look.BandEvery != 0)
        {
            var fh = upperH / nUp;
            foreach (var e in ring.Edges)
                if (e.Len - e.A0 > 0.3)
                    for (var k = look.BandEvery; k < nUp; k += look.BandEvery)
                        HeroKit.Band(b, e.F, e.A0, e.Len, look.Ground + look.Plinth + k * fh - 0.07, look.Ground + look.Plinth + k * fh + 0.07, 0.08, look.Band);
        }
        // roof deck and parapet
        TownKit.RoofDeck(b, ring, wallTop - 0.3, 0.35, look.RoofColour);
        TownKit.Parapet(b, ring, wallTop, look.Parapet, raw.Int("parapetColor") ?? colour, look.Group, look.CopingColour);
        var wings = pitched
            ? TownRoof.Add(b, d, top, raw.Int("roofTile") ?? (look.Group == 1 ? HeroKit.TileColour : 0x6d7378), look.Group == 1 ? TileG : PlainG)
            : 0;
        extras(b, new TownContext(d, ring, height, wallTop, upperH, nUp, look.WindowPitch * coarse, wings > 0));
    }
}
