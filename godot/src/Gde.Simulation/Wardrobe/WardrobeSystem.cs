using System.Globalization;
using System.Text.Json.Nodes;
using Gde.Core;
using Gde.Economy;

namespace Gde.Wardrobe;

/// <summary>
/// Wardrobe, clothing shop and hairdresser. Each player has a closet per hero (Tammo and Tessa); nobody's clothes, money
/// or undo touch anyone else's, and nothing here is a right of the host.
/// </summary>
public sealed partial class WardrobeSystem(WardrobeCatalog catalog, IWallet wallet) : ISystem
{
    public static readonly string[] Heroes = ["tammo", "anita"];   // "anita" is the data id of Tessa

    private const long UndoTicks = 60 * 30;
    private const long StealthCooldownTicks = 60 * 30;
    private const long CycleCooldownTicks = 18;
    private const long Never = long.MinValue / 2;

    private sealed record Overlay(Dictionary<string, string> Worn, bool Work);

    private sealed record Undo(string Hero, long Paid, long Until, string[] Pieces, string? NewHair, string? OldHair,
        Dictionary<string, (HashSet<string>, HashSet<string>, Dictionary<string, string>)>? Closets, int Bought);

    private sealed class State
    {
        public string Hero = "tammo";
        public readonly Dictionary<string, Closet> Closets = new(StringComparer.Ordinal);
        public string? StoryKey;
        public readonly Dictionary<string, Dictionary<string, string>> Forced = new(StringComparer.Ordinal);
        public readonly Dictionary<string, Overlay> Kits = new(StringComparer.Ordinal);
        public int Bought;
        public Undo? Undo;
        public long LastStealth = Never, LastCycle = Never;
        public string? LastCode;
        public Closet Closet => Closets[Hero];
    }

    private readonly Dictionary<PlayerId, State> _players = [];
    private readonly Dictionary<int, (string Job, int Members)> _shifts = [];

    public string Key => "wardrobe";
    public WardrobeCatalog Catalog { get; } = catalog;
    public ClothingShop Shop { get; } = new(catalog);
    public OutfitCode Codes { get; } = new(catalog);
    public OutfitReactions Reactions { get; } = new(catalog);
    public int Day { get; private set; } = 1;

    /// <summary>The district a shop stands in, for its style; the world supplies it.</summary>
    public Func<string, string?> DistrictOf { get; set; } = _ => null;
    /// <summary>Police watching: shops stay shut.</summary>
    public Func<PlayerId, bool> PoliceWatching { get; set; } = _ => false;
    /// <summary>Wanted and unseen, so a change of clothes can take stars away.</summary>
    public Func<PlayerId, bool> CanShakeStars { get; set; } = _ => true;

    private State Get(PlayerId player)
    {
        if (_players.TryGetValue(player, out var s)) return s;
        s = new State();
        foreach (var hero in Heroes) s.Closets[hero] = Closet.Start(Catalog, hero);
        return _players[player] = s;
    }

    // ---------------------------------------------------------------- questions

    public string HeroOf(PlayerId player) => Get(player).Hero;
    public Closet ClosetOf(PlayerId player, string? hero = null) => Get(player).Closets[hero ?? Get(player).Hero];
    public bool Owns(PlayerId player, string piece) => Get(player).Closet.Owned.Contains(piece);
    public string? StoryLookOf(PlayerId player) => Get(player).StoryKey;
    public int BoughtCount(PlayerId player) => Get(player).Bought;
    public bool CanUndo(PlayerId player) => Get(player).Undo is not null;

    /// <summary>What the figure wears now: club kit or work clothes, else the story's costume, else the own clothes.</summary>
    public Dictionary<string, string> EffectiveWorn(PlayerId player)
    {
        var s = Get(player);
        var worn = s.Kits.TryGetValue(s.Hero, out var kit) ? kit.Worn : s.Forced.GetValueOrDefault(s.Hero) ?? s.Closet.Worn;
        var result = new Dictionary<string, string>(StringComparer.Ordinal) { ["hair"] = s.Closet.Hair, ["body"] = s.Closet.Body };
        foreach (var (slot, piece) in worn) result[slot] = piece;
        return result;
    }

