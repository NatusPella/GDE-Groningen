using Gde.Core;
using Gde.Police;

namespace Gde.Interiors;

public sealed partial class InteriorSystem
{
    // further in one tick than anybody walks or runs, and further from the door than any building is deep
    private const double Jumped = 150;

    public void Tick(SimContext context)
    {
        var dt = context.Delta;
        for (var p = 0; p < context.Players.Count; p++)
        {
            var player = context.Players[p];
            if (!player.Connected || !_visitors.TryGetValue(player.Id.Value, out var v)) continue;
            var moved = player.Position.DistanceTo(v.LastPosition);
            v.Moving = moved / dt > 0.3;
            // taken away from inside (fast travel, a story warp): the building does not come along
            if (moved > Jumped && v.Inside != 0 && _surroundings.Plan(v.Inside) is { } left && player.Position.DistanceTo(left.Door) > Jumped) Leave(v, context);
            v.LastPosition = player.Position;
            if (v.Pick is { } pick)
            {
                _rules.Advance(pick, dt);
                if (!_homes.TryGetValue((v.PickAt, v.PickFlat), out var at) || at.Open
                    || player.Position.DistanceTo(v.PickFlat == 0 ? v.PickBack ? at.Plan.BackDoor : at.Plan.Door : FlatPlans.Door(_surroundings.Plan(v.PickAt)!, v.PickFlat)) > DoorReach + 0.8) v.Pick = null;
            }
            if (v.Bag.Count > 0) GetAway(player, v, context);
        }
        foreach (var home in _homes.Values)
        {
            if (home.Open) TickResident(home, context, dt);
            if (home.ReportIn > 0 && (home.ReportIn -= dt) <= 0) ComeRound(home, context);
        }
    }

    // knocking somebody down only buys a minute (ADR 0068: nothing more is shown)
    private void ComeRound(Home home, SimContext context)
    {
        home.ReportIn = 0;
        if (!_visitors.TryGetValue(home.ReportAbout, out var v)) return;
        Notice(context, v.Id, InteriorText.ComeRound);
        context.Publish(new PoliceOffence(new PlayerId(v.Id), Offence.ResidentReport, home.Plan.Door));
        Remember(v, home, context);
    }

    private void GetAway(Player player, Visitor v, SimContext context)
    {
        if (v.Inside != 0 || _surroundings.Stars(player.Id) > 0 || player.Position.DistanceTo(v.BagDoor) < _rules.Data.GetAway) return;
        long total = 0;
        foreach (var value in v.Bag) total += value;
        var pieces = v.Bag.Count;
        v.Bag.Clear();
        if (v.Wished && v.WishDay != _surroundings.Day)
        {
            (v.WishDay, total) = (_surroundings.Day, total + _rules.Data.WishBonus);
            Notice(context, v.Id, InteriorText.WishPaid, _rules.Data.WishBonus);
        }
        v.Wished = false;
        // equal parts for the burglar and everyone who helped; what does not divide stays with the one who carried it
        var helpers = v.Partners.Where(id => context.Find(new PlayerId(id)) is { Connected: true }).Order().ToList();
        v.Partners.Clear();
        var share = total / (helpers.Count + 1);
        foreach (var id in helpers)
        {
            _wallet.Earn(new PlayerId(id), share, InteriorText.Secured, context);
            Notice(context, id, InteriorText.Share, share);
            context.Publish(new LootSecured(new PlayerId(id), 0, share));
        }
        total -= share * helpers.Count;
        _wallet.Earn(player.Id, total, InteriorText.Secured, context);
        Notice(context, v.Id, InteriorText.Secured, total);
        context.Publish(new LootSecured(player.Id, pieces, total));
    }

