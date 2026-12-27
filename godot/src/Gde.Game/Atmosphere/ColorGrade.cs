using Gde.Environment;
using Godot;

namespace Gde.Game.Atmosphere;

/// <summary>
/// The tints of the hour (shadow, light and lift of game/js/daynight.js) and the screen print grade as a small
/// colour correction cube. Rebuilt only when the numbers change, which is a few times a minute at most.
/// </summary>
public sealed class ColorGrade
{
    private const int Size = 16;
    private static readonly double[] Elevation = [60, 30, 14, 6, 1, -3, -7, -12, -25];
    private static readonly uint[] Shadow = [0xf6f6f6, 0xf3f6f8, 0xe6f0f5, 0xd6eaf2, 0xcfe4f0, 0xc6dcef, 0xbcd0f0, 0xb8ccf0, 0xb6caf0];
    private static readonly uint[] High = [0xfff9ef, 0xfff7ea, 0xfff0dc, 0xffe4c4, 0xffdcc0, 0xf6dcd0, 0xf2eadc, 0xfff0dc, 0xfff0dc];
    private static readonly double[] Lift = [0.008, 0.008, 0.01, 0.012, 0.014, 0.018, 0.022, 0.026, 0.028];

    private readonly ImageTexture3D _texture = new();
    private readonly Godot.Collections.Array<Image> _slices = [];
    private readonly byte[] _data = new byte[Size * Size * 3];
    private long _key = -1;
    private bool _created;

    /// <summary>The cube for this moment. <paramref name="strength"/> is 0 (off), 1 (subtle) or 1.8 (print).</summary>
    public Texture3D At(double elevation, in Grade grade, double storm, double strength)
    {
        var i = 0;
        while (i < Elevation.Length - 2 && elevation < Elevation[i + 1]) i++;
        var t = (float)Math.Clamp((Elevation[i] - elevation) / (Elevation[i] - Elevation[i + 1]), 0, 1);
        var grey = new Color(0.97f, 0.97f, 0.97f);
        var shadow = Rgb(Shadow[i]).Lerp(Rgb(Shadow[i + 1]), t).Lerp(grey, (float)storm * 0.5f);
        var high = Rgb(High[i]).Lerp(Rgb(High[i + 1]), t).Lerp(grey, (float)storm * 0.5f);
        var lift = (float)(Lift[i] + (Lift[i + 1] - Lift[i]) * t);
        double s = strength;
        shadow = new Color(shadow.R * (float)Mul(grade.Shade.R), shadow.G * (float)Mul(grade.Shade.G), shadow.B * (float)Mul(grade.Shade.B));
        high = new Color(high.R * (float)Mul(grade.Light.R), high.G * (float)Mul(grade.Light.G), high.B * (float)Mul(grade.Light.B));
        double Mul(double v) => 1 + (v - 1) * s;

        var key = ((long)shadow.ToRgba32() << 24) ^ high.ToRgba32() ^ ((long)(lift * 1000) << 56);
        if (_created && key == _key) return _texture;
        _key = key;
        Build(shadow, high, lift);
        return _texture;
    }

    private void Build(Color shadow, Color high, float lift)
    {
        _slices.Clear();
        for (var z = 0; z < Size; z++)
        {
            var n = 0;
            for (var y = 0; y < Size; y++)
            for (var x = 0; x < Size; x++)
            {
                float r = x / (Size - 1f), g = y / (Size - 1f), b = z / (Size - 1f);
                var w = Mathf.SmoothStep(0.05f, 0.75f, r * 0.2126f + g * 0.7152f + b * 0.0722f);
                _data[n++] = Byte(r * Mathf.Lerp(shadow.R, high.R, w), lift);
                _data[n++] = Byte(g * Mathf.Lerp(shadow.G, high.G, w), lift);
                _data[n++] = Byte(b * Mathf.Lerp(shadow.B, high.B, w), lift);
            }
            _slices.Add(Image.CreateFromData(Size, Size, false, Image.Format.Rgb8, _data));
        }
        if (_created) _texture.Update(_slices);
        else _texture.Create(Image.Format.Rgb8, Size, Size, Size, false, _slices);
        _created = true;
    }

    private static byte Byte(float v, float lift) => (byte)Math.Clamp((lift + v * (1 - lift)) * 255 + 0.5f, 0, 255);

    private static Color Rgb(uint hex) => Color.Color8((byte)(hex >> 16), (byte)(hex >> 8), (byte)hex);
}
