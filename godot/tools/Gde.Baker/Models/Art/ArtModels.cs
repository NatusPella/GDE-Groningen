using System.Text;
using System.Text.Json;

namespace Gde.Baker.Models.Art;

/// <summary>A row of game/artworks.json with what paramsVan of kunstmodels.js makes of it, at the full level.</summary>
internal sealed class Artwork
{
    private readonly JsonElement _row;
    private uint _state;

    public Artwork(JsonElement row)
    {
        _row = row;
        Kind = Text("soort");
        Sub = Text("sub");
        Material = Text("materiaal");
        var colours = Material switch
        {
            "brons" => (0x5c4b3a, 0x3a3128, 0x7d6a52),
            "patina" => (0x4f7f6f, 0x2f4f46, 0x7fae9a),
            "staal" => (0x8d949b, 0x5b6269, 0xb9c0c6),
            "corten" => (0x8a4a2a, 0x5e301c, 0xb8683a),
            "marmer" => (0xe6e2da, 0xbdb8ae, 0xf6f3ec),
            "beton" => (0x9a9a96, 0x6f6f6c, 0xbcbcb8),
            "glas" => (0x8fc4c8, 0x4f7f86, 0xcfeeee),
            "kleurig" => (0xc2523b, 0x2f6f9a, 0xe0b23c),
            "hout" => (0x7a5a3a, 0x4f3a24, 0xa88458),
            _ => (0xaaa393, 0x7d776a, 0xcfc8b8),
        };
        var own = row.TryGetProperty("kleuren", out var k) && k.ValueKind == JsonValueKind.Array ? k : (JsonElement?)null;
        (Main, Dark, Light) = (own is { } a ? a[0].GetInt32() : colours.Item1, colours.Item2, colours.Item3);
        Accent = own is { } b ? b[1].GetInt32() : colours.Item3;
        var height = Number("h") ?? 0;
        Height = Math.Max(0.3, Math.Min(30, height));
        Width = Math.Max(0.2, Math.Min(14, Number("b") is { } w && w != 0 ? w : height * 0.5));
        Plinth = Number("sok") ?? PlinthHeight(Kind, height);
        Hero = row.TryGetProperty("hero", out var hero) && hero.ValueKind == JsonValueKind.True;
        Seed = Text("id") is { Length: > 0 } id ? id : Text("naam") is { Length: > 0 } name ? name : "k";
        _state = Hash(Seed) is var s && s != 0 ? s : 1;
    }

    public string Kind { get; }
    public string Sub { get; }
    public string Material { get; }
    public string Seed { get; }
    public int Main { get; }
    public int Dark { get; }
    public int Light { get; }
    public int Accent { get; }
    public double Height { get; }
    public double Width { get; }
    public double Plinth { get; }
    public bool Hero { get; }

    /// <summary>Sides of a round shape.</summary>
    public int Segments => Hero ? 22 : 10;

    private string Text(string name) => _row.TryGetProperty(name, out var v) && v.ValueKind == JsonValueKind.String ? v.GetString()! : "";

    private double? Number(string name) => _row.TryGetProperty(name, out var v) && v.ValueKind == JsonValueKind.Number ? v.GetDouble() : null;

    public bool Option(string name) => _row.TryGetProperty("opt", out var o) && o.ValueKind == JsonValueKind.Object
        && o.TryGetProperty(name, out var v) && v.ValueKind is not (JsonValueKind.False or JsonValueKind.Null);

    public double Random()
    {
        _state = unchecked(_state * 1664525u + 1013904223u);
        return _state / 4294967296.0;
    }

    /// <summary>hash of kunstdata.js (FNV-1a over the first unit of every code point).</summary>
    public static uint Hash(string text)
    {
        var h = 2166136261u;
        Span<char> units = stackalloc char[2];
        foreach (var rune in text.EnumerateRunes())
        {
            rune.EncodeToUtf16(units);
            h = unchecked((h ^ units[0]) * 16777619u);
        }
        return h;
    }

    private static double PlinthHeight(string kind, double height) =>
        kind switch
        {
            "staand" => 0.9, "zittend" => 0.5, "ruiter" => 1.6, "dier" => 0.45, "buste" => 1.2, "zuil" => 0.35,
            "fontein" => 0, "abstract" => 0.12, "poort" => 0, "stele" => 0.1, "muur" => 0, "kinetisch" => 0.2, _ => 0.2,
        } * (kind == "staand" && height > 2.8 ? 1.3 : 1);
}

/// <summary>
/// game/js/kunst/kunstmodels.js, the art route, at the full level (the bake asks for no other): one builder per kind of
/// work. +x is the front, the width runs along z. The turning part of a kinetic work is not in the frozen model.
/// </summary>
internal sealed class ArtModels : IModelPackage
{
    // Only kinds whose frozen models come out the same are listed.
    private static readonly string[] Kinds =
        ["staand", "zittend", "ruiter", "dier", "buste", "zuil", "fontein", "abstract", "poort", "stele", "muur", "kinetisch"];

