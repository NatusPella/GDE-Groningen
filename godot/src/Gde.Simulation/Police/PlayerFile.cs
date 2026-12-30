using Gde.Saving;
using System.Text.Json.Nodes;
using Gde.Core;

namespace Gde.Police;

/// <summary>Everything the police remember about one player. Times are simulation seconds.</summary>
internal sealed class PlayerFile
{
    private const int Trail = 8;

    public PlayerFile(PlayerId player, int cameras)
    {
        Player = player;
        CameraWarned = new bool[cameras];
        CameraLast = new double[cameras];
        CameraBest = new int[cameras];
        Array.Fill(CameraLast, Never);
    }

    public const double Never = -1e9;

    public readonly PlayerId Player;
    public int Stars;
    public double Heat, HeatAt;

    public bool Searching, Seen, HasHeading;
    public WorldPos LastSeen, SearchCenter;
    public double SearchRadius, Unseen, Decay, SightTimer, Heading;

    public int Described, Swapped;
    public bool DescribedInVehicle, HasSwapped;
    public double SwappedAt = Never;

    public bool Calling;
    public double CallAt;
    public WorldPos CallWhere;
    public bool CallNeedsVehicle;
    public int CallAppearance;

    public double KnownUntil;
    // fresh money from a crime; not saved, like the loot of a session that ended
    public long Loot;
    public double LootAt;
    public double GunAt = Never, FirstShotAt = Never, SecondShotAt = Never;

    public double Breath = PoliceRules.BreathMax, GrabReadyAt;
    public bool Tired;

    public double BustTime;
    public int BustMode; // 0 none, 1 on foot, 2 in a vehicle
    public bool BustWarned;
    public double BustWarnedAt = -1e9;

    public double SpeedingAt = Never;
    public double CopCrashAt = Never;
    public double DisguisedAt;
    /// <summary>The explanations of shaking the police this player already had; each is told once.</summary>
    public int Hinted;
    /// <summary>When a respray last shook the police off.</summary>
    public double ResprayedAt = Never;
    public readonly bool[] CameraWarned;
    public readonly double[] CameraLast;
    /// <summary>The highest km/h this player passed each post with.</summary>
    public readonly int[] CameraBest;

    public double NextCar, NextFoot, NextMotor, NextHorse, NextRoadblock, NextBoat;

    // movement over the last few ticks: players only report positions
    private readonly WorldPos[] _trail = new WorldPos[Trail];
    private int _samples, _next;
    public double Speed, Direction;
    public WorldPos Previous;

    public void Observe(WorldPos position, double delta)
    {
        Previous = _samples == 0 ? position : _trail[(_next + Trail - 1) % Trail];
        if (Previous.DistanceTo(position) > 25) _samples = 0; // teleported
        if (_samples == 0) Previous = position;
        var oldest = _samples == 0 ? position : _trail[_samples < Trail ? (_next + Trail - _samples) % Trail : _next];
        var span = Math.Max(1, _samples) * delta;
        Speed = oldest.DistanceTo(position) / span;
        if (Speed > 0.5) Direction = Math.Atan2(position.Y - oldest.Y, position.X - oldest.X);
        _trail[_next] = position;
        _next = (_next + 1) % Trail;
        if (_samples < Trail) _samples++;
    }

    public void Forget() => (_samples, Speed) = (0, 0);

    public void ClearSearch()
    {
        Searching = Seen = HasHeading = false;
        SearchRadius = Unseen = Decay = 0;
        HasSwapped = false;
        BustTime = 0;
        BustMode = 0;
        BustWarned = false;
    }

    public JsonObject Save()
    {
        var cameras = new JsonArray();
        for (var i = 0; i < CameraWarned.Length; i++)
            if (CameraWarned[i]) cameras.Add(new JsonObject { ["i"] = i, ["at"] = CameraLast[i] });
        var records = new JsonArray();
        for (var i = 0; i < CameraBest.Length; i++)
            if (CameraBest[i] > 0) records.Add(new JsonObject { ["i"] = i, ["kmh"] = CameraBest[i] });
        return new JsonObject
        {
            ["records"] = records,
            ["player"] = Player.Value, ["stars"] = Stars, ["heat"] = Heat, ["heatAt"] = HeatAt,
            ["searching"] = Searching, ["hasHeading"] = HasHeading, ["heading"] = Heading,
            ["seenX"] = LastSeen.X, ["seenY"] = LastSeen.Y, ["centerX"] = SearchCenter.X, ["centerY"] = SearchCenter.Y,
            ["radius"] = SearchRadius, ["unseen"] = Unseen, ["decay"] = Decay,
            ["described"] = Described, ["describedInVehicle"] = DescribedInVehicle,
            ["swapped"] = Swapped, ["hasSwapped"] = HasSwapped, ["swappedAt"] = SwappedAt,
            ["calling"] = Calling, ["callAt"] = CallAt, ["callX"] = CallWhere.X, ["callY"] = CallWhere.Y,
            ["callNeedsVehicle"] = CallNeedsVehicle, ["callAppearance"] = CallAppearance,
            ["speedingAt"] = SpeedingAt, ["knownUntil"] = KnownUntil, ["disguisedAt"] = DisguisedAt, ["hinted"] = Hinted, ["resprayedAt"] = ResprayedAt, ["cameras"] = cameras,
        };
    }

    public void Load(JsonNode data)
    {
        double Number(string name) => data[name].Num();
        bool Flag(string name) => data[name].Flag();
        int Whole(string name) => data[name].Int();
        Stars = Math.Clamp(Whole("stars"), 0, PoliceRules.MaxStars);
        (Heat, HeatAt) = (Number("heat"), Number("heatAt"));
        (Searching, HasHeading, Heading) = (Flag("searching"), Flag("hasHeading"), Number("heading"));
        LastSeen = new WorldPos(Number("seenX"), Number("seenY"));
        SearchCenter = new WorldPos(Number("centerX"), Number("centerY"));
        (SearchRadius, Unseen, Decay) = (Number("radius"), Number("unseen"), Number("decay"));
        (Described, DescribedInVehicle) = (Whole("described"), Flag("describedInVehicle"));
        (Swapped, HasSwapped, SwappedAt) = (Whole("swapped"), Flag("hasSwapped"), Number("swappedAt"));
        (Calling, CallAt, CallWhere) = (Flag("calling"), Number("callAt"), new WorldPos(Number("callX"), Number("callY")));
        (CallNeedsVehicle, CallAppearance) = (Flag("callNeedsVehicle"), Whole("callAppearance"));
        SpeedingAt = Number("speedingAt");
        KnownUntil = data["knownUntil"].Num(0);
        DisguisedAt = data["disguisedAt"].Num(0);
        Hinted = (int)data["hinted"].Num(0);
        ResprayedAt = data["resprayedAt"].Num(Never);
        foreach (var record in data["records"].Items())
            if (record["i"].Int() is var at && at >= 0 && at < CameraBest.Length) CameraBest[at] = Math.Clamp(record["kmh"].Int(), 0, 600);
        foreach (var camera in data["cameras"].Items())
        {
            var i = camera["i"].Int();
            if (i < 0 || i >= CameraWarned.Length) continue;
            (CameraWarned[i], CameraLast[i]) = (true, camera["at"].Num());
        }
    }
}
