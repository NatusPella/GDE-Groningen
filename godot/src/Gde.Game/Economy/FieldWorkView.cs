using Gde.Core;
using Gde.Economy;
using Gde.Game.Effects;
using Gde.Vehicles;
using Godot;

namespace Gde.Game.Livelihood;

/// <summary>
/// Field work you can see besides the implement itself (TractorGearView): dust while it works the soil and a light
/// guide line along the row you are driving (game/js/werktuigen3d.js, werkstof.js, werkgids.js). Multiplayer: the
/// machines are the world's and drawn for all; the guide line is only for your own screen.
/// </summary>
public sealed partial class FieldWorkView(GameSession session, PlayerId me, Func<(double X, double Y)> origin, Func<(double X, double Y)> focus) : Node3D
{
    private const double Reach = 150, GuideSide = 4.5, GuideEnd = 3;
    private MeshInstance3D _guide = null!;
    private ParticlePool _dust = null!;
    /// <summary>Soil is turned here: the gulls of the bird view gather behind it.</summary>
    public Action<double, double>? Ploughing { get; set; }
    private double _puff, _time;

    /// <summary>The line to drive along on a field; also warmed behind the loading screen.</summary>
    public static Mesh GuideLine() => new BoxMesh
    {
        Size = new Vector3(1, 0.04f, 0.12f),
        Material = new StandardMaterial3D { AlbedoColor = new Color(1, 0.95f, 0.5f, 0.7f), Transparency = BaseMaterial3D.TransparencyEnum.Alpha, ShadingMode = BaseMaterial3D.ShadingModeEnum.Unshaded },
    };

    public override void _Ready()
    {
        AddChild(_guide = new MeshInstance3D
        {
            Visible = false, CastShadow = GeometryInstance3D.ShadowCastingSetting.Off,
            Mesh = GuideLine(),
        });
        AddChild(_dust = new ParticlePool(120, false));
    }

    public override void _Process(double delta)
    {
        var (ox, oy) = origin();
        var (fx, fy) = focus();
        _puff -= delta;
        var puff = _puff <= 0;
        if (puff) _puff = 0.12;
        _time += delta;
        Vehicle? working = null;
        foreach (var v in session.Vehicles.Vehicles)
        {
            if (v.Spec.Family != VehicleFamily.Tractor || !v.Spec.HasImplements || Math.Abs(v.X - fx) > Reach || Math.Abs(v.Y - fy) > Reach) continue;
            double cos = Math.Cos(v.Heading), sin = Math.Sin(v.Heading), back = v.Spec.Length / 2 + 0.8;
            double x = v.X - cos * back, y = v.Y - sin * back;
            if (puff && v.Lowered && Math.Abs(v.Speed) > 1)
            {
                working ??= v;
                _dust.Emit(x - cos * 0.4, y - sin * 0.4, v.Z + 0.2, new Vector3((float)-cos * 0.6f, 0.7f, (float)-sin * 0.6f),
                    1.6f, 0.5f, 2.2f, new Color(0.55f, 0.43f, 0.3f, 0.5f));
            }
            else if (v.Lowered && Math.Abs(v.Speed) > 1) working ??= v;
        }
        _dust.Advance(delta, ox, oy);
        // turned soil only: a mower or a sprayer draws no gulls
        if (working is { Lowered: true } && working.Work is 1 + (int)FarmTask.Plough or 1 + (int)FarmTask.Cultivate) Ploughing?.Invoke(working.X, working.Y);
        Guide(ox, oy);
    }

    private void Guide(double ox, double oy)
    {
        _guide.Visible = false;
        if (session.FarmDrive.Of(me) is not { } work || session.FarmDrive.Spot(work.Field) is not { } spot
            || session.Vehicles.VehicleOf(me) is not { Spec.Family: VehicleFamily.Tractor } v) return;
        var cos = Math.Cos(v.Heading);
        if (Math.Abs(cos) <= 0.3) return;
        double x0 = spot.X - spot.Side / 2, y0 = spot.Y - spot.Side / 2, depth = spot.Side / work.Rows;
        var row = (int)Math.Clamp(Math.Floor((v.Y - y0) / depth), 0, work.Rows - 1);
        var rowY = y0 + (row + 0.5) * depth;
        var from = Math.Clamp(v.X, x0, x0 + spot.Side);
        var to = cos > 0 ? x0 + spot.Side : x0;
        if (Math.Abs(v.Y - rowY) > GuideSide || Math.Abs(to - from) < GuideEnd) return;
        var mid = (from + to) / 2;
        _guide.Visible = true;
        _guide.Scale = new Vector3((float)Math.Abs(to - from), 1, 1);
        _guide.Position = new Vector3((float)(mid - ox), (float)session.World.Terrain!.TerrainHeight(mid, rowY) + 0.3f, (float)(rowY - oy));
    }
}
