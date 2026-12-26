using System.Numerics;

namespace Gde.World;

public enum MeshKind : byte { BuildingNear, BuildingFar, Ground, Water, Collision }

public enum InstanceKind : byte { Tree, Lamp }

public readonly record struct Instance(float X, float Y, float Z, float Scale, float Yaw);

public sealed class BakedMesh
{
    public required MeshKind Kind { get; init; }
    public List<Vector3> Positions { get; init; } = [];
    public List<Vector3> Normals { get; init; } = [];
    public List<uint> Colors { get; init; } = [];
    public List<Vector2> Uvs { get; init; } = [];
}

public sealed class BakedCell
{
    public int X { get; init; }
    public int Y { get; init; }
    public List<BakedMesh> Meshes { get; init; } = [];
    public Dictionary<InstanceKind, List<Instance>> Instances { get; init; } = [];
}

/// <summary>Baked tile: cells with ready-to-upload triangle lists, positions relative to the tile origin.</summary>
public static class BakedTileFile
{
    public const int CellSize = 250;
    private const int Magic = 0x314C5447; // "GTL1"

    public static void Write(string path, IReadOnlyCollection<BakedCell> cells)
    {
        using var w = new BinaryWriter(File.Create(path));
        w.Write(Magic);
        w.Write(cells.Count);
        foreach (var cell in cells)
        {
            w.Write(cell.X);
            w.Write(cell.Y);
            w.Write(cell.Meshes.Count);
            foreach (var m in cell.Meshes)
            {
                w.Write((byte)m.Kind);
                w.Write(m.Positions.Count);
                foreach (var p in m.Positions) Write(w, p);
                if (m.Kind == MeshKind.Collision) continue;
                foreach (var n in m.Normals) Write(w, n);
                foreach (var c in m.Colors) w.Write(c);
                foreach (var u in m.Uvs) { w.Write(u.X); w.Write(u.Y); }
            }
            w.Write(cell.Instances.Count);
            foreach (var (kind, list) in cell.Instances)
            {
                w.Write((byte)kind);
                w.Write(list.Count);
                foreach (var i in list) { w.Write(i.X); w.Write(i.Y); w.Write(i.Z); w.Write(i.Scale); w.Write(i.Yaw); }
            }
        }
    }

    public static List<BakedCell> Read(string path)
    {
        using var r = new BinaryReader(new MemoryStream(File.ReadAllBytes(path)));
        if (r.ReadInt32() != Magic) throw new InvalidDataException($"not a baked tile: {path}");
        var cells = new List<BakedCell>();
        for (var c = r.ReadInt32(); c > 0; c--)
        {
            var cell = new BakedCell { X = r.ReadInt32(), Y = r.ReadInt32() };
            for (var m = r.ReadInt32(); m > 0; m--)
            {
                var mesh = new BakedMesh { Kind = (MeshKind)r.ReadByte() };
                var n = r.ReadInt32();
                for (var i = 0; i < n; i++) mesh.Positions.Add(ReadVector(r));
                if (mesh.Kind != MeshKind.Collision)
                {
                    for (var i = 0; i < n; i++) mesh.Normals.Add(ReadVector(r));
                    for (var i = 0; i < n; i++) mesh.Colors.Add(r.ReadUInt32());
                    for (var i = 0; i < n; i++) mesh.Uvs.Add(new Vector2(r.ReadSingle(), r.ReadSingle()));
                }
                cell.Meshes.Add(mesh);
            }
            for (var k = r.ReadInt32(); k > 0; k--)
            {
                var kind = (InstanceKind)r.ReadByte();
                var n = r.ReadInt32();
                var list = new List<Instance>(n);
                for (var i = 0; i < n; i++) list.Add(new Instance(r.ReadSingle(), r.ReadSingle(), r.ReadSingle(), r.ReadSingle(), r.ReadSingle()));
                cell.Instances[kind] = list;
            }
            cells.Add(cell);
        }
        return cells;
    }

    private static void Write(BinaryWriter w, Vector3 v) { w.Write(v.X); w.Write(v.Y); w.Write(v.Z); }
    private static Vector3 ReadVector(BinaryReader r) => new(r.ReadSingle(), r.ReadSingle(), r.ReadSingle());
}

public sealed record BakedTileEntry(string Key, int I, int J);

public sealed record BakedManifest(List<BakedTileEntry> Tiles, List<double[]> Route);
