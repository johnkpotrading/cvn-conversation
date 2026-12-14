# Sons originaux de CVN Conversation, inspirés de l'ambiance MSN mais entièrement recréés (synthèse)
import numpy as np, wave, sys
SR = 44100
def t(d): return np.arange(int(SR * d)) / SR
def env(n, a=0.004, d=0.4):
    x = np.arange(n) / SR
    return np.minimum(x / a, 1) * np.exp(-x / d)
def bell(f, d=0.9, ratio=3.5, idx=2.2, decay=0.35, vol=1.0):
    x = t(d); e = env(len(x), 0.003, decay)
    mod = idx * np.exp(-x / (decay * 0.5)) * np.sin(2 * np.pi * f * ratio * x)
    return vol * e * (np.sin(2 * np.pi * f * x + mod) + 0.25 * np.sin(2 * np.pi * 2 * f * x) * np.exp(-x / 0.12))
def marimba(f, d=0.6, vol=1.0):
    x = t(d); e = env(len(x), 0.002, 0.18)
    return vol * e * (np.sin(2 * np.pi * f * x) + 0.35 * np.sin(2 * np.pi * 4 * f * x) * np.exp(-x / 0.04))
def place(buf, snd, at):
    i = int(at * SR); buf[i:i + len(snd)] += snd[:len(buf) - i]
def reverb(x, mix=0.25):
    out = x.copy()
    for dl, g in [(0.0297, .5), (0.0371, .45), (0.0411, .4), (0.0437, .35)]:
        k = int(dl * SR); y = np.zeros(len(x) + k * 12)
        y[:len(x)] = x
        for i in range(k, len(y)): y[i] += g * y[i - k]
        out = out + mix * 0.25 * y[:len(x)]
    return out
def save(name, x, tail=0.3):
    x = np.concatenate([x, np.zeros(int(SR * tail))])
    x = reverb(x)
    x = x / (np.max(np.abs(x)) + 1e-9) * 0.89
    fade = int(SR * 0.05); x[-fade:] *= np.linspace(1, 0, fade)
    with wave.open(f'/tmp/snd/{name}.wav', 'wb') as w:
        w.setnchannels(1); w.setsampwidth(2); w.setframerate(SR)
        w.writeframes((x * 32767).astype(np.int16).tobytes())
N = lambda m: 440 * 2 ** ((m - 69) / 12)
# Nouveau message : « ti-doum » clair et rond
b = np.zeros(int(SR * 0.9)); place(b, bell(N(81), 0.6, 2.0, 1.4, 0.18), 0); place(b, bell(N(88), 0.8, 2.0, 1.6, 0.3), 0.11); place(b, 0.4 * marimba(N(76), 0.5), 0.11)
save('message', b)
# Ami en ligne : arpège montant scintillant
b = np.zeros(int(SR * 1.3))
for i, m in enumerate([72, 76, 79, 84]): place(b, bell(N(m), 0.9, 3.0, 1.1, 0.4, 0.8 + 0.1 * i), i * 0.085)
place(b, 0.3 * bell(N(91), 1.0, 4.0, 0.6, 0.5), 0.34)
save('online', b)
# Wizz : bourdonnement qui secoue + « boïng »
x = t(0.62); buzz = np.sign(np.sin(2 * np.pi * 92 * x)) * 0.5 + np.sin(2 * np.pi * 184 * x) * 0.4
buzz *= (0.55 + 0.45 * np.sign(np.sin(2 * np.pi * 22 * x))) * np.minimum(x / 0.01, 1) * np.exp(-x / 0.5)
b = np.zeros(int(SR * 1.1)); place(b, 0.7 * buzz, 0)
y = t(0.35); f = 620 * np.exp(-y * 5) + 180; ph = 2 * np.pi * np.cumsum(f) / SR
place(b, 0.6 * np.sin(ph) * np.exp(-y / 0.18), 0.6)
save('wizz', b, 0.1)
# Appel entrant : sonnerie douce à deux tons (≈ 2,4 s, se répète)
b = np.zeros(int(SR * 2.4))
for k in range(2):
    base = k * 0.9
    for j in range(4): place(b, 0.8 * marimba(N(84 if j % 2 == 0 else 79), 0.35), base + j * 0.11)
    place(b, 0.5 * bell(N(88), 0.7, 2.0, 1.0, 0.3), base + 0.46)
save('call', b, 0.0)
# Envoi / pop discret
b = np.zeros(int(SR * 0.3)); y = t(0.12); f = 500 + 900 * (y / 0.12); place(b, 0.6 * np.sin(2 * np.pi * np.cumsum(f) / SR) * np.exp(-y / 0.05), 0)
save('pop', b, 0.05)
print('ok')
