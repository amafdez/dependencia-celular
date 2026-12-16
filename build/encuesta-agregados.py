#!/usr/bin/env python3
"""Calcula los agregados de la encuesta "Tu celular y tú" y los deja en data/encuesta.json.

Uso: python3 build/encuesta-agregados.py ruta/a/cuestionario_limpio.csv

El CSV con las respuestas individuales NO está en el repositorio (es público). El sitio solo
usa los agregados que genera este script y unas pocas citas textuales sin identificación.
"""
import json
import sys
from pathlib import Path

import pandas as pd

csv = Path(sys.argv[1])
d = pd.read_csv(csv)
N = len(d)  # 99 respuestas válidas
pct = lambda n, t=N: round(100 * n / t)


def conteo(col, orden=None):
    s = d[col].value_counts()
    return {k: int(s[k]) for k in (orden or s.index)}


out = {'n': N}

# --- Perfil
edad = d.edad
out['perfil'] = {
    'genero': {'Mujer': int((d.genero == 'Mujer').sum()), 'Hombre': int((d.genero == 'Hombre').sum()),
               'Otro o prefiere no decir': int(d.genero.isin(['Otro', 'Prefiero no decir']).sum())},
    'edad': {'20 a 24': int(edad.between(20, 24).sum()), '25 o más': int((edad >= 25).sum())},
    'area': conteo('area'),
    'celular': conteo('celular'),
    'ocupacion': conteo('ocupacion'),
    'usuaria': int(d.usuaria_condicion.sum()),
}

# --- Uso por situación: % que lo usa mucho o bastante (3 o 4 en la escala 0 a 4)
sit = {
    'uso_cama_0a4': 'En la cama', 'uso_espera_transporte_0a4': 'Esperando o en traslado',
    'uso_est_sola_0a4': 'Estudiando por su cuenta', 'uso_clases_0a4': 'En clases',
    'uso_est_con_otros_0a4': 'Estudiando con otras personas', 'uso_amigos_familia_0a4': 'Con amigos o familia',
    'uso_taller_0a4': 'En el taller o laboratorio',
}
out['uso_situacion'] = [{'et': et, 'pct': pct((d[c].dropna() >= 3).sum(), d[c].notna().sum()), 'n': int(d[c].notna().sum())} for c, et in sit.items()]

# --- Dónde está el celular al estudiar sola, y cuántas lo usan mucho o bastante
ubic = {'Sobre la mesa, a la vista': 'Sobre la mesa, a la vista', 'Sobre la mesa, boca abajo': 'Sobre la mesa, boca abajo', 'En mi mano': 'En la mano'}
out['ubicacion'] = []
for k, et in ubic.items():
    s = d[d.donde_celular == k]
    out['ubicacion'].append({'et': et, 'n': len(s), 'alto': int((s.uso_est_sola_0a4 >= 3).sum()), 'pct': pct((s.uso_est_sola_0a4 >= 3).sum(), len(s))})

# --- Último desbloqueo por lugar
lug = {'Estudiando o trabajando por mi cuenta': 'Estudiando o trabajando por su cuenta', 'En casa, sin hacer nada en particular': 'En casa, sin hacer nada',
       'Esperando algo o en el transporte': 'Esperando o en traslado', 'En la cama, antes de dormir o al despertar': 'En la cama'}
out['ultimo_lugar'] = []
for k, et in lug.items():
    s = d[d.ud_lugar == k]
    out['ultimo_lugar'].append({
        'et': et, 'n': len(s), 'arrepiente': int((s.ud_arrepentimiento_0a2 >= 1).sum()), 'peor': int((s.ud_despues_1a5 <= 2).sum()),
        'otra_cosa': int(s.ud_cumplio.str.contains('terminé').sum()),
        'largo': int(s.ud_duracion.isin(['Entre 15 y 30 minutos', 'Más de 30 minutos']).sum()), 'negativa': int((s.ud_emocion_negativa == 1).sum())})

