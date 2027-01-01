using Gde.Core;
using Gde.Vehicles;
using Godot;

namespace Gde.Game.Driving;

/// <summary>
/// The parts a crash knocks off: they fly from the vehicle and lie in the road for a while. Every screen makes its
/// own from the loose bits of the vehicle (host: the world, guest: the snapshot), so nothing extra goes over the net.
/// </summary>
public partial class LoosePartsView : Node3D
{
    private const int Most = 40;
    private const double Lies = 45;

    private sealed class Piece
    {
        public required Node3D Node;
        public double X, Y, Z, Vx, Vy, Vz, Ground, Age;
        // a flat panel comes down flat, whatever way it tumbled
        public bool Flat;
    }

    private readonly Dictionary<long, (int Code, long Seen)> _panels = [];

    /// <summary>A door by itself, lying flat around the node: what a crash throws off.</summary>
    public static Node3D LooseDoor(VehicleSpec spec, int door, Color paint)
    {
        var plan = VehicleModels.Models.Doors(spec)[door];
        var leaf = new MeshInstance3D
        {
            Mesh = VehicleModels.Models.Leaf(spec, door),
            Position = new Vector3(-plan.Side * plan.Skin, -(plan.Sill + plan.Top) / 2, -(plan.Back + plan.Front) / 2),
        };
        VehicleModels.Models.Apply(leaf, paint, VehicleModels.VehicleLights.None);
        // its outside up, level from sill to roof although the window leans in
        var flat = new Node3D { Position = new Vector3(0, 0.12f, 0), Rotation = new Vector3(0, 0, plan.Side * (Mathf.Pi / 2 - 0.3f)) };
        flat.AddChild(leaf);
        var node = new Node3D();
        node.AddChild(flat);
        return node;
    }

    /// <summary>The bonnet and boot of every vehicle in view: one that is torn off flies and lies in the road.</summary>
    public void Panels(long id, int code, WorldPos at, double heading, VehicleSpec spec, Color paint)
    {
        var known = _panels.TryGetValue(id, out var was);
        _panels[id] = (code, _frame);
        if (!known || code == was.Code || !VehicleModels.DoorShapes.Hinged(spec)) return;
        var (bonnet, boot) = VehiclePanels.Of(code);
        var (hadBonnet, hadBoot) = VehiclePanels.Of(was.Code);
        if (bonnet == PanelState.Off && hadBonnet != PanelState.Off) Throw(VehicleModels.PanelKind.Bonnet, spec.Length / 3);
        if (boot == PanelState.Off && hadBoot != PanelState.Off) Throw(VehicleModels.PanelKind.Boot, -spec.Length / 3);
        for (var door = 0; door < VehiclePanels.Doors; door++)
            if (VehiclePanels.DoorState(code, door) == PanelState.Off && VehiclePanels.DoorState(was.Code, door) != PanelState.Off
                && door < VehicleModels.Models.Doors(spec).Length)
                ThrowDoor(door);

        void ThrowDoor(int door)
        {
            var node = LooseDoor(spec, door, paint);
            AddChild(node);
            var plan = VehicleModels.Models.Doors(spec)[door];
            double c = Math.Cos(heading), s = Math.Sin(heading), along = (plan.Front + plan.Back) / 2, out1 = plan.Side;
            // the left of the vehicle is (sin, -cos)
            _pieces.Add(new Piece
            {
                Node = node, Flat = true, X = at.X + c * along + s * out1, Y = at.Y + s * along - c * out1, Z = at.Height + 0.8, Ground = at.Height + 0.08,
                Vx = s * out1 * 4 + _random.RandfRange(-1.5f, 1.5f), Vy = -c * out1 * 4 + _random.RandfRange(-1.5f, 1.5f), Vz = _random.RandfRange(2, 4),
            });
        }

        void Throw(VehicleModels.PanelKind kind, double along)
        {
            var node = new MeshInstance3D
            {
                Mesh = VehicleModels.Models.Loose(spec, kind, paint),
                MaterialOverride = new StandardMaterial3D { VertexColorUseAsAlbedo = true, VertexColorIsSrgb = true, Roughness = 0.5f, CullMode = BaseMaterial3D.CullModeEnum.Disabled },
            };
            AddChild(node);
            double outX = Math.Cos(heading) * along, outY = Math.Sin(heading) * along;
            _pieces.Add(new Piece
            {
                Node = node, Flat = true, X = at.X + outX, Y = at.Y + outY, Z = at.Height + 1.1, Ground = at.Height + 0.12,
                Vx = outX * 2 + _random.RandfRange(-1.5f, 1.5f), Vy = outY * 2 + _random.RandfRange(-1.5f, 1.5f), Vz = _random.RandfRange(3, 5),
            });
        }
    }

    private readonly Dictionary<long, (LooseParts Loose, long Seen)> _known = [];
    private readonly List<Piece> _pieces = [];
    private readonly RandomNumberGenerator _random = new();
    private long _frame;

