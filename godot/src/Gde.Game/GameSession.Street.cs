using Gde.Core;
using Gde.Parking;
using Gde.Traffic;
using Gde.Vehicles;

namespace Gde.Game;

/// <summary>Parked vehicles, taking a car from the traffic, paint and tuning.</summary>
public sealed partial class GameSession
{
    public StreetSystem Street { get; private set; } = null!;

    public ParkingSystem Parking { get; private set; } = null!;

    private Lazy<ParkingMap>? _parkingData;

    /// <summary>Every parking place of the real data; read once, also off the game thread while the streets are built.</summary>
    private ParkingMap ParkingData
    {
        get
        {
            string Data(string name) => Path.Combine(GameDirectory, "data", name);
            LazyInitializer.EnsureInitialized(ref _parkingData, () => new Lazy<ParkingMap>(() =>
                ParkingMap.Load(Data("parkeren_groningen.json.gz"), Data("parkeren_osm.json.gz"), Data("parkeren_bgt.json.gz"))));
            return _parkingData.Value;
        }
    }

    // the hours of the roads shift the places that live by car; bays of the day and curve are the same for everyone
    private double? RoadBusy(BayClass kind)
    {
        if (ParkingOccupancy.FollowsTraffic(kind) is null || Traffic.Profiles is not { } profiles) return null;
        var road = kind switch
        {
            BayClass.Office => RoadKind.Regional,
            BayClass.ParkAndRide or BayClass.Station => RoadKind.Ring,
            _ => RoadKind.Street,
        };
        return profiles.Cars(road, Clock.Hour, Clock.Weekday, Clock.Day, 0);
    }

    private bool ParkingTaken(Bay bay)
    {
        var chance = ParkingOccupancy.Chance(bay.Kind, Clock.Hour, Clock.Weekday, Clock.Day, RoadBusy(bay.Kind));
        // a kerb place without data is one of the few that ever fill, as it was
        return ParkingOccupancy.Roll(bay.Key, Clock.Day) * (bay.Real ? 1 : ParkingOccupancy.KerbFull) < chance;
    }

    private bool EventGround(double x, double y)
    {
        if (Services is not { } services) return false;
        var events = services.Agenda.Catalog.Events;
        for (var i = 0; i < events.Count; i++)
        {
            var e = events[i];
            double dx = x - e.Where.X, dy = y - e.Where.Y, clear = e.Kind.Closure;
            if (services.Agenda.IsRunning(i) && dx * dx + dy * dy < clear * clear) return true;
        }
        return false;
    }

    private void AddStreet(ParkingBays bays)
    {
        Vehicles.PoliceNear = OfficerNear;
        Parking = new ParkingSystem(ParkingData, Vehicles, Economy.Wallet, id => Street.IsStreet(id));
        Simulation.Add(Parking);
        Street = new StreetSystem(Vehicles, World, TuningOf);
        Street.Use(bays);
        // nothing parks on the route of a mission or on the ground of a running event (evenementenlive.js)
        Street.Reserved = (x, y) => StoryWorld.KeepClear(x, y) || EventGround(x, y);
        Street.Indoors = InHall;
        Street.Taken = ParkingTaken;
        Street.Day = () => Clock.Day;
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
