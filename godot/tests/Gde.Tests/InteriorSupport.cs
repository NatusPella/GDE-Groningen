using Gde.Core;
using Gde.Interiors;

namespace Gde.Tests;

internal static class InteriorSupport
{
    public static readonly InteriorContent Content = InteriorContent.Load(Path.Combine(Root(), "data-src", "interiors"));

    internal static string Root()
    {
        for (var dir = new DirectoryInfo(AppContext.BaseDirectory); dir is not null; dir = dir.Parent)
            if (File.Exists(Path.Combine(dir.FullName, "Gde.slnx"))) return dir.FullName;
        throw new InvalidOperationException("Gde.slnx not found");
    }

    /// <summary>A rectangular building with its front on y = 0, running towards +y.</summary>
    public static BuildingInfo Box(long id, double w, double d, string type = "house", double height = 6) =>
        new(id, [(0, 0), (w, 0), (w, d), (0, d)], type, height, new WorldPos(w / 2, -8));

    public sealed class Wallet : IWallet
    {
        private readonly Dictionary<int, long> _money = [];
        public long Balance(PlayerId player) => _money.GetValueOrDefault(player.Value);
        public void Earn(PlayerId player, long amount, TextKey reason, SimContext context) => _money[player.Value] = Balance(player) + amount;
        public bool TrySpend(PlayerId player, long amount, TextKey reason, SimContext context)
        {
            if (Balance(player) < amount) return false;
            _money[player.Value] = Balance(player) - amount;
            return true;
        }
        public void Set(int player, long amount) => _money[player] = amount;
    }

    public sealed class World : IInteriorSurroundings
    {
        public readonly Dictionary<long, InteriorPlan> Plans = [];
        public double Hour { get; set; } = 13;
        public int Day { get; set; } = 1;
        public int Wanted;
        public bool Gun;
        public InteriorPlan? Plan(long building) => Plans.GetValueOrDefault(building);
        public int Stars(PlayerId player) => Wanted;
        public bool HasLoadedGun(PlayerId player) => Gun;
    }

    public sealed class Rig
    {
        public readonly Simulation Sim = new();
        public readonly World World = new();
        public readonly Wallet Money = new();
        public readonly InteriorSystem System;
        public readonly List<IEvent> Events = [];
        public readonly InteriorPlan Home;
        public readonly PlayerId Me = new(1);

        /// <summary>A locked home: the first id whose home does not stand open and satisfies the wanted traits.</summary>
        public Rig(Func<BurglaryRules, ulong, bool>? traits = null, double hour = 13)
        {
            World.Hour = hour;
            System = new InteriorSystem(Content, Money, World);
            Sim.Add(System);
            var planner = new InteriorPlanner(Content);
            var id = 1L;
            while (planner.HomeStandsOpen(InteriorPlanner.SeedOf(id)) || (traits is not null && !traits(System.Rules, InteriorPlanner.SeedOf(id)))) id++;
            Home = planner.Plan(Box(id, 7, 11))!;
            World.Plans[id] = Home;
            Sim.Join(Me, "a");
            Put(Me, Home.Door);
        }

        public void Put(PlayerId player, WorldPos at, double heading = 0) => Do(new MoveCommand(player, at, heading));

        public void Do(ICommand command)
        {
            Sim.Enqueue(command);
            Step();
        }

        public void Step(int ticks = 1)
        {
            for (var i = 0; i < ticks; i++)
            {
                Sim.Step();
                Events.AddRange(Sim.LastEvents);
            }
        }

        public void KickOpen()
        {
            for (var i = 0; i < 40 && !System.BrokenOpen(Home.Building); i++)
            {
                Do(new KickDoor(Me, Home.Building));
                Step(30);
            }
            Check.That(System.BrokenOpen(Home.Building), "door kicked open");
        }

        public void Enter() => Do(new EnterBuilding(Me, Home.Building));

        public IEnumerable<T> Seen<T>() => Events.OfType<T>();
        public bool Noticed(TextKey key) => Seen<InteriorNotice>().Any(n => n.Text == key);
    }
}
