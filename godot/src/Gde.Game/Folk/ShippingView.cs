using Gde.Core;
using Gde.Shipping;
using Godot;

namespace Gde.Game.Folk;

/// <summary>The sea going ships on the Wad and the Eems, and the yard at Zoutkamp with its launch.</summary>
public sealed partial class ShippingView(GameSession session, SeaShips? ships, Func<TextKey, string> texts, Action<string> say) : Node3D
{
    private const double ShipReach = 2400, YardReach = 950;

    private static readonly Color[][] Hulls =
    [
        [new("2d4a63"), new("3a5f4a"), new("6b2a24"), new("2f3a44"), new("8a6a2a")],
        [new("8b2b24"), new("1f4f9a"), new("2f7d46"), new("4a4d52"), new("b4682a")],
        [new("2a2d33"), new("7a1f1f"), new("1f3f5f"), new("4a3a2a"), new("2a2d33")],
        [new("c5922b"), new("b4372c"), new("1f4f9a"), new("2f7d46"), new("c5922b")],
    ];

    private readonly Dictionary<int, Node3D> _ships = [];
    private readonly HashSet<int> _seen = [];
    private Node3D? _yard, _hull;
    private int _announced, _sirened, _sailed;
    private bool _wet;

    private string T(string key) => texts(new TextKey(key));

    public void Update(WorldPos focus, double originX, double originY)
    {
        Sea(focus, originX, originY);
        Yard(focus, originX, originY);
    }

    private void Sea(WorldPos focus, double originX, double originY)
    {
        if (ships is null) return;
        Span<SeaShip> near = stackalloc SeaShip[24];
        var count = ships.Near(session.Clock.Day, session.Clock.DaySeconds, focus.X, focus.Y, ShipReach, near);
        _seen.Clear();
        for (var i = 0; i < count; i++)
        {
            var s = near[i];
            _seen.Add(s.Id);
            if (!_ships.TryGetValue(s.Id, out var node)) AddChild(node = _ships[s.Id] = Ship(s.Kind, s.Length, s.Width, Hulls[(int)s.Kind][s.Colour]));
            node.Visible = true;
            node.Position = new Vector3((float)(s.X - originX), (float)session.World.Terrain!.WaterLevel(s.X, s.Y), (float)(s.Y - originY));
            node.Rotation = new Vector3(0, (float)-s.Heading, 0);
        }
        foreach (var (id, node) in _ships)
            if (!_seen.Contains(id)) node.Visible = false;
    }

    // local x is forwards; y 0 is the water
    private static Node3D Ship(ShipKind kind, double length, double width, Color colour)
    {
        var node = new Node3D();
        var deck = kind == ShipKind.Tug ? 1.6 : 2.6;
        Shapes.Box(node, colour, length * 0.84, deck + 1, width, -length * 0.04, (deck - 1) / 2, 0);
        // the bow as a wedge
        var bow = Shapes.Cylinder(node, colour, width / 2, width / 2, deck + 1, length * 0.38, (deck - 1) / 2, 0, 3);
        bow.Rotation = new Vector3(0, Mathf.Pi / 2, 0);
        var aft = -length * 0.36;
        Shapes.Box(node, new Color("e8e4d8"), length * 0.12, 5, width * 0.7, aft, deck + 2.5, 0);
        Shapes.Box(node, new Color("22242a"), length * 0.125, 0.8, width * 0.72, aft, deck + 4, 0);
        Shapes.Cylinder(node, new Color("22242a"), width * 0.1, width * 0.08, 3, aft - length * 0.04, deck + 6.5, 0);
        if (kind == ShipKind.Container)
            for (var i = 0; i < 6; i++)
                for (var j = -1; j <= 1; j++)
                    Shapes.Box(node, Hulls[1][(i + j + 6) % 5], length * 0.085, 2.6 + (i + j + 4) % 2 * 2.6, width * 0.29, -length * 0.22 + i * length * 0.095, deck + 1.4 + (i + j + 4) % 2 * 1.3, j * width * 0.31);
        else if (kind == ShipKind.Tanker)
        {
            Shapes.Box(node, new Color("8a3a2a"), length * 0.6, 0.5, width * 0.2, length * 0.05, deck + 0.3, 0);
            for (var i = 0; i < 4; i++) Shapes.Cylinder(node, new Color("b8b4a8"), width * 0.28, width * 0.28, 1, -length * 0.16 + i * length * 0.14, deck + 0.5, 0);
        }
        else if (kind == ShipKind.Freighter)
            for (var i = 0; i < 3; i++) Shapes.Box(node, new Color("4a4d52"), length * 0.17, 1.2, width * 0.7, -length * 0.16 + i * length * 0.19, deck + 0.6, 0);
        return node;
    }

