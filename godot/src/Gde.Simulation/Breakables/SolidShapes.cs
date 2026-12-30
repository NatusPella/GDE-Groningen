using Gde.Core;
using Gde.World;

namespace Gde.Breakables;

/// <summary>How a thing that a view draws is hit, by its size. Stored in a command, so the numbers are fixed.</summary>
public enum SolidShape { None, Pole, Small, Barrier, Medium, Stall, Solid }

/// <summary>A guest tells what stands round the own car; only the guest draws it, the host does the hitting.</summary>
public sealed record PlaceSolid(PlayerId Player, SolidShape Shape, double X, double Y, double Z, double Heading, double Radius, double Half, double Height) : ICommand;

/// <summary>
/// The collision of what the views draw (stages, scenes, decor, stalls). For cars only: whoever walks goes on being
/// stopped by the world, so that a mission thing or a low deck never bars the way on foot.
/// </summary>
public static class SolidShapes
{
    private const double Flat = 0.35, Overhead = 2.0, Tiny = 0.12, MaxRadius = 2.5;

    /// <summary>Length and width on the ground; bottom and top above the ground under the thing.</summary>
    public static SolidShape Classify(double length, double width, double bottom, double top)
    {
        if (top < Flat || bottom > Overhead || length < Tiny && top < 0.6) return SolidShape.None;
        if (length < 0.4) return top >= 1.4 ? SolidShape.Pole : SolidShape.Small;
        if (length <= 0.9 && top <= 1.3) return SolidShape.Small;
        if (width <= 0.35 && top <= 1.6) return SolidShape.Barrier;
        if (length <= 2 && top <= 1.6) return SolidShape.Medium;
        return length <= 3.5 && top <= 3 ? SolidShape.Stall : SolidShape.Solid;
    }

    public static InstanceKind KindOf(SolidShape shape) => shape switch
    {
        SolidShape.Pole => InstanceKind.Signpost,
        SolidShape.Small => InstanceKind.Bin,
        SolidShape.Barrier => InstanceKind.SiteFence,
        SolidShape.Medium => InstanceKind.Bench,
        SolidShape.Stall => InstanceKind.MarketStall,
        _ => InstanceKind.Skip,
    };

    private static PropClass Base(SolidShape shape) => shape switch
    {
        SolidShape.Pole => PropTable.Signpost,
        SolidShape.Small => PropTable.Bin,
        SolidShape.Barrier => PropTable.Barrier,
        SolidShape.Medium => PropTable.Bench,
        SolidShape.Stall => PropTable.Stall,
        _ => PropTable.Wagon,
    };

    /// <summary>A capsule of this shape along the heading (radians, 0 east, towards positive Y).</summary>
    public static Prop Make(SolidShape shape, double x, double y, double z, double heading, double radius, double half, double height)
    {
        var c = Base(shape) with
        {
            Radius = Math.Clamp(radius, 0.05, MaxRadius), Half = Math.Clamp(half, 0, 4), Height = Math.Clamp(height, Flat, 20), CarsOnly = true,
        };
        var kind = KindOf(shape);
        return new Prop(Prop.KeyOf(kind, x, y), kind, c, x, y, z, Math.Cos(heading) * c.Half, Math.Sin(heading) * c.Half);
    }
}
