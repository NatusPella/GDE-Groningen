using System.Numerics;
using Gde.World;

namespace Gde.Baker;

/// <summary>What the rules add along roads and on green: lamps where none are mapped, road paint, verges and grass.</summary>
internal sealed partial class TileBaker
{
    // per tile, so that a meadow tile does not dominate the file and the frame
    private const int MostTufts = 9000;
    private readonly List<Vector2> _lamps = [];
    private int _tufts;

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

    // lamps by road class (game/js/streetfurniture.js LAMP_RULES), only where the map has none nearby
    private void Lamps()
    {
        var taken = new Dictionary<(int, int), List<Vector2>>();
        void Take(Vector2 p)
        {
            var key = ((int)MathF.Floor(p.X / 40), (int)MathF.Floor(p.Y / 40));
            if (!taken.TryGetValue(key, out var list)) taken[key] = list = [];
            list.Add(p);
        }
        bool Lit(Vector2 p, float within)
        {
            int x = (int)MathF.Floor(p.X / 40), y = (int)MathF.Floor(p.Y / 40);
            for (var dx = -1; dx <= 1; dx++)
            for (var dy = -1; dy <= 1; dy++)
                if (taken.TryGetValue((x + dx, y + dy), out var list))
                    foreach (var other in list)
                        if (Vector2.DistanceSquared(other, p) < within * within) return true;
            return false;
        }
        foreach (var lamp in _lamps) Take(lamp);

        foreach (var road in _roads)
        {
            if (!road.Draw || road.Tunnel || !road.BuiltUp && !Motorway(road)) continue;
            (InstanceKind Kind, float Spacing)? rule = road.Type switch
            {
                "motorway" => (InstanceKind.Mast, 50),
                "trunk" or "motorway_link" or "trunk_link" => (InstanceKind.Lamp, 40),
                "primary" => (InstanceKind.Lamp, 34),
                "secondary" => (InstanceKind.Lamp, 32),
                "tertiary" or "unclassified" => (InstanceKind.Lamp, 30),
                "residential" => (InstanceKind.Lantern, 28),
                "living_street" or "pedestrian" => (InstanceKind.Lantern, 24),
                _ => null,
            };
            if (rule is not var (kind, spacing)) continue;
            var side = Style.Unit(originX + road.Points[0].X, originY + road.Points[0].Y, 5) < 0.5f ? 1 : -1;
            Walk(road, spacing, spacing * 0.4f, (p, direction, z, segment) =>
            {
                if (road.Structure[segment] is Profile.Cutting or Profile.Tunnel) return;
                var normal = new Vector2(-direction.Y, direction.X) * side;
                var post = p + normal * (road.Half + 0.55f);
                if (Lit(post, spacing * 0.75f) || _water.Contains(post) || NearestRoad(post, -0.05f, (r, _) => Cars(r)) is not null) return;
                Take(post);
                Instance(kind, post, road.Structure[segment] is Profile.Deck or Profile.Embankment ? z : Terrain(post), 1,
                    MathF.Atan2(-normal.X, -normal.Y));
            });
        }
    }

    // edge lines outside the built-up area and lane lines on roads with more than one lane in a direction;
    // the centre line is drawn by the shader
    private void Markings()
    {
        foreach (var road in _roads)
        {
            if (!road.Draw || road.Tunnel || !Carriageway(road) || road.Half < 2.6f
                || road.Paving is "paving_stones" or "sett" or "cobblestone") continue;
            var sides = Sides(road.Points);
            var edges = !road.BuiltUp || Motorway(road);
            var lanes = road.OneWay ? Math.Clamp(road.Lanes, 1, 4) : 1;
            if (!edges && lanes < 2) continue;
            var lift = (road.Category == "major" ? 0.07f : 0.06f) + 0.012f;
            for (var i = 0; i < road.Points.Length - 1; i++)
            {
                Vector2 a = road.Points[i], b = road.Points[i + 1];
                var length = Vector2.Distance(a, b);
                if (length < 0.5f) continue;
                if (edges)
                {
                    var solid = Motorway(road) || road.Type == "primary";
                    foreach (var across in (ReadOnlySpan<float>)[road.Half - 0.3f, 0.3f - road.Half])
                        Stripe(road, i, sides, across, lift, solid ? length : 3, solid ? 0 : 3);
                }
                for (var lane = 1; lane < lanes; lane++)
                    Stripe(road, i, sides, -road.Half + lane * 2 * road.Half / lanes, lift, 3, 9);
            }
        }
    }

