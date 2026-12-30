using System.Globalization;
using System.Text.Json;
using System.Text.Json.Nodes;
using Gde.Core;
using Gde.Economy;
using Gde.Saving;

namespace Gde.Places;

/// <summary>
/// A real public place to look out from. A walker within reach of one of the spots may look; the view hangs around
/// (X, Y) at Eye metres over the ground there: on the spot itself, round a circle or a turned square, or along a rim.
/// Above is how high over the ground a walker has to stand (a roof terrace).
/// </summary>
public sealed record Viewpoint(string Id, string Kind, double[][] Spots, double[] At, double Eye, double Face,
    double Radius = 0, double Square = 0, double Turn = 0, double[][]? Rim = null, double Above = 0, bool Deck = false)
{
    public double X => At[0];
    public double Y => At[1];

    /// <summary>Where the eye is when looking in a direction (atan2 of y over x), from (X, Y): always on the outer
    /// side of whatever it stands on, so that the tower or roof itself is behind it.</summary>
    public (double Dx, double Dy) Offset(double direction)
    {
        double dx = Math.Cos(direction), dy = Math.Sin(direction);
        if (Rim is { Length: > 2 })
        {
            var best = 0.0;
            for (var i = 0; i < Rim.Length; i++)
            {
                var (a, b) = (Rim[i], Rim[(i + 1) % Rim.Length]);
                double ex = b[0] - a[0], ey = b[1] - a[1], cross = dx * ey - dy * ex;
                if (Math.Abs(cross) < 1e-9) continue;
                double along = (a[0] * ey - a[1] * ex) / cross, on = (a[0] * dy - a[1] * dx) / cross;
                if (along > 0 && on is >= -1e-6 and <= 1 + 1e-6) best = Math.Max(best, along);
            }
            return (dx * best, dy * best);
        }
        if (Square > 0)
        {
            var reach = Square / Math.Max(Math.Abs(Math.Cos(direction - Turn)), Math.Abs(Math.Sin(direction - Turn)));
            return (dx * reach, dy * reach);
        }
        return (dx * Radius, dy * Radius);
    }
}

/// <summary>A place far away that is named in the view: its top, H metres up.</summary>
public sealed record ViewMark(string Id, double X, double Y, double H);

/// <summary>data-src/places/viewpoints.json.</summary>
public sealed record ViewpointData(double Reach, long Reward, long AllBonus, Viewpoint[] Viewpoints, ViewMark[] Landmarks)
{
    public static ViewpointData Parse(string json) =>
        JsonSerializer.Deserialize<ViewpointData>(json, new JsonSerializerOptions { PropertyNameCaseInsensitive = true })!;

    public Viewpoint? Find(string id) => Array.Find(Viewpoints, v => v.Id == id);

    /// <summary>The viewpoint whose spot is within reach of somebody standing here, or null. Height over ground 0 means unknown.</summary>
    public Viewpoint? At(double x, double y, double overGround, double reach)
    {
        foreach (var view in Viewpoints)
            foreach (var spot in view.Spots)
                if ((spot[0] - x) * (spot[0] - x) + (spot[1] - y) * (spot[1] - y) <= reach * reach && overGround >= view.Above)
                    return view;
        return null;
    }
}

/// <summary>A player looks out from a viewpoint. Looking itself is only on that player's screen.</summary>
public sealed record LookOut(PlayerId Player, string Viewpoint) : ICommand;

public sealed record ViewpointDiscovered(PlayerId Player, string Viewpoint, int Found, int Total, long Reward) : IEvent;

/// <summary>Which viewpoints each player has looked out from, saved per player, with a modest reward for a first time.</summary>
public sealed class LookoutSystem(ViewpointData data, Func<double, double, double> ground, IWallet? wallet = null) : ISystem, IAdoptsPlayer
{
    // a guest's position trails a little on the host
    private const double Slack = 3;

    private readonly Dictionary<PlayerId, HashSet<string>> _found = [];

    public string Key => "lookouts";
    public ViewpointData Data => data;

    public bool Found(PlayerId player, string viewpoint) => _found.TryGetValue(player, out var seen) && seen.Contains(viewpoint);
    public int Count(PlayerId player) => _found.TryGetValue(player, out var seen) ? seen.Count : 0;

    /// <summary>Notes a discovery without paying: a guest keeps its own map from the host's event.</summary>
    public void Remember(PlayerId player, string viewpoint)
    {
        if (data.Find(viewpoint) is null) return;
        if (!_found.TryGetValue(player, out var seen)) _found[player] = seen = new(StringComparer.Ordinal);
        seen.Add(viewpoint);
    }

    public void Handle(ICommand command, SimContext context)
    {
        if (command is not LookOut look || context.Find(look.Player) is not { Connected: true } player) return;
        if (data.Find(look.Viewpoint) is not { } view || Found(look.Player, view.Id)) return;
        var at = player.Position;
        var over = at.Height - ground(at.X, at.Y);
        if (data.At(at.X, at.Y, over, data.Reach + Slack) != view) return;
        Remember(look.Player, view.Id);
        var count = Count(look.Player);
        var reward = data.Reward + (count == data.Viewpoints.Length ? data.AllBonus : 0);
        wallet?.Earn(look.Player, reward, new TextKey("lookout.money"), context);
        context.Publish(new ViewpointDiscovered(look.Player, view.Id, count, data.Viewpoints.Length, reward));
    }

    public void Tick(SimContext context) { }

    public JsonNode Save()
    {
        var players = new JsonObject();
        foreach (var (player, seen) in _found.OrderBy(p => p.Key.Value))
            players[player.Value.ToString(CultureInfo.InvariantCulture)] = new JsonObject
            {
                ["found"] = new JsonArray(seen.Order(StringComparer.Ordinal).Select(v => (JsonNode)JsonValue.Create(v)!).ToArray()),
            };
        return new JsonObject { ["players"] = players };
    }

    public void Load(JsonNode saved)
    {
        _found.Clear();
        foreach (var (key, node) in saved["players"] as JsonObject ?? [])
            if (int.TryParse(key, CultureInfo.InvariantCulture, out var id) && node is JsonObject share)
                Read(new PlayerId(id), share);
    }

    public void Adopt(PlayerId player, JsonObject share)
    {
        _found.Remove(player);
        Read(player, share);
    }

    // an id that no longer exists is left out, so that the count never passes the total
    private void Read(PlayerId player, JsonObject share)
    {
        foreach (var value in share["found"] as JsonArray ?? [])
            if (value is JsonValue text && text.TryGetValue(out string? id)) Remember(player, id);
    }

    public void Reset() => _found.Clear();
}
