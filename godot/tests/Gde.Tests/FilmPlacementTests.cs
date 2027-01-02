using System.Text.Json;
using Gde.Core;
using Gde.Cutscenes;
using Gde.Terrain;
using Gde.Transit;
using Gde.Vehicles;
using Gde.World;

namespace Gde.Tests;

/// <summary>
/// Every film with a place of its own, staged on the built world: nobody and no camera in a building, vehicles
/// clear of houses, water and each other, trains on the rails, and the ground under the staging level.
/// </summary>
public static class FilmPlacementTests
{
    private const double Step = 0.25, Eaves = 14;

    [Test]
    public static void FilmsAreStagedWhereTheyCanHappen()
    {
        var directory = Check.World();
        var rails = RailData.Load(directory);
        var world = TerrainWorld.Open(directory);
        var found = new List<string>();
        foreach (var def in CutsceneLibrary.Load(Path.Combine(RulesSource.Godot, "data-src", "cutscenes")).All)
        {
            if (def.Place is not { } place || def.Set is not null) continue;
            world.Preload(place.X, place.Y);
            var played = Coverage.ClearOf(def, new CutsceneSpot(place.X, place.Y, place.Facing), world.InBuilding, (x, y) => Drowned(world, x, y));
            found.AddRange(Faults(played, place, world, rails).Select(f => $"{def.Id}: {f}"));
            world.Trim([new WorldPos(place.X, place.Y)], 600);
        }
        Check.That(found.Count == 0, $"{found.Count} faults\n" + string.Join('\n', found));
    }

    [Test]
    public static void StoryVehiclesStandClear()
    {
        var world = TerrainWorld.Open(Check.World());
        var catalog = VehicleTests.Catalog();
        var found = new List<string>();
        var count = 0;
        void Walk(string stage, JsonElement e)
        {
            if (e.ValueKind == JsonValueKind.Array)
                foreach (var item in e.EnumerateArray()) Walk(stage, item);
            if (e.ValueKind != JsonValueKind.Object) return;
            if (e.TryGetProperty("model", out var model) && e.TryGetProperty("x", out var vx) && e.TryGetProperty("y", out var vy))
            {
                var spec = catalog[model.GetString()!];
                var heading = e.TryGetProperty("heading", out var h) ? h.GetDouble() : 0;
                var (uy, ux) = Math.SinCos(heading);
                double x = vx.GetDouble(), y = vy.GetDouble();
                var boat = spec.Family is VehicleFamily.Boat;
                var flies = spec.Family is VehicleFamily.Plane or VehicleFamily.Helicopter;
                world.Preload(x, y);
                count++;
                for (var a = -1; a <= 1; a++)
                for (var b = -1; b <= 1; b++)
                {
                    double px = x + ux * a * spec.Length / 2 - uy * b * spec.Width / 2, py = y + uy * a * spec.Length / 2 + ux * b * spec.Width / 2;
                    // an aircraft parks on a roof too (the hospital pad)
                    if (!flies && world.InBuilding(px, py)) { found.Add($"{stage}: {spec.Id} through a building at {x:0},{y:0}"); a = b = 2; }
                    else if (!boat && !flies && world.IsWater(px, py) && world.GroundHeight(px, py) <= world.WaterLevel(px, py) + 0.3) { found.Add($"{stage}: {spec.Id} in the water at {x:0},{y:0}"); a = b = 2; }
                    else if (boat && !world.IsWater(px, py)) { found.Add($"{stage}: {spec.Id} on land at {x:0},{y:0}"); a = b = 2; }
                }
            }
            foreach (var property in e.EnumerateObject()) Walk(stage, property.Value);
        }
        foreach (var file in (string[])["world.json", "world.side.json"])
        {
            using var data = JsonDocument.Parse(File.ReadAllText(Path.Combine(RulesSource.Godot, "data-src", "story", file)));
            foreach (var stage in data.RootElement.GetProperty("stages").EnumerateObject()) Walk(stage.Name, stage.Value);
        }
        Check.That(count > 10, $"only {count} vehicles found");
        Check.That(found.Count == 0, $"{found.Count} faults\n" + string.Join('\n', found));
    }

