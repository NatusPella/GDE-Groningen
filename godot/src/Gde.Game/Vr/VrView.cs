using Gde.Game.Ui;
using Godot;

namespace Gde.Game.Vr;

/// <summary>
/// The Godot side of the VR proof: the tracking origin with head and hands, the comfort vignette, the teleport arc and
/// the panel on the left wrist. Without an OpenXR interface (--vr=proef) it shows the same scene on the flat screen.
/// </summary>
public sealed partial class VrView : Node3D
{
    private const int ArcDots = 40, Joints = (int)XRHandTracker.HandJoint.Max;
    private static readonly string[] HandNames = ["/user/hand_tracker/left", "/user/hand_tracker/right"];
    private static readonly StringName Grip = "grip", AimPose = "aim", LeftHand = "left_hand", RightHand = "right_hand";

    private readonly (float X, float Y, float Z)[] _arc = new (float, float, float)[ArcDots];
    private readonly MultiMeshInstance3D[] _hands = new MultiMeshInstance3D[2];
    private ShaderMaterial _vignette = null!;
    private MeshInstance3D _marker = null!;
    private MultiMeshInstance3D _dots = null!;
    private Label3D _wrist = null!;

    public XROrigin3D Origin { get; private set; } = null!;
    public XRCamera3D Head { get; private set; } = null!;
    public XRController3D Left { get; private set; } = null!;
    public XRController3D Right { get; private set; } = null!;
    public XRController3D RightAim { get; private set; } = null!;

    public void Build(float far)
    {
        AddChild(Origin = new XROrigin3D { Current = true });
        Origin.AddChild(Head = new XRCamera3D { Near = 0.05f, Far = far });
        Origin.AddChild(Left = Controller(LeftHand, Grip));
        Origin.AddChild(Right = Controller(RightHand, Grip));
        Origin.AddChild(RightAim = Controller(RightHand, AimPose));

        var skin = new StandardMaterial3D { AlbedoColor = new Color("2b3a55"), ShadingMode = BaseMaterial3D.ShadingModeEnum.Unshaded };
        var box = new BoxMesh { Size = new Vector3(0.05f, 0.05f, 0.11f), Material = skin };
        Left.AddChild(new MeshInstance3D { Mesh = box });
        Right.AddChild(new MeshInstance3D { Mesh = box });

        var joint = new SphereMesh { Radius = 0.008f, Height = 0.016f, RadialSegments = 6, Rings = 3, Material = skin };
        for (var i = 0; i < 2; i++)
        {
            Origin.AddChild(_hands[i] = Instances(joint, Joints));
            _hands[i].Visible = false;
        }

        _wrist = new WorldSign
        {
            PixelSize = 0.0006f, FontSize = 40, OutlineSize = 10, Billboard = BaseMaterial3D.BillboardModeEnum.Enabled,
            Position = new Vector3(0, 0.08f, 0.02f),
        };
        Left.AddChild(_wrist);

        var flat = new StandardMaterial3D { AlbedoColor = new Color("ffd23f"), ShadingMode = BaseMaterial3D.ShadingModeEnum.Unshaded };
        var dot = new SphereMesh { Radius = 0.02f, Height = 0.04f, RadialSegments = 6, Rings = 3, Material = flat };
        AddChild(_dots = Instances(dot, ArcDots));
        _dots.TopLevel = true;
        _marker = new MeshInstance3D
        {
            Mesh = new CylinderMesh { TopRadius = 0.35f, BottomRadius = 0.35f, Height = 0.03f, RadialSegments = 16, Rings = 1, Material = flat },
            TopLevel = true,
        };
        AddChild(_marker);
        HideArc();

        // the edge of both eyes, drawn over everything in clip space
        _vignette = new ShaderMaterial { Shader = new Shader { Code = VignetteShader }, RenderPriority = 127 };
        Head.AddChild(new MeshInstance3D
        {
            Mesh = new QuadMesh { Size = new Vector2(2, 2), Material = _vignette },
            Position = new Vector3(0, 0, -1),
            ExtraCullMargin = 16384,
        });
        Vignette(0);
    }

    private const string VignetteShader = """
        shader_type spatial;
        render_mode unshaded, cull_disabled, depth_test_disabled, depth_draw_never, blend_mix, fog_disabled;
        uniform float strength = 0.0;
        void vertex() { POSITION = vec4(VERTEX.xy, 1.0, 1.0); }
        void fragment() {
            float r = length(SCREEN_UV - 0.5) * 2.0;
            ALBEDO = vec3(0.0);
            ALPHA = smoothstep(1.0 - 0.55 * strength, 1.25 - 0.4 * strength, r) * strength;
        }
        """;

    private static XRController3D Controller(StringName tracker, StringName pose) => new() { Tracker = tracker, Pose = pose };

    private static MultiMeshInstance3D Instances(Mesh mesh, int count) => new()
    {
        Multimesh = new MultiMesh { TransformFormat = MultiMesh.TransformFormatEnum.Transform3D, Mesh = mesh, InstanceCount = count },
    };

    public void Vignette(double strength) => _vignette.SetShaderParameter("strength", (float)strength);

    public void Wrist(string text)
    {
        if (_wrist.Text != text) _wrist.Text = text;
    }

    /// <summary>Scratch space for the arc of <see cref="VrRig.Arc"/>.</summary>
    public Span<(float X, float Y, float Z)> ArcPoints => _arc;

    /// <summary>Shows the arc in scene coordinates, with the landing ring when it may be jumped to.</summary>
    public void ShowArc(int used, Vector3 landing, bool allowed)
    {
        var dots = _dots.Multimesh;
        for (var i = 0; i < used; i++) dots.SetInstanceTransform(i, new Transform3D(Basis.Identity, new Vector3(_arc[i].X, _arc[i].Y, _arc[i].Z)));
        dots.VisibleInstanceCount = used;
        _dots.Visible = true;
        _marker.Visible = allowed;
        _marker.Position = landing + Vector3.Up * 0.03f;
    }

    public void HideArc() => _dots.Visible = _marker.Visible = false;

    /// <summary>The joints of bare hands, when the headset tracks them; a controller hides them.</summary>
    public void UpdateHands()
    {
        for (var h = 0; h < 2; h++)
        {
            var tracker = XRServer.GetTracker(HandNames[h]) as XRHandTracker;
            var bare = tracker is { HasTrackingData: true } && tracker.HandTrackingSource != XRHandTracker.HandTrackingSourceEnum.Controller;
            _hands[h].Visible = bare;
            if (!bare) continue;
            var joints = _hands[h].Multimesh;
            for (var j = 0; j < Joints; j++) joints.SetInstanceTransform(j, tracker!.GetHandJointTransform((XRHandTracker.HandJoint)j));
        }
    }
}
