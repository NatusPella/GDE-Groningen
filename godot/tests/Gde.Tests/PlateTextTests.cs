using Gde.Linked.VehicleModels;

namespace Gde.Tests;

public static class PlateTextTests
{
    [Test]
    public static void PlatesAreInventedAndTheSameForEveryScreen()
    {
        for (var i = 0; i < PlateText.Count; i++)
        {
            var text = PlateText.Text(i);
            Check.That(System.Text.RegularExpressions.Regex.IsMatch(text, "^[A-Z]{2}-[0-9]{3}-[A-Z]$"), text);
            // no real Dutch plate has two vowels
            Check.That(text.Count(c => "AEIOU".Contains(c)) >= 2, text);
        }
        Check.Equal(PlateText.IndexOf(4711), PlateText.IndexOf(4711));
        Check.That(Enumerable.Range(1, 200).Select(i => PlateText.IndexOf(i)).Distinct().Count() > 10, "spread over the atlas");
    }
}
