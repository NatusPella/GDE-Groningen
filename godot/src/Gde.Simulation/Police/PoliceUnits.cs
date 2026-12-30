using Gde.Core;
using Gde.World;
using Gde.Traffic;
using Rules = Gde.Police.PoliceRules;

namespace Gde.Police;

public sealed partial class PoliceSystem
{
    private const int MaxUnits = 64, RouteLength = 48;

    private const double SpawnMin = 90, SpawnMax = 180, SearchSpawnMin = 70, FootSpawnMin = 35, FootSpawnMax = 80,
        MountRadius = 700, MountChance = 0.4, MountSpawnMin = 55, MountSpawnMax = 120;
    private static readonly WorldPos CityCentre = new(191.86, 138.11);
    private const double DespawnRange = 260, IdleDespawnRange = 140, IdleLifetime = 30, FootDespawnRange = 140;
    private const double DirectRange = 30, FootStop = 6.5, CarStop = 4, DeployRange = 12, FootCopSpeed = 3.5;
    private const double StepOutSeconds = 1.1, RecallRange = 25, RecallSeconds = 7, InReach = 1.6;
    private const int SpikesFrom = 4;
    // police.js: a boat from two stars, for whoever is on or beside the water
    private const int BoatFrom = 2;
    private const double BoatTop = 9.8, BoatSpawnMin = 60, BoatSpawnMax = 200, BoatDespawnRange = 280, BoatSeeRange = 30, BoatNear = 25;
    private const double RoadblockWake = 14, HeliSpotSpeed = 7.5;

    private sealed class Unit
    {
        public bool Active, Sees, Deployed, Cutoff, Guard, Down, Dead;
        public double Health, DownUntil, AssaultAt, FireIn, RamUntil, RamReadyAt, RamBoost;
        public int Id, Home;
        public double BusyUntil, RecallUntil;
        public PoliceUnitKind Kind;
        public PlayerId Target;
        public WorldPos Position, SearchGoal;
        public double Heading, Speed, SightTimer, RouteTimer, GoalUntil, Until, IdleSince;
        public readonly int[] Route = new int[RouteLength];
        public int RouteCount, RouteAt;
    }

    private readonly Unit[] _units = new Unit[MaxUnits];
    private RoadRouter? _router;
    private int _nextUnitId;

    /// <summary>Takes over the roads of other tiles between two ticks; units keep the part of their way that is still there.</summary>
    public void Use(RoadRouter roads)
    {
        var old = _router;
        _router = roads;
        foreach (var u in _units)
        {
            var kept = 0;
            while (old is not null && kept < u.RouteCount)
            {
                var n = roads.NodeAt(old.Node(u.Route[kept]));
                if (n < 0) break;
                u.Route[kept++] = n;
            }
            u.RouteCount = kept;
            u.RouteAt = Math.Min(u.RouteAt, kept);
        }
    }

    /// <summary>Upper bound for <see cref="TryGetUnit"/>.</summary>
    public int UnitSlots => _units.Length;

    public bool TryGetUnit(int slot, out PoliceUnitView view)
    {
        var u = _units[slot];
        view = u.Active ? new PoliceUnitView(u.Id, u.Kind, u.Target, u.Position, u.Heading, u.Speed, u.Sees, u.Down) : default;
        return u.Active;
    }

    private Unit? Add(PoliceUnitKind kind, PlayerId target, WorldPos at, WorldPos facing)
    {
        for (var i = 0; i < _units.Length; i++)
        {
            var u = _units[i];
            if (u.Active) continue;
            u.Active = true;
            u.Id = ++_nextUnitId;
            u.Kind = kind;
            u.Target = target;
            u.Position = at;
            u.Heading = Math.Atan2(facing.Y - at.Y, facing.X - at.X);
            u.Speed = u.SightTimer = u.RouteTimer = u.GoalUntil = u.Until = u.IdleSince = 0;
            u.Sees = u.Deployed = u.Cutoff = u.Guard = u.Down = u.Dead = false;
            (u.Health, u.DownUntil, u.AssaultAt) = (UnitHealth, 0, double.NegativeInfinity);
            u.RamUntil = u.RamReadyAt = u.RamBoost = 0;
            u.FireIn = -1;
            (u.Home, u.BusyUntil, u.RecallUntil) = (0, 0, 0);
            u.RouteCount = u.RouteAt = 0;
            return u;
        }
        return null;
    }

    private bool FarFromEveryone(WorldPos where, double range, SimContext context)
    {
        var players = context.Players;
        for (var i = 0; i < players.Count; i++)
            if (players[i].Connected && players[i].Position.DistanceTo(where) < range) return false;
        return true;
    }

