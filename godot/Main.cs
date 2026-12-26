using System.Collections.Generic;
using System.Text.Json;
using Godot;

// Godot experiment: a piece of the city centre from the built world (data/city.json) with a drivable car.
public partial class Main : Node3D
{
    private record Building(float[][] pts, float h, string type);
    private record Road(float[][] pts, float w, string cat);
    private record Water(float[][] pts, float w);
    private record Green(float[][] pts);
    private record City(List<Building> buildings, List<Road> roads, List<Water> water, List<Green> green, List<float[]> trees);

    private Car _car;
    private Camera3D _camera;
    private Label _hud;
    private string _shot;
    private bool _above;
    private int _frame;

    public override void _Ready()
    {
        var city = JsonSerializer.Deserialize<City>(FileAccess.GetFileAsString("res://data/city.json"));
        AddLight();
        AddGround();
        AddGreen(city.green);
        AddWater(city.water);
        AddRoads(city.roads);
        AddBuildings(city.buildings);
        AddTrees(city.trees);
        AddCar(city.roads);
        AddHud(city.buildings.Count);
        foreach (var arg in OS.GetCmdlineUserArgs())
        {
            if (arg.StartsWith("--shot=")) _shot = arg.Substring(7);
            if (arg == "--above") _above = true; // overview camera for a top view
            if (arg == "--gas") Input.ParseInputEvent(new InputEventKey { PhysicalKeycode = Key.W, Pressed = true }); // driving test
        }
    }

    private void AddLight()
    {
        AddChild(new DirectionalLight3D
        {
            RotationDegrees = new Vector3(-48, -35, 0),
            ShadowEnabled = true,
            DirectionalShadowMaxDistance = 300,
            LightEnergy = 1.1f,
        });
        var sky = new Sky { SkyMaterial = new ProceduralSkyMaterial { SkyTopColor = new Color("5b93d6"), SkyHorizonColor = new Color("cfe3f2") } };
        AddChild(new WorldEnvironment
        {
            Environment = new Godot.Environment
            {
                BackgroundMode = Godot.Environment.BGMode.Sky,
                Sky = sky,
                AmbientLightSource = Godot.Environment.AmbientSource.Sky,
                AmbientLightEnergy = 0.8f,
                TonemapMode = Godot.Environment.ToneMapper.Filmic,
                FogEnabled = false,
                FogDensity = 0.0012f,
                FogLightColor = new Color("cfe3f2"),
            },
        });
    }

    private static StandardMaterial3D Matte(Color color) => new() { AlbedoColor = color, Roughness = 0.95f, CullMode = BaseMaterial3D.CullModeEnum.Disabled };

    private MeshInstance3D Commit(SurfaceTool st, Color color, bool solid = false)
    {
        st.GenerateNormals();
        var mesh = st.Commit();
        var node = new MeshInstance3D { Mesh = mesh, MaterialOverride = Matte(color) };
        AddChild(node);
        if (solid)
        {
            var shape = mesh.CreateTrimeshShape();
            shape.BackfaceCollision = true;
            var body = new StaticBody3D();
            body.AddChild(new CollisionShape3D { Shape = shape });
            AddChild(body);
        }
        return node;
    }

    private static SurfaceTool Begin()
    {
        var st = new SurfaceTool();
        st.Begin(Mesh.PrimitiveType.Triangles);
        st.SetSmoothGroup(uint.MaxValue);
        return st;
    }

    private static Vector2[] Ring(float[][] pts)
    {
        var count = pts.Length;
        if (count > 1 && pts[0][0] == pts[count - 1][0] && pts[0][1] == pts[count - 1][1]) count--;
        var ring = new Vector2[count];
        for (var i = 0; i < count; i++) ring[i] = new Vector2(pts[i][0], pts[i][1]);
        return ring;
    }

    private static void Flat(SurfaceTool st, Vector2[] ring, float y)
    {
        foreach (var i in Geometry2D.TriangulatePolygon(ring)) st.AddVertex(new Vector3(ring[i].X, y, ring[i].Y));
    }

