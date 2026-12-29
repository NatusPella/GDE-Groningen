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
            if (t.Points("p", row) is not [var p, ..] || !Inside(p) || EeldeRunway.Clear(p.X, p.Y)) continue;
            var at = Local(p);
            // no trunk through a roof, and no tree on the edge of a sunken road
            if (InBuilding(at)) { TreesInBuildings++; continue; }
            if (OverCutting(at)) { TreesOverCuttings++; continue; }
            // species index of game/js/greenery.js; height in decimetres
            // the square of Bourtange is shaded by limes only, no white birch trunks between them
            var species = TreeSpecies.All[Monuments.At(p.X, p.Y) is { Id: "bourtange" } ? TreeSpecies.Lime
                : TreeSpecies.Summer((int)t.Number("s", row, 0), Style.Unit(p.X, p.Y, 6))];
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

    private bool InBuilding(Vector2 p)
    {
        _footprintBounds ??= [.. _footprints.Select(Bounds)];
        for (var i = 0; i < _footprints.Count; i++)
        {
            var (min, max) = _footprintBounds[i];
            if (p.X >= min.X && p.X <= max.X && p.Y >= min.Y && p.Y <= max.Y && Contains(_footprints[i], p)) return true;
        }
        return false;
    }

    // a tree hanging over a sunken road, or close enough to lay the hard shadow of an unseen crown on it
    private bool OverCutting(Vector2 p)
    {
        bool At(Vector2 q) => NearestRoad(q, 1, (r, i) => Cars(r) && r.Structure[i] == Profile.Cutting) is not null;
        if (At(p)) return true;
        for (var k = 0; k < 8; k++)
        {
            var (sin, cos) = MathF.SinCos(k * MathF.PI / 4);
            foreach (var reach in (ReadOnlySpan<float>)[3.5f, 7])
                if (At(p + new Vector2(cos, sin) * reach)) return true;
        }
        return false;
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
            // no two shelters at one stop: the station model stands there
            if (k == "shelter" && StationData.ShelterNear(source[0].X, source[0].Y)) continue;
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
            if (wanted is InstanceKind.StopSign or InstanceKind.GiveWaySign && near is { } crossed)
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

    private const float PieceLength = 2.5f;

    // hedges, fences and guard rails are pieces of their own, so that they stand in the way and can be knocked over
    private void Line(string kind, Vector2[] points)
    {
        InstanceKind? piece = kind switch
        {
            "hedge" => InstanceKind.MappedHedge,
            "fence" => InstanceKind.MappedFence,
            "guard_rail" => InstanceKind.GuardRail,
            _ => null,
        };
        if (piece is not { } wanted) return;
        for (var i = 1; i < points.Length; i++) Pieces(wanted, points[i - 1], points[i]);
    }

    private void Pieces(InstanceKind kind, Vector2 a, Vector2 b)
    {
        var length = Vector2.Distance(a, b);
        if (length < 0.1f) return;
        var count = (int)MathF.Ceiling(length / PieceLength);
        var yaw = -MathF.Atan2(b.Y - a.Y, b.X - a.X);
        for (var i = 0; i < count; i++)
        {
            var at = Vector2.Lerp(a, b, (i + 0.5f) / count);
            // a line mapped across a road leaves the road open
            if (NearestRoad(at, 1) is { } road && road.Distance < -0.5f) continue;
            Instance(kind, at, Standing(at), length / count, yaw);
        }
    }
}
