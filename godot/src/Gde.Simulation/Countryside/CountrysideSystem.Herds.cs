using Gde.Core;

namespace Gde.Countryside;

/// <summary>Livestock: herds on the meadows and small yards at the edge of a village (countryside.js genParcel and simAnimal).</summary>
public sealed partial class CountrysideSystem
{
    private const double HerdIn = 200, HerdOut = 270, MinHerdArea = 2000;
    /// <summary>Smaller parcels have no machine at work.</summary>
    public const double MinWorkedArea = MinHerdArea;
    private const int MaxHerdAnimals = 120;

    private sealed class Herd
    {
        public Parcel Parcel = null!;
        public AnimalKind Kind;
        public int Count;
        public double X, Y, Spread, Young;
        public ulong Seed;
        public bool Yard, Active;
        public readonly List<Animal> Members = [];
        /// <summary>Animals a wolf took; they stay away while the tile is loaded.</summary>
        public HashSet<int>? Taken;
    }

    private void PlanHerds(LoadedTile loaded)
    {
        foreach (var parcel in loaded.Tile.Parcels)
        {
            if (parcel.Area < MinHerdArea) continue;
            var seed = Parcel.Hash((ulong)parcel.Id, 4);
            var region = _data.RegionAt(parcel.CentreX, parcel.CentreY);
            if (parcel.Use == ParcelUse.Meadow) PlanPasture(loaded, parcel, region, seed);
            PlanYard(loaded, parcel, region, Parcel.Hash((ulong)parcel.Id, 5));
        }
    }

    private static double Unit(ulong seed, ulong salt) => (Parcel.Hash(seed, salt) >> 11) * (1.0 / (1UL << 53));

    private void PlanPasture(LoadedTile loaded, Parcel parcel, string region, ulong seed)
    {
        var random = new DeterministicRandom(seed);
        if (!SpotIn(loaded.Tile, parcel, random, out var x, out var y)) return;
        var k = Unit(seed, 1);
        var hectares = parcel.Area / 10000;
        Herd? herd = null;
        if (k < 0.3 && _data.Mix(region, "koe") > 0) herd = new Herd { Kind = AnimalKind.Cow, Count = 6 + random.Below(10), Spread = 14, Young = 0.15 };
        else if (k < 0.42 && _data.Mix(region, "koe") > 0) herd = new Herd { Kind = AnimalKind.RedCow, Count = 4 + random.Below(8), Spread = 12, Young = 0.2 };
        else if (k < 0.64 && _data.Mix(region, "schaap") > 0) herd = new Herd { Kind = AnimalKind.Sheep, Count = 10 + random.Below(16), Spread = 10, Young = Unit(seed, 2) < 0.6 ? 0.35 : 0 };
        else if (k < 0.73 && _data.Mix(region, "paard") > 0) herd = new Herd { Kind = AnimalKind.Horse, Count = 2 + random.Below(4), Spread = 15, Young = 0.25 };
        if (herd is not null)
        {
            // never more than the land carries
            herd.Count = Math.Min(herd.Count, Math.Max(2, (int)(hectares * (herd.Kind == AnimalKind.Sheep ? 10 : 4))));
            (herd.Parcel, herd.X, herd.Y, herd.Seed) = (parcel, x, y, seed);
            loaded.Herds.Add(herd);
        }
        if (Unit(seed, 3) < 0.14 * Math.Min(1.5, _data.Mix(region, "gans")) && SpotIn(loaded.Tile, parcel, random, out var gx, out var gy))
            loaded.Herds.Add(new Herd { Parcel = parcel, Kind = AnimalKind.Goose, Count = 6 + random.Below(12), X = gx, Y = gy, Spread = 6, Seed = Parcel.Hash(seed, 7) });
    }

