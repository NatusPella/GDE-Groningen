using Gde.Core;
using Gde.Game.Characters;
using Gde.Game.Ui;
using Gde.Pedestrians;
using Gde.Rooms;
using Godot;

namespace Gde.Game.Street;

/// <summary>
/// The flat on the screen: the baked shell and furniture, the walls of the floor plan (they sink when they hide the
/// player), sun and lamps, the player and the companion on the couch. Own metres: x and z of the floor plan.
/// </summary>
public sealed partial class FlatScene : Node3D
{
    private const double CameraReach = 4, CameraLow = 3.2, GlassClear = 0.35;
    private const float Floor = 0.02f;
    /// <summary>The floor the baked flat was made for.</summary>
    public const int ModelFloor = 11;
    private const long Companion = 1;

    private static Dictionary<string, FlatVertex[]>? _model;
    private static FlatVertex[]? _unfurnished;
    private readonly FlatFill _fill = FlatFill.Furnished;
    // the number beside the front door
    private readonly string _plate = "11.03";

    private readonly List<(float[] Line, MeshInstance3D Mesh, float[] Shown)> _walls = [];
    private readonly Dictionary<string, Node3D> _parts = [];
    private readonly Camera3D _camera = new() { Fov = 60, Current = true };
    private readonly CharacterRenderer _people = CharacterRenderer.Create();
    private Node3D? _door;
    private int _doorWall = -1;
    // the tower flat has a glass front the camera stays behind
    private readonly bool _glass;
    // the size of a home of the story
    private readonly (float Width, float Depth)? _outer;
    public Camera3D Camera => _camera;

    /// <summary>A home of the story: its baked inside, the walls of its plan and its own lamps; no tower around it.</summary>
    public FlatScene(FlatVertex[] model, FlatVertex[]? door, IReadOnlyList<float[]> walls, Color wall, double width, double depth, double hour, IReadOnlyList<float[]> lights)
    {
        AddChild(Mesh(model));
        if (door is not null) AddChild(_door = Mesh(door));
        // the plan leaves the window side open: a wall with windows stands there, and it sinks like the others
        Walls([.. walls, [0, 0, (float)width, 0]], wall, depth);
        _outer = ((float)width, (float)depth);
        Windows((float)width);
        Garden((float)width, (float)depth);
        Light(hour, lights);
        AddChild(_people);
        AddChild(_camera);
    }

    private void Walls(IReadOnlyList<float[]> walls, Color colour, double depth)
    {
        for (var i = 0; i < walls.Count; i++)
        {
            var w = walls[i];
            var mesh = Wall(w, colour);
            AddChild(mesh);
            float[] shown = [1];
            _walls.Add((w, mesh, shown));
            if (Math.Abs(w[1] - w[3]) < 0.01 && w[1] >= depth - 0.01) _doorWall = i;
        }
    }

    /// <param name="walls">The inner and outer walls of this flat's plan.</param>
    /// <param name="hour">The time of day, for the sun.</param>
    public FlatScene(IReadOnlyList<float[]> walls, Color wall, double width, double depth, double hour, int floor = ModelFloor, FlatFill fill = FlatFill.Furnished,
        string plate = "11.03")
    {
        _model ??= FlatModel.Load(GamePaths.DataSource("home", "flat.bin.gz"));
        (_fill, _plate) = (fill, plate);
        foreach (var (name, vertices) in _model)
        {
            // without furniture there is no couch, television, bed or stack of boxes either; the fryer belongs to the kitchen
            if (fill != FlatFill.Furnished && name is "replace:bank" or "replace:tv" or "replace:bed" or "replace:dozen") continue;
            var part = Mesh(fill != FlatFill.Furnished && name == "base" ? _unfurnished ??= FlatModel.Unfurnished(vertices) : vertices);
            _parts[name] = part;
            AddChild(part);
        }
        _door = _parts.GetValueOrDefault("door");
        _glass = true;
        Walls(walls, wall, depth);
        Light(hour, [[3.4f, 2.3f, 2.6f, 6.9f], [8.9f, 2.3f, 2.2f, 6.2f], [7.2f, 2.3f, 7.3f, 6.9f], [1.7f, 2.3f, 8.4f, 3.1f]]);
        Around(width, depth, floor);
        Finish(walls, depth);
        Ceiling((float)width, (float)depth);
        AddChild(_people);
        AddChild(_camera);
    }