    private bool TrySpawnPoint(WorldPos center, double min, double max, Access mode, SimContext context, out WorldPos at)
    {
        for (var attempt = 0; attempt < 8; attempt++)
        {
            var angle = context.Random.NextDouble() * Math.Tau;
            var distance = min + context.Random.NextDouble() * (max - min);
            at = new WorldPos(center.X + Math.Cos(angle) * distance, center.Y + Math.Sin(angle) * distance, center.Height);
            if (_router is not null)
            {
                var node = _router.Nearest(at.X, at.Y, mode);
                if (node < 0) continue;
                var p = _router.Node(node);
                at = new WorldPos(p.X, p.Y, center.Height);
            }
            if (FarFromEveryone(at, min, context)) return true;
        }
        at = default;
        return false;
    }

    private void Spawn(PlayerFile file, Player player, SimContext context)
    {
        var now = Now(context);
        int cars = 0, foot = 0, motors = 0, helis = 0, horses = 0;
        var roadblock = false;
        var boat = false;
        for (var i = 0; i < _units.Length; i++)
        {
            var u = _units[i];
            // the dead and the wrecked are replaced (police.js counts only the living)
            if (!u.Active || u.Dead || u.Target != file.Player) continue;
            switch (u.Kind)
            {
                case PoliceUnitKind.Patrol or PoliceUnitKind.Interceptor: cars++; break;
                case PoliceUnitKind.Foot: if (!u.Guard) foot++; break;
                case PoliceUnitKind.Motor: motors++; break;
                case PoliceUnitKind.Helicopter: helis++; break;
                case PoliceUnitKind.Horse: horses++; break;
                case PoliceUnitKind.Roadblock: roadblock = true; break;
                case PoliceUnitKind.Boat: boat = true; break;
            }
        }

        // new units head for where the player was last seen, not for where the player is
        var center = file.Searching ? file.SearchCenter : file.LastSeen != default ? file.LastSeen : player.Position;
        var country = _surroundings.IsCountry(player.Position);
        var night = _surroundings.IsNight;
        var min = file.Searching ? SearchSpawnMin : SpawnMin;

        if (now >= file.NextCar && cars < Rules.CarTarget(file.Stars, country, night, Settings.Units))
        {
            file.NextCar = now + 0.5;
            if (TrySpawnPoint(center, min, SpawnMax, Access.Car, context, out var at))
            {
                var interceptor = file.Stars >= Rules.InterceptorFrom && cars % Rules.InterceptorEvery == Rules.InterceptorEvery - 1;
                if (Add(interceptor ? PoliceUnitKind.Interceptor : PoliceUnitKind.Patrol, file.Player, at, center) is { } u) u.Cutoff = cars % 2 == 1;
                file.NextCar = now + Rules.CarStagger(file.Stars, country, night);
            }
        }
        if (now >= file.NextFoot && foot < Rules.FootTarget(file.Stars))
        {
            file.NextFoot = now + 0.6;
            if (TrySpawnPoint(center, FootSpawnMin, FootSpawnMax, Access.Foot, context, out var at))
            {
                Add(PoliceUnitKind.Foot, file.Player, at, center);
                file.NextFoot = now + 2.2;
            }
        }
        if (file.Stars >= Rules.MotorFrom && now >= file.NextMotor && motors < Rules.MotorMax)
        {
            file.NextMotor = now + 3;
            if (TrySpawnPoint(player.Position, SpawnMin, SpawnMax, Access.Car, context, out var at)) Add(PoliceUnitKind.Motor, file.Player, at, center);
        }
        // in the city centre a mounted officer joins the chase (game/js/policemounts.js)
        if (file.Stars >= 1 && horses == 0 && now >= file.NextHorse && center.DistanceTo(CityCentre) < MountRadius)
        {
            file.NextHorse = now + 4;
            if (context.Random.NextDouble() < MountChance && TrySpawnPoint(center, MountSpawnMin, MountSpawnMax, Access.Car, context, out var at))
                Add(PoliceUnitKind.Horse, file.Player, at, center);
        }
        if (file.Stars >= Rules.HeliFrom && helis == 0)
        {
            var angle = context.Random.NextDouble() * Math.Tau;
            Add(PoliceUnitKind.Helicopter, file.Player, new WorldPos(center.X + Math.Cos(angle) * 220, center.Y + Math.Sin(angle) * 220, 30), center);
        }
        if (!roadblock) TryRoadblock(file, player, context);
        if (!boat && file.Stars >= BoatFrom && now >= file.NextBoat)
        {
            file.NextBoat = now + 3;
            if (ByWater(player.Position) && TryWaterPoint(player.Position, context, out var on)) Add(PoliceUnitKind.Boat, file.Player, on, player.Position);
        }
    }

    private bool ByWater(WorldPos at)
    {
        if (_surroundings.IsWater(at)) return true;
        for (var i = 0; i < 8; i++)
        {
            var angle = i * Math.Tau / 8;
            if (_surroundings.IsWater(new WorldPos(at.X + Math.Cos(angle) * BoatNear, at.Y + Math.Sin(angle) * BoatNear, at.Height))) return true;
        }
        return false;
    }

