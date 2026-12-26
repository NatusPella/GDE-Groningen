using System.Text.Json.Nodes;
using Gde.Core;
using Rules = Gde.Interiors.BurglaryRules;

namespace Gde.Interiors;

/// <summary>
/// Entering homes and burglary (inbraak.js, inbraaktas.js, inbraakburen.js, inbraakuitkijklive.js). An opened door, a knocked
/// down resident and emptied loot spots are shared; the resident's attention, the loot, the police and the reputation are
/// per player. No player has extra rights.
/// </summary>
public sealed class BurglarySystem(IWallet wallet, IInteriorSurroundings surroundings) : ISystem
{
    private readonly List<HomeState> _homes = []; // oldest first
    private readonly List<Burglar> _burglars = [];

    public string Key => "burglary";

    // ---- what others may ask ----

    public bool IsBrokenOpen(uint seed) => State(seed) is { Open: true };
    public bool IsResidentDown(uint seed) => State(seed) is { Down: true };
    public bool IsLootTaken(uint seed, int spot) => State(seed) is { } s && (s.Taken & (1 << spot)) != 0;
    public uint? HomeOf(PlayerId player) => Find(player)?.Inside?.State.Home.Seed;
    public int BagCount(PlayerId player) => Find(player)?.Bag.Count ?? 0;

    public long BagValue(PlayerId player)
    {
        long total = 0;
        if (Find(player) is { } b)
            foreach (var item in b.Bag) total += item.Value;
        return total;
    }

    public ResidentView? Meter(PlayerId player)
    {
        if (Find(player)?.Inside is not { State.Open: true } v) return null;
        var r = v.Resident;
        if (r.Phase is ResidentPhase.Away or ResidentPhase.Down or ResidentPhase.Settled) return null;
        return new ResidentView(r.Phase, Math.Clamp(r.Noticed / Rules.ReactionSeconds, 0, 1),
            r.Phase == ResidentPhase.Asleep ? Math.Clamp(r.Sleep, 0, 1) : 0,
            r.Phase == ResidentPhase.Calling ? Math.Max(0, r.CallLeft) : 0, Math.Clamp(r.Alert / 6, 0, 1));
    }

    public Lockpick? Picking(PlayerId player)
    {
        if (Find(player) is not { } b) return null;
        foreach (var v in b.Visits)
            if (v.Pick.Active) return v.Pick;
        return null;
    }

    // ---- state ----

    private HomeState? State(uint seed)
    {
        for (var i = 0; i < _homes.Count; i++)
            if (_homes[i].Home.Seed == seed) return _homes[i];
        return null;
    }

    private Burglar? Find(PlayerId player)
    {
        for (var i = 0; i < _burglars.Count; i++)
            if (_burglars[i].Player == player) return _burglars[i];
        return null;
    }

    private Burglar Burglar(PlayerId player)
    {
        var b = Find(player);
        if (b is null) _burglars.Add(b = new Burglar(player));
        return b;
    }

    private Visit? Visit(Burglar b, uint seed)
    {
        if (b.At(seed) is { } known) return known;
        if (!surroundings.TryHome(seed, out var home)) return null;
        var state = State(seed);
        if (state is null) _homes.Add(state = new HomeState { Home = home });
        var visit = new Visit { State = state, Resident = Resident.At(seed, surroundings.Hour) };
        if (home.Empty) (visit.Resident.Phase, visit.Resident.Sleeper) = (ResidentPhase.Away, false);
        if (state.Down) visit.Resident.KnockDown();
        b.Visits.Add(visit);
        return visit;
    }

    private static double Now(SimContext context) => context.Tick * context.Delta;
    private double GameHours() => surroundings.Day * 24 + surroundings.Hour;

    // ---- commands ----

