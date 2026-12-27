using System.Text.Json.Nodes;
using Gde.Core;
using Gde.Saving;
using Sim = Gde.Core.Simulation;

namespace Gde.Ui;

public readonly record struct SaveRow(int Slot, string Name, DateTimeOffset SavedAt, TextKey? Problem, bool CanLoad, bool CanOverwrite);

public readonly record struct SaveResult(bool Ok, TextKey Message);

/// <summary>
/// What the save slot screens do, on top of <see cref="SaveStore"/>. Loading replaces the world of everyone,
/// so with others connected it is a proposal to the group and never one player's (or the host's) right.
/// </summary>
public sealed class SaveMenu(SaveStore store, Sim simulation, PlayerId player, string playerName)
{
    public static readonly TextKey Saved = new("ui.saved"), Loaded = new("ui.loaded"), Empty = new("ui.no_save"),
        GroupDecides = new("ui.save.group"), Deleted = new("ui.save.deleted"), Imported = new("ui.notice.imported"),
        Exported = new("ui.save.exported");

    /// <summary>The state to write; the game adds what only its presentation knows.</summary>
    public Func<JsonObject>? Capture { get; set; }

    /// <summary>Called after a state was applied to the simulation and this player rejoined.</summary>
    public Action<JsonObject>? Applied { get; set; }

    /// <summary>Called with the slot a game was just written to.</summary>
    public Action<int>? Wrote { get; set; }

    /// <summary>How many autosaves are kept before the oldest is written over.</summary>
    public const int AutoSlots = 3;

    // the autosave of the game that runs now; a manual save is never written over
    private int? _auto;

    public bool Alone => simulation.Players.All(p => !p.Connected || p.Id == player);

    public List<SaveRow> Rows()
    {
        var rows = store.List().Select(s => new SaveRow(s.Slot, s.Name, s.SavedAt,
            s.Status switch
            {
                ReadStatus.Broken => SavingTexts.Broken,
                ReadStatus.Newer => SavingTexts.Newer,
                _ => null,
            },
            s.Status is ReadStatus.Ok or ReadStatus.Recovered,
            s.Status != ReadStatus.Newer)).ToList();
        rows.Sort((a, b) => b.SavedAt.CompareTo(a.SavedAt));
        return rows;
    }

    public int? Latest => store.Latest();

    /// <summary>A null slot takes a free one.</summary>
    public SaveResult Save(int? slot, string name)
    {
        var state = Capture?.Invoke() ?? simulation.Save();
        var target = slot ?? store.FreeSlot();
        var status = store.Write(target, state, name);
        if (status == WriteStatus.Ok) Wrote?.Invoke(target);
        return status switch
        {
            WriteStatus.Ok => new(true, Saved),
            WriteStatus.SlotHoldsNewer => new(false, SavingTexts.SlotHoldsNewer),
            _ => new(false, SavingTexts.WriteFailed),
        };
    }

    /// <summary>
    /// Saves into the autosave slot of this game, recognised by its name; a renamed one is the player's own.
    /// A new game takes a new slot, until there are <see cref="AutoSlots"/>: then the oldest one.
    /// </summary>
    public SaveResult Auto(string name)
    {
        var mine = Rows().Where(r => r.Name == SaveStore.CleanName(name) && r.CanOverwrite).ToList();
        var slot = mine.Any(r => r.Slot == _auto) ? _auto!.Value
            : mine.Count < AutoSlots ? store.FreeSlot() : mine[^1].Slot;
        var result = Save(slot, name);
        if (result.Ok) _auto = slot;
        return result;
    }

    public SaveResult Load(int slot)
    {
        if (!Alone) return new(false, GroupDecides);
        var result = store.Load(slot);
        if (result.Document is not { } document || result.Status == ReadStatus.Newer)
            return new(false, result.Message ?? Empty);
        if (!SaveStore.TryApply(simulation, document)) return new(false, SavingTexts.Broken);
        simulation.Join(player, playerName);
        _auto = slot;
        Applied?.Invoke(document.State);
        return new(true, result.Message ?? Loaded);
    }

    public bool Rename(int slot, string name) => store.Rename(slot, name);

    public SaveResult Delete(int slot)
    {
        try
        {
            store.Delete(slot);
            return new(true, Deleted);
        }
        catch (Exception e) when (e is IOException or UnauthorizedAccessException)
        {
            return new(false, SavingTexts.WriteFailed);
        }
    }

    /// <summary>Writes a slot to a file of the player's own choosing, to keep or take to another computer.</summary>
    public SaveResult Export(int slot, string path)
    {
        if (store.Load(slot).Document is null) return new(false, Empty);
        try
        {
            File.Copy(store.PathOf(slot), path, overwrite: true);
            return new(true, Exported);
        }
        catch (Exception e) when (e is IOException or UnauthorizedAccessException)
        {
            return new(false, SavingTexts.WriteFailed);
        }
    }

    /// <summary>An export of this game or of the JavaScript game goes into a new slot; nothing is overwritten.</summary>
    public SaveResult Import(string text)
    {
        var (status, document) = SaveFormat.Current.Read(System.Text.Encoding.UTF8.GetBytes(text));
        if (status == ReadStatus.Newer) return new(false, SavingTexts.Newer);
        if (document is not null)
            return store.Write(store.FreeSlot(), document.State, document.Name) == WriteStatus.Ok
                ? new(true, Imported)
                : new(false, SavingTexts.WriteFailed);
        var import = store.ImportAsNewSlot(text, playerName);
        return import.Error == ImportError.None ? new(true, Imported) : new(false, JsImporter.Message(import.Error));
    }
}
