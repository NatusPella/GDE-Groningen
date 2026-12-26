using Gde.Core;
using Gde.Net;
using Gde.Pedestrians;

namespace Gde.Game.Multiplayer;

internal static class SectionKeys
{
    public const string Vehicles = "game.vehicles", Traffic = "game.traffic", Walkers = "game.walkers",
        Police = "game.police", Status = "game.status";
}

internal sealed class VehiclesSection(GameSession session) : ISnapshotSection
{
    public string Key => SectionKeys.Vehicles;

    public void Capture(RecordWriter records)
    {
        var vehicles = session.Vehicles.Vehicles;
        for (var i = 0; i < vehicles.Count; i++)
        {
            var v = vehicles[i];
            var w = records.Begin(v.Id.Value);
            w.String(v.Spec.Id);
            w.Position(v.Position);
            w.F32((float)v.Heading);
            w.F32((float)v.Speed);
            w.Byte((byte)v.Occupants.Length);
            foreach (var p in v.Occupants) w.I32(p?.Value ?? 0);
        }
    }
}

internal sealed class TrafficSection(GameSession session) : ISnapshotSection
{
    public string Key => SectionKeys.Traffic;

    public void Capture(RecordWriter records)
    {
        foreach (var v in session.Traffic.Vehicles)
        {
            var w = records.Begin(v.Id);
            w.Position(v.Position);
            w.F32((float)v.Heading);
            w.Byte((byte)v.Kind);
            w.I32(v.Variant);
        }
    }
}

internal sealed class WalkersSection(GameSession session) : ISnapshotSection
{
    private readonly PedestrianView[] _buffer = new PedestrianView[512];

    public string Key => SectionKeys.Walkers;

    public void Capture(RecordWriter records)
    {
        var count = session.Pedestrians.CopyTo(_buffer, session.Simulation.TickCount);
        for (var i = 0; i < count; i++)
        {
            var p = _buffer[i];
            var w = records.Begin(p.Id.Value);
            w.Position(new WorldPos(p.X, p.Y));
            w.F32((float)p.Heading);
            w.Byte((byte)p.Mood);
            w.Byte((byte)p.Pose);
            w.Byte((byte)p.Age);
            w.I32(p.LookSeed);
            w.String(p.Line?.Id ?? "");
        }
    }
}

internal sealed class PoliceSection(GameSession session) : ISnapshotSection
{
    public string Key => SectionKeys.Police;

    public void Capture(RecordWriter records)
    {
        for (var i = 0; i < session.Police.UnitSlots; i++)
        {
            if (!session.Police.TryGetUnit(i, out var unit)) continue;
            var w = records.Begin(unit.Id);
            w.Position(unit.Position);
            w.F32((float)unit.Heading);
            w.Byte((byte)unit.Kind);
        }
    }
}

internal sealed class StatusSection(GameSession session) : ISnapshotSection
{
    public string Key => SectionKeys.Status;

    public void Capture(RecordWriter records)
    {
        var players = session.Simulation.Players;
        for (var i = 0; i < players.Count; i++)
        {
            var player = players[i];
            if (!player.Connected) continue;
            var step = session.Story.CurrentStep(player.Id);
            var stage = (session.Story.MissionOf(player.Id) ?? session.Story.ActivityOf(player.Id))?.Current;
            var weather = session.Weather.At(player.Position.X, player.Position.Y);
            var w = records.Begin(player.Id.Value);
            w.I64(session.Economy.Wallet.Balance(player.Id));
            w.Byte((byte)session.Police.Status(player.Id).Stars);
            w.F32((float)session.Clock.Hour);
            w.F32((float)session.Clock.SunElevation);
            w.F32((float)session.Clock.Night);
            w.F32((float)weather.Overcast);
            w.F32((float)weather.Rain);
            w.F32((float)weather.Mist);
            w.String(step?.Title ?? "");
            w.String(stage?.Label ?? "");
            var question = stage is { Kind: Gde.Story.StageKind.Choice } ? stage : null;
            w.String(question?.Question ?? "");
            w.Byte((byte)(question?.Options.Length ?? 0));
            if (question is not null)
                foreach (var option in question.Options) w.String(option.Label);
            var target = stage?.At ?? (stage is null ? step?.Start : null);
            w.Bool(target is not null);
            if (target is not null) w.Position(new WorldPos(target.X, target.Y));
        }
    }

    public static GuestStatus Read(ReadOnlySpan<byte> data)
    {
        var r = new PacketReader(data);
        var money = r.I64();
        int stars = r.Byte();
        double hour = r.F32(), sun = r.F32(), night = r.F32(), overcast = r.F32(), rain = r.F32(), mist = r.F32();
        string title = r.String(), label = r.String(), question = r.String();
        var options = new string[r.Byte()];
        for (var i = 0; i < options.Length; i++) options[i] = r.String();
        WorldPos? target = r.Bool() ? r.Position() : null;
        return new GuestStatus(money, stars, hour, sun, night, overcast, rain, mist, title, label, question, options, target);
    }
}
