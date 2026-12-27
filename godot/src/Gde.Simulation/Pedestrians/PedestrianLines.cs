using Gde.Core;

namespace Gde.Pedestrians;

public enum LineGroup { Bump, SprintPass, Scream, Hurt, Theft, Film, Greet, Car, Horn, Sidewalk, Rain, Thunder, Clearing, Fog, Mayor, Thanks, Fear, Chat, Stare }

/// <summary>Keys of text/pedestrians.nl.json: ped.&lt;group&gt;.&lt;number&gt;.</summary>
public static class PedestrianLines
{
    private static readonly int[] Counts = [5, 4, 5, 4, 3, 3, 6, 3, 3, 4, 5, 4, 4, 4, 4, 3, 3, 8, 4];
    private static readonly int[] Offsets = new int[Counts.Length];
    private static readonly TextKey[] Keys;

    static PedestrianLines()
    {
        var keys = new List<TextKey>();
        foreach (var group in Enum.GetValues<LineGroup>())
        {
            Offsets[(int)group] = keys.Count;
            for (var i = 0; i < Counts[(int)group]; i++) keys.Add(new TextKey($"ped.{group.ToString().ToLowerInvariant()}.{i}"));
        }
        Keys = [.. keys];
    }

    public static IReadOnlyList<TextKey> All => Keys;

    public static TextKey Get(int index) => Keys[index];

    public static int Pick(LineGroup group, DeterministicRandom random) => Offsets[(int)group] + random.Below(Counts[(int)group]);
}
