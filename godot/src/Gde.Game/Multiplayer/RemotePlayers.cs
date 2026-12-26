using Gde.Core;
using Gde.Game.Ui;
using Gde.Net;
using Godot;

namespace Gde.Game.Multiplayer;

/// <summary>The other players on foot, with their names. Works the same on the host and on a guest.</summary>
public partial class RemotePlayers : Node3D
{
    private readonly Dictionary<PlayerId, (Node3D Body, Label3D Name)> _bodies = [];
    private readonly List<PlayerView> _players = [];
    private readonly Texts _texts;

    public RemotePlayers() : this(Texts.Load()) { }

    public RemotePlayers(Texts texts) => _texts = texts;

    public void Show(LanGame lan, double originX, double originY)
    {
        lan.CopyPlayers(_players);
        foreach (var (body, _) in _bodies.Values) body.Visible = false;
        foreach (var p in _players)
        {
            if (p.Id == lan.Me || !p.Connected || p.Position == default || lan.InVehicle(p.Id)) continue;
            if (!_bodies.TryGetValue(p.Id, out var shown)) _bodies[p.Id] = shown = Create();
            shown.Body.Visible = true;
            shown.Body.Position = new Vector3((float)(p.Position.X - originX), (float)p.Position.Height, (float)(p.Position.Y - originY));
            shown.Body.Rotation = new Vector3(0, (float)(Math.PI / 2 - p.Heading), 0);
            var name = lan.NameOf(p.Id);
            shown.Name.Text = name.Length > 0 ? name : _texts[new TextKey("multiplayer.anonymous")];
        }
    }

    private (Node3D, Label3D) Create()
    {
        var body = new Node3D();
        var shirt = new StandardMaterial3D { AlbedoColor = new Color(0.75f, 0.45f, 0.05f) };
        var skin = new StandardMaterial3D { AlbedoColor = new Color(0.85f, 0.62f, 0.48f) };
        body.AddChild(new MeshInstance3D { Mesh = new CapsuleMesh { Radius = 0.3f, Height = 1.4f }, Position = new Vector3(0, 0.7f, 0), MaterialOverride = shirt });
        body.AddChild(new MeshInstance3D { Mesh = new SphereMesh { Radius = 0.18f, Height = 0.36f }, Position = new Vector3(0, 1.6f, 0), MaterialOverride = skin });
        var name = new Label3D { Position = new Vector3(0, 2.15f, 0), Billboard = BaseMaterial3D.BillboardModeEnum.Enabled, PixelSize = 0.006f, OutlineSize = 10 };
        body.AddChild(name);
        AddChild(body);
        return (body, name);
    }
}
