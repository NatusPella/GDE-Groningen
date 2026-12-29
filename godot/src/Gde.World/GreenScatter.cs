using System.Numerics;

namespace Gde.World;

public enum GreenType : byte { Grass, Flower, Shrub }

/// <summary>One plant: position in the space of the triangles given, height of the ground there, size and colour (0xRRGGBB).</summary>
public readonly record struct Plant(GreenType Type, float X, float Y, float Z, float Yaw, float Width, float Height, int Colour);

/// <summary>
/// Where grass, flowers and shrubs stand (game/js/grass.js), worked out from the baked ground itself: green triangles by
/// their colour, everything paved or built is left out. Pure and deterministic: every player gets the same plants.
/// </summary>
public static class GreenScatter
{
    /// <summary>A sixteenth of a tile cell, so that patches fit the cells exactly.</summary>
    public const float PatchSize = BakedTileFile.CellSize / 16f;
    /// <summary>Set in the colour of a tuft that stands on unmapped ground: drawn only where the photo of the ground is green.</summary>
    public const int WhereGreen = 0x1000000;
    private const int Side = 32;
    private const float Texel = PatchSize / Side;

    /// <summary>The triangles that matter for one patch of ground: corners (three per triangle) and what each triangle is,
    /// shared by the patches of a cell, and the triangles that reach this patch.</summary>
    public sealed record Ground(Vector3[] Corners, GreenKind[] Kinds, int[] Triangles);

    /// <summary>Sorts the triangles of a cell, with its corner at (x0, z0), over its 16 x 16 patches (row z, then x).</summary>
    public static Ground[] Split(Vector3[] corners, GreenKind[] kinds, float x0, float z0)
    {
        var lists = new List<int>[16 * 16];
        for (var i = 0; i < lists.Length; i++) lists[i] = [];
        for (var t = 0; t < kinds.Length; t++)
        {
            Vector3 a = corners[3 * t], b = corners[3 * t + 1], c = corners[3 * t + 2];
            var min = Vector3.Min(a, Vector3.Min(b, c));
            var max = Vector3.Max(a, Vector3.Max(b, c));
            for (var j = Math.Max(0, (int)MathF.Floor((min.Z - z0) / PatchSize)); j <= Math.Min(15, (int)MathF.Floor((max.Z - z0) / PatchSize)); j++)
            for (var i = Math.Max(0, (int)MathF.Floor((min.X - x0) / PatchSize)); i <= Math.Min(15, (int)MathF.Floor((max.X - x0) / PatchSize)); i++)
                lists[j * 16 + i].Add(t);
        }
        // only what a patch with something growing needs is kept: a cell of streets costs next to nothing
        var remap = new int[kinds.Length];
        Array.Fill(remap, -1);
        List<Vector3> kept = [];
        List<GreenKind> keptKinds = [];
        var picked = new int[lists.Length][];
        for (var i = 0; i < lists.Length; i++)
        {
            var grows = lists[i].Exists(t => GreenKinds.Grows(kinds[t]).Tuft > 0);
            picked[i] = grows ? new int[lists[i].Count] : [];
            for (var n = 0; n < picked[i].Length; n++)
            {
                var t = lists[i][n];
                if (remap[t] < 0)
                {
                    remap[t] = keptKinds.Count;
                    kept.Add(corners[3 * t]);
                    kept.Add(corners[3 * t + 1]);
                    kept.Add(corners[3 * t + 2]);
                    keptKinds.Add(kinds[t]);
                }
                picked[i][n] = remap[t];
            }
        }
        var shared = kept.ToArray();
        var sharedKinds = keptKinds.ToArray();
        return picked.Select(p => new Ground(shared, sharedKinds, p)).ToArray();
    }

    public sealed class Raster
    {
        internal readonly GreenKind[] Kinds = new GreenKind[Side * Side];
        internal readonly float[] Heights = new float[Side * Side];

        public GreenKind At(float x, float z) =>
            x < 0 || z < 0 || x >= PatchSize || z >= PatchSize ? GreenKind.None : Kinds[(int)(z / Texel) * Side + (int)(x / Texel)];