# --- Emoción al entrar frente a cómo salió (ud_despues_1a5: 1 y 2 peor, 3 igual, 4 mejor)
out['emocion'] = {}
for nombre, v in (('negativa', 1), ('ninguna', 0)):
    s = d[d.ud_emocion_negativa == v]
    out['emocion'][nombre] = {'n': len(s), 'peor': int((s.ud_despues_1a5 <= 2).sum()), 'igual': int((s.ud_despues_1a5 == 3).sum()),
                              'mejor': int((s.ud_despues_1a5 == 4).sum()), 'arrepiente': int((s.ud_arrepentimiento_0a2 >= 1).sum())}
emo = {'emo_frustracion': 'Frustración', 'emo_estres_ansiedad': 'Estrés o ansiedad', 'emo_cansancio': 'Cansancio'}
out['emocion_detalle'] = [{'et': et, 'n': int((d[c] == 1).sum()), 'peor': int(((d[c] == 1) & (d.ud_despues_1a5 <= 2)).sum())} for c, et in emo.items()]

# --- Motivo del último desbloqueo frente al arrepentimiento
mot = {'Para escapar de algo que me incomodaba': 'Escapar de algo que incomodaba', 'No sé, lo hice casi sin darme cuenta': 'Casi sin darse cuenta',
       'Para distraerme o matar el tiempo': 'Distraerse o matar el tiempo', 'Para ver si había algo nuevo': 'Ver si había algo nuevo',
       'Para hacer algo concreto (responder, buscar, pagar, ver la hora)': 'Hacer algo concreto', 'Me llegó una notificación': 'Le llegó una notificación'}
out['motivo'] = []
for k, et in mot.items():
    s = d[d.ud_motivo == k]
    out['motivo'].append({'et': et, 'n': len(s), 'arrepiente': int((s.ud_arrepentimiento_0a2 >= 1).sum()), 'peor': int((s.ud_despues_1a5 <= 2).sum())})

# --- Duración frente al arrepentimiento
dur = {'Menos de 1 minuto': 'Menos de 1 min', 'Entre 1 y 5 minutos': '1 a 5 min', 'Entre 5 y 15 minutos': '5 a 15 min', 'Entre 15 y 30 minutos': '15 a 30 min', 'Más de 30 minutos': 'Más de 30 min'}
out['duracion'] = []
for k, et in dur.items():
    s = d[d.ud_duracion == k]
    out['duracion'].append({'et': et, 'n': len(s), 'arrepiente': int((s.ud_arrepentimiento_0a2 >= 1).sum())})

# --- Frases (de acuerdo = 4 o 5)
fr = {'f_sin_notificacion_1a5': 'Tomo el celular sin que me llegue una notificación', 'f_abro_y_termino_otra_1a5': 'Lo abro para algo concreto y termino haciendo otra cosa',
      'f_apps_disenadas_1a5': 'Las apps están diseñadas para que siga usándolas', 'f_quiero_usar_menos_1a5': 'Quiero usar menos el celular',
      'f_malestar_impulso_1a5': 'Lo tomo cuando me siento mal', 'f_cuesta_dejarlo_1a5': 'Me cuesta dejarlo', 'f_sin_darme_cuenta_1a5': 'Lo reviso sin darme cuenta',
      'f_peor_despues_1a5': 'Me siento peor después de un rato sin propósito', 'f_mejor_en_momento_1a5': 'En el momento me hace sentir mejor',
      'f_siento_control_1a5': 'Siento control sobre mi uso'}
out['frases'] = [{'et': et, 'n': int((d[c] >= 4).sum()), 'pct': pct((d[c] >= 4).sum())} for c, et in fr.items()]
ap = d[d.f_apps_disenadas_1a5 >= 4]
out['apps_control'] = {'disenadas': len(ap), 'con_control': int((ap.f_siento_control_1a5 >= 4).sum())}
out['impulso'] = {'impulso': int((d.dif_decision_impulso_1a7 >= 5).sum()), 'decision': int((d.dif_decision_impulso_1a7 <= 3).sum())}
out['poder_mediana'] = float(d.poder_0a10.median())

