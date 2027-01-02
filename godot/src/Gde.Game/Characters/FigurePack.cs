using System.IO.Compression;
using System.Numerics;
using System.Text;
using System.Text.Json;

namespace Gde.Game.Characters;

/// <summary>Triangles of a skinned figure: per vertex 3 position floats (bind space), 4 bones, 4 weights and 4 colour floats (CUSTOM2 of character.gdshader).</summary>
public sealed record FigureMesh(float[] Positions, float[] Bones, float[] Weights, float[] Colors, int[] Indices);

/// <summary>A run of triangles of one source: "head", "body", "hair" or the id of a garment.</summary>
public readonly record struct FigureChunk(string Source, int FirstVertex, int Vertices, int FirstIndex, int Indices);

public sealed record Figure(FigureMesh Mesh, FigureChunk[] Chunks);

/// <summary>Where a held thing goes: the bone that carries it and the move from the space of the thing to bind space.</summary>
public readonly record struct Grip(int Bone, Func<float, float, float, (float X, float Y, float Z)> Place);

/// <summary>The fixed clothes of one person of the story or the police.</summary>
public sealed record CastFigure(bool Female, string Head, string HairStyle, int Skin, int Hair, bool Capped, string? Cap, float Height, string? Speaker, bool Stubble = false);

/// <summary>
/// All clothes of the JavaScript game as baked by tools/wardrobe-bake (data-src/wardrobe/figures.bin.gz), and the
/// assembly of one figure out of them: head, body under the clothes, every worn piece and the hair. No engine calls.
/// </summary>
public sealed class FigurePack
{
    public const int Levels = 3;
    private const int Colour = 0, Skin = 1, Hair = 2, UnderTop = 3, UnderLow = 4;
    // the cap the hair of a head is pushed into (modularpeople.js capFrame, CAP_INNER and capRimDy)
    private const float CapWide = 0.128f, CapHigh = 0.13f, BeanieHigh = 0.15f, CapDeep = 0.122f, CapInner = 0.82f, CapCrown = 0.087f, RimMid = -0.005f, RimTilt = 0.025f;

    private readonly record struct Range(int Offset, int Vertices, int Indices);
    private sealed record Group(int Flag, int[] Values);
    private sealed class Item
    {
        public required string Slot;
        public required string[] Colors;
        public string? Hold, Cap;
        public required Group[] Groups;
        // rig, key ("variant" or "variant@head"), colour, level
        public required Dictionary<string, int[][]>[] Meshes;
    }

    private readonly byte[] _blob;
    private readonly float _scale;
    private readonly Range[] _meshes;
    private readonly Dictionary<string, Item> _items = new(StringComparer.Ordinal);
    private readonly Group[] _bodyGroups, _hairGroups, _figureGroups;
    private readonly int[][] _body = new int[2][];
    private readonly Dictionary<string, byte[]?[]>[] _covers = new Dictionary<string, byte[]?[]>[2];
    private readonly Dictionary<string, (string Head, int[] Meshes)>[] _hair = new Dictionary<string, (string, int[])>[2];
    private readonly Dictionary<string, (float X, float Y, float Z)>[] _frames = new Dictionary<string, (float, float, float)>[2];
    private readonly Dictionary<string, (CastFigure Figure, int[] Meshes)> _figures = new(StringComparer.Ordinal);
    private readonly Dictionary<string, string> _speakers = new(StringComparer.Ordinal);
    private readonly HashSet<string> _thickTops, _wideBottoms, _bareTop, _bareLow;

    private static readonly string[] Rigs = ["man", "vrouw"];
    private static readonly string[] Swimwear = ["slip", "bikini", "badpak", "hipster", "brief", "boxer", "string"];

    public IEnumerable<string> Items => _items.Keys;
    public IEnumerable<string> Figures => _figures.Keys;
    public string SlotOf(string item) => _items[item].Slot;
    public IReadOnlyList<string> ColorsOf(string item) => _items[item].Colors;
    public bool Held(string item) => _items[item].Hold is not null;
    /// <summary>A shopping bag hangs from the hand; the pack has it as a box against the hip with its handle in the air.</summary>
    public static bool HandBag(string item) => item is "boodschappentas" or "tote";
    /// <summary>In the second bone slot (which carries no weight) of a bag: it stays upright under the hand (character.gdshader).</summary>
    public const int HangsFromGrip = -7;
    /// <summary>"hand", "stick" or "ground" for what is carried, else null.</summary>
    public string? HoldOf(string item) => _items[item].Hold;
    public CastFigure Cast(string figure) => _figures[figure].Figure;
    /// <summary>The figure of an actor of a film: by its own name, else by the speaker behind it.</summary>
    public string? FigureFor(string actor) => _figures.ContainsKey(actor) ? actor : FigureOf(Gde.Cutscenes.ActorNames.Speaker(actor));
    /// <summary>The figure of a speaker of the story ("sander-poelman"), or null.</summary>
    public string? FigureOf(string speaker) => _speakers.GetValueOrDefault(speaker);

    public static FigurePack Load(string file)
    {
        using var unzipped = new MemoryStream();
        using (var zip = new GZipStream(File.OpenRead(file), CompressionMode.Decompress)) zip.CopyTo(unzipped);
        var bytes = unzipped.ToArray();
        if (bytes.Length < 8 || Encoding.ASCII.GetString(bytes, 0, 4) != "GDEW") throw new InvalidDataException($"{file}: not a figure pack");
        var length = BitConverter.ToInt32(bytes, 4);
        using var header = JsonDocument.Parse(bytes.AsMemory(8, length));
        return new FigurePack(header.RootElement, bytes[(8 + length)..]);
    }

    private FigurePack(JsonElement header, byte[] blob)
    {
        _blob = blob;
        _scale = header.GetProperty("scale").GetSingle();
        _meshes = [.. header.GetProperty("meshes").EnumerateArray().Select(m => new Range(m[0].GetInt32(), m[1].GetInt32(), m[2].GetInt32()))];
        _thickTops = Names(header, "thickTops");
        _wideBottoms = Names(header, "wideBottoms");
        _bareTop = Names(header, "bareTop");
        _bareLow = Names(header, "bareLow");

        foreach (var p in header.GetProperty("items").EnumerateObject())
        {
            var v = p.Value;
            _items[p.Name] = new Item
            {
                Slot = v.GetProperty("slot").GetString()!,
                Colors = [.. v.GetProperty("colors").EnumerateArray().Select(c => c.GetString()!)],
                Hold = v.TryGetProperty("hold", out var hold) ? hold.GetString() : null,
                Cap = v.TryGetProperty("cap", out var cap) ? cap.GetString() : null,
                Groups = v.TryGetProperty("groups", out var groups) ? Groups(groups) : [],
                Meshes = [.. Rigs.Select(rig => v.GetProperty("meshes").TryGetProperty(rig, out var keys)
                    ? keys.EnumerateObject().ToDictionary(k => k.Name, k => k.Value.EnumerateArray().Select(Ints).ToArray(), StringComparer.Ordinal)
                    : new Dictionary<string, int[][]>())],
            };
        }

        var body = header.GetProperty("body");
        _bodyGroups = Groups(body.GetProperty("groups"));
        var hair = header.GetProperty("hair");
        _hairGroups = Groups(hair.GetProperty("groups"));
        for (var r = 0; r < 2; r++)
        {
            var rig = body.GetProperty("rigs").GetProperty(Rigs[r]);
            _body[r] = Ints(rig.GetProperty("meshes"));
            _covers[r] = rig.GetProperty("covers").EnumerateObject().ToDictionary(c => c.Name,
                c => c.Value.EnumerateArray().Select(b => b.ValueKind == JsonValueKind.String ? b.GetBytesFromBase64() : null).ToArray(), StringComparer.Ordinal);
            _hair[r] = hair.GetProperty("rigs").GetProperty(Rigs[r]).EnumerateObject()
                .ToDictionary(s => s.Name, s => (s.Value.GetProperty("head").GetString()!, Ints(s.Value.GetProperty("meshes"))), StringComparer.Ordinal);
            _frames[r] = header.GetProperty("frames").GetProperty(Rigs[r]).EnumerateObject()
                .ToDictionary(f => f.Name, f => (f.Value[0].GetSingle(), f.Value[1].GetSingle(), f.Value[2].GetSingle()), StringComparer.Ordinal);
        }

        var figures = header.GetProperty("figures");
        _figureGroups = Groups(figures.GetProperty("groups"));
        foreach (var p in figures.GetProperty("list").EnumerateObject())
        {
            var v = p.Value;
            string? Text(string name) => v.TryGetProperty(name, out var t) && t.ValueKind == JsonValueKind.String ? t.GetString() : null;
            var figure = new CastFigure(v.GetProperty("female").GetBoolean(), v.GetProperty("head").GetString()!, v.GetProperty("hairStyle").GetString()!,
                v.GetProperty("skin").GetInt32(), v.GetProperty("hair").GetInt32(), v.GetProperty("capped").GetBoolean(), Text("cap"),
                v.GetProperty("height").GetSingle(), Text("speaker"),
                v.TryGetProperty("stubble", out var shade) && shade.ValueKind == JsonValueKind.True);
            _figures[p.Name] = (figure, Ints(v.GetProperty("meshes")));
            if (figure.Speaker is { } speaker) _speakers.TryAdd(speaker, p.Name);
        }
    }

    /// <summary>The head of the person pack that goes with a hair style.</summary>
    public string HeadOf(bool female, string hairStyle) => Style(female ? 1 : 0, hairStyle).Head;

    private (string Head, int[] Meshes) Style(int rig, string style) => _hair[rig].TryGetValue(style, out var found) ? found : _hair[rig]["short"];