    private bool TryWaterPoint(WorldPos center, SimContext context, out WorldPos at)
    {
        for (var attempt = 0; attempt < 24; attempt++)
        {
            var angle = context.Random.NextDouble() * Math.Tau;
            var distance = BoatSpawnMin + context.Random.NextDouble() * (BoatSpawnMax - BoatSpawnMin);
            var spot = new WorldPos(center.X + Math.Cos(angle) * distance, center.Y + Math.Sin(angle) * distance, center.Height);
            if (!_surroundings.IsWater(spot) || !FarFromEveryone(spot, BoatSpawnMin, context)) continue;
            at = new WorldPos(spot.X, spot.Y, _surroundings.WaterLevel(spot));
            return true;
        }
        at = default;
        return false;
    }

    // over the water only: straight at the target, else round the bank at the smallest angle that floats
    private void Sail(Unit u, PlayerFile file, Player player, double distance, SimContext context)
    {
        var now = Now(context);
        var goal = player.Position;
        if (file.Searching)
        {
            if (now >= u.GoalUntil || u.Position.DistanceTo(u.SearchGoal) < 12)
                (u.SearchGoal, u.GoalUntil) = (SearchPoint(file, context), now + 12);
            goal = u.SearchGoal;
        }
        var wanted = file.Searching ? BoatTop * 0.55 : Math.Clamp((distance - 6) * 0.5, 0, BoatTop);
        u.Speed += Math.Clamp(wanted - u.Speed, -4 * context.Delta, 3.2 * context.Delta);
        var step = u.Speed * context.Delta;
        if (step <= 1e-6) return;
        var aim = Math.Atan2(goal.Y - u.Position.Y, goal.X - u.Position.X);
        foreach (var turn in (ReadOnlySpan<double>)[0, 0.5, -0.5, 1, -1, 1.6, -1.6, 2.4, -2.4])
        {
            double cos = Math.Cos(aim + turn), sin = Math.Sin(aim + turn);
            if (!_surroundings.IsWater(new WorldPos(u.Position.X + cos * (step + 4), u.Position.Y + sin * (step + 4), u.Position.Height))) continue;
            var next = new WorldPos(u.Position.X + cos * step, u.Position.Y + sin * step, u.Position.Height);
            (u.Heading, u.Position) = (aim + turn, new WorldPos(next.X, next.Y, _surroundings.WaterLevel(next)));
            return;
        }
        u.Speed = 0;
    }

    private void TryRoadblock(PlayerFile file, Player player, SimContext context)
    {
        var now = Now(context);
        if (!Rules.TryRoadblockPlan(file.Stars, Settings.Roadblocks, out var every, out var life)) return;
        if (!file.Seen || file.Searching || now < file.NextRoadblock || file.Speed < 6 || !_surroundings.InVehicle(file.Player)) return;
        file.NextRoadblock = now + 3;
        var ahead = 95 + Math.Min(45, file.Speed * 2.5);
        var at = new WorldPos(player.Position.X + Math.Cos(file.Direction) * ahead, player.Position.Y + Math.Sin(file.Direction) * ahead, player.Position.Height);
        var speed = Rules.FastRoadMps;
        if (_router is not null)
        {
            var node = _router.Nearest(at.X, at.Y, Access.Car);
            if (node < 0) return;
            var p = _router.Node(node);
            at = new WorldPos(p.X, p.Y, at.Height);
            speed = _router.SpeedAt(node);
        }
        if (!FarFromEveryone(at, 70, context)) return;
        // the cars stand across the road, turned a little, two officers beside them
        var (fx, fy) = (Math.Cos(file.Direction), Math.Sin(file.Direction));
        var (sx, sy) = (-fy, fx);
        var cars = Rules.RoadblockCars(speed, file.Stars);
        var random = context.Random;
        var spacing = cars == 4 ? 3.6 : Rules.RoadblockSpacing;
        for (var i = 0; i < cars; i++)
        {
            var off = (i - (cars - 1) / 2.0) * spacing;
            var side = off > 0.01 ? 1 : off < -0.01 ? -1 : random.NextDouble() < 0.5 ? 1 : -1;
            Block(file, at, off, 0, side, 0.35, now + life);
        }
        if (file.Stars >= 4 && random.NextDouble() < Rules.RoadblockExtraChance)
            Block(file, at, (random.NextDouble() - 0.5) * 2, Rules.RoadblockExtraBack, random.NextDouble() < 0.5 ? 1 : -1, 0.6, now + life);
        var outer = (cars - 1) / 2.0 * spacing;
        for (var i = 0; i < Rules.RoadblockOfficers; i++)
        {
            var side = i == 0 ? 1 : -1;
            var spot = new WorldPos(at.X - fx * 3 + sx * side * (outer + 1.2), at.Y - fy * 3 + sy * side * (outer + 1.2), at.Height);
            if (Add(PoliceUnitKind.Foot, file.Player, spot, player.Position) is { } officer) (officer.Guard, officer.Until) = (true, now + life);
        }
        file.NextRoadblock = now + every;
        // from four stars a spike strip lies in front of the block (a flat tyre, nothing worse)
        if (file.Stars >= SpikesFrom)
            context.Publish(new Gde.Vehicles.SpikesDropped(new WorldPos(at.X - fx * 9, at.Y - fy * 9, at.Height), file.Direction));
    }

