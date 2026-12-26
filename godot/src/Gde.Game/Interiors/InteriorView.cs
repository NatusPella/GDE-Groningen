using Gde.Interiors;
using Godot;

namespace Gde.Game.Interiors;

/// <summary>One building drawn: front door, room, figures and loot. Built near the player, freed far away.</summary>
public sealed partial class InteriorView : Node3D
{
    private static readonly Color[] Shirts = [new("b21e1e"), new("1f4e9c"), new("2e7d4f"), new("c9a227"), new("7a5a9a"), new("d8d4c8")];
    private readonly MeshInstance3D _doorLeaf;
    private readonly Node3D _resident = new();
    private readonly MeshInstance3D _stain;
    private readonly Dictionary<int, MeshInstance3D> _loot = [];
    private bool _open;

    public InteriorPlan Plan { get; }

    public InteriorView(InteriorPlan plan, PlanTable table)
    {
        Plan = plan;
        AddChild(new MeshInstance3D { Mesh = InteriorMesh.Room(plan.Layout, table) });
        foreach (var person in plan.Layout.People)
        {
            var yaw = person.Face switch { Face.Door => Mathf.Pi, Face.East => Mathf.Pi / 2, Face.West => -Mathf.Pi / 2, _ => 0f };
            AddChild(new MeshInstance3D
            {
                Mesh = InteriorMesh.Person(Shirts[(person.Role.Length + (int)(person.U * 7 + person.V * 3) & 0x7fffffff) % Shirts.Length]),
                Position = new Vector3((float)person.U, 0, (float)person.V),
                Rotation = new Vector3(0, yaw, 0),
            });
        }
        // the leaf hangs just outside the facade, hinged at its left side
        _doorLeaf = new MeshInstance3D { Mesh = InteriorMesh.Block(new Vector3(1.1f, 2.2f, 0.06f), new Color("4a3322")), Position = new Vector3(0, 0, -0.05f) };
        AddChild(_doorLeaf);
        _resident.AddChild(new MeshInstance3D { Mesh = InteriorMesh.Person(Shirts[(int)(plan.Seed % (ulong)Shirts.Length)]) });
        _resident.Visible = false;
        AddChild(_resident);
        _stain = new MeshInstance3D { Mesh = InteriorMesh.Block(new Vector3(0.9f, 0.02f, 0.7f), new Color("7a1010")), Visible = false };
        AddChild(_stain);
    }

    /// <summary>Puts the node in the scene: the door frame relative to the floating origin.</summary>
    public void Place(double originX, double originY)
    {
        var f = Plan.Frame;
        Transform = new Transform3D(
            new Basis(new Vector3((float)f.Tx, 0, (float)f.Ty), Vector3.Up, new Vector3((float)-f.Nx, 0, (float)-f.Ny)),
            new Vector3((float)(f.Ox - originX), 0.02f, (float)(f.Oy - originY)));
    }

    public void Sync(InteriorSystem system, bool doorOpen, bool showViolence)
    {
        if (doorOpen != _open)
        {
            _open = doorOpen;
            _doorLeaf.Rotation = new Vector3(0, doorOpen ? Mathf.Pi / 2 : 0, 0);
            // it swings inwards, never into the street
            _doorLeaf.Position = doorOpen ? new Vector3(-0.58f, 0, 0.6f) : new Vector3(0, 0, -0.05f);
        }
        var home = system.TryGetResident(Plan.Building, out var resident, out var at);
        _resident.Visible = home;
        _stain.Visible = home && resident.State == ResidentState.Down && showViolence;
        if (home)
        {
            var (u, v) = Plan.Frame.ToLocal(at.X, at.Y);
            var lying = resident.State is ResidentState.Asleep or ResidentState.Down;
            _resident.Position = new Vector3((float)u, lying ? 0.15f : 0, (float)v);
            _resident.Rotation = new Vector3(lying ? Mathf.Pi / 2 : 0, 0, 0);
            _stain.Position = new Vector3((float)u, 0.01f, (float)v + 0.6f);
        }
        foreach (var node in _loot.Values) node.Visible = false;
        foreach (var (index, position) in system.LootSpots(Plan.Building))
        {
            if (!_loot.TryGetValue(index, out var node))
            {
                var (u, v) = Plan.Frame.ToLocal(position.X, position.Y);
                _loot[index] = node = new MeshInstance3D { Mesh = InteriorMesh.Block(new Vector3(0.3f, 0.22f, 0.3f), new Color("e8b830")), Position = new Vector3((float)u, 0.02f, (float)v) };
                AddChild(node);
            }
            node.Visible = true;
        }
    }
}
