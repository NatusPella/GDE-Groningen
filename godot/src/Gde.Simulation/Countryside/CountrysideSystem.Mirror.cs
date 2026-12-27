namespace Gde.Countryside;

/// <summary>
/// A guest does not run the herds: it shows the animals and farmers of the host, and reads only the parcels itself for
/// the crops (which follow from the day and the hour).
/// </summary>
public sealed partial class CountrysideSystem
{
    private readonly List<AnimalView> _mirrorAnimals = [];
    private readonly List<FarmerView> _mirrorFarmers = [];
    private bool _mirroring;

    public void Mirror(IReadOnlyList<AnimalView> animals, IReadOnlyList<FarmerView> farmers)
    {
        _mirroring = true;
        _mirrorAnimals.Clear();
        _mirrorFarmers.Clear();
        _mirrorAnimals.AddRange(animals);
        _mirrorFarmers.AddRange(farmers);
    }

    /// <summary>One step of a guest: the fields around this point, at most one tile per step.</summary>
    public void StreamParcels(double x, double y)
    {
        _mirroring = true;
        _players.Clear();
        _players.Add(new Seen { X = x, Y = y });
        StreamTiles();
        ReadAhead();
    }

    public void Unmirror()
    {
        _mirroring = false;
        _mirrorAnimals.Clear();
        _mirrorFarmers.Clear();
    }
}
