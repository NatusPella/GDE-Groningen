using System.Text.Json.Nodes;
using Gde.Core;
using Gde.Saving;

namespace Gde.Vehicles;

public sealed partial class VehicleSystem
{
    private readonly List<JsonObject> _unknown = [];

    public JsonNode Save()
    {
        var list = new JsonArray();
        foreach (var v in _vehicles)
        {
            if (v.Passing) continue;
            var seats = new JsonArray();
            foreach (var p in v.Occupants) seats.Add(p?.Value);
            list.Add(new JsonObject
            {
                ["id"] = v.Id.Value, ["spec"] = v.Spec.Id, ["x"] = v.X, ["y"] = v.Y, ["z"] = v.Z, ["heading"] = v.Heading,
                ["speed"] = v.Speed, ["driftX"] = v.DriftX, ["driftY"] = v.DriftY, ["spin"] = v.Spin, ["steer"] = v.Steer,
                ["vertical"] = v.VerticalSpeed, ["pitch"] = v.Pitch, ["roll"] = v.Roll, ["health"] = v.Health, ["fuel"] = v.Fuel,
                ["burn"] = v.BurnLeft, ["lever"] = v.Lever, ["rotor"] = v.Rotor, ["disabled"] = v.Disabled, ["wrecked"] = v.Wrecked,
                ["flat"] = v.FlatTyre, ["flatWheel"] = (int)v.FlatWheel, ["fallen"] = v.Fallen, ["ground"] = v.OnGround, ["foreign"] = v.Foreign, ["lent"] = v.Lent, ["street"] = v.Street, ["stolenBy"] = v.StolenBy?.Value, ["paint"] = v.Paint, ["tuning"] = (int)v.Tuning, ["pedal"] = v.PedalTime, ["hold"] = v.HoldStill, ["holdSign"] = v.HoldSign,
                ["sliding"] = v.Sliding, ["sink"] = (int)v.Sink, ["sinkTime"] = v.SinkTime, ["sinkDir"] = v.SinkDirection, ["hitCooldown"] = v.HitCooldown, ["climbOut"] = v.ClimbOut,
                ["arm"] = v.ArmLift, ["bucket"] = v.BucketTilt, ["manual"] = v.Manual, ["gear"] = v.Gear, ["high"] = v.HighBeam, ["hazards"] = v.Hazards, ["low"] = v.Lowered, ["pto"] = v.Pto, ["implementBroken"] = v.ImplementBroken, ["work"] = v.Work, ["load"] = v.Load, ["nitro"] = v.Nitro,
                ["dents"] = new JsonArray(v.Dents.Front, v.Dents.Rear, v.Dents.Side, v.Dents.Right), ["lamps"] = (int)v.Lamps, ["locked"] = v.Locked, ["alarm"] = v.AlarmLeft, ["clean"] = v.CleanMetres, ["towing"] = v.Towing?.Value, ["towedBy"] = v.TowedBy?.Value, ["seats"] = seats,
            });
            if (v.Boost != DriveBoost.None)
                list[^1]!["boost"] = new JsonArray(v.Boost.Speed, v.Boost.Accel, v.Boost.Brake, v.Boost.Turn, v.Boost.Diff ? 1 : 0);
        }
        foreach (var kept in _unknown) list.Add(kept.DeepClone());
        return new JsonObject { ["nextId"] = _nextId, ["list"] = list };
    }

    // a save of before the wheel was kept: the car that hung to a side by its number keeps that side
    private static FlatWheel LoadedFlat(bool flat, int wheel, long id) =>
        !flat ? FlatWheel.None : wheel is >= 1 and <= 4 ? (FlatWheel)wheel : Tyres.At(true, id % 2 != 0);

    public void Load(JsonNode data)
    {
        _vehicles.Clear();
        _strips.Clear();
        _unknown.Clear();
        _nextId = data["nextId"].Long(1);
        foreach (var o in data["list"].Objects())
        {
            var id = o["id"].Long();
            _nextId = Math.Max(_nextId, id + 1);
            // a model this build does not have stays in the save as it was
            if (!catalog.TryGet(o["spec"].Text(), out var spec))
            {
                _unknown.Add((JsonObject)o.DeepClone());
                continue;
            }
            double D(string key, double fallback = 0) => o[key].Num(fallback);
            bool B(string key, bool fallback = false) => o[key].Flag(fallback);
            EntityId? Link(string key) => o[key] is { } other ? new EntityId(other.Long()) : null;
            var v = new Vehicle(new EntityId(id), spec)
            {
                X = D("x"), Y = D("y"), Z = D("z"), Heading = D("heading"), Speed = D("speed"), DriftX = D("driftX"), DriftY = D("driftY"),
                Spin = D("spin"), Steer = D("steer"), VerticalSpeed = D("vertical"), Pitch = D("pitch"), Roll = D("roll"),
                Health = D("health", 100), Fuel = D("fuel", spec.TankLitres), BurnLeft = D("burn"), Lever = D("lever"), Rotor = D("rotor"),
                Disabled = B("disabled"), Wrecked = B("wrecked"), FlatWheel = LoadedFlat(B("flat"), o["flatWheel"].Int(), id), Fallen = B("fallen"), OnGround = B("ground", true),
                Foreign = B("foreign"), Lent = B("lent"), Street = o["street"].Flag(B("foreign")), Paint = o["paint"].Int(), Tuning = (TuningParts)o["tuning"].Int(), PedalTime = D("pedal"), HoldStill = D("hold"), HoldSign = D("holdSign"),
                ArmLift = D("arm"), BucketTilt = D("bucket"), Manual = B("manual"), Gear = o["gear"].Int(1), HighBeam = B("high"),
                Hazards = B("hazards"), Lowered = B("low"), Pto = B("pto"), ImplementBroken = B("implementBroken"), Work = (byte)o["work"].Int(), Load = (float)D("load"), Nitro = D("nitro"), Locked = B("locked"), AlarmLeft = D("alarm"), CleanMetres = D("clean"),
                Sink = (SinkPhase)o["sink"].Int(), SinkTime = D("sinkTime"), SinkDirection = D("sinkDir"),
                Lamps = (LampParts)o["lamps"].Int(), Sliding = B("sliding"), HitCooldown = D("hitCooldown"), ClimbOut = B("climbOut"), Towing = Link("towing"), TowedBy = Link("towedBy"),
            };
            if (o["dents"] is JsonArray { Count: >= 3 } d)
                v.Dents = new VehicleDents { Front = d[0].Num(), Rear = d[1].Num(), Side = d[2].Num(), Right = d.Count > 3 ? d[3].Num() : 0 };
            var seats = o["seats"];
            for (var i = 0; i < v.Occupants.Length; i++)
                v.Occupants[i] = seats.At(i) is { } p ? new PlayerId(p.Int()) : null;
            // the clean stretch goes on for whoever was driving
            (v.CleanDriver, v.CleanHealth) = (v.Driver ?? default, v.Health);
            if (o["stolenBy"] is { } thief) v.StolenBy = new PlayerId(thief.Int());
            if (o["boost"] is JsonArray { Count: 5 } b)
                SetBoost(v, new DriveBoost(b[0].Num(1), b[1].Num(1), b[2].Num(1), b[3].Num(1), b[4].Num() > 0));
            _vehicles.Add(v);
        }
        // a bus saved before its rear was a unit of its own gets it now
        for (int i = 0, n = _vehicles.Count; i < n; i++) AddRear(_vehicles[i]);
    }
}