    // the smallholding: a donkey, alpacas or pigs next to a few houses, not in the village and not out in the open polder
    private void PlanYard(LoadedTile loaded, Parcel parcel, string region, ulong seed)
    {
        if (Unit(seed, 1) >= 0.12) return;
        var random = new DeterministicRandom(seed);
        foreach (var house in loaded.Tile.Buildings)
        {
            if (!parcel.Contains(house.X + 14, house.Y)) continue;
            var near = 0;
            foreach (var other in loaded.Tile.Buildings)
                if (Math.Abs(other.X - house.X) < 90 && Math.Abs(other.Y - house.Y) < 90) near++;
            if (near > 14) continue;
            var kind = random.Below(3) switch { 0 => AnimalKind.Donkey, 1 => AnimalKind.Alpaca, _ => AnimalKind.Pig };
            var species = kind == AnimalKind.Donkey ? "ezel" : kind == AnimalKind.Alpaca ? "alpaca" : "varken";
            if (_data.Mix(region, species) <= 0) return;
            loaded.Herds.Add(new Herd { Parcel = parcel, Kind = kind, Count = kind == AnimalKind.Donkey ? 1 + random.Below(2) : 2 + random.Below(2), X = house.X + 14, Y = house.Y, Spread = 4, Seed = seed, Yard = true });
            return;
        }
    }

    private bool SpotIn(CountryTile tile, Parcel parcel, DeterministicRandom random, out double x, out double y)
    {
        for (var k = 0; k < 12; k++)
        {
            x = parcel.MinX + random.NextDouble() * (parcel.MaxX - parcel.MinX);
            y = parcel.MinY + random.NextDouble() * (parcel.MaxY - parcel.MinY);
            if (parcel.Contains(x, y) && !InWater(tile, x, y)) return true;
        }
        (x, y) = (parcel.CentreX, parcel.CentreY);
        return parcel.Contains(x, y) && !InWater(tile, x, y);
    }

    private static bool InWater(CountryTile tile, double x, double y)
    {
        foreach (var ring in tile.Water)
            if (Parcel.InRing(ring, x, y)) return true;
        return false;
    }

    private void StreamHerds()
    {
        var herded = 0;
        foreach (var a in _animals)
            if (a.Herd is not null) herded++;
        foreach (var tile in _tiles)
        foreach (var herd in tile.Herds)
        {
            Nearest(herd.X, herd.Y, out var d);
            if (herd.Active)
            {
                if (d > HerdOut)
                {
                    herded -= herd.Members.Count;
                    Dismiss(herd);
                }
            }
            else if (d < HerdIn && herded + herd.Count <= MaxHerdAnimals)
            {
                Materialise(tile, herd);
                herded += herd.Members.Count;
            }
        }
    }

    private void Materialise(LoadedTile tile, Herd herd)
    {
        herd.Active = true;
        var random = new DeterministicRandom(Parcel.Hash(herd.Seed, 9));
        for (var i = 0; i < herd.Count; i++)
        {
            double x = herd.X + (random.NextDouble() - 0.5) * herd.Spread * 2, y = herd.Y + (random.NextDouble() - 0.5) * herd.Spread * 2;
            var young = random.NextDouble() < herd.Young;
            if (!herd.Parcel.Contains(x, y) || InWater(tile.Tile, x, y)) (x, y) = (herd.X, herd.Y);
            if (herd.Taken?.Contains(i) == true) continue;
            var a = Take(herd.Kind, x, y, random);
            (a.Herd, a.Index, a.HomeX, a.HomeY, a.HomeRadius) = (herd, i, herd.X, herd.Y, herd.Spread);
            if (young) a.Size = herd.Kind == AnimalKind.Sheep ? 0.6f : 0.64f;
            herd.Members.Add(a);
        }
    }

    private void Dismiss(Herd herd)
    {
        herd.Active = false;
        for (var i = _animals.Count - 1; i >= 0; i--)
            if (_animals[i].Herd == herd) Release(i);
        herd.Members.Clear();
    }

    /// <summary>Share of the herd that lies down: in the noon heat and at night (parcelfield.js restFraction).</summary>
    public static double RestFraction(double hour)
    {
        static double Step(double a, double b, double x)
        {
            var t = Math.Clamp((x - a) / (b - a), 0, 1);
            return t * t * (3 - 2 * t);
        }
        var h = (hour % 24 + 24) % 24;
        var noon = Step(10, 11.5, h) * (1 - Step(15, 16.5, h));
        var night = 1 - Step(4, 6, h) + Step(21, 23, h);
        return Math.Clamp(Math.Max(0.12, Math.Max(noon * 0.7, night * 0.85)), 0, 1);
    }