    // seen from below only (the cameras of the talk): the follow camera above looks straight through it
    private void Ceiling(float width, float depth) => AddChild(new MeshInstance3D
    {
        Mesh = new PlaneMesh
        {
            Size = new Vector2(width, depth), FlipFaces = true,
            Material = new StandardMaterial3D { AlbedoColor = new Color("f1eee6"), Roughness = 1, EmissionEnabled = true, Emission = new Color("f1eee6"), EmissionEnergyMultiplier = 0.18f },
        },
        Position = new Vector3(width / 2, (float)FlatModel.WallHeight, depth / 2),
        CastShadow = GeometryInstance3D.ShadowCastingSetting.Off,
    });

    /// <summary>
    /// The little there is on the first day: a mattress, three moving boxes (two to sit on, one with clothes), the laptop
    /// and Oma's mustard on the counter. A bought piece takes the place of what it replaces.
    /// </summary>
    public void Bare(bool bed, bool couch, bool cupboard)
    {
        var card = new Color("b98a54");
        void MovingBox(float[] on, float height)
        {
            var (x, z, w, d) = ((on[0] + on[2]) / 2, (on[1] + on[3]) / 2, on[2] - on[0], on[3] - on[1]);
            Box(this, x, height / 2, z, w, height, d, card);
            Box(this, x, height + 0.003f, z, w, 0.006f, 0.09f, card.Darkened(0.25f));
        }
        if (!couch)
            foreach (var seat in FlatModel.SeatBoxes) MovingBox(seat, (float)FlatModel.CouchSeat);
        if (!cupboard) MovingBox(FlatModel.ClothesBox, 0.55f);
        if (!bed)
        {
            var m = FlatModel.Mattress;
            var (x, z, w, d) = ((m[0] + m[2]) / 2, (m[1] + m[3]) / 2, m[2] - m[0], m[3] - m[1]);
            Box(this, x, 0.11f, z, w, 0.18f, d, new Color("e8e2d2"));
            Box(this, x, 0.22f, z + 0.3f, w + 0.03f, 0.05f, d - 0.65f, new Color("2f6fb0"));
            Box(this, x, 0.25f, m[1] + 0.25f, w - 0.3f, 0.1f, 0.32f, new Color("ddd5c4"));
        }
        // the laptop on the floor by the west wall
        Box(this, 0.7f, 0.035f, 1.9f, 0.26f, 0.02f, 0.36f, Dark);
        Box(this, 0.57f, 0.15f, 1.9f, 0.02f, 0.22f, 0.36f, Dark);
        Box(this, 0.583f, 0.15f, 1.9f, 0.004f, 0.18f, 0.31f, new Color("8fb7d8"));
        Props();
    }

    /// <summary>One look at the whole home from above with everybody in it, for the warm-up (Warmup).</summary>
    internal void Warm(PersonStyle style, IEnumerable<Gde.Economy.VisitFolk> folk)
    {
        _camera.Position = new Vector3(6, 18, 5);
        _camera.Rotation = new Vector3(-Mathf.Pi / 2, 0, 0);
        _people.Begin();
        _people.Show(default(PlayerId), new WorldPos(5, 5, Floor), 0, 0, style, CharacterAction.Sit);
        var at = 0;
        foreach (var person in folk)
        {
            var name = person.Id == "oma" ? "oma-trijntje" : person.Id;
            var seed = Gde.Cutscenes.FilmHeads.Seed("speaker." + name, person.Id == "oma");
            _people.Set(Companion + 1 + at, new WorldPos(3 + at, 4, Floor), 0, 0, seed);
            if (CharacterRenderer.FigureOf(name) is { } figure) _people.Portray(Companion + 1 + at, figure);
            at++;
        }
        _people.Draw(1, 0, 0, _camera, 0);
        AddChild(new WorldSign { Text = "?", Position = new Vector3(5, 2.1f, 5), Billboard = BaseMaterial3D.BillboardModeEnum.Enabled, PixelSize = 0.004f, OutlineSize = 10 });
    }

