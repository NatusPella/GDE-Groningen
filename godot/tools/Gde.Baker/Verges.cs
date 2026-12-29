using System.Numerics;
using Gde.World;

namespace Gde.Baker;

/// <summary>What the rules add along roads and on green: lamps where none are mapped, stop marks, verges and reed.
/// Grass, flowers and shrubs grow at run time (Gde.World.GreenScatter).</summary>
internal sealed partial class TileBaker
{
    private readonly List<Vector2> _lamps = [];

    private static bool Motorway(Road r) => r.Type is "motorway" or "trunk" or "motorway_link" or "trunk_link";
    private static bool Carriageway(Road r) => r.Category is "major" or "normal";
    private static bool Cars(Road r) => r.Category is "major" or "normal" or "minor";

    /// <summary>Calls back every <paramref name="spacing"/> metres along a road, with the segment and the height there.</summary>
    private static void Walk(Road road, float spacing, float start, Action<Vector2, Vector2, float, int> at)
    {
        var next = start;
        var along = 0f;
        for (var i = 0; i < road.Points.Length - 1; i++)
        {
            Vector2 a = road.Points[i], d = road.Points[i + 1] - a;
            var length = d.Length();
            if (length < 0.05f) continue;
            for (; next <= along + length; next += spacing)
            {
                var s = (next - along) / length;
                at(a + d * s, d / length, road.Z[i] + (road.Z[i + 1] - road.Z[i]) * s, i);
            }
            along += length;
        }
    }

    // lamps by road class (game/js/nightlights3d.js lampsForRoad with streetfurniture.js LAMP_RULES): along every
    // carriageway, foot and cycle path, where the map has none nearby; main roads take turns left and right
    private void Lamps()
    {
        const float gap = 13;
        var taken = new Dictionary<(int, int), List<Vector2>>();
        void Take(Vector2 p)
        {
            var key = ((int)MathF.Floor(p.X / 16), (int)MathF.Floor(p.Y / 16));
            if (!taken.TryGetValue(key, out var list)) taken[key] = list = [];
            list.Add(p);
        }
        bool Lit(Vector2 p)
        {
            int x = (int)MathF.Floor(p.X / 16), y = (int)MathF.Floor(p.Y / 16);
            for (var dx = -1; dx <= 1; dx++)
            for (var dy = -1; dy <= 1; dy++)
                if (taken.TryGetValue((x + dx, y + dy), out var list))
                    foreach (var other in list)
                        if (Vector2.DistanceSquared(other, p) < gap * gap) return true;
            return false;
        }
        foreach (var lamp in _lamps) Take(lamp);

        // the carriageways claim their spots before the paths fill the gaps
        foreach (var road in _roads.OrderBy(r => r.Category is "foot" or "cycle" ? 1 : 0))
        {
            if (!road.Draw || road.Tunnel || road.Category is not ("major" or "normal" or "minor" or "foot" or "cycle")) continue;
            var rule = LampRules.For(road.Type, road.Category);
            var h = Style.Unit(originX + road.Points[0].X, originY + road.Points[0].Y, 5);
            var fixedSide = h < 0.5f ? 1 : -1;
            var index = 0;
            Walk(road, rule.Spacing, 4 + h * rule.Spacing * 0.6f, (p, direction, z, segment) =>
            {
                var side = road.Category == "major" ? index % 2 == 1 ? 1 : -1 : fixedSide;
                index++;
                if (road.Structure[segment] is Profile.Cutting or Profile.Tunnel) return;
                var normal = new Vector2(-direction.Y, direction.X) * side;
                var post = p + normal * (road.Half + 0.55f);
                if (Monuments.At(originX + post.X, originY + post.Y)?.Drops("lamp") == true) return;
                // where the registry has the real posts, the rule adds none
                if (Motorway(road) && RealLampNear(post, 45)) return;
                if (Lit(post) || _water.Contains(post) || NearestRoad(post, -0.05f, (r, _) => Cars(r)) is not null) return;
                Take(post);
                Instance(rule.Kind, post, road.Structure[segment] is Profile.Deck or Profile.Embankment ? z : Terrain(post), 1,
                    MathF.Atan2(-normal.X, -normal.Y));
            });
        }
    }

