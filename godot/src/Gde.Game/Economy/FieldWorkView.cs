using Gde.Core;
using Gde.Economy;
using Gde.Game.Effects;
using Gde.Vehicles;
using Godot;

namespace Gde.Game.Livelihood;

/// <summary>
/// Field work you can see: the implement behind a tractor (lifted or down), dust while it works the soil and a light
/// guide line along the row you are driving (game/js/werktuigen3d.js, werkstof.js, werkgids.js). Multiplayer: the
/// machines are the world's and drawn for all; the guide line is only for your own screen.
/// </summary>
public sealed partial class FieldWorkView(GameSession session, PlayerId me, Func<(double X, double Y)> origin, Func<(double X, double Y)> focus) : Node3D
{
    private const int Pool = 4;
    private const double Reach = 150, GuideSide = 4.5, GuideEnd = 3;
    private readonly Node3D[] _tools = new Node3D[Pool];
    private MeshInstance3D _guide = null!;
    private ParticlePool _dust = null!;
    private const int Gulls = 7;
    private readonly MeshInstance3D[] _gulls = new MeshInstance3D[Gulls];
    private double _puff, _time;

    public override void _Ready()
    {
        var iron = new StandardMaterial3D { AlbedoColor = new Color(0.55f, 0.16f, 0.1f), Roughness = 0.8f };
        var bar = new BoxMesh { Size = new Vector3(0.2f, 0.16f, 2.6f), Material = iron };
        var tine = new BoxMesh { Size = new Vector3(0.12f, 0.5f, 0.08f), Material = new StandardMaterial3D { AlbedoColor = new Color(0.2f, 0.2f, 0.22f) } };
        var link = new BoxMesh { Size = new Vector3(0.9f, 0.1f, 0.1f), Material = iron };
        for (var i = 0; i < Pool; i++)
        {
            var tool = _tools[i] = new Node3D { Visible = false };
            tool.AddChild(new MeshInstance3D { Mesh = bar, Position = new Vector3(0, 0.55f, 0) });
            tool.AddChild(new MeshInstance3D { Mesh = link, Position = new Vector3(0.5f, 0.55f, 0) });
            for (var t = 0; t < 6; t++) tool.AddChild(new MeshInstance3D { Mesh = tine, Position = new Vector3(0, 0.28f, -1.15f + t * 0.46f) });
            AddChild(tool);
        }
        AddChild(_guide = new MeshInstance3D
        {
            Visible = false, CastShadow = GeometryInstance3D.ShadowCastingSetting.Off,
            Mesh = new BoxMesh
            {
                Size = new Vector3(1, 0.04f, 0.12f),
                Material = new StandardMaterial3D { AlbedoColor = new Color(1, 0.95f, 0.5f, 0.7f), Transparency = BaseMaterial3D.TransparencyEnum.Alpha, ShadingMode = BaseMaterial3D.ShadingModeEnum.Unshaded },
            },
        });
        AddChild(_dust = new ParticlePool(120, false));
        var wing = new BoxMesh { Size = new Vector3(0.12f, 0.05f, 0.9f), Material = new StandardMaterial3D { AlbedoColor = new Color(0.96f, 0.96f, 0.94f) } };
        for (var i = 0; i < Gulls; i++) AddChild(_gulls[i] = new MeshInstance3D { Mesh = wing, Visible = false });
    }

    public override void _Process(double delta)
    {
        var (ox, oy) = origin();
        var (fx, fy) = focus();
        _puff -= delta;
        var puff = _puff <= 0;
        if (puff) _puff = 0.12;
        var used = 0;
        _time += delta;
        Vehicle? working = null;
        foreach (var v in session.Vehicles.Vehicles)
        {
            if (used == Pool) break;
            if (v.Spec.Family != VehicleFamily.Tractor || !v.Spec.HasImplements || Math.Abs(v.X - fx) > Reach || Math.Abs(v.Y - fy) > Reach) continue;
            double cos = Math.Cos(v.Heading), sin = Math.Sin(v.Heading), back = v.Spec.Length / 2 + 0.8;
            double x = v.X - cos * back, y = v.Y - sin * back;
            var tool = _tools[used++];
            tool.Visible = true;
            tool.Position = new Vector3((float)(x - ox), (float)v.Z + (v.Lowered ? 0 : 0.6f), (float)(y - oy));
            tool.Rotation = new Vector3(0, (float)-v.Heading, 0);
            if (puff && v.Lowered && Math.Abs(v.Speed) > 1)
            {
                working ??= v;
                _dust.Emit(x - cos * 0.4, y - sin * 0.4, v.Z + 0.2, new Vector3((float)-cos * 0.6f, 0.7f, (float)-sin * 0.6f),
                    1.6f, 0.5f, 2.2f, new Color(0.55f, 0.43f, 0.3f, 0.5f));
            }
            else if (v.Lowered && Math.Abs(v.Speed) > 1) working ??= v;
        }
        for (var i = used; i < Pool; i++) _tools[i].Visible = false;
        _dust.Advance(delta, ox, oy);
        Flock(working, ox, oy);
        Guide(ox, oy);
    }

    // gulls circle behind whoever turns the soil
    private void Flock(Vehicle? v, double ox, double oy)
    {
        for (var i = 0; i < Gulls; i++)
        {
            var gull = _gulls[i];
            gull.Visible = v is not null;
            if (v is null) continue;
            var turn = _time * (0.9 + i * 0.07) + i * 0.9;
            double x = v.X - Math.Cos(v.Heading) * 7 + Math.Cos(turn) * (2 + i % 3), y = v.Y - Math.Sin(v.Heading) * 7 + Math.Sin(turn) * (2 + i % 3);
            gull.Position = new Vector3((float)(x - ox), (float)(v.Z + 1.5 + i % 4 + Math.Sin(_time * 3 + i)), (float)(y - oy));
            gull.Rotation = new Vector3((float)(Math.Sin(_time * 9 + i) * 0.4), (float)-turn - Mathf.Pi / 2, 0);
        }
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
