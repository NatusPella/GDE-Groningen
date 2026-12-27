using Gde.Core;
using Godot;

namespace Gde.Game.VehicleModels;

/// <summary>
/// Moving things that are not in the vehicle register (rail carriages, service buses, the tour boat), drawn from the
/// baked models: one multimesh per model, smoothed between two simulation ticks.
/// </summary>
public sealed class ExtraFleet(Node parent, int capacity)
{
    private Dictionary<long, (string Model, WorldPos Position, double Heading, Color Paint)> _previous = [], _current = [];
    private readonly Dictionary<string, (MultiMesh Mesh, int Count)> _batches = [];
    private readonly List<string> _keys = [];

    /// <summary>Call once per simulation tick, then <see cref="Set"/> for everything that exists.</summary>
    public void Begin()
    {
        (_previous, _current) = (_current, _previous);
        _current.Clear();
    }

    /// <summary>Heading as the simulation has it: radians, 0 east, towards positive Y.</summary>
    public void Set(long id, string model, WorldPos position, double heading, Color paint) => _current[id] = (model, position, heading, paint);

    public void Draw(float blend, double originX, double originY)
    {
        foreach (var key in _keys) _batches[key] = (_batches[key].Mesh, 0);
        foreach (var (id, now) in _current)
        {
            if (!_batches.TryGetValue(now.Model, out var batch)) batch = Add(now.Model);
            if (batch.Count == capacity) continue;
            var was = _previous.TryGetValue(id, out var p) ? p : now;
            var x = was.Position.X + (now.Position.X - was.Position.X) * blend - originX;
            var y = was.Position.Y + (now.Position.Y - was.Position.Y) * blend - originY;
            var height = was.Position.Height + (now.Position.Height - was.Position.Height) * blend;
            var heading = was.Heading + Math.IEEERemainder(now.Heading - was.Heading, Math.Tau) * blend;
            batch.Mesh.SetInstanceTransform(batch.Count, new Transform3D(new Basis(Vector3.Up, (float)(Math.PI / 2 - heading)), new Vector3((float)x, (float)height, (float)y)));
            batch.Mesh.SetInstanceCustomData(batch.Count, Models.Pack(now.Paint));
            _batches[now.Model] = (batch.Mesh, batch.Count + 1);
        }
        foreach (var key in _keys) _batches[key].Mesh.VisibleInstanceCount = _batches[key].Count;
    }

    private (MultiMesh Mesh, int Count) Add(string model)
    {
        var mesh = new MultiMesh
        {
            TransformFormat = MultiMesh.TransformFormatEnum.Transform3D,
            UseCustomData = true,
            Mesh = Models.Extra(model),
            InstanceCount = capacity,
            VisibleInstanceCount = 0,
        };
        parent.AddChild(new MultiMeshInstance3D { Multimesh = mesh, CustomAabb = new Aabb(new Vector3(-5000, -50, -5000), new Vector3(10000, 500, 10000)) });
        _keys.Add(model);
        return _batches[model] = (mesh, 0);
    }
}