    /// <summary>A piece of the fixed furniture that a bought one replaces.</summary>
    public void Replace(string piece)
    {
        if (_parts.TryGetValue("replace:" + piece, out var part)) part.Visible = false;
    }

    internal static Node3D Mesh(FlatVertex[] vertices)
    {
        var node = new Node3D();
        foreach (var (unlit, glass) in new[] { (false, false), (true, false), (false, true) })
        {
            using var tool = new SurfaceTool();
            tool.Begin(Godot.Mesh.PrimitiveType.Triangles);
            var any = false;
            for (var i = 0; i + 2 < vertices.Length; i += 3)
            {
                var first = vertices[i];
                if (first.A < 255 != glass || !glass && first.Unlit != unlit || glass && unlit) continue;
                any = true;
                Vector3 a = At(first), b = At(vertices[i + 1]), c = At(vertices[i + 2]);
                tool.SetNormal((b - a).Cross(c - a).Normalized());
                // Godot's front faces run the other way round than those of three.js
                foreach (var v in (ReadOnlySpan<FlatVertex>)[first, vertices[i + 2], vertices[i + 1]])
                {
                    tool.SetColor(Color.Color8(v.R, v.G, v.B, v.A));
                    tool.AddVertex(At(v));
                }
            }
            if (!any) continue;
            var material = new StandardMaterial3D { VertexColorUseAsAlbedo = true, VertexColorIsSrgb = true, Roughness = 0.85f };
            if (unlit) material.ShadingMode = BaseMaterial3D.ShadingModeEnum.Unshaded;
            if (glass) material.Transparency = BaseMaterial3D.TransparencyEnum.Alpha;
            tool.SetMaterial(material);
            node.AddChild(new MeshInstance3D { Mesh = tool.Commit(), CastShadow = glass ? GeometryInstance3D.ShadowCastingSetting.Off : GeometryInstance3D.ShadowCastingSetting.On });
        }
        return node;

        static Vector3 At(FlatVertex v) => new(v.X, v.Y, v.Z);
    }

    /// <summary>A wall of the floor plan, at full height.</summary>
    internal static MeshInstance3D Wall(float[] line, Color colour)
    {
        var along = new Vector2(line[2] - line[0], line[3] - line[1]);
        var mesh = new MeshInstance3D
        {
            Mesh = new BoxMesh { Size = new Vector3(along.Length(), 1, (float)FlatModel.WallThick), Material = new StandardMaterial3D { AlbedoColor = colour, Roughness = 0.95f } },
            Position = new Vector3((line[0] + line[2]) / 2, 0, (line[1] + line[3]) / 2),
            Rotation = new Vector3(0, -along.Angle(), 0),
        };
        Raise(mesh, 1);
        return mesh;
    }

    internal static void Raise(MeshInstance3D wall, float share)
    {
        var height = (float)FlatModel.WallHeight * share;
        wall.Scale = new Vector3(1, height, 1);
        wall.Position = new Vector3(wall.Position.X, height / 2, wall.Position.Z);
    }

