using Gde.Linked.Settings;
using Gde.Settings;

namespace Gde.Tests;

public static class UpscalingTests
{
    private static readonly UpscaleMachine Desktop = new(Rich: true, MetalFxSpatial: false, MetalFxTemporal: false);
    private static readonly UpscaleMachine Mac = Desktop with { MetalFxSpatial = true, MetalFxTemporal = true };

    private static UpscaleMethod Of(Upscaler choice, UpscaleMachine machine, double scale) => new Upscaling().Update(choice, machine, scale);

    [Test]
    public static void FastAndSharpTakeTheSystemsOwnWhereThereIsOne()
    {
        foreach (var scale in new[] { 0.6, 1.0 })
        {
            Check.Equal(UpscaleMethod.Fsr1, Of(Upscaler.Fsr1, Desktop, scale));
            Check.Equal(UpscaleMethod.Fsr2, Of(Upscaler.Fsr2, Desktop, scale));
            Check.Equal(UpscaleMethod.MetalFxSpatial, Of(Upscaler.Fsr1, Mac, scale));
            Check.Equal(UpscaleMethod.MetalFxTemporal, Of(Upscaler.Fsr2, Mac, scale));
            Check.Equal(UpscaleMethod.Bilinear, Of(Upscaler.Off, Mac, scale));
        }
    }

    [Test]
    public static void AutomaticOnlyActsWhenTheWorldIsDrawnSmaller()
    {
        var upscaling = new Upscaling();
        Check.Equal(UpscaleMethod.Bilinear, upscaling.Update(Upscaler.Auto, Desktop, 1));
        Check.Equal(UpscaleMethod.Fsr1, upscaling.Update(Upscaler.Auto, Desktop, 0.95));
        Check.Equal(UpscaleMethod.Fsr1, upscaling.Method);
        Check.Equal(UpscaleMethod.Bilinear, upscaling.Update(Upscaler.Auto, Desktop, 1));
        Check.Equal(UpscaleMethod.MetalFxSpatial, Of(Upscaler.Auto, Mac, 0.7));
    }

    [Test]
    public static void TheSimpleRendererOnlyStretches()
    {
        foreach (var choice in Enum.GetValues<Upscaler>())
            Check.Equal(UpscaleMethod.Bilinear, Of(choice, Desktop with { Rich = false }, 0.6));
    }

    [Test]
    public static void ANewPlayerGetsAutomaticAndAChoiceStays()
    {
        Check.Equal(Upscaler.Auto, new GameSettings().Upscaling);
        var path = Path.Combine(Directory.CreateTempSubdirectory("gde-upscaling").FullName, "settings.json");
        try
        {
            foreach (var chosen in new[] { Upscaler.Off, Upscaler.Fsr1, Upscaler.Fsr2 })
            {
                File.WriteAllText(path, $$"""{"Upscaling":"{{chosen}}"}""");
                Check.Equal(chosen, new SettingsStore(path).Current.Upscaling);
            }
        }
        finally
        {
            Directory.Delete(Path.GetDirectoryName(path)!, true);
        }
    }
}