    public void Register(ModelRegistry registry)
    {
        foreach (var kind in Kinds) registry.Add("art:" + kind, input => new Sculpture(new Artwork(input.GetProperty("work"))).Build());
    }

    private sealed class Sculpture(Artwork w)
    {
        private readonly GeoBuilder _b = new();

        private static readonly int[][] WallPalettes =
            [[0xd9503a, 0xf2b53c, 0x2f7fa6, 0x3f9a62], [0xe86f9a, 0x4fb8c8, 0xf6d86a, 0x7a4fa6], [0x2f7fa6, 0xf2b53c, 0xe8e2d0, 0xc2523b]];

        public Framing.Model Build()
        {
            switch (w.Kind)
            {
                case "staand": Standing(); break;
                case "zittend": Seated(); break;
                case "ruiter": Rider(); break;
                case "dier": Animal(); break;
                case "buste": Bust(); break;
                case "zuil": Column(); break;
                case "fontein": Fountain(); break;
                case "poort": Gate(); break;
                case "stele": Stele(); break;
                case "muur": Mural(); break;
                case "kinetisch": Kinetic(); break;
                default: Abstract(); break;
            }
            if (w.Hero && w.Kind != "muur") HeroRing();
            var model = new Framing.Model();
            foreach (var t in _b.Triangles(0))
            {
                foreach (var p in (ReadOnlySpan<V3>)[t.A, t.B, t.C])
                {
                    model.Pos.Add((float)p.X);
                    model.Pos.Add((float)p.Y);
                    model.Pos.Add((float)p.Z);
                }
                model.Col.Add(Colour.Pack(Colour.Stored(t.Colour), 0));
            }
            return model;
        }

        // --- primitives ---------------------------------------------------------------------------------------------------

        private static V3 P(double x, double y, double z) => new(x, y, z);

        private static double Clamp(double v, double a, double b) => Math.Max(a, Math.Min(b, v));

        private void Cyl(double top, double bottom, double height, int segments, double x, double y, double z, int colour, double rx = 0, double ry = 0, double rz = 0) =>
            _b.Geo(Shapes.Cylinder(top, bottom, height, Math.Max(3, segments)), Matrix4.Compose(x, y, z, rx, ry, rz), colour);

        private void Sph(double r, int segments, double x, double y, double z, int colour, double sx = 1, double sy = 1, double sz = 1) =>
            _b.Geo(Shapes.Sphere(r, Math.Max(4, segments), (int)Math.Max(3, Jm.Round(segments / 2.0))), Matrix4.Compose(x, y, z, 0, 0, 0, sx, sy, sz), colour);

        private void Sph(double r, int segments, V3 at, int colour, double sx = 1, double sy = 1, double sz = 1) =>
            Sph(r, segments, at.X, at.Y, at.Z, colour, sx, sy, sz);

        private void Box(double x, double y, double z, double sx, double sy, double sz, int colour, double rx = 0, double ry = 0, double rz = 0) =>
            _b.Box(x, y, z, sx, sy, sz, colour, 0, rx, ry, rz);

        private void Box(V3 at, double sx, double sy, double sz, int colour, double ry = 0) => Box(at.X, at.Y, at.Z, sx, sy, sz, colour, 0, ry);

        /// <summary>A closed rod from a to b.</summary>
        private void Limb(V3 a, V3 b, double r0, double r1, int segments, int colour)
        {
            var direction = b - a;
            var length = direction.Length is var l && l != 0 ? l : 0.001;
            var to = direction.Normalised;
            // Quaternion.setFromUnitVectors from the y axis
            double r = to.Y + 1, x, y, z, q;
            if (r < Math.Pow(2, -52)) (x, y, z, q) = (-1, 0, 0, 0);
            else (x, y, z, q) = (to.Z, 0, -to.X, r);
            if (r < Math.Pow(2, -52)) (x, y, z) = (0, 0, 1);
            var norm = Math.Sqrt(x * x + y * y + z * z + q * q);
            if (norm == 0) (x, y, z, q) = (0, 0, 0, 1);
            else
            {
                var f = 1 / norm;
                (x, y, z, q) = (x * f, y * f, z * f, q * f);
            }
            var matrix = Matrix4.FromQuaternion(P((a.X + b.X) / 2, (a.Y + b.Y) / 2, (a.Z + b.Z) / 2), x, y, z, q, P(1, 1, 1));
            _b.Geo(Shapes.Cylinder(r1, r0, length, Math.Max(3, segments)), matrix, colour);
        }

        private void Torus(double radius, double tube, int segments, double arc, double x, double y, double z, int colour,
            double rx = 0, double ry = 0, double rz = 0, double sy = 1) =>
            _b.Geo(Shapes.Torus(radius, tube, (int)Math.Max(3, Jm.Round(segments / 2.0)), Math.Max(6, segments * 2), arc), Matrix4.Compose(x, y, z, rx, ry, rz, 1, sy), colour);

        // --- plinth with plaque ---------------------------------------------------------------------------------------------

