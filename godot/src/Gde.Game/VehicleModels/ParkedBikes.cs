using Gde.Vehicles;
using Gde.World;
using Godot;

namespace Gde.Game.VehicleModels;

/// <summary>
/// The bicycles of the baked streets. There are thousands, so they are not drawn per cell of the city: those round the
/// focus are gathered into one multimesh per model and detail, again whenever the focus has moved a few metres.
/// </summary>
public sealed class ParkedBikes(World3D world)
{
    private const double Stride = 3;

    /// <summary>One bicycle of a cell: where it stands in the world and how it looks.</summary>
    public readonly record struct Parked(long Key, double X, double Y, float Height, Basis Basis, string Model, BikeExtra Extra, Color State,
        int Colour, bool Lying = false)
    {
        /// <summary>Which way it looks, as a vehicle has it: atan2(dy, dx) in the world.</summary>
        public double Heading => Math.Atan2(Basis.Column2.Z, Basis.Column2.X);

        /// <summary>A standing bicycle that looks along <paramref name="heading"/>; which one follows from the spot.</summary>
        public static Parked Standing(long key, double x, double y, double height, double heading, bool town = true)
        {
            var bike = StandingBikes.At(x, y, town);
            return new Parked(key, x, y, (float)height, new Basis(Vector3.Up, (float)(Math.PI / 2 - heading)), bike.Model, BikeExtra.None,
                BikeModels.State(BikeModels.Paint(bike.Paint)), bike.Paint);
        }
    }

    private sealed class Batch
    {
        public required MultiMesh Multi;
        public Rid Instance;
        public float[] Buffer = [];
        public int Count;
    }

    private readonly Dictionary<object, Parked[]> _cells = [];
    private readonly Dictionary<(string, BikeDetail), Batch> _batches = [];
    private readonly Dictionary<BikeExtra, Batch> _extras = [];
    private double _x = double.MaxValue, _y, _eyeX, _eyeY, _originX, _originY;
    private bool _dirty;

    /// <summary>The bicycles of a baked kind at world position (x, y), as that spot has them.</summary>
    public static Parked From(InstanceKind kind, long key, double x, double y, in Instance item)
    {
        var extra = kind switch
        {
            InstanceKind.BikeCrate => BikeExtra.Crate,
            InstanceKind.BikeBags => BikeExtra.Bags,
            InstanceKind.BikeBasket => BikeExtra.Basket,
            _ => BikeExtra.None,
        };
        var bike = StandingBikes.At(x, y, extra != BikeExtra.None);
        // the baked things look along +X, the fleet along +Z
        var basis = new Basis(Vector3.Up, item.Yaw + Mathf.Pi / 2);
        var height = item.Y;
        if (kind == InstanceKind.BikeDown)
        {
            var lying = BikeModels.Lying(bike.Model, (StandingBikes.Seed(x, y) & 0x100) != 0);
            (basis, height) = (basis * lying.Basis, item.Y + lying.Origin.Y);
        }
        return new Parked(key, x, y, height, basis, bike.Model, extra, BikeModels.State(BikeModels.Paint(bike.Paint)), bike.Paint,
            kind == InstanceKind.BikeDown);
    }

    /// <summary>Bicycles of the scenery that are no part of the tiles, such as a rack of a building; replaces what the owner had.</summary>
    public void Set(object owner, IReadOnlyList<Parked> bikes)
    {
        if (bikes.Count == 0) Remove(owner);
        else
        {
            _cells[owner] = [.. bikes];
            _dirty = true;
        }
    }

    /// <summary>The nearest bicycle that still stands within reach of the spot, at about this height.</summary>
    public Parked? Nearest(double x, double y, double height, double reach, IReadOnlySet<long> down)
    {
        Parked? best = null;
        var nearest = reach * reach;
        foreach (var bikes in _cells.Values)
        {
            if (bikes.Length == 0 || Math.Abs(bikes[0].X - x) > 400 || Math.Abs(bikes[0].Y - y) > 400) continue;
            foreach (var bike in bikes)
            {
                var d = (bike.X - x) * (bike.X - x) + (bike.Y - y) * (bike.Y - y);
                if (d > nearest || Math.Abs(bike.Height - height) > 2.5 || down.Contains(bike.Key)) continue;
                (best, nearest) = (bike, d);
            }
        }
        return best;
    }

    public void Add(object cell, IReadOnlyList<Parked> bikes)
    {
        _cells[cell] = _cells.TryGetValue(cell, out var had) ? [.. had, .. bikes] : [.. bikes];
        _dirty = true;
    }

    public void Remove(object cell) => _dirty |= _cells.Remove(cell);

    private bool _tidy;

    /// <summary>In a film the bicycles that lie on the ground are left out: in a passing picture they read as a fault.</summary>
    public bool Tidy
    {
        set => (_tidy, _dirty) = (value, _dirty || _tidy != value);
    }

    /// <summary>Something was knocked over or stands again.</summary>
    public void Changed() => _dirty = true;

    public void Clear()
    {
        foreach (var batch in _batches.Values.Concat(_extras.Values))
        {
            RenderingServer.FreeRid(batch.Instance);
            batch.Multi.Dispose();
        }
        _batches.Clear();
        _extras.Clear();
        _cells.Clear();
    }

