namespace Gde.World;

/// <summary>Which lamp stands along a road without mapped lamps and how far apart (game/js/streetfurniture.js
/// LAMP_RULES, spaced as game/js/nightlights3d.js does: at least 28 m, paths every 30 m).</summary>
public static class LampRules
{
    public readonly record struct Rule(InstanceKind Kind, float Spacing);

    public static Rule For(string type, string category)
    {
        var path = category is "foot" or "cycle";
        var (kind, spacing) = type switch
        {
            "motorway" => (InstanceKind.Mast, 50),
            "trunk" or "motorway_link" => (InstanceKind.Lamp, 40),
            "trunk_link" => (InstanceKind.Lamp, 36),
            "primary" => (InstanceKind.Lamp, 34),
            "secondary" => (InstanceKind.Lamp, 32),
            "tertiary" or "unclassified" => (InstanceKind.Lamp, 30),
            "residential" => (InstanceKind.Lantern, 28),
            "living_street" or "pedestrian" => (InstanceKind.Lantern, 24),
            "service" => (InstanceKind.Lantern, 32),
            "cycleway" or "footway" or "path" => (InstanceKind.PathLamp, 30),
            _ when path => (InstanceKind.PathLamp, 30),
            _ when category == "major" => (InstanceKind.Lamp, 32),
            _ => (InstanceKind.Lantern, 28),
        };
        return new Rule(kind, path ? 30 : Math.Max(28, spacing));
    }
}