    /// <summary>
    /// A wardrobe outfit. <paramref name="pieces"/> are "item.colour"; <paramref name="head"/> is the head of
    /// <see cref="HeadOf"/> at this level of detail. Without a <paramref name="grip"/> held things are left out.
    /// </summary>
    public Figure Dressed(bool female, string hairStyle, IReadOnlyList<string> pieces, FigureMesh head, int level, Grip? Hand = null, Grip? Ground = null, int? eyes = null, Grip? Bag = null)
    {
        var rig = female ? 1 : 0;
        var worn = new List<(string Id, Item Item, int Color)>();
        foreach (var piece in pieces)
        {
            var dot = piece.IndexOf('.');
            if (dot < 1 || !_items.TryGetValue(piece[..dot], out var item)) continue;
            worn.Add((piece[..dot], item, Math.Max(0, Array.IndexOf(item.Colors, piece[(dot + 1)..]))));
        }
        // an apron is baked as a top of its own: on bare skin it looked torn, so a T-shirt goes under it
        var apron = worn.FindIndex(w => w.Id == "schort");
        if (apron >= 0 && _items.TryGetValue("tshirt", out var shirt))
            worn.Insert(apron, ("tshirt", shirt, Math.Max(0, Array.IndexOf(shirt.Colors, pieces.Contains("schort.wit") ? "blauw" : "wit"))));
        var (headId, hair) = Style(rig, hairStyle);
        var cap = worn.FirstOrDefault(w => w.Item.Cap is not null).Item?.Cap;
        var into = new Builder();
        // stubble is a shade of the skin, not the blocks the JavaScript game puts on the chin
        var stubble = worn.RemoveAll(w => w.Id == "stoppels") > 0;
        into.Head(head, _frames[rig].GetValueOrDefault(headId), cap, hairStyle == "bald" || (female && hairStyle == "buzz"), stubble, eyes);
        Body(into, rig, level, worn.Select(w => w.Id).ToList());

        var thick = worn.Any(w => _thickTops.Contains(w.Id));
        var wide = worn.Any(w => _wideBottoms.Contains(w.Id));
        foreach (var (id, item, color) in worn)
        {
            var meshes = item.Meshes[rig];
            var at = item.Slot is "hat" or "glasses" or "face" ? "@" + headId : "";
            // a coat is cut wider over a thick top or wide trousers
            var variant = (thick ? "t" : "") + (wide ? "w" : "");
            if (!meshes.TryGetValue(variant + at, out var colors) && !meshes.TryGetValue((thick ? "t" : "") + at, out colors) && !meshes.TryGetValue(at, out colors)) continue;
            // the coarse cap cuts inside the near head, which is drawn up to the middle distance
            var mesh = colors[color][item.Cap is not null && level == 1 ? 0 : level];
            if (mesh < 0) continue;
            if (HandBag(id) && Bag is { } carry) into.Add(id, Read(mesh), item.Groups, color, false, false, Hung(Read(mesh).Positions, carry), hangs: true);
            else if (item.Hold is null)
            {
                var raw = id.StartsWith("rugzak", StringComparison.Ordinal) ? Rounded(Read(mesh))
                    : id.StartsWith("voetbalshirt_", StringComparison.Ordinal) ? Painted(Read(mesh), id[(id.LastIndexOf('_') + 1)..], female)
                    : id == "teenslippers" ? Thong(Read(mesh))
                    : id is "laarzen" or "wandelschoen" or "veiligheidsschoen" ? Drawn(Read(mesh), (verts, low, high) => low > 0.05f && high - low > 0.08f, up => up < 0.04f ? (0.84f, -0.03f) : (1f, 0f))
                    : Loose.TryGetValue(id, out var stray) ? Without(Read(mesh), stray) : Read(mesh);
                into.Add(id, raw, item.Groups, color, false, false);
            }
            else if ((item.Hold == "ground" ? Ground : Hand) is { } grip) into.Add(id, Read(mesh), item.Groups, color, false, false, grip);
        }

        var shell = hair[cap is null ? 0 : 1];
        if (shell >= 0) into.Add("hair", Read(shell), _hairGroups, 0, false, false);

        // cloth hangs from the bust: following the body back under it, it showed as a dark band across the chest
        if (female)
            foreach (var (id, item, _) in worn)
                if (item.Slot is "top" or "outer" && !Apron(id) && !id.Contains("jurk") && !id.StartsWith("crop_", StringComparison.Ordinal) && !Swimwear.Any(id.Contains))
                    into.HangFromBust(id);
        // before anything is tucked under anything: every layer gets the same shoulder
        into.Shoulders([.. worn.Where(w => w.Item.Slot is "top" or "outer" && !Apron(w.Id)).Select(w => w.Id)], "body");
        foreach (var (id, _, _) in worn.Where(w => w.Id.StartsWith("rugzak", StringComparison.Ordinal) || w.Id == "schoudertas"))
            into.Straps(id, [.. worn.Where(w => w.Item.Slot is "top" or "outer").Select(w => w.Id)]);

        // scarves and necklaces were baked a hand wide of the neck, and shin guards beside the leg
        foreach (var (id, item, _) in worn)
        {
            if (item.Slot is "neck" or "jewel")
            {
                into.Collar(id);
                into.Straps(id, [.. worn.Where(w => w.Item.Slot is "top" or "outer" or "bottom").Select(w => w.Id)]);
            }
            if (item.Slot == "guard") into.OnShins(id);
        }

        var frame = _frames[rig].GetValueOrDefault(headId);
        foreach (var (id, item, _) in worn)
        {
            // hair stays inside a hat, trousers inside the shirt, both inside the coat over them
            if (item.Slot == "hat" && frame != default) into.HairUnder(id, new Vector3(frame.X, frame.Y, frame.Z));
            // the knees bend another way than the trousers round them: no skin under a trouser leg
            // under a coat the underwear above the waist goes too: it stood out where the coat pulls the trousers in
            if (item.Slot == "bottom" && !id.Contains("rok")) into.HideLegs(id, worn.Any(w => w.Item.Slot == "outer") ? 0.06f : 0);
            // swimwear is worn on bare skin; anything else over the hips leaves none
            if (item.Slot == "bottom" && !Swimwear.Any(id.Contains)) into.HideHips(female, waist: id, top: worn.FirstOrDefault(w => w.Item.Slot == "top").Id);
            // a dress is a top that covers the hips as far down as its hem
            if (item.Slot == "top" && id.Contains("jurk")) into.HideHips(female, id);
            // the belly came through the lower edge of a short top
            if (item.Slot == "top" && id.StartsWith("crop_", StringComparison.Ordinal)) into.Widen(id, 1.08f);
            if (item.Slot == "top" && !Apron(id))
            {
                foreach (var under in worn.Where(w => w.Item.Slot == "bottom"))
                    if (TuckedIn(id, under.Id)) into.TuckIn(id, under.Id);
                    else into.Tuck(under.Id, id, hem: true);
                // the midriff and the shoulders came through a top in ragged patches
                // the halter dress is a bodice and a skirt: its midriff is bare, so the skin there stays
                into.Tuck("body", id, hem: true, bare: id == "halter_minijurk" ? (0.96f, 1.09f) : default);
            }
            if (item.Slot == "outer" && !Apron(id))
            {
                foreach (var under in worn.Where(w => w.Item.Slot is "top" or "bottom")) into.Tuck(under.Id, id);
                // the skin of a shoulder came through the coat in pale specks
                into.Tuck("body", id);
            }
        }
        // the toes of the body came through the nose of a closed shoe
        if (worn.Any(w => w.Item.Slot == "shoes" && !Sandals.Contains(w.Id))) into.HideFeet();
        // the builders of the JavaScript game lay the shoe nearly two centimetres round the foot: clogs on these legs
        into.TrimShoes([.. worn.Where(w => w.Item.Slot == "shoes").Select(w => w.Id)]);
        foreach (var trousers in worn.Where(w => w.Item.Slot == "bottom" && !w.Id.Contains("rok")))
            into.AnklesInside(trousers.Id, ["body", .. worn.Where(w => w.Item.Slot == "shoes").Select(w => w.Id)]);
        // the aprons of the bake are a ribbon as narrow as a tie, clear of the shirt: one is cut to what is under it
        foreach (var (id, _, _) in worn.Where(w => Apron(w.Id)))
            into.Fit(id, ["body", .. worn.Where(w => w.Item.Slot is "top" or "bottom" or "outer" && !Apron(w.Id)).Select(w => w.Id)]);
        // last: the steps above read which bone carries a vertex
        foreach (var (id, _, _) in worn.Where(w => w.Item.Slot == "bottom" && !w.Id.Contains("rok")))
            into.Pelvis(id);
        into.Drape([.. worn.Where(w => w.Item.Slot is "outer" or "top" or "bottom" && !Apron(w.Id)).Select(w => w.Id)], female);
        into.Silhouette(female);
        return into.Build();
    }

    // parts of the bake that stand clear of the figure: the tie and breast pocket of the shirt showed as a red block
    // and a grey square, the collar of a low shoe as a band in the air above the ankle
    private static readonly Dictionary<string, int[]> Loose = new(StringComparer.Ordinal)
    {
        ["overhemd"] = [4, 9, 10], ["hardloopschoen"] = [5], ["noppen_pro"] = [5], ["noppen_top"] = [5], ["pantoffels"] = [3],
    };

    private static Raw Without(Raw raw, int[] groups)
    {
        // and what of another colour sits on the same corners below the neck (the flap of the pocket)
        (float, float, float) Place(int v) => (raw.Positions[v * 3], raw.Positions[v * 3 + 1], raw.Positions[v * 3 + 2]);
        var gone = Enumerable.Range(0, raw.Groups.Length).Where(v => groups.Contains(raw.Groups[v])).Select(Place).ToHashSet();
        var indices = new List<int>();
        for (var t = 0; t + 2 < raw.Indices.Length; t += 3)
        {
            var corners = raw.Indices.Skip(t).Take(3).ToList();
            if (groups.Contains(raw.Groups[corners[0]]) || corners.All(v => gone.Contains(Place(v)) && raw.Positions[v * 3 + 1] < 1.35f)) continue;
            indices.AddRange(corners);
        }
        return raw with { Indices = [.. indices] };
    }

    // The flip-flop of the bake is a wide band over the toes, a black patch on a foot: the foot is painted skin and a
    // thong drawn on it, two narrow straps in a V from a post at the front.
    private static Raw Thong(Raw raw)
    {
        const ushort Strap = 0, Sole = 1, Tip = 2, Skin = 3, Post = 4;
        Vector3 At(int v) => new(raw.Positions[v * 3], raw.Positions[v * 3 + 1], raw.Positions[v * 3 + 2]);
        var all = Enumerable.Range(0, raw.Groups.Length).ToList();
        var posts = all.Where(v => raw.Groups[v] == Post).Select(At).ToList();
        var soles = all.Where(v => raw.Groups[v] == Sole).Select(At).ToList();
        if (posts.Count == 0 || soles.Count == 0) return raw;
        // the two feet lie apart along x in the bake
        var between = (soles.Min(p => p.X) + soles.Max(p => p.X)) / 2;
        (float Toe, Vector3 Along, Vector3 Across, Vector3 Middle) Foot(bool far)
        {
            Vector3 Centre(List<Vector3> of) => of.Aggregate(Vector3.Zero, (sum, p) => sum + p) / of.Count;
            var middle = Centre([.. soles.Where(p => p.X > between == far)]);
            var post = Centre([.. posts.Where(p => p.X > between == far)]);
            var along = Vector3.Normalize(new Vector3(post.X - middle.X, 0, post.Z - middle.Z));
            return (Vector3.Dot(post - middle, along), along, new Vector3(-along.Z, 0, along.X), middle);
        }
        var feet = new[] { Foot(false), Foot(true) };
        const float Open = 0.6f, Half = 0.017f, Long = 0.095f;
        (float Back, float Side) Where(Vector3 p)
        {
            var foot = feet[p.X > between ? 1 : 0];
            return (foot.Toe - Vector3.Dot(p - foot.Middle, foot.Along), Vector3.Dot(p - foot.Middle, foot.Across));
        }
        var lines = new List<Func<Vector3, float>> { p => Where(p).Back, p => Where(p).Back - Long };
        foreach (var way in (float[])[-1, 1])
            foreach (var edge in (float[])[-Half, Half])
                lines.Add(p => Where(p).Side - way * Open * Where(p).Back - edge);
        return Recut(raw, group => group is Strap or Tip or Skin, lines, (centre, group) =>
        {
            var (back, side) = Where(centre);
            if (centre.Y <= 0.035f && group == Tip) return Sole;
            return centre.Y > 0.035f && back is > 0 and < Long && MathF.Abs(MathF.Abs(side) - Open * back) < Half ? Strap : Skin;
        });
    }

    private static readonly string[] Sandals = ["teenslippers", "sportsandaal", "slides", "gladiatorsandaal"];

    // The connected parts of a mesh that answer to their height (the shaft of a boot, the ankle rings of a sandal) are
    // drawn in round their own middle: the shafts stood open above the shoe and the rings floated round the ankle. The
    // move gets the height of a point above the lowest of its part and answers the share of its width and its drop.
    private static Raw Drawn(Raw raw, Func<int, float, float, bool> part, Func<float, (float Wide, float Drop)> move)
    {
        (float X, float Y, float Z) At(int v) => (raw.Positions[v * 3], raw.Positions[v * 3 + 1], raw.Positions[v * 3 + 2]);
        var parent = new Dictionary<(float, float, float), (float, float, float)>();
        (float, float, float) Root((float, float, float) p) => parent.TryAdd(p, p) || parent[p] == p ? p : parent[p] = Root(parent[p]);
        for (var t = 0; t + 2 < raw.Indices.Length; t += 3)
            for (var k = 1; k < 3; k++) parent[Root(At(raw.Indices[t + k]))] = Root(At(raw.Indices[t]));
        var positions = (float[])raw.Positions.Clone();
        foreach (var shape in Enumerable.Range(0, raw.Groups.Length).Where(v => parent.ContainsKey(At(v))).GroupBy(v => Root(At(v))))
        {
            var low = shape.Min(v => At(v).Y);
            if (!part(shape.Count(), low, shape.Max(v => At(v).Y))) continue;
            float x = (shape.Min(v => At(v).X) + shape.Max(v => At(v).X)) / 2, z = (shape.Min(v => At(v).Z) + shape.Max(v => At(v).Z)) / 2;
            foreach (var v in shape)
            {
                var (wide, drop) = move(At(v).Y - low);
                (positions[v * 3], positions[v * 3 + 1], positions[v * 3 + 2]) = (x + (At(v).X - x) * wide, At(v).Y + drop, z + (At(v).Z - z) * wide);
            }
        }
        return raw with { Positions = positions };
    }

    private static bool Apron(string id) => id is "schort" or "horecaschort";

