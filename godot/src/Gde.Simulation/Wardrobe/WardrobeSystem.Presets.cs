using Gde.Core;

namespace Gde.Wardrobe;

public sealed partial class WardrobeSystem
{
    private bool IsSlot(int index) => index >= 0 && index < catalog.Rules.PresetCount;

    private void SavePreset(SavePresetCommand c, SimContext context)
    {
        if (!IsSlot(c.Index)) return;
        var closet = Get(c.Player).Closet;
        closet.Overwritten = closet.Presets[c.Index] is { } old ? (c.Index, old) : null;
        closet.Presets[c.Index] = new Preset(Closet.CleanName(catalog, c.Name), closet.OwnOutfit());
    }

    private void RestorePreset(PlayerId player, SimContext context)
    {
        var closet = Get(player).Closet;
        if (closet.Overwritten is not var (index, preset))
        {
            Refuse(player, Texts.NothingToUndo, context);
            return;
        }
        closet.Presets[index] = preset;
        closet.Overwritten = null;
    }

    private void ImportPreset(ImportPresetCommand c, SimContext context)
    {
        if (!IsSlot(c.Index) || Codes.DecodeOutfit(catalog, c.Code) is not { } worn)
        {
            Refuse(c.Player, Texts.BadCode, context);
            return;
        }
        Get(c.Player).Closet.Presets[c.Index] = new Preset(Closet.CleanName(catalog, c.Name), worn);
    }

    /// <summary>Puts on a preset as far as the wardrobe has it; null with the reason when nothing wearable is left.</summary>
    private IReadOnlyList<string>? Apply(Closet closet, Preset preset, out TextKey why)
    {
        why = default;
        var next = new Dictionary<string, string>(StringComparer.Ordinal);
        var missing = new List<string>();
        foreach (var slot in catalog.Data.Slots)
        {
            if (!preset.Worn.TryGetValue(slot, out var piece)) continue;
            if (closet.Owned.Contains(piece)) next[slot] = piece;
            else missing.Add(piece);
        }
        if (!ClothingRules.HasTorso(next) && !ClothingRules.OnePiece(next) && !ClothingRules.HasTorso(closet.Worn))
        {
            why = Texts.Torso;
            return null;
        }
        foreach (var slot in catalog.Data.RequiredSlots)
            if (!next.ContainsKey(slot) && closet.Worn.TryGetValue(slot, out var keep)) next[slot] = keep;
        if (!ClothingRules.HasTorso(next) && !ClothingRules.OnePiece(next))
            foreach (var slot in (string[])["top", "outer"])
                if (closet.Worn.TryGetValue(slot, out var keep)) next[slot] = keep;
        closet.Worn = next;
        if (preset.Worn.TryGetValue(ClothingRules.Hair, out var hair)) closet.Hair = hair;
        if (preset.Worn.TryGetValue(ClothingRules.Body, out var body)) closet.Body = body;
        return missing;
    }

    private void WearPreset(PlayerId player, int index, SimContext context)
    {
        var s = Get(player);
        if (!IsSlot(index) || s.Closet.Presets[index] is not { } preset)
        {
            Refuse(player, Texts.EmptyPreset, context);
            return;
        }
        var before = new Dictionary<string, string>(s.Closet.Worn, StringComparer.Ordinal);
        if (Apply(s.Closet, preset, out var why) is not { } missing)
        {
            Refuse(player, why, context);
            return;
        }
        context.Publish(new PresetWorn(player, index, missing));
        Changed(player, s, before, context);
    }

    private void CyclePreset(PlayerId player, int direction, SimContext context)
    {
        var closet = Get(player).Closet;
        var filled = Enumerable.Range(0, closet.Presets.Length).Where(i => closet.Presets[i] is not null).ToList();
        if (filled.Count == 0)
        {
            Refuse(player, Texts.NoPreset, context);
            return;
        }
        var step = direction < 0 ? -1 : 1;
        var worn = EffectiveWorn(player);
        var here = filled.Where(i => ClothingRules.Matches(catalog, closet.Presets[i]!.Worn, worn)).ToList();
        var at = here.Count == 0 ? -1 : filled.IndexOf(step > 0 ? here[^1] : here[0]);
        var start = at >= 0 ? at : step > 0 ? -1 : 0;
        for (var k = 1; k <= filled.Count; k++)
        {
            var next = filled[((start + step * k) % filled.Count + filled.Count) % filled.Count];
            if (here.Contains(next)) continue;
            var before = closet.Worn;
            if (Apply(closet, closet.Presets[next]!, out _) is not { } missing) continue;
            context.Publish(new PresetWorn(player, next, missing));
            Changed(player, Get(player), before, context);
            return;
        }
        Refuse(player, Texts.OnlyPreset, context);
    }
}
