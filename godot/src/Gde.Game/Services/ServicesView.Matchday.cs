using Gde.Core;
using Gde.Game.Characters;
using Gde.Services;
using Godot;

namespace Gde.Game.Services;

/// <summary>The square of the stadium on a home match day; every screen builds it from its own calendar.</summary>
public sealed partial class ServicesView
{
    private const long MatchIds = 4_000_000, HelpIds = 5_000_000;
    private static readonly Color ClubGreen = new("1f8a4c"), ClubWhite = new("f2f2ee");
    private static readonly CharacterAction[] Cheers =
        [CharacterAction.Talk, CharacterAction.Drink, CharacterAction.Clap, CharacterAction.HandsUp, CharacterAction.Eat, CharacterAction.Wave];

    private Node3D? _match;
    private bool _matchTold;
    private readonly HashSet<int> _helpedScenes = [];

    /// <summary>The scene this player can help out in from here.</summary>
    public (int Scene, string Kind) HelpNear(WorldPos at) =>
        StreetDeeds.Near(_services.Scenes, at, id => _helpedScenes.Contains(id) || _services.Scenes.Helped(id));

    private void Helped(StreetHelped helped)
    {
        _helpedScenes.Add(helped.Scene);
        var figures = _services.Scenes.Figures(helped.Scene);
        if (helped.Figure < figures.Length) Say(HelpIds + helped.Scene, figures[helped.Figure].Where, T(helped.Answer));
    }

    private void UpdateMatchday()
    {
        var plan = Matchday.Plan(_services.Surroundings.Day, _services.Surroundings.Hour);
        var square = Matchday.Square;
        if (plan is null || FromFocus(square) > EventDropRange)
        {
            _match?.QueueFree();
            (_match, _matchTold) = (null, false);
            return;
        }
        if (_match is null)
        {
            if (FromFocus(square) > EventBuildRange) return;
            AddChild(_match = BuildMatch(plan.Value));
        }
        _match.Position = Scene(square);
        if (!_matchTold && FromFocus(square) < 120)
        {
            _matchTold = true;
            Notice(T(new TextKey("services.matchday.near")));
        }
        for (var i = 0; i < plan.Value.Supporters; i++)
        {
            var (x, y, heading) = Matchday.Spot(i);
            _people.Set(MatchIds + i, new WorldPos(square.X + x, square.Y + y, square.Height), heading, 0, 8800 + i, action: Cheers[i % Cheers.Length]);
        }
    }

    private Node3D BuildMatch(MatchdayPlan plan)
    {
        var root = new Node3D();
        if (plan.Stall) root.AddChild(Prop("kraam", ClubGreen, new Vector3(-9, 0, -8), 0.3f));
        var pole = new BoxMesh { Size = new Vector3(0.06f, 2.6f, 0.06f) };
        for (var i = 0; i < plan.Flags; i++)
        {
            var (x, y, _) = Matchday.Spot(i * 4);
            var flag = new Node3D { Position = new Vector3((float)x + 0.5f, 0, (float)y + 0.3f) };
            flag.AddChild(new MeshInstance3D { Mesh = pole, Position = new Vector3(0, 1.3f, 0) });
            for (var stripe = 0; stripe < 2; stripe++)
                flag.AddChild(new MeshInstance3D
                {
                    Mesh = new BoxMesh
                    {
                        Size = new Vector3(0.9f, 0.3f, 0.03f),
                        Material = new StandardMaterial3D { AlbedoColor = stripe == 0 ? ClubGreen : ClubWhite },
                    },
                    Position = new Vector3(0.48f, 2.45f - stripe * 0.3f, 0),
                });
            root.AddChild(flag);
        }
        return root;
    }
}