    // the top of the bag to the palm, turned with its flat side to the leg and just outside it (+X is the left of a figure)
    private static Grip Hung(float[] positions, Grip hand)
    {
        float left = float.MaxValue, right = float.MinValue, back = float.MaxValue, front = float.MinValue, top = float.MinValue;
        for (var i = 0; i + 2 < positions.Length; i += 3)
        {
            (left, right) = (Math.Min(left, positions[i]), Math.Max(right, positions[i]));
            top = Math.Max(top, positions[i + 1]);
            (back, front) = (Math.Min(back, positions[i + 2]), Math.Max(front, positions[i + 2]));
        }
        float x0 = (left + right) / 2, z0 = (back + front) / 2, out_ = Math.Max(0, (front - back) / 2 - 0.02f);
        return new Grip(hand.Bone, (x, y, z) => hand.Place(z - z0 + out_, y - top + 0.02f, -(x - x0)));
    }

    // over a skirt every top goes in, over trousers a shirt does; a hoodie or a sweater hangs outside
    private static bool TuckedIn(string top, string bottom) =>
        !top.Contains("jurk") && !bottom.StartsWith("badpak", StringComparison.Ordinal) && (bottom.Contains("rok") || top.StartsWith("tshirt", StringComparison.Ordinal) || top.StartsWith("polo", StringComparison.Ordinal));

    /// <summary>A person of the story or the police in their own clothes; <paramref name="head"/> is <see cref="CastFigure.Head"/>.</summary>
    public Figure CastDressed(string figure, FigureMesh head, int level)
    {
        var (who, meshes) = _figures[figure];
        var rig = who.Female ? 1 : 0;
        var into = new Builder();
        // short hair under a beanie hung out below it in long grey locks, which from behind read as a beard: cropped there
        var cropped = who.Cap == "beanie" && who.HairStyle == "short";
        var cut = cropped ? "buzz" : who.HairStyle;
        into.Head(head, _frames[rig].GetValueOrDefault(who.Head), who.Cap, cropped || who.HairStyle == "bald" || (who.Female && who.HairStyle == "buzz"), who.Stubble);
        if (meshes[level] >= 0) into.Add("body", Read(meshes[level]), _figureGroups, 0, false, false);
        var hat = false;
        var put = "";
        // the JavaScript game built a person's cap at run time, so the bake has none: the wardrobe's hat goes on, else
        // the hair is pressed flat under a cap that is not there
        if (!who.Capped && who.Cap is { } cap && CastHat(cap) is { } worn && _items[worn.Id].Meshes[rig].TryGetValue("@" + who.Head, out var colors))
        {
            var color = Math.Min(worn.Color, colors.Length - 1);
            var mesh = colors[color][level == 1 ? 0 : level];
            if (mesh >= 0) into.Add(worn.Id, Read(mesh), _items[worn.Id].Groups, color, false, false);
            hat = mesh >= 0;
            put = worn.Id;
        }
        var shell = Style(rig, cut).Meshes[who.Capped || hat ? 1 : 0];
        if (shell >= 0) into.Add("hair", Read(shell), _hairGroups, 0, false, false);
        into.TrimShoes([]);
        if (hat && _frames[rig].GetValueOrDefault(who.Head) is var frame && frame != default) into.HairUnder(put, new Vector3(frame.X, frame.Y, frame.Z));
        // every one of them has trousers or a skirt over the hips: any skin there is skin that comes through
        into.HideHips(who.Female);
        into.HideUnderwear();
        into.Shoulders(["body"]);
        into.Drape(["body"], who.Female);
        into.Silhouette(who.Female);
        return into.Build();
    }

    // the police cap is baked with the uniform
    private static (string Id, int Color)? CastHat(string cap) => cap switch
    {
        "cap" => ("pet", 1),
        "beanie" => ("mutsje", 0),
        "flatcap" => ("platpet", 1),
        _ => null,
    };

    // the skin and underwear, without what the clothes cover
    private void Body(Builder into, int rig, int level, List<string> worn)
    {
        var mesh = _body[rig][level];
        if (mesh < 0) return;
        var raw = Read(mesh);
        byte[]? hidden = null;
        foreach (var id in worn)
        {
            if (!_covers[rig].TryGetValue(id, out var levels) || levels[level] is not { } bits) continue;
            hidden ??= new byte[bits.Length];
            for (var i = 0; i < bits.Length; i++) hidden[i] |= bits[i];
        }
        if (hidden is not null)
        {
            var kept = new List<int>(raw.Indices.Length);
            for (var t = 0; t * 3 < raw.Indices.Length; t++)
                if (t >> 3 >= hidden.Length || (hidden[t >> 3] & (1 << (t & 7))) == 0
                    // the neck was hidden under the high collar the tops of the bake had
                    || raw.Indices.AsSpan(t * 3, 3).ToArray().All(v => raw.Positions[v * 3 + 1] > NeckSkin && MathF.Abs(raw.Positions[v * 3 + 2]) < 0.09f))
                    kept.AddRange(raw.Indices.AsSpan(t * 3, 3));
            raw = raw with { Indices = [.. kept] };
        }
        // the neck of the bake starts a few millimetres above the trunk: a slit round the neck now no collar hides it
        var closed = (float[])raw.Positions.Clone();
        for (var i = 1; i < closed.Length; i += 3)
            if (closed[i] is > 1.481f and < 1.485f) closed[i] = 1.48f;
        raw = raw with { Positions = closed };
        into.Add("body", raw, _bodyGroups, 0, worn.Any(_bareTop.Contains), worn.Any(_bareLow.Contains));
    }

    private const float NeckSkin = 1.44f;

    private sealed record Raw(float[] Positions, byte[] Skin, ushort[] Groups, int[] Indices);

    private Raw Read(int mesh)
    {
        var (offset, vertices, indices) = _meshes[mesh];
        var positions = new float[vertices * 3];
        var skin = new byte[vertices * 3];
        var groups = new ushort[vertices];
        for (var v = 0; v < vertices; v++)
        {
            var at = offset + v * 12;
            for (var k = 0; k < 3; k++) positions[v * 3 + k] = BitConverter.ToInt16(_blob, at + k * 2) * _scale;
            (skin[v * 3], skin[v * 3 + 1], skin[v * 3 + 2]) = (_blob[at + 6], _blob[at + 7], _blob[at + 8]);
            groups[v] = BitConverter.ToUInt16(_blob, at + 10);
        }
        var list = new int[indices];
        var from = offset + vertices * 12;
        var wide = vertices > 65535;
        for (var i = 0; i < indices; i++) list[i] = wide ? BitConverter.ToInt32(_blob, from + i * 4) : BitConverter.ToUInt16(_blob, from + i * 2);
        return new Raw(positions, skin, groups, list);
    }

    // A backpack is built from plain blocks: each block of some size is cut finer and its edges and corners are pulled
    // in, the middle of every face stays where it was. Straps are not blocks and stay as they are.
    private static Raw Rounded(Raw raw)
    {
        const int Cuts = 4;
        const float Thick = 0.04f;
        Vector3 At(int v) => new(raw.Positions[v * 3], raw.Positions[v * 3 + 1], raw.Positions[v * 3 + 2]);
        var triangles = raw.Indices.Length / 3;
        // triangles that share a corner are one shape
        var parent = Enumerable.Range(0, triangles).ToArray();
        int Root(int t) => parent[t] == t ? t : parent[t] = Root(parent[t]);
        var seen = new Dictionary<Vector3, int>();
        for (var i = 0; i < triangles * 3; i++)
            if (!seen.TryAdd(At(raw.Indices[i]), i / 3)) parent[Root(i / 3)] = Root(seen[At(raw.Indices[i])]);
        var blocks = new Dictionary<int, (Vector3 Middle, Vector3 Half)>();
        foreach (var shape in Enumerable.Range(0, triangles).GroupBy(Root))
        {
            var corners = shape.SelectMany(t => new[] { At(raw.Indices[t * 3]), At(raw.Indices[t * 3 + 1]), At(raw.Indices[t * 3 + 2]) }).Distinct().ToList();
            if (corners.Count != 8) continue;
            var low = corners.Aggregate((a, b) => Vector3.Min(a, b));
            var high = corners.Aggregate((a, b) => Vector3.Max(a, b));
            var half = (high - low) / 2;
            if (2 * Math.Min(half.X, Math.Min(half.Y, half.Z)) > Thick) blocks[shape.Key] = ((low + high) / 2, half);
        }
        if (blocks.Count == 0) return raw;

        var positions = new List<float>();
        var skin = new List<byte>();
        var groups = new List<ushort>();
        var indices = new List<int>();
        for (var t = 0; t < triangles; t++)
        {
            int a = raw.Indices[t * 3], b = raw.Indices[t * 3 + 1], c = raw.Indices[t * 3 + 2];
            var block = blocks.TryGetValue(Root(t), out var found) ? found : default;
            var cuts = block == default ? 1 : Cuts;
            var first = groups.Count;
            for (var i = 0; i <= cuts; i++)
                for (var j = 0; j <= cuts - i; j++)
                {
                    float u = i / (float)cuts, w = j / (float)cuts;
                    var p = At(a) * (1 - u - w) + At(b) * u + At(c) * w;
                    if (block != default)
                    {
                        var q = (p - block.Middle) / block.Half;
                        var far = MathF.Pow(MathF.Pow(q.X, 4) + MathF.Pow(q.Y, 4) + MathF.Pow(q.Z, 4), 0.25f);
                        if (far > 1) p = block.Middle + q / far * block.Half;
                    }
                    positions.Add(p.X); positions.Add(p.Y); positions.Add(p.Z);
                    var near = 1 - u - w >= Math.Max(u, w) ? a : u >= w ? b : c;
                    skin.AddRange(raw.Skin.AsSpan(near * 3, 3));
                    groups.Add(raw.Groups[near]);
                }
            // row i starts after the rows before it, each one shorter than the last
            int Point(int i, int j) => first + i * (cuts + 1) - i * (i - 1) / 2 + j;
            for (var i = 0; i < cuts; i++)
                for (var j = 0; j < cuts - i; j++)
                {
                    indices.AddRange([Point(i, j), Point(i + 1, j), Point(i, j + 1)]);
                    if (j < cuts - i - 1) indices.AddRange([Point(i + 1, j), Point(i + 1, j + 1), Point(i, j + 1)]);
                }
        }
        return new Raw([.. positions], [.. skin], [.. groups], [.. indices]);
    }

    // The stripes, halves and hoops of a football shirt (group 3) were cut for a slimmer trunk than the shirt they are
    // on, so that only shards of them came through. The shirt itself is cut along straight lines and painted instead;
    // the loose pattern is dropped.
    private static Raw Painted(Raw raw, string pattern, bool female)
    {
        const ushort Body = 0, Paint = 3;
        if (!raw.Groups.Contains(Paint)) return raw;
        Vector3 At(int v) => new(raw.Positions[v * 3], raw.Positions[v * 3 + 1], raw.Positions[v * 3 + 2]);
        var trunk = Enumerable.Range(0, raw.Groups.Length).Where(v => raw.Groups[v] == Body).Select(At).ToList();
        var middle = (trunk.Min(p => p.Z) + trunk.Max(p => p.Z)) / 2;
        var chest = trunk.Max(p => p.Y) - 0.21f;
        // upright patterns are measured where the cloth ends up: Silhouette widens the waist afterwards and bent them
        float Across(Vector3 p) => Builder.Widened(p.Y, p.Z, female);
        // the heights (1) and places across (2) where a colour changes, and what is painted
        static float[] Every(float from, float step) => [.. Enumerable.Range(-12, 25).Select(i => from + i * step)];
        var (upright, up, painted) = pattern switch
        {
            "streep" => (Every(middle + 0.03f, 0.06f), Array.Empty<float>(), (Func<Vector3, bool>)(p => ((int)MathF.Floor((Across(p) - middle + 0.03f) / 0.06f) & 1) == 0)),
            "smal" => (Every(middle + 0.015f, 0.03f), [], p => ((int)MathF.Floor((Across(p) - middle + 0.015f) / 0.03f) & 1) == 0),
            "helften" => ([middle], [], p => Across(p) > middle),
            "hoepels" => ([], Every(chest, 0.065f), p => ((int)MathF.Floor((p.Y - chest) / 0.065f) & 1) == 0),
            _ => ([middle - 0.035f, middle + 0.035f], [chest - 0.035f, chest + 0.035f], p => MathF.Abs(Across(p) - middle) < 0.035f || MathF.Abs(p.Y - chest) < 0.035f),
        };

        var lines = upright.Select(z => (Func<Vector3, float>)(p => Across(p) - z)).Concat(up.Select(y => (Func<Vector3, float>)(p => p.Y - y))).ToList();
        var loose = Enumerable.Range(0, raw.Indices.Length / 3).Where(t => raw.Groups[raw.Indices[t * 3]] != Paint)
            .SelectMany(t => raw.Indices.Skip(t * 3).Take(3)).ToArray();
        return Recut(raw with { Indices = loose }, group => group == Body, lines, (centre, group) => group == Body && painted(centre) ? Paint : group);
    }

