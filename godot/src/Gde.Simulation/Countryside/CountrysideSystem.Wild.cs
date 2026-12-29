using Gde.Combat;
using Gde.Core;

namespace Gde.Countryside;

/// <summary>Wild animals around the players (provinceanimals.js), the wolf of ADR 0053 and the cats of the villages.</summary>
public sealed partial class CountrysideSystem
{
    public const double WolfBite = 14;
    private const double WolfWatch = 30, WolfAttack = 9, WolfReach = 1.5, WolfBiteEvery = 1.1, WolfFleeMax = 25, WildGone = 220;

    private void MaintainWild(SimContext context)
    {
        for (var i = _animals.Count - 1; i >= 0; i--)
        {
            var a = _animals[i];
            if (a.Owner is not null || a.Herd is not null) continue;
            Nearest(a.X, a.Y, out var d);
            if (d > WildGone) Release(i);
        }
        if (_players.Count == 0) return;
        var random = context.Random;
        // one place per round; the limits count what is already around that player
        var p = _players[random.Below(_players.Count)];
        var region = _data.RegionAt(p.X, p.Y);
        Spawn(context, p, region, AnimalKind.Deer, "ree", chance: 0.12, rMin: 35, rMax: 90, limit: 4, group: 3, home: 12, buildings: 3);
        Spawn(context, p, region, AnimalKind.Hare, "haas", 0.15, 20, 70, 3, 2, 15, 6);
        Spawn(context, p, region, AnimalKind.Fox, "vos", _hour >= 17 || _hour < 9 ? 0.08 : 0, 30, 80, 1, 1, 25, 8);
        Spawn(context, p, region, AnimalKind.Cat, "kat", _hour >= 16 || _hour < 9 ? 0.2 : 0, 15, 60, 2, 1, 8, int.MaxValue);
        SpawnWolf(context, p, region);
    }

    private int Around(AnimalKind kind, in Seen p)
    {
        var n = 0;
        foreach (var a in _animals)
            if (a.Owner is null && a.Herd is null && a.Kind == kind && Distance(a.X, a.Y, p.X, p.Y) < WildGone) n++;
        return n;
    }

    private bool Point(DeterministicRandom random, in Seen p, double rMin, double rMax, out double x, out double y)
    {
        for (var k = 0; k < 6; k++)
        {
            var angle = random.NextDouble() * Math.Tau;
            var radius = rMin + random.NextDouble() * (rMax - rMin);
            (x, y) = (p.X + Math.Cos(angle) * radius, p.Y + Math.Sin(angle) * radius);
            if (TileAt(x, y) is not null && Open(x, y)) return true;
        }
        (x, y) = (0, 0);
        return false;
    }

    private void Spawn(SimContext context, in Seen p, string region, AnimalKind kind, string species, double chance, double rMin, double rMax, int limit, int group, double home, int buildings)
    {
        var random = context.Random;
        var town = buildings == int.MaxValue;
        var weight = town ? 1 : _data.Mix(region, species);
        var count = Around(kind, p);
        if (count >= limit || random.NextDouble() >= chance * weight || !Point(random, p, rMin, rMax, out var x, out var y)) return;
        var near = BuildingsNear(x, y, 100);
        if (town ? near < 8 : near > buildings) return;
        var n = Math.Min(limit - count, 1 + random.Below(group));
        for (var i = 0; i < n; i++)
        {
            double ax = x + (random.NextDouble() - 0.5) * 6, ay = y + (random.NextDouble() - 0.5) * 6;
            if (Open(ax, ay)) Take(kind, ax, ay, random).HomeRadius = home;
        }
    }

    // rare, at night, far from houses, and first heard before it is seen
    private void SpawnWolf(SimContext context, in Seen p, string region)
    {
        var random = context.Random;
        if (_hour is >= 7 and < 20 || random.NextDouble() >= 0.02 * _data.Mix(region, "wolf")) return;
        foreach (var a in _animals)
            if (a.Kind == AnimalKind.Wolf) return;
        if (Point(random, p, 70, 110, out var x, out var y)) PlaceWolf(x, y, context);
    }

