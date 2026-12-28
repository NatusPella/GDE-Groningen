using System.Text.Json;

namespace Gde.Baker.Interiors;

/// <summary>
/// `Gde.Baker interior-check trace.jsonl`: holds the C# port against what the JavaScript game made of the same buildings
/// (tools/interior-bake/trace.mjs). Every ported part adds its comparison here.
/// </summary>
internal static class Check
{
    private sealed class Tally
    {
        private readonly SortedDictionary<string, (int Right, int Wrong, string? First)> _parts = [];

        public void Add(string part, bool right, Func<string> detail)
        {
            var (ok, wrong, first) = _parts.GetValueOrDefault(part);
            if (right) ok++;
            else
            {
                wrong++;
                first ??= detail();
            }
            _parts[part] = (ok, wrong, first);
        }

        public int Report()
        {
            foreach (var (part, (ok, wrong, first)) in _parts)
                Console.WriteLine($"{part}: {ok} equal, {wrong} different{(first is null ? "" : "\n    " + first)}");
            return _parts.Values.Any(p => p.Wrong > 0) ? 1 : 0;
        }
    }

    public static int Run(string file)
    {
        var tally = new Tally();
        var shapes = new Shapes();
        Spots? spots = null;
        foreach (var text in File.ReadLines(file))
        {
            using var json = JsonDocument.Parse(text);
            var root = json.RootElement;
            if (root.TryGetProperty("math", out var math)) Math_(tally, math);
            else if (root.TryGetProperty("built", out var built))
                spots = new Spots(root.GetProperty("game").GetString()!, built.EnumerateArray().Select(t => t.GetString()!).ToHashSet(StringComparer.Ordinal));
            else if (root.TryGetProperty("shapes", out var all)) Shapes_(tally, all, shapes);
            else
            {
                Building_(tally, root, spots!);
                if (spots is not null) Spots_(tally, root, spots);
                if (Has(root, "record", out var record)) Records_(tally, Convert.FromBase64String(record.GetString()!), root.GetProperty("plan"), shapes);
            }
        }
        return tally.Report();
    }

    private static void Math_(Tally tally, JsonElement rows)
    {
        foreach (var r in rows.EnumerateArray())
        {
            double x = r[0].GetDouble(), y = r[1].GetDouble();
            void Same(string part, double want, double got) =>
                tally.Add(part, BitConverter.DoubleToInt64Bits(want) == BitConverter.DoubleToInt64Bits(got), () => $"x={x} y={y}: {want:R} / {got:R}");
            Same("math sin", r[2].GetDouble(), Fdlibm.Sin(x));
            Same("math cos", r[3].GetDouble(), Fdlibm.Cos(x));
            Same("math atan2", r[4].GetDouble(), Fdlibm.Atan2(y, x));
            tally.Add("math String", r[5].GetString() == Js.Num(x), () => $"{r[5].GetString()} / {Js.Num(x)}");
            var rounded = Js.Round(x * 20) / 20;
            tally.Add("math String", r[6].GetString() == Js.Num(rounded), () => $"{r[6].GetString()} / {Js.Num(rounded)}");
        }
    }

    private static bool Has(JsonElement e, string name, out JsonElement value) =>
        e.TryGetProperty(name, out value) && value.ValueKind != JsonValueKind.Null;

    private static double Num(JsonElement e, string name) => Has(e, name, out var v) && v.ValueKind == JsonValueKind.Number ? v.GetDouble() : 0;
    private static string? Text(JsonElement e, string name) => Has(e, name, out var v) && v.ValueKind == JsonValueKind.String ? v.GetString() : null;

    private static Pt Point(JsonElement p) => new(p[0].GetDouble(), p[1].GetDouble());