    /// <summary>What others see: a story costume stays on the own screen, except a disguise.</summary>
    public string VisibleCode(PlayerId player)
    {
        var s = Get(player);
        var worn = s.Kits.TryGetValue(s.Hero, out var kit) ? kit.Worn
            : s.StoryKey is { } key && Catalog.Data.DisguiseKeys.Contains(key) && s.Forced.TryGetValue(s.Hero, out var forced) ? forced
            : s.Closet.Worn;
        var all = new Dictionary<string, string>(StringComparer.Ordinal) { ["hair"] = s.Closet.Hair, ["body"] = s.Closet.Body };
        foreach (var (slot, piece) in worn) all[slot] = piece;
        return Codes.Encode(all);
    }

    /// <summary>The set bonus, the only effect clothes have: a complete set of the hero.</summary>
    public int Stealth(PlayerId player)
    {
        var worn = EffectiveWorn(player);
        var hero = Get(player).Hero;
        return Catalog.SetsFor(hero).Where(s => Matches(worn, s.Pieces)).Select(s => s.Stealth).DefaultIfEmpty(0).Max();
    }

    public bool OwnsIncognito(PlayerId player) =>
        Heroes.Any(h => Catalog.SetByKey(h, "incognito") is { } set && set.Pieces.All(Get(player).Closets[h].Owned.Contains));

    private bool Matches(IReadOnlyDictionary<string, string> worn, string[] pieces) =>
        pieces.All(p => Catalog.SlotOf(p) is { } slot && worn.GetValueOrDefault(slot) == p);

    // ---------------------------------------------------------------- commands and events

    public void Handle(ICommand command, SimContext context)
    {
        switch (command)
        {
            case SetHeroCommand c when Heroes.Contains(c.Hero): Get(c.Player).Hero = c.Hero; Changed(c.Player, context); break;
            case WearPieceCommand c: WearFromCloset(c, context); break;
            case TakeOffCommand c: TakeOff(c, context); break;
            case WearSetCommand c: WearSetFromCloset(c, context); break;
            case BuyPieceCommand c: BuyPiece(c, context); break;
            case BuySetCommand c: BuySet(c, context); break;
            case HairStyleCommand c: CutHair(c.Player, c.Style, null, context); break;
            case HairColorCommand c: CutHair(c.Player, null, c.Color, context); break;
            case SetBodyCommand c: SetBody(c, context); break;
            case SavePresetCommand c: SavePreset(c, context); break;
            case WearPresetCommand c:
                var before = new Dictionary<string, string>(Get(c.Player).Closet.Worn, StringComparer.Ordinal);
                if (WearPreset(c.Player, c.Index) is { } why) Refuse(c.Player, why, context);
                else AfterPreset(c.Player, before, context);
                break;
            case ClearPresetCommand c:
                if (c.Index >= 0 && c.Index < Catalog.Data.PresetCount) Get(c.Player).Closet.Presets[c.Index] = null;
                else Refuse(c.Player, WardrobeTexts.NoSlotIndex, context);
                break;
            case UndoPresetCommand c: UndoPreset(c.Player, context); break;
            case CyclePresetCommand c: Cycle(c, context); break;
            case ImportPresetCommand c: ImportPreset(c, context); break;
            case UndoPurchaseCommand c: UndoPurchase(c.Player, context); break;
            case CloseShopCommand c: Settle(c.Player, Get(c.Player), context); break;
        }
    }

    public void Tick(SimContext context)
    {
        foreach (var (player, s) in _players)
            if (s.Undo is { } u && context.Tick >= u.Until) Settle(player, s, context);
    }

    public void On(IEvent happened, SimContext context)
    {
        switch (happened)
        {
            case PlayerJoined e: Get(e.Player).LastCode = null; Changed(e.Player, context); break;
            case PlayerLeft e when _players.TryGetValue(e.Player, out var s):
                Settle(e.Player, s, context);
                s.Kits.Clear();   // temporary layers never outlive the session
                break;
            case CalendarDayChanged e: Day = e.Day; break;
            case StoryLookRequested e: ForceStoryLook(e.Player, e.Key); Changed(e.Player, context); break;
            case ClothingRewarded e: Reward(e.Player, e.Pieces); break;
            case JobStarted e:
                _shifts[e.Shift] = (e.Job, 1);
                WorkClothesOn(e.Starter, e.Job, context);
                break;
            case JobJoined e when _shifts.TryGetValue(e.Shift, out var shift):
                _shifts[e.Shift] = (shift.Job, shift.Members + 1);
                WorkClothesOn(e.Player, shift.Job, context);
                break;
            case JobEnded e:
                foreach (var member in e.Members) WorkClothesOff(member, context);
                if (_shifts.TryGetValue(e.Shift, out var ended))
                {
                    if (ended.Members <= e.Members.Count) _shifts.Remove(e.Shift);
                    else _shifts[e.Shift] = (ended.Job, ended.Members - e.Members.Count);
                }
                break;
        }
    }

