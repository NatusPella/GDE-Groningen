namespace Gde.Leisure;

public enum Doing : byte { Stand, Sit, Lie, Talk, Eat, Drink, Cheer, Walk, Swim, Crouch, Read, Phone, Vend }
public enum Wear : byte { Street, Swim, Sport }
public enum Mount : byte { Bicycle, RoadBike, Motorcycle, Horse }
public enum PropKind : byte { Towel, Blanket, Basket, Parasol, Ball, IceCart, Rod }

/// <summary>Somebody on foot. All are adults; Seed picks the look, Colour-like variety and nothing else.</summary>
public readonly record struct Outdoor(long Id, double X, double Y, double Heading, double Speed, Doing Doing, Wear Wear, int Seed, bool Seated = false);

public readonly record struct Mounted(long Id, Mount Mount, double X, double Y, double Heading, double Speed, int Seed);

public readonly record struct Dog(long Id, double X, double Y, double Heading, double Speed, int Seed);

/// <summary>A thing lying or standing about; Lift is metres above the ground.</summary>
public readonly record struct Prop(PropKind Kind, double X, double Y, double Lift, double Heading, int Colour);

/// <summary>The outdoor life round one spot at one moment. Reused; a sample does not allocate once it is warm.</summary>
public sealed class OutdoorFrame
{
    public readonly List<Outdoor> People = new(OutdoorLife.MaxPeople);
    public readonly List<Mounted> Riders = new(OutdoorLife.MaxRiders);
    public readonly List<Dog> Dogs = new(OutdoorLife.MaxDogs);
    public readonly List<Prop> Props = new(128);

    public void Clear()
    {
        People.Clear();
        Riders.Clear();
        Dogs.Clear();
        Props.Clear();
    }
}

/// <summary>
/// Picnics, sunbathing, swimming, ball games, ice cream, runners, dog walks, horses, cycling and motorcycle tours.
/// Who is where follows from the day, the clock and the weather alone, so every player sees the same, a late joiner
/// too, and nothing goes over the network: each screen asks for what is round its own camera. The budget is per screen,
/// so players far apart each get a full picture and the host pays nothing for them.
/// </summary>
public sealed class OutdoorLife(OutdoorData data)
{
    public const int MaxPeople = 90, MaxRiders = 32, MaxDogs = 8, MaxHorses = 6;
    public const double SpotReach = 230, RouteReach = 260;
    private const double DaySeconds = 24 * 60;

    private readonly double[] _keys = new double[data.Spots.Length];
    private readonly int[] _near = new int[data.Spots.Length];

    // the first entry of each place: where its one ice cream cart stands
    private readonly bool[] _first = [.. data.Spots.Select((s, i) => i == 0 || data.Spots[i - 1].Place != s.Place)];

    public OutdoorData Data => data;

    /// <summary>The clock as one running number of real seconds, the same on every screen.</summary>
    public static double Seconds(int day, double daySeconds) => (day - 1) * DaySeconds + daySeconds;

    public void Sample(Func<double, double, Outing> sky, double seconds, double focusX, double focusY, OutdoorFrame into)
    {
        into.Clear();
        var n = 0;
        for (var i = 0; i < data.Spots.Length; i++)
        {
            var s = data.Spots[i];
            var d = (s.X - focusX) * (s.X - focusX) + (s.Y - focusY) * (s.Y - focusY);
            if (d > SpotReach * SpotReach) continue;
            (_keys[n], _near[n++]) = (d, i);
        }
        // the nearest first, when there is more than the budget
        _keys.AsSpan(0, n).Sort(_near.AsSpan(0, n));
        for (var k = 0; k < n; k++)
        {
            var spot = data.Spots[_near[k]];
            var o = sky(spot.X, spot.Y);
            if (spot.Type == SpotType.Beach) Beach(_near[k], _first[_near[k]], spot, o, seconds, into);
            else Park(_near[k], _first[_near[k]], spot, o, seconds, into);
        }
        for (var r = 0; r < data.Routes.Length; r++)
        {
            var route = data.Routes[r];
            if (focusX < route.MinX - RouteReach || focusX > route.MaxX + RouteReach || focusY < route.MinY - RouteReach || focusY > route.MaxY + RouteReach) continue;
            Route(r, route, sky(focusX, focusY), seconds, focusX, focusY, into);
        }
    }

