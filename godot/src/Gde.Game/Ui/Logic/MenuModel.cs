using Gde.Core;

namespace Gde.Ui;

/// <summary>A part in the list on the left. <paramref name="Own"/>: shown only when the player owns it.</summary>
public sealed record MenuPart(string Id, string? Own = null)
{
    public TextKey Label => new($"ui.part.{Id}");

    /// <summary>The meaning of its icon (iconmap.js).</summary>
    public string Icon => Id switch
    {
        "nu" => "hervat", "meldingen" => "bericht", "alles" => "todo", "vervoer" => "auto", "werk" => "koffer", "sport" => "voetbal",
        "album" => "fotos", "horeca" => "koffie", "winkels" => "winkel", "woningen" => "thuis", "club" => "voetbal", "tekoop" => "geld", "voordelen" => "kaartje",
        "bij_je" => "tas", "uitnodigen" => "mail", "sessie" => "wifi", "cheats" => "dobbelsteen", "kleding" => "kleding", "moeilijkheid" => "todo", _ => Id,
    };
}

public sealed record MenuTab(string Id, MenuPart[] Parts)
{
    public TextKey Label => new($"ui.tab.{Id}");

    public string Icon => Id switch
    {
        "nu" => "hervat", "spelen" => "spel", "bedrijven" => "bank", "systeem" => "instellingen", _ => Id,
    };
}

/// <summary>
/// The seven tabs of ADR 0096 (menutabs.js) and where the player is in them. The menu is local, per player.
/// Before a game starts only Samen and Systeem (settings, controls, about) are reachable.
/// </summary>
public sealed class MenuModel
{
    public static readonly MenuTab[] Tabs =
    [
        new("nu", [new("nu"), new("meldingen")]),
        new("kaart", [new("kaart")]),
        new("spelen", [new("alles"), new("verhaal"), new("vervoer"), new("werk"), new("sport"), new("album")]),
        new("bedrijven", [new("overzicht", "iets"), new("boerderij", "boerderij"), new("horeca", "snack"), new("winkels", "winkels"),
            new("woningen", "woningen"), new("club", "club"), new("tekoop"), new("voordelen")]),
        new("spullen", [new("bij_je"), new("kleding"), new("garage")]),
        new("samen", [new("samen"), new("spelers"), new("uitnodigen"), new("sessie")]),
        new("systeem", [new("opslaan"), new("instellingen"), new("moeilijkheid"), new("besturing"), new("cheats", "cheats"), new("over")]),
    ];

    private readonly HashSet<string> _owned = [];
    private readonly List<MenuTab> _tabs = [];
    private readonly List<MenuPart> _parts = [];
    private bool _prestart, _session, _guest;
    private int _tab, _part;

    public MenuModel() => Refresh();

    public bool IsOpen { get; private set; }
    public IReadOnlyList<MenuTab> VisibleTabs => _tabs;
    public IReadOnlyList<MenuPart> VisibleParts => _parts;
    public MenuTab Tab => _tabs[_tab];
    public MenuPart Part => _parts[_part];

    public bool Prestart
    {
        get => _prestart;
        set { _prestart = value; Refresh(); }
    }

    /// <summary>A real session with others runs: Spelers, Uitnodigen and Sessie replace Samen.</summary>
    public bool Session
    {
        get => _session;
        set { if (_session == value) return; _session = value; Refresh(); }
    }

    /// <summary>A guest in somebody else's game: nothing to save or load.</summary>
    public bool Guest
    {
        get => _guest;
        set { if (_guest == value) return; _guest = value; Refresh(); }
    }

    public void SetOwned(IEnumerable<string> owned)
    {
        _owned.Clear();
        _owned.UnionWith(owned);
        Refresh();
    }

    /// <summary>Opens on the first screen ("Nu"), or on the given tab and part when they are visible.</summary>
    public void Open(string? tab = null, string? part = null)
    {
        IsOpen = true;
        (_tab, _part) = (0, 0);
        Refresh();
        if (tab is not null) Select(tab, part);
    }

    public void Close() => IsOpen = false;

    public bool Select(string tab, string? part = null)
    {
        var t = _tabs.FindIndex(x => x.Id == tab);
        if (t < 0) return false;
        (_tab, _part) = (t, 0);
        Refresh();
        if (part is not null && _parts.FindIndex(x => x.Id == part) is var p and >= 0) _part = p;
        return true;
    }

    public void StepTab(int direction)
    {
        (_tab, _part) = (Wrap(_tab + direction, _tabs.Count), 0);
        Refresh();
    }

    public void StepPart(int direction) => _part = Wrap(_part + direction, _parts.Count);

    /// <summary>One step back: to the first part, then out of the menu.</summary>
    public void Back()
    {
        if (_part > 0) _part = 0;
        else IsOpen = false;
    }

    private static int Wrap(int i, int count) => (i % count + count) % count;

    public bool Shows(string tab, string part) => Tabs.First(t => t.Id == tab).Parts.FirstOrDefault(p => p.Id == part) is { } found && Shown(tab, found);

    private bool Shown(string tab, MenuPart part)
    {
        if (_prestart)
            return tab == "samen" && part.Id == "samen" || tab == "systeem" && part.Id is "instellingen" or "besturing" or "over";
        if (_guest && part.Id == "opslaan") return false;
        if (tab == "samen") return part.Id == "samen" != _session;
        if (part.Own is null) return true;
        return part.Own == "iets" ? _owned.Any(o => o != "cheats") : _owned.Contains(part.Own);
    }

    private void Refresh()
    {
        var tabId = _tab < _tabs.Count ? _tabs[_tab].Id : null;
        var partId = _part < _parts.Count ? _parts[_part].Id : null;
        _tabs.Clear();
        foreach (var tab in Tabs)
            if (tab.Parts.Any(p => Shown(tab.Id, p))) _tabs.Add(tab);
        _tab = Math.Max(0, _tabs.FindIndex(t => t.Id == tabId));
        _parts.Clear();
        _parts.AddRange(_tabs[_tab].Parts.Where(p => Shown(_tabs[_tab].Id, p)));
        _part = Math.Max(0, _parts.FindIndex(p => p.Id == partId));
    }
}
