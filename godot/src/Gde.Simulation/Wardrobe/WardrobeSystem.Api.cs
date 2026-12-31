using System.Globalization;
using System.Text.Json.Nodes;
using Gde.Core;

namespace Gde.Wardrobe;

// What menus, renderer and network read; and saving.
public sealed partial class WardrobeSystem
{
    public Hero HeroOf(PlayerId player) => Get(player).Hero;
    public IReadOnlyCollection<string> Owned(PlayerId player) => Get(player).Closet.Owned;
    public IReadOnlyList<Preset?> Presets(PlayerId player) => Get(player).Closet.Presets;
    public int Bought(PlayerId player) => Get(player).Bought;
    public bool Created(PlayerId player, Hero hero) => Get(player).Closets[(int)hero].Created;
    public Appearance AppearanceOf(PlayerId player) => Get(player).Closet.Appearance;

    /// <summary>The set the story has this player in, or null.</summary>
    public string? StoryLook(PlayerId player) => Get(player).Story;

    /// <summary>Whether every piece of this character's set with this key is in the wardrobe.</summary>
    public bool OwnsSet(PlayerId player, string key)
    {
        var s = Get(player);
        return catalog.SetFor(s.Hero, key) is { } set && Array.TrueForAll(set.Pieces, s.Closet.Owned.Contains);
    }

    /// <summary>
    /// What one of the two characters of this player wears: the one being played as it is seen now, the other one
    /// (the companion) in the clothes of their own closet.
    /// </summary>
    public IReadOnlyDictionary<string, string> WornBy(PlayerId player, Hero hero) =>
        Get(player) is var s && s.Hero == hero ? Seen(s, ownScreen: true) : s.Closets[(int)hero].OwnOutfit();

    public Appearance AppearanceOf(PlayerId player, Hero hero) => Get(player).Closets[(int)hero].Appearance;

    /// <summary>The own clothes, hair and body, whatever lies over them.</summary>
    public IReadOnlyDictionary<string, string> OwnOutfit(PlayerId player) => Get(player).Closet.OwnOutfit();

    /// <summary>What is seen: the temporary outfit first, then the story look, then the own clothes.</summary>
    public IReadOnlyDictionary<string, string> EffectiveWorn(PlayerId player) => Seen(Get(player), ownScreen: true);

    /// <summary>A number that changes when <see cref="EffectiveWorn"/> does. The police ask for it in the tick, so
    /// in one's own clothes it is made without building the outfit.</summary>
    public int LookHash(PlayerId player)
    {
        var s = Get(player);
        var hash = 17;
        if (s.Temporary?.Worn is null && s.Story is null)
        {
            var closet = s.Closet;
            foreach (var (slot, piece) in closet.Worn)
                if (slot != ClothingRules.Hair && slot != ClothingRules.Body) hash ^= Pair(slot, piece);
            return hash ^ Pair(ClothingRules.Hair, closet.Hair) ^ Pair(ClothingRules.Body, closet.Body);
        }
        foreach (var (slot, piece) in EffectiveWorn(player)) hash ^= Pair(slot, piece);
        return hash;
    }

    private static int Pair(string slot, string piece) =>
        HashCode.Combine(slot.GetHashCode(StringComparison.Ordinal), piece.GetHashCode(StringComparison.Ordinal));

    private Dictionary<string, string> Seen(State s, bool ownScreen)
    {
        var closet = s.Closet;
        Dictionary<string, string>? over = s.Temporary?.Worn;
        // only disguises travel to other players; other story looks are a costume on the own screen (#1474)
        if (over is null && s.Story is { } key && (ownScreen || catalog.Data.Disguises.Contains(key)) && catalog.SetFor(s.Hero, key) is { } set)
        {
            over = new Dictionary<string, string>(catalog.Data.DefaultWorn[s.Hero.Id()], StringComparer.Ordinal);
            foreach (var p in set.Pieces) over[catalog.SlotOf(p)!] = p;
        }
        if (over is null) return closet.OwnOutfit();
        return new Dictionary<string, string>(over, StringComparer.Ordinal) { [ClothingRules.Hair] = closet.Hair, [ClothingRules.Body] = closet.Body };
    }