    private void Block(PlayerFile file, WorldPos at, double off, double back, int side, double turn, double until)
    {
        var (fx, fy) = (Math.Cos(file.Direction), Math.Sin(file.Direction));
        var spot = new WorldPos(at.X - fy * off - fx * back, at.Y + fx * off - fy * back, at.Height);
        var angle = file.Direction + side * Math.PI / 2 + side * turn;
        if (Add(PoliceUnitKind.Roadblock, file.Player, spot, new WorldPos(spot.X + Math.Cos(angle), spot.Y + Math.Sin(angle))) is { } u) u.Until = until;
    }

    private void UpdateUnits(SimContext context)
    {
        var now = Now(context);
        for (var i = 0; i < _units.Length; i++)
        {
            var u = _units[i];
            if (!u.Active) continue;
            var file = Find(u.Target);
            if (file is null || context.Find(u.Target) is not { Connected: true } player)
            {
                u.Active = false;
                continue;
            }
            // whoever lies there stays, chase or no chase
            if (Lies(u, context)) continue;
            var distance = u.Position.DistanceTo(player.Position);
            if (file.Stars == 0)
            {
                // the chase is over: the unit waits and leaves once nobody is near
                if (u.IdleSince == 0) u.IdleSince = now;
                u.Speed = 0;
                u.Sees = false;
                // whoever got out walks back and gets in again
                if (u.Kind == PoliceUnitKind.Foot && CarOf(u) is { } ride)
                {
                    WalkIn(u, ride, context);
                    continue;
                }
                if (u.Kind == PoliceUnitKind.Helicopter || now - u.IdleSince > IdleLifetime || FarFromEveryone(u.Position, IdleDespawnRange, context)) u.Active = false;
                continue;
            }
            u.IdleSince = 0;
            if (u.Kind == PoliceUnitKind.Helicopter)
            {
                UpdateHelicopter(u, file, player, context);
                continue;
            }
            if (file.Stars < Rules.MotorFrom && u.Kind == PoliceUnitKind.Motor && distance > IdleDespawnRange
                || distance > (u.Kind switch { PoliceUnitKind.Foot => FootDespawnRange, PoliceUnitKind.Boat => BoatDespawnRange, _ => DespawnRange }))
            {
                u.Active = false;
                continue;
            }
            u.SightTimer -= context.Delta;
            if (u.SightTimer <= 0)
            {
                u.SightTimer = Rules.SightInterval;
                u.Sees = Sees(u, player.Position);
            }
            if (u.Kind == PoliceUnitKind.Roadblock)
            {
                if (now > u.Until || distance < RoadblockWake) u.Kind = PoliceUnitKind.Patrol;
                continue;
            }
            if (u.Guard)
            {
                // a posted officer waits by the block until it is lifted or you are on top of it
                if (now <= u.Until && distance >= RoadblockWake) continue;
                u.Guard = false;
            }
            if (u.Kind == PoliceUnitKind.Boat)
            {
                Sail(u, file, player, distance, context);
                continue;
            }
            Drive(u, file, player, distance, context);
            if (u.Kind == PoliceUnitKind.Foot) Grab(u, file, player, context);
            else if (u.Kind is PoliceUnitKind.Patrol or PoliceUnitKind.Interceptor or PoliceUnitKind.Motor) Fire(u, file, player, context);
        }
    }

    /// <summary>
    /// A vehicle that drives into a police car, or is driven into by one (pedestrians.js, a crash with isPolice). The units are
    /// not solid here, so the contact is the two coming together.
    /// </summary>
    private void Crashes(SimContext context)
    {
        var players = context.Players;
        for (var i = 0; i < players.Count; i++)
        {
            var player = players[i];
            if (!player.Connected || !_surroundings.InVehicle(player.Id) || Find(player.Id) is not { } file) continue;
            for (var j = 0; j < _units.Length; j++)
            {
                var u = _units[j];
                if (!u.Active || u.Kind is PoliceUnitKind.Foot or PoliceUnitKind.Horse or PoliceUnitKind.Helicopter) continue;
                double dx = u.Position.X - player.Position.X, dy = u.Position.Y - player.Position.Y;
                var d = Math.Sqrt(dx * dx + dy * dy);
                if (d > Rules.CopContact || d < 1e-6 || Math.Abs(u.Position.Height - player.Position.Height) > 3) continue;
                var closing = ((file.Speed * Math.Cos(file.Direction) - u.Speed * Math.Cos(u.Heading)) * dx
                    + (file.Speed * Math.Sin(file.Direction) - u.Speed * Math.Sin(u.Heading)) * dy) / d;
                if (closing < Rules.CopClosing) continue;
                context.Publish(new PoliceOffence(player.Id, Offence.CopBump, player.Position));
                break;
            }
        }
    }