    private void PlaceWolf(double x, double y, SimContext context)
    {
        if (BuildingsNear(x, y, 150) > 0) return;
        var wolf = Take(AnimalKind.Wolf, x, y, context.Random);
        wolf.HomeRadius = 40;
        context.Publish(new WolfHowled(new WorldPos(x, y)));
        Notify(x, y, 250, "countryside.wolf.howl", context);
    }

    private void Notify(double x, double y, double radius, string key, SimContext context)
    {
        foreach (var p in _players)
            if (Distance(x, y, p.X, p.Y) <= radius) context.Publish(new CountrysideNotice(p.Id, new TextKey(key)));
    }

    private void Roam(Animal a, SimContext context)
    {
        var spec = _data.Animals[(int)a.Kind];
        if (a.FleeFor > 0)
        {
            a.FleeFor -= context.Delta;
            (a.State, a.Speed) = (AnimalState.Flee, spec.Run);
            Steer(a, a.TargetX, a.TargetY, 5, context.Delta);
            Step(a, context.Delta);
            if (a.FleeFor <= 0) (a.Speed, a.HomeX, a.HomeY, a.TargetX, a.TargetY) = (0, a.X, a.Y, a.X, a.Y);
            return;
        }
        for (var i = 0; i < _players.Count; i++)
        {
            var p = _players[i];
            var moving = p.Speed > 0.5;
            var reach = spec.Scare * (p.InVehicle ? moving ? 1.6 : 0.5 : !moving ? 0.5 : p.Speed > 5 ? 1.3 : 1);
            if (Distance(a.X, a.Y, p.X, p.Y) >= reach) continue;
            Flee(a, p.X, p.Y, a.Kind == AnimalKind.Deer ? 4 : a.Kind == AnimalKind.Hare ? 3.5 : 3);
            return;
        }
        for (var i = 0; i < _vehicleCount; i++)
        {
            var v = _vehicles[i];
            if (Math.Abs(v.Speed) <= 1.5 || Distance(a.X, a.Y, v.X, v.Y) >= 14 + Math.Abs(v.Speed) * 0.8) continue;
            Flee(a, v.X, v.Y, 3);
            return;
        }
        Wander(a, spec.Walk, context);
    }

    private void Wander(Animal a, double pace, SimContext context)
    {
        a.Timer -= context.Delta;
        if (Distance(a.X, a.Y, a.TargetX, a.TargetY) < 0.4)
        {
            (a.State, a.Speed) = (AnimalState.Graze, 0);
            if (a.Timer > 0) return;
            a.Timer = 4 + context.Random.NextDouble() * 9;
            var angle = context.Random.NextDouble() * Math.Tau;
            var radius = context.Random.NextDouble() * a.HomeRadius;
            double tx = a.HomeX + Math.Cos(angle) * radius, ty = a.HomeY + Math.Sin(angle) * radius;
            if (Open(tx, ty)) (a.TargetX, a.TargetY) = (tx, ty);
            return;
        }
        (a.State, a.Speed) = (AnimalState.Walk, pace);
        Steer(a, a.TargetX, a.TargetY, 2, context.Delta);
        Step(a, context.Delta);
    }

    private void Step(Animal a, double delta)
    {
        double x = a.X + Math.Cos(a.Heading) * a.Speed * delta, y = a.Y + Math.Sin(a.Heading) * a.Speed * delta;
        if (Wet(x, y)) (a.TargetX, a.TargetY, a.Speed, a.FleeFor) = (a.X, a.Y, 0, 0);
        else (a.X, a.Y) = (x, y);
    }

    private static void DriveOff(Animal a, double fromX, double fromY)
    {
        a.State = AnimalState.Flee;
        Flee(a, fromX, fromY, 0);
        (a.TargetX, a.TargetY) = (a.X + (a.TargetX - a.X) * 4, a.Y + (a.TargetY - a.Y) * 4);
    }

