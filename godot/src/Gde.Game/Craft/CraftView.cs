using Gde.Game.Ui;
using Gde.Game.Characters;
using Godot;

namespace Gde.Game.Craft;

/// <summary>Balloons, the sign of the flight school and the rings, lines and marks of the running lesson.</summary>
public partial class CraftView : Node3D
{
    private readonly List<Node3D> _balloons = [];
    private readonly List<MeshInstance3D> _gliders = [];
    private readonly List<MeshInstance3D> _flames = [];
    private readonly List<(MeshInstance3D Ring, int Index)> _rings = [];
    private readonly List<(Node3D Node, double X, double Y, double Z)> _marks = [];
    private Lesson? _lesson;
    private Node3D? _desk;
    private MeshInstance3D? _gate;
    private const double DrawReach = 2500;

    private static readonly StandardMaterial3D Next = Glow(new Color(1f, 0.76f, 0.1f, 0.85f)), Later = Glow(new Color(1f, 0.92f, 0.63f, 0.5f)),
        Passed = Glow(new Color(0.36f, 1f, 0.48f, 0.5f)), Area = Glow(new Color(1f, 0.82f, 0.25f, 0.25f));

    private static StandardMaterial3D Glow(Color colour) => new()
    {
        AlbedoColor = colour, Transparency = BaseMaterial3D.TransparencyEnum.Alpha, ShadingMode = BaseMaterial3D.ShadingModeEnum.Unshaded,
        CullMode = BaseMaterial3D.CullModeEnum.Disabled, DisableFog = true,
    };

    private static MeshInstance3D Part(Node3D parent, Mesh mesh, Material material, Vector3 at)
    {
        var part = new MeshInstance3D { Mesh = mesh, MaterialOverride = material, Position = at };
        parent.AddChild(part);
        return part;
    }

    public void Sync(CraftModule craft, Lesson? lesson, double originX, double originY, Balloon? own = null, Driving.Pose? drawn = null)
    {
        Vector3 At(double x, double y, double z) => new((float)(x - originX), (float)z, (float)(y - originY));

        var desk = craft.Data.Desk;
        if (_desk is null)
        {
            _desk = new Node3D();
            var wood = new StandardMaterial3D { AlbedoColor = new Color(0.42f, 0.29f, 0.17f) };
            Part(_desk, new CylinderMesh { TopRadius = 0.08f, BottomRadius = 0.1f, Height = 3.2f }, wood, new Vector3(0, 1.6f, 0));
            Part(_desk, new BoxMesh { Size = new Vector3(3.4f, 1.3f, 0.12f) }, new StandardMaterial3D { AlbedoColor = new Color(0.05f, 0.08f, 0.05f) }, new Vector3(0, 2.9f, 0));
            foreach (var side in new[] { 1, -1 })
            {
                var sign = new WorldSign { Text = Gde.Game.Ui.Texts.Load()[new Gde.Core.TextKey("craft.school.title")], FontSize = 64, PixelSize = 0.0042f, Position = new Vector3(0, 2.9f, 0.08f * side) };
                if (side < 0) sign.RotationDegrees = new Vector3(0, 180, 0);
                _desk.AddChild(sign);
            }
            AddChild(_desk);
        }
        // only near the view, and never waiting for the disk: what is far away cannot be seen anyway
        bool Grounded(double x, double y) =>
            Math.Abs(x - originX) < DrawReach && Math.Abs(y - originY) < DrawReach && craft.World.Ready(x, y);
        _desk.Visible = Grounded(desk.X, desk.Y);
        if (_desk.Visible) _desk.Position = At(desk.X, desk.Y, craft.World.GroundHeight(desk.X, desk.Y));

        var balloons = craft.Balloons.Balloons;
        while (_balloons.Count < balloons.Count) AddBalloon(_balloons.Count);
        for (var i = 0; i < balloons.Count; i++)
        {
            var b = balloons[i];
            // a balloon that never left stands at a height that was not asked yet
            if (b.OnGround && Grounded(b.X, b.Y)) b.GroundHeight = craft.World.GroundHeight(b.X, b.Y);
            _balloons[i].Position = b == own && drawn is { } at ? At(at.X, at.Y, at.Height) : At(b.X, b.Y, b.GroundHeight + b.Altitude);
            _flames[i].Visible = b.Burning;
        }

        Aboard(balloons.Count, craft, originX, originY);

        var gliders = craft.Gliders.All;
        while (_gliders.Count < gliders.Count)
        {
            var model = new MeshInstance3D { Mesh = Gde.Game.VehicleModels.Models.Extra("zweefvliegtuig") };
            Gde.Game.VehicleModels.Models.Apply(model, Gde.Game.VehicleModels.Models.DefaultGlider);
            AddChild(model);
            _gliders.Add(model);
        }
        for (var i = 0; i < _gliders.Count; i++)
        {
            _gliders[i].Visible = i < gliders.Count;
            if (i >= gliders.Count) continue;
            var g = gliders[i];
            _gliders[i].Position = At(g.X, g.Y, craft.World.GroundHeight(g.X, g.Y) + g.Altitude);
            _gliders[i].Basis = new Basis(Vector3.Up, (float)(Math.PI / 2 - g.Heading)) * new Basis(Vector3.Back, (float)(-g.Turn * 0.35));
        }

        Clouds(gliders.Count > 0, originX, originY);
        if (!ReferenceEquals(lesson, _lesson)) Rebuild(lesson, craft);
        foreach (var (node, x, y, z) in _marks) node.Position = At(x, y, z);
        foreach (var (ring, index) in _rings) ring.MaterialOverride = index < _lesson!.Index ? Passed : index == _lesson.Index ? Next : Later;
    }

