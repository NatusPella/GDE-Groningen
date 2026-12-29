using Gde.Core;
using Gde.Story;

namespace Gde.Game.Ui.Shops;

public sealed partial class ShopBook
{
    /// <summary>What the story asks this player to get, or nothing.</summary>
    public Func<PlayerId, StoryShopNeed.Need?>? StoryNeed { get; init; }

    /// <summary>Puts what counts for the mission on top, badges it, and says what the rest does not do.</summary>
    private Line? MarkStory(PlayerId player, string shop, List<Section> sections)
    {
        if (StoryNeed?.Invoke(player) is not { } need || need.Shop != shop) return null;
        if (!need.Bicycle) return Line.Of("shops.story.visit");
        var picked = new List<Entry>();
        for (var s = 0; s < sections.Count; s++)
        {
            var rest = new List<Entry>();
            foreach (var entry in sections[s].Entries)
                if (Catalog.Vehicles.TryGetValue(entry.Id, out var def) && def.Kind == "bike")
                    picked.Add(entry with { Chip = Line.Of("shops.story.needed") });
                else rest.Add(entry with { Chip = entry.Chip ?? Line.Of("shops.story.notCounted") });
            sections[s] = sections[s] with { Entries = rest };
        }
        sections.RemoveAll(s => s.Entries.Count == 0);
        if (picked.Count > 0) sections.Insert(0, new Section(Line.Of("shops.story.section"), picked.OrderBy(e => Catalog.Vehicles[e.Id].Price).ToList()));
        return Line.Of("shops.story.bike");
    }
}
