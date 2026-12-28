using System.IO.Compression;
using Gde.Linked.Mobile;

namespace Gde.Tests;

public static class MobileTests
{
    private static MemoryStream Zip(params string[] entries)
    {
        var stream = new MemoryStream();
        using (var archive = new ZipArchive(stream, ZipArchiveMode.Create, leaveOpen: true))
            foreach (var entry in entries)
            {
                using var writer = new StreamWriter(archive.CreateEntry(entry).Open());
                writer.Write(entry);
            }
        stream.Position = 0;
        return stream;
    }

    private static void InFolder(Action<string> test)
    {
        var root = Directory.CreateTempSubdirectory("gde-phone-").FullName;
        try
        {
            test(root);
        }
        finally
        {
            Directory.Delete(root, recursive: true);
        }
    }

    [Test]
    public static void DataZipsFillTheGameFolder() => InFolder(root =>
    {
        Check.Equal(DataInstall.Needed.Length, DataInstall.Missing(root).Count);
        var parts = DataInstall.Needed.Select(n => "gde/" + n).ToArray();
        Check.Equal(parts.Length, DataInstall.Unpack(Zip(parts), root));
        Check.Equal(0, DataInstall.Missing(root).Count);
        Check.That(DataInstall.Size(Zip(parts)) > 0, "size");
    });

    [Test]
    public static void OnlyGameDataInsideTheFolderIsUnpacked() => InFolder(root =>
    {
        Refused(() => DataInstall.Unpack(Zip("world/index.json"), root));
        Refused(() => DataInstall.Unpack(Zip("gde/../../outside.txt"), Path.Combine(root, "gde")));
        Check.That(!File.Exists(Path.Combine(root, "outside.txt")), "nothing outside");
    });

    [Test]
    public static void AnUpdateReplacesTheBaseAndKeepsTheWorld() => InFolder(root =>
    {
        DataInstall.Unpack(Zip("gde/data/wereld/index.json"), root);
        Check.That(DataInstall.UnpackBase(Zip("gde/text/old.nl.json"), root, "1"), "first start");
        Check.That(!DataInstall.UnpackBase(Zip("gde/text/old.nl.json"), root, "1"), "same version");
        Check.That(DataInstall.UnpackBase(Zip("gde/text/new.nl.json"), root, "2"), "update");
        Check.That(!File.Exists(Path.Combine(root, "text", "old.nl.json")), "old text gone");
        Check.That(File.Exists(Path.Combine(root, "data", "wereld", "index.json")), "world stays");
    });

    private static void Refused(Action action)
    {
        try
        {
            action();
        }
        catch (InvalidDataException)
        {
            return;
        }
        Check.That(false, "expected a refusal");
    }
}