    /// <summary>Every vehicle in view, each frame.</summary>
    public void See(long id, LooseParts loose, WorldPos at, double heading, VehicleSpec spec, Color paint)
    {
        // a vehicle that comes into view already damaged drops nothing
        var known = _known.TryGetValue(id, out var was);
        _known[id] = (loose, _frame);
        if (!known) return;
        var fresh = loose & ~was.Loose;
        if (fresh == LooseParts.None) return;
        double c = Math.Cos(heading), s = Math.Sin(heading);
        foreach (var part in (ReadOnlySpan<LooseParts>)[LooseParts.Grille, LooseParts.Mirrors, LooseParts.Hubcaps, LooseParts.Exhaust])
        {
            if ((fresh & part) == 0) continue;
            var (mesh, along, side, colour) = part switch
            {
                LooseParts.Grille => ((Mesh)Box(0.9f, 0.3f, 0.08f), spec.Length / 2, 0.0, new Color("3a3c40")),
                LooseParts.Mirrors => (Box(0.24f, 0.16f, 0.12f), spec.Length / 5, spec.Width / 2, paint),
                LooseParts.Hubcaps => (new CylinderMesh { TopRadius = 0.2f, BottomRadius = 0.2f, Height = 0.05f, RadialSegments = 8 }, spec.Length / 4, -spec.Width / 2, new Color("c4c7cc")),
                _ => (new CylinderMesh { TopRadius = 0.07f, BottomRadius = 0.07f, Height = 0.8f, RadialSegments = 6 }, -spec.Length / 2, 0.3, new Color("55524d")),
            };
            var node = new MeshInstance3D { Mesh = mesh, MaterialOverride = new StandardMaterial3D { AlbedoColor = colour, Roughness = 0.6f } };
            AddChild(node);
            double outX = c * along - s * side, outY = s * along + c * side;
            _pieces.Add(new Piece
            {
                Node = node, X = at.X + outX, Y = at.Y + outY, Z = at.Height + 0.7, Ground = at.Height + 0.08,
                Vx = outX * 1.6 + _random.RandfRange(-1, 1), Vy = outY * 1.6 + _random.RandfRange(-1, 1), Vz = _random.RandfRange(1.5f, 3.5f),
            });
        }
    }

    private Node3D?[] _markers = new Node3D?[Gde.Progress.PartsCarSystem.Parts.Count];

    /// <summary>The parts of the home made car this player still has to find, as far as they are close.</summary>
    public void Markers(int mask, double x, double y, double originX, double originY, Func<double, double, double> ground)
    {
        for (var i = 0; i < _markers.Length; i++)
        {
            var part = Gde.Progress.PartsCarSystem.Parts[i];
            var show = (mask & (1 << i)) == 0 && Math.Abs(part.X - x) < 300 && Math.Abs(part.Y - y) < 300;
            if (!show)
            {
                if (_markers[i] is { } gone) gone.Visible = false;
                continue;
            }
            if (_markers[i] is not { } marker)
            {
                marker = new MeshInstance3D
                {
                    Mesh = Box(0.8f, 0.8f, 0.8f),
                    MaterialOverride = new StandardMaterial3D { AlbedoColor = new Color("e0a82e"), EmissionEnabled = true, Emission = new Color("7a5a10") },
                };
                AddChild(marker);
                _markers[i] = marker;
            }
            marker.Visible = true;
            marker.Position = new Vector3((float)(part.X - originX), (float)ground(part.X, part.Y) + 0.9f, (float)(part.Y - originY));
            marker.Rotation = new Vector3(0, Time.GetTicksMsec() / 900f, 0);
        }
    }

    private static BoxMesh Box(float x, float y, float z) => new() { Size = new Vector3(x, y, z) };

    public void Advance(double delta, double originX, double originY)
    {
        for (var i = _pieces.Count - 1; i >= 0; i--)
        {
            var p = _pieces[i];
            p.Age += delta;
            if (p.Age > Lies || _pieces.Count - i > Most)
            {
                p.Node.QueueFree();
                _pieces.RemoveAt(i);
                continue;
            }
            if (p.Z > p.Ground || p.Vz > 0)
            {
                p.Vz -= 9.8 * delta;
                p.X += p.Vx * delta;
                p.Y += p.Vy * delta;
                p.Z = Math.Max(p.Ground, p.Z + p.Vz * delta);
                p.Node.Rotate(Vector3.Right, (float)(delta * 7));
                if (p.Z <= p.Ground)
                {
                    (p.Vx, p.Vy, p.Vz) = (0, 0, 0);
                    if (p.Flat) p.Node.Rotation = new Vector3(0, _random.RandfRange(0, Mathf.Tau), 0);
                }
            }
            p.Node.Position = new Vector3((float)(p.X - originX), (float)p.Z, (float)(p.Y - originY));
        }
        // forget vehicles that have been gone a while
        if (++_frame % 600 != 0) return;
        foreach (var (id, entry) in _known.ToArray())
            if (_frame - entry.Seen > 600)
            {
                _known.Remove(id);
                _panels.Remove(id);
            }
    }
}