        public float HeightAt(float x, float z) => Heights[Math.Clamp((int)(z / Texel), 0, Side - 1) * Side + Math.Clamp((int)(x / Texel), 0, Side - 1)];
    }

    /// <summary>The patch with its corner at (x0, z0), as texels of half a metre.</summary>
    public static Raster Rasterise(Ground ground, float x0, float z0)
    {
        var raster = new Raster();
        foreach (var t in ground.Triangles)
        {
            Vector3 a = ground.Corners[3 * t], b = ground.Corners[3 * t + 1], c = ground.Corners[3 * t + 2];
            float minX = MathF.Min(a.X, MathF.Min(b.X, c.X)) - x0, maxX = MathF.Max(a.X, MathF.Max(b.X, c.X)) - x0;
            float minZ = MathF.Min(a.Z, MathF.Min(b.Z, c.Z)) - z0, maxZ = MathF.Max(a.Z, MathF.Max(b.Z, c.Z)) - z0;
            if (maxX < 0 || maxZ < 0 || minX >= PatchSize || minZ >= PatchSize) continue;
            var det = (b.Z - c.Z) * (a.X - c.X) + (c.X - b.X) * (a.Z - c.Z);
            if (MathF.Abs(det) < 1e-6f) continue;
            var kind = ground.Kinds[t];
            for (var j = Math.Max(0, (int)(minZ / Texel)); j <= Math.Min(Side - 1, (int)(maxZ / Texel)); j++)
            for (var i = Math.Max(0, (int)(minX / Texel)); i <= Math.Min(Side - 1, (int)(maxX / Texel)); i++)
            {
                float x = x0 + (i + 0.5f) * Texel, z = z0 + (j + 0.5f) * Texel;
                var u = ((b.Z - c.Z) * (x - c.X) + (c.X - b.X) * (z - c.Z)) / det;
                var v = ((c.Z - a.Z) * (x - c.X) + (a.X - c.X) * (z - c.Z)) / det;
                if (u < -1e-4f || v < -1e-4f || u + v > 1 + 1e-4f) continue;
                var at = j * Side + i;
                if (kind < raster.Kinds[at]) continue;
                var height = u * a.Y + v * b.Y + (1 - u - v) * c.Y;
                raster.Heights[at] = kind > raster.Kinds[at] ? height : MathF.Max(height, raster.Heights[at]);
                raster.Kinds[at] = kind;
            }
        }
        return raster;
    }

