using Gde.Core;
using Gde.Game.Business;
using Gde.Game.Characters;
using Gde.Wardrobe;

namespace Gde.Game.Wardrobe;

/// <summary>
/// The wardrobe at home: clothes per slot, sets, saved outfits, hair and body. Buying happens in the shops.
/// Build is the list the pause menu still shows; the closet at home shows the rack.
/// </summary>
public sealed partial class ClosetPages(WardrobeSystem wardrobe, Func<TextKey, string> texts) : FigurePages(wardrobe, texts)
{
    private string? _slot;

    /// <summary>Outfit codes go by the clipboard; without these the lines are not offered.</summary>
    public Action<string>? Copy { get; init; }
    public Func<string>? Paste { get; init; }

    public override string Icon => "t-shirt";
    public override string Title => T("wardrobeui.closet.title");

    public override IReadOnlyList<string> Tabs =>
        [T("wardrobeui.tab.clothes"), T("wardrobeui.tab.sets"), T("wardrobeui.tab.outfits"), T("wardrobeui.tab.self")];

    public override void Opened() => _slot = null;

    public override PersonStyle Figure() => PersonStyle.Of(Wardrobe, Me);

    public override Sheet Build(int tab)
    {
        var sheet = new Sheet();
        switch (tab)
        {
            case 0: Clothes(sheet); break;
            case 1: Sets(sheet); break;
            case 2: Outfits(sheet); break;
            default: Self(sheet); break;
        }
        return sheet;
    }

    private string Name(string piece) =>
        Catalog.Parse(piece) is { } p ? F("wardrobeui.piece", T(p.Item.Name), T(new TextKey($"wardrobe.color.{p.Color}"))) : piece;

    private void Clothes(Sheet sheet)
    {
        var worn = Wardrobe.OwnOutfit(Me);
        // what these clothes do with the police (kledingkeuze.js)
        sheet.Line(Wardrobe.Stealth(Me) is > 0 and var stars
            ? $"Incognito: omkleden buiten zicht van de politie haalt {stars} sterren weg."
            : "Omkleden buiten zicht van de politie (ander shirt of jas) haalt één ster weg.");
        foreach (var slot in Catalog.Data.Slots)
        {
            var on = worn.GetValueOrDefault(slot);
            var open = _slot == slot;
            sheet.Line(F("wardrobeui.slot", T($"wardrobe.slot.{slot}.name"), on is null ? T($"wardrobe.slot.{slot}.empty") : Name(on)),
                new Choice(T(open ? "wardrobeui.fold" : "wardrobeui.change"), Local: () => _slot = open ? null : slot));
            if (!open) continue;
            var block = Wardrobe.TakeOffBlock(Me, slot);
            var choices = new List<Choice>();
            if (on is not null) choices.Add(new Choice(T("wardrobeui.take_off"), new TakeOffCommand(Me, slot), block is null));
            choices.AddRange(Wardrobe.Owned(Me).Where(p => Catalog.SlotOf(p) == slot).Order(StringComparer.Ordinal)
                .Select(p => new Choice(p == on ? F("businessui.selected", Name(p)) : Name(p), new WearPieceCommand(Me, p), p != on)));
            sheet.Line(on is not null && block is { } why ? T(why) : "", [.. choices]);
        }
    }

    private void Sets(Sheet sheet)
    {
        var owned = Wardrobe.Owned(Me);
        var hero = Wardrobe.HeroOf(Me).Id();
        var worn = Wardrobe.OwnOutfit(Me);
        var any = false;
        foreach (var set in Catalog.Data.Sets)
        {
            if (set.Story || set.Character is not null && set.Character != hero || !set.Pieces.All(owned.Contains)) continue;
            any = true;
            var on = ClothingRules.Wears(Catalog, worn, set.Pieces);
            sheet.Line(F("wardrobeui.set", T(set.Name), T(set.Description)),
                new Choice(T(on ? "wardrobeui.wearing" : "wardrobeui.wear"), new WearSetCommand(Me, set.Id), !on));
        }
        if (!any) sheet.Line(T("wardrobeui.sets.none"));
    }

    private void Outfits(Sheet sheet)
    {
        var presets = Wardrobe.Presets(Me);
        var worn = Wardrobe.OwnOutfit(Me);
        for (var i = 0; i < presets.Count; i++)
        {
            var preset = presets[i];
            var name = preset is { Name.Length: > 0 } ? preset.Name : string.Format(T("wardrobe.preset.default"), i + 1);
            var on = preset is not null && ClothingRules.Matches(Catalog, preset.Worn, worn);
            sheet.Line(preset is null ? F("wardrobeui.outfit.empty", name) : on ? F("businessui.selected", name) : name,
                new Choice(T("wardrobeui.wear"), new WearPresetCommand(Me, i), preset is not null && !on),
                new Choice(T("wardrobeui.outfit.save"), new SavePresetCommand(Me, i, preset?.Name ?? "")),
                new Choice(T("wardrobeui.outfit.clear"), new ClearPresetCommand(Me, i), preset is not null));
            var slot = i;
            var codes = new List<Choice>();
            if (Copy is { } copy && preset is not null)
                codes.Add(new Choice(T("wardrobeui.outfit.copy"), Local: () => copy(Codes.EncodeOutfit(Catalog, preset.Worn))));
            if (Paste is { } paste && Send is { } send)
                codes.Add(new Choice(T("wardrobeui.outfit.paste"), Local: () => send(new ImportPresetCommand(Me, slot, paste(), ""))));
            if (codes.Count > 0) sheet.Line("", [.. codes]);
        }
        sheet.Line("", new Choice(T("wardrobeui.outfit.next"), new CyclePresetCommand(Me, 1)),
            new Choice(T("wardrobeui.outfit.restore"), new RestorePresetCommand(Me)));
    }

    private void Self(Sheet sheet)
    {
        var worn = Wardrobe.OwnOutfit(Me);
        var hair = worn[ClothingRules.Hair].Split('.');
        var body = worn.GetValueOrDefault(ClothingRules.Body, ClothingRules.NormalBody);
        sheet.Line(T("wardrobeui.hair.style"), [.. Wardrobe.OwnedHairStyles(Me).Select(s =>
            new Choice(T($"wardrobe.hair.style.{s}"), new StyleHairCommand(Me, s, hair[1]), s != hair[0]))]);
        sheet.Line(T("wardrobeui.hair.color"), [.. Wardrobe.OwnedHairColors(Me).Select(c =>
            new Choice(T($"wardrobe.hair.color.{c}"), new StyleHairCommand(Me, hair[0], c), c != hair[1]))]);
        sheet.Line(T("wardrobeui.body"), [.. Catalog.Appearance.Bodies.Select(b =>
            new Choice(T(b.Name), new SetBodyCommand(Me, b.Id), b.Id != body))]);
    }
}
