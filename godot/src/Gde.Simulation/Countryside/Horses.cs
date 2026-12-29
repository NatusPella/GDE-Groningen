using System.Numerics;

namespace Gde.Countryside;

/// <summary>Colours of one horse. Markings: a blaze down the face, a star on the forehead and white socks.</summary>
public readonly record struct HorseCoat(int Body, int Dark, int Light, int Hair, int Muzzle, int Hooves, bool Blaze = false, bool Star = false, bool Socks = false);

/// <summary>
/// Makes the horses of the game out of the converted horse (game/models/dieren/paard.json): a deeper body, a crested
/// neck, sturdier legs, a full mane and tail, a coat with markings, a trot and, for the police, tack that moves with the
/// body. Everything is shaped in the standing pose and taken back to mesh space, so the skeleton and the clips stay.
/// </summary>
public static class Horses
{
    // the palette of paard.json is one colour per part
    private const int BodyPart = 0, HairPart = 1, DarkPart = 2, MuzzlePart = 3, HoofPart = 4, LightPart = 5;

    private static readonly HorseCoat
        Bay = new(0x74401f, 0x4a2a16, 0x8a5530, 0x1c1614, 0x2e211a, 0x3a3430),
        Chestnut = new(0x96502a, 0x7a3e20, 0xa8643a, 0x8a4422, 0x4a2c1e, 0x45382c),
        Black = new(0x2b2625, 0x1d1a1a, 0x37302d, 0x131111, 0x1a1615, 0x2a2624),
        Grey = new(0xaeaca6, 0x8f8e8a, 0xc0beb8, 0x77746e, 0x55504c, 0x55504a),
        Palomino = new(0xc99a52, 0xb0813e, 0xd9b274, 0xefe3c4, 0x5c4432, 0x5a4a38),
        Dun = new(0xb08d60, 0x6e5436, 0xc4a87e, 0x241c16, 0x3c2e22, 0x3c342c),
        DarkBay = new(0x4a2a17, 0x301b10, 0x5e3a22, 0x141110, 0x231a15, 0x2e2925);

    /// <summary>The coats of the horses in the fields.</summary>
    public static readonly HorseCoat[] Field =
    [
        Bay with { Star = true }, Chestnut with { Blaze = true, Socks = true }, Black, Grey, Palomino with { Blaze = true },
        Dun, DarkBay with { Socks = true }, Chestnut with { Star = true },
    ];

    /// <summary>The coats of the police horses: dark ones.</summary>
    public static readonly HorseCoat[] Police = [Bay with { Star = true }, Black, DarkBay with { Blaze = true }];

    public const int Saddlecloth = 0x1c3f94, Stripe = 0xf2d22e, Leather = 0x2a1a10, Metal = 0x8d9095;

    /// <summary>Where the saddle is, how high its seat is and where the stirrup hangs, in fitted metres.</summary>
    public const float SaddleX = 0.1f;

    /// <summary>A built horse. Bit and saddle are given in the space of their bone, so that reins and rider can follow the gait.</summary>
    public sealed record Horse(AnimalModel Model, float Seat, int HeadBone, Vector3 BitLeft, Vector3 BitRight, int BackBone, Vector3 Saddle);

    private struct Vert
    {
        public Vector3 P, N;
        public int B0, B1, B2, B3;
        public float W0, W1, W2, W3;

        public readonly int Bone(int k) => k switch { 0 => B0, 1 => B1, 2 => B2, _ => B3 };
        public readonly float Weight(int k) => k switch { 0 => W0, 1 => W1, 2 => W2, _ => W3 };

        public readonly int Main
        {
            get
            {
                var (bone, most) = (B0, W0);
                for (var k = 1; k < 4; k++)
                    if (Weight(k) > most) (bone, most) = (Bone(k), Weight(k));
                return bone;
            }
        }
    }

    private readonly record struct Tri(Vert A, Vert B, Vert C, int Color)
    {
        public Vector3 Centre => (A.P + B.P + C.P) / 3;
        public Vector3 Normal
        {
            get
            {
                var n = Vector3.Cross(B.P - A.P, C.P - A.P);
                return n.LengthSquared() > 1e-12f ? Vector3.Normalize(n) : Vector3.UnitY;
            }
        }
    }

