using Gde.Core;
using Gde.Story;

namespace Gde.Game;

public partial class Main
{
    private readonly Gde.Ui.StoryMail _mail = new();

    private int StoryStepIndex => _session.Story.CurrentStep(Me) is { } step ? _session.StoryContent.IndexOf(step.Id) : -1;

    /// <summary>True when this event is a message for this player: it is shown later, by <see cref="DeliverMail"/>.</summary>
    private bool HoldMail(IEvent happened)
    {
        if (happened is not StoryMessage message || message.Player != Me) return false;
        _mail.Offer(message, StoryStepIndex);
        return true;
    }

    // not over a film, a question or a menu
    private void DeliverMail(double delta)
    {
        var busy = !_ready || _loading is not null || _asking || (_director?.Filming ?? false) || (_hud?.MenuOpen ?? false);
        if (_mail.Step(delta, StoryStepIndex, busy) is { } message) Present(message);
    }
}
