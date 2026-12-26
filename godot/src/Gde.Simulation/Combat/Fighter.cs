using Gde.Core;

namespace Gde.Combat;

/// <summary>Read-only picture of one player's fight state, for HUD and networking.</summary>
public readonly record struct FighterView(double Health, double Armor, string Weapon, int Rounds, bool Downed, bool Passive,
    bool Protected, bool Blocking, HungerLevel Hunger, double WalkFactor, bool ShowGore);

/// <summary>Everything combat knows about one player.</summary>
internal sealed class Fighter(PlayerId id, int weapons, double health)
{
    public readonly PlayerId Id = id;
    public double Health = health, Armor;
    public int Weapon; // index in the catalogue, 0 = fists
    public double Downed; // seconds left on the ground, 0 = up
    public int Stars;
    public int Vehicle = -1; // -1 = on foot
    public long VehicleId;

    // settings
    public Difficulty Difficulty = Difficulty.Standaard;
    public double DamageScale = 1;
    public bool ShowGore = true;

    // PvP: everybody starts passive; session state, not saved
    public bool Passive = true;
    public double PassiveFreeAt, ProtectedUntil;
    public readonly Dictionary<PlayerId, double> AttemptNoticed = [];

    // hunger in game hours
    public double Hungry, Bonus;
    public bool Exhausted;

    // attack
    public bool Held, Wants, Crouching;
    public double Aim, Speed, AimDistance, CooldownUntil;
    public double SwingAt = -1, SwingAim;
    public int SwingWeapon;
    public readonly int[] ComboCount = new int[weapons];
    public readonly double[] ComboAt = new double[weapons];
    public readonly int[] PairShots = new int[weapons];

    // block
    public bool BlockPressed, Blocking;
    public double BlockSince, BlockRecoverUntil;

    /// <summary>Weapons picked up from the street that were never bought, with their rounds.</summary>
    public readonly Dictionary<string, int> Found = new(StringComparer.Ordinal);

    public bool InVehicle => Vehicle >= 0;

    /// <summary>Forgets everything that belongs to the running session.</summary>
    public void Calm()
    {
        Held = Wants = BlockPressed = Blocking = Exhausted = false;
        SwingAt = -1;
        Passive = true;
        PassiveFreeAt = ProtectedUntil = 0;
        Vehicle = -1;
        AttemptNoticed.Clear();
    }
}