        private double Plinth(double? wide = null)
        {
            var s = w.Plinth;
            if (s <= 0.05) return 0;
            var width = wide ?? Clamp(w.Width * 0.8, 0.5, 3.2);
            const int stone = 0xa9a392, foot = 0x8f897b, top = 0xc6bfae;
            if (s < 0.3)
            {
                Box(0, s / 2, 0, width, s, width, stone);
                return s;
            }
            Box(0, 0.06, 0, width * 1.18, 0.12, width * 1.18, foot);
            Box(0, s / 2 + 0.03, 0, width, s - 0.18, width, stone);
            Box(0, s - 0.05, 0, width * 1.1, 0.1, width * 1.1, top);
            Box(width / 2 + 0.012, s * 0.45, 0, 0.03, Math.Min(0.32, s * 0.25), Math.Min(0.6, width * 0.6), 0xcfa86a);
            if (w.Hero)
                foreach (var sg in (ReadOnlySpan<double>)[-1, 1]) Box(0, s * 0.45, sg * (width / 2 + 0.012), Math.Min(0.6, width * 0.6), 0.06, 0.03, top);
            return s;
        }

        // --- people ---------------------------------------------------------------------------------------------------------

        private void Person(double y0, double h, double x = 0, double z = 0, bool woman = false, bool child = false, double armUp = 0, double turn = 0, bool coat = true)
        {
            var seg = w.Segments;
            var head = child ? 0.22 : 0.17;
            double headR = h * head * 0.5, leg = h * 0.46, trunk = h * (0.86 - 0.46 - head * 0.4);
            double cs = Jm.Cos(turn), sn = Jm.Sin(turn);
            V3 T(double lx, double ly, double lz) => P(x + lx * cs - lz * sn, y0 + ly, z + lx * sn + lz * cs);
            var rl = h * (child ? 0.055 : 0.05);
            var colour = w.Main;
            if (woman && coat)
            {
                var f = T(0, leg * 1.0, 0);
                Cyl(h * 0.1, h * 0.2, leg * 1.15, seg, f.X, f.Y - leg * 0.35, f.Z, colour);
            }
            else
            {
                Limb(T(0, leg, -h * 0.07), T(0, 0.02, -h * 0.08), rl * 1.1, rl, seg, colour);
                Limb(T(0, leg, h * 0.07), T(0, 0.02, h * 0.08), rl * 1.1, rl, seg, colour);
                Box(T(h * 0.03, 0.03, -h * 0.08), h * 0.12, h * 0.04, rl * 2, w.Dark);
                Box(T(h * 0.03, 0.03, h * 0.08), h * 0.12, h * 0.04, rl * 2, w.Dark);
            }
            var rb = h * (woman ? 0.1 : 0.125);
            var t = T(0, leg + trunk / 2, 0);
            Cyl(rb * 1.1, rb * 0.85, trunk, seg, t.X, t.Y, t.Z, colour);
            Box(T(0, leg + trunk, 0), h * 0.09, h * 0.045, h * (woman ? 0.24 : 0.3), colour, -turn);
            Sph(headR, seg, T(0, leg + trunk + headR * 1.4, 0), w.Light, 1, 1.12, 0.92);
            if (w.Segments > 12) Sph(headR * 1.05, seg, T(-headR * 0.2, leg + trunk + headR * 1.65, 0), colour, 1, 0.7);
            foreach (var sign in (ReadOnlySpan<double>)[-1, 1])
            {
                var up = armUp != 0 && sign > 0;
                var hand = up ? T(h * 0.04, leg + trunk + h * 0.28 * armUp, sign * h * 0.3) : T(h * 0.03, leg * 0.82, sign * h * 0.2);
                var elbow = up ? T(0, leg + trunk + h * 0.08, sign * h * 0.27) : T(0, leg * 0.98, sign * h * 0.2);
                Limb(T(0, leg + trunk - h * 0.01, sign * h * (woman ? 0.12 : 0.15)), elbow, rl * 0.85, rl * 0.75, seg, colour);
                Limb(elbow, hand, rl * 0.75, rl * 0.6, seg, colour);
            }
        }