    /// <summary>
    /// The plants of one patch. density and most are those of the quality level (hoog: 1 and 6 per square metre);
    /// with most 0 only the shrubs, which are seen further.
    /// worldX and worldY: the world position of the patch corner, for the same plants whatever the render origin is.
    /// </summary>
    public static void Plan(Ground ground, float x0, float z0, double worldX, double worldY, float density, float most, List<Plant> into)
    {
        var raster = Rasterise(ground, x0, z0);
        var random = new Random(unchecked((int)Math.Round(worldX / PatchSize) * 73856093 ^ (int)Math.Round(worldY / PatchSize) * 19349663));
        float max = 0;
        foreach (var k in raster.Kinds)
        {
            var g = GreenKinds.Grows(k);
            max = MathF.Max(max, PerMetre(g, density));
        }
        max = MathF.Min(max, most);
        var step = max > 0 ? 1 / MathF.Sqrt(max) : PatchSize * 4;
        for (var z = step / 2; z < PatchSize; z += step)
        for (var x = step / 2; x < PatchSize; x += step)
        {
            float px = x + (random.NextSingle() - 0.5f) * step, pz = z + (random.NextSingle() - 0.5f) * step;
            var kind = raster.At(px, pz);
            var g = GreenKinds.Grows(kind);
            if (g.Tuft <= 0) continue;
            var clump = Noise((float)((worldX + px) % 4096) * 0.18f, (float)((worldY + pz) % 4096) * 0.18f);
            // longer grass along kerbs and path verges, where the mower does not reach
            var edge = kind != GreenKind.Bare && (raster.At(px + 0.6f, pz) == GreenKind.Blocked || raster.At(px - 0.6f, pz) == GreenKind.Blocked
                || raster.At(px, pz + 0.6f) == GreenKind.Blocked || raster.At(px, pz - 0.6f) == GreenKind.Blocked);
            if (!edge && random.NextSingle() * max > PerMetre(g, density) * (0.25f + clump * 1.1f)) continue;
            // towards a field, a road or bare ground the grass gets thinner and lower over a few metres, no straight edge
            var open = Open(raster, px, pz, random.NextSingle() * MathF.Tau);
            if (!edge && random.NextSingle() > 0.35f + 0.65f * open) continue;
            var y = raster.HeightAt(px, pz);
            // here and there the grass stands long, in drifts of ten metres and more, where nobody mows short
            var drift = Noise((float)((worldX + px) % 4096) * 0.11f + 11, (float)((worldY + pz) % 4096) * 0.11f);
            var lush = kind == GreenKind.Bare ? 0 : Math.Clamp((drift - 0.5f) * 4, 0, 1) * (1 - g.Mow * 0.6f);
            var tall = 0.14f + g.Wild * 0.2f + (1 - g.Mow) * 0.06f + lush * 0.22f + (edge ? 0.08f : 0);
            var height = tall * (0.75f + random.NextSingle() * 0.5f) * (0.8f + clump * 0.4f) * (0.55f + 0.45f * open);
            var width = 0.45f + random.NextSingle() * 0.25f + g.Wild * 0.1f;
            into.Add(new Plant(GreenType.Grass, x0 + px, y, z0 + pz, random.NextSingle() * MathF.Tau, width, height, Blades(kind, g, lush, random) | (kind == GreenKind.Bare ? WhereGreen : 0)));
            var flowers = g.Flower * g.Wild * 4;
            if (flowers <= 0 || random.NextSingle() >= flowers * 0.22f
                || Noise((float)((worldX + px) % 4096) * 0.3f + 40, (float)((worldY + pz) % 4096) * 0.3f) <= 0.45f) continue;
            var roll = random.NextSingle();
            var colour = roll < 0.55f ? 0xf2f0e6 : roll < 0.85f ? 0xf2c21a : roll < 0.95f ? 0xa37fc4 : 0xd8392b;
            into.Add(new Plant(GreenType.Flower, x0 + px + 0.1f, y, z0 + pz + 0.07f, random.NextSingle() * MathF.Tau,
                0.25f + random.NextSingle() * 0.1f, height * (0.95f + random.NextSingle() * 0.35f), colour));
        }
        // shrubs, one try per quarter of a quarter so that they follow the ground they stand on
        random = new Random(unchecked((int)Math.Round(worldX / PatchSize) * 19349663 ^ (int)Math.Round(worldY / PatchSize) * 83492791));
        const float plot = PatchSize / 4;
        for (var z = 0; z < 4; z++)
        for (var x = 0; x < 4; x++)
        {
            float px = (x + random.NextSingle()) * plot, pz = (z + random.NextSingle()) * plot;
            var kind = raster.At(px, pz);
            var g = GreenKinds.Grows(kind);
            if (g.Shrub <= 0 || random.NextSingle() >= plot * plot * g.Shrub * (0.5f + density * 0.5f)) continue;
            if (raster.At(px + 0.8f, pz) == GreenKind.Blocked || raster.At(px - 0.8f, pz) == GreenKind.Blocked
                || raster.At(px, pz + 0.8f) == GreenKind.Blocked || raster.At(px, pz - 0.8f) == GreenKind.Blocked) continue;
            var s = 0.6f + random.NextSingle() * 0.9f;
            into.Add(new Plant(GreenType.Shrub, x0 + px, raster.HeightAt(px, pz), z0 + pz, random.NextSingle() * MathF.Tau,
                s * (1 + random.NextSingle() * 0.4f), s * (0.6f + random.NextSingle() * 0.5f), Tint(kind, g, random)));
        }
    }

