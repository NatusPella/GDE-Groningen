using Gde.Cutscenes;

namespace Gde.Tests;

public static class SpokenLinesTests
{
    /// <summary>#1341: one press moves on one line, the scene does not go at once.</summary>
    [Test]
    public static void APressSkipsOneLine()
    {
        var lines = SpokenLines.Start();
        Check.Equal(0, lines.Step(0.02, 3, _ => 5), "the first line");
        Check.Equal(-1, lines.Step(1, 3, _ => 5), "still up");
        lines.Hurry();
        Check.Equal(1, lines.Step(0.02, 3, _ => 5), "the next line");
        lines.Hurry();
        Check.Equal(2, lines.Step(0.02, 3, _ => 5), "the last line");
        Check.Equal(3, lines.Step(5.1, 3, _ => 5), "over");
    }
}
