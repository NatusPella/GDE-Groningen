using System.Text.RegularExpressions;
using Gde.Core;
using Gde.Environment;

namespace Gde.Tests;

/// <summary>
/// The rooms behind the windows are drawn by every player for themselves (interior.gdshaderinc). They are equal for
/// all as long as they follow from the baked tile and the shared clock only.
/// </summary>
public static class InteriorShaderTests
{
    private static string Shader(string name) =>
        Regex.Replace(File.ReadAllText(Path.Combine(SideJobRuleTests.Root(), "src", "Gde.Game", name)), "//[^\n]*", "");

    [Test]
    public static void RoomsDependOnNothingOfOneMachine()
    {
        // no own time, screen, camera, instance or floating origin
        var own = new Regex(@"\b(TIME|SCREEN_UV|FRAGCOORD|VIEWPORT_SIZE|CAMERA_POSITION_WORLD|INSTANCE_ID|MODEL_MATRIX|gde_origin|render_position)\b");
        Check.Equal("", own.Match(Shader("interior.gdshaderinc")).Value, "interior.gdshaderinc");

        var building = Shader("building.gdshader");
        // every number a room is made from, and what it is computed of
        var seeds = Regex.Matches(building, @"\b(?:float|vec2|int) (?:room_seed|office_seed|key|corner|kind|plane)\b[^;]*;").Select(m => m.Value).ToList();
        Check.Equal(true, seeds.Count >= 7, "the seeds are found");
        Check.Equal("", string.Join(" ", seeds.Where(s => own.IsMatch(s))), "room seeds");
    }

    [Test]
    public static void NoRoomSizeComesFromTheScreen()
    {
        // a size from screen derivatives differs per pixel and breaks the room into grain
        var sizes = Regex.Matches(Shader("building.gdshader"), @"vec2 (?:room_)?size = [^;]+;").Select(m => m.Value).ToList();
        Check.That(sizes.Count >= 3, $"room sizes found: {sizes.Count}");
        Check.Equal("", string.Join(" ", sizes.Where(v => Regex.IsMatch(v, "dFd|fwidth|uv_metres|along_px|uv_x|uv_y"))), "room sizes");
    }

    [Test]
    public static void EveryQualityLevelLightsTheSameRooms()
    {
        var building = Shader("building.gdshader");
        // one rule for near, far and the lowest level: room_light and room_lamp * room_lit
        Check.Equal(4, Regex.Matches(building, @"room_lit\(").Count, "a fallback for every kind of window");
        Check.Equal(true, Shader("interior.gdshaderinc").Contains("float lit = room_lit(seed, kind, front.light, night);"), "near rooms use it too");
    }

    [Test]
    public static void OnlyAStudyOrALibraryShowsBooks()
    {
        // shelves from wall to wall made every front read as a bookcase (#1973)
        var shader = Shader("interior.gdshaderinc");
        Check.That(Regex.IsMatch(shader, @"if \(style == 0\) \{\s*return room_display\("), "a shop without a trade shows no shelf wall");
        Check.That(shader.Contains("kind == ROOM_HOME && plan == 3 && abs("), "the bookcase stands in a study only");
        Check.That(shader.Contains("plan == 3 && p.y > 1.98"), "and so does the high shelf");
    }

    [Test]
    public static void AGuestSeesTheEveningOfTheHost()
    {
        var sim = new Simulation(1);
        var host = new ClockSystem();
        sim.Add(host);
        sim.Join(new PlayerId(1), "host");
        sim.Enqueue(new ProposeTimeSkipCommand(new PlayerId(1), SkipKind.Wait, 23));
        sim.Step();
        var guest = new ClockSystem();
        guest.Load(System.Text.Json.Nodes.JsonNode.Parse(host.Save().ToJsonString())!);
        Check.Equal(true, host.Night > 0.3, "it is evening");
        // the input of the shader that decides which lamps are on
        Check.Equal(host.Night, guest.Night, "night");
    }
}
