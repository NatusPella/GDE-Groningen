using Gde.Core;

namespace Gde.Economy;

// Lending or giving a machine to another player (game/js/machineshare.js). Only the receiver says yes, the owner can
// always take a loan back, and no host has a say. Loans and open offers last as long as both players are there.

public sealed record OfferMachineCommand(PlayerId Player, PlayerId To, string Machine, bool Give) : ICommand;
public sealed record AnswerMachineCommand(PlayerId Player, PlayerId From, string Machine, bool Yes) : ICommand;
/// <summary>The owner takes a loan or an offer back.</summary>
public sealed record TakeBackMachineCommand(PlayerId Player, string Machine) : ICommand;

/// <summary>A machine of <see cref="Owner"/> offered to or in use by <see cref="User"/>.</summary>
public sealed record MachineShare(PlayerId Owner, PlayerId User, string Machine, bool Give, bool Accepted);

public sealed partial class FarmSystem
{
    private readonly List<MachineShare> _shares = [];

    public IReadOnlyList<MachineShare> Shares => _shares;

    /// <summary>A guest of a session shows the shares of this player.</summary>
    public void Mirror(PlayerId player, IEnumerable<MachineShare> shares)
    {
        _shares.RemoveAll(s => s.Owner == player || s.User == player);
        _shares.AddRange(shares);
    }

    private bool Borrows(PlayerId player, string machine) => _shares.Any(s => s.User == player && s.Machine == machine && s.Accepted && !s.Give);

    private void OfferMachine(OfferMachineCommand c, SimContext context)
    {
        if (c.To == c.Player || context.Find(c.To) is not { Connected: true }) return;
        if (!(_farms.TryGetValue(c.Player, out var mine) && mine.Machines.Contains(c.Machine))) context.Publish(new Refused(c.Player, Texts.NoMachine));
        else
        {
            _shares.RemoveAll(s => s.Owner == c.Player && s.Machine == c.Machine);
            _shares.Add(new MachineShare(c.Player, c.To, c.Machine, c.Give, false));
        }
    }

    private void AnswerMachine(AnswerMachineCommand c, SimContext context)
    {
        var at = _shares.FindIndex(s => s.Owner == c.From && s.User == c.Player && s.Machine == c.Machine && !s.Accepted);
        if (at < 0) return;
        var share = _shares[at];
        _shares.RemoveAt(at);
        if (!c.Yes || context.Find(c.From) is not { Connected: true }) return;
        if (!share.Give) _shares.Add(share with { Accepted = true });
        // the machine moves over: never two of them and never none
        else if (!Get(c.Player).Machines.Contains(c.Machine) && Get(c.From).Machines.Remove(c.Machine)) Get(c.Player).Machines.Add(c.Machine);
        else context.Publish(new Refused(c.Player, Texts.Owned));
    }

    private void DropShares(SimContext context) =>
        _shares.RemoveAll(s => context.Find(s.Owner) is not { Connected: true } || context.Find(s.User) is not { Connected: true });
}