    private void Hunt(Animal a, SimContext context)
    {
        var dt = context.Delta;
        var at = Nearest(a.X, a.Y, out var d);
        a.BiteWait = Math.Max(0, a.BiteWait - dt);
        if (a.State == AnimalState.Flee)
        {
            a.Speed = 7.5;
            Steer(a, a.TargetX, a.TargetY, 4, dt);
            Step(a, dt);
            a.FledFor += dt;
            if (d > 120 || a.FledFor > WolfFleeMax) a.Gone = true;
            return;
        }
        if (at < 0) return;
        var p = _players[at];
        // a car scares it off, and so does running straight at it while it only watches
        if (p.InVehicle && p.Speed > 2 && d < 25) { DriveOff(a, p.X, p.Y); return; }
        if (a.State == AnimalState.Watch && p.Speed > 4 && d < 18 && ((a.X - p.X) * p.Vx + (a.Y - p.Y) * p.Vy) / Math.Max(1e-3, d) > 3) { DriveOff(a, p.X, p.Y); return; }
        if (a.Bites >= 3) { DriveOff(a, p.X, p.Y); return; }
        if (d < 50 && !a.Tracks)
        {
            a.Tracks = true;
            context.Publish(new CountrysideNotice(p.Id, new TextKey("countryside.wolf.tracks")));
        }
        if (a.State == AnimalState.Attack && p.InVehicle) a.State = AnimalState.Watch;
        if (d < WolfAttack && !p.InVehicle) a.State = AnimalState.Attack;
        else if (d < WolfWatch && a.State != AnimalState.Attack) a.State = AnimalState.Watch;
        else if (a.State != AnimalState.Attack || d > WolfWatch) a.State = a.State is AnimalState.Walk ? AnimalState.Walk : AnimalState.Graze;

        switch (a.State)
        {
            case AnimalState.Attack when d > WolfReach:
                a.Speed = 7;
                Steer(a, p.X, p.Y, 6, dt);
                Step(a, dt);
                return;
            case AnimalState.Attack:
                a.Speed = 0;
                a.Heading = Math.Atan2(p.Y - a.Y, p.X - a.X);
                if (a.BiteWait <= 0)
                {
                    (a.BiteWait, a.Bites) = (WolfBiteEvery, a.Bites + 1);
                    context.Publish(new DamagePlayer(p.Id, WolfBite, DamageKind.Melee));
                }
                return;
            case AnimalState.Watch:
                a.Speed = 0;
                a.Heading = Math.Atan2(p.Y - a.Y, p.X - a.X);
                return;
        }
        // with nobody near it may go for a grazing animal: the prey is taken out of sight, nothing is shown
        if (a.Prey is null && d > 35)
        {
            var best = 30.0;
            foreach (var other in _animals)
            {
                if (other.Herd is null || other.Gone || other.Kind is not (AnimalKind.Cow or AnimalKind.RedCow or AnimalKind.Sheep or AnimalKind.Goose)) continue;
                var od = Distance(a.X, a.Y, other.X, other.Y);
                if (od < best) (a.Prey, best) = (other, od);
            }
        }
        if (a.Prey is not { } prey)
        {
            Wander(a, 1.3, context);
            return;
        }
        (a.State, a.Speed) = (AnimalState.Walk, 6.5);
        Steer(a, prey.X, prey.Y, 5, dt);
        Step(a, dt);
        prey.FleeFor = 2;
        if (Distance(a.X, a.Y, prey.X, prey.Y) >= 1.2) return;
        (prey.Herd!.Taken ??= []).Add(prey.Index);
        prey.Gone = true;
        a.Prey = null;
        DriveOff(a, a.X - Math.Cos(a.Heading), a.Y - Math.Sin(a.Heading));
        Notify(prey.X, prey.Y, 120, "countryside.wolf.missing", context);
    }

    /// <summary>For scripted scenes and tests; the usual spawn rules for houses still apply.</summary>
    public void SummonWolf(double x, double y, SimContext context) => PlaceWolf(x, y, context);
}