    public static Horse Build(AnimalModel source, HorseCoat coat, bool tack)
    {
        var names = source.Bones.Select(b => b.Name).ToArray();
        int Of(string name) => Array.IndexOf(names, name) is >= 0 and var i ? i : throw new InvalidDataException("horse without bone " + name);
        int[] neck = [Of("Neck1"), Of("Neck2"), Of("Neck3"), Of("Head")];
        int[] tail = [Of("Tail1"), Of("Tail2"), Of("Tail3"), Of("Tail4"), Of("Tail5"), Of("Tail6"), Of("Tail7")];
        int[] torso = [Of("Back"), Of("Torso"), Of("Torso2"), Of("Torso3")];
        var head = Of("Head");

        var world = source.WorldBones(null, 0);
        Vector3 At(int bone) => world[bone].Translation;
        var rest = source.RestPose();
        var verts = new Vert[source.Positions.Length];
        for (var i = 0; i < verts.Length; i++)
        {
            var (b, w) = (source.Bones4, source.Weights4);
            verts[i] = new Vert
            {
                P = rest[i], B0 = b[i * 4], B1 = b[i * 4 + 1], B2 = b[i * 4 + 2], B3 = b[i * 4 + 3],
                W0 = w[i * 4], W1 = w[i * 4 + 1], W2 = w[i * 4 + 2], W3 = w[i * 4 + 3],
            };
        }
        var parts = source.Colors.Distinct().ToArray();
        // colour index of the source, in the order of the palette of the pack
        var palette = source.Palette;

        // --- proportions --------------------------------------------------
        Vector3[] neckLine = [At(neck[0]), At(neck[1]), At(neck[2]), At(neck[3])];
        var tailLine = tail.Select(At).ToArray();
        var belly = At(torso[1]).Y;
        for (var i = 0; i < verts.Length; i++)
        {
            var v = verts[i];
            var p = v.P;
            var moved = Vector3.Zero;
            var total = 0f;
            for (var k = 0; k < 4; k++)
            {
                var (bone, weight) = (v.Bone(k), v.Weight(k));
                if (weight <= 0) continue;
                var q = p;
                var name = names[bone];
                if (bone == neck[0] || bone == neck[1] || bone == neck[2])
                {
                    var c = Closest(neckLine, p);
                    var k2 = bone == neck[0] ? 1.2f : bone == neck[1] ? 1.24f : 1.14f;
                    q = c + (p - c) * new Vector3(k2, k2, k2 * 1.08f);
                }
                else if (Array.IndexOf(torso, bone) >= 0) q = new(p.X, p.Y < belly ? belly + (p.Y - belly) * 1.1f : p.Y, p.Z * 1.12f);
                else if (name.Contains("UpperLeg") || name.StartsWith("BackLeg")) q = Thicker(p, At(bone), 1.14f);
                else if (name.Contains("LowerLeg")) q = Thicker(p, At(bone), 1.16f);
                else if (name.Contains("Shoulder")) q = new(p.X, p.Y, p.Z * 1.1f);
                else if (Array.IndexOf(tail, bone) is >= 0 and var t)
                {
                    var c = Closest(tailLine, p);
                    q = c + (p - c) * (1.5f + t * 0.12f);
                }
                moved += q * weight;
                total += weight;
            }
            if (total > 0) verts[i].P = moved / total;
        }

        // smooth normals over the skin, for cloth and straps that lie on it
        var normals = new Dictionary<(int, int, int), Vector3>();
        static (int, int, int) Key(Vector3 p) => ((int)MathF.Round(p.X * 2000), (int)MathF.Round(p.Y * 2000), (int)MathF.Round(p.Z * 2000));
        for (var i = 0; i + 2 < source.Indices.Length; i += 3)
        {
            Vector3 a = verts[source.Indices[i]].P, b = verts[source.Indices[i + 1]].P, c = verts[source.Indices[i + 2]].P;
            var face = Vector3.Cross(b - a, c - a);
            foreach (var p in (ReadOnlySpan<Vector3>)[a, b, c]) normals[Key(p)] = normals.GetValueOrDefault(Key(p)) + face;
        }
        for (var i = 0; i < verts.Length; i++)
            if (normals.TryGetValue(Key(verts[i].P), out var normal) && normal.LengthSquared() > 1e-12f) verts[i].N = Vector3.Normalize(normal);

        // --- coat and markings --------------------------------------------
        var tris = new List<Tri>(source.Indices.Length / 3 + 900);
        var skull = At(head);
        for (var i = 0; i + 2 < source.Indices.Length; i += 3)
        {
            Vert a = verts[source.Indices[i]], b = verts[source.Indices[i + 1]], c = verts[source.Indices[i + 2]];
            var part = Array.IndexOf(palette, source.Colors[source.Indices[i]]);
            var color = part switch
            {
                BodyPart => coat.Body, HairPart => coat.Hair, DarkPart => coat.Dark, MuzzlePart => coat.Muzzle,
                HoofPart => coat.Hooves, LightPart => coat.Light, _ => source.Colors[source.Indices[i]],
            };
            var tri = new Tri(a, b, c, color);
            var centre = tri.Centre;
            if (part is BodyPart or DarkPart or LightPart)
            {
                var name = names[a.Main];
                if (coat.Socks && centre.Y < 0.42f && (name.Contains("Leg") || name.StartsWith("FF"))) tri = tri with { Color = 0xe8e4da };
                var face = a.Main == head && centre.X > skull.X + 0.02f && tri.Normal.X + tri.Normal.Y > 0.35f;
                if (coat.Blaze && face && Math.Abs(centre.Z) < 0.052f) tri = tri with { Color = 0xeae6dc };
                if (coat.Star && face && Math.Abs(centre.Z) < 0.06f && centre.X < skull.X + 0.17f && centre.Y > skull.Y - 0.08f) tri = tri with { Color = 0xeae6dc };
            }
            tris.Add(tri);
        }
        var bodyTris = tris.Count;

        Mane(tris, bodyTris, neck, coat.Hair);

        var seat = 0f;
        foreach (var v in verts)
            if (Array.IndexOf(torso, v.Main) >= 0 && Math.Abs(v.P.X - SaddleX) < 0.2f && Math.Abs(v.P.Z) < 0.14f) seat = Math.Max(seat, v.P.Y);
        if (seat == 0) seat = 1.5f;

        // the muzzle: the front of the head, where the bit sits
        var nose = skull;
        foreach (var v in verts)
            if (v.Main == head && v.P.X > nose.X) nose = v.P;
        var bit = Vector3.Lerp(skull, nose, 0.82f) with { Z = 0.075f };
        bit.Y -= 0.035f;

        var wraps = (From: tris.Count, To: tris.Count);
        if (tack) wraps = Tack(tris, bodyTris, verts, neck, torso, skull, nose, seat, bit);

        // --- back to mesh space -------------------------------------------
        var matrices = source.SkinMatrices();
        var positions = new List<Vector3>(tris.Count * 2);
        var colors = new List<int>(tris.Count * 2);
        var bones4 = new List<int>(tris.Count * 8);
        var weights4 = new List<float>(tris.Count * 8);
        var indices = new int[tris.Count * 3];
        var welded = new Dictionary<((int, int, int), int, int), int>();
        var n = 0;
        for (var t = 0; t < tris.Count; t++)
        {
            var tri = tris[t];
            // the skin and what is wrapped round it shade smoothly; locks of hair and boxes keep their edges
            var smooth = t < bodyTris || (t >= wraps.From && t < wraps.To);
            foreach (var v in (ReadOnlySpan<Vert>)[tri.A, tri.B, tri.C])
            {
                var key = (Key(v.P), tri.Color, smooth ? v.Main : -1 - positions.Count);
                if (!welded.TryGetValue(key, out var index))
                {
                    var m = default(Matrix4x4);
                    for (var k = 0; k < 4; k++)
                        if (v.Weight(k) > 0) m += matrices[v.Bone(k)] * v.Weight(k);
                    if (!Matrix4x4.Invert(m, out var back)) back = Matrix4x4.Identity;
                    welded[key] = index = positions.Count;
                    positions.Add(Vector3.Transform(v.P, back));
                    colors.Add(tri.Color);
                    for (var k = 0; k < 4; k++) { bones4.Add(v.Bone(k)); weights4.Add(v.Weight(k)); }
                }
                indices[n++] = index;
            }
        }
        var clips = new Dictionary<string, AnimalClip>(source.Clips);
        if (clips.ContainsKey("walk")) clips["trot"] = Trot(source);
        var model = new AnimalModel
        {
            Positions = [.. positions], Colors = [.. colors], Palette = palette, Bones4 = [.. bones4], Weights4 = [.. weights4], Indices = indices,
            Bones = source.Bones, Clips = clips, Armature = source.Armature, Fit = source.Fit,
        };
        Vector3 InBone(int bone, Vector3 p) => Matrix4x4.Invert(world[bone], out var into) ? Vector3.Transform(p, into) : p;
        return new Horse(model, seat, head, InBone(head, bit with { Z = -bit.Z }), InBone(head, bit),
            torso[1], InBone(torso[1], new Vector3(SaddleX, seat, 0)));
    }

