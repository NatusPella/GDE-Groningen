using Gde.Core;
using Gde.Economy;
using Godot;

namespace Gde.Game.Livelihood;

/// <summary>
/// The own fields near the player: furrows, green growth, the ripe crop and stubble where the machine has been.
/// Multiplayer: every player sees their own fields; the machines on them are the world's and drawn for all.
/// </summary>
public sealed partial class FarmFieldView(GameSession session, PlayerId me, Func<(double X, double Y)> origin, Func<(double X, double Y)> focus) : Node3D
{
    private const double Reach = 500, RedrawSeconds = 0.3;
    private static readonly Color Soil = new(0.36f, 0.24f, 0.13f), Sown = new(0.45f, 0.34f, 0.2f), Leaf = new(0.25f, 0.55f, 0.18f),
        Straw = new(0.72f, 0.62f, 0.3f), Ripe = new(0.86f, 0.68f, 0.18f);

    private MultiMesh _cells = null!;
    private MultiMeshInstance3D _node = null!;
    private Label _hint = null!;
    private double _wait;
    private (double X, double Y) _anchor;
    private readonly List<(Transform3D At, Color Colour)> _draw = [];

    public override void _Ready()
    {
        _cells = new MultiMesh
        {
            TransformFormat = MultiMesh.TransformFormatEnum.Transform3D, UseColors = true,
            Mesh = new BoxMesh { Size = Vector3.One, Material = new StandardMaterial3D { VertexColorUseAsAlbedo = true, Roughness = 1 } },
        };
        AddChild(_node = new MultiMeshInstance3D { Multimesh = _cells, CastShadow = GeometryInstance3D.ShadowCastingSetting.Off });
        var layer = new CanvasLayer();
        AddChild(layer);
        _hint = new Label { AnchorLeft = 0.5f, AnchorRight = 0.5f, OffsetLeft = -360, OffsetRight = 360, OffsetTop = 70, HorizontalAlignment = HorizontalAlignment.Center };
        _hint.ThemeTypeVariation = "WorldLabel";
        layer.AddChild(_hint);
    }

    public override void _Process(double delta)
    {
        // between redraws the field moves with the origin of the world
        var (ox, oy) = origin();
        _node.Position = new Vector3((float)(_anchor.X - ox), 0, (float)(_anchor.Y - oy));
        if ((_wait -= delta) > 0) return;
        _wait = RedrawSeconds;
        Redraw();
    }

    private void Redraw()
    {
        var farm = session.Economy.Farm;
        var work = session.FarmDrive.Of(me);
        var (x, y) = focus();
        _anchor = (x, y);
        _draw.Clear();
        _hint.Text = "";
        foreach (var field in session.Economy.Property.ParcelsOf(me).Prepend(session.Economy.Catalog.Farm.StartField.Id))
        {
            if (session.FarmDrive.Spot(field) is not { } spot) continue;
            var working = work?.Field == field ? work : null;
            var phase = farm.Phase(me, field, session.Simulation.TickCount);
            if (working is null && phase == FieldPhase.Fallow) continue;
            if (Math.Abs(spot.X - x) > Reach || Math.Abs(spot.Y - y) > Reach) continue;
            Field(spot, phase, farm.Grown(me, field, session.Simulation.TickCount), working);
            if (working is null) continue;
            var machine = FarmDriveSystem.Machine(working.Task, farm.CropOn(me, field)) == FarmDriveSystem.Combine ? "eco.farm.combine" : "eco.farm.tractor";
            _hint.Text = Text("eco.farm.drive", Text(machine)) + "\n" + Text("eco.farm.label", Gde.Ui.HudText.BlockText(working.Share));
        }
        _node.Position = new Vector3((float)(_anchor.X - origin().X), 0, (float)(_anchor.Y - origin().Y));
        _cells.InstanceCount = _draw.Count;
        for (var i = 0; i < _draw.Count; i++)
        {
            _cells.SetInstanceTransform(i, _draw[i].At);
            _cells.SetInstanceColor(i, _draw[i].Colour);
        }
    }

    private void Field(FieldSpot spot, FieldPhase phase, double grown, FarmDriveSystem.Work? work)
    {
        var rows = FarmDriveSystem.RowsFor(spot.Ha);
        var width = spot.Side / FarmDriveSystem.Along;
        var depth = spot.Side / rows;
        for (var row = 0; row < rows; row++)
        for (var i = 0; i < FarmDriveSystem.Along; i++)
        {
            var done = work is not null && work.Cells[row * FarmDriveSystem.Along + i];
            var (colour, height) = (work?.Task, done) switch
            {
                (FarmTask.Plough, true) => (Soil, 0.14),
                (FarmTask.Plough, false) => (Straw, 0.06),
                (FarmTask.Sow, true) => (Sown, 0.16),
                (FarmTask.Sow, false) => (Soil, 0.14),
                (FarmTask.Harvest, true) => (Straw, 0.12),
                (FarmTask.Harvest, false) => (Ripe, 0.9),
                (FarmTask.Fertilise, true) => (Leaf.Darkened(0.25f), 0.2 + 0.6 * grown),
                (FarmTask.Cultivate, true) => (Soil.Lightened(0.15f), 0.1),
                (FarmTask.Cultivate, false) => (Soil, 0.14),
                (FarmTask.Spray, true) => (Leaf.Lightened(0.15f), 0.15 + 0.6 * grown),
                _ => phase switch
                {
                    FieldPhase.Ploughed => (Soil, 0.14),
                    FieldPhase.Growing => (Leaf, 0.15 + 0.6 * grown),
                    FieldPhase.Ripe => (Ripe, 0.9),
                    _ => (Straw, 0.06),
                },
            };
            var wx = spot.X - spot.Side / 2 + (i + 0.5) * width;
            var wy = spot.Y - spot.Side / 2 + (row + 0.5) * depth;
            var ground = session.World.Terrain!.TerrainHeight(wx, wy);
            var basis = new Basis(new Vector3((float)width * 0.96f, 0, 0), new Vector3(0, (float)height, 0), new Vector3(0, 0, (float)depth * 0.9f));
            _draw.Add((new Transform3D(basis, new Vector3((float)(wx - _anchor.X), (float)(ground + height / 2), (float)(wy - _anchor.Y))), colour));
        }
    }

    public Func<TextKey, string>? Words { get; set; }

    private string Text(string key, params object[] args)
    {
        var text = Words?.Invoke(new TextKey(key)) ?? key;
        for (var i = 0; i < args.Length; i++) text = text.Replace("{" + i + "}", args[i].ToString());
        return text;
    }
}
