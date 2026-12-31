namespace Gde.Game.VehicleModels;

/// <summary>
/// The state of a vehicle for OpenGL, which keeps the custom data of a multimesh as half floats: the big whole numbers
/// of the other renderers come out as infinity there and every car was black. Here each of the four channels carries
/// 15 bits as the pattern of one half float, which the shader reads back with packHalf2x16
/// (vehicle_vertex.gdshaderinc). Sixty bits: paint in six bits a colour, lights, broken lamps, the wheels, the doors
/// and the parts that came off. The dirt and stickers and the arm of the loader do not fit and are left out.
/// </summary>
public static class HalfState
{
    /// <param name="spin">0 to 1023 over two turns.</param>
    /// <param name="wheel">The steering angle, 0 to 255 with 128 straight ahead.</param>
    /// <param name="loose">Parts that came off in the low four bits, how far the bus doors are open in the high four.</param>
    public static (float R, float G, float B, float A) Pack(int red, int green, int blue, int lights, int broken, int spin, int wheel, int loose)
    {
        static int Six(int v) => (v * 63 + 127) / 255;
        var turned = spin >> 4;
        var parts = (loose & 15) | ((loose >> 6) << 4);
        return (Word(Six(red) | Six(green) << 6 | (turned & 7) << 12), Word(Six(blue) | (wheel >> 2) << 6 | (turned >> 3) << 12),
            Word((lights & 0xfff) | (parts & 7) << 12), Word((broken & 0xfff) | (parts >> 3) << 12));
    }

    /// <summary>Fifteen bits as a half float that no graphics card rounds off: never a denormal, never infinity.</summary>
    public static float Word(int n)
    {
        var bits = n < 30720 ? 0x400 + n : 0x8000 | (0x400 + n - 30720);
        return (float)BitConverter.UInt16BitsToHalf((ushort)bits);
    }
}
