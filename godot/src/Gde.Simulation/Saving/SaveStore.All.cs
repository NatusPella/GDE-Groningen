using System.Globalization;
using System.Text.Json;
using System.Text.Json.Nodes;
using System.Text.RegularExpressions;
using Gde.Core;

namespace Gde.Saving;

/// <summary>Slots: where the games went. Skipped: games that could not be read here; they stay in the file.</summary>
public sealed record OwnImport(ImportError Error, IReadOnlyList<int> Slots, int Skipped, IReadOnlyDictionary<string, byte[]> Choices);

/// <summary>
/// "Alles exporteren": every file of every slot, the kept exports of the JavaScript game and the files with choices, in
/// one JSON file that <see cref="ImportOwn"/> reads back. Left out on purpose: seats of multiplayer sessions and the
/// online consent (they belong to this computer), logs and photos.
/// </summary>
public sealed partial class SaveStore
{
    public const string AllKind = "GDE-godot-alles";
    public const int AllVersion = 1;

    /// <summary>The files beside the saves that hold choices of the player; nothing else is written back.</summary>
    public static readonly string[] ChoiceFiles =
        // joined, so that the check of the text keys does not take the file name for one
        ["settings.json", "input.json", "combat" + ".cfg", "audio.json",
        "map-layers.json", "release.json", "talk-heard.json", "return-scene.txt"];

    private const int MaxFileBytes = 16_000_000;

    public static bool IsOwnExport(string text) => OwnHead().IsMatch(text);

    /// <summary>Writes everything to a file of the player's choosing; false when something could not be read or written.</summary>
    public bool ExportAll(string path, string? choiceDirectory)
    {
        try
        {
            var saves = new JsonObject();
            if (Directory.Exists(_directory))
                foreach (var file in Directory.EnumerateFiles(_directory, "*", SearchOption.AllDirectories).Order(StringComparer.Ordinal))
                {
                    var name = Path.GetRelativePath(_directory, file).Replace('\\', '/');
                    if (SaveEntry().IsMatch(name)) saves[name] = Convert.ToBase64String(File.ReadAllBytes(file));
                }
            var choices = new JsonObject();
            foreach (var name in ChoiceFiles)
                if (choiceDirectory is not null && File.Exists(Path.Combine(choiceDirectory, name)))
                    choices[name] = Convert.ToBase64String(File.ReadAllBytes(Path.Combine(choiceDirectory, name)));
            var all = new JsonObject
            {
                ["kind"] = AllKind, ["v"] = AllVersion, ["exportedAt"] = _clock.GetUtcNow().ToString("O", CultureInfo.InvariantCulture),
                ["saves"] = saves, ["choices"] = choices,
            };
            var bytes = System.Text.Encoding.UTF8.GetBytes(all.ToJsonString());
            if (bytes.Length > JsExportAll.MaxChars)
            {
                Log?.Invoke($"export of everything is too large: {bytes.Length} bytes");
                return false;
            }
            AtomicFile.Write(path, bytes);
            return true;
        }
        catch (Exception e) when (e is IOException or UnauthorizedAccessException or ArgumentException or NotSupportedException)
        {
            Log?.Invoke($"export of everything failed {path}: {e.GetType().Name} {e.Message}");
            return false;
        }
    }

    /// <summary>
    /// Reads an export of <see cref="ExportAll"/>: every game gets a free slot, never over an existing one, with its
    /// time and picture. The choices are handed back for the game to apply.
    /// </summary>
    public OwnImport ImportOwn(string text)
    {
        static OwnImport Failed(ImportError error) => new(error, [], 0, new Dictionary<string, byte[]>());
        if (text.Length > JsExportAll.MaxChars) return Failed(ImportError.TooLarge);
        JsonNode? root;
        try { root = JsonNode.Parse(text, documentOptions: new() { AllowDuplicateProperties = false, MaxDepth = 8 }); }
        catch (JsonException) { return Failed(ImportError.Broken); }
        if (root is not JsonObject file || file["kind"].Text() != AllKind) return Failed(ImportError.NotASave);
        if (file["v"].Int() > AllVersion) return Failed(ImportError.Newer);
        if (file["v"].Int() != AllVersion || file["saves"] is not JsonObject packed) return Failed(ImportError.Broken);

        var saves = Unpack(packed, SaveEntry().IsMatch);
        var choices = Unpack(file["choices"] as JsonObject ?? [], ChoiceFiles.Contains);

        // a slot is its file, else the backup beside it
        var games = new List<(int Old, SaveDocument Document)>();
        var skipped = 0;
        foreach (var old in saves.Keys.Select(n => SlotFile().Match(n)).Where(m => m.Success)
                     .Select(m => int.TryParse(m.Groups[1].ValueSpan, out var n) ? n : 0).Where(n => n >= 1).Distinct().Order())
        {
            var document = Read($"slot-{old}.json") ?? Read($"slot-{old}.json.bak");
            if (document is null) skipped++;
            else games.Add((old, document));
        }

        var slots = new List<int>();
        try
        {
            Directory.CreateDirectory(_directory);
            foreach (var (name, bytes) in saves)
            {
                var kept = Path.Combine(_directory, name);
                if (!name.StartsWith("js-export/", StringComparison.Ordinal) || File.Exists(kept)) continue;
                Directory.CreateDirectory(Path.GetDirectoryName(kept)!);
                AtomicFile.Write(kept, bytes);
            }
            foreach (var (old, document) in games.OrderBy(g => g.Document.SavedAt))
            {
                var slot = FreeSlot();
                if (Write(slot, document.State, document.Name, document.SavedAt) != WriteStatus.Ok)
                {
                    skipped++;
                    continue;
                }
                slots.Add(slot);
                if (saves.TryGetValue($"slot-{old}.json.jpg", out var picture)) AtomicFile.Write(PathOf(slot) + ".jpg", picture);
            }
        }
        catch (Exception e) when (e is IOException or UnauthorizedAccessException)
        {
            Log?.Invoke($"import of everything failed: {e.GetType().Name} {e.Message}");
            return new(ImportError.WriteFailed, slots, skipped, choices);
        }
        return new(ImportError.None, slots, skipped, choices);

        SaveDocument? Read(string name) =>
            saves.TryGetValue(name, out var bytes) && _format.Read(bytes) is { Status: ReadStatus.Ok } read ? read.Document : null;

        static Dictionary<string, byte[]> Unpack(JsonObject from, Func<string, bool> allowed)
        {
            var files = new Dictionary<string, byte[]>(StringComparer.Ordinal);
            foreach (var (name, value) in from)
            {
                if (!allowed(name) || value.Text() is not { Length: > 0 } base64 || base64.Length > MaxFileBytes / 3 * 4) continue;
                var buffer = new byte[base64.Length / 4 * 3 + 3];
                if (Convert.TryFromBase64String(base64, buffer, out var length)) files[name] = buffer[..length];
            }
            return files;
        }
    }

    // nothing else is read from or written into the save folder, so a name of the file can never leave it
    [GeneratedRegex(@"^(slot-[1-9]\d{0,5}\.json(\.bak|\.jpg|\.broken|\.v\d{1,4}\.orig)?|js-export/alles-[0-9a-f]{16}\.json)\z")]
    private static partial Regex SaveEntry();

    [GeneratedRegex("^\\s*\\{\\s*\"kind\"\\s*:\\s*\"GDE-godot-alles\"")]
    private static partial Regex OwnHead();
}
