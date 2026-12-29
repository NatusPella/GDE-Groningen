using Gde.Core;
using Gde.Game.Controls;
using Godot;

namespace Gde.Game.Menu;

/// <summary>The help screen with what only the running game knows: the keys, the error file and the controller.</summary>
public sealed class HelpScreenPages : HelpPages
{
    public HelpScreenPages(Func<TextKey, string> texts) : base(texts)
    {
        Keys = () => KeyOverview.Build(GameInput.Shared.Profile.Bindings.Catalog, GameInput.Shared.Glyphs, texts);
        Errors = () =>
        {
            var path = ProjectSettings.GlobalizePath("user://fouten.log");
            try
            {
                var lines = File.Exists(path) ? ErrorReport.Clean(File.ReadAllLines(path), System.Environment.UserName) : [];
                // which computer family a report comes from, nothing more
                if (lines.Count > 0) lines.Insert(0, $"{OS.GetName()} {OS.GetVersion()} · {Engine.GetArchitectureName()}");
                return lines;
            }
            catch (IOException)
            {
                return [];
            }
        };
        Copy = DisplayServer.ClipboardSet;
        Pad = () => Report(texts);
    }

    private static List<string> Report(Func<TextKey, string> texts)
    {
        string T(string key) => texts(new TextKey(key));
        var lines = new List<string>();
        foreach (var id in Input.GetConnectedJoypads())
        {
            lines.Add(string.Format(T("help.pad.name"), Input.GetJoyName(id)));
            var held = Enumerable.Range(0, (int)JoyButton.SdlMax).Where(b => Input.IsJoyButtonPressed(id, (JoyButton)b)).ToList();
            lines.Add(string.Format(T("help.pad.buttons"), held.Count == 0 ? "-" : string.Join(", ", held)));
            lines.Add(string.Format(T("help.pad.sticks"), Axis(id, JoyAxis.LeftX), Axis(id, JoyAxis.LeftY), Axis(id, JoyAxis.RightX), Axis(id, JoyAxis.RightY)));
            lines.Add(string.Format(T("help.pad.triggers"), Axis(id, JoyAxis.TriggerLeft), Axis(id, JoyAxis.TriggerRight)));
        }
        if (lines.Count == 0) lines.Add(T("help.pad.none"));
        return lines;
    }

    private static int Axis(int id, JoyAxis axis) => (int)Math.Round(Input.GetJoyAxis(id, axis) * 100);
}
