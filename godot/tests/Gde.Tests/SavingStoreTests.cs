using System.Text;
using System.Text.Json.Nodes;
using Gde.Core;
using Gde.Saving;
using static Gde.Tests.SavingSupport;
using Sim = Gde.Core.Simulation;

namespace Gde.Tests;

public static class SavingStoreTests
{
    [Test]
    public static void WriteAndLoadRestoreTheGame()
    {
        using var folder = new SavingFolder();
        var store = new SaveStore(folder.Path);
        var (game, _) = Game(3);
        Check.Equal(WriteStatus.Ok, store.Write(1, game, " Mijn <spel>\n"));
        var result = store.Load(1);
        Check.Equal(ReadStatus.Ok, result.Status);
        Check.Equal("Mijn spel", result.Document!.Name);

        var (other, counter) = Game(0);
        Check.That(SaveStore.TryApply(other, result.Document), "apply");
        Check.Equal(3, counter.Value);
        Check.Equal(game.Random.State, other.Random.State);
        Check.Equal(2, other.Players.Count);
        Check.That(!File.Exists(store.PathOf(1) + ".tmp"), "temporary file left behind");
    }

    [Test]
    public static void BrokenFileIsRecoveredFromBackup()
    {
        foreach (var damage in new Func<byte[], byte[]>[]
        {
            b => b[..(b.Length / 2)],
            b => [],
            b => Encoding.UTF8.GetBytes(Encoding.UTF8.GetString(b).Replace("\"value\":2", "\"value\":9")),
        })
        {
            using var folder = new SavingFolder();
            var store = new SaveStore(folder.Path);
            var (game, counter) = Game(1);
            store.Write(1, game, "a");
            counter.Value = 2;
            store.Write(1, game, "a");
            File.WriteAllBytes(store.PathOf(1), damage(File.ReadAllBytes(store.PathOf(1))));

            Check.Equal(ReadStatus.Recovered, store.List()[0].Status);
            var result = store.Load(1);
            Check.Equal(ReadStatus.Recovered, result.Status);
            Check.Equal(SavingTexts.Recovered, result.Message!.Value);
            Check.Equal(1, Value(result));
            Check.That(File.Exists(store.PathOf(1) + ".broken"), "broken file not kept");
            Check.Equal(ReadStatus.Ok, store.Load(1).Status);
        }
    }

    [Test]
    public static void BrokenFileNeverReplacesTheBackup()
    {
        using var folder = new SavingFolder();
        var store = new SaveStore(folder.Path);
        var (game, counter) = Game(1);
        store.Write(1, game, "a");
        store.Write(1, game, "a");
        File.WriteAllText(store.PathOf(1), "rommel");
        counter.Value = 5;
        Check.Equal(WriteStatus.Ok, store.Write(1, game, "a"));
        File.WriteAllText(store.PathOf(1), "weer rommel");
        Check.Equal(1, Value(store.Load(1)));
    }

    [Test]
    public static void BothBrokenIsReportedAndEmptyIsEmpty()
    {
        using var folder = new SavingFolder();
        var store = new SaveStore(folder.Path);
        Check.Equal(ReadStatus.Empty, store.Load(1).Status);
        File.WriteAllText(store.PathOf(1), "{");
        Check.Equal(ReadStatus.Broken, store.Load(1).Status);
        Check.Equal(ReadStatus.Broken, store.List()[0].Status);
        Check.Equal(2, store.FreeSlot());
    }

    [Test]
    public static void NewerFileIsNeverOverwritten()
    {
        using var folder = new SavingFolder();
        var newer = new SaveStore(folder.Path, new SaveFormat(2, new Dictionary<int, Action<JsonObject>>()));
        var store = new SaveStore(folder.Path);
        var (game, _) = Game(1);
        newer.Write(1, game, "nieuw");
        var before = File.ReadAllBytes(store.PathOf(1));

        Check.Equal(ReadStatus.Newer, store.Load(1).Status);
        Check.Equal(WriteStatus.SlotHoldsNewer, store.Write(1, game, "oud"));
        Check.That(before.SequenceEqual(File.ReadAllBytes(store.PathOf(1))), "newer file changed");
    }

    [Test]
    public static void MigrationsRunInOrderAndKeepTheOriginal()
    {
        using var folder = new SavingFolder();
        var (game, _) = Game(1);
        new SaveStore(folder.Path).Write(1, game, "a");

        var order = new List<int>();
        var format = new SaveFormat(3, new Dictionary<int, Action<JsonObject>>
        {
            [2] = d => { order.Add(2); d["state"]!["systems"]!["counter"]!["value"] = 30; },
            [1] = d => order.Add(1),
        });
        var store = new SaveStore(folder.Path, format);
        var result = store.Load(1);
        Check.Equal(ReadStatus.Ok, result.Status);
        Check.Equal(1, result.Document!.FromVersion);
        Check.Equal(30, Value(result));
        Check.Equal("1,2", string.Join(",", order));

        Check.Equal(WriteStatus.Ok, store.Write(1, result.Document.State, "a"));
        Check.That(File.Exists(store.PathOf(1) + ".v1.orig"), "no copy from before the migration");
        Check.Equal(3, store.Load(1).Document!.FromVersion);
    }

    [Test]
    public static void FailedApplyLeavesTheGameAlone()
    {
        var (game, counter) = Game(4);
        var state = game.Save();
        state["systems"]!["counter"] = new JsonObject();
        state["tick"] = 999;
        Check.That(!SaveStore.TryApply(game, new SaveDocument("", default, 1, state)), "should fail");
        Check.Equal(4, counter.Value);
        Check.Equal(1L, game.TickCount);
        Check.That(game.Players.All(p => p.Connected), "players disconnected");
    }

    [Test]
    public static void SlotsCanBeListedCopiedRenamedAndDeleted()
    {
        using var folder = new SavingFolder();
        var store = new SaveStore(folder.Path, clock: new SavingClock());
        var (game, _) = Game(1);
        store.Write(3, game, "drie");
        store.Write(1, game, "een");
        Check.Equal(1, store.Latest()!.Value);
        Check.Equal(2, store.Copy(3, "kopie")!.Value);
        Check.That(store.Rename(3, "anders"), "rename");
        Check.Equal("een,kopie,anders", string.Join(",", store.List().Select(s => s.Name)));
        Check.Equal(3, store.Latest()!.Value);
        store.Delete(3);
        Check.Equal(2, store.List().Count);
        Check.Equal(ReadStatus.Empty, store.Load(3).Status);
    }

    [Test]
    public static void UnwritableSlotFailsAndKeepsNothingHalf()
    {
        using var folder = new SavingFolder();
        var blocked = Path.Combine(folder.Path, "bestand");
        File.WriteAllText(blocked, "");
        var (game, _) = Game(1);
        Check.Equal(WriteStatus.Failed, new SaveStore(blocked).Write(1, game, "a"));
    }

    [Test]
    public static void EveryTextKeyHasDutchText()
    {
        var root = new DirectoryInfo(AppContext.BaseDirectory);
        while (root is not null && !File.Exists(Path.Combine(root.FullName, "Directory.Build.props"))) root = root.Parent;
        var texts = JsonNode.Parse(File.ReadAllText(Path.Combine(root!.FullName, "text", "saving.nl.json")))!.AsObject();
        var keys = typeof(SavingTexts).GetFields().Select(f => ((TextKey)f.GetValue(null)!).Id).ToList();
        Check.Equal(keys.Count, texts.Count);
        foreach (var key in keys) Check.That(texts.ContainsKey(key), "missing " + key);
    }
}
