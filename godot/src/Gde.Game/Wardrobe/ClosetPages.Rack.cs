using Gde.Wardrobe;

namespace Gde.Game.Wardrobe;

/// <summary>The closet as a mirror and a rack: what is picked is on at once, because it is already owned.</summary>
public sealed partial class ClosetPages
{
    private int _preset;
    private string? _extra;

    public override IReadOnlyList<Place> Places =>
        [.. new[] { "outfits", "hair", "hat", "glasses", "top", "outer", "bottom", "shoes", "back", "extra", "body" }.Select(PlaceFor)];

    public override string Stamp() => base.Stamp() + $"|{_preset}|{_extra}|{Cut}|" + string.Join(',', Wardrobe.Presets(Me).Select(p => p is null ? "-" : string.Join(';', p.Worn.Values)));

    private void Do(Gde.Core.ICommand command) => Send?.Invoke(command);

    public override Rack Rack(string place) => place switch
    {
        "outfits" => OutfitRack(),
        "hair" => HairRack(),
        "body" => BodyRack(),
        _ => SlotRack(place),
    };

    private Rack SlotRack(string place)
    {
        var worn = Wardrobe.OwnOutfit(Me);
        var owned = Wardrobe.Owned(Me).Order(StringComparer.Ordinal).ToList();
        var cards = new List<Card>();
        var slots = SlotsOf(place).ToList();
        foreach (var slot in slots)
        {
            var on = worn.GetValueOrDefault(slot);
            if (slots.Count == 1 && Wardrobe.TakeOffBlock(Me, slot) is null)
                cards.Add(new Card("none:" + slot, T("wardrobeui.none"), null, Crop.Full, on is null, () => Do(new TakeOffCommand(Me, slot))));
            foreach (var kind in owned.Where(p => Catalog.SlotOf(p) == slot && InCut(p)).GroupBy(p => Catalog.Parse(p)!.Value.Item))
            {
                var mine = kind.Contains(on);
                var piece = mine ? on! : kind.First();
                cards.Add(new Card("item:" + kind.Key.Id, T(kind.Key.Name), With([piece]), CropOf(slot), mine, () =>
                {
                    _extra = slot;
                    // pressing what is on takes it off again, where that is allowed
                    if (mine && slots.Count > 1 && Wardrobe.TakeOffBlock(Me, slot) is null) Do(new TakeOffCommand(Me, slot));
                    else Do(new WearPieceCommand(Me, piece));
                }));
            }
        }

        var chosen = slots.Count == 1 ? slots[0] : _extra is { } last && slots.Contains(last) ? last : slots.FirstOrDefault(worn.ContainsKey);
        var swatches = new List<Swatch>();
        if (chosen is not null && worn.GetValueOrDefault(chosen) is { } now && Catalog.Parse(now) is { } parsed)
            swatches.AddRange(owned.Where(p => Catalog.Parse(p)?.Item == parsed.Item).Select(p =>
            {
                var colour = Catalog.Parse(p)!.Value.Color;
                return new Swatch(ColourName(colour), ColourOf(colour), p == now, () => Do(new WearPieceCommand(Me, p)));
            }));
        return new Rack(cards, swatches, [], [], cards.Count == 0 ? T("wardrobeui.rack.empty") : "") { Filters = Cuts() };
    }

    private Rack HairRack()
    {
        var hair = Wardrobe.OwnOutfit(Me)[ClothingRules.Hair].Split('.');
        var cards = Wardrobe.OwnedHairStyles(Me).Select(style =>
            new Card("hair:" + style, T($"wardrobe.hair.style.{style}"), With([], bare: true) with { HairStyle = style }, Crop.Head,
                style == hair[0], () => Do(new StyleHairCommand(Me, style, hair[1])))).ToList();
        var swatches = Wardrobe.OwnedHairColors(Me).Select(c => new Swatch(T($"wardrobe.hair.color.{c}"),
            HairShade(c), c == hair[1], () => Do(new StyleHairCommand(Me, hair[0], c)))).ToList();
        return new Rack(cards, swatches, [], []);
    }

    private Godot.Color HairShade(string colour) => new(((uint)(Catalog.HairColor(colour)?.Hex ?? Characters.PersonStyle.NaturalHair) << 8) | 0xff);

    private Rack BodyRack()
    {
        var worn = Wardrobe.OwnOutfit(Me);
        var now = worn.GetValueOrDefault(ClothingRules.Body, ClothingRules.NormalBody);
        var cards = Catalog.Appearance.Bodies.Select(b =>
        {
            var look = new Dictionary<string, string>(Wardrobe.EffectiveWorn(Me), StringComparer.Ordinal) { [ClothingRules.Body] = b.Id };
            return new Card("body:" + b.Id, T(b.Name), Styled(look), Crop.Full, b.Id == now, () => Do(new SetBodyCommand(Me, b.Id)));
        }).ToList();
        return new Rack(cards, [], [], []);
    }

    // the sets of the story that are owned whole, then the outfits the player saved
    private Rack OutfitRack()
    {
        var owned = Wardrobe.Owned(Me);
        var hero = Wardrobe.HeroOf(Me).Id();
        var worn = Wardrobe.OwnOutfit(Me);
        var cards = new List<Card>();
        foreach (var set in Catalog.Data.Sets)
        {
            if (set.Story || set.Character is not null && set.Character != hero || !set.Pieces.All(owned.Contains)) continue;
            cards.Add(new Card("set:" + set.Id, T(set.Name), With(set.Pieces), Crop.Full, false,
                () => Do(new WearSetCommand(Me, set.Id)), Mine: ClothingRules.Wears(Catalog, worn, set.Pieces)));
        }
        var presets = Wardrobe.Presets(Me);
        _preset = Math.Clamp(_preset, 0, Math.Max(0, presets.Count - 1));
        for (var i = 0; i < presets.Count; i++)
        {
            var at = i;
            var preset = presets[i];
            var name = preset is { Name.Length: > 0 } ? preset.Name : string.Format(T("wardrobe.preset.default"), i + 1);
            cards.Add(new Card("preset:" + i, name, preset is null ? null : Styled(preset.Worn), Crop.Full, i == _preset, () =>
            {
                _preset = at;
                if (preset is not null) Do(new WearPresetCommand(Me, at));
            }, Icon: "plus"));
        }

        var chosen = _preset < presets.Count ? presets[_preset] : null;
        var deeds = new List<Deed> { new(T("wardrobeui.keep_short"), "floppy-disk", () => Do(new SavePresetCommand(Me, _preset, chosen?.Name ?? ""))) };
        if (chosen is not null) deeds.Add(new Deed(T("wardrobeui.outfit.clear"), "trash", () => Do(new ClearPresetCommand(Me, _preset))));
        if (Copy is { } copy && chosen is not null)
            deeds.Add(new Deed(T("wardrobeui.copy_short"), "upload-simple", () => copy(Codes.EncodeOutfit(Catalog, chosen.Worn))));
        if (Paste is { } paste)
            deeds.Add(new Deed(T("wardrobeui.paste_short"), "download-simple", () => Do(new ImportPresetCommand(Me, _preset, paste(), ""))));
        deeds.Add(new Deed(T("wardrobeui.restore_short"), "arrow-counter-clockwise", () => Do(new RestorePresetCommand(Me))));
        return new Rack(cards, [], deeds, []);
    }
}
