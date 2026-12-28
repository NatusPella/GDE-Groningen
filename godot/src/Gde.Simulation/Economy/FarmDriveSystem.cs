using Gde.Core;
using Gde.Vehicles;

namespace Gde.Economy;

/// <summary>Where a field lies: the middle of a square with the area of the parcel.</summary>
public readonly record struct FieldSpot(double X, double Y, double Ha)
{
    public double Side => Math.Sqrt(Ha * 10000);
}

/// <summary>
/// Driving the machines yourself (game/js/werktuigen.js): after a task is paid the player drives a tractor, or a
/// combine for grain, over the field in rows; the cells driven over are done and at 96% the work is finished.
/// A hired machine waits at the field when the player has none near. Multiplayer: each player works their own
/// fields and gets their own crop; the machines are the world's, so anybody sees them drive. Progress is not saved:
/// the paid task is, and the rows are driven again. No host rights.
/// </summary>
public sealed class FarmDriveSystem(FarmSystem farm, VehicleSystem vehicles, Func<string, FieldSpot?> spot) : ISystem
{
    public const int Along = 20;
    public const double MinSpeed = 1, GoodSpeed = 8, MaxSpeed = 12, Done = 0.96, HireReach = 150;
    public const string Tractor = "trekker", Combine = "maaidorser";

    public sealed class Work
    {
        public required string Field;
        public required FarmTask Task;
        public required int Rows;
        public required bool[] Cells;
        public int Count;
        public double Quality;
        public EntityId? Hired;
        public double Share => Count / (double)Cells.Length;
    }

    private readonly Dictionary<PlayerId, Work> _work = [];
    private readonly List<EntityId> _returns = [];

    public string Key => "economy.farmdrive";

    public FarmSystem Farm => farm;
    public Work? Of(PlayerId player) => _work.GetValueOrDefault(player);
    /// <summary>A guest of a session shows the rows the host has for this player.</summary>
    public void Mirror(PlayerId player, Work? work)
    {
        if (work is null) _work.Remove(player);
        else _work[player] = work;
    }

    public FieldSpot? Spot(string field) => spot(field);

    public static int RowsFor(double ha) => Math.Clamp((int)Math.Round(4 * Math.Sqrt(ha / 1.2)), 4, 12);

    /// <summary>Which machine this task needs.</summary>
    public static string Machine(FarmTask task, string? crop) => task == FarmTask.Harvest && crop == "graan" ? Combine : Tractor;

    /// <summary>Whether a task only counts with the lift down, and with the PTO running (game/js/werktuigen.js).</summary>
    public static (bool Lift, bool Pto) Needs(FarmTask task) => task switch
    {
        FarmTask.Plough or FarmTask.Cultivate => (true, false),
        FarmTask.Fertilise or FarmTask.Spray => (false, true),
        _ => (true, true),
    };

    private static bool Fits(Vehicle v, string machine) =>
        v.Spec.Family == VehicleFamily.Tractor && (machine == Combine ? v.Spec.Id == Combine : v.Spec.Id != Combine);

    public void Tick(SimContext context)
    {
        var players = context.Players;
        for (var i = 0; i < players.Count; i++)
        {
            var id = players[i].Id;
            if (!players[i].Connected) continue;
            var field = farm.PendingField(id);
            if (field is null || farm.PendingTask(id, field) is not { } task || spot(field) is not { } at)
            {
                Stop(id);
                continue;
            }
            if (!_work.TryGetValue(id, out var work) || work.Field != field || work.Task != task)
            {
                Stop(id);
                var rows = RowsFor(at.Ha);
                _work[id] = work = new Work { Field = field, Task = task, Rows = rows, Cells = new bool[rows * Along] };
                Hire(id, work, at, context);
            }
            Drive(id, work, at, context);
        }
        // a hired machine goes back once nobody sits in it
        for (var i = _returns.Count - 1; i >= 0; i--)
        {
            if (vehicles.Find(_returns[i]) is { Driver: not null }) continue;
            vehicles.Remove(_returns[i]);
            _returns.RemoveAt(i);
        }
    }

    private void Stop(PlayerId player)
    {
        if (_work.Remove(player, out var work) && work.Hired is { } hired) _returns.Add(hired);
    }

    private void Hire(PlayerId player, Work work, FieldSpot at, SimContext context)
    {
        var machine = Machine(work.Task, farm.CropOn(player, work.Field));
        foreach (var v in vehicles.Vehicles)
            if (Fits(v, machine) && Math.Abs(v.X - at.X) < HireReach + at.Side / 2 && Math.Abs(v.Y - at.Y) < HireReach + at.Side / 2) return;
        work.Hired = vehicles.Spawn(machine, at.X - at.Side / 2 - 6, at.Y - at.Side / 2 - 6).Id;
    }

    private void Drive(PlayerId player, Work work, FieldSpot at, SimContext context)
    {
        if (vehicles.VehicleOf(player) is not { } v || v.Driver != player || !Fits(v, Machine(work.Task, farm.CropOn(player, work.Field)))) return;
        var (lift, pto) = Needs(work.Task);
        if (lift && !v.Lowered || pto && !v.Pto) return;
        var speed = Math.Abs(v.Speed);
        if (speed < MinSpeed || speed > MaxSpeed) return;
        var x = (v.X - (at.X - at.Side / 2)) / at.Side;
        var y = (v.Y - (at.Y - at.Side / 2)) / at.Side;
        if (x < 0 || x >= 1 || y < 0 || y >= 1) return;
        var cell = (int)(y * work.Rows) * Along + (int)(x * Along);
        if (work.Cells[cell]) return;
        work.Cells[cell] = true;
        // driven too fast the cell counts half
        work.Quality += speed <= GoodSpeed ? 1 : 0.5;
        if (++work.Count < work.Cells.Length * Done) return;
        context.Publish(new FarmWorkDone(player, work.Field, work.Quality / work.Count));
        Stop(player);
    }

    public void Reset()
    {
        _work.Clear();
        _returns.Clear();
    }
}