# --- Uso problemático
up = d.dropna(subset=['uso_problematico'])
out['uso_problematico'] = {'n': len(up), 'Sí': int((up.uso_problematico == 'Sí').sum()), 'A veces': int((up.uso_problematico == 'A veces').sum()), 'No': int((up.uso_problematico == 'No').sum())}
out['uso_problematico_cruce'] = []
for k in ('Sí', 'A veces', 'No'):
    s = up[up.uso_problematico == k]
    out['uso_problematico_cruce'].append({'et': k, 'n': len(s), 'poder': float(s.poder_0a10.median()), 'quiere_menos': int((s.f_quiero_usar_menos_1a5 >= 4).sum()),
                                           'control': int((s.f_siento_control_1a5 >= 4).sum()), 'desbloqueos': float(s.real_desbloqueos.median())})

# --- Percepción frente a registro de desbloqueos
r = d.dropna(subset=['real_desbloqueos', 'cree_desbloqueos'])
r = r[(r.real_desbloqueos > 0) & (r.cree_desbloqueos > 0)]
out['percepcion'] = {
    'n': len(r), 'subestiman': int((r.real_desbloqueos > r.cree_desbloqueos).sum()),
    'mediana_real': float(r.real_desbloqueos.median()), 'mediana_creida': float(r.cree_desbloqueos.median()),
    'uno_y_medio': int((r.real_desbloqueos >= 1.5 * r.cree_desbloqueos).sum()), 'doble': int((r.real_desbloqueos >= 2 * r.cree_desbloqueos).sum()),
    'horas_real': float(d.real_horas.median()), 'horas_creida': float(d.cree_horas.median()),
    'pares': sorted([[int(a), int(b)] for a, b in zip(r.cree_desbloqueos, r.real_desbloqueos)], key=lambda p: p[1]),
}

# --- Estrategias para usar menos el celular
out['intento'] = conteo('intento_reducir', ['Sí, pero no me duró', 'No, pero me gustaría', 'Sí, y me funcionó', 'No, y no me interesa'])
claves = {'Silenciar o desactivar notificaciones': 'Silenciar notificaciones', 'Límites de tiempo del propio teléfono': 'Límites de tiempo del teléfono',
          'Apps de bloqueo': 'Apps de bloqueo', 'Dejar el celular lejos': 'Dejarlo en otra pieza', 'Borrar apps': 'Borrar apps'}
qp = d.que_probo.dropna()
out['estrategias'] = {'n': len(qp), 'items': [{'et': et, 'n': int(qp.str.contains(k).sum())} for k, et in claves.items()]}

# --- Género y condición de la usuaria
def acuerdo(s):
    return {c: pct((s[c] >= 4).sum(), len(s)) for c in fr}
m, h = d[d.genero == 'Mujer'], d[d.genero == 'Hombre']
out['genero_frases'] = [{'et': et, 'mujeres': pct((m[c] >= 4).sum(), len(m)), 'hombres': pct((h[c] >= 4).sum(), len(h))} for c, et in fr.items()]
out['genero_n'] = {'mujeres': len(m), 'hombres': len(h)}
u, o = d[d.usuaria_condicion == 1], d[d.usuaria_condicion == 0]
ind = [('Usa mucho o bastante el celular estudiando sola', lambda s: (s.uso_est_sola_0a4 >= 3)), ('Abre para algo concreto y termina en otra cosa', lambda s: s.f_abro_y_termino_otra_1a5 >= 4),
       ('Lo revisa sin darse cuenta', lambda s: s.f_sin_darme_cuenta_1a5 >= 4), ('Se siente peor después de un rato sin propósito', lambda s: s.f_peor_despues_1a5 >= 4),
       ('Siente control sobre su uso', lambda s: s.f_siento_control_1a5 >= 4)]
out['usuaria_vs_resto'] = {'n_usuaria': len(u), 'n_resto': len(o), 'items': [{'et': et, 'usuaria': pct(f(u).sum(), len(u)), 'resto': pct(f(o).sum(), len(o))} for et, f in ind]}
out['etapa2'] = {'quieren': int((d.quiere_etapa2 == 'Sí').sum()), 'quieren_y_cumplen': int(((d.quiere_etapa2 == 'Sí') & (d.usuaria_condicion == 1)).sum())}