    // a quay, a deck or a hall over the water stands clear above it
    private static bool Drowned(TerrainWorld world, double x, double y) =>
        world.IsWater(x, y) && world.GroundHeight(x, y) <= world.WaterLevel(x, y) + 0.3;

    private static IEnumerable<string> Faults(CutsceneDef def, PlaceDef place, TerrainWorld world, RailData rails)
    {
        var film = new Choreography(def);
        var (sin, cos) = Math.SinCos(place.Facing);
        (double X, double Y) At(Gde.Cutscenes.Point p) => (place.X + p.F * cos - p.S * sin, place.Y + p.F * sin + p.S * cos);
        var floor = world.TerrainHeight(place.X, place.Y);
        var found = new Dictionary<string, double>();
        void Fault(string what, double t) => found.TryAdd(what, t);

        for (var t = 0.0; t < def.Duration; t += Step)
        {
            var camera = film.Camera(t);
            var eye = At(camera.At);
            if (camera.At.H < Eaves && world.InBuilding(eye.X, eye.Y)) Fault($"camera in a building at [{camera.At.F:0},{camera.At.S:0}]", t);

            var vehicles = new List<(string Id, (double X, double Y) At, double Ux, double Uy, double Long, double Wide, bool Moving)>();
            for (var i = 0; i < def.Props.Length; i++)
            {
                var pose = film.Prop(i, t);
                if (!pose.Visible || pose.At.H > 1.5) continue;
                var (x, y) = At(pose.At);
                var kind = def.Props[i].Kind;
                if (FilmVehicles.Size(kind) is not { } size)
                {
                    if (world.InBuilding(x, y)) Fault($"{def.Props[i].Id} in a building", t);
                    continue;
                }
                var (uy, ux) = Math.SinCos(place.Facing + pose.Facing);
                var moving = film.Prop(i, t + Step).At != pose.At;
                vehicles.Add((def.Props[i].Id, (x, y), ux, uy, size.Long, size.Wide, moving));
                // a film on a field or a square has no road near its anchor either
                if (kind is not ("stoptrein" or "botsauto" or "frituuraanhanger" or "snackwagen") && NearRoad(world, place.X, place.Y, 30)
                    && !NearRoad(world, x, y, 18) && !OnOwnForecourt(def, film, t, pose.At))
                    Fault($"{def.Props[i].Id} far from any road", t);
                for (var a = -1; a <= 1; a++)
                for (var b = -1; b <= 1; b++)
                {
                    double px = x + ux * a * size.Long / 2 - uy * b * size.Wide / 2, py = y + uy * a * size.Long / 2 + ux * b * size.Wide / 2;
                    if (world.InBuilding(px, py)) Fault($"{def.Props[i].Id} through a building", t);
                    else if (Drowned(world, px, py)) Fault($"{def.Props[i].Id} in the water", t);
                    // the car the player rides in follows the ground for kilometres: there is no one floor to hold it to
                    else if (!(def.Terrain && def.Interactive) && Math.Abs(world.TerrainHeight(px, py) - floor) > 0.7) Fault($"{def.Props[i].Id} floats or sinks", t);
                }
                if (kind != "stoptrein") continue;
                for (var a = -1; a <= 1; a++)
                {
                    var (off, turned) = Rail(rails, x + ux * a * size.Long / 2, y + uy * a * size.Long / 2, ux, uy);
                    if (off > 1.2) Fault($"{def.Props[i].Id} {off:0} m off the rails", t);
                    else if (turned > 8) Fault($"{def.Props[i].Id} across the rails", t);
                }
            }
            for (var i = 0; i < vehicles.Count; i++)
                for (var j = i + 1; j < vehicles.Count; j++)
                    if (Inside(vehicles[i], vehicles[j].At, 0.4) || Inside(vehicles[j], vehicles[i].At, 0.4))
                        Fault($"{vehicles[i].Id} and {vehicles[j].Id} in each other", t);

            for (var i = 0; i < def.Actors.Length; i++)
            {
                var actor = film.Actor(i, t);
                // whoever rides a thing (the seat in the plane, the taxi driver) is where the thing is
                if (!actor.Visible || def.Id.StartsWith("opening-", StringComparison.Ordinal) && def.Actors[i].On is not null) continue;
                var (x, y) = At(actor.At);
                var id = def.Actors[i].Id;
                if (world.InBuilding(x, y)) Fault($"{id} in a building", t);
                if (Drowned(world, x, y)) Fault($"{id} in the water", t);
                else if (actor.At.H < 0.3 && Math.Abs(world.TerrainHeight(x, y) - floor) > 0.7) Fault($"{id} floats or sinks", t);
                // not whoever gets in (and is gone a moment later) or walks along with a moving vehicle
                if (actor.Sit <= 0 && actor.At.H < 0.3 && film.Actor(i, t + 1.5).Visible)
                    foreach (var v in vehicles)
                        if (!v.Moving && Inside(v, (x, y), -0.15)) Fault($"{id} inside {v.Id}", t);
            }
        }
        return found.Select(f => $"{f.Key} (from {f.Value:0.0} s)");
    }

