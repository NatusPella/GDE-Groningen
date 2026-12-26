using Gde.Core;

namespace Gde.Combat;

public sealed partial class CombatSystem
{
    private const int MaxDrops = 6;

    private struct WeaponDrop
    {
        public int Id, Weapon;
        public WorldPos Where;
        public double Until;
        public bool Police;
    }

    private readonly WeaponDrop[] _drops = new WeaponDrop[MaxDrops];
    private int _dropCount, _dropIds;

    public int DropCount => _dropCount;

    private void Drop(string weapon, WorldPos where, bool police, SimContext context)
    {
        if (catalog.Find(weapon) is not { } w || !_rules.Drops.Rounds.ContainsKey(weapon)) return;
        if (_dropCount == MaxDrops) RemoveDrop(0); // the oldest goes
        _drops[_dropCount++] = new WeaponDrop { Id = ++_dropIds, Weapon = w.Index, Where = where, Until = _now + _rules.Drops.LifeSeconds, Police = police };
        context.Publish(new WeaponDropped(_dropIds, weapon, where, police));
    }

    private void RemoveDrop(int index)
    {
        Array.Copy(_drops, index + 1, _drops, index, _dropCount - index - 1);
        _dropCount--;
    }

    private void TickDrops(SimContext context)
    {
        for (var i = _dropCount - 1; i >= 0; i--)
            if (_now >= _drops[i].Until) RemoveDrop(i);
    }

    private void Pickup(Fighter f, SimContext context)
    {
        if (f.Downed > 0 || f.InVehicle || context.Find(f.Id) is not { } player) return;
        var best = -1;
        var reach = _rules.Drops.Reach;
        for (var i = 0; i < _dropCount; i++)
        {
            var d = _drops[i].Where.DistanceTo(player.Position);
            if (d <= reach) (best, reach) = (i, d);
        }
        if (best < 0) return;
        var drop = _drops[best];
        var w = catalog.Weapons[drop.Weapon];
        if (w.Kind == WeaponKind.Melee)
        {
            if (Owns(f, w)) { context.Publish(new CombatNotice(f.Id, CombatText.PickupHave)); return; }
            f.Found[w.Id] = 0;
        }
        else
        {
            var have = Owns(f, w) ? Rounds(f, w) : 0;
            if (have >= w.Cap) { context.Publish(new CombatNotice(f.Id, CombatText.PickupFull)); return; }
            var total = Math.Min(w.Cap, have + _rules.Drops.Rounds[w.Id]);
            if (Owns(f, w)) SetRounds(f, w, total);
            else f.Found[w.Id] = total;
        }
        RemoveDrop(best);
        if (f.Weapon == 0) Equip(f, w.Index, context);
        context.Publish(new WeaponPickedUp(f.Id, drop.Id, w.Id));
        context.Publish(new CombatNotice(f.Id, CombatText.PickupDone));
        // taking an officer's pistol is an offence
        if (drop.Police) context.Publish(new CrimeCommitted(f.Id, CrimeKind.Theft, player.Position));
    }
}
