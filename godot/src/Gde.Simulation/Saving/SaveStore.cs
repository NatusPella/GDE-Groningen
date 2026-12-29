using System.Security.Cryptography;
using System.Text;
using System.Text.Json;
using System.Text.Json.Nodes;
using System.Text.RegularExpressions;
using Gde.Core;
using Sim = Gde.Core.Simulation;

namespace Gde.Saving;

public sealed record LoadResult(ReadStatus Status, SaveDocument? Document)
{
    /// <summary>What to tell the player, if anything.</summary>
    public TextKey? Message => Status switch
    {
        ReadStatus.Recovered => SavingTexts.Recovered,
        ReadStatus.Broken => SavingTexts.Broken,
        ReadStatus.Newer => SavingTexts.Newer,
        _ => null,
    };
}

/// <summary>Blocked: another program or Windows security keeps the file shut.</summary>
public enum WriteStatus { Ok, SlotHoldsNewer, Failed, Blocked, DiskFull }

public sealed record SlotInfo(int Slot, ReadStatus Status, string Name, DateTimeOffset SavedAt, string? Game = null);

public sealed record SlotImport(ImportError Error, int Slot, ImportedGame? Game);

/// <summary>Skipped: games of the export that got no slot; they are still in the archived file.</summary>
public sealed record AllImport(ImportError Error, IReadOnlyList<int> Slots, int Skipped, JsExportAll? All, string? Archive);

/// <summary>
/// Save slots in one directory: slot-n.json, its backup .bak, a set-aside broken file .broken and
/// .v{n}.orig, the file as it was before its first migration.
/// </summary>
public sealed partial class SaveStore
{
    public const int NameLength = 40;

    private readonly string _directory;
    private readonly SaveFormat _format;
    private readonly TimeProvider _clock;

    public SaveStore(string directory, SaveFormat? format = null, TimeProvider? clock = null)
    {
        _directory = directory;
        _format = format ?? SaveFormat.Current;
        _clock = clock ?? TimeProvider.System;
    }

    /// <summary>Where the exact reason of a failure goes: the log of the game.</summary>
    public Action<string>? Log { get; set; }

    public string PathOf(int slot) =>
        slot >= 1 ? Path.Combine(_directory, $"slot-{slot}.json") : throw new ArgumentOutOfRangeException(nameof(slot));

    private string BackupOf(int slot) => PathOf(slot) + ".bak";

    public WriteStatus Write(int slot, Sim simulation, string name) => Write(slot, simulation.Save(), name);

    public WriteStatus Write(int slot, JsonObject state, string name) => Write(slot, state, name, _clock.GetUtcNow());

    private WriteStatus Write(int slot, JsonObject state, string name, DateTimeOffset savedAt)
    {
        var path = PathOf(slot);
        try
        {
            Directory.CreateDirectory(_directory);
            var bytes = _format.Write(CleanName(name), savedAt, state);
            if (_format.Read(bytes).Status is var check && check != ReadStatus.Ok)
            {
                Log?.Invoke($"save slot {slot}: the new game state does not read back ({check})");
                return WriteStatus.Failed;
            }

            var (status, document, old, error) = Inspect(path);
            // a file that cannot be read now may be fine: never treat it as broken
            if (error is not null) return Fail(slot, "reading the slot", error);
            // never destroy progress of a later build
            if (status == ReadStatus.Newer || status != ReadStatus.Ok && Inspect(BackupOf(slot)).Status == ReadStatus.Newer)
                return WriteStatus.SlotHoldsNewer;
            if (status == ReadStatus.Ok)
            {
                var original = $"{path}.v{document!.FromVersion}.orig";
                if (document.FromVersion < _format.Version && !File.Exists(original)) AtomicFile.Write(original, old);
                AtomicFile.Write(BackupOf(slot), old);
            }
            // a broken file is kept aside and never replaces a good backup
            else if (status == ReadStatus.Broken) SetAside(path);

            AtomicFile.Write(path, bytes);
            return WriteStatus.Ok;
        }
        // the last three: a state that cannot be written as JSON, which must not pass unnoticed either
        catch (Exception e) when (e is IOException or UnauthorizedAccessException or ArgumentException or InvalidOperationException or NotSupportedException or JsonException)
        {
            return Fail(slot, "writing", e);
        }
    }

