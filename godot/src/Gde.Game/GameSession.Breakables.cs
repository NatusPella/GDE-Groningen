using Gde.Breakables;
using Gde.Core;
using Gde.Police;
using Gde.Services;
using Gde.World;

namespace Gde.Game;

/// <summary>Street furniture that falls when it is hit; the same for every player.</summary>
public sealed partial class GameSession
{
    public BreakableSystem Breakables { get; private set; } = null!;

    /// <summary>Everybody who is only drawn, for the cars.</summary>
    public BystanderSystem Bystanders { get; private set; } = null!;

    private void AddBreakables()
    {
        var field = new PropField();
        Simulation.Add(Breakables = new BreakableSystem(Vehicles, field) { Traffic = Traffic });
        Simulation.Add(new KnockOverPay(Economy.Wallet));
        Simulation.Add(Bystanders = new BystanderSystem(Vehicles));
        Pedestrians.Props = Breakables;
        CombatSurroundings.Breakables = Breakables;
        Traffic.Standing = Vehicles;
        AddClosureBars(field);
    }

    // the booms of the closed roads stand across the carriageway, in pieces short enough to be found
    private void AddClosureBars(PropField field)
    {
        foreach (var closure in Closures.All)
            foreach (var bar in closure.Bars)
            {
                var pieces = Math.Max(1, (int)Math.Ceiling(bar.Width / 2));
                var (dx, dy) = (-Math.Sin(bar.Angle), Math.Cos(bar.Angle));
                for (var i = 0; i < pieces; i++)
                {
                    var along = -bar.Width / 2 + bar.Width * (i + 0.5) / pieces;
                    var (x, y) = (bar.X + dx * along, bar.Y + dy * along);
                    var half = bar.Width / pieces / 2;
                    var made = PropField.Made(InstanceKind.SiteFence, PropTable.ClosureBar with { Half = half }, x, y,
                        World.Terrain?.TerrainHeight(x, y) ?? 0, -Math.Atan2(dy, dx));
                    field.Add(made);
                }
            }
    }

    /// <summary>The baked tiles the furniture stands in; without them nothing can be knocked over.</summary>
    public void UseProps(string bakedDirectory) => Breakables.Field.Open(bakedDirectory);

    private void AddMadeProps()
    {
        Simulation.Add(new MadeProps(this));
        Simulation.Add(new FireProps(this));
    }

    /// <summary>What a camera post or a thing of an event is as something to hit (evenementenlive.js eventCollider).</summary>
    public static (InstanceKind Kind, PropClass Class)? EventProp(string prop) => PropTable.Things.GetValueOrDefault(prop);

    /// <summary>
    /// Puts what is not in the tiles among the things that can be hit: the posts of the speed cameras and the stalls
    /// of the running events. Also tells the police whether a camera still stands.
    /// </summary>
    private sealed class MadeProps(GameSession session) : ISystem
    {
        private const int CheckTicks = 30;
        private const double PostReach = 150, EventReach = 250;

        private readonly HashSet<int> _posts = [];
        private readonly Dictionary<int, List<Prop>> _events = [];

        public string Key => "game.madeProps";

        public void Tick(SimContext context)
        {
            if (context.Tick % CheckTicks != 0) return;
            Posts(context);
            Events(context);
        }

        private static bool Near(SimContext context, WorldPos where, double reach)
        {
            var players = context.Players;
            for (var i = 0; i < players.Count; i++)
                if (players[i].Connected && players[i].Position.DistanceTo(where) < reach) return true;
            return false;
        }

        private void Posts(SimContext context)
        {
            var cameras = session.Police.Cameras;
            var terrain = session.World.Terrain!;
            for (var i = 0; i < cameras.Count; i++)
            {
                if (cameras[i].Post is not { } post) continue;
                var broken = session.Breakables.Broken.ContainsKey(Prop.KeyOf(InstanceKind.SpeedCamera, post.X, post.Y));
                if (broken != session.Police.CameraBroken(i)) context.Publish(new SpeedCameraDamaged(i, broken));
                if (_posts.Contains(i) || !Near(context, post, PostReach) || terrain.InBuilding(post.X, post.Y) || terrain.IsWater(post.X, post.Y)) continue;
                _posts.Add(i);
                session.Breakables.Field.Add(PropField.Made(InstanceKind.SpeedCamera, PropTable.SpeedCamera, post.X, post.Y,
                    terrain.TerrainHeight(post.X, post.Y), 0));
            }
        }

        private void Events(SimContext context)
        {
            var services = session.Services;
            var all = services.Catalog.Events;
            for (var i = 0; i < all.Count; i++)
            {
                var e = all[i];
                var on = services.Agenda.IsRunning(i) && Near(context, e.Where, EventReach);
                if (on == _events.ContainsKey(i)) continue;
                if (!on)
                {
                    foreach (var prop in _events[i]) session.Breakables.Field.Remove(prop);
                    _events.Remove(i);
                    continue;
                }
                var made = _events[i] = [];
                var height = session.World.Terrain!.TerrainHeight(e.Where.X, e.Where.Y);
                foreach (var spot in EventLayout.Props(e))
                {
                    var (x, y) = (e.Where.X + spot.Dx, e.Where.Y + spot.Dy);
                    if (EventProp(spot.Prop) is not { } what || !services.World.Clear(e.Where.X, e.Where.Y, x, y) || services.Geography.InWater(x, y)) continue;
                    var prop = PropField.Made(what.Kind, what.Class, x, y, height, spot.Angle);
                    session.Breakables.Field.Add(prop);
                    made.Add(prop);
                }
                // the barriers at the ways into a closed area
                if (EventProp("dranghek") is not { } barrier) continue;
                foreach (var (at, yaw) in services.Geography.Barriers(e))
                {
                    var prop = PropField.Made(barrier.Kind, barrier.Class, at.X, at.Y, height, yaw);
                    session.Breakables.Field.Add(prop);
                    made.Add(prop);
                }
            }
        }
    }
}
