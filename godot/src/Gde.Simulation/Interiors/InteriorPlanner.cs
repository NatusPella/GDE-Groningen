using Gde.Core;

namespace Gde.Interiors;

/// <summary>What the world knows of a building. The ring is open (no closing duplicate), in world metres.
/// Use names what is in it (cafe, kroeg, restaurant), when the world data knows.</summary>
public sealed record BuildingInfo(long Id, IReadOnlyList<(double X, double Y)> Ring, string Type, double Height, WorldPos? Street = null, string? Use = null, long Osm = 0)
{
    /// <summary>What property is known by: the OSM id of the world data, the own id without one.</summary>
    public long PropertyId => Osm > 0 ? Osm : Id;
}

public sealed record InteriorPlan(long Building, string Kind, string? Variant, ulong Seed, DoorFrame Frame, Layout Layout)
{
    public bool IsHome => Kind == "woning";
    /// <summary>How far in front of an open door the room takes over the steps. The walls of the world can stand in front
    /// of the drawn door (0.4 m at the church), and a walker stops a body width short of those.</summary>
    public const double DoorStep = 1.2;
    /// <summary>The rooms of the JavaScript game, when they were baked: all floors, windows and furniture.</summary>
    public BakedInterior? Baked { get; init; }
    /// <summary>Where the back door of a home is in the facade, in the door frame; null when the hall does not reach a back wall.</summary>
    public (double U, double V)? Back { get; init; }
    /// <summary>Where one stands in front of the back door, outside.</summary>
    public WorldPos BackDoor => Back is var (u, v) ? Frame.ToWorld(u, v + 0.35) : Door;
    public InteriorPlan WithBackDoor(IReadOnlyList<(double X, double Y)> ring) =>
        IsHome ? this with { Back = Footprints.BackDoor(ring, Frame, Layout.Hall) } : this;
    public WorldPos Door => Frame.Door;
    public string Key => Variant is null ? Kind : $"{Kind}:{Variant}";
}

public enum NoInterior { None, Type, Small }

/// <summary>From a building to its interior: kind, door, hall and furniture (interiorkinds.js, interiorrules.js).</summary>
public sealed class InteriorPlanner(InteriorContent content)
{
    private KindTable Kinds => content.Kinds;

    public static InteriorPlan Of(long building, BakedInterior baked) =>
        new(building, baked.Kind, baked.Variant, baked.Seed, baked.Frame, baked.Levels[0].Layout) { Baked = baked };

    public static ulong SeedOf(long building)
    {
        var z = unchecked((ulong)building + 0x9e3779b97f4a7c15);
        z = unchecked((z ^ (z >> 30)) * 0xbf58476d1ce4e5b9);
        z = unchecked((z ^ (z >> 27)) * 0x94d049bb133111eb);
        return z ^ (z >> 31);
    }

    /// <summary>Homes of others: most stand open, the rest is locked (and can be broken into).</summary>
    public bool HomeStandsOpen(ulong seed) => seed % 1000 / 1000.0 < Kinds.OpenHomeShare;

    public (string Kind, string? Variant)? KindOf(BuildingInfo b)
    {
        var type = string.IsNullOrEmpty(b.Type) ? "yes" : b.Type;
        if (Kinds.NotEnterable.Contains(type) || b.Ring.Count < 3) return null;
        if (b.Use is "cafe" or "kroeg" or "restaurant") return ("horeca", null);
        var area = Math.Abs(Footprints.SignedArea(b.Ring));
        if (Kinds.Types.TryGetValue(type, out var key))
        {
            var parts = key.Split(':');
            var variant = parts.Length > 1 ? parts[1] : null;
            if (type == "apartments" && area >= Kinds.ApartmentMinArea) variant = "appartement";
            return (parts[0], variant);
        }
        if (type != "yes") return null;
        if (b.Height >= 12) return ("kantoor", null);
        if (area >= Kinds.BigShedMinArea) return ("garage", "magazijn");
        return ("woning", null);
    }

    /// <summary>The colours of a kind of room that is planned here.</summary>
    public Palette? PaletteOf(string kind, string? variant) =>
        (content.Plans.Plans.GetValueOrDefault(variant is null ? kind : $"{kind}:{variant}") ?? content.Plans.Plans.GetValueOrDefault(kind))?.Palette;

    /// <summary>The plan of a building; <paramref name="usable"/> turns down front doors nobody can get to.</summary>
    public InteriorPlan? Plan(BuildingInfo b, Func<DoorFrame, bool>? usable = null) => Plan(b, out _, usable);

    public InteriorPlan? Plan(BuildingInfo b, out NoInterior why, Func<DoorFrame, bool>? usable = null)
    {
        why = NoInterior.Type;
        if (KindOf(b) is not var (kind, variant)) return null;
        why = NoInterior.None;
        if (TryPlan(b, kind, variant, usable) is { } plan) return plan;
        // too small for its own kind: a village church is a chapel, a small untyped or industrial building a shed
        var type = string.IsNullOrEmpty(b.Type) ? "yes" : b.Type;
        if (kind == "kerk" && variant is null && TryPlan(b, "kerk", "kapel", usable) is { } chapel) return chapel;
        if ((kind == "woning" && type == "yes") || (kind == "garage" && variant is null or "magazijn" && Math.Abs(Footprints.SignedArea(b.Ring)) < 100))
        {
            if (TryPlan(b, "garage", "box", usable) is { } box) return box;
            if (TryPlan(b, "garage", "schuur", usable) is { } shed) return shed;
        }
        why = NoInterior.Small;
        return null;
    }

    private InteriorPlan? TryPlan(BuildingInfo b, string kind, string? variant, Func<DoorFrame, bool>? usable)
    {
        var rule = Kinds.Kinds[kind];
        var special = variant is null ? null : Kinds.Variants.GetValueOrDefault($"{kind}:{variant}");
        double minW = special?.MinW ?? rule.MinW, minD = special?.MinD ?? rule.MinD;
        if (kind == "woning" && variant is null && b.Type is "yes" or "") (minW, minD) = (Kinds.UntypedHome.MinW, Kinds.UntypedHome.MinD);
        var ceiling = special is { Ceil: > 0 } ? special.Ceil : Math.Min(rule.Ceil, Math.Max(b.Height - 0.15, Kinds.MinCeiling));
        var gable = kind == "kerk" || special is { NarrowDoor: true };
        var minEdge = special is { MinEdge: > 0 } ? special.MinEdge : 2 * Footprints.DoorClear + 0.5;
        foreach (var edge in Footprints.DoorEdges(b.Ring, b.Street, gable, minEdge).Where(e => usable?.Invoke(e.Frame) ?? true).Take(6))
        {
            var frame = edge.Frame;
            if (Footprints.FindHall(b.Ring, frame, minW, minD) is not { } hall) continue;
            var seed = SeedOf(b.Id);
            var plan = content.Plans.Plans.GetValueOrDefault(variant is null ? kind : $"{kind}:{variant}") ?? content.Plans.Plans[kind];
            var layout = LayoutGenerator.Generate(content.Plans, plan, hall, ceiling, seed);
            return new InteriorPlan(b.Id, kind, variant, seed, frame, layout).WithBackDoor(b.Ring);
        }
        return null;
    }
}
