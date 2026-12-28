using Gde.Forum;
using Gde.World;

namespace Gde.Breakables;

/// <summary>
/// Baked street furniture that is left out because it stands in a doorway. Both the picture and the simulation ask, so
/// nothing invisible is left to walk into. The baker keeps bicycles off the doorsteps it draws itself; this covers the
/// Forum, which is built at run time.
/// </summary>
public static class Clearance
{
    // metres out from the wall, and past both sides of the door
    private const double Bikes = 5, Posts = 9, Sides = 1.5;

    public static bool Blocks(InstanceKind kind, double x, double y)
    {
        var bike = kind is InstanceKind.Bike or InstanceKind.BikeCrate or InstanceKind.BikeBags or InstanceKind.BikeBasket
            or InstanceKind.BikeDown or InstanceKind.BikeHoop or InstanceKind.BikeRack or InstanceKind.BikeWheel or InstanceKind.Scooter;
        var post = kind is InstanceKind.Lamp or InstanceKind.Lantern or InstanceKind.PathLamp or InstanceKind.Mast;
        if (!bike && !post) return false;
        if (Math.Abs(x - ForumPlan.CentreX) > 70 || Math.Abs(y - ForumPlan.CentreY) > 60) return false;
        var p = ForumPlan.ToLocal(x, y);
        // a lamp post only matters before the main entrance, where the name stands on the wall
        var doors = post ? 1 : ForumPlan.Doors.Length;
        for (var i = 0; i < doors; i++)
        {
            var door = ForumPlan.Doors[i];
            Spot a = ForumPlan.Ground[door.Edge], b = ForumPlan.Ground[(door.Edge + 1) % ForumPlan.Faces];
            double du = b.U - a.U, dv = b.V - a.V, length = Math.Sqrt(du * du + dv * dv);
            var along = ((p.U - a.U) * du + (p.V - a.V) * dv) / length;
            var off = Math.Abs((p.V - a.V) * du - (p.U - a.U) * dv) / length;
            if (along > door.S0 * length - Sides && along < door.S1 * length + Sides && off < (post ? Posts : Bikes)) return true;
        }
        return false;
    }
}
