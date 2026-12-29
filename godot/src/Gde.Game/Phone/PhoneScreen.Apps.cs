using Gde.Core;
using Godot;

namespace Gde.Game.Phone;

/// <summary>The apps of the Pixie Vouw besides calling and messages (phoneapp.js).</summary>
public partial class PhoneScreen
{
    private static readonly (string Id, string Name, string Icon)[] Apps =
    [
        ("bank", "phone.app.bank", "bank"), ("klus", "phone.app.klus", "clipboard-text"), ("feed", "phone.app.feed", "newspaper"),
        ("map", "phone.app.map", "map-trifold"), ("samen", "phone.app.samen", "users-three"),
    ];

    private Button _appsTab = null!;
    private bool _onApps;
    private string? _app;

    /// <summary>The map app: the phone closes and the big map opens.</summary>
    public event Action? MapAsked;

    private void FillApps()
    {
        foreach (var (id, name, icon) in Apps) Person(Face(icon, "", FaceSmall), T(name), "", () => OpenApp(id));
    }

    private void OpenApp(string id)
    {
        if (id == "map")
        {
            Close();
            MapAsked?.Invoke();
            return;
        }
        (_app, _thread, _call) = (id, null, null);
        FillApp();
    }

    private void FillApp()
    {
        Clear(_detail);
        if (_app is not { } app) return;
        Text(_detail, T($"phone.app.{app}"), NameBig);
        var (line, actions) = Service?.Invoke($"app.{app}") ?? (null, []);
        if (app == "feed")
            foreach (var message in _phone.Messages(Me).Reverse().Where(m => m.App == PhoneApp.Feed)) Bubble(Body(_texts, message));
        if (line is not null) Bubble(line);
        foreach (var (label, command) in actions)
            Row(_detail, label, () =>
            {
                Command?.Invoke(command);
                FillApp();
            });
        if (app == "feed" && !_phone.Messages(Me).Any(m => m.App == PhoneApp.Feed)) Text(_detail, T("phone.feed.empty"));
    }
}
