using Gde.Economy;
using Gde.Game;
using Gde.Game.Street;
using Gde.Rooms;
using Godot;

namespace Gde.Cutscenes;

/// <summary>
/// A room a film is played in, as the JavaScript game builds it (tools/flat-bake): Tessa's kitchen, the offices, the
/// counter hall, the living room, and the flat of Tammo and Tessa itself.
/// </summary>
public sealed partial class BakedSet : Node3D
{
    // the films of the flat stand at this spot of it and look along its length (game/js/cutscenes.js flatStage)
    private static readonly Vector3 FlatAnchor = new(3.4f, 0, 2.8f);

    private static Dictionary<string, FlatVertex[]>? _sets, _flat;

    private readonly List<(float[] Line, MeshInstance3D Mesh)> _walls = [];
    private Node3D? _roofDoor, _roofSign;

    /// <summary>The set the films call this way, or null where there is no model of it.</summary>
    public static BakedSet? Of(string name)
    {
        var room = new BakedSet();
        if (name == "flat")
        {
            var flat = new Node3D { Position = -FlatAnchor };
            foreach (var vertices in (_flat ??= FlatModel.Load(GamePaths.DataSource("home", "flat.bin.gz"))).Values)
                flat.AddChild(FlatScene.Mesh(vertices));
            foreach (var line in HomeCatalog.Load(GamePaths.DataSource("home")).Plans["toren"].Walls)
            {
                var wall = FlatScene.Wall(line, new Color("ece6da"));
                flat.AddChild(wall);
                room._walls.Add((line, wall));
            }
            // the bake leaves the roof door out: the flat builds its own, and so do the films
            flat.AddChild(room._roofDoor = new Node3D());
            flat.AddChild(room._roofSign = new Node3D());
            FlatScene.RoofDoor(room._roofDoor, room._roofSign);
            room.AddChild(flat);
        }
        else if ((_sets ??= FlatModel.Load(GamePaths.DataSource("cutscenes", "sets.bin.gz"))).TryGetValue(name, out var vertices))
            room.AddChild(FlatScene.Mesh(vertices));
        else
        {
            room.Free();
            return null;
        }
        if (name == "keuken")
        {
            // the lamp over the table, the dawn through the window and the lit hall (game/js/introkitchen3d.js)
            room.Lamp(new Vector3(0, 1.95f, 0), new Color("ffd29a"), 1.1f, 6);
            room.Lamp(new Vector3(-1.95f, 1.75f, 0.1f), new Color("ffb27a"), 1.6f, 7.5f);
            room.Lamp(new Vector3(1.3f, 2.1f, 2.7f), new Color("ffe0b0"), 0.8f, 4.5f);
        }
        else room.Lamp(new Vector3(0, 2.3f, 0), new Color(1, 0.88f, 0.72f), 0.7f, 7);
        return room;
    }

    private static bool Between(float[] line, Vector3 camera, Vector3 at) =>
        FlatModel.Blocks(line, camera.X + FlatAnchor.X, camera.Z + FlatAnchor.Z, at.X + FlatAnchor.X, at.Z + FlatAnchor.Z);

    private void Lamp(Vector3 at, Color colour, float energy, float range) =>
        AddChild(new OmniLight3D { Position = at, LightColor = colour, LightEnergy = energy, OmniRange = range });

    /// <summary>
    /// The walls between the camera and what it looks at, or a face in the film, drop to hip height; all in this room's
    /// metres.
    /// </summary>
    public void Sink(Vector3 camera, Vector3 look, IReadOnlyList<Vector3> faces)
    {
        foreach (var (line, mesh) in _walls)
        {
            var between = Between(line, camera, look);
            for (var i = 0; !between && i < faces.Count; i++) between = Between(line, camera, faces[i]);
            var share = between ? (float)(FlatModel.CutHeight / FlatModel.WallHeight) : 1;
            FlatScene.Raise(mesh, share);
            // the wall the roof door stands in takes it along
            if (_roofDoor is null || Math.Abs(line[0]) > 0.1f || Math.Abs(line[2]) > 0.1f
                || Math.Min(line[1], line[3]) > FlatScene.RoofDoorZ || Math.Max(line[1], line[3]) < FlatScene.RoofDoorZ) continue;
            _roofDoor.Scale = new Vector3(1, share, 1);
            _roofSign!.Visible = share > 0.97f;
        }
    }
}