    private void Graze(Animal a, SimContext context)
    {
        var spec = _data.Animals[(int)a.Kind];
        var herd = a.Herd!;
        Threaten(a, spec, context);
        if (a.FleeFor > 0)
        {
            a.FleeFor -= context.Delta;
            a.State = AnimalState.Flee;
            a.Speed += (spec.Run - a.Speed) * Math.Min(1, context.Delta * 3);
            Steer(a, a.TargetX, a.TargetY, 5, context.Delta);
        }
        else if (a.RestAt < RestFraction(_hour) * 0.9 && a.Kind is AnimalKind.Cow or AnimalKind.RedCow or AnimalKind.Sheep or AnimalKind.Horse)
        {
            (a.State, a.Speed) = (AnimalState.Rest, 0);
            return;
        }
        else if (Distance(a.X, a.Y, a.TargetX, a.TargetY) < 0.8)
        {
            (a.State, a.Speed) = (AnimalState.Graze, 0);
            a.Timer -= context.Delta;
            if (a.Timer > 0) return;
            a.Timer = 4 + context.Random.NextDouble() * 10;
            var angle = context.Random.NextDouble() * Math.Tau;
            var radius = context.Random.NextDouble() * a.HomeRadius;
            double tx = a.HomeX + Math.Cos(angle) * radius, ty = a.HomeY + Math.Sin(angle) * radius;
            if (herd.Parcel.Contains(tx, ty) && !Wet(tx, ty)) (a.TargetX, a.TargetY) = (tx, ty);
            return;
        }
        else
        {
            a.State = AnimalState.Walk;
            a.Speed += (spec.Walk - a.Speed) * Math.Min(1, context.Delta * 2);
            Steer(a, a.TargetX, a.TargetY, 2.5, context.Delta);
        }
        double nx = a.X + Math.Cos(a.Heading) * a.Speed * context.Delta, ny = a.Y + Math.Sin(a.Heading) * a.Speed * context.Delta;
        // the pasture ends at the ditch and the road: a step may not leave the parcel
        if (herd.Yard ? Distance(nx, ny, herd.X, herd.Y) < herd.Spread + 8 && !Wet(nx, ny) : herd.Parcel.Contains(nx, ny) && !Wet(nx, ny))
            (a.X, a.Y) = (nx, ny);
        else
        {
            (a.TargetX, a.TargetY) = (a.HomeX, a.HomeY);
            a.Heading = Math.Atan2(a.HomeY - a.Y, a.HomeX - a.X);
            a.Speed = 0;
        }
    }

    /// <summary>A car or a running player close by starts a flight; a car also shoves the animal aside.</summary>
    private void Threaten(Animal a, AnimalSpec spec, SimContext context)
    {
        for (var i = 0; i < _players.Count; i++)
        {
            var p = _players[i];
            if (p.InVehicle) continue;
            var reach = spec.Scare * (p.Speed > 4 ? 1.35 : p.Speed > 0.5 ? 1 : 0.3);
            // tame yard animals only watch
            if (a.Herd?.Yard == true) reach = p.Speed > 4 ? 2.5 : 0;
            var d = Distance(a.X, a.Y, p.X, p.Y);
            if (d < reach && a.FleeFor <= 0.5) Flee(a, p.X, p.Y, 2.5 + context.Random.NextDouble() * 2);
        }
        for (var i = 0; i < _vehicleCount; i++)
        {
            var v = _vehicles[i];
            var speed = Math.Abs(v.Speed);
            var reach = speed > 1.5 ? 14 + speed * 0.8 : 5;
            var d = Distance(a.X, a.Y, v.X, v.Y);
            if (d >= reach) continue;
            if (a.FleeFor <= 0.5) Flee(a, v.X, v.Y, 2.5 + context.Random.NextDouble() * 2);
            if (d < 2.6 && d > 0.01) (a.X, a.Y) = (v.X + (a.X - v.X) / d * 2.6, v.Y + (a.Y - v.Y) / d * 2.6);
        }
    }

    private static void Flee(Animal a, double fromX, double fromY, double seconds)
    {
        var angle = Math.Atan2(a.Y - fromY, a.X - fromX);
        a.FleeFor = seconds;
        (a.TargetX, a.TargetY) = (a.X + Math.Cos(angle) * 40, a.Y + Math.Sin(angle) * 40);
    }

    private static void Steer(Animal a, double x, double y, double turn, double delta)
    {
        var turned = Math.IEEERemainder(Math.Atan2(y - a.Y, x - a.X) - a.Heading, Math.Tau);
        a.Heading = Math.IEEERemainder(a.Heading + turned * Math.Min(1, turn * delta), Math.Tau);
    }
}