        private void Standing()
        {
            var top = Plinth();
            bool child = w.Sub == "kind", woman = w.Sub == "vrouw";
            double h = w.Height;
            if (w.Option("zuil")) Box(-h * 0.12, top + h * 0.6, 0.0, 0.16, h * 1.2, 0.16, w.Light);
            if (w.Sub == "groep")
            {
                const int n = 3;
                for (var i = 0; i < n; i++)
                {
                    double a = (double)i / n * Math.PI * 2 + 0.5, r = w.Width * 0.3;
                    Person(top, h * (0.78 + 0.12 * (i * 7 % 3 / 2.0)), Jm.Cos(a) * r, Jm.Sin(a) * r, i == 1, false, i == 0 ? 1 : 0, a);
                }
                return;
            }
            if (w.Option("kleed"))
            {
                var r = w.Width * 0.5;
                Person(top + h * 0.3, h * 0.7, woman: true, coat: false);
                Cyl(h * 0.045, r, h * 0.55, Math.Max(w.Segments, 6), 0, top + h * 0.28, 0, w.Main);
                foreach (var sg in (ReadOnlySpan<double>)[-1, 1]) Limb(P(0, top + h * 0.55, sg * r * 0.35), P(0.0, top + 0.05, sg * r * 1.05), 0.05, 0.07, 5, w.Dark);
                if (w.Hero)
                    for (var i = 0; i < 6; i++) Torus(r * (0.25 + 0.14 * i), 0.012, 6, Math.PI * 2, 0, top + h * (0.52 - 0.075 * i), 0, w.Light, Math.PI / 2);
                return;
            }
            var beam = w.Option("balk");
            Person(top, h, woman: woman, child: child, armUp: beam ? 0 : child && w.Random() > 0.7 ? 1 : 0);
            if (beam) Box(0, top + h * 0.2, 0, 0.12, 0.12, w.Width, w.Accent);
        }

        private void Seated()
        {
            var top = Plinth();
            var seg = w.Segments;
            double h = w.Height;
            int c = w.Main;
            if (w.Sub == "lig")
            {
                var l = w.Width;
                Sph(h * 0.16, seg, 0, top + h * 0.5, -l * 0.34, w.Light, 1, 1.1, 0.9);
                Cyl(h * 0.16, h * 0.2, l * 0.38, seg, 0, top + h * 0.36, -l * 0.1, c, Math.PI / 2);
                Limb(P(0, top + h * 0.3, l * 0.05), P(0, top + h * 0.18, l * 0.38), h * 0.12, h * 0.08, seg, c);
                Limb(P(0, top + h * 0.3, l * 0.02), P(h * 0.12, top + h * 0.12, l * 0.28), h * 0.11, h * 0.07, seg, c);
                Limb(P(0, top + h * 0.42, -l * 0.28), P(h * 0.2, top + h * 0.18, -l * 0.36), h * 0.06, h * 0.05, seg, c);
                return;
            }
            var sit = h * 0.42;
            var kneeling = w.Option("knielend");
            if (!kneeling) Box(0, top + sit / 2, 0, h * 0.55, sit, h * 0.6, w.Dark == c ? w.Light : w.Material == "steen" ? w.Light : w.Dark);
            var y = top + (kneeling ? 0 : sit);
            Limb(P(0, y + h * 0.1, -h * 0.08), P(h * 0.26, y + h * 0.1, -h * 0.1), h * 0.06, h * 0.05, seg, c);
            Limb(P(0, y + h * 0.1, h * 0.08), P(h * 0.26, y + h * 0.1, h * 0.1), h * 0.06, h * 0.05, seg, c);
            Limb(P(h * 0.26, y + h * 0.1, -h * 0.1), P(h * 0.26, y - (kneeling ? 0 : sit * 0.9), -h * 0.1), h * 0.05, h * 0.04, seg, c);
            Limb(P(h * 0.26, y + h * 0.1, h * 0.1), P(h * 0.26, y - (kneeling ? 0 : sit * 0.9), h * 0.1), h * 0.05, h * 0.04, seg, c);
            Cyl(h * 0.13, h * 0.11, h * 0.4, seg, -h * 0.02, y + h * 0.38, 0, c);
            Sph(h * 0.075, seg, 0, y + h * 0.7, 0, w.Light, 1, 1.1, 0.9);
            foreach (var sg in (ReadOnlySpan<double>)[-1, 1]) Limb(P(0, y + h * 0.52, sg * h * 0.12), P(h * 0.12, y + h * 0.3, sg * h * 0.1), h * 0.04, h * 0.03, seg, c);
            if (w.Hero) Torus(h * 0.09, 0.02, seg, Math.PI * 2, 0, y + h * 0.82, 0, w.Light, Math.PI / 2);
        }

        // --- animals --------------------------------------------------------------------------------------------------------

        private void Horse(double x, double y0, double s, bool grazing)
        {
            var seg = w.Segments;
            var angular = w.Option("hoekig");
            var sg = angular ? Math.Min(seg, 5) : seg;
            var hh = 0.5 * s;
            int c = w.Main;
            Sph(0.3 * s, sg, x, y0 + hh * 1.45, 0, c, 1.7, 0.95, 0.85);
            var neck = P(x + 0.34 * s, y0 + hh * 1.7, 0);
            var poll = grazing ? P(x + 0.72 * s, y0 + hh * 0.75, 0) : P(x + 0.52 * s, y0 + hh * 2.2, 0);
            Limb(neck, poll, 0.13 * s, 0.085 * s, sg, c);
            Sph(0.11 * s, sg, poll.X + (grazing ? 0.05 * s : 0.1 * s), poll.Y - (grazing ? 0.04 * s : 0.02 * s), 0, c, 1.7, 0.8, 0.8);
            foreach (var sign in (ReadOnlySpan<double>)[-1, 1]) Cyl(0.0, 0.025 * s, 0.09 * s, 4, poll.X - 0.02 * s, poll.Y + 0.1 * s, sign * 0.045 * s, c);
            foreach (var dx in (ReadOnlySpan<double>)[-0.26, 0.26])
                foreach (var dz in (ReadOnlySpan<double>)[-0.11, 0.11])
                    Limb(P(x + dx * s, y0 + hh * 1.3, dz * s), P(x + dx * s * 1.02, y0 + 0.02, dz * s), 0.05 * s, 0.032 * s, Math.Min(sg, 7), c);
            Limb(P(x - 0.46 * s, y0 + hh * 1.6, 0), P(x - 0.62 * s, y0 + hh * 0.7, 0), 0.045 * s, 0.015 * s, 5, w.Dark);
            if (w.Hero && !angular)
                for (var i = 0; i < 7; i++)
                    Limb(P(x + 0.3 * s + i * 0.05 * s, y0 + hh * 2.1 + i * 0.02, 0), P(x + 0.28 * s + i * 0.05 * s, y0 + hh * 1.8 - i * 0.03, 0.04 * s), 0.02 * s, 0.01 * s, 4, w.Dark);
        }

