using System.Globalization;

namespace Gde.Ui;

/// <summary>Dutch notation (ui-taal.md), without depending on the culture data of the machine.</summary>
public static class UiFormat
{
    private static readonly NumberFormatInfo Dutch = new() { NumberGroupSeparator = ".", NumberDecimalSeparator = "," };

    public static string Money(long amount) => (amount < 0 ? "-€" : "€") + Math.Abs(amount).ToString("#,0", Dutch);

    public static string Clock(double minutes)
    {
        var m = (int)minutes % (24 * 60);
        if (m < 0) m += 24 * 60;
        return $"{m / 60:00}:{m % 60:00}";
    }

    public static string Distance(double metres) => metres < 1000
        ? $"{Math.Round(metres / 10) * 10:0} m"
        : (metres / 1000).ToString("0.0", Dutch) + " km";

    public static string Date(DateTimeOffset local) => local.ToString("dd-MM-yyyy HH:mm", CultureInfo.InvariantCulture);
}
