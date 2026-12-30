using Gde.Core;

namespace Gde.Pedestrians;

public sealed partial class PedestrianSystem
{
    private const int PopulationInterval = 60;
    private const double CountRadius = 150, DespawnRadius = 165;
    private const double CentreX = 191.86, CentreY = 138.11, CentreRadius = 380;
    private const double BusyLength = 1200; // metres of way around a point that counts as a full street
    private const double CompanionChance = 0.18;

    private static readonly (double X, double Y, double R)[] NightSpots = [(391.97, 116.7, 90), (398.36, 200.15, 80), (161.05, 93.31, 90)];

    /// <summary>"Drukte op straat" of the computer that simulates; story and event walkers are never thinned.</summary>
    public double StreetDensity { get; set; } = 1;

    /// <summary>The neighbourhoods: who walks there and how full it gets; null is the same everywhere.</summary>
    public Gde.CityLife.Neighbourhoods? Neighbourhoods { get; set; }

    /// <summary>The counted rhythm of the day; null keeps the built in one only.</summary>
    public Gde.Traffic.TrafficProfiles? Profiles { get; set; }

    /// <summary>The sky at a spot, for what weather, place, rush and market do on top of the hour; null keeps the hour alone.</summary>
    public Func<double, double, Gde.Leisure.Outing>? Skies { get; set; }

    /// <summary>The fixed scenes and day events; off takes them away where this world runs.</summary>
    public bool LivingScenes { get; set; } = true;

    /// <summary>How many walkers a group of players at this spot should have around them.</summary>
    public int CrowdTarget(double x, double y, int groups)
    {
        var centre = Sq(x - CentreX) + Sq(y - CentreY) < CentreRadius * CentreRadius;
        var place = centre ? 1 : Math.Clamp(_net.LengthAround(x, y) / BusyLength, 0.1, 1);
        // by day the whole centre is fuller than a street full of ways elsewhere; the two market squares more so
        var day = BusyStreets.HourShare(BusyKind.Shops, _environment.Hour);
        if (centre) place = 1 + 0.5 * day;
        if (Sq(x - 190) + Sq(y - 60) < 110 * 110 || Sq(x - 21) + Sq(y - 246) < 70 * 70) place = 1.7 + 0.6 * day;
        var time = Rhythm.HourFactor(_environment.Hour, _environment.Day, centre, _environment.Wetness);
        var share = groups <= 1 ? 1 : Math.Min(1, _config.TotalShare / groups);
        place *= Neighbourhoods?.At(x, y)?.Crowd ?? 1;
        if (Profiles is not null)
            time *= Profiles.Walkers(_environment.Hour, Gde.Environment.Calendar.WeekdayOf(_environment.Day), _environment.Day, _environment.Wetness);
        if (Skies is not null)
            place *= Gde.Leisure.Busyness.People(Gde.Leisure.Busyness.PlaceAt(x, y, Neighbourhoods, _net.LengthAround(x, y)), Skies(x, y));
        var street = StreetCrowd(x, y);
        return (int)Math.Round((_config.BaseCrowd * _config.Density * StreetDensity * place * time * _environment.CrowdFactor + street + _environment.ExtraWalkers(new WorldPos(x, y))) * share);
    }

    private const double StreetReach = 90, StreetWidth = 14, SpawnAcross = 9;

    // the extra walkers of the busy streets near a spot
    private double StreetCrowd(double x, double y)
    {
        var sum = 0.0;
        foreach (var street in BusyStreets.All)
            sum += StreetWanted(street, x, y, out _);
        return sum;
    }

    private double StreetWanted(BusyStreets.Street street, double x, double y, out int points)
    {
        points = 0;
        var hour = BusyStreets.HourShare(street.Kind, _environment.Hour);
        if (hour <= 0) return 0;
        var metres = BusyStreets.Wanted(street, x, y, StreetReach, out points);
        // without ways there is nothing to walk on (a small test world, a tile not there yet)
        if (metres <= 0 || _net.LengthAround(x, y) <= 0) return 0;
        var wet = 1 - 0.6 * Math.Clamp(_environment.Wetness, 0, 1);
        return metres * hour * wet * _config.Density * StreetDensity * _environment.CrowdFactor;
    }