    /// <summary>The outfit code others see. Show the player's own figure when Codes.IsStartOutfit says so.</summary>
    public string OutfitCode(PlayerId player) => Codes.EncodeOutfit(catalog, Seen(Get(player), ownScreen: false));

    /// <summary>Null until the character was made in the creator.</summary>
    public string? AppearanceCode(PlayerId player) =>
        Get(player).Closet is { Created: true } closet ? Codes.EncodeAppearance(catalog, closet.Appearance) : null;

    public int Stealth(PlayerId player) => ClothingRules.Stealth(catalog, Get(player).Hero, EffectiveWorn(player));

    /// <summary>Hair the player may pick at home: had before, the default, and what is on the head now.</summary>
    public IReadOnlyList<string> OwnedHairStyles(PlayerId player)
    {
        var s = Get(player);
        var basis = catalog.Appearance.Defaults[s.Hero.Id()]["haarstijl"];
        var now = s.Closet.Hair.Split('.')[0];
        return catalog.Appearance.HairStyles.Where(x => x == basis || x == now || s.Closet.HairStyles.Contains(x)).ToList();
    }

    public IReadOnlyList<string> OwnedHairColors(PlayerId player)
    {
        var s = Get(player);
        var basis = catalog.Appearance.Defaults[s.Hero.Id()]["haarkleur"];
        var now = s.Closet.Hair.Split('.')[1];
        return catalog.Appearance.HairColors.Select(c => c.Id).Where(x => x == basis || x == now || s.Closet.HairColors.Contains(x)).ToList();
    }

    public IReadOnlyList<string> Stock(string shop) => ShopStock.Shelves(catalog, shop, day(), neighbourhoodOf?.Invoke(shop));
    /// <summary>The one or two departments of this shop.</summary>
    public IReadOnlyList<string> ShopStyles(string shop) => ShopStock.Profiles(catalog, shop, neighbourhoodOf?.Invoke(shop));

    /// <summary>The department that is cheaper in this shop today, or null.</summary>
    public string? SaleToday(string shop) =>
        ShopStock.SaleProfile(catalog, day()) is { } sale && ShopStyles(shop).Contains(sale) ? sale : null;

    public int Price(string piece, string shop) => ShopStock.Price(catalog, piece, shop, day(), neighbourhoodOf?.Invoke(shop));
    public int SetPrice(PlayerId player, SetDef set) => ShopStock.SetPrice(catalog, set, Get(player).Closet.Owned);

    public FittingRoom OpenFittingRoom(PlayerId player, string shop) => FittingRoom.Open(HeroOf(player), shop, EffectiveWorn(player));

    /// <summary>Seconds left to undo the last purchase, 0 when there is nothing to undo.</summary>
    public double UndoSecondsLeft(PlayerId player, long tick) =>
        _players.GetValueOrDefault(player)?.Open is { } open && open.Deadline > tick ? (open.Deadline - tick) * Simulation.TickSeconds : 0;

    /// <summary>Takes over the clothing and appearance blocks of a JavaScript save, and the set ids of even older ones.</summary>
    public void ImportJavaScript(PlayerId player, JsonNode? clothing, JsonNode? appearance, IReadOnlyList<string>? oldSets = null)
    {
        var s = _players[player] = new State(catalog);
        foreach (var hero in new[] { Hero.Tammo, Hero.Anita })
        {
            var closet = s.Closets[(int)hero];
            closet.Read(catalog, hero, clothing?[hero.Id()]);
            closet.ReadAppearance(catalog, hero, appearance?[hero.Id()]);
            if (clothing?[hero.Id()] is null)
                foreach (var id in oldSets ?? [])
                    if (catalog.Set(id) is { } set && set.Character == hero.Id()) closet.Owned.UnionWith(set.Pieces);
        }
        if (clothing?["story"] is JsonValue v && v.TryGetValue(out string? story)) s.Story = story;
        if (clothing?["bought"] is JsonValue b && b.TryGetValue(out int bought)) s.Bought = Math.Max(0, bought);
    }