    public void Rebase(double originX, double originY)
    {
        (_originX, _originY) = (originX, originY);
        foreach (var batch in _batches.Values.Concat(_extras.Values)) Place(batch);
    }

    private void Place(Batch batch) =>
        RenderingServer.InstanceSetTransform(batch.Instance, new Transform3D(Basis.Identity, new Vector3((float)(_x - _originX), 0, (float)(_y - _originY))));

    /// <param name="down">Keys of the props that are knocked over: those are not drawn.</param>
    /// <param name="eye">Where the camera stands: a film or a photo can look from far off the focus, and what is right
    /// before the lens needs its full shape as much as what is beside the player.</param>
    public void Update(double x, double y, (double X, double Y) eye, IReadOnlySet<long> down)
    {
        if (!_dirty && Math.Abs(x - _x) < Stride && Math.Abs(y - _y) < Stride && Math.Abs(eye.X - _eyeX) < Stride && Math.Abs(eye.Y - _eyeY) < Stride) return;
        (_x, _y, _eyeX, _eyeY, _dirty) = (x, y, eye.X, eye.Y, false);
        foreach (var batch in _batches.Values) batch.Count = 0;
        foreach (var batch in _extras.Values) batch.Count = 0;
        const double reach = BikeModels.LowTo;
        foreach (var bikes in _cells.Values)
        {
            // a cell is 250 m, so no bicycle of it lies further than this from its first
            if (bikes.Length == 0 || Math.Abs(bikes[0].X - x) > reach + 360 || Math.Abs(bikes[0].Y - y) > reach + 360) continue;
            foreach (var bike in bikes)
            {
                double dx = bike.X - x, dy = bike.Y - y, squared = dx * dx + dy * dy;
                if (squared > reach * reach || down.Contains(bike.Key) || _tidy && bike.Lying) continue;
                double ex = bike.X - eye.X, ey = bike.Y - eye.Y;
                squared = Math.Min(squared, ex * ex + ey * ey);
                var detail = squared < BikeModels.NearTo * BikeModels.NearTo ? BikeDetail.Near
                    : squared < BikeModels.MidTo * BikeModels.MidTo ? BikeDetail.Mid : BikeDetail.Low;
                var key = (detail == BikeDetail.Low && bike.Model != "bakfiets" ? "stadsfiets" : bike.Model, detail);
                if (!_batches.TryGetValue(key, out var batch))
                    _batches[key] = batch = Create(BikeModels.Mesh(key.Item1, detail), detail != BikeDetail.Low);
                Put(batch, bike);
                if (bike.Extra == BikeExtra.None || detail == BikeDetail.Low) continue;
                if (!_extras.TryGetValue(bike.Extra, out var carried)) _extras[bike.Extra] = carried = Create(BikeModels.Extra(bike.Extra), true);
                Put(carried, bike);
            }
        }
        foreach (var batch in _batches.Values) Show(batch);
        foreach (var batch in _extras.Values) Show(batch);
    }

    private Batch Create(Mesh mesh, bool shadows)
    {
        var multi = new MultiMesh { TransformFormat = MultiMesh.TransformFormatEnum.Transform3D, UseCustomData = true, UseColors = Instancing.Colours, Mesh = mesh };
        var batch = new Batch { Multi = multi, Instance = RenderingServer.InstanceCreate2(multi.GetRid(), world.Scenario) };
        if (!shadows) RenderingServer.InstanceGeometrySetCastShadowsSetting(batch.Instance, RenderingServer.ShadowCastingSetting.Off);
        return batch;
    }

    private void Put(Batch batch, in Parked bike)
    {
        var stride = Instancing.Stride;
        if ((batch.Count + 1) * stride > batch.Buffer.Length) Array.Resize(ref batch.Buffer, Math.Max(16 * stride, batch.Buffer.Length * 2));
        var into = batch.Buffer.AsSpan(batch.Count++ * stride, stride);
        var (basis, state) = (bike.Basis, bike.State);
        (into[0], into[1], into[2], into[3]) = (basis.Row0.X, basis.Row0.Y, basis.Row0.Z, (float)(bike.X - _x));
        (into[4], into[5], into[6], into[7]) = (basis.Row1.X, basis.Row1.Y, basis.Row1.Z, bike.Height);
        (into[8], into[9], into[10], into[11]) = (basis.Row2.X, basis.Row2.Y, basis.Row2.Z, (float)(bike.Y - _y));
        Instancing.Write(into, state);
    }

    private void Show(Batch batch)
    {
        var capacity = batch.Buffer.Length / Instancing.Stride;
        if (batch.Multi.InstanceCount != capacity) batch.Multi.InstanceCount = capacity;
        // what is past the count keeps a transform of nothing, so it does not stretch the bounds
        batch.Buffer.AsSpan(batch.Count * Instancing.Stride).Clear();
        if (capacity > 0) batch.Multi.Buffer = batch.Buffer;
        batch.Multi.VisibleInstanceCount = batch.Count;
        Place(batch);
    }
}
