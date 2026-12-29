using Gde.Core;

namespace Gde.Combat;

public sealed partial class CombatSystem
{
    /// <summary>What this player has at hand, bought or picked up, in the order of the catalogue; fists come first.</summary>
    public IEnumerable<(WeaponDef Weapon, int Rounds)> Carried(PlayerId player)
    {
        var f = Get(player);
        foreach (var w in catalog.Weapons)
            if (Owns(f, w)) yield return (w, w.Kind == WeaponKind.Melee ? 0 : Rounds(f, w));
    }
}
