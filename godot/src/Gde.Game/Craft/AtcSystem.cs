using System.Text.Json.Nodes;
using Gde.Core;

namespace Gde.Game.Craft;

public enum AtcAsk : byte { Land, Depart, Cross }

public sealed record AtcStart(PlayerId Player, bool Start) : ICommand;

/// <summary>Give the request at the front its clearance, or make it wait.</summary>
public sealed record AtcAnswer(PlayerId Player, bool Cleared) : ICommand;

public sealed class AtcShift
{
    public PlayerId Player;
    public AtcAsk Ask;
    public int Callsign, Done, Good;
    /// <summary>Seconds the runway is still taken.</summary>
    public double Busy;
    public double Patience;
    internal DeterministicRandom Random = new(1);
}

/// <summary>
/// The tower at Eelde (game/js/atc.js, compact): one runway, ten requests. Clear a request when the runway is free,
/// make it wait when it is not. A good call pays.
/// </summary>
public sealed class AtcSystem(double deskX, double deskY, IWallet? wallet = null) : ISystem
{
    public const int Requests = 10;
    public const double DeskReach = 12, Patience = 12;
    public const long Pay = 8;

    private readonly List<AtcShift> _shifts = [];

    public string Key => "craft.atc";

    public AtcShift? Of(PlayerId player)
    {
        foreach (var s in _shifts)
            if (s.Player == player) return s;
        return null;
    }

    /// <summary>A guest shows the shift the host has for this player.</summary>
    public void Mirror(PlayerId player, AtcShift? state)
    {
        _shifts.RemoveAll(x => x.Player == player);
        if (state is not null) _shifts.Add(state);
    }

    public bool AtDesk(double x, double y) => Math.Abs(x - deskX) <= DeskReach && Math.Abs(y - deskY) <= DeskReach;

    public void Handle(ICommand command, SimContext context)
    {
        switch (command)
        {
            case AtcStart { Start: true } start:
                if (context.Find(start.Player) is not { } player || Of(start.Player) is not null || !AtDesk(player.Position.X, player.Position.Y)) return;
                var shift = new AtcShift { Player = start.Player, Random = new DeterministicRandom((ulong)context.Tick + 7) };
                Next(shift);
                _shifts.Add(shift);
                break;
            case AtcStart stop when Of(stop.Player) is { } leaving:
                _shifts.Remove(leaving);
                break;
            case AtcAnswer answer when Of(answer.Player) is { } working:
                Judge(working, answer.Cleared == working.Busy <= 0, context);
                if (answer.Cleared) working.Busy = working.Ask == AtcAsk.Cross ? 5 : 9;
                Move(working, context);
                break;
        }
    }

    private static void Next(AtcShift shift)
    {
        (shift.Ask, shift.Callsign, shift.Patience) = ((AtcAsk)shift.Random.Below(3), 100 + shift.Random.Below(900), Patience);
    }

    private void Judge(AtcShift shift, bool good, SimContext context)
    {
        if (good)
        {
            shift.Good++;
            wallet?.Earn(shift.Player, Pay, new TextKey("craft.atc.reason"), context);
        }
        context.Publish(new CraftNotice(shift.Player, new TextKey(good ? "craft.atc.good" : "craft.atc.wrong")));
    }

    private void Move(AtcShift shift, SimContext context)
    {
        if (++shift.Done < Requests) Next(shift);
        else
        {
            _shifts.Remove(shift);
            context.Publish(new CraftNotice(shift.Player, new TextKey("craft.atc.end"), shift.Good));
        }
    }

    public void Tick(SimContext context)
    {
        for (var i = _shifts.Count - 1; i >= 0; i--)
        {
            var shift = _shifts[i];
            shift.Busy = Math.Max(0, shift.Busy - context.Delta);
            if ((shift.Patience -= context.Delta) > 0) continue;
            Judge(shift, false, context);
            Move(shift, context);
        }
    }

    public void On(IEvent happened, SimContext context)
    {
        if (happened is PlayerLeft left && Of(left.Player) is { } shift) _shifts.Remove(shift);
    }

    // a shift is not kept
    public JsonNode Save() => new JsonObject();

    public void Load(JsonNode data) => _shifts.Clear();
}
