namespace Gde.Tests;

/// <summary>The key of the baked tiles (ADR 0125): what the baker compiles and the data it declares, nothing else.</summary>
public static class BakeInputTests
{
    private static string Baker() => Path.Combine(ActivityBed.Root(), "tools", "Gde.Baker");

    [Test]
    public static void TheBakerReachesDataSrcOnlyThroughDataSrc()
    {
        var around = Directory.EnumerateFiles(Baker(), "*.cs", SearchOption.AllDirectories)
            .Where(f => Path.GetFileName(f) != "DataSrc.cs" && !f.Contains(Path.DirectorySeparatorChar + "obj" + Path.DirectorySeparatorChar))
            .Where(f => File.ReadAllText(f) is var code && (code.Contains("\"data-src\"", StringComparison.Ordinal) || code.Contains("SharedData.", StringComparison.Ordinal)))
            .Select(Path.GetFileName).ToList();
        Check.That(around.Count == 0, $"data-src past DataSrc, so not in the key of the tiles: {string.Join(", ", around)}");
    }

    [Test]
    public static void OnlyDeclaredDataIsReadable()
    {
        Check.That(Gde.Baker.DataSrc.IsDeclared("places/facilities.json"), "a file in a declared folder");
        Check.That(Gde.Baker.DataSrc.IsDeclared("shared/data"), "a declared folder itself");
        Check.That(Gde.Baker.DataSrc.IsDeclared("shared/stad.json"), "a declared file");
        Check.That(!Gde.Baker.DataSrc.IsDeclared("shared/storydata/story.json"), "a file that is not declared");
    }

    [Test]
    public static void TheBakerDoesNotReferenceTheSimulation()
    {
        // not needed for the key to be right (MSBuild says what is in it), but a reference would bake every change again
        var project = File.ReadAllText(Path.Combine(Baker(), "Gde.Baker.csproj"));
        Check.That(!project.Contains("Gde.Simulation", StringComparison.Ordinal), "the baker references Gde.Simulation");
    }
}
