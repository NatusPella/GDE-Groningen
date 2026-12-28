using Gde.Vehicles;
using Godot;

namespace Gde.Game;

public partial class Main
{
    /// <summary>Tells the grass what presses it down: the walkers and the vehicles close by (game/js/grass.js updatePushers).</summary>
    private void PushGrass()
    {
        _streamer.FocusHeight = (float)Grounded(new Gde.Core.WorldPos(FocusX, FocusY, FocusZ)).Height;
        var n = 0;
        if (!_driving) Push(n++, _walkX, _walkY, 0.75);
        else Push(n++, _x, _y, 2.8);
        Span<(double X, double Y, double Far)> others = stackalloc (double, double, double)[3];
        var walking = 0;
        foreach (var p in _session.Simulation.Players)
            if (p.Id != Me && p.Connected && _session.Vehicles.VehicleOf(p.Id) is null)
                walking = Nature.NearWalkers.Add(others, walking, p.Position.X, p.Position.Y, FocusX, FocusY);
        for (var i = 0; i < walking; i++) Push(n++, others[i].X, others[i].Y, 0.75);
        foreach (var v in _session.Vehicles.Vehicles)
        {
            if (n >= 4) break;
            if (v.Spec.Family == VehicleFamily.Boat || Math.Abs(v.Position.X - FocusX) > 30 || Math.Abs(v.Position.Y - FocusY) > 30) continue;
            // the one being driven is already in
            if (_driving && Math.Abs(v.Position.X - _x) < 1.5 && Math.Abs(v.Position.Y - _y) < 1.5) continue;
            Push(n++, v.Position.X, v.Position.Y, v.Spec.Length * 0.5 + 0.5);
        }
        for (; n < 4; n++) RenderingServer.GlobalShaderParameterSet("gde_push" + n, Vector4.Zero);
    }

    /// <summary>Tells the water where the boats cut through it: the four nearest under way (game/js/kielzogveld.js).</summary>
    private void WakeWater()
    {
        var n = 0;
        foreach (var v in _session.Vehicles.Vehicles)
        {
            if (n >= 4) break;
            var speed = Math.Abs(v.Speed);
            if (v.Spec.Family != VehicleFamily.Boat || speed < 0.8 || Math.Abs(v.Position.X - FocusX) > 150 || Math.Abs(v.Position.Y - FocusY) > 150) continue;
            var heading = v.Speed < 0 ? v.Heading + Math.PI : v.Heading;
            RenderingServer.GlobalShaderParameterSet("gde_wake" + n++,
                new Vector4((float)(v.Position.X - _originX), (float)(v.Position.Y - _originY), (float)heading, (float)speed));
        }
        for (; n < 4; n++) RenderingServer.GlobalShaderParameterSet("gde_wake" + n, Vector4.Zero);
    }

    private void Push(int i, double x, double y, double radius) =>
        RenderingServer.GlobalShaderParameterSet("gde_push" + i, new Vector4((float)(x - _originX), (float)(y - _originY), (float)radius, 1));
}