    internal static Building ReadBuilding(JsonElement e) => new()
    {
        Pts = e.GetProperty("pts").EnumerateArray().Select(Point).ToArray(),
        Sd = Has(e, "sd", out var sd) ? Point(sd) : null,
        Type = Text(e, "type"),
        Name = Text(e, "name"),
        Landmark = Text(e, "landmark"),
        ShopFrontType = Text(e, "shopFront"),
        H = Num(e, "h"),
        Hm = Num(e, "hm"),
        Lv = Num(e, "lv"),
        Year = Num(e, "year"),
        Vo = Num(e, "vo"),
        Bk = Text(e, "bk"),
        Mon = e.GetProperty("mon").GetBoolean(),
        Gid = (long)Num(e, "gid"),
        Hsrc = Text(e, "hsrc"),
        HasHm = Has(e, "hasHm", out var hasHm) && hasHm.GetBoolean(),
        Ug = Has(e, "ug", out var ug) ? (int)ug.GetDouble() : null,
        Lift = Num(e, "lift"),
        Her = Has(e, "her", out var her) && her.GetBoolean(),
        HasTint = Has(e, "tint", out var tint) && tint.GetBoolean(),
        HandMade = Has(e, "handMade", out var handMade) && handMade.GetBoolean(),
    };

    internal static Entrance ReadEntrance(JsonElement e) => new()
    {
        Edge = new Edge(Num(e, "ax"), Num(e, "ay"), Num(e, "tx"), Num(e, "ty"), Num(e, "nx"), Num(e, "ny"), Num(e, "len")),
        C = Num(e, "c"),
        W = Num(e, "w"),
        H = Num(e, "h"),
        Shop = Has(e, "shop", out var shop) && shop.GetBoolean(),
        FloorH = Num(e, "floorH"),
        Floors = (int)Num(e, "floors"),
        Depth = Num(e, "depth"),
        Archetype = Text(e, "archetype"),
        DoorColor = (int)Num(e, "doorColor"),
        FrameColor = (int)Num(e, "frameColor"),
        Windows = Has(e, "windows", out var w)
            ? w.EnumerateArray().Select(q => new FacadeWindow(Num(q, "c"), Num(q, "w"), Num(q, "y0"), Num(q, "y1"))).ToArray()
            : [],
        Synth = Has(e, "synth", out var synth) && synth.GetBoolean(),
        Look = Has(e, "look", out var look) ? new PaneKey(Num(look, "K"), (int)Num(look, "kind"), (int)Num(look, "wd"), (int)Num(look, "hd")) : null,
    };

    private static bool SameBox(JsonElement want, Box got) =>
        Num(want, "u0") == got.U0 && Num(want, "u1") == got.U1 && Num(want, "v0") == got.V0 && Num(want, "v1") == got.V1;

    private static bool SameDoor(Entrance want, Entrance got) =>
        want with { Windows = [] } == got with { Windows = [] };

    private static Box ReadBox(JsonElement e) => new(Num(e, "u0"), Num(e, "u1"), Num(e, "v0"), Num(e, "v1"));

    private static DressInput ReadLayout(JsonElement l) => new(
        ReadBox(l.GetProperty("hall")),
        Has(l, "door", out var door) ? Num(door, "w") : 0,
        l.GetProperty("walls").EnumerateArray().Select(ReadBox).ToList(),
        l.GetProperty("items").EnumerateArray().Select(i => new Piece(Text(i, "type")!, Num(i, "u"), Num(i, "v"), Num(i, "w"), Num(i, "d"), Num(i, "h"),
            (int)Num(i, "face"), Has(i, "solid", out var s) && s.GetBoolean(), !string.IsNullOrEmpty(Text(i, "tag")))).ToList(),
        Has(l, "rooms", out var rooms) ? rooms.EnumerateArray().Select(r => (ReadBox(r), Text(r, "role") ?? "")).ToList() : []);

