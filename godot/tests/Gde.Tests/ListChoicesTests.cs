using Gde.Net.Online;

namespace Gde.Tests;

public static class ListChoicesTests
{
    private static ListedSession Row(string id, string name, int players) => new(id, name, players, 4, "1", "k");

    [Test]
    public static void FavouritesComeFirstAndHiddenRowsGo()
    {
        var choices = new ListChoices();
        ListedSession a = Row("a", "Aad", 4), b = Row("b", "Bo", 2), c = Row("c", "Cas", 3);
        Check.Equal("b", choices.Arrange([a, b, c])[0].Id);
        choices.ToggleFavourite(c);
        Check.Equal("c", choices.Arrange([a, b, c])[0].Id);
        choices.Hide(c);
        Check.Equal(2, choices.Arrange([a, b, c]).Count);
        choices.NextOrder();
        Check.Equal("a", choices.Arrange([a, b])[0].Id);
    }
}