    public void Handle(ICommand command, SimContext context)
    {
        if (command is not (KickDoorCommand or PickLockCommand or ShootLockCommand or RingBellCommand or InspectDoorCommand
            or EnterHomeCommand or LeaveHomeCommand or SneakCommand or TakeLootCommand or TalkToResidentCommand or LookoutCommand)) return;
        if (context.Find(command.Player) is not { } player) return;
        var b = Burglar(player.Id);
        switch (command)
        {
            case KickDoorCommand kick: Kick(b, player, kick.Seed, context); break;
            case PickLockCommand pick: Pick(b, player, pick.Seed, context); break;
            case ShootLockCommand shot: Shoot(b, player, shot.Seed, context); break;
            case RingBellCommand ring: Ring(b, player, ring.Seed, context); break;
            case InspectDoorCommand look: Inspect(b, player, look.Seed, context); break;
            case EnterHomeCommand enter: Enter(b, player, enter.Seed, context); break;
            case LeaveHomeCommand: b.Inside = null; break;
            case SneakCommand sneak: b.Sneaking = sneak.Sneaking; break;
            case TakeLootCommand take: Take(b, take.Spot, context); break;
            case TalkToResidentCommand: Talk(b, context); break;
            case LookoutCommand lookout: Lookout(b, player, lookout.Warn, context); break;
        }
    }

    /// <summary>A door that can still be forced by this player: not broken open, not protected, within reach.</summary>
    private Visit? AtShutDoor(Burglar b, Player player, uint seed, double reach)
    {
        if (surroundings.IsProtected(seed) || State(seed) is { Open: true }) return null;
        if (!surroundings.TryHome(seed, out var home) || player.Position.DistanceTo(home.Door) >= reach) return null;
        return Visit(b, seed);
    }

    private void Kick(Burglar b, Player player, uint seed, SimContext context)
    {
        // the doors in a corridor can only be picked
        if (AtShutDoor(b, player, seed, Rules.DoorReach) is not { State.Home.Apartment: false } v) return;
        if (Now(context) - v.KickAt <= Rules.KickInterval) return;
        v.KickAt = Now(context);
        var attempt = v.Kicks++;
        Bang(b, v, Rules.KickNoise, EntryMethod.Kick, context);
        if (InteriorHash.Hash01(seed, 300 + attempt) < Rules.KickChance(attempt)) Open(b, v, player, EntryMethod.Kick, context);
        else context.Publish(new InteriorNotice(b.Player, InteriorText.KickMiss));
    }

    private void Shoot(Burglar b, Player player, uint seed, SimContext context)
    {
        if (!surroundings.HasGun(b.Player)) return;
        if (AtShutDoor(b, player, seed, Rules.ShotRange) is not { State.Home.Apartment: false } v) return;
        var door = v.State.Home.Door;
        var off = player.Heading - Math.Atan2(door.Y - player.Position.Y, door.X - player.Position.X);
        if (Math.Abs(Math.Atan2(Math.Sin(off), Math.Cos(off))) >= Rules.ShotCone) return;
        Bang(b, v, Rules.ShotNoise, EntryMethod.Shot, context);
        v.Kicks++;
        Open(b, v, player, EntryMethod.Shot, context);
    }

    private void Bang(Burglar b, Visit v, double noise, EntryMethod method, SimContext context)
    {
        v.Noise = Math.Max(v.Noise, noise);
        v.Loud = true;
        if (Rules.NeighboursHear(method, InteriorHash.Hash01(v.State.Home.Seed, 500 + v.Kicks)))
            context.Publish(new BurglaryNoise(b.Player, v.State.Home.Door));
    }

    private void Pick(Burglar b, Player player, uint seed, SimContext context)
    {
        if (!surroundings.TryHome(seed, out var home)) return;
        var reach = home.Apartment ? Rules.ApartmentReach : Rules.DoorReach;
        if (AtShutDoor(b, player, seed, reach) is not { PickBroken: false } v) return;
        if (!v.Pick.Active)
        {
            v.Pick = Lockpick.Start(home.Apartment ? seed : unchecked(seed + (uint)v.Kicks));
            return;
        }
        var hit = v.Pick.Press();
        if (!home.Apartment) v.Noise = Math.Max(v.Noise, Rules.LockpickNoise);
        if (v.Pick.Opened) Open(b, v, player, EntryMethod.Lockpick, context);
        else if (v.Pick.Broken)
        {
            v.PickBroken = true;
            v.Pick = default;
            context.Publish(new InteriorNotice(b.Player, InteriorText.PickBroken));
        }
        else context.Publish(new InteriorNotice(b.Player, hit ? InteriorText.PickHit : InteriorText.PickMiss));
    }