    // cuts the faces of the groups asked along the lines (where a function is zero) and gives every piece its group
    private static Raw Recut(Raw raw, Func<ushort, bool> cut, List<Func<Vector3, float>> lines, Func<Vector3, ushort, ushort> colourOf)
    {
        Vector3 At(int v) => new(raw.Positions[v * 3], raw.Positions[v * 3 + 1], raw.Positions[v * 3 + 2]);
        var positions = new List<float>();
        var skin = new List<byte>();
        var groups = new List<ushort>();
        var indices = new List<int>();
        var made = new Dictionary<(Vector3, ushort), int>();
        int Vertex(Vector3 p, ushort group, int like)
        {
            if (made.TryGetValue((p, group), out var found)) return found;
            positions.Add(p.X); positions.Add(p.Y); positions.Add(p.Z);
            skin.AddRange(raw.Skin.AsSpan(like * 3, 3));
            groups.Add(group);
            return made[(p, group)] = groups.Count - 1;
        }

        static void Split(List<List<Vector3>> faces, Func<Vector3, float> side)
        {
            for (var f = faces.Count - 1; f >= 0; f--)
            {
                var face = faces[f];
                if (face.All(p => side(p) <= 1e-5f) || face.All(p => side(p) >= -1e-5f)) continue;
                List<Vector3> under = [], over = [];
                for (var i = 0; i < face.Count; i++)
                {
                    Vector3 p = face[i], q = face[(i + 1) % face.Count];
                    float a = side(p), b = side(q);
                    if (a <= 0) under.Add(p);
                    if (a >= 0) over.Add(p);
                    if (a * b < 0)
                    {
                        // from the same end on both faces that share this edge: no crack between them
                        var (from, to, fa, fb) = a < 0 ? (p, q, a, b) : (q, p, b, a);
                        var cut = Vector3.Lerp(from, to, fa / (fa - fb));
                        under.Add(cut);
                        over.Add(cut);
                    }
                }
                faces[f] = under;
                faces.Add(over);
            }
        }

        for (var t = 0; t + 2 < raw.Indices.Length; t += 3)
        {
            int a = raw.Indices[t], b = raw.Indices[t + 1], c = raw.Indices[t + 2];
            var group = raw.Groups[a];
            List<List<Vector3>> faces = [[At(a), At(b), At(c)]];
            if (cut(group))
                foreach (var line in lines) Split(faces, line);
            foreach (var face in faces.Where(f => f.Count > 2))
            {
                var centre = face.Aggregate(Vector3.Zero, (sum, p) => sum + p) / face.Count;
                var colour = cut(group) ? colourOf(centre, group) : group;
                // a new corner bends with the nearest of the old ones
                int Like(Vector3 p) => new[] { a, b, c }.MinBy(v => Vector3.DistanceSquared(At(v), p));
                for (var i = 1; i + 1 < face.Count; i++)
                    indices.AddRange([Vertex(face[0], colour, Like(face[0])), Vertex(face[i], colour, Like(face[i])), Vertex(face[i + 1], colour, Like(face[i + 1]))]);
            }
        }
        return new Raw([.. positions], [.. skin], [.. groups], [.. indices]);
    }

    private static float Linear(float share) => MathF.Pow(share, 2.2f);

    private sealed class Builder
    {
        private readonly List<float> _positions = [], _bones = [], _weights = [], _colors = [];
        private readonly List<int> _indices = [];
        private readonly List<FigureChunk> _chunks = [];

        public void Head(FigureMesh head, (float X, float Y, float Z) frame, string? cap, bool shaved, bool stubble = false, int? eyes = null)
        {
            var first = _positions.Count / 3;
            var positions = (float[])head.Positions.Clone();
            for (var v = 0; v < positions.Length / 3; v++)
            {
                var kind = (int)head.Colors[v * 4 + 3];
                // eyelids and mouth stay; hair is kind 2 with the full shade, eyebrows are darker
                if (kind is 4 or 5 || frame == default) continue;
                var hair = kind == Hair && head.Colors[v * 4] > 0.9f;
                if (hair && shaved) (positions[v * 3], positions[v * 3 + 1], positions[v * 3 + 2]) = frame;
                // the dark locks are hair too; only the brows, low on the head, stay as they are
                else if (cap is not null && !(kind == Hair && !hair && positions[v * 3 + 1] < frame.Y + 0.04f))
                {
                    float dx = positions[v * 3] - frame.X, dy = positions[v * 3 + 1] - frame.Y, dz = positions[v * 3 + 2] - frame.Z;
                    var round = MathF.Sqrt(dx / CapWide * (dx / CapWide) + dz / CapDeep * (dz / CapDeep));
                    if (dy < RimMid + RimTilt * (dx / CapWide) / (round == 0 ? 1 : round) - 0.004f) continue;
                    var up = MathF.Max(0, dy);
                    var high = up / (cap == "beanie" ? BeanieHigh : CapHigh);
                    var r = MathF.Sqrt(round * round + high * high);
                    var k = r <= CapInner ? 1 : CapInner / r;
                    (positions[v * 3], positions[v * 3 + 1], positions[v * 3 + 2]) = (frame.X + dx * k, frame.Y + up * k + (dy - up), frame.Z + dz * k);
                    // the crown of a peaked cap is flat: hair that only fits the round dome comes through it
                    if (cap != "beanie") positions[v * 3 + 1] = MathF.Min(positions[v * 3 + 1], frame.Y + CapCrown);
                }
            }
            _positions.AddRange(positions);
            _bones.AddRange(head.Bones);
            _weights.AddRange(head.Weights);
            var colors = (float[])head.Colors.Clone();
            for (var v = 0; v < positions.Length / 3; v++)
            {
                var kind = (int)colors[v * 4 + 3];
                if (stubble && kind == Skin && colors[v * 4 + 1] > 0.5f) colors[v * 4] *= 0.7f;
                // under a cap the hair is pressed inside the skull: the bare back of the head with a fringe below it looked
                // from behind like a face with a black beard, so the back of the head takes the colour of the hair
                if (cap is not null && !shaved && kind == Skin && frame != default
                    && head.Positions[v * 3] < frame.X - 0.045f && head.Positions[v * 3 + 1] > frame.Y - 0.065f)
                    (colors[v * 4], colors[v * 4 + 1], colors[v * 4 + 2], colors[v * 4 + 3]) = (1, 1, 1, Hair);
                if (eyes is not { } iris || kind != Colour) continue;
                // the iris of the face and its lighter lower half
                var light = colors[v * 4] == CharacterRig.IrisRed * CharacterRig.IrisGlow ? CharacterRig.IrisGlow : 1;
                if (colors[v * 4] == CharacterRig.IrisRed * light && colors[v * 4 + 1] == CharacterRig.IrisGreen * light && colors[v * 4 + 2] == CharacterRig.IrisBlue * light)
                    (colors[v * 4], colors[v * 4 + 1], colors[v * 4 + 2]) = (Linear((iris >> 16 & 255) / 255f) * light, Linear((iris >> 8 & 255) / 255f) * light, Linear((iris & 255) / 255f) * light);
            }
            _colors.AddRange(colors);
            foreach (var i in head.Indices) _indices.Add(first + i);
            _chunks.Add(new FigureChunk("head", first, positions.Length / 3, 0, head.Indices.Length));
        }

        public void Add(string source, Raw raw, Group[] groups, int color, bool bareTop, bool bareLow, Grip? grip = null, bool hangs = false)
        {
            int first = _positions.Count / 3, from = _indices.Count;
            for (var v = 0; v < raw.Groups.Length; v++)
            {
                float x = raw.Positions[v * 3], y = raw.Positions[v * 3 + 1], z = raw.Positions[v * 3 + 2];
                if (grip is { } held)
                {
                    (x, y, z) = held.Place(x, y, z);
                    _bones.AddRange([held.Bone, hangs ? HangsFromGrip : 0, 0, 0]);
                    _weights.AddRange([1, 0, 0, 0]);
                }
                else
                {
                    var second = raw.Skin[v * 3 + 2] / 255f;
                    _bones.AddRange([raw.Skin[v * 3], raw.Skin[v * 3 + 1], 0, 0]);
                    _weights.AddRange([1 - second, second, 0, 0]);
                }
                _positions.Add(x); _positions.Add(y); _positions.Add(z);

                var group = groups[raw.Groups[v]];
                var value = group.Values[Math.Min(color, group.Values.Length - 1)];
                var flag = group.Flag;
                if ((flag == UnderTop && bareTop) || (flag == UnderLow && bareLow)) (flag, value) = (Skin, 128);
                if (flag is Skin or Hair)
                {
                    // a shade of the person's own skin or hair; the shader takes the colour
                    var shade = Linear(value / 128f);
                    // the other channels of skin are the stubble and blush of a face: none on a body
                    _colors.AddRange(flag == Skin ? [shade, 0, 0, flag] : [shade, shade, shade, flag]);
                }
                else _colors.AddRange([Linear((value >> 16 & 255) / 255f), Linear((value >> 8 & 255) / 255f), Linear((value & 255) / 255f), Colour]);
            }
            // Godot's front faces are clockwise, the source's counter-clockwise
            for (var i = 0; i + 2 < raw.Indices.Length; i += 3)
            {
                _indices.Add(first + raw.Indices[i]);
                _indices.Add(first + raw.Indices[i + 2]);
                _indices.Add(first + raw.Indices[i + 1]);
            }
            _chunks.Add(new FigureChunk(source, first, raw.Groups.Length, from, _indices.Count - from));
        }

        /// <summary>Draws the shirt or trousers that stick out of the coat in: seen from the middle of the body at its height.</summary>
        public void Tuck(string inner, string coat, bool hem = false, (float Low, float High) bare = default)
        {
            if (Chunk(coat) is not { } over || Chunk(inner) is not { } under) return;
            // the trunk and the legs share one middle, an arm has its own
            int Part(int v)
            {
                var bone = (int)(_weights[v * 4] >= _weights[v * 4 + 1] ? _bones[v * 4] : _bones[v * 4 + 1]);
                return bone is >= 2 and <= 6 or >= 16 and <= 19 ? 0 : bone;
            }
            var around = Enumerable.Range(over.FirstVertex, over.Vertices).ToLookup(Part);
            var covered = new bool[under.Vertices];
            for (var v = under.FirstVertex; v < under.FirstVertex + under.Vertices; v++)
            {
                var at = At(v);
                var (sum, n) = (Vector3.Zero, 0);
                foreach (var c in around[Part(v)])
                    if (MathF.Abs(At(c).Y - at.Y) < 0.07f) (sum, n) = (sum + At(c), n + 1);
                if (n >= 6) covered[v - under.FirstVertex] = Within(v, new Vector3(sum.X / n, at.Y, sum.Z / n), over);
                // just under the hem too: what starts outside it crossed the edge in teeth
                if (hem && !covered[v - under.FirstVertex] && Part(v) == 0)
                    for (var up = 0.015f; up <= 0.046f; up += 0.015f)
                    {
                        var (ring, count) = (Vector3.Zero, 0);
                        foreach (var c in around[0])
                            if (MathF.Abs(At(c).Y - at.Y - up) < 0.07f) (ring, count) = (ring + At(c), count + 1);
                        if (count >= 6 && Within(v, new Vector3(ring.X / count, at.Y + up, ring.Z / count), over, up)) break;
                    }
            }
            // what lies wholly under the cover is never seen, and bending it came through in jagged edges
            bool Gone(int i) => _indices[i] - under.FirstVertex is var v && v >= 0 && v < under.Vertices && covered[v]
                && !(At(_indices[i]).Y > bare.Low && At(_indices[i]).Y < bare.High);
            for (var i = under.FirstIndex; i + 2 < under.FirstIndex + under.Indices; i += 3)
                if (Gone(i) && Gone(i + 1) && Gone(i + 2)) _indices[i + 1] = _indices[i + 2] = _indices[i];
        }