    private static void Refuse(PlayerId player, TextKey why, SimContext context) => context.Publish(new WardrobeRefused(player, why));

    private void Changed(PlayerId player, SimContext context)
    {
        var s = Get(player);
        var code = VisibleCode(player);
        if (code == s.LastCode) return;
        s.LastCode = code;
        context.Publish(new OutfitChanged(player, code));
    }

    private void Disguise(PlayerId player, int stars, SimContext context)
    {
        var s = Get(player);
        if (stars <= 0 || context.Tick - s.LastStealth < StealthCooldownTicks || !CanShakeStars(player)) return;
        s.LastStealth = context.Tick;
        context.Publish(new DisguiseApplied(player, stars));
    }

    private static bool Cover(string slot) => slot is "top" or "outer";

    // ---------------------------------------------------------------- the closet

    private void WearFromCloset(WearPieceCommand c, SimContext context)
    {
        var closet = Get(c.Player).Closet;
        if (!Catalog.TryPiece(c.Piece, out var p)) Refuse(c.Player, WardrobeTexts.NoPiece, context);
        else if (!closet.Owned.Contains(c.Piece)) Refuse(c.Player, WardrobeTexts.NotOwned, context);
        else if (closet.Worn.GetValueOrDefault(p.Item.Slot) == c.Piece) Refuse(c.Player, WardrobeTexts.Worn, context);
        else
        {
            closet.Worn[p.Item.Slot] = c.Piece;
            Changed(c.Player, context);
            Disguise(c.Player, Cover(p.Item.Slot) ? 1 : 0, context);
        }
    }

    /// <summary>Why a slot cannot be emptied, or null when it can.</summary>
    public TextKey? TakeOffBlock(PlayerId player, string slot)
    {
        if (!Catalog.Data.Slots.Contains(slot)) return WardrobeTexts.NoSlot;
        var worn = Get(player).Closet.Worn;
        if (!worn.ContainsKey(slot)) return WardrobeTexts.Empty;
        if (Catalog.Data.RequiredSlots.Contains(slot)) return slot == "shoes" ? WardrobeTexts.Barefoot : WardrobeTexts.Trousers;
        if (Cover(slot) && !worn.ContainsKey(slot == "top" ? "outer" : "top")) return WardrobeTexts.Torso;
        return null;
    }

    private void TakeOff(TakeOffCommand c, SimContext context)
    {
        if (TakeOffBlock(c.Player, c.Slot) is { } why) Refuse(c.Player, why, context);
        else
        {
            Get(c.Player).Closet.Worn.Remove(c.Slot);
            Changed(c.Player, context);
        }
    }

    // A set is a look: a hat or coat of another set does not stay half behind.
    private void PutOn(Closet closet, ClothingSet set)
    {
        var slots = set.Pieces.Select(Catalog.SlotOf).ToHashSet();
        foreach (var slot in (string[])["hat", "outer"])
            if (!slots.Contains(slot)) closet.Worn.Remove(slot);
        foreach (var piece in set.Pieces)
            if (closet.Owned.Contains(piece)) closet.Worn[Catalog.SlotOf(piece)!] = piece;
    }

    private void WearSetFromCloset(WearSetCommand c, SimContext context)
    {
        var closet = Get(c.Player).Closet;
        if (Catalog.Set(c.Set) is not { } set) Refuse(c.Player, WardrobeTexts.NoSet, context);
        else if (!set.Pieces.All(closet.Owned.Contains)) Refuse(c.Player, WardrobeTexts.Missing, context);
        else if (Matches(EffectiveWorn(c.Player), set.Pieces)) Refuse(c.Player, WardrobeTexts.Worn, context);
        else
        {
            PutOn(closet, set);
            Changed(c.Player, context);
            Disguise(c.Player, set.Stealth > 0 ? set.Stealth : 1, context);
        }
    }