    private static Vector3 Thicker(Vector3 p, Vector3 bone, float k) => new(bone.X + (p.X - bone.X) * k, p.Y, bone.Z + (p.Z - bone.Z) * k);

    private static Vector3 Closest(IReadOnlyList<Vector3> line, Vector3 p)
    {
        var best = line[0];
        for (var i = 0; i + 1 < line.Count; i++)
        {
            var (a, d) = (line[i], line[i + 1] - line[i]);
            var t = Math.Clamp(Vector3.Dot(p - a, d) / Math.Max(d.LengthSquared(), 1e-9f), 0, 1);
            if (Vector3.DistanceSquared(p, a + d * t) < Vector3.DistanceSquared(p, best)) best = a + d * t;
        }
        return best;
    }

    private static Vert Copy(in Vert v, Vector3 at) => v with { P = at };

    private static void Both(List<Tri> tris, in Vert a, in Vert b, in Vert c, int color)
    {
        tris.Add(new Tri(a, b, c, color));
        tris.Add(new Tri(a, c, b, color));
    }

    // locks of hair from the crest down one side of the neck, and a forelock between the ears
    private static void Mane(List<Tri> tris, int bodyTris, int[] neck, int hair)
    {
        var lighter = Shade(hair, 1.25f);
        var crest = new List<Vert>();
        float low = float.MaxValue, high = float.MinValue;
        for (var i = 0; i < bodyTris; i++)
        {
            var v = tris[i].A;
            if (Array.IndexOf(neck, v.Main) < 0) continue;
            (low, high) = (Math.Min(low, v.P.X), Math.Max(high, v.P.X));
        }
        const int Locks = 16;
        // the top line: the highest point of the neck in each slice
        for (var s = 0; s <= Locks; s++)
        {
            var x = low + (high - 0.22f - low) * s / Locks;
            Vert top = default;
            var found = false;
            for (var i = 0; i < bodyTris; i++)
            {
                var t = tris[i];
                foreach (var (a, b) in (ReadOnlySpan<(Vert, Vert)>)[(t.A, t.B), (t.B, t.C), (t.C, t.A)])
                {
                    if (Array.IndexOf(neck, a.Main) < 0 || (a.P.X - x) * (b.P.X - x) > 0 || Math.Abs(a.P.X - b.P.X) < 1e-5f) continue;
                    var p = Vector3.Lerp(a.P, b.P, (x - a.P.X) / (b.P.X - a.P.X));
                    if (found && p.Y <= top.P.Y) continue;
                    (top, found) = (Copy(Vector3.DistanceSquared(p, a.P) < Vector3.DistanceSquared(p, b.P) ? a : b, p), true);
                }
            }
            if (found) crest.Add(top);
        }
        for (var i = 0; i + 1 < crest.Count; i++)
        {
            Vert a = crest[i], b = crest[i + 1];
            var roof = Copy(a, a.P with { Y = a.P.Y + 0.035f, Z = 0.015f });
            var roof2 = Copy(b, b.P with { Y = b.P.Y + 0.035f, Z = 0.015f });
            Both(tris, roof, roof2, Copy(b, b.P with { Z = 0.085f }), hair);
            Both(tris, roof, Copy(b, b.P with { Z = 0.085f }), Copy(a, a.P with { Z = 0.085f }), hair);
            // jagged tips, longer in the middle of the neck
            var drop = 0.14f + 0.1f * MathF.Sin(MathF.PI * (i + 0.5f) / crest.Count) + (i % 2 == 0 ? 0.04f : -0.01f);
            var tip = Copy(a, new Vector3((a.P.X + b.P.X) / 2 - 0.07f, (a.P.Y + b.P.Y) / 2 - drop, 0.135f + (i % 3) * 0.008f));
            Both(tris, Copy(a, a.P with { Z = 0.085f }), Copy(b, b.P with { Z = 0.085f }), tip, i % 2 == 0 ? hair : lighter);
        }
        if (crest.Count == 0) return;
        var poll = crest[^1];
        for (var i = -1; i <= 1; i++)
        {
            var root = poll.P + new Vector3(0.04f, 0.05f, i * 0.035f);
            Both(tris, Copy(poll, root + new Vector3(0, 0, -0.035f)), Copy(poll, root + new Vector3(0, 0, 0.035f)),
                Copy(poll, root + new Vector3(0.07f, -0.09f - (i == 0 ? 0.03f : 0), i * 0.01f)), hair);
        }
    }

