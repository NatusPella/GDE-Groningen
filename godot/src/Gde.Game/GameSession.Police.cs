using Gde.Core;
using Gde.Police;
using Gde.Story;
using Gde.Vehicles;

namespace Gde.Game;

/// <summary>What the police ask of the rest of the game. Every answer is asked each tick: nothing here allocates.</summary>
public sealed partial class GameSession : IPoliceSurroundings
{
    private const int LookEvery = 30;
    private const double OwnWheels = 50;

    private readonly Dictionary<PlayerId, int> _looks = [];
    private readonly Gde.Pedestrians.PedestrianView[] _witnesses = new Gde.Pedestrians.PedestrianView[512];

    private void AddPoliceHooks() => Simulation.Add(new AppearanceHooks(this));

    /// <summary>Remembers what everybody wears, so the police can compare without making anything.</summary>
    private sealed class AppearanceHooks(GameSession session) : ISystem
    {
        public string Key => "game.looks";

        public void Tick(SimContext context)
        {
            if (context.Tick % LookEvery != 0) return;
            var players = context.Players;
            for (var i = 0; i < players.Count; i++)
                if (players[i].Connected && session.Police.Status(players[i].Id).Stars > 0) session.Look(players[i].Id);
        }

        public void On(IEvent happened, SimContext context)
        {
            if (happened is Gde.Wardrobe.OutfitChanged changed) session._looks.Remove(changed.Player);
        }
    }

    private int Look(PlayerId player)
    {
        var hash = 17;
        foreach (var (slot, piece) in Wardrobe.EffectiveWorn(player))
            hash ^= HashCode.Combine(slot.GetHashCode(StringComparison.Ordinal), piece.GetHashCode(StringComparison.Ordinal));
        return _looks[player] = hash;
    }

    // whoever is below the square is out of sight from the street, and the other way round
    bool IPoliceSurroundings.SightClear(WorldPos from, WorldPos to) =>
        Below(from) == Below(to) && World.Clear(from.X, from.Y, to.X, to.Y);

    private bool Below(WorldPos at) => Math.Abs(at.X - Gde.Forum.ForumPlan.CentreX) < 80 && Math.Abs(at.Y - Gde.Forum.ForumPlan.CentreY) < 65
        && at.Height < World.GroundHeight(Gde.Forum.ForumPlan.CentreX, Gde.Forum.ForumPlan.CentreY) + Gde.Forum.ForumGarage.Under;
    bool IPoliceSurroundings.InVehicle(PlayerId player) => Vehicles.VehicleOf(player) is not null;
    bool IPoliceSurroundings.Airborne(PlayerId player) => Vehicles.VehicleOf(player) is { Spec.Flies: true, OnGround: false };

    // another vehicle or colour, or on foot other clothes
    int IPoliceSurroundings.Appearance(PlayerId player) =>
        Vehicles.VehicleOf(player) is { } v ? (int)(v.Id.Value * 397) ^ v.Paint
        : _looks.TryGetValue(player, out var look) ? look : Look(player);

    bool IPoliceSurroundings.WitnessNear(WorldPos where, double range)
    {
        var count = Pedestrians.CopyTo(_witnesses, Simulation.TickCount);
        for (var i = 0; i < count; i++)
        {
            double dx = _witnesses[i].X - where.X, dy = _witnesses[i].Y - where.Y;
            if (dx * dx + dy * dy < range * range) return true;
        }
        return false;
    }

    bool IPoliceSurroundings.CannotBeArrested(PlayerId player) =>
        Combat.View(player).Downed
        || Vehicles.VehicleOf(player) is null && Simulation.Find(player) is { } p && World.Terrain!.IsWater(p.Position.X, p.Position.Y);

    bool IPoliceSurroundings.ExemptFromSpeeding(PlayerId player) =>
        Vehicles.VehicleOf(player) is { } v && (v.Spec.Family is VehicleFamily.Boat or VehicleFamily.Plane or VehicleFamily.Helicopter
            || v.Spec.Id is "ambulance" or "politie" || SideJobs.RunOf(player) is not null);

    // a car the mission lends is free to lose (police.js)
    bool IPoliceSurroundings.ArrestIsFree(PlayerId player) =>
        Story.MissionOf(player) is not null && Vehicles.VehicleOf(player) is { } v && StoryWorld.IsMissionVehicle(v.Id);

    double IPoliceSurroundings.Pressure(PlayerId player) => Business.Reputation.HeatFactor(player);
    bool IPoliceSurroundings.IsNight => Clock.Hour is >= 22 or < 5;
    bool IPoliceSurroundings.IsCountry(WorldPos where) => where.X * where.X + where.Y * where.Y > OutsideTheCity * OutsideTheCity;
}