        /// <summary>Leaves out the skin of the legs between the hem and the waist of the trousers.</summary>
        public void HideLegs(string trousers, float above)
        {
            if (Chunk(trousers) is not { } over || Chunk("body") is not { } body) return;
            float low = float.MaxValue, high = float.MinValue;
            for (var v = over.FirstVertex; v < over.FirstVertex + over.Vertices; v++)
                (low, high) = (MathF.Min(low, At(v).Y), MathF.Max(high, At(v).Y));
            bool Covered(int v) => Heaviest(v) is 2 or 3 or >= 16 and <= 19 && At(v).Y > low + 0.02f && At(v).Y < high + (Heaviest(v) is 2 or 3 ? above : 0);
            for (var i = body.FirstIndex; i + 2 < body.FirstIndex + body.Indices; i += 3)
                // a triangle without area instead of a removed one: the runs of the chunks stay as they are
                if (Covered(_indices[i]) && Covered(_indices[i + 1]) && Covered(_indices[i + 2]))
                    _indices[i + 1] = _indices[i + 2] = _indices[i];
        }

        /// <summary>Leaves out the skin of the feet, which is inside a closed shoe.</summary>
        public void HideFeet()
        {
            if (Chunk("body") is not { } body) return;
            bool Inside(int v) => Heaviest(v) is 20 or 21 && At(v).Y < 0.085f;
            for (var i = body.FirstIndex; i + 2 < body.FirstIndex + body.Indices; i += 3)
                if (Inside(_indices[i]) && Inside(_indices[i + 1]) && Inside(_indices[i + 2])) _indices[i + 1] = _indices[i + 2] = _indices[i];
        }

        /// <summary>A shirt worn inside the waistband: it ends just under its edge, so the line between them is the band's own.</summary>
        public void TuckIn(string top, string bottom)
        {
            if (Chunk(top) is not { } shirt || Chunk(bottom) is not { } band) return;
            var edge = Enumerable.Range(band.FirstVertex, band.Vertices).Max(v => At(v).Y) - 0.02f;
            for (var v = shirt.FirstVertex; v < shirt.FirstVertex + shirt.Vertices; v++)
                if (Heaviest(v) is >= 1 and <= 6 or >= 16 and <= 19 && _positions[v * 3 + 1] < edge)
                {
                    // and drawn in a little, or its corners stood out of the band at the hips
                    (_positions[v * 3], _positions[v * 3 + 1], _positions[v * 3 + 2]) = (_positions[v * 3] * 0.94f, edge, _positions[v * 3 + 2] * 0.94f);
                }
        }

        /// <summary>Lets the front of a top fall from the bust in a slope instead of going straight back in under it.</summary>
        public void HangFromBust(string garment)
        {
            if (Chunk(garment) is not { } cloth) return;
            var trunk = Enumerable.Range(cloth.FirstVertex, cloth.Vertices).Where(v => Heaviest(v) is >= 1 and <= 6).ToList();
            var bust = trunk.Where(v => At(v).Y is > 1.2f and < 1.33f).ToList();
            foreach (var v in trunk.Where(v => At(v).Y is > 1.1f and < 1.27f && At(v).X > NeckX + 0.03f))
            {
                var at = At(v);
                var out_ = bust.Where(b => MathF.Abs(At(b).Z - at.Z) < 0.045f).Select(b => (X: At(b).X, At(b).Y)).DefaultIfEmpty((at.X, at.Y)).MaxBy(b => b.X);
                _positions[v * 3] = MathF.Max(at.X, out_.X - MathF.Max(0, out_.Y - at.Y) * 0.3f);
            }
        }

        /// <summary>Gives the trunk of a garment a little more room round the body; arms keep their shape.</summary>
        public void Widen(string garment, float by)
        {
            if (Chunk(garment) is not { } cloth) return;
            var trunk = Enumerable.Range(cloth.FirstVertex, cloth.Vertices).Where(v => Heaviest(v) is >= 1 and <= 6).ToList();
            if (trunk.Count == 0) return;
            var middle = (trunk.Min(v => At(v).Z) + trunk.Max(v => At(v).Z)) / 2;
            foreach (var v in trunk)
                (_positions[v * 3], _positions[v * 3 + 2]) = (_positions[v * 3] * by, middle + (_positions[v * 3 + 2] - middle) * by);
        }

        /// <summary>Leaves out the skin round the hips of a figure that is one mesh with its clothes on.</summary>
        public void HideHips(bool female, string? dress = null, string? waist = null, string? top = null)
        {
            if (Chunk("body") is not { } body) return;
            var joint = female ? 1f : 0.936f;
            var floor = joint - 0.36f;
            if (dress is not null && Chunk(dress) is { } over)
                floor = MathF.Max(floor, Enumerable.Range(over.FirstVertex, over.Vertices).Min(v => At(v).Y) + 0.02f);
            var ceiling = joint + 0.09f;
            // a top that ends above the waistband leaves a midriff: no window through it
            if (waist is not null && Chunk(waist) is { } band && top is not null && Chunk(top) is { } shirt
                && Enumerable.Range(shirt.FirstVertex, shirt.Vertices).Min(v => At(v).Y) > Enumerable.Range(band.FirstVertex, band.Vertices).Max(v => At(v).Y))
                ceiling = MathF.Min(ceiling, Enumerable.Range(band.FirstVertex, band.Vertices).Max(v => At(v).Y) - 0.004f);
            bool Skinned(int v) => (int)_colors[v * 4 + 3] == Skin && Heaviest(v) is 1 or 2 or 3 or >= 16 and <= 19;
            for (var i = body.FirstIndex; i + 2 < body.FirstIndex + body.Indices; i += 3)
            {
                int a = _indices[i], b = _indices[i + 1], c = _indices[i + 2];
                if (!Skinned(a) || !Skinned(b) || !Skinned(c)) continue;
                float low = MathF.Min(At(a).Y, MathF.Min(At(b).Y, At(c).Y)), high = MathF.Max(At(a).Y, MathF.Max(At(b).Y, At(c).Y));
                // the faces of a thigh are long: by their highest corner, but never one that reaches down past a skirt
                if (high > joint - 0.15f && high < ceiling && low > floor) _indices[i + 1] = _indices[i + 2] = a;
            }
        }

        /// <summary>
        /// A baked person in long trousers still has their underwear on under them, which came through the seat as white or
        /// black patches. It is the cloth round the hips that is neither on the legs below nor on the trunk above.
        /// </summary>
        public void HideUnderwear()
        {
            if (Chunk("body") is not { } body) return;
            (float, float, float) Colour_(int v) => (_colors[v * 4], _colors[v * 4 + 1], _colors[v * 4 + 2]);
            var mine = Enumerable.Range(body.FirstVertex, body.Vertices).Where(v => (int)_colors[v * 4 + 3] == Colour).ToList();
            var legs = mine.Where(v => Heaviest(v) is ThighL or ThighR && At(v).Y is > 0.45f and < 0.7f).Select(Colour_).ToHashSet();
            // bare legs: a skirt or shorts, which are what is on the hips
            if (legs.Count == 0) return;
            var trunk = mine.Where(v => Heaviest(v) is > Hips and <= Chest).Select(Colour_).ToHashSet();
            bool Under_(int v) => (int)_colors[v * 4 + 3] == Colour && At(v).Y is > 0.7f and < 0.93f && Heaviest(v) is Hips or ThighL or ThighR
                && !legs.Contains(Colour_(v)) && !trunk.Contains(Colour_(v));
            for (var i = body.FirstIndex; i + 2 < body.FirstIndex + body.Indices; i += 3)
                if (Under_(_indices[i]) && Under_(_indices[i + 1]) && Under_(_indices[i + 2])) _indices[i + 1] = _indices[i + 2] = _indices[i];
        }

        /// <summary>Keeps ankle and shoe collar inside the hem of a long trouser leg.</summary>
        public void AnklesInside(string trousers, IEnumerable<string> inner)
        {
            if (Chunk(trousers) is not { } legs) return;
            foreach (var bone in (int[])[17, 19])
            {
                var leg = Enumerable.Range(legs.FirstVertex, legs.Vertices).Where(v => Heaviest(v) == bone).ToList();
                if (leg.Count == 0) continue;
                var low = leg.Min(v => At(v).Y);
                if (low > 0.2f) continue; // short trousers
                var hem = leg.Where(v => At(v).Y < low + 0.05f).ToList();
                var middle = new Vector3((hem.Min(v => At(v).X) + hem.Max(v => At(v).X)) / 2, 0, (hem.Min(v => At(v).Z) + hem.Max(v => At(v).Z)) / 2);
                var most = 0.8f * hem.Min(v => Flat(At(v) - middle));
                foreach (var source in inner)
                {
                    // the shaft of a boot goes round the trousers and stays
                    if (Chunk(source) is not { } chunk || (source != "body" && Tall(chunk))) continue;
                    for (var v = chunk.FirstVertex; v < chunk.FirstVertex + chunk.Vertices; v++)
                    {
                        if (Heaviest(v) != bone || At(v).Y < low - 0.015f || At(v).Y > low + 0.12f) continue;
                        var radius = Flat(At(v) - middle);
                        if (radius <= most) continue;
                        (_positions[v * 3], _positions[v * 3 + 2]) = (middle.X + (At(v).X - middle.X) * most / radius, middle.Z + (At(v).Z - middle.Z) * most / radius);
                    }
                }
            }
        }

        /// <summary>
        /// The pelvis of a pair of trousers is one tube round both thighs that hangs on the hips: its flat lower edge stood
        /// out beside the legs as a flap. Each side of that edge is drawn onto its own thigh and goes with it.
        /// </summary>
        public void Pelvis(string trousers)
        {
            if (Chunk(trousers) is not { } chunk) return;
            var all = Enumerable.Range(chunk.FirstVertex, chunk.Vertices).ToList();
            var hips = all.Where(v => Heaviest(v) == Hips).ToList();
            if (hips.Count == 0) return;
            var low = hips.Min(v => At(v).Y);
            var rim = hips.Where(v => At(v).Y < low + 0.005f).ToList();
            // below the open top of both leg tubes, which slant: above it the sky showed through
            var tops = ((int[])[ThighL, ThighR]).Select(bone => all.Where(v => Heaviest(v) == bone && At(v).Y > low && At(v).Y < low + 0.16f).Select(v => At(v).Y).DefaultIfEmpty(low).Min()).Min();
            var high = MathF.Max(low, MathF.Min(low + 0.045f, tops - 0.015f));

            // the middle and the width of a thigh at that height, between the ring of its tube above and the one below
            (float X, float Z, float Round)? Thigh(int bone)
            {
                var tube = all.Where(v => Heaviest(v) == bone && At(v).Y > low - 0.12f && At(v).Y < low + 0.16f).ToList();
                var under = tube.Where(v => At(v).Y <= low).ToList();
                var over = tube.Where(v => At(v).Y > low).ToList();
                if (under.Count < 5 || over.Count < 5) return null;
                (float X, float Z, float Round, float Y) Ring(List<int> of)
                {
                    float x = (of.Min(v => At(v).X) + of.Max(v => At(v).X)) / 2, z = (of.Min(v => At(v).Z) + of.Max(v => At(v).Z)) / 2;
                    return (x, z, of.Average(v => Flat(At(v) - new Vector3(x, 0, z))), of.Average(v => At(v).Y));
                }
                var (a, b) = (Ring(under), Ring(over));
                var t = Math.Clamp((high - a.Y) / (b.Y - a.Y), 0, 1);
                return (float.Lerp(a.X, b.X, t), float.Lerp(a.Z, b.Z, t), float.Lerp(a.Round, b.Round, t));
            }
            if (rim.Count < 8 || Thigh(ThighL) is not { } left || Thigh(ThighR) is not { } right) return;
            var middle = (left.Z + right.Z) / 2;
            // the open top of each leg goes just inside the pelvis: its corners stood out at the hip
            foreach (var bone in (int[])[ThighL, ThighR])
            {
                var top = all.Where(v => Heaviest(v) == bone && At(v).Y > high && At(v).Y < low + 0.16f).ToList();
                if (top.Count == 0) continue;
                float x = (top.Min(v => At(v).X) + top.Max(v => At(v).X)) / 2, z = (top.Min(v => At(v).Z) + top.Max(v => At(v).Z)) / 2;
                foreach (var v in top)
                    (_positions[v * 3], _positions[v * 3 + 2]) = (x + (At(v).X - x) * 0.9f, z + (At(v).Z - z) * 0.9f);
            }
            foreach (var v in rim)
            {
                var at = At(v);
                // the crotch stays between the legs, higher up
                if (MathF.Abs(at.Z - middle) < 0.035f)
                {
                    _positions[v * 3 + 1] = high + 0.025f;
                    continue;
                }
                var bone = at.Z < middle ? ThighL : ThighR;
                var leg = at.Z < middle ? left : right;
                var from = new Vector3(at.X - leg.X, 0, at.Z - leg.Z);
                var to = from / MathF.Max(1e-4f, Flat(from)) * (leg.Round - 0.002f);
                (_positions[v * 3], _positions[v * 3 + 1], _positions[v * 3 + 2]) = (leg.X + to.X, high, leg.Z + to.Z);
                (_bones[v * 4], _bones[v * 4 + 1]) = (bone, Hips);
                (_weights[v * 4], _weights[v * 4 + 1]) = (0.9f, 0.1f);
            }
        }

