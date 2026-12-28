using Gde.Core;
using Gde.World;

namespace Gde.SideJobs;

/// <summary>What the jobs need to know of the world. The game supplies it; the default is a calm summer noon.</summary>
public interface ISideJobWorld
{
    double Hour => 12;
    bool Rain => false;
    int JobLevel(PlayerId player, string job) => 1;

    /// <summary>Whether a main road runs here; false where nobody knows.</summary>
    bool MajorRoad(double x, double y) => false;

    /// <summary>How showy the vehicle of this player is, 0 to 1 (tuningpurpose.js).</summary>
    double Showroom(PlayerId player) => 0;

    /// <summary>Whether vehicles have a heading here, so reversing and trailers can be followed.</summary>
    bool HasRigs => false;
    /// <summary>Heading (math angle) and signed speed of the vehicle this player is in.</summary>
    bool TryRig(PlayerId player, out double heading, out double speed) { (heading, speed) = (0, 0); return false; }

    /// <summary>A reachable point between min and max metres from near.</summary>
    WorldPos StreetPoint(WorldPos near, double min, double max, DeterministicRandom random)
    {
        var angle = random.NextDouble() * Math.PI * 2;
        var distance = min + random.NextDouble() * (max - min);
        return new WorldPos(near.X + Math.Cos(angle) * distance, near.Y + Math.Sin(angle) * distance);
    }
}

public sealed class CalmStreets : ISideJobWorld;

/// <summary>Street points from the road graph; hour, rain and level come from the game.</summary>
public sealed class GraphSideJobWorld(NavGraph graph, Func<double> hour, Func<bool> rain, Func<PlayerId, string, int> level) : ISideJobWorld
{
    public double Hour => hour();
    public bool Rain => rain();
    public int JobLevel(PlayerId player, string job) => level(player, job);

    public WorldPos StreetPoint(WorldPos near, double min, double max, DeterministicRandom random)
    {
        var found = 0;
        var best = near;
        var nodes = graph.Nodes;
        for (var i = 0; i < nodes.Count; i++)
        {
            var dx = nodes[i].X - near.X;
            var dy = nodes[i].Y - near.Y;
            var d = dx * dx + dy * dy;
            // reservoir sampling: every node in the ring has the same chance, without a list
            if (d >= min * min && d <= max * max && random.Below(++found) == 0) best = new WorldPos(nodes[i].X, nodes[i].Y);
        }
        return found > 0 ? best : ((ISideJobWorld)new CalmStreets()).StreetPoint(near, min, max, random);
    }
}
