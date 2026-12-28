using Gde.Core;
using Gde.Places;
using Gde.Police;
using Gde.Services;
using Gde.Transit;

namespace Gde.Game;

/// <summary>The news on the radio answers what happens around this player (game/js/nieuwslink.js).</summary>
public partial class Main
{
    private const double BridgeEarshot = 250;
    private readonly NewsTicker _news = new();
    private bool _chased;

    private void NewsEvent(IEvent happened)
    {
        switch (happened)
        {
            case MuggingWarned warned when warned.Player == Me:
                Report(NewsKind.Overval, Focus);
                break;
            case BridgeChanged { State: BridgeState.Opening } changed when _session.Bridges is { } bridges:
                for (var i = 0; i < bridges.Count; i++)
                    if (bridges.View(i).Span is var span && span.Id == changed.Bridge && new WorldPos((span.Ax + span.Bx) / 2, (span.Ay + span.By) / 2) is var at && at.DistanceTo(Focus) < BridgeEarshot)
                        Report(NewsKind.Bridge, at);
                break;
        }
    }

    private void NewsChase(int stars)
    {
        if (stars > 0 && !_chased) Report(NewsKind.Achtervolging, Focus);
        _chased = stars > 0;
    }

    private void Report(NewsKind kind, WorldPos at)
    {
        var area = _session.PlaceCatalog.AreaAt(AreaLevel.Neighbourhood, at.X, at.Y) ?? _session.PlaceCatalog.AreaAt(AreaLevel.Town, at.X, at.Y);
        var place = area is { } known ? T(known.Name) : T("news.nearby");
        if (_news.Report(kind, place, _session.Simulation.TickCount * Gde.Core.Simulation.TickSeconds) is { } line)
            _hud?.SayText(string.Format(T("news.source"), line.Reader, string.Format(T(line.Key), line.Place)));
    }
}
