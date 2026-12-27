using System.Text.Json;
using Gde.Core;

namespace Gde.Football;

public enum Role { Keeper, Verdediger, Middenvelder, Aanvaller }

public sealed record Club(string Id, string Division, int Strength, long Budget, int Shirt, int Shorts, int Keeper, string Pattern, int Accent)
{
    public TextKey Name => new("football.club." + Id);
}

public sealed record FormationSpot(Role Role, double U, double D);

/// <summary>Invented clubs, formations and the pool of invented names (data-src/football, made by extract.mjs).</summary>
public sealed class FootballData
{
    private static readonly JsonSerializerOptions Options = new()
    {
        PropertyNameCaseInsensitive = true,
        Converters = { new System.Text.Json.Serialization.JsonStringEnumConverter() },
    };

    private sealed record File(Club[] Clubs, Dictionary<string, FormationSpot[]> Formations, string[] FirstNames, string[] LastNames);

    private readonly File _file;

    public FootballData(string json) => _file = JsonSerializer.Deserialize<File>(json, Options) ?? throw new InvalidDataException("empty football data");

    public static FootballData Load(string directory)
    {
        var data = new FootballData(System.IO.File.ReadAllText(Path.Combine(directory, "clubs.json")));
        var commentary = Path.Combine(directory, "commentary.json");
        if (System.IO.File.Exists(commentary)) data.Commentary = Commentator.Load(System.IO.File.ReadAllText(commentary));
        return data;
    }

    /// <summary>The moments the commentators have lines for.</summary>
    public IReadOnlyDictionary<string, CommentKind>? Commentary { get; set; }

    public IReadOnlyList<Club> Clubs => _file.Clubs;
    public Club? Find(string id) => Array.Find(_file.Clubs, c => c.Id == id);
    public Club[] Division(string division) => Array.FindAll(_file.Clubs, c => c.Division == division);
    public IReadOnlyList<FormationSpot> Formation(int size) => _file.Formations[size == 11 ? "11" : "5"];

    public string InventName(DeterministicRandom random) =>
        $"{_file.FirstNames[random.Below(_file.FirstNames.Length)]} {_file.LastNames[random.Below(_file.LastNames.Length)]}";
}