    private void TickResident(Home home, SimContext context, double dt)
    {
        var noise = home.Noise;
        home.Noise = 0;
        if (home.Resident.State is ResidentState.Away or ResidentState.Down or ResidentState.Called) return;

        // the resident reacts to the nearest burglar it has not come to terms with
        Visitor? nearest = null;
        double distance = 99;
        bool sight = false, moving = false, sneaking = true;
        for (var p = 0; p < context.Players.Count; p++)
        {
            var player = context.Players[p];
            if (!player.Connected || !_visitors.TryGetValue(player.Id.Value, out var v) || !InRoom(v, home)) continue;
            if (home.Appeased.Contains(v.Id) || _surroundings.Owns(player.Id, home.Building)) continue;
            var (u, w) = home.Plan.Frame.ToLocal(player.Position.X, player.Position.Y);
            var d = Math.Sqrt((u - home.Spot.U) * (u - home.Spot.U) + (w - home.Spot.V) * (w - home.Spot.V));
            var sees = home.Plan.Layout.Sees(u, w, home.Spot.U, home.Spot.V);
            moving |= v.Moving;
            if (v.Moving) sneaking &= v.Sneaking;
            if (nearest is null || (sees && !sight) || (sees == sight && d < distance)) (nearest, distance, sight) = (v, d, sees);
        }
        if (nearest is { Moving: false }) sneaking = nearest.Sneaking;

        var before = home.Resident.State;
        var news = _rules.Tick(ref home.Resident, new ResidentInput(noise, distance, sight, moving, sneaking), dt);
        if (before != home.Resident.State) context.Publish(new ResidentChanged(home.Building, home.Resident.State, home.Flat));
        // the burglar is gone: a call that was started still goes through, without anyone to chase
        if (nearest is null) return;
        if ((news & ResidentNews.Woke) != 0) Notice(context, nearest.Id, InteriorText.Woke);
        if ((news & ResidentNews.Saw) != 0) { home.Seen = true; Notice(context, nearest.Id, InteriorText.Saw); }
        if ((news & ResidentNews.Calling) != 0) Notice(context, nearest.Id, InteriorText.Calling, _rules.TalkFee(home.Plan.Seed, nearest.TakenValue));
        if ((news & ResidentNews.Police) == 0) return;
        Report(home, nearest, context);
    }

    private void Report(Home home, Visitor v, SimContext context)
    {
        Notice(context, v.Id, InteriorText.Police);
        context.Publish(new CrimeCommitted(new PlayerId(v.Id), CrimeKind.Burglary, home.Plan.Door));
        Remember(v, home, context);
    }

    /// <summary>The neighbours of a street recognise a repeat visitor: each time the name suffers more.</summary>
    private void Remember(Visitor v, Home home, SimContext context)
    {
        var rules = _rules.Data.Neighbours;
        var now = context.Tick * Simulation.TickSeconds;
        int x = (int)Math.Floor(home.Plan.Door.X / rules.Cell), y = (int)Math.Floor(home.Plan.Door.Y / rules.Cell);
        v.Neighbours.RemoveAll(n => now - n.At > rules.Memory);
        var i = v.Neighbours.FindIndex(n => n.X == x && n.Y == y);
        var entry = i >= 0 ? v.Neighbours[i] : (X: x, Y: y, Count: 0, At: now, Homes: new List<long>());
        if (entry.Homes.Contains(home.Id)) return;
        entry.Homes.Add(home.Id);
        (entry.Count, entry.At) = (entry.Count + 1, now);
        if (i >= 0) v.Neighbours.RemoveAt(i);
        v.Neighbours.Add(entry);
        while (v.Neighbours.Count > rules.Max) v.Neighbours.RemoveAt(0);
        var app = _rules.ResidentType(home.Plan.Seed) == "app";
        context.Publish(new ReputationDeed(new PlayerId(v.Id), Math.Max(rules.Worst, -entry.Count - (app ? 1 : 0))));
        Notice(context, v.Id, entry.Count <= 1 ? InteriorText.NeighboursFirst : app ? InteriorText.NeighboursApp : InteriorText.NeighboursAgain, entry.Count);
    }

    public void On(IEvent happened, SimContext context)
    {
        switch (happened)
        {
            case PlayerLeft left when _visitors.TryGetValue(left.Player.Value, out var v):
                Leave(v, context);
                v.Pick = null;
                v.Bag.Clear();
                v.Partners.Clear();
                break;
            case PlayerArrested arrested: Caught(arrested.Player, context); break;
            // going down to a fellow player costs nothing (constitution 6a)
            case PlayerDowned { ByPlayer: false } downed: Caught(downed.Player, context); break;
        }
    }

    private void Caught(PlayerId player, SimContext context)
    {
        if (!_visitors.TryGetValue(player.Value, out var v)) return;
        Leave(v, context);
        v.Pick = null;
        if (v.Bag.Count == 0) return;
        long lost = v.Bag.Sum();
        v.Bag.Clear();
        v.Partners.Clear();
        v.Wished = false;
        Notice(context, v.Id, InteriorText.Lost, lost);
        context.Publish(new LootLost(player, lost));
    }
}
