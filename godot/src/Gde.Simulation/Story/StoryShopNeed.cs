using Gde.Core;

namespace Gde.Story;

/// <summary>
/// What the story wants a player to buy or visit a shop for right now (game/js/storyshop.js): a bicycle a step waits for,
/// or a stage that sends them into a shop. Only this player's own story decides it, also in multiplayer.
/// </summary>
public static class StoryShopNeed
{
    private const string Arrive = "arrive:shop:";

    public readonly record struct Need(string Shop, bool Bicycle);

    public static Need? For(StorySystem story, PlayerId player)
    {
        foreach (var run in new[] { story.MissionOf(player), story.ActivityOf(player) })
            if (run?.Current is { Signal: { } signal } && signal.StartsWith(Arrive, StringComparison.Ordinal))
                return new Need(signal[Arrive.Length..], false);
        return story.Missing(player) == "owns:bike" ? new Need("fietsen", true) : null;
    }
}