    private const int CloudPuffs = 4, CloudMost = 8;
    private const double CloudCell = 700, CloudReach = 3600, CloudHeight = 520;
    private MultiMeshInstance3D? _clouds;
    private (long, long, double, double) _cloudsAt;

    // a little cumulus over every column of rising air (thermiek3d.js): only while somebody is gliding
    private void Clouds(bool show, double originX, double originY)
    {
        if (_clouds is not null) _clouds.Visible = show;
        if (!show) return;
        var at = ((long)Math.Floor(originX / CloudCell), (long)Math.Floor(originY / CloudCell), originX, originY);
        if (_clouds is not null && at == _cloudsAt) return;
        _cloudsAt = at;
        if (_clouds is null)
        {
            var white = new StandardMaterial3D { ShadingMode = BaseMaterial3D.ShadingModeEnum.Unshaded, AlbedoColor = new Color(1, 1, 1, 0.85f), Transparency = BaseMaterial3D.TransparencyEnum.Alpha };
            var puff = new SphereMesh { Radius = 1, Height = 2, RadialSegments = 10, Rings = 5, Material = white };
            AddChild(_clouds = new MultiMeshInstance3D { Multimesh = new MultiMesh { TransformFormat = MultiMesh.TransformFormatEnum.Transform3D, Mesh = puff, InstanceCount = CloudPuffs * CloudMost } });
        }
        var cells = (int)(CloudReach / CloudCell);
        var n = 0;
        // ring by ring, so the nearest columns get their cloud first
        for (var ring = 0; ring <= cells; ring++)
        for (var i = -ring; i <= ring; i++)
        for (var j = -ring; j <= ring; j++)
        {
            if (Math.Max(Math.Abs(i), Math.Abs(j)) != ring || n >= CloudPuffs * CloudMost) continue;
            double x = (at.Item1 + i + 0.5) * CloudCell, y = (at.Item2 + j + 0.5) * CloudCell;
            if (GliderSystem.Thermal(x, y) <= 0) continue;
            for (var k = 0; k < CloudPuffs; k++)
            {
                var turn = (x * 0.013 + y * 0.029 + k * 1.7) % Math.Tau;
                var size = 55f - k * 6;
                var place = new Vector3((float)(x + Math.Cos(turn) * k * 28 - originX), (float)(CloudHeight + k * 8), (float)(y + Math.Sin(turn) * k * 28 - originY));
                _clouds.Multimesh.SetInstanceTransform(n++, new Transform3D(Basis.FromScale(new Vector3(size, size * 0.45f, size)), place));
            }
        }
        _clouds.Multimesh.VisibleInstanceCount = n;
    }

