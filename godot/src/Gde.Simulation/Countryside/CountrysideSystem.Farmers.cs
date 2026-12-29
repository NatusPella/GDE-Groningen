namespace Gde.Countryside;

/// <summary>Farmers: on their machine up and down a field, or on foot with the herd at feeding and milking time.</summary>
public sealed partial class CountrysideSystem
{
    private const double FarmerReach = 300;

    /// <summary>The machines that are a real vehicle or were taken from their field; set by the host's session.</summary>
    public FarmMachineSystem? Machines { get; set; }

    /// <summary>Animals graze here: no machine works it.</summary>
    public bool Grazed(Parcel parcel)
    {
        foreach (var tile in _tiles)
            foreach (var herd in tile.Herds)
                if (herd.Parcel == parcel) return true;
        return false;
    }

    /// <summary>Whether the machine of this parcel is still the drawn one of the clock.</summary>
    public MachineState StateOf(long parcel)
    {
        if (!_mirroring) return Machines?.StateOf(parcel) ?? MachineState.Clock;
        foreach (var farmer in _mirrorFarmers)
            if (farmer.Machine && farmer.Parcel == parcel) return farmer.State;
        return MachineState.Clock;
    }

    /// <summary>The farmers within reach of a point, computed from the loaded parcels, the clock and the weather.</summary>
    public int CopyFarmers(double x, double y, Span<FarmerView> buffer)
    {
        var n = 0;
        if (_mirroring)
        {
            foreach (var farmer in _mirrorFarmers)
                if (n < buffer.Length && Math.Abs(farmer.X - x) <= FarmerReach && Math.Abs(farmer.Y - y) <= FarmerReach) buffer[n++] = farmer;
            return n;
        }
        var day = _environment.Day;
        n = Machines?.CopyEjected(x, y, FarmerReach, buffer) ?? 0;
        double hour = _environment.Hour, wetness = _environment.Wetness;
        foreach (var tile in _tiles)
        {
            foreach (var parcel in tile.Tile.Parcels)
            {
                if (n == buffer.Length) return n;
                if (parcel.Area < MinHerdArea || Math.Abs(parcel.CentreX - x) > FarmerReach || Math.Abs(parcel.CentreY - y) > FarmerReach) continue;
                var state = Machines?.StateOf(parcel.Id) ?? MachineState.Clock;
                if (state == MachineState.Gone) buffer[n++] = new FarmerView(parcel.Id, FieldTask.None, parcel.CentreX, parcel.CentreY, 0, true, 0, State: state);
                else if (state == MachineState.Real) buffer[n++] = Machines!.ViewOf(parcel.Id);
                else if (_fields.Worked(parcel, day, hour, wetness) && !Grazed(parcel)) buffer[n++] = _fields.Pose(parcel, day, hour);
            }
            if (hour is not (>= 6 and < 8 or >= 16 and < 18)) continue;
            foreach (var herd in tile.Herds)
            {
                if (n == buffer.Length) return n;
                if (!herd.Active || herd.Members.Count == 0 || herd.Kind == AnimalKind.Goose) continue;
                // walks a slow round past the animals
                var angle = hour * 40 % Math.Tau + herd.Seed % 7;
                var radius = herd.Spread * 0.7;
                buffer[n++] = new FarmerView(herd.Parcel.Id, FieldTask.None, herd.X + Math.Cos(angle) * radius, herd.Y + Math.Sin(angle) * radius, angle + Math.PI / 2, false, 0);
            }
        }
        return n;
    }
}