    private void SetBody(SetBodyCommand c, SimContext context)
    {
        if (Catalog.Body(c.Body) is null) Refuse(c.Player, WardrobeTexts.NoBody, context);
        else
        {
            Get(c.Player).Closet.Body = c.Body;
            Changed(c.Player, context);
        }
    }

    private void Reward(PlayerId player, IReadOnlyList<string> pieces)
    {
        foreach (var closet in Get(player).Closets.Values)
        foreach (var piece in pieces)
            if (Catalog.Valid(piece) && closet.Owned.Add(piece)) closet.Seen.Add(piece);
    }

    // ---------------------------------------------------------------- shop and hairdresser

    private void BuyPiece(BuyPieceCommand c, SimContext context)
    {
        var s = Get(c.Player);
        var closet = s.Closet;
        if (!Catalog.TryPiece(c.Piece, out var p)) { Refuse(c.Player, WardrobeTexts.NoPiece, context); return; }
        if (closet.Owned.Contains(c.Piece)) { WearFromCloset(new WearPieceCommand(c.Player, c.Piece), context); return; }
        var district = DistrictOf(c.Shop);
        if (PoliceWatching(c.Player)) { Refuse(c.Player, WardrobeTexts.Police, context); return; }
        if (!Shop.Stock(c.Shop, Day, district).Contains(c.Piece)) { Refuse(c.Player, WardrobeTexts.Stock, context); return; }
        var price = Shop.Price(c.Piece, c.Shop, Day, district);
        if (!Buy(c.Player, s, [c.Piece], price, context)) return;
        closet.Worn[p.Item.Slot] = c.Piece;
        context.Publish(new ClothingBought(c.Player, [c.Piece], price));
        Changed(c.Player, context);
        Disguise(c.Player, Cover(p.Item.Slot) ? 1 : 0, context);
    }

    private void BuySet(BuySetCommand c, SimContext context)
    {
        var s = Get(c.Player);
        if (Catalog.Set(c.Set) is not { } set || set.Char != s.Hero) { Refuse(c.Player, WardrobeTexts.NoSet, context); return; }
        var closet = s.Closet;
        var missing = set.Pieces.Where(p => !closet.Owned.Contains(p)).ToArray();
        if (missing.Length == 0) { WearSetFromCloset(new WearSetCommand(c.Player, c.Set), context); return; }
        if (PoliceWatching(c.Player)) { Refuse(c.Player, WardrobeTexts.Police, context); return; }
        var price = Shop.SetPrice(set, closet.Owned.Contains);
        if (!Buy(c.Player, s, missing, price, context)) return;
        PutOn(closet, set);
        // the black for the break-in is bought for both heroes
        if (set.Key == "incognito")
            foreach (var hero in Heroes) s.Closets[hero].Owned.UnionWith(Catalog.SetByKey(hero, "incognito")!.Pieces);
        context.Publish(new ClothingBought(c.Player, missing, price));
        Changed(c.Player, context);
        Disguise(c.Player, set.Stealth > 0 ? set.Stealth : 1, context);
    }

    // Takes the money, remembers how to take the purchase back and adds the pieces.
    private bool Buy(PlayerId player, State s, string[] pieces, long price, SimContext context)
    {
        var snapshot = Heroes.ToDictionary(h => h, h => s.Closets[h].Snapshot(), StringComparer.Ordinal);
        if (!wallet.TrySpend(player, price, WardrobeTexts.Clothes, context)) { Refuse(player, WardrobeTexts.NoMoney, context); return false; }
        Settle(player, s, context);
        s.Undo = new Undo(s.Hero, price, context.Tick + UndoTicks, pieces, null, null, snapshot, s.Bought);
        foreach (var piece in pieces)
        {
            s.Closet.Owned.Add(piece);
            s.Closet.Seen.Add(piece);
            s.Bought++;
        }
        return true;
    }

