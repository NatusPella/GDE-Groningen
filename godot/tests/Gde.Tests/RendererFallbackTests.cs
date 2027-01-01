using Gde.Launcher;

namespace Gde.Tests;

/// <summary>The fall back to OpenGL on an old video driver (#2047).</summary>
public static class RendererFallbackTests
{
    private const string Refused = "ERROR: Couldn't create Vulkan compute pipelines (VkResult error -1000012000).\n";

    [Test]
    public static void OnlyVulkanFromBeforeOnePointOneIsTooOld()
    {
        foreach (var old in (string[])["1.0.24", "1.0.0"]) Check.That(RendererFallback.TooOld(old), old);
        foreach (var fine in (string[])["1.1.0", "1.4.357", "3.3.0 NVIDIA 621.47", "", "onbekend"]) Check.That(!RendererFallback.TooOld(fine), fine);
    }

    [Test]
    public static void APipelineTheDriverRefusesCountsAndALackOfMemoryDoesNot()
    {
        Check.That(RendererFallback.PipelinesFailed("Vulkan 1.0.24 - Forward+\n" + Refused), "compute");
        Check.That(RendererFallback.PipelinesFailed("Couldn't create Vulkan graphics pipelines (VkResult error -1000012000)."), "graphics");
        Check.That(!RendererFallback.PipelinesFailed("Couldn't create Vulkan graphics pipelines (VkResult error -2)."), "memory");
        Check.That(!RendererFallback.PipelinesFailed("Vulkan 1.4.357 - Forward+"), "nothing wrong");
    }

    [Test]
    public static void AutomaticSwitchesOnAnOldDriverOrARealFailure()
    {
        var none = new RendererState();
        Check.Equal(RendererSwitchReason.Broken, RendererFallback.Decide(RendererChoice.Auto, "1.0.24", false, none));
        Check.Equal(RendererSwitchReason.Broken, RendererFallback.Decide(RendererChoice.Auto, "1.3.0", true, none));
        Check.Equal(RendererSwitchReason.Broken, RendererFallback.Decide(RendererChoice.Auto, "1.3.0", false, new RendererState(Failed: true)));
        Check.Equal(RendererSwitchReason.None, RendererFallback.Decide(RendererChoice.Auto, "1.3.0", false, none));
    }

    [Test]
    public static void ForcingVulkanNeverLocksAPlayerOut()
    {
        var none = new RendererState();
        Check.Equal(RendererSwitchReason.None, RendererFallback.Decide(RendererChoice.Vulkan, "1.0.24", false, none));
        Check.Equal(RendererSwitchReason.Broken, RendererFallback.Decide(RendererChoice.Vulkan, "1.0.24", true, none));
        Check.Equal(RendererSwitchReason.Chosen, RendererFallback.Decide(RendererChoice.OpenGl, "1.4.0", false, none));
    }

    [Test]
    public static void ANewDriverGivesVulkanAnotherChanceOnlyWhenTheGameChose()
    {
        var kept = new RendererState(OpenGl: true, Driver: "nvidia 376.1");
        Check.That(RendererFallback.DriverChanged(RendererChoice.Auto, kept, "nvidia 425.31"), "newer");
        Check.That(!RendererFallback.DriverChanged(RendererChoice.Auto, kept, "nvidia 376.1"), "same");
        Check.That(!RendererFallback.DriverChanged(RendererChoice.Auto, kept, ""), "unknown");
        Check.That(!RendererFallback.DriverChanged(RendererChoice.OpenGl, kept, "nvidia 425.31"), "chosen by the player");
    }

    [Test]
    public static void TheFileSaysOpenGlOnlyWhenAskedAndReadsBack()
    {
        var folder = Directory.CreateTempSubdirectory("gde-renderer-");
        try
        {
            var path = Path.Combine(folder.FullName, RendererFallback.FileName);
            Check.Equal(new RendererState(), RendererFallback.Load(path));
            var kept = new RendererState(OpenGl: true, Driver: "nvidia 376.1");
            Check.That(RendererFallback.Save(path, kept), "written");
            Check.Equal(kept, RendererFallback.Load(path));
            var failed = new RendererState(Driver: "x", Failed: true);
            RendererFallback.Save(path, failed);
            Check.That(!File.ReadAllText(path).Contains("[rendering]"), "a failure alone does not choose OpenGL");
            Check.Equal(failed, RendererFallback.Load(path));
            RendererFallback.Forget(path);
            Check.That(!File.Exists(path), "gone");
        }
        finally
        {
            folder.Delete(true);
        }
    }

    [Test]
    public static void TheEngineReadsTheFileTheFallbackWrites()
    {
        var project = File.ReadAllText(Path.Combine(RulesSource.Godot, "src", "Gde.Game", "project.godot"));
        Check.That(project.Contains($"config/project_settings_override=\"user://{RendererFallback.FileName}\""), "project.godot");
    }
}
