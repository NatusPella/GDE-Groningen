using Gde.Launcher;
using Godot;

namespace Gde.LauncherApp;

/// <summary>The Android side of the launcher (ADR 0131): one game on the phone, installed and removed by Android itself.</summary>
public partial class Main
{
    private Version? _installed;
    // an older version that waits until the player has removed the one on the phone
    private string? _afterRemoval;

    private static string PhoneFolder => ProjectSettings.GlobalizePath("user://apk");

    private PhonePlan PlanPhone() => Phone.Plan(_core!.Releases, _core.State.Choice, _installed);

    private void ReadInstalled() => _installed = _touch ? AndroidDevice.Installed() : null;

    /// <summary>Back from a screen of Android, or from the game: what is on the phone may have changed.</summary>
    private void Returned()
    {
        if (!_phone || _core is null || _work is not null) return;
        var before = _installed;
        ReadInstalled();
        var apk = _afterRemoval;
        _afterRemoval = null;
        if (apk is not null)
        {
            if (_installed is null)
            {
                HandOver(apk);
                return;
            }
            Say(T("phone.kept"));
        }
        else if (_installed != before) Say("");
        if (!_dialog.Visible) Redraw();
    }

    private void HandOver(string apk)
    {
        Say(AndroidDevice.Install(apk) ? T("phone.handed") : T("error.start"), "info");
        Redraw();
    }

    private void RedrawPhone()
    {
        var plan = PlanPhone();
        var releases = _core!.Releases;
        var chosen = ReleaseList.Parse(_core.State.Choice);
        var latest = releases.Select(r => r.Version).FirstOrDefault(v => !ReleaseList.IsOld(v));
        _versionButton.Text = chosen is null ? latest is null ? T("latest") : T("latest.of", latest.ToString(3)) : Listed(chosen);
        _versionButton.Disabled = _work is not null;
        var target = plan.Target?.ToString(3) ?? "";
        var doable = plan.Step == PhoneStep.Open || plan.Release is not null;
        _play.Visible = doable || _offline && _work is null;
        _play.Disabled = _work is not null || _searching;
        _play.Text = !doable ? T("refresh")
            : plan.Step == PhoneStep.Open ? T("play")
            : T(plan.Step == PhoneStep.Update ? "update" : plan.Step == PhoneStep.Replace ? "phone.replace" : "phone.install",
                Readable(plan.Release!.Bytes));
        Look.Icon(_play, doable ? "play" : "magnifying-glass", 28);
        _play.AddThemeFontSizeOverride("font_size", plan.Step == PhoneStep.Open ? 32 : 22);
        _other.Visible = _installed is not null && plan.Step is not PhoneStep.Open && _work is null;
        _other.Text = _installed is null ? "" : T("play.other", Number(_installed));
        _restore.Visible = _logs.Visible = false;
        _remove.Visible = _installed is not null && _work is null;
        _remove.Text = T("phone.remove");
        _cancel.Visible = _work is not null;
        _progressBar.Visible = _work is not null;
        _unpackBar.Visible = false;
        FitBar();

        var old = plan.Target is not null && ReleaseList.IsOld(plan.Target);
        _note.Text = plan.Target is null ? "" : old ? T("phone.old.note") : T("protocol.unknown");
        _noteCard.Visible = plan.Target is not null;
        if (_message.Length == 0 && _work is null && !_searching)
            Say(_installed is null ? T("phone.none") : T("phone.installed", Number(_installed)), _installed is null ? "info" : "check");
        ShowUpdate(_work is not null, byHand: false);
        ShowNews(plan.Target);
        ShowMessage();
    }

    private static string Number(Version version) => version == new Version(0, 0, 0) ? "?" : version.ToString(3);

    private string Listed(Version version)
    {
        var name = version.ToString(3);
        return ReleaseList.IsOld(version) ? T(_installed == version ? "item.old.installed" : "item.old", name)
            : _installed == version ? T("item.installed", name) : name;
    }

    /// <summary>The list of versions as large rows that scroll under the finger.</summary>
    private void ShowVersions()
    {
        if (_core is null) return;
        var (body, buttons) = OpenDialog(T("version"), "newspaper");
        var releases = _core.Releases;
        var latest = releases.Select(r => r.Version).FirstOrDefault(v => !ReleaseList.IsOld(v));
        var chosen = ReleaseList.Parse(_core.State.Choice);
        void Row(Version? version, string text)
        {
            var row = Look.Button(body, text, () =>
            {
                Try(() => _core.Choose(version));
                Say(_offline ? Offline() : "");
                Redraw();
            }, version == chosen ? "check" : null);
            row.Alignment = HorizontalAlignment.Left;
            // lets a drag over the rows scroll the list
            row.MouseFilter = MouseFilterEnum.Pass;
        }
        Row(null, latest is null ? T("latest") : T("latest.of", latest.ToString(3)));
        foreach (var version in releases.Select(r => r.Version).Where(v => !ReleaseList.IsOld(v) || _core.State.ShowOld || v == chosen))
            Row(version, Listed(version));
        Look.Button(buttons, T("no"), Redraw);
    }

