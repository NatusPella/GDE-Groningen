using System.Text.Json.Nodes;
using Gde.Core;
using Gde.Economy;
using Gde.Police;
using Gde.Progress;
using Gde.Story;
using Gde.Vehicles;

namespace Gde.Game;

/// <summary>Where the garage records, the vehicles in the world and what the game earns a player meet.</summary>
public sealed partial class GameSession
{
    public OwnedVehicleSystem Owned { get; private set; } = null!;

    private void AddOwnedVehicles()
    {
        // story steps of game/js/shops.js VEHICLE_UNLOCKS; the two achievements only count when earned in this save
        var steps = Gate.Data.Vehicles;
        Economy.Garage.Earned = (player, unlock) => unlock == "buschauffeur"
            ? Economy.Career.JobLevel(player, "bus") >= 2
            : steps.TryGetValue(unlock, out var step) && (Story.IsDone(player, step) || Cheating.AllOpen);
        Economy.Garage.PaintRefused = PaintRefused;
        Economy.Garage.SpecOf = id => Vehicles.Find(id)?.Spec.Id;
        Owned = new OwnedVehicleSystem(this, steps);
        Simulation.Add(Owned);
        Vehicles.Guarded = Guarded;
        Economy.Garage.AtHome = at => HomeGaragePlan.Inside(at.X, at.Y);
        Simulation.Add(new HomeGarageStock(this));
    }

    // the own vehicle of a passive player, and the one a passive player sits in, cannot be shot or blown up by others
    private bool Guarded(PlayerId? attacker, Vehicle v)
    {
        // alone there are no others: then a chain of explosions does what it always did
        if (attacker is null && Simulation.Players.Count(p => p.Connected) < 2) return false;
        if (Owned.OwnerOf(v.Id) is { } owner && owner != attacker && Combat.View(owner).Passive) return true;
        foreach (var seat in v.Occupants)
            if (seat is { } rider && rider != attacker && Combat.View(rider).Passive) return true;
        return false;
    }

    private TextKey? PaintRefused(PlayerId player, string paint)
    {
        if (CollectionRewards.Rewards.Any(r => r.Kind == "lak" && r.Value == paint)
            && !CollectionRewards.Rewards.Any(r => r.Kind == "lak" && r.Value == paint && CollectionRewards.Has(player, r.Id)))
            return Texts.PaintLocked;
        if (Police.Status(player).Stars == 0 || Simulation.Find(player) is not { } who) return null;
        if (Police.Watching(who.Position)) return Texts.PaintWatched;
        return Police.PaintBoothCooling(player, new SimContext(Simulation)) ? Texts.PaintCooling : null;
    }

    /// <summary>
    /// Keeps the books of a bought vehicle in step with the one in the world (damage, parking, upgrades), counts the
    /// kilometres that bring experience, announces what was earned and takes stolen vehicles to the pawn shop.
    /// </summary>
    public sealed class OwnedVehicleSystem(GameSession session, IReadOnlyDictionary<string, string> unlockSteps) : ISystem
    {
        private const double PawnReach = 30, CounterReach = 8;
        private const int DistanceEvery = 60;

        /// <summary>World vehicle to the player whose record it is.</summary>
        private readonly Dictionary<long, PlayerId> _mine = [];

        public string Key => "game.owned";

        private VehicleSystem Vehicles => session.Vehicles;
        private GarageSystem Garage => session.Economy.Garage;

        public PlayerId? OwnerOf(EntityId vehicle) => _mine.TryGetValue(vehicle.Value, out var p) ? p : null;

        /// <summary>A stolen vehicle of this player that the pawn shop would take from here.</summary>
        public bool CanPawn(PlayerId player, Vehicle v, WorldPos from) =>
            v.StolenBy == player && !v.Wrecked && !v.Disabled && v.Spec.Family != VehicleFamily.Boat && v.Towing is null && v.TowedBy is null
            && Array.TrueForAll(v.Occupants, o => o is null) && from.DistanceTo(v.Position) <= PawnReach;

        public void Tick(SimContext context)
        {
            Starters(context);
            if (context.Tick % DistanceEvery != 0) return;
            var list = Vehicles.Vehicles;
            for (var i = 0; i < list.Count; i++)
            {
                var v = list[i];
                var trade = v.Spec.Family switch { VehicleFamily.Bus => "bus", VehicleFamily.Boat => "water", _ => null };
                if (trade is null || v.Driver is not { } driver || Math.Abs(v.Speed) < 0.5 || context.Find(driver) is not { Connected: true }) continue;
                context.Publish(new DistanceTravelled(driver, trade, Math.Abs(v.Speed) * DistanceEvery * context.Delta));
            }
        }

