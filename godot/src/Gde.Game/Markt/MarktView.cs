using Gde.Core;
using Gde.Markt;
using Gde.Game.Ui;
using Godot;

namespace Gde.Game.Markt;

/// <summary>
/// The landmarks round the Grote Markt and the Vismarkt on screen. Each is one surface up close and a much lighter one
/// far away, built from fixed data (MarktData): the same for every player. Only the tower clock moves, with the shared
/// clock.
/// </summary>
public sealed partial class MarktView(Texts texts, Func<double, double, double> ground) : Node3D
{
    private const float NearTo = 260;
    private const double BuildNearAt = 420;

    private static ShaderMaterial? _material;

    private sealed record Built(Site Site, Node3D Node)
    {
        public bool Near;
        public double? Height;
    }

    private readonly List<Built> _sites = [];
    private readonly List<(Node3D Hour, Node3D Minute)> _hands = [];
    private double _shownHour = -1;

    private static Color C(uint rgb) => Kit.C(rgb);

    public override void _Ready()
    {
        _material = new ShaderMaterial { Shader = GD.Load<Shader>("res://Markt/markt.gdshader") };
        foreach (var site in MarktData.All)
        {
            var node = new Node3D { Name = site.Id, Rotation = new Vector3(0, (float)-site.Angle, 0) };
            AddChild(node);
            var kit = new Kit(false);
            Build(site, kit);
            if (kit.Instance(_material) is { } far)
            {
                far.VisibilityRangeBegin = NearTo;
                far.VisibilityRangeBeginMargin = 8;
                far.CastShadow = GeometryInstance3D.ShadowCastingSetting.Off;
                node.AddChild(far);
            }
            _sites.Add(new(site, node));
        }
    }

    /// <summary>Call every frame with the focus of the view (world metres), the floating origin and the hour of the shared clock.</summary>
    public void Update(double x, double y, double originX, double originY, double hour)
    {
        foreach (var built in _sites)
        {
            var site = built.Site;
            // asked once: asked every frame from far away it read the tiles of the city again after each time they were dropped
            var height = built.Height ??= ground(site.X, site.Y);
            built.Node.Position = new Vector3((float)(site.X - originX), (float)height, (float)(site.Y - originY));
            var dx = x - site.X;
            var dy = y - site.Y;
            if (built.Near || dx * dx + dy * dy > BuildNearAt * BuildNearAt) continue;
            built.Near = true;
            var kit = new Kit(true);
            Build(site, kit);
            if (kit.Instance(_material!) is not { } near) continue;
            near.VisibilityRangeEnd = NearTo;
            near.VisibilityRangeEndMargin = 8;
            built.Node.AddChild(near);
            Extras(site, built.Node);
        }
        // the hands jump once a game minute
        var shown = Math.Floor(hour * 60) / 60;
        if (shown == _shownHour) return;
        _shownHour = shown;
        foreach (var (h, m) in _hands)
        {
            h.Rotation = new Vector3(0, 0, (float)(-shown / 12 * Math.Tau));
            m.Rotation = new Vector3(0, 0, (float)(-(shown % 1) * Math.Tau));
        }
    }

    private void Build(Site site, Kit k)
    {
        switch (site.Id)
        {
            case "martinitoren": MartiniTower(k); break;
            case "martinikerk": MartiniChurch(k, site); break;
            case "stadhuis": TownHall(k); break;
            case "goudkantoor": GoldOffice(k, site); break;
            case "korenbeurs": CornExchange(k, site); break;
            case "aakerk": AaChurch(k, site); break;
        }
    }

    private void Extras(Site site, Node3D into)
    {
        switch (site.Id)
        {
            case "martinitoren":
                for (var face = 0; face < 4; face++) Hands(into, face * Math.PI / 2, Vector3.Zero, TowerClockOut, TowerClockHeight, TowerClockRadius);
                break;
            case "aakerk":
                for (var face = 0; face < 4; face++) Hands(into, face * Math.PI / 2, new Vector3((float)AaU, 0, (float)AaV), AaClockOut, AaClockHeight, AaClockRadius);
                break;
            case "korenbeurs":
                Sign(into, "markt.sign.korenbeurs", new(31.93f, 9.35f, 0), Mathf.Pi / 2, 0.012f);
                break;
            case "goudkantoor":
                Sign(into, "markt.sign.goudkantoor", new(0, 3.95f, -5.42f), Mathf.Pi, 0.0075f);
                break;
        }
    }

    // two hands before a dial of a tower; turn is the face (0 looks along +v)
    private void Hands(Node3D into, double turn, Vector3 about, double outBy, double height, double radius)
    {
        var face = new Node3D { Position = about + new Vector3(0, (float)height, 0), Rotation = new Vector3(0, (float)turn, 0) };
        into.AddChild(face);
        var gold = new StandardMaterial3D { AlbedoColor = Kit.Gold, Metallic = 0.6f, Roughness = 0.35f };
        Node3D Hand(double length, double width, double proud)
        {
            var pivot = new Node3D { Position = new Vector3(0, 0, (float)(outBy + proud)) };
            pivot.AddChild(new MeshInstance3D
            {
                Mesh = new BoxMesh { Size = new Vector3((float)width, (float)length, 0.05f), Material = gold },
                Position = new Vector3(0, (float)(length * 0.4), 0),
                VisibilityRangeEnd = NearTo,
            });
            face.AddChild(pivot);
            return pivot;
        }
        var hands = (Hand(radius * 0.62, radius * 0.09, 0.22), Hand(radius * 0.92, radius * 0.06, 0.28));
        _hands.Add(hands);
        _shownHour = -1;
    }

    private void Sign(Node3D into, string key, Vector3 at, float turn, float size) => into.AddChild(new WorldSign
    {
        Text = texts[new TextKey(key)], Position = at, Rotation = new Vector3(0, turn, 0), PixelSize = size, FontSize = 64,
        OutlineSize = 0, Modulate = C(0x3a2a18), DoubleSided = false, VisibilityRangeEnd = 80,
    });
}