    private void Drive(Unit u, PlayerFile file, Player player, double distance, SimContext context)
    {
        var now = Now(context);
        var delta = context.Delta;
        var onFoot = u.Kind == PoliceUnitKind.Foot;
        var targetInVehicle = _surroundings.InVehicle(file.Player);

        // still getting out: the figure at the door and the officer of the simulation stay together
        if (onFoot && now < u.BusyUntil) return;
        if (onFoot && CarOf(u) is { RecallUntil: > 0 } back)
        {
            WalkIn(u, back, context);
            return;
        }
        // the one they want drives off: the officers get back in before the car follows
        if (u.Deployed && !onFoot && (SteppingOut(u, now) || Recalled(u, file, distance, now)))
        {
            u.Speed = 0;
            return;
        }

        if (!onFoot && u.Kind is not (PoliceUnitKind.Motor or PoliceUnitKind.Horse) && !u.Deployed && !file.Searching && distance < DeployRange && u.Speed < 1.5
            && (!targetInVehicle || file.Speed < Rules.CarBustMaxSpeed))
        {
            u.Deployed = true;
            u.Speed = 0;
            for (var side = -1; side <= 1; side += 2)
            {
                var spot = new WorldPos(u.Position.X - Math.Sin(u.Heading) * 1.4 * side, u.Position.Y + Math.Cos(u.Heading) * 1.4 * side, u.Position.Height);
                if (Add(PoliceUnitKind.Foot, u.Target, spot, player.Position) is { } officer) (officer.Home, officer.BusyUntil) = (u.Id, now + StepOutSeconds);
            }
            return;
        }

        var goal = player.Position;
        double stop = 0;
        if (file.Searching)
        {
            if (now >= u.GoalUntil || u.Position.DistanceTo(u.SearchGoal) < 12)
            {
                u.SearchGoal = SearchPoint(file, context);
                u.GoalUntil = now + 12;
            }
            goal = u.SearchGoal;
        }
        else if (onFoot) stop = 0.8;
        else
        {
            stop = targetInVehicle ? CarStop : FootStop;
            if (targetInVehicle && distance >= DirectRange) goal = Ahead(u, file, player, distance);
        }
        var direct = _router is null || (!file.Searching && u.Sees && distance < DirectRange) || u.Position.DistanceTo(goal) < 12;
        var ramming = Ramming(u, file, player, distance, targetInVehicle, direct, context);
        if (ramming) (goal, stop) = (player.Position, 0);

        double wanted;
        if (onFoot) wanted = FootCopSpeed;
        else
        {
            var top = Rules.TopSpeed(file.Stars);
            if (!u.Sees)
            {
                // out of sight and far behind, units speed up
                var k = Math.Clamp((distance - 60) / 80, 0, 1);
                top += (Math.Clamp(file.Speed * 0.95, top * 1.04, top * 1.2) - top) * k;
            }
            if (u.Kind == PoliceUnitKind.Interceptor) top *= Rules.InterceptorBoost;
            if (u.Kind == PoliceUnitKind.Motor) top = 15.5;
            if (u.Kind == PoliceUnitKind.Horse) top = 7.5;
            var theirs = targetInVehicle ? file.Speed : 0;
            if (ramming) wanted = theirs + u.RamBoost;
            else if (file.Searching) wanted = top * 0.55;
            else if (distance > 70) wanted = top * (distance > 110 ? 0.95 : 0.88);
            else if (direct) wanted = targetInVehicle ? theirs + Math.Clamp((distance - CarStop) * 0.35, -4, 4) : Math.Clamp((distance - FootStop) * 0.7, 0, 9);
            // a horse is slower than the floor of the others
            else wanted = Math.Clamp((targetInVehicle ? theirs : 7) + 2 + distance * 0.06, Math.Min(10, top * 0.92), top * 0.92);
            if (!file.Searching && !targetInVehicle && distance <= FootStop) wanted = 0;
            wanted = Math.Clamp(wanted, 0, ramming ? theirs + u.RamBoost : top);
        }
        // a chase goes through a red light, but not through a closing level crossing
        if (!onFoot && u.Kind != PoliceUnitKind.Helicopter && Crossings is { } crossings)
        {
            double cos = Math.Cos(u.Heading), sin = Math.Sin(u.Heading), brake = 4 + u.Speed * u.Speed / 18;
            foreach (var ahead in (ReadOnlySpan<double>)[4, (4 + brake) / 2, brake])
                if (CrossingGate.Entering(crossings, u.Position.X, u.Position.Y, u.Position.X + cos * ahead, u.Position.Y + sin * ahead)) wanted = 0;
        }
        var change = wanted - u.Speed;
        var rate = change > 0 ? (onFoot ? 8 : Rules.Acceleration(file.Stars)) : 9;
        u.Speed += Math.Clamp(change, -rate * delta, rate * delta);

        var step = u.Speed * delta;
        var aim = goal;
        if (!direct) aim = Waypoint(u, goal, onFoot ? Access.Foot : Access.Car, context);
        var reach = u.Position.DistanceTo(aim);
        if (aim == goal) reach = Math.Max(0, reach - stop);
        step = Math.Min(step, reach);
        if (step <= 1e-6) return;
        var course = Math.Atan2(aim.Y - u.Position.Y, aim.X - u.Position.X);
        if (onFoot) u.Heading = course;
        else
        {
            // a car drives round a corner, it does not jump to a new direction
            (u.Heading, var forward) = Gde.World.Bends.Turn(u.Heading, course, u.Speed, TurnCircle, delta);
            step *= forward;
            var room = RoomAhead(u, !file.Searching && !ramming && distance < DeployRange + 10);
            if (room < step) (step, u.Speed) = (room, room / delta);
        }
        u.Position = new WorldPos(u.Position.X + Math.Cos(u.Heading) * step, u.Position.Y + Math.Sin(u.Heading) * step, player.Position.Height);
    }