    private void Open(Burglar b, Visit v, Player player, EntryMethod method, SimContext context)
    {
        var state = v.State;
        var seed = state.Home.Seed;
        state.Open = true;
        v.Pick = default;
        (v.OpenedAt, v.OpenedFrom) = (Now(context), player.Position);
        // the list of open homes is bounded: the oldest one is shut again
        var open = 0;
        foreach (var h in _homes)
            if (h.Open) open++;
        foreach (var h in _homes)
        {
            if (open <= Rules.MaxOpenHomes) break;
            if (h.Open && h != state) (h.Open, open) = (false, open - 1);
        }
        var text = method switch { EntryMethod.Kick => InteriorText.KickOpen, EntryMethod.Shot => InteriorText.ShotOpen, _ => InteriorText.PickOpen };
        context.Publish(new InteriorNotice(b.Player, text));
        if (b.WaryUntil.TryGetValue(seed, out var until) && GameHours() < until && !state.Down)
        {
            v.Resident.Wake();
            context.Publish(new InteriorNotice(b.Player, InteriorText.WaryHome));
        }
        context.Publish(new HomeBrokenInto(b.Player, seed, method));
    }

    private void Ring(Burglar b, Player player, uint seed, SimContext context)
    {
        if (!surroundings.TryHome(seed, out var home) || !home.Apartment) return;
        if (player.Position.DistanceTo(home.Door) >= Rules.DoorReach || Visit(b, seed) is not { } v) return;
        v.AskedIn = true;
        var access = Access(v, b.Player);
        var text = access == DoorAccess.Refused && v.Rang % 2 == 1 ? FlatRules.BellLine(seed, home.Number, v.Rang) : InteriorText.Access(access);
        v.Rang++;
        context.Publish(new InteriorNotice(b.Player, text));
    }

    private DoorAccess Access(Visit v, PlayerId player) => FlatRules.Access(v.State.Home.Seed, surroundings.Hour,
        surroundings.IsProtected(v.State.Home.Seed), surroundings.AlwaysOpen(v.State.Home.Seed, player), v.AskedIn);

    private void Inspect(Burglar b, Player player, uint seed, SimContext context)
    {
        if (surroundings.IsProtected(seed) || State(seed) is { Open: true }) return;
        if (!surroundings.TryHome(seed, out var home) || player.Position.DistanceTo(home.Door) >= 6) return;
        if (Visit(b, seed) is not { Looked: false } v) return;
        v.Looked = true;
        var (line, _) = Rules.DoorSignal(seed, surroundings.Hour, v.Resident.Phase, v.Resident.Sleeper);
        context.Publish(new InteriorNotice(b.Player, line));
    }

    private void Enter(Burglar b, Player player, uint seed, SimContext context)
    {
        if (!surroundings.TryHome(seed, out var home) || player.Position.DistanceTo(home.Door) >= Rules.DoorReach) return;
        if (Visit(b, seed) is not { } v) return;
        var open = v.State.Open || surroundings.IsProtected(seed) || surroundings.AlwaysOpen(seed, b.Player)
            || (home.Apartment ? FlatRules.Lets(Access(v, b.Player)) : HomeRules.IsOpen(seed));
        if (open) b.Inside = v;
        else context.Publish(new InteriorNotice(b.Player, HomeRules.LockedLine(seed)));
    }

