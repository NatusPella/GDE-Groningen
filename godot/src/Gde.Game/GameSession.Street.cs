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
        Parking = new ParkingSystem(ParkingData, Vehicles, Economy.Wallet, id => Street.IsStreet(id))
        {
            InCarPark = (x, y, z) => Math.Abs(x - Gde.Forum.ForumPlan.CentreX) < 80 && Math.Abs(y - Gde.Forum.ForumPlan.CentreY) < 65
                && z - World.GroundHeight(Gde.Forum.ForumPlan.CentreX, Gde.Forum.ForumPlan.CentreY) is var under && under <= Gde.Forum.ForumGarage.Under
                && Gde.Forum.ForumGarage.Contains(x, y, under),
        };
        Simulation.Add(Parking);
        Street = new StreetSystem(Vehicles, World, TuningOf);
        Street.Use(bays);
        Street.Removed = key => Breakables.Broken.ContainsKey(key);
        // nothing parks on the route of a mission or on the ground of a running event (evenementenlive.js)
        Street.Reserved = (x, y) => StoryWorld.KeepClear(x, y) || EventGround(x, y) || TaxiKerb(x, y);
        Street.Indoors = InHall;
        Street.Taken = ParkingTaken;
        Street.Day = () => Clock.Day;
        Street.Clock = () => Clock.Day * 24 + (int)Clock.Hour;
        Traffic.StandingCars = Street.Standing;
        Parking.Blocked = (x, y) => InHall(x, y) || Walled(x, y);
        Simulation.Add(Street);
        AddBreakables();
        var meet = new Gde.Racing.CarMeetSystem(Vehicles, () => Clock.Day, () => Clock.Hour);
        Street.Dress = meet.Dress;
        Simulation.Add(meet);
    }

    // the kerb beside the flat where the taxi of the opening pulls in and leaves (opening.mjs): nobody parks there
    private static bool TaxiKerb(double x, double y)
    {
        const double FromX = -1320.6, FromY = -1093.1, ToX = -1290, ToY = -1110.1, Wide = 3.5;
        double dx = ToX - FromX, dy = ToY - FromY;
        var along = Math.Clamp(((x - FromX) * dx + (y - FromY) * dy) / (dx * dx + dy * dy), 0, 1);
        double ox = x - FromX - along * dx, oy = y - FromY - along * dy;
        return ox * ox + oy * oy < Wide * Wide;
    }

    // inside a wall or other solid thing, for the walk of the parking warden
    private bool Walled(double x, double y)
    {
        Span<Obstacle> found = stackalloc Obstacle[8];
        var n = World.Obstacles(x, y, 1, found);
        for (var i = 0; i < n; i++)
        {
            var o = found[i];
            double ex = o.Bx - o.Ax, ey = o.By - o.Ay, l2 = ex * ex + ey * ey;
            var t = l2 > 0 ? Math.Clamp(((x - o.Ax) * ex + (y - o.Ay) * ey) / l2, 0, 1) : 0;
            double dx = x - o.Ax - ex * t, dy = y - o.Ay - ey * t, reach = o.Radius + 0.3;
            if (dx * dx + dy * dy < reach * reach) return true;
        }
        return false;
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