    private static int Shade(int color, float k) =>
        Math.Min(255, (int)((color >> 16 & 255) * k)) << 16 | Math.Min(255, (int)((color >> 8 & 255) * k)) << 8 | Math.Min(255, (int)((color & 255) * k));

    // the body triangles between planes, lifted a little off the skin: cloth, girth and straps that bend with the horse
    private static void Wrap(List<Tri> tris, int bodyTris, Func<Tri, bool> parts, (Vector3 Normal, float From)[] planes, float lift, int color)
    {
        var poly = new List<Vert>(8);
        var next = new List<Vert>(8);
        for (var i = 0; i < bodyTris; i++)
        {
            var tri = tris[i];
            if (!parts(tri)) continue;
            poly.Clear();
            poly.Add(tri.A);
            poly.Add(tri.B);
            poly.Add(tri.C);
            foreach (var (normal, from) in planes)
            {
                next.Clear();
                for (var k = 0; k < poly.Count; k++)
                {
                    Vert a = poly[k], b = poly[(k + 1) % poly.Count];
                    float da = Vector3.Dot(normal, a.P) - from, db = Vector3.Dot(normal, b.P) - from;
                    if (da >= 0) next.Add(a);
                    if (da >= 0 != db >= 0) next.Add((da >= 0 ? a : b) with { P = Vector3.Lerp(a.P, b.P, da / (da - db)), N = Vector3.Lerp(a.N, b.N, da / (da - db)) });
                }
                (poly, next) = (next, poly);
                if (poly.Count < 3) break;
            }
            Vert Off(Vert v) => Copy(v, v.P + v.N * lift);
            for (var k = 1; k + 1 < poly.Count; k++) tris.Add(new Tri(Off(poly[0]), Off(poly[k]), Off(poly[k + 1]), color));
        }
    }

