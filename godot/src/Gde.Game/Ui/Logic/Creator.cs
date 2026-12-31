using Gde.Core;
using Gde.Wardrobe;

namespace Gde.Ui;

/// <summary>
/// The character creator at the start of a game (game/js/karaktermaker.js, stand 'begin'): body, skin, hair, face and
/// start clothes of Tammo and Tessa. Nothing reaches the game until <see cref="Commands"/>; per player, so in
/// multiplayer everyone makes their own.
/// </summary>
public sealed class Creator(WardrobeCatalog catalog)
{
    /// <summary>The clothing slots that can be picked at the start; the face follows the appearance.</summary>
    public static readonly string[] Slots = ["hat", "outer", "top", "bottom", "shoes", "back"];
    private static readonly string[] MayBeEmpty = ["hat", "outer", "back"];

    private sealed class Draft
    {
        public readonly Dictionary<string, string> Values = new(StringComparer.Ordinal);
        /// <summary>Null while the start clothes are the character's own.</summary>
        public Dictionary<string, string>? Clothes;

        public bool Touched => Values.Count > 0 || Clothes is not null;
    }

    private readonly Draft[] _drafts = [new(), new()];
    private int _seed = 1;

    /// <summary>The characters the screen offers: both, or only the one being made (a creator per character).</summary>
    public IReadOnlyList<Hero> Who(bool single) => single ? [Hero] : [Hero.Tammo, Hero.Anita];

    public WardrobeCatalog Catalog => catalog;
    public Hero Hero { get; set; }
    private Draft Now => _drafts[(int)Hero];

    public string Value(string field) => Now.Values.GetValueOrDefault(field) ?? catalog.Appearance.Defaults[Hero.Id()][field];

    /// <summary>The options of a field that are drawn.</summary>
    public AppearanceOption[] Options(string field) => [.. catalog.Appearance.Fields.First(f => f.Id == field).Options.Where(o => o.Drawn)];

    public void Set(string field, string option)
    {
        if (!Options(field).Any(o => o.Id == option)) return;
        if (option == catalog.Appearance.Defaults[Hero.Id()][field]) Now.Values.Remove(field);
        else Now.Values[field] = option;
    }

    /// <summary>One step through the options of a field, around.</summary>
    public void Next(string field, int step = 1)
    {
        var options = Options(field);
        var at = Array.FindIndex(options, o => o.Id == Value(field));
        Set(field, options[((at + step) % options.Length + options.Length) % options.Length].Id);
    }

    public Appearance Look() => Appearance.Clean(catalog, Hero, Now.Values);

    /// <summary>The clothes chosen for the start, without the face piece.</summary>
    public IReadOnlyDictionary<string, string> Clothes() => Now.Clothes ?? Own(Hero);

    private Dictionary<string, string> Own(Hero hero)
    {
        var worn = new Dictionary<string, string>(catalog.Data.DefaultWorn[hero.Id()], StringComparer.Ordinal);
        worn.Remove("face");
        return worn;
    }

    /// <summary>What the preview wears: the clothes with the hair, body and face of the appearance.</summary>
    public Dictionary<string, string> Worn()
    {
        var look = Look();
        var worn = new Dictionary<string, string>(Clothes(), StringComparer.Ordinal)
        {
            [ClothingRules.Hair] = look.HairPiece,
            [ClothingRules.Body] = look["bouw"],
        };
        if (catalog.Appearance.Fields.First(f => f.Id == "gezicht").Options.First(o => o.Id == look["gezicht"]).Piece is { } face) worn["face"] = face;
        return worn;
    }

    /// <summary>The whole outfits: the own clothes (null) and the start looks, one per combination of top and bottom.</summary>
    public IReadOnlyList<(string Id, IReadOnlyDictionary<string, string>? Worn)> Outfits()
    {
        var list = new List<(string, IReadOnlyDictionary<string, string>?)> { ("eigen", null) };
        var seen = new HashSet<(string?, string?)>();
        foreach (var look in catalog.Appearance.StartOutfits.GetValueOrDefault(Hero.Id()) ?? [])
        {
            var top = catalog.Parse(look.Worn.GetValueOrDefault("top"))?.Item.Id;
            if (top is null || !seen.Add((top, catalog.Parse(look.Worn.GetValueOrDefault("bottom"))?.Item.Id))) continue;
            list.Add((look.Id, look.Worn));
        }
        return list;
    }

    /// <summary>The outfit that is on; "" for an own mix.</summary>
    public string Outfit() => Now.Clothes is not { } clothes
        ? "eigen"
        : Outfits().FirstOrDefault(o => o.Worn is not null && Slots.All(s => o.Worn.GetValueOrDefault(s) == clothes.GetValueOrDefault(s))).Id ?? "";

    public void PickOutfit(string id)
    {
        var outfit = Outfits().FirstOrDefault(o => o.Id == id);
        if (outfit.Id is null) return;
        Now.Clothes = outfit.Worn is null ? null : ClothingRules.EnsureDressed(catalog, outfit.Worn, Hero);
        Now.Clothes?.Remove("face");
    }

