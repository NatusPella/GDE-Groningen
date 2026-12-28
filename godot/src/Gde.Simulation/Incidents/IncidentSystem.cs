using System.Text.Json.Nodes;
using Gde.Core;
using Gde.Economy;

namespace Gde.Incidents;

/// <summary>The card of the morning (ochtendkaart.js): the day, and what yesterday brought.</summary>
public sealed record MorningCard(PlayerId Player, int Day, long Earned, bool Party) : IEvent;
/// <summary>The line in the guest book of the bench the player sits down on (bankjesboek.js).</summary>
public sealed record BenchNote(PlayerId Player, int Line) : IEvent;

/// <summary>Small happenings, per player.</summary>
public sealed class IncidentSystem(IWallet wallet) : ISystem
{
    public const int BenchLines = 8;

    private readonly Dictionary<PlayerId, long> _morning = [];   // money at the start of the day

    public string Key => "incidents";

    /// <summary>A bench keeps its own line: it follows from the spot.</summary>
    public static int Line(double x, double y) =>
        (int)(LandEvents.Hash("bankje", (int)Math.Round(x) * 7919 + (int)Math.Round(y), 1) * BenchLines);

    public void Tick(SimContext context)
    {
        for (var i = 0; i < context.Players.Count; i++)
            if (context.Players[i] is { Connected: true } p && !_morning.ContainsKey(p.Id)) _morning[p.Id] = wallet.Balance(p.Id);
    }

    public void On(IEvent happened, SimContext context)
    {
        switch (happened)
        {
            case NightPassed:
                var day = context.Clock?.Day ?? 1;
                foreach (var p in context.Players)
                {
                    if (!p.Connected) continue;
                    var now = wallet.Balance(p.Id);
                    context.Publish(new MorningCard(p.Id, day, now - _morning.GetValueOrDefault(p.Id, now), (day - 1) % 7 is 4 or 5));
                    _morning[p.Id] = now;
                }
                break;
            case SatDown sat:
                context.Publish(new BenchNote(sat.Player, Line(sat.X, sat.Y)));
                break;
            case PlayerLeft left:
                _morning.Remove(left.Player);
                break;
        }
    }

    public void Reset() => _morning.Clear();
}