    // a box, or a strap between two points, that moves with the bone of one vertex
    private static void Strap(List<Tri> tris, in Vert with, Vector3 from, Vector3 to, float wide, float thick, int color)
    {
        var along = to - from;
        if (along.LengthSquared() < 1e-8f) return;
        var side = Vector3.Cross(along, Math.Abs(Vector3.Normalize(along).Z) < 0.9f ? Vector3.UnitZ : Vector3.UnitY);
        side = Vector3.Normalize(side) * (wide / 2);
        var up = Vector3.Normalize(Vector3.Cross(side, along)) * (thick / 2);
        Span<Vector3> p = [from - side - up, from + side - up, from + side + up, from - side + up, to - side - up, to + side - up, to + side + up, to - side + up];
        ReadOnlySpan<int> faces = [0, 3, 2, 1, 4, 5, 6, 7, 0, 1, 5, 4, 1, 2, 6, 5, 2, 3, 7, 6, 3, 0, 4, 7];
        var centre = (from + to) / 2;
        for (var f = 0; f < faces.Length; f += 4)
        {
            var a = Copy(with, p[faces[f]]);
            var b = Copy(with, p[faces[f + 1]]);
            var c = Copy(with, p[faces[f + 2]]);
            var d = Copy(with, p[faces[f + 3]]);
            // the faces look away from the middle
            var outward = Vector3.Dot(Vector3.Cross(b.P - a.P, c.P - a.P), (a.P + c.P) / 2 - centre) >= 0;
            tris.Add(outward ? new Tri(a, b, c, color) : new Tri(a, c, b, color));
            tris.Add(outward ? new Tri(a, c, d, color) : new Tri(a, d, c, color));
        }
    }

