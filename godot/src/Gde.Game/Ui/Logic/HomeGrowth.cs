namespace Gde.Ui;

/// <summary>One thing that appears at home once the story got that far (homegrowth.js).</summary>
public readonly record struct GrowthItem(string Id, string After);

/// <summary>The home grows with the story: a bare flat, done up, the key of the farm and at the end a wall of the summer.</summary>
public static class HomeGrowth
{
    public static readonly GrowthItem[] Items =
    [
        new("cabinet", "M03"), new("beppe", "N3"), new("farmkey", "A1"), new("harvest", "A1"), new("wall", "F5"), new("chairs", "F5"),
    ];

    public static IEnumerable<string> Shown(Func<string, bool> done) => Items.Where(i => done(i.After)).Select(i => i.Id);
}
