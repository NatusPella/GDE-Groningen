using System.Text.Json.Nodes;
using Gde.Core;
using Gde.Saving;
using Gde.Ui;

namespace Gde.Tests;

/// <summary>A file held by another program (scanner, indexer) or refused: waited for, said, and nothing lost.</summary>
public static class SavingLockTests
{
    // only Windows refuses to replace a file somebody holds open
    private static void WindowsOnly()
    {
        if (!OperatingSystem.IsWindows()) throw new Skip("file locks do not block renaming here");
    }

    private static (SaveStore Store, List<string> Log) Open(SavingFolder folder)
    {
        var log = new List<string>();
        return (new SaveStore(folder.Path, clock: new SavingClock()) { Log = log.Add }, log);
    }

    private static FileStream Hold(string path, FileShare share) => new(path, FileMode.Open, FileAccess.Read, share);

    [Test]
    public static void AShortLockIsWaitedOut()
    {
        WindowsOnly();
        using var folder = new SavingFolder();
        var (store, log) = Open(folder);
        Check.Equal(WriteStatus.Ok, store.Write(1, SavingSupport.Game(1).Item1, "a"));
        var held = Hold(store.PathOf(1), FileShare.Read);
        var release = new Thread(() => { Thread.Sleep(80); held.Dispose(); });
        release.Start();
        Check.Equal(WriteStatus.Ok, store.Write(1, SavingSupport.Game(2).Item1, "a"));
        release.Join();
        Check.Equal(2, SavingSupport.Value(store.Load(1)));
        Check.Equal(0, log.Count);
    }

    [Test]
    public static void ALastingLockKeepsTheOldSaveAndSaysWhy()
    {
        WindowsOnly();
        using var folder = new SavingFolder();
        var (store, log) = Open(folder);
        Check.Equal(WriteStatus.Ok, store.Write(1, SavingSupport.Game(1).Item1, "a"));
        using (Hold(store.PathOf(1), FileShare.Read))
        {
            Check.Equal(WriteStatus.Blocked, store.Write(1, SavingSupport.Game(2).Item1, "a"));
            Check.That(log.Count == 1 && log[0].Contains("slot-1.json") && log[0].Contains("Exception"), "reason not logged");
        }
        Check.Equal(1, SavingSupport.Value(store.Load(1)));
        Check.That(!File.Exists(store.PathOf(1) + ".tmp"), "temporary file left");
    }

    // it used to count as broken: moved aside and written over, the good backup being the older game
    [Test]
    public static void AFileThatCannotBeReadIsNotTreatedAsBroken()
    {
        WindowsOnly();
        using var folder = new SavingFolder();
        var (store, _) = Open(folder);
        store.Write(1, SavingSupport.Game(1).Item1, "a");
        store.Write(1, SavingSupport.Game(2).Item1, "a");
        using (Hold(store.PathOf(1), FileShare.None))
        {
            Check.Equal(WriteStatus.Blocked, store.Write(1, SavingSupport.Game(3).Item1, "a"));
            Check.Equal(1, SavingSupport.Value(store.Load(1)));
        }
        Check.That(!File.Exists(store.PathOf(1) + ".broken"), "moved aside");
        Check.Equal(2, SavingSupport.Value(store.Load(1)));
    }

    [Test]
    public static void AStateThatCannotBeWrittenFailsWithAReason()
    {
        using var folder = new SavingFolder();
        var (store, log) = Open(folder);
        var state = SavingSupport.Game(1).Item1.Save();
        state["systems"]!["counter"]!["value"] = double.NaN;
        Check.Equal(WriteStatus.Failed, store.Write(1, state, "a"));
        Check.That(log.Count == 1, "reason not logged");
    }

    [Test]
    public static void TheMenuSaysThatTheFileIsHeld()
    {
        WindowsOnly();
        using var folder = new SavingFolder();
        var (store, _) = Open(folder);
        var (game, _) = SavingSupport.Game(1);
        var menu = new SaveMenu(store, game, new PlayerId(1), "een");
        Check.That(menu.Save(1, "a").Ok, "first save");
        using var held = Hold(store.PathOf(1), FileShare.Read);
        Check.Equal(SavingTexts.WriteBlocked, menu.Save(1, "a").Message);
    }
}
