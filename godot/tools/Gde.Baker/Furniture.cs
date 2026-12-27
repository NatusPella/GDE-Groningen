using System.Numerics;
using Gde.World;

namespace Gde.Baker;

internal sealed partial class TileBaker
{
    private const float ClumpSize = 25;
    private readonly List<Instance> _farTrees = [];

    private void Trees(Table t)
    {
        var clumps = new SortedDictionary<(int, int), (Vector2 Sum, float Height, int Count)>();
        for (var row = 0; row < t.Rows; row++)
        {
            if (t.Points("p", row) is not [var p, ..] || !Inside(p)) continue;
            var at = Local(p);
            // species index of game/js/greenery.js; height in decimetres
            var species = TreeSpecies.All[TreeSpecies.Summer((int)t.Number("s", row, 0), Style.Unit(p.X, p.Y, 6))];
            var kind = species.Kind;
            var height = (float)t.Number("h", row, 0);
            if (height <= 0) height = species.ReferenceHeight * 10;
            Instance(kind, at, Terrain(at), height / 100, Style.Unit(p.X, p.Y, 1) * MathF.Tau);
            Trees_++;
            var key = ((int)MathF.Floor(at.X / ClumpSize), (int)MathF.Floor(at.Y / ClumpSize));
            var clump = clumps.GetValueOrDefault(key);
            clumps[key] = (clump.Sum + at, clump.Height + height, clump.Count + 1);
        }
        foreach (var (sum, height, count) in clumps.Values)
        {
            var at = sum / count;
            // a clump of several trees is drawn as one, a bit larger than its average tree
            var scale = height / count / 100 * Math.Clamp(0.7f + 0.15f * count, 0.8f, 1.5f);
            var yaw = Style.Unit(originX + at.X, originY + at.Y, 1) * MathF.Tau;
            var ground = Terrain(at);
            Instance(InstanceKind.FarTree, at, ground, scale, yaw);
            _farTrees.Add(new Instance(at.X, ground, at.Y, scale, yaw));
        }
    }

    private void Furniture(Table t)
    {
        for (var row = 0; row < t.Rows; row++)
        {
            var source = t.Points("pts", row);
            var k = t.Text("k", row);
            if (source.Length == 0 || !Inside(source[0])) continue;
            var variant = t.Text("v", row);
            if (source.Length > 1)
            {
                Line(k, Array.ConvertAll(source, Local));
                if (k is "hedge" or "fence" or "guard_rail") continue;
            }
            if (Monuments.At(source[0].X, source[0].Y)?.Drops(k) == true) continue;
            var at = Local(source[0]);
            var near = NearestRoad(at, 10);
            // things along a road face it
            var yaw = near is { } n && Vector2.DistanceSquared(n.Closest, at) > 0.04f
                ? MathF.Atan2(n.Closest.X - at.X, n.Closest.Y - at.Y)
                : Style.Unit(source[0].X, source[0].Y, 2) * MathF.Tau;
            if (k == "crossing")
            {
                if (variant is "zebra" or "marked") Zebra(at);
                continue;
            }
            var kind = k switch
            {
                "lamp" => near?.Road.Type switch
                {
                    "motorway" or "trunk" => InstanceKind.Mast,
                    "primary" or "secondary" or "tertiary" or "motorway_link" or "trunk_link" => InstanceKind.Lamp,
                    "cycleway" or "footway" or "path" => InstanceKind.PathLamp,
                    _ => InstanceKind.Lantern,
                },
                "bench" => InstanceKind.Bench,
                "bin" => variant is "papier" or "glas" or "textiel" or "restafval" ? InstanceKind.Container : InstanceKind.Bin,
                "speeltoestel" => InstanceKind.Playground,
                "bollard" => InstanceKind.Bollard,
                "bikerack" => InstanceKind.BikeRack,
                "shelter" => InstanceKind.Shelter,
                "postbox" => InstanceKind.PostBox,
                "laadpaal" => InstanceKind.ChargePost,
                "giveway" => InstanceKind.GiveWaySign,
                "signals" => InstanceKind.TrafficLight,
                "gate" => InstanceKind.Gate,
                "stop" => InstanceKind.StopSign,
                "speedcam" => InstanceKind.SpeedCamera,
                _ => (InstanceKind?)null,
            };
            if (kind is not { } wanted) continue;
            if (wanted is InstanceKind.TrafficLight or InstanceKind.StopSign or InstanceKind.GiveWaySign && near is { } crossed)
                StopMark(crossed, at, wanted == InstanceKind.GiveWaySign);
            if (wanted is InstanceKind.Lamp or InstanceKind.Lantern or InstanceKind.PathLamp or InstanceKind.Mast) _lamps.Add(at);
            // mapped on the middle of the road, standing at its edge
            if (wanted is InstanceKind.TrafficLight or InstanceKind.GiveWaySign or InstanceKind.StopSign && near is { } mapped && mapped.Distance < -0.3f)
                at = mapped.Closest + new Vector2(-mapped.Direction.Y, mapped.Direction.X) * (mapped.Road.Half + 0.5f);
            // the give way and stop boards stand where the road sign rules put them (scenery_export.mjs), as in the JavaScript game
            if (wanted is InstanceKind.GiveWaySign or InstanceKind.StopSign && scenery.Types.Count > 0) continue;
            // the game puts a light right of every stop line, facing the traffic that obeys it (SignalLamps), as
            // game/js/trafficlights.js does: a mapped node says nothing about which way the lamps look
            if (wanted == InstanceKind.TrafficLight) continue;
            Instance(wanted, at, Standing(at), 1, yaw);
        }
    }

    private void Line(string kind, Vector2[] points)
    {
        for (var i = 1; i < points.Length; i++)
        {
            Vector2 a = points[i - 1], b = points[i];
            var length = Vector2.Distance(a, b);
            if (length < 0.1f) continue;
            var mesh = Mesh(Cell((a + b) / 2), MeshKind.Detail);
            var yaw = MathF.Atan2((b - a).Y, (b - a).X);
            float ga = Standing(a), gb = Standing(b);
            var side = new Vector2(-(b - a).Y, (b - a).X) / length;
            if (kind == "hedge")
            {
                var green = Style.Rgb(0x3f6a32, Surface.Grass);
                Vector2 o = side * 0.3f;
                Geometry.Wall(mesh, a + o, b + o, ga, gb, ga + 1.1f, gb + 1.1f, side, green);
                Geometry.Wall(mesh, a - o, b - o, ga, gb, ga + 1.1f, gb + 1.1f, -side, green);
                Geometry.Quad(mesh, Geometry.At(a - o, ga + 1.1f), Geometry.At(b - o, gb + 1.1f), Geometry.At(b + o, gb + 1.1f), Geometry.At(a + o, ga + 1.1f), Vector3.UnitY, green);
            }
            else if (kind is "fence" or "guard_rail")
            {
                var guard = kind == "guard_rail";
                var color = guard ? Steel : Style.Rgb(0x4a4d50);
                float low = guard ? 0.45f : 0.9f, high = guard ? 0.75f : 1;
                Geometry.Wall(mesh, a, b, ga + low, gb + low, ga + high, gb + high, side, color);
                Geometry.Wall(mesh, a, b, ga + low, gb + low, ga + high, gb + high, -side, color);
                for (var s = 0f; s < length; s += 2.5f)
                    Geometry.Box(mesh, Vector2.Lerp(a, b, s / length), ga, ga + high, 0.05f, 0.05f, yaw, color);
            }
        }
    }
}