    // Eelde: the airfield has no road in the built world, so the film lays its own under its taxis and parked cars
    // (the prop "eeldeplein", PropShapes.Forecourt in the game). Only its road and its parking bays count, in the
    // metres of that shape: across is sideways from the middle of the road, along is down the road
    private static bool OnOwnForecourt(CutsceneDef def, Choreography film, double t, Gde.Cutscenes.Point at)
    {
        var i = Array.FindIndex(def.Props, p => p.Kind == "eeldeplein");
        if (i < 0) return false;
        var plein = film.Prop(i, t);
        if (!plein.Visible) return false;
        var (sin, cos) = Math.SinCos(plein.Facing);
        double f = at.F - plein.At.F, s = at.S - plein.At.S;
        double along = f * cos + s * sin, across = s * cos - f * sin;
        var road = Math.Abs(across) <= 2.2 && along is >= -500 and <= 900;
        var bays = across is >= -17 and <= -5 && along is >= 11 and <= 39;
        return road || bays;
    }

    private static bool NearRoad(TerrainWorld world, double x, double y, double reach) =>
        world.NearestRoad(x, y, out var road, out _) && Math.Abs(road.X - x) + Math.Abs(road.Y - y) < reach;

    private static bool Inside((string Id, (double X, double Y) At, double Ux, double Uy, double Long, double Wide, bool Moving) v, (double X, double Y) p, double slack)
    {
        double dx = p.X - v.At.X, dy = p.Y - v.At.Y;
        return Math.Abs(dx * v.Ux + dy * v.Uy) < v.Long / 2 + slack && Math.Abs(-dx * v.Uy + dy * v.Ux) < v.Wide / 2 + slack;
    }

    // distance to the nearest track and the angle between it and the heading, in degrees
    private static (double Off, double Turned) Rail(RailData rails, double x, double y, double ux, double uy)
    {
        var (best, turned) = (double.MaxValue, 0.0);
        foreach (var piece in rails.Pieces)
            for (var i = 1; i < piece.Points.Length; i++)
            {
                Gde.World.Point a = piece.Points[i - 1], b = piece.Points[i];
                if (Math.Min(a.X, b.X) > x + 80 || Math.Max(a.X, b.X) < x - 80 || Math.Min(a.Y, b.Y) > y + 80 || Math.Max(a.Y, b.Y) < y - 80) continue;
                double dx = b.X - a.X, dy = b.Y - a.Y, length = dx * dx + dy * dy;
                var share = length > 0 ? Math.Clamp(((x - a.X) * dx + (y - a.Y) * dy) / length, 0, 1) : 0;
                var off = Math.Sqrt(Math.Pow(x - a.X - dx * share, 2) + Math.Pow(y - a.Y - dy * share, 2));
                if (off >= best || length == 0) continue;
                (best, turned) = (off, Math.Acos(Math.Min(1, Math.Abs(dx * ux + dy * uy) / Math.Sqrt(length))) * 180 / Math.PI);
            }
        return (best, turned);
    }
}
