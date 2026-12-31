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
            else if (item.Hold is null) into.Add(id, id.StartsWith("rugzak", StringComparison.Ordinal) ? Rounded(Read(mesh)) : Read(mesh), item.Groups, color, false, false);
            else if ((item.Hold == "ground" ? Ground : Hand) is { } grip) into.Add(id, Read(mesh), item.Groups, color, false, false, grip);
        }

        var shell = hair[cap is null ? 0 : 1];
        if (shell >= 0) into.Add("hair", Read(shell), _hairGroups, 0, false, false);

        // before anything is tucked under anything: every layer gets the same shoulder
        into.Shoulders([.. worn.Where(w => w.Item.Slot is "top" or "outer").Select(w => w.Id)], "body");
        foreach (var (id, _, _) in worn.Where(w => w.Id.StartsWith("rugzak", StringComparison.Ordinal) || w.Id == "schoudertas"))
            into.Straps(id, [.. worn.Where(w => w.Item.Slot is "top" or "outer").Select(w => w.Id)]);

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
            if (item.Slot == "top")
            {
                foreach (var under in worn.Where(w => w.Item.Slot == "bottom"))
                    if (TuckedIn(id, under.Id)) into.TuckIn(id, under.Id);
                    else into.Tuck(under.Id, id, hem: true);
                // the midriff and the shoulders came through a top in ragged patches
                into.Tuck("body", id, hem: true);
            }
            if (item.Slot == "outer")
            {
                foreach (var under in worn.Where(w => w.Item.Slot is "top" or "bottom")) into.Tuck(under.Id, id);
                // the skin of a shoulder came through the coat in pale specks
                into.Tuck("body", id);
            }
        }
        // the builders of the JavaScript game lay the shoe nearly two centimetres round the foot: clogs on these legs
        into.TrimShoes([.. worn.Where(w => w.Item.Slot == "shoes").Select(w => w.Id)]);
        foreach (var trousers in worn.Where(w => w.Item.Slot == "bottom" && !w.Id.Contains("rok")))
            into.AnklesInside(trousers.Id, ["body", .. worn.Where(w => w.Item.Slot == "shoes").Select(w => w.Id)]);
        // last: the steps above read which bone carries a vertex
        into.Drape([.. worn.Where(w => w.Item.Slot is "outer" or "top" or "bottom").Select(w => w.Id)], female);
        return into.Build();
    }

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
        !top.Contains("jurk") && (bottom.Contains("rok") || top.StartsWith("tshirt", StringComparison.Ordinal) || top.StartsWith("polo", StringComparison.Ordinal));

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
        into.Shoulders(["body"]);
        into.Drape(["body"], who.Female);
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
                if (t >> 3 >= hidden.Length || (hidden[t >> 3] & (1 << (t & 7))) == 0)
                    kept.AddRange(raw.Indices.AsSpan(t * 3, 3));
            raw = raw with { Indices = [.. kept] };
        }
        into.Add("body", raw, _bodyGroups, 0, worn.Any(_bareTop.Contains), worn.Any(_bareLow.Contains));
    }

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
        public void Tuck(string inner, string coat, bool hem = false)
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
            bool Gone(int i) => _indices[i] - under.FirstVertex is var v && v >= 0 && v < under.Vertices && covered[v];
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
                    var left = Math.Clamp(0.5f - _positions[v * 3 + 2] / 0.32f, 0, 1);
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
            // the widest trunk of all layers is the one that is seen
            float wide = 0, high = 0, middle = 0, neck = 0, neckHigh = 0;
            foreach (var source in sources)
            {
                if (Chunk(source) is not { } chunk) continue;
                var chest = Enumerable.Range(chunk.FirstVertex, chunk.Vertices).Where(v => Heaviest(v) == Chest).Select(At).ToList();
                if (chest.Count < 8) continue;
                var centre = (chest.Min(p => p.Z) + chest.Max(p => p.Z)) / 2;
                var widest = chest.MaxBy(p => MathF.Abs(p.Z - centre));
                var half = MathF.Abs(widest.Z - centre);
                // both sides are as wide: the upper of the two
                widest = chest.Where(p => MathF.Abs(p.Z - centre) > half - 0.002f).MaxBy(p => p.Y);
                if (half <= wide) continue;
                var above = chest.Where(p => p.Y > widest.Y + 0.02f && p.Y < widest.Y + 0.06f).ToList();
                if (above.Count == 0) continue;
                var next = above.Min(p => p.Y);
                (wide, high, middle, neckHigh) = (half, widest.Y, centre, next);
                neck = above.Where(p => p.Y < next + 0.005f).Max(p => MathF.Abs(p.Z - centre));
            }
            var end = wide + Cap;
            // the bake runs the trunk of every top up round the neck as a high closed collar: it is summer
            if (wide > 0)
                foreach (var chunk in _chunks.Where(c => sources.Contains(c.Source)))
                    for (var v = chunk.FirstVertex; v < chunk.FirstVertex + chunk.Vertices; v++)
                        if (Heaviest(v) is Chest or Chest + 1 && _positions[v * 3 + 1] > neckHigh + Collar) _positions[v * 3 + 1] = neckHigh + Collar;
            if (wide == 0 || end - neck < 0.02f) return;
            foreach (var chunk in _chunks.Where(c => sources.Contains(c.Source) || c.Source == under))
                for (var v = chunk.FirstVertex; v < chunk.FirstVertex + chunk.Vertices; v++)
                {
                    if (Heaviest(v) is not (ArmL or ArmR)) continue;
                    var at = At(v);
                    // the elbow is further down
                    if (at.Y < high - 0.07f) continue;
                    var side = MathF.Sign(at.Z - middle);
                    var out_ = MathF.Min(MathF.Abs(at.Z - middle), end);
                    var roof = out_ <= neck ? neckHigh : neckHigh + (out_ - neck) / (end - neck) * (high - neckHigh);
                    _positions[v * 3 + 1] = MathF.Min(at.Y, roof - 0.003f);
                    _positions[v * 3 + 2] = middle + side * out_;
                }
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
            for (var i = chunk.FirstIndex; i + 2 < end; i += 3)
                if (straps.Contains(Root(At(_indices[i]))))
                {
                    Cut(_indices[i], _indices[i + 1], _indices[i + 2], cut, 0);
                    _indices[i + 1] = _indices[i + 2] = _indices[i];
                }
            foreach (var v in cut.Distinct()) Lay(v, covers);
            _chunks.Add(new FigureChunk(bag + "-straps", 0, 0, _indices.Count, cut.Count));
            _indices.AddRange(cut);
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
        private const int Chest = 5, ArmL = 9, ArmR = 13;
        private const float Cap = 0.012f, Collar = 0.02f;

        private static float Flat(Vector3 v) => MathF.Sqrt(v.X * v.X + v.Z * v.Z);

        private bool Tall(FigureChunk chunk) => Enumerable.Range(chunk.FirstVertex, chunk.Vertices).Any(v => At(v).Y > 0.2f);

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
                    foreach (var v in on)
                        (_positions[v * 3], _positions[v * 3 + 2]) = (middle.X + (At(v).X - middle.X) * 0.72f, middle.Z + (At(v).Z - middle.Z) * 0.72f);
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