    private readonly OutdoorFrame _horses = new();

    /// <summary>Adds where the horses round a spot are, so the traffic can wait for them; the same as <see cref="Sample"/> shows.</summary>
    public void Horses(Func<double, double, Outing> sky, double seconds, double focusX, double focusY, List<(double X, double Y)> into)
    {
        _horses.Clear();
        for (var r = 0; r < data.Routes.Length; r++)
        {
            var route = data.Routes[r];
            if (route.Kind != "horse" || focusX < route.MinX - RouteReach || focusX > route.MaxX + RouteReach
                || focusY < route.MinY - RouteReach || focusY > route.MaxY + RouteReach) continue;
            Route(r, route, sky(focusX, focusY), seconds, focusX, focusY, _horses);
        }
        foreach (var rider in _horses.Riders) into.Add((rider.X, rider.Y));
    }

    // ------------------------------------------------------------- how inviting it is

    /// <summary>Share of the park places taken, 0..1.</summary>
    public static double ParkShare(in Outing o)
    {
        if (o.Hour is < 8.5 or >= 22) return 0;
        var sky = o.Sunny ? 0.7 : o.Overcast < 0.6 && o.TempC >= 17 ? 0.4 : 0.15;
        if (o.Heat) sky = 0.85;
        if (o.Weekday is 0 or 6) sky *= 1.3;
        if (o.Hour is >= 20) sky *= 0.6;
        return Math.Clamp(sky * (1 - Math.Clamp(o.Rain * 8, 0, 1)), 0, 1);
    }

    /// <summary>Share of the beach places taken, 0..1: a heatwave fills the beach.</summary>
    public static double BeachShare(in Outing o)
    {
        if (o.Hour is < 9.5 or >= 21 || o.Rain > 0.08) return 0;
        var warm = o.TempC < 19 ? 0.04 : o.TempC < 23 ? 0.2 : o.TempC < 27 ? 0.55 : 0.95;
        if (o.Overcast > 0.55) warm *= 0.4;
        if (o.Weekday is 0 or 6) warm *= 1.25;
        if (o.Hour is >= 19) warm *= 0.5;
        return Math.Clamp(warm, 0, 1);
    }

    private static bool SwimWeather(in Outing o) => o.TempC >= 22 && o.Rain < 0.08 && !o.Thunder && o.Hour is >= 10 and < 21;

    // whether the group of this place has come and not yet gone
    private static bool Here(int day, int key, in Outing o, double share, double from, double spread, double stay)
    {
        var arrive = from + Roll(day, key, 2) * spread;
        return o.Hour >= arrive && o.Hour < arrive + stay * (0.6 + Roll(day, key, 3)) && Roll(day, key, 1) < share;
    }

    // ------------------------------------------------------------- beach