    /// <summary>The ring of the flight duty's next gate, or nothing when the next stop is the field.</summary>
    public void Gate(FlightDutyLeg? leg, double originX, double originY)
    {
        if (leg is not { Height: > 0 })
        {
            if (_gate is not null) _gate.Visible = false;
            return;
        }
        if (_gate is null)
        {
            const float size = (float)FlightDutySystem.GateRadius / 4;
            AddChild(_gate = new MeshInstance3D { Mesh = new TorusMesh { InnerRadius = size - 3, OuterRadius = size + 3 }, MaterialOverride = Next });
        }
        _gate.Visible = true;
        var at = new Vector3((float)(leg.X - originX), (float)leg.Height, (float)(leg.Y - originY));
        // the ring faces whoever flies towards it
        var yaw = (float)Math.Atan2(-at.X, -at.Z);
        _gate.Transform = new Transform3D(new Basis(Vector3.Up, yaw) * new Basis(Vector3.Right, Mathf.Pi / 2), at);
    }

    // the balloons of the JavaScript game in three envelopes, with a flame while the burner is on
    private void AddBalloon(int i)
    {
        var balloon = new Node3D();
        var model = new MeshInstance3D { Mesh = Gde.Game.VehicleModels.Models.Extra($"luchtballon-{i % 3}") };
        Gde.Game.VehicleModels.Models.Apply(model, Colors.White);
        balloon.AddChild(model);
        var flame = Part(balloon, new CylinderMesh { TopRadius = 0, BottomRadius = 0.28f, Height = 1.6f }, Glow(new Color(1f, 0.63f, 0.25f, 0.9f)), new Vector3(0, 3.25f, 0));
        AddChild(balloon);
        _balloons.Add(balloon);
        _flames.Add(flame);
    }

    private CharacterRenderer? _people;

    // who is aboard stands in the basket, one on each side (game/js/basketrider.js)
    private void Aboard(int count, CraftModule craft, double originX, double originY)
    {
        if (GetViewport().GetCamera3D() is not { } camera) return;
        _time += GetProcessDeltaTime();
        var balloons = craft.Balloons.Balloons;
        var any = false;
        for (var i = 0; i < count; i++)
        {
            var b = balloons[i];
            if (b.Pilot is null && b.Passenger is null) continue;
            if (_people is null) AddChild(_people = CharacterRenderer.Create());
            var floor = _balloons[i].Position + new Vector3(0, 0.12f, 0);
            if (b.Pilot is not null) _people.Extra(i * 2 + 1, floor + new Vector3(-0.12f, 0, 0.28f), 0.4f, i * 2 + 311, Gde.Anim.Clip.Idle, (float)_time);
            if (b.Passenger is not null) _people.Extra(i * 2 + 2, floor + new Vector3(0.12f, 0, -0.28f), -2.6f, i * 2 + 312, Gde.Anim.Clip.Idle, (float)_time);
            any = true;
        }
        // one draw with nobody aboard clears whoever was there
        if (_people is not null && (any || _aboard)) _people.Draw(1, originX, originY, camera, 0);
        _aboard = any;
    }

    private bool _aboard;
    private double _time;

