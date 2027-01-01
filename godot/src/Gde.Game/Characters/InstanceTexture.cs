using Godot;

namespace Gde.Game.Characters;

/// <summary>
/// What each figure of a frame needs beside its transform, in a float texture: the custom data and the colour of the
/// other renderers, for OpenGL, which would keep both in half the precision (#2047).
/// </summary>
internal sealed class InstanceTexture
{
    private const int PerRow = 512, Texels = 2, RowFloats = PerRow * Texels * 4;

    private float[] _values = new float[RowFloats];
    private byte[] _bytes = [];
    private ImageTexture? _texture;
    private int _count, _rows;

    public void Begin() => _count = 0;

    /// <summary>The number of the instance, as the shader looks it up.</summary>
    public int Add(float a, float b, float c, float d, Color colour)
    {
        if ((_count + 1) * Texels * 4 > _values.Length) Array.Resize(ref _values, _values.Length * 2);
        var at = _values.AsSpan(_count * Texels * 4, Texels * 4);
        (at[0], at[1], at[2], at[3]) = (a, b, c, d);
        (at[4], at[5], at[6], at[7]) = (colour.R, colour.G, colour.B, colour.A);
        return _count++;
    }

    public void Upload(IEnumerable<Material> materials)
    {
        var rows = _values.Length / RowFloats;
        if (_bytes.Length != _values.Length * sizeof(float)) _bytes = new byte[_values.Length * sizeof(float)];
        System.Buffer.BlockCopy(_values, 0, _bytes, 0, _bytes.Length);
        using var image = Image.CreateFromData(PerRow * Texels, rows, false, Image.Format.Rgbaf, _bytes);
        if (_texture is not null && rows == _rows)
        {
            _texture.Update(image);
            return;
        }
        (_texture, _rows) = (ImageTexture.CreateFromImage(image), rows);
        foreach (var material in materials) ((ShaderMaterial)material).SetShaderParameter("instance_data", _texture);
    }
}
