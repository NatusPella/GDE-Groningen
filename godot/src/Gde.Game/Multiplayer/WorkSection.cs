using System.Text.Json;
using Gde.Core;
using Gde.Economy;
using Gde.Net;
using Gde.SideJobs;

namespace Gde.Game.Multiplayer;

/// <summary>
/// The work one player has under way: these systems do not save it, so it does not come with the shared save.
/// </summary>
public sealed record WorkState(FreightState? Freight, TradeOffer[] Offers, FieldWork? Field, int? Shift, string? Job, SideJobView? View, ServiceView? Service = null,
    string? Trucker = null, PlayerId[][]? Convoys = null, int Parts = 0, FreightChain[]? Chains = null, int Perks = 0, string[]? Houses = null,
    MachineShare[]? Shares = null)
{
    public static readonly JsonSerializerOptions Json = new() { IncludeFields = true };
}

public sealed record FreightState(FreightOffer Offer, FreightPhase Phase, double Left, double Driven, double Together,
    double Elapsed = 0, double Damage = 0, long PriceLeft = 0);

public sealed record FieldWork(string Field, FarmTask Task, int Rows, string Cells, int Count, double Quality);

internal sealed class WorkSection(GameSession session) : ISnapshotSection
{
    public const string Key_ = "game.work";

    private readonly SideJobView _view = new();

    public string Key => Key_;

    public void Capture(RecordWriter records)
    {
        var players = session.Simulation.Players;
        for (var i = 0; i < players.Count; i++)
        {
            if (!players[i].Connected || Of(players[i].Id) is not { } state) continue;
            records.Begin(players[i].Id.Value).String(JsonSerializer.Serialize(state, WorkState.Json));
        }
    }

    private WorkState? Of(PlayerId id)
    {
        var run = session.Freight.Run(id);
        var work = session.FarmDrive.Of(id);
        var shift = session.Economy.Jobs.CurrentShift(id);
        var described = session.SideJobs.Describe(id, _view);
        var offers = session.Economy.Trade.Offers.Where(o => o.From == id || o.To == id).ToArray();
        var service = session.Machinist?.Describe(id);
        var trucker = session.Freight.Kept(id);
        var convoys = session.Freight.Convoys.Select(c => c.Members.Select(m => m.Player).ToArray()).ToArray();
        var parts = session.PartsCar.Mask(id);
        var chains = session.FreightChains.Chains.Where(c => FreightChainSystem.Part(c, id)).ToArray();
        var perks = session.Perks.Mask(id);
        var houses = session.Economy.Property.HousesOf(id).Order(StringComparer.Ordinal).ToArray();
        var shares = session.Economy.Farm.Shares.Where(s => s.Owner == id || s.User == id).ToArray();
        if (shares.Length == 0 && houses.Length == 0 && perks == 0 && parts == 0 && run is null && work is null && shift is null && !described && service is null && offers.Length == 0
            && trucker is null && convoys.Length == 0 && chains.Length == 0) return null;
        // rounded, so that a record is not sent again for every hundredth of a second
        if (described) (_view.TimeLeft, _view.ShiftLeft) = (Round(_view.TimeLeft), Round(_view.ShiftLeft));
        return new WorkState(
            run is null ? null : new FreightState(run.Offer, run.Phase, Math.Round(run.Left, 1), Math.Round(run.Driven), Math.Round(run.Together),
                Math.Floor(run.Elapsed), run.Damage, run.PriceLeft),
            offers,
            work is null ? null : new FieldWork(work.Field, work.Task, work.Rows, string.Concat(work.Cells.Select(c => c ? '1' : '0')), work.Count, work.Quality),
            shift, described ? _view.Job : session.Economy.Jobs.JobOf(id), described ? _view : null, service, trucker, convoys.Length > 0 ? convoys : null, parts, chains.Length > 0 ? chains : null, perks,
            houses.Length > 0 ? houses : null, shares.Length > 0 ? shares : null);
    }

    private static double? Round(double? seconds) => seconds is { } s ? Math.Ceiling(s) : null;

    public static WorkState? Read(ReadOnlySpan<byte> data)
    {
        var r = new PacketReader(data);
        try { return JsonSerializer.Deserialize<WorkState>(r.String(ushort.MaxValue), WorkState.Json); }
        catch (JsonException) { return null; }
    }
}