    // how much of the ground round a point grows grass too: four looks at one and a half to three metres, turned per
    // tuft; past the patch nothing is known and it counts as grass
    private static float Open(Raster raster, float x, float z, float turn)
    {
        var (cos, sin) = (MathF.Cos(turn), MathF.Sin(turn));
        var found = 0;
        for (var i = 0; i < 4; i++)
        {
            var reach = i % 2 == 0 ? 1.5f : 3f;
            var (dx, dz) = i switch { 0 => (cos, sin), 1 => (-sin, cos), 2 => (-cos, -sin), _ => (sin, -cos) };
            var kind = raster.At(x + dx * reach, z + dz * reach);
            if (kind == GreenKind.None || GreenKinds.Grows(kind).Tuft > 0) found++;
        }
        return found / 4f;
    }

    private static float PerMetre(Growth g, float density) => g.Tuft * (1 + g.Wild * 0.8f) * (1 - g.Mow * 0.3f) * density * 1.8f;

    // grass takes the colour its ground is painted in, so a tuft is a part of the meadow and not a mark on it
    private static int Blades(GreenKind kind, Growth g, float lush, Random random)
    {
        var colour = kind switch
        {
            GreenKind.Pasture => GreenKinds.PastureColour, GreenKind.Meadow => GreenKinds.MeadowColour, GreenKind.Orchard => GreenKinds.OrchardColour,
            GreenKind.Verge => GreenKinds.VergeColour, GreenKind.Bank => GreenKinds.BankColour, GreenKind.Park => GreenKinds.ParkColour,
            GreenKind.Forest => GreenKinds.ForestColour, GreenKind.DogPark => GreenKinds.DogParkColour, GreenKind.Garden => GreenKinds.GardenColour,
            GreenKind.Cemetery => GreenKinds.CemeteryColour, _ => GreenKinds.LawnColour,
        };
        var light = 0.93f + random.NextSingle() * 0.16f;
        var roll = random.NextSingle();
        // some straw between it, and a deeper green where it stands long
        var (to, part) = roll < g.Dry * 0.2f ? (0xb0ac5c, 0.3f + random.NextSingle() * 0.3f) : (0x4f8230, lush * 0.8f);
        return Mix(colour, to, part, light);
    }

    private static int Tint(GreenKind kind, Growth g, Random random)
    {
        var colour = kind switch { GreenKind.Forest => 0x486a32, GreenKind.Meadow or GreenKind.Pasture => 0x759444, GreenKind.Cemetery => 0x5a8039, _ => 0x668a3a };
        var light = 0.9f + random.NextSingle() * 0.35f;
        var roll = random.NextSingle();
        var (to, part) = roll < g.Dry * 0.25f ? (0x9c9153, 0.4f + random.NextSingle() * 0.4f) : roll < 0.3f ? (0x3b5a2c, 0.4f) : (colour, 0);
        return Mix(colour, to, part, light);
    }

    private static int Mix(int from, int to, float part, float light)
    {
        int Channel(int shift) => (int)Math.Clamp((((from >> shift) & 255) * (1 - part) + ((to >> shift) & 255) * part) * light, 0, 255);
        return Channel(16) << 16 | Channel(8) << 8 | Channel(0);
    }

    private static float Noise(float x, float y)
    {
        float ix = MathF.Floor(x), iy = MathF.Floor(y), fx = x - ix, fy = y - iy;
        fx = fx * fx * (3 - 2 * fx);
        fy = fy * fy * (3 - 2 * fy);
        static float Hash(float a, float b)
        {
            var s = MathF.Sin(a * 127.1f + b * 311.7f) * 43758.5453f;
            return s - MathF.Floor(s);
        }
        return float.Lerp(float.Lerp(Hash(ix, iy), Hash(ix + 1, iy), fx), float.Lerp(Hash(ix, iy + 1), Hash(ix + 1, iy + 1), fx), fy);
    }
}
