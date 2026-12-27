using System.Text.Json.Nodes;
using Gde.Core;

namespace Gde.Vehicles;

public sealed partial class VehicleSystem
{
    public JsonNode Save()
    {
        var list = new JsonArray();
        foreach (var v in _vehicles)
        {
            var seats = new JsonArray();
            foreach (var p in v.Occupants) seats.Add(p?.Value);
            list.Add(new JsonObject
            {
                ["id"] = v.Id.Value, ["spec"] = v.Spec.Id, ["x"] = v.X, ["y"] = v.Y, ["z"] = v.Z, ["heading"] = v.Heading,
                ["speed"] = v.Speed, ["driftX"] = v.DriftX, ["driftY"] = v.DriftY, ["spin"] = v.Spin, ["steer"] = v.Steer,
                ["vertical"] = v.VerticalSpeed, ["pitch"] = v.Pitch, ["roll"] = v.Roll, ["health"] = v.Health, ["fuel"] = v.Fuel,
                ["burn"] = v.BurnLeft, ["lever"] = v.Lever, ["rotor"] = v.Rotor, ["disabled"] = v.Disabled, ["wrecked"] = v.Wrecked,
                ["flat"] = v.FlatTyre, ["fallen"] = v.Fallen, ["ground"] = v.OnGround, ["foreign"] = v.Foreign, ["street"] = v.Street, ["paint"] = v.Paint, ["tuning"] = (int)v.Tuning, ["pedal"] = v.PedalTime, ["hold"] = v.HoldStill, ["holdSign"] = v.HoldSign,
                ["sliding"] = v.Sliding, ["hitCooldown"] = v.HitCooldown, ["climbOut"] = v.ClimbOut,
                ["arm"] = v.ArmLift, ["bucket"] = v.BucketTilt, ["manual"] = v.Manual, ["gear"] = v.Gear, ["high"] = v.HighBeam, ["hazards"] = v.Hazards, ["nitro"] = v.Nitro,
                ["towing"] = v.Towing?.Value, ["towedBy"] = v.TowedBy?.Value, ["seats"] = seats,
            });
        }
        return new JsonObject { ["nextId"] = _nextId, ["list"] = list };
    }

    public void Load(JsonNode data)
    {
        _vehicles.Clear();
        _strips.Clear();
        _nextId = data["nextId"]!.GetValue<long>();
        foreach (var node in data["list"]!.AsArray())
        {
            var o = node!;
            double D(string key) => o[key]!.GetValue<double>();
            bool B(string key) => o[key]!.GetValue<bool>();
            EntityId? Link(string key) => o[key] is { } id ? new EntityId(id.GetValue<long>()) : null;
            var v = new Vehicle(new EntityId(o["id"]!.GetValue<long>()), catalog[o["spec"]!.GetValue<string>()])
            {
                X = D("x"), Y = D("y"), Z = D("z"), Heading = D("heading"), Speed = D("speed"), DriftX = D("driftX"), DriftY = D("driftY"),
                Spin = D("spin"), Steer = D("steer"), VerticalSpeed = D("vertical"), Pitch = D("pitch"), Roll = D("roll"),
                Health = D("health"), Fuel = D("fuel"), BurnLeft = D("burn"), Lever = D("lever"), Rotor = D("rotor"),
                Disabled = B("disabled"), Wrecked = B("wrecked"), FlatTyre = B("flat"), Fallen = B("fallen"), OnGround = B("ground"),
                Foreign = B("foreign"), Street = o["street"]?.GetValue<bool>() ?? B("foreign"), Paint = o["paint"]?.GetValue<int>() ?? 0, Tuning = (TuningParts)(o["tuning"]?.GetValue<int>() ?? 0), PedalTime = D("pedal"), HoldStill = D("hold"), HoldSign = D("holdSign"),
                ArmLift = o["arm"]?.GetValue<double>() ?? 0, BucketTilt = o["bucket"]?.GetValue<double>() ?? 0,
                Manual = o["manual"]?.GetValue<bool>() ?? false, Gear = o["gear"]?.GetValue<int>() ?? 1, HighBeam = o["high"]?.GetValue<bool>() ?? false,
                Hazards = o["hazards"]?.GetValue<bool>() ?? false, Nitro = o["nitro"]?.GetValue<double>() ?? 0,
                Sliding = B("sliding"), HitCooldown = D("hitCooldown"), ClimbOut = B("climbOut"), Towing = Link("towing"), TowedBy = Link("towedBy"),
            };
            var seats = o["seats"]!.AsArray();
            for (var i = 0; i < v.Occupants.Length && i < seats.Count; i++)
                v.Occupants[i] = seats[i] is { } p ? new PlayerId(p.GetValue<int>()) : null;
            _vehicles.Add(v);
        }
        // a bus saved before its rear was a unit of its own gets it now
        for (int i = 0, n = _vehicles.Count; i < n; i++) AddRear(_vehicles[i]);
    }
}
