using Gde.Economy;

namespace Gde.Tests;

public static class PlateRulesTests
{
    [Test]
    public static void APlateIsInventedShortAndClean()
    {
        Check.Equal("TAMMO 1", PlateRules.Clean("  tammo   1! "));
        Check.Equal("ABCDEFGH", PlateRules.Clean("abcdefghij"));
        Check.Equal("", PlateRules.Clean("12-AB-34"));
        Check.Equal("", PlateRules.Clean("b m w"));
    }
}
