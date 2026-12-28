using Gde.Game.Ui;
using Gde.Ui;
using Godot;

namespace Gde.Game.Map;

/// <summary>
/// Behind the magnifier: the nearest of what you often need, and finding a place by name (settlements, stations,
/// neighbourhoods, landmarks, named places and pins).
/// </summary>
public partial class MapScreen
{
    private LineEdit _search = null!;
    private VBoxContainer _results = null!;
    private PanelContainer _near = null!;
    private GridContainer _grid = null!;
    private List<SearchEntry>? _index;
    private List<SearchEntry> _found = [];

    private static readonly (string Icon, string Key)[] Nearby =
    [
        ("fork-knife", "food"), ("first-aid-kit", "doctor"), ("storefront", "shop"), ("t-shirt", "clothes"),
        ("wrench", "garage"), ("bus", "bus"), ("train", "train"), ("house-simple", "home"),
    ];

    private void BuildNear()
    {
        var column = UiTheme.Column(15);
        column.AddChild(UiKit.Caption("map-pin", T("map.near")));
        _search = new LineEdit { PlaceholderText = T("map.search.hint"), ClearButtonEnabled = true };
        _search.TextChanged += Search;
        _search.TextSubmitted += _ => GoTo(0);
        column.AddChild(_search);
        _grid = new GridContainer { Columns = 4 };
        _grid.AddThemeConstantOverride("h_separation", 12);
        _grid.AddThemeConstantOverride("v_separation", 12);
        foreach (var (icon, key) in Nearby)
        {
            var tile = Mode(icon, T($"map.near.{key}"), false);
            tile.CustomMinimumSize = new Vector2(126, 117);
            tile.Pressed += () => ToNearest(key);
            _grid.AddChild(tile);
        }
        column.AddChild(_grid);
        _results = UiTheme.Column(6);
        _results.CustomMinimumSize = new Vector2(540, 0);
        _results.Visible = false;
        column.AddChild(_results);
        _near = Plate(column, 21);
        _near.Visible = false;
    }

    private void OpenNear()
    {
        if (_near.Visible)
        {
            CloseSearch();
            return;
        }
        CloseFlyout();
        HideBar();
        _near.Visible = true;
        Arrange();
        ((Button)_grid.GetChild(0)).GrabFocus();
    }

    // the nearest one there is, whatever the switches say
    private void ToNearest(string key)
    {
        var best = double.MaxValue;
        (double X, double Y)? found = null;
        void Try(double x, double y)
        {
            var d = (x - _state.At.X) * (x - _state.At.X) + (y - _state.At.Y) * (y - _state.At.Y);
            if (d < best) (best, found) = (d, (x, y));
        }
        if (key == "home" && _state.Home is { } home) Try(home.X, home.Y);
        if (key == "train" && _state.Map is { } map)
            foreach (var d in map.Province.Destinations.Values)
                if (d.Station) Try(d.X, d.Y);
        if (key == "bus")
            foreach (var pin in _state.Pins)
                if (pin.Layer == "halte") Try(pin.X, pin.Y);
        if (key == "garage" && _state.Map is { } world)
            foreach (var p in world.Places)
                if (p.Kind == PlaceKind.Garage) Try(p.X, p.Y);
        if (_state.Sites is { } sites && key is "food" or "doctor" or "shop" or "clothes" or "garage")
            for (var i = 0; i < sites.Count; i++)
            {
                var site = sites[i];
                var layer = MapLegend.LayerOf(site);
                if (key switch { "food" => layer == "horeca", "doctor" => layer == "zorg", "shop" => layer == "shops", "garage" => layer == "garage", _ => site.Sub == "kleding" })
                    Try(site.X, site.Y);
            }
        CloseSearch();
        if (found is not var (fx, fy))
        {
            ShowCard(T("map.search.none"), 0, []);
            return;
        }
        (_x, _y, _province) = (fx, fy, false);
        _scale = Math.Max(_scale, Stops[1]);
        Pick(Size / 2);
        if (_controller) return;
        (_cardBody.GetChildren().OfType<Button>().FirstOrDefault())?.GrabFocus();
    }

    private IEnumerable<SearchEntry> Index()
    {
        if (_index is null && _state.Map is { } map)
        {
            _index = [];
            foreach (var s in map.Province.Settlements) _index.Add(new SearchEntry(s.Name, T("map.kind.place"), s.X, s.Y));
            foreach (var d in map.Province.Destinations.Values)
                if (d.Station) _index.Add(new SearchEntry(d.Name, T("map.kind.station"), d.X, d.Y));
            foreach (var p in map.Places)
                if (p.Kind != PlaceKind.Garage && p.Name.Length > 0)
                    _index.Add(new SearchEntry(p.Name, T(p.Kind == PlaceKind.Landmark ? "map.layer.landmark" : "map.kind.area"), p.X, p.Y));
            if (_state.Sites is { } sites)
                for (var i = 0; i < sites.Count; i++)
                    if (sites[i] is { Name: { } name } site && MapLegend.LayerOf(site) is { } layer && layer != "landmark")
                        _index.Add(new SearchEntry(_texts[name], T($"map.layer.{layer}"), site.X, site.Y));
        }
        // what belongs to the moment is not kept: cars move, things are sold
        foreach (var entry in _index ?? []) yield return entry;
        foreach (var pin in _state.Pins)
            if (pin.Label is { } label) yield return new SearchEntry(label, T($"map.layer.{pin.Layer}"), pin.X, pin.Y);
        foreach (var (where, label) in _state.Markers) yield return new SearchEntry(label, T("map.layer.bijbaan"), where.X, where.Y);
        foreach (var (where, label) in _state.Missions.Concat(_state.Calls)) yield return new SearchEntry(label, T("map.kind.mission"), where.X, where.Y);
    }

    private void Search(string query)
    {
        foreach (var child in _results.GetChildren())
        {
            _results.RemoveChild(child);
            child.QueueFree();
        }
        _found = MapSearch.Find(query, Index(), _state.At.X, _state.At.Y).Take(6).ToList();
        for (var i = 0; i < _found.Count; i++)
        {
            var (entry, nth) = (_found[i], i);
            var button = new Button
            {
                Text = string.Format(T("map.search.row"), entry.Name, entry.Kind,
                    MapText.Distance(_texts, Math.Sqrt(Math.Pow(entry.X - _state.At.X, 2) + Math.Pow(entry.Y - _state.At.Y, 2)))),
                Alignment = HorizontalAlignment.Left,
                ClipText = true,
            };
            button.Pressed += () => GoTo(nth);
            _results.AddChild(button);
        }
        var typed = query.Trim().Length > 0;
        if (_found.Count == 0 && typed) _results.AddChild(new Label { Text = T("map.search.none") });
        (_results.Visible, _grid.Visible) = (typed, !typed);
        Arrange();
    }

    // jump there and offer the point, the same as a click on it
    private void GoTo(int nth)
    {
        if (nth >= _found.Count) return;
        var entry = _found[nth];
        CloseSearch();
        (_x, _y) = (entry.X, entry.Y);
        _scale = Math.Max(_scale, Stops[1]);
        Pick(Size / 2);
    }

    private void CloseSearch()
    {
        if (_near is null) return;
        var held = IsInsideTree() && GetViewport().GuiGetFocusOwner() is { } owner && _near.IsAncestorOf(owner);
        _search.Text = "";
        _results.Visible = false;
        _grid.Visible = true;
        // the map in the menu is opened before it is in the tree
        if (_search.IsInsideTree()) _search.ReleaseFocus();
        _near.Visible = false;
        if (held) GrabFocus();
    }
}