    private static (int From, int To) Tack(List<Tri> tris, int bodyTris, Vert[] verts, int[] neck, int[] torso, Vector3 skull, Vector3 nose, float seat, Vector3 bit)
    {
        bool Barrel(Tri t) => Array.IndexOf(neck, t.A.Main) < 0;
        bool Head(Tri t) => t.A.Main == neck[3];
        var low = seat - 0.34f;
        var bodyTrisEnd = tris.Count;
        Wrap(tris, bodyTris, Barrel, [(Vector3.UnitX, SaddleX - 0.32f), (-Vector3.UnitX, -(SaddleX + 0.3f)), (Vector3.UnitY, low)], 0.016f, Saddlecloth);
        Wrap(tris, bodyTris, Barrel, [(Vector3.UnitX, SaddleX - 0.32f), (-Vector3.UnitX, -(SaddleX + 0.3f)), (Vector3.UnitY, low), (-Vector3.UnitY, -(low + 0.06f))], 0.022f, Stripe);
        // the girth all the way round
        Wrap(tris, bodyTris, Barrel, [(Vector3.UnitX, SaddleX + 0.09f), (-Vector3.UnitX, -(SaddleX + 0.17f))], 0.012f, Leather);
        // the bridle: noseband, cheek and brow straps
        var face = Vector3.Normalize(nose - skull);
        float At(float f) => Vector3.Dot(face, Vector3.Lerp(skull, nose, f));
        Wrap(tris, bodyTris, Head, [(face, At(0.66f)), (-face, -At(0.74f))], 0.01f, Leather);
        Wrap(tris, bodyTris, Head, [(face, At(0.12f)), (-face, -At(0.19f))], 0.01f, Leather);
        var wraps = (bodyTrisEnd, tris.Count);

        var back = Nearest(verts, torso, new Vector3(SaddleX, seat, 0));
        var headVert = Nearest(verts, [neck[3]], Vector3.Lerp(skull, nose, 0.5f));
        for (var side = -1; side <= 1; side += 2)
        {
            var z = side * 0.078f;
            Strap(tris, headVert, Vector3.Lerp(skull, nose, 0.16f) with { Z = side * 0.098f }, bit with { Z = z + side * 0.008f }, 0.025f, 0.012f, Leather);
            Strap(tris, headVert, bit with { Z = z - side * 0.006f }, bit with { Z = z + side * 0.02f }, 0.05f, 0.05f, Metal);
            // stirrup leather and iron
            var iron = new Vector3(SaddleX + 0.12f, seat - 0.6f, side * 0.4f);
            Strap(tris, back, new Vector3(SaddleX + 0.04f, seat - 0.02f, side * 0.24f), new Vector3(SaddleX + 0.08f, seat - 0.3f, side * 0.39f), 0.045f, 0.012f, Leather);
            Strap(tris, back, new Vector3(SaddleX + 0.08f, seat - 0.3f, side * 0.39f), iron + new Vector3(0, 0.06f, 0), 0.045f, 0.012f, Leather);
            Strap(tris, back, iron + new Vector3(-0.07f, 0, 0), iron + new Vector3(0.07f, 0, 0), 0.075f, 0.022f, Metal);
            Strap(tris, back, iron + new Vector3(-0.05f, 0, 0), iron + new Vector3(0, 0.07f, 0), 0.02f, 0.02f, Metal);
            Strap(tris, back, iron + new Vector3(0.05f, 0, 0), iron + new Vector3(0, 0.07f, 0), 0.02f, 0.02f, Metal);
        }
        // the saddle: a seat with a raised front and back
        Strap(tris, back, new Vector3(SaddleX - 0.2f, seat + 0.02f, 0), new Vector3(SaddleX + 0.2f, seat + 0.02f, 0), 0.3f, 0.07f, Leather);
        Strap(tris, back, new Vector3(SaddleX - 0.19f, seat + 0.03f, 0), new Vector3(SaddleX - 0.27f, seat + 0.12f, 0), 0.24f, 0.06f, Leather);
        Strap(tris, back, new Vector3(SaddleX + 0.18f, seat + 0.03f, 0), new Vector3(SaddleX + 0.25f, seat + 0.11f, 0), 0.14f, 0.06f, Leather);
        return wraps;
    }