    private void CutHair(PlayerId player, string? style, string? color, SimContext context)
    {
        var s = Get(player);
        var closet = s.Closet;
        Codes.TryHair(closet.Hair, out var oldStyle, out var oldColor);
        var newStyle = style ?? oldStyle;
        var newColor = color ?? oldColor;
        var hair = $"{newStyle}.{newColor}";
        if (!Codes.TryHair(hair, out _, out _)) { Refuse(player, WardrobeTexts.NoHair, context); return; }
        if (hair == closet.Hair) { Refuse(player, WardrobeTexts.Has, context); return; }
        if (color is not null && oldStyle == "bald") { Refuse(player, WardrobeTexts.Bald, context); return; }
        if (PoliceWatching(player)) { Refuse(player, WardrobeTexts.Police, context); return; }
        var price = color is not null ? Catalog.HairColor(color)!.Price : newStyle == "bald" ? Catalog.Hair.BaldPrice : Catalog.Hair.StylePrice;
        if (!wallet.TrySpend(player, price, WardrobeTexts.Hairdresser, context)) { Refuse(player, WardrobeTexts.NoMoney, context); return; }
        Settle(player, s, context);
        s.Undo = new Undo(s.Hero, price, context.Tick + UndoTicks, [], hair, closet.Hair, null, s.Bought);
        closet.Hair = hair;
        context.Publish(new HairCut(player, hair, price, CutLine(newStyle, newColor != oldColor, context.Tick), HairReaction(s.Hero, newStyle, newColor, context.Random)));
        Changed(player, context);
    }

    private TextKey CutLine(string style, bool colored, long tick)
    {
        var kind = colored ? "kleur" : style is "bald" or "buzz" or "undercut" or "mohawk" ? "tondeuse" : "knippen";
        return new TextKey($"wardrobe.cut.{kind}.{(long)(tick * Simulation.TickSeconds) % Catalog.Hair.CutLineCount[kind]}");
    }

    private TextKey HairReaction(string hero, string style, string color, DeterministicRandom random)
    {
        var own = new List<string>(2);
        if (Catalog.Hair.StyleReactions.Contains(style)) own.Add($"wardrobe.hair.reaction.style.{style}.{hero}");
        if (Catalog.Hair.PlayfulColors.Contains(color)) own.Add($"wardrobe.hair.reaction.color.{hero}");
        if (own.Count > 0 && random.NextDouble() < 0.67) return new TextKey(own[random.Below(own.Count)]);
        return new TextKey($"wardrobe.hair.reaction.{hero}.{random.Below(Catalog.Hair.ReactionCount)}");
    }

    private void Settle(PlayerId player, State s, SimContext context)
    {
        if (s.Undo is not { } u) return;
        s.Undo = null;
        context.Publish(new PurchaseSettled(player, u.Hero, u.Pieces, u.NewHair));
    }

    private void UndoPurchase(PlayerId player, SimContext context)
    {
        var s = Get(player);
        if (s.Undo is not { } u || context.Tick >= u.Until) { Refuse(player, WardrobeTexts.NoUndo, context); return; }
        s.Undo = null;
        if (u.OldHair is { } hair) s.Closets[u.Hero].Hair = hair;
        if (u.Closets is { } closets)
        {
            foreach (var (hero, snapshot) in closets) s.Closets[hero].Restore(snapshot);
            s.Bought = u.Bought;
        }
        wallet.Earn(player, u.Paid, WardrobeTexts.Refund, context);
        context.Publish(new PurchaseUndone(player, u.Paid));
        Changed(player, context);
    }

    // ---------------------------------------------------------------- temporary layers: story, club kit, work clothes

    private void ForceStoryLook(PlayerId player, string? key)
    {
        var s = Get(player);
        s.Forced.Clear();
        s.StoryKey = null;
        if (key is null) return;
        foreach (var hero in Heroes)
        {
            var set = Catalog.SetByKey(hero, key) ?? Catalog.Set(key) ?? Array.Find(Catalog.Data.StoryLooks, l => l.Id == key);
            if (set is null) continue;
            var worn = new Dictionary<string, string>(Catalog.Data.DefaultWorn[hero], StringComparer.Ordinal);
            foreach (var piece in set.Pieces) worn[Catalog.SlotOf(piece)!] = piece;
            s.Forced[hero] = worn;
        }
        if (s.Forced.Count > 0) s.StoryKey = key;
    }

    /// <summary>A layer over the own clothes (club kit). It is not saved and leaves the closet untouched; null removes it.</summary>
    public void SetKit(PlayerId player, string hero, IReadOnlyDictionary<string, string>? worn, SimContext context)
    {
        var s = Get(player);
        if (worn is null) s.Kits.Remove(hero);
        else
        {
            var clean = Closet.Clean(Catalog, worn);
            clean.Remove("hair");
            clean.Remove("body");
            if (clean.Count == 0) return;
            s.Kits[hero] = new Overlay(clean, false);
        }
        Changed(player, context);
    }