        /// <summary>
        /// Lets the tail of a long coat, a dress or a skirt go with the legs: the bake hangs it on the hips, so that it
        /// stood under the seat as a block. In the middle it follows both legs by half (walking they cancel out,
        /// sitting it folds over the lap), towards a side the leg of that side.
        /// </summary>
        public void Drape(IReadOnlyList<string> sources, bool female)
        {
            // the height of the hip joints of the two rigs, in bind space
            var joint = female ? 1f : 0.936f;
            foreach (var chunk in _chunks.Where(c => sources.Contains(c.Source)))
                for (var v = chunk.FirstVertex; v < chunk.FirstVertex + chunk.Vertices; v++)
                {
                    if (Heaviest(v) is < 1 or > 3) continue;
                    var down = Math.Clamp((joint - 0.01f - _positions[v * 3 + 1]) / 0.16f, 0, 1);
                    if (down <= 0) continue;
                    // the front goes less far than the back: turned all the way it stood up over the lap as a blade
                    var share = down * down * (3 - 2 * down) * Math.Clamp(0.95f - (_positions[v * 3] - 0.04f) * 3, 0.68f, 0.95f);
                    // wide across: walking, the sides then spread only a little
                    // hardly by side: the legs of the bake stand one before the other, and standing straight they turned the
                    // two sides of a skirt opposite ways, so that it hung askew
                    var left = Math.Clamp(0.5f - (_positions[v * 3 + 2] + 0.027f) / (female ? 1.2f : 0.4f), 0, 1);
                    (_bones[v * 4], _bones[v * 4 + 1], _bones[v * 4 + 2]) = (2, 16, 18);
                    (_weights[v * 4], _weights[v * 4 + 1], _weights[v * 4 + 2]) = (1 - share, share * left, share * (1 - left));
                }
        }

        /// <summary>
        /// Joins the sleeve to the trunk. The bake ends the upper arm in a tube of its own that stands higher than the
        /// slope of the trunk beside the neck: its top is brought under one line from that slope to just outside the
        /// widest ring of the chest, and the tube no further out than that.
        /// </summary>
        public void Shoulders(IReadOnlyList<string> sources, string? under = null)
        {
            // the widest chest of all layers is the one that is seen; the heights are those of the two rigs
            float left = float.MaxValue, right = float.MinValue;
            foreach (var chunk in _chunks.Where(c => sources.Contains(c.Source)))
                for (var v = chunk.FirstVertex; v < chunk.FirstVertex + chunk.Vertices; v++)
                    if (Heaviest(v) == Chest && _positions[v * 3 + 1] > ShoulderHigh - 0.06f)
                        (left, right) = (MathF.Min(left, _positions[v * 3 + 2]), MathF.Max(right, _positions[v * 3 + 2]));
            if (left >= right) return;
            var middle = (left + right) / 2;
            var half = (right - left) / 2;
            var end = half + Cap;
            // the bake runs the trunk of a top up round the neck as a high closed collar: it is summer. The rings above the
            // shoulders are pressed down into a round neck, lower in front than behind
            foreach (var chunk in _chunks.Where(c => sources.Contains(c.Source)))
                for (var v = chunk.FirstVertex; v < chunk.FirstVertex + chunk.Vertices; v++)
                {
                    if (Heaviest(v) is not (Chest or Chest + 1) || (int)_colors[v * 4 + 3] == Skin || _positions[v * 3 + 1] <= ShoulderHigh) continue;
                    var front = Math.Clamp((_positions[v * 3] - NeckX) / 0.07f, -1, 1);
                    var share = (MathF.Min(_positions[v * 3 + 1], CollarTop) - ShoulderHigh) / (CollarTop - ShoulderHigh);
                    _positions[v * 3 + 1] = ShoulderHigh + share * (Neckline - NeckDrop * front - ShoulderHigh);
                }
            foreach (var chunk in _chunks.Where(c => sources.Contains(c.Source) || c.Source == under))
                for (var v = chunk.FirstVertex; v < chunk.FirstVertex + chunk.Vertices; v++)
                {
                    if (Heaviest(v) is not (ArmL or ArmR)) continue;
                    var at = At(v);
                    // the elbow is further down
                    if (at.Y < ShoulderLow) continue;
                    var side = MathF.Sign(at.Z - middle);
                    // the skin stays a little inside the sleeve that is over it
                    var inside = (int)_colors[v * 4 + 3] == Skin || chunk.Source == under && !sources.Contains(under) ? 0.009f : 0;
                    var out_ = MathF.Min(MathF.Abs(at.Z - middle), end - inside);
                    // the top of the sleeve runs on from the slope of the shoulder and rounds off: a flat cap on top of
                    // the arm stuck out as a little wing
                    var roof = out_ <= half * 0.64f ? NeckHigh
                        : out_ <= half * 0.95f ? NeckHigh + (ShoulderHigh - NeckHigh) * (out_ - half * 0.64f) / (half * 0.31f)
                        : ShoulderHigh + (CapLow - ShoulderHigh) * (out_ - half * 0.95f) / (end - half * 0.95f);
                    _positions[v * 3 + 1] = MathF.Min(at.Y, roof - 0.004f - inside);
                    _positions[v * 3 + 2] = middle + side * out_;
                }
        }

        /// <summary>Draws the ring of a scarf or a necklace in round the neck and lets it sit on the shoulders.</summary>
        public void Collar(string garment)
        {
            if (Chunk(garment) is not { } chunk) return;
            for (var v = chunk.FirstVertex; v < chunk.FirstVertex + chunk.Vertices; v++)
            {
                if (_positions[v * 3 + 1] < 1.44f) continue;
                _positions[v * 3] = NeckX + (_positions[v * 3] - NeckX) * 0.82f;
                _positions[v * 3 + 1] -= 0.012f;
                _positions[v * 3 + 2] = NeckZ + (_positions[v * 3 + 2] - NeckZ) * 0.82f;
            }
        }

        /// <summary>Puts each of the two shin guards on the front of its own shin, bent with that shin.</summary>
        public void OnShins(string garment)
        {
            if (Chunk(garment) is not { } guard || Chunk("body") is not { } body) return;
            var leg = Enumerable.Range(body.FirstVertex, body.Vertices).Where(v => _positions[v * 3 + 1] is > 0.08f and < 0.52f).ToList();
            var mine = Enumerable.Range(guard.FirstVertex, guard.Vertices).ToList();
            foreach (var side in mine.GroupBy(v => _positions[v * 3 + 2] > 0).ToList())
            {
                var shin = leg.Where(v => _positions[v * 3 + 2] > 0 == side.Key).ToList();
                if (shin.Count == 0) continue;
                var (x, z) = (side.Average(v => _positions[v * 3]), side.Average(v => _positions[v * 3 + 2]));
                foreach (var v in side.ToList())
                {
                    var y = _positions[v * 3 + 1];
                    var near = shin.OrderBy(b => MathF.Abs(_positions[b * 3 + 1] - y)).Take(8).ToList();
                    var front = near.Max(b => _positions[b * 3]);
                    var middle = (near.Min(b => _positions[b * 3 + 2]) + near.Max(b => _positions[b * 3 + 2])) / 2;
                    var on = near.MaxBy(b => _positions[b * 3]);
                    _positions[v * 3] = front + 0.004f + (_positions[v * 3] - x);
                    _positions[v * 3 + 2] = middle + (_positions[v * 3 + 2] - z);
                    for (var k = 0; k < 4; k++) (_bones[v * 4 + k], _weights[v * 4 + k]) = (_bones[on * 4 + k], _weights[on * 4 + k]);
                }
            }
        }

