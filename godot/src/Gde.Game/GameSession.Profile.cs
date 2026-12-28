using Gde.Challenge;
using Gde.Game.Menu;
using Gde.Police;

namespace Gde.Game;

/// <summary>How hard this save is, and what that changes in the systems.</summary>
public sealed partial class GameSession
{
    private const double TammoCare = 0.85, TessaYield = 1.05;
    public ProfileSystem Profile { get; } = new();

    private void AddProfile()
    {
        Profile.World = (level, options) =>
        {
            var police = level switch
            {
                Gde.Combat.Difficulty.Ontspannen => PoliceSettings.Relaxed,
                Gde.Combat.Difficulty.Uitdagend => PoliceSettings.Hard,
                _ => PoliceSettings.Normal,
            };
            Police.Settings = police with
            {
                Escape = options.PoliceEscape,
                Units = options.PoliceUnits,
                Roadblocks = options.PoliceRoadblocks switch { "minder" => RoadblockChoice.Fewer, "meer" => RoadblockChoice.More, _ => RoadblockChoice.Normal },
            };
            Traffic.DifficultyDensity = options.TrafficDensity;
        };
        Police.FineScale = player => Profile.Options(player).Fines;
        Economy.Wallet.FineScale = player => Profile.Options(player).Fines;
        // what a character is good at (karakterbonus.js): Tammo drives and tinkers, Tessa grew up on a farm
        Vehicles.DriverDamage = player => Profile.Options(player).VehicleDamage * (Story.IsTessa(player) ? 1 : TammoCare);
        Economy.Garage.RepairScale = player => Story.IsTessa(player) ? 1 : TammoCare;
        var yield = Economy.Farm.Yield;
        Economy.Farm.Yield = (player, field) => (yield?.Invoke(player, field) ?? 1) * (Story.IsTessa(player) ? TessaYield : 1);
        Vehicles.DriverAssist = player => Profile.Options(player).DriveAssist switch { Choice.On => true, Choice.Off => false, _ => null };
        Combat.DamageTaken = player => Profile.Options(player).DamageTaken;
        Story.RewardScale = player => Profile.Options(player).Income;
        Business.Daily.IncomeScale = player => Profile.Options(player).Income;
        Exploration.IncomeScale = player => Profile.Options(player).Income;
        Story.Options = Profile.Options;
        Activities.Tuning = player => ((Gde.Activities.Difficulty)(int)Profile.LevelFor(player), Profile.Options(player));
        Story.DifficultyOf = player => Profile.LevelFor(player);
        Simulation.Add(Profile);
    }
}
