using Gde.Interiors;
using Godot;

namespace Gde.Game.Interiors;

/// <summary>The things worth taking, each recognisable for what it is, and the armchair a sleeper dozes in.</summary>
public static partial class InteriorMesh
{
    /// <summary>The loot of a kind of interiors.json, standing on the floor; a jewel box for one without its own shape.</summary>
    public static ArrayMesh Loot(string? id)
    {
        var st = Begin();
        void Part(float x, float y, float z, float w, float h, float d, string colour) =>
            Box(st, new Rect(x - w / 2, x + w / 2, z - d / 2, z + d / 2), y, h, new Color(colour));
        switch (id)
        {
            case "spaarpot":
                Part(0, 0.08f, 0, 0.3f, 0.18f, 0.2f, "e58aa0");
                Part(0.18f, 0.12f, 0, 0.07f, 0.09f, 0.1f, "d06c86");
                Part(0, 0.26f, 0, 0.1f, 0.006f, 0.02f, "3a2a2e");
                foreach (var x in (ReadOnlySpan<float>)[-0.1f, 0.1f])
                    foreach (var z in (ReadOnlySpan<float>)[-0.06f, 0.06f]) Part(x, 0, z, 0.05f, 0.08f, 0.05f, "d06c86");
                foreach (var z in (ReadOnlySpan<float>)[-0.07f, 0.07f]) Part(0.11f, 0.26f, z, 0.04f, 0.06f, 0.04f, "d06c86");
                break;
            case "horloge":
                Part(0, 0, 0, 0.26f, 0.05f, 0.18f, "4a3626");
                Part(0, 0.05f, 0, 0.24f, 0.015f, 0.06f, "1c1c20");
                Part(0, 0.055f, 0, 0.11f, 0.03f, 0.11f, "d9b24a");
                Part(0, 0.085f, 0, 0.08f, 0.005f, 0.08f, "eef0f2");
                Part(0.012f, 0.09f, 0, 0.035f, 0.004f, 0.008f, "1c1c20");
                break;
            case "laptop":
                Part(0, 0, 0, 0.42f, 0.03f, 0.3f, "9aa0a8");
                Part(0, 0.03f, 0.02f, 0.34f, 0.006f, 0.16f, "33363c");
                Part(0, 0.03f, -0.14f, 0.42f, 0.27f, 0.025f, "7c828b");
                Part(0, 0.05f, -0.125f, 0.37f, 0.22f, 0.008f, "5aa7d8");
                break;
            case "ketting":
                Part(0, 0, 0, 0.28f, 0.04f, 0.28f, "2c2438");
                foreach (var t in (ReadOnlySpan<float>)[-0.08f, -0.04f, 0, 0.04f, 0.08f])
                {
                    Part(t, 0.04f, -0.09f, 0.03f, 0.025f, 0.03f, "e6c04e");
                    Part(t, 0.04f, 0.09f, 0.03f, 0.025f, 0.03f, "e6c04e");
                    Part(-0.09f, 0.04f, t, 0.03f, 0.025f, 0.03f, "e6c04e");
                    Part(0.09f, 0.04f, t, 0.03f, 0.025f, 0.03f, "e6c04e");
                }
                break;
            case "lade":
                Part(0, 0, 0, 0.4f, 0.03f, 0.3f, "8a5f38");
                foreach (var s in (ReadOnlySpan<float>)[-1, 1])
                {
                    Part(s * 0.19f, 0.03f, 0, 0.02f, 0.09f, 0.3f, "a3733f");
                    Part(0, 0.03f, s * 0.14f, 0.36f, 0.09f, 0.02f, "a3733f");
                }
                Part(-0.07f, 0.03f, -0.02f, 0.16f, 0.04f, 0.09f, "5f9e63");
                Part(0.08f, 0.03f, 0.04f, 0.15f, 0.03f, 0.09f, "c9804a");
                Part(0, 0.06f, 0.18f, 0.08f, 0.02f, 0.03f, "d9b24a");
                break;
            case "console":
                Part(-0.06f, 0, -0.04f, 0.32f, 0.09f, 0.24f, "23252b");
                Part(-0.06f, 0.09f, -0.04f, 0.24f, 0.008f, 0.02f, "4ad0c8");
                Part(0.1f, 0, 0.17f, 0.17f, 0.04f, 0.08f, "d8dadf");
                Part(0.06f, 0.04f, 0.17f, 0.025f, 0.02f, 0.025f, "33363c");
                Part(0.14f, 0.04f, 0.17f, 0.025f, 0.02f, 0.025f, "c8423a");
                break;
            case "camera":
                Part(0, 0, 0, 0.28f, 0.16f, 0.12f, "26272c");
                Part(0, 0.16f, 0, 0.1f, 0.05f, 0.09f, "8a9099");
                Part(0.02f, 0.025f, 0.09f, 0.11f, 0.11f, 0.07f, "4b4e55");
                Part(0.02f, 0.045f, 0.128f, 0.07f, 0.07f, 0.008f, "5aa7d8");
                Part(-0.1f, 0.16f, 0, 0.04f, 0.02f, 0.04f, "c8423a");
                break;
            default:
                Part(0, 0, 0, 0.3f, 0.12f, 0.2f, "8c2f3c");
                Part(0, 0.12f, 0, 0.26f, 0.008f, 0.16f, "e9dcc4");
                Part(0, 0.12f, -0.1f, 0.3f, 0.18f, 0.02f, "a33a48");
                Part(-0.06f, 0.128f, 0.01f, 0.05f, 0.03f, 0.05f, "e6c04e");
                Part(0.05f, 0.128f, -0.01f, 0.04f, 0.035f, 0.04f, "6fd3e8");
                break;
        }
        return st.Commit();
    }

    /// <summary>An armchair around somebody who sits on the spot and looks to -Z.</summary>
    public static ArrayMesh Armchair()
    {
        var st = Begin();
        void Part(float x, float y, float z, float w, float h, float d, string colour) =>
            Box(st, new Rect(x - w / 2, x + w / 2, z - d / 2, z + d / 2), y, h, new Color(colour));
        Part(0, 0.08f, 0.02f, 0.62f, 0.34f, 0.62f, "6b7f58");
        Part(0, 0.08f, 0.4f, 0.86f, 0.98f, 0.2f, "5d7050");
        foreach (var s in (ReadOnlySpan<float>)[-1, 1]) Part(s * 0.4f, 0.08f, 0.04f, 0.18f, 0.56f, 0.7f, "5d7050");
        foreach (var x in (ReadOnlySpan<float>)[-0.38f, 0.38f])
            foreach (var z in (ReadOnlySpan<float>)[-0.24f, 0.42f]) Part(x, 0, z, 0.07f, 0.08f, 0.07f, "3b2a1e");
        return st.Commit();
    }
}
