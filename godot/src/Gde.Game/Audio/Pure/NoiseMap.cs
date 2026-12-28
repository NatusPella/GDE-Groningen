namespace Gde.Game.Audio;

/// <summary>
/// The real noise maps of the RIVM (game/data/geluid_lden.bin, game/js/sfx/omgevingsgeluid.js): Lden in decibels per cell of
/// 250 m for roads, rail, industry and aircraft. Local to each player: what is heard depends on where the player stands.
/// </summary>
public sealed class NoiseMap
{
    /// <summary>Layers from 0 to 1. Quiet is high where the loudest source is low: the countryside.</summary>
    public readonly record struct Levels(double Road, double Rail, double Industry, double Air, double Quiet, double Birds);

    // the frame of the game on the RD grid (game/js/rdnew.js)
    private const double OriginX = 233670, OriginY = 582075;
    private const double Floor = 30, Night = 0.55, NearRoad = 58, NearRoadLevel = 0.3;

    private readonly int _columns, _rows, _cell;
    private readonly double _x0, _y1, _base, _step;
    private readonly Dictionary<string, byte[]> _sources = [];

    private NoiseMap(byte[] b)
    {
        if (b.Length < 22 || b[0] != 'G' || b[1] != 'L' || b[2] != 'D' || b[3] != 'N' || b[4] != 1)
            throw new FormatException("geluid_lden.bin: unknown header");
        _columns = BitConverter.ToUInt16(b, 6);
        _rows = BitConverter.ToUInt16(b, 8);
        _cell = BitConverter.ToUInt16(b, 10);
        _x0 = BitConverter.ToUInt32(b, 12);
        _y1 = BitConverter.ToUInt32(b, 16);
        (_base, _step) = (b[20], b[21] / 10.0);
        var at = 22 + b[5] * 14;
        for (var i = 0; i < b[5]; i++)
        {
            var entry = 22 + i * 14;
            var name = System.Text.Encoding.ASCII.GetString(b, entry, 10).TrimEnd('\0');
            var length = (int)BitConverter.ToUInt32(b, entry + 10);
            var cells = new byte[_columns * _rows];
            var o = 0;
            // run length: value, count
            for (var p = at; p < at + length; p += 2)
            {
                Array.Fill(cells, b[p], o, b[p + 1]);
                o += b[p + 1];
            }
            if (o != cells.Length) throw new FormatException("geluid_lden.bin: short source " + name);
            _sources[name] = cells;
            at += length;
        }
    }

    /// <summary>Null without the file: the surroundings then sound as without it.</summary>
    public static NoiseMap? Load(string file) => File.Exists(file) ? new NoiseMap(File.ReadAllBytes(file)) : null;

    /// <summary>Decibels of one source ("weg", "spoor", "industrie", "lucht") between the four nearest cells.</summary>
    public double Lden(string source, double x, double y)
    {
        if (!_sources.TryGetValue(source, out var cells)) return Floor;
        double gx = (x + OriginX - _x0) / _cell - 0.5, gy = (_y1 - (OriginY - y)) / _cell - 0.5;
        int ix = (int)Math.Floor(gx), iy = (int)Math.Floor(gy);
        double fx = gx - ix, fy = gy - iy;
        double At(int cx, int cy) => cx < 0 || cy < 0 || cx >= _columns || cy >= _rows || cells[cy * _columns + cx] == 0
            ? Floor : _base + cells[cy * _columns + cx] * _step;
        var top = At(ix, iy) * (1 - fx) + At(ix + 1, iy) * fx;
        var bottom = At(ix, iy + 1) * (1 - fx) + At(ix + 1, iy + 1) * fx;
        return top * (1 - fy) + bottom * fy;
    }

    private static double Level(double db, double low, double high)
    {
        var t = Math.Clamp((db - low) / (high - low), 0, 1);
        return t * t * (3 - 2 * t);
    }

    // Lden is an average over day and night: the layers are lower at night
    private static double Rhythm(double hour) => hour switch
    {
        >= 6.5 and < 22 => 1,
        >= 5 and < 6.5 => Night + (1 - Night) * (hour - 5) / 1.5,
        >= 22 and < 23.5 => 1 - (1 - Night) * (hour - 22) / 1.5,
        _ => Night,
    };

    public Levels At(double x, double y, double hour)
    {
        double road = Lden("weg", x, y), rail = Lden("spoor", x, y), industry = Lden("industrie", x, y), air = Lden("lucht", x, y);
        var day = Rhythm(hour);
        var roadLevel = Level(road, 42, 72) * (0.6 + 0.4 * day);
        if (road >= NearRoad) roadLevel = Math.Max(roadLevel, NearRoadLevel);
        var quiet = 1 - Level(Math.Max(Math.Max(road, rail), Math.Max(industry, air)), 35, 62);
        return new(roadLevel, Level(rail, 45, 72) * (0.5 + 0.5 * day), Level(industry, 42, 68) * (0.8 + 0.2 * day),
            Level(air, 40, 65) * (0.2 + 0.8 * (day - Night) / (1 - Night)), quiet, quiet * (hour is >= 4.5 and < 21.5 ? 1 : 0.1));
    }
}
