using Gde.Core;
using Gde.Story;

namespace Gde.Wardrobe;

/// <summary>
/// What the story puts on a player (game/js/shops.js syncHeistOutfit, heist.js wearOveralls): the bought black for the
/// night at the museum (M06), and the cleaners' overalls when the group goes in dressed as cleaners. Per player; a guest
/// who joins the night gets the overalls too.
/// </summary>
public sealed class StoryOutfitSystem(StorySystem story, WardrobeSystem wardrobe) : ISystem
{
    private const string Black = "incognito", Overalls = "schoonmaakpak";

    public string Key => "wardrobe.story";

    public void Tick(SimContext context)
    {
        if (context.Tick % 30 != 0) return;
        var players = context.Players;
        for (var i = 0; i < players.Count; i++)
        {
            if (!players[i].Connected) continue;
            var id = players[i].Id;
            var run = story.MissionOf(id) is { Ended: false } m ? m : null;
            var step = run?.Step.Id ?? story.CurrentStep(id)?.Id;
            var want = run is not null && step == HeistPlan.Mission && run.HasTag("vermomd") ? Overalls
                : step == HeistPlan.Mission && wardrobe.OwnsSet(id, Black) ? Black
                : null;
            var now = wardrobe.StoryLook(id);
            // somebody else's look is left alone
            if (now == want || now is not (null or Black or Overalls)) continue;
            context.Publish(new StoryLookForced(id, want));
        }
    }
}
