using Gde.Core;

namespace Gde.Saving;

/// <summary>All text keys of this system; the Dutch text is in text/saving.nl.json.</summary>
public static class SavingTexts
{
    public static readonly TextKey Recovered = new("saving.load.recovered");
    public static readonly TextKey Broken = new("saving.load.broken");
    public static readonly TextKey Newer = new("saving.load.newer");
    public static readonly TextKey SlotHoldsNewer = new("saving.write.newer");
    public static readonly TextKey WriteFailed = new("saving.write.failed");
    public static readonly TextKey WriteBlocked = new("saving.write.blocked");
    public static readonly TextKey DiskFull = new("saving.write.diskFull");
    public static readonly TextKey SettingsFailed = new("saving.settings.failed");
    public static readonly TextKey ImportTooLarge = new("saving.import.tooLarge");
    public static readonly TextKey ImportBroken = new("saving.import.broken");
    public static readonly TextKey ImportNotASave = new("saving.import.notASave");
    public static readonly TextKey ImportNewer = new("saving.import.newer");
    public static readonly TextKey ImportedAll = new("saving.import.all.done");
    public static readonly TextKey ImportedPartly = new("saving.import.all.partly");
    public static readonly TextKey ExportedAll = new("saving.export.all.done");
    public static readonly TextKey ImportedNoGame = new("saving.import.all.noGame");
    public static readonly TextKey OldAppFound = new("saving.import.oldApp");
    public static readonly TextKey WarnMoneyUnreadable = new("saving.import.warn.money");
    public static readonly TextKey WarnOldStory = new("saving.import.warn.oldStory");
    public static readonly TextKey WarnPersonalUnreadable = new("saving.import.warn.personal");
}