    private WriteStatus Fail(int slot, string doing, Exception e)
    {
        Log?.Invoke($"save slot {slot} failed while {doing} {PathOf(slot)}: {e.GetType().Name} 0x{e.HResult:X8} {e.Message}");
        return AtomicFile.DiskFull(e) ? WriteStatus.DiskFull
            : e is UnauthorizedAccessException || e is IOException && (e.HResult & 0xFFFF) is 5 or 32 or 33 ? WriteStatus.Blocked
            : WriteStatus.Failed;
    }

    private static void SetAside(string path) => AtomicFile.Retry(() => File.Move(path, path + ".broken", overwrite: true));

    /// <summary>Reads a slot, falling back to the backup when the file itself is broken or gone.</summary>
    public LoadResult Load(int slot)
    {
        var path = PathOf(slot);
        var (status, document, _, error) = Inspect(path);
        if (status is ReadStatus.Ok or ReadStatus.Newer) return new(status, document);
        if (error is not null) Fail(slot, "loading", error);

        var (backupStatus, backup, bytes, _) = Inspect(BackupOf(slot));
        if (backupStatus == ReadStatus.Newer) return new(ReadStatus.Newer, null);
        if (backupStatus != ReadStatus.Ok)
            return new(status == ReadStatus.Empty && backupStatus == ReadStatus.Empty ? ReadStatus.Empty : ReadStatus.Broken, null);
        try
        {
            // a file that is only locked is left as it is
            if (error is null)
            {
                if (status == ReadStatus.Broken) SetAside(path);
                AtomicFile.Write(path, bytes);
            }
        }
        catch (Exception e) when (e is IOException or UnauthorizedAccessException)
        {
            // the repair can wait; the recovered save is usable as it is
            Fail(slot, "repairing", e);
        }
        return new(ReadStatus.Recovered, backup);
    }

    /// <summary>
    /// For a save that reads but cannot be applied: sets it aside and brings the one before it back, so that the next
    /// save does not push the bad one over the good one. Null when there is no earlier one.
    /// </summary>
    public SaveDocument? Revert(int slot)
    {
        var path = PathOf(slot);
        var (status, document, bytes, _) = Inspect(BackupOf(slot));
        if (status != ReadStatus.Ok) return null;
        try
        {
            if (File.Exists(path)) SetAside(path);
            AtomicFile.Write(path, bytes);
        }
        catch (Exception e) when (e is IOException or UnauthorizedAccessException)
        {
            // the save before is usable as it is
        }
        return document;
    }

    /// <summary>
    /// Simulation.Load that leaves the game as it was when the state cannot be loaded.
    /// Loaded players are disconnected until they join again.
    /// </summary>
    public static bool TryApply(Sim simulation, SaveDocument document)
    {
        var before = simulation.Save();
        var connected = simulation.Players.Where(p => p.Connected).Select(p => p.Id).ToList();
        try
        {
            simulation.Load(document.State);
            return true;
        }
        catch (Exception)
        {
            simulation.Load(before);
            foreach (var id in connected) simulation.Find(id)!.Connected = true;
            return false;
        }
    }

    public IReadOnlyList<SlotInfo> List()
    {
        var slots = new List<SlotInfo>();
        foreach (var slot in Ids())
        {
            var (status, document, _, _) = Inspect(PathOf(slot));
            if (status is ReadStatus.Empty or ReadStatus.Broken)
            {
                var backup = Inspect(BackupOf(slot));
                if (backup.Status == ReadStatus.Ok) (status, document) = (ReadStatus.Recovered, backup.Document);
                else if (backup.Status == ReadStatus.Newer) status = ReadStatus.Newer;
                else status = ReadStatus.Broken;
            }
            slots.Add(new(slot, status, document?.Name ?? "", document?.SavedAt ?? default,
                document is null ? null : GameIdentity.Of(document.State)));
        }
        return slots;
    }

    /// <summary>The slot that was saved last and can be loaded, or null.</summary>
    public int? Latest() => List()
        .Where(s => s.Status is ReadStatus.Ok or ReadStatus.Recovered)
        .OrderByDescending(s => s.SavedAt)
        .Select(s => (int?)s.Slot)
        .FirstOrDefault();

    public int FreeSlot()
    {
        var taken = Ids().ToHashSet();
        var slot = 1;
        while (taken.Contains(slot)) slot++;
        return slot;
    }

    public bool Rename(int slot, string name) =>
        Load(slot) is { Document: { } document } && Write(slot, document.State, name) == WriteStatus.Ok;

    /// <summary>Copies to a free slot; null when there is nothing to copy. The original is not changed.</summary>
    public int? Copy(int slot, string name)
    {
        if (Load(slot).Document is not { } document) return null;
        var target = FreeSlot();
        return Write(target, document.State, name) == WriteStatus.Ok ? target : null;
    }

