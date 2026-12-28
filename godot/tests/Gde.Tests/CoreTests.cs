using Gde.Core;
using Gde.World;

namespace Gde.Tests;

public static class CoreTests
{
    [Test]
    public static void SaveAndLoadKeepPlayers()
    {
        var a = new Simulation(seed: 5);
        a.Join(new PlayerId(1), "een");
        a.Join(new PlayerId(2), "twee");
        a.Enqueue(new MoveCommand(new PlayerId(2), new WorldPos(10, 20), 1.5));
        a.Step();
        var b = new Simulation();
        b.Load(a.Save());
        Check.Equal(2, b.Players.Count);
        Check.Equal(new WorldPos(10, 20), b.Players[1].Position);
        Check.Equal(a.Random.State, b.Random.State);
    }

    [Test]
    public static void CityNavGraphHasCarAndFootEdges()
    {
        var graph = NavGraph.Load(Check.World());
        Check.That(graph.Edges.Count(e => e.Access.HasFlag(Access.Car)) > 1000, "too few car edges");
        Check.That(graph.Edges.Count(e => e.Access.HasFlag(Access.Foot)) > 1000, "too few foot edges");
    }
}

public static class RulesTests
{
    [Test]
    public static void NoCoopInNames()
    {
        var root = new DirectoryInfo(AppContext.BaseDirectory);
        while (root is not null && !File.Exists(Path.Combine(root.FullName, "Directory.Build.props"))) root = root.Parent;
        Check.That(root is not null, "godot root not found");
        var offenders = Directory.EnumerateFiles(Path.Combine(root!.FullName, "src"), "*.cs", SearchOption.AllDirectories)
            .Where(f => !f.Contains($"{Path.DirectorySeparatorChar}obj{Path.DirectorySeparatorChar}"))
            .Where(f => File.ReadAllText(f).Replace("bioscoop", "").Contains("coop", StringComparison.OrdinalIgnoreCase))
            .ToList();
        Check.That(offenders.Count == 0, "say multiplayer: " + string.Join(", ", offenders));
    }
}