    private static void Beach(int index, bool first, OutdoorSpot spot, in Outing o, double seconds, OutdoorFrame into)
    {
        double ux = Math.Cos(spot.Heading), uy = Math.Sin(spot.Heading);
        var share = BeachShare(o);
        var swimwear = o.TempC >= 22 ? Wear.Swim : Wear.Street;
        // three groups side by side, between the grass and the water line
        for (var lane = 0; lane < 3; lane++)
        {
            var key = index * 16 + lane;
            if (!Here(o.Day, key, o, share, 9.5, 6, 5)) continue;
            var t = (lane - 1) * 14 + (Roll(o.Day, key, 4) - 0.5) * 4;
            var back = 3 + Roll(o.Day, key, 5) * 3;
            double x = spot.X - ux * back - uy * t, y = spot.Y - uy * back + ux * t;
            var kind = Roll(o.Day, key, 6);
            var id = 100_000L + key * 8;
            var colour = (int)(Roll(o.Day, key, 7) * 1000);
            if (kind < 0.55 && o.TempC >= 19)
            {
                // towels, some of them under a parasol
                var count = 1 + (int)(Roll(o.Day, key, 8) * 2.6);
                if (kind < 0.25) into.Props.Add(new Prop(PropKind.Parasol, x - ux * 1.1, y - uy * 1.1, 0, spot.Heading, colour));
                for (var p = 0; p < count && into.People.Count < MaxPeople; p++)
                {
                    var side = (p - (count - 1) * 0.5) * 1.25;
                    double px = x - uy * side, py = y + ux * side;
                    into.Props.Add(new Prop(PropKind.Towel, px, py, 0.02, spot.Heading, colour + p));
                    var lies = Roll(o.Day, key, 9 + p) < 0.7;
                    into.People.Add(new Outdoor(id + p, px, py, spot.Heading + (lies ? Math.PI : 0), 0, lies ? Doing.Lie : p % 2 == 0 ? Doing.Sit : Doing.Read, swimwear, Seed(id + p)));
                }
            }
            else if (kind < 0.75) Picnic(id, x, y, spot.Heading, o.Day, key, colour, swimwear, into);
            else Ball(id, x, y, spot.Heading, seconds, o.Day, key, swimwear, into);
        }
        if (SwimWeather(o))
            for (var s = 0; s < 4 && into.People.Count < MaxPeople; s++)
            {
                var key = index * 16 + 8 + s;
                if (!Here(o.Day, key, o, share * 0.85, 10, 6, 4)) continue;
                var out_ = 4 + Roll(o.Day, key, 4) * 9;
                var t = (Roll(o.Day, key, 5) - 0.5) * 36;
                var turn = seconds * (0.12 + Roll(o.Day, key, 6) * 0.1) + Roll(o.Day, key, 7) * Math.Tau;
                const double around = 2.5;
                into.People.Add(new Outdoor(100_000L + key * 8, spot.X + ux * out_ - uy * t + Math.Cos(turn) * around, spot.Y + uy * out_ + ux * t + Math.Sin(turn) * around,
                    turn + Math.PI / 2, 0.6, Doing.Swim, Wear.Swim, Seed(100_000L + key * 8)));
            }
        // one cart per lake, at its first beach place
        if (o.TempC >= 23 && o.Rain < 0.05 && o.Hour is >= 11 and < 20 && first)
            Cart(index, spot.X - ux * 8 - uy * 6, spot.Y - uy * 8 + ux * 6, spot.Heading, true, o, into);
        // anglers come early and late, when the sunbathers are elsewhere
        if (o.Hour is >= 6 and < 10 or >= 18 and < 22 && o.Rain < 0.3 && Roll(o.Day, index, 20) < 0.3 && into.People.Count < MaxPeople)
        {
            double x = spot.X - ux * 0.8 - uy * 21, y = spot.Y - uy * 0.8 + ux * 21;
            into.People.Add(new Outdoor(150_000L + index, x, y, spot.Heading, 0, Doing.Stand, Wear.Street, Seed(150_000L + index)));
            into.Props.Add(new Prop(PropKind.Rod, x + ux * 0.3, y + uy * 0.3, 1.0, spot.Heading, 0));
        }
    }