    private void Take(Burglar b, int spot, SimContext context)
    {
        if (b.Inside is not { State.Open: true } v) return;
        var seed = v.State.Home.Seed;
        if (surroundings.IsProtected(seed) || spot < 0 || spot >= Rules.LootCount(seed)) return;
        void Say(TextKey text) => context.Publish(new InteriorNotice(b.Player, text));
        if ((v.State.Taken & (1 << spot)) != 0) { Say(InteriorText.Empty); return; }
        if (v.Resident.Phase == ResidentPhase.Settled) { Say(InteriorText.Agreed); return; }
        if (b.LootDay != surroundings.Day) (b.LootDay, b.LootToday) = (surroundings.Day, 0);
        if (b.LootToday >= Rules.LootPerDay) { Say(InteriorText.Wary); return; }
        if (b.Bag.Count >= Rules.BagSize) { Say(InteriorText.BagFull); return; }

        var clean = Rules.IsCleanJob(v.Loud, v.Seen, v.Resident.Phase);
        var item = Rules.Loot(seed, spot);
        var value = Rules.LootValue(item.Value, clean);
        v.State.Taken |= 1 << spot;
        v.TakenValue += value;
        b.LootToday++;
        b.Bag.Add(new BagItem { Value = value, Clean = clean });
        b.BagDoor = v.State.Home.Door;
        b.WaryUntil[seed] = GameHours() + Rules.WaryHours(v.Loud, v.Seen);
        context.Publish(new InteriorNotice(b.Player, clean ? InteriorText.LootClean : InteriorText.Loot, value, item.Name));
        context.Publish(new LootTaken(b.Player, seed, spot, value));
    }

    private void Talk(Burglar b, SimContext context)
    {
        if (b.Inside is not { State.Open: true } v || !v.Resident.CanTalk) return;
        var seed = v.State.Home.Seed;
        var fee = Rules.Fee(seed, v.TakenValue);
        if (!wallet.TrySpend(b.Player, fee, InteriorText.FineReason, context))
        {
            context.Publish(new InteriorNotice(b.Player, InteriorText.TalkShort, fee));
            return;
        }
        v.Resident.Phase = ResidentPhase.Settled;
        (v.Resident.CallLeft, v.Resident.Noticed, v.Resident.Alert) = (0, 0, 0);
        context.Publish(new InteriorNotice(b.Player, Rules.TalkLine(seed), fee));
        var reputation = Rules.TalkReputation(Rules.TypeOf(seed));
        if (reputation != 0) context.Publish(new ReputationHit(b.Player, reputation));
    }

    private void Lookout(Burglar b, Player player, bool warn, SimContext context)
    {
        var now = Now(context);
        if (now - b.LookoutAt < Rules.LookoutCooldown) return;
        var any = false;
        foreach (var h in _homes) any |= h.Open;
        if (!any)
        {
            context.Publish(new InteriorNotice(b.Player, InteriorText.NothingToWatch));
            return;
        }
        b.LookoutAt = now;
        var reached = 0;
        foreach (var other in _burglars)
        {
            if (other == b || context.Find(other.Player) is not { Connected: true } burglar) continue;
            // the last home this player broke into, while it counts as being busy there
            Visit? busy = null;
            foreach (var v in other.Visits)
                if (now - v.OpenedAt <= Rules.LookoutValid && (busy is null || v.OpenedAt > busy.OpenedAt)) busy = v;
            if (busy is null) continue;
            if (Math.Min(burglar.Position.DistanceTo(player.Position), busy.OpenedFrom.DistanceTo(player.Position)) > Rules.LookoutReach) continue;
            reached++;
            var phase = busy.Resident.Phase;
            if (warn)
                context.Publish(new InteriorNotice(other.Player, phase is ResidentPhase.Awake or ResidentPhase.Calling ? InteriorText.WarnAwake : InteriorText.WarnSafe));
            else if (phase is ResidentPhase.Asleep or ResidentPhase.Awake)
            {
                (busy.Resident.Distracted, busy.Resident.Noticed) = (Rules.DistractSeconds, 0);
                context.Publish(new InteriorNotice(other.Player, InteriorText.Distracted));
            }
            else if (phase == ResidentPhase.Calling) context.Publish(new InteriorNotice(other.Player, InteriorText.TooLate));
        }
        context.Publish(new InteriorNotice(b.Player, reached > 0 ? InteriorText.Sent : InteriorText.NobodyNear));
    }

