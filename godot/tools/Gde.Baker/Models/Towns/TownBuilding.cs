using System.Text.Json;

namespace Gde.Baker.Models;

/// <summary>A building of the towns table: its rectilinear outline in the model's frame, heights, roof and look.</summary>
internal sealed record TownBuilding(
    string Slug, string Arch, double Len, double Wid, double H, double HMax, double X, double Y, double Angle, List<V2> Local, JsonElement Roof, JsonElement RoofPlan, V2? Front,
    TownLook Look)
{
    public static TownBuilding Read(JsonElement e) => new(
        e.Str("slug")!, e.Str("arch")!, e.Num("len")!.Value, e.Num("wid")!.Value, e.Num("h")!.Value, e.Num("hmax") ?? double.NaN, e.Num("x")!.Value, e.Num("y")!.Value, e.Num("angle")!.Value,
        e.Get("local").Points(), e.Get("roof"), e.Get("roofPlan"),
        e.Get("front") is { ValueKind: JsonValueKind.Array } f ? new V2(f[0].GetDouble(), f[1].GetDouble()) : null,
        new TownLook(e.Get("look")));

    /// <summary>The extent of the outline: x0, x1, z0, z1.</summary>
    public (double X0, double X1, double Z0, double Z1) Bounds => (Local.Min(p => p.X), Local.Max(p => p.X), Local.Min(p => p.Y), Local.Max(p => p.Y));
}

/// <summary>A look over the default look (herosteden_core.js lookFor).</summary>
internal sealed class TownLook(JsonElement look)
{
    public JsonElement Raw => look;

    private JsonElement Window => look.Get("win");

    public double Floors => look.Num("floors") ?? 3;
    public double Ground => look.Num("ground") ?? 3.4;
    public double Plinth => look.Num("plinth") ?? 0.6;
    public double Parapet => look.Num("parapet") ?? 0.9;
    public int WallColour => look.Int("wall") ?? HeroKit.BrickColour;
    public int Group => look.Int("group") ?? HeroBuilder.Brick;
    public int Band => look.Int("band") ?? HeroKit.Stone;
    public int PlinthColour => look.Int("plinthColor") ?? HeroKit.Stone;
    public int BandEvery => look.Int("bandEvery") ?? 0;
    public int CopingColour => look.Int("copingColor") ?? HeroKit.Stone;
    public int RoofColour => look.Int("roofColor") ?? HeroKit.Charcoal;
    public double WindowW => Window.Num("w") ?? 1.3;
    public double WindowH => Window.Num("h") ?? 1.5;
    public double WindowSill => Window.Num("sillH") ?? 0.9;
    public double WindowPitch => Window.Num("pitch") ?? 3.0;
    public double WindowMargin => Window.Num("margin") ?? 1.2;
    public Opening WindowKind => Window.Kind("kind") ?? Opening.Flat;
}
