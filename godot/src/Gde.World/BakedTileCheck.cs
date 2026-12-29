using System.Numerics;

namespace Gde.World;

/// <summary>
/// Checks a tile read from disk before it goes to the engine: the engine takes the arrays as they are, and a bad one
/// there can end the process without saying which tile it was.
/// </summary>
public static class BakedTileCheck
{
    /// <summary>Takes out what may not be drawn and says what and why, one line each; a good cell gives nothing.</summary>
    public static List<string> Clean(BakedCell cell)
    {
        var problems = new List<string>();
        cell.Meshes.RemoveAll(m =>
        {
            if (Problem(m) is not { } problem) return false;
            problems.Add($"cell {cell.X},{cell.Y} mesh {m.Kind}: {problem}");
            return true;
        });
        foreach (var (kind, items) in cell.Instances)
            if (items.RemoveAll(i => !float.IsFinite(i.X + i.Y + i.Z + i.Scale + i.Yaw)) is var n && n > 0)
                problems.Add($"cell {cell.X},{cell.Y} instances {kind}: {n} not finite");
        if (cell.Signs.RemoveAll(s => !float.IsFinite(s.X + s.Y + s.Z + s.Yaw + s.Height + s.MaxWidth)) is var signs && signs > 0)
            problems.Add($"cell {cell.X},{cell.Y} signs: {signs} not finite");
        return problems;
    }

    private static string? Problem(BakedMesh m)
    {
        var n = m.Positions.Count;
        if (!m.PositionsOnly)
        {
            if (m.Normals.Count != n || m.Colors.Count != n || m.Uvs.Count != n)
                return $"{n} positions, {m.Normals.Count} normals, {m.Colors.Count} colours, {m.Uvs.Count} uvs";
            if (m.Trims.Count != 0 && m.Trims.Count != n) return $"{n} positions, {m.Trims.Count} trims";
        }
        if (m.Indices.Count % 3 != 0) return $"{m.Indices.Count} indices, not whole triangles";
        foreach (var i in m.Indices)
            if ((uint)i >= (uint)n) return $"index {i} outside {n} vertices";
        foreach (var p in m.Positions)
            if (!float.IsFinite(p.X + p.Y + p.Z)) return "position not finite";
        foreach (var v in m.Normals)
            if (!float.IsFinite(v.X + v.Y + v.Z)) return "normal not finite";
        foreach (var u in m.Uvs)
            if (!float.IsFinite(u.X + u.Y)) return "uv not finite";
        return null;
    }
}