    // ---- the fixed step: nothing here allocates unless something happens ----

    public void Tick(SimContext context)
    {
        for (var i = 0; i < _burglars.Count; i++)
        {
            var b = _burglars[i];
            if (context.Find(b.Player) is not { Connected: true } player)
            {
                b.Observed = false;
                continue;
            }
            var speed = b.Observed ? b.Previous.DistanceTo(player.Position) / context.Delta : 0;
            (b.Previous, b.Observed) = (player.Position, true);
            if (b.Inside is { } inside && player.Position.DistanceTo(inside.State.Home.Door) > Rules.LeaveDistance) b.Inside = null;
            for (var j = 0; j < b.Visits.Count; j++)
                TickVisit(b, b.Visits[j], player, speed > 0.3 && speed < 50, context);
            DeliverBag(b, player, context);
        }
    }

    private void TickVisit(Burglar b, Visit v, Player player, bool moving, SimContext context)
    {
        var home = v.State.Home;
        var toDoor = player.Position.DistanceTo(home.Door);
        if (v.Pick.Active)
        {
            if (v.State.Open || toDoor > (home.Apartment ? Rules.ApartmentAbandon : Rules.PickAbandon)) v.Pick = default;
            else v.Pick.Tick(context.Delta);
        }
        // a broken pick in a corridor is forgotten once you walk off
        if (v.PickBroken && home.Apartment && toDoor > Rules.ApartmentAbandon) v.PickBroken = false;

        if (v.State.Down && !v.ToldDown && v.Resident.Phase != ResidentPhase.Away)
        {
            v.ToldDown = true;
            v.Resident.KnockDown();
            if (v.Resident.Phase == ResidentPhase.Down) context.Publish(new InteriorNotice(b.Player, InteriorText.Down));
        }
        var noise = v.Noise;
        v.Noise = 0;
        var inside = b.Inside == v;
        if (noise <= 0 && !v.State.Open) return;
        var distance = player.Position.DistanceTo(home.ResidentSpot);
        if (distance > Rules.LiveRange && v.Resident.Phase != ResidentPhase.Calling) return;
        var sight = inside && distance < Rules.ResidentSight && surroundings.SightClear(home.ResidentSpot, player.Position);
        var happened = v.Resident.Tick(noise, distance, sight, inside && moving, b.Sneaking, context.Delta);
        if (happened == ResidentEvents.None) return;
        if ((happened & ResidentEvents.Woke) != 0) context.Publish(new InteriorNotice(b.Player, InteriorText.Woke));
        if ((happened & ResidentEvents.Saw) != 0)
        {
            v.Seen = true;
            context.Publish(new InteriorNotice(b.Player, InteriorText.Saw));
        }
        if ((happened & ResidentEvents.Calls) != 0)
        {
            context.Publish(new InteriorNotice(b.Player, InteriorText.Calls));
            context.Publish(new InteriorNotice(b.Player, InteriorText.TalkOffer, Rules.Fee(home.Seed, v.TakenValue)));
        }
        if ((happened & ResidentEvents.Police) != 0)
        {
            context.Publish(new InteriorNotice(b.Player, InteriorText.Police));
            context.Publish(new CrimeCommitted(b.Player, CrimeKind.Burglary, home.Door));
            Recognised(b, home, context);
        }
    }

    /// <summary>The neighbours know you better every time you are found out in the same neighbourhood.</summary>
    private static void Recognised(Burglar b, in Home home, SimContext context)
    {
        var x = (int)Math.Floor(home.Door.X / Rules.NeighbourCell);
        var y = (int)Math.Floor(home.Door.Y / Rules.NeighbourCell);
        var now = Now(context);
        Neighbourhood? hood = null;
        foreach (var n in b.Neighbourhoods)
            if (n.X == x && n.Y == y) hood = n;
        if (hood is not null) b.Neighbourhoods.Remove(hood);
        if (hood is null || now - hood.At > Rules.NeighbourMemory) hood = new Neighbourhood { X = x, Y = y, At = now };
        b.Neighbourhoods.Add(hood);
        if (b.Neighbourhoods.Count > Rules.NeighbourMax) b.Neighbourhoods.RemoveAt(0);
        if (hood.Homes.Contains(home.Seed)) return;
        hood.Homes.Add(home.Seed);
        hood.Times++;
        hood.At = now;
        var type = Rules.TypeOf(home.Seed);
        var text = hood.Times <= 1 ? InteriorText.NeighboursFirst : type == NeighbourType.StreetApp ? InteriorText.NeighboursApp : InteriorText.NeighboursAgain;
        context.Publish(new InteriorNotice(b.Player, text, Count: hood.Times));
        context.Publish(new ReputationHit(b.Player, Rules.NeighbourDent(hood.Times, type)));
    }