        private void Animal()
        {
            var top = Plinth();
            var seg = w.Segments;
            double h = w.Height, l = w.Width;
            int c = w.Main;
            ReadOnlySpan<double> sides = [-1, 1];
            if (w.Sub == "paard")
            {
                var s = h / 1.5;
                Horse(-0.1 * s, top, s, w.Option("hoekig"));
                if (w.Option("veulen")) Horse(0.5 * s, top, s * 0.55, false);
                return;
            }
            if (w.Sub == "koe")
            {
                var wisent = w.Option("wisent");
                Sph(h * 0.38, seg, 0, top + h * 0.55, 0, c, l * 0.42 / (h * 0.38), 0.95, 0.85);
                if (wisent) Sph(h * 0.3, seg, l * 0.18, top + h * 0.72, 0, c, 1.2);
                Sph(h * (wisent ? 0.27 : 0.19), seg, l * 0.42, top + h * (wisent ? 0.45 : 0.5), 0, wisent ? w.Dark : c, 1.0, 1.05, 0.95);
                foreach (var sign in sides) Limb(P(l * 0.44, top + h * 0.65, sign * 0.1 * h), P(l * 0.5, top + h * 0.78, sign * 0.2 * h), h * 0.03, h * 0.015, 5, w.Light);
                foreach (var dx in (ReadOnlySpan<double>)[-0.28, 0.28])
                    foreach (var dz in (ReadOnlySpan<double>)[-0.2, 0.2])
                        Limb(P(l * dx, top + h * 0.35, dz * h), P(l * dx, top + 0.02, dz * h), h * 0.07, h * 0.05, Math.Min(seg, 8), c);
                return;
            }
            if (w.Sub == "olifant")
            {
                Sph(h * 0.32, seg, 0, top + h * 0.55, 0, c, 1.35, 1.0, 0.95);
                Sph(h * 0.2, seg, l * 0.34, top + h * 0.65, 0, c);
                Limb(P(l * 0.44, top + h * 0.62, 0), P(l * 0.62, top + h * 0.3, 0), h * 0.06, h * 0.035, seg, c);
                Limb(P(l * 0.62, top + h * 0.3, 0), P(l * 0.7, top + h * 0.7, 0), h * 0.035, h * 0.02, seg, c);
                foreach (var sign in sides) Cyl(h * 0.15, h * 0.15, 0.03, seg, l * 0.3, top + h * 0.68, sign * h * 0.25, c, Math.PI / 2);
                foreach (var dx in (ReadOnlySpan<double>)[-0.22, 0.22])
                    foreach (var dz in (ReadOnlySpan<double>)[-0.15, 0.15])
                        Cyl(h * 0.07, h * 0.08, h * 0.4, Math.Min(seg, 7), l * dx, top + h * 0.2, dz * h, c);
                return;
            }
            if (w.Sub == "schaap")
            {
                Sph(h * 0.33, seg, 0, top + h * 0.55, 0, c, l * 0.4 / (h * 0.33), 0.95, 0.8);
                Sph(h * 0.15, seg, l * 0.42, top + h * 0.62, 0, w.Light, 1.1, 1, 0.85);
                if (w.Option("ram"))
                    foreach (var sign in sides) Torus(h * 0.12, h * 0.035, seg, Math.PI * 1.5, l * 0.4, top + h * 0.68, sign * h * 0.1, w.Light, 0, Math.PI / 2 + sign * 0.3);
                foreach (var dx in (ReadOnlySpan<double>)[-0.26, 0.26])
                    foreach (var dz in (ReadOnlySpan<double>)[-0.14, 0.14])
                        Limb(P(l * dx, top + h * 0.32, dz * h), P(l * dx, top + 0.02, dz * h), h * 0.05, h * 0.035, Math.Min(seg, 6), w.Dark);
                return;
            }
            if (w.Sub == "zeehond")
            {
                Sph(h * 0.35, seg, 0, top + h * 0.38, 0, c, l * 0.42 / (h * 0.35), 0.8, 0.85);
                Sph(h * 0.17, seg, l * 0.36, top + h * 0.72, 0, c);
                foreach (var sign in sides) Box(l * 0.15, top + h * 0.2, sign * h * 0.32, h * 0.3, 0.04, h * 0.14, w.Dark, 0, 0, 0.3);
                return;
            }
            if (w.Sub == "vis")
            {
                Sph(h * 0.3, seg, 0, top + h * 0.6, 0, c, l * 0.45 / (h * 0.3), 1.0, 0.45);
                Box(-l * 0.52, top + h * 0.62, 0, 0.04, h * 0.45, h * 0.04, w.Dark);
                Cyl(0.0, h * 0.22, 0.05, 3, -l * 0.54, top + h * 0.62, 0, w.Dark, 0, 0, Math.PI / 2);
                return;
            }
            // a bird: body, neck, head, beak, tail, legs
            var cock = w.Option("haan");
            Sph(h * 0.22, seg, 0, top + h * 0.5, 0, c, 1.2, 1.1, 0.9);
            Limb(P(h * 0.14, top + h * 0.6, 0), P(h * 0.2, top + h * 0.88, 0), h * 0.08, h * 0.06, seg, c);
            Sph(h * 0.1, seg, h * 0.22, top + h * 0.92, 0, c);
            Cyl(0.0, h * 0.04, h * 0.18, 5, h * 0.38, top + h * 0.9, 0, w.Accent, 0, 0, -Math.PI / 2);
            Limb(P(-h * 0.15, top + h * 0.55, 0), P(-h * 0.35, top + h * (cock || w.Material == "corten" ? 0.95 : 0.5), 0), h * 0.07, h * 0.02, 5, c);
            foreach (var sign in sides) Limb(P(0, top + h * 0.32, sign * h * 0.05), P(0, top + 0.02, sign * h * 0.05), h * 0.02, h * 0.015, 4, w.Dark);
            if (w.Hero)
                foreach (var sign in sides) Sph(h * 0.12, seg, -h * 0.05, top + h * 0.52, sign * h * 0.2, w.Dark, 1.4, 0.5, 0.35);
        }