    private static void Cart(int index, double x, double y, double facing, bool beach, in Outing o, OutdoorFrame into)
    {
        double ux = Math.Cos(facing), uy = Math.Sin(facing);
        var id = 160_000L + index * 8;
        into.Props.Add(new Prop(PropKind.IceCart, x, y, 0, facing, 0));
        if (into.People.Count >= MaxPeople) return;
        into.People.Add(new Outdoor(id, x - ux * 0.9, y - uy * 0.9, facing, 0, Doing.Vend, Wear.Street, Seed(id)));
        // the queue grows with the heat
        var queue = 1 + (int)(Roll(o.Day * 24 + (int)o.Hour, index, 21) * (o.TempC - 22));
        for (var q = 0; q < Math.Min(queue, 6) && into.People.Count < MaxPeople; q++)
            into.People.Add(new Outdoor(id + 1 + q, x + ux * (1.1 + q * 0.75), y + uy * (1.1 + q * 0.75), facing + Math.PI, 0,
                q == 0 ? Doing.Eat : q % 3 == 2 ? Doing.Phone : Doing.Stand, beach && o.TempC >= 26 && q % 2 == 0 ? Wear.Swim : Wear.Street, Seed(id + 1 + q)));
    }

    // ------------------------------------------------------------- park

    private static void Park(int index, bool first, OutdoorSpot spot, in Outing o, double seconds, OutdoorFrame into)
    {
        var key = index * 16;
        var id = 200_000L + key * 8;
        var facing = Roll(o.Day, key, 4) * Math.Tau;
        var colour = (int)(Roll(o.Day, key, 7) * 1000);
        var cart = o.TempC >= 24 && o.Rain < 0.05 && o.Hour is >= 11 and < 20 && first;
        if (cart) Cart(index, spot.X, spot.Y, facing, false, o, into);
        if (cart || !Here(o.Day, key, o, ParkShare(o), 8.5, 10, 3.5)) return;
        var kind = Roll(o.Day, key, 6);
        var heat = o.TempC >= 25 ? Wear.Swim : Wear.Street;
        if (kind < 0.4) Picnic(id, spot.X, spot.Y, facing, o.Day, key, colour, Wear.Street, into);
        else if (kind < 0.6 && o.TempC >= 22 && o.Sunny)
        {
            for (var p = 0; p < 1 + colour % 3 && into.People.Count < MaxPeople; p++)
            {
                double x = spot.X + p * 1.5, y = spot.Y + p % 2 * 0.6;
                into.Props.Add(new Prop(PropKind.Towel, x, y, 0.02, facing, colour + p));
                into.People.Add(new Outdoor(id + p, x, y, facing + Math.PI, 0, Doing.Lie, heat, Seed(id + p)));
            }
        }
        else if (kind < 0.82) Ball(id, spot.X, spot.Y, facing, seconds, o.Day, key, Wear.Sport, into);
        else
            // a few on the grass working out, in turns up and down
            for (var p = 0; p < 4 && into.People.Count < MaxPeople; p++)
            {
                double x = spot.X + Math.Cos(facing) * (p % 2 * 2.2) - Math.Sin(facing) * (p / 2 * 2.0), y = spot.Y + Math.Sin(facing) * (p % 2 * 2.2) + Math.Cos(facing) * (p / 2 * 2.0);
                into.People.Add(new Outdoor(id + p, x, y, facing, 0, (int)(seconds / 3) % 2 == 0 ? Doing.Crouch : Doing.Cheer, Wear.Sport, Seed(id + p)));
            }
    }

    private static void Picnic(long id, double x, double y, double facing, int day, int key, int colour, Wear wear, OutdoorFrame into)
    {
        into.Props.Add(new Prop(PropKind.Blanket, x, y, 0.015, facing, colour));
        into.Props.Add(new Prop(PropKind.Basket, x + Math.Cos(facing) * 0.25, y + Math.Sin(facing) * 0.25, 0.04, facing, colour));
        var count = 3 + (int)(Roll(day, key, 8) * 2.5);
        for (var p = 0; p < count && into.People.Count < MaxPeople; p++)
        {
            var a = facing + p * Math.Tau / count;
            var doing = p % 4 == 0 ? Doing.Eat : p % 4 == 1 ? Doing.Drink : p % 4 == 2 ? Doing.Talk : Doing.Sit;
            into.People.Add(new Outdoor(id + p, x + Math.Cos(a) * 1.05, y + Math.Sin(a) * 1.05, a + Math.PI, 0, doing, wear, Seed(id + p), Seated: true));
        }
    }

