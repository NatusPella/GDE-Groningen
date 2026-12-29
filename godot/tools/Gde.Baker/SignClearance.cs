using System.Numerics;

namespace Gde.Baker;

/// <summary>A stretch of carriageway, in the space of the tile.</summary>
internal readonly record struct Lane(Vector2 A, Vector2 B, float Half, long Road = -1, string Type = "");

/// <summary>
/// No post stands on a carriageway: the rules and the street pictures give a spot that can be a few metres off, or that a
/// second road runs over. The post steps aside, to the right of the traffic first (game/godot export: verge()).
/// </summary>
internal static class SignClearance
{
    private const float Margin = 0.3f, Reach = 14;

    /// <summary>The posts of the street that a baked tile places as instances.</summary>
    public static readonly Gde.World.InstanceKind[] Posts =
    [
        Gde.World.InstanceKind.Zone30Sign, Gde.World.InstanceKind.PrioritySign, Gde.World.InstanceKind.FietsstraatSign,
        Gde.World.InstanceKind.ParkingSign, Gde.World.InstanceKind.BusSign, Gde.World.InstanceKind.Signpost, Gde.World.InstanceKind.VergePost,
        Gde.World.InstanceKind.Hectometer, Gde.World.InstanceKind.GiveWaySign, Gde.World.InstanceKind.StopSign,
        Gde.World.InstanceKind.SpeedCamera, Gde.World.InstanceKind.TrafficLight,
    ];

    /// <summary>Metres from the point to the edge of the nearest carriageway, negative on one.</summary>
    public static float Off(Vector2 p, IReadOnlyList<Lane> lanes)
    {
        var best = float.MaxValue;
        foreach (var l in lanes)
        {
            var d = l.B - l.A;
            var s = d.LengthSquared() < 1e-4f ? 0 : Math.Clamp(Vector2.Dot(p - l.A, d) / d.LengthSquared(), 0, 1);
            best = MathF.Min(best, Vector2.Distance(p, l.A + d * s) - l.Half);
        }
        return best;
    }

    /// <summary>As <see cref="Off"/>, for a board of this half width: it stands across the direction of travel.</summary>
    public static float Footprint(Vector2 at, float facing, float half, IReadOnlyList<Lane> lanes)
    {
        var across = new Vector2(MathF.Sin(facing), -MathF.Cos(facing)) * half;
        return half > 0 ? MathF.Min(Off(at, lanes), MathF.Min(Off(at + across, lanes), Off(at - across, lanes))) : Off(at, lanes);
    }

    /// <summary>The spot itself where the board is clear, else the nearest clear one; facing is where the board looks.</summary>
    public static Vector2 Aside(Vector2 at, float facing, IReadOnlyList<Lane> lanes, float half = 0)
    {
        // only the roads that can matter: a tile has thousands of stretches
        var near = lanes.Where(l => Vector2.Min(l.A, l.B) is var min && Vector2.Max(l.A, l.B) is var max
            && at.X > min.X - Reach - l.Half && at.X < max.X + Reach + l.Half && at.Y > min.Y - Reach - l.Half && at.Y < max.Y + Reach + l.Half).ToList();
        bool Clear(Vector2 p) => Footprint(p, facing, half, near) >= Margin;
        if (Clear(at)) return at;
        var right = new Vector2(MathF.Sin(facing), -MathF.Cos(facing));
        for (var d = 0.5f; d <= Reach; d += 0.5f)
        {
            if (Clear(at + right * d)) return at + right * d;
            if (Clear(at - right * d)) return at - right * d;
        }
        // a corner of a wide junction: nothing free beside it, so the nearest free spot in any direction
        for (var d = 2f; d <= Reach; d += 0.5f)
        for (var turn = 0; turn < 16; turn++)
        {
            var p = at + new Vector2(MathF.Cos(turn * MathF.PI / 8), MathF.Sin(turn * MathF.PI / 8)) * d;
            if (Clear(p)) return p;
        }
        return at;
    }
}