    private void DeliverBag(Burglar b, Player player, SimContext context)
    {
        if (b.Bag.Count == 0 || b.Inside is not null || player.Position.DistanceTo(b.BagDoor) < Rules.BagDistance || surroundings.Wanted(b.Player)) return;
        long total = 0;
        foreach (var item in b.Bag) total += item.Value;
        var count = b.Bag.Count;
        b.Bag.Clear();
        wallet.Earn(b.Player, total, InteriorText.EarnReason, context);
        context.Publish(new InteriorNotice(b.Player, InteriorText.BagSafe, total, Count: count));
    }

    // ---- events ----

    public void On(IEvent happened, SimContext context)
    {
        switch (happened)
        {
            case ResidentHit hit when State(hit.Seed) is { Open: true } state:
                state.Down = true;
                if (Find(hit.By)?.At(hit.Seed) is { } v) v.Noise = Math.Max(v.Noise, Rules.HitNoise);
                break;
            case BurglarCaught caught when Find(caught.Player) is { } b:
                b.Inside = null;
                if (b.Bag.Count == 0) break;
                long lost = 0;
                foreach (var item in b.Bag) lost += item.Value;
                b.Bag.Clear();
                context.Publish(new InteriorNotice(b.Player, InteriorText.BagLost, lost));
                break;
            case PlayerLeft left when Find(left.Player) is { } gone:
                // the lock is let go; bag, resident and memory wait for the player to come back
                foreach (var visit in gone.Visits) visit.Pick = default;
                break;
        }
    }

    // ---- save ----

    public JsonNode Save()
    {
        var homes = new JsonArray();
        foreach (var h in _homes)
        {
            var d = h.Home;
            homes.Add(new JsonObject
            {
                ["seed"] = d.Seed, ["doorX"] = d.Door.X, ["doorY"] = d.Door.Y, ["spotX"] = d.ResidentSpot.X, ["spotY"] = d.ResidentSpot.Y,
                ["apartment"] = d.Apartment, ["empty"] = d.Empty, ["floor"] = d.Floor, ["number"] = d.Number,
                ["open"] = h.Open, ["down"] = h.Down, ["taken"] = h.Taken,
            });
        }
        var burglars = new JsonArray();
        foreach (var b in _burglars) burglars.Add(b.Save());
        return new JsonObject { ["homes"] = homes, ["burglars"] = burglars };
    }

    public void Load(JsonNode data)
    {
        _homes.Clear();
        _burglars.Clear();
        foreach (var node in data["homes"]!.AsArray())
        {
            var h = node!;
            double Number(string name) => h[name]!.GetValue<double>();
            _homes.Add(new HomeState
            {
                Home = new Home(h["seed"]!.GetValue<uint>(), new WorldPos(Number("doorX"), Number("doorY")),
                    new WorldPos(Number("spotX"), Number("spotY")), h["apartment"]!.GetValue<bool>(), h["empty"]!.GetValue<bool>(),
                    h["floor"]!.GetValue<int>(), h["number"]!.GetValue<int>()),
                Open = h["open"]!.GetValue<bool>(), Down = h["down"]!.GetValue<bool>(), Taken = h["taken"]!.GetValue<int>(),
            });
        }
        foreach (var b in data["burglars"]!.AsArray()) _burglars.Add(Interiors.Burglar.Load(b!, State));
    }
}