    /// <summary>The garments for a slot: what the own clothes and the start looks of both hold; "" is nothing.</summary>
    public IReadOnlyList<string> Items(string slot)
    {
        var worn = catalog.Data.DefaultWorn.Values.Concat(catalog.Appearance.StartOutfits.Values.SelectMany(l => l).Select(l => l.Worn));
        var items = worn.Select(w => catalog.Parse(w.GetValueOrDefault(slot))?.Item.Id).OfType<string>().Distinct();
        return MayBeEmpty.Contains(slot) ? ["", .. items] : [.. items];
    }

    /// <summary>A dress covers the bottom too.</summary>
    public bool Dress() => catalog.Parse(Clothes().GetValueOrDefault("top"))?.Item.Kind == "dress";

    public void PickItem(string slot, string item)
    {
        if (!Slots.Contains(slot) || !Items(slot).Contains(item)) return;
        var worn = new Dictionary<string, string>(Clothes(), StringComparer.Ordinal);
        if (item == "") worn.Remove(slot);
        else
        {
            var def = catalog.Item(item)!;
            var colour = catalog.Parse(worn.GetValueOrDefault(slot))?.Color;
            worn[slot] = $"{item}.{(colour is not null && def.Colors.Contains(colour) ? colour : def.Colors[0])}";
            if (def.Kind == "dress") worn.Remove("bottom");
            else if (slot == "top" && !worn.ContainsKey("bottom")) worn["bottom"] = catalog.Data.DefaultWorn[Hero.Id()]["bottom"];
        }
        // never less on than the game would let someone leave with
        Now.Clothes = ClothingRules.EnsureDressed(catalog, worn, Hero);
    }

    public void PickColor(string slot, string colour)
    {
        if (catalog.Parse(Clothes().GetValueOrDefault(slot)) is not { } piece || !piece.Item.Colors.Contains(colour)) return;
        Now.Clothes = new Dictionary<string, string>(Clothes(), StringComparer.Ordinal) { [slot] = $"{piece.Item.Id}.{colour}" };
    }

    /// <summary>"Verras me": a whole other person, the same one for the same number of presses.</summary>
    public void Random()
    {
        var seed = ++_seed;
        var drawn = Appearance.Random(catalog, Hero, seed);
        foreach (var (field, value) in drawn.Values) Set(field, value);
        var outfits = Outfits();
        PickOutfit(outfits[seed % outfits.Count].Id);
    }

    /// <summary>Back to how the character was.</summary>
    public void Reset()
    {
        Now.Values.Clear();
        Now.Clothes = null;
    }

    /// <summary>"Overslaan": the standard look for everybody, and who is played stays as chosen.</summary>
    public void Skip()
    {
        foreach (var draft in _drafts)
        {
            draft.Values.Clear();
            draft.Clothes = null;
        }
    }

    /// <summary>
    /// What has to go to the simulation; an untouched character sends nothing, as when the creator is skipped.
    /// <paramref name="playing"/> is who the player is now.
    /// </summary>
    public IEnumerable<ICommand> Commands(PlayerId player, Hero playing = Hero.Tammo)
    {
        // the story has to follow: who is played decides the voices and who comes along
        if (Hero != playing)
        {
            yield return new ChooseHeroCommand(player, Hero);
            yield return new Gde.Story.SwitchCharacter(player);
        }
        foreach (var hero in new[] { Hero.Tammo, Hero.Anita })
        {
            var draft = _drafts[(int)hero];
            if (draft.Touched)
                yield return new CreateCharacterCommand(player, hero, new Dictionary<string, string>(draft.Values),
                    Clothes: draft.Clothes is null ? null : new Dictionary<string, string>(draft.Clothes));
        }
    }
}

/// <summary>What the game knows of somebody who joined another game, for <see cref="JoinerGate"/>.</summary>
public readonly record struct JoinerMoment(bool Guest, bool Busy, bool Created, bool History);

/// <summary>
/// When somebody who joins gets the creator: on their own screen, once per visit, after the films and whatever else
/// is up, and never over a story that is under way (the creator replaces the clothes that are worn). Nobody waits.
/// </summary>
public sealed class JoinerGate
{
    /// <summary>So long nothing else has the screen: the scenes of the opening follow each other with small gaps.</summary>
    public const double Calm = 3;

    /// <summary>After this long without the seat having arrived it is mid-play: the moment for a creator has gone.</summary>
    public const double TooLate = 30;

    private double _calm, _waited;
    private bool _asked;

    /// <param name="arrived">Whether the seat holds the joiner's own game by now; asked only when all else is ready.</param>
    public bool Due(in JoinerMoment moment, Func<bool> arrived, double delta)
    {
        if (!moment.Guest) (_asked, _calm, _waited) = (false, 0, 0);
        if (!moment.Guest || _asked) return false;
        if (moment.Busy)
        {
            _calm = 0;
            return false;
        }
        _waited += delta;
        if (_waited > TooLate) _asked = true;
        if (_asked || (_calm += delta) < Calm) return false;
        _calm = 0;
        // until then the seat is a fresh one, which says nothing about this player
        if (!arrived()) return false;
        _asked = true;
        return !moment.Created && !moment.History;
    }
}
