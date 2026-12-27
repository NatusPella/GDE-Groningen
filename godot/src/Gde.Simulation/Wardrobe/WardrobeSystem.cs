using System.Globalization;
using System.Text.Json.Nodes;
using Gde.Core;
using Gde.Progress;
using Gde.Economy;

namespace Gde.Wardrobe;

/// <summary>
/// Clothes, wardrobe, barber and character choice per player. Everything is the player's own: nobody, the host included,
/// can change another's. Others see the outfit and appearance codes. State stays when a player leaves.
/// </summary>
/// <param name="day">The calendar day, for stock and sale.</param>
/// <param name="neighbourhoodOf">Neighbourhood of a shop key, for its style; null when none.</param>
/// <param name="shopsClosedFor">True while shops keep this player out (police at the door).</param>
public sealed partial class WardrobeSystem(WardrobeCatalog catalog, IWallet wallet, Func<int> day,
    Func<string, string?>? neighbourhoodOf = null, Func<PlayerId, bool>? shopsClosedFor = null) : ISystem
{
    private sealed class State
    {
        public Hero Hero;
        public readonly Closet[] Closets;
        public string? Story;
        public int Bought;
        public (string Source, Dictionary<string, string> Worn)? Temporary;
        public Purchase? Open;

        public State(WardrobeCatalog catalog) => Closets = [new Closet(catalog, Hero.Tammo), new Closet(catalog, Hero.Anita)];

        public Closet Closet => Closets[(int)Hero];
    }

    /// <summary>The last purchase while it can still be taken back. Loaded ones have no undo left (deadline 0).</summary>
    private sealed record Purchase(Hero Hero, long Paid, long Deadline, IReadOnlyList<string> Pieces, string? Hair, Dictionary<string, string> Before, string HairBefore)
    {
        /// <summary>Pieces the other character got along with this purchase.</summary>
        public IReadOnlyList<string> Twin { get; init; } = [];
    }

    private readonly Dictionary<PlayerId, State> _players = [];
    private readonly List<PlayerId> _expired = [];

    public string Key => "wardrobe";
    public WardrobeCatalog Catalog => catalog;

    private State Get(PlayerId player)
    {
        if (!_players.TryGetValue(player, out var s)) _players[player] = s = new State(catalog);
        return s;
    }

    public void Tick(SimContext context)
    {
        foreach (var (player, state) in _players)
            if (state.Open is { } open && context.Tick >= open.Deadline) _expired.Add(player);
        foreach (var player in _expired) Settle(player, _players[player], context);
        _expired.Clear();
    }

    private static void Settle(PlayerId player, State s, SimContext context)
    {
        if (s.Open is not { } open) return;
        s.Open = null;
        if (open.Hair is not null)
        {
            var parts = open.Hair.Split('.');
            s.Closets[(int)open.Hero].HairStyles.Add(parts[0]);
            s.Closets[(int)open.Hero].HairColors.Add(parts[1]);
        }
        context.Publish(new PurchaseSettled(player, open.Pieces, open.Hair));
    }

    public void Handle(ICommand command, SimContext context)
    {
        var player = command.Player;
        switch (command)
        {
            case BringWardrobeCommand c: Bring(c, context); break;
            case ChooseHeroCommand c when Enum.IsDefined(c.Hero): Choose(player, c.Hero, context); break;
            case CreateCharacterCommand c when Enum.IsDefined(c.Hero): Create(c, context); break;
            case BuyClothesCommand c: Buy(c, context); break;
            case BuySetCommand c: BuySet(c, context); break;
            case CutHairCommand c: CutHair(c, context); break;
            case UndoPurchaseCommand: Undo(player, context); break;
            case CloseShopCommand: Settle(player, Get(player), context); break;
            case WearPieceCommand c: Wear(player, c.Piece, context); break;
            case TakeOffCommand c: TakeOff(player, c.Slot, context); break;
            case WearSetCommand c: WearSet(player, c.Set, context); break;
            case StyleHairCommand c: StyleHair(c, context); break;
            case SetBodyCommand c: SetBody(c, context); break;
            case SavePresetCommand c: SavePreset(c, context); break;
            case RestorePresetCommand: RestorePreset(player, context); break;
            case ClearPresetCommand c when c.Index >= 0 && c.Index < catalog.Rules.PresetCount: Get(player).Closet.Presets[c.Index] = null; break;
            case WearPresetCommand c: WearPreset(player, c.Index, context); break;
            case CyclePresetCommand c: CyclePreset(player, c.Direction, context); break;
            case ImportPresetCommand c: ImportPreset(c, context); break;
        }
    }

    public void On(IEvent happened, SimContext context)
    {
        switch (happened)
        {
            case StoryLookForced e:
                Get(e.Player).Story = e.Set is not null && catalog.SetFor(Get(e.Player).Hero, e.Set) is not null ? e.Set : null;
                context.Publish(new OutfitChanged(e.Player));
                break;
            case TemporaryOutfit e:
                SetTemporary(e.Player, e.Pieces, e.Source, context);
                break;
            case PieceGranted e when catalog.Parse(e.Piece) is not null:
                if (Get(e.Player).Closet.Owned.Add(e.Piece)) Collected(e.Player, Get(e.Player).Closet, [e.Piece], context);
                break;
            // work clothes for the length of a shift; a club kit that is already on stays on
            case JobStarted e: StartWork(e.Starter, e.Shift, e.Job, context); break;
            case JobJoined e when _shifts.TryGetValue(e.Shift, out var job): StartWork(e.Player, e.Shift, job, context); break;
            case JobEnded e:
                _shifts.Remove(e.Shift);
                foreach (var member in e.Members) EndWork(member, context);
                break;
            case PlayerLeft e: EndWork(e.Player, context); break;
        }
    }

    private readonly Dictionary<int, string> _shifts = [];
    private const string WorkSource = "work";

    private void StartWork(PlayerId player, int shift, string job, SimContext context)
    {
        _shifts[shift] = job;
        if (catalog.Data.JobWear.TryGetValue(job, out var trade) && Get(player).Temporary is null)
            SetTemporary(player, catalog.Data.Workwear[trade], WorkSource, context);
    }

    private void EndWork(PlayerId player, SimContext context)
    {
        if (_players.TryGetValue(player, out var s) && s.Temporary?.Source == WorkSource) SetTemporary(player, null, WorkSource, context);
    }

    private void SetTemporary(PlayerId player, IReadOnlyList<string>? pieces, string source, SimContext context)
    {
        var s = Get(player);
        if (pieces is null)
        {
            if (s.Temporary is null) return;
            s.Temporary = null;
        }
        else
        {
            var worn = new Dictionary<string, string>(StringComparer.Ordinal);
            foreach (var p in pieces)
                if (catalog.SlotOf(p) is { } slot) worn[slot] = p;
            if (worn.Count == 0) return;
            s.Temporary = (source, worn);
        }
        context.Publish(new OutfitChanged(player));
    }

    private static void Refuse(PlayerId player, TextKey why, SimContext context) => context.Publish(new WardrobeRefused(player, why));

    /// <summary>After a change of the own clothes: tell presentation and police.</summary>
    private void Changed(PlayerId player, State s, IReadOnlyDictionary<string, string> before, SimContext context)
    {
        context.Publish(new OutfitChanged(player));
        var stars = ClothingRules.DisguiseStars(catalog, s.Hero, before, s.Closet.Worn);
        if (stars > 0) context.Publish(new Disguised(player, stars));
    }

    // the codec of the network holds 8 kB a message
    private const int BroughtMax = 7000;

    private void Bring(BringWardrobeCommand c, SimContext context)
    {
        if (c.Wardrobe is not { Length: > 0 and <= BroughtMax } text) return;
        var before = Get(c.Player);
        if (before.Bought > 0 || before.Open is not null || before.Closets.Any(x => x.Created)) return;
        JsonNode? saved;
        try { saved = JsonNode.Parse(text); }
        catch (System.Text.Json.JsonException) { return; }
        if (saved is not JsonObject o) return;
        try { ImportJavaScript(c.Player, o["kleding"], o["uiterlijk"]); }
        catch (Exception e) when (e is InvalidOperationException or FormatException or ArgumentException)
        {
            _players[c.Player] = before;
            return;
        }
        var s = Get(c.Player);
        s.Hero = o["hero"] is JsonValue v && v.TryGetValue(out string? hero) && hero == "anita" ? Hero.Anita : Hero.Tammo;
        // a club kit or work clothes that came up in the meantime stay on
        s.Temporary = before.Temporary;
        context.Publish(new AppearanceChanged(c.Player));
        context.Publish(new OutfitChanged(c.Player));
    }

    /// <summary>The block of one player, to bring along as a guest; null without one.</summary>
    public static string? Carry(JsonNode? save, PlayerId player) =>
        save?[player.Value.ToString(CultureInfo.InvariantCulture)]?.ToJsonString();

    /// <summary>Whether a block of <see cref="Save"/> is of a seat in which nothing was made or bought.</summary>
    public static bool Untouched(JsonNode? block) =>
        block is null || block["open"] is null && block["kleding"]?["bought"]?.ToString() is null or "0"
        && block["uiterlijk"] is not JsonObject { Count: > 0 };

    private void Choose(PlayerId player, Hero hero, SimContext context)
    {
        var s = Get(player);
        if (s.Hero == hero) return;
        Settle(player, s, context);
        s.Hero = hero;
        s.Temporary = null;
        context.Publish(new OutfitChanged(player));
        context.Publish(new AppearanceChanged(player));
    }

    private void Create(CreateCharacterCommand c, SimContext context)
    {
        var s = Get(c.Player);
        var closet = s.Closets[(int)c.Hero];
        if (closet.Created)
        {
            Refuse(c.Player, Texts.Created, context);
            return;
        }
        if (c.Clothes is not null && !c.Clothes.All(p => IsStartChoice(p.Key, p.Value)))
        {
            Refuse(c.Player, Texts.Unknown, context);
            return;
        }
        var look = Appearance.Clean(catalog, c.Hero, c.Values, c.StartColors);
        closet.Appearance = look;
        closet.Created = true;
        closet.HairStyles.Add(look["haarstijl"]);
        closet.HairColors.Add(look["haarkleur"]);
        closet.Hair = look.HairPiece;
        closet.Body = look["bouw"];

        var worn = c.Clothes is null ? look.StartClothes(catalog, c.Hero) : ClothingRules.EnsureDressed(catalog, c.Clothes, c.Hero);
        worn.Remove("face");
        var face = catalog.Appearance.Fields.First(f => f.Id == "gezicht").Options.First(o => o.Id == look["gezicht"]).Piece;
        if (face is not null) worn["face"] = face;
        closet.Worn = worn;
        closet.Owned.UnionWith(worn.Values);
        context.Publish(new AppearanceChanged(c.Player));
        context.Publish(new OutfitChanged(c.Player));
    }

    /// <summary>At the start only garments of the start outfits, in any of their colours.</summary>
    private bool IsStartChoice(string slot, string piece) =>
        catalog.Parse(piece) is { } p && p.Item.Slot == slot
        && catalog.Data.DefaultWorn.Values.Concat(catalog.Appearance.StartOutfits.Values.SelectMany(l => l).Select(l => l.Worn))
            .Any(w => w.TryGetValue(slot, out var other) && catalog.Parse(other)!.Value.Item == p.Item);

    private bool Closed(PlayerId player, SimContext context)
    {
        if (shopsClosedFor?.Invoke(player) != true) return false;
        Refuse(player, Texts.Closed, context);
        return true;
    }

    private void OpenPurchase(PlayerId player, State s, long paid, IReadOnlyList<string> pieces, string? hair,
        Dictionary<string, string> before, string hairBefore, SimContext context)
    {
        var deadline = context.Tick + (long)Math.Round(catalog.Rules.UndoSeconds / Simulation.TickSeconds);
        s.Open = new Purchase(s.Hero, paid, deadline, pieces, hair, before, hairBefore);
    }

    private void Buy(BuyClothesCommand c, SimContext context)
    {
        if (Closed(c.Player, context)) return;
        var s = Get(c.Player);
        var closet = s.Closet;
        var pieces = c.Pieces.Distinct().ToList();
        var area = neighbourhoodOf?.Invoke(c.Shop);
        var today = day();
        var stock = ShopStock.Stock(catalog, c.Shop, today, area);
        if (pieces.Count == 0 || !pieces.All(stock.Contains))
        {
            Refuse(c.Player, Texts.NotSold, context);
            return;
        }
        if (pieces.Any(closet.Owned.Contains))
        {
            Refuse(c.Player, Texts.Owned, context);
            return;
        }
        var total = pieces.Sum(p => (long)ShopStock.Price(catalog, p, c.Shop, today, area));
        if (!wallet.TrySpend(c.Player, total, Texts.Clothing, context))
        {
            Refuse(c.Player, Texts.NoMoney, context);
            return;
        }
        Settle(c.Player, s, context);
        var before = new Dictionary<string, string>(closet.Worn, StringComparer.Ordinal);
        closet.Owned.UnionWith(pieces);
        s.Bought += pieces.Count;

        var wear = c.Look is null ? new Dictionary<string, string>(closet.Worn, StringComparer.Ordinal) : new(StringComparer.Ordinal);
        foreach (var p in c.Look?.Values ?? pieces)
            if (closet.Owned.Contains(p) && catalog.SlotOf(p) is { } slot) wear[slot] = p;
        closet.Worn = ClothingRules.EnsureDressed(catalog, wear, s.Hero);
        OpenPurchase(c.Player, s, total, pieces, null, before, closet.Hair, context);
        context.Publish(new ClothesBought(c.Player, pieces, total));
        foreach (var p in pieces)
            if (closet.Worn.ContainsValue(p)) context.Publish(new UniqueFound(c.Player, "kledingStukken", p));
        Collected(c.Player, closet, pieces, context);
        Changed(c.Player, s, before, context);
    }

    private void BuySet(BuySetCommand c, SimContext context)
    {
        if (Closed(c.Player, context)) return;
        var s = Get(c.Player);
        var closet = s.Closet;
        if (catalog.Set(c.Set) is not { Story: false } set || (set.Character is not null && set.Character != s.Hero.Id()))
        {
            Refuse(c.Player, Texts.NotSold, context);
            return;
        }
        var missing = set.Pieces.Where(p => !closet.Owned.Contains(p)).ToList();
        if (missing.Count == 0)
        {
            Refuse(c.Player, Texts.Owned, context);
            return;
        }
        long price = ShopStock.SetPrice(catalog, set, closet.Owned);
        if (!wallet.TrySpend(c.Player, price, Texts.Clothing, context))
        {
            Refuse(c.Player, Texts.NoMoney, context);
            return;
        }
        Settle(c.Player, s, context);
        var before = new Dictionary<string, string>(closet.Worn, StringComparer.Ordinal);
        closet.Owned.UnionWith(missing);
        s.Bought += missing.Count;
        PutOn(closet, set);
        OpenPurchase(c.Player, s, price, missing, null, before, closet.Hair, context);
        // the black of the incognito set is bought for both characters
        var other = s.Hero == Hero.Tammo ? Hero.Anita : Hero.Tammo;
        if (set.Key == "incognito" && catalog.SetFor(other, "incognito") is { } twin)
        {
            var added = twin.Pieces.Where(s.Closets[(int)other].Owned.Add).ToList();
            s.Open = s.Open! with { Twin = added };
        }
        context.Publish(new ClothesBought(c.Player, missing, price));
        foreach (var p in missing)
            if (closet.Worn.ContainsValue(p)) context.Publish(new UniqueFound(c.Player, "kledingStukken", p));
        Collected(c.Player, closet, missing, context);
        Changed(c.Player, s, before, context);
    }

    // the kinds of garment and the whole sets in a wardrobe, counted by the achievements
    private void Collected(PlayerId player, Closet closet, IReadOnlyList<string> added, SimContext context)
    {
        foreach (var piece in added)
            if (catalog.Parse(piece) is { } parsed) context.Publish(new UniqueFound(player, "kledingItems", parsed.Item.Id));
        foreach (var set in catalog.Data.Sets)
            if (Array.Exists(set.Pieces, added.Contains) && Array.TrueForAll(set.Pieces, closet.Owned.Contains))
                context.Publish(new UniqueFound(player, "kledingSets", set.Id));
    }

    /// <summary>A set is a look: a hat or jacket of another set does not stay on.</summary>
    private void PutOn(Closet closet, SetDef set)
    {
        var slots = set.Pieces.Select(catalog.SlotOf).ToHashSet();
        foreach (var slot in (string[])["hat", "outer"])
            if (!slots.Contains(slot)) closet.Worn.Remove(slot);
        foreach (var p in set.Pieces) closet.Worn[catalog.SlotOf(p)!] = p;
    }

    private void CutHair(CutHairCommand c, SimContext context)
    {
        if (Closed(c.Player, context)) return;
        var s = Get(c.Player);
        var closet = s.Closet;
        var current = catalog.ParseHair(closet.Hair)!.Value;
        if (catalog.ParseHair($"{c.Style}.{c.Color}") is null)
        {
            Refuse(c.Player, Texts.Unknown, context);
            return;
        }
        bool style = current.Style != c.Style, color = current.Color != c.Color;
        if (!style && !color)
        {
            Refuse(c.Player, Texts.Wearing, context);
            return;
        }
        if (color && c.Style == "bald")
        {
            Refuse(c.Player, Texts.Bald, context);
            return;
        }
        long price = (style ? catalog.HairStylePrice(c.Style) : 0) + (color ? catalog.HairColor(c.Color)!.Price : 0);
        if (!wallet.TrySpend(c.Player, price, Texts.Barber, context))
        {
            Refuse(c.Player, Texts.NoMoney, context);
            return;
        }
        Settle(c.Player, s, context);
        var before = closet.Hair;
        closet.Hair = $"{c.Style}.{c.Color}";
        OpenPurchase(c.Player, s, price, [], closet.Hair, new Dictionary<string, string>(closet.Worn, StringComparer.Ordinal), before, context);
        context.Publish(new HairCut(c.Player, closet.Hair, price, CutLine(c.Style, color, context), Reaction(s.Hero, c.Style, c.Color, context.Random)));
        context.Publish(new OutfitChanged(c.Player));
    }

    private static TextKey CutLine(string style, bool colored, SimContext context)
    {
        var kind = colored ? "kleur" : style is "bald" or "buzz" or "undercut" or "mohawk" ? "tondeuse" : "knippen";
        return new TextKey($"wardrobe.hair.cut.{kind}.{(long)(context.Tick * context.Delta) % 2}");
    }

    private TextKey Reaction(Hero hero, string style, string color, DeterministicRandom random)
    {
        var who = hero == Hero.Anita ? "tessa" : "tammo";
        var own = new List<string>(2);
        if (style is "bald" or "mohawk") own.Add(style);
        if (catalog.Appearance.PlayfulColors.Contains(color)) own.Add("playful");
        var line = own.Count > 0 && random.NextDouble() < 0.67 ? own[random.Below(own.Count)] : random.Below(4).ToString(CultureInfo.InvariantCulture);
        return new TextKey($"wardrobe.hair.reaction.{who}.{line}");
    }

    private void Undo(PlayerId player, SimContext context)
    {
        var s = Get(player);
        if (s.Open is not { } open || open.Deadline == 0 || context.Tick >= open.Deadline)
        {
            Refuse(player, Texts.NoUndo, context);
            return;
        }
        s.Open = null;
        var closet = s.Closets[(int)open.Hero];
        // only what was bought goes: a reward earned in the meantime stays
        closet.Owned.ExceptWith(open.Pieces);
        s.Bought -= open.Pieces.Count;
        s.Closets[(int)(open.Hero == Hero.Tammo ? Hero.Anita : Hero.Tammo)].Owned.ExceptWith(open.Twin);
        var before = closet.Worn;
        closet.Worn = open.Before;
        closet.Hair = open.HairBefore;
        wallet.Earn(player, open.Paid, Texts.Undo, context);
        context.Publish(new PurchaseUndone(player, open.Paid));
        Changed(player, s, before, context);
    }

    private void Wear(PlayerId player, string piece, SimContext context)
    {
        var s = Get(player);
        var closet = s.Closet;
        if (catalog.SlotOf(piece) is not { } slot) Refuse(player, Texts.Unknown, context);
        else if (!closet.Owned.Contains(piece)) Refuse(player, Texts.NotOwned, context);
        else if (closet.Worn.GetValueOrDefault(slot) == piece) Refuse(player, Texts.Wearing, context);
        else
        {
            var before = new Dictionary<string, string>(closet.Worn, StringComparer.Ordinal);
            closet.Worn[slot] = piece;
            Changed(player, s, before, context);
        }
    }

    /// <summary>Why a slot cannot be emptied, or null when it can.</summary>
    public TextKey? TakeOffBlock(PlayerId player, string slot)
    {
        var worn = Get(player).Closet.Worn;
        if (!worn.ContainsKey(slot)) return Texts.Empty;
        if (catalog.Data.RequiredSlots.Contains(slot)) return slot == "shoes" ? Texts.Shoes : Texts.Bottom;
        if (slot == "top" && !worn.ContainsKey("outer") || slot == "outer" && !worn.ContainsKey("top")) return Texts.Torso;
        return null;
    }

    private void TakeOff(PlayerId player, string slot, SimContext context)
    {
        if (TakeOffBlock(player, slot) is { } why)
        {
            Refuse(player, why, context);
            return;
        }
        var s = Get(player);
        var before = new Dictionary<string, string>(s.Closet.Worn, StringComparer.Ordinal);
        s.Closet.Worn.Remove(slot);
        Changed(player, s, before, context);
    }

    private void WearSet(PlayerId player, string id, SimContext context)
    {
        var s = Get(player);
        if (catalog.Set(id) is not { Story: false } set) Refuse(player, Texts.Unknown, context);
        else if (!set.Pieces.All(s.Closet.Owned.Contains)) Refuse(player, Texts.Missing, context);
        else
        {
            var before = new Dictionary<string, string>(s.Closet.Worn, StringComparer.Ordinal);
            PutOn(s.Closet, set);
            Changed(player, s, before, context);
        }
    }

    private void StyleHair(StyleHairCommand c, SimContext context)
    {
        var s = Get(c.Player);
        var hair = $"{c.Style}.{c.Color}";
        if (catalog.ParseHair(hair) is null) Refuse(c.Player, Texts.Unknown, context);
        else if (!OwnedHairStyles(c.Player).Contains(c.Style) || !OwnedHairColors(c.Player).Contains(c.Color)) Refuse(c.Player, Texts.NoHair, context);
        else if (s.Closet.Hair != hair)
        {
            // what grows on the head now stays available after the change
            var parts = s.Closet.Hair.Split('.');
            s.Closet.HairStyles.Add(parts[0]);
            s.Closet.HairColors.Add(parts[1]);
            s.Closet.Hair = hair;
            context.Publish(new OutfitChanged(c.Player));
        }
    }

    private void SetBody(SetBodyCommand c, SimContext context)
    {
        var closet = Get(c.Player).Closet;
        if (!catalog.IsBody(c.Body)) Refuse(c.Player, Texts.Unknown, context);
        else if (closet.Body != c.Body)
        {
            closet.Body = c.Body;
            context.Publish(new OutfitChanged(c.Player));
        }
    }
}