    private static void Dress_(Tally tally, JsonElement plan, JsonElement dress, Func<string> where)
    {
        var hall = ReadBox(plan.GetProperty("hall"));
        var door = plan.GetProperty("door");
        var windows = LayoutGeometry.FacadeWindows(hall, Num(door, "w"),
            plan.GetProperty("windows").EnumerateArray().Select(q => new FacadeWindow(Num(q, "c"), Num(q, "w"), Num(q, "y0"), Num(q, "y1"))).ToList(), Num(plan, "doorC"));
        var want = dress.GetProperty("wins").EnumerateArray().Select(w => new HallWindow(Num(w, "u0"), Num(w, "u1"), Num(w, "sill"), Num(w, "top"), w.GetProperty("shop").GetBoolean(), Num(w, "v0"))).ToList();
        tally.Add("hall windows", want.SequenceEqual(windows), where);

        var input = ReadLayout(plan.GetProperty("layout"));
        var levels = new[] { "laag", "middel", "hoog" };
        for (var i = 0; i < levels.Length; i++)
        {
            var got = Dressing.Dress(input, new DressContext(Text(plan, "kind")!, Text(plan, "sub"), (uint)Num(plan, "seed"), (int)Num(plan, "era"), levels[i], windows));
            var expected = dress.GetProperty("levels")[i].EnumerateArray().Select(d => new Trinket(Num(d, "u0"), Num(d, "u1"), Num(d, "v0"), Num(d, "v1"), Num(d, "y0"), Num(d, "y1"), (int)Num(d, "color"), (int)Num(d, "grp"), Text(d, "tag")!)).ToList();
            var n = 0;
            while (n < Math.Min(got.Count, expected.Count) && got[n] == expected[n]) n++;
            tally.Add("dressing", n == got.Count && n == expected.Count, () => $"{where()} {levels[i]} at {n}: {expected.ElementAtOrDefault(n)} / {got.ElementAtOrDefault(n)}");
        }
    }

    // the furniture of every level, in the order of the record: the ids of the shapes must be those of the script
    private static void Records_(Tally tally, byte[] record, JsonElement plan, Shapes shapes)
    {
        // only the ground floor and the etage have their layout in the trace
        var layouts = new List<JsonElement> { plan.GetProperty("layout") };
        if (Has(plan.GetProperty("layout"), "upper", out var upper) && Has(plan, "stairs", out _)) layouts.Add(upper);
        var levels = Levels(record);
        for (var l = 0; l < layouts.Count && l < levels.Count; l++)
        {
            var accent = (int)Num(layouts[l].GetProperty("palette"), "accent");
            var k = 0;
            foreach (var i in layouts[l].GetProperty("items").EnumerateArray())
            {
                var item = new FurnitureItem(Text(i, "type")!, Num(i, "u"), Num(i, "v"), Num(i, "w"), Num(i, "d"),
                    Has(i, "h", out var h) ? h.GetDouble() : null, Has(i, "y0", out var y0) ? y0.GetDouble() : null,
                    Has(i, "color", out var color) ? (int)color.GetDouble() : null, Has(i, "glass", out var glass) && glass.ValueKind == JsonValueKind.True,
                    Has(i, "double", out var twice) && twice.ValueKind == JsonValueKind.True, Text(i, "tag") ?? "", Has(i, "solid", out var solid) && solid.GetBoolean());
                var got = shapes.Of(item, accent, Text(plan, "kind")!, Text(plan, "sub"), k);
                var want = k < levels[l].Count ? levels[l][k].Id : 0;
                tally.Add("shape id (ground floor and etage)", got == want, () => $"{item}: {want} / {got}");
                k++;
            }
        }
    }