    private void WorkClothesOn(PlayerId player, string job, SimContext context)
    {
        var s = Get(player);
        if (s.Kits.ContainsKey(s.Hero) || !Catalog.Places.Workwear.TryGetValue(Catalog.Places.JobTrade.GetValueOrDefault(job, "klus"), out var pieces)) return;
        s.Kits[s.Hero] = new Overlay(pieces.ToDictionary(p => Catalog.SlotOf(p)!, StringComparer.Ordinal), true);
        Changed(player, context);
    }

    private void WorkClothesOff(PlayerId player, SimContext context)
    {
        var s = Get(player);
        var removed = false;
        foreach (var hero in Heroes)
            if (s.Kits.TryGetValue(hero, out var kit) && kit.Work) removed |= s.Kits.Remove(hero);
        if (removed) Changed(player, context);
    }

    // ---------------------------------------------------------------- save

    public JsonNode Save()
    {
        var players = new JsonObject();
        foreach (var (player, s) in _players.OrderBy(p => p.Key.Value))
        {
            var o = new JsonObject { ["v"] = 1, ["hero"] = s.Hero, ["story"] = s.StoryKey, ["bought"] = s.Bought };
            foreach (var hero in Heroes) o[hero] = s.Closets[hero].Save(Catalog);
            players[player.Value.ToString(CultureInfo.InvariantCulture)] = o;
        }
        return new JsonObject { ["day"] = Day, ["players"] = players };
    }

    public void Load(JsonNode data)
    {
        _players.Clear();
        _shifts.Clear();
        Day = Number(data["day"], 1);
        foreach (var (key, value) in data["players"] as JsonObject ?? [])
            if (int.TryParse(key, CultureInfo.InvariantCulture, out var id) && value is JsonObject o)
                Read(new PlayerId(id), o);
    }

    /// <summary>
    /// Takes over the "kleding" block of a JavaScript save. Without it, the shop block of an even older save ("legacy": outfit,
    /// ownedOutfits, hair) is turned into pieces.
    /// </summary>
    public void ImportJs(PlayerId player, JsonObject? clothing, JsonObject? legacy = null)
    {
        _players.Remove(player);
        if (clothing is not null && Number(clothing["v"], 0) == 1) Read(player, clothing);
        else if (legacy is not null) Migrate(player, legacy);
        if (legacy is not null && Closet.Text(legacy["storyOutfit"]) is { } story) ForceStoryLook(player, story);
    }

    private void Read(PlayerId player, JsonObject o)
    {
        var s = Get(player);
        if (Closet.Text(o["hero"]) is { } hero && Heroes.Contains(hero)) s.Hero = hero;
        foreach (var h in Heroes) s.Closets[h] = Closet.Load(Catalog, h, o[h] as JsonObject);
        s.Bought = Math.Max(0, Number(o["bought"], 0));
        ForceStoryLook(player, Closet.Text(o["story"]));
    }

    private void Migrate(PlayerId player, JsonObject legacy)
    {
        var s = Get(player);
        var owned = Closet.Strings(legacy["ownedOutfits"]).ToHashSet();
        foreach (var hero in Heroes)
        {
            var closet = s.Closets[hero];
            foreach (var set in Catalog.SetsFor(hero).Where(x => owned.Contains(x.Id))) closet.Owned.UnionWith(set.Pieces);
            if (legacy["outfit"] is JsonObject worn && Closet.Text(worn[hero]) is { } key && Catalog.SetByKey(hero, key) is { } wearing)
            {
                closet.Worn = new(Catalog.Data.DefaultWorn[hero], StringComparer.Ordinal);
                foreach (var piece in wearing.Pieces) closet.Worn[Catalog.SlotOf(piece)!] = piece;
                closet.Owned.UnionWith(closet.Worn.Values);
            }
            if (legacy["hair"] is JsonObject hairs && hairs[hero] is JsonObject h)
            {
                var hair = $"{Closet.Text(h["style"])}.{Closet.Text(h["color"])}";
                if (Codes.TryHair(hair, out _, out _)) closet.Hair = hair;
            }
        }
    }

    // a number that may come from memory (int) or from a parsed file (element)
    private static int Number(JsonNode? node, int fallback) =>
        node is not null && int.TryParse(node.ToJsonString(), CultureInfo.InvariantCulture, out var n) ? n : fallback;
}
