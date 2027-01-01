using System.Text.Json.Nodes;
using Gde.Core;
using Gde.Saving;
using Gde.Settings;
using Sim = Gde.Core.Simulation;

namespace Gde.Ui;

public readonly record struct SaveRow(int Slot, string Name, DateTimeOffset SavedAt, TextKey? Problem, bool CanLoad, bool CanOverwrite)
{
    /// <summary>For the card of a readable slot: how long was played, the money and who was played.</summary>
    public double PlaySeconds { get; init; }
    public long? Money { get; init; }
    public bool Tessa { get; init; }
    public string? Game { get; init; }
    /// <summary>Where this player stood, in words.</summary>
    public string? Place { get; init; }
}

public readonly record struct SaveResult(bool Ok, TextKey Message);

/// <summary>
/// What the save slot screens do, on top of <see cref="SaveStore"/>. Loading replaces the world of everyone,
/// so with others connected it is a proposal to the group and never one player's (or the host's) right.
/// </summary>
public sealed class SaveMenu(SaveStore store, Sim simulation, PlayerId player, string playerName, GameIdentity? identity = null)
{
    public static readonly TextKey Saved = new("ui.saved"), Loaded = new("ui.loaded"), Empty = new("ui.no_save"),
        GroupDecides = new("ui.save.group"), Deleted = new("ui.save.deleted"), Imported = new("ui.notice.imported"),
        Exported = new("ui.save.exported");

    /// <summary>The state to write; the game adds what only its presentation knows.</summary>
    public Func<JsonObject>? Capture { get; set; }

    /// <summary>
    /// The own game of a guest, with what the visit brought, else null. As a guest the simulation holds the world of
    /// the group, which must not end up in a slot of this player (#565, #566).
    /// </summary>
    public Func<JsonObject?>? GuestOwn { get; set; }

    /// <summary>Called after a state was applied to the simulation and this player rejoined.</summary>
    public Action<JsonObject>? Applied { get; set; }

    /// <summary>Called with the slot a game was just written to.</summary>
    public Action<int>? Wrote { get; set; }

    /// <summary>Where the choices of an "everything" export of the JavaScript game go.</summary>
    public SettingsStore? Settings { get; set; }

    /// <summary>The same export's choices that are kept outside those settings (input, count and update check).</summary>
    public Action<IReadOnlyDictionary<string, string>>? OldChoices { get; set; }

    /// <summary>Where the files with choices are (the user folder); "alles exporteren" takes them along.</summary>
    public string? ChoiceFolder { get; set; }

    /// <summary>Choices came back from an export of this game: the game reads them again.</summary>
    public Action<IReadOnlyCollection<string>>? ChoicesRestored { get; set; }

    /// <summary>How many autosaves are kept before the oldest is written over.</summary>
    public const int AutoSlots = 3;

    // the autosave of the game that runs now; a manual save is never written over
    private int? _auto;
    // the slot "Nu opslaan" wrote last, which the next one writes again
    private int? _quick;

    /// <summary>Who plays on this side; a loaded game can have been saved by another seat.</summary>
    public PlayerId Player => player;

    /// <summary>This side plays another seat from now on: saves are written for that one.</summary>
    public void PlayAs(PlayerId seat) => player = seat;

    /// <summary>A loaded game is played by another seat than before.</summary>
    public Action<PlayerId>? Seated { get; set; }