    private const double CarGap = 5.2, CarWidth = 1.9;

    /// <summary>
    /// The metres a police car has before it would stand in another car: always behind a police car, and near the one they
    /// want behind any car of the world, so the cars never come to rest inside each other.
    /// </summary>
    private double RoomAhead(Unit car, bool arriving)
    {
        var room = arriving && CarRoom is { } world ? world(car.Position, car.Heading) : double.MaxValue;
        double cos = Math.Cos(car.Heading), sin = Math.Sin(car.Heading);
        foreach (var other in _units)
        {
            if (other == car || !other.Active || other.Kind is not (PoliceUnitKind.Patrol or PoliceUnitKind.Interceptor or PoliceUnitKind.Roadblock)) continue;
            double dx = other.Position.X - car.Position.X, dy = other.Position.Y - car.Position.Y;
            // two on the very same spot: the one that came later waits
            if (dx * dx + dy * dy < 0.25 && other.Id < car.Id) return 0;
            var along = dx * cos + dy * sin;
            if (along > 0.5 && Math.Abs(dy * cos - dx * sin) < CarWidth) room = Math.Min(room, Math.Max(0, along - CarGap));
        }
        return room;
    }

    private Unit? CarOf(Unit officer)
    {
        if (officer.Home == 0) return null;
        foreach (var u in _units)
            if (u.Active && !u.Down && u.Id == officer.Home) return u;
        return null;
    }

    private bool StillOut(Unit car)
    {
        foreach (var u in _units)
            if (u.Active && !u.Down && u.Kind == PoliceUnitKind.Foot && u.Home == car.Id) return true;
        return false;
    }

    private bool SteppingOut(Unit car, double now)
    {
        foreach (var u in _units)
            if (u.Active && u.Home == car.Id && now < u.BusyUntil) return true;
        return false;
    }

    // the car waits for its officers, not for ever; true while it stands
    private bool Recalled(Unit car, PlayerFile file, double distance, double now)
    {
        if (car.RecallUntil == 0)
        {
            if (!_surroundings.InVehicle(file.Player) || file.Speed < Rules.CarBustMaxSpeed || distance < RecallRange) return false;
            car.RecallUntil = now + RecallSeconds;
        }
        if (now < car.RecallUntil && StillOut(car)) return true;
        // whoever did not make it stays behind on foot
        foreach (var u in _units)
            if (u.Home == car.Id) u.Home = 0;
        (car.Deployed, car.RecallUntil) = (false, 0);
        return false;
    }

    // straight back to the door; at the car they are in it (the screens play the getting in)
    private void WalkIn(Unit u, Unit car, SimContext context)
    {
        var distance = u.Position.DistanceTo(car.Position);
        if (distance <= InReach)
        {
            u.Active = false;
            return;
        }
        u.Heading = Math.Atan2(car.Position.Y - u.Position.Y, car.Position.X - u.Position.X);
        u.Speed = FootCopSpeed;
        var step = Math.Min(distance - InReach + 0.05, FootCopSpeed * context.Delta);
        u.Position = new WorldPos(u.Position.X + Math.Cos(u.Heading) * step, u.Position.Y + Math.Sin(u.Heading) * step, u.Position.Height);
    }

