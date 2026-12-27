using Gde.Game.Menu;

namespace Gde.Game;

/// <summary>How hard this save is, and what that changes in the systems.</summary>
public sealed partial class GameSession
{
    public ProfileSystem Profile { get; } = new();

    private void AddProfile()
    {
        Profile.World = factors => (Police.Settings, Traffic.DifficultyDensity) = (factors.Police, factors.Traffic);
        Vehicles.DriverDamage = player => Profile.Factors(player).VehicleDamage;
        Story.RewardScale = player => Profile.Factors(player).Income;
        Story.DifficultyOf = player => Profile.Chosen(player) ?? Gde.Combat.Difficulty.Standaard;
        Simulation.Add(Profile);
    }
}
