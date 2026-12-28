using Gde.Core;
using Gde.Game.Business;
using Gde.Town;

namespace Gde.Game.Town;

/// <summary>Beppe's house: the scene of this visit line by line, then the stove.</summary>
public sealed class BeppePages(GameSession session, Func<TextKey, string> texts, Func<string> who) : Pages(texts)
{
    private Beat[] _script = [];
    private BeppeScene _scene;
    private readonly List<(string Who, string Key)> _said = [];
    private int _next;
    private bool _told;

    public override string Title => T("beppe.title");
    public override string Icon => "info";
    public override IReadOnlyList<string> Tabs => [];

    public override void Opened()
    {
        _scene = session.Beppe.SceneFor(Me);
        var step = session.Story.CurrentStep(Me);
        var act = BeppeRules.ActOrder[Math.Clamp((step?.Act ?? BeppeRules.ActOrder.Count) - 1, 0, BeppeRules.ActOrder.Count - 1)];
        var night = session.Clock.Nights;
        var now = new BeppeMoment(act, who(), session.Clock.Hour, session.Weather.In(Gde.Environment.Region.Stad).Wet > 0.2, night, session.Beppe.Visits(Me));
        _script = BeppeRules.Script(session.Beppe.Texts, _scene, session.Beppe.Phase(Me), now);
        _said.Clear();
        _next = 0;
        _told = false;
        Advance();
    }

    private void Advance()
    {
        if (_next < _script.Length && _script[_next] is { Choice: null, Key: { } key } beat)
        {
            _said.Add((beat.Who, key));
            _next++;
        }
    }

    private void Pick(Beat beat, BeatChoice choice)
    {
        _said.Add((beat.Who, choice.Key));
        _script = [.. _script[.._next], beat, .. choice.Reply, .. _script[(_next + 1)..]];
        _next++;
        Advance();
    }

    // counted when the last line has been shown, or when the player walks out halfway
    public override ICommand? Closing()
    {
        if (_told) return null;
        _told = true;
        return new BeppeVisitCommand(Me, _scene);
    }

    public override Sheet Build(int tab)
    {
        var sheet = new Sheet();
        sheet.Heading(T("beppe.sub"));
        foreach (var (speaker, key) in _said) sheet.Line(speaker.Length == 0 ? T(key) : F("beppe.line", T("beppe.name." + speaker), T(key)));
        if (_next < _script.Length)
        {
            var beat = _script[_next];
            if (beat.Choice is { } choices)
                sheet.Line("", [.. choices.Select(c => new Choice(T(c.Key), Local: () => Pick(beat, c)))]);
            else sheet.Line("", new Choice(T("beppe.next"), Local: Advance));
            return sheet;
        }
        sheet.Line(T("beppe.room"));
        var ate = session.Beppe.Ate(Me, session.Clock.Nights);
        sheet.Line("", new Choice(T(ate ? "beppe.stove.done" : "beppe.stove"), new BeppeSoupCommand(Me), !ate));
        return sheet;
    }
}
