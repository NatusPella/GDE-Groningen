using Gde.Launcher;

namespace Gde.Tests;

public static class CrashAdviceTests
{
    private static CrashCause Of(CrashFacts facts) => CrashAdvice.Classify(facts);

    private static int Status(uint status) => unchecked((int)status);

    [Test]
    public static void TellsWhatThePlayerCanSolve()
    {
        const string shaders = "ERROR: Couldn't create Vulkan compute pipelines (VkResult error -1000012000).";
        Check.Equal(CrashCause.VideoDriver, Of(new(Status(0xC0000005), shaders)));
        Check.Equal(CrashCause.NoGraphics, Of(new(Status(0xC0000005), shaders, OpenGl: true)));
        Check.Equal(CrashCause.NoGraphics, Of(new(1, "Your video card drivers seem not to support the required OpenGL 3.3 version.")));
        Check.Equal(CrashCause.Memory, Of(new(Status(0xC000012D))));
        Check.Equal(CrashCause.Memory, Of(new(1, "Couldn't create Vulkan graphics pipelines (VkResult error -2).")));
        Check.Equal(CrashCause.DiskFull, Of(new(1, FreeBytes: 10_000_000)));
        Check.Equal(CrashCause.Damaged, Of(new(1, FilesMissing: true)));
        Check.Equal(CrashCause.Damaged, Of(new(Status(0xC0000135))));
        Check.Equal(CrashCause.Blocked, Of(new(StartError: 225)));
        Check.Equal(CrashCause.Blocked, Of(new(StartError: 5)));
        Check.Equal(CrashCause.NoWriteAccess, Of(new(1, CanWrite: false)));
        Check.Equal(CrashCause.Unsupported, Of(new(Status(0xC000001D))));
        Check.Equal(CrashCause.Unsupported, Of(new(StartError: 193)));
        // a crash without a telling line is for a report
        Check.Equal(CrashCause.Unknown, Of(new(Status(0xC0000005), "Godot Engine v4.8", FreeBytes: 5_000_000_000)));
    }

    [Test]
    public static void SendsOnlyScrubbedErrorLines()
    {
        var log = string.Join('\n',
            "Godot Engine v4.8",
            "Vulkan 1.0.24 - Forward+ - Using Device #0: Videokaart",
            "Sessie van Iemand gestart",
            "ERROR: Kan C:" + @"\Users\" + @"proefpersoon\spel\data niet lezen.",
            "   at: proef (core/io/file.cpp:10)",
            "System.IO.IOException: 'geheim' van proefpersoon");
        var lines = CrashAdvice.Excerpt(log, ["proefpersoon"]);
        var all = string.Join('\n', lines);
        Check.Equal(5, lines.Count);
        Check.That(!all.Contains("proefpersoon") && !all.Contains("geheim") && !all.Contains("Iemand") && !all.Contains(@"C:\"), all);
        Check.Equal("Videokaart", CrashAdvice.Gpu(log));
    }
}
