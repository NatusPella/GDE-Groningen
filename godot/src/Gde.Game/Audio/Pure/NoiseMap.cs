namespace Gde.Game.Audio;

/// <summary>
/// The real noise maps of the province (data-src/noise_lden.bin, game/js/sfx/omgevingsgeluid.js): the day-evening-night
/// level of road, rail, industry and aircraft per cell, in the Dutch national grid.
/// </summary>
public sealed class NoiseMap
{
    private const double OriginX = 233670, OriginY = 582075, Floor = 30;

    private readonly Dictionary<string, byte[]> _sources = [];
    private int _columns, _rows;
    private double _cell, _west, _north, _base, _step;

    public static NoiseMap Parse(byte[] data)
    {
        if (data.Length < 22 || data[0] != 'G' || data[1] != 'L' || data[2] != 'D' || data[3] != 'N' || data[4] != 1)
            throw new InvalidDataException("noise_lden.bin: unknown header");
        var map = new NoiseMap
        {
            _columns = BitConverter.ToUInt16(data, 6), _rows = BitConverter.ToUInt16(data, 8), _cell = BitConverter.ToUInt16(data, 10),
            _west = BitConverter.ToUInt32(data, 12), _north = BitConverter.ToUInt32(data, 16), _base = data[20], _step = data[21] / 10.0,
        };
        var count = data[5];
        var at = 22 + count * 14;
        for (var i = 0; i < count; i++)
        {
            var name = System.Text.Encoding.ASCII.GetString(data, 22 + i * 14, 10).TrimEnd('\0');
            var length = (int)BitConverter.ToUInt32(data, 22 + i * 14 + 10);
            var cells = new byte[map._columns * map._rows];
            var written = 0;
            for (var p = at; p < at + length; p += 2)
            {
                cells.AsSpan(written, data[p + 1]).Fill(data[p]);
                written += data[p + 1];
            }
            map._sources[name] = cells;
            at += length;
        }
        return map;
    }

    /// <summary>The level in dB at a place of the world; 30 where nothing is known.</summary>
    public double Decibel(string source, double x, double y)
    {
        if (!_sources.TryGetValue(source, out var cells)) return Floor;
        double gx = (x + OriginX - _west) / _cell - 0.5, gy = (_north - (OriginY - y)) / _cell - 0.5;
        int ix = (int)Math.Floor(gx), iy = (int)Math.Floor(gy);
        double fx = gx - ix, fy = gy - iy;
        double At(int cx, int cy) => cx < 0 || cy < 0 || cx >= _columns || cy >= _rows || cells[cy * _columns + cx] is var k && k == 0
            ? Floor : _base + cells[cy * _columns + cx] * _step;
        return (At(ix, iy) * (1 - fx) + At(ix + 1, iy) * fx) * (1 - fy) + (At(ix, iy + 1) * (1 - fx) + At(ix + 1, iy + 1) * fx) * fy;
    }

    private static double Level(double decibel, double low, double high)
    {
        var t = Math.Clamp((decibel - low) / (high - low), 0, 1);
        return t * t * (3 - 2 * t);
    }

    /// <summary>How loud road and rail together and industry are here, 0 to 1; quieter at night.</summary>
    public (double Traffic, double Industry) Levels(double x, double y, double hour)
    {
        var day = hour is >= 6.5 and < 22 ? 1 : 0.55;
        var road = Level(Decibel("weg", x, y), 42, 72) * (0.6 + 0.4 * day);
        var rail = Level(Decibel("spoor", x, y), 45, 72) * (0.5 + 0.5 * day);
        return (Math.Max(road, rail * 0.8), Level(Decibel("industrie", x, y), 42, 68) * (0.8 + 0.2 * day));
    }
}