    /// <summary>PIT-style: a fleeing vehicle is rammed now and then, a two-wheeler far more often.</summary>
    private bool Ramming(Unit u, PlayerFile file, Player player, double distance, bool inVehicle, bool direct, SimContext context)
    {
        if (u.Kind is not (PoliceUnitKind.Patrol or PoliceUnitKind.Interceptor) || !inVehicle || file.Searching || _surroundings.Airborne(file.Player))
        {
            u.RamUntil = 0;
            return false;
        }
        var now = Now(context);
        var random = context.Random;
        if (u.RamUntil > 0)
        {
            var contact = distance <= Rules.RamContact;
            if (!contact && now < u.RamUntil && distance < Rules.RamAbortDistance) return true;
            if (contact) context.Publish(new PoliceRam(file.Player, Math.Max(0, u.Speed - file.Speed), u.Heading));
            u.RamUntil = 0;
            u.RamReadyAt = now + Rules.RamPauseMin + random.NextDouble() * (Rules.RamPauseMax - Rules.RamPauseMin);
            return false;
        }
        if (u.RamReadyAt <= 0) u.RamReadyAt = now + 1 + random.NextDouble() * 3;
        if (!direct || now < u.RamReadyAt || distance > Rules.RamStartDistance || distance < Rules.RamMinDistance || file.Speed < Rules.RamMinSpeed) return false;
        // only from behind
        if ((u.Position.X - player.Position.X) * Math.Cos(file.Direction) + (u.Position.Y - player.Position.Y) * Math.Sin(file.Direction) > 2) return false;
        var light = _surroundings.OnTwoWheels(file.Player);
        var rate = (light ? Rules.RamRateLight : Rules.RamRate) * (file.Stars >= 2 ? 1 : 0.5);
        if (random.NextDouble() > rate * context.Delta) return false;
        u.RamUntil = now + Rules.RamSeconds;
        u.RamBoost = light ? Rules.RamBoostLight : Rules.RamBoost + random.NextDouble() * Rules.RamBoostSpread;
        return true;
    }

    private void Grab(Unit u, PlayerFile file, Player player, SimContext context)
    {
        var now = Now(context);
        if (now < file.GrabReadyAt || file.Speed < Rules.GrabMinSpeed || u.Position.DistanceTo(player.Position) > Rules.GrabReach
            || _surroundings.InVehicle(file.Player)) return;
        file.GrabReadyAt = now + Rules.GrabPause;
        context.Publish(new PlayerStumbled(file.Player));
    }

    // ---- shooting (police.js maybeFire) ----

    private struct Shot
    {
        public bool Active;
        public PlayerId Target;
        public double X, Y, Height, DirX, DirY, Left;
    }

    private readonly Shot[] _shots = new Shot[32];

    private void Fire(Unit u, PlayerFile file, Player player, SimContext context)
    {
        if (file.Stars < Rules.FireStars || file.Searching || !file.Seen || !u.Sees || _surroundings.CannotBeArrested(file.Player)) return;
        if (u.FireIn < 0) u.FireIn = Rules.ShotFirstDelay + context.Random.NextDouble();
        u.FireIn -= context.Delta;
        if (u.FireIn > 0) return;
        var distance = u.Position.DistanceTo(player.Position);
        if (distance > Rules.FireRange || distance < 1) return;
        u.FireIn = Rules.ShotPause + context.Random.NextDouble() * Rules.ShotPauseSpread;
        // through the window on the driver's side, not out of the front bumper
        var (fx, fy) = (Math.Cos(u.Heading), Math.Sin(u.Heading));
        var from = new WorldPos(u.Position.X + fx * Rules.ShotForward + fy * Rules.ShotSide, u.Position.Y + fy * Rules.ShotForward - fx * Rules.ShotSide, player.Position.Height);
        var length = from.DistanceTo(player.Position);
        if (length < 1e-3) return;
        for (var i = 0; i < _shots.Length; i++)
        {
            if (_shots[i].Active) continue;
            _shots[i] = new Shot
            {
                Active = true, Target = file.Player, X = from.X, Y = from.Y, Height = from.Height,
                DirX = (player.Position.X - from.X) / length, DirY = (player.Position.Y - from.Y) / length, Left = Rules.FireRange + 4,
            };
            context.Publish(new PoliceShotFired(file.Player, from, player.Position));
            return;
        }
    }