    private static void Ball(long id, double x, double y, double facing, double seconds, int day, int key, Wear wear, OutdoorFrame into)
    {
        var count = 3 + (int)(Roll(day, key, 8) * 2);
        const double ring = 2.8, flight = 1.3;
        // the ball goes round the ring, one throw at a time
        var throwNo = (long)Math.Floor(seconds / flight);
        var share = seconds / flight - throwNo;
        int from = (int)(throwNo % count), to = (int)((throwNo + 1) % count);
        for (var p = 0; p < count && into.People.Count < MaxPeople; p++)
        {
            var a = facing + p * Math.Tau / count;
            into.People.Add(new Outdoor(id + p, x + Math.Cos(a) * ring, y + Math.Sin(a) * ring, a + Math.PI, 0,
                p == from && share < 0.4 || p == to && share > 0.7 ? Doing.Cheer : Doing.Stand, wear, Seed(id + p)));
        }
        double af = facing + from * Math.Tau / count, at = facing + to * Math.Tau / count;
        double bx = Math.Cos(af) * (1 - share) + Math.Cos(at) * share, by = Math.Sin(af) * (1 - share) + Math.Sin(at) * share;
        into.Props.Add(new Prop(PropKind.Ball, x + bx * ring * 0.9, y + by * ring * 0.9, 1.2 + 1.6 * 4 * share * (1 - share), facing, key));
    }

    // ------------------------------------------------------------- on the way

    // metres of way per group, speed, fewest and most in a group, metres between them
    private readonly record struct Way(double Every, double Speed, int Least, int Most, double Gap, double Right);

    private static void Route(int index, OutdoorRoute route, in Outing o, double seconds, double focusX, double focusY, OutdoorFrame into)
    {
        switch (route.Kind)
        {
            case "run":
                Groups(index, 0, route, new(140, 3.0, 1, 2, 1.2, 1.0), RunShare(o), o, seconds, focusX, focusY, into);
                Groups(index, 1, route, new(170, 1.25, 1, 1, 1, 1.4), DogShare(o), o, seconds, focusX, focusY, into);
                break;
            case "horse":
                Groups(index, 2, route, new(450, 2.0, 1, 3, 3.2, 1.6), RideShare(o, 9, 20), o, seconds, focusX, focusY, into);
                break;
            case "cycle":
                Groups(index, 3, route, new(230, 4.6, 1, 3, 2.4, 2.0), RideShare(o, 8, 21), o, seconds, focusX, focusY, into);
                break;
            case "road":
                Groups(index, 4, route, new(1400, 9.5, 4, 8, 2.0, 2.0), RideShare(o, 8, 20.5) * (o.Weekday is 0 or 6 ? 1.3 : 0.8), o, seconds, focusX, focusY, into);
                Groups(index, 3, route, new(500, 4.6, 1, 2, 2.4, 2.3), RideShare(o, 8, 21), o, seconds, focusX, focusY, into);
                break;
            case "motor":
                Groups(index, 5, route, new(2600, 14, 3, 6, 6, 1.6), RideShare(o, 10, 21) * (o.Weekday is 0 or 6 ? 1 : 0.5), o, seconds, focusX, focusY, into);
                break;
        }
    }

    public static double RunShare(in Outing o)
    {
        var base_ = o.Hour is >= 6 and < 9 or >= 17 and < 21 ? 0.75 : o.Hour is >= 9 and < 17 ? 0.3 : o.Hour is >= 21 and < 23 ? 0.12 : 0;
        if (o.Heat && o.Hour is >= 11 and < 18) base_ *= 0.3;
        return base_ * (1 - 0.65 * o.Wet);
    }

    public static double DogShare(in Outing o)
    {
        var base_ = o.Hour is >= 7 and < 10 or >= 17 and < 22 ? 0.6 : o.Hour is >= 10 and < 17 ? 0.3 : 0.05;
        return base_ * (1 - 0.6 * o.Wet);
    }

