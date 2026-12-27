// What a film takes out of its picture: the plants that cover its camera or stand between the camera and what it looks
// at (Cutscenes/FilmSight.cs has the same rule, with the tests). Render space; w = 1 when set.
global uniform vec4 gde_film_eye;
global uniform vec4 gde_film_a;
global uniform vec4 gde_film_b;
global uniform vec4 gde_film_c;

float gde_film_gap(vec3 plant, float reach, float top, vec4 subject) {
    if (subject.w < 0.5) {
        return 1000.0;
    }
    vec2 d = subject.xz - gde_film_eye.xz;
    float t = dot(plant.xz - gde_film_eye.xz, d) / max(dot(d, d), 0.01);
    if (t > 1.0 || mix(gde_film_eye.y, subject.y, max(t, 0.0)) > top) {
        return 1000.0;
    }
    return distance(plant.xz, gde_film_eye.xz + d * max(t, 0.0)) - reach;
}

// 1: the plant is drawn; 0: it is out of the picture
float gde_film_shown(vec3 plant, float reach, float top, float around) {
    if (gde_film_eye.w < 0.5) {
        return 1.0;
    }
    float gap = gde_film_eye.y > top ? 1000.0 : distance(plant.xz, gde_film_eye.xz) - reach - around;
    gap = min(gap, gde_film_gap(plant, reach, top, gde_film_a));
    gap = min(gap, min(gde_film_gap(plant, reach, top, gde_film_b), gde_film_gap(plant, reach, top, gde_film_c)));
    return smoothstep(-0.3, 0.3, gap);
}