        /// <summary>
        /// Replaces the apron with a bib, a skirt and two straps round the neck, laid on the front of what is worn under it.
        /// </summary>
        public void Fit(string apron, IReadOnlyList<string> under)
        {
            if (Chunk(apron) is not { } old) return;
            var covers = _chunks.Where(c => under.Contains(c.Source)).ToList();
            var cloth = Enumerable.Range(old.FirstVertex, old.Vertices).MinBy(v => _positions[v * 3 + 1]);
            for (var i = old.FirstIndex; i + 2 < old.FirstIndex + old.Indices; i += 3) _indices[i + 1] = _indices[i + 2] = _indices[i];
            var into = new List<int>();

            // what is furthest to the front at this height and place across, arms not counted
            (float X, int On) Front(float y, float z)
            {
                var (far, on) = (float.MinValue, -1);
                foreach (var cover in covers)
                    for (var i = cover.FirstIndex; i + 2 < cover.FirstIndex + cover.Indices; i += 3)
                    {
                        int a = _indices[i], b = _indices[i + 1], d = _indices[i + 2];
                        if (Heaviest(a) is >= ArmL and <= 15) continue;
                        Vector3 p = At(a), q = At(b), r = At(d);
                        var det = (q.Z - r.Z) * (p.Y - r.Y) + (r.Y - q.Y) * (p.Z - r.Z);
                        if (MathF.Abs(det) < 1e-9f) continue;
                        var u = ((q.Z - r.Z) * (y - r.Y) + (r.Y - q.Y) * (z - r.Z)) / det;
                        var w = ((r.Z - p.Z) * (y - r.Y) + (p.Y - r.Y) * (z - r.Z)) / det;
                        if (u < -0.01f || w < -0.01f || u + w > 1.01f) continue;
                        var x = u * p.X + w * q.X + (1 - u - w) * r.X;
                        if (x > far) (far, on) = (x, a);
                    }
                return (far, on);
            }

            int Vertex(Vector3 at, int bonesOf)
            {
                var v = _positions.Count / 3;
                _positions.AddRange([at.X, at.Y, at.Z]);
                for (var k = 0; k < 4; k++) _colors.Add(_colors[cloth * 4 + k]);
                for (var k = 0; k < 4; k++) _bones.Add(_bones[bonesOf * 4 + k]);
                for (var k = 0; k < 4; k++) _weights.Add(_weights[bonesOf * 4 + k]);
                return v;
            }

            // both faces: a strap and the edge of an apron are seen from behind too
            void Join(int[] upper, int[] lower)
            {
                for (var k = 0; k + 1 < upper.Length; k++)
                    into.AddRange([upper[k], lower[k], upper[k + 1], upper[k + 1], lower[k], lower[k + 1],
                        upper[k], upper[k + 1], lower[k], upper[k + 1], lower[k + 1], lower[k]]);
            }

            const float High = 1.3f, Low = 0.68f, Waist = 0.98f, Tie = 1.04f, Step = 0.034f, BibTop = 0.062f, BibFoot = 0.086f, Skirt = 0.105f, Hem = 0.125f;
            const int Across = 8;
            var drawn = new List<(float Y, float Most, int On, float Half)>();
            var above = float.MinValue;
            var (first, on) = (-1, -1);

            // a corner of the sheet: a little round the sides, and below the hips following both thighs alike (the legs
            // of the bake stand one before the other, left and right apart would twist the sheet)
            int Corner(float y, float z, float half, float most, int bonesOf, float lift)
            {
                var side = (z - NeckZ) / half;
                var v = Vertex(new Vector3(most + 0.014f + lift - 0.022f * side * side + MathF.Max(0, Waist - y) * 0.1f, y, z), bonesOf);
                if (y >= Waist) return v;
                var down = Math.Clamp((Waist - y) / 0.16f, 0, 1);
                var share = down * down * (3 - 2 * down) * 0.45f;
                (_bones[v * 4], _bones[v * 4 + 1], _bones[v * 4 + 2]) = ((byte)Heaviest(bonesOf), ThighL, ThighR);
                (_weights[v * 4], _weights[v * 4 + 1], _weights[v * 4 + 2], _weights[v * 4 + 3]) = (1 - share, share / 2, share / 2, 0);
                return v;
            }

            var heights = Enumerable.Range(0, (int)MathF.Ceiling((High - Low) / Step) + 1).Select(n => MathF.Max(Low, High - n * Step))
                .Concat([Tie, Tie - 0.001f]).OrderDescending().ToList();
            int[]? last = null;
            foreach (var y in heights)
            {
                // cut to shape: a bib that widens downward and a skirt that flares a little, not two slabs
                var half = y >= Tie ? float.Lerp(BibFoot, BibTop, (y - Tie) / (High - Tie)) : float.Lerp(Skirt, Hem, (Tie - y) / (Tie - Low));
                // the front is read down to the hips only, the skirt hangs straight from there
                var seen = y >= Waist;
                var hits = Enumerable.Range(0, Across + 1).Select(k => NeckZ + half * (2f * k / Across - 1)).Select(z => (Z: z, Hit: seen ? Front(y, z) : (X: 0f, On: -1))).ToList();
                if (seen && hits.All(h => h.Hit.On < 0)) continue;
                var most = seen ? hits.Max(h => h.Hit.X) : above;
                // the belly and the hips do not push it further out than a hand below the chest
                if (y < 1.1f && above > float.MinValue) most = MathF.Min(most, above + 0.006f);
                // cloth that hangs never goes back in under what is above it
                if (y < 1.1f) most = MathF.Max(most, above - 0.012f);
                // the whole sheet hangs from the chest: the pose turns the hips against it, which bent an apron into an S
                if (seen && (y > 1.18f || on < 0)) on = hits.Where(h => h.Hit.On >= 0).MinBy(h => MathF.Abs(h.Z - NeckZ)).Hit.On;
                var row = hits.Select(h => Corner(y, h.Z, half, most, on, 0)).ToArray();
                above = most;
                if (first < 0) first = on;
                if (last is not null) Join(last, row);
                last = row;
                drawn.Add((y, most, on, half));
            }

            // darker on a light apron, lighter on a black one
            void Seam(float top, float bottom, float half)
            {
                int[]? upper = null;
                foreach (var y in (float[])[top, (top + bottom) / 2, bottom])
                {
                    var at = drawn.MinBy(r => MathF.Abs(r.Y - y));
                    var row = Enumerable.Range(0, Across + 1).Select(k =>
                    {
                        var v = Corner(y, NeckZ + half * (2f * k / Across - 1), at.Half, at.Most, at.On, 0.006f);
                        for (var ch = 0; ch < 3; ch++) _colors[v * 4 + ch] = float.Lerp(_colors[v * 4 + ch], 0.18f, 0.6f);
                        return v;
                    }).ToArray();
                    if (upper is not null) Join(upper, row);
                    upper = row;
                }
            }

            if (drawn.Count == 0) return;
            Seam(Tie + 0.006f, Tie - 0.014f, Skirt);
            Seam(0.9f, 0.885f, 0.065f);

            (float X, float Y, float Z)[] way = [(0.25f, High, 0.07f), (0.22f, 1.38f, 0.066f), (0.16f, 1.44f, 0.062f), (0.08f, 1.47f, 0.058f), (0f, 1.47f, 0.055f)];
            foreach (var side in (float[])[-1, 1])
            {
                int[]? end = null;
                for (var i = 0; i + 1 < way.Length; i++)
                    for (var step = i == 0 ? 0 : 1; step <= 3; step++)
                    {
                        var t = step / 3f;
                        var at = Vector3.Lerp(new Vector3(way[i].X, way[i].Y, way[i].Z), new Vector3(way[i + 1].X, way[i + 1].Y, way[i + 1].Z), t);
                        var row = ((float[])[-0.011f, 0.011f]).Select(edge =>
                        {
                            var v = Vertex(new Vector3(at.X, at.Y, NeckZ + side * at.Z + edge), first);
                            Lay(v, covers);
                            return v;
                        }).ToArray();
                        if (end is not null) Join(end, row);
                        end = row;
                    }
            }
            _chunks.Add(new FigureChunk(apron, 0, 0, _indices.Count, into.Count));
            var from = into.Min();
            _chunks[^1] = new FigureChunk(apron, from, into.Max() - from + 1, _indices.Count, into.Count);
            _indices.AddRange(into);
        }

        /// <summary>
        /// Lays the straps of a bag over the clothes. The bake has them as a few long straight ribbons, which cut through
        /// the shoulder and the chest: they are cut short and every point is put just outside the outermost layer, seen
        /// from the spine.
        /// </summary>
        public void Straps(string bag, IReadOnlyList<string> over)
        {
            if (Chunk(bag) is not { } chunk) return;
            var covers = _chunks.Where(c => over.Contains(c.Source)).ToList();
            if (covers.Count == 0) return;
            // the shapes of the bag: triangles that share a corner
            var parent = new Dictionary<Vector3, Vector3>();
            Vector3 Root(Vector3 p) => parent.TryAdd(p, p) || parent[p] == p ? p : parent[p] = Root(parent[p]);
            var end = chunk.FirstIndex + chunk.Indices;
            for (var i = chunk.FirstIndex; i + 2 < end; i += 3)
                for (var k = 1; k < 3; k++) parent[Root(At(_indices[i + k]))] = Root(At(_indices[i]));
            var straps = parent.Keys.ToList().GroupBy(Root)
                .Where(shape => shape.Count() is > 8 and <= 40 && (shape.Max(p => p.Y) - shape.Min(p => p.Y)) > 0.2f)
                .Select(shape => shape.Key).ToHashSet();
            if (straps.Count == 0) return;
            // the pack itself hangs a hand clear of the back: against it
            if (bag.StartsWith("rugzak", StringComparison.Ordinal))
            {
                var pack = Enumerable.Range(chunk.FirstVertex, chunk.Vertices).Where(v => !straps.Contains(Root(At(v)))).ToList();
                var back = covers.SelectMany(c => Enumerable.Range(c.FirstVertex, c.Vertices)).Where(v => Heaviest(v) is 4 or Chest).Select(v => At(v).X).DefaultIfEmpty().Min();
                if (pack.Count > 0 && back - pack.Max(v => At(v).X) is > 0.01f and var gap)
                    foreach (var v in pack) _positions[v * 3] += gap - 0.004f;
            }

            var cut = new List<int>();
            var rug = bag.StartsWith("rugzak", StringComparison.Ordinal);
            var cloth = -1;
            for (var i = chunk.FirstIndex; i + 2 < end; i += 3)
                if (straps.Contains(Root(At(_indices[i]))))
                {
                    cloth = _indices[i];
                    // the loops of a backpack are baked round a wider chest and came out in shreds: new bands are laid below
                    if (!rug) Cut(_indices[i], _indices[i + 1], _indices[i + 2], cut, 0);
                    _indices[i + 1] = _indices[i + 2] = _indices[i];
                }
            foreach (var v in cut.Distinct()) Lay(v, covers);
            if (rug && cloth >= 0) Bands(cloth, covers, cut);
            _chunks.Add(new FigureChunk(bag + "-straps", 0, 0, _indices.Count, cut.Count));
            _indices.AddRange(cut);
        }

        // two bands from the top of the pack over the shoulders and down the chest, in the colour of the old ones
        private void Bands(int cloth, List<FigureChunk> covers, List<int> into)
        {
            const float Middle = -0.004f, Apart = 0.118f, Half = 0.019f;
            (float X, float Y)[] way = [(-0.2f, 1.34f), (-0.12f, 1.43f), (-0.02f, 1.465f), (0.07f, 1.47f), (0.15f, 1.46f), (0.22f, 1.41f), (0.25f, 1.33f), (0.25f, 1.24f), (0.25f, 1.16f)];
            foreach (var side in (float[])[-1, 1])
            {
                var last = -1;
                for (var i = 0; i < way.Length - 1; i++)
                    for (var step = i == 0 ? 0 : 1; step <= 4; step++)
                    {
                        float t = step / 4f, x = way[i].X + (way[i + 1].X - way[i].X) * t, y = way[i].Y + (way[i + 1].Y - way[i].Y) * t;
                        var first = _positions.Count / 3;
                        foreach (var edge in (float[])[-Half, 0, Half])
                        {
                            var v = _positions.Count / 3;
                            _positions.AddRange([x, y, Middle + side * Apart + edge]);
                            for (var k = 0; k < 4; k++) _colors.Add(_colors[cloth * 4 + k]);
                            for (var k = 0; k < 4; k++) _bones.Add(_bones[cloth * 4 + k]);
                            for (var k = 0; k < 4; k++) _weights.Add(_weights[cloth * 4 + k]);
                            Lay(v, covers);
                        }
                        if (last >= 0)
                            for (var k = 0; k < 2; k++)
                                into.AddRange([last + k, first + k, last + k + 1, last + k + 1, first + k, first + k + 1,
                                    last + k, last + k + 1, first + k, last + k + 1, first + k + 1, first + k]);
                        last = first;
                    }
            }
        }

        private void Cut(int a, int b, int c, List<int> into, int depth)
        {
            float ab = Vector3.Distance(At(a), At(b)), bc = Vector3.Distance(At(b), At(c)), ca = Vector3.Distance(At(c), At(a));
            var longest = MathF.Max(ab, MathF.Max(bc, ca));
            if (longest < 0.04f || depth > 8)
            {
                into.AddRange([a, b, c]);
                return;
            }
            // turned so that the longest side is a to b
            if (longest == bc) (a, b, c) = (b, c, a);
            else if (longest == ca) (a, b, c) = (c, a, b);
            var m = Between(a, b);
            Cut(a, m, c, into, depth + 1);
            Cut(m, b, c, into, depth + 1);
        }

        private readonly Dictionary<(int, int), int> _between = [];

        private int Between(int a, int b)
        {
            var key = (Math.Min(a, b), Math.Max(a, b));
            if (_between.TryGetValue(key, out var found)) return found;
            var v = _positions.Count / 3;
            for (var k = 0; k < 3; k++) _positions.Add((_positions[a * 3 + k] + _positions[b * 3 + k]) / 2);
            for (var k = 0; k < 4; k++) _colors.Add(_colors[a * 4 + k]);
            for (var k = 0; k < 4; k++) _bones.Add(_bones[a * 4 + k]);
            for (var k = 0; k < 4; k++) _weights.Add(_weights[a * 4 + k]);
            return _between[key] = v;
        }

        // to just outside the covers, on the line from the spine; it bends with the cloth it lies on
        private void Lay(int v, List<FigureChunk> covers)
        {
            var at = At(v);
            var spine = new Vector3(0.05f, Math.Clamp(at.Y, 1.05f, 1.36f), at.Z * 0.6f);
            var far = Vector3.Distance(at, spine);
            if (far < 1e-4f) return;
            var way = (at - spine) / far;
            var (most, on) = (0f, -1);
            foreach (var cover in covers)
                for (var i = cover.FirstIndex; i + 2 < cover.FirstIndex + cover.Indices; i += 3)
                {
                    var a = At(_indices[i]);
                    Vector3 ab = At(_indices[i + 1]) - a, ac = At(_indices[i + 2]) - a;
                    var p = Vector3.Cross(way, ac);
                    var det = Vector3.Dot(ab, p);
                    if (MathF.Abs(det) < 1e-9f) continue;
                    var s = spine - a;
                    var u = Vector3.Dot(s, p) / det;
                    var q = Vector3.Cross(s, ab);
                    var w = Vector3.Dot(way, q) / det;
                    if (u < -0.02f || w < -0.02f || u + w > 1.02f) continue;
                    var hit = Vector3.Dot(ac, q) / det;
                    // the arm beside the trunk is not under a strap
                    if (hit > most && hit < 0.36f && Heaviest(_indices[i]) is not (ArmL or ArmR or 10 or 14)) (most, on) = (hit, _indices[i]);
                }
            if (on < 0) return;
            var to = spine + way * (most + 0.008f);
            (_positions[v * 3], _positions[v * 3 + 1], _positions[v * 3 + 2]) = (to.X, to.Y, to.Z);
            for (var k = 0; k < 4; k++) (_bones[v * 4 + k], _weights[v * 4 + k]) = (_bones[on * 4 + k], _weights[on * 4 + k]);
        }

