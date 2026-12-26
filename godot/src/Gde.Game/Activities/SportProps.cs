using Gde.Activities;
using Godot;

namespace Gde.Game.Activities;

/// <summary>Buoys and boats of the regatta and the runaway cow, standing in the world.</summary>
public sealed partial class SportProps : Node3D
{
    private readonly List<MeshInstance3D> _pool = [];
    private readonly BoxMesh _box = new() { Size = Vector3.One };
    private readonly Dictionary<Color, StandardMaterial3D> _materials = [];
    private int _used;
    private double _originX, _originY;
    private static readonly Color Buoy = new(1f, 0.5f, 0.05f), Hull = new(0.93f, 0.92f, 0.88f), Sail = new(0.75f, 0.2f, 0.15f),
        CowWhite = new(0.95f, 0.94f, 0.9f), CowBlack = new(0.08f, 0.08f, 0.08f);

    public void Show(ActivityRun? run, double originX, double originY)
    {
        (_originX, _originY, _used) = (originX, originY, 0);
        switch (run)
        {
            case ArenaRun { Arena: RegattaArena race }:
                foreach (var b in race.Buoys) Put(b.X, b.Y, 1, new Vector3(1.6f, 2, 1.6f), 0, Buoy);
                foreach (var boat in race.Boats)
                {
                    Put(boat.X, boat.Y, 0.5, new Vector3(1.6f, 0.8f, 6), boat.Heading, Hull);
                    Put(boat.X, boat.Y, 3.5, new Vector3(0.1f, 5, 2.4f), boat.Heading, Sail);
                }
                break;
            case HerdRun herd:
                Put(herd.CowX, herd.CowY, 1, new Vector3(0.9f, 1, 2.2f), 0, CowWhite);
                Put(herd.CowX, herd.CowY + 0.3, 1.15, new Vector3(0.95f, 0.75f, 0.8f), 0, CowBlack);
                Put(herd.CowX, herd.CowY + 1.3, 1.6, new Vector3(0.5f, 0.5f, 0.6f), 0, CowBlack);
                Put(herd.HomeX, herd.HomeY, 10, new Vector3(0.4f, 20, 0.4f), 0, Buoy);
                break;
        }
        for (var i = _used; i < _pool.Count; i++) _pool[i].Visible = false;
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
