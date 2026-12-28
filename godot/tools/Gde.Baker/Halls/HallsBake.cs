using System.IO.Compression;
using System.Text.Json;
using Gde.Baker.Interiors;
using Gde.World;

namespace Gde.Baker.Halls;

/// <summary>A text board on a hall or a house, in the world.</summary>
internal sealed record Board(double X, double Y, double Height, double Width, double Nx, double Ny, string Text);

/// <summary>
/// `Gde.Baker halls &lt;world&gt; &lt;out&gt;`: halls.bin, the hand made halls (Forum, the churches, the station hall, the
/// Groninger Museum, ...) as triangles (tools/interior-bake/halls.mjs). Read by Gde.Simulation/Interiors/Baked.cs.
/// </summary>
internal static class HallsBake
{
    /// <summary>A hall or a house of halls.bin: without rooms it is seen, not entered, and cuts nothing away.</summary>
    private sealed record Hall(string Id, double Cx, double Cy, IReadOnlyList<Room> Rooms, IReadOnlyList<WallSign> Signs, IReadOnlyList<Board> Boards, List<Vert> Mesh);

    // the rooms of the museum you walk into from the street: the two ends of the cycle passage and the back door
    private static readonly string[] MuseumDoors = ["noord", "zuid", "achterdeur"];

    private sealed class HallBuilding
    {
        public required IReadOnlyList<Pt> Pts { get; init; }
        public required string Name { get; init; }
        public required string Type { get; init; }
        public required string Landmark { get; set; }
        public bool HasParts { get; init; }
    }

    /// <param name="reference">halls.bin of Node (tools/interior-bake/halls-ref.mjs): the result must hold the same bytes.</param>
    public static int Run(string world, string output, string game, string? reference = null)
    {
        var buildings = Buildings(world, game);
        var halls = new List<Hall>();
        var meshes = new Dictionary<string, List<Vert>>(StringComparer.Ordinal);
        var found = new HashSet<HallBuilding>();
        // interieurplan.js interiorFor
        foreach (var b in buildings)
        {
            var plan = b.HasParts ? null : HallPlans.All.FirstOrDefault(p =>
                (p.Landmark is not null && b.Landmark == p.Landmark || p.Name is not null && b.Name == p.Name) && (p.Type is null || b.Type == p.Type));
            if (plan is null) continue;
            found.Add(b);
            var signs = plan.Signs.ToList();
            if (!meshes.TryGetValue(plan.Id, out var mesh)) meshes[plan.Id] = mesh = HallDraw.Hall(plan, b.Pts);
            HallDetail.Add(plan, mesh, signs);
            halls.Add(new(plan.Id, plan.Rooms[0].Cx, plan.Rooms[0].Cy, plan.Rooms, signs, [], mesh));
        }
        if (buildings.FirstOrDefault(b => b.Landmark == "Groninger Museum" && b.HasParts && !found.Contains(b)) is { } museum)
        {
            var rooms = HallPlans.MuseumRooms;
            halls.Add(new("groningermuseum", rooms[0].Cx, rooms[0].Cy, rooms, [], [], HallDraw.Museum(museum.Pts)));
        }
        var home = Home.Bake();
        halls.Add(new("thuis", home.Cx, home.Cy, [], [], home.Boards, home.Mesh));
        var beppe = Beppe.Bake(world);
        halls.Add(new("beppe", beppe.Cx, beppe.Cy, [], [], beppe.Boards, beppe.Mesh));
        Console.WriteLine(FormattableString.Invariant($"Beppe's house at {beppe.Cx:F1}, {beppe.Cy:F1}"));
        var missing = HallPlans.All.Select(p => p.Id).Append("groningermuseum").Where(id => halls.All(h => h.Id != id)).ToList();
        if (missing.Count > 0) throw new InvalidOperationException($"halls without a building: {string.Join(", ", missing)}");

        Directory.CreateDirectory(output);
        var data = Write(halls);
        using (var file = File.Create(Path.Combine(output, "halls.bin")))
        using (var zip = new GZipStream(file, CompressionLevel.Optimal))
            zip.Write(data);
        Console.WriteLine($"{halls.Count} halls");
        return reference is null ? 0 : Compare(data, reference, halls);
    }

    private static int Compare(byte[] data, string reference, List<Hall> halls)
    {
        using var wanted = new MemoryStream();
        using (var zip = new GZipStream(File.OpenRead(reference), CompressionMode.Decompress)) zip.CopyTo(wanted);
        var want = wanted.GetBuffer().AsSpan(0, (int)wanted.Length);
        if (want.SequenceEqual(data))
        {
            Console.WriteLine($"equal to the reference: {data.Length} bytes");
            return 0;
        }
        var at = want.CommonPrefixLength(data);
        // the hall the first difference lies in
        var k = 0;
        while (k < halls.Count - 1 && Write(halls.GetRange(0, k + 1)).Length <= at) k++;
        Console.WriteLine($"different from the reference at byte {at} (hall {halls[k].Id}); sizes {want.Length} / {data.Length}");
        return 1;
    }