    // the items of every level of a record (building.mjs record and writeLevel)
    private static List<List<(string Type, ulong Id)>> Levels(byte[] record)
    {
        using var r = new BinaryReader(new MemoryStream(record));
        string Str() => System.Text.Encoding.UTF8.GetString(r.ReadBytes(r.ReadUInt16()));
        void Skip(int n) => r.BaseStream.Position += n;
        for (var i = 0; i < 4; i++) Str();
        Skip(4 + 6 * 8 + 4);
        Skip(r.ReadByte() * 9);
        var result = new List<List<(string, ulong)>>();
        for (int n = r.ReadUInt16(); n > 0; n--)
        {
            Skip(3);
            Str();
            Skip(10 + 3 * 4 + 1 + 3 + 1);
            Skip(r.ReadByte() * 10);
            for (int rooms = r.ReadByte(); rooms > 0; rooms--) { Str(); Skip(8); }
            var items = new List<(string, ulong)>();
            for (int count = r.ReadUInt16(); count > 0; count--)
            {
                var type = Str();
                items.Add((type, r.ReadUInt64()));
                Skip(13);
            }
            result.Add(items);
            for (int people = r.ReadByte(); people > 0; people--) { Str(); Skip(5); }
            for (int use = r.ReadUInt16(); use > 0; use--) { Str(); Skip(8); Str(); }
            Skip(r.ReadByte() * 4);
            Skip(r.ReadByte() * 16);
            if (r.ReadByte() != 0) Skip(12);
        }
        return result;
    }

    // shapes.bin holds centimetres: compare as the file would be written
    private static void Shapes_(Tally tally, JsonElement all, Shapes mine)
    {
        static short Cm(double v) => (short)Math.Max(-32767, Math.Min(32767, Js.Round(v * 100)));
        foreach (var pair in all.EnumerateArray())
        {
            var id = ulong.Parse(pair[0].GetString()!);
            if (!mine.All.TryGetValue(id, out var parts)) continue;
            var want = pair[1].EnumerateArray().Select(b => (Cm(b[0].GetDouble()), Cm(b[1].GetDouble()), Cm(b[2].GetDouble()), Cm(b[3].GetDouble()), Cm(b[4].GetDouble()), Cm(b[5].GetDouble()), b[6].GetInt32(), b[7].GetInt32()));
            var got = parts.Select(p => (Cm(p.A0), Cm(p.A1), Cm(p.C0), Cm(p.C1), Cm(p.Y0), Cm(p.Y1), p.Color, p.Group));
            tally.Add("shape boxes", want.SequenceEqual(got), () => $"shape {id}: {pair[1]} / {string.Join(' ', parts)}");
        }
    }

    // the places of a building: asked again here instead of taken from the trace
    private static void Spots_(Tally tally, JsonElement root, Spots spots)
    {
        var b = ReadBuilding(root.GetProperty("b"));
        var where = () => $"gid {b.Gid} ({b.Type})";
        var entrance = Has(root, "entrance", out var e) && e.ValueKind == JsonValueKind.Object ? ReadEntrance(e) : null;
        var want = Has(root, "spot", out var s) ? new Kind(Text(s, "kind")!, Text(s, "sub")) : (Kind?)null;
        var got = entrance is null ? null : spots.SpotFor(b.Pts, entrance.Edge);
        tally.Add("spot", want == got, () => $"{where()}: {want} / {got}");
        var shop = Text(root, "shop");
        (Pt, Pt)? front = entrance is null ? null : (new Pt(entrance.Edge.Ax, entrance.Edge.Ay), new Pt(double.NaN, double.NaN));
        var type = spots.ShopTypeFor(b.Pts, front);
        tally.Add("shop type of the facade", shop == type, () => $"{where()}: {shop} / {type}");
        Pt? point = Has(root, "place", out var p) ? new Pt(Num(p, "x"), Num(p, "y")) : null;
        var mine = spots.PlacePointFor(b.Pts);
        tally.Add("place point of the facade", point == mine, () => $"{where()}: {point} / {mine}");
    }

