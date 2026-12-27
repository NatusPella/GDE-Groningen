namespace Gde.World;

/// <summary>What a road of a monument area is paved with.</summary>
public enum MonumentPaving : byte { KlinkerRed, KlinkerGrey, Gravel }

/// <summary>
/// The places that should feel like a monument (game/js/heritagearea.js): clinkers on the roads, no cars driving about
/// and no modern street furniture. Data only, the same for every player; the baker and the traffic both read it. The
/// historic facades of the same areas are in the baker (BuildingRules).
/// </summary>
public sealed record MonumentArea(string Id, double X, double Y, double Radius, bool Fortress)
{
    /// <summary>The paving of a road of an OSM highway type.</summary>
    public MonumentPaving Paving(string type) => type switch
    {
        "residential" or "unclassified" or "living_street" or "tertiary" or "secondary" => MonumentPaving.KlinkerRed,
        "steps" or "bridleway" or "track" or "path" => MonumentPaving.Gravel,
        "footway" or "cycleway" => Fortress ? MonumentPaving.Gravel : MonumentPaving.KlinkerGrey,
        _ => MonumentPaving.KlinkerGrey,
    };

    /// <summary>Street furniture of this kind of the map does not stand here.</summary>
    public bool Drops(string kind) => kind switch
    {
        "shelter" or "placesign" or "wegwijzer" or "gantry" or "guardrail" or "hectometer" or "speedbump" or "noise" or "bollard" => true,
        // only the old fortress is without lamp posts, bins and bike racks; a living centre keeps them
        "lamp" or "bikerack" or "bin" => Fortress,
        _ => false,
    };
}

public static class Monuments
{
    public static readonly IReadOnlyList<MonumentArea> All =
    [
        new("bourtange", 42470, 22800, 235, true),
        new("appingedam", 19305, -11609, 150, false),
        new("vismarkt", -50, 257, 80, false),
    ];

    /// <summary>The area a map point lies in, or null.</summary>
    public static MonumentArea? At(double x, double y)
    {
        for (var i = 0; i < All.Count; i++)
        {
            var a = All[i];
            if ((x - a.X) * (x - a.X) + (y - a.Y) * (y - a.Y) <= a.Radius * a.Radius) return a;
        }
        return null;
    }
}