        private void Rider()
        {
            var top = Plinth();
            var s = w.Height * 0.5 / 1.5;
            Horse(0, top, s * 1.6, false);
            Person(top + w.Height * 0.38, w.Height * 0.55, -0.05, armUp: 1);
        }

        private void Bust()
        {
            var top = Plinth(Clamp(w.Width * 0.9, 0.55, 1.4));
            double h = w.Height;
            var seg = w.Segments;
            Cyl(h * 0.2, h * 0.25, h * 0.18, seg, 0, top + h * 0.09, 0, w.Main);
            Box(0, top + h * 0.2, 0, h * 0.28, h * 0.1, h * 0.58, w.Main);
            Cyl(h * 0.09, h * 0.11, h * 0.12, seg, 0, top + h * 0.3, 0, w.Main);
            Sph(h * 0.19, seg, 0, top + h * 0.5, 0, w.Light, 0.95, 1.15, 0.9);
            Sph(h * 0.2, seg, -h * 0.05, top + h * 0.56, 0, w.Main, 0.9, 0.7);
        }

        // --- columns, fountains, abstract work ------------------------------------------------------------------------------

        private void Column()
        {
            var top = Plinth(Clamp(w.Width * 1.4, 0.6, 2));
            double h = w.Height, width = w.Width;
            var seg = w.Segments;
            if (w.Sub == "obelisk")
            {
                var taper = w.Option("slank") ? 0.5 : 1;
                var hb = h * 0.9;
                _b.Geo(Shapes.Cylinder(width * 0.32 * taper, width * 0.5 * taper, hb, 4), Matrix4.Compose(0, top + hb / 2, 0, 0, Math.PI / 4), w.Main);
                _b.Geo(Shapes.Cone(width * 0.32 * taper, h * 0.1, 4), Matrix4.Compose(0, top + hb + h * 0.05, 0, 0, Math.PI / 4), w.Light);
                Box(width * 0.26 * taper, top + hb * 0.35, 0, 0.03, hb * 0.18, width * 0.3 * taper, w.Light);
                return;
            }
            var sides = (int)Math.Max(5, Jm.Round(seg * 0.8));
            Cyl(width * 0.32, width * 0.4, h * 0.92, sides, 0, top + h * 0.46, 0, w.Main);
            Cyl(width * 0.46, width * 0.46, h * 0.05, sides, 0, top + h * 0.94, 0, w.Light);
            if (w.Material != "beton")
                for (var i = 0; i < 3; i++) Torus(width * 0.37, 0.018, seg, Math.PI * 2, 0, top + h * (0.2 + 0.2 * i), 0, w.Light, Math.PI / 2);
        }