    private void Stripe(Road road, int i, Vector2[] sides, float across, float lift, float dash, float gap)
    {
        const float half = 0.07f, piece = 12;
        Vector2 a = road.Points[i] + sides[i] * across, b = road.Points[i + 1] + sides[i + 1] * across;
        var length = Vector2.Distance(a, b);
        if (length < 0.5f) return;
        var side = new Vector2(-(b - a).Y, (b - a).X) / length * half;
        var step = gap > 0 ? dash + gap : piece;
        for (var s = 0f; s < length; s += step)
        {
            var end = Math.Min(length, s + (gap > 0 ? dash : piece));
            Vector2 p = Vector2.Lerp(a, b, s / length), q = Vector2.Lerp(a, b, end / length);
            // no paint across a road that joins here
            if (NearestRoad((p + q) / 2, -0.6f, (r, _) => r != road && Cars(r) && MathF.Abs(r.Z[0] - road.Z[i]) < 2) is not null) continue;
            float yp = road.Z[i] + (road.Z[i + 1] - road.Z[i]) * s / length + lift, yq = road.Z[i] + (road.Z[i + 1] - road.Z[i]) * end / length + lift;
            Geometry.Quad(Mesh(Cell((p + q) / 2), MeshKind.Detail),
                Geometry.At(p - side, yp), Geometry.At(q - side, yq), Geometry.At(q + side, yq), Geometry.At(p + side, yp), Vector3.UnitY, Paint);
        }
    }

    // a stop line or a row of give-way teeth across the half of the road the sign stands on
    private void StopMark(Near near, Vector2 sign, bool giveWay)
    {
        if (!Carriageway(near.Road) || near.Road.Tunnel) return;
        var side = new Vector2(-near.Direction.Y, near.Direction.X);
        var offset = Vector2.Dot(sign - near.Closest, side);
        var (from, to) = near.Road.OneWay || MathF.Abs(offset) < 0.3f ? (-near.Road.Half + 0.2f, near.Road.Half - 0.2f)
            : offset > 0 ? (0.1f, near.Road.Half - 0.2f) : (0.2f - near.Road.Half, -0.1f);
        var mesh = Mesh(Cell(near.Closest), MeshKind.Detail);
        var h = near.Height + 0.088f;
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
                Ribbon(Mesh(Cell((a + b) / 2), MeshKind.Ground), a, b, sides[i], sides[i + 1], road.Z[i] + 0.002f, road.Z[i + 1] + 0.002f, road.Half + width, grass);
            }
            Walk(road, 7, 2, (p, direction, _, segment) =>
            {
                if (road.Structure[segment] != 0) return;
                var normal = new Vector2(-direction.Y, direction.X);
                foreach (var side in (ReadOnlySpan<float>)[-1, 1])
                {
                    var random = Style.Unit(originX + p.X, originY + p.Y, side > 0 ? 7 : 8);
                    Tuft(p + normal * side * (road.Half + 0.3f + random * width) + direction * (random * 5), random > 0.9f, random);
                }
            });
        }
    }

    private void Tuft(Vector2 p, bool flowers, float random)
    {
        if (_tufts >= MostTufts || !Inside(p) || _water.Contains(p) || NearestRoad(p, 0.2f) is not null) return;
        _tufts++;
        Instance(flowers ? InstanceKind.Flowers : InstanceKind.GrassTuft, p, Terrain(p), 0.7f + random * 0.6f, random * MathF.Tau);
    }

    // game/js/bermgroei.js: rough grass up to the knee along the ditches, mown near houses and clear of every road
    private void DitchGrowth(Table? buildings)
    {
        const float step = 2.2f;
        const int most = 6000;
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
                    Instance(InstanceKind.GrassTuft, p, Terrain(p), 1.6f + h * 1.6f, Style.Unit(originX + on.X, originY + on.Y, 12) * MathF.Tau);
                }
            }
    }

    // tufts and flowers where the walker sees them: all over parks and gardens, along the paths of other green
    private void Grass(Table t)
    {
        for (var row = 0; row < t.Rows && _tufts < MostTufts; row++)
        {
            var (spacing, flowers, edgeOnly) = t.Text("kind", row) switch
            {
                "park" => (7f, 0.08f, false),
                "meadow" => (6f, 0.3f, true),
                "garden" or "cemetery" => (8f, 0.12f, false),
                "forest" => (7f, 0f, true),
                "pitch" or "playground" or "dog_park" or "outdoor_seating" => (0f, 0f, false),
                _ => (7f, 0.08f, true),
            };
            if (spacing <= 0) continue;
            var ring = Ring(t.Points("pts", row));
            if (ring.Count < 3) continue;
            foreach (var (a, b, c) in Polygons.Triangulate(ring))
            {
                Vector2 min = Vector2.Max(Vector2.Min(a, Vector2.Min(b, c)), Vector2.Zero), max = Vector2.Min(Vector2.Max(a, Vector2.Max(b, c)), new(1000));
                for (var x = MathF.Ceiling(min.X / spacing) * spacing; x < max.X && _tufts < MostTufts; x += spacing)
                for (var y = MathF.Ceiling(min.Y / spacing) * spacing; y < max.Y; y += spacing)
                {
                    var random = Style.Unit(originX + x, originY + y, 9);
                    var p = new Vector2(x + (random - 0.5f) * spacing, y + (Style.Unit(originX + x, originY + y, 10) - 0.5f) * spacing);
                    float one = Polygons.Cross(b - a, p - a), two = Polygons.Cross(c - b, p - b), three = Polygons.Cross(a - c, p - c);
                    if (!(one >= 0 && two >= 0 && three >= 0 || one <= 0 && two <= 0 && three <= 0)) continue;
                    if (edgeOnly && NearestRoad(p, 10) is null) continue;
                    Tuft(p, random < flowers, random);
                }
            }
        }
    }
}