    private bool InBusyStreet(double x, double y)
    {
        foreach (var street in BusyStreets.All)
            if (BusyStreets.HourShare(street.Kind, _environment.Hour) > 0.3 && BusyStreets.Distance(street, x, y) <= StreetWidth)
                return true;
        return false;
    }

    // puts walkers in the busy streets themselves: spread over every way round a player they would be lost. Returns how
    // many all streets in reach want together, how many were there already and how many were added.
    private (int Wanted, (int Count, int Added) There) FillStreets(double x, double y, int groups, bool free, SimContext context)
    {
        var random = context.Random;
        var share = groups <= 1 ? 1 : Math.Min(1, _config.TotalShare / groups);
        int all = 0, present = 0, added = 0;
        foreach (var street in BusyStreets.All)
        {
            var wanted = (int)Math.Round(StreetWanted(street, x, y, out var points) * share);
            if (wanted <= 0 || points == 0) continue;
            var there = 0;
            for (var i = 0; i < _high; i++)
                if (_alive[i] && _role[i] != Role.Vignette && Sq(_x[i] - x) + Sq(_y[i] - y) <= Sq(StreetReach + StreetWidth)
                    && BusyStreets.Distance(street, _x[i], _y[i]) <= StreetWidth)
                    there++;
            all += wanted;
            present += Math.Min(there, wanted);
            var want = wanted - there;
            if (!free) want = Math.Min(want, 8);
            var before = Count;
            for (var attempt = 0; want > 0 && attempt < wanted * 12 && _freeCount > 0; attempt++)
            {
                var (px, py) = BusyStreets.Point(street, x, y, StreetReach, random.Below(points));
                if (random.NextDouble() < 0.02) SpawnGroup(px, py, 0, SpawnAcross, Role.Group, free, context);
                else want -= SpawnWalker(px, py, free, want, context, 0, SpawnAcross);
            }
            added += Count - before;
        }
        return (all, (present, added));
    }

    private void ManagePopulation(SimContext context)
    {
        var free = context.Tick < _freeSpawnUntil;
        _refill = false;
        if (_players == 0)
        {
            for (var i = 0; i < _high; i++) Remove(i);
            Array.Fill(_scene, -1);
            ResetLife();
            return;
        }
        for (var i = 0; i < _high; i++)
        {
            if (!_alive[i] || _role[i] == Role.Vignette) continue;
            NearestPlayer(_x[i], _y[i], out var d);
            if (d > DespawnRadius) Remove(i);
            else if (_role[i] is Role.Group or Role.Nightlife && context.Tick > _expires[i]) Disperse(i);
        }
        if (_config.Vignettes && LivingScenes)
        {
            ManageVignettes(context);
            ManageDayEvents(context);
        }
        else if (_config.Vignettes) ClearScenes();
        ManageCrowds();
        ClaimResidents(context);
        BuildFoci();
        for (var f = 0; f < _foci; f++) ManageFocus(f, free, context);
    }

    private void ManageFocus(int f, bool free, SimContext context)
    {
        double x = _fx[f], y = _fy[f];
        var target = CrowdTarget(x, y, _foci);
        int crowd = 0, grouped = 0, night = 0;
        for (var i = 0; i < _high; i++)
        {
            if (!_alive[i] || _role[i] == Role.Vignette || Focus(_x[i], _y[i]) != f || Sq(_x[i] - x) + Sq(_y[i] - y) > CountRadius * CountRadius) continue;
            if (_role[i] == Role.Nightlife) night++;
            else crowd++;
            if (_role[i] == Role.Group) grouped++;
        }

        // the busy streets have their own share of the crowd and are filled first; the rest of the target is for the
        // other ways, so walkers elsewhere never take the place of those in a shopping street
        var (wanted, there) = FillStreets(x, y, _foci, free, context);
        var held = Math.Min(there.Count + there.Added, wanted);
        crowd += there.Added - held;
        target = Math.Max(0, target - wanted);

        if (crowd > target + 3)
        {
            for (var i = _high - 1; i >= 0 && crowd > target; i--)
            {
                if (!_alive[i] || _role[i] != Role.Walker || _mood[i] != Mood.Walk || Focus(_x[i], _y[i]) != f) continue;
                NearestPlayer(_x[i], _y[i], out var d);
                if (d < 55 || InSight(_x[i], _y[i]) || InBusyStreet(_x[i], _y[i])) continue;
                Remove(i);
                crowd--;
            }
        }
        else
        {
            var want = target - crowd;
            if (!free) want = Math.Min(want, 12);
            for (var attempt = 0; want > 0 && attempt < want * 12 && _freeCount > 0; attempt++)
                want -= SpawnWalker(x, y, free, want, context);
        }

        var share = Rhythm.DayGroupShare(_environment.Hour, _environment.Day, _environment.Wetness);
        if (grouped + 2 <= Math.Round((target + wanted) * share)) SpawnGroup(x, y, 25, 110, Role.Group, free, context);

        var scale = Rhythm.NightlifeScale(_environment.Hour, _environment.Day);
        if (scale <= 0 || night >= Math.Round(18 * Math.Max(0.3, scale))) return;
        foreach (var spot in NightSpots)
        {
            if (Sq(x - spot.X) + Sq(y - spot.Y) > Sq(spot.R + 60)) continue;
            SpawnGroup(spot.X, spot.Y, 0, spot.R, Role.Nightlife, free, context);
            return;
        }
    }