    private void Light(double hour, IReadOnlyList<float[]> lamps)
    {
        // full day from eight to eight, dark around midnight
        var day = (float)Math.Clamp(Math.Cos((hour - 13.5) / 24 * Math.Tau) * 1.4 + 0.55, 0, 1);
        AddChild(new WorldEnvironment
        {
            Environment = new Godot.Environment
            {
                BackgroundMode = Godot.Environment.BGMode.Sky,
                BackgroundEnergyMultiplier = 0.12f + 0.88f * day,
                Sky = new Sky
                {
                    SkyMaterial = new ProceduralSkyMaterial
                    {
                        SkyTopColor = new Color(0.35f, 0.55f, 0.85f), SkyHorizonColor = new Color(0.75f, 0.82f, 0.88f),
                        GroundHorizonColor = new Color(0.66f, 0.7f, 0.66f), GroundBottomColor = new Color(0.3f, 0.38f, 0.26f),
                    },
                },
                AmbientLightSource = Godot.Environment.AmbientSource.Color,
                AmbientLightColor = new Color(1, 0.97f, 0.93f), AmbientLightEnergy = 0.28f + 0.22f * day,
                TonemapMode = Godot.Environment.ToneMapper.Filmic,
            },
        });
        AddChild(new DirectionalLight3D { RotationDegrees = new Vector3(-52, 150, 0), LightEnergy = 0.75f * day, ShadowEnabled = true });
        var warm = new Color(1, 0.86f, 0.69f);
        foreach (var lamp in lamps)
            AddChild(new OmniLight3D { Position = new Vector3(lamp[0], lamp[1], lamp[2]), LightColor = warm, LightEnergy = lamp[3] * 0.13f * (1 - 0.6f * day), OmniRange = 7.5f, OmniAttenuation = 1.5f });
    }

    // the tower below the flat and the ground it stands on
    private void Around(double width, double depth, int level)
    {
        float storeys = level * 3 + 1;
        float right = (float)width, far = (float)depth;
        foreach (var v in _model!["base"])
            (right, far) = (Math.Max(right, v.X), Math.Max(far, v.Z));
        AddChild(new MeshInstance3D
        {
            Mesh = new BoxMesh { Size = new Vector3(right, storeys, far), Material = new StandardMaterial3D { AlbedoColor = new Color("d39b55") } },
            Position = new Vector3(right / 2, -3.2f - storeys / 2, far / 2),
        });
        var glass = new StandardMaterial3D { AlbedoColor = new Color("5d7f94"), Roughness = 0.2f };
        for (var floor = 1; floor < level; floor++)
            AddChild(new MeshInstance3D
            {
                Mesh = new BoxMesh { Size = new Vector3(right + 0.05f, 1.4f, far + 0.05f), Material = glass },
                Position = new Vector3(right / 2, -2.2f - floor * 3, far / 2),
            });
        AddChild(new MeshInstance3D
        {
            Mesh = new PlaneMesh { Size = new Vector2(2400, 2400), Material = new StandardMaterial3D { AlbedoColor = new Color("6f8456"), Roughness = 1 } },
            Position = new Vector3(right / 2, -3.2f - storeys, far / 2),
        });
    }

    // the baked model has no canvas pictures: the words of the signs are written here
    private static void Sign(Node3D on, string text, Vector3 at, float turn, float size)
    {
        on.AddChild(new MeshInstance3D
        {
            Mesh = new QuadMesh { Size = new Vector2(text.Length * 40 * size, 64 * size), Material = new StandardMaterial3D { AlbedoColor = new Color("22262a") } },
            Position = at - new Basis(Vector3.Up, turn).Z * 0.004f, Rotation = new Vector3(0, turn, 0),
        });
        on.AddChild(new WorldSign { Text = text, Position = at, Rotation = new Vector3(0, turn, 0), PixelSize = size, FontSize = 48, Modulate = new Color("f1efe9"), OutlineSize = 0, DoubleSided = false });
    }

    private bool Beyond(float[] line, Vector3 camera)
    {
        if (_outer is not var (width, depth)) return false;
        bool Past(float at, float edge, float side) => Math.Abs(at - edge) < 0.05f && side > 0;
        return line[1] == line[3] ? Past(line[1], 0, -camera.Z) || Past(line[1], depth, camera.Z - depth)
            : Past(line[0], 0, -camera.X) || Past(line[0], width, camera.X - width);
    }

