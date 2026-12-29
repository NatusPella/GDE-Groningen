using System.Numerics;
using Gde.World;

namespace Gde.Baker;

/// <summary>
/// Culvert heads where a road crosses a narrow ditch (#1353): on either side of the road a concrete headwall with the dark
/// mouth of the pipe, just above the water. From the roads and ditches of the tile, so the same for every player.
/// </summary>
internal sealed partial class TileBaker
{
    private const float CulvertEnd = 6, CulvertNarrowest = 0.6f, CulvertReach = 8;
    private static readonly uint PipeMouth = Style.Rgb(0x17181a);

    // the map ends a ditch short of the road it passes under: a short side of its outline that looks at a road
    private void Culverts()
    {
        var made = new List<Vector2>();
        foreach (var ring in _ditches)
            for (var i = 0; i < ring.Count; i++)
            {
                Vector2 a = ring[i], b = ring[(i + 1) % ring.Count];
                var width = Vector2.Distance(a, b);
                if (width < CulvertNarrowest || width > CulvertEnd) continue;
                var along = (b - a) / width;
                // the ring runs counter clockwise, so this points away from the water
                var outward = new Vector2(along.Y, -along.X);
                var middle = (a + b) / 2;
                // an end, not a step in a bank: water lies behind it and none in front
                if (!Inside(middle) || _water.Contains(middle + outward * 0.6f) || !_water.Contains(middle - outward * 1.5f)) continue;
                if (made.Exists(m => Vector2.DistanceSquared(m, middle) < 9)) continue;
                var road = false;
                for (var reach = 1f; !road && reach <= CulvertReach; reach += 1)
                    road = NearestRoad(middle + outward * reach, 0, (r, k) => !r.Bridge && !r.Tunnel && (r.Above.Length <= k || MathF.Abs(r.Above[k]) < 0.2f)) is not null;
                if (!road || NearestRoad(middle, -0.1f) is not null) continue;
                made.Add(middle);
                CulvertHead(middle, along, -outward, width);
            }
    }

    private void CulvertHead(Vector2 at, Vector2 along, Vector2 outward, float width)
    {
        var ground = Terrain(at);
        var level = WaterLevelAt(at, ground - 0.6f);
        var mesh = Mesh(Cell(at), MeshKind.Detail);
        Geometry.Box(mesh, at - outward * 0.12f, level - 0.4f, ground + 0.14f, width / 2 + 0.35f, 0.12f, MathF.Atan2(along.Y, along.X), Concrete);
        var radius = MathF.Min(0.4f, width / 3);
        var middle = level + radius * 0.55f;
        var face = at + outward * 0.02f;
        var normal = new Vector3(outward.X, 0, outward.Y);
        Vector3 Rim(int k, float r) => Geometry.At(face + along * MathF.Cos(k * MathF.Tau / 10) * r, middle + MathF.Sin(k * MathF.Tau / 10) * r);
        for (var k = 0; k < 10; k++)
        {
            Geometry.Triangle(mesh, Geometry.At(face, middle), Rim(k, radius), Rim(k + 1, radius), normal, PipeMouth);
            Geometry.Quad(mesh, Rim(k, radius), Rim(k + 1, radius), Rim(k + 1, radius * 1.22f), Rim(k, radius * 1.22f), normal, Kerb);
        }
    }
}