    /// <summary>
    /// The wardrobe of an old game, next to what this game already has: nothing owned is lost, and what is worn here
    /// stays worn once the player has changed it.
    /// </summary>
    public void ImportOldGame(PlayerId player, JsonNode? clothing, JsonNode? appearance, IReadOnlyList<string> oldSets, bool anita)
    {
        _players.Remove(player, out var before);
        ImportJavaScript(player, clothing, appearance, oldSets);
        var s = _players[player];
        s.Hero = anita ? Hero.Anita : Hero.Tammo;
        if (before is null) return;
        var fresh = new State(catalog);
        foreach (var hero in new[] { Hero.Tammo, Hero.Anita })
        {
            Closet old = before.Closets[(int)hero], now = s.Closets[(int)hero], untouched = fresh.Closets[(int)hero];
            now.Owned.UnionWith(old.Owned);
            now.HairStyles.UnionWith(old.HairStyles);
            now.HairColors.UnionWith(old.HairColors);
            if (old.Hair != untouched.Hair) now.Hair = old.Hair;
            if (old.Worn.Count != untouched.Worn.Count || old.Worn.Any(w => untouched.Worn.GetValueOrDefault(w.Key) != w.Value)) now.Worn = old.Worn;
            if (old.Created) (now.Appearance, now.Created) = (old.Appearance, true);
        }
        s.Story ??= before.Story;
        s.Bought = Math.Max(s.Bought, before.Bought);
    }

    public JsonNode Save()
    {
        var players = new JsonObject();
        foreach (var (player, s) in _players.OrderBy(p => p.Key.Value))
        {
            var clothing = new JsonObject { ["story"] = s.Story, ["bought"] = s.Bought };
            var appearance = new JsonObject();
            foreach (var hero in new[] { Hero.Tammo, Hero.Anita })
            {
                var closet = s.Closets[(int)hero];
                clothing[hero.Id()] = closet.Write();
                if (closet.Created) appearance[hero.Id()] = closet.WriteAppearance();
            }
            var saved = new JsonObject { ["hero"] = s.Hero.Id(), ["kleding"] = clothing, ["uiterlijk"] = appearance };
            // hair bought at the barber that never went to settling still belongs to the wardrobe
            if (s.Open is { } open)
                saved["open"] = new JsonObject
                {
                    ["hero"] = open.Hero.Id(), ["hair"] = open.Hair,
                    ["pieces"] = new JsonArray(open.Pieces.Select(p => (JsonNode)JsonValue.Create(p)!).ToArray()),
                };
            players[player.Value.ToString(CultureInfo.InvariantCulture)] = saved;
        }
        return players;
    }

    public void Adopt(PlayerId player, JsonObject share) => Read(player, JsonNode.Parse(share.ToJsonString())!.AsObject());

    private void Read(PlayerId player, JsonObject saved)
    {
        ImportJavaScript(player, saved["kleding"], saved["uiterlijk"]);
        var s = _players[player];
        s.Hero = saved["hero"]?.ToString() == "anita" ? Hero.Anita : Hero.Tammo;
        if (saved["open"] is JsonObject open)
            s.Open = new Purchase(open["hero"]?.ToString() == "anita" ? Hero.Anita : Hero.Tammo, 0, 0,
                (open["pieces"] as JsonArray)?.Select(p => p!.ToString()).ToList() ?? [],
                open["hair"]?.ToString() is { } hair && catalog.ParseHair(hair) is not null ? hair : null, [], "");
    }

    public void Load(JsonNode data)
    {
        _players.Clear();
        _shifts.Clear();
        foreach (var (key, value) in JsonNode.Parse(data.ToJsonString())!.AsObject())
        {
            if (!int.TryParse(key, CultureInfo.InvariantCulture, out var id) || value is not JsonObject saved) continue;
            Read(new PlayerId(id), saved);
        }
    }
}