    private int Focus(double x, double y)
    {
        var best = 0;
        var bestD = double.MaxValue;
        for (var f = 0; f < _foci; f++)
        {
            var d = Sq(x - _fx[f]) + Sq(y - _fy[f]);
            if (d < bestD) (best, bestD) = (f, d);
        }
        return best;
    }

    private bool Hidden(double x, double y, bool free) => free || !InSight(x, y);

    private bool Crowded(double x, double y)
    {
        var n = 0;
        for (var i = 0; i < _high; i++)
            if (_alive[i] && Sq(_x[i] - x) + Sq(_y[i] - y) < 36 && ++n >= 3)
                return true;
        return false;
    }

    /// <summary>Where no walker appears.</summary>
    public Gde.Places.ClearZones? Cleared { get; set; }

    private int SpawnWalker(double x, double y, bool free, int room, SimContext context, double near = -1, double far = 0)
    {
        var random = context.Random;
        if (near < 0) (near, far) = (free ? 6 : 30, free ? 100 : 125);
        if (!_net.TryRandomPoint(x, y, near, far, random, out var edge, out var along)) return 0;
        var (from, to) = (_net.From(edge), _net.To(edge));
        var f = along / _net.Length(edge);
        double px = _net.X(from) + (_net.X(to) - _net.X(from)) * f, py = _net.Y(from) + (_net.Y(to) - _net.Y(from)) * f;
        if (!Hidden(px, py, free) || Crowded(px, py) || Cleared?.Contains(px, py) == true) return 0;

        var i = Allocate();
        if (i < 0) return 0;
        Dress(i, PickAge(px, py, context), Role.Walker, px, py, context);
        (_edge[i], _along[i]) = (edge, along);
        PlaceOnEdge(i, out _x[i], out _y[i], out _heading[i]);
        if (room < 2 || random.NextDouble() >= CompanionChance) return 1;

        var c = Allocate();
        if (c < 0) return 1;
        Dress(c, PickAge(px, py, context), Role.Companion, px, py, context);
        (_leader[c], _leaderId[c]) = (i, _id[i]);
        _side[c] = random.Below(2) == 0 ? -0.85f : 0.85f;
        (_x[c], _y[c], _heading[c]) = (_x[i] - Math.Sin(_heading[i]) * _side[c], _y[i] + Math.Cos(_heading[i]) * _side[c], _heading[i]);
        return 2;
    }

    private void Dress(int i, AgeGroup age, Role role, double x, double y, SimContext context)
    {
        _age[i] = age;
        _role[i] = role;
        _look[i] = StreetDresses.Seed(context.Random.Below(1 << StreetDresses.Bits), DressAt(x, y, role));
        var pace = age switch { AgeGroup.Student => 1.05, AgeGroup.Elderly => 0.7, _ => 1.0 };
        _pace[i] = (float)(pace * (0.9 + 0.2 * context.Random.NextDouble()));
        _stopAt[i] = context.Tick + Ticks(5 + context.Random.NextDouble() * 120);
    }

