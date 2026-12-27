namespace Gde.Countryside;

/// <summary>Farmers: on their machine up and down a field, or on foot with the herd at feeding and milking time.</summary>
public sealed partial class CountrysideSystem
{
    private const double FarmerReach = 300;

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
        double hour = _environment.Hour, wetness = _environment.Wetness;
        foreach (var tile in _tiles)
        {
            foreach (var parcel in tile.Tile.Parcels)
            {
                if (n == buffer.Length) return n;
                if (parcel.Area < MinHerdArea || Math.Abs(parcel.CentreX - x) > FarmerReach || Math.Abs(parcel.CentreY - y) > FarmerReach) continue;
                if (_fields.Worked(parcel, day, hour, wetness)) buffer[n++] = _fields.Pose(parcel, day, hour);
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
