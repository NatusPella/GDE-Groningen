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
        Vehicles.PoliceNear = OfficerNear;
        Parking = new ParkingSystem(bayMap, Vehicles, Economy.Wallet, id => Street.IsStreet(id))
        {
            InCarPark = (x, y, z) => Math.Abs(x - Gde.Forum.ForumPlan.CentreX) < 80 && Math.Abs(y - Gde.Forum.ForumPlan.CentreY) < 65
                && z - World.GroundHeight(Gde.Forum.ForumPlan.CentreX, Gde.Forum.ForumPlan.CentreY) is var under && under <= Gde.Forum.ForumGarage.Under
                && Gde.Forum.ForumGarage.Contains(x, y, under),
        };
        Simulation.Add(Parking);
        Street = new StreetSystem(Vehicles, World, TuningOf);
        Street.Use(bays);
        Street.Reserved = StoryWorld.KeepClear;
        Street.Indoors = InHall;
        Simulation.Add(Street);
        AddBreakables();
        var meet = new Gde.Racing.CarMeetSystem(Vehicles, () => Clock.Day, () => Clock.Hour);
        Street.Dress = meet.Dress;
        Simulation.Add(meet);
    }

    private bool OfficerNear(double x, double y)
    {
        for (var i = 0; i < Police.UnitSlots; i++)
            if (Police.TryGetUnit(i, out var unit) && !unit.Down
                && (unit.Position.X - x) * (unit.Position.X - x) + (unit.Position.Y - y) * (unit.Position.Y - y) < 22 * 22) return true;
        return false;
    }

    /// <summary>Under the roof of the Forum, a church or another hand made hall: no place for a car.</summary>
    public bool InHall(double x, double y) => Gde.Forum.ForumPlan.Under(x, y) || InteriorSurroundings?.Buildings.Halls.Indoors(x, y) == true;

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