# --- Perfiles: qué grupo muestra el problema con más fuerza
import numpy as np
ind_p = [('Usa mucho el celular estudiando sola', lambda s: s.uso_est_sola_0a4 >= 3), ('Se siente peor después de un rato sin propósito', lambda s: s.f_peor_despues_1a5 >= 4),
         ('Siente control sobre su uso', lambda s: s.f_siento_control_1a5 >= 4), ('Dice que su uso es problemático', None)]
def ind_val(s, f):
    if f is None:
        r = s.uso_problematico.dropna()
        return pct((r == 'Sí').sum(), len(r))
    return pct(f(s).sum(), len(s))
segs = [
    ('Género', d.genero == 'Mujer', d.genero == 'Hombre', 'Mujeres', 'Hombres'),
    ('Edad', d.edad.between(20, 23), d.edad >= 24, '20 a 23 años', '24 años o más'),
    ('Ocupación', d.ocupacion.str.startswith('Estudia'), ~d.ocupacion.str.startswith('Estudia'), 'Estudia', 'No estudia'),
    ('Cómo estudia', d.estudia_por_su_cuenta.isin(['Más por mi cuenta', 'Casi siempre por mi cuenta']), ~d.estudia_por_su_cuenta.isin(['Más por mi cuenta', 'Casi siempre por mi cuenta']), 'Mayormente sola', 'Mitad o con otras personas'),
    ('Dónde deja el celular', d.donde_celular.isin(['Sobre la mesa, a la vista', 'En mi mano']), ~d.donde_celular.isin(['Sobre la mesa, a la vista', 'En mi mano']), 'A la vista o en la mano', 'Boca abajo o guardado'),
    ('Área', d.area.str.startswith('Arte'), ~d.area.str.startswith('Arte'), 'Arte, diseño o arquitectura', 'Otras'),
]
out['perfiles'] = {'indicadores': [et for et, _ in ind_p], 'segmentos': [
    {'seg': sg, 'a': na, 'b': nb, 'na': int(a.sum()), 'nb': int(b.sum()), 'va': [ind_val(d[a], f) for _, f in ind_p], 'vb': [ind_val(d[b], f) for _, f in ind_p]}
    for sg, a, b, na, nb in segs]}
pf = d.usuaria_condicion == 1
out['perfiles']['perfil'] = {'na': int(pf.sum()), 'nb': int((~pf).sum()), 'va': [ind_val(d[pf], f) for _, f in ind_p], 'vb': [ind_val(d[~pf], f) for _, f in ind_p]}
cerca = lambda r: r.ocupacion.startswith('Estudia') and 20 <= r.edad <= 24 and r.estudia_por_su_cuenta in ('Más por mi cuenta', 'Casi siempre por mi cuenta')
out['voluntarios'] = [{'id': r.id, 'edad': int(r.edad), 'ocupacion': r.ocupacion, 'estudia': r.estudia_por_su_cuenta, 'celular': r.donde_celular,
                       'cumple': bool(r.usuaria_condicion == 1), 'casi': bool(r.usuaria_condicion != 1 and cerca(r))} for r in d[d.quiere_etapa2 == 'Sí'].itertuples()]

# --- Citas textuales (sin código ni datos del perfil); se buscan en el CSV por su inicio
dd = d.set_index('id')
citas = [('R021', 'relato_contexto', 'contexto'), ('R060', 'relato_contexto', 'contexto'), ('R075', 'relato_episodio', 'ciclo'), ('R097', 'relato_episodio', 'ciclo'),
         ('R056', 'relato_episodio', 'habito'), ('R092', 'por_que_fallo', 'fallo'), ('R097', 'por_que_fallo', 'fallo'), ('R099', 'por_que_fallo', 'fallo'),
         ('R015', 'por_que_fallo', 'fallo')]
out['citas'] = [{'tema': t, 'texto': str(dd.loc[i, c]).strip().rstrip('.')} for i, c, t in citas]

dest = Path(__file__).resolve().parent.parent / 'data' / 'encuesta.json'
dest.write_text(json.dumps(out, ensure_ascii=False, indent=1) + '\n', encoding='utf-8')
print('Listo:', dest)
