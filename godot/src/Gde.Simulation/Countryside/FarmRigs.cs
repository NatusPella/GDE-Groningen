using Gde.Economy;
using Gde.Vehicles;

namespace Gde.Countryside;

/// <summary>Which self-propelled machine does a job; the implement behind a tractor is <see cref="Vehicle.Work"/>.</summary>
public enum FarmRig : byte { Tractor, Combine, BeetHarvester }

/// <summary>A machine as it stands in the world: its vehicle, implement, switches and fill level.</summary>
public readonly record struct FarmSetup(string Spec, byte Work, float Load, bool Lowered, bool Pto);

/// <summary>Sensible work per crop and field task (#1969): a pure choice, so every screen shows the same machine.</summary>
public static class FarmRigs
{
    private static readonly string[] Tractors = ["trekker", "trekker-klein", "trekker-groot"];

    public static FarmRig RigFor(string crop, FieldTask task) => task != FieldTask.Harvest ? FarmRig.Tractor : crop switch
    {
        "graan" or "koolzaad" or "mais" => FarmRig.Combine,
        "bieten" => FarmRig.BeetHarvester,
        _ => FarmRig.Tractor,
    };

    public static string SpecOf(FarmRig rig, long key) => rig switch
    {
        FarmRig.Combine => FarmDriveSystem.Combine,
        FarmRig.BeetHarvester => FarmDriveSystem.BeetHarvester,
        _ => Tractors[(int)(Parcel.Hash((ulong)key, 11) % (ulong)Tractors.Length)],
    };

    /// <summary>Half of the fields that are due for the plough get the seeder: ploughed soil in front, sown rows behind.</summary>
    public static bool Sows(long parcel, FieldTask task) => task == FieldTask.Plough && Parcel.Hash((ulong)parcel, 13) % 2 == 0;

    private static byte Code(FarmTask task) => (byte)(1 + (int)task);

    /// <summary>A machine at work on a field. On a hay meadow one in three spreads muck instead of mowing.</summary>
    public static FarmSetup InField(long parcel, FieldTask task, FarmRig rig, double progress)
    {
        var job = task switch
        {
            FieldTask.Plough => Sows(parcel, task) ? FarmTask.Sow : FarmTask.Plough,
            FieldTask.Spray => FarmTask.Spray,
            FieldTask.Mow when Parcel.Hash((ulong)parcel, 12) % 3 == 0 => FarmTask.Fertilise,
            _ => FarmTask.Harvest,
        };
        var work = task == FieldTask.Mow && job != FarmTask.Fertilise ? VehicleWear.Mower : Code(job);
        var (lift, pto) = task == FieldTask.Deliver ? (false, false) : FarmDriveSystem.Needs(job);
        // a tank fills or runs out a few times over the field and is emptied or filled again
        var part = progress * 3 % 1;
        var load = task switch
        {
            FieldTask.Harvest => part,
            FieldTask.Deliver => 1,
            FieldTask.Spray => 1 - part,
            _ => job is FarmTask.Fertilise or FarmTask.Sow ? 1 - part : 0,
        };
        return new FarmSetup(SpecOf(rig, parcel), work, (float)load, lift, pto);
    }

    /// <summary>A farm vehicle on a country road: implement raised, a harvester only in its season.</summary>
    public static FarmSetup OnRoad(int variant, double worldSeconds)
    {
        var period = CountrysideData.Period((int)(worldSeconds / Gde.Environment.DayClock.DaySeconds));
        var pick = variant / 7 % 8;
        var load = (variant / 11 % 5) / 4f;
        if (pick == 0 && period >= 2) return new FarmSetup(FarmDriveSystem.Combine, 0, 0, false, false);
        if (pick == 1 && period == 3) return new FarmSetup(FarmDriveSystem.BeetHarvester, 0, 0, false, false);
        var work = pick switch
        {
            2 => Code(FarmTask.Plough),
            3 => Code(FarmTask.Sow),
            4 => Code(FarmTask.Spray),
            5 => Code(FarmTask.Fertilise),
            6 => VehicleWear.Mower,
            _ => (byte)0,
        };
        return new FarmSetup(Tractors[variant % Tractors.Length], work, load, false, false);
    }
}
