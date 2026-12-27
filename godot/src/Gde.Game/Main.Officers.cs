using Gde.Police;

namespace Gde.Game;

public partial class Main
{
    /// <summary>Officers on foot are targets of the auto aim too, on the host and for a guest.</summary>
    private void AimAtOfficers()
    {
        if (Guest)
        {
            _lan!.Guest!.Officers(_combat!);
            return;
        }
        for (var i = 0; i < _session.Police.UnitSlots; i++)
            if (_session.Police.TryGetUnit(i, out var unit) && unit.Kind == PoliceUnitKind.Foot)
                _combat!.Officer(PoliceIds.Unit(unit.Id), unit.Position.X, unit.Position.Y, unit.Down);
    }
}
