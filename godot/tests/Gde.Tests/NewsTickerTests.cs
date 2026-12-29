using Gde.Services;

namespace Gde.Tests;

public static class NewsTickerTests
{
    [Test]
    public static void NewsKeepsItsDistance()
    {
        var news = new NewsTicker();
        Check.That(news.Report(NewsKind.Bridge, "a", 0) is not null, "the first line");
        Check.That(news.Report(NewsKind.Overval, "a", 5) is null, "too soon");
        Check.That(news.Report(NewsKind.Achtervolging, "a", 20) is not null, "a chase breaks in");
        Check.That(news.Report(NewsKind.Achtervolging, "a", 80) is null, "that kind rests");
    }
}
