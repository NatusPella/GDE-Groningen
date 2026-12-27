using Godot;

namespace Gde.Cutscenes;

/// <summary>Where a film is played: a point in the world and the direction "forward" looks (radians, from +x towards +y).</summary>
public sealed record CutsceneSpot(double X, double Y, double Facing);

/// <summary>The figures, props, set and camera of one running film.</summary>
public partial class CutsceneView : Node3D
{
    private const double InteriorHeight = 200;

    private readonly CutsceneDef _def;
    private readonly Choreography _choreography;
    private readonly CutsceneSpot _spot;
    private readonly Figure[] _figures;
    private readonly Node3D[] _props;
    private readonly double _base;
    private Node3D? _room;

    public Camera3D Camera { get; } = new() { Far = 3000 };

    public CutsceneView(CutsceneDef def, CutsceneSpot spot)
    {
        (_def, _spot) = (def, spot);
        _choreography = new Choreography(def);
        _base = def.Set is null ? 0 : InteriorHeight;
        _figures = def.Actors.Select(a => new Figure(new Color(a.Shirt))).ToArray();
        _props = def.Props.Select(p => Shapes.Prop(p.Kind, p.Foot)).ToArray();
        foreach (var f in _figures) AddChild(f);
        foreach (var p in _props) AddChild(p);
        AddChild(Camera);
    }

    private (double X, double Y) World(Point p)
    {
        var (sin, cos) = Math.SinCos(_spot.Facing);
        return (_spot.X + p.F * cos - p.S * sin, _spot.Y + p.F * sin + p.S * cos);
    }

    private Vector3 Place(Point p, double originX, double originY)
    {
        var (x, y) = World(p);
        return new Vector3((float)(x - originX), (float)(_base + p.H), (float)(y - originY));
    }

    private float Yaw(double facing) => (float)(Math.PI / 2 - (facing + _spot.Facing));

    /// <param name="clear">Is there a free line in the world from a to b? Used to keep the camera out of buildings.</param>
    public void Show(double t, double originX, double originY, Func<double, double, double, double, bool>? clear)
    {
        for (var i = 0; i < _figures.Length; i++)
        {
            var pose = _choreography.Actor(i, t);
            var figure = _figures[i];
            figure.Visible = pose.Visible;
            figure.Position = Place(pose.At, originX, originY);
            figure.Rotation = new Vector3(0, Yaw(pose.Facing), 0);
            figure.Pose(pose.Anim, (float)pose.Gaze, (float)pose.Sit, (float)t + i * 0.7f);
        }
        for (var i = 0; i < _props.Length; i++)
        {
            var pose = _choreography.Prop(i, t);
            _props[i].Visible = pose.Visible;
            _props[i].Position = Place(pose.At, originX, originY);
            _props[i].Rotation = new Vector3(0, Yaw(pose.Facing), 0);
            _props[i].Scale = Vector3.One;
            if (_choreography.PropAnim(i, t) is { } anim) Cat(_props[i], anim, (float)t);
        }
        var camera = _choreography.Camera(t);
        var at = Place(camera.At, originX, originY);
        var look = Place(camera.Look, originX, originY);
        if (_def.Set is null && clear is not null && camera.At.H < 6)
        {
            var (lx, ly) = World(camera.Look);
            var (cx, cy) = World(camera.At);
            for (var part = 1.0; part > 0.3; part -= 0.15)
            {
                if (!clear(lx, ly, lx + (cx - lx) * part, ly + (cy - ly) * part)) continue;
                at = look.Lerp(at, (float)part);
                break;
            }
        }
        Camera.Position = at;
        Camera.Fov = (float)camera.Fov;
        if (at.DistanceSquaredTo(look) > 1e-4f) Camera.LookAt(look);
        if (_def.Set is not null) PlaceRoom(originX, originY);
    }

    // the cat of the films: what it does shows in its whole body
    private static void Cat(Node3D cat, string anim, float time)
    {
        switch (anim)
        {
            case "kat-kijken": cat.Rotation += new Vector3(0, Mathf.Sin(time * 1.3f) * 0.4f, 0); break;
            case "kat-poetsen": cat.Rotation += new Vector3(Mathf.Abs(Mathf.Sin(time * 5)) * 0.25f, 0, 0); break;
            case "kat-kopje": cat.Position += cat.Basis.Z * (Mathf.Sin(time * 2) * 0.12f); cat.Rotation += new Vector3(0, 0, Mathf.Sin(time * 4) * 0.2f); break;
            case "kat-spinnen": cat.Scale = Vector3.One * (1 + Mathf.Sin(time * 18) * 0.015f); break;
            case "kat-slapen": cat.Scale = new Vector3(1.1f, 0.6f, 0.9f); break;
            case "kat-zitten": cat.Rotation += new Vector3(-0.2f, 0, 0); break;
        }
    }

    private void PlaceRoom(double originX, double originY)
    {
        var centre = Place(default, originX, originY);
        if (_room is null)
        {
            var floor = new Rect2(0, 0, 0, 0);
            void Include(Point p)
            {
                var at = Place(p, originX, originY) - centre;
                floor = floor.Expand(new Vector2(at.X, at.Z));
            }
            for (var t = 0.0; t < _def.Duration; t += 0.25)
            {
                Include(_choreography.Camera(t).At);
                for (var i = 0; i < _figures.Length; i++) Include(_choreography.Actor(i, t).At);
            }
            // room for what stands against the walls
            _room = Shapes.Room(floor.Grow(0.9f), _def.Set!);
            AddChild(_room);
            Furnish(originX, originY, centre);
        }
        _room.Position = centre;
    }

    /// <summary>A seat under everyone who sits down and, in the kitchen, the table between them.</summary>
    private void Furnish(double originX, double originY, Vector3 centre)
    {
        var wood = new Color(0.4f, 0.26f, 0.14f);
        for (var i = 0; i < _figures.Length; i++)
            for (var t = 0.0; t < _def.Duration; t += 0.5)
            {
                var pose = _choreography.Actor(i, t);
                if (pose.Sit <= 0) continue;
                _room!.AddChild(Shapes.Box(new Vector3(0.5f, (float)pose.Sit, 0.5f), Place(pose.At, originX, originY) - centre + Vector3.Up * (float)(pose.Sit / 2), wood.Darkened(0.2f)));
                break;
            }
        if (_def.Set is "keuken" or "omakeuken") _room!.AddChild(Shapes.Box(new Vector3(0.75f, 0.06f, 0.75f), Place(new Point(0, 0, 0.76), originX, originY) - centre, wood));
    }
}
