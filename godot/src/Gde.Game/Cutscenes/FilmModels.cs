using Gde.Countryside;
using Gde.Game;
using Godot;

namespace Gde.Cutscenes;

/// <summary>
/// Which model of <see cref="ModelRegister"/> a prop of a film is. Null for everything else, which
/// <see cref="PropShapes"/> draws.
/// </summary>
internal static class FilmModels
{
    private static string? Vehicle(string kind) => kind switch
    {
        "auto" => "escapade", "politie" => "politie", "bakkie" => "laadbak", "bestelbus" => "klusbus", "kantoorwagen" => "bezorgbus",
        "limo" => "trekkerlimo", "snackwagen" => "fjordfrituur", "streekbus" => "streekbus", "tankwagen" => "tankwagen", "trekker" => "trekker",
        "scooter" => "snorscooter", "fiets" => "stadsfiets", _ => null,
    };

    public static Node3D? Build(string kind) => kind switch
    {
        "koe" => ModelRegister.Animal(AnimalKind.Cow),
        "schaap" => Wrap(ModelRegister.Node(ModelRegister.Sheep)),
        "kat" => Wrap(ModelRegister.Node(ModelRegister.Cat())),
        "duif" => Wrap(ModelRegister.Node(ModelRegister.Pigeon)),
        "botsauto" => Wrap(ModelRegister.Node(ModelRegister.BumperCar(new Color(0.75f, 0.19f, 0.42f)))),
        // a size down, the cameras were set for a low trailer
        "frituuraanhanger" => Wrap(Scaled(ModelRegister.Node(ModelRegister.FryTrailer), 0.8f)),
        "stoptrein" => Wrap(ModelRegister.Extra("trein-gtw-car-kop", new Color(0.95f, 0.78f, 0.1f))),
        "luchtballon" => Wrap(ModelRegister.Extra("luchtballon-0", new Color(0.8f, 0.15f, 0.1f))),
        _ => Vehicle(kind) is { } id ? Wrap(ModelRegister.Vehicle(id)) : null,
    };

    private static Node3D Scaled(Node3D node, float scale)
    {
        node.Scale = Vector3.One * scale;
        return node;
    }

    private static Node3D Wrap(Node3D child)
    {
        var node = new Node3D();
        node.AddChild(child);
        return node;
    }
}