    private static Vert Nearest(Vert[] verts, int[] bones, Vector3 to)
    {
        var best = verts[0];
        var distance = float.MaxValue;
        foreach (var v in verts)
        {
            if (Array.IndexOf(bones, v.Main) < 0) continue;
            var d = Vector3.DistanceSquared(v.P, to);
            if (d < distance) (best, distance) = (v, d);
        }
        return best;
    }

    // --- the trot -------------------------------------------------------

    private static readonly (string Hoof, string[] Bones, float Phase)[] Legs =
    [
        // diagonal pairs land together
        ("FFL", ["FrontShoulderL", "FrontUpperLegL", "FrontLowerLegL", "IKFrontLegL", "FFL"], 0f),
        ("FFBR", ["BackShoulderR", "BackLegR", "BackUpperLegR", "BackLowerLegR", "IKBackLegR", "FFBR"], 0f),
        ("FFR", ["FrontShoulderR", "FrontUpperLegR", "FrontLowerLegR", "IKFrontLegR", "FFR"], 0.5f),
        ("FFBL", ["BackShoulderL", "BackLegL", "BackUpperLegL", "BackLowerLegL", "IKBackLegL", "FFBL"], 0.5f),
    ];

    private const int TrotKeys = 25;

    /// <summary>The walk with its legs moved into diagonal pairs and a springing body.</summary>
    private static AnimalClip Trot(AnimalModel source)
    {
        var walk = source.Clips["walk"];
        var names = source.Bones.Select(b => b.Name).ToArray();
        var shift = new float[names.Length];
        foreach (var (hoof, bones, target) in Legs)
        {
            var bone = Array.IndexOf(names, hoof);
            if (bone < 0) return walk;
            // the moment this hoof is furthest forward in the walk
            var (phase, front) = (0f, float.MinValue);
            for (var i = 0; i < 48; i++)
            {
                var x = source.WorldBones(walk, walk.Length * i / 48)[bone].Translation.X;
                if (x > front) (phase, front) = (i / 48f, x);
            }
            foreach (var name in bones)
                if (Array.IndexOf(names, name) is >= 0 and var b) shift[b] = phase - target;
        }
        // up, in the space of the root bone
        var root = Array.IndexOf(names, "Body");
        var up = Vector3.UnitY * 0.05f;
        if (Matrix4x4.Invert(source.Armature * source.Fit, out var back)) up = Vector3.TransformNormal(up, back);
        var tracks = new List<AnimalTrack>(walk.Tracks.Length);
        foreach (var track in walk.Tracks)
        {
            var size = track.Kind == TrackKind.Rotation ? 4 : 3;
            var times = new float[TrotKeys];
            var values = new float[TrotKeys * size];
            for (var k = 0; k < TrotKeys; k++)
            {
                times[k] = walk.Length * k / (TrotKeys - 1);
                var at = times[k] + shift[track.Bone] * walk.Length;
                at -= MathF.Floor(at / walk.Length) * walk.Length;
                AnimalModel.Sample(track, at, values.AsSpan(k * size, size));
                if (track.Bone == root && track.Kind == TrackKind.Position)
                {
                    var spring = MathF.Abs(MathF.Sin(MathF.Tau * k / (TrotKeys - 1)));
                    values[k * 3] += up.X * spring;
                    values[k * 3 + 1] += up.Y * spring;
                    values[k * 3 + 2] += up.Z * spring;
                }
            }
            tracks.Add(new AnimalTrack(track.Bone, track.Kind, times, values));
        }
        return new AnimalClip(walk.Length, [.. tracks]);
    }

    /// <summary>The gait for a speed in metres a second, and how fast to play it.</summary>
    public static (string Clip, float Pace) Gait(double speed) => speed switch
    {
        < 0.05 => ("idle", 1),
        < 1.7 => ("walk", (float)Math.Clamp(speed / 1.1, 0.5, 1.7)),
        < 4.6 => ("trot", (float)Math.Clamp(speed / 2.2, 1.0, 1.9)),
        _ => ("run", (float)Math.Clamp(speed / 6.5, 0.8, 1.4)),
    };
}