    private void UpdateShots(SimContext context)
    {
        for (var i = 0; i < _shots.Length; i++)
        {
            ref var shot = ref _shots[i];
            if (!shot.Active) continue;
            var step = Math.Min(shot.Left, Rules.ShotSpeed * context.Delta);
            var from = new WorldPos(shot.X, shot.Y, shot.Height);
            var to = new WorldPos(shot.X + shot.DirX * step, shot.Y + shot.DirY * step, shot.Height);
            (shot.X, shot.Y, shot.Left) = (to.X, to.Y, shot.Left - step);
            if (context.Find(shot.Target) is { Connected: true } player)
            {
                var radius = _surroundings.InVehicle(shot.Target) ? Rules.CarBodyRadius : Rules.BodyRadius;
                if (SegmentDistance(player.Position, from, to) <= radius)
                {
                    shot.Active = false;
                    context.Publish(new PoliceShotHit(shot.Target, Rules.ShotDamage));
                    continue;
                }
            }
            if (shot.Left <= 0 || !_surroundings.SightClear(from, to)) shot.Active = false;
        }
    }

    /// <summary>Where a fleeing vehicle is heading: aim ahead of it, or cut it off (pursuitrules.js).</summary>
    private WorldPos Ahead(Unit u, PlayerFile file, Player player, double distance)
    {
        double ahead;
        if (u.Cutoff && file.Stars >= Settings.CutoffFrom && distance >= 35 && file.Speed >= 6)
            ahead = Math.Min(110, 70 + file.Speed * 2);
        else if (file.Speed > 2)
            ahead = Math.Min(45, file.Speed * Math.Clamp(distance / 30, 0.4, 2.5));
        else return player.Position;
        return new WorldPos(player.Position.X + Math.Cos(file.Direction) * ahead, player.Position.Y + Math.Sin(file.Direction) * ahead, player.Position.Height);
    }

    private static WorldPos SearchPoint(PlayerFile file, SimContext context)
    {
        var angle = context.Random.NextDouble() * Math.Tau;
        if (file.HasHeading && context.Random.NextDouble() < 0.65) angle = file.Heading + (context.Random.NextDouble() - 0.5) * Math.PI;
        var r = Math.Sqrt(context.Random.NextDouble()) * file.SearchRadius;
        return new WorldPos(file.SearchCenter.X + Math.Cos(angle) * r, file.SearchCenter.Y + Math.Sin(angle) * r, file.SearchCenter.Height);
    }

    private const double TurnCircle = 4.5;

    private WorldPos Waypoint(Unit u, WorldPos goal, Access mode, SimContext context)
    {
        u.RouteTimer -= context.Delta;
        if (u.RouteTimer <= 0 || u.RouteAt >= u.RouteCount)
        {
            // spread over ticks, so the units do not all plan in the same one
            u.RouteTimer = 1 + u.Id % 8 * context.Delta;
            var from = _router!.Nearest(u.Position.X, u.Position.Y, mode);
            var to = _router.Nearest(goal.X, goal.Y, mode);
            u.RouteCount = from < 0 || to < 0 ? 0 : _router.Route(from, to, mode, u.Route);
            u.RouteAt = 0;
            // the nearest node can lie behind the unit: do not turn back for it
            if (u.RouteCount > 1)
            {
                var (first, second) = (_router.Node(u.Route[0]), _router.Node(u.Route[1]));
                var next = new WorldPos(second.X, second.Y, u.Position.Height);
                if (u.Position.DistanceTo(next) <= new WorldPos(first.X, first.Y, next.Height).DistanceTo(next) + 0.1) u.RouteAt = 1;
            }
        }
        while (u.RouteAt < u.RouteCount)
        {
            var p = _router!.Node(u.Route[u.RouteAt]);
            var at = new WorldPos(p.X, p.Y, u.Position.Height);
            // a car turns in before the corner
            if (u.Position.DistanceTo(at) > (mode == Access.Car ? TurnCircle : 1)) return at;
            u.RouteAt++;
        }
        return goal;
    }

    private void UpdateHelicopter(Unit u, PlayerFile file, Player player, SimContext context)
    {
        if (file.Stars < Rules.HeliFrom)
        {
            u.Active = false;
            return;
        }
        // the position is the searchlight spot on the ground
        var goal = player.Position;
        if (file.Searching)
        {
            var sweep = Now(context) * 0.7;
            var r = file.SearchRadius * (0.35 + 0.3 * Math.Sin(sweep * 0.6));
            goal = new WorldPos(file.SearchCenter.X + Math.Cos(sweep) * r, file.SearchCenter.Y + Math.Sin(sweep) * r);
        }
        var distance = u.Position.DistanceTo(goal);
        // flying in is quick, the spot itself creeps
        var speed = distance > 50 ? 26 : HeliSpotSpeed;
        var step = Math.Min(distance, speed * context.Delta);
        if (step > 1e-6)
        {
            u.Heading = Math.Atan2(goal.Y - u.Position.Y, goal.X - u.Position.X);
            u.Position = new WorldPos(u.Position.X + Math.Cos(u.Heading) * step, u.Position.Y + Math.Sin(u.Heading) * step, u.Position.Height);
        }
        u.Speed = step / context.Delta;
        u.Sees = Sees(u, player.Position);
    }
}
