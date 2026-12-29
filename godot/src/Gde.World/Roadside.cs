using System.Reflection;
using System.Text.Json;

namespace Gde.World;

/// <summary>Which way a stretch of screen or trees stands from the road, on the map (y grows to the south).</summary>
public enum RoadSide { South, North, West, East, Both }

public enum ScreenType { Panel, Green, Brick, Glass }

/// <summary>A stretch along a motorway seen in reference pictures that the registry does not hold: from A to B.</summary>
public sealed record Stretch(Point From, Point To, RoadSide Side, ScreenType Type, double Height);

/// <summary>A box on the map that says something about what stands in it.</summary>
public sealed record Area(double X0, double Y0, double X1, double Y1, ScreenType Type)
{
    public bool Holds(double x, double y) => x >= X0 && x <= X1 && y >= Y0 && y <= Y1;
}

/// <summary>
/// What stands along the big roads (data-src/roads): noise screens and lamp posts from the BGT, the key register of
/// topography (made by "Gde.Baker roadside"), and by hand what reference pictures showed beside that (ring-observed.json).
/// </summary>
public sealed class Roadside
{
    public List<Point[]> Screens { get; } = [];
    public List<Point> Lamps { get; } = [];
    public List<Stretch> Stretches { get; } = [];
    public List<Stretch> Trees { get; } = [];
    public List<Area> ScreenAreas { get; } = [];
    public List<Area> Cladding { get; } = [];
    public List<Area> Concrete { get; } = [];

    private static Roadside? _shipped;

    public static Roadside Shipped => _shipped ??= Load();

    /// <summary>The material of a mapped screen at a spot; a panel screen where nothing else is known.</summary>
    public ScreenType TypeAt(double x, double y) => ScreenAreas.Find(a => a.Holds(x, y))?.Type ?? ScreenType.Panel;

    /// <summary>True where the cuttings are clad in brick; dark panels elsewhere.</summary>
    public bool BrickCladding(double x, double y) => Cladding.Exists(a => a.Holds(x, y) && a.Type == ScreenType.Brick);

    /// <summary>True where a concrete barrier stands instead of a steel rail.</summary>
    public bool ConcreteBarrier(double x, double y) => Concrete.Exists(a => a.Holds(x, y));

    private static Roadside Load()
    {
        var result = new Roadside();
        using (var data = Json("roadside.json"))
        {
            static Point Spot(JsonElement e) => new(e[0].GetDouble(), e[1].GetDouble());
            var root = data.RootElement;
            foreach (var line in root.GetProperty("screens").EnumerateArray()) result.Screens.Add([.. line.EnumerateArray().Select(Spot)]);
            foreach (var p in root.GetProperty("lamps").EnumerateArray()) result.Lamps.Add(Spot(p));
        }
        using (var observed = Json("ring-observed.json"))
        {
            var root = observed.RootElement;
            static ScreenType Type(JsonElement e) => Enum.Parse<ScreenType>(e.GetProperty("type").GetString()!, true);
            static Stretch Read(JsonElement e) => new(
                new(e.GetProperty("from")[0].GetDouble(), e.GetProperty("from")[1].GetDouble()),
                new(e.GetProperty("to")[0].GetDouble(), e.GetProperty("to")[1].GetDouble()),
                Enum.Parse<RoadSide>(e.GetProperty("side").GetString()!, true),
                e.TryGetProperty("type", out _) ? Type(e) : ScreenType.Green,
                e.TryGetProperty("height", out var h) ? h.GetDouble() : 4);
            static Area Box(JsonElement e, ScreenType type)
            {
                var box = e.GetProperty("box");
                return new(box[0].GetDouble(), box[1].GetDouble(), box[2].GetDouble(), box[3].GetDouble(), type);
            }
            foreach (var e in root.GetProperty("screens").EnumerateArray()) result.Stretches.Add(Read(e));
            foreach (var e in root.GetProperty("trees").EnumerateArray()) result.Trees.Add(Read(e));
            foreach (var e in root.GetProperty("screenTypes").EnumerateArray()) result.ScreenAreas.Add(Box(e, Type(e)));
            foreach (var e in root.GetProperty("cladding").EnumerateArray()) result.Cladding.Add(Box(e, Type(e)));
            foreach (var e in root.GetProperty("concrete").EnumerateArray()) result.Concrete.Add(Box(e, ScreenType.Panel));
        }
        return result;
    }

    private static JsonDocument Json(string name)
    {
        using var stream = Assembly.GetExecutingAssembly().GetManifestResourceStream(name)
            ?? throw new InvalidOperationException($"missing resource {name}");
        return JsonDocument.Parse(stream);
    }
}
