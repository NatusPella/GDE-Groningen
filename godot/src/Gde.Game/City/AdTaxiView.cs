using Gde.Core;
using Godot;

namespace Gde.Game.City;

/// <summary>The roof sign, the running text and the shout of the advertising taxi.</summary>
public partial class AdTaxiView : Node3D
{
    private const int Window = 18;

    private readonly Label3D _shout = Sign(0.006f, Colors.White);
    private double _scroll;
    private string _text = "";

    public override void _Ready()
    {
        var box = new MeshInstance3D
        {
            Mesh = new BoxMesh { Size = new Vector3(1.3f, 0.34f, 0.2f) },
            MaterialOverride = new StandardMaterial3D { AlbedoColor = new Color(0.98f, 0.78f, 0.05f) },
            Position = new Vector3(0, 1.75f, 0),
        };
        AddChild(box);
        foreach (var side in new[] { 1, -1 })
        {
            // no template node kept on the side: a node outside the tree is never freed and crashed the game at quit
            var face = Sign(0.0035f, new Color(0.1f, 0.1f, 0.1f));
            face.Position = new Vector3(0, 1.75f, 0.11f * side);
            face.Rotation = new Vector3(0, side > 0 ? 0 : Mathf.Pi, 0);
            face.Name = side > 0 ? "Front" : "Back";
            AddChild(face);
        }
        _shout.Position = new Vector3(0, 2.6f, 0);
        _shout.Billboard = BaseMaterial3D.BillboardModeEnum.Enabled;
        _shout.OutlineSize = 10;
        _shout.Width = 520;
        _shout.AutowrapMode = TextServer.AutowrapMode.WordSmart;
        AddChild(_shout);
        Visible = false;
    }

    private static Label3D Sign(float pixel, Color colour) => new() { PixelSize = pixel, FontSize = 48, Modulate = colour, OutlineSize = 0 };

    public void Show(Vector3 at, double heading, string band, string shout, double delta)
    {
        Visible = true;
        Position = at;
        // the sign faces along the road, its long side to the pavement
        Rotation = new Vector3(0, -(float)heading, 0);
        _shout.Text = shout;
        _scroll += delta * 6;
        var start = (int)_scroll % band.Length;
        var text = string.Create(Window, (band, start), static (into, from) =>
        {
            for (var i = 0; i < into.Length; i++) into[i] = from.band[(from.start + i) % from.band.Length];
        });
        if (text == _text) return;
        _text = text;
        GetNode<Label3D>("Front").Text = text;
        GetNode<Label3D>("Back").Text = text;
    }
}