    private StreetDress DressAt(double x, double y, Role role)
    {
        var h = Rhythm.Normalise(_environment.Hour);
        if (role == Role.Nightlife || h is >= 19 or < 5.5) return StreetDress.Evening;
        var mix = Neighbourhoods?.At(x, y);
        var centre = Sq(x - CentreX) + Sq(y - CentreY) < CentreRadius * CentreRadius;
        if (!centre && Neighbourhoods is not null && (mix is null || mix.Urbanity >= 4)) return StreetDress.Village;
        switch (mix?.Name)
        {
            case "Professorenbuurt" or "Ebbingekwartier": return StreetDress.Chic;
            case "Selwerd" or "Stationsgebied" or "Hoendiep": return StreetDress.Industry;
            case "Zuiderpark" or "Noorderplantsoenbuurt": return StreetDress.Sporty;
        }
        var weekday = Gde.Environment.Calendar.WeekdayOf(_environment.Day);
        return h is >= 7.5 and < 18 && weekday is >= 1 and <= 5 ? StreetDress.Office : StreetDress.Town;
    }

    private AgeGroup PickAge(double x, double y, SimContext context)
    {
        var h = Rhythm.Normalise(_environment.Hour);
        var roll = context.Random.NextDouble();
        // who lives there, or the national shares (leeftijdverdeling.js)
        var mix = Neighbourhoods?.At(x, y);
        var (s, a, e) = mix is null ? (0.2, 0.64, 0.16) : (mix.Student, mix.Adult, mix.Elderly);
        var centre = Sq(x - CentreX) + Sq(y - CentreY) < CentreRadius * CentreRadius;
        var night = false;
        // a plain loop: a lambda over the spot would allocate for every walker who is dressed
        if (h is >= 22 or < 5)
            foreach (var n in NightSpots)
                night |= Sq(x - n.X) + Sq(y - n.Y) < n.R * n.R;
        var place = night ? AgePlace.Nightlife : mix is { Student: > 0.45 } ? AgePlace.StudentQuarter : centre ? AgePlace.Centre : AgePlace.Standard;
        var (student, _, elderly) = AgeMix.Shares(s, a, e, h, Rhythm.EffectiveWeekday(h, _environment.Day), place);
        // a sunny day brings the students into town
        if (centre && h is >= 11 and < 21 && Skies?.Invoke(x, y).Sunny == true) student = Math.Min(1 - elderly, student + 0.18);
        return roll < elderly ? AgeGroup.Elderly : roll < elderly + student ? AgeGroup.Student : AgeGroup.Adult;
    }

    private void SpawnGroup(double x, double y, double near, double far, Role role, bool free, SimContext context)
    {
        var random = context.Random;
        for (var attempt = 0; attempt < 12; attempt++)
        {
            if (!_net.TryRandomPoint(x, y, near, far, random, out var edge, out var along)) continue;
            var (from, to) = (_net.From(edge), _net.To(edge));
            double ux = (_net.X(to) - _net.X(from)) / _net.Length(edge), uy = (_net.Y(to) - _net.Y(from)) / _net.Length(edge);
            double cx = _net.X(from) + ux * along - uy * _net.Side(edge), cy = _net.Y(from) + uy * along + ux * _net.Side(edge);
            if (!Hidden(cx, cy, free) || Crowded(cx, cy)) continue;
            var size = 2 + random.Below(3);
            var until = context.Tick + Ticks(60 + random.NextDouble() * 120);
            for (var k = 0; k < size; k++)
            {
                var i = Allocate();
                if (i < 0) return;
                var age = PickAge(cx, cy, context);
                if (role == Role.Nightlife && age == AgeGroup.Elderly) age = AgeGroup.Student;
                Dress(i, age, role, cx, cy, context);
                var angle = (double)k / size * Math.PI * 2;
                (_x[i], _y[i], _heading[i]) = (cx + Math.Cos(angle) * 0.8, cy + Math.Sin(angle) * 0.8, angle + Math.PI);
                (_anchorX[i], _anchorY[i], _edge[i], _along[i], _expires[i]) = (_x[i], _y[i], edge, along, until);
                _mood[i] = Mood.Stand;
                _pose[i] = k == 0 ? Pose.Talk : random.Below(3) == 0 ? Pose.Drink : Pose.Talk;
            }
            return;
        }
    }

    /// <summary>A group breaks up: everyone walks on.</summary>
    private void Disperse(int i)
    {
        _role[i] = Role.Walker;
        _mood[i] = Mood.Walk;
        _pose[i] = Pose.None;
        _pathLength[i] = 0;
    }
}
