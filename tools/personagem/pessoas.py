"""Quem anda pela cidade: corpo, rosto, idade e roupa de cada um. Nenhuma pessoa real serviu de modelo."""
A, C, E = 'african', 'caucasian', 'asian'
def P(id, sexo, origem, idade, pele, roupa, sapato, cabelo, **k): return dict(id=id, sexo=sexo, origem=origem, idade=idade, pele=pele, roupa=roupa, sapato=sapato, cabelo=cabelo, **k)
PESSOAS = [
    P('h1', 'male', {A: .9, C: .1}, .35, 'middleage_african_male', ['m05'], 'bota', 'short04', peso=.6, altura=.05, extras='touca', rosto={'head/head-round': .5, 'nose/nose-width1-incr': .4, '2:cheek/*-cheek-volume-incr': .5}),
    P('h2', 'male', {C: 1}, .95, 'old_caucasian_male', ['terno'], 'social', 'short02', peso=.62, altura=-.02, extras='mochila', rosto={'head/head-rectangular': .6, 'nose/nose-hump-incr': .6, 'nose/nose-scale-vert-incr': .4}, olho='blue'),
    P('h3', 'male', {E: 1}, .1, 'young_asian_male', ['m02'], 'tenis', 'short02', peso=.35, extras='mochila bone', rosto={'head/head-oval': .6, 'chin/chin-width-decr': .4}),
    P('h4', 'male', {C: .8, A: .2}, .3, 'middleage_caucasian_male', ['m04'], 'tenis', 'short01', peso=.98, musculo=.35, altura=.03, extras='bone', rosto={'head/head-round': 1, '2:cheek/*-cheek-volume-incr': .9, 'chin/chin-jaw-drop-incr': .4}),
    P('h5', 'male', {A: 1}, .05, 'young_african_male', ['sueter', 'la'], 'tenis', 'afro01', peso=.4, musculo=.6, altura=.16, extras='mochila', rosto={'head/head-diamond': .5, 'mouth/mouth-lowerlip-volume-incr': .4}),
    P('h6', 'male', {C: .6, E: .4}, .45, 'middleage_caucasian_male', ['macacao'], 'bota', 'short04', peso=.68, musculo=.75, extras='bone', rosto={'head/head-square': .9, 'chin/chin-width-incr': .6, 'nose/nose-width2-incr': .5}),
    P('h7', 'male', {E: 1}, .9, 'old_asian_male', ['m03'], 'social', 'short04', peso=.4, musculo=.3, altura=-.12, extras='touca', rosto={'head/head-triangular': .5, '2:eyes/*-eye-bag-incr': .7}),
    P('h8', 'male', {C: 1}, .12, 'young_caucasian_male', ['m05'], 'bota', 'short02', peso=.45, musculo=.55, altura=.1, extras='bone', rosto={'head/head-invertedtriangular': .5, 'nose/nose-point-up': .4}, olho='green'),
    P('h9', 'male', {A: .5, C: .5}, .55, 'middleage_african_male', ['terno'], 'social', None, peso=.55, musculo=.6, altura=.08, extras='bolsa', rosto={'head/head-square': .6, 'forehead/forehead-scale-vert-incr': .5}, sobrancelha='eyebrow004'),
    P('m1', 'female', {A: 1}, .1, 'young_african_female', ['f01'], 'tenis', 'braid01', peso=.45, extras='bolsa mochila', rosto={'head/head-oval': .5, 'mouth/mouth-upperlip-volume-incr': .3}, sobrancelha='eyebrow006'),
    P('m2', 'female', {C: 1}, .5, 'middleage_caucasian_female', ['m05'], 'botaf', 'ponytail01', peso=.5, altura=.04, extras='bolsa touca', rosto={'head/head-rectangular': .4, '2:cheek/*-cheek-bones-incr': .5}, olho='blue', sobrancelha='eyebrow008'),
    P('m3', 'female', {E: 1}, .08, 'young_asian_female', ['saia'], 'sapatilha', 'long01', peso=.38, altura=.12, extras='bolsa', rosto={'head/head-round': .3, 'chin/chin-width-decr': .4}, sobrancelha='eyebrow006'),
    P('m4', 'female', {C: 1}, 1.0, 'old_caucasian_female', ['sueter', 'la'], 'social', 'short04', peso=.85, musculo=.35, altura=-.12, extras='bolsa', rosto={'head/head-round': .8, '2:cheek/*-cheek-volume-incr': .6}, sobrancelha='eyebrow009'),
    P('m5', 'female', {C: .6, E: .2, A: .2}, .05, 'young_caucasian_female', ['esporte'], 'tenis', 'ponytail01', peso=.35, musculo=.75, altura=.05, rosto={'head/head-diamond': .4}, sobrancelha='eyebrow006'),
    P('m6', 'female', {A: .9, C: .1}, .6, 'middleage_african_female', ['sueter', 'la'], 'botaf', 'afro01', peso=.72, altura=.0, extras='bolsa', rosto={'head/head-oval': .6, 'nose/nose-width1-incr': .3}, sobrancelha='eyebrow008'),
    P('m7', 'female', {E: .9, C: .1}, .6, 'middleage_asian_female', ['m02'], 'tenis', 'hair01/hair/toigo_blunt_bob_with_bangs', peso=.55, altura=.1, extras='touca mochila', rosto={'head/head-square': .3}, sobrancelha='eyebrow009'),
    P('m8', 'female', {C: .85, A: .15}, .15, 'young_caucasian_female', ['f01'], 'botaf', 'hair01/hair/toigo_blunt_bob_with_bangs', peso=.92, musculo=.4, extras='bolsa', rosto={'head/head-round': .7, '2:cheek/*-cheek-volume-incr': .7}, olho='green', sobrancelha='eyebrow006'),
    P('m9', 'female', {A: .6, C: .4}, .95, 'old_african_female', ['saia'], 'sapatilha', 'short02', peso=.6, altura=-.06, extras='bolsa', rosto={'head/head-triangular': .3, '2:eyes/*-eye-bag-incr': .5}, sobrancelha='eyebrow009'),
    P('p1', 'male', {C: .7, A: .3}, .3, 'middleage_caucasian_male', ['m01'], 'social', 'short04', peso=.58, musculo=.75, altura=.08, tipo='policia', policial=True, rosto={'head/head-square': .7, 'chin/chin-prominent-incr': .4}),
    P('p2', 'female', {A: .8, C: .2}, .25, 'young_african_female', ['m01'], 'social', 'short04', peso=.5, musculo=.7, altura=.06, tipo='policia', policial=True, rosto={'head/head-oval': .5}, sobrancelha='eyebrow008'),
]