        private void Fountain()
        {
            double h = w.Height, r = w.Width / 2;
            var seg = Math.Max(w.Segments, 8);
            const int water = 0x8fc4d0;
            Cyl(r, r * 1.02, h * 0.25, seg, 0, h * 0.125, 0, w.Main);
            Cyl(r * 0.92, r * 0.92, 0.04, seg, 0, h * 0.25 + 0.0, 0, water);
            Cyl(r * 0.12, r * 0.15, h * 0.5, seg, 0, h * 0.5, 0, w.Main);
            Cyl(r * 0.38, r * 0.14, h * 0.1, seg, 0, h * 0.78, 0, w.Main);
            Cyl(r * 0.33, r * 0.33, 0.03, seg, 0, h * 0.83, 0, water);
            if (w.Sub == "schaal" || w.Hero) Cyl(r * 0.07, r * 0.1, h * 0.12, 6, 0, h * 0.9, 0, w.Light);
            for (var i = 0; i < 6; i++)
            {
                var a = i / 6.0 * Math.PI * 2;
                Limb(P(Jm.Cos(a) * r * 0.05, h * 0.88, Jm.Sin(a) * r * 0.05), P(Jm.Cos(a) * r * 0.28, h * 0.72, Jm.Sin(a) * r * 0.28), 0.012, 0.01, 3, water);
            }
        }

        private void Abstract()
        {
            var top = Plinth(Clamp(w.Width * 0.7, 0.5, 2.4));
            double h = w.Height, width = w.Width;
            var seg = w.Segments;
            var rod = Math.Max(0.06, h * 0.03);
            if (w.Sub == "boog")
            {
                Torus(width / 2, rod, seg, Math.PI, 0, top, 0, w.Main, 0, Math.PI / 2, 0, Math.Max(0.3, h / (width / 2)));
                Box(0, top + 0.1, -width / 2, rod * 2.2, 0.2, rod * 2.2, w.Dark);
                Box(0, top + 0.1, width / 2, rod * 2.2, 0.2, rod * 2.2, w.Dark);
                if (w.Hero) Torus(width / 2 * 0.8, rod * 0.6, seg, Math.PI, 0, top, 0, w.Light, 0, Math.PI / 2, 0, Math.Max(0.3, h * 0.9 / (width / 2 * 0.8)));
            }
            else if (w.Sub == "ring")
            {
                var r = Math.Min(h, width) / 2;
                Torus(r * 0.8, r * 0.22, seg, Math.PI * 2, 0, top + r, 0, w.Main, 0, Math.PI / 2);
                if (!w.Hero) Cyl(r * 0.4, r * 0.4, 0.04, seg, 0, top + r, 0, w.Light, 0, 0, Math.PI / 2);
            }
            else if (w.Sub == "kubus")
            {
                for (var i = 0; i < 4; i++)
                {
                    var s = h * (0.5 - 0.09 * i);
                    var x = (w.Random() - 0.5) * 0.2;
                    var z = (w.Random() - 0.5) * 0.2;
                    Box(x, top + s / 2 + i * h * 0.16, z, s, s, s, i % 2 != 0 ? w.Light : w.Main, 0, i * 0.5, 0.0);
                }
            }
            else if (w.Sub == "golf")
            {
                const int n = 8;
                for (var i = 0; i < n; i++)
                {
                    double t = (double)i / (n - 1), y = h * (0.25 + 0.65 * Jm.Sin(t * Math.PI));
                    Box(0, top + y * 0.5, -width / 2 + t * width, 0.12 + h * 0.02, y, width / n * 0.92, i % 2 != 0 ? w.Light : w.Main);
                }
            }
            else if (w.Sub == "spiraal")
            {
                var n = w.Hero ? 40 : 18;
                var r = Math.Max(0.3, width * 0.28);
                Cyl(rod * 0.9, rod * 0.9, h, 5, 0, top + h / 2, 0, w.Dark);
                for (var i = 0; i < n; i++)
                {
                    double t = (double)i / n, a = t * Math.PI * 4;
                    Box(Jm.Cos(a) * r, top + h * (0.04 + 0.92 * t), Jm.Sin(a) * r, r * 0.5, h / n * 0.7, r * 0.5, i % 2 != 0 ? w.Light : w.Main, 0, -a);
                }
            }
            else if (w.Sub == "bollen")
            {
                double r = h * 0.2, c = top + h * 0.5;
                var sides = Math.Max(8, seg);
                Sph(r * 1.1, sides, 0, c, 0, w.Accent);
                double[] angles = [0, 2.1, 4.2];
                for (var i = 0; i < angles.Length; i++)
                {
                    var a = angles[i];
                    double px = Jm.Cos(a) * h * 0.34, pz = Jm.Sin(a) * h * 0.34, py = c + (i == 0 ? h * 0.3 : -h * 0.08);
                    Limb(P(0, c, 0), P(px, py, pz), r * 0.18, r * 0.18, 6, w.Dark);
                    Sph(r, sides, px, py, pz, w.Main);
                }
                Limb(P(0, c, 0), P(0, c - h * 0.38, 0), r * 0.18, r * 0.18, 6, w.Dark);
                Sph(r, sides, 0, c - h * 0.38, 0, w.Main);
            }
            else
            {
                Box(0, top + h * 0.5, 0, 0.12 + h * 0.02, h * 0.7, h * 0.7, w.Main, Math.PI / 4);
                Box(0, top + h * 0.5, 0, 0.2 + h * 0.03, h * 0.35, h * 0.35, w.Light, Math.PI / 4);
            }
        }