        // new games, older saves and a guest who joins: everybody has the car of the story
        private void Starters(SimContext context)
        {
            var players = context.Players;
            for (var i = 0; i < players.Count; i++)
                if (players[i].Connected && Garage.GiveStarters(players[i].Id)) Claim(players[i].Id, context);
        }

        // the one already standing around becomes theirs, so that no second one appears beside it
        private void Claim(PlayerId player, SimContext context)
        {
            var list = Vehicles.Vehicles;
            for (var i = 0; i < list.Count; i++)
            {
                var v = list[i];
                if (Garage.Find(player, v.Spec.Id) is null || session.Economy.Catalog.Vehicles.GetValueOrDefault(v.Spec.Id) is not { Starter: true }
                    || _mine.ContainsKey(v.Id.Value) || v.StolenBy is not null || v.Wrecked || session.StoryWorld.IsMissionVehicle(v.Id)) continue;
                _mine[v.Id.Value] = player;
                if (!HomeGaragePlan.Inside(v.Position.X, v.Position.Y)) context.Publish(new VehicleParked(player, v.Spec.Id, v.Position));
                return;
            }
        }

        // a player has one of each: where the new one is put, the old empty one goes
        private void Replace(PlayerId player, Vehicle placed)
        {
            foreach (var (entity, owner) in _mine.ToArray())
                if (owner == player && entity != placed.Id.Value && Vehicles.Find(new EntityId(entity)) is { } v && v.Spec.Id == placed.Spec.Id
                    && Array.TrueForAll(v.Occupants, o => o is null))
                {
                    _mine.Remove(entity);
                    Vehicles.Remove(v.Id);
                }
        }

        public void Handle(ICommand command, SimContext context)
        {
            if (command is SellStolenVehicleCommand sell) Pawn(sell, context);
        }

        private void Pawn(SellStolenVehicleCommand c, SimContext context)
        {
            if (context.Find(c.Player) is not { } player || Vehicles.Find(new EntityId(c.Vehicle)) is not { } v) return;
            if (!CanPawn(c.Player, v, player.Position)
                || session.PlaceCatalog.ShopAt(player.Position.X, player.Position.Y, CounterReach) is not { Sub: "pand" })
            {
                context.Publish(new Refused(c.Player, Texts.NotOwned));
                return;
            }
            if (!Garage.CanPawn(c.Player, context))
            {
                context.Publish(new Refused(c.Player, Texts.PawnLimit));
                return;
            }
            var resale = ResaleClass(v.Spec);
            Vehicles.Remove(v.Id);
            context.Publish(new StolenVehiclePawned(c.Player, resale));
            // a police car does not go unnoticed
            if (resale == "police") context.Publish(new StoryWanted(c.Player, 2));
        }

        /// <summary>The price classes of economy.js PAWN_RESALE.</summary>
        public static string ResaleClass(VehicleSpec spec) => spec.Id switch
        {
            "politie" or "achtervolger" or "surveillant" => "police",
            "escapade" => "escort",
            "fatbike" => "fatbike",
            "mug" or "knakker" or "pienter" or "roestbak" => "hatch",
            "statig" or "kanselier" or "regent" or "taxi" or "nachtbraker" => "sedan",
            "koopman" or "stationair" or "landjonker" or "borgheer" => "wagon",
            "klusbus" or "klusbus-ladders" or "pakezel" or "bezorgbus" or "wendbus" or "laadbak" or "akkerbaas" => "van",
            "wervelwind" or "raket" => "sport",
            _ => spec.Family switch
            {
                VehicleFamily.Bicycle => "bike",
                VehicleFamily.Scooter or VehicleFamily.Motorcycle => "scooter",
                _ => "other",
            },
        };