    /// <summary>The name of where this side's player is now, for the card of the slot.</summary>
    public Func<string?>? Here { get; set; }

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
            s.Status != ReadStatus.Newer) { Game = s.Game })
            // a recovered slot is left alone here: reading it would already repair it
            .Select((row, i) => row.CanLoad && row.Problem is null && store.Load(row.Slot).Document is { } document ? Summarize(row, document.State) : row)
            .ToList();
        rows.Sort((a, b) => b.SavedAt.CompareTo(a.SavedAt));
        return rows;
    }

    public int? Latest => store.Latest();

    /// <summary>Where the picture of a slot is kept, beside the slot itself so that deleting takes it along.</summary>
    public string PictureOf(int slot) => store.PathOf(slot) + ".jpg";

    private static SaveRow Summarize(SaveRow row, JsonObject state)
    {
        var seat = state["local"]?.ToString() ?? "1";
        var seconds = state["tick"] is JsonValue tick && long.TryParse(tick.ToJsonString(), out var ticks) ? ticks * Sim.TickSeconds : 0;
        // a game taken over from the JavaScript game was played before its first tick here
        string? oldPlace = null;
        if (state["systems"]?["imported"]?["players"]?[seat] is JsonValue old && old.TryGetValue(out string? text))
        {
            try
            {
                var export = JsonNode.Parse(text);
                // until this game saves a place of its own, the card shows the one of the old save
                if ((export?["save"] ?? export)?["plek"] is JsonValue plek && plek.TryGetValue(out string? was)) oldPlace = was;
                if ((export?["save"] ?? export)?["speeltijd"] is JsonValue before && double.TryParse(before.ToJsonString(),
                        System.Globalization.CultureInfo.InvariantCulture, out var more) && more > 0) seconds += more;
            }
            catch (System.Text.Json.JsonException)
            {
            }
        }
        // the wallet system's section; its key is not a text, so it is found by its end
        var wallet = (state["systems"] as JsonObject)?.FirstOrDefault(s => s.Key.EndsWith(".wallet", StringComparison.Ordinal)).Value;
        var money = wallet?[seat]?["money"];
        return row with
        {
            PlaySeconds = seconds,
            Place = state["place"] is JsonValue place && place.TryGetValue(out string? name) ? name : oldPlace,
            Money = money is not null && long.TryParse(money.ToJsonString(), out var amount) ? amount : null,
            Tessa = state["systems"]?["wardrobe"]?[seat]?["hero"]?.ToString() == "anita",
        };
    }

    /// <summary>"Nu opslaan": writes the slot it wrote before in this game again, else a free one. Never an autosave.</summary>
    public SaveResult Quick(string name)
    {
        var game = identity?.Id;
        var mine = _quick is { } last && store.List().Any(s => s.Slot == last && s.Status != ReadStatus.Newer && s.Game == game);
        var slot = mine ? _quick!.Value : store.FreeSlot();
        var result = Save(slot, mine ? store.List().First(s => s.Slot == slot).Name : name);
        if (result.Ok) _quick = slot;
        return result;
    }

    public SaveResult Copy(int slot, string name)
    {
        if (store.Copy(slot, name) is not { } target) return new(false, SavingTexts.WriteFailed);
        try
        {
            if (File.Exists(PictureOf(slot))) File.Copy(PictureOf(slot), PictureOf(target), overwrite: true);
        }
        catch (Exception e) when (e is IOException or UnauthorizedAccessException)
        {
            // the card then shows no picture
        }
        return new(true, Saved);
    }

    /// <summary>Another game starts here: no slot of the old one is written over by itself.</summary>
    public void Forget() => _auto = _quick = _visit = null;

    // the slot the game that is not running was put away in: kept again and again during a visit, it takes one slot
    private int? _visit;

    /// <summary>
    /// Saving and leaving a session. A guest saves first too: while still a guest that writes the own game in its own
    /// seat, and afterwards the screens are still those of the seat of the visit. With nothing set aside yet
    /// (<paramref name="ownKnown"/>) there is only the save after leaving, once the own seat is taken back.
    /// </summary>
    public static void LeaveWithSave(bool guest, bool ownKnown, Action save, Action leave, Action takeSeat)
    {
        var first = !guest || ownKnown;
        if (first) save();
        leave();
        if (first) return;
        takeSeat();
        save();
    }

    /// <summary>A null slot takes a free one.</summary>
    public SaveResult Save(int? slot, string name)
    {
        if (GuestOwn?.Invoke() is { } own) return Write(slot, own, name);
        _ = identity?.Id;
        JsonObject state;
        try
        {
            state = Capture?.Invoke() ?? simulation.Save();
        }
        // a system that cannot save itself must be said and logged, not end in a silent button
        catch (Exception e)
        {
            store.Log?.Invoke($"save failed while taking the game state: {e}");
            return new(false, SavingTexts.WriteFailed);
        }
        state["local"] = player.Value;
        if (Here?.Invoke() is { } here) state["place"] = here;
        return Write(slot, state, name);
    }

    private SaveResult Write(int? slot, JsonObject state, string name)
    {
        var target = slot ?? store.FreeSlot();
        var status = store.Write(target, state, name);
        if (status == WriteStatus.Ok) Wrote?.Invoke(target);
        return status switch
        {
            WriteStatus.Ok => new(true, Saved),
            WriteStatus.SlotHoldsNewer => new(false, SavingTexts.SlotHoldsNewer),
            WriteStatus.Blocked => new(false, SavingTexts.WriteBlocked),
            WriteStatus.DiskFull => new(false, SavingTexts.DiskFull),
            _ => new(false, SavingTexts.WriteFailed),
        };
    }

    /// <summary>
    /// Saves into an autosave slot of this game, recognised by its name and identity: a renamed one is the player's own,
    /// and another game's is never written over. A game takes new slots until it has <see cref="AutoSlots"/>: then its
    /// oldest one. <paramref name="other"/> puts away a game that is not the one running.
    /// </summary>
    public SaveResult Auto(string name, JsonObject? other = null)
    {
        var game = other is null ? identity?.Id : GameIdentity.Of(other);
        var clean = SaveStore.CleanName(name);
        var mine = store.List()
            .Where(s => s.Name == clean && s.Status != ReadStatus.Newer
                && (identity is null && other is null || game is not null && s.Game == game || other is null && s.Slot == _auto && s.Game is null
                    || other is not null && s.Slot == _visit && s.Game is null))
            .OrderByDescending(s => s.SavedAt)
            .ToList();
        var slot = other is null && mine.Any(r => r.Slot == _auto) ? _auto!.Value
            : other is not null && mine.Any(r => r.Slot == _visit) ? _visit!.Value
            : mine.Count < AutoSlots ? store.FreeSlot() : mine[^1].Slot;
        var result = other is null ? Save(slot, name) : Write(slot, other, name);
        if (result.Ok && other is null) _auto = slot;
        if (result.Ok && other is not null) _visit = slot;
        return result;
    }

    private bool _toldUnsaved;

    /// <summary>
    /// Leaving after the save on the way out: a failed one holds the player once, so that the reason is read and
    /// nothing is lost unnoticed; asked again, they go (#563).
    /// </summary>
    public bool MayLeave(SaveResult saved)
    {
        _toldUnsaved = !saved.Ok && !_toldUnsaved;
        return !_toldUnsaved;
    }