    /// <summary>Riding for pleasure: daylight, dry and the warmer the better.</summary>
    public static double RideShare(in Outing o, double from, double until)
    {
        if (o.Hour < from || o.Hour >= until) return 0;
        var sky = o.Sunny ? 0.8 : o.Overcast < 0.6 ? 0.5 : 0.3;
        return sky * (1 - Math.Clamp(o.Rain * 5, 0, 1));
    }

    private static void Groups(int index, int sort, OutdoorRoute route, in Way way, double share, in Outing o, double seconds, double focusX, double focusY, OutdoorFrame into)
    {
        var slots = Math.Max(1, (int)(2 * route.Length / way.Every));
        for (var slot = 0; slot < slots; slot++)
        {
            var key = index * 4096 + sort * 512 + slot;
            // who is out changes by the hour and a half, not all at once
            var block = (int)((o.Hour + Roll(0, key, 30) * 1.5) / 1.5);
            if (Roll(o.Day * 32 + block, key, 1) >= share) continue;
            var speed = way.Speed * (0.85 + 0.3 * Roll(0, key, 31));
            var travelled = slot * 2 * route.Length / slots + Roll(o.Day, key, 32) * way.Every * 0.5 + speed * seconds;
            var count = way.Least + (int)(Roll(o.Day, key, 33) * (way.Most - way.Least + 1));
            var lead = route.At(travelled, way.Right);
            if (Math.Abs(lead.X - focusX) > RouteReach || Math.Abs(lead.Y - focusY) > RouteReach) continue;
            for (var m = 0; m < count; m++)
            {
                var id = 300_000L + key * 16 + m;
                // road groups ride two abreast
                var (row, beside) = sort == 4 ? (m / 2, m % 2 * 0.8) : (m, sort == 5 ? m % 2 * 1.1 : 0);
                var (x, y, heading) = route.At(travelled - row * way.Gap, way.Right - beside);
                switch (sort)
                {
                    case 0:
                        if (into.People.Count < MaxPeople) into.People.Add(new Outdoor(id, x, y, heading, speed, Doing.Walk, Wear.Sport, Seed(id)));
                        break;
                    case 1:
                        if (into.People.Count < MaxPeople && into.Dogs.Count < MaxDogs)
                        {
                            into.People.Add(new Outdoor(id, x, y, heading, speed, Doing.Walk, Wear.Street, Seed(id)));
                            var (dx, dy, dh) = route.At(travelled + 1.3, way.Right + 0.6);
                            into.Dogs.Add(new Dog(id, dx, dy, dh, speed, Seed(id)));
                        }
                        break;
                    default:
                        var mount = sort switch { 2 => Mount.Horse, 4 => Mount.RoadBike, 5 => Mount.Motorcycle, _ => Mount.Bicycle };
                        if (into.Riders.Count < MaxRiders && (mount != Mount.Horse || Horses(into) < MaxHorses))
                            into.Riders.Add(new Mounted(id, mount, x, y, heading, speed, Seed(id)));
                        break;
                }
            }
        }
    }

    private static int Horses(OutdoorFrame frame)
    {
        var n = 0;
        foreach (var r in frame.Riders)
            if (r.Mount == Mount.Horse) n++;
        return n;
    }

    private static int Seed(long id) => (int)(Roll(0, (int)id, 99) * (1 << 20));

    private static double Roll(int day, int key, int salt)
    {
        var x = unchecked((ulong)(uint)day * 0x9E3779B97F4A7C15 ^ (ulong)(uint)key * 0xBF58476D1CE4E5B9 ^ (ulong)(uint)(salt + 1) * 0x94D049BB133111EB);
        x = unchecked((x ^ (x >> 30)) * 0xBF58476D1CE4E5B9);
        x = unchecked((x ^ (x >> 27)) * 0x94D049BB133111EB);
        return ((x ^ (x >> 31)) >> 11) * (1.0 / (1UL << 53));
    }
}
