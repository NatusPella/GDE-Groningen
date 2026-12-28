namespace Gde.Baker.Interiors;

internal static partial class Planner
{
    /// <summary>planInterior: the whole plan of a building with its layout, or why there is none.</summary>
    public static (InteriorPlan? Plan, string? Why) Full(Building b, Entrance? drawn, Kind? spot, bool noFacade = false)
    {
        if (!string.IsNullOrEmpty(b.Landmark) && !Places.AllowsLandmark(b)) return (null, "landmark");
        if (Kinds.Of(b, spot) is not { } kind) return (null, "type");
        var first = FullKind(b, drawn, kind, noFacade);
        if (first.Plan is not null || first.Why is not ("small" or "low" or "nodoor" or "passage") || spot is not null) return first;
        foreach (var fallback in Kinds.Fallbacks(b, kind))
        {
            var other = FullKind(b, drawn, fallback, noFacade);
            if (other.Plan is not null) return other;
        }
        return first;
    }

    private static (InteriorPlan? Plan, string? Why) FullKind(Building b, Entrance? drawn, Kind ks, bool noFacade)
    {
        var shell = PlanKind(b, drawn, ks, noFacade);
        if (!shell.Ok) return (null, shell.Why);
        var en = shell.Entrance!;
        var kind = ks.Id;
        var sub = ks.Sub;
        var hall = shell.Hall;
        var seed = shell.Seed;
        var look = kind is "woning" or "kantoor" ? Looks.Home(en.Look, seed / 4294967296.0) : null;
        var profile = Profile.Of(b, drawn);
        var floors = en.Floors != 0 ? en.Floors : 1;
        var floorH = en.FloorH != 0 ? en.FloorH : 3;
        var spec = new LayoutSpec
        {
            Kind = kind, Sub = sub, Seed = seed, Hall = hall, DoorWidth = shell.DoorWidth, DoorHeight = shell.DoorHeight, Height = shell.Height,
            Look = look, Style = shell.Style, Info = !string.IsNullOrEmpty(shell.Info), OpenPlan = shell.OpenPlan, Profile = profile,
            Windows = en.Windows, DoorC = en.C,
        };
        const bool liftCore = false;
        Stair? stairs = null;
        Layout? layout = null;
        double height2 = 0;
        layout ??= Generator.Generate(spec with { LiftCore = liftCore ? new LiftCore(true, false, null) : null });
        if (layout is null) return (null, "layout");
        return (new InteriorPlan
        {
            Kind = kind, Sub = sub, Style = shell.Style, Seed = seed, Info = shell.Info, Frame = shell.Frame, Hall = hall,
            DoorWidth = shell.DoorWidth, DoorHeight = shell.DoorHeight, Height = shell.Height, Layout = layout, Label = shell.Label,
            DoorC = en.C, Windows = en.Windows, Stairs = stairs, FloorH = floorH, Height2 = height2, Era = profile.Era,
            Look = look, Profile = profile, Core = liftCore, Shop = en.Shop, DoorColor = en.DoorColor, FrameColor = en.FrameColor,
        }, null);
    }
}
