using Gde.Core;

namespace Gde.Wardrobe;

public sealed partial class WardrobeSystem
{
    private void SavePreset(SavePresetCommand c, SimContext context)
    {
        if (c.Index < 0 || c.Index >= Catalog.Data.PresetCount) { Refuse(c.Player, WardrobeTexts.NoSlotIndex, context); return; }
        var closet = Get(c.Player).Closet;
        closet.PresetUndo = closet.Presets[c.Index] is { } old ? (c.Index, old) : null;
        var worn = new Dictionary<string, string>(closet.Worn, StringComparer.Ordinal) { ["hair"] = closet.Hair, ["body"] = closet.Body };
        closet.Presets[c.Index] = new OutfitPreset(Closet.CleanName(Catalog, c.Name), worn);
    }

    private void UndoPreset(PlayerId player, SimContext context)
    {
        var closet = Get(player).Closet;
        if (closet.PresetUndo is not { } u) { Refuse(player, WardrobeTexts.NoUndoPreset, context); return; }
        closet.Presets[u.Index] = u.Preset;
        closet.PresetUndo = null;
    }

    // Puts a saved outfit on; what is missing is skipped. Returns why it could not, or null.
    private TextKey? WearPreset(PlayerId player, int index)
    {
        var closet = Get(player).Closet;
        if (index < 0 || index >= closet.Presets.Length || closet.Presets[index] is not { } preset) return WardrobeTexts.NoPreset;
        var next = new Dictionary<string, string>(StringComparer.Ordinal);
        foreach (var slot in Catalog.Data.Slots)
            if (preset.Worn.GetValueOrDefault(slot) is { } piece && closet.Owned.Contains(piece)) next[slot] = piece;
        if (!Closet.HasTorso(next) && !Closet.HasTorso(closet.Worn)) return WardrobeTexts.PresetTorso;
        foreach (var slot in Catalog.Data.RequiredSlots)
            if (!next.ContainsKey(slot) && closet.Worn.TryGetValue(slot, out var keep)) next[slot] = keep;
        if (!Closet.HasTorso(next))
            foreach (var slot in (string[])["top", "outer"])
                if (closet.Worn.TryGetValue(slot, out var keep)) next[slot] = keep;
        closet.Worn = next;
        if (preset.Worn.GetValueOrDefault("hair") is { } hair && Codes.TryHair(hair, out _, out _)) closet.Hair = hair;
        if (preset.Worn.GetValueOrDefault("body") is { } body && Catalog.Body(body) is not null) closet.Body = body;
        return null;
    }

    private void AfterPreset(PlayerId player, Dictionary<string, string> before, SimContext context)
    {
        Changed(player, context);
        var s = Get(player);
        Disguise(player, Reactions.DisguiseStars(before, s.Closet.Worn, s.Hero, Stealth(player)), context);
    }

    private bool PresetMatches(OutfitPreset p, Dictionary<string, string> worn) =>
        Catalog.Data.Slots.All(s => p.Worn.GetValueOrDefault(s) == worn.GetValueOrDefault(s))
        && (p.Worn.GetValueOrDefault("hair") is not { } hair || hair == worn.GetValueOrDefault("hair"))
        && (p.Worn.GetValueOrDefault("body") is not { } body || body == worn.GetValueOrDefault("body", "gemiddeld"));

    // The quick-change key: on to the next saved outfit. Looks that are already worn count as one stop.
    private void Cycle(CyclePresetCommand c, SimContext context)
    {
        var s = Get(c.Player);
        if (context.Tick - s.LastCycle < CycleCooldownTicks) return;
        s.LastCycle = context.Tick;
        if (s.StoryKey is not null) { Refuse(c.Player, WardrobeTexts.Story, context); return; }
        if (s.Kits.TryGetValue(s.Hero, out var kit)) { Refuse(c.Player, kit.Work ? WardrobeTexts.Work : WardrobeTexts.Kit, context); return; }
        var presets = s.Closet.Presets;
        var filled = Enumerable.Range(0, presets.Length).Where(i => presets[i] is not null).ToList();
        if (filled.Count == 0) { Refuse(c.Player, WardrobeTexts.NoPresets, context); return; }
        var worn = EffectiveWorn(c.Player);
        var direction = c.Direction < 0 ? -1 : 1;
        var here = filled.Where(i => PresetMatches(presets[i]!, worn)).ToList();
        var current = here.Count > 0 ? (direction > 0 ? here[^1] : here[0]) : -1;
        var at = filled.IndexOf(current);
        var from = at < 0 ? (direction > 0 ? -1 : 0) : at;
        TextKey? failed = null;
        for (var k = 1; k <= filled.Count; k++)
        {
            var next = filled[((from + direction * k) % filled.Count + filled.Count) % filled.Count];
            if (here.Contains(next)) continue;
            var before = new Dictionary<string, string>(s.Closet.Worn, StringComparer.Ordinal);
            failed = WearPreset(c.Player, next);
            if (failed is null) { AfterPreset(c.Player, before, context); return; }
        }
        Refuse(c.Player, failed ?? WardrobeTexts.OnlyPreset, context);
    }

    private void ImportPreset(ImportPresetCommand c, SimContext context)
    {
        if (c.Index < 0 || c.Index >= Catalog.Data.PresetCount) Refuse(c.Player, WardrobeTexts.NoSlotIndex, context);
        else if (Codes.Decode(c.Code) is not { } worn) Refuse(c.Player, WardrobeTexts.NoCode, context);
        else Get(c.Player).Closet.Presets[c.Index] = new OutfitPreset("", Closet.Clean(Catalog, worn));
    }
}
