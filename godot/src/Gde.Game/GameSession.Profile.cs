using Gde.Challenge;
using Gde.Game.Menu;
using Gde.Police;

namespace Gde.Game;

/// <summary>How hard this save is, and what that changes in the systems.</summary>
public sealed partial class GameSession
{
    /// <summary>What Pittig pays on top of a mission.</summary>
    public const double BraveMissionShare = 0.2;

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
        Combat.Poisoned = player => ((Gde.Progress.IProgressSurroundings)this).Swimming(player) && Simulation.Find(player) is { } p
            && Services.Incidents.AlgaeAt(p.Position) != Gde.Services.AlgaeEffect.None;
        Story.RewardScale = player => Profile.Options(player).Income;
        Story.BraveShare = player => Profile.LevelFor(player) == Gde.Combat.Difficulty.Uitdagend ? BraveMissionShare : 0;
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
        SideJobs.Solid = (x, y) => World.Terrain is { } land
            && (land.InBuilding(x, y) || land.IsWater(x, y) || land.KindAt(x, y) == Gde.Terrain.GroundKind.Asphalt);
        Activities.Tuning = player => ((Gde.Activities.Difficulty)(int)Profile.LevelFor(player), Profile.Options(player));
        Story.DifficultyOf = player => Profile.LevelFor(player);
        Simulation.Add(Profile);
    }
}