    // the halls stand round the Grote Markt: the buildings of the tiles there
    private static List<HallBuilding> Buildings(string world, string game)
    {
        var source = new Source(world);
        var tiles = source.Tiles.ToDictionary(t => t.Key, StringComparer.Ordinal);
        var result = new List<HallBuilding>();
        var seen = new HashSet<double>();
        using var index = JsonDocument.Parse(File.ReadAllBytes(Path.Combine(world, "index.json")));
        // the order of the index is the order of the halls
        foreach (var entry in index.RootElement.GetProperty("tiles").EnumerateObject())
        {
            var tile = tiles[entry.Name];
            double x = 330 + 1000 * tile.I, y = 75 + 1000 * tile.J;
            if (Js.Hypot(Math.Max(0, Math.Max(x, -x - 1000)), Math.Max(0, Math.Max(y, -y - 1000))) > 4500) continue;
            if (!source.Read(tile, out _).TryGetValue(Gdt.Buildings, out var t)) continue;
            for (var row = 0; row < t.Rows; row++)
            {
                var pts = t.Points("pts", row);
                if (pts.Length <= 1 || !seen.Add(t.Number("gid", row, -1))) continue;
                result.Add(new()
                {
                    Pts = pts.Select(p => new Pt(p.X, p.Y)).ToArray(),
                    Name = t.Text("name", row),
                    Type = t.Text("type", row),
                    Landmark = t.Text("landmark", row),
                    HasParts = t.Get("parts", row) is not null,
                });
            }
        }
        // the landmark names of the city live in stad.json, not in the tiles
        using var city = JsonDocument.Parse(File.ReadAllBytes(Path.Combine(game, "stad.json")));
        static (double X, double Y) Centre(IReadOnlyList<Pt> p) => (p.Sum(q => q.X) / p.Count, p.Sum(q => q.Y) / p.Count);
        var centres = result.Select(b => Centre(b.Pts)).ToList();
        foreach (var named in city.RootElement.GetProperty("buildings").EnumerateArray())
        {
            if (!named.TryGetProperty("landmark", out var landmark) || string.IsNullOrEmpty(landmark.GetString())) continue;
            var (x, y) = Centre(named.GetProperty("pts").EnumerateArray().Select(p => new Pt(p[0].GetDouble(), p[1].GetDouble())).ToList());
            for (var i = 0; i < result.Count; i++)
                if (Js.Hypot(centres[i].X - x, centres[i].Y - y) < 1 && result[i].Landmark.Length == 0) result[i].Landmark = landmark.GetString()!;
        }
        return result;
    }

    private static byte[] Write(List<Hall> halls)
    {
        var w = new RecordWriter();
        w.U32((uint)halls.Count);
        foreach (var h in halls)
        {
            w.Str(h.Id);
            w.F64(h.Cx);
            w.F64(h.Cy);
            w.U16(h.Rooms.Count);
            foreach (var r in h.Rooms)
            {
                w.Cm(r.Cx - h.Cx);
                w.Cm(r.Cy - h.Cy);
                w.F64(r.Ux);
                w.F64(r.Uy);
                w.Cm(r.Hl);
                w.Cm(r.Hw);
                w.Cm(r.H);
                w.U8(r.Door || h.Id == "groningermuseum" && MuseumDoors.Contains(r.Id) ? 1 : 0);
                w.Str(r.Name);
            }
            w.U16(h.Signs.Count + h.Boards.Count);
            foreach (var b in h.Boards)
            {
                w.Cm(b.X - h.Cx);
                w.Cm(b.Y - h.Cy);
                w.Cm(b.Height);
                w.Cm(b.Width);
                w.Cm(b.Nx);
                w.Cm(b.Ny);
                w.Str(b.Text);
            }
            foreach (var s in h.Signs)
            {
                var r = h.Rooms.FirstOrDefault(q => q.Id == s.Room);
                // on the wall side * Hw of the room, facing into it
                var c = r is null ? 0 : s.Side * (r.Hw - 0.08);
                var x = r is null ? h.Cx : r.Cx + s.A * r.Ux - c * r.Uy;
                var y = r is null ? h.Cy : r.Cy + s.A * r.Uy + c * r.Ux;
                w.Cm(x - h.Cx);
                w.Cm(y - h.Cy);
                w.Cm(s.Y);
                w.Cm(s.W);
                w.Cm(r is null ? 0 : s.Side * r.Uy);
                w.Cm(r is null ? 1 : -s.Side * r.Ux);
                w.Str(string.Join('\n', s.Lines));
            }
            w.U32((uint)h.Mesh.Count);
            foreach (var v in h.Mesh)
            {
                w.Cm(v.X - h.Cx);
                w.Cm(v.Y);
                w.Cm(v.Z - h.Cy);
                w.U8(Colour.Stored(v.R));
                w.U8(Colour.Stored(v.G));
                w.U8(Colour.Stored(v.B));
                w.U8(v.Group);
            }
        }
        return w.Done();
    }
}
