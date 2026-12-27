using System.Text.Json;

namespace Gde.Story;

/// <summary>What a finished side mission leaves behind: text keys only. <see cref="Arc"/> is null for a loose story.</summary>
public sealed record SideDef(
    string Id, string Cost, string Kind, string Keepsake, string Note, string Twist, string Heart, string From, string Message,
    string[] Barks, string? Arc = null, int ArcIndex = 0);

public sealed class SideStories
{
    private sealed record SidesFile(int Format, SideDef[] Sides);

    public static readonly SideStories None = new([]);

    public IReadOnlyList<SideDef> All { get; }

    private SideStories(IReadOnlyList<SideDef> all) => All = all;

    public SideDef? Find(string id)
    {
        foreach (var side in All)
            if (side.Id == id) return side;
        return null;
    }

    /// <param name="dataDirectory">The data-src directory.</param>
    public static SideStories Load(string dataDirectory)
    {
        var file = JsonSerializer.Deserialize<SidesFile>(File.ReadAllText(Path.Combine(dataDirectory, "story", "sides.json")),
            new JsonSerializerOptions { PropertyNameCaseInsensitive = true }) ?? throw new InvalidDataException("empty side story file");
        if (file.Format != 1) throw new InvalidDataException("unknown side story format");
        return new SideStories(file.Sides);
    }
}
