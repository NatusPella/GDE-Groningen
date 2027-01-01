using Gde.Core;

namespace Gde.Interiors;

/// <summary>Walking in a room, which rooms are drawn and when somebody is out of a building, without Godot (#2067).</summary>
public static class InteriorWalking
{
    public const double DoorHalf = 0.6;
    // a step in pieces of this length: as far at ten frames a second as at sixty
    private const double Stride = 0.2;
    // further from every floor of the building than the doorway or the back door reaches
    private const double Gone = 3.5;

    /// <summary>In the front doorway, which is on the ground floor only.</summary>
    public static bool InDoorway(Layout layout, double u, double v, int level) =>
        level == 0 && Math.Abs(u) <= DoorHalf && v > -InteriorPlan.DoorStep && v < layout.Hall.V0 + Layout.Radius;

    private static bool CanStand(Layout layout, double u, double v, int level) =>
        InDoorway(layout, u, v, level)
        // Free alone has no street end to the doorway
        || v >= layout.Hall.V0 && layout.Free(u, v) && (level == 0 || v >= layout.Hall.V0 + Layout.Radius);

    /// <summary>Where somebody inside ends up: along a wall or a shelf where the straight way is blocked.</summary>
    public static (double U, double V) Move(Layout layout, double u, double v, double du, double dv, int level)
    {
        var pieces = Math.Max(1, (int)Math.Ceiling(Math.Sqrt(du * du + dv * dv) / Stride));
        (du, dv) = (du / pieces, dv / pieces);
        for (var i = 0; i < pieces; i++)
        {
            // whoever stands in a piece of furniture may walk out of it
            var caught = !CanStand(layout, u, v, level);
            bool Takes(double a, double b) => CanStand(layout, a, b, level) || caught && layout.InHall(a, b);
            if (Takes(u + du, v + dv)) (u, v) = (u + du, v + dv);
            else if (du != 0 && Takes(u + du, v)) u += du;
            else if (dv != 0 && Takes(u, v + dv)) v += dv;
            else break;
        }
        return (u, v);
    }

    /// <summary>Whether this spot is outside the building: on none of its floors, nor at a door.</summary>
    public static bool Outside(InteriorPlan plan, WorldPos at)
    {
        var (u, v) = plan.Frame.ToLocal(at.X, at.Y);
        if (plan.Layout.Hall.Distance(u, v) <= Gone) return false;
        if (plan.Baked is { } baked)
            foreach (var level in baked.Levels)
                if (level.Layout.Hall.Distance(u, v) <= Gone) return false;
        return true;
    }

    /// <summary>
    /// Whether a room may be built when <paramref name="built"/> already holds the most there may be, and which one
    /// goes for it. The building one is in goes before every other and is never dropped: without its room nobody can
    /// walk there.
    /// </summary>
    public static bool MakeRoom(IReadOnlyList<InteriorPlan> built, InteriorPlan wanted, WorldPos here, long inside, int most, out InteriorPlan? drop)
    {
        drop = null;
        if (built.Count < most) return true;
        double Rank(InteriorPlan p) => p.Building == inside ? -1 : p.Door.DistanceTo(here);
        var far = built.MaxBy(Rank)!;
        if (Rank(far) <= Rank(wanted)) return false;
        drop = far;
        return true;
    }
}