    private bool YardDay()
    {
        var clock = session.Clock;
        foreach (var e in session.Services.Catalog.Events)
            if (e.Kind.Id == "tewaterlating" && clock.Day >= e.From && clock.Day <= e.To) return true;
        return false;
    }

    /// <summary>Seconds since the siren of today's launch.</summary>
    private double SinceSiren => session.Clock.DaySeconds - Shipyard.LaunchHour * 60;

    /// <summary>The landward push in m/s of the wave on this player.</summary>
    public (double X, double Y) Wave(WorldPos at)
    {
        if (!YardDay()) return default;
        var push = Shipyard.Push(at.X, at.Y, SinceSiren);
        if (push <= 0.5)
        {
            if (SinceSiren > Shipyard.WaveOver) _wet = false;
            return default;
        }
        if (!_wet) say(T("folk.launch.splashed"));
        _wet = true;
        return (-Shipyard.ToWater.X * push, -Shipyard.ToWater.Y * push);
    }

    private void Yard(WorldPos focus, double originX, double originY)
    {
        var day = session.Clock.Day;
        var (mx, my) = Shipyard.ToWorld(0, 30);
        var away = Math.Sqrt((mx - focus.X) * (mx - focus.X) + (my - focus.Y) * (my - focus.Y));
        var u = SinceSiren;
        var active = away < YardReach && YardDay() && u > -3 * 60;
        if (_yard is not null) _yard.Visible = away < YardReach;
        if (_hull is not null) _hull.Visible = false;
        if (away >= YardReach) return;
        if (_yard is null)
        {
            AddChild(_yard = new Node3D());
            for (var l = -36; l <= 36; l += 18)
            {
                Shapes.Box(_yard, new Color("6a5a4a"), 1.2, 0.4, 34, l, 0.3, -14);
                Shapes.Box(_yard, new Color("c5922b"), 0.3, 1.1, 0.3, l, 0.55, -62);
            }
            Shapes.Box(_yard, new Color("7a8a9a"), 30, 9, 14, -52, 4.5, -40);
            Shapes.Box(_yard, new Color("4a5560"), 31, 1.2, 15, -52, 9.6, -40);
            Shapes.Box(_yard, new Color("c5922b"), 1.2, 24, 1.2, 52, 12, -30);
            Shapes.Box(_yard, new Color("c5922b"), 22, 0.8, 0.8, 43, 23.6, -30);
            var sign = Shapes.Words(_yard, 0);
            sign.Text = T("folk.launch.yard");
            sign.Position = new Vector3(-52, 11.5f, -32);
            sign.Visible = true;
        }
        // in the yard's frame x runs along the quay and -z inland
        var yaw = (float)-Math.Atan2(Shipyard.Along.Y, Shipyard.Along.X);
        var level = session.World.Terrain!.TerrainHeight(Shipyard.QuayX, Shipyard.QuayY);
        _yard.Position = new Vector3((float)(Shipyard.QuayX - originX), (float)level, (float)(Shipyard.QuayY - originY));
        _yard.Rotation = new Vector3(0, yaw, 0);
        if (!active) return;
        if (u < 0 && _announced != day && away < 650)
        {
            _announced = day;
            say(T("folk.launch.notice"));
        }
        if (u >= 0 && u < 10 && _sirened != day && away < 650)
        {
            _sirened = day;
            say(T("folk.launch.siren"));
        }
        var pose = Shipyard.At(u);
        if (pose.Phase == LaunchPhase.Gone) return;
        if (u > Shipyard.SailAfter && _sailed != day)
        {
            _sailed = day;
            say(T("folk.launch.sails"));
        }
        if (_hull is null)
        {
            AddChild(_hull = new Node3D());
            _hull.AddChild(Ship(ShipKind.Freighter, Shipyard.Length, Shipyard.Beam, new Color("2d4a63")));
        }
        var sailed = Shipyard.Sailed(u);
        var (sx, sy) = Shipyard.ToWorld(sailed, pose.Q);
        _hull.Visible = true;
        _hull.Position = new Vector3((float)(sx - originX), (float)(level + Shipyard.WaterSurface + pose.Height), (float)(sy - originY));
        _hull.Rotation = new Vector3(0, yaw, 0);
        // the roll goes towards the water
        var body = _hull.GetChild<Node3D>(0);
        body.Rotation = new Vector3((float)pose.Roll, 0, (float)pose.Pitch);
    }
}
