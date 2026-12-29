using Gde.Net;

namespace Gde.Tests;

public static class ReleaseVersionTests
{
    [Test]
    public static void APackageSaysWhatItsVersionFileSays() => InFolder(root =>
    {
        File.WriteAllText(Path.Combine(root, "VERSION"), "1.2.3\n");
        Check.Equal("1.2.3", ReleaseVersion.Read(root));
    });

    [Test]
    public static void TheRepositoryFollowsTheDesktopRelease() => InFolder(root =>
    {
        var desktop = Directory.CreateDirectory(Path.Combine(root, "..", "desktop")).FullName;
        File.WriteAllText(Path.Combine(desktop, "package.json"), """{ "version": "0.74.1" }""");
        Check.Equal("0.74.1", ReleaseVersion.Read(root));
    });

    [Test]
    public static void WithoutAReadableVersionItIsADevelopmentBuild() => InFolder(root =>
    {
        Check.Equal(ReleaseVersion.Unknown, ReleaseVersion.Read(root));
        File.WriteAllText(Path.Combine(root, "VERSION"), "nieuw");
        Check.Equal(ReleaseVersion.Unknown, ReleaseVersion.Read(root));
    });

    private static void InFolder(Action<string> test)
    {
        var folder = Directory.CreateTempSubdirectory("gde-version");
        try
        {
            test(folder.CreateSubdirectory("godot").FullName);
        }
        finally
        {
            folder.Delete(true);
        }
    }
}
