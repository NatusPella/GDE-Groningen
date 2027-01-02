using Gde.Settings;

namespace Gde.Tests;

public static class EightSamplesTests
{
    [Test]
    public static void FromMiddelWithEdgesAtExtra()
    {
        var before = EightSamples.Machine;
        try
        {
            EightSamples.Machine = null;
            Check.That(EightSamples.Why(EdgeMode.Extra, GraphicsLevel.Middel) is null, "Middel");
            Check.That(EightSamples.Why(EdgeMode.Extra, GraphicsLevel.Ultra) is null, "Ultra");
            Check.Equal("ui.why.low_graphics", EightSamples.Why(EdgeMode.Extra, GraphicsLevel.Laag), "Laag");
            Check.Equal("ui.why.eight_edges", EightSamples.Why(EdgeMode.Off, GraphicsLevel.Hoog), "edges off");
            EightSamples.Machine = "ui.why.eight_memory";
            Check.Equal("ui.why.eight_memory", EightSamples.Why(EdgeMode.Extra, GraphicsLevel.Hoog), "little memory");
        }
        finally
        {
            EightSamples.Machine = before;
        }
    }

    [Test]
    public static void AnOlderSettingsFileGetsItAndAChoiceIsKept()
    {
        var path = Path.Combine(Directory.CreateTempSubdirectory("gde-msaa").FullName, "settings.json");
        File.WriteAllText(path, "{ \"Edges\": \"Extra\" }");
        Check.That(new SettingsStore(path).Current.Msaa8, "on for a file without the key");
        new SettingsStore(path).Set(s => s with { Msaa8 = false });
        Check.That(!new SettingsStore(path).Current.Msaa8, "off stays off");
    }
}
