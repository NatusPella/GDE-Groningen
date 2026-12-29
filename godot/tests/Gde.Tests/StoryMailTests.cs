using Gde.Core;
using Gde.Story;
using Gde.Ui;

namespace Gde.Tests;

public static class StoryMailTests
{
    private static StoryMessage Say(string id) => new(new PlayerId(1), new TextKey("speaker.tammo"), new TextKey(id));

    [Test]
    public static void MessagesWaitUntilThePlayerIsFree()
    {
        var mail = new StoryMail();
        mail.Offer(Say("a"), 0);
        mail.Offer(Say("b"), 0);
        Check.That(mail.Step(60, 0, true) is null, "delivered while busy");
        Check.Equal("a", mail.Step(0.1, 0, false)!.Text.Id);
        Check.That(mail.Step(1, 0, false) is null, "two messages at once");
        Check.Equal("b", mail.Step(StoryMail.GapSeconds, 0, false)!.Text.Id);
    }

    [Test]
    public static void AMessageWhoseMomentPassedIsDropped()
    {
        var mail = new StoryMail();
        mail.Offer(Say("old"), 0);
        Check.That(mail.Step(StoryMail.LifeSeconds + 1, 0, false) is null, "too old");
        mail.Offer(Say("step"), 0);
        Check.That(mail.Step(1, 1, false) is null, "the story moved on");
        Check.Equal(0, mail.Count);
    }
}
