using Gde.Core;
using Gde.Forum;
using Gde.Game.VehicleModels;
using Godot;

namespace Gde.Game.Forum;

/// <summary>The bicycles and parked cars of the Forum can be taken like those of the street.</summary>
public sealed partial class ForumView
{
    public readonly record struct ParkedCar(long Key, double X, double Y, double Height, double Heading, string Model, int Colour,
        MultiMesh Multi, int Index, Transform3D At);

    private readonly List<ParkedCar> _cars = [];

    /// <summary>Takes the bicycles of the racks, which are drawn like those of the streets.</summary>
    public Action<object, IReadOnlyList<ParkedBikes.Parked>>? Scenery { get; set; }

    /// <summary>Whether the car at this key was driven away.</summary>
    public Func<long, bool>? Taken { get; set; }

    // on the square (height above the ground at the middle) and in the store under it
    private IReadOnlyList<(double U, double H, double V, double Turn)> _racks = [];
    private readonly List<(double U, double H, double V, double Turn)> _stalls = [];
    private int _racksShown = -1;

    private static long CarKey(double x, double y, double height) =>
        Gde.Breakables.Prop.KeyOf(Gde.World.InstanceKind.Bike, x, y) ^ ((long)Math.Round(height) & 7) << 52;

    // the way a thing turned by `turn` about the vertical of this frame looks, in the world
    private static double Heading(double u, double v, double turn)
    {
        var (x0, y0) = ForumPlan.ToWorld(u, v);
        var (x1, y1) = ForumPlan.ToWorld(u + Math.Sin(turn), v + Math.Cos(turn));
        return Math.Atan2(y1 - y0, x1 - x0);
    }

    // hands over the racks once they are built, and leaves out the cars that were driven away
    private void UpdateScenery()
    {
        var count = _racks.Count + _stalls.Count;
        if (count != _racksShown && Scenery is { } scenery)
        {
            _racksShown = count;
            var foot = ground(ForumPlan.CentreX, ForumPlan.CentreY);
            scenery("forum", [.. _racks.Concat(_stalls).Select(r =>
            {
                var (x, y) = ForumPlan.ToWorld(r.U, r.V);
                return ParkedBikes.Parked.Standing(CarKey(x, y, r.H * 3), x, y, foot + r.H, Heading(r.U, r.V, r.Turn));
            })]);
        }
        foreach (var car in _cars)
        {
            var gone = Taken?.Invoke(car.Key) == true;
            var hidden = car.Multi.GetInstanceTransform(car.Index).Basis.X == Vector3.Zero;
            if (gone != hidden) car.Multi.SetInstanceTransform(car.Index, gone ? new Transform3D(Basis.FromScale(Vector3.Zero), car.At.Origin) : car.At);
        }
    }

    /// <summary>The parked car of the garage within reach of the spot, or null.</summary>
    public ParkedCar? CarNear(double x, double y, double height)
    {
        var foot = ground(ForumPlan.CentreX, ForumPlan.CentreY);
        foreach (var car in _cars)
            if ((car.X - x) * (car.X - x) + (car.Y - y) * (car.Y - y) < 3 * 3 && Math.Abs(foot + car.Height - height) < 2 && Taken?.Invoke(car.Key) != true)
                return car with { Height = foot + car.Height };
        return null;
    }
}
