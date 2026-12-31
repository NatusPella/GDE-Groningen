using Gde.Linked.VehicleModels;

namespace Gde.Tests;

/// <summary>What OpenGL keeps of the state of a vehicle is what was put in.</summary>
internal static class HalfStateTests
{
    // as the shader reads a channel back
    private static int Read(float v)
    {
        var bits = BitConverter.HalfToUInt16Bits((Half)v);
        var n = (bits & 0x7fff) - 1024;
        return (bits & 0x8000) != 0 ? n + 30720 : n;
    }

    [Test]
    public static void EveryWordComesBackFromAHalfFloat()
    {
        for (var n = 0; n < 32768; n++)
        {
            var v = HalfState.Word(n);
            Check.That(float.IsNormal(v) && (float)(Half)v == v && Read(v) == n, $"{n}");
        }
    }

    [Test]
    public static void PaintAndLightsSurvive()
    {
        var (r, g, b, a) = HalfState.Pack(200, 16, 24, 0x815, 0xa03, 1023, 128, 0xf5);
        Check.Equal((49, 4, 6), (Read(r) & 63, (Read(r) >> 6) & 63, Read(g) & 63));
        Check.Equal((0x815, 0xa03, 32), (Read(b) & 0xfff, Read(a) & 0xfff, (Read(g) >> 6) & 63));
    }
}