    // a stop line or a row of give-way teeth across the half of the road the sign stands on
    private void StopMark(Near near, Vector2 sign, bool giveWay)
    {
        if (!Carriageway(near.Road) || near.Road.Tunnel) return;
        // the junction model has its own teeth and stop lines there
        if (_junctionPaint.Any(p => Vector2.DistanceSquared(p, near.Closest) < 225)) return;
        var side = new Vector2(-near.Direction.Y, near.Direction.X);
        var offset = Vector2.Dot(sign - near.Closest, side);
        var (from, to) = near.Road.OneWay || MathF.Abs(offset) < 0.3f ? (-near.Road.Half + 0.2f, near.Road.Half - 0.2f)
            : offset > 0 ? (0.1f, near.Road.Half - 0.2f) : (0.2f - near.Road.Half, -0.1f);
        var mesh = Mesh(Cell(near.Closest), MeshKind.Detail);
        var h = near.Height + Layer(near.Road) + 0.014f;
        if (!giveWay)
        {
            Vector2 x = near.Direction * 0.2f, p = near.Closest + side * from, q = near.Closest + side * to;
            Geometry.Quad(mesh, Geometry.At(p - x, h), Geometry.At(p + x, h), Geometry.At(q + x, h), Geometry.At(q - x, h), Vector3.UnitY, Paint);
            return;
        }
        for (var s = from; s + 0.5f <= to; s += 0.75f)
        {
            Vector2 p = near.Closest + side * s, q = near.Closest + side * (s + 0.5f), tip = near.Closest + side * (s + 0.25f) + near.Direction * 0.6f;
            if (Polygons.Cross(q - p, tip - p) < 0) (p, q) = (q, p);
            Geometry.Triangle(mesh, Geometry.At(p, h), Geometry.At(q, h), Geometry.At(tip, h), Vector3.UnitY, Paint);
        }
    }

    // outside the built-up area a road has a grass verge with tufts
    private void Verges()
    {
        var grass = Style.WithSurface(Verge, Surface.Grass);
        foreach (var road in _roads)
        {
            if (!road.Draw || road.Tunnel || road.Bridge || road.BuiltUp || !Cars(road)) continue;
            var sides = Sides(road.Points);
            var width = road.Category == "minor" ? 1.1f : 2.2f;
            for (var i = 0; i < road.Points.Length - 1; i++)
            {
                if (road.Structure[i] != 0 || Vector2.DistanceSquared(road.Points[i], road.Points[i + 1]) < 0.01f) continue;
                Vector2 a = road.Points[i], b = road.Points[i + 1];
                // only beside the asphalt, and never over the lanes of another road
                Beside(road, Mesh(Cell((a + b) / 2), MeshKind.Ground), a, b, sides[i], sides[i + 1], road.Z[i] + 0.002f, road.Z[i + 1] + 0.002f, width, grass, 0, Vector2.Distance(a, b));
            }
        }
    }

    // game/js/bermgroei.js: rough grass up to the knee along the ditches, mown near houses and clear of every road
    private void DitchGrowth(Table? buildings)
    {
        const float step = 1.3f;
        // per tile, so that a tile full of ditches does not dominate the file
        const int most = 12000;
        var houses = new List<(Vector2 Min, Vector2 Max)>();
        if (buildings is not null && _ditches.Count > 0)
            for (var row = 0; row < buildings.Rows; row++)
            {
                var ring = Ring(buildings.Points("pts", row));
                if (ring.Count < 3) continue;
                Vector2 min = ring[0], max = ring[0];
                foreach (var p in ring) (min, max) = (Vector2.Min(min, p), Vector2.Max(max, p));
                houses.Add((min - new Vector2(18), max + new Vector2(18)));
            }
        var reeds = 0;
        foreach (var ring in _ditches)
            for (var i = 0; i < ring.Count && reeds < most; i++)
            {
                Vector2 a = ring[i], d = ring[(i + 1) % ring.Count] - a;
                var length = d.Length();
                if (length < 0.01f) continue;
                // the ring runs counter clockwise, so this points away from the water
                var out_ = new Vector2(d.Y, -d.X) / length;
                for (var s = step / 2; s < length && reeds < most; s += step)
                {
                    var on = a + d * (s / length);
                    var h = Style.Unit(originX + on.X, originY + on.Y, 11);
                    var p = on + out_ * (0.35f + h * 0.5f);
                    if (!Inside(p) || _water.Contains(p) || NearestRoad(p, 1.4f) is not null) continue;
                    if (houses.Exists(b => p.X > b.Min.X && p.X < b.Max.X && p.Y > b.Min.Y && p.Y < b.Max.Y)) continue;
                    reeds++;
                    Instance(InstanceKind.Reed, p, Terrain(p), 0.65f + h * 0.75f, Style.Unit(originX + on.X, originY + on.Y, 12) * MathF.Tau);
                }
            }
    }
}
