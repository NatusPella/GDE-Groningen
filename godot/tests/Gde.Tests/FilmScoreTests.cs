using Gde.Linked.Audio;

namespace Gde.Tests;

public static class FilmScoreTests
{
    [Test]
    public static void ASilentFilmGetsAnExistingLoop()
    {
        var score = ScoreData.Parse(File.ReadAllText(Path.Combine(StoryRealWorldTests.Data(), "audio", "score.json")));
        Check.Equal("missie_caper", score.UnderFilm("M09.intro"));
        Check.Equal("thuis", score.UnderFilm("return.x"));
        Check.Equal((string?)null, score.UnderFilm("opening-1"));
        Check.That(score.Path(score.UnderFilm("K1")!) is not null, "a file for the loop");
    }
}