    public void Delete(int slot)
    {
        PathOf(slot);
        if (!Directory.Exists(_directory)) return;
        foreach (var file in Directory.EnumerateFiles(_directory, $"slot-{slot}.json*")) File.Delete(file);
    }

    /// <summary>Puts an exported game of the JavaScript game in a free slot, never over an existing one.</summary>
    public SlotImport ImportAsNewSlot(string text, string playerName) => ImportAsNewSlot(text, playerName, null);

    /// <summary>
    /// Everything of the JavaScript game: first the file itself is kept word for word beside the slots, then every
    /// game in it gets a free slot with the time it was saved there, so the last played one is the latest here too.
    /// </summary>
    public AllImport ImportAll(string text, string playerName)
    {
        var (error, all) = JsExportAll.Parse(text);
        if (all is null) return new(error, [], 0, null, null);
        var bytes = Encoding.UTF8.GetBytes(text);
        var archive = Path.Combine(_directory, "js-export", $"alles-{Convert.ToHexStringLower(SHA256.HashData(bytes))[..16]}.json");
        try
        {
            Directory.CreateDirectory(Path.GetDirectoryName(archive)!);
            AtomicFile.Write(archive, bytes);
        }
        catch (Exception e) when (e is IOException or UnauthorizedAccessException)
        {
            return new(ImportError.WriteFailed, [], 0, all, null);
        }

        var slots = new List<int>();
        var skipped = all.Unreadable;
        foreach (var source in all.Games.OrderBy(g => g.SavedAt).ThenBy(g => g.Active))
        {
            var result = ImportAsNewSlot(source.Text, playerName, source);
            if (result.Error == ImportError.None) slots.Add(result.Slot);
            else skipped++;
        }
        return new(ImportError.None, slots, skipped, all, archive);
    }

    private SlotImport ImportAsNewSlot(string text, string playerName, JsGame? source)
    {
        var (error, game) = JsImporter.Parse(text);
        if (game is null) return new(error, 0, null);
        var simulation = new Sim();
        var imported = new ImportedGames();
        simulation.Add(imported);
        var player = new PlayerId(1);
        simulation.Join(player, playerName);
        simulation.Enqueue(new ImportGameCommand(player, text));
        simulation.Step();
        var slot = FreeSlot();
        // the player the game was read for: loading it plays that one
        var state = simulation.Save();
        state["local"] = player.Value;
        // an empty name is for the menu to fill in: player text does not live in code
        var savedAt = source is { SavedAt: > 0 and < 100_000_000_000_000 } ? DateTimeOffset.FromUnixTimeMilliseconds(source.SavedAt) : _clock.GetUtcNow();
        return Write(slot, state, source?.Name ?? game.Name, savedAt) == WriteStatus.Ok
            ? new(ImportError.None, slot, game)
            : new(ImportError.WriteFailed, 0, game);
    }

    public static string CleanName(string name)
    {
        var clean = Spaces().Replace(Unwanted().Replace(name, " "), " ").Trim();
        return clean.Length > NameLength ? clean[..NameLength].TrimEnd() : clean;
    }

    private IEnumerable<int> Ids() => !Directory.Exists(_directory)
        ? []
        : Directory.EnumerateFiles(_directory, "slot-*.json*")
            .Select(f => SlotFile().Match(Path.GetFileName(f)))
            .Where(m => m.Success && int.TryParse(m.Groups[1].ValueSpan, out var n) && n >= 1)
            .Select(m => int.Parse(m.Groups[1].ValueSpan))
            .Distinct()
            .Order()
            .ToList();

    private (ReadStatus Status, SaveDocument? Document, byte[] Bytes, Exception? Error) Inspect(string path)
    {
        try
        {
            if (!File.Exists(path)) return (ReadStatus.Empty, null, [], null);
            byte[] bytes = [];
            AtomicFile.Retry(() => bytes = File.ReadAllBytes(path));
            var (status, document) = _format.Read(bytes);
            return (status, document, bytes, null);
        }
        catch (Exception e) when (e is IOException or UnauthorizedAccessException)
        {
            return (ReadStatus.Broken, null, [], e);
        }
    }

    [GeneratedRegex(@"^slot-(\d+)\.json(\.bak)?$")]
    private static partial Regex SlotFile();

    [GeneratedRegex(@"[\u0000-\u001f\u007f<>]")]
    private static partial Regex Unwanted();

    [GeneratedRegex(@"\s+")]
    private static partial Regex Spaces();
}
