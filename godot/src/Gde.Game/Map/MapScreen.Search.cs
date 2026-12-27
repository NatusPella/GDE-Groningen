using Gde.Ui;
using Godot;

namespace Gde.Game.Map;

/// <summary>Finding a place by name: settlements, stations, neighbourhoods, landmarks, named places and pins.</summary>
public partial class MapScreen
{
    private LineEdit _search = null!;
    private VBoxContainer _results = null!;
    private PanelContainer _resultPanel = null!;
    private List<SearchEntry>? _index;
    private List<SearchEntry> _found = [];

    private Control BuildSearch()
    {
        _search = new LineEdit { PlaceholderText = T("map.search.hint"), CustomMinimumSize = new Vector2(280, 0), ClearButtonEnabled = true };
        _search.TextChanged += Search;
        _search.TextSubmitted += _ => GoTo(0);
        _resultPanel = new PanelContainer { Visible = false };
        _results = new VBoxContainer { CustomMinimumSize = new Vector2(320, 0) };
        _resultPanel.AddChild(_results);
        return _search;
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
    }

    private void Search(string query)
    {
        foreach (var child in _results.GetChildren())
        {
            _results.RemoveChild(child);
            child.QueueFree();
        }
        _found = MapSearch.Find(query, Index(), _state.At.X, _state.At.Y);
        for (var i = 0; i < _found.Count; i++)
        {
            var (entry, nth) = (_found[i], i);
            var button = new Button
            {
                Text = string.Format(T("map.search.row"), entry.Name, entry.Kind,
                    MapText.Distance(_texts, Math.Sqrt(Math.Pow(entry.X - _state.At.X, 2) + Math.Pow(entry.Y - _state.At.Y, 2)))),
                Alignment = HorizontalAlignment.Left,
            };
            button.Pressed += () => GoTo(nth);
            _results.AddChild(button);
        }
        if (_found.Count == 0 && query.Trim().Length > 0) _results.AddChild(new Label { Text = T("map.search.none") });
        _resultPanel.Visible = query.Trim().Length > 0;
        _resultPanel.ResetSize();
        _resultPanel.GlobalPosition = _search.GlobalPosition + new Vector2(0, _search.Size.Y + 4);
    }

    // jump there and offer the point, the same as a click on it
    private void GoTo(int nth)
    {
        if (nth >= _found.Count) return;
        var entry = _found[nth];
        CloseSearch();
        (_x, _y) = (entry.X, entry.Y);
        _scale = Math.Max(_scale, 0.6f);
        Pick(Size / 2);
        _barTitle.Text = entry.Name;
        if (_controller) _barChoose.GrabFocus();
    }

    private void CloseSearch()
    {
        if (_resultPanel is null) return;
        _search.Text = "";
        // the map in the menu is opened before it is in the tree
        if (_search.IsInsideTree()) _search.ReleaseFocus();
        _resultPanel.Visible = false;
    }
}