    private void PlayPhone()
    {
        var plan = PlanPhone();
        if (plan.Step == PhoneStep.Open) AndroidDevice.Open();
        else if (plan.Release is not { } release) Search();
        else if (plan.Step == PhoneStep.Replace && _installed is not null) AskReplace(release);
        else AfterOld(release.Version, () => AfterUnsigned(() => Fetch(release, false)));
    }

    /// <summary>Android does not go back a version: the game on the phone has to go, with everything it stored.</summary>
    private void AskReplace(Release release)
    {
        var (body, buttons) = OpenDialog(T("phone.replace.title"), "x-circle");
        var from = Number(_installed!);
        var to = release.Version.ToString(3);
        Look.Text(body, T(release.Version < _installed ? "phone.replace.older" : "phone.replace.signed", from, to));
        Look.Text(body, T("phone.saves"), Look.Red);
        Look.Text(body, T("phone.export"));
        if (release.Old) Look.Text(body, T("phone.old.note"));
        Look.Button(buttons, T("no"), Redraw).CallDeferred(Control.MethodName.GrabFocus);
        Look.Danger(Look.Button(buttons, T("phone.replace.yes"), () =>
        {
            Redraw();
            Fetch(release, true);
        }));
    }

    private void AfterOld(Version version, Action then)
    {
        if (!_core!.NeedsWarning(version))
        {
            then();
            return;
        }
        var (body, buttons) = OpenDialog(T("old.title"), "info");
        Look.Text(body, T("phone.old.warning", version.ToString(3)));
        Look.Button(buttons, T("no"), Redraw);
        var accept = Look.Button(buttons, T("old.accept"), () =>
        {
            Try(() => _core.Acknowledge(version));
            Redraw();
            if (!_core.NeedsWarning(version)) then();
        });
        Look.Primary(accept);
        accept.GrabFocus();
    }

    /// <summary>Downloads and checks first, so that nothing is removed for a download that fails.</summary>
    private async void Fetch(Release release, bool removeFirst)
    {
        var apk = await Download(token => Phone.Fetch(_core!.Downloads, release.Program, release.Sums, release.Old, PhoneFolder,
            p => _progress = p, token), "stopped");
        if (apk is null) return;
        ReadInstalled();
        if (!removeFirst || _installed is null)
        {
            HandOver(apk);
            return;
        }
        _afterRemoval = apk;
        Say(T("phone.removing"));
        Redraw();
        AndroidDevice.Uninstall();
    }

    private async void UpdatePhoneLauncher()
    {
        if (_work is not null || _core?.Update(Own) is not { } offer) return;
        var apk = await Download(token => Phone.Fetch(_core.Downloads, offer.File, offer.Sums, old: false, PhoneFolder,
            p => _progress = p, token), "update.stopped");
        if (apk is not null) HandOver(apk);
    }

    private async Task<string?> Download(Func<CancellationToken, Task<string>> fetch, string stopped)
    {
        _work = new CancellationTokenSource();
        _progress = default;
        Say("");
        ShowTab(0);
        Redraw();
        // a phone that sleeps stops the download
        DisplayServer.ScreenSetKeepOn(true);
        string? path = null;
        try
        {
            var token = _work.Token;
            path = await Task.Run(() => fetch(token), token);
        }
        catch (OperationCanceledException)
        {
            Say(T(stopped));
        }
        catch (Exception e)
        {
            Report(e);
        }
        DisplayServer.ScreenSetKeepOn(false);
        _work = null;
        Redraw();
        return path;
    }

    private void AskUninstall()
    {
        ReadInstalled();
        if (_installed is null) return;
        var (body, buttons) = OpenDialog(T("phone.remove"), "x-circle");
        Look.Text(body, T("phone.remove.confirm", Number(_installed)));
        Look.Text(body, T("phone.saves"), Look.Red);
        Look.Text(body, T("phone.export"));
        Look.Button(buttons, T("no"), Redraw).CallDeferred(Control.MethodName.GrabFocus);
        Look.Danger(Look.Button(buttons, T("yes"), () =>
        {
            Say("");
            Redraw();
            AndroidDevice.Uninstall();
        }));
    }
}
