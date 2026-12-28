using Gde.Activities;
using Godot;

namespace Gde.Game.Activities;

/// <summary>The runaway cow, standing in the world.</summary>
public sealed partial class SportProps : Node3D
{
    private readonly List<MeshInstance3D> _pool = [];
    private readonly BoxMesh _box = new() { Size = Vector3.One };
    private readonly Dictionary<Color, StandardMaterial3D> _materials = [];
    private int _used;
    private double _originX, _originY;
    private static readonly Color Buoy = new(1f, 0.5f, 0.05f);

    public void Show(ActivityRun? run, double originX, double originY)
    {
        (_originX, _originY, _used) = (originX, originY, 0);
        switch (run)
        {
            case HerdRun herd:
                Cow(herd.CowX, herd.CowY);
                Put(herd.HomeX, herd.HomeY, 10, new Vector3(0.4f, 20, 0.4f), 0, Buoy);
                break;
        }
        for (var i = _used; i < _pool.Count; i++) _pool[i].Visible = false;
        if (_cow is not null) _cow.Visible = run is HerdRun;
    }

    private Node3D? _cow;

    // head towards where it is being driven from: north on the map
    private void Cow(double x, double y)
    {
        if (_cow is null) AddChild(_cow = ModelRegister.Animal(Gde.Countryside.AnimalKind.Cow));
        _cow.Position = new Vector3((float)(x - _originX), 0, (float)(y - _originY));
    }

    // heading counts from east, counter-clockwise
    private void Put(double x, double y, double height, Vector3 size, double heading, Color colour)
    {
        if (_used == _pool.Count)
        {
            var made = new MeshInstance3D { Mesh = _box };
            _pool.Add(made);
            AddChild(made);
        }
        var node = _pool[_used++];
        if (!_materials.TryGetValue(colour, out var material)) _materials[colour] = material = new StandardMaterial3D { AlbedoColor = colour };
        node.MaterialOverride = material;
        node.Visible = true;
        node.Transform = new Transform3D(new Basis(Vector3.Up, (float)(Math.PI / 2 - heading)) * Basis.FromScale(size),
            new Vector3((float)(x - _originX), (float)height, (float)(y - _originY)));
    }
}
