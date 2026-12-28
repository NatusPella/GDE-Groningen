using Godot;

namespace Gde.Game.Ui;

public enum Wipe { Diamonds, Iris, Pinwheel }

/// <summary>
/// Turns a black sheet over the screen into a wipe (the CC0 Universal Transition Shader of Cashew OldDew). The caller
/// keeps its own timing and only says how much is covered, 0 to 1. With less movement asked for it is a plain fade.
/// A setting of this device: every player sees their own transition.
/// </summary>
public static class ScreenTransition
{
    /// <summary>Whether the player asked for less movement.</summary>
    public static Func<bool>? Calm { get; set; }

    private static Shader? _shader;

    public static void Cover(ColorRect sheet, double amount, Wipe wipe)
    {
        var covered = (float)Math.Clamp(amount, 0, 1);
        if ((Calm?.Invoke() ?? false) || covered <= 0 || covered >= 1)
        {
            sheet.Material = null;
            sheet.Color = new Color(0, 0, 0, covered);
            return;
        }
        if (sheet.Material is not ShaderMaterial material || (int)material.GetMeta("wipe") != (int)wipe)
            sheet.Material = material = Make(wipe);
        // the sheet is black; the shader takes its alpha away where the game shows through
        sheet.Color = Colors.Black;
        // ease, so that the shape starts and ends gently
        var eased = covered * covered * (3 - 2 * covered);
        material.SetShaderParameter("progress", wipe switch
        {
            Wipe.Iris => Mathf.Lerp(1.5f, -0.05f, eased),
            Wipe.Diamonds => Mathf.Lerp(2.15f, -0.05f, eased),
            _ => eased * 1.06f,
        });
    }

    private static ShaderMaterial Make(Wipe wipe)
    {
        var material = new ShaderMaterial { Shader = _shader ??= GD.Load<Shader>("res://addons/universal_transition/transition.gdshader") };
        material.SetMeta("wipe", (int)wipe);
        material.SetShaderParameter("position", new Vector2(0.5f, 0.5f));
        switch (wipe)
        {
            case Wipe.Iris:
                material.SetShaderParameter("transition_type", 2);
                material.SetShaderParameter("edges", 64);
                material.SetShaderParameter("shape_feather", 0.04f);
                break;
            case Wipe.Diamonds:
                material.SetShaderParameter("transition_type", 0);
                material.SetShaderParameter("grid_size", new Vector2(16, 9));
                material.SetShaderParameter("rotation_angle", 45f);
                material.SetShaderParameter("progress_bias", new Vector2(0.3f, 0.3f));
                material.SetShaderParameter("basic_feather", 0.03f);
                break;
            default:
                material.SetShaderParameter("transition_type", 3);
                material.SetShaderParameter("sectors", 8);
                material.SetShaderParameter("clock_feather", 0.02f);
                break;
        }
        return material;
    }
}
