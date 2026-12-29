using Gde.Saving;
using System.Text.Json.Nodes;
using Gde.Core;
using Gde.Vehicles;

namespace Gde.Game.Craft;

/// <summary>
/// Puts the parked aircraft and moored boats in the world, each once, when somebody comes near: the tiles
/// there are needed to find the water. The vehicles themselves are saved by <see cref="VehicleSystem"/>.
/// </summary>
public sealed class BerthSystem(Berth[] berths, VehicleSystem vehicles, IVehicleWorld world) : ISystem
{
    private const double Near = 600, Ahead = 900, SearchStep = 12, SearchRadius = 240;
    private static readonly double[] Turns = [0, 0.4, -0.4, Math.PI / 2, -Math.PI / 2];
    private readonly bool[] _placed = new bool[berths.Length];

    public string Key => "craft.berths";

    public void Tick(SimContext context)
    {
        if (context.Tick % 30 != 0) return;
        var players = context.Players;
        for (var p = 0; p < players.Count; p++)
        {
            if (!players[p].Connected) continue;
            var at = players[p].Position;
            for (var i = 0; i < berths.Length; i++)
                if (!_placed[i] && Math.Abs(berths[i].X - at.X) < Near && Math.Abs(berths[i].Y - at.Y) < Near)
                {
                    _placed[i] = true;
                    Place(berths[i]);
                }
        }
    }

    /// <summary>Has the ground of the berths that come up next read, so that placing a boat does not wait for the disk.</summary>
    public bool Prefetch(Gde.Terrain.TerrainWorld terrain, WorldPos at)
    {
        var ready = true;
        for (var i = 0; i < berths.Length; i++)
            if (!_placed[i] && Math.Abs(berths[i].X - at.X) < Ahead && Math.Abs(berths[i].Y - at.Y) < Ahead)
                ready &= terrain.Ready(berths[i].X, berths[i].Y);
        return ready;
    }

    private void Place(Berth berth)
    {
        if (!berth.OnWater)
        {
            vehicles.Spawn(berth.Vehicle, berth.X, berth.Y, berth.Heading, lent: true);
            return;
        }
        var length = vehicles.Catalog[berth.Vehicle].Length;
        if (FindWater(world, berth.X, berth.Y, berth.Heading, length) is var (x, y, heading)) vehicles.Spawn(berth.Vehicle, x, y, heading, lent: true);
    }

    private static bool Wet(IVehicleWorld world, double x, double y) => world.SurfaceAt(x, y) is Surface.Water or Surface.OpenWater;

    /// <summary>The nearest place where a hull of this length floats, in rings around the point (game/js/bootplek.js).</summary>
    public static (double X, double Y, double Heading)? FindWater(IVehicleWorld world, double x, double y, double heading, double length)
    {
        for (double r = 0; r <= SearchRadius; r += SearchStep)
        {
            var n = Math.Max(1, (int)Math.Round(Math.Tau * r / SearchStep));
            for (var i = 0; i < n; i++)
            {
                var a = Math.Tau * i / n;
                double px = x + Math.Cos(a) * r, py = y + Math.Sin(a) * r;
                if (!Wet(world, px, py)) continue;
                foreach (var turn in Turns)
                {
                    double c = Math.Cos(heading + turn) * length / 2, s = Math.Sin(heading + turn) * length / 2;
                    if (Wet(world, px + c, py + s) && Wet(world, px - c, py - s)) return (px, py, heading + turn);
                }
            }
        }
        return null;
    }

    public JsonNode Save()
    {
        var ids = new JsonArray();
        for (var i = 0; i < berths.Length; i++)
            if (_placed[i]) ids.Add(berths[i].Id);
        return ids;
    }

    public void Load(JsonNode data)
    {
        Array.Clear(_placed);
        foreach (var id in data.Items())
        {
            var i = Array.FindIndex(berths, b => b.Id == id.Text());
            if (i >= 0) _placed[i] = true;
        }
    }
}
