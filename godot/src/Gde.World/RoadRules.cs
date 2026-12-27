namespace Gde.World;

/// <summary>What the marking rules need to know of a road (game/js/roadrules.js).</summary>
public readonly record struct RoadTraits(string Category, string Type, float Width, bool OneWay, bool BuiltUp, int Limit = 0,
    string Zone = "", int Cycling = 0, int LanesForward = -1, int LanesBack = 0, float LaneWidth = 0);

public enum LineStyle : byte { None, Solid, Dashed, Double }

/// <summary>The Dutch practice for a road category (CROW): edge lines, centre line, lane lines, red strips.</summary>
public readonly record struct MarkingPlan(LineStyle Edge, LineStyle Centre, bool Lanes, bool Red, bool Suggest, bool Car, float LaneGap = 9);

/// <summary>Offsets right of travel along the road: between the directions (NaN when one way), between lanes, and per
/// lane its middle and direction (game/js/lanes.js laneLayout).</summary>
public sealed record LaneLayout(float Divider, float[] Lines, (float Offset, int Direction)[] Lanes);

public static class RoadRules
{
    public const int LaneRight = 1, LaneLeft = 2;

    public static bool CarRoad(string category) => category is "major" or "normal" or "minor";

    public static int DefaultLimit(string type, bool builtUp, string zone)
    {
        if (zone == "woonerf") return 15;
        if (zone is "fietsstraat" or "zone30") return 30;
        return type switch
        {
            "motorway" or "motorway_link" => 100,
            "trunk" => builtUp ? 70 : 100,
            "trunk_link" => builtUp ? 70 : 80,
            "primary" or "secondary" or "primary_link" or "secondary_link" => builtUp ? 50 : 80,
            "tertiary" or "tertiary_link" => builtUp ? 50 : 60,
            "unclassified" or "residential" => builtUp ? 30 : 60,
            "living_street" => 15,
            "busway" => 50,
            _ => 0,
        };
    }

    public static MarkingPlan Plan(in RoadTraits road)
    {
        if (!CarRoad(road.Category)) return default;
        var twoWay = !road.OneWay;
        var cycleLanes = (road.Cycling & (LaneRight | LaneLeft)) != 0;
        var limit = road.Limit > 0 ? road.Limit : DefaultLimit(road.Type, road.BuiltUp, road.Zone);
        MarkingPlan plan;
        if (road.Zone == "woonerf" || road.Type == "living_street" || road.Zone == "fietsstraat") plan = new(LineStyle.None, LineStyle.None, false, false, false, true);
        else if (road.Type is "motorway" or "motorway_link" || road.Type is "trunk" or "trunk_link" && limit >= 100)
            plan = new(LineStyle.Solid, twoWay ? LineStyle.Double : LineStyle.None, true, false, false, true);
        else if (limit >= 70) plan = new(LineStyle.Solid, twoWay ? LineStyle.Double : LineStyle.None, true, true, false, true);
        else if (limit >= 50 && road.Type is not ("residential" or "service" or "unclassified"))
            plan = new(LineStyle.None, twoWay && road.Width >= 5.5f ? LineStyle.Dashed : LineStyle.None, true, true, false, true, 6);
        else if (limit >= 60) plan = new(LineStyle.Dashed, LineStyle.None, false, true, twoWay && road.Width >= 5.5f && !cycleLanes, true);
        else plan = new(LineStyle.None, LineStyle.None, false, false, false, true);
        return cycleLanes ? plan with { Red = true } : plan;
    }

    public static float CycleLaneWidth(float width) => width >= 9 ? 1.8f : width >= 7 ? 1.6f : 1.5f;

    public static LaneLayout Layout(in RoadTraits road)
    {
        float width = road.Width, divider;
        int forward = road.LanesForward, back = road.LanesBack;
        var lanes = new List<(float, int)>();
        var lines = new List<float>();
        if (forward < 0)
        {
            var n = Math.Max(1, (int)MathF.Round(width / 3.3f, MidpointRounding.AwayFromZero));
            var w = width / n;
            if (road.OneWay)
            {
                for (var k = 0; k < n; k++) lanes.Add((-width / 2 + w * (k + 0.5f), 1));
                for (var k = 1; k < n; k++) lines.Add(-width / 2 + w * k);
                return new LaneLayout(float.NaN, [.. lines], [.. lanes]);
            }
            return new LaneLayout(0, [], [(width / 4, 1), (-width / 4, -1)]);
        }
        var lane = Math.Min(road.LaneWidth > 0 ? road.LaneWidth : 3, (width - 0.4f) / Math.Max(1, forward + back));
        divider = back > 0 ? (back - forward) / 2f * lane : float.NaN;
        var from = back > 0 ? divider : -forward * lane / 2;
        for (var k = 0; k < forward; k++) lanes.Add((from + lane * (k + 0.5f), 1));
        for (var k = 1; k < forward; k++) lines.Add(from + lane * k);
        for (var k = 0; k < back; k++) lanes.Add((divider - lane * (k + 0.5f), -1));
        for (var k = 1; k < back; k++) lines.Add(divider - lane * k);
        return new LaneLayout(divider, [.. lines], [.. lanes]);
    }
}
