using System.Globalization;
using Gde.Core;

namespace Gde.Tests;

public static class DutchCultureTests
{
    [Test]
    public static void HandBuiltCultureWritesAsNlNl()
    {
        var real = CultureInfo.GetCultureInfo("nl-NL");
        var built = DutchCulture.Build();
        var date = new DateTime(2026, 7, 4);
        Check.Equal(12345.678.ToString("0.0", real), 12345.678.ToString("0.0", built));
        Check.Equal(0.125.ToString("0.##", real), 0.125.ToString("0.##", built));
        Check.Equal(1234567.ToString("N0", real), 1234567.ToString("N0", built));
        Check.Equal(date.ToString("dddd d MMMM", real), date.ToString("dddd d MMMM", built));
    }
}
