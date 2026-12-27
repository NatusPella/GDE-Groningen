using System.Text.Json.Nodes;

namespace Gde.Game.Controls;

/// <summary>
/// The mouse and pad choices of the JavaScript game (gde-settings). What is missing or of another shape keeps the
/// current choice. Its own key and button bindings name other actions and are not taken over.
/// </summary>
public static class JsInput
{
    public static void Apply(InputOptions options, IReadOnlyDictionary<string, string> localStorage)
    {
        var js = Gde.Settings.JsSettings.Read(localStorage);
        double Number(string key, double now) => js[key] is JsonValue v && v.TryGetValue(out double x) ? x : now;
        bool Flag(string key, bool now) => js[key] is JsonValue v && v.TryGetValue(out bool x) ? x : now;

        options.MouseSensitivity = Number("mouseSensitivity", options.MouseSensitivity);
        options.LookSensitivity = Number("padLookSensitivity", options.LookSensitivity);
        options.InvertY = Flag("invertY", options.InvertY);
        options.InvertPadY = Flag("invertPadY", options.InvertPadY);
        options.Deadzone = Number("padDeadzone", options.Deadzone);
        options.SteerCurve = Number("padSteerCurve", options.SteerCurve);
        options.Rumble = Flag("rumble", options.Rumble);
        options.RumbleStrength = Number("rumbleStrength", options.RumbleStrength);
        options.Clean();
    }
}