    private void Rebuild(Lesson? lesson, CraftModule craft)
    {
        foreach (var (node, _, _, _) in _marks) node.QueueFree();
        _marks.Clear();
        _rings.Clear();
        _lesson = lesson;
        if (lesson is null) return;

        MeshInstance3D Mark(Mesh mesh, Material material, double x, double y, double z, float yaw = 0)
        {
            var node = new MeshInstance3D { Mesh = mesh, MaterialOverride = material, Rotation = new Vector3(0, yaw, 0) };
            AddChild(node);
            _marks.Add((node, x, y, z));
            return node;
        }
        double Ground(double x, double y) => craft.World.GroundHeight(x, y);
        void Column(double x, double y, float height, float radius, Material material) =>
            Mark(new CylinderMesh { TopRadius = radius, BottomRadius = radius, Height = height, RadialSegments = 14, CapTop = false, CapBottom = false }, material, x, y, Ground(x, y) + height / 2);
        // a flat sheet, its length along the heading
        void Sheet(double x, double y, double z, double length, double width, double heading, Material material) =>
            Mark(new PlaneMesh { Size = new Vector2((float)length, (float)width) }, material, x, y, z, (float)-heading);

        switch (lesson.Def.Kind)
        {
            case LessonKind.Rings or LessonKind.Circuit:
                for (var i = 0; i < lesson.Gates.Length; i++)
                {
                    var g = lesson.Gates[i];
                    var size = (float)g.Size;
                    var ring = Mark(new TorusMesh { InnerRadius = size - Math.Max(0.5f, size * 0.05f), OuterRadius = size + Math.Max(0.5f, size * 0.05f) }, Later, g.X, g.Y, g.Z);
                    ring.Basis = new Basis(Vector3.Up, (float)Math.Atan2(g.Nx, g.Ny)) * new Basis(Vector3.Right, Mathf.Pi / 2);
                    _rings.Add((ring, i));
                }
                break;
            case LessonKind.Slalom:
                foreach (var g in lesson.Gates) Column(g.X, g.Y, lesson.Def.Aircraft == Aircraft.Plane ? 260 : 160, 4, g.Size > 0 ? Passed : Area);
                break;
            case LessonKind.Gap:
                foreach (var g in lesson.Gates)
                {
                    var yaw = (float)Math.Atan2(g.Nx, g.Ny);
                    Mark(new BoxMesh { Size = new Vector3((float)g.Size, 0.6f, 0.6f) }, Next, g.X, g.Y, g.Z + g.High, yaw);
                    foreach (var side in new[] { -1, 1 })
                        Mark(new BoxMesh { Size = new Vector3(0.6f, (float)g.High, 0.6f) }, Next, g.X - g.Ny * side * g.Size / 2, g.Y + g.Nx * side * g.Size / 2, g.Z + g.High / 2, yaw);
                }
                break;
            case LessonKind.Course or LessonKind.Water:
                double ux = Math.Cos(lesson.LineHeading), uy = Math.Sin(lesson.LineHeading);
                var step = lesson.Def.Aircraft == Aircraft.Plane ? 150 : 75;
                for (double m = 0; m <= lesson.LineLength + 1; m += step)
                    foreach (var side in new[] { -1, 1 })
                        Column(lesson.LineX + ux * m - uy * lesson.LineWidth * side, lesson.LineY + uy * m + ux * lesson.LineWidth * side,
                            lesson.Def.Aircraft == Aircraft.Plane ? 130 : 50, 0.9f, side < 0 ? Passed : Next);
                double cx = lesson.LineX + ux * lesson.LineLength / 2, cy = lesson.LineY + uy * lesson.LineLength / 2;
                if (lesson.BandHigh > 0)
                {
                    var floor = Ground(lesson.LineX, lesson.LineY);
                    Sheet(cx, cy, floor + lesson.BandLow, lesson.LineLength, lesson.LineWidth * 2, lesson.LineHeading, Passed);
                    Sheet(cx, cy, floor + lesson.BandHigh, lesson.LineLength, lesson.LineWidth * 2, lesson.LineHeading, Area);
                }
                break;
            case LessonKind.Takeoff when lesson.Runway is { } strip:
                var mid = strip.Point(strip.Length / 2);
                Sheet(mid.X, mid.Y, Ground(mid.X, mid.Y) + 0.25, strip.Length, 1.6, strip.Heading, Next);
                break;
            case LessonKind.Landing or LessonKind.Spot or LessonKind.Emergency or LessonKind.Hover:
                if (lesson.Field is { } f) Sheet(f.X, f.Y, Ground(f.X, f.Y) + 0.3, f.Length, f.Width, f.Heading, Area);
                Mark(new CylinderMesh { TopRadius = (float)lesson.MarkRadius, BottomRadius = (float)lesson.MarkRadius, Height = 0.1f }, Area, lesson.MarkX, lesson.MarkY, lesson.MarkZ + 0.35);
                Column(lesson.MarkX, lesson.MarkY, 200, 3, Area);
                break;
        }
    }
}