    /// <summary>
    /// One frame: the camera behind the player at this yaw and pitch, the walls in its way down, the two of them drawn.
    /// </summary>
    public void Frame(PlayerId me, double x, double z, double heading, double speed, PersonStyle style, int? companion, double yaw, double pitch, double delta,
        IReadOnlyList<(int Seed, string Figure, double X, double Z, double Heading, double Speed)>? folk = null, IReadOnlyList<RoomGuest>? guests = null,
        CharacterAction doing = CharacterAction.Move, FlatActor? mate = null)
    {
        var pivot = new Vector3((float)x, 1.3f, (float)z);
        // the same signs as the camera outside: yaw 0 looks along +z, a higher pitch looks further down
        double flat = Math.Cos(pitch) * CameraReach;
        var wanted = new Vector3((float)(x - Math.Sin(yaw) * flat), (float)Math.Max(CameraLow, 1.3 + Math.Sin(pitch) * CameraReach),
            (float)(z - Math.Cos(yaw) * flat));
        // stays on this side of the glass: in along the line, and higher the closer it comes
        if (_glass && wanted.Z < GlassClear && z > wanted.Z)
        {
            var share = (float)Math.Max(0, (z - GlassClear) / (z - wanted.Z));
            var near = new Vector3((float)x + (wanted.X - (float)x) * share, wanted.Y, (float)z + (wanted.Z - (float)z) * share);
            near.Y += (float)Math.Max(0, 1.6 - new Vector2(near.X - (float)x, near.Z - (float)z).Length()) * 0.6f;
            wanted = near;
        }
        if (_camera.Fov != 60) _camera.Fov = 60;
        _camera.Position = wanted;
        // straight above the player (at the glass) "up" has no direction: there the top of the picture is where the yaw looks
        var away = wanted - pivot;
        var up = new Vector2(away.X, away.Z).LengthSquared() > 0.001f ? Vector3.Up : new Vector3((float)Math.Sin(yaw), 0, (float)Math.Cos(yaw));
        if (away.LengthSquared() > 0.01f) _camera.LookAt(pivot, up);
        Sink(wanted, delta, new FlatPoint(x, z));
        _people.Begin();
        _people.Show(me, new WorldPos(x, z, Floor), heading, speed, style, doing);
        if (companion is { } seed)
        {
            // after the talk in the flat Tammo or Tessa stands where it left them; else they sit on the couch
            if (mate is null)
                _people.Set(Companion, new WorldPos(FlatModel.Couch.X, FlatModel.Couch.Z, Floor + FlatModel.CouchSeat - _people.SeatContact(seed)),
                    -Math.PI / 2, 0, seed, AgeGroup.Adult, CharacterAction.Sit);
            else _people.Set(Companion, new WorldPos(mate.At.X, mate.At.Z, Floor), mate.Heading, mate.Speed, seed);
        }
        foreach (var person in folk ?? [])
        {
            _people.Set(Companion + 1 + person.Seed, new WorldPos(person.X, person.Z, Floor), person.Heading, person.Speed, person.Seed);
            if (CharacterRenderer.FigureOf(person.Figure) is { } figure) _people.Portray(Companion + 1 + person.Seed, figure);
        }
        Guests(guests ?? []);
        _people.Draw(1, 0, 0, _camera, delta);
    }

    private void Sink(Vector3 camera, double delta, params ReadOnlySpan<FlatPoint> watched)
    {
        for (var i = 0; i < _walls.Count; i++)
        {
            var (line, mesh, shown) = _walls[i];
            // an outer wall of a home of the story goes down as soon as the camera is past it: a doorway must not keep it up
            var blocks = Beyond(line, camera);
            foreach (var at in watched) blocks |= FlatModel.Blocks(line, camera.X, camera.Z, at.X, at.Z);
            var target = blocks ? (float)(FlatModel.CutHeight / FlatModel.WallHeight) : 1;
            shown[0] = Mathf.MoveToward(shown[0], target, (float)delta * 6);
            Raise(mesh, shown[0]);
            if (i == _doorWall && _door is not null) _door.Scale = new Vector3(1, shown[0], 1);
        }
        FollowWalls();
    }

