using Gde.Core;
using Gde.Parking;
using Gde.Vehicles;

namespace Gde.Game;

/// <summary>Parked vehicles, taking a car from the traffic, paint and tuning.</summary>
public sealed partial class GameSession
{
    public StreetSystem Street { get; private set; } = null!;

    public ParkingSystem Parking { get; private set; } = null!;

    private void AddStreet(ParkingBays bays)
    {
        var bayMap = ParkingMap.Load(Path.Combine(GameDirectory, "data", "parkeren_groningen.json.gz"));
        Parking = new ParkingSystem(bayMap, Vehicles, Economy.Wallet, id => Street.IsStreet(id));
        Simulation.Add(Parking);
        Street = new StreetSystem(Vehicles, World, TuningOf);
        Street.Use(bays);
        Street.Reserved = StoryWorld.KeepClear;
        Simulation.Add(Street);
        var meet = new Gde.Racing.CarMeetSystem(Vehicles, () => Clock.Day, () => Clock.Hour);
        Street.Dress = meet.Dress;
        Simulation.Add(meet);
    }

    private TuningParts TuningOf(PlayerId player, string vehicle)
    {
        if (Economy.Garage.Find(player, vehicle) is not { Upgrades: var owned }) return TuningParts.None;
        var parts = TuningParts.None;
        foreach (var upgrade in (HashSet<string>)owned)
            parts |= upgrade switch
            {
                "motor" or "versnelling" => TuningParts.Engine,
                "turbo" or "uitlaat" => TuningParts.Exhaust,
                "grip" or "banden" or "plakbanden" => TuningParts.Grip,
                "remmen" or "schijven" => TuningParts.Brakes,
                "sperdiff" => TuningParts.Diff,
                _ => TuningParts.None,
            };
        return parts;
    }
}
