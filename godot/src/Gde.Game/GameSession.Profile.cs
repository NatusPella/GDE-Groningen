using Gde.Challenge;
using Gde.Game.Menu;
using Gde.Police;

namespace Gde.Game;

/// <summary>How hard this save is, and what that changes in the systems.</summary>
public sealed partial class GameSession
{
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
        Vehicles.DriverDamage = player => Profile.Options(player).VehicleDamage;
        Vehicles.DriverAssist = player => Profile.Options(player).DriveAssist switch { Choice.On => true, Choice.Off => false, _ => null };
        Combat.DamageTaken = player => Profile.Options(player).DamageTaken;
        Story.RewardScale = player => Profile.Options(player).Income;
        Business.Daily.IncomeScale = player => Profile.Options(player).Income;
        Exploration.IncomeScale = player => Profile.Options(player).Income;
        Story.Options = Profile.Options;
        // land and buildings: the level sets what they cost and what leased land brings (bezitdifficulty.js)
        double Price(Gde.Core.PlayerId player) => Profile.LevelFor(player) switch
        {
            Gde.Combat.Difficulty.Ontspannen => 0.9, Gde.Combat.Difficulty.Uitdagend => 1.1, _ => 1,
        };
        Economy.Property.PriceScale = Price;
        Business.Premises.PriceScale = Price;
        Economy.Property.IncomeScale = player => Profile.Options(player).Income;
        SideJobs.TimeFactor = player => Profile.Options(player).Time;
        Activities.Tuning = player => ((Gde.Activities.Difficulty)(int)Profile.LevelFor(player), Profile.Options(player));
        Story.DifficultyOf = player => Profile.LevelFor(player);
        Simulation.Add(Profile);
    }
}
