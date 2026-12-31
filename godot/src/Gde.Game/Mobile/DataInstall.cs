using System.IO.Compression;

namespace Gde.Game.Mobile;

/// <summary>
/// The data that does not travel with the program (ADR 0126): the world, and on a phone also the audio. It comes as
/// zips of several GB. On a computer it may stand next to the program; else it is unpacked into a folder of the user,
/// on a phone into the own storage of the app, where the small part from the APK (base.zip) goes too. Engine free,
/// so the tests run it.
/// </summary>
public static class DataInstall
{
    private const string Prefix = "gde/";

    // a file name that reads like a text key (audio.*)
    private const string AudioLabel = "audio" + ".id";

    /// <summary>What the game cannot run without; the manifest comes in the last world part.</summary>
    public static readonly string[] World = ["data/wereld/index.json", "data/wereld/manifest.json", "data/wereld/interiors/shapes.bin"];
    /// <summary>In the program on a computer, a zip of its own for a phone.</summary>
    public static readonly string[] Audio =
        ["game/audio/sfx/manifest.json", "game/audio/gmusic/manifest.json", "game/audio/voicelines/lines/manifest.json"];
    public static readonly string[] Needed = [.. World, .. Audio];

    /// <summary>
    /// What is not there, or is there from another build: the program says which data it wants in data.id (and
    /// audio.id), and the data says the same about itself.
    /// </summary>
    /// <param name="root">Holds data/ and game/.</param>
    /// <param name="program">Holds what came with the program; the same as <paramref name="root"/> on a phone.</param>
    /// <param name="audio">Whether the audio is part of the data: only on a phone.</param>
    public static IReadOnlyList<string> Missing(string root, string? program = null, bool audio = true)
    {
        var missing = Gaps(root, program ?? root, World, "data.id", "data/data.id");
        return audio ? [.. missing, .. Gaps(root, program ?? root, Audio, AudioLabel, "game/audio/" + AudioLabel)] : missing;
    }

    private static string[] Gaps(string root, string program, string[] files, string wanted, string found)
    {
        var want = Path.Combine(program, wanted);
        var have = Path.Combine(root, found);
        var other = File.Exists(want) && (!File.Exists(have) || File.ReadAllText(have).Trim() != File.ReadAllText(want).Trim());
        return other ? files : [.. files.Where(n => !File.Exists(Path.Combine(root, n)))];
    }

    private const string Records = "installed-data";

    /// <summary>The SHA-256 of the zips that are installed in <paramref name="root"/>.</summary>
    public static HashSet<string> Installed(string root)
    {
        var file = Path.Combine(root, Records);
        return File.Exists(file) ? [.. File.ReadAllLines(file).Select(l => l.Split(' ')[^1])] : [];
    }

    public static void Record(string root, string sha, bool audio) =>
        File.AppendAllText(Path.Combine(root, Records), $"{(audio ? "audio" : "world")} {sha}\n");

    /// <summary>Forgets what is installed: the files were changed by hand, or something is missing.</summary>
    public static void Forget(string root)
    {
        if (File.Exists(Path.Combine(root, Records))) File.Delete(Path.Combine(root, Records));
    }

    /// <summary>Throws away the world or the audio before another one comes: they are gigabytes.</summary>
    public static void Clear(string root, bool world, bool audio)
    {
        foreach (var (wanted, folder, label) in new[] { (world, Path.Combine("data", "wereld"), Path.Combine("data", "data.id")),
                     (audio, Path.Combine("game", "audio"), Path.Combine("game", "audio", AudioLabel)) })
        {
            if (!wanted) continue;
            var records = Path.Combine(root, Records);
            if (File.Exists(records))
                File.WriteAllLines(records, File.ReadAllLines(records)
                    .Where(l => !l.StartsWith(folder.EndsWith("audio", StringComparison.Ordinal) ? "audio " : "world ", StringComparison.Ordinal)).ToArray());
            if (File.Exists(Path.Combine(root, label))) File.Delete(Path.Combine(root, label));
            if (Directory.Exists(Path.Combine(root, folder))) Directory.Delete(Path.Combine(root, folder), recursive: true);
        }
    }

    /// <summary>Whether this zip begins the world: unpack it before the other parts, over nothing.</summary>
    public static bool BeginsWorld(Stream zip)
    {
        using var archive = new ZipArchive(zip, ZipArchiveMode.Read, leaveOpen: true);
        return archive.GetEntry(Prefix + World[0]) is not null;
    }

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
        foreach (var label in new[] { "data.id", AudioLabel })
            if (File.Exists(Path.Combine(root, label))) File.Delete(Path.Combine(root, label));
        foreach (var old in new[] { "data-src", "text", Path.Combine("game", "models"), Path.Combine("game", "data") })
            if (Directory.Exists(Path.Combine(root, old))) Directory.Delete(Path.Combine(root, old), recursive: true);
        Unpack(zip, root);
        File.WriteAllText(mark, wanted);
        return true;
    }

    private static string? Relative(string entry) =>
        entry.StartsWith(Prefix, StringComparison.Ordinal) && !entry.EndsWith('/') ? entry[Prefix.Length..] : null;
}