        // the bones of the two rigs that carry the chest and the upper arms
        private const int Hips = 2, Chest = 5, ArmL = 9, ArmR = 13, ThighL = 16, ThighR = 18;
        private const float Cap = 0.01f, ShoulderHigh = 1.4f, ShoulderLow = 1.33f, CapLow = 1.368f, NeckHigh = 1.438f, CollarTop = 1.488f, Neckline = 1.472f, NeckDrop = 0.014f;

        // how much wider the trunk is made at each height (hip to chest): the bake pinches the waist of every figure
        private static readonly (float Y, float Wide)[] Waist = [(0.95f, 1), (1.0f, 1.05f), (1.05f, 1.11f), (1.12f, 1.18f), (1.16f, 1.12f), (1.2f, 1.07f), (1.28f, 1), (1.33f, 0.95f), (1.4f, 0.97f), (1.45f, 1)];
        private const float NeckWide = 1.14f, NeckX = 0.081f, NeckZ = -0.004f;

        /// <summary>Where a point of the trunk comes to lie across once Silhouette has widened the waist.</summary>
        public static float Widened(float y, float z, bool female)
        {
            if (y <= Waist[0].Y || y >= Waist[^1].Y) return z;
            var i = 1;
            while (Waist[i].Y < y) i++;
            var t = (y - Waist[i - 1].Y) / (Waist[i].Y - Waist[i - 1].Y);
            var wide = 1 + (Waist[i - 1].Wide + (Waist[i].Wide - Waist[i - 1].Wide) * t - 1) * (female ? 0.85f : 1f);
            // the hips of the bind pose stand a little to one side
            var middle = -0.027f + 0.023f * Math.Clamp((y - 0.97f) / 0.25f, 0, 1);
            return middle + (z - middle) * wide;
        }

        /// <summary>A straighter trunk and a sturdier neck: the same for the body and everything on it, so that the layers
        /// stay in order.</summary>
        public void Silhouette(bool female)
        {
            foreach (var chunk in _chunks)
            {
                for (var v = chunk.FirstVertex; v < chunk.FirstVertex + chunk.Vertices; v++)
                {
                    var at = At(v);
                    var bone = Heaviest(v);
                    if (bone is >= Hips and <= Chest && at.Y > Waist[0].Y && at.Y < Waist[^1].Y)
                        _positions[v * 3 + 2] = Widened(at.Y, at.Z, female);
                    else if (bone == Chest && at.Y >= 1.44f && (int)_colors[v * 4 + 3] == Skin)
                    {
                        _positions[v * 3] = NeckX + (at.X - NeckX) * NeckWide;
                        _positions[v * 3 + 2] = NeckZ + (at.Z - NeckZ) * NeckWide;
                    }
                }
                Seat(chunk, ThighL, 1, female);
                Seat(chunk, ThighR, -1, female);
            }
        }

        // the pelvis of the trousers ended in a flat edge right round, which read as a flap hanging under the shirt:
        // its rim follows the leg, low on the outside and up to the crotch on the inside
        private void Seat(FigureChunk chunk, int leg, float inward, bool female)
        {
            var mine = Enumerable.Range(chunk.FirstVertex, chunk.Vertices).Where(v => Heaviest(v) == leg && (int)_colors[v * 4 + 3] == Colour).ToList();
            (float X, float Z, float Round, float Y)? Ring(float low, float high)
            {
                var ring = mine.Where(v => _weights[v * 4] > 0.99f && At(v).Y >= low && At(v).Y <= high).ToList();
                if (ring.Count < 5) return null;
                var x = (ring.Min(v => At(v).X) + ring.Max(v => At(v).X)) / 2;
                var z = (ring.Min(v => At(v).Z) + ring.Max(v => At(v).Z)) / 2;
                return (x, z, ring.Average(v => MathF.Sqrt((At(v).X - x) * (At(v).X - x) + (At(v).Z - z) * (At(v).Z - z))), ring.Average(v => At(v).Y));
            }
            if ((female ? Ring(0.925f, 0.975f) : Ring(0.84f, 0.91f)) is not { } above || (female ? Ring(0.785f, 0.84f) : Ring(0.72f, 0.782f)) is not { } below) return;
            // the two rigs cut the pelvis at their own height, and the female rim hangs on the hips alone
            var rim = female
                ? Enumerable.Range(chunk.FirstVertex, chunk.Vertices).Where(v => Heaviest(v) == Hips && (int)_colors[v * 4 + 3] == Colour
                    && At(v).Y is > 0.895f and < 0.925f && (At(v).Z + 0.027f) * inward < 0)
                : mine.Where(v => _weights[v * 4] <= 0.99f && At(v).Y is > 0.772f and < 0.806f);
            foreach (var v in rim.ToList())
            {
                var at = At(v);
                var t = (at.Y - below.Y) / (above.Y - below.Y);
                float x = below.X + (above.X - below.X) * t, z = below.Z + (above.Z - below.Z) * t;
                var far = MathF.Sqrt((at.X - x) * (at.X - x) + (at.Z - z) * (at.Z - z));
                if (far < 1e-4f) continue;
                var inside = Math.Clamp(1 + (at.Z - z) / far * inward, 0, 1);
                var y = at.Y + (female ? 0.012f : 0.065f) * inside;
                t = (y - below.Y) / (above.Y - below.Y);
                x = below.X + (above.X - below.X) * t;
                z = below.Z + (above.Z - below.Z) * t;
                var round = MathF.Min(far, below.Round + (above.Round - below.Round) * t + 0.002f);
                (_positions[v * 3], _positions[v * 3 + 1], _positions[v * 3 + 2]) = (x + (at.X - x) * round / far, y, z + (at.Z - z) * round / far);
            }
        }

        private static float Flat(Vector3 v) => MathF.Sqrt(v.X * v.X + v.Z * v.Z);

        private bool Tall(FigureChunk chunk) => Enumerable.Range(chunk.FirstVertex, chunk.Vertices).Any(v => At(v).Y > 0.25f);

        private int Heaviest(int v) => (int)(_weights[v * 4] >= _weights[v * 4 + 1] ? _bones[v * 4] : _bones[v * 4 + 1]);

        /// <summary>
        /// Makes everything on the foot bones narrower, shorter and lower, each foot about its own middle and length, and
        /// draws in the collar round the ankle of a low shoe.
        /// </summary>
        public void TrimShoes(string[] shoes)
        {
            foreach (var shoe in shoes)
            {
                if (Chunk(shoe) is not { } chunk) continue;
                var all = Enumerable.Range(chunk.FirstVertex, chunk.Vertices).ToList();
                // the shaft of a boot goes round the trousers and stays
                if (Tall(chunk)) continue;
                foreach (var shin in (int[])[17, 19])
                {
                    var on = all.Where(v => Heaviest(v) == shin).ToList();
                    if (on.Count == 0) continue;
                    var middle = on.Aggregate(Vector3.Zero, (sum, v) => sum + At(v)) / on.Count;
                    // the collar of an ankle boot a little less far, or the leg comes through it
                    var draw = all.Any(v => At(v).Y > 0.19f) ? 0.8f : 0.72f;
                    foreach (var v in on)
                        (_positions[v * 3], _positions[v * 3 + 2]) = (middle.X + (At(v).X - middle.X) * draw, middle.Z + (At(v).Z - middle.Z) * draw);
                }
            }

            foreach (var foot in (int[])[20, 21])
            {
                var on = Enumerable.Range(0, _positions.Count / 3)
                    .Where(v => Heaviest(v) == foot && _positions[v * 3 + 1] < 0.2f).ToList();
                if (on.Count < 8) continue;
                var middle = on.Aggregate(Vector3.Zero, (sum, v) => sum + At(v)) / on.Count;
                float xx = 0, xz = 0, zz = 0;
                foreach (var v in on)
                {
                    var d = At(v) - middle;
                    (xx, xz, zz) = (xx + d.X * d.X, xz + d.X * d.Z, zz + d.Z * d.Z);
                }
                // the length of the foot is where its points spread most on the floor
                var angle = 0.5f * MathF.Atan2(2 * xz, xx - zz);
                Vector3 along = new(MathF.Cos(angle), 0, MathF.Sin(angle)), across = new(-along.Z, 0, along.X);
                foreach (var v in on)
                {
                    var d = At(v) - middle;
                    var to = middle + along * (Vector3.Dot(d, along) * ShoeLong) + across * (Vector3.Dot(d, across) * ShoeWide);
                    (_positions[v * 3], _positions[v * 3 + 1], _positions[v * 3 + 2]) = (to.X, At(v).Y * ShoeHigh, to.Z);
                }
            }
        }

        private const float ShoeLong = 0.75f, ShoeWide = 0.63f, ShoeHigh = 0.82f;

        /// <summary>Presses the hair that comes through a hat back under it, seen from the middle of the head.</summary>
        public void HairUnder(string hat, Vector3 middle)
        {
            if (Chunk(hat) is not { } over) return;
            foreach (var chunk in _chunks.Where(c => c.Source is "head" or "hair"))
                for (var v = chunk.FirstVertex; v < chunk.FirstVertex + chunk.Vertices; v++)
                    // above the brows the scalp too
                    if ((int)_colors[v * 4 + 3] == Hair || _positions[v * 3 + 1] > middle.Y + 0.05f) Within(v, middle, over);
        }

        private FigureChunk? Chunk(string source) => _chunks.Where(c => c.Source == source).Select(c => (FigureChunk?)c).FirstOrDefault();

        private Vector3 At(int v) => new(_positions[v * 3], _positions[v * 3 + 1], _positions[v * 3 + 2]);

        private const float Under = 0.006f, Reach = 0.09f;

        // brings a vertex inside the nearest face of the cover on the line from the middle through it
        // with a lift the vertex is judged that much higher, and keeps its own height
        private bool Within(int v, Vector3 middle, FigureChunk cover, float lift = 0)
        {
            var out_ = At(v) + new Vector3(0, lift, 0) - middle;
            var far = out_.Length();
            if (far < 1e-4f) return false;
            var way = out_ / far;
            var nearest = float.MaxValue;
            for (var i = cover.FirstIndex; i + 2 < cover.FirstIndex + cover.Indices; i += 3)
            {
                var a = At(_indices[i]);
                Vector3 ab = At(_indices[i + 1]) - a, ac = At(_indices[i + 2]) - a;
                var p = Vector3.Cross(way, ac);
                var det = Vector3.Dot(ab, p);
                if (MathF.Abs(det) < 1e-9f) continue;
                var s = middle - a;
                var u = Vector3.Dot(s, p) / det;
                var q = Vector3.Cross(s, ab);
                var w = Vector3.Dot(way, q) / det;
                if (u < -0.02f || w < -0.02f || u + w > 1.02f) continue;
                var hit = Vector3.Dot(ac, q) / det;
                // the far side of a brim or of the other sleeve says nothing about this vertex
                if (hit > 0.02f && hit > far - Reach && hit < nearest) nearest = hit;
            }
            if (nearest == float.MaxValue) return false;
            if (far <= nearest - Under) return true;
            var to = middle + way * (nearest - Under) - new Vector3(0, lift, 0);
            (_positions[v * 3], _positions[v * 3 + 1], _positions[v * 3 + 2]) = (to.X, to.Y, to.Z);
            return true;
        }

        public Figure Build() => new(new FigureMesh([.. _positions], [.. _bones], [.. _weights], [.. _colors], [.. _indices]), [.. _chunks]);
    }

    private static HashSet<string> Names(JsonElement header, string name) => [.. header.GetProperty(name).EnumerateArray().Select(n => n.GetString()!)];
    private static int[] Ints(JsonElement array) => [.. array.EnumerateArray().Select(v => v.GetInt32())];
    private static Group[] Groups(JsonElement array) =>
        [.. array.EnumerateArray().Select(g => new Group(g[0].GetInt32(), [.. g.EnumerateArray().Skip(1).Select(v => v.GetInt32())]))];
}
