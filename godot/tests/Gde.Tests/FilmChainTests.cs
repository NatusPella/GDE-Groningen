using Gde.Cutscenes;

namespace Gde.Tests;

/// <summary>Between two films of a chain the game is never given back (#2014).</summary>
public static class FilmChainTests
{
    [Test]
    public static void NextFilmInTheQueueFollowsAtOnce() =>
        Check.Equal(FilmChain.Step.Cut, FilmChain.After(filmReady: true, talkWaits: false, waited: 0, frames: 0));

    [Test]
    public static void FilmCuedAFewTicksLaterFindsTheScreenStillBlack()
    {
        // the story cues it only after this one is reported watched
        var frames = 0;
        for (; frames < 6; frames++) Check.Equal(FilmChain.Step.Hold, FilmChain.After(false, false, frames / 60.0, frames));
        Check.Equal(FilmChain.Step.Cut, FilmChain.After(true, false, frames / 60.0, frames));
    }

    [Test]
    public static void OneLongFrameDoesNotEndTheWait() =>
        Check.Equal(FilmChain.Step.Hold, FilmChain.After(false, false, waited: 2, frames: 1));

    [Test]
    public static void GameComesBackWhenNothingFollows() =>
        Check.Equal(FilmChain.Step.Leave, FilmChain.After(false, false, FilmChain.Grace, FilmChain.GraceFrames));

    [Test]
    public static void TalkInTheBarGivesTheGameBack() =>
        Check.Equal(FilmChain.Step.Leave, FilmChain.After(true, talkWaits: true, waited: 0, frames: 0));
}