    private static void Quad(SurfaceTool st, Vector3 a, Vector3 b, Vector3 c, Vector3 d)
    {
        st.AddVertex(a); st.AddVertex(b); st.AddVertex(c);
        st.AddVertex(a); st.AddVertex(c); st.AddVertex(d);
    }

    private static void Ribbon(SurfaceTool st, float[][] pts, float width, float y)
    {
        for (var i = 0; i + 1 < pts.Length; i++)
        {
            var a = new Vector2(pts[i][0], pts[i][1]);
            var b = new Vector2(pts[i + 1][0], pts[i + 1][1]);
            var along = (b - a).Normalized();
            var side = new Vector2(-along.Y, along.X) * (width / 2);
            // slightly lengthened so bends do not gape
            a -= along * (width / 4);
            b += along * (width / 4);
            Quad(st, new(a.X + side.X, y, a.Y + side.Y), new(b.X + side.X, y, b.Y + side.Y),
                new(b.X - side.X, y, b.Y - side.Y), new(a.X - side.X, y, a.Y - side.Y));
        }
    }

    private void AddGround()
    {
        var st = Begin();
        Quad(st, new(-800, 0, -800), new(800, 0, -800), new(800, 0, 800), new(-800, 0, 800));
        Commit(st, new Color("8d8a83"), true);
    }

    private void AddGreen(List<Green> green)
    {
        var st = Begin();
        foreach (var g in green) Flat(st, Ring(g.pts), 0.02f);
        Commit(st, new Color("6c9a4b"));
    }

    private void AddWater(List<Water> water)
    {
        var st = Begin();
        foreach (var w in water)
        {
            if (w.w > 0) Ribbon(st, w.pts, w.w, 0.04f);
            else Flat(st, Ring(w.pts), 0.04f);
        }
        Commit(st, new Color("3f6f8f"));
    }

    private void AddRoads(List<Road> roads)
    {
        var cars = Begin();
        var other = Begin();
        var i = 0;
        foreach (var r in roads)
        {
            var lift = (i++ % 8) * 0.001f; // against z-fighting on junctions
            if (r.cat == "cycle") Ribbon(other, r.pts, r.w, 0.07f + lift);
            else Ribbon(cars, r.pts, r.w, 0.06f + lift);
        }
        Commit(cars, new Color("55565c"));
        Commit(other, new Color("9c5a48"));
    }

    private void AddBuildings(List<Building> buildings)
    {
        var wallColors = new[] { new Color("a8563c"), new Color("b96f4d"), new Color("8f4a39"), new Color("cbb894"), new Color("d8d2c4") };
        var walls = new SurfaceTool[wallColors.Length];
        for (var i = 0; i < walls.Length; i++) walls[i] = Begin();
        var roofs = Begin();
        var index = 0;
        foreach (var b in buildings)
        {
            var ring = Ring(b.pts);
            if (ring.Length < 3) continue;
            var st = walls[(index++ * 7) % walls.Length];
            for (var i = 0; i < ring.Length; i++)
            {
                var p = ring[i];
                var q = ring[(i + 1) % ring.Length];
                Quad(st, new(p.X, 0, p.Y), new(q.X, 0, q.Y), new(q.X, b.h, q.Y), new(p.X, b.h, p.Y));
            }
            Flat(roofs, ring, b.h);
        }
        for (var i = 0; i < walls.Length; i++) Commit(walls[i], wallColors[i], true);
        Commit(roofs, new Color("4a4f58"));
    }