    private static void Building_(Tally tally, JsonElement root, Spots spots)
    {
        var b = ReadBuilding(root.GetProperty("b"));
        var noFacade = Has(root, "entrance", out var e) && e.ValueKind == JsonValueKind.False;
        var drawn = e.ValueKind == JsonValueKind.Object ? ReadEntrance(e) : null;
        FacadeCheck.Run(tally.Add, root, b, spots, () => $"gid {b.Gid} ({b.Type})");
        Kind? spot = Has(root, "spot", out var s) ? new Kind(Text(s, "kind")!, Text(s, "sub")) : null;
        var plan = root.GetProperty("plan");
        var where = () => $"gid {b.Gid} ({b.Type})";

        if (Has(root, "synth", out var synth))
        {
            Entrance?[] made = [HallFinder.SynthEntrance(b), HallFinder.SynthEntrance(b, true), HallFinder.SynthEntranceBest(b, 6, 8)];
            for (var i = 0; i < made.Length; i++)
            {
                var want = synth[i];
                var got = made[i];
                if (want.ValueKind == JsonValueKind.Null || got is null)
                {
                    tally.Add("synth door", want.ValueKind == JsonValueKind.Null && got is null, where);
                    continue;
                }
                tally.Add("synth door", SameDoor(ReadEntrance(want.GetProperty("en")), got), () => $"{where()}: {want.GetProperty("en")} / {got}");
                var hall = HallFinder.FindHall(b.Pts, Frame.Of(got.Edge, got.C), 3, 3, 0.7);
                var expected = want.GetProperty("hall");
                tally.Add("synth hall", expected.ValueKind == JsonValueKind.Null ? hall is null : hall is { } h && SameBox(expected, h),
                    () => $"{where()}: {expected} / {hall}");
            }
        }

        if (Has(root, "dress", out var dress)) Dress_(tally, plan, dress, where);

        LayoutCheck.Run(tally.Add, root, b, drawn, spot, noFacade, where);

        var shell = Planner.Plan(b, drawn, spot, noFacade);
        var ok = plan.GetProperty("ok").GetBoolean();
        var why = Text(plan, "why");
        // a layout that fails comes after the hall: the shell is right when it got that far
        tally.Add("plan accepted", shell.Ok == (ok || why == "layout"), () => $"{where()}: {why ?? "ok"} / {shell.Why ?? "ok"}");
        if (!ok)
        {
            if (why != "layout") tally.Add("plan reason", shell.Why == why, () => $"{where()}: {why} / {shell.Why}");
            return;
        }
        if (!shell.Ok) return;
        tally.Add("plan kind", Text(plan, "kind") == shell.Kind.Id && Text(plan, "sub") == shell.Kind.Sub,
            () => $"{where()}: {Text(plan, "kind")}/{Text(plan, "sub")} / {shell.Kind}");
        tally.Add("plan hall", SameBox(plan.GetProperty("hall"), shell.Hall), () => $"{where()}: {plan.GetProperty("hall")} / {shell.Hall}");
        var door = plan.GetProperty("door");
        tally.Add("plan door", Num(door, "w") == shell.DoorWidth && Num(door, "h") == shell.DoorHeight && Num(plan, "height") == shell.Height,
            () => $"{where()}: {door} {Num(plan, "height")} / {shell.DoorWidth} {shell.DoorHeight} {shell.Height}");
        var f = plan.GetProperty("frame");
        tally.Add("plan frame", new Frame(Num(f, "ox"), Num(f, "oy"), Num(f, "tx"), Num(f, "ty"), Num(f, "nx"), Num(f, "ny")) == shell.Frame,
            () => $"{where()}: {f} / {shell.Frame}");
        tally.Add("plan seed", Num(plan, "seed") == shell.Seed, () => $"{where()}: {Num(plan, "seed")} / {shell.Seed}");
        tally.Add("plan texts", Text(plan, "info") == shell.Info && Text(plan, "label") == shell.Label && Text(plan, "style") == shell.Style,
            () => $"{where()}: {Text(plan, "label")} {Text(plan, "style")} / {shell.Label} {shell.Style}");
        var profile = plan.GetProperty("profile");
        var mine = Profile.Of(b, drawn);
        tally.Add("plan profile",
            Text(profile, "type") == mine.Type && Num(profile, "tijdperk") == mine.Era && Num(profile, "lagen") == mine.Floors &&
            Num(profile, "oppervlak") == mine.Area && Num(profile, "woningen") == mine.Homes && Text(profile, "bouwvorm") == mine.Form,
            () => $"{where()}: {profile} / {mine}");
    }
}