/// <summary>When the last load began, for its duration in the crash reports' timings.</summary>
    public DateTime LoadStarted { get; private set; }

        public SaveResult Load(int slot)
    {
        LoadStarted = DateTime.UtcNow;
        if (!Alone) return new(false, GroupDecides);
        var result = store.Load(slot);
        if (result.Document is not { } document || result.Status == ReadStatus.Newer)
            return new(false, result.Message ?? Empty);
        var message = result.Message ?? Loaded;
        if (!SaveStore.TryApply(simulation, document))
        {
            if (store.Revert(slot) is not { } earlier || !SaveStore.TryApply(simulation, earlier)) return new(false, SavingTexts.Broken);
            (document, message) = (earlier, SavingTexts.Recovered);
        }
        var before = player;
        if (document.State["local"] is JsonValue local && int.TryParse(local.ToJsonString(), out var seat)
            && simulation.Find(new PlayerId(seat)) is not null)
            player = new PlayerId(seat);
        simulation.Join(player, playerName);
        if (player != before) Seated?.Invoke(player);
        _auto = slot;
        _quick = null;
        Applied?.Invoke(document.State);
        return new(true, message);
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

    /// <summary>Every slot and every choice in one file, which <see cref="Import"/> reads back.</summary>
    public SaveResult ExportAll(string path) =>
        store.ExportAll(path, ChoiceFolder) ? new(true, SavingTexts.ExportedAll) : new(false, SavingTexts.WriteFailed);

    /// <summary>An export of this game or of the JavaScript game goes into a new slot; nothing is overwritten.</summary>
    public SaveResult Import(string text)
    {
        if (JsExportAll.Matches(text)) return ImportAll(text);
        if (SaveStore.IsOwnExport(text)) return ImportOwn(text);
        var (status, document) = SaveFormat.Current.Read(System.Text.Encoding.UTF8.GetBytes(text));
        if (status == ReadStatus.Newer) return new(false, SavingTexts.Newer);
        if (document is not null)
            return store.Write(store.FreeSlot(), document.State, document.Name) == WriteStatus.Ok
                ? new(true, Imported)
                : new(false, SavingTexts.WriteFailed);
        var import = store.ImportAsNewSlot(text, playerName);
        if (import.Error != ImportError.None) return new(false, JsImporter.Message(import.Error));
        // what could not come along as it was is said instead of only "imported"
        return new(true, import.Game!.Warnings is [var warning, ..] ? warning : Imported);
    }

    // the slots are added, never written over; the choices of the file replace those of this computer
    private SaveResult ImportOwn(string text)
    {
        var import = store.ImportOwn(text);
        if (import.Error != ImportError.None) return new(false, JsImporter.Message(import.Error));
        var restored = new List<string>();
        var failed = false;
        foreach (var (name, bytes) in import.Choices)
        {
            if (ChoiceFolder is null) break;
            try
            {
                var target = Path.Combine(ChoiceFolder, name);
                var kept = bytes;
                // a refusal of the count or the update check stays (constitution 4c and 4e)
                if (name == "release.json") kept = KeepRefusals(target, bytes);
                Directory.CreateDirectory(ChoiceFolder);
                AtomicFile.Write(target, kept);
                restored.Add(name);
            }
            catch (Exception e) when (e is IOException or UnauthorizedAccessException)
            {
                failed = true;
            }
        }
        if (restored.Count > 0) ChoicesRestored?.Invoke(restored);
        return failed || import.Skipped > 0
            ? new(import.Slots.Count > 0, SavingTexts.ImportedPartly)
            : new(true, import.Slots.Count > 0 ? SavingTexts.ImportedAll : SavingTexts.ImportedNoGame);
    }

    private static byte[] KeepRefusals(string current, byte[] incoming)
    {
        if (!File.Exists(current)) return incoming;
        try
        {
            if (JsonNode.Parse(File.ReadAllText(current)) is not JsonObject mine || JsonNode.Parse(incoming) is not JsonObject theirs) return File.ReadAllBytes(current);
            foreach (var key in new[] { "CheckForUpdate", "CountStart" })
                if (mine[key] is JsonValue v && v.TryGetValue(out bool on) && !on) theirs[key] = false;
            return System.Text.Encoding.UTF8.GetBytes(theirs.ToJsonString());
        }
        catch (System.Text.Json.JsonException)
        {
            return File.ReadAllBytes(current);
        }
    }

    private SaveResult ImportAll(string text)
    {
        var import = store.ImportAll(text, playerName);
        if (import.Error != ImportError.None) return new(false, JsImporter.Message(import.Error));
        Settings?.Set(current => JsSettings.Apply(current, import.All!.LocalStorage));
        OldChoices?.Invoke(import.All!.LocalStorage);
        if (import.Skipped > 0) return new(import.Slots.Count > 0, SavingTexts.ImportedPartly);
        return new(true, import.Slots.Count > 0 ? SavingTexts.ImportedAll : SavingTexts.ImportedNoGame);
    }
}
