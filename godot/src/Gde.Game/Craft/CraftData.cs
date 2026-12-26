using System.Text.Json;
using System.Text.Json.Serialization;
using Gde.Core;

namespace Gde.Game.Craft;

public sealed record Spot(double X, double Y);

public sealed record PadDef(double X, double Y, double Radius);

/// <summary>A runway from its threshold along its heading (game/js/planecontrol.js makeStrip).</summary>
public sealed record Strip(string Id, double X, double Y, double Heading, double Length, double Width)
{
    public bool Contains(double x, double y)
    {
        double dx = x - X, dy = y - Y, c = Math.Cos(Heading), s = Math.Sin(Heading);
        var along = dx * c + dy * s;
        return along >= -20 && along <= Length + 20 && Math.Abs(-dx * s + dy * c) <= Width / 2 + 6;
    }

    public Spot Point(double along, double across = 0)
    {
        double c = Math.Cos(Heading), s = Math.Sin(Heading);
        return new Spot(X + c * along - s * across, Y + s * along + c * across);
    }
}

/// <summary>A parking place in a hangar, on a pad or at a mooring.</summary>
public sealed record Berth(string Id, string Vehicle, double X, double Y, double Heading, bool OnWater);

public sealed record BalloonSite(string Id, double X, double Y);

public sealed record WaterRun(double Ax, double Ay, double Bx, double By, double HalfWidth);

public sealed record FieldDef(double X, double Y, double Heading, double Length, double Width);

public sealed record GapDef(double X, double Y, double Nx, double Ny, double Width, double Height);

public enum Aircraft { Plane, Helicopter }

public enum LessonKind { Takeoff, Course, Bearing, Circuit, Rings, Landing, Spot, Water, Slalom, Emergency, Gap, Hover }

public sealed record LessonDef
{
    public required string Id { get; init; }
    public required Aircraft Aircraft { get; init; }
    public required LessonKind Kind { get; init; }
    public required double Time { get; init; }
    public required double[] Grades { get; init; }
    public double Length { get; init; }
    public double Width { get; init; }
    public double[]? Band { get; init; }
    public double Safe { get; init; }
    public int Mills { get; init; }
    public double Gas { get; init; }
    public int Field { get; init; }
    public double Low { get; init; }
    public double Radius { get; init; }
    public double Hold { get; init; }

    [JsonIgnore] public TextKey Title => new($"craft.lesson.{Id}.title");
    [JsonIgnore] public TextKey Intro => new($"craft.lesson.{Id}.intro");
}

/// <summary>data-src/craft/craft.json: runways, parking places, balloon fields and the flight school.</summary>
public sealed record CraftData
{
    public required Spot Desk { get; init; }
    public required Spot Eelde { get; init; }
    public required PadDef Pad { get; init; }
    public required Strip[] Strips { get; init; }
    public required Berth[] Berths { get; init; }
    public required BalloonSite[] BalloonSites { get; init; }
    public required WaterRun[] Water { get; init; }
    public required FieldDef[] Fields { get; init; }
    public required Spot[] Mills { get; init; }
    public required GapDef[] Gaps { get; init; }
    public required LessonDef[] Lessons { get; init; }

    private static readonly JsonSerializerOptions Options = new()
    {
        PropertyNameCaseInsensitive = true,
        UnmappedMemberHandling = JsonUnmappedMemberHandling.Disallow,
        Converters = { new JsonStringEnumConverter() },
    };

    public static CraftData Load(string dataDirectory) =>
        JsonSerializer.Deserialize<CraftData>(File.ReadAllText(Path.Combine(dataDirectory, "craft", "craft.json")), Options)!;

    public LessonDef? Lesson(string id) => Array.Find(Lessons, l => l.Id == id);
}
