using Gde.Linked.Release;

namespace Gde.Tests;

public static class InviteLinkTests
{
    [Test]
    public static void OnlyTheExactShapeIsRead()
    {
        Check.Equal("ABCDE-FGH23", InviteLink.Parse("gde://join?kamer=abcde-fgh23"));
        Check.Equal("ABCDE-FGH23", InviteLink.Parse(" gde://join/?kamer=ABCDEFGH23 "));
        Check.Equal("gde://join?kamer=ABCDE-FGH23", InviteLink.Make("ABCDEFGH23"));
        foreach (var bad in (string?[])[null, "", "gde://join", "gde://join?kamer=ABCDE-FGH2", "gde://join?kamer=ABCDE-FGH2O", "gde://other?kamer=ABCDEFGH23",
            "gde://join:80?kamer=ABCDEFGH23", "gde://a@join?kamer=ABCDEFGH23", "gde://join/x?kamer=ABCDEFGH23", "gde://join?kamer=ABCDEFGH23&host", "http://join?kamer=ABCDEFGH23",
            "gde://join?kamer=ABCDEFGH23\" --host", "gde://join?kamer=ABCDEFGH23" + new string('A', 300)])
            Check.That(InviteLink.Parse(bad) is null, bad ?? "null");
    }

    [Test]
    public static void ALinkAddsNoOptions()
    {
        Check.That(InviteLink.Started(["gde://join?kamer=ABCDEFGH23", "--host"], out var code) && code == "ABCDE-FGH23", "linked");
        Check.That(InviteLink.Started(["gde://nonsense"], out code) && code is null, "a bad link still drops the rest");
        Check.That(!InviteLink.Started(["--host", "--name=x"], out _), "plain");
    }

    [Test]
    public static void ThePlatformsRegisterForThisUserOnly()
    {
        Check.That(InviteLink.DesktopEntry("/home/x/spel/GDE Groningen")!.Contains("Exec=\"/home/x/spel/GDE Groningen\" ++ %u"), "exec");
        Check.That(InviteLink.DesktopEntry("/tmp/a\"b") is null, "quote");
        // read as text: no test touches a registry
        var installer = File.ReadAllText(Path.Combine(RulesSource.Godot, "installer", "gde.iss"));
        var registry = installer.Split('\n').Where(l => l.StartsWith("Root:", StringComparison.Ordinal)).ToList();
        Check.That(registry.Count == 3 && registry.All(l => l.StartsWith("Root: HKCU; Subkey: \"Software\\Classes\\gde", StringComparison.Ordinal)), "current user only");
        Check.That(registry[2].Contains("++ \"\"%1\"\""), "the link comes after the user separator");
        Check.That(File.ReadAllText(Path.Combine(RulesSource.Godot, "src", "Gde.Game", "export_presets.cfg")).Contains("CFBundleURLSchemes"), "mac");
    }
}
