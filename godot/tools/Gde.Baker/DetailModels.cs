using System.IO.Compression;

namespace Gde.Baker;

/// <summary>
/// Models that stand at one fixed place and look the same in every world (ADR 0112): the triangles the builders of the
/// JavaScript game made for them (skatepark.js, werf3d.js), kept as small detail files (GDC1, gzip) in models/. Nothing of
/// the map goes into them; a model that does look at the map is built here in C#.
/// </summary>
internal sealed partial class DetailParts
{
    private void Frozen(string part)
    {
        if (!Wanted(part)) return;
        using var data = new MemoryStream();
        using (var stream = typeof(DetailParts).Assembly.GetManifestResourceStream($"models/{part}")
            ?? throw new InvalidDataException($"no frozen model {part}"))
        using (var unzip = new GZipStream(stream, CompressionMode.Decompress))
            unzip.CopyTo(data);
        data.Position = 4;
        using var r = new BinaryReader(data);
        while (data.Position < data.Length)
        {
            if (r.ReadByte() != 1) throw new InvalidDataException($"frozen model {part} holds more than triangles");
            var (layer, mode, x, y, n) = (r.ReadByte(), r.ReadByte(), r.ReadDouble(), r.ReadDouble(), r.ReadInt32());
            var bucket = BucketAt(layer, mode, Math.Floor(x / Bucket), Math.Floor(y / Bucket));
            for (var i = 0; i < 9 * n; i++) bucket.Corners.Add(r.ReadSingle());
            for (var i = 0; i < n; i++)
            {
                bucket.Colors.Add(r.ReadUInt32());
                Count(part);
            }
        }
    }
}