        public void On(IEvent happened, SimContext context)
        {
            switch (happened)
            {
                case VehicleEntered { Seat: 0 } e when Vehicles.Find(e.Vehicle) is { StolenBy: null, Lent: false } v && Garage.Find(e.Player, v.Spec.Id) is { Lost: false }:
                    _mine[v.Id.Value] = e.Player;
                    Upgrade(e.Player, v);
                    break;
                case VehiclePlaced p when Vehicles.Find(p.Entity) is { } v && Garage.Find(p.Player, v.Spec.Id) is { } record:
                    Replace(p.Player, v);
                    _mine[v.Id.Value] = p.Player;
                    (v.Health, v.FlatTyre) = (Math.Max(1, record.Health), record.FlatTyre);
                    if (record.Paint > 0) v.Paint = record.Paint;
                    Upgrade(p.Player, v);
                    break;
                case VehicleExited e when OwnerOf(e.Vehicle) is { } owner && Vehicles.Find(e.Vehicle) is { } v:
                    context.Publish(new VehicleParked(owner, v.Spec.Id, v.Position));
                    Damaged(v.Id, context);
                    break;
                case VehicleImpact e: Damaged(e.Vehicle, context); break;
                case TyrePunctured e: Damaged(e.Vehicle, context); break;
                case VehicleDisabled e: Damaged(e.Vehicle, context); break;
                case VehicleWrecked e: Damaged(e.Vehicle, context); break;
                case ItemBought e: Reupgrade(e.Player); break;
                // a new colour stays with the vehicle, also when it is brought again
                case VehicleResprayed e when Vehicles.VehicleOf(e.Player) is { Lent: false } v && Garage.Find(e.Player, v.Spec.Id) is { } record:
                    if (Gde.Vehicles.TrafficLooks.ShopPaint(e.Paint) is > 0 and var colour) record.Paint = colour;
                    break;
                case VehicleRepaired e: Mend(e.Player, e.Vehicle); break;
                case VehicleRemoved e: Drop(e.Player, e.Vehicle); break;
                case StepCompleted e:
                    foreach (var (unlock, step) in unlockSteps)
                        if (step == e.Step) Announce(e.Player, unlock, context);
                    break;
                case AchievementUnlocked { Id: "ontsnapt_5" } e: Announce(e.Player, "ontsnapt", context); break;
                case AchievementUnlocked { Id: "ster_5" } e: Announce(e.Player, "vijfsterren", context); break;
                case JobPaid e when session.Economy.Career.JobLevel(e.Player, "bus") >= 2: Announce(e.Player, "buschauffeur", context); break;
            }
        }

        private void Announce(PlayerId player, string unlock, SimContext context)
        {
            if (!Garage.Announced(player, unlock)) context.Publish(new UnlockEarned(player, unlock));
        }

        private void Damaged(EntityId id, SimContext context)
        {
            if (OwnerOf(id) is not { } owner || Vehicles.Find(id) is not { } v || Garage.Find(owner, v.Spec.Id) is null) return;
            var health = (int)Math.Round(v.Health);
            context.Publish(new VehicleDamaged(owner, v.Spec.Id, health, Math.Clamp((100 - health) / 25, 0, 3), v.FlatTyre, v.Wrecked));
        }

        // separate methods: a lambda in On would make an object for every event that passes
        private void Reupgrade(PlayerId player) => Each(player, null, v => Upgrade(player, v));

        private void Mend(PlayerId player, string spec) => Each(player, spec, v => Vehicles.Repair(v.Id));

        private void Drop(PlayerId player, string spec) => Each(player, spec, v =>
        {
            _mine.Remove(v.Id.Value);
            if (Array.TrueForAll(v.Occupants, o => o is null)) Vehicles.Remove(v.Id);
            else Vehicles.SetBoost(v, DriveBoost.None);
        });

        private void Each(PlayerId player, string? spec, Action<Vehicle> act)
        {
            foreach (var (entity, owner) in _mine.ToArray())
                if (owner == player && Vehicles.Find(new EntityId(entity)) is { } v && (spec is null || v.Spec.Id == spec))
                    act(v);
        }

        private void Upgrade(PlayerId player, Vehicle v)
        {
            if (Garage.Find(player, v.Spec.Id) is not { } record || !session.Economy.Catalog.Vehicles.TryGetValue(v.Spec.Id, out var def)) return;
            var boost = DriveBoost.None;
            foreach (var u in session.Economy.Catalog.Upgrades)
            {
                if (u.Class != def.Upgrades || !record.Upgrades.Contains(u.Id)) continue;
                boost = new DriveBoost(boost.Speed * u.Mult.GetValueOrDefault("maxSpeed", 1), boost.Accel * u.Mult.GetValueOrDefault("accel", 1),
                    boost.Brake * u.Mult.GetValueOrDefault("brake", 1), boost.Turn * u.Mult.GetValueOrDefault("turnRate", 1), boost.Diff || u.Id == "sperdiff");
            }
            Vehicles.SetBoost(v, boost);
        }

        public JsonNode Save() => new JsonArray([.. _mine.Select(p => (JsonNode)new JsonArray(p.Key, p.Value.Value))]);

        public void Load(JsonNode data)
        {
            _mine.Clear();
            foreach (var row in JsonNode.Parse(data.ToJsonString())!.AsArray())
                _mine[row![0]!.GetValue<long>()] = new PlayerId(row[1]!.GetValue<int>());
        }
    }
}