    private void AddTrees(List<float[]> trees)
    {
        var trunk = new MultiMesh { TransformFormat = MultiMesh.TransformFormatEnum.Transform3D, Mesh = new CylinderMesh { TopRadius = 0.2f, BottomRadius = 0.3f, Height = 3, RadialSegments = 5 }, InstanceCount = trees.Count };
        var crown = new MultiMesh { TransformFormat = MultiMesh.TransformFormatEnum.Transform3D, Mesh = new SphereMesh { Radius = 2.2f, Height = 4.4f, RadialSegments = 7, Rings = 4 }, InstanceCount = trees.Count };
        for (var i = 0; i < trees.Count; i++)
        {
            var at = new Vector3(trees[i][0], 0, trees[i][1]);
            var scale = 0.8f + (i % 5) * 0.12f;
            var basis = Basis.Identity.Scaled(Vector3.One * scale);
            trunk.SetInstanceTransform(i, new Transform3D(basis, at + Vector3.Up * 1.5f * scale));
            crown.SetInstanceTransform(i, new Transform3D(basis, at + Vector3.Up * 4.4f * scale));
        }
        AddChild(new MultiMeshInstance3D { Multimesh = trunk, MaterialOverride = Matte(new Color("6b4a33")) });
        AddChild(new MultiMeshInstance3D { Multimesh = crown, MaterialOverride = Matte(new Color("4f8a3c")) });
    }

    private void AddCar(List<Road> roads)
    {
        // start on the car road closest to the Grote Markt
        var start = Vector2.Zero;
        var heading = Vector2.Up;
        var best = float.MaxValue;
        foreach (var r in roads)
        {
            if (r.cat == "cycle" || r.w < 5) continue;
            for (var i = 0; i + 1 < r.pts.Length; i++)
            {
                var a = new Vector2(r.pts[i][0], r.pts[i][1]);
                var b = new Vector2(r.pts[i + 1][0], r.pts[i + 1][1]);
                var mid = (a + b) / 2;
                if (a.DistanceTo(b) < 8 || mid.Length() >= best) continue;
                best = mid.Length();
                start = mid;
                heading = (b - a).Normalized();
            }
        }
        _car = new Car { Position = new Vector3(start.X, 0.9f, start.Y) };
        _car.Rotation = new Vector3(0, Mathf.Atan2(-heading.X, -heading.Y), 0);
        AddChild(_car);
        _camera = new Camera3D { Fov = 65, Far = 1500 };
        AddChild(_camera);
        _camera.GlobalPosition = _car.ToGlobal(new Vector3(0, 6, 12));
        _camera.LookAt(_car.GlobalPosition + Vector3.Up);
    }

    private void AddHud(int buildingCount)
    {
        var layer = new CanvasLayer();
        _hud = new Label { Position = new Vector2(16, 12) };
        _hud.AddThemeFontSizeOverride("font_size", 18);
        _hud.AddThemeColorOverride("font_outline_color", Colors.Black);
        _hud.AddThemeConstantOverride("outline_size", 6);
        _hud.SetMeta("panden", buildingCount);
        layer.AddChild(_hud);
        AddChild(layer);
    }

    public override void _Process(double delta)
    {
        var target = _car.ToGlobal(new Vector3(0, 6, 12));
        _camera.GlobalPosition = _camera.GlobalPosition.Lerp(target, 1 - Mathf.Exp(-6 * (float)delta));
        _camera.LookAt(_car.GlobalPosition + Vector3.Up);
        if (_above)
        {
            _camera.GlobalPosition = new Vector3(120, 260, 330);
            _camera.LookAt(new Vector3(60, 0, -20));
        }
        _hud.Text = $"Proef in Godot · {_hud.GetMeta("panden")} panden · {Engine.GetFramesPerSecond()} beelden per seconde · {Mathf.Abs(_car.Speed) * 3.6f:0} km/u\nRijden: pijltjes of WASD";

        if (_shot == null) return;
        _frame++;
        if (_frame < 240 || Time.GetTicksMsec() < 6000) return;
        var error = GetViewport().GetTexture().GetImage().SavePng(_shot);
        GD.Print($"beeld: {error}, {_car.Speed * 3.6f:0} km/u, {Engine.GetFramesPerSecond()} fps, auto op {_car.GlobalPosition}, tekenopdrachten {Performance.GetMonitor(Performance.Monitor.RenderTotalDrawCallsInFrame)}");
        GetTree().Quit();
    }
}
