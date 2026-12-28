using System.IO.Compression;

namespace Gde.Game.Mobile;

/// <summary>
/// The game data on a phone: a phone cannot put a folder next to the program, so the data is unpacked into the own
/// storage of the app. The small part travels in the APK (base.zip); the world and the audio are zips the player
/// picks (several GB). Engine free, so the tests run it.
/// </summary>
public static class DataInstall
{
    private const string Prefix = "gde/";

    /// <summary>What the game cannot run without and the APK does not bring; the manifest comes in the last world part.</summary>
    public static readonly string[] Needed =
    [
        "data/wereld/index.json", "data/wereld/manifest.json", "data/wereld/interiors/shapes.bin",
        "game/audio/sfx/manifest.json", "game/audio/gmusic/manifest.json", "game/audio/voicelines/lines/manifest.json",
    ];

    public static IReadOnlyList<string> Missing(string root) => [.. Needed.Where(n => !File.Exists(Path.Combine(root, n)))];

    /// <summary>Bytes the files of a zip take once unpacked.</summary>
    public static long Size(Stream zip)
    {
        using var archive = new ZipArchive(zip, ZipArchiveMode.Read, leaveOpen: true);
        return archive.Entries.Where(e => Relative(e.FullName) is not null).Sum(e => e.Length);
    }

    /// <summary>
    /// Unpacks the "gde/" entries of a zip into <paramref name="root"/> and returns how many. A file appears only when
    /// it is complete, so an import that stops halfway can be done again. A zip without game data is refused.
    /// </summary>
    public static int Unpack(Stream zip, string root, Action<double>? progress = null)
    {
        using var archive = new ZipArchive(zip, ZipArchiveMode.Read, leaveOpen: true);
        var entries = archive.Entries.Where(e => Relative(e.FullName) is not null).ToList();
        if (entries.Count == 0) throw new InvalidDataException("no game data in this zip");
        var total = Math.Max(1, entries.Sum(e => e.Length));
        long done = 0;
        var full = Path.GetFullPath(root) + Path.DirectorySeparatorChar;
        foreach (var entry in entries)
        {
            var target = Path.GetFullPath(Path.Combine(full, Relative(entry.FullName)!));
            if (!target.StartsWith(full, StringComparison.Ordinal)) throw new InvalidDataException("path outside the data folder: " + entry.FullName);
            Directory.CreateDirectory(Path.GetDirectoryName(target)!);
            entry.ExtractToFile(target + ".part", overwrite: true);
            File.Move(target + ".part", target, overwrite: true);
            done += entry.Length;
            progress?.Invoke((double)done / total);
        }
        return entries.Count;
    }

    /// <summary>
    /// The part that travels in the APK, unpacked again after an update. The old texts and tables go first (a renamed
    /// file would be read twice); the world and the audio stay.
    /// </summary>
    public static bool UnpackBase(Stream zip, string root, string version)
    {
        var mark = Path.Combine(root, "base-version");
        var wanted = $"{version} {zip.Length}";
        if (File.Exists(mark) && File.ReadAllText(mark) == wanted) return false;
        if (File.Exists(mark)) File.Delete(mark);
        foreach (var old in new[] { "data-src", "text", Path.Combine("game", "models"), Path.Combine("game", "data") })
            if (Directory.Exists(Path.Combine(root, old))) Directory.Delete(Path.Combine(root, old), recursive: true);
        Unpack(zip, root);
        File.WriteAllText(mark, wanted);
        return true;
    }

    private static string? Relative(string entry) =>
        entry.StartsWith(Prefix, StringComparison.Ordinal) && !entry.EndsWith('/') ? entry[Prefix.Length..] : null;
}
