using Gde.Core;

namespace Gde.Interiors;

/// <summary>A broken-open home as a guest needs it: who is up, and what was taken.</summary>
public readonly record struct OpenHome(long Building, int Flat, ResidentState State, int Taken,
    double Seeing = 0, double Sleep = 0, double CallLeft = 0, double Alert = 0, bool Noticed = false);

/// <summary>Where one player is indoors, and the lock they are picking.</summary>
public readonly record struct IndoorState(PlayerId Player, long Building, int Flat, bool Picking,
    double Position = 0, double From = 0, double To = 0, int Pin = 0, int Misses = 0, int Level = 0, bool Appeased = false);

/// <summary>A guest runs no interiors: the host's state is copied in, so doors, loot, residents and the lock bar show.</summary>
public sealed partial class InteriorSystem
{
    public void CopyState(IReadOnlyList<Player> players, List<OpenHome> homes, List<IndoorState> indoors)
    {
        homes.Clear();
        indoors.Clear();
        foreach (var h in _homes.Values)
            if (h.Open) homes.Add(new OpenHome(h.Building, h.Flat, h.Resident.State, h.Taken, h.Resident.Seeing, h.Resident.Sleep, h.Resident.CallLeft, h.Resident.Alert, h.Loud || h.Seen));
        for (var i = 0; i < players.Count; i++)
        {
            if (!players[i].Connected || !_visitors.TryGetValue(players[i].Id.Value, out var v)) continue;
            var picking = TryGetPick(players[i].Id, out var at, out var from, out var to, out var pin, out var misses);
            indoors.Add(new IndoorState(players[i].Id, v.Inside, v.Flat, picking, at, from, to, pin, misses, v.Level, Appeased(players[i].Id, v.Inside, v.Flat)));
        }
    }

    public void Mirror(IReadOnlyList<OpenHome> homes, IReadOnlyList<IndoorState> indoors)
    {
        foreach (var home in _homes.Values) home.Open = false;
        foreach (var seen in homes)
        {
            if (_surroundings.Plan(seen.Building) is not { } plan || (seen.Flat != 0 && FlatPlans.Of(plan, seen.Flat) is null)) continue;
            var home = HomeOf(plan, seen.Flat);
            home.Open = true;
            home.Resident.State = seen.State;
            (home.Resident.Seeing, home.Resident.Sleep, home.Resident.CallLeft, home.Resident.Alert) = (seen.Seeing, seen.Sleep, seen.CallLeft, seen.Alert);
            home.Taken = seen.Taken;
            home.Noticed = seen.Noticed;
            home.Appeased.Clear();
        }
        foreach (var v in _visitors.Values) (v.Inside, v.Flat, v.Level, v.Mirrored) = (0, 0, 0, null);
        foreach (var seen in indoors)
        {
            if (!_visitors.TryGetValue(seen.Player.Value, out var v)) _visitors[seen.Player.Value] = v = new Visitor { Id = seen.Player.Value };
            (v.Inside, v.Flat, v.Level, v.Mirrored) = (seen.Building, seen.Flat, seen.Level, seen.Picking ? seen : null);
            if (seen.Appeased && _homes.TryGetValue((seen.Building, seen.Flat), out var talked)) talked.Appeased.Add(v.Id);
        }
    }
}
