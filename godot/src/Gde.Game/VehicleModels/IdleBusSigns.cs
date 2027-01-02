using Godot;

namespace Gde.Game.VehicleModels;

/// <summary>The front display of the buses the fleet draws itself (yours, a parked one): a line bus gets its
/// number from the timetable, these say that they run no service instead of showing an empty case.</summary>
internal sealed class IdleBusSigns(Node parent, string text)
{
    public const float Distance = 90;
    private readonly List<Label3D> _labels = [];
    private int _count;

    public void Begin() => _count = 0;

    public void Add(string model, in Transform3D pose)
    {
        foreach (var spot in Models.Displays(model))
        {
            if (spot.Face != BusDisplay.Face.Front) continue;
            if (_count == _labels.Count)
            {
                var added = BusLabel.In(spot);
                parent.AddChild(added);
                _labels.Add(added);
            }
            var label = _labels[_count++];
            BusLabel.Write(label, spot, text);
            label.Transform = pose * new Transform3D(new Basis(spot.Up.Cross(spot.Out), spot.Up, spot.Out), spot.Centre);
            label.Visible = true;
        }
    }

    public void End()
    {
        for (var i = _count; i < _labels.Count; i++) _labels[i].Visible = false;
    }
}