    private Node3D? _talkedOf;
    private FlatBeat? _shot;

    // the mustard of Oma on the counter and the card on the fridge
    private void Props()
    {
        if (_talkedOf is not null) return;
        AddChild(_talkedOf = new Node3D());
        var (mx, my, mz) = FlatStaging.Mustard;
        Box(_talkedOf, (float)mx, (float)my, (float)mz, 0.11f, 0.15f, 0.11f, new Color("d9a53a"));
        Box(_talkedOf, (float)mx, (float)my + 0.095f, (float)mz, 0.12f, 0.04f, 0.12f, new Color("a8452f"));
        var (cx, cy, cz) = FlatStaging.Card;
        Box(_talkedOf, (float)cx, (float)cy, (float)cz, 0.02f, 0.17f, 0.24f, new Color("f4f2ec"));
        Box(_talkedOf, (float)cx - 0.012f, (float)cy, (float)cz, 0.006f, 0.1f, 0.18f, new Color("d8342c"));
    }

    /// <summary>One frame of the talk in the flat: both where the scene has them, the camera of the beat.</summary>
    public void Stage(PlayerId me, FlatActor mine, PersonStyle style, int companion, FlatActor other, bool iSpeak, bool theySpeak, FlatBeat beat,
        double delta, IReadOnlyList<RoomGuest> guests)
    {
        Props();
        var (ex, ey, ez) = beat.Eye;
        var (lx, ly, lz) = beat.Look;
        var (eye, look) = (new Vector3((float)ex, (float)ey, (float)ez), new Vector3((float)lx, (float)ly, (float)lz));
        // a cut to the new set up, then a slow push in
        if (!ReferenceEquals(_shot, beat)) (_shot, _camera.Position) = (beat, eye);
        else _camera.Position = _camera.Position.MoveToward(eye.Lerp(look, 0.12f), (float)delta * 0.12f);
        _camera.Fov = beat.Fov;
        _camera.LookAt(look, Vector3.Up);
        Sink(_camera.Position, delta <= 0 ? 1 : delta, mine.At, other.At);
        _people.Begin();
        _people.Show(me, new WorldPos(mine.At.X, mine.At.Z, Floor), mine.Heading, mine.Speed, style,
            iSpeak && mine.Speed == 0 ? CharacterAction.Talk : CharacterAction.Move);
        _people.Set(Companion, new WorldPos(other.At.X, other.At.Z, Floor), other.Heading, other.Speed, companion,
            action: theySpeak && other.Speed == 0 ? CharacterAction.Talk : CharacterAction.Move);
        Guests(guests);
        _people.Draw(1, 0, 0, _camera, delta);
    }

    private readonly Dictionary<PlayerId, Label3D> _names = [];

    // the other players in this room, with their names; who left is taken away
    private void Guests(IReadOnlyList<RoomGuest> guests)
    {
        foreach (var gone in _names.Keys.Where(id => guests.All(g => g.Player != id)).ToArray())
        {
            _people.Hide(gone);
            _names.Remove(gone, out var label);
            label!.QueueFree();
        }
        foreach (var g in guests)
        {
            _people.Show(g.Player, new WorldPos(g.X, g.Z, Floor), g.Heading, g.Speed, g.Style, CharacterAction.Move);
            if (!_names.TryGetValue(g.Player, out var name)) AddChild(_names[g.Player] = name = RoomGuest.Tag(g));
            name.Position = new Vector3((float)g.X, Floor + 2.1f, (float)g.Z);
        }
    }
}