        private void Gate()
        {
            double h = w.Height, width = w.Width;
            var rod = Math.Max(0.12, h * 0.05);
            foreach (var sg in (ReadOnlySpan<double>)[-1, 1]) Box(0, (h - rod) / 2, sg * (width / 2), rod * 1.6, h - rod, rod * 1.6, w.Main);
            Box(0, h - rod * 0.5, 0, rod * 1.8, rod, width + rod * 1.8, w.Main);
            Box(0, h * 0.5, 0, 0.04, 0.05, width - rod * 1.6, w.Light);
            for (var i = 1; i < 4; i++) Box(0, h * (0.12 + 0.17 * i), 0, 0.03, 0.03, width - rod * 1.6, w.Dark);
            for (var i = 0; i < 7; i++) Box(0, h * 0.45, -width / 2 + (i + 0.5) * width / 7, 0.02, h * 0.85, 0.02, w.Dark);
        }

        private void Stele()
        {
            double h = w.Height, width = w.Width;
            if (w.Sub == "plaat")
            {
                Box(0, 0.04 + 0.1, 0, 0.5, 0.2, width, w.Main);
                Box(0.01, 0.2, 0, 0.45, 0.02, width * 0.9, w.Light);
                return;
            }
            var wide = Clamp(width, 0.5, 4);
            var top = Plinth(wide * 1.15);
            Box(0, top + h / 2, 0, 0.32 + h * 0.04, h, wide, w.Main);
            Box(0.17 + h * 0.02, top + h * 0.62, 0, 0.03, h * 0.34, wide * 0.5, w.Light);
            Box(0.17 + h * 0.02, top + h * 0.28, 0, 0.03, h * 0.08, wide * 0.7, w.Dark);
            Box(0, top + h + 0.05, 0, 0.5 + h * 0.04, 0.1, wide * 1.1, w.Light);
            if (w.Material is "patina" or "brons") Box(0.19 + h * 0.02, top + h * 0.5, 0, 0.02, 0.4, 0.4, w.Accent);
        }

        private void Mural()
        {
            double h = w.Height, width = w.Width;
            var palette = WallPalettes[Artwork.Hash(w.Seed) % (uint)WallPalettes.Length];
            Box(0, h / 2, 0, 0.22, h, width, 0xe8e2d6);
            Box(0, 0.05, 0, 0.3, 0.14, width + 0.1, 0x8f897b);
            var columns = (int)Clamp(Jm.Round(width / 1.5), 2, 8);
            var rows = (int)Clamp(Jm.Round((h - 0.2) / 1.5), 1, 5);
            double cw = (width - 0.3) / columns, ch = (h - 0.5) / rows;
            for (var r = 0; r < rows; r++)
                for (var k = 0; k < columns; k++)
                {
                    var c = palette[(int)Math.Floor(w.Random() * palette.Length)];
                    Box(0.12, 0.3 + ch * (r + 0.5), -width / 2 + 0.15 + cw * (k + 0.5), 0.02, ch * 0.96, cw * 0.96, c);
                    if (w.Random() > 0.55)
                        Box(0.136, 0.3 + ch * (r + 0.5), -width / 2 + 0.15 + cw * (k + 0.5), 0.012, ch * 0.5, cw * 0.5, palette[(Array.IndexOf(palette, c) + 1) % palette.Length]);
                }
        }

        private void Kinetic()
        {
            var top = Plinth();
            Cyl(0.1, 0.14, w.Height * 0.8, 6, 0, top + w.Height * 0.4, 0, w.Dark);
        }

        /// <summary>The ring of clinkers and four posts round one of the best known works.</summary>
        private void HeroRing()
        {
            var plinth = Clamp(w.Width * 0.8, 0.5, 3.2);
            var r = Clamp((w.Plinth > 0.3 ? plinth * 0.6 : w.Width * 0.5) + 0.55, 1.0, 3.2);
            const int n = 150;
            for (var i = 0; i < n; i++)
            {
                double a = (double)i / n * Math.PI * 2, rr = r + i * 7 % 3 * 0.12;
                Box(Jm.Cos(a) * rr, 0.04, Jm.Sin(a) * rr, 0.22, 0.08, 0.16, i % 4 == 0 ? 0xb5ae9d : 0x8f897b, 0, -a);
            }
            for (var i = 0; i < 4; i++)
            {
                var a = i * Math.PI / 2 + Math.PI / 4;
                Cyl(0.05, 0.06, 0.7, 8, Jm.Cos(a) * (r + 0.5), 0.35, Jm.Sin(a) * (r + 0.5), 0x2b2f2a);
            }
        }
    }
}
