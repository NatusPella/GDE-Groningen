using Godot;

namespace Gde.Cutscenes;

/// <summary>A low-poly person of boxes, posed by the animation name of the staging. Faces +Z.</summary>
public partial class Figure : Node3D
{
    private const float Hip = 0.82f;
    private static readonly Color Skin = new(0.85f, 0.62f, 0.48f), Trousers = new(0.08f, 0.09f, 0.14f);

    private readonly Node3D _body = new() { Position = new Vector3(0, Hip, 0) };
    private readonly Node3D _head = new() { Position = new Vector3(0, 0.62f, 0) };
    private Node3D _leftArm = null!, _rightArm = null!, _leftLeg = null!, _rightLeg = null!;

    public Figure(Color shirt)
    {
        AddChild(_body);
        _body.AddChild(Shapes.Box(new Vector3(0.46f, 0.62f, 0.26f), new Vector3(0, 0.31f, 0), shirt));
        _body.AddChild(_head);
        _head.AddChild(Shapes.Box(new Vector3(0.27f, 0.29f, 0.27f), new Vector3(0, 0.17f, 0), Skin));
        _head.AddChild(Shapes.Box(new Vector3(0.3f, 0.09f, 0.3f), new Vector3(0, 0.33f, -0.01f), new Color(0.22f, 0.14f, 0.08f)));
        // the nose shows which way the head looks
        _head.AddChild(Shapes.Box(new Vector3(0.05f, 0.06f, 0.05f), new Vector3(0, 0.15f, 0.16f), Skin.Darkened(0.1f)));
        _leftArm = Limb(_body, new Vector3(0.3f, 0.57f, 0), 0.62f, 0.12f, shirt.Darkened(0.15f));
        _rightArm = Limb(_body, new Vector3(-0.3f, 0.57f, 0), 0.62f, 0.12f, shirt.Darkened(0.15f));
        _leftLeg = Limb(this, new Vector3(0.12f, Hip, 0), Hip, 0.18f, Trousers);
        _rightLeg = Limb(this, new Vector3(-0.12f, Hip, 0), Hip, 0.18f, Trousers);
    }

    private static Node3D Limb(Node3D parent, Vector3 joint, float length, float width, Color colour)
    {
        var limb = new Node3D { Position = joint };
        limb.AddChild(Shapes.Box(new Vector3(width, length, width), new Vector3(0, -length / 2, 0), colour));
        parent.AddChild(limb);
        return limb;
    }

    public void Pose(string anim, float gaze, float sit, float time)
    {
        float leftArm = 0, rightArm = 0, leftOut = 0.06f, rightOut = -0.06f, leg = 0, lean = 0, nod = 0, turn = 0, bob = 0;
        var wave = Mathf.Sin(time * 9);
        switch (anim)
        {
            case "walk" or "run":
                var pace = anim == "run" ? 11f : 7f;
                leg = Mathf.Sin(time * pace) * (anim == "run" ? 0.8f : 0.5f);
                (leftArm, rightArm) = (leg, -leg);
                bob = Mathf.Abs(Mathf.Cos(time * pace)) * 0.03f;
                break;
            case "talk": rightArm = -0.45f + Mathf.Sin(time * 4) * 0.3f; nod = Mathf.Sin(time * 6) * 0.04f; break;
            case "wave": rightOut = -2.5f + wave * 0.35f; break;
            case "point": rightArm = -1.5f; break;
            case "shrug": leftOut = 0.7f; rightOut = -0.7f; leftArm = rightArm = -0.4f; nod = -0.1f; break;
            case "nod": nod = Mathf.Sin(time * 6) * 0.2f; break;
            case "shake": turn = Mathf.Sin(time * 8) * 0.4f; break;
            case "laugh": nod = -0.2f; bob = Mathf.Abs(wave) * 0.03f; break;
            case "carry": leftArm = rightArm = -0.9f; break;
            case "lean": lean = 0.3f; break;
            case "hips": leftOut = 0.6f; rightOut = -0.6f; break;
            case "phone": rightArm = -2.3f; rightOut = 0.25f; break;
            case "cheer": leftOut = 2.7f + wave * 0.15f; rightOut = -2.7f - wave * 0.15f; break;
            case "clap": leftArm = rightArm = -1.2f; leftOut = -Mathf.Abs(wave) * 0.3f; rightOut = -leftOut; break;
            case "look": turn = Mathf.Sin(time * 1.2f) * 0.25f; break;
            case "sprong": bob = Mathf.Abs(Mathf.Sin(time * 4)) * 0.5f; leftOut = 2.4f; rightOut = -2.4f; leg = 0.3f; break;
            case "klim": leftArm = -2.6f + wave * 0.4f; rightArm = -2.6f - wave * 0.4f; leg = Mathf.Sin(time * 9) * 0.6f; lean = 0.15f; break;
            case "ride": lean = 0.35f; leftArm = rightArm = -1.1f; sit = 0.85f; break;
        }
        var seated = sit > 0;
        var hip = seated ? sit + 0.08f : Hip;
        _body.Position = new Vector3(0, hip + bob, 0);
        _body.Rotation = new Vector3(lean, 0, 0);
        _head.Rotation = new Vector3(nod, -gaze + turn, 0);
        _leftArm.Rotation = new Vector3(leftArm, 0, leftOut);
        _rightArm.Rotation = new Vector3(rightArm, 0, rightOut);
        _leftLeg.Position = new Vector3(0.12f, hip, 0);
        _rightLeg.Position = new Vector3(-0.12f, hip, 0);
        // sitting: the thighs point forward, shortened so the feet do not go through the floor
        _leftLeg.Scale = _rightLeg.Scale = new Vector3(1, seated ? 0.65f : 1, 1);
        _leftLeg.Rotation = new Vector3(seated ? -1.35f : leg, 0, 0);
        _rightLeg.Rotation = new Vector3(seated ? -1.35f : -leg, 0, 0);
    }
}
